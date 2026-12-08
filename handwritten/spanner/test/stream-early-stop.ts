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
import {Transform, Writable, pipeline} from 'stream';
import {grpc} from 'google-gax';
// eslint-disable-next-line n/no-extraneous-import
import {
  ServerWritableStream,
  ServerUnaryCall,
  sendUnaryData,
} from '@grpc/grpc-js';
import {SpanStatusCode} from '@opentelemetry/api';
import {MetricReader, ResourceMetrics} from '@opentelemetry/sdk-metrics';
import {
  AlwaysOnSampler,
  InMemorySpanExporter,
  NodeTracerProvider,
} from '@opentelemetry/sdk-trace-node';
// eslint-disable-next-line n/no-extraneous-import
import {ReadableSpan, SimpleSpanProcessor} from '@opentelemetry/sdk-trace-base';
import {protos} from '@google-cloud/spanner-api';
import * as mock from './mockserver/mockspanner';
import {Database, Instance, Snapshot, Spanner} from '../src';
import {MetricsTracerFactory} from '../src/metrics/metrics-tracer-factory';
import {
  METRIC_NAME_ATTEMPT_COUNT,
  METRIC_NAME_OPERATION_COUNT,
} from '../src/metrics/constants';

import spannerProto = protos.google.spanner.v1;

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function createDeferred<T = void>(): Deferred<T> {
  let resolveFn!: (value: T) => void;
  let rejectFn!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolve, reject) => {
    resolveFn = resolve;
    rejectFn = reject;
  });
  return {promise, resolve: resolveFn, reject: rejectFn};
}

class InMemoryMetricReader extends MetricReader {
  protected async onForceFlush(): Promise<void> {}
  protected async onShutdown(): Promise<void> {}
}

interface MetricPoint {
  attributes: Record<string, string>;
  value: number;
}

function getMetricDataPoints(
  resourceMetrics: ResourceMetrics,
  metricName: string,
): MetricPoint[] {
  const matchingMetrics = resourceMetrics.scopeMetrics.flatMap(scopeMetric =>
    scopeMetric.metrics.filter(metric => metric.descriptor.name === metricName),
  );
  if (matchingMetrics.length === 0) {
    return [];
  }
  return matchingMetrics[0].dataPoints.map(dataPoint => ({
    attributes: dataPoint.attributes as Record<string, string>,
    value:
      typeof dataPoint.value === 'number'
        ? dataPoint.value
        : ((dataPoint.value as {count?: number})?.count ?? 0),
  }));
}

function findDataPoint(
  dataPoints: MetricPoint[],
  method: string,
  status: string,
): MetricPoint | undefined {
  return dataPoints.find(
    dataPoint =>
      dataPoint.attributes.method === method &&
      dataPoint.attributes.status === status,
  );
}

async function waitForMetrics(
  metricReader: MetricReader,
  predicate: (resourceMetrics: ResourceMetrics) => boolean,
): Promise<ResourceMetrics> {
  for (let iteration = 0; iteration < 100; iteration++) {
    const {resourceMetrics} = await metricReader.collect();
    if (predicate(resourceMetrics)) {
      return resourceMetrics;
    }
    await new Promise<void>(resolve => setImmediate(resolve));
  }
  const {resourceMetrics} = await metricReader.collect();
  return resourceMetrics;
}

async function flushEventLoop(turns = 3): Promise<void> {
  for (let turn = 0; turn < turns; turn++) {
    await new Promise<void>(resolve => setImmediate(resolve));
  }
}

function createInt64Fields(
  ...names: string[]
): spannerProto.IResultSetMetadata {
  return {
    rowType: {
      fields: names.map(name => ({
        name,
        type: {code: spannerProto.TypeCode.INT64},
      })),
    },
  };
}

function createStringField(name: string): spannerProto.IResultSetMetadata {
  return {
    rowType: {
      fields: [
        {
          name,
          type: {code: spannerProto.TypeCode.STRING},
        },
      ],
    },
  };
}

describe('Stream early-stop end-to-end behavior with mock Spanner server', function () {
  this.timeout(5000);

  const PROJECT_ID = 'test-project';
  const INSTANCE_NAME = 'test-instance';

  const SQL_WARMUP = 'SELECT 1';
  const SQL_MULTI_ROW_OPEN = 'SELECT id FROM MultiRowOpen';
  const SQL_MULTI_ROW_LAST = 'SELECT id FROM MultiRowLast';
  const SQL_MULTI_CHUNK_OPEN = 'SELECT id FROM MultiChunkOpen';
  const SQL_MULTI_CHUNK_COMPLETE = 'SELECT id FROM MultiChunkComplete';
  const SQL_MID_ROW_OPEN = 'SELECT id, value FROM MidRowOpen';
  const SQL_CHUNKED_VALUE_OPEN = 'SELECT text FROM ChunkedValueOpen';
  const SQL_BACKPRESSURE_OPEN = 'SELECT id FROM BackpressureOpen';
  const SQL_STATS_OPEN = 'SELECT id FROM StatsOpen';
  const SQL_HOLD_BEFORE_FIRST_CHUNK = 'SELECT id FROM HoldBeforeFirstChunk';
  const SQL_ABORTED_ONCE = 'SELECT id FROM AbortedOnce';
  const SQL_ABORTED_WITH_ID = 'SELECT id FROM AbortedWithId';
  const SQL_UNAVAILABLE_ONCE = 'SELECT id FROM UnavailableOnce';
  const SQL_HEADERLESS_INVALID_ARGUMENT =
    'SELECT id FROM HeaderlessInvalidArgument';
  const SQL_HEADERLESS_UNAVAILABLE = 'SELECT id FROM HeaderlessUnavailable';
  const SQL_HEADERLESS_UNAVAILABLE_ONCE =
    'SELECT id FROM HeaderlessUnavailableOnce';
  const SQL_QUEUED_CANCELLED_WAITER = 'SELECT id FROM QueuedCancelledWaiter';
  const SQL_SERVER_ERROR = 'SELECT id FROM ServerError';
  const TABLE_MULTI_ROW_OPEN = 'TableMultiRowOpen';
  const TABLE_MULTI_ROW_LAST = 'TableMultiRowLast';
  const TABLE_HOLD_BEFORE_FIRST_CHUNK = 'TableHoldBeforeFirstChunk';
  const TABLE_SERVER_ERROR = 'TableServerError';

  let sandbox: sinon.SinonSandbox;
  let server: grpc.Server;
  let port: number;
  let spanner: Spanner;
  let instance: Instance;
  let warmDatabase: Database;
  let databaseCounter = 0;

  let metricReader: InMemoryMetricReader;
  let metricsFactory: MetricsTracerFactory | null;
  let spanExporter: InMemorySpanExporter;
  let tracerProvider: NodeTracerProvider;

  // Controllable mock server state reset before every test
  let executeStreamingSqlCount = 0;
  let streamingReadCount = 0;
  let beginTransactionCount = 0;
  let abortedOnceCount = 0;
  let unavailableOnceCount = 0;
  let headerlessUnavailableCount = 0;
  let headerlessUnavailableOnceCount = 0;
  let queuedCancelledWaiterCount = 0;
  let headerlessUnavailableAttemptDeferred: Deferred<void> | null = null;
  let lastStreamingReadRequest: spannerProto.IReadRequest | undefined;
  let openServerCalls: Array<{
    call: ServerWritableStream<unknown, spannerProto.IPartialResultSet>;
    closedByServer: boolean;
  }> = [];
  let serverCancelledDeferred: Deferred<void>;
  let firstChunkHoldEntered: Deferred<void> | null = null;
  let createSessionGate: Deferred<void> | null = null;
  let createSessionEntered: Deferred<void> | null = null;
  let snapshotEndSpy: sinon.SinonSpy;

  function registerOpenStream(
    call: ServerWritableStream<unknown, spannerProto.IPartialResultSet>,
    chunks: spannerProto.IPartialResultSet[],
  ): void {
    const entry = {call, closedByServer: false};
    openServerCalls.push(entry);
    call.on('cancelled', () => {
      if (!entry.closedByServer) {
        serverCancelledDeferred.resolve();
      }
    });
    for (const chunk of chunks) {
      call.write(chunk);
    }
    // Keep the server stream open until the client cancels it or test teardown closes it.
  }

  function closeOpenServerCalls(): void {
    const callsToClose = openServerCalls;
    openServerCalls = [];
    for (const entry of callsToClose) {
      entry.closedByServer = true;
      try {
        entry.call.end();
      } catch {
        // Ignore calls already ended or cancelled.
      }
    }
  }

  function getFinishedSpansByName(name: string): ReadableSpan[] {
    return spanExporter
      .getFinishedSpans()
      .filter(finishedSpan => finishedSpan.name === name);
  }

  function assertFinishedSpanStatus(
    spanName: string,
    expectedStatus: SpanStatusCode,
    expectedMessage?: string,
  ): ReadableSpan {
    const spans = getFinishedSpansByName(spanName);
    assert.strictEqual(
      spans.length,
      1,
      `Expected 1 finished ${spanName} span, found ${spans.length}`,
    );
    assert.strictEqual(spans[0].status.code, expectedStatus);
    if (expectedMessage !== undefined) {
      assert.strictEqual(spans[0].status.message, expectedMessage);
    }
    return spans[0];
  }

  function assertRunStreamSpansStatus(
    expectedStatus: SpanStatusCode,
    expectedMessage?: string,
  ): void {
    assertFinishedSpanStatus(
      'CloudSpanner.Database.runStream',
      expectedStatus,
      expectedMessage,
    );
    assertFinishedSpanStatus(
      'CloudSpanner.Snapshot.runStream',
      expectedStatus,
      expectedMessage,
    );
  }

  async function awaitColdSessionSettlement(
    sessionCallbackDone: Promise<void>,
  ): Promise<void> {
    await sessionCallbackDone;
    // One extra turn so any follow-up callback scheduled from getSession runs.
    await new Promise<void>(resolve => setImmediate(resolve));
  }

  function captureRetryRequestTimers(): {
    timers: Array<() => void>;
    restore: () => void;
  } {
    const timers: Array<() => void> = [];
    const realSetTimeout = global.setTimeout;
    const stub = sinon.stub(global, 'setTimeout').callsFake(((
      callback: (...args: unknown[]) => void,
      delay?: number,
      ...args: unknown[]
    ) => {
      const handle = realSetTimeout(callback, delay, ...args);
      const stack = new Error().stack ?? '';
      if (stack.includes('retry-request')) {
        clearTimeout(handle);
        timers.push(() => callback(...args));
      }
      return handle;
    }) as typeof setTimeout);
    return {
      timers,
      restore: () => stub.restore(),
    };
  }

  function observeGetSessionCompletion(coldDatabase: Database): Promise<void> {
    const callbackDone = createDeferred<void>();
    const originalGetSession = coldDatabase.sessionFactory_.getSession.bind(
      coldDatabase.sessionFactory_,
    );
    coldDatabase.sessionFactory_.getSession = callback => {
      originalGetSession((err, session, transaction) => {
        try {
          callback(err, session, transaction);
        } finally {
          callbackDone.resolve();
        }
      });
    };
    return callbackDone.promise;
  }

  async function assertMetricsStatus(
    method: string,
    expectedStatus: 'OK' | 'CANCELLED',
    unexpectedStatus: 'OK' | 'CANCELLED',
  ): Promise<void> {
    const resourceMetrics = await waitForMetrics(metricReader, metrics => {
      const attemptPoints = getMetricDataPoints(
        metrics,
        METRIC_NAME_ATTEMPT_COUNT,
      );
      const operationPoints = getMetricDataPoints(
        metrics,
        METRIC_NAME_OPERATION_COUNT,
      );
      return (
        findDataPoint(attemptPoints, method, expectedStatus) !== undefined &&
        findDataPoint(operationPoints, method, expectedStatus) !== undefined
      );
    });

    const attemptPoints = getMetricDataPoints(
      resourceMetrics,
      METRIC_NAME_ATTEMPT_COUNT,
    );
    const operationPoints = getMetricDataPoints(
      resourceMetrics,
      METRIC_NAME_OPERATION_COUNT,
    );

    const expectedAttempt = findDataPoint(
      attemptPoints,
      method,
      expectedStatus,
    );
    const expectedOperation = findDataPoint(
      operationPoints,
      method,
      expectedStatus,
    );
    const unexpectedAttempt = findDataPoint(
      attemptPoints,
      method,
      unexpectedStatus,
    );
    const unexpectedOperation = findDataPoint(
      operationPoints,
      method,
      unexpectedStatus,
    );

    assert.ok(
      expectedAttempt,
      `Expected ${method} attempt_count with status ${expectedStatus}`,
    );
    assert.strictEqual(expectedAttempt?.value, 1);
    assert.ok(
      expectedOperation,
      `Expected ${method} operation_count with status ${expectedStatus}`,
    );
    assert.strictEqual(expectedOperation?.value, 1);
    assert.strictEqual(
      unexpectedAttempt,
      undefined,
      `Did not expect ${method} attempt_count with status ${unexpectedStatus}`,
    );
    assert.strictEqual(
      unexpectedOperation,
      undefined,
      `Did not expect ${method} operation_count with status ${unexpectedStatus}`,
    );
  }

  before(async () => {
    sandbox = sinon.createSandbox();
    server = new grpc.Server();

    const originalAddService = server.addService.bind(server);
    server.addService = ((
      service: grpc.ServiceDefinition,
      implementation: grpc.UntypedServiceImplementation,
    ) => {
      const originalExecuteStreamingSql =
        implementation.executeStreamingSql as (
          call: ServerWritableStream<
            spannerProto.IExecuteSqlRequest,
            spannerProto.IPartialResultSet
          >,
        ) => void;
      const originalStreamingRead = implementation.streamingRead as (
        call: ServerWritableStream<
          spannerProto.IReadRequest,
          spannerProto.IPartialResultSet
        >,
      ) => void;
      const originalCreateSession = implementation.createSession as (
        call: ServerUnaryCall<
          spannerProto.ICreateSessionRequest,
          spannerProto.ISession
        >,
        callback: sendUnaryData<spannerProto.ISession>,
      ) => void;
      const originalBeginTransaction = implementation.beginTransaction as (
        call: ServerUnaryCall<
          spannerProto.IBeginTransactionRequest,
          spannerProto.ITransaction
        >,
        callback: sendUnaryData<spannerProto.ITransaction>,
      ) => void;

      implementation.beginTransaction = (
        call: ServerUnaryCall<
          spannerProto.IBeginTransactionRequest,
          spannerProto.ITransaction
        >,
        callback: sendUnaryData<spannerProto.ITransaction>,
      ) => {
        beginTransactionCount++;
        originalBeginTransaction(call, callback);
      };

      implementation.createSession = (
        call: ServerUnaryCall<
          spannerProto.ICreateSessionRequest,
          spannerProto.ISession
        >,
        callback: sendUnaryData<spannerProto.ISession>,
      ) => {
        if (!createSessionGate) {
          originalCreateSession(call, callback);
          return;
        }
        const activeGate = createSessionGate;
        createSessionEntered?.resolve();
        void (async () => {
          try {
            await activeGate.promise;
            originalCreateSession(call, callback);
          } catch (error) {
            callback(error as grpc.ServiceError, null);
          }
        })();
      };

      implementation.executeStreamingSql = (
        call: ServerWritableStream<
          spannerProto.IExecuteSqlRequest,
          spannerProto.IPartialResultSet
        >,
      ) => {
        executeStreamingSqlCount++;
        const sql = call.request?.sql;
        switch (sql) {
          case SQL_MULTI_ROW_OPEN:
            registerOpenStream(call, [
              {
                metadata: createInt64Fields('id'),
                values: [
                  {stringValue: '1'},
                  {stringValue: '2'},
                  {stringValue: '3'},
                ],
                resumeToken: Buffer.from('00000001'),
              },
            ]);
            return;
          case SQL_MULTI_ROW_LAST:
            call.write({
              metadata: createInt64Fields('id'),
              values: [
                {stringValue: '1'},
                {stringValue: '2'},
                {stringValue: '3'},
              ],
              resumeToken: Buffer.from('00000001'),
              last: true,
            });
            call.end();
            return;
          case SQL_MULTI_CHUNK_OPEN:
            registerOpenStream(call, [
              {
                metadata: createInt64Fields('id'),
                values: [{stringValue: '1'}, {stringValue: '2'}],
                resumeToken: Buffer.from('00000001'),
              },
              {
                values: [{stringValue: '3'}, {stringValue: '4'}],
                resumeToken: Buffer.from('00000002'),
              },
            ]);
            return;
          case SQL_MULTI_CHUNK_COMPLETE:
            call.write({
              metadata: createInt64Fields('id'),
              values: [{stringValue: '1'}, {stringValue: '2'}],
              resumeToken: Buffer.from('00000001'),
            });
            call.write({
              values: [{stringValue: '3'}, {stringValue: '4'}],
              resumeToken: Buffer.from('00000002'),
              last: true,
            });
            call.end();
            return;
          case SQL_MID_ROW_OPEN:
            // Row 1 is complete (2 fields), row 2 has only 1 of 2 fields so far.
            registerOpenStream(call, [
              {
                metadata: createInt64Fields('id', 'value'),
                values: [
                  {stringValue: '1'},
                  {stringValue: '10'},
                  {stringValue: '2'},
                ],
                resumeToken: Buffer.from('00000001'),
              },
            ]);
            return;
          case SQL_CHUNKED_VALUE_OPEN:
            // Row 1 is complete, row 2 starts a chunked string value split across chunks.
            registerOpenStream(call, [
              {
                metadata: createStringField('text'),
                values: [{stringValue: 'first-row'}, {stringValue: 'part-'}],
                chunkedValue: true,
                resumeToken: Buffer.from('00000001'),
              },
            ]);
            return;
          case SQL_BACKPRESSURE_OPEN: {
            // 100 rows in a single non-final chunk exceeds objectMode highWaterMark (16).
            const values: Array<{stringValue: string}> = [];
            for (let rowIndex = 1; rowIndex <= 100; rowIndex++) {
              values.push({stringValue: String(rowIndex)});
            }
            registerOpenStream(call, [
              {
                metadata: createInt64Fields('id'),
                values,
                resumeToken: Buffer.from('00000001'),
              },
            ]);
            return;
          }
          case SQL_STATS_OPEN:
            registerOpenStream(call, [
              {
                metadata: createInt64Fields('id'),
                values: [
                  {stringValue: '1'},
                  {stringValue: '2'},
                  {stringValue: '3'},
                ],
                stats: {rowCountExact: '3'},
                resumeToken: Buffer.from('00000001'),
              },
            ]);
            return;
          case SQL_HOLD_BEFORE_FIRST_CHUNK:
            registerOpenStream(call, []);
            firstChunkHoldEntered?.resolve();
            return;
          case SQL_ABORTED_ONCE: {
            abortedOnceCount++;
            if (abortedOnceCount === 1) {
              call.sendMetadata(new grpc.Metadata());
              const abortedError = Object.assign(
                new Error('Transaction aborted'),
                {
                  code: grpc.status.ABORTED,
                  metadata: mock.MockSpanner.createMinimalRetryDelayMetadata(),
                },
              ) as grpc.ServiceError;
              call.emit('error', abortedError);
              call.end();
              return;
            }
            originalExecuteStreamingSql(call);
            return;
          }
          case SQL_UNAVAILABLE_ONCE: {
            unavailableOnceCount++;
            if (unavailableOnceCount === 1) {
              call.sendMetadata(new grpc.Metadata());
              const unavailableError = Object.assign(
                new Error('Transient unavailable'),
                {
                  code: grpc.status.UNAVAILABLE,
                },
              ) as grpc.ServiceError;
              call.emit('error', unavailableError);
              call.end();
              return;
            }
            originalExecuteStreamingSql(call);
            return;
          }
          case SQL_ABORTED_WITH_ID: {
            call.sendMetadata(new grpc.Metadata());
            const abortedError = Object.assign(
              new Error('Aborted with existing transaction ID'),
              {
                code: grpc.status.ABORTED,
                metadata: mock.MockSpanner.createMinimalRetryDelayMetadata(),
              },
            ) as grpc.ServiceError;
            call.emit('error', abortedError);
            call.end();
            return;
          }
          case SQL_HEADERLESS_INVALID_ARGUMENT: {
            // Deliberately omit call.sendMetadata() to exercise the no-headers transport path.
            const invalidError = Object.assign(
              new Error('Headerless invalid argument'),
              {
                code: grpc.status.INVALID_ARGUMENT,
              },
            ) as grpc.ServiceError;
            call.emit('error', invalidError);
            call.end();
            return;
          }
          case SQL_HEADERLESS_UNAVAILABLE: {
            headerlessUnavailableCount++;
            headerlessUnavailableAttemptDeferred?.resolve();
            const unavailableError = Object.assign(
              new Error('Headerless unavailable'),
              {
                code: grpc.status.UNAVAILABLE,
              },
            ) as grpc.ServiceError;
            call.emit('error', unavailableError);
            call.end();
            return;
          }
          case SQL_HEADERLESS_UNAVAILABLE_ONCE: {
            headerlessUnavailableOnceCount++;
            if (headerlessUnavailableOnceCount === 1) {
              const unavailableError = Object.assign(
                new Error('Headerless unavailable once'),
                {
                  code: grpc.status.UNAVAILABLE,
                },
              ) as grpc.ServiceError;
              call.emit('error', unavailableError);
              call.end();
              return;
            }
            originalExecuteStreamingSql(call);
            return;
          }
          case SQL_QUEUED_CANCELLED_WAITER: {
            queuedCancelledWaiterCount++;
            originalExecuteStreamingSql(call);
            return;
          }
          default:
            originalExecuteStreamingSql(call);
            return;
        }
      };

      implementation.streamingRead = (
        call: ServerWritableStream<
          spannerProto.IReadRequest,
          spannerProto.IPartialResultSet
        >,
      ) => {
        streamingReadCount++;
        lastStreamingReadRequest = call.request;
        const tableName = call.request?.table;
        if (tableName === TABLE_MULTI_ROW_OPEN) {
          registerOpenStream(call, [
            {
              metadata: createInt64Fields('id'),
              values: [
                {stringValue: '1'},
                {stringValue: '2'},
                {stringValue: '3'},
              ],
              resumeToken: Buffer.from('00000001'),
            },
          ]);
          return;
        }
        if (tableName === TABLE_MULTI_ROW_LAST) {
          call.write({
            metadata: createInt64Fields('id'),
            values: [
              {stringValue: '1'},
              {stringValue: '2'},
              {stringValue: '3'},
            ],
            resumeToken: Buffer.from('00000001'),
            last: true,
          });
          call.end();
          return;
        }
        if (tableName === TABLE_HOLD_BEFORE_FIRST_CHUNK) {
          registerOpenStream(call, []);
          firstChunkHoldEntered?.resolve();
          return;
        }
        if (tableName === TABLE_SERVER_ERROR) {
          call.sendMetadata(new grpc.Metadata());
          const readError = Object.assign(new Error('Table read failed'), {
            code: grpc.status.INVALID_ARGUMENT,
          }) as grpc.ServiceError;
          call.emit('error', readError);
          call.end();
          return;
        }
        originalStreamingRead(call);
      };

      return originalAddService(service, implementation);
    }) as typeof server.addService;

    const spannerMock = mock.createMockSpanner(server);
    spannerMock.putStatementResult(
      SQL_WARMUP,
      mock.StatementResult.resultSet(mock.createSelect1ResultSet()),
    );
    spannerMock.putStatementResult(
      SQL_ABORTED_ONCE,
      mock.StatementResult.resultSet(mock.createSelect1ResultSet()),
    );
    spannerMock.putStatementResult(
      SQL_UNAVAILABLE_ONCE,
      mock.StatementResult.resultSet(mock.createSelect1ResultSet()),
    );
    spannerMock.putStatementResult(
      SQL_HEADERLESS_UNAVAILABLE_ONCE,
      mock.StatementResult.resultSet(mock.createSelect1ResultSet()),
    );
    spannerMock.putStatementResult(
      SQL_QUEUED_CANCELLED_WAITER,
      mock.StatementResult.resultSet(mock.createSelect1ResultSet()),
    );
    spannerMock.putStatementResult(
      SQL_SERVER_ERROR,
      mock.StatementResult.error(
        Object.assign(new Error('Invalid query'), {
          code: grpc.status.INVALID_ARGUMENT,
        }) as grpc.ServiceError,
      ),
    );

    port = await new Promise<number>((resolve, reject) => {
      server.bindAsync(
        'localhost:0',
        grpc.ServerCredentials.createInsecure(),
        (err, assignedPort) => {
          if (err) {
            reject(err);
          } else {
            resolve(assignedPort);
          }
        },
      );
    });

    sandbox
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .stub(MetricsTracerFactory as any, '_detectClientLocation')
      .resolves('test-location');

    await MetricsTracerFactory.resetInstance();
    MetricsTracerFactory.enabled = true;

    spanExporter = new InMemorySpanExporter();
    tracerProvider = new NodeTracerProvider({
      sampler: new AlwaysOnSampler(),
      spanProcessors: [new SimpleSpanProcessor(spanExporter)],
    });

    spanner = new Spanner({
      projectId: PROJECT_ID,
      servicePath: 'localhost',
      port,
      sslCreds: grpc.credentials.createInsecure(),
      observabilityOptions: {tracerProvider},
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (spanner as any)._metricsEnabled = true;
    instance = spanner.instance(INSTANCE_NAME);

    // Warm up one database once so cached multiplexed-session tests have a ready session.
    warmDatabase = instance.database('warm-database');
    await warmDatabase.run(SQL_WARMUP);
    assert.ok(
      warmDatabase.sessionFactory_.getSessionSync(),
      'Warm database must have a cached multiplexed session',
    );
    snapshotEndSpy = sandbox.spy(Snapshot.prototype, 'end');
  });

  after(async () => {
    closeOpenServerCalls();
    await spanner.close();
    server.forceShutdown();
    sandbox.restore();
    await MetricsTracerFactory.resetInstance();
    MetricsTracerFactory.enabled = false;
  });

  beforeEach(async () => {
    closeOpenServerCalls();
    createSessionGate = null;
    createSessionEntered = null;
    firstChunkHoldEntered = null;
    executeStreamingSqlCount = 0;
    streamingReadCount = 0;
    beginTransactionCount = 0;
    abortedOnceCount = 0;
    unavailableOnceCount = 0;
    headerlessUnavailableCount = 0;
    headerlessUnavailableOnceCount = 0;
    queuedCancelledWaiterCount = 0;
    headerlessUnavailableAttemptDeferred = null;
    lastStreamingReadRequest = undefined;
    serverCancelledDeferred = createDeferred<void>();
    snapshotEndSpy.resetHistory();

    await tracerProvider.forceFlush();
    spanExporter.reset();

    MetricsTracerFactory.enabled = true;
    metricsFactory = MetricsTracerFactory.getInstance(PROJECT_ID);
    await metricsFactory!.resetMeterProvider();
    metricReader = new InMemoryMetricReader();
    metricsFactory!.getMeterProvider([metricReader]);
  });

  afterEach(async () => {
    closeOpenServerCalls();
    if (createSessionGate) {
      createSessionGate.resolve();
      createSessionGate = null;
    }
    await metricsFactory?.resetMeterProvider();
    await MetricsTracerFactory.resetInstance();
  });

  function createColdDatabase(): Database {
    createSessionGate = createDeferred<void>();
    createSessionEntered = createDeferred<void>();
    const coldDatabase = instance.database(
      `cold-database-${++databaseCounter}`,
    );
    assert.strictEqual(
      coldDatabase.sessionFactory_.getSessionSync(),
      null,
      'Cold database must not have a cached multiplexed session yet',
    );
    return coldDatabase;
  }

  describe('Database#runStream (warm cached session)', () => {
    it('cancels open multi-row stream cleanly on destroy() inside data handler', async () => {
      const resultStream = warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', () => {
          rowsReceived++;
          resultStream.destroy();
        });
        resultStream.on('error', reject);
        resultStream.on('close', () => resolve());
      });

      await serverCancelledDeferred.promise;
      assert.strictEqual(rowsReceived, 1);
      assert.strictEqual(snapshotEndSpy.callCount, 1);

      await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');

      assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('emits end and invokes end(cb) when end() is called under backpressure', async () => {
      const resultStream = warmDatabase.runStream(SQL_BACKPRESSURE_OPEN);
      let rowsReceived = 0;
      let endCallbackCalled = false;

      // Pause on row 1 so the remaining 99 rows in the non-final chunk fill
      // past highWaterMark (16) and hold _resumeCallback in _transform.
      const pausedDeferred = createDeferred<void>();
      resultStream.once('paused', () => pausedDeferred.resolve());

      const endedPromise = new Promise<void>((resolve, reject) => {
        resultStream.on('data', () => {
          rowsReceived++;
          if (rowsReceived === 1) {
            resultStream.pause();
          }
        });
        resultStream.on('error', reject);
        resultStream.on('end', () => resolve());
      });

      await pausedDeferred.promise;

      resultStream.end(() => {
        endCallbackCalled = true;
      });
      resultStream.resume();

      await endedPromise;
      await serverCancelledDeferred.promise;

      assert.strictEqual(endCallbackCalled, true);
      assert.strictEqual(rowsReceived, 100);
      assert.strictEqual(snapshotEndSpy.callCount, 1);

      await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');
      assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('cancels cleanly when this.end() is called inside a response listener without emitting stats', async () => {
      const resultStream = warmDatabase.runStream(SQL_STATS_OPEN);
      let rowsReceived = 0;
      let statsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.once('response', () => {
          resultStream.end();
        });
        resultStream.on('stats', () => {
          statsReceived++;
        });
        resultStream.on('data', () => {
          rowsReceived++;
        });
        resultStream.on('error', reject);
        resultStream.on('end', () => resolve());
      });

      await serverCancelledDeferred.promise;
      assert.strictEqual(statsReceived, 0);
      assert.strictEqual(rowsReceived, 0);
      assert.strictEqual(snapshotEndSpy.callCount, 1);

      await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');
      assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('cancels cleanly when this.end() is called inside a stats listener', async () => {
      const resultStream = warmDatabase.runStream(SQL_STATS_OPEN);
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.once('stats', () => {
          resultStream.end();
        });
        resultStream.on('data', () => {
          rowsReceived++;
        });
        resultStream.on('error', reject);
        resultStream.on('end', () => resolve());
      });

      await serverCancelledDeferred.promise;
      assert.strictEqual(rowsReceived, 0);
      assert.strictEqual(snapshotEndSpy.callCount, 1);

      await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');
      assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('does not error when end() is called externally after a half-assembled row', async () => {
      const resultStream = warmDatabase.runStream(SQL_MID_ROW_OPEN);
      let rowsReceived = 0;
      const rowReceived = createDeferred<void>();

      resultStream.on('data', () => {
        rowsReceived++;
        resultStream.pause();
        rowReceived.resolve();
      });

      await rowReceived.promise;
      // Yield one tick so _addChunk has finished storing column 1 of row 2 in _valueIndex.
      await new Promise<void>(resolve => setImmediate(resolve));

      await new Promise<void>((resolve, reject) => {
        resultStream.on('error', reject);
        resultStream.on('end', () => resolve());
        resultStream.end();
        resultStream.resume();
      });

      await serverCancelledDeferred.promise;
      assert.strictEqual(rowsReceived, 1);
      assert.strictEqual(snapshotEndSpy.callCount, 1);
      await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');
    });

    it('ends snapshot and spans synchronously inside the end listener on normal drain', async () => {
      const resultStream = warmDatabase.runStream(SQL_MULTI_CHUNK_COMPLETE);
      let rowsReceived = 0;
      let snapshotEndedInEndListener = false;
      let databaseSpanCountInEndListener = 0;
      let snapshotSpanCountInEndListener = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', () => {
          rowsReceived++;
        });
        resultStream.on('error', reject);
        resultStream.on('end', () => {
          snapshotEndedInEndListener = snapshotEndSpy.callCount === 1;
          databaseSpanCountInEndListener = getFinishedSpansByName(
            'CloudSpanner.Database.runStream',
          ).length;
          snapshotSpanCountInEndListener = getFinishedSpansByName(
            'CloudSpanner.Snapshot.runStream',
          ).length;
          resolve();
        });
      });

      assert.strictEqual(rowsReceived, 4);
      assert.strictEqual(snapshotEndedInEndListener, true);
      assert.strictEqual(databaseSpanCountInEndListener, 1);
      assert.strictEqual(snapshotSpanCountInEndListener, 1);
    });

    it('cancels open multi-row stream cleanly on this.end() inside data handler', async () => {
      const resultStream = warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', function (this: Transform) {
          rowsReceived++;
          this.end();
        });
        resultStream.on('error', reject);
        resultStream.on('end', () => resolve());
      });

      await serverCancelledDeferred.promise;
      assert.strictEqual(rowsReceived, 1);
      assert.strictEqual(snapshotEndSpy.callCount, 1);

      await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');

      assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('cancels open multi-row stream cleanly on for-await break', async () => {
      const resultStream = warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      let rowsReceived = 0;

      for await (const row of resultStream) {
        assert.ok(row);
        rowsReceived++;
        break;
      }

      await serverCancelledDeferred.promise;
      assert.strictEqual(rowsReceived, 1);
      assert.strictEqual(snapshotEndSpy.callCount, 1);

      await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');

      assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('cancels stream and marks spans UNSET when pipeline destination is destroyed early', async () => {
      const resultStream = warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      let rowsReceived = 0;

      const destination = new Writable({
        objectMode: true,
        write(_row, _encoding, callback) {
          rowsReceived++;
          callback();
          destination.destroy();
        },
      });

      const pipelineError = await new Promise<NodeJS.ErrnoException | null>(
        resolve => {
          pipeline(resultStream, destination, error => {
            resolve(error as NodeJS.ErrnoException | null);
          });
        },
      );

      await serverCancelledDeferred.promise;
      assert.strictEqual(rowsReceived, 1);
      assert.strictEqual(pipelineError?.code, 'ERR_STREAM_PREMATURE_CLOSE');
      assert.strictEqual(snapshotEndSpy.callCount, 1);

      await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');
      assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('does not error on this.end() when chunk ends mid-row', async () => {
      const resultStream = warmDatabase.runStream(SQL_MID_ROW_OPEN);
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', function (this: Transform) {
          rowsReceived++;
          this.end();
        });
        resultStream.on('error', reject);
        resultStream.on('end', () => resolve());
      });

      await serverCancelledDeferred.promise;
      assert.strictEqual(rowsReceived, 1);
      assert.strictEqual(snapshotEndSpy.callCount, 1);

      await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');

      assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('does not error on this.end() when chunk ends with a pending chunked value', async () => {
      const resultStream = warmDatabase.runStream(SQL_CHUNKED_VALUE_OPEN);
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', function (this: Transform) {
          rowsReceived++;
          this.end();
        });
        resultStream.on('error', reject);
        resultStream.on('end', () => resolve());
      });

      await serverCancelledDeferred.promise;
      assert.strictEqual(rowsReceived, 1);

      await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');
    });

    it('does not write after end when multiple chunks are queued and this.end() is called', async () => {
      const resultStream = warmDatabase.runStream(SQL_MULTI_CHUNK_OPEN);
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', function (this: Transform) {
          rowsReceived++;
          this.end();
        });
        resultStream.on('error', reject);
        resultStream.on('end', () => resolve());
      });

      await serverCancelledDeferred.promise;
      assert.strictEqual(rowsReceived, 1);

      await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');
    });

    it('cancels stream and ends spans even if removeAllListeners() is called before destroy()', async () => {
      const resultStream = warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      let rowsReceived = 0;

      await new Promise<void>(resolve => {
        resultStream.on('data', () => {
          rowsReceived++;
          resultStream.removeAllListeners();
          resultStream.destroy();
          resolve();
        });
      });

      await serverCancelledDeferred.promise;
      assert.strictEqual(rowsReceived, 1);

      await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');

      await flushEventLoop();
      const databaseSpans = getFinishedSpansByName(
        'CloudSpanner.Database.runStream',
      );
      const snapshotSpans = getFinishedSpansByName(
        'CloudSpanner.Snapshot.runStream',
      );
      assert.strictEqual(databaseSpans.length, 1);
      assert.strictEqual(snapshotSpans.length, 1);
      assert.strictEqual(databaseSpans[0].status.code, SpanStatusCode.UNSET);
      assert.strictEqual(snapshotSpans[0].status.code, SpanStatusCode.UNSET);
    });

    it('preserves OK metrics and emits no error when destroy() is called on multi-row last=true chunk', async () => {
      const resultStream = warmDatabase.runStream(SQL_MULTI_ROW_LAST);
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', () => {
          rowsReceived++;
          resultStream.destroy();
        });
        resultStream.on('error', reject);
        resultStream.on('close', () => resolve());
      });

      assert.strictEqual(rowsReceived, 1);

      await assertMetricsStatus('executeStreamingSql', 'OK', 'CANCELLED');

      const databaseSpans = getFinishedSpansByName(
        'CloudSpanner.Database.runStream',
      );
      const snapshotSpans = getFinishedSpansByName(
        'CloudSpanner.Snapshot.runStream',
      );
      assert.strictEqual(databaseSpans.length, 1);
      assert.strictEqual(snapshotSpans.length, 1);
      assert.strictEqual(databaseSpans[0].status.code, SpanStatusCode.UNSET);
      assert.strictEqual(snapshotSpans[0].status.code, SpanStatusCode.UNSET);
    });

    it('preserves OK metrics and emits no error when this.end() is called on multi-row last=true chunk', async () => {
      const resultStream = warmDatabase.runStream(SQL_MULTI_ROW_LAST);
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', function (this: Transform) {
          rowsReceived++;
          this.end();
        });
        resultStream.on('error', reject);
        resultStream.on('end', () => resolve());
      });

      assert.strictEqual(rowsReceived, 1);

      await assertMetricsStatus('executeStreamingSql', 'OK', 'CANCELLED');

      const databaseSpans = getFinishedSpansByName(
        'CloudSpanner.Database.runStream',
      );
      const snapshotSpans = getFinishedSpansByName(
        'CloudSpanner.Snapshot.runStream',
      );
      assert.strictEqual(databaseSpans.length, 1);
      assert.strictEqual(snapshotSpans.length, 1);
      assert.strictEqual(databaseSpans[0].status.code, SpanStatusCode.UNSET);
      assert.strictEqual(snapshotSpans[0].status.code, SpanStatusCode.UNSET);
    });

    it('records OK metrics and UNSET spans when draining to completion then destroying', async () => {
      const resultStream = warmDatabase.runStream(SQL_MULTI_CHUNK_COMPLETE);
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', () => {
          rowsReceived++;
        });
        resultStream.on('error', reject);
        resultStream.on('end', () => resolve());
      });

      resultStream.destroy();
      assert.strictEqual(rowsReceived, 4);

      await assertMetricsStatus('executeStreamingSql', 'OK', 'CANCELLED');

      const databaseSpans = getFinishedSpansByName(
        'CloudSpanner.Database.runStream',
      );
      const snapshotSpans = getFinishedSpansByName(
        'CloudSpanner.Snapshot.runStream',
      );
      assert.strictEqual(databaseSpans.length, 1);
      assert.strictEqual(snapshotSpans.length, 1);
      assert.strictEqual(databaseSpans[0].status.code, SpanStatusCode.UNSET);
      assert.strictEqual(snapshotSpans[0].status.code, SpanStatusCode.UNSET);
    });

    it('cancels cleanly when stream is paused and destroyed inside data handler', async () => {
      const resultStream = warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', () => {
          rowsReceived++;
          resultStream.pause();
          resultStream.destroy();
        });
        resultStream.on('error', reject);
        resultStream.on('close', () => resolve());
      });

      await serverCancelledDeferred.promise;
      assert.strictEqual(rowsReceived, 1);

      await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');
    });

    it('propagates custom error and records ERROR span status on destroy(error)', async () => {
      const resultStream = warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      const callerError = new Error('caller-abort');
      let receivedError: Error | undefined;

      await new Promise<void>(resolve => {
        resultStream.on('data', () => {
          resultStream.destroy(callerError);
        });
        resultStream.on('error', error => {
          receivedError = error;
        });
        resultStream.on('close', () => resolve());
      });

      await serverCancelledDeferred.promise;
      assert.strictEqual(receivedError, callerError);

      await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');

      const databaseSpans = getFinishedSpansByName(
        'CloudSpanner.Database.runStream',
      );
      const snapshotSpans = getFinishedSpansByName(
        'CloudSpanner.Snapshot.runStream',
      );
      assert.strictEqual(databaseSpans.length, 1);
      assert.strictEqual(snapshotSpans.length, 1);
      assert.strictEqual(databaseSpans[0].status.code, SpanStatusCode.ERROR);
      assert.strictEqual(databaseSpans[0].status.message, 'caller-abort');
      assert.strictEqual(snapshotSpans[0].status.code, SpanStatusCode.ERROR);
    });

    it('records ERROR span status on server RPC error', async () => {
      const resultStream = warmDatabase.runStream(SQL_SERVER_ERROR);
      let receivedError: Error | undefined;

      await new Promise<void>(resolve => {
        resultStream.on('data', () => {});
        resultStream.on('error', error => {
          receivedError = error;
        });
        resultStream.on('close', () => resolve());
      });

      assert.ok(receivedError);
      assert.ok(receivedError!.message.includes('Invalid query'));

      await flushEventLoop();
      const databaseSpans = getFinishedSpansByName(
        'CloudSpanner.Database.runStream',
      );
      const snapshotSpans = getFinishedSpansByName(
        'CloudSpanner.Snapshot.runStream',
      );
      assert.strictEqual(databaseSpans.length, 1);
      assert.strictEqual(snapshotSpans.length, 1);
      assert.strictEqual(databaseSpans[0].status.code, SpanStatusCode.ERROR);
      assert.strictEqual(snapshotSpans[0].status.code, SpanStatusCode.ERROR);
    });

    it('ends span and sends no RPC when destroyed before reading', async () => {
      const resultStream = warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      resultStream.destroy();

      await flushEventLoop();
      assert.strictEqual(executeStreamingSqlCount, 0);

      const databaseSpans = getFinishedSpansByName(
        'CloudSpanner.Database.runStream',
      );
      assert.strictEqual(databaseSpans.length, 1);
      assert.strictEqual(databaseSpans[0].status.code, SpanStatusCode.UNSET);
    });

    it('ends span and sends no RPC when ended without consuming', async () => {
      const resultStream = warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      resultStream.end();

      await flushEventLoop();
      assert.strictEqual(executeStreamingSqlCount, 0);

      const databaseSpans = getFinishedSpansByName(
        'CloudSpanner.Database.runStream',
      );
      assert.strictEqual(databaseSpans.length, 1);
      assert.strictEqual(databaseSpans[0].status.code, SpanStatusCode.UNSET);
    });

    it('does not schedule transport retries or re-execute query when cancelled before response headers', async () => {
      firstChunkHoldEntered = createDeferred<void>();
      const resultStream = warmDatabase.runStream(SQL_HOLD_BEFORE_FIRST_CHUNK);
      resultStream.on('data', () => {});
      resultStream.on('error', () => {});

      await firstChunkHoldEntered.promise;
      const retryCapture = captureRetryRequestTimers();
      try {
        resultStream.destroy();
        await serverCancelledDeferred.promise;
        await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');
        await new Promise<void>(resolve => setImmediate(resolve));

        assert.strictEqual(
          retryCapture.timers.length,
          0,
          `Expected no retry-request timers after cancelling before response headers, found ${retryCapture.timers.length}`,
        );
        assert.strictEqual(executeStreamingSqlCount, 1);
      } finally {
        retryCapture.restore();
      }
    });

    it('surfaces headerless INVALID_ARGUMENT immediately in a single attempt on runStream', async () => {
      const resultStream = warmDatabase.runStream(
        SQL_HEADERLESS_INVALID_ARGUMENT,
      );
      let receivedError: grpc.ServiceError | undefined;

      await new Promise<void>(resolve => {
        resultStream.on('data', () => {});
        resultStream.on('error', error => {
          receivedError = error as grpc.ServiceError;
        });
        resultStream.on('close', () => resolve());
      });

      assert.ok(receivedError);
      assert.strictEqual(receivedError!.code, grpc.status.INVALID_ARGUMENT);
      assert.strictEqual(executeStreamingSqlCount, 1);
      assertRunStreamSpansStatus(SpanStatusCode.ERROR);
    });

    it('applies exponential backoff on headerless UNAVAILABLE in runStream and cancels timer on destroy()', async () => {
      const backoffScheduled = createDeferred<number>();
      const scheduledHandles: ReturnType<typeof setTimeout>[] = [];
      const clearedHandles = new Set<unknown>();
      const realSetTimeout = global.setTimeout;
      const realClearTimeout = global.clearTimeout;
      const setTimeoutStub = sinon.stub(global, 'setTimeout').callsFake(((
        callback: (...args: unknown[]) => void,
        delay?: number,
        ...args: unknown[]
      ) => {
        const handle = realSetTimeout(callback, delay, ...args);
        if (typeof delay === 'number' && delay >= 350 && delay <= 650) {
          scheduledHandles.push(handle);
          backoffScheduled.resolve(delay);
        }
        return handle;
      }) as typeof setTimeout);
      const clearTimeoutStub = sinon.stub(global, 'clearTimeout').callsFake(((
        handle?: ReturnType<typeof setTimeout>,
      ) => {
        clearedHandles.add(handle);
        return realClearTimeout(handle);
      }) as typeof clearTimeout);

      let resultStream: Transform | undefined;
      try {
        resultStream = warmDatabase.runStream({
          sql: SQL_HEADERLESS_UNAVAILABLE,
          gaxOptions: {
            retry: {
              retryCodes: [grpc.status.UNAVAILABLE],
              backoffSettings: {
                initialRetryDelayMillis: 500,
                retryDelayMultiplier: 1.3,
                maxRetryDelayMillis: 500,
                totalTimeoutMillis: 60000,
              },
            },
          },
        });
        resultStream.on('data', () => {});
        resultStream.on('error', () => {});

        // Fail fast if retry() spins in a hot loop without scheduling backoff.
        const hotLoopGuard = new Promise<number>((_resolve, reject) => {
          const check = () => {
            if (headerlessUnavailableCount >= 3) {
              reject(
                new Error(
                  `Expected backoff timer before retrying; saw ${headerlessUnavailableCount} immediate attempts`,
                ),
              );
              return;
            }
            if (scheduledHandles.length === 0) {
              setImmediate(check);
            }
          };
          setImmediate(check);
        });

        const delayMs = await Promise.race([
          backoffScheduled.promise,
          hotLoopGuard,
        ]);
        assert.ok(delayMs >= 400 && delayMs <= 600);
        assert.strictEqual(headerlessUnavailableCount, 1);

        resultStream.destroy();
        await new Promise<void>(resolve => setImmediate(resolve));

        assert.strictEqual(scheduledHandles.length, 1);
        assert.strictEqual(clearedHandles.has(scheduledHandles[0]), true);
        assert.strictEqual(headerlessUnavailableCount, 1);
        assertRunStreamSpansStatus(SpanStatusCode.UNSET);
      } finally {
        resultStream?.destroy();
        for (const handle of scheduledHandles) {
          realClearTimeout(handle);
        }
        setTimeoutStub.restore();
        clearTimeoutStub.restore();
      }
    });

    it('applies exponential backoff on headerless UNAVAILABLE in Database#run', async () => {
      const backoffDelays: number[] = [];
      const realSetTimeout = global.setTimeout;
      const setTimeoutStub = sinon.stub(global, 'setTimeout').callsFake(((
        callback: (...args: unknown[]) => void,
        delay?: number,
        ...args: unknown[]
      ) => {
        if (typeof delay === 'number' && delay >= 150 && delay <= 260) {
          backoffDelays.push(delay);
          setImmediate(() => callback(...args));
          return realSetTimeout(() => {}, 0);
        }
        return realSetTimeout(callback, delay, ...args);
      }) as typeof setTimeout);

      try {
        const [rows] = await warmDatabase.run({
          sql: SQL_HEADERLESS_UNAVAILABLE_ONCE,
          gaxOptions: {
            retry: {
              retryCodes: [grpc.status.UNAVAILABLE],
              backoffSettings: {
                initialRetryDelayMillis: 200,
                retryDelayMultiplier: 1.3,
                maxRetryDelayMillis: 400,
                totalTimeoutMillis: 60000,
              },
            },
          },
        });

        assert.strictEqual(rows.length, 1);
        assert.strictEqual(headerlessUnavailableOnceCount, 2);
        assert.strictEqual(
          backoffDelays.length,
          1,
          'Expected Snapshot#_run to schedule a backoff timer before retrying UNAVAILABLE',
        );
        assert.ok(backoffDelays[0] >= 160 && backoffDelays[0] <= 240);
      } finally {
        setTimeoutStub.restore();
      }
    });
  });

  describe('Database#runStream (cold-start pending session)', () => {
    it('waits for createSession and drains multi-row stream to OK', async () => {
      const coldDatabase = createColdDatabase();
      try {
        const resultStream = coldDatabase.runStream(SQL_MULTI_CHUNK_COMPLETE);
        let rowsReceived = 0;

        const donePromise = new Promise<void>((resolve, reject) => {
          resultStream.on('data', () => {
            rowsReceived++;
          });
          resultStream.on('error', reject);
          resultStream.on('end', () => resolve());
        });

        await createSessionEntered!.promise;
        assert.strictEqual(executeStreamingSqlCount, 0);
        createSessionGate!.resolve();

        await donePromise;
        assert.strictEqual(rowsReceived, 4);
        assert.strictEqual(executeStreamingSqlCount, 1);
        assert.strictEqual(snapshotEndSpy.callCount, 1);

        await assertMetricsStatus('executeStreamingSql', 'OK', 'CANCELLED');

        assertRunStreamSpansStatus(SpanStatusCode.UNSET);
      } finally {
        await coldDatabase.close();
      }
    });

    it('cancels cold-start multi-row stream cleanly on destroy() inside data handler', async () => {
      const coldDatabase = createColdDatabase();
      try {
        const resultStream = coldDatabase.runStream(SQL_MULTI_ROW_OPEN);
        let rowsReceived = 0;

        const donePromise = new Promise<void>((resolve, reject) => {
          resultStream.on('data', () => {
            rowsReceived++;
            resultStream.destroy();
          });
          resultStream.on('error', reject);
          resultStream.on('close', () => resolve());
        });

        await createSessionEntered!.promise;
        createSessionGate!.resolve();

        await donePromise;
        await serverCancelledDeferred.promise;
        assert.strictEqual(rowsReceived, 1);
        assert.strictEqual(snapshotEndSpy.callCount, 1);

        await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');
        assertRunStreamSpansStatus(SpanStatusCode.UNSET);
      } finally {
        await coldDatabase.close();
      }
    });

    it('forwards response and stats events on cold-start stream and stops cleanly on end() inside stats', async () => {
      const coldDatabase = createColdDatabase();
      try {
        const resultStream = coldDatabase.runStream(SQL_STATS_OPEN);
        let responseCount = 0;
        let statsCount = 0;
        let rowsReceived = 0;

        const donePromise = new Promise<void>((resolve, reject) => {
          resultStream.on('response', () => {
            responseCount++;
          });
          resultStream.on('stats', () => {
            statsCount++;
            resultStream.end();
          });
          resultStream.on('data', () => {
            rowsReceived++;
          });
          resultStream.on('error', reject);
          resultStream.on('end', () => resolve());
        });

        await createSessionEntered!.promise;
        createSessionGate!.resolve();

        await donePromise;
        await serverCancelledDeferred.promise;
        assert.strictEqual(responseCount, 1);
        assert.strictEqual(statsCount, 1);
        assert.strictEqual(rowsReceived, 0);
        assert.strictEqual(snapshotEndSpy.callCount, 1);

        await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');
        assertRunStreamSpansStatus(SpanStatusCode.UNSET);
      } finally {
        await coldDatabase.close();
      }
    });

    it('does not start query and ends span when destroyed while createSession is pending', async () => {
      const coldDatabase = createColdDatabase();
      try {
        const sessionDone = observeGetSessionCompletion(coldDatabase);
        const resultStream = coldDatabase.runStream(SQL_MULTI_ROW_OPEN);
        const errorSpy = sandbox.spy();
        resultStream.on('data', () => {});
        resultStream.on('error', errorSpy);

        await createSessionEntered!.promise;
        resultStream.destroy();
        createSessionGate!.resolve();

        await awaitColdSessionSettlement(sessionDone);
        assert.strictEqual(executeStreamingSqlCount, 0);
        assert.strictEqual(snapshotEndSpy.callCount, 0);
        assert.strictEqual(errorSpy.callCount, 0);

        assertFinishedSpanStatus(
          'CloudSpanner.Database.runStream',
          SpanStatusCode.UNSET,
        );
      } finally {
        await coldDatabase.close();
      }
    });

    it('does not start query and ends span when ended without consuming while createSession is pending', async () => {
      const coldDatabase = createColdDatabase();
      try {
        const sessionDone = observeGetSessionCompletion(coldDatabase);
        const resultStream = coldDatabase.runStream(SQL_MULTI_ROW_OPEN);
        const errorSpy = sandbox.spy();
        resultStream.on('error', errorSpy);

        await createSessionEntered!.promise;
        resultStream.end();
        createSessionGate!.resolve();

        await awaitColdSessionSettlement(sessionDone);
        assert.strictEqual(executeStreamingSqlCount, 0);
        assert.strictEqual(snapshotEndSpy.callCount, 0);
        assert.strictEqual(errorSpy.callCount, 0);

        assertFinishedSpanStatus(
          'CloudSpanner.Database.runStream',
          SpanStatusCode.UNSET,
        );
      } finally {
        await coldDatabase.close();
      }
    });

    it('emits session creation error and marks span ERROR when createSession fails on active stream', async () => {
      const coldDatabase = createColdDatabase();
      try {
        const resultStream = coldDatabase.runStream(SQL_MULTI_ROW_OPEN);
        let receivedError: Error | undefined;

        const donePromise = new Promise<void>(resolve => {
          resultStream.on('data', () => {});
          resultStream.on('error', error => {
            receivedError = error;
          });
          resultStream.on('close', () => resolve());
        });

        await createSessionEntered!.promise;
        createSessionGate!.reject(
          Object.assign(new Error('permission denied creating session'), {
            code: grpc.status.PERMISSION_DENIED,
          }),
        );

        await donePromise;
        assert.ok(receivedError);
        assert.ok(
          receivedError!.message.includes('permission denied creating session'),
        );
        assert.strictEqual(executeStreamingSqlCount, 0);

        await flushEventLoop();
        const databaseSpans = getFinishedSpansByName(
          'CloudSpanner.Database.runStream',
        );
        assert.strictEqual(databaseSpans.length, 1);
        assert.strictEqual(databaseSpans[0].status.code, SpanStatusCode.ERROR);
      } finally {
        await coldDatabase.close();
      }
    });

    it('suppresses session error and keeps span UNSET if createSession fails after destroy()', async () => {
      const coldDatabase = createColdDatabase();
      try {
        const sessionDone = observeGetSessionCompletion(coldDatabase);
        const resultStream = coldDatabase.runStream(SQL_MULTI_ROW_OPEN);
        const errorSpy = sandbox.spy();
        resultStream.on('data', () => {});
        resultStream.on('error', errorSpy);

        await createSessionEntered!.promise;
        resultStream.destroy();
        createSessionGate!.reject(
          Object.assign(new Error('late session failure'), {
            code: grpc.status.PERMISSION_DENIED,
          }),
        );

        await awaitColdSessionSettlement(sessionDone);
        assert.strictEqual(executeStreamingSqlCount, 0);
        assert.strictEqual(errorSpy.callCount, 0);

        assertFinishedSpanStatus(
          'CloudSpanner.Database.runStream',
          SpanStatusCode.UNSET,
        );
      } finally {
        await coldDatabase.close();
      }
    });

    it('suppresses session error and keeps span UNSET if createSession fails after end()', async () => {
      const coldDatabase = createColdDatabase();
      try {
        const sessionDone = observeGetSessionCompletion(coldDatabase);
        const resultStream = coldDatabase.runStream(SQL_MULTI_ROW_OPEN);
        const errorSpy = sandbox.spy();
        resultStream.on('error', errorSpy);

        await createSessionEntered!.promise;
        resultStream.end();
        createSessionGate!.reject(
          Object.assign(new Error('late session failure after end'), {
            code: grpc.status.PERMISSION_DENIED,
          }),
        );

        await awaitColdSessionSettlement(sessionDone);
        assert.strictEqual(executeStreamingSqlCount, 0);
        assert.strictEqual(errorSpy.callCount, 0);

        assertFinishedSpanStatus(
          'CloudSpanner.Database.runStream',
          SpanStatusCode.UNSET,
        );
      } finally {
        await coldDatabase.close();
      }
    });

    it('cancels cold-start multi-row stream cleanly on for-await break', async () => {
      const coldDatabase = createColdDatabase();
      try {
        const resultStream = coldDatabase.runStream(SQL_MULTI_ROW_OPEN);
        let rowsReceived = 0;

        const loopPromise = (async () => {
          for await (const row of resultStream) {
            assert.ok(row);
            rowsReceived++;
            break;
          }
        })();

        await createSessionEntered!.promise;
        createSessionGate!.resolve();

        await loopPromise;
        await serverCancelledDeferred.promise;
        assert.strictEqual(rowsReceived, 1);
        assert.strictEqual(snapshotEndSpy.callCount, 1);

        await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');
        assertRunStreamSpansStatus(SpanStatusCode.UNSET);
      } finally {
        await coldDatabase.close();
      }
    });

    it('cancels cold-start stream and marks spans UNSET when pipeline destination is destroyed early', async () => {
      const coldDatabase = createColdDatabase();
      try {
        const resultStream = coldDatabase.runStream(SQL_MULTI_ROW_OPEN);
        let rowsReceived = 0;

        const destination = new Writable({
          objectMode: true,
          write(_row, _encoding, callback) {
            rowsReceived++;
            callback();
            destination.destroy();
          },
        });

        const pipelinePromise = new Promise<NodeJS.ErrnoException | null>(
          resolve => {
            pipeline(resultStream, destination, error => {
              resolve(error as NodeJS.ErrnoException | null);
            });
          },
        );

        await createSessionEntered!.promise;
        createSessionGate!.resolve();

        const pipelineError = await pipelinePromise;
        await serverCancelledDeferred.promise;
        assert.strictEqual(rowsReceived, 1);
        assert.strictEqual(pipelineError?.code, 'ERR_STREAM_PREMATURE_CLOSE');
        assert.strictEqual(snapshotEndSpy.callCount, 1);

        await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');
        assertRunStreamSpansStatus(SpanStatusCode.UNSET);
      } finally {
        await coldDatabase.close();
      }
    });

    it('propagates custom error and records ERROR span status on cold-start destroy(error)', async () => {
      const coldDatabase = createColdDatabase();
      try {
        const resultStream = coldDatabase.runStream(SQL_MULTI_ROW_OPEN);
        const callerError = new Error('cold-caller-abort');
        let receivedError: Error | undefined;

        const donePromise = new Promise<void>(resolve => {
          resultStream.on('data', () => {
            resultStream.destroy(callerError);
          });
          resultStream.on('error', error => {
            receivedError = error;
          });
          resultStream.on('close', () => resolve());
        });

        await createSessionEntered!.promise;
        createSessionGate!.resolve();

        await donePromise;
        await serverCancelledDeferred.promise;
        assert.strictEqual(receivedError, callerError);
        assert.strictEqual(snapshotEndSpy.callCount, 1);

        await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');
        assertFinishedSpanStatus(
          'CloudSpanner.Database.runStream',
          SpanStatusCode.ERROR,
          'cold-caller-abort',
        );
        assertFinishedSpanStatus(
          'CloudSpanner.Snapshot.runStream',
          SpanStatusCode.ERROR,
          'cold-caller-abort',
        );
      } finally {
        await coldDatabase.close();
      }
    });

    it('records ERROR span status and ends snapshot on cold-start server RPC error', async () => {
      const coldDatabase = createColdDatabase();
      try {
        const resultStream = coldDatabase.runStream(SQL_SERVER_ERROR);
        let receivedError: Error | undefined;

        const donePromise = new Promise<void>(resolve => {
          resultStream.on('data', () => {});
          resultStream.on('error', error => {
            receivedError = error;
          });
          resultStream.on('close', () => resolve());
        });

        await createSessionEntered!.promise;
        createSessionGate!.resolve();

        await donePromise;
        assert.ok(receivedError);
        assert.ok(receivedError!.message.includes('Invalid query'));
        assert.strictEqual(snapshotEndSpy.callCount, 1);

        assertFinishedSpanStatus(
          'CloudSpanner.Database.runStream',
          SpanStatusCode.ERROR,
        );
        assertFinishedSpanStatus(
          'CloudSpanner.Snapshot.runStream',
          SpanStatusCode.ERROR,
        );
      } finally {
        await coldDatabase.close();
      }
    });

    it('cancels cold-start multi-row stream cleanly when this.end() is called after session resolves', async () => {
      const coldDatabase = createColdDatabase();
      try {
        const resultStream = coldDatabase.runStream(SQL_MULTI_ROW_OPEN);
        let rowsReceived = 0;

        const donePromise = new Promise<void>((resolve, reject) => {
          resultStream.on('data', function (this: Transform) {
            rowsReceived++;
            this.end();
          });
          resultStream.on('error', reject);
          resultStream.on('end', () => resolve());
        });

        await createSessionEntered!.promise;
        createSessionGate!.resolve();

        await donePromise;
        await serverCancelledDeferred.promise;
        assert.strictEqual(rowsReceived, 1);
        assert.strictEqual(snapshotEndSpy.callCount, 1);

        await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');

        assertRunStreamSpansStatus(SpanStatusCode.UNSET);
      } finally {
        await coldDatabase.close();
      }
    });

    it('emits Database is closed error when called on a closed database', async () => {
      const closedDatabase = instance.database(
        `closed-database-${++databaseCounter}`,
      );
      await closedDatabase.run(SQL_WARMUP);
      await closedDatabase.close();
      executeStreamingSqlCount = 0;
      spanExporter.reset();

      const resultStream = closedDatabase.runStream(SQL_MULTI_ROW_OPEN);
      let receivedError: Error | undefined;

      await new Promise<void>(resolve => {
        resultStream.on('data', () => {});
        resultStream.on('error', error => {
          receivedError = error;
        });
        resultStream.on('close', () => resolve());
      });

      assert.ok(receivedError);
      assert.strictEqual(receivedError!.message, 'Database is closed.');
      assert.strictEqual(executeStreamingSqlCount, 0);

      await flushEventLoop();
      const databaseSpans = getFinishedSpansByName(
        'CloudSpanner.Database.runStream',
      );
      assert.strictEqual(databaseSpans.length, 1);
      assert.strictEqual(databaseSpans[0].status.code, SpanStatusCode.ERROR);
    });

    it('handles two concurrent cold-start streams when one is destroyed while createSession is pending and the other completes', async () => {
      const coldDatabase = createColdDatabase();
      try {
        const destroyedStream = coldDatabase.runStream(SQL_MULTI_ROW_OPEN);
        const activeStream = coldDatabase.runStream(SQL_MULTI_CHUNK_COMPLETE);
        const errorSpy = sandbox.spy();
        let activeRows = 0;

        destroyedStream.on('data', () => {});
        destroyedStream.on('error', errorSpy);

        const activeDone = new Promise<void>((resolve, reject) => {
          activeStream.on('data', () => {
            activeRows++;
          });
          activeStream.on('error', reject);
          activeStream.on('end', () => resolve());
        });

        await createSessionEntered!.promise;
        destroyedStream.destroy();
        createSessionGate!.resolve();

        await activeDone;
        assert.strictEqual(activeRows, 4);
        assert.strictEqual(executeStreamingSqlCount, 1);
        assert.strictEqual(snapshotEndSpy.callCount, 1);
        assert.strictEqual(errorSpy.callCount, 0);

        const databaseSpans = getFinishedSpansByName(
          'CloudSpanner.Database.runStream',
        );
        assert.strictEqual(databaseSpans.length, 2);
        for (const span of databaseSpans) {
          assert.strictEqual(span.status.code, SpanStatusCode.UNSET);
        }
      } finally {
        await coldDatabase.close();
      }
    });
  });

  describe('Snapshot#runStream direct early-stop', () => {
    it('stops after first row and cancels open multi-row stream on this.end()', async () => {
      const [snapshot] = await warmDatabase.getSnapshot();
      try {
        const resultStream = snapshot.runStream(SQL_MULTI_ROW_OPEN);
        let rowsReceived = 0;

        await new Promise<void>((resolve, reject) => {
          resultStream.on('data', function (this: Transform) {
            rowsReceived++;
            this.end();
          });
          resultStream.on('error', reject);
          resultStream.on('end', () => resolve());
        });

        await serverCancelledDeferred.promise;
        assert.strictEqual(rowsReceived, 1);

        await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');

        const snapshotSpans = getFinishedSpansByName(
          'CloudSpanner.Snapshot.runStream',
        );
        assert.strictEqual(snapshotSpans.length, 1);
        assert.strictEqual(snapshotSpans[0].status.code, SpanStatusCode.UNSET);
      } finally {
        snapshot.end();
      }
    });

    it('does not error on this.end() when snapshot chunk ends mid-row', async () => {
      const [snapshot] = await warmDatabase.getSnapshot();
      try {
        const resultStream = snapshot.runStream(SQL_MID_ROW_OPEN);
        let rowsReceived = 0;

        await new Promise<void>((resolve, reject) => {
          resultStream.on('data', function (this: Transform) {
            rowsReceived++;
            this.end();
          });
          resultStream.on('error', reject);
          resultStream.on('end', () => resolve());
        });

        await serverCancelledDeferred.promise;
        assert.strictEqual(rowsReceived, 1);

        await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');
      } finally {
        snapshot.end();
      }
    });

    it('cancels stream and ends span even if removeAllListeners() is called before destroy()', async () => {
      const [snapshot] = await warmDatabase.getSnapshot();
      try {
        const resultStream = snapshot.runStream(SQL_MULTI_ROW_OPEN);
        let rowsReceived = 0;

        await new Promise<void>(resolve => {
          resultStream.on('data', () => {
            rowsReceived++;
            resultStream.removeAllListeners();
            resultStream.destroy();
            resolve();
          });
        });

        await serverCancelledDeferred.promise;
        assert.strictEqual(rowsReceived, 1);

        await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');

        await flushEventLoop();
        const snapshotSpans = getFinishedSpansByName(
          'CloudSpanner.Snapshot.runStream',
        );
        assert.strictEqual(snapshotSpans.length, 1);
        assert.strictEqual(snapshotSpans[0].status.code, SpanStatusCode.UNSET);
      } finally {
        snapshot.end();
      }
    });

    it('attaches no internal error listeners to Snapshot#runStream or Snapshot#createReadStream', async () => {
      const [snapshot] = await warmDatabase.getSnapshot();
      try {
        const queryStream = snapshot.runStream(SQL_MULTI_ROW_OPEN);
        const readStream = snapshot.createReadStream(TABLE_MULTI_ROW_OPEN, {
          keys: ['1'],
          columns: ['id'],
        });

        assert.strictEqual(queryStream.listenerCount('error'), 0);
        assert.strictEqual(readStream.listenerCount('error'), 0);

        queryStream.destroy();
        readStream.destroy();
      } finally {
        snapshot.end();
      }
    });
  });

  describe('Table#createReadStream early-stop', () => {
    it('cancels open multi-row read stream cleanly on destroy() inside data handler', async () => {
      const table = warmDatabase.table(TABLE_MULTI_ROW_OPEN);
      const resultStream = table.createReadStream({
        keys: ['1'],
        columns: ['id'],
      });
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', () => {
          rowsReceived++;
          resultStream.destroy();
        });
        resultStream.on('error', reject);
        resultStream.on('close', () => resolve());
      });

      await serverCancelledDeferred.promise;
      assert.strictEqual(rowsReceived, 1);
      assert.strictEqual(snapshotEndSpy.callCount, 1);

      await assertMetricsStatus('streamingRead', 'CANCELLED', 'OK');

      assertFinishedSpanStatus(
        'CloudSpanner.Snapshot.createReadStream',
        SpanStatusCode.UNSET,
      );
    });

    it('cancels open multi-row read stream cleanly on this.end() inside data handler', async () => {
      const table = warmDatabase.table(TABLE_MULTI_ROW_OPEN);
      const resultStream = table.createReadStream({
        keys: ['1'],
        columns: ['id'],
      });
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', function (this: Transform) {
          rowsReceived++;
          this.end();
        });
        resultStream.on('error', reject);
        resultStream.on('end', () => resolve());
      });

      await serverCancelledDeferred.promise;
      assert.strictEqual(rowsReceived, 1);
      assert.strictEqual(snapshotEndSpy.callCount, 1);

      await assertMetricsStatus('streamingRead', 'CANCELLED', 'OK');
    });

    it('preserves OK metrics when destroy() is called on multi-row last=true read stream', async () => {
      const table = warmDatabase.table(TABLE_MULTI_ROW_LAST);
      const resultStream = table.createReadStream({
        keys: ['1'],
        columns: ['id'],
      });
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', () => {
          rowsReceived++;
          resultStream.destroy();
        });
        resultStream.on('error', reject);
        resultStream.on('close', () => resolve());
      });

      assert.strictEqual(rowsReceived, 1);
      assert.strictEqual(streamingReadCount, 1);

      await assertMetricsStatus('streamingRead', 'OK', 'CANCELLED');
    });

    it('uses singleUse selector without BeginTransaction and accepts maxStaleness', async () => {
      const table = warmDatabase.table(TABLE_MULTI_ROW_LAST);
      const rows: unknown[] = [];

      await new Promise<void>((resolve, reject) => {
        table
          .createReadStream(
            {keys: ['1'], columns: ['id']},
            {maxStaleness: 10000},
          )
          .on('data', row => rows.push(row))
          .on('error', reject)
          .on('end', () => resolve());
      });

      assert.strictEqual(rows.length, 3);
      assert.strictEqual(beginTransactionCount, 0);
      assert.ok(lastStreamingReadRequest?.transaction?.singleUse?.readOnly);
      assert.strictEqual(
        Number(
          lastStreamingReadRequest?.transaction?.singleUse?.readOnly
            ?.maxStaleness?.seconds,
        ),
        10,
      );
      assert.strictEqual(snapshotEndSpy.callCount, 1);
    });

    it('does not schedule transport retries or re-execute read when cancelled before response headers', async () => {
      firstChunkHoldEntered = createDeferred<void>();
      const table = warmDatabase.table(TABLE_HOLD_BEFORE_FIRST_CHUNK);
      const resultStream = table.createReadStream({
        keys: ['1'],
        columns: ['id'],
      });
      resultStream.on('data', () => {});
      resultStream.on('error', () => {});

      await firstChunkHoldEntered.promise;
      const retryCapture = captureRetryRequestTimers();
      try {
        resultStream.destroy();
        await serverCancelledDeferred.promise;
        await assertMetricsStatus('streamingRead', 'CANCELLED', 'OK');
        await new Promise<void>(resolve => setImmediate(resolve));

        assert.strictEqual(
          retryCapture.timers.length,
          0,
          `Expected no retry-request timers after cancelling before response headers, found ${retryCapture.timers.length}`,
        );
        assert.strictEqual(streamingReadCount, 1);
      } finally {
        retryCapture.restore();
      }
    });

    it('does not start streamingRead when destroyed while cold-start createSession is pending', async () => {
      const coldDatabase = createColdDatabase();
      try {
        const sessionDone = observeGetSessionCompletion(coldDatabase);
        const table = coldDatabase.table(TABLE_MULTI_ROW_OPEN);
        const resultStream = table.createReadStream({
          keys: ['1'],
          columns: ['id'],
        });
        const errorSpy = sandbox.spy();
        resultStream.on('data', () => {});
        resultStream.on('error', errorSpy);

        await createSessionEntered!.promise;
        resultStream.destroy();
        createSessionGate!.resolve();

        await awaitColdSessionSettlement(sessionDone);
        assert.strictEqual(streamingReadCount, 0);
        assert.strictEqual(snapshotEndSpy.callCount, 0);
        assert.strictEqual(errorSpy.callCount, 0);
      } finally {
        await coldDatabase.close();
      }
    });

    it('records ERROR span and ends snapshot on Table#createReadStream server error', async () => {
      const table = warmDatabase.table(TABLE_SERVER_ERROR);
      const resultStream = table.createReadStream({
        keys: ['1'],
        columns: ['id'],
      });
      let receivedError: Error | undefined;

      await new Promise<void>(resolve => {
        resultStream.on('data', () => {});
        resultStream.on('error', error => {
          receivedError = error;
        });
        resultStream.on('close', () => resolve());
      });

      assert.ok(receivedError);
      assert.ok(receivedError!.message.includes('Table read failed'));
      assert.strictEqual(snapshotEndSpy.callCount, 1);
      assertFinishedSpanStatus(
        'CloudSpanner.Snapshot.createReadStream',
        SpanStatusCode.ERROR,
      );
    });

    it('emits session error on Table#createReadStream when cold-start createSession fails', async () => {
      const coldDatabase = createColdDatabase();
      try {
        const table = coldDatabase.table(TABLE_MULTI_ROW_OPEN);
        const resultStream = table.createReadStream({
          keys: ['1'],
          columns: ['id'],
        });
        let receivedError: Error | undefined;

        const donePromise = new Promise<void>(resolve => {
          resultStream.on('data', () => {});
          resultStream.on('error', error => {
            receivedError = error;
          });
          resultStream.on('close', () => resolve());
        });

        await createSessionEntered!.promise;
        createSessionGate!.reject(
          Object.assign(new Error('table session failure'), {
            code: grpc.status.PERMISSION_DENIED,
          }),
        );

        await donePromise;
        assert.ok(receivedError);
        assert.ok(receivedError!.message.includes('table session failure'));
        assert.strictEqual(streamingReadCount, 0);
      } finally {
        await coldDatabase.close();
      }
    });

    it('cancels cold-start Table#createReadStream cleanly on this.end() after session resolves', async () => {
      const coldDatabase = createColdDatabase();
      try {
        const table = coldDatabase.table(TABLE_MULTI_ROW_OPEN);
        const resultStream = table.createReadStream({
          keys: ['1'],
          columns: ['id'],
        });
        let rowsReceived = 0;

        const donePromise = new Promise<void>((resolve, reject) => {
          resultStream.on('data', function (this: Transform) {
            rowsReceived++;
            this.end();
          });
          resultStream.on('error', reject);
          resultStream.on('end', () => resolve());
        });

        await createSessionEntered!.promise;
        createSessionGate!.resolve();

        await donePromise;
        await serverCancelledDeferred.promise;
        assert.strictEqual(rowsReceived, 1);
        assert.strictEqual(snapshotEndSpy.callCount, 1);

        await assertMetricsStatus('streamingRead', 'CANCELLED', 'OK');
        assertFinishedSpanStatus(
          'CloudSpanner.Snapshot.createReadStream',
          SpanStatusCode.UNSET,
        );
      } finally {
        await coldDatabase.close();
      }
    });
  });

  describe('Read/write transaction streaming span events and inline-begin recovery', () => {
    it('records "Stream broken. Safe to retry" span event on first-statement stream error in runTransactionAsync', async () => {
      await warmDatabase.runTransactionAsync(async transaction => {
        let receivedError: Error | undefined;
        await new Promise<void>(resolve => {
          const resultStream = transaction.runStream(SQL_SERVER_ERROR);
          resultStream.on('data', () => {});
          resultStream.on('error', error => {
            receivedError = error;
          });
          resultStream.on('close', () => resolve());
        });
        assert.ok(receivedError);
        await transaction.rollback();
      });

      const snapshotSpan = assertFinishedSpanStatus(
        'CloudSpanner.Snapshot.runStream',
        SpanStatusCode.ERROR,
      );
      const eventNames = snapshotSpan.events.map(event => event.name);
      assert.ok(
        eventNames.includes('Stream broken. Safe to retry'),
        `Expected 'Stream broken. Safe to retry' in span events: ${eventNames.join(', ')}`,
      );
    });

    it('records "Stream broken. Not safe to retry" span event when runTransactionAsync stream is aborted', async () => {
      await warmDatabase.runTransactionAsync(async transaction => {
        const rows: unknown[] = [];
        await new Promise<void>((resolve, reject) => {
          const resultStream = transaction.runStream(SQL_ABORTED_ONCE);
          resultStream.on('data', row => rows.push(row));
          resultStream.on('error', reject);
          resultStream.on('end', () => resolve());
        });
        assert.strictEqual(rows.length, 1);
        await transaction.commit();
      });

      const snapshotSpans = getFinishedSpansByName(
        'CloudSpanner.Snapshot.runStream',
      );
      assert.strictEqual(snapshotSpans.length, 2);
      const abortedSpan = snapshotSpans.find(
        span => span.status.code === SpanStatusCode.ERROR,
      );
      assert.ok(abortedSpan, 'Expected an ERROR span for the aborted attempt');
      const eventNames = abortedSpan!.events.map(event => event.name);
      assert.ok(
        eventNames.includes('Stream broken. Not safe to retry'),
        `Expected 'Stream broken. Not safe to retry' in span events: ${eventNames.join(', ')}`,
      );
    });

    it('allows a subsequent sequential query after early stop before first response in inline-begin transaction', async () => {
      await warmDatabase.runTransactionAsync(async transaction => {
        firstChunkHoldEntered = createDeferred<void>();
        const firstStream = transaction.runStream(SQL_HOLD_BEFORE_FIRST_CHUNK);
        firstStream.on('data', () => {});

        await firstChunkHoldEntered.promise;
        firstStream.destroy();
        await serverCancelledDeferred.promise;

        // Second statement must still inline-begin and succeed instead of hanging.
        const [rows] = await transaction.run(SQL_WARMUP);
        assert.strictEqual(rows.length, 1);
        await transaction.commit();
      });
    });

    it('unblocks a concurrent queued query when inline-begin stream is stopped early before first response', async () => {
      await warmDatabase.runTransactionAsync(async transaction => {
        firstChunkHoldEntered = createDeferred<void>();
        const firstStream = transaction.runStream(SQL_HOLD_BEFORE_FIRST_CHUNK);
        firstStream.on('data', () => {});

        await firstChunkHoldEntered.promise;
        // Start a second statement while firstStream has not received a transaction ID yet.
        const secondQueryPromise = transaction.run(SQL_WARMUP);

        firstStream.destroy();
        await serverCancelledDeferred.promise;

        const [rows] = await secondQueryPromise;
        assert.strictEqual(rows.length, 1);
        await transaction.commit();
      });
    });

    it('unblocks a second stream created before inline-begin owner is stopped early', async () => {
      await warmDatabase.runTransactionAsync(async transaction => {
        firstChunkHoldEntered = createDeferred<void>();
        const firstStream = transaction.runStream(SQL_HOLD_BEFORE_FIRST_CHUNK);
        firstStream.on('data', () => {});

        await firstChunkHoldEntered.promise;
        // Created while inline-begin is in flight, but not reading yet.
        const secondStream = transaction.runStream(SQL_WARMUP);

        firstStream.destroy();
        await serverCancelledDeferred.promise;

        const rows: unknown[] = [];
        await new Promise<void>((resolve, reject) => {
          secondStream.on('data', row => rows.push(row));
          secondStream.on('error', reject);
          secondStream.on('end', () => resolve());
        });

        assert.strictEqual(rows.length, 1);
        await transaction.commit();
      });
    });

    it('unblocks a second stream when inline-begin owner is destroyed without ever reading', async () => {
      await warmDatabase.runTransactionAsync(async transaction => {
        const firstStream = transaction.runStream(SQL_WARMUP);
        const secondStream = transaction.runStream(SQL_WARMUP);
        firstStream.destroy();

        const rows: unknown[] = [];
        await new Promise<void>((resolve, reject) => {
          secondStream.on('data', row => rows.push(row));
          secondStream.on('error', reject);
          secondStream.on('end', () => resolve());
        });

        assert.strictEqual(rows.length, 1);
        await transaction.commit();
      });
    });

    it('retries inline-begin owner on UNAVAILABLE without deadlocking on itself', async () => {
      await warmDatabase.runTransactionAsync(async transaction => {
        const rows: unknown[] = [];
        await new Promise<void>((resolve, reject) => {
          const resultStream = transaction.runStream(SQL_UNAVAILABLE_ONCE);
          resultStream.on('data', row => rows.push(row));
          resultStream.on('error', reject);
          resultStream.on('end', () => resolve());
        });

        assert.strictEqual(rows.length, 1);
        assert.strictEqual(unavailableOnceCount, 2);
        await transaction.commit();
      });
    });

    it('recovers inline-begin on manual getTransaction() when first run() fails', async () => {
      const [transaction] = await warmDatabase.getTransaction();
      try {
        await assert.rejects(
          () => transaction.run(SQL_SERVER_ERROR),
          /Invalid query/,
        );

        const [rows] = await transaction.run(SQL_WARMUP);
        assert.strictEqual(rows.length, 1);
        await transaction.commit();
      } finally {
        transaction.end();
      }
    });

    it('does not execute a queued waiting stream that was destroyed before inline-begin completes', async () => {
      await warmDatabase.runTransactionAsync(async transaction => {
        firstChunkHoldEntered = createDeferred<void>();
        const firstStream = transaction.runStream(SQL_HOLD_BEFORE_FIRST_CHUNK);
        firstStream.on('data', () => {});

        await firstChunkHoldEntered.promise;
        // Start reading secondStream so it joins _waitingRequests, then destroy it before first finishes.
        const secondStream = transaction.runStream(SQL_QUEUED_CANCELLED_WAITER);
        secondStream.on('data', () => {});
        await new Promise<void>(resolve => setImmediate(resolve));
        secondStream.destroy();

        // Stop firstStream so inline-begin recovers, then run a follow-up query that completes the txn.
        firstStream.destroy();
        await serverCancelledDeferred.promise;

        const [rows] = await transaction.run(SQL_WARMUP);
        assert.strictEqual(rows.length, 1);
        assert.strictEqual(queuedCancelledWaiterCount, 0);
        await transaction.commit();
      });
    });

    it('records transaction.id on "Stream broken. Not safe to retry" span event when aborted after begin', async () => {
      const [transaction] = await warmDatabase.getTransaction();
      try {
        // First query populates transaction.id via inline begin.
        await transaction.run(SQL_WARMUP);
        assert.ok(transaction.id);
        const expectedTransactionId = transaction.id!.toString();
        spanExporter.reset();

        let receivedError: grpc.ServiceError | undefined;
        await new Promise<void>(resolve => {
          const resultStream = transaction.runStream(SQL_ABORTED_WITH_ID);
          resultStream.on('data', () => {});
          resultStream.on('error', error => {
            receivedError = error as grpc.ServiceError;
          });
          resultStream.on('close', () => resolve());
        });

        assert.strictEqual(receivedError?.code, grpc.status.ABORTED);
        const snapshotSpan = assertFinishedSpanStatus(
          'CloudSpanner.Snapshot.runStream',
          SpanStatusCode.ERROR,
        );
        const abortedEvent = snapshotSpan.events.find(
          event => event.name === 'Stream broken. Not safe to retry',
        );
        assert.ok(abortedEvent, 'Expected "Stream broken. Not safe to retry"');
        assert.strictEqual(
          abortedEvent!.attributes?.['transaction.id'],
          expectedTransactionId,
        );
      } finally {
        transaction.end();
      }
    });
  });

  describe('Callback runTransaction streaming early-stop', () => {
    it('cancels underlying query stream on destroy() inside callback-mode runTransaction', async () => {
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        warmDatabase.runTransaction((transactionError, transaction) => {
          if (transactionError) {
            reject(transactionError);
            return;
          }
          const resultStream = transaction!.runStream(SQL_MULTI_ROW_OPEN);
          resultStream.on('data', () => {
            rowsReceived++;
            resultStream.destroy();
            transaction!.rollback(rollbackError => {
              if (rollbackError) {
                reject(rollbackError);
                return;
              }
              resolve();
            });
          });
          resultStream.on('error', reject);
        });
      });

      await serverCancelledDeferred.promise;
      assert.strictEqual(rowsReceived, 1);

      await assertMetricsStatus('executeStreamingSql', 'CANCELLED', 'OK');
    });
  });
});
