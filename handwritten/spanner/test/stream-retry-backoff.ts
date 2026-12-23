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
import {Transform} from 'stream';
import {grpc} from 'google-gax';
// eslint-disable-next-line n/no-extraneous-import
import {ServerWritableStream} from '@grpc/grpc-js';
import {SpanStatusCode} from '@opentelemetry/api';
import {
  AlwaysOnSampler,
  InMemorySpanExporter,
  NodeTracerProvider,
} from '@opentelemetry/sdk-trace-node';
// eslint-disable-next-line n/no-extraneous-import
import {ReadableSpan, SimpleSpanProcessor} from '@opentelemetry/sdk-trace-base';
import {protos} from '@google-cloud/spanner-api';
import * as mock from './mockserver/mockspanner';
import {Database, Instance, Spanner} from '../src';
import {disableTransportRetries} from '../src/common';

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

describe('Streaming retry and backoff end-to-end behavior with mock Spanner server', () => {
  const PROJECT_ID = 'fake-project-id';
  const INSTANCE_NAME = 'fake-instance';
  const SQL_WARMUP = 'SELECT 1';
  const SQL_HOLD_BEFORE_FIRST_CHUNK = 'SELECT id FROM HoldBeforeFirstChunk';
  const SQL_HEADERLESS_INVALID_ARGUMENT =
    'SELECT id FROM HeaderlessInvalidArgument';
  const SQL_HEADERLESS_UNAVAILABLE = 'SELECT id FROM HeaderlessUnavailable';
  const SQL_HEADERLESS_UNAVAILABLE_ONCE =
    'SELECT id FROM HeaderlessUnavailableOnce';

  const server = new grpc.Server();
  let mockSpanner: mock.MockSpanner;
  let port: number;

  let traceExporter: InMemorySpanExporter;
  let tracerProvider: NodeTracerProvider;

  let spanner: Spanner;
  let instance: Instance;
  let warmDatabase: Database;
  let databaseCounter = 0;

  let firstChunkHoldEntered: Deferred<void> | null = null;
  let serverCancelledDeferred: Deferred<void>;
  let executeStreamingSqlCount = 0;
  let headerlessUnavailableCount = 0;
  let headerlessUnavailableOnceCount = 0;

  function assertFinishedSpanStatus(
    spanName: string,
    expectedCode: SpanStatusCode,
  ): ReadableSpan {
    const matching = traceExporter
      .getFinishedSpans()
      .filter(span => span.name === spanName);
    assert.strictEqual(
      matching.length,
      1,
      `Expected exactly 1 finished ${spanName} span, found ${matching.length}`,
    );
    assert.strictEqual(matching[0].status.code, expectedCode);
    return matching[0];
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

  before(async () => {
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

      implementation.executeStreamingSql = (
        call: ServerWritableStream<
          spannerProto.IExecuteSqlRequest,
          spannerProto.IPartialResultSet
        >,
      ) => {
        executeStreamingSqlCount++;
        const sql = call.request.sql;

        if (sql === SQL_HOLD_BEFORE_FIRST_CHUNK) {
          call.on('cancelled', () => {
            serverCancelledDeferred.resolve();
          });
          firstChunkHoldEntered?.resolve();
          return;
        }

        if (sql === SQL_HEADERLESS_INVALID_ARGUMENT) {
          const invalidError = Object.assign(
            new Error('Invalid query before headers'),
            {code: grpc.status.INVALID_ARGUMENT},
          );
          call.emit('error', invalidError);
          return;
        }

        if (sql === SQL_HEADERLESS_UNAVAILABLE) {
          headerlessUnavailableCount++;
          const unavailableError = Object.assign(
            new Error('Transient unavailable before headers'),
            {code: grpc.status.UNAVAILABLE},
          );
          call.emit('error', unavailableError);
          return;
        }

        if (sql === SQL_HEADERLESS_UNAVAILABLE_ONCE) {
          headerlessUnavailableOnceCount++;
          if (headerlessUnavailableOnceCount === 1) {
            const unavailableError = Object.assign(
              new Error('Transient unavailable once before headers'),
              {code: grpc.status.UNAVAILABLE},
            );
            call.emit('error', unavailableError);
            return;
          }
          call.write(
            spannerProto.PartialResultSet.create({
              metadata: createInt64Fields('id'),
              values: [{stringValue: '1'}],
              last: true,
            }),
          );
          call.end();
          return;
        }

        originalExecuteStreamingSql(call);
      };

      originalAddService(service, implementation);
    }) as typeof server.addService;

    mockSpanner = mock.createMockSpanner(server);

    mockSpanner.putStatementResult(
      SQL_WARMUP,
      mock.StatementResult.resultSet(
        spannerProto.ResultSet.create({
          metadata: createInt64Fields('n'),
          rows: [{values: [{stringValue: '1'}]}],
        }),
      ),
    );

    port = await new Promise<number>((resolve, reject) => {
      server.bindAsync(
        'localhost:0',
        grpc.ServerCredentials.createInsecure(),
        (err, boundPort) => {
          if (err) {
            reject(err);
          } else {
            resolve(boundPort);
          }
        },
      );
    });

    traceExporter = new InMemorySpanExporter();
    tracerProvider = new NodeTracerProvider({
      sampler: new AlwaysOnSampler(),
      spanProcessors: [new SimpleSpanProcessor(traceExporter)],
    });

    spanner = new Spanner({
      projectId: PROJECT_ID,
      servicePath: 'localhost',
      port,
      sslCreds: grpc.credentials.createInsecure(),
      observabilityOptions: {
        tracerProvider,
        enableExtendedTracing: false,
      },
    });
    instance = spanner.instance(INSTANCE_NAME);
    warmDatabase = instance.database('warm-retry-db');

    // Warm up multiplexed session.
    const [warmupRows] = await warmDatabase.run(SQL_WARMUP);
    assert.strictEqual(warmupRows.length, 1);
  });

  after(async () => {
    await warmDatabase.close();
    await spanner.close();
    await tracerProvider.shutdown();
    server.forceShutdown();
  });

  beforeEach(() => {
    traceExporter.reset();
    firstChunkHoldEntered = null;
    serverCancelledDeferred = createDeferred<void>();
    executeStreamingSqlCount = 0;
    headerlessUnavailableCount = 0;
    headerlessUnavailableOnceCount = 0;
  });

  afterEach(() => {
    sinon.restore();
  });

  it('does not schedule transport retries or re-execute query when cancelled before response headers', async () => {
    const [snapshot] = await warmDatabase.getSnapshot();
    try {
      firstChunkHoldEntered = createDeferred<void>();
      const resultStream = snapshot.runStream(SQL_HOLD_BEFORE_FIRST_CHUNK);
      resultStream.on('data', () => {});
      resultStream.on('error', () => {});

      await firstChunkHoldEntered.promise;
      const retryCapture = captureRetryRequestTimers();
      try {
        resultStream.destroy();
        await serverCancelledDeferred.promise;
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
    } finally {
      snapshot.end();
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
  });

  it('applies exponential backoff on headerless UNAVAILABLE in Snapshot#runStream and cancels timer on destroy()', async () => {
    const [snapshot] = await warmDatabase.getSnapshot();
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
      if (typeof delay === 'number' && delay >= 45000 && delay <= 60000) {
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
      resultStream = snapshot.runStream({
        sql: SQL_HEADERLESS_UNAVAILABLE,
        gaxOptions: {
          retry: {
            retryCodes: [grpc.status.UNAVAILABLE],
            backoffSettings: {
              initialRetryDelayMillis: 60000,
              retryDelayMultiplier: 1.3,
              maxRetryDelayMillis: 60000,
              totalTimeoutMillis: 120000,
            },
          },
        },
      });
      resultStream.on('data', () => {});
      resultStream.on('error', () => {});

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
      assert.ok(delayMs >= 48000 && delayMs <= 60000);
      assert.strictEqual(headerlessUnavailableCount, 1);

      resultStream.destroy();
      await new Promise<void>(resolve => setImmediate(resolve));

      assert.strictEqual(scheduledHandles.length, 1);
      assert.strictEqual(clearedHandles.has(scheduledHandles[0]), true);
      assert.strictEqual(headerlessUnavailableCount, 1);
    } finally {
      resultStream?.destroy();
      for (const handle of scheduledHandles) {
        realClearTimeout(handle);
      }
      setTimeoutStub.restore();
      clearTimeoutStub.restore();
      snapshot.end();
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

  it('does not schedule retry in Snapshot#run when snapshot.end() is called before error arrives', async () => {
    const [snapshot] = await warmDatabase.getSnapshot();
    const unavailableError = Object.assign(new Error('Transient unavailable'), {
      code: grpc.status.UNAVAILABLE,
    }) as grpc.ServiceError;
    const fakeRequestStream = new Transform({
      objectMode: true,
      transform(chunk, _encoding, callback) {
        callback(null, chunk);
      },
    });
    let requestCount = 0;
    snapshot.requestStream = (() => {
      requestCount++;
      return fakeRequestStream;
    }) as typeof snapshot.requestStream;

    const runPromise = snapshot.run({
      sql: SQL_WARMUP,
      gaxOptions: {
        retry: {
          backoffSettings: {
            initialRetryDelayMillis: 10000,
            maxRetryDelayMillis: 10000,
            retryDelayMultiplier: 1,
            totalTimeoutMillis: 30000,
          },
        },
      },
    });
    snapshot.end();
    fakeRequestStream.emit('error', unavailableError);

    await assert.rejects(
      () => runPromise,
      error => error === unavailableError,
    );
    assert.strictEqual(requestCount, 1);
  });

  it('does not retry Snapshot#runStream when snapshot.end() is called before UNAVAILABLE arrives', async () => {
    const [snapshot] = await warmDatabase.getSnapshot();
    const unavailableError = Object.assign(
      new Error('Transient stream unavailable'),
      {code: grpc.status.UNAVAILABLE},
    ) as grpc.ServiceError;
    const fakeRequestStream = new Transform({
      objectMode: true,
      transform(chunk, _encoding, callback) {
        callback(null, chunk);
      },
    });
    let requestCount = 0;
    snapshot.requestStream = (() => {
      requestCount++;
      return fakeRequestStream;
    }) as typeof snapshot.requestStream;

    const resultStream = snapshot.runStream({
      sql: SQL_WARMUP,
      gaxOptions: {
        retry: {
          backoffSettings: {
            initialRetryDelayMillis: 10000,
            maxRetryDelayMillis: 10000,
            retryDelayMultiplier: 1,
            totalTimeoutMillis: 30000,
          },
        },
      },
    });
    let receivedError: Error | undefined;
    const streamClosed = new Promise<void>(resolve => {
      resultStream.on('data', () => {});
      resultStream.on('error', error => {
        receivedError = error;
      });
      resultStream.on('close', () => resolve());
    });

    await new Promise<void>(resolve => setImmediate(resolve));
    snapshot.end();
    fakeRequestStream.emit('error', unavailableError);

    await streamClosed;
    assert.strictEqual(receivedError, unavailableError);
    assert.strictEqual(requestCount, 1);
  });

  it('invokes Snapshot#run callback asynchronously and once when snapshot.end() cancels a retry timer', async () => {
    const [snapshot] = await warmDatabase.getSnapshot();
    const realSetTimeout = global.setTimeout;
    const realClearTimeout = global.clearTimeout;
    const scheduledHandles: NodeJS.Timeout[] = [];
    const clearedHandles = new Set<NodeJS.Timeout>();
    const backoffScheduled = createDeferred<number>();

    const setTimeoutStub = sinon.stub(global, 'setTimeout').callsFake(((
      callback: (...args: unknown[]) => void,
      delay?: number,
      ...args: unknown[]
    ) => {
      const handle = realSetTimeout(callback, delay, ...args);
      if (typeof delay === 'number' && delay >= 45000 && delay <= 60000) {
        scheduledHandles.push(handle);
        backoffScheduled.resolve(delay);
      }
      return handle;
    }) as typeof setTimeout);
    const clearTimeoutStub = sinon
      .stub(global, 'clearTimeout')
      .callsFake((handle => {
        if (handle) {
          clearedHandles.add(handle as NodeJS.Timeout);
        }
        return realClearTimeout(handle);
      }) as typeof clearTimeout);

    try {
      let insideEnd = false;
      let calledSynchronouslyInsideEnd = false;
      let callbackCount = 0;
      let receivedError: grpc.ServiceError | undefined;
      const callbackDone = createDeferred<void>();

      snapshot.run(
        {
          sql: SQL_HEADERLESS_UNAVAILABLE,
          gaxOptions: {
            retry: {
              backoffSettings: {
                initialRetryDelayMillis: 60000,
                maxRetryDelayMillis: 60000,
                retryDelayMultiplier: 1,
                totalTimeoutMillis: 120000,
              },
            },
          },
        },
        error => {
          callbackCount++;
          if (insideEnd) {
            calledSynchronouslyInsideEnd = true;
          }
          receivedError = error ?? undefined;
          callbackDone.resolve();
        },
      );

      await backoffScheduled.promise;

      insideEnd = true;
      snapshot.end();
      insideEnd = false;

      assert.strictEqual(
        clearedHandles.has(scheduledHandles[0]),
        true,
        'Expected retry timer to be cleared synchronously during snapshot.end()',
      );
      await callbackDone.promise;
      await new Promise<void>(resolve => setImmediate(resolve));

      assert.strictEqual(
        calledSynchronouslyInsideEnd,
        false,
        'Snapshot#run callback must not run synchronously inside snapshot.end()',
      );
      assert.strictEqual(callbackCount, 1);
      assert.strictEqual(receivedError?.code, grpc.status.UNAVAILABLE);
    } finally {
      for (const handle of scheduledHandles) {
        realClearTimeout(handle);
      }
      setTimeoutStub.restore();
      clearTimeoutStub.restore();
      snapshot.end();
    }
  });

  it('cancels Snapshot#runStream backoff retry timer and settles immediately when snapshot.end() is called', async () => {
    const [snapshot] = await warmDatabase.getSnapshot();
    const realSetTimeout = global.setTimeout;
    const realClearTimeout = global.clearTimeout;
    const scheduledHandles: NodeJS.Timeout[] = [];
    const clearedHandles = new Set<NodeJS.Timeout>();
    const backoffScheduled = createDeferred<number>();

    const setTimeoutStub = sinon.stub(global, 'setTimeout').callsFake(((
      callback: (...args: unknown[]) => void,
      delay?: number,
      ...args: unknown[]
    ) => {
      const handle = realSetTimeout(callback, delay, ...args);
      if (typeof delay === 'number' && delay >= 45000 && delay <= 60000) {
        scheduledHandles.push(handle);
        backoffScheduled.resolve(delay);
      }
      return handle;
    }) as typeof setTimeout);
    const clearTimeoutStub = sinon
      .stub(global, 'clearTimeout')
      .callsFake((handle => {
        if (handle) {
          clearedHandles.add(handle as NodeJS.Timeout);
        }
        return realClearTimeout(handle);
      }) as typeof clearTimeout);

    try {
      const resultStream = snapshot.runStream({
        sql: SQL_HEADERLESS_UNAVAILABLE,
        gaxOptions: {
          retry: {
            backoffSettings: {
              initialRetryDelayMillis: 60000,
              maxRetryDelayMillis: 60000,
              retryDelayMultiplier: 1,
              totalTimeoutMillis: 120000,
            },
          },
        },
      });
      let receivedError: grpc.ServiceError | undefined;
      const streamClosed = new Promise<void>(resolve => {
        resultStream.on('data', () => {});
        resultStream.on('error', error => {
          receivedError = error as grpc.ServiceError;
        });
        resultStream.on('close', () => resolve());
      });

      const delayMs = await backoffScheduled.promise;
      assert.ok(delayMs >= 48000 && delayMs <= 60000);

      snapshot.end();

      await streamClosed;
      assert.strictEqual(scheduledHandles.length, 1);
      assert.strictEqual(clearedHandles.has(scheduledHandles[0]), true);
      assert.strictEqual(receivedError?.code, grpc.status.UNAVAILABLE);
      assert.strictEqual(headerlessUnavailableCount, 1);
      assertFinishedSpanStatus(
        'CloudSpanner.Snapshot.runStream',
        SpanStatusCode.ERROR,
      );
    } finally {
      for (const handle of scheduledHandles) {
        realClearTimeout(handle);
      }
      setTimeoutStub.restore();
      clearTimeoutStub.restore();
      snapshot.end();
    }
  });

  describe('gaxServerStreamingRetries compatibility and disableTransportRetries', () => {
    it('works with gaxServerStreamingRetries enabled and gaxOptions.retry.backoffSettings configured', async () => {
      const streamingRetryWarnings: Error[] = [];
      const onWarning = (warning: Error) => {
        if (warning.name === 'UnsupportedParameterWarning') {
          streamingRetryWarnings.push(warning);
        }
      };
      process.on('warning', onWarning);

      const gaxRetrySpanner = new Spanner(
        Object.assign(
          {
            projectId: PROJECT_ID,
            servicePath: 'localhost',
            port,
            sslCreds: grpc.credentials.createInsecure(),
          },
          {gaxServerStreamingRetries: true},
        ),
      );
      const gaxRetryDatabase = gaxRetrySpanner
        .instance(INSTANCE_NAME)
        .database(`gax-streaming-retry-${++databaseCounter}`);

      const realSetTimeout = global.setTimeout;
      const setTimeoutStub = sinon.stub(global, 'setTimeout').callsFake(((
        callback: (...args: unknown[]) => void,
        delay?: number,
        ...args: unknown[]
      ) => {
        if (typeof delay === 'number' && delay >= 150 && delay <= 260) {
          setImmediate(() => callback(...args));
          return realSetTimeout(() => {}, 0);
        }
        return realSetTimeout(callback, delay, ...args);
      }) as typeof setTimeout);

      try {
        const streamRows: unknown[] = [];
        await new Promise<void>((resolve, reject) => {
          const resultStream = gaxRetryDatabase.runStream({
            sql: SQL_HEADERLESS_UNAVAILABLE_ONCE,
            gaxOptions: {
              retry: {
                backoffSettings: {
                  initialRetryDelayMillis: 200,
                  maxRetryDelayMillis: 400,
                  retryDelayMultiplier: 1.5,
                  totalTimeoutMillis: 60000,
                },
              },
            },
          });
          resultStream.on('data', row => streamRows.push(row));
          resultStream.on('error', reject);
          resultStream.on('end', () => resolve());
        });

        assert.strictEqual(streamRows.length, 1);
        assert.strictEqual(headerlessUnavailableOnceCount, 2);

        headerlessUnavailableOnceCount = 0;
        const [runRows] = await gaxRetryDatabase.run({
          sql: SQL_HEADERLESS_UNAVAILABLE_ONCE,
          gaxOptions: {
            retry: {
              backoffSettings: {
                initialRetryDelayMillis: 200,
                maxRetryDelayMillis: 400,
                retryDelayMultiplier: 1.5,
                totalTimeoutMillis: 60000,
              },
            },
          },
        });
        assert.strictEqual(runRows.length, 1);
        assert.strictEqual(headerlessUnavailableOnceCount, 2);

        await new Promise<void>(resolve => setImmediate(resolve));
        assert.strictEqual(
          streamingRetryWarnings.length,
          0,
          `Unexpected gax streaming warnings: ${streamingRetryWarnings.map(w => w.message).join('; ')}`,
        );
      } finally {
        setTimeoutStub.restore();
        process.removeListener('warning', onWarning);
        await gaxRetrySpanner.close();
      }
    });

    it('disables gax transport retries cleanly when gaxServerStreamingRetries is enabled without gaxOptions or with custom retryCodes', async () => {
      const gaxRetrySpanner = new Spanner(
        Object.assign(
          {
            projectId: PROJECT_ID,
            servicePath: 'localhost',
            port,
            sslCreds: grpc.credentials.createInsecure(),
          },
          {gaxServerStreamingRetries: true},
        ),
      );
      const gaxRetryDatabase = gaxRetrySpanner
        .instance(INSTANCE_NAME)
        .database(`gax-streaming-default-${++databaseCounter}`);

      try {
        let invalidError: grpc.ServiceError | undefined;
        await new Promise<void>(resolve => {
          const resultStream = gaxRetryDatabase.runStream(
            SQL_HEADERLESS_INVALID_ARGUMENT,
          );
          resultStream.on('data', () => {});
          resultStream.on('error', error => {
            invalidError = error as grpc.ServiceError;
          });
          resultStream.on('close', () => resolve());
        });
        assert.strictEqual(invalidError?.code, grpc.status.INVALID_ARGUMENT);
        assert.strictEqual(executeStreamingSqlCount, 1);

        executeStreamingSqlCount = 0;
        let customRetryError: grpc.ServiceError | undefined;
        await new Promise<void>(resolve => {
          const resultStream = gaxRetryDatabase.runStream({
            sql: SQL_HEADERLESS_INVALID_ARGUMENT,
            gaxOptions: {
              retry: {
                retryCodes: [grpc.status.INVALID_ARGUMENT],
                shouldRetryFn: () => true,
                backoffSettings: {
                  initialRetryDelayMillis: 10,
                  maxRetryDelayMillis: 50,
                  retryDelayMultiplier: 1.5,
                  totalTimeoutMillis: 5000,
                },
              },
            },
          });
          resultStream.on('data', () => {});
          resultStream.on('error', error => {
            customRetryError = error as grpc.ServiceError;
          });
          resultStream.on('close', () => resolve());
        });
        assert.strictEqual(
          customRetryError?.code,
          grpc.status.INVALID_ARGUMENT,
        );
        assert.strictEqual(executeStreamingSqlCount, 1);
      } finally {
        await gaxRetrySpanner.close();
      }
    });

    it('preserves unrelated options without mutating input in disableTransportRetries()', () => {
      const originalOptions = {
        timeout: 5000,
        maxRetries: 3,
        retry: {
          retryCodes: [grpc.status.UNAVAILABLE],
          backoffSettings: {
            initialRetryDelayMillis: 50,
            retryDelayMultiplier: 1.3,
            maxRetryDelayMillis: 500,
          },
          shouldRetryFn: () => true,
        },
        retryRequestOptions: {
          objectMode: true,
          retries: 5,
          noResponseRetries: 3,
        },
      };

      const defaultResult = disableTransportRetries(originalOptions);
      assert.strictEqual(defaultResult.timeout, 5000);
      assert.strictEqual(defaultResult.maxRetries, undefined);
      assert.strictEqual(defaultResult.retry, undefined);
      assert.deepStrictEqual(defaultResult.retryRequestOptions, {
        objectMode: true,
        retries: 0,
        noResponseRetries: 0,
      });

      const gaxStreamingResult = disableTransportRetries(originalOptions, true);
      assert.strictEqual(gaxStreamingResult.timeout, 5000);
      assert.strictEqual(gaxStreamingResult.maxRetries, undefined);
      assert.strictEqual(gaxStreamingResult.retryRequestOptions, undefined);
      assert.strictEqual(gaxStreamingResult.retry, null);

      const retryNullOptions = {
        retry: null,
        maxRetries: 2,
      } as unknown as Parameters<typeof disableTransportRetries>[0];
      const defaultRetryNull = disableTransportRetries(retryNullOptions);
      assert.strictEqual(defaultRetryNull.retry, undefined);
      assert.strictEqual(defaultRetryNull.maxRetries, undefined);
      const gaxRetryNull = disableTransportRetries(retryNullOptions, true);
      assert.strictEqual(gaxRetryNull.retry, null);
      assert.strictEqual(gaxRetryNull.maxRetries, undefined);

      assert.strictEqual(originalOptions.maxRetries, 3);
      assert.deepStrictEqual(originalOptions.retry.retryCodes, [
        grpc.status.UNAVAILABLE,
      ]);
      assert.strictEqual(originalOptions.retryRequestOptions.retries, 5);
      assert.strictEqual(
        originalOptions.retryRequestOptions.noResponseRetries,
        3,
      );
    });
  });
});
