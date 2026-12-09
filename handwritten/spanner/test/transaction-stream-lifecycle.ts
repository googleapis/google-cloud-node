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
import {Writable, pipeline} from 'stream';
import {grpc} from 'google-gax';
import {SpanStatusCode} from '@opentelemetry/api';
import {protos} from '@google-cloud/spanner-api';
import * as mock from './mockserver/mockspanner';
import * as common from '../src/common';
import {
  SQL_WARMUP,
  StreamTestHarness,
  createDeferred,
  createInt64Fields,
  describeTransactionSelector,
  flushEventLoop,
  multiRowChunks,
} from './mockserver/stream-test-harness';

import spannerProto = protos.google.spanner.v1;

describe('Read/write transaction streaming lifecycle and inline-begin recovery', () => {
  const SQL_MULTI_ROW_OPEN = 'SELECT id FROM MultiRowOpen';
  const SQL_SERVER_ERROR = 'SELECT id FROM ServerError';

  let harness: StreamTestHarness;

  before(async () => {
    harness = await StreamTestHarness.create();
  });

  after(async () => {
    await harness.close();
  });

  beforeEach(async () => {
    await harness.reset();
    harness.registerOpenSql(SQL_MULTI_ROW_OPEN);
    harness.registerErrorSql(
      SQL_SERVER_ERROR,
      Object.assign(new Error('Invalid query'), {
        code: grpc.status.INVALID_ARGUMENT,
      }) as grpc.ServiceError,
    );
  });

  afterEach(async () => {
    await harness.cleanupAfterEach();
  });

  function registerHoldBeforeFirstChunk(sql: string): Promise<void> {
    const entered = createDeferred<void>();
    harness.onSql(sql, call => {
      harness.openStream(call, []);
      entered.resolve();
    });
    return entered.promise;
  }

  function registerGatedBeginSql(sql: string): {
    entered: Promise<void>;
    gate: ReturnType<typeof createDeferred<void>>;
    getTransactionId: () => Uint8Array | string | null | undefined;
  } {
    const entered = createDeferred<void>();
    const gate = harness.trackGate(createDeferred<void>());
    let capturedTransactionId: Uint8Array | string | null | undefined;

    harness.registerSelect1(sql);
    harness.onSql(sql, (call, defaultHandler) => {
      const originalWrite = call.write.bind(call);
      call.write = ((
        chunk: spannerProto.IPartialResultSet,
        ...rest: unknown[]
      ) => {
        if (!capturedTransactionId && chunk?.metadata?.transaction?.id) {
          capturedTransactionId = chunk.metadata.transaction.id;
        }
        return (originalWrite as (...args: unknown[]) => boolean)(
          chunk,
          ...rest,
        );
      }) as typeof call.write;
      entered.resolve();
      void (async () => {
        await gate.promise;
        defaultHandler(call);
      })();
    });

    return {
      entered: entered.promise,
      gate,
      getTransactionId: () => capturedTransactionId,
    };
  }

  function registerHoldThenAbortSql(sql: string): {
    entered: Promise<void>;
    gate: ReturnType<typeof createDeferred<void>>;
  } {
    const entered = createDeferred<void>();
    const gate = harness.trackGate(createDeferred<void>());

    harness.onSql(sql, call => {
      entered.resolve();
      void (async () => {
        await gate.promise;
        harness.failStream(
          call,
          Object.assign(
            new Error('Transaction aborted before transaction ID'),
            {
              code: grpc.status.ABORTED,
              metadata: mock.MockSpanner.createMinimalRetryDelayMetadata(),
            },
          ) as grpc.ServiceError,
        );
      })();
    });

    return {entered: entered.promise, gate};
  }

  describe('inline-begin recovery and span events', () => {
    it('records "Stream broken. Safe to retry" span event on first-statement stream error in runTransactionAsync', async () => {
      await harness.warmDatabase.runTransactionAsync(async transaction => {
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

      const snapshotSpan = harness.assertFinishedSpanStatus(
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
      const sql = 'SELECT id FROM AbortedOnce';
      let attemptCount = 0;
      harness.registerSelect1(sql);
      harness.onSql(sql, (call, defaultHandler) => {
        attemptCount++;
        if (attemptCount === 1) {
          harness.failStream(
            call,
            Object.assign(new Error('Transaction aborted'), {
              code: grpc.status.ABORTED,
              metadata: mock.MockSpanner.createMinimalRetryDelayMetadata(),
            }) as grpc.ServiceError,
          );
          return;
        }
        defaultHandler(call);
      });

      await harness.warmDatabase.runTransactionAsync(async transaction => {
        const rows: unknown[] = [];
        await new Promise<void>((resolve, reject) => {
          const resultStream = transaction.runStream(sql);
          resultStream.on('data', row => rows.push(row));
          resultStream.on('error', reject);
          resultStream.on('end', () => resolve());
        });
        assert.strictEqual(rows.length, 1);
        await transaction.commit();
      });

      const snapshotSpans = harness.getFinishedSpansByName(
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
      const sql = 'SELECT id FROM HoldBeforeFirstChunk';
      const entered = registerHoldBeforeFirstChunk(sql);

      await harness.warmDatabase.runTransactionAsync(async transaction => {
        const firstStream = transaction.runStream(sql);
        firstStream.on('data', () => {});

        await entered;
        firstStream.destroy();
        await harness.serverCancelled;

        // Second statement must still inline-begin and succeed instead of hanging.
        const [rows] = await transaction.run(SQL_WARMUP);
        assert.strictEqual(rows.length, 1);
        assert.strictEqual(harness.beginTransactionCount, 0);
        await transaction.commit();
      });
    });

    it('unblocks a concurrent queued query when inline-begin stream is stopped early before first response', async () => {
      const sql = 'SELECT id FROM HoldBeforeFirstChunk';
      const entered = registerHoldBeforeFirstChunk(sql);

      await harness.warmDatabase.runTransactionAsync(async transaction => {
        const firstStream = transaction.runStream(sql);
        firstStream.on('data', () => {});

        await entered;
        // Start a second statement while firstStream has not received a transaction ID yet.
        const secondQueryPromise = transaction.run(SQL_WARMUP);

        firstStream.destroy();
        await harness.serverCancelled;

        const [rows] = await secondQueryPromise;
        assert.strictEqual(rows.length, 1);
        assert.strictEqual(harness.beginTransactionCount, 1);
        await transaction.commit();
      });
    });

    it('unblocks a second stream created before inline-begin owner is stopped early', async () => {
      const sql = 'SELECT id FROM HoldBeforeFirstChunk';
      const entered = registerHoldBeforeFirstChunk(sql);

      await harness.warmDatabase.runTransactionAsync(async transaction => {
        const firstStream = transaction.runStream(sql);
        firstStream.on('data', () => {});

        await entered;
        // Created while inline-begin is in flight, but not reading yet.
        const secondStream = transaction.runStream(SQL_WARMUP);

        firstStream.destroy();
        await harness.serverCancelled;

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
      await harness.warmDatabase.runTransactionAsync(async transaction => {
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
      const sql = 'SELECT id FROM UnavailableOnce';
      let attemptCount = 0;
      harness.registerSelect1(sql);
      harness.onSql(sql, (call, defaultHandler) => {
        attemptCount++;
        if (attemptCount === 1) {
          harness.failStream(
            call,
            Object.assign(new Error('Transient unavailable'), {
              code: grpc.status.UNAVAILABLE,
            }) as grpc.ServiceError,
          );
          return;
        }
        defaultHandler(call);
      });

      const delayStub = sinon.stub(common, 'getNextRetryDelayMs').returns(0);
      try {
        await harness.warmDatabase.runTransactionAsync(async transaction => {
          const rows: unknown[] = [];
          await new Promise<void>((resolve, reject) => {
            const resultStream = transaction.runStream(sql);
            resultStream.on('data', row => rows.push(row));
            resultStream.on('error', reject);
            resultStream.on('end', () => resolve());
          });

          assert.strictEqual(rows.length, 1);
          assert.strictEqual(attemptCount, 2);
          await transaction.commit();
        });
      } finally {
        delayStub.restore();
      }
    });

    it('recovers inline-begin on manual getTransaction() when first run() fails', async () => {
      const [transaction] = await harness.warmDatabase.getTransaction();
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

    it('recovers inline-begin on manual getTransaction() when first runStream() fails', async () => {
      const [transaction] = await harness.warmDatabase.getTransaction();
      try {
        let receivedError: grpc.ServiceError | undefined;
        await new Promise<void>(resolve => {
          const resultStream = transaction.runStream(SQL_SERVER_ERROR);
          resultStream.on('data', () => {});
          resultStream.on('error', error => {
            receivedError = error as grpc.ServiceError;
          });
          resultStream.on('close', () => resolve());
        });
        assert.strictEqual(receivedError?.code, grpc.status.INVALID_ARGUMENT);

        const [rows] = await transaction.run(SQL_WARMUP);
        assert.strictEqual(rows.length, 1);
        assert.strictEqual(harness.beginTransactionCount, 0);
        await transaction.commit();
      } finally {
        transaction.end();
      }
    });

    it('does not trigger BeginTransaction when a queued waiter stream fails while inline-begin owner is in flight', async () => {
      const sql = 'SELECT id FROM GatedBegin';
      const gatedBegin = registerGatedBeginSql(sql);
      let lastCommitTransactionId: Uint8Array | string | null | undefined;
      harness.onCommit((call, callback, defaultHandler) => {
        lastCommitTransactionId = call.request?.transactionId;
        defaultHandler(call, callback);
      });

      await harness.warmDatabase.runTransactionAsync(async transaction => {
        const beginSpy = harness.sandbox.spy(transaction, 'begin');

        const ownerPromise = transaction.run(sql);
        await gatedBegin.entered;

        const waiterStream = transaction.runStream(SQL_WARMUP);
        const waiterError = new Error('waiter consumer error');
        let receivedWaiterError: Error | undefined;
        const waiterClosed = new Promise<void>(resolve => {
          waiterStream.on('data', () => {});
          waiterStream.on('error', error => {
            receivedWaiterError = error;
          });
          waiterStream.on('close', () => resolve());
        });
        await new Promise<void>(resolve => setImmediate(resolve));

        waiterStream.destroy(waiterError);
        await waiterClosed;
        await flushEventLoop();

        gatedBegin.gate.resolve();
        await ownerPromise;
        await transaction.commit();

        assert.strictEqual(receivedWaiterError, waiterError);
        assert.strictEqual(beginSpy.callCount, 0);
      });

      assert.strictEqual(harness.beginTransactionCount, 0);
      const gatedBeginTransactionId = gatedBegin.getTransactionId();
      assert.ok(
        gatedBeginTransactionId,
        'Expected inline-begin statement to receive a transaction ID',
      );
      assert.ok(
        lastCommitTransactionId,
        'Expected commit to carry a transaction ID',
      );
      assert.deepStrictEqual(
        Buffer.from(lastCommitTransactionId!),
        Buffer.from(gatedBeginTransactionId!),
      );
    });

    it('does not trigger cascading BeginTransaction RPCs when explicit begin fails and releases queued waiters', async () => {
      const sql = 'SELECT id FROM HoldBeforeFirstChunk';
      const entered = registerHoldBeforeFirstChunk(sql);

      await harness.warmDatabase.runTransactionAsync(async transaction => {
        const beginSpy = harness.sandbox.spy(transaction, 'begin');
        const firstStream = transaction.runStream(sql);
        firstStream.on('data', () => {});

        await entered;

        const queuedRunErrorPromise = transaction.run(SQL_WARMUP).then(
          () => {
            throw new Error('Expected queued run() to fail');
          },
          error => error as grpc.ServiceError,
        );
        const queuedStream = transaction.runStream(SQL_WARMUP);
        const queuedStreamErrorPromise = new Promise<grpc.ServiceError>(
          resolve => {
            queuedStream.on('data', () => {});
            queuedStream.on('error', error =>
              resolve(error as grpc.ServiceError),
            );
          },
        );
        await new Promise<void>(resolve => setImmediate(resolve));

        harness.onBeginTransaction((_call, callback) => {
          callback(
            Object.assign(new Error('Begin permission denied'), {
              code: grpc.status.PERMISSION_DENIED,
            }) as grpc.ServiceError,
            null,
          );
        });

        firstStream.destroy();
        await harness.serverCancelled;

        const [queuedRunError, queuedStreamError] = await Promise.all([
          queuedRunErrorPromise,
          queuedStreamErrorPromise,
        ]);
        await flushEventLoop();

        assert.strictEqual(queuedRunError.code, grpc.status.PERMISSION_DENIED);
        assert.strictEqual(
          queuedStreamError.code,
          grpc.status.PERMISSION_DENIED,
        );
        assert.strictEqual(beginSpy.callCount, 1);
      });

      assert.strictEqual(harness.beginTransactionCount, 1);
    });

    it('does not execute a queued waiting stream that was destroyed before inline-begin completes', async () => {
      const holdSql = 'SELECT id FROM HoldBeforeFirstChunk';
      const waiterSql = 'SELECT id FROM QueuedCancelledWaiter';
      const entered = registerHoldBeforeFirstChunk(holdSql);

      let waiterExecutions = 0;
      harness.registerSelect1(waiterSql);
      harness.onSql(waiterSql, (call, defaultHandler) => {
        waiterExecutions++;
        defaultHandler(call);
      });

      await harness.warmDatabase.runTransactionAsync(async transaction => {
        const firstStream = transaction.runStream(holdSql);
        firstStream.on('data', () => {});

        await entered;
        // Start reading secondStream so it joins _waitingRequests, then destroy it before first finishes.
        const secondStream = transaction.runStream(waiterSql);
        secondStream.on('data', () => {});
        await new Promise<void>(resolve => setImmediate(resolve));
        secondStream.destroy();

        // Stop firstStream so inline-begin recovers, then run a follow-up query that completes the txn.
        firstStream.destroy();
        await harness.serverCancelled;

        const [rows] = await transaction.run(SQL_WARMUP);
        assert.strictEqual(rows.length, 1);
        assert.strictEqual(waiterExecutions, 0);
        assert.strictEqual(harness.beginTransactionCount, 0);
        await transaction.commit();
      });
    });

    it('cancels queued read/write statement RPC when stopped early after transaction ID arrives', async () => {
      const gatedSql = 'SELECT id FROM GatedBegin';
      const gatedBegin = registerGatedBeginSql(gatedSql);

      await harness.warmDatabase.runTransactionAsync(async transaction => {
        const firstQueryPromise = transaction.run(gatedSql);
        await gatedBegin.entered;

        // Queue second stream behind the in-flight inline-begin statement.
        const queuedStream = transaction.runStream(SQL_MULTI_ROW_OPEN);
        let rowsReceived = 0;
        const queuedDone = new Promise<void>((resolve, reject) => {
          queuedStream.on('data', () => {
            rowsReceived++;
            queuedStream.destroy();
          });
          queuedStream.on('error', reject);
          queuedStream.on('close', () => resolve());
        });
        // Ensure queuedStream has subscribed and joined _waitingRequests before releasing gate.
        await new Promise<void>(resolve => setImmediate(resolve));

        gatedBegin.gate.resolve();
        await firstQueryPromise;
        await queuedDone;
        await harness.serverCancelled;

        assert.strictEqual(rowsReceived, 1);
        await transaction.commit();
      });
    });

    it('propagates backpressure and cancels cleanly on end() for a queued read/write statement', async () => {
      const gatedSql = 'SELECT id FROM GatedBegin';
      const backpressureSql = 'SELECT id FROM BackpressureOpen';
      const gatedBegin = registerGatedBeginSql(gatedSql);
      const values = Array.from({length: 100}, (_, index) => ({
        stringValue: String(index + 1),
      }));
      harness.registerOpenSql(backpressureSql, [
        {
          metadata: createInt64Fields('id'),
          values,
          resumeToken: Buffer.from('00000001'),
        },
      ]);

      await harness.warmDatabase.runTransactionAsync(async transaction => {
        const firstQueryPromise = transaction.run(gatedSql);
        await gatedBegin.entered;

        const queuedStream = transaction.runStream(backpressureSql);
        let rowsReceived = 0;
        let endCallbackCalled = false;
        const pausedDeferred = createDeferred<void>();
        queuedStream.once('paused', () => pausedDeferred.resolve());

        const queuedEnded = new Promise<void>((resolve, reject) => {
          queuedStream.on('data', () => {
            rowsReceived++;
            if (rowsReceived === 1) {
              queuedStream.pause();
            }
          });
          queuedStream.on('error', reject);
          queuedStream.on('end', () => resolve());
        });
        await new Promise<void>(resolve => setImmediate(resolve));

        gatedBegin.gate.resolve();
        await firstQueryPromise;
        await pausedDeferred.promise;

        queuedStream.end(() => {
          endCallbackCalled = true;
        });
        queuedStream.resume();

        await queuedEnded;
        await harness.serverCancelled;
        assert.strictEqual(endCallbackCalled, true);
        assert.strictEqual(rowsReceived, 100);
        await transaction.commit();
      });
    });

    it('recovers inline-begin on manual getTransaction() when first run() ends with zero chunks', async () => {
      const sql = 'SELECT id FROM EmptyNoMetadata';
      harness.onSql(sql, call => {
        call.end();
      });

      const [transaction] = await harness.warmDatabase.getTransaction();
      try {
        const [emptyRows] = await transaction.run(sql);
        assert.strictEqual(emptyRows.length, 0);

        const [rows] = await transaction.run(SQL_WARMUP);
        assert.strictEqual(rows.length, 1);
        assert.strictEqual(harness.beginTransactionCount, 0);
        await transaction.commit();
      } finally {
        transaction.end();
      }
    });

    it('does not reset inline-begin lock or call begin() when stream stops after transaction.end()', async () => {
      const sql = 'SELECT id FROM HoldBeforeFirstChunk';
      const entered = registerHoldBeforeFirstChunk(sql);

      const [transaction] = await harness.warmDatabase.getTransaction();
      try {
        const firstStream = transaction.runStream(sql);
        firstStream.on('data', () => {});
        await entered;

        transaction.end();
        firstStream.destroy();
        await harness.serverCancelled;

        assert.strictEqual(harness.beginTransactionCount, 0);
        assert.strictEqual(
          (transaction as unknown as {_inlineBeginStarted: boolean})
            ._inlineBeginStarted,
          true,
        );
      } finally {
        transaction.end();
      }
    });

    it('cancels read/write transaction stream cleanly on for-await break, pipeline destroy, and DML early stop', async () => {
      const dmlSql = 'UPDATE Singers SET Name = "x" WHERE TRUE THEN RETURN id';
      harness.registerOpenSql(
        dmlSql,
        multiRowChunks({stats: {rowCountExact: '3'}}),
      );

      await harness.warmDatabase.runTransactionAsync(async transaction => {
        let forAwaitRows = 0;
        for await (const row of transaction.runStream(SQL_MULTI_ROW_OPEN)) {
          assert.ok(row);
          forAwaitRows++;
          break;
        }
        await harness.serverCancelled;
        assert.strictEqual(forAwaitRows, 1);

        harness.resetServerCancelled();
        let pipelineRows = 0;
        const destination = new Writable({
          objectMode: true,
          write(_row, _encoding, callback) {
            pipelineRows++;
            callback();
            destination.destroy();
          },
        });
        const pipelineError = await new Promise<NodeJS.ErrnoException | null>(
          resolve => {
            pipeline(
              transaction.runStream(SQL_MULTI_ROW_OPEN),
              destination,
              error => resolve(error as NodeJS.ErrnoException | null),
            );
          },
        );
        await harness.serverCancelled;
        assert.strictEqual(pipelineRows, 1);
        assert.strictEqual(pipelineError?.code, 'ERR_STREAM_PREMATURE_CLOSE');

        harness.resetServerCancelled();
        let dmlRows = 0;
        await new Promise<void>((resolve, reject) => {
          const dmlStream = transaction.runStream(dmlSql);
          dmlStream.on('data', () => {
            dmlRows++;
            dmlStream.destroy();
          });
          dmlStream.on('error', reject);
          dmlStream.on('close', () => resolve());
        });
        await harness.serverCancelled;
        assert.strictEqual(dmlRows, 1);

        await transaction.rollback();
      });

      const snapshotSpans = harness.getFinishedSpansByName(
        'CloudSpanner.Snapshot.runStream',
      );
      assert.strictEqual(snapshotSpans.length, 3);
      for (const span of snapshotSpans) {
        assert.strictEqual(span.status.code, SpanStatusCode.UNSET);
      }
    });

    it('records transaction.id on "Stream broken. Not safe to retry" span event when aborted after begin', async () => {
      const sql = 'SELECT id FROM AbortedWithId';
      harness.registerErrorSql(
        sql,
        Object.assign(new Error('Aborted with existing transaction ID'), {
          code: grpc.status.ABORTED,
          metadata: mock.MockSpanner.createMinimalRetryDelayMetadata(),
        }) as grpc.ServiceError,
      );

      const [transaction] = await harness.warmDatabase.getTransaction();
      try {
        // First query populates transaction.id via inline begin.
        await transaction.run(SQL_WARMUP);
        assert.ok(transaction.id);
        const expectedTransactionId = transaction.id!.toString();
        harness.resetSpans();

        let receivedError: grpc.ServiceError | undefined;
        await new Promise<void>(resolve => {
          const resultStream = transaction.runStream(sql);
          resultStream.on('data', () => {});
          resultStream.on('error', error => {
            receivedError = error as grpc.ServiceError;
          });
          resultStream.on('close', () => resolve());
        });

        assert.strictEqual(receivedError?.code, grpc.status.ABORTED);
        const snapshotSpan = harness.assertFinishedSpanStatus(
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

    it('releases queued waiters with ABORTED when inline-begin owner aborts on manual getTransaction()', async () => {
      const sql = 'SELECT id FROM HoldThenAbort';
      const holdAbort = registerHoldThenAbortSql(sql);

      const [transaction] = await harness.warmDatabase.getTransaction();
      try {
        const ownerStream = transaction.runStream(sql);
        let ownerError: grpc.ServiceError | undefined;
        const ownerClosed = new Promise<void>(resolve => {
          ownerStream.on('data', () => {});
          ownerStream.on('error', error => {
            ownerError = error as grpc.ServiceError;
          });
          ownerStream.on('close', () => resolve());
        });

        await holdAbort.entered;

        const queuedRunErrorPromise = transaction.run(SQL_WARMUP).then(
          () => {
            throw new Error('Expected queued run() to fail with ABORTED');
          },
          error => error as grpc.ServiceError,
        );
        const queuedStream = transaction.runStream(SQL_WARMUP);
        const queuedStreamErrorPromise = new Promise<grpc.ServiceError>(
          resolve => {
            queuedStream.on('data', () => {});
            queuedStream.on('error', error =>
              resolve(error as grpc.ServiceError),
            );
          },
        );
        await new Promise<void>(resolve => setImmediate(resolve));

        holdAbort.gate.resolve();

        const [, queuedRunError, queuedStreamError] = await Promise.all([
          ownerClosed,
          queuedRunErrorPromise,
          queuedStreamErrorPromise,
        ]);

        assert.strictEqual(ownerError?.code, grpc.status.ABORTED);
        assert.strictEqual(queuedRunError.code, grpc.status.ABORTED);
        assert.strictEqual(queuedStreamError.code, grpc.status.ABORTED);
        assert.strictEqual(
          (transaction as unknown as {_waitingRequests: unknown[]})
            ._waitingRequests.length,
          0,
        );

        const snapshotSpans = harness.getFinishedSpansByName(
          'CloudSpanner.Snapshot.runStream',
        );
        assert.strictEqual(snapshotSpans.length, 3);
        for (const span of snapshotSpans) {
          assert.strictEqual(span.status.code, SpanStatusCode.ERROR);
        }
      } finally {
        transaction.end();
      }
    });

    it('releases queued waiters and ends their spans when inline-begin owner aborts inside runTransactionAsync', async () => {
      const sql = 'SELECT id FROM HoldThenAbort';
      let attempt = 0;
      let firstAttemptWaiterError: grpc.ServiceError | undefined;

      await harness.warmDatabase.runTransactionAsync(async transaction => {
        attempt++;
        if (attempt === 1) {
          const holdAbort = registerHoldThenAbortSql(sql);

          const ownerStream = transaction.runStream(sql);
          const ownerErrorPromise = new Promise<grpc.ServiceError>(resolve => {
            ownerStream.on('data', () => {});
            ownerStream.on('error', error =>
              resolve(error as grpc.ServiceError),
            );
          });

          await holdAbort.entered;

          const waiterPromise = transaction.run(SQL_WARMUP).then(
            () => {
              throw new Error('Expected waiter to fail with ABORTED');
            },
            error => error as grpc.ServiceError,
          );
          await new Promise<void>(resolve => setImmediate(resolve));

          holdAbort.gate.resolve();

          const [ownerError, waiterError] = await Promise.all([
            ownerErrorPromise,
            waiterPromise,
          ]);
          firstAttemptWaiterError = waiterError;
          throw ownerError;
        }

        const [rows] = await transaction.run(SQL_WARMUP);
        assert.strictEqual(rows.length, 1);
        await transaction.commit();
      });

      assert.strictEqual(attempt, 2);
      assert.strictEqual(firstAttemptWaiterError?.code, grpc.status.ABORTED);
      const snapshotSpans = harness.getFinishedSpansByName(
        'CloudSpanner.Snapshot.runStream',
      );
      assert.strictEqual(snapshotSpans.length, 3);
      assert.strictEqual(
        snapshotSpans.filter(span => span.status.code === SpanStatusCode.ERROR)
          .length,
        2,
      );
    });

    it('reuses transaction ID from uncheckpointed first chunk when retrying on UNAVAILABLE', async () => {
      const sql = 'SELECT id FROM UncheckpointedTxnIdRetry';
      let attemptCount = 0;
      const recordedSelectors: string[] = [];

      harness.onSql(sql, call => {
        const selector = describeTransactionSelector(call.request?.transaction);
        if (selector) {
          recordedSelectors.push(selector);
        }
        attemptCount++;
        if (attemptCount === 1) {
          call.write({
            metadata: {
              ...createInt64Fields('id'),
              transaction: {id: Buffer.from('uncheckpointed-txn-1')},
            },
            values: [{stringValue: '1'}],
          });
          harness.failStream(
            call,
            Object.assign(
              new Error('Transient unavailable before checkpoint'),
              {code: grpc.status.UNAVAILABLE},
            ) as grpc.ServiceError,
            {sendHeaders: false},
          );
          return;
        }
        harness.endStream(call, [
          {
            metadata: createInt64Fields('id'),
            values: [{stringValue: '1'}, {stringValue: '2'}],
            resumeToken: Buffer.from('00000001'),
            last: true,
          },
        ]);
      });

      const delayStub = sinon.stub(common, 'getNextRetryDelayMs').returns(0);
      const [transaction] = await harness.warmDatabase.getTransaction();
      try {
        const rows: unknown[] = [];
        await new Promise<void>((resolve, reject) => {
          const resultStream = transaction.runStream(sql);
          resultStream.on('data', row => rows.push(row));
          resultStream.on('error', reject);
          resultStream.on('end', () => resolve());
        });

        assert.strictEqual(rows.length, 2);
        assert.strictEqual(harness.beginTransactionCount, 0);
        assert.strictEqual(
          Buffer.from(transaction.id!).toString(),
          'uncheckpointed-txn-1',
        );
        assert.deepStrictEqual(recordedSelectors, [
          'begin',
          'id:uncheckpointed-txn-1',
        ]);
      } finally {
        delayStub.restore();
        transaction.end();
      }
    });

    it('preserves transaction ID from uncheckpointed first chunk when stream is destroyed early', async () => {
      const openSql = 'SELECT id FROM UncheckpointedTxnIdOpen';
      const followupSql = 'SELECT id FROM UncheckpointedTxnIdFollowup';
      const recordedSelectors: string[] = [];

      harness.onSql(openSql, call => {
        const selector = describeTransactionSelector(call.request?.transaction);
        if (selector) {
          recordedSelectors.push(selector);
        }
        harness.openStream(call, [
          {
            metadata: {
              ...createInt64Fields('id'),
              transaction: {id: Buffer.from('uncheckpointed-txn-open')},
            },
            values: [{stringValue: '1'}],
          },
        ]);
      });
      harness.onSql(followupSql, call => {
        const selector = describeTransactionSelector(call.request?.transaction);
        if (selector) {
          recordedSelectors.push(selector);
        }
        harness.endStream(call, [
          {
            metadata: createInt64Fields('id'),
            values: [{stringValue: '1'}],
            resumeToken: Buffer.from('00000001'),
            last: true,
          },
        ]);
      });

      const [transaction] = await harness.warmDatabase.getTransaction();
      const chunkArrived = createDeferred<void>();
      const originalRequestStream = transaction.requestStream.bind(transaction);
      transaction.requestStream = ((config: object) => {
        const stream = originalRequestStream(config);
        const originalEmit = stream.emit.bind(stream);
        stream.emit = ((event: string | symbol, ...args: unknown[]) => {
          const result = originalEmit(event, ...args);
          if (event === 'data') {
            chunkArrived.resolve();
          }
          return result;
        }) as typeof stream.emit;
        return stream;
      }) as typeof transaction.requestStream;

      try {
        const firstStream = transaction.runStream(openSql);
        firstStream.on('data', () => {});

        await chunkArrived.promise;
        firstStream.destroy();
        await harness.serverCancelled;

        assert.ok(
          transaction.id,
          'Expected transaction.id to be populated from uncheckpointed chunk 1',
        );
        assert.strictEqual(
          Buffer.from(transaction.id!).toString(),
          'uncheckpointed-txn-open',
        );

        const [rows] = await transaction.run(followupSql);
        assert.strictEqual(rows.length, 1);
        assert.strictEqual(harness.beginTransactionCount, 0);
        assert.deepStrictEqual(recordedSelectors, [
          'begin',
          'id:uncheckpointed-txn-open',
        ]);
      } finally {
        transaction.end();
      }
    });

    it('cancels inline-begin createReadStream() on early stop and recovers for subsequent statement', async () => {
      const table = 'TableHoldBeforeFirstChunk';
      const entered = createDeferred<void>();
      harness.onRead(table, call => {
        harness.openStream(call, []);
        entered.resolve();
      });

      await harness.warmDatabase.runTransactionAsync(async transaction => {
        const readStream = transaction.createReadStream(table, {
          keys: ['1'],
          columns: ['id'],
        });
        readStream.on('data', () => {});

        await entered.promise;
        readStream.destroy();
        await harness.serverCancelled;

        const [rows] = await transaction.run(SQL_WARMUP);
        assert.strictEqual(rows.length, 1);
        assert.strictEqual(harness.beginTransactionCount, 0);
        await transaction.commit();
      });

      harness.assertFinishedSpanStatus(
        'CloudSpanner.Snapshot.createReadStream',
        SpanStatusCode.UNSET,
      );
    });

    it('claims inline-begin lazily on the first stream that starts reading', async () => {
      await harness.warmDatabase.runTransactionAsync(async transaction => {
        const createdFirst = transaction.runStream(SQL_WARMUP);
        const createdSecond = transaction.runStream(SQL_WARMUP);

        // Read the second stream first: it claims inline-begin without waiting
        // on the unread first stream.
        const secondRows: unknown[] = [];
        await new Promise<void>((resolve, reject) => {
          createdSecond.on('data', row => secondRows.push(row));
          createdSecond.on('error', reject);
          createdSecond.on('end', () => resolve());
        });

        const firstRows: unknown[] = [];
        await new Promise<void>((resolve, reject) => {
          createdFirst.on('data', row => firstRows.push(row));
          createdFirst.on('error', reject);
          createdFirst.on('end', () => resolve());
        });

        assert.strictEqual(secondRows.length, 1);
        assert.strictEqual(firstRows.length, 1);
        assert.strictEqual(harness.beginTransactionCount, 0);
        await transaction.commit();
      });
    });
  });

  describe('callback runTransaction streaming early-stop', () => {
    it('cancels underlying query stream on destroy() inside callback-mode runTransaction', async () => {
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        harness.warmDatabase.runTransaction((transactionError, transaction) => {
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

      await harness.serverCancelled;
      assert.strictEqual(rowsReceived, 1);

      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'CANCELLED',
        'OK',
      );
    });
  });
});
