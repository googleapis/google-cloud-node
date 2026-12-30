// Copyright 2026 Google LLC
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//      http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import * as assert from 'assert';
import * as sinon from 'sinon';
import {after, afterEach, before, beforeEach, describe, it} from 'mocha';
import {grpc, ServiceError} from 'google-gax';
import {protos} from '@google-cloud/spanner-api';
import {Database, Instance, Spanner} from '../src';
import {MetricsTracerFactory} from '../src/metrics/metrics-tracer-factory';
import {getRetryInfo, RETRY_INFO_BIN} from '../src/protos';
import {Snapshot, Transaction} from '../src/transaction';
import {isFirstStatementFailedError} from '../src/transaction-runner';
import * as mock from './mockserver/mockspanner';
import {
  MockError,
  MockSpanner,
  ReadRequestResult,
  SimulatedExecutionTime,
  StatementResult,
} from './mockserver/mockspanner';
import * as mockDatabaseAdmin from './mockserver/mockdatabaseadmin';
import * as mockInstanceAdmin from './mockserver/mockinstanceadmin';
import v1 = protos.google.spanner.v1;

interface Deferred<T = void> {
  promise: Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
}

type BatchServiceError = ServiceError & {rowCounts?: number[]};
type ErrorWithCause = Error & {cause?: unknown};
type StreamingSqlCall = grpc.ServerWritableStream<
  v1.ExecuteSqlRequest,
  v1.PartialResultSet
>;
type StreamingReadCall = grpc.ServerWritableStream<
  v1.ReadRequest,
  v1.PartialResultSet
>;
type BatchDmlCall = grpc.ServerUnaryCall<
  v1.ExecuteBatchDmlRequest,
  v1.ExecuteBatchDmlResponse
>;
type BeginTransactionCall = grpc.ServerUnaryCall<
  v1.BeginTransactionRequest,
  v1.Transaction
>;

function createDeferred<T = void>(): Deferred<T> {
  let resolveDeferred!: (value: T | PromiseLike<T>) => void;
  let rejectDeferred!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolve, reject) => {
    resolveDeferred = resolve;
    rejectDeferred = reject;
  });
  return {promise, resolve: resolveDeferred, reject: rejectDeferred};
}

function flushMicrotasksAndEventLoop(): Promise<void> {
  return new Promise(resolve => setImmediate(() => setImmediate(resolve)));
}

function onDeferred(deferred: Deferred, action: () => void): void {
  void deferred.promise.then(() => {
    action();
    return null;
  });
}

function encodeRetryInfo(nanos = 1000): Buffer {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const retryInfoBytes = (getRetryInfo() as any)
    .encode({retryDelay: {seconds: 0, nanos}})
    .finish();
  return Buffer.from(retryInfoBytes);
}

function createRetryMetadata(nanos = 1000): grpc.Metadata {
  const retryMetadata = new grpc.Metadata();
  retryMetadata.set(RETRY_INFO_BIN, encodeRetryInfo(nanos));
  return retryMetadata;
}

function createServiceError(
  message: string,
  code: grpc.status,
  metadata?: grpc.Metadata,
): ServiceError {
  return Object.assign(new Error(message), {
    code,
    ...(metadata ? {metadata} : {}),
  }) as ServiceError;
}

function createAbortedError(
  message = 'Transaction aborted',
  nanos = 1000,
): ServiceError {
  return createServiceError(
    message,
    grpc.status.ABORTED,
    createRetryMetadata(nanos),
  );
}

function createRetryableInternalError(nanos = 1000): ServiceError {
  return createServiceError(
    'Received unexpected EOS on DATA frame from server',
    grpc.status.INTERNAL,
    createRetryMetadata(nanos),
  );
}

function emitStreamError<RequestType>(
  call: grpc.ServerWritableStream<RequestType, v1.PartialResultSet>,
  err: Error,
): void {
  call.sendMetadata(new grpc.Metadata());
  call.emit('error', err);
  call.end();
}

function emitUnavailable<RequestType>(
  call: grpc.ServerWritableStream<RequestType, v1.PartialResultSet>,
): void {
  emitStreamError(
    call,
    createServiceError('Transient', grpc.status.UNAVAILABLE),
  );
}

function createChunk(
  value: string,
  options: {
    transactionId?: Uint8Array;
    withMetadata?: boolean;
    resumeToken?: Uint8Array;
    last?: boolean;
  } = {},
): v1.PartialResultSet {
  const chunk: v1.IPartialResultSet = {values: [{stringValue: value}]};
  if (options.transactionId !== undefined || options.withMetadata) {
    chunk.metadata = {
      rowType: {
        fields: [{name: 'Name', type: {code: v1.TypeCode.STRING}}],
      },
      ...(options.transactionId !== undefined
        ? {transaction: {id: options.transactionId}}
        : {}),
    };
  }
  if (options.resumeToken !== undefined) {
    chunk.resumeToken = options.resumeToken;
  }
  if (options.last) {
    chunk.last = true;
  }
  return v1.PartialResultSet.create(chunk);
}

function createBatchAbortedResponse(
  message: string,
  resultSets: v1.IResultSet[] = [],
): v1.ExecuteBatchDmlResponse {
  return v1.ExecuteBatchDmlResponse.create({
    resultSets,
    status: {
      code: grpc.status.ABORTED,
      message,
      details: [
        {
          type_url: 'type.googleapis.com/google.rpc.retryinfo',
          value: encodeRetryInfo(),
        },
      ],
    },
  });
}

function drainStream(
  stream: NodeJS.ReadableStream,
): Promise<{rows: unknown[]; error: ServiceError | null}> {
  return new Promise(resolve => {
    const rows: unknown[] = [];
    let streamError: ServiceError | null = null;
    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        resolve({rows, error: streamError});
      }
    };
    stream.on('data', row => rows.push(row));
    stream.on('error', err => {
      streamError = err as ServiceError;
      finish();
    });
    stream.on('end', finish);
    stream.on('close', finish);
  });
}

async function drainStreamOrThrow(
  stream: NodeJS.ReadableStream,
): Promise<unknown[]> {
  const {rows, error} = await drainStream(stream);
  if (error) {
    throw error;
  }
  return rows;
}

function rowNames(rows: unknown[]): string[] {
  return rows.map(row => (row as {toJSON: () => {Name: string}}).toJSON().Name);
}

function expectCode(code: grpc.status): (err: ServiceError) => boolean {
  return (err: ServiceError) => err.code === code;
}

const expectNotFound = expectCode(grpc.status.NOT_FOUND);

function tryCallback(done: (err?: unknown) => void, fn: () => void): void {
  try {
    fn();
  } catch (err) {
    done(err);
  }
}

function commitCallback(
  transaction: Transaction,
  done: (err?: unknown) => void,
): void {
  transaction.commit(commitErr => done(commitErr ?? undefined));
}

describe('Inline-begin failure handling', () => {
  const selectSql = 'SELECT NUM, NAME FROM NUMBERS';
  const gatedSelectSql = 'SELECT NUM, NAME FROM GATED_NUMBERS';
  const invalidSql = 'SELECT * FROM MISSING_TABLE';
  const insertSql = "INSERT INTO NUMBERS (NUM, NAME) VALUES (4, 'Four')";
  const alreadyExistsInsertSql =
    "INSERT INTO NUMBERS (NUM, NAME) VALUES (1, 'One')";
  const updateSql = "UPDATE NUMBERS SET NAME = 'Updated' WHERE NUM = 1";
  const validTable = 'NUMBERS';
  const invalidTable = 'MISSING_TABLE';
  const readIdOptions = {columns: ['Id'], keySet: {all: true}};
  const readNameOptions = {columns: ['Name'], keySet: {all: true}};
  const invalidParamQuery = {
    sql: selectSql,
    params: {unsupported: Symbol('unsupported')},
  };

  const notFoundError = createServiceError(
    'Table not found',
    grpc.status.NOT_FOUND,
  );
  const alreadyExistsError = createServiceError(
    'Row already exists',
    grpc.status.ALREADY_EXISTS,
  );
  const permissionDeniedMockError = {
    message: 'Permission denied on beginTransaction',
    code: grpc.status.PERMISSION_DENIED,
  } as MockError;

  let server: grpc.Server;
  let spannerMock: MockSpanner;
  let spanner: Spanner;
  let instance: Instance;
  let database: Database;
  let manualTransactions: Transaction[] = [];
  let sandbox: sinon.SinonSandbox;
  let beginSpy: sinon.SinonSpy;
  let databaseCounter = 1;
  let unhandledRejections: unknown[] = [];
  let onUnhandledRejection: (reason: unknown) => void;

  let streamingSqlHook:
    ((call: StreamingSqlCall, defaultHandler: () => void) => void) | null =
    null;
  let streamingReadHook:
    ((call: StreamingReadCall, defaultHandler: () => void) => void) | null =
    null;
  let executeBatchDmlHook:
    | ((
        call: BatchDmlCall,
        respond: grpc.sendUnaryData<v1.ExecuteBatchDmlResponse>,
        defaultHandler: () => void,
      ) => void)
    | null = null;
  let beginTransactionHook:
    | ((
        call: BeginTransactionCall,
        respond: grpc.sendUnaryData<v1.Transaction>,
        defaultHandler: () => void,
      ) => void)
    | null = null;

  async function getManualTransaction(): Promise<Transaction> {
    const [transaction] = await database.getTransaction();
    manualTransactions.push(transaction);
    return transaction;
  }

  function runCallbackTransaction(
    handler: (transaction: Transaction, done: (err?: unknown) => void) => void,
  ): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const done = (err?: unknown) => (err ? reject(err) : resolve());
      database.runTransaction((err, transaction) => {
        if (err) {
          reject(err);
          return;
        }
        handler(transaction!, done);
      });
    });
  }

  function runSelectAndCommitCallback(
    transaction: Transaction,
    done: (err?: unknown) => void,
  ): void {
    transaction.run(selectSql, (selectErr, rows) => {
      if (selectErr) {
        done(selectErr);
        return;
      }
      tryCallback(done, () => {
        assert.strictEqual(rows!.length, 3);
        commitCallback(transaction, done);
      });
    });
  }

  function gateSql(
    sql: string,
    options: {
      once?: boolean;
      onRelease?: (call: StreamingSqlCall, defaultHandler: () => void) => void;
    } = {},
  ): {started: Deferred; release: Deferred} {
    const started = createDeferred();
    const release = createDeferred();
    let gated = false;
    streamingSqlHook = (call, defaultHandler) => {
      if (call.request?.sql === sql && (!options.once || !gated)) {
        gated = true;
        started.resolve();
        onDeferred(release, () => {
          if (options.onRelease) {
            options.onRelease(call, defaultHandler);
          } else {
            defaultHandler();
          }
        });
        return;
      }
      defaultHandler();
    };
    return {started, release};
  }

  function createMockTransactionId(
    session: string,
    options: v1.ITransactionOptions,
  ): Uint8Array {
    const mockInternals = spannerMock as unknown as {
      _updateTransaction: (
        sessionName: string,
        transactionOptions: v1.ITransactionOptions,
      ) => v1.Transaction;
    };
    return mockInternals._updateTransaction(session, options).id as Uint8Array;
  }

  function getBeginTransactionRequests(): v1.BeginTransactionRequest[] {
    return spannerMock
      .getRequests()
      .filter(
        request =>
          Boolean((request as v1.BeginTransactionRequest).options?.readWrite) &&
          !(request as v1.ExecuteSqlRequest).sql &&
          !(request as v1.ReadRequest).table &&
          !(request as v1.ExecuteBatchDmlRequest).statements,
      ) as v1.BeginTransactionRequest[];
  }

  function getExecuteSqlRequests(): v1.ExecuteSqlRequest[] {
    return spannerMock
      .getRequests()
      .filter(request =>
        Boolean((request as v1.ExecuteSqlRequest).sql),
      ) as v1.ExecuteSqlRequest[];
  }

  function getCommitRequests(): v1.CommitRequest[] {
    return spannerMock
      .getRequests()
      .filter(request =>
        Boolean((request as v1.CommitRequest).mutations),
      ) as v1.CommitRequest[];
  }

  function getRollbackRequests(): v1.RollbackRequest[] {
    return spannerMock
      .getRequests()
      .filter(
        request =>
          Boolean((request as v1.RollbackRequest).transactionId) &&
          !(request as v1.CommitRequest).mutations,
      ) as v1.RollbackRequest[];
  }

  before(async () => {
    sandbox = sinon.createSandbox();
    beginSpy = sandbox.spy(Snapshot.prototype, 'begin');
    if (
      Object.prototype.hasOwnProperty.call(
        process.env,
        'SPANNER_DISABLE_BUILTIN_METRICS',
      )
    ) {
      sandbox.replace(process.env, 'SPANNER_DISABLE_BUILTIN_METRICS', 'true');
    } else {
      sandbox.define(process.env, 'SPANNER_DISABLE_BUILTIN_METRICS', 'true');
    }
    await MetricsTracerFactory.resetInstance();
    MetricsTracerFactory.enabled = false;

    const hookedServer = new grpc.Server();
    server = hookedServer;
    const originalAddService = hookedServer.addService.bind(hookedServer);
    hookedServer.addService = ((service, implementation) => {
      if (
        implementation &&
        typeof implementation.executeStreamingSql === 'function' &&
        typeof implementation.beginTransaction === 'function'
      ) {
        const defaultExecuteStreamingSql =
          implementation.executeStreamingSql as unknown as (
            call: StreamingSqlCall,
          ) => void;
        const defaultStreamingRead =
          implementation.streamingRead as unknown as (
            call: StreamingReadCall,
          ) => void;
        const defaultExecuteBatchDml =
          implementation.executeBatchDml as unknown as (
            call: BatchDmlCall,
            respond: grpc.sendUnaryData<v1.ExecuteBatchDmlResponse>,
          ) => void;
        const defaultBeginTransaction =
          implementation.beginTransaction as unknown as (
            call: BeginTransactionCall,
            respond: grpc.sendUnaryData<v1.Transaction>,
          ) => void;
        implementation = {
          ...implementation,
          executeStreamingSql(call: StreamingSqlCall) {
            if (streamingSqlHook) {
              streamingSqlHook(call, () => defaultExecuteStreamingSql(call));
            } else {
              defaultExecuteStreamingSql(call);
            }
          },
          streamingRead(call: StreamingReadCall) {
            if (streamingReadHook) {
              streamingReadHook(call, () => defaultStreamingRead(call));
            } else {
              defaultStreamingRead(call);
            }
          },
          executeBatchDml(
            call: BatchDmlCall,
            respond: grpc.sendUnaryData<v1.ExecuteBatchDmlResponse>,
          ) {
            if (executeBatchDmlHook) {
              executeBatchDmlHook(call, respond, () =>
                defaultExecuteBatchDml(call, respond),
              );
            } else {
              defaultExecuteBatchDml(call, respond);
            }
          },
          beginTransaction(
            call: BeginTransactionCall,
            respond: grpc.sendUnaryData<v1.Transaction>,
          ) {
            if (beginTransactionHook) {
              beginTransactionHook(call, respond, () =>
                defaultBeginTransaction(call, respond),
              );
            } else {
              defaultBeginTransaction(call, respond);
            }
          },
        };
      }
      return originalAddService(service, implementation);
    }) as typeof hookedServer.addService;

    spannerMock = mock.createMockSpanner(hookedServer);
    mockInstanceAdmin.createMockInstanceAdmin(hookedServer);
    mockDatabaseAdmin.createMockDatabaseAdmin(hookedServer);

    const port = await new Promise<number>((resolve, reject) => {
      hookedServer.bindAsync(
        '0.0.0.0:0',
        grpc.ServerCredentials.createInsecure(),
        (err, assignedPort) => (err ? reject(err) : resolve(assignedPort)),
      );
    });

    spannerMock.putStatementResult(
      selectSql,
      StatementResult.resultSet(mock.createSimpleResultSet()),
    );
    spannerMock.putStatementResult(
      gatedSelectSql,
      StatementResult.resultSet(mock.createSimpleResultSet()),
    );
    spannerMock.putStatementResult(
      invalidSql,
      StatementResult.error(notFoundError),
    );
    spannerMock.putStatementResult(insertSql, StatementResult.updateCount(1));
    spannerMock.putStatementResult(
      alreadyExistsInsertSql,
      StatementResult.error(alreadyExistsError),
    );
    spannerMock.putStatementResult(updateSql, StatementResult.updateCount(1));
    spannerMock.putReadRequestResult(
      {table: validTable, keySet: {keys: [], all: true, ranges: []}},
      ReadRequestResult.resultSet(mock.createReadRequestResultSet()),
    );
    spannerMock.putReadRequestResult(
      {table: invalidTable, keySet: {keys: [], all: true, ranges: []}},
      ReadRequestResult.error(notFoundError),
    );

    spanner = new Spanner({
      projectId: 'fake-project-id',
      servicePath: 'localhost',
      port,
      sslCreds: grpc.credentials.createInsecure(),
    });
    instance = spanner.instance('instance');
  });

  after(async () => {
    await spanner.close();
    await new Promise<void>(resolve => server.tryShutdown(() => resolve()));
    sandbox.restore();
    await MetricsTracerFactory.resetInstance();
  });

  beforeEach(() => {
    database = instance.database(`inline-begin-db-${databaseCounter++}`);
    manualTransactions = [];
    unhandledRejections = [];
    onUnhandledRejection = (reason: unknown) => {
      unhandledRejections.push(reason);
    };
    process.on('unhandledRejection', onUnhandledRejection);
    streamingSqlHook = null;
    streamingReadHook = null;
    executeBatchDmlHook = null;
    beginTransactionHook = null;
    beginSpy.resetHistory();
    spannerMock.resetRequests();
    spannerMock.removeExecutionTimes();
    spannerMock.putStatementResult(
      alreadyExistsInsertSql,
      StatementResult.error(alreadyExistsError),
    );
  });

  afterEach(async () => {
    for (const transaction of manualTransactions) {
      if (!transaction.ended) {
        transaction.end();
      }
    }
    await database.close();
    await flushMicrotasksAndEventLoop();
    process.removeListener('unhandledRejection', onUnhandledRejection);
    assert.deepStrictEqual(
      unhandledRejections,
      [],
      `Unexpected unhandled promise rejections: ${unhandledRejections.map(String).join(', ')}`,
    );
  });

  describe('abandoned transactions with failing beginTransaction', () => {
    const failingOperations: Array<{
      name: string;
      execute: (transaction: Transaction) => Promise<void>;
    }> = [
      {
        name: 'run()',
        execute: async transaction => {
          await transaction.run(invalidSql);
        },
      },
      {
        name: 'runStream()',
        execute: async transaction => {
          await drainStreamOrThrow(transaction.runStream(invalidSql));
        },
      },
      {
        name: 'createReadStream()',
        execute: async transaction => {
          await drainStreamOrThrow(
            transaction.createReadStream(invalidTable, readIdOptions),
          );
        },
      },
      {
        name: 'batchUpdate()',
        execute: async transaction => {
          await transaction.batchUpdate([invalidSql]);
        },
      },
    ];

    for (const operation of failingOperations) {
      it(`does not call beginTransaction or cause unhandledRejection when ${operation.name} fails`, async () => {
        spannerMock.setExecutionTime(
          spannerMock.beginTransaction,
          SimulatedExecutionTime.ofError(permissionDeniedMockError),
        );
        await assert.rejects(
          () =>
            database.runTransactionAsync(async transaction => {
              await operation.execute(transaction);
              await transaction.commit();
            }),
          expectNotFound,
        );
        await flushMicrotasksAndEventLoop();
        assert.strictEqual(beginSpy.callCount, 0);
        assert.strictEqual(getBeginTransactionRequests().length, 0);
      });
    }

    it('does not call beginTransaction or retry in callback runTransaction when rolled back', async () => {
      spannerMock.setExecutionTime(
        spannerMock.beginTransaction,
        SimulatedExecutionTime.ofError(permissionDeniedMockError),
      );
      let attempts = 0;
      await runCallbackTransaction((transaction, done) => {
        attempts++;
        transaction.run(invalidSql, queryErr => {
          tryCallback(done, () => {
            assert.ok(queryErr);
            assert.strictEqual(queryErr.code, grpc.status.NOT_FOUND);
            transaction.rollback(rollbackErr => done(rollbackErr ?? undefined));
          });
        });
      });
      await flushMicrotasksAndEventLoop();
      assert.strictEqual(attempts, 1);
      assert.strictEqual(beginSpy.callCount, 0);
      assert.strictEqual(getBeginTransactionRequests().length, 0);
      assert.strictEqual(getRollbackRequests().length, 0);
    });

    it('does not call beginTransaction or Rollback in runTransactionAsync when caller catches first-statement failure and calls rollback()', async () => {
      let attempts = 0;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        try {
          await transaction.run(invalidSql);
          assert.fail('Expected NOT_FOUND');
        } catch (err) {
          assert.strictEqual((err as ServiceError).code, grpc.status.NOT_FOUND);
          await transaction.rollback();
        }
      });
      assert.strictEqual(attempts, 1);
      assert.strictEqual(beginSpy.callCount, 0);
      assert.strictEqual(getBeginTransactionRequests().length, 0);
      assert.strictEqual(getRollbackRequests().length, 0);
    });
  });

  describe('explicit-begin retry on caught first-statement failure', () => {
    it('re-runs the transaction with explicit begin so insert-or-update keeps statement 1 inside the committed transaction', async () => {
      let attempts = 0;
      const committedTransactionIds: Array<Uint8Array | string | undefined> =
        [];

      await database.runTransactionAsync(async transaction => {
        attempts++;
        try {
          await transaction.runUpdate(alreadyExistsInsertSql);
          assert.fail('Expected ALREADY_EXISTS on INSERT');
        } catch (err) {
          assert.strictEqual(
            (err as ServiceError).code,
            grpc.status.ALREADY_EXISTS,
          );
          // Attempt 1 failed without starting a transaction; SELECT must fail
          // fast with synthetic ABORTED instead of starting a fresh
          // transaction without INSERT's locks.
          const [rows] = await transaction.run(selectSql);
          assert.strictEqual(rows.length, 3);
          const [updatedCount] = await transaction.runUpdate(updateSql);
          assert.strictEqual(updatedCount, 1);
        }
        committedTransactionIds.push(transaction.id);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 2);
      assert.strictEqual(getBeginTransactionRequests().length, 1);

      // Exact wire sequence: Attempt 1 INSERT (inline begin) -> ALREADY_EXISTS
      // (SELECT failed fast locally), BeginTransaction, then Attempt 2 INSERT,
      // SELECT, UPDATE, Commit all with explicit transaction.id.
      const sqlRequests = getExecuteSqlRequests();
      assert.deepStrictEqual(
        sqlRequests.map(request => request.sql),
        [alreadyExistsInsertSql, alreadyExistsInsertSql, selectSql, updateSql],
      );
      assert.ok(sqlRequests[0].transaction?.begin?.readWrite);
      assert.strictEqual(sqlRequests[0].transaction?.id, undefined);

      const explicitTransactionId = committedTransactionIds[0];
      assert.ok(explicitTransactionId);
      for (const request of sqlRequests.slice(1)) {
        assert.deepStrictEqual(request.transaction?.id, explicitTransactionId);
      }
      const commitRequests = getCommitRequests();
      assert.strictEqual(commitRequests.length, 1);
      assert.deepStrictEqual(
        commitRequests[0].transactionId,
        explicitTransactionId,
      );
    });

    it('re-executes statement 1 on retry so a concurrently deleted row can be inserted cleanly', async () => {
      let attempts = 0;
      let fellBackToUpdate = false;

      await database.runTransactionAsync(async transaction => {
        attempts++;
        try {
          const [insertedCount] = await transaction.runUpdate(
            alreadyExistsInsertSql,
          );
          assert.strictEqual(insertedCount, 1);
        } catch (err) {
          assert.strictEqual(
            (err as ServiceError).code,
            grpc.status.ALREADY_EXISTS,
          );
          // Simulate a concurrent transaction deleting the conflicting row
          // before the retry executes with explicit begin.
          spannerMock.putStatementResult(
            alreadyExistsInsertSql,
            StatementResult.updateCount(1),
          );
          await transaction.run(selectSql);
          fellBackToUpdate = true;
        }
        await transaction.commit();
      });

      assert.strictEqual(attempts, 2);
      assert.strictEqual(fellBackToUpdate, false);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
      const sqlRequests = getExecuteSqlRequests();
      assert.deepStrictEqual(
        sqlRequests.map(request => request.sql),
        [alreadyExistsInsertSql, alreadyExistsInsertSql],
      );
      assert.ok(sqlRequests[0].transaction?.begin?.readWrite);
      assert.ok(sqlRequests[1].transaction?.id);
    });

    const asyncContinuations: Array<{
      name: string;
      continueWith: (transaction: Transaction) => Promise<void>;
      verify?: () => void;
    }> = [
      {
        name: 'runStream()',
        continueWith: async transaction => {
          const rows = await drainStreamOrThrow(
            transaction.runStream(selectSql),
          );
          assert.strictEqual(rows.length, 3);
        },
        verify: () => {
          assert.deepStrictEqual(
            getExecuteSqlRequests().map(request => request.sql),
            [invalidSql, invalidSql, selectSql],
          );
        },
      },
      {
        name: 'createReadStream()',
        continueWith: async transaction => {
          const rows = await drainStreamOrThrow(
            transaction.createReadStream(validTable, readIdOptions),
          );
          assert.strictEqual(rows.length, 3);
        },
      },
      {
        name: 'batchUpdate()',
        continueWith: async transaction => {
          const [rowCounts] = await transaction.batchUpdate([insertSql]);
          assert.deepStrictEqual(rowCounts, [1]);
        },
      },
    ];

    for (const continuation of asyncContinuations) {
      it(`retries with explicit begin when ${continuation.name} follows a failed inline-begin statement`, async () => {
        let attempts = 0;
        await database.runTransactionAsync(async transaction => {
          attempts++;
          await assert.rejects(
            () => transaction.run(invalidSql),
            expectNotFound,
          );
          await continuation.continueWith(transaction);
          await transaction.commit();
        });
        assert.strictEqual(attempts, 2);
        assert.strictEqual(getBeginTransactionRequests().length, 1);
        continuation.verify?.();
      });
    }

    it('retries with explicit begin when commit() directly follows a failed inline-begin statement', async () => {
      let attempts = 0;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        await assert.rejects(() => transaction.run(invalidSql), expectNotFound);
        transaction.insert('NUMBERS', {NUM: 5, NAME: 'Five'});
        await transaction.commit();
      });

      assert.strictEqual(attempts, 2);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
      const sqlRequests = getExecuteSqlRequests();
      assert.deepStrictEqual(
        sqlRequests.map(request => request.sql),
        [invalidSql, invalidSql],
      );
      assert.ok(sqlRequests[0].transaction?.begin?.readWrite);
      assert.ok(sqlRequests[1].transaction?.id);
      const commitRequests = getCommitRequests();
      assert.strictEqual(commitRequests.length, 1);
      assert.deepStrictEqual(
        commitRequests[0].transactionId,
        sqlRequests[1].transaction?.id,
      );
    });

    it('retries with explicit begin in callback-mode runTransaction when caller catches and continues', async () => {
      let attempts = 0;
      await runCallbackTransaction((transaction, done) => {
        attempts++;
        transaction.runUpdate(alreadyExistsInsertSql, updateErr => {
          tryCallback(done, () => {
            assert.ok(updateErr);
            assert.strictEqual(updateErr.code, grpc.status.ALREADY_EXISTS);
            runSelectAndCommitCallback(transaction, done);
          });
        });
      });

      assert.strictEqual(attempts, 2);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
      const sqlRequests = getExecuteSqlRequests();
      assert.deepStrictEqual(
        sqlRequests.map(request => request.sql),
        [alreadyExistsInsertSql, alreadyExistsInsertSql, selectSql],
      );
      assert.ok(sqlRequests[1].transaction?.id);
      assert.deepStrictEqual(
        sqlRequests[2].transaction?.id,
        sqlRequests[1].transaction?.id,
      );
    });

    const callbackContinuations: Array<{
      name: string;
      continueWith: (
        transaction: Transaction,
        done: (err?: unknown) => void,
      ) => void;
    }> = [
      {
        name: 'commit()',
        continueWith: (transaction, done) => commitCallback(transaction, done),
      },
      {
        name: 'batchUpdate()',
        continueWith: (transaction, done) => {
          transaction.batchUpdate([insertSql], (batchErr, rowCounts) => {
            if (batchErr) {
              done(batchErr);
              return;
            }
            tryCallback(done, () => {
              assert.deepStrictEqual(rowCounts, [1]);
              commitCallback(transaction, done);
            });
          });
        },
      },
      {
        name: 'runStream()',
        continueWith: (transaction, done) => {
          transaction
            .runStream(selectSql)
            .on('error', done)
            .on('data', () => {})
            .on('end', () => commitCallback(transaction, done));
        },
      },
      {
        name: 'createReadStream()',
        continueWith: (transaction, done) => {
          transaction
            .createReadStream(validTable, readIdOptions)
            .on('error', done)
            .on('data', () => {})
            .on('end', () => commitCallback(transaction, done));
        },
      },
    ];

    for (const continuation of callbackContinuations) {
      it(`retries with explicit begin in callback-mode runTransaction when ${continuation.name} follows a failed first statement`, async () => {
        let attempts = 0;
        await runCallbackTransaction((transaction, done) => {
          attempts++;
          transaction.run(invalidSql, queryErr => {
            tryCallback(done, () => {
              assert.ok(queryErr);
              assert.strictEqual(queryErr.code, grpc.status.NOT_FOUND);
              continuation.continueWith(transaction, done);
            });
          });
        });
        assert.strictEqual(attempts, 2);
        assert.strictEqual(getBeginTransactionRequests().length, 1);
      });
    }

    it('propagates explicit beginTransaction failure cleanly on retry without unhandledRejection', async () => {
      spannerMock.setExecutionTime(
        spannerMock.beginTransaction,
        SimulatedExecutionTime.ofError(permissionDeniedMockError),
      );
      let attempts = 0;
      await assert.rejects(
        () =>
          database.runTransactionAsync(async transaction => {
            attempts++;
            await assert.rejects(
              () => transaction.run(invalidSql),
              expectNotFound,
            );
            await transaction.run(selectSql);
            await transaction.commit();
          }),
        expectCode(grpc.status.PERMISSION_DENIED),
      );
      assert.strictEqual(attempts, 1);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
    });

    it('retries explicit BeginTransaction when BeginTransaction on retry fails with ABORTED', async () => {
      let beginCalls = 0;
      beginTransactionHook = (_call, respond, defaultHandler) => {
        beginCalls++;
        if (beginCalls === 1) {
          respond(createAbortedError('Begin aborted'));
          return;
        }
        defaultHandler();
      };

      let attempts = 0;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        await assert.rejects(() => transaction.run(invalidSql), expectNotFound);
        const [rows] = await transaction.run(selectSql);
        assert.strictEqual(rows.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 2);
      assert.strictEqual(beginCalls, 2);
      assert.strictEqual(getCommitRequests().length, 1);
    });

    it('supports transaction.read() directly and preserves options and buffered mutations without duplication on explicit-begin retry', async () => {
      let attempts = 0;
      await database.runTransactionAsync(
        {
          requestOptions: {transactionTag: 'my-retry-tag'},
          readLockMode: v1.TransactionOptions.ReadWrite.ReadLockMode.OPTIMISTIC,
          isolationLevel: v1.TransactionOptions.IsolationLevel.SERIALIZABLE,
          excludeTxnFromChangeStreams: true,
        },
        async transaction => {
          attempts++;
          transaction.insert('NUMBERS', {NUM: 99, NAME: 'NinetyNine'});
          await assert.rejects(
            () => transaction.read(invalidTable, readIdOptions),
            expectNotFound,
          );
          const [rows] = await transaction.read(validTable, readIdOptions);
          assert.strictEqual(rows.length, 3);
          await transaction.commit();
        },
      );

      assert.strictEqual(attempts, 2);
      const beginRequests = getBeginTransactionRequests();
      assert.strictEqual(beginRequests.length, 1);
      assert.strictEqual(
        beginRequests[0].requestOptions?.transactionTag,
        'my-retry-tag',
      );
      assert.strictEqual(
        beginRequests[0].options?.readWrite?.readLockMode,
        'OPTIMISTIC',
      );
      assert.strictEqual(
        beginRequests[0].options?.isolationLevel,
        'SERIALIZABLE',
      );
      assert.strictEqual(
        beginRequests[0].options?.excludeTxnFromChangeStreams,
        true,
      );
      const commitRequests = getCommitRequests();
      assert.strictEqual(commitRequests.length, 1);
      assert.strictEqual(commitRequests[0].mutations?.length, 1);
    });

    it('throws DeadlineError carrying FirstStatementFailedError and original cause when runner timeout expires on synthetic retry', async () => {
      let attempts = 0;
      await assert.rejects(
        () =>
          database.runTransactionAsync({timeout: 0}, async transaction => {
            attempts++;
            await assert.rejects(
              () => transaction.run(invalidSql),
              expectNotFound,
            );
            await transaction.run(selectSql);
            await transaction.commit();
          }),
        (err: ServiceError & {errors?: ServiceError[]}) => {
          const inner = err.errors?.[0];
          const cause = (inner as ErrorWithCause | undefined)?.cause as
            ServiceError | undefined;
          return (
            err.code === grpc.status.DEADLINE_EXCEEDED &&
            Boolean(inner) &&
            isFirstStatementFailedError(inner) &&
            cause?.code === grpc.status.NOT_FOUND
          );
        },
      );
      assert.strictEqual(attempts, 1);
      assert.strictEqual(getBeginTransactionRequests().length, 0);
    });
  });

  describe('concurrent statements, unread streams, and premature cancellation', () => {
    it('fails queued parallel waiters fast with synthetic ABORTED and retries with explicit begin', async () => {
      const {started, release} = gateSql(invalidSql, {once: true});
      let attempts = 0;

      await database.runTransactionAsync(async transaction => {
        attempts++;
        const query1 = assert.rejects(
          () => transaction.run(invalidSql),
          expectNotFound,
        );
        if (attempts === 1) {
          await started.promise;
        }
        const query2 = transaction.run(selectSql);
        const query3 = transaction.run(selectSql);
        if (attempts === 1) {
          release.resolve();
        }
        const [, [rows2], [rows3]] = await Promise.all([
          query1,
          query2,
          query3,
        ]);
        assert.strictEqual(rows2.length, 3);
        assert.strictEqual(rows3.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 2);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
      assert.deepStrictEqual(
        getExecuteSqlRequests().map(request => request.sql),
        [invalidSql, invalidSql, selectSql, selectSql],
      );
    });

    it('queues batchUpdate and commit behind an in-flight inline-begin statement on success', async () => {
      const {started, release} = gateSql(gatedSelectSql);
      await database.runTransactionAsync(async transaction => {
        const queryPromise = transaction.run(gatedSelectSql);
        await started.promise;
        const batchPromise = transaction.batchUpdate([insertSql]);
        const commitPromise = transaction.commit();
        release.resolve();

        const [[rows], [rowCounts]] = await Promise.all([
          queryPromise,
          batchPromise,
          commitPromise,
        ]);
        assert.strictEqual(rows.length, 3);
        assert.deepStrictEqual(rowCounts, [1]);
      });

      assert.strictEqual(getBeginTransactionRequests().length, 0);
      assert.strictEqual(getCommitRequests().length, 1);
    });

    it('fails queued commit and batchUpdate fast when in-flight inline-begin fails and retries with explicit begin', async () => {
      const {started, release} = gateSql(invalidSql, {once: true});
      let attempts = 0;

      await database.runTransactionAsync(async transaction => {
        attempts++;
        const queryPromise = transaction.run(invalidSql).catch(() => {});
        if (attempts === 1) {
          await started.promise;
        }
        const batchPromise = transaction.batchUpdate([insertSql]);
        const commitPromise = transaction.commit();
        if (attempts === 1) {
          release.resolve();
        }
        const [, [rowCounts]] = await Promise.all([
          queryPromise,
          batchPromise,
          commitPromise,
        ]);
        assert.deepStrictEqual(rowCounts, [1]);
      });

      assert.strictEqual(attempts, 2);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
    });

    it('handles callback-mode parallel waiter abort and retries cleanly with explicit begin', async () => {
      const {started, release} = gateSql(invalidSql, {once: true});
      let attempts = 0;

      await runCallbackTransaction((transaction, done) => {
        const currentAttempt = ++attempts;
        transaction.run(invalidSql, () => {});
        const triggerSecond = () => {
          runSelectAndCommitCallback(transaction, done);
          if (currentAttempt === 1) {
            release.resolve();
          }
        };
        if (currentAttempt === 1) {
          onDeferred(started, triggerSecond);
        } else {
          triggerSecond();
        }
      });

      assert.strictEqual(attempts, 2);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
    });

    it('retries with explicit begin in callback-mode runTransaction when batchUpdate and commit are queued behind a failing first statement', async () => {
      const {started, release} = gateSql(invalidSql, {once: true});
      let attempts = 0;

      await runCallbackTransaction((transaction, done) => {
        attempts++;
        if (attempts === 1) {
          transaction.run(invalidSql, () => {});
          onDeferred(started, () => {
            transaction.batchUpdate([insertSql], () => {
              done(new Error('batch callback must not be called'));
            });
            transaction.commit(() => {
              done(new Error('commit callback must not be called'));
            });
            release.resolve();
          });
          return;
        }
        transaction.batchUpdate([insertSql], (batchErr, rowCounts) => {
          if (batchErr) {
            done(batchErr);
            return;
          }
          tryCallback(done, () => {
            assert.deepStrictEqual(rowCounts, [1]);
            commitCallback(transaction, done);
          });
        });
      });

      assert.strictEqual(attempts, 2);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
    });

    it('fails queued run() waiter fast with synthetic ABORTED when batchUpdate() is inline-begin owner and fails on statement 0', async () => {
      const batchStarted = createDeferred();
      const releaseBatch = createDeferred();
      let gatedOnce = false;

      executeBatchDmlHook = (call, _respond, defaultHandler) => {
        if (!gatedOnce && call.request?.transaction?.begin) {
          gatedOnce = true;
          batchStarted.resolve();
          onDeferred(releaseBatch, defaultHandler);
          return;
        }
        defaultHandler();
      };

      let attempts = 0;
      let waiterErrorOnAttempt1!: ServiceError;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        const batchPromise = assert.rejects(
          () => transaction.batchUpdate([invalidSql]),
          expectNotFound,
        );
        if (attempts === 1) {
          await batchStarted.promise;
        }
        const queryPromise = transaction.run(selectSql).catch(err => {
          if (attempts === 1) {
            waiterErrorOnAttempt1 = err as ServiceError;
          }
          throw err;
        });
        if (attempts === 1) {
          releaseBatch.resolve();
        }
        const [, [rows]] = await Promise.all([batchPromise, queryPromise]);
        assert.strictEqual(rows.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 2);
      assert.ok(waiterErrorOnAttempt1);
      assert.strictEqual(waiterErrorOnAttempt1.code, grpc.status.ABORTED);
      assert.strictEqual(
        isFirstStatementFailedError(waiterErrorOnAttempt1),
        true,
      );
      assert.strictEqual(getBeginTransactionRequests().length, 1);
      assert.deepStrictEqual(
        getExecuteSqlRequests().map(request => request.sql),
        [selectSql],
      );
    });

    for (const waiterType of ['batchUpdate', 'commit'] as const) {
      it(`surfaces original error without retrying uncaught Promise.all([run(invalid), ${waiterType}()])`, async () => {
        const {started, release} = gateSql(invalidSql);
        let attempts = 0;

        await assert.rejects(
          () =>
            database.runTransactionAsync(async transaction => {
              attempts++;
              const queryPromise = transaction.run(invalidSql);
              await started.promise;
              const waiterPromise =
                waiterType === 'batchUpdate'
                  ? transaction.batchUpdate([insertSql])
                  : transaction.commit();
              release.resolve();
              await Promise.all([queryPromise, waiterPromise]);
            }),
          expectNotFound,
        );

        await flushMicrotasksAndEventLoop();
        assert.strictEqual(attempts, 1);
        assert.strictEqual(beginSpy.callCount, 0);
        assert.strictEqual(getBeginTransactionRequests().length, 0);
      });
    }

    it('cleans up cancelled waiter stream from queue without sending an RPC for it', async () => {
      const {started, release} = gateSql(gatedSelectSql);
      await database.runTransactionAsync(async transaction => {
        const query1 = transaction.run(gatedSelectSql);
        await started.promise;

        const cancelledWaiter = transaction.runStream(selectSql);
        cancelledWaiter.on('data', () => {});
        cancelledWaiter.on('error', () => {});
        await flushMicrotasksAndEventLoop();
        cancelledWaiter.destroy();
        await flushMicrotasksAndEventLoop();

        release.resolve();
        await query1;
        await transaction.commit();
      });

      assert.deepStrictEqual(
        getExecuteSqlRequests().map(request => request.sql),
        [gatedSelectSql],
      );
    });

    it('fails waiting streams cleanly when transaction.end() is called while inline begin is in flight', async () => {
      const transaction = await getManualTransaction();
      const {started, release} = gateSql(gatedSelectSql);
      const firstPromise = transaction.run(gatedSelectSql);
      await started.promise;

      const waitingDrain = drainStream(transaction.runStream(selectSql));
      await flushMicrotasksAndEventLoop();

      transaction.end();
      const {error} = await waitingDrain;
      assert.ok(error);
      assert.strictEqual(error.message, 'Transaction has ended.');

      release.resolve();
      await firstPromise.catch(() => {});
      assert.strictEqual(getBeginTransactionRequests().length, 0);
    });

    it('does not deadlock when a stream is created but never read before another statement runs', async () => {
      await database.runTransactionAsync(async transaction => {
        const unreadStream = transaction.runStream(selectSql);
        const [rows] = await transaction.run(selectSql);
        assert.strictEqual(rows.length, 3);
        unreadStream.destroy();
        await transaction.commit();
      });
      assert.strictEqual(getBeginTransactionRequests().length, 0);
    });

    it('commits cleanly when a stream is created but never read before commit()', async () => {
      let attempts = 0;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        const unreadStream = transaction.runStream(selectSql);
        transaction.insert('NUMBERS', {NUM: 42, NAME: 'FortyTwo'});
        await transaction.commit();
        unreadStream.destroy();
      });

      assert.strictEqual(attempts, 1);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
      assert.strictEqual(getCommitRequests().length, 1);
      assert.strictEqual(getExecuteSqlRequests().length, 0);
    });

    it('allows subsequent statements or commit() when an unread stream is destroyed before they run', async () => {
      await database.runTransactionAsync(async transaction => {
        const unreadStream = transaction.runStream(selectSql);
        unreadStream.destroy();
        await flushMicrotasksAndEventLoop();
        const [rows] = await transaction.run(selectSql);
        assert.strictEqual(rows.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(getBeginTransactionRequests().length, 0);
      const sqlRequests = getExecuteSqlRequests();
      assert.strictEqual(sqlRequests.length, 1);
      assert.ok(sqlRequests[0].transaction?.begin?.readWrite);

      spannerMock.resetRequests();
      await database.runTransactionAsync(async transaction => {
        const unreadStream = transaction.runStream(selectSql);
        unreadStream.destroy();
        await flushMicrotasksAndEventLoop();
        transaction.insert('NUMBERS', {NUM: 43, NAME: 'FortyThree'});
        await transaction.commit();
      });

      assert.strictEqual(getBeginTransactionRequests().length, 1);
      assert.strictEqual(getExecuteSqlRequests().length, 0);
      assert.strictEqual(getCommitRequests().length, 1);
    });

    for (const api of ['runStream', 'createReadStream'] as const) {
      it(`marks first statement failed when an active inline-begin ${api}() is destroyed before returning a transaction ID`, async () => {
        const streamStarted = createDeferred();
        let gatedOnce = false;

        if (api === 'runStream') {
          streamingSqlHook = (call, defaultHandler) => {
            if (call.request?.sql === gatedSelectSql && !gatedOnce) {
              gatedOnce = true;
              streamStarted.resolve();
              call.on('cancelled', () => call.end());
              return;
            }
            defaultHandler();
          };
        } else {
          streamingReadHook = (call, defaultHandler) => {
            if (call.request?.table === validTable && !gatedOnce) {
              gatedOnce = true;
              streamStarted.resolve();
              call.on('cancelled', () => call.end());
              return;
            }
            defaultHandler();
          };
        }

        let attempts = 0;
        await database.runTransactionAsync(async transaction => {
          attempts++;
          if (attempts === 1) {
            const stream =
              api === 'runStream'
                ? transaction.runStream(gatedSelectSql)
                : transaction.createReadStream(validTable, readIdOptions);
            stream.on('data', () => {});
            stream.on('error', () => {});
            await streamStarted.promise;
            stream.destroy();
            await flushMicrotasksAndEventLoop();
          } else {
            const [rows1] =
              api === 'runStream'
                ? await transaction.run(gatedSelectSql)
                : await transaction.read(validTable, readIdOptions);
            assert.strictEqual(rows1.length, 3);
          }
          const [rows2] = await transaction.run(selectSql);
          assert.strictEqual(rows2.length, 3);
          await transaction.commit();
        });

        assert.strictEqual(attempts, 2);
        assert.strictEqual(getBeginTransactionRequests().length, 1);
      });
    }

    it('wakes a queued follower immediately when an active inline-begin stream is destroyed before returning a transaction ID', async () => {
      const streamStarted = createDeferred();
      const recordedSqls: string[] = [];
      let gatedOnce = false;

      streamingSqlHook = (call, defaultHandler) => {
        recordedSqls.push(call.request?.sql ?? '');
        if (call.request?.sql === gatedSelectSql && !gatedOnce) {
          gatedOnce = true;
          streamStarted.resolve();
          call.on('cancelled', () => call.end());
          return;
        }
        defaultHandler();
      };

      let attempts = 0;
      let followerErrorOnAttempt1!: ServiceError;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        if (attempts === 1) {
          const stream = transaction.runStream(gatedSelectSql);
          stream.on('data', () => {});
          stream.on('error', () => {});
          await streamStarted.promise;

          const followerPromise = transaction.run(selectSql).catch(err => {
            followerErrorOnAttempt1 = err as ServiceError;
            throw err;
          });
          await flushMicrotasksAndEventLoop();
          stream.destroy();
          await followerPromise;
          return;
        }
        const [rows1] = await transaction.run(gatedSelectSql);
        const [rows2] = await transaction.run(selectSql);
        assert.strictEqual(rows1.length, 3);
        assert.strictEqual(rows2.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 2);
      assert.ok(followerErrorOnAttempt1);
      assert.strictEqual(followerErrorOnAttempt1.code, grpc.status.ABORTED);
      assert.strictEqual(
        isFirstStatementFailedError(followerErrorOnAttempt1),
        true,
      );
      assert.strictEqual(getBeginTransactionRequests().length, 1);
      assert.deepStrictEqual(recordedSqls, [
        gatedSelectSql,
        gatedSelectSql,
        selectSql,
      ]);
    });
  });

  describe('genuine ABORTED and discarded callback-mode attempts', () => {
    it('fails queued waiters with the genuine ABORTED error and retries with explicit begin', async () => {
      const {started, release} = gateSql(gatedSelectSql, {
        once: true,
        onRelease: call => emitStreamError(call, createAbortedError()),
      });

      let attempts = 0;
      let waiterErrorOnAttempt1!: ServiceError;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        const query1 = transaction.run(gatedSelectSql);
        if (attempts === 1) {
          await started.promise;
        }
        const query2 = transaction.run(selectSql).catch(err => {
          if (attempts === 1) {
            waiterErrorOnAttempt1 = err as ServiceError;
          }
          throw err;
        });
        if (attempts === 1) {
          release.resolve();
        }
        const [[rows1], [rows2]] = await Promise.all([query1, query2]);
        assert.strictEqual(rows1.length, 3);
        assert.strictEqual(rows2.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 2);
      assert.ok(waiterErrorOnAttempt1);
      assert.strictEqual(waiterErrorOnAttempt1.code, grpc.status.ABORTED);
      assert.strictEqual(
        isFirstStatementFailedError(waiterErrorOnAttempt1),
        false,
      );
      assert.strictEqual(getBeginTransactionRequests().length, 1);
    });

    it('prevents subsequent statements from starting a new transaction after a caught genuine ABORTED error', async () => {
      const transaction = await getManualTransaction();
      const interceptedSqls: string[] = [];
      let abortedOnce = false;

      streamingSqlHook = (call, defaultHandler) => {
        interceptedSqls.push(call.request?.sql ?? '');
        if (call.request?.sql === gatedSelectSql && !abortedOnce) {
          abortedOnce = true;
          emitStreamError(
            call,
            createAbortedError('Transaction aborted', 2000),
          );
          return;
        }
        defaultHandler();
      };

      let firstError!: ServiceError;
      await assert.rejects(
        () => transaction.run(gatedSelectSql),
        (err: ServiceError) => {
          firstError = err;
          return err.code === grpc.status.ABORTED;
        },
      );
      assert.ok(firstError);

      let secondError!: ServiceError;
      await assert.rejects(
        () => transaction.run(selectSql),
        (err: ServiceError) => {
          secondError = err;
          return (
            err.code === grpc.status.ABORTED &&
            !isFirstStatementFailedError(err)
          );
        },
      );
      assert.ok(secondError);
      assert.notStrictEqual(secondError, firstError);
      assert.strictEqual(
        Object.getPrototypeOf(secondError),
        Object.getPrototypeOf(firstError),
      );
      assert.deepStrictEqual(
        secondError.metadata?.get(RETRY_INFO_BIN),
        firstError.metadata?.get(RETRY_INFO_BIN),
      );

      await assert.rejects(
        () => transaction.commit(),
        (err: ServiceError) =>
          err.code === grpc.status.ABORTED && !isFirstStatementFailedError(err),
      );
      assert.strictEqual(getBeginTransactionRequests().length, 0);
      assert.deepStrictEqual(interceptedSqls, [gatedSelectSql]);
    });

    it('fails commit() fast with the genuine ABORTED error and retries when Statement 1 ABORTED is swallowed in runTransactionAsync', async () => {
      let abortedOnce = false;
      streamingSqlHook = (call, defaultHandler) => {
        if (call.request?.sql === gatedSelectSql && !abortedOnce) {
          abortedOnce = true;
          emitStreamError(call, createAbortedError('Initial abort'));
          return;
        }
        defaultHandler();
      };

      let attempts = 0;
      let commitErrorOnAttempt1!: ServiceError;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        try {
          const [rows] = await transaction.run(gatedSelectSql);
          assert.strictEqual(rows.length, 3);
        } catch (err) {
          assert.strictEqual((err as ServiceError).code, grpc.status.ABORTED);
        }
        try {
          await transaction.commit();
        } catch (err) {
          if (attempts === 1) {
            commitErrorOnAttempt1 = err as ServiceError;
          }
          throw err;
        }
      });

      assert.strictEqual(attempts, 2);
      assert.ok(commitErrorOnAttempt1);
      assert.strictEqual(commitErrorOnAttempt1.code, grpc.status.ABORTED);
      assert.strictEqual(
        isFirstStatementFailedError(commitErrorOnAttempt1),
        false,
      );
      assert.strictEqual(getBeginTransactionRequests().length, 1);
      assert.strictEqual(getCommitRequests().length, 1);
    });

    for (const scenario of [
      {label: 'genuine ABORTED', makeError: () => createAbortedError()},
      {
        label: 'retryable INTERNAL (RST_STREAM)',
        makeError: () => createRetryableInternalError(),
      },
    ]) {
      it(`does not invoke stale queued waiter callbacks or emit end on discarded callback-mode attempt on ${scenario.label}`, async () => {
        const {started, release} = gateSql(gatedSelectSql, {
          once: true,
          onRelease: call => emitStreamError(call, scenario.makeError()),
        });

        let attempts = 0;
        const staleCallbacks: Array<[string, string | undefined]> = [];
        let discardedAttemptEnded = false;

        await runCallbackTransaction((transaction, done) => {
          const currentAttempt = ++attempts;
          if (currentAttempt === 1) {
            transaction.on('end', () => {
              discardedAttemptEnded = true;
            });
          }
          transaction.run(gatedSelectSql, queryErr => {
            if (currentAttempt === 1) {
              staleCallbacks.push(['owner', queryErr?.message]);
              return;
            }
            if (queryErr) {
              done(queryErr);
              return;
            }
            commitCallback(transaction, done);
          });
          if (currentAttempt === 1) {
            onDeferred(started, () => {
              transaction.run(selectSql, waiterErr => {
                staleCallbacks.push(['waiter', waiterErr?.message]);
              });
              transaction.commit(commitErr => {
                staleCallbacks.push(['commit', commitErr?.message]);
              });
              release.resolve();
            });
          }
        });
        await flushMicrotasksAndEventLoop();

        assert.strictEqual(attempts, 2);
        assert.deepStrictEqual(staleCallbacks, []);
        assert.strictEqual(discardedAttemptEnded, false);
        assert.strictEqual(getBeginTransactionRequests().length, 1);
      });
    }

    it('silences late run(), batchUpdate(), commit(), begin(), and queued rollback() callbacks on a discarded callback-mode attempt', async () => {
      const {started, release} = gateSql(gatedSelectSql, {
        once: true,
        onRelease: call => emitStreamError(call, createAbortedError()),
      });

      let attempts = 0;
      let discardedTransaction!: Transaction;
      const staleCallbacks: Array<[string, string | undefined]> = [];

      await runCallbackTransaction((transaction, done) => {
        const currentAttempt = ++attempts;
        if (currentAttempt === 1) {
          discardedTransaction = transaction;
          transaction.run(gatedSelectSql, queryErr => {
            staleCallbacks.push(['owner', queryErr?.message]);
          });
          onDeferred(started, () => {
            transaction.rollback(rollbackErr => {
              staleCallbacks.push(['rollback', rollbackErr?.message]);
            });
            release.resolve();
          });
          return;
        }

        discardedTransaction.run(selectSql, lateErr => {
          staleCallbacks.push(['lateRun', lateErr?.message]);
        });
        discardedTransaction.batchUpdate([insertSql], lateErr => {
          staleCallbacks.push(['lateBatch', lateErr?.message]);
        });
        discardedTransaction.commit(lateErr => {
          staleCallbacks.push(['lateCommit', lateErr?.message]);
        });
        discardedTransaction.begin(lateErr => {
          staleCallbacks.push(['lateBegin', lateErr?.message]);
        });
        runSelectAndCommitCallback(transaction, done);
      });
      await flushMicrotasksAndEventLoop();

      assert.strictEqual(attempts, 2);
      assert.deepStrictEqual(staleCallbacks, []);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
      assert.strictEqual(getRollbackRequests().length, 0);
    });
  });

  describe('manual transactions and explicit begin()', () => {
    it('fails subsequent statements and commit fast with FAILED_PRECONDITION on manual getTransaction() after inline-begin failure', async () => {
      const transaction = await getManualTransaction();
      let initialError!: ServiceError;
      const isManualFirstStatementError = (err: ServiceError): boolean =>
        err.code === grpc.status.FAILED_PRECONDITION &&
        !isFirstStatementFailedError(err) &&
        err.message.includes('transaction.begin()') &&
        (err as ErrorWithCause).cause === initialError;

      await assert.rejects(
        () => transaction.run(invalidSql),
        (err: ServiceError) => {
          initialError = err;
          return err.code === grpc.status.NOT_FOUND;
        },
      );
      assert.ok(initialError);
      assert.strictEqual(beginSpy.callCount, 0);
      assert.strictEqual(getBeginTransactionRequests().length, 0);

      await assert.rejects(
        () => transaction.run(selectSql),
        isManualFirstStatementError,
      );
      await assert.rejects(
        () => transaction.batchUpdate([insertSql]),
        isManualFirstStatementError,
      );
      const {error: streamError} = await drainStream(
        transaction.runStream(selectSql),
      );
      assert.ok(streamError);
      assert.strictEqual(isManualFirstStatementError(streamError), true);

      const {error: readStreamError} = await drainStream(
        transaction.createReadStream(validTable, readIdOptions),
      );
      assert.ok(readStreamError);
      assert.strictEqual(isManualFirstStatementError(readStreamError), true);

      transaction.insert('NUMBERS', {NUM: 9, NAME: 'Nine'});
      await assert.rejects(
        () => transaction.commit(),
        isManualFirstStatementError,
      );

      assert.strictEqual(getBeginTransactionRequests().length, 0);
      assert.strictEqual(getCommitRequests().length, 0);
      assert.deepStrictEqual(
        getExecuteSqlRequests().map(request => request.sql),
        [invalidSql],
      );
    });

    it('allows catch-and-continue on manual getTransaction() when begin() was called explicitly upfront', async () => {
      const transaction = await getManualTransaction();
      await transaction.begin();
      await assert.rejects(() => transaction.run(invalidSql), expectNotFound);
      const [rows] = await transaction.run(selectSql);
      assert.strictEqual(rows.length, 3);
      await transaction.commit();
      assert.strictEqual(getBeginTransactionRequests().length, 1);
    });

    it('rejects run(), commit(), and batchUpdate() when called after transaction.end()', async () => {
      const transaction = await getManualTransaction();
      transaction.end();
      await assert.rejects(
        () => transaction.run(selectSql),
        (err: Error) => err.message === 'Transaction has ended.',
      );
      await assert.rejects(
        () => transaction.commit(),
        (err: Error) => err.message === 'Transaction has ended.',
      );
      await assert.rejects(
        () => transaction.batchUpdate([insertSql]),
        (err: BatchServiceError) =>
          err.message === 'Transaction has ended.' &&
          Array.isArray(err.rowCounts) &&
          err.rowCounts.length === 0,
      );
      assert.strictEqual(getBeginTransactionRequests().length, 0);
      assert.strictEqual(getCommitRequests().length, 0);
      assert.strictEqual(getExecuteSqlRequests().length, 0);
    });

    it('fails explicit begin() fast after a failed first statement in runTransactionAsync and retries cleanly', async () => {
      let attempts = 0;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        try {
          await transaction.run(invalidSql);
        } catch (err) {
          assert.strictEqual((err as ServiceError).code, grpc.status.NOT_FOUND);
          if (!transaction.id) {
            await transaction.begin();
          }
        }
        const [rows] = await transaction.run(selectSql);
        assert.strictEqual(rows.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 2);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
    });

    it('rejects explicit begin() after a failed first statement or after end() on manual getTransaction()', async () => {
      const transaction1 = await getManualTransaction();
      const transaction2 = await getManualTransaction();

      let initialError!: ServiceError;
      await assert.rejects(
        () => transaction1.run(invalidSql),
        (err: ServiceError) => {
          initialError = err;
          return err.code === grpc.status.NOT_FOUND;
        },
      );
      await assert.rejects(
        () => transaction1.begin(),
        (err: ServiceError) =>
          err.code === grpc.status.FAILED_PRECONDITION &&
          !isFirstStatementFailedError(err) &&
          (err as ErrorWithCause).cause === initialError,
      );

      transaction2.end();
      await assert.rejects(
        () => transaction2.begin(),
        (err: Error) => err.message === 'Transaction has ended.',
      );
      assert.strictEqual(getBeginTransactionRequests().length, 0);
    });

    it('rejects begin() with Transaction has ended when end() is called while BeginTransaction is in flight', async () => {
      const transaction = await getManualTransaction();
      const beginStarted = createDeferred();
      const releaseBegin = createDeferred();
      beginTransactionHook = (_call, respond) => {
        beginStarted.resolve();
        onDeferred(releaseBegin, () => {
          respond(
            null,
            v1.Transaction.create({id: Buffer.from('late-begin-tx')}),
          );
        });
      };

      const beginPromise = transaction.begin();
      await beginStarted.promise;
      transaction.end();
      releaseBegin.resolve();

      await assert.rejects(
        () => beginPromise,
        (err: Error) => err.message === 'Transaction has ended.',
      );
      assert.strictEqual(transaction.id, undefined);
    });

    it('propagates retryable UNAVAILABLE from explicit BeginTransaction without falling back to inline begin or mutating shared error across waiters', async () => {
      const transaction = await getManualTransaction();
      const beginStarted = createDeferred();
      const releaseBegin = createDeferred();
      let beginCalls = 0;

      beginTransactionHook = (_call, respond) => {
        beginCalls++;
        beginStarted.resolve();
        onDeferred(releaseBegin, () => {
          respond(
            createServiceError('Service unavailable', grpc.status.UNAVAILABLE),
          );
        });
      };

      const beginPromise = transaction.begin({retry: null});
      await beginStarted.promise;

      const batchPromise = transaction.batchUpdate([insertSql]);
      const runPromise = transaction.run(selectSql);
      const streamDrain = drainStream(transaction.runStream(selectSql));
      await flushMicrotasksAndEventLoop();
      releaseBegin.resolve();

      let batchError!: BatchServiceError;
      let runError!: BatchServiceError;
      await beginPromise.catch(() => {});
      await batchPromise.catch(err => {
        batchError = err;
      });
      await runPromise.catch(err => {
        runError = err;
      });
      const {error: streamError} = await streamDrain;

      assert.strictEqual(beginCalls, 1);
      assert.strictEqual(batchError.code, grpc.status.UNAVAILABLE);
      assert.deepStrictEqual(batchError.rowCounts, []);
      assert.strictEqual(runError.code, grpc.status.UNAVAILABLE);
      assert.strictEqual(runError.rowCounts, undefined);
      assert.ok(streamError);
      assert.strictEqual(streamError.code, grpc.status.UNAVAILABLE);
      assert.strictEqual(getExecuteSqlRequests().length, 0);
    });

    it('fails begin() with INTERNAL when explicit BeginTransaction returns an empty transaction ID', async () => {
      const transaction = await getManualTransaction();
      beginTransactionHook = (_call, respond) => {
        respond(null, v1.Transaction.create({id: Buffer.alloc(0)}));
      };
      await assert.rejects(
        () => transaction.begin(),
        expectCode(grpc.status.INTERNAL),
      );
      assert.strictEqual(transaction.id, undefined);
    });

    it('queues begin() behind an in-flight inline-begin statement without sending a second BeginTransaction RPC', async () => {
      const transaction = await getManualTransaction();
      const {started, release} = gateSql(gatedSelectSql);
      const queryPromise = transaction.run(gatedSelectSql);
      await started.promise;

      const beginPromise = transaction.begin();
      release.resolve();

      const [[rows], [beginMetadata]] = await Promise.all([
        queryPromise,
        beginPromise,
      ]);
      assert.strictEqual(rows.length, 3);
      assert.ok(transaction.id);
      assert.deepStrictEqual(beginMetadata.id, transaction.id);
      await transaction.commit();

      assert.strictEqual(getBeginTransactionRequests().length, 0);
      assert.strictEqual(getCommitRequests().length, 1);
    });

    it('fails queued begin() with FAILED_PRECONDITION when in-flight inline-begin statement fails on manual getTransaction()', async () => {
      const transaction = await getManualTransaction();
      const {started, release} = gateSql(invalidSql);
      let initialError!: ServiceError;
      const queryPromise = transaction.run(invalidSql).catch(err => {
        initialError = err as ServiceError;
      });
      await started.promise;

      const beginPromise = transaction.begin();
      release.resolve();

      await queryPromise;
      assert.ok(initialError);
      await assert.rejects(
        () => beginPromise,
        (err: ServiceError) =>
          err.code === grpc.status.FAILED_PRECONDITION &&
          !isFirstStatementFailedError(err) &&
          (err as ErrorWithCause).cause === initialError,
      );
      assert.strictEqual(getBeginTransactionRequests().length, 0);
    });

    it('intercepts queued begin() in callback-mode runTransaction when in-flight inline-begin statement fails and retries cleanly', async () => {
      const {started, release} = gateSql(invalidSql, {once: true});
      let attempts = 0;
      const staleCallbacks: Array<string | undefined> = [];

      await runCallbackTransaction((transaction, done) => {
        const currentAttempt = ++attempts;
        if (currentAttempt === 1) {
          transaction.run(invalidSql, () => {});
          onDeferred(started, () => {
            transaction.begin(beginErr => {
              staleCallbacks.push(beginErr?.message);
            });
            release.resolve();
          });
          return;
        }
        runSelectAndCommitCallback(transaction, done);
      });
      await flushMicrotasksAndEventLoop();

      assert.strictEqual(attempts, 2);
      assert.deepStrictEqual(staleCallbacks, []);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
    });
  });

  describe('batchUpdate edge cases', () => {
    it('keeps batchUpdate transaction active when statement 0 succeeds and statement 1 fails', async () => {
      let attempts = 0;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        await assert.rejects(
          () => transaction.batchUpdate([insertSql, invalidSql]),
          (err: BatchServiceError) =>
            err.code === grpc.status.NOT_FOUND &&
            Array.isArray(err.rowCounts) &&
            err.rowCounts.length === 1 &&
            err.rowCounts[0] === 1,
        );
        assert.ok(transaction.id);
        const [rows] = await transaction.run(selectSql);
        assert.strictEqual(rows.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 1);
      assert.strictEqual(getBeginTransactionRequests().length, 0);
    });

    it('retries with explicit begin when batchUpdate fails on statement 0 and caller continues', async () => {
      let attempts = 0;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        await assert.rejects(
          () => transaction.batchUpdate([invalidSql, insertSql]),
          (err: BatchServiceError) =>
            err.code === grpc.status.NOT_FOUND &&
            Array.isArray(err.rowCounts) &&
            err.rowCounts.length === 0,
        );
        const [rows] = await transaction.run(selectSql);
        assert.strictEqual(rows.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 2);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
    });

    it('retries with explicit begin when batchUpdate fails with an RPC-level error and caller continues', async () => {
      let batchCalls = 0;
      executeBatchDmlHook = (_call, respond, defaultHandler) => {
        batchCalls++;
        if (batchCalls === 1) {
          respond(
            createServiceError('Bad batch', grpc.status.INVALID_ARGUMENT),
          );
          return;
        }
        defaultHandler();
      };

      let attempts = 0;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        try {
          await transaction.batchUpdate([insertSql]);
        } catch (err) {
          assert.strictEqual(
            (err as ServiceError).code,
            grpc.status.INVALID_ARGUMENT,
          );
        }
        const [rows] = await transaction.run(selectSql);
        assert.strictEqual(rows.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 2);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
    });

    it('does not wake waiters to send doomed RPCs when batchUpdate returns a transaction ID on statement 0 and ABORTED on statement 1', async () => {
      const batchStarted = createDeferred();
      const releaseBatch = createDeferred();
      const abortedBatchTransactionId = Buffer.from('batch-partial-abort-tx');
      let batchCalls = 0;

      executeBatchDmlHook = (_call, respond, defaultHandler) => {
        batchCalls++;
        if (batchCalls === 1) {
          batchStarted.resolve();
          onDeferred(releaseBatch, () => {
            respond(
              null,
              createBatchAbortedResponse('Aborted on second statement', [
                {
                  metadata: {transaction: {id: abortedBatchTransactionId}},
                  stats: {rowCountExact: 1},
                },
              ]),
            );
          });
          return;
        }
        defaultHandler();
      };

      let attempts = 0;
      let waiterErrorOnAttempt1!: BatchServiceError;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        const batchPromise = transaction.batchUpdate([insertSql, updateSql]);
        if (attempts === 1) {
          await batchStarted.promise;
        }
        const queryPromise = transaction.run(selectSql).catch(err => {
          if (attempts === 1) {
            waiterErrorOnAttempt1 = err as BatchServiceError;
          }
          throw err;
        });
        if (attempts === 1) {
          releaseBatch.resolve();
        }
        const [[rowCounts], [rows]] = await Promise.all([
          batchPromise,
          queryPromise,
        ]);
        assert.deepStrictEqual(rowCounts, [1, 1]);
        assert.strictEqual(rows.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 2);
      assert.ok(waiterErrorOnAttempt1);
      assert.strictEqual(waiterErrorOnAttempt1.code, grpc.status.ABORTED);
      assert.strictEqual(waiterErrorOnAttempt1.rowCounts, undefined);
      assert.deepStrictEqual(
        getExecuteSqlRequests().map(request => request.sql),
        [selectSql],
      );
      const beginRequests = getBeginTransactionRequests();
      assert.strictEqual(beginRequests.length, 1);
      assert.deepStrictEqual(
        beginRequests[0].options?.readWrite
          ?.multiplexedSessionPreviousTransactionId,
        abortedBatchTransactionId,
      );
    });

    it('retries in callback-mode runTransaction when batchUpdate returns ABORTED status', async () => {
      let batchCalls = 0;
      executeBatchDmlHook = (_call, respond, defaultHandler) => {
        batchCalls++;
        if (batchCalls === 1) {
          respond(null, createBatchAbortedResponse('Aborted on statement 0'));
          return;
        }
        defaultHandler();
      };

      let attempts = 0;
      await runCallbackTransaction((transaction, done) => {
        attempts++;
        transaction.batchUpdate([insertSql], (batchErr, rowCounts) => {
          if (batchErr) {
            done(batchErr);
            return;
          }
          tryCallback(done, () => {
            assert.deepStrictEqual(rowCounts, [1]);
            commitCallback(transaction, done);
          });
        });
      });

      assert.strictEqual(attempts, 2);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
    });
  });

  describe('mid-stream failures, rollback, missing IDs, and client-side errors', () => {
    for (const api of ['runStream', 'createReadStream'] as const) {
      it(`extracts transaction ID eagerly on ${api}() when chunk 1 has no resumeToken and chunk 2 fails with UNAVAILABLE`, async () => {
        const recordedTransactions: Array<
          v1.ITransactionSelector | null | undefined
        > = [];
        let inlineTransactionId!: Uint8Array;

        const handleEagerChunk = <
          RequestType extends {
            session?: string | null;
            transaction?: v1.ITransactionSelector | null;
          },
        >(
          call: grpc.ServerWritableStream<RequestType, v1.PartialResultSet>,
        ) => {
          recordedTransactions.push(call.request?.transaction);
          if (recordedTransactions.length === 1) {
            inlineTransactionId = createMockTransactionId(
              call.request!.session!,
              call.request!.transaction!.begin!,
            );
            call.write(
              createChunk('row-1', {transactionId: inlineTransactionId}),
            );
            emitUnavailable(call);
            return;
          }
          call.write(
            createChunk('row-1', {
              transactionId: inlineTransactionId,
              resumeToken: Buffer.from('tok-1'),
              last: true,
            }),
          );
          call.end();
        };

        if (api === 'runStream') {
          streamingSqlHook = (call, defaultHandler) => {
            if (call.request?.sql === gatedSelectSql) {
              handleEagerChunk(call);
            } else {
              defaultHandler();
            }
          };
        } else {
          streamingReadHook = (call, defaultHandler) => {
            if (call.request?.table === validTable) {
              handleEagerChunk(call);
            } else {
              defaultHandler();
            }
          };
        }

        await database.runTransactionAsync(async transaction => {
          const stream =
            api === 'runStream'
              ? transaction.runStream(gatedSelectSql)
              : transaction.createReadStream(validTable, readNameOptions);
          const rows = await drainStreamOrThrow(stream);
          assert.strictEqual(rows.length, 1);
          assert.deepStrictEqual(transaction.id, inlineTransactionId);
          await transaction.commit();
        });

        assert.strictEqual(recordedTransactions.length, 2);
        assert.ok(recordedTransactions[0]?.begin?.readWrite);
        assert.strictEqual(recordedTransactions[1]?.begin, undefined);
        assert.deepStrictEqual(
          recordedTransactions[1]?.id,
          inlineTransactionId,
        );
        assert.strictEqual(getBeginTransactionRequests().length, 0);
      });
    }

    it('extracts transaction ID eagerly on run() multi-chunk path when chunk 1 has no resumeToken and chunk 2 fails with UNAVAILABLE', async () => {
      const recordedRequests: v1.ExecuteSqlRequest[] = [];
      let inlineTransactionId!: Uint8Array;

      streamingSqlHook = (call, defaultHandler) => {
        if (call.request?.sql !== gatedSelectSql) {
          defaultHandler();
          return;
        }
        recordedRequests.push(call.request);
        if (recordedRequests.length === 1) {
          inlineTransactionId = createMockTransactionId(
            call.request.session!,
            call.request.transaction!.begin!,
          );
          call.write(
            createChunk('row-1', {transactionId: inlineTransactionId}),
          );
          call.write(createChunk('row-2'));
          emitUnavailable(call);
          return;
        }
        call.write(createChunk('row-1', {withMetadata: true}));
        call.write(createChunk('row-2', {last: true}));
        call.end();
      };

      let rows: unknown[] = [];
      await database.runTransactionAsync(async transaction => {
        [rows] = await transaction.run(gatedSelectSql);
        await transaction.commit();
      });

      assert.deepStrictEqual(rowNames(rows), ['row-1', 'row-2']);
      assert.strictEqual(recordedRequests.length, 2);
      assert.ok(recordedRequests[0].transaction?.begin?.readWrite);
      assert.strictEqual(recordedRequests[1].transaction?.begin, undefined);
      assert.deepStrictEqual(
        recordedRequests[1].transaction?.id,
        inlineTransactionId,
      );
      assert.strictEqual(getBeginTransactionRequests().length, 0);
    });

    for (const api of ['run', 'runStream'] as const) {
      it(`resumes ${api}() with transaction ID and resumeToken without duplicating rows after chunk 2 UNAVAILABLE`, async () => {
        const recordedRequests: v1.ExecuteSqlRequest[] = [];
        let inlineTransactionId!: Uint8Array;

        streamingSqlHook = (call, defaultHandler) => {
          if (call.request?.sql !== gatedSelectSql) {
            defaultHandler();
            return;
          }
          recordedRequests.push(call.request);
          if (recordedRequests.length === 1) {
            inlineTransactionId = createMockTransactionId(
              call.request.session!,
              call.request.transaction!.begin!,
            );
            call.write(
              createChunk('row-1', {
                transactionId: inlineTransactionId,
                resumeToken: Buffer.from('tok-1'),
              }),
            );
            call.write(createChunk('row-2'));
            emitUnavailable(call);
            return;
          }
          call.write(createChunk('row-2', {last: true}));
          call.end();
        };

        let rows: unknown[] = [];
        await database.runTransactionAsync(async transaction => {
          rows =
            api === 'run'
              ? (await transaction.run(gatedSelectSql))[0]
              : await drainStreamOrThrow(transaction.runStream(gatedSelectSql));
          await transaction.commit();
        });

        assert.deepStrictEqual(rowNames(rows), ['row-1', 'row-2']);
        assert.strictEqual(recordedRequests.length, 2);
        assert.strictEqual(recordedRequests[1].transaction?.begin, undefined);
        assert.deepStrictEqual(
          recordedRequests[1].transaction?.id,
          inlineTransactionId,
        );
        assert.strictEqual(
          Buffer.from(recordedRequests[1].resumeToken as Uint8Array).toString(),
          'tok-1',
        );
        assert.strictEqual(getBeginTransactionRequests().length, 0);
      });
    }

    it('resumes createReadStream() with transaction ID and resumeToken after mid-stream RST_STREAM', async () => {
      const recordedRequests: v1.ReadRequest[] = [];
      let inlineTransactionId!: Uint8Array;

      streamingReadHook = (call, defaultHandler) => {
        if (call.request?.table !== validTable) {
          defaultHandler();
          return;
        }
        recordedRequests.push(call.request);
        if (recordedRequests.length === 1) {
          inlineTransactionId = createMockTransactionId(
            call.request.session!,
            call.request.transaction!.begin!,
          );
          call.write(
            createChunk('row-1', {
              transactionId: inlineTransactionId,
              resumeToken: Buffer.from('read-tok-1'),
            }),
          );
          call.write(createChunk('row-2'));
          emitStreamError(call, createRetryableInternalError());
          return;
        }
        call.write(createChunk('row-2', {last: true}));
        call.end();
      };

      let rows: unknown[] = [];
      await database.runTransactionAsync(async transaction => {
        rows = await drainStreamOrThrow(
          transaction.createReadStream(validTable, readNameOptions),
        );
        await transaction.commit();
      });

      assert.deepStrictEqual(rowNames(rows), ['row-1', 'row-2']);
      assert.strictEqual(recordedRequests.length, 2);
      assert.ok(recordedRequests[0].transaction?.begin?.readWrite);
      assert.strictEqual(recordedRequests[1].transaction?.begin, undefined);
      assert.deepStrictEqual(
        recordedRequests[1].transaction?.id,
        inlineTransactionId,
      );
      assert.strictEqual(
        Buffer.from(recordedRequests[1].resumeToken as Uint8Array).toString(),
        'read-tok-1',
      );
      assert.strictEqual(getBeginTransactionRequests().length, 0);
      assert.strictEqual(getCommitRequests().length, 1);
    });

    it('keeps transaction active when a non-retryable error occurs after chunk 1 returned a transaction ID without a resumeToken', async () => {
      let inlineTransactionId!: Uint8Array;
      let attempts = 0;

      streamingSqlHook = (call, defaultHandler) => {
        if (call.request?.sql === gatedSelectSql) {
          inlineTransactionId = createMockTransactionId(
            call.request.session!,
            call.request.transaction!.begin!,
          );
          call.write(
            createChunk('row-1', {transactionId: inlineTransactionId}),
          );
          emitStreamError(
            call,
            createServiceError('Mid-stream failure', grpc.status.DATA_LOSS),
          );
          return;
        }
        defaultHandler();
      };

      await database.runTransactionAsync(async transaction => {
        attempts++;
        const {error} = await drainStream(
          transaction.runStream(gatedSelectSql),
        );
        assert.ok(error);
        assert.strictEqual(error.code, grpc.status.DATA_LOSS);
        assert.deepStrictEqual(transaction.id, inlineTransactionId);
        const [rows] = await transaction.run(selectSql);
        assert.strictEqual(rows.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 1);
      assert.strictEqual(getBeginTransactionRequests().length, 0);
    });

    it('keeps transaction active when runUpdate() fails mid-stream after chunk 1 returned a transaction ID', async () => {
      let inlineTransactionId!: Uint8Array;
      streamingSqlHook = (call, defaultHandler) => {
        if (
          call.request?.sql === insertSql &&
          call.request.transaction?.begin
        ) {
          inlineTransactionId = createMockTransactionId(
            call.request.session!,
            call.request.transaction.begin,
          );
          call.write(
            v1.PartialResultSet.create({
              metadata: {
                rowType: {fields: []},
                transaction: {id: inlineTransactionId},
              },
            }),
          );
          emitStreamError(
            call,
            createServiceError('Mid-stream DML error', grpc.status.INTERNAL),
          );
          return;
        }
        defaultHandler();
      };

      let attempts = 0;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        await assert.rejects(
          () => transaction.runUpdate(insertSql),
          expectCode(grpc.status.INTERNAL),
        );
        assert.deepStrictEqual(transaction.id, inlineTransactionId);
        const [rows] = await transaction.run(selectSql);
        assert.strictEqual(rows.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 1);
      assert.strictEqual(getBeginTransactionRequests().length, 0);
    });

    it('carries multiplexedSessionPreviousTransactionId on retry when ABORTED happens mid-stream after chunk 1 returned a transaction ID', async () => {
      let inlineTransactionId!: Uint8Array;
      let abortedOnce = false;

      streamingSqlHook = (call, defaultHandler) => {
        if (call.request?.sql === gatedSelectSql && !abortedOnce) {
          abortedOnce = true;
          inlineTransactionId = createMockTransactionId(
            call.request.session!,
            call.request.transaction!.begin!,
          );
          call.write(
            createChunk('row-1', {transactionId: inlineTransactionId}),
          );
          emitStreamError(call, createAbortedError('Aborted mid-stream'));
          return;
        }
        defaultHandler();
      };

      let attempts = 0;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        const [rows] = await transaction.run(gatedSelectSql);
        assert.strictEqual(rows.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 2);
      const beginRequests = getBeginTransactionRequests();
      assert.strictEqual(beginRequests.length, 1);
      assert.deepStrictEqual(
        beginRequests[0].options?.readWrite
          ?.multiplexedSessionPreviousTransactionId,
        inlineTransactionId,
      );
    });

    it('retains multiplexedSessionPreviousTransactionId across an ABORTED explicit BeginTransaction retry', async () => {
      let inlineTransactionId!: Uint8Array;
      const recordedBeginRequests: v1.BeginTransactionRequest[] = [];
      let abortedSqlOnce = false;
      let abortedBeginOnce = false;

      streamingSqlHook = (call, defaultHandler) => {
        if (call.request?.sql === gatedSelectSql && !abortedSqlOnce) {
          abortedSqlOnce = true;
          inlineTransactionId = createMockTransactionId(
            call.request.session!,
            call.request.transaction!.begin!,
          );
          call.write(
            createChunk('row-1', {transactionId: inlineTransactionId}),
          );
          emitStreamError(call, createAbortedError('Aborted mid-stream'));
          return;
        }
        defaultHandler();
      };

      beginTransactionHook = (call, respond, defaultHandler) => {
        recordedBeginRequests.push(call.request);
        if (!abortedBeginOnce) {
          abortedBeginOnce = true;
          respond(createAbortedError('Begin aborted'));
          return;
        }
        defaultHandler();
      };

      let runFnAttempts = 0;
      await database.runTransactionAsync(async transaction => {
        runFnAttempts++;
        const [rows] = await transaction.run(gatedSelectSql);
        assert.strictEqual(rows.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(runFnAttempts, 2);
      assert.strictEqual(recordedBeginRequests.length, 2);
      assert.deepStrictEqual(
        recordedBeginRequests[0].options?.readWrite
          ?.multiplexedSessionPreviousTransactionId,
        inlineTransactionId,
      );
      assert.deepStrictEqual(
        recordedBeginRequests[1].options?.readWrite
          ?.multiplexedSessionPreviousTransactionId,
        inlineTransactionId,
      );
    });

    it('keeps queued waiters waiting across transient UNAVAILABLE before chunk 1 and executes them on the inline-begin transaction once retry succeeds', async () => {
      const started = createDeferred();
      const release = createDeferred();
      const recordedRequests: v1.ExecuteSqlRequest[] = [];
      let sqlCalls = 0;

      streamingSqlHook = (call, defaultHandler) => {
        if (call.request) {
          recordedRequests.push(call.request);
        }
        if (call.request?.sql === gatedSelectSql && sqlCalls === 0) {
          sqlCalls++;
          started.resolve();
          onDeferred(release, () => emitUnavailable(call));
          return;
        }
        defaultHandler();
      };

      let attempts = 0;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        const query1 = transaction.run(gatedSelectSql);
        await started.promise;
        const query2 = transaction.run(selectSql);
        release.resolve();
        const [[rows1], [rows2]] = await Promise.all([query1, query2]);
        assert.strictEqual(rows1.length, 3);
        assert.strictEqual(rows2.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 1);
      assert.strictEqual(getBeginTransactionRequests().length, 0);
      assert.deepStrictEqual(
        recordedRequests.map(request => request.sql),
        [gatedSelectSql, gatedSelectSql, selectSql],
      );
      assert.ok(recordedRequests[0].transaction?.begin?.readWrite);
      assert.ok(recordedRequests[1].transaction?.begin?.readWrite);
      assert.strictEqual(recordedRequests[2].transaction?.begin, undefined);
      assert.ok(recordedRequests[2].transaction?.id);
    });

    it('retries with explicit begin when first statement hits UNAVAILABLE then ABORTED on stream retry', async () => {
      const recordedRequests: v1.ExecuteSqlRequest[] = [];
      streamingSqlHook = (call, defaultHandler) => {
        if (call.request?.sql !== gatedSelectSql) {
          defaultHandler();
          return;
        }
        recordedRequests.push(call.request);
        if (recordedRequests.length === 1) {
          emitUnavailable(call);
          return;
        }
        if (recordedRequests.length === 2) {
          emitStreamError(call, createAbortedError());
          return;
        }
        defaultHandler();
      };

      let attempts = 0;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        const [rows] = await transaction.run(gatedSelectSql);
        assert.strictEqual(rows.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 2);
      assert.strictEqual(recordedRequests.length, 3);
      assert.ok(recordedRequests[0].transaction?.begin?.readWrite);
      assert.ok(recordedRequests[1].transaction?.begin?.readWrite);
      assert.ok(recordedRequests[2].transaction?.id);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
    });

    it('retries with explicit begin when read() hits UNAVAILABLE then ABORTED and caller swallows ABORTED before commit()', async () => {
      const recordedReadRequests: v1.ReadRequest[] = [];
      streamingReadHook = (call, defaultHandler) => {
        if (call.request?.table !== validTable) {
          defaultHandler();
          return;
        }
        recordedReadRequests.push(call.request);
        if (recordedReadRequests.length === 1) {
          emitUnavailable(call);
          return;
        }
        if (recordedReadRequests.length === 2) {
          emitStreamError(call, createAbortedError());
          return;
        }
        defaultHandler();
      };

      let attempts = 0;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        try {
          const [rows] = await transaction.read(validTable, readIdOptions);
          assert.strictEqual(rows.length, 3);
        } catch (err) {
          assert.strictEqual((err as ServiceError).code, grpc.status.ABORTED);
        }
        await transaction.commit();
      });

      assert.strictEqual(attempts, 2);
      assert.strictEqual(recordedReadRequests.length, 3);
      assert.ok(recordedReadRequests[0].transaction?.begin?.readWrite);
      assert.ok(recordedReadRequests[1].transaction?.begin?.readWrite);
      assert.ok(recordedReadRequests[2].transaction?.id);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
      assert.strictEqual(getCommitRequests().length, 1);
    });

    it('retries with explicit begin when UNAVAILABLE exhausts maxResumeRetries on first statement and caller catches and continues', async () => {
      let unavailableCount = 0;
      streamingSqlHook = (call, defaultHandler) => {
        if (
          call.request?.sql === gatedSelectSql &&
          call.request.transaction?.begin
        ) {
          unavailableCount++;
          emitUnavailable(call);
          return;
        }
        defaultHandler();
      };

      let attempts = 0;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        try {
          await transaction.run({sql: gatedSelectSql, maxResumeRetries: 1});
        } catch (err) {
          assert.strictEqual(
            (err as ServiceError).code,
            grpc.status.UNAVAILABLE,
          );
        }
        const [rows] = await transaction.run(selectSql);
        assert.strictEqual(rows.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 2);
      assert.strictEqual(unavailableCount, 2);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
    });

    it('rolls back server transaction when rollback() is called while inline-begin is in flight and succeeds', async () => {
      const transaction = await getManualTransaction();
      const {started, release} = gateSql(gatedSelectSql);
      const queryPromise = transaction.run(gatedSelectSql);
      await started.promise;

      const rollbackPromise = transaction.rollback();
      release.resolve();
      await queryPromise;
      await rollbackPromise;

      assert.strictEqual(transaction.ended, true);
      assert.strictEqual(getRollbackRequests().length, 1);
      assert.deepStrictEqual(
        getRollbackRequests()[0].transactionId,
        transaction.id,
      );
    });

    it('ends cleanly without sending Rollback RPC when rollback() is called while inline-begin is in flight and fails', async () => {
      const transaction = await getManualTransaction();
      const {started, release} = gateSql(invalidSql);
      const queryPromise = transaction.run(invalidSql).catch(() => {});
      await started.promise;

      const rollbackPromise = transaction.rollback();
      release.resolve();
      await queryPromise;
      await rollbackPromise;

      assert.strictEqual(transaction.ended, true);
      assert.strictEqual(getRollbackRequests().length, 0);
    });

    it('ends cleanly without retrying when rollback() is queued behind a failing non-ABORTED first statement in callback-mode runTransaction', async () => {
      const {started, release} = gateSql(invalidSql);
      let attempts = 0;
      let queryErrorCode: number | undefined;

      await runCallbackTransaction((transaction, done) => {
        attempts++;
        transaction.run(invalidSql, queryErr => {
          queryErrorCode = queryErr?.code;
        });
        onDeferred(started, () => {
          transaction.rollback(rollbackErr => done(rollbackErr ?? undefined));
          release.resolve();
        });
      });
      await flushMicrotasksAndEventLoop();

      assert.strictEqual(attempts, 1);
      assert.strictEqual(queryErrorCode, grpc.status.NOT_FOUND);
      assert.strictEqual(beginSpy.callCount, 0);
      assert.strictEqual(getBeginTransactionRequests().length, 0);
      assert.strictEqual(getRollbackRequests().length, 0);
    });

    it('treats an empty Buffer transaction ID from inline begin as missing and retries with explicit begin', async () => {
      let returnedEmptyIdOnce = false;
      streamingSqlHook = (call, defaultHandler) => {
        if (call.request?.sql === gatedSelectSql && !returnedEmptyIdOnce) {
          returnedEmptyIdOnce = true;
          call.write(
            createChunk('row-1', {
              transactionId: Buffer.alloc(0),
              resumeToken: Buffer.from('tok-1'),
              last: true,
            }),
          );
          call.end();
          return;
        }
        defaultHandler();
      };

      let attempts = 0;
      await database.runTransactionAsync(async transaction => {
        attempts++;
        const [rows1] = await transaction.run(gatedSelectSql);
        assert.ok(rows1.length >= 1);
        const [rows2] = await transaction.run(selectSql);
        assert.strictEqual(rows2.length, 3);
        await transaction.commit();
      });

      assert.strictEqual(attempts, 2);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
    });

    it('treats empty transaction ID on runUpdate() and batchUpdate() as missing and retries with explicit begin', async () => {
      let returnedEmptyOnDml = false;
      streamingSqlHook = (call, defaultHandler) => {
        if (
          call.request?.sql === insertSql &&
          call.request.transaction?.begin &&
          !returnedEmptyOnDml
        ) {
          returnedEmptyOnDml = true;
          call.write(
            v1.PartialResultSet.create({
              metadata: {
                rowType: {fields: []},
                transaction: {id: Buffer.alloc(0)},
              },
              stats: {rowCountExact: 1},
              last: true,
            }),
          );
          call.end();
          return;
        }
        defaultHandler();
      };

      let dmlAttempts = 0;
      await database.runTransactionAsync(async transaction => {
        dmlAttempts++;
        await transaction.runUpdate(insertSql);
        await transaction.run(selectSql);
        await transaction.commit();
      });
      assert.strictEqual(dmlAttempts, 2);
      assert.strictEqual(getBeginTransactionRequests().length, 1);

      spannerMock.resetRequests();
      let returnedEmptyOnBatch = false;
      executeBatchDmlHook = (call, respond, defaultHandler) => {
        if (call.request?.transaction?.begin && !returnedEmptyOnBatch) {
          returnedEmptyOnBatch = true;
          respond(
            null,
            v1.ExecuteBatchDmlResponse.create({
              resultSets: [
                {
                  metadata: {transaction: {id: Buffer.alloc(0)}},
                  stats: {rowCountExact: 1},
                },
              ],
              status: {code: grpc.status.OK},
            }),
          );
          return;
        }
        defaultHandler();
      };

      let batchAttempts = 0;
      await database.runTransactionAsync(async transaction => {
        batchAttempts++;
        await transaction.batchUpdate([insertSql]);
        await transaction.run(selectSql);
        await transaction.commit();
      });
      assert.strictEqual(batchAttempts, 2);
      assert.strictEqual(getBeginTransactionRequests().length, 1);
    });

    for (const api of ['run', 'runStream'] as const) {
      it(`treats an empty stream with zero chunks from inline-begin ${api}() as missing a transaction ID and retries with explicit begin`, async () => {
        let returnedEmptyStreamOnce = false;
        streamingSqlHook = (call, defaultHandler) => {
          if (
            call.request?.sql === gatedSelectSql &&
            !returnedEmptyStreamOnce
          ) {
            returnedEmptyStreamOnce = true;
            call.end();
            return;
          }
          defaultHandler();
        };

        let attempts = 0;
        await database.runTransactionAsync(async transaction => {
          attempts++;
          const rows1 =
            api === 'run'
              ? (await transaction.run(gatedSelectSql))[0]
              : await drainStreamOrThrow(transaction.runStream(gatedSelectSql));
          if (attempts === 1) {
            assert.strictEqual(rows1.length, 0);
          } else {
            assert.strictEqual(rows1.length, 3);
          }
          const [rows2] = await transaction.run(selectSql);
          assert.strictEqual(rows2.length, 3);
          await transaction.commit();
        });

        assert.strictEqual(attempts, 2);
        assert.strictEqual(getBeginTransactionRequests().length, 1);
      });
    }

    for (const api of ['run', 'createReadStream'] as const) {
      it(`attaches a diagnostic missing-ID cause when ${api}() receives absent metadata.transaction on manual getTransaction()`, async () => {
        const transaction = await getManualTransaction();
        if (api === 'run') {
          streamingSqlHook = (call, defaultHandler) => {
            if (call.request?.sql === gatedSelectSql) {
              call.write(
                createChunk('row-1', {withMetadata: true, last: true}),
              );
              call.end();
            } else {
              defaultHandler();
            }
          };
          await transaction.run(gatedSelectSql);
        } else {
          streamingReadHook = (call, defaultHandler) => {
            if (call.request?.table === validTable) {
              call.write(
                createChunk('row-1', {withMetadata: true, last: true}),
              );
              call.end();
            } else {
              defaultHandler();
            }
          };
          await drainStreamOrThrow(
            transaction.createReadStream(validTable, readNameOptions),
          );
        }

        await assert.rejects(
          () => transaction.commit(),
          (err: ServiceError) => {
            const cause = (err as ErrorWithCause).cause;
            return (
              err.code === grpc.status.FAILED_PRECONDITION &&
              cause instanceof Error &&
              cause.message === 'Statement did not return a transaction ID.'
            );
          },
        );
        assert.strictEqual(getCommitRequests().length, 0);
      });
    }

    for (const api of ['run', 'runStream'] as const) {
      it(`does not poison the transaction when the first ${api}() fails with a client-side parameter encoding error in runTransactionAsync`, async () => {
        let attempts = 0;
        await database.runTransactionAsync(async transaction => {
          attempts++;
          if (api === 'run') {
            await assert.rejects(
              () => transaction.run(invalidParamQuery),
              /not recognized/,
            );
          } else {
            const {error} = await drainStream(
              transaction.runStream(invalidParamQuery),
            );
            assert.ok(error);
            assert.match(error.message, /not recognized/);
          }
          const [rows] = await transaction.run(selectSql);
          assert.strictEqual(rows.length, 3);
          await transaction.commit();
        });

        assert.strictEqual(attempts, 1);
        assert.strictEqual(beginSpy.callCount, 0);
        assert.strictEqual(getBeginTransactionRequests().length, 0);
        const sqlRequests = getExecuteSqlRequests();
        assert.strictEqual(sqlRequests.length, 1);
        assert.ok(sqlRequests[0].transaction?.begin?.readWrite);
      });
    }

    it('does not poison a manual getTransaction() when the first statement fails with a client-side parameter encoding error', async () => {
      const transaction = await getManualTransaction();
      await assert.rejects(
        () => transaction.run(invalidParamQuery),
        /not recognized/,
      );
      const [rows] = await transaction.run(selectSql);
      assert.strictEqual(rows.length, 3);
      await transaction.commit();

      assert.strictEqual(beginSpy.callCount, 0);
      assert.strictEqual(getBeginTransactionRequests().length, 0);
      assert.strictEqual(getCommitRequests().length, 1);
    });
  });
});
