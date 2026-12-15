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
import {Transform, Writable, addAbortSignal, pipeline} from 'stream';
import {grpc} from 'google-gax';
import {SpanStatusCode} from '@opentelemetry/api';
import {Snapshot} from '../src';
import {
  StreamTestHarness,
  awaitColdSessionSettlement,
  captureRetryRequestTimers,
  captureTimersInRange,
  createDeferred,
  createInt64Fields,
  createStringField,
  flushEventLoop,
  multiChunkCompleteChunks,
  multiRowChunks,
  observeGetSessionCompletion,
} from './mockserver/stream-test-harness';

describe('Database#runStream early-stop end-to-end behavior', () => {
  const SQL_MULTI_ROW_OPEN = 'SELECT id FROM MultiRowOpen';
  const SQL_MULTI_ROW_LAST = 'SELECT id FROM MultiRowLast';
  const SQL_MULTI_CHUNK_COMPLETE = 'SELECT id FROM MultiChunkComplete';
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
    harness.registerCompleteSql(SQL_MULTI_ROW_LAST);
    harness.registerCompleteSql(
      SQL_MULTI_CHUNK_COMPLETE,
      multiChunkCompleteChunks(),
    );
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

  describe('warm cached session', () => {
    it('cancels open multi-row stream cleanly on destroy() inside data handler', async () => {
      const resultStream = harness.warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', () => {
          rowsReceived++;
          resultStream.destroy();
        });
        resultStream.on('error', reject);
        resultStream.on('close', () => resolve());
      });

      await harness.serverCancelled;
      assert.strictEqual(rowsReceived, 1);
      assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'CANCELLED',
        'OK',
      );
      harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('emits end and invokes end(cb) when end() is called under backpressure', async () => {
      const sql = 'SELECT id FROM BackpressureOpen';
      // 100 rows in a single non-final chunk exceeds objectMode highWaterMark (16).
      const values = Array.from({length: 100}, (_, index) => ({
        stringValue: String(index + 1),
      }));
      harness.registerOpenSql(sql, [
        {
          metadata: createInt64Fields('id'),
          values,
          resumeToken: Buffer.from('00000001'),
        },
      ]);

      const resultStream = harness.warmDatabase.runStream(sql);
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
      await harness.serverCancelled;

      assert.strictEqual(endCallbackCalled, true);
      assert.strictEqual(rowsReceived, 100);
      assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'CANCELLED',
        'OK',
      );
      harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('cancels cleanly when this.end() is called inside a response listener without emitting stats', async () => {
      const sql = 'SELECT id FROM StatsOpen';
      harness.registerOpenSql(
        sql,
        multiRowChunks({stats: {rowCountExact: '3'}}),
      );

      const resultStream = harness.warmDatabase.runStream(sql);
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

      await harness.serverCancelled;
      assert.strictEqual(statsReceived, 0);
      assert.strictEqual(rowsReceived, 0);
      assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'CANCELLED',
        'OK',
      );
      harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('cancels cleanly when this.end() is called inside a stats listener', async () => {
      const sql = 'SELECT id FROM StatsOpen';
      harness.registerOpenSql(
        sql,
        multiRowChunks({stats: {rowCountExact: '3'}}),
      );

      const resultStream = harness.warmDatabase.runStream(sql);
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

      await harness.serverCancelled;
      assert.strictEqual(rowsReceived, 0);
      assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'CANCELLED',
        'OK',
      );
      harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('does not error when end() is called externally after a half-assembled row', async () => {
      const sql = 'SELECT id, value FROM MidRowOpen';
      // Row 1 is complete (2 fields), row 2 has only 1 of 2 fields so far.
      harness.registerOpenSql(sql, [
        {
          metadata: createInt64Fields('id', 'value'),
          values: [{stringValue: '1'}, {stringValue: '10'}, {stringValue: '2'}],
          resumeToken: Buffer.from('00000001'),
        },
      ]);

      const resultStream = harness.warmDatabase.runStream(sql);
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

      await harness.serverCancelled;
      assert.strictEqual(rowsReceived, 1);
      assert.strictEqual(harness.snapshotEndSpy.callCount, 1);
      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'CANCELLED',
        'OK',
      );
    });

    it('ends snapshot and spans synchronously inside the end listener on normal drain', async () => {
      const resultStream = harness.warmDatabase.runStream(
        SQL_MULTI_CHUNK_COMPLETE,
      );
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
          snapshotEndedInEndListener = harness.snapshotEndSpy.callCount === 1;
          databaseSpanCountInEndListener = harness.getFinishedSpansByName(
            'CloudSpanner.Database.runStream',
          ).length;
          snapshotSpanCountInEndListener = harness.getFinishedSpansByName(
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
      const resultStream = harness.warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', function (this: Transform) {
          rowsReceived++;
          this.end();
        });
        resultStream.on('error', reject);
        resultStream.on('end', () => resolve());
      });

      await harness.serverCancelled;
      assert.strictEqual(rowsReceived, 1);
      assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'CANCELLED',
        'OK',
      );
      harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('cancels open multi-row stream cleanly on for-await break', async () => {
      const resultStream = harness.warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      let rowsReceived = 0;

      for await (const row of resultStream) {
        assert.ok(row);
        rowsReceived++;
        break;
      }

      await harness.serverCancelled;
      assert.strictEqual(rowsReceived, 1);
      assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'CANCELLED',
        'OK',
      );
      harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('cancels stream and marks spans UNSET when pipeline destination is destroyed early', async () => {
      const resultStream = harness.warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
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

      await harness.serverCancelled;
      assert.strictEqual(rowsReceived, 1);
      assert.strictEqual(pipelineError?.code, 'ERR_STREAM_PREMATURE_CLOSE');
      assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'CANCELLED',
        'OK',
      );
      harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('does not error on this.end() when chunk ends mid-row', async () => {
      const sql = 'SELECT id, value FROM MidRowOpen';
      harness.registerOpenSql(sql, [
        {
          metadata: createInt64Fields('id', 'value'),
          values: [{stringValue: '1'}, {stringValue: '10'}, {stringValue: '2'}],
          resumeToken: Buffer.from('00000001'),
        },
      ]);

      const resultStream = harness.warmDatabase.runStream(sql);
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', function (this: Transform) {
          rowsReceived++;
          this.end();
        });
        resultStream.on('error', reject);
        resultStream.on('end', () => resolve());
      });

      await harness.serverCancelled;
      assert.strictEqual(rowsReceived, 1);
      assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'CANCELLED',
        'OK',
      );
      harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('does not error on this.end() when chunk ends with a pending chunked value', async () => {
      const sql = 'SELECT text FROM ChunkedValueOpen';
      // Row 1 is complete, row 2 starts a chunked string value split across chunks.
      harness.registerOpenSql(sql, [
        {
          metadata: createStringField('text'),
          values: [{stringValue: 'first-row'}, {stringValue: 'part-'}],
          chunkedValue: true,
          resumeToken: Buffer.from('00000001'),
        },
      ]);

      const resultStream = harness.warmDatabase.runStream(sql);
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', function (this: Transform) {
          rowsReceived++;
          this.end();
        });
        resultStream.on('error', reject);
        resultStream.on('end', () => resolve());
      });

      await harness.serverCancelled;
      assert.strictEqual(rowsReceived, 1);

      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'CANCELLED',
        'OK',
      );
    });

    it('does not write after end when multiple chunks are queued and this.end() is called', async () => {
      const sql = 'SELECT id FROM MultiChunkOpen';
      harness.registerOpenSql(sql, [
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

      const resultStream = harness.warmDatabase.runStream(sql);
      let rowsReceived = 0;

      await new Promise<void>((resolve, reject) => {
        resultStream.on('data', function (this: Transform) {
          rowsReceived++;
          this.end();
        });
        resultStream.on('error', reject);
        resultStream.on('end', () => resolve());
      });

      await harness.serverCancelled;
      assert.strictEqual(rowsReceived, 1);

      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'CANCELLED',
        'OK',
      );
    });

    it('cancels stream and ends spans even if removeAllListeners() is called before destroy()', async () => {
      const resultStream = harness.warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      let rowsReceived = 0;

      await new Promise<void>(resolve => {
        resultStream.on('data', () => {
          rowsReceived++;
          resultStream.removeAllListeners();
          resultStream.destroy();
          resolve();
        });
      });

      await harness.serverCancelled;
      assert.strictEqual(rowsReceived, 1);

      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'CANCELLED',
        'OK',
      );

      await flushEventLoop();
      harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('preserves OK metrics and emits no error when destroy() is called on multi-row last=true chunk', async () => {
      const resultStream = harness.warmDatabase.runStream(SQL_MULTI_ROW_LAST);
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

      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'OK',
        'CANCELLED',
      );
      harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('preserves OK metrics and emits no error when this.end() is called on multi-row last=true chunk', async () => {
      const resultStream = harness.warmDatabase.runStream(SQL_MULTI_ROW_LAST);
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

      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'OK',
        'CANCELLED',
      );
      harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('records OK metrics and UNSET spans when draining to completion then destroying', async () => {
      const resultStream = harness.warmDatabase.runStream(
        SQL_MULTI_CHUNK_COMPLETE,
      );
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

      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'OK',
        'CANCELLED',
      );
      harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('cancels cleanly when stream is paused and destroyed inside data handler', async () => {
      const resultStream = harness.warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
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

      await harness.serverCancelled;
      assert.strictEqual(rowsReceived, 1);

      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'CANCELLED',
        'OK',
      );
    });

    it('propagates custom error and records ERROR span status on destroy(error)', async () => {
      const resultStream = harness.warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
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

      await harness.serverCancelled;
      assert.strictEqual(receivedError, callerError);

      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'CANCELLED',
        'OK',
      );
      harness.assertRunStreamSpansStatus(SpanStatusCode.ERROR, 'caller-abort');
    });

    it('records ERROR span status on server RPC error', async () => {
      const resultStream = harness.warmDatabase.runStream(SQL_SERVER_ERROR);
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
      harness.assertRunStreamSpansStatus(SpanStatusCode.ERROR);
    });

    it('ends span and sends no RPC when destroyed before reading', async () => {
      const resultStream = harness.warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      resultStream.destroy();

      assert.strictEqual(harness.requestStreamSpy.callCount, 0);
      await flushEventLoop();
      assert.strictEqual(harness.executeStreamingSqlCount, 0);

      harness.assertFinishedSpanStatus(
        'CloudSpanner.Database.runStream',
        SpanStatusCode.UNSET,
      );
    });

    it('ends span and sends no RPC when ended without consuming', async () => {
      const resultStream = harness.warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      resultStream.end();

      assert.strictEqual(harness.requestStreamSpy.callCount, 0);
      await flushEventLoop();
      assert.strictEqual(harness.executeStreamingSqlCount, 0);

      harness.assertFinishedSpanStatus(
        'CloudSpanner.Database.runStream',
        SpanStatusCode.UNSET,
      );
    });

    it('cancels stream and marks spans UNSET when aborted via stream.addAbortSignal()', async () => {
      const controller = new AbortController();
      const resultStream = addAbortSignal(
        controller.signal,
        harness.warmDatabase.runStream(SQL_MULTI_ROW_OPEN),
      );
      let rowsReceived = 0;
      let receivedError: NodeJS.ErrnoException | undefined;

      await new Promise<void>(resolve => {
        resultStream.on('data', () => {
          rowsReceived++;
          controller.abort();
        });
        resultStream.on('error', error => {
          receivedError = error as NodeJS.ErrnoException;
        });
        resultStream.on('close', () => resolve());
      });

      await harness.serverCancelled;
      assert.strictEqual(rowsReceived, 1);
      assert.strictEqual(receivedError?.code, 'ABORT_ERR');
      assert.strictEqual(harness.snapshotEndSpy.callCount, 1);
      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'CANCELLED',
        'OK',
      );
      harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('records ERROR span status when aborted via AbortSignal.timeout()', async () => {
      const sql = 'SELECT id FROM HoldBeforeFirstChunk';
      const firstChunkHoldEntered = createDeferred<void>();
      harness.onSql(sql, call => {
        harness.openStream(call, []);
        firstChunkHoldEntered.resolve();
      });

      const resultStream = harness.warmDatabase.runStream(sql);
      let receivedError:
        (NodeJS.ErrnoException & {cause?: {name?: string}}) | undefined;

      const closedPromise = new Promise<void>(resolve => {
        resultStream.on('data', () => {});
        resultStream.on('error', error => {
          receivedError = error as NodeJS.ErrnoException & {
            cause?: {name?: string};
          };
        });
        resultStream.on('close', () => resolve());
      });

      await firstChunkHoldEntered.promise;
      addAbortSignal(AbortSignal.timeout(1), resultStream);
      await closedPromise;

      assert.strictEqual(receivedError?.code, 'ABORT_ERR');
      assert.strictEqual(receivedError?.cause?.name, 'TimeoutError');
      assert.strictEqual(harness.snapshotEndSpy.callCount, 1);
      harness.assertFinishedSpanStatus(
        'CloudSpanner.Database.runStream',
        SpanStatusCode.ERROR,
      );
    });

    it('runs teardown exactly once on end() followed by destroy() and destroy() followed by end()', async () => {
      const endThenDestroyStream =
        harness.warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      await new Promise<void>((resolve, reject) => {
        endThenDestroyStream.on('data', () => {
          endThenDestroyStream.end();
          endThenDestroyStream.destroy();
        });
        endThenDestroyStream.on('error', reject);
        endThenDestroyStream.on('close', () => resolve());
      });
      await harness.serverCancelled;
      assert.strictEqual(harness.snapshotEndSpy.callCount, 1);
      harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);

      harness.resetServerCancelled();
      harness.snapshotEndSpy.resetHistory();
      harness.resetSpans();

      const destroyThenEndStream =
        harness.warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      await new Promise<void>((resolve, reject) => {
        destroyThenEndStream.on('data', () => {
          destroyThenEndStream.destroy();
          destroyThenEndStream.end();
        });
        destroyThenEndStream.on('error', reject);
        destroyThenEndStream.on('close', () => resolve());
      });
      await harness.serverCancelled;
      assert.strictEqual(harness.snapshotEndSpy.callCount, 1);
      harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('cancels stream and marks spans UNSET on readable.take(1) and readable.toArray({signal})', async () => {
      const takeStream = harness.warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      const takenRows = await takeStream.take(1).toArray();
      await harness.serverCancelled;
      assert.strictEqual(takenRows.length, 1);
      assert.strictEqual(harness.snapshotEndSpy.callCount, 1);
      await harness.assertMetricsStatus(
        'executeStreamingSql',
        'CANCELLED',
        'OK',
      );
      harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);

      harness.resetServerCancelled();
      harness.snapshotEndSpy.resetHistory();
      harness.resetSpans();

      const controller = new AbortController();
      const abortStream = harness.warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
      abortStream.once('response', () => controller.abort());
      const toArrayPromise = abortStream.toArray({signal: controller.signal});

      await assert.rejects(
        () => toArrayPromise,
        (error: NodeJS.ErrnoException) => error.code === 'ABORT_ERR',
      );
      await harness.serverCancelled;
      assert.strictEqual(harness.snapshotEndSpy.callCount, 1);
      harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
    });

    it('does not schedule transport retries or re-execute query when cancelled before response headers', async () => {
      const sql = 'SELECT id FROM HoldBeforeFirstChunk';
      const firstChunkHoldEntered = createDeferred<void>();
      harness.onSql(sql, call => {
        harness.openStream(call, []);
        firstChunkHoldEntered.resolve();
      });

      const resultStream = harness.warmDatabase.runStream(sql);
      resultStream.on('data', () => {});
      resultStream.on('error', () => {});

      await firstChunkHoldEntered.promise;
      const retryCapture = captureRetryRequestTimers();
      try {
        resultStream.destroy();
        await harness.serverCancelled;
        await harness.assertMetricsStatus(
          'executeStreamingSql',
          'CANCELLED',
          'OK',
        );
        await new Promise<void>(resolve => setImmediate(resolve));

        assert.strictEqual(
          retryCapture.timers.length,
          0,
          `Expected no retry-request timers after cancelling before response headers, found ${retryCapture.timers.length}`,
        );
        assert.strictEqual(harness.executeStreamingSqlCount, 1);
      } finally {
        retryCapture.restore();
      }
    });

    it('surfaces headerless INVALID_ARGUMENT immediately in a single attempt on runStream', async () => {
      const sql = 'SELECT id FROM HeaderlessInvalidArgument';
      // Deliberately omit response headers to exercise the no-headers transport path.
      harness.registerErrorSql(
        sql,
        Object.assign(new Error('Headerless invalid argument'), {
          code: grpc.status.INVALID_ARGUMENT,
        }) as grpc.ServiceError,
        {sendHeaders: false},
      );

      const resultStream = harness.warmDatabase.runStream(sql);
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
      assert.strictEqual(harness.executeStreamingSqlCount, 1);
      harness.assertRunStreamSpansStatus(SpanStatusCode.ERROR);
    });

    it('applies exponential backoff on headerless UNAVAILABLE in runStream and cancels timer on destroy()', async () => {
      const sql = 'SELECT id FROM HeaderlessUnavailable';
      let attemptCount = 0;
      harness.onSql(sql, call => {
        attemptCount++;
        harness.failStream(
          call,
          Object.assign(new Error('Headerless unavailable'), {
            code: grpc.status.UNAVAILABLE,
          }) as grpc.ServiceError,
          {sendHeaders: false},
        );
      });

      const timerCapture = captureTimersInRange(45000, 60000);
      let resultStream: Transform | undefined;
      try {
        resultStream = harness.warmDatabase.runStream({
          sql,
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

        // Fail fast if retry() spins in a hot loop without scheduling backoff.
        const hotLoopGuard = new Promise<number>((_resolve, reject) => {
          const check = () => {
            if (attemptCount >= 3) {
              reject(
                new Error(
                  `Expected backoff timer before retrying; saw ${attemptCount} immediate attempts`,
                ),
              );
              return;
            }
            if (timerCapture.scheduledHandles.length === 0) {
              setImmediate(check);
            }
          };
          setImmediate(check);
        });

        const delayMs = await Promise.race([
          timerCapture.firstDelay,
          hotLoopGuard,
        ]);
        assert.ok(delayMs >= 48000 && delayMs <= 60000);
        assert.strictEqual(attemptCount, 1);

        resultStream.destroy();
        await new Promise<void>(resolve => setImmediate(resolve));

        assert.strictEqual(timerCapture.scheduledHandles.length, 1);
        assert.strictEqual(
          timerCapture.clearedHandles.has(timerCapture.scheduledHandles[0]),
          true,
        );
        assert.strictEqual(attemptCount, 1);
        harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
      } finally {
        resultStream?.destroy();
        timerCapture.restore();
      }
    });

    it('emits error asynchronously and ends span once when warm Database#runStream setup throws synchronously', async () => {
      const syncError = new Error('warm-sync-setup-failure');
      const runStreamStub = harness.sandbox
        .stub(Snapshot.prototype, 'runStream')
        .throws(syncError);
      try {
        const resultStream = harness.warmDatabase.runStream(SQL_MULTI_ROW_OPEN);
        let receivedError: Error | undefined;

        await new Promise<void>(resolve => {
          resultStream.on('error', error => {
            receivedError = error;
          });
          resultStream.on('close', () => resolve());
        });

        assert.strictEqual(receivedError, syncError);
        assert.strictEqual(harness.snapshotEndSpy.callCount, 1);
        harness.assertFinishedSpanStatus(
          'CloudSpanner.Database.runStream',
          SpanStatusCode.ERROR,
          'warm-sync-setup-failure',
        );
      } finally {
        runStreamStub.restore();
      }
    });
  });

  describe('cold-start pending session', () => {
    it('waits for createSession and drains multi-row stream to OK', async () => {
      const {
        database: coldDatabase,
        createSessionEntered,
        createSessionGate,
      } = harness.createColdDatabase();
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

        await createSessionEntered.promise;
        assert.strictEqual(harness.executeStreamingSqlCount, 0);
        createSessionGate.resolve();

        await donePromise;
        assert.strictEqual(rowsReceived, 4);
        assert.strictEqual(harness.executeStreamingSqlCount, 1);
        assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

        await harness.assertMetricsStatus(
          'executeStreamingSql',
          'OK',
          'CANCELLED',
        );
        harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
      } finally {
        await coldDatabase.close();
      }
    });

    it('cancels cold-start multi-row stream cleanly on destroy() inside data handler', async () => {
      const {
        database: coldDatabase,
        createSessionEntered,
        createSessionGate,
      } = harness.createColdDatabase();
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

        await createSessionEntered.promise;
        createSessionGate.resolve();

        await donePromise;
        await harness.serverCancelled;
        assert.strictEqual(rowsReceived, 1);
        assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

        await harness.assertMetricsStatus(
          'executeStreamingSql',
          'CANCELLED',
          'OK',
        );
        harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
      } finally {
        await coldDatabase.close();
      }
    });

    it('forwards response and stats events on cold-start stream and stops cleanly on end() inside stats', async () => {
      const sql = 'SELECT id FROM StatsOpen';
      harness.registerOpenSql(
        sql,
        multiRowChunks({stats: {rowCountExact: '3'}}),
      );

      const {
        database: coldDatabase,
        createSessionEntered,
        createSessionGate,
      } = harness.createColdDatabase();
      try {
        const resultStream = coldDatabase.runStream(sql);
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

        await createSessionEntered.promise;
        createSessionGate.resolve();

        await donePromise;
        await harness.serverCancelled;
        assert.strictEqual(responseCount, 1);
        assert.strictEqual(statsCount, 1);
        assert.strictEqual(rowsReceived, 0);
        assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

        await harness.assertMetricsStatus(
          'executeStreamingSql',
          'CANCELLED',
          'OK',
        );
        harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
      } finally {
        await coldDatabase.close();
      }
    });

    it('does not start query and ends span when destroyed while createSession is pending', async () => {
      const {
        database: coldDatabase,
        createSessionEntered,
        createSessionGate,
      } = harness.createColdDatabase();
      try {
        const sessionDone = observeGetSessionCompletion(coldDatabase);
        const resultStream = coldDatabase.runStream(SQL_MULTI_ROW_OPEN);
        const errorSpy = harness.sandbox.spy();
        resultStream.on('data', () => {});
        resultStream.on('error', errorSpy);

        await createSessionEntered.promise;
        resultStream.destroy();
        createSessionGate.resolve();

        await awaitColdSessionSettlement(sessionDone);
        assert.strictEqual(harness.requestStreamSpy.callCount, 0);
        assert.strictEqual(harness.executeStreamingSqlCount, 0);
        assert.strictEqual(harness.snapshotEndSpy.callCount, 0);
        assert.strictEqual(errorSpy.callCount, 0);

        harness.assertFinishedSpanStatus(
          'CloudSpanner.Database.runStream',
          SpanStatusCode.UNSET,
        );
      } finally {
        await coldDatabase.close();
      }
    });

    it('does not start query and ends span when ended without consuming while createSession is pending', async () => {
      const {
        database: coldDatabase,
        createSessionEntered,
        createSessionGate,
      } = harness.createColdDatabase();
      try {
        const sessionDone = observeGetSessionCompletion(coldDatabase);
        const resultStream = coldDatabase.runStream(SQL_MULTI_ROW_OPEN);
        const errorSpy = harness.sandbox.spy();
        resultStream.on('error', errorSpy);

        await createSessionEntered.promise;
        resultStream.end();
        createSessionGate.resolve();

        await awaitColdSessionSettlement(sessionDone);
        assert.strictEqual(harness.requestStreamSpy.callCount, 0);
        assert.strictEqual(harness.executeStreamingSqlCount, 0);
        assert.strictEqual(harness.snapshotEndSpy.callCount, 0);
        assert.strictEqual(errorSpy.callCount, 0);

        harness.assertFinishedSpanStatus(
          'CloudSpanner.Database.runStream',
          SpanStatusCode.UNSET,
        );
      } finally {
        await coldDatabase.close();
      }
    });

    it('emits session creation error and marks span ERROR when createSession fails on active stream', async () => {
      const {
        database: coldDatabase,
        createSessionEntered,
        createSessionGate,
      } = harness.createColdDatabase();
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

        await createSessionEntered.promise;
        createSessionGate.reject(
          Object.assign(new Error('permission denied creating session'), {
            code: grpc.status.PERMISSION_DENIED,
          }),
        );

        await donePromise;
        assert.ok(receivedError);
        assert.ok(
          receivedError!.message.includes('permission denied creating session'),
        );
        assert.strictEqual(harness.requestStreamSpy.callCount, 0);
        assert.strictEqual(harness.executeStreamingSqlCount, 0);

        await flushEventLoop();
        harness.assertFinishedSpanStatus(
          'CloudSpanner.Database.runStream',
          SpanStatusCode.ERROR,
        );
      } finally {
        await coldDatabase.close();
      }
    });

    it('suppresses session error and keeps span UNSET if createSession fails after destroy()', async () => {
      const {
        database: coldDatabase,
        createSessionEntered,
        createSessionGate,
      } = harness.createColdDatabase();
      try {
        const sessionDone = observeGetSessionCompletion(coldDatabase);
        const resultStream = coldDatabase.runStream(SQL_MULTI_ROW_OPEN);
        const errorSpy = harness.sandbox.spy();
        resultStream.on('data', () => {});
        resultStream.on('error', errorSpy);

        await createSessionEntered.promise;
        resultStream.destroy();
        createSessionGate.reject(
          Object.assign(new Error('late session failure'), {
            code: grpc.status.PERMISSION_DENIED,
          }),
        );

        await awaitColdSessionSettlement(sessionDone);
        assert.strictEqual(harness.requestStreamSpy.callCount, 0);
        assert.strictEqual(harness.executeStreamingSqlCount, 0);
        assert.strictEqual(errorSpy.callCount, 0);

        harness.assertFinishedSpanStatus(
          'CloudSpanner.Database.runStream',
          SpanStatusCode.UNSET,
        );
      } finally {
        await coldDatabase.close();
      }
    });

    it('suppresses session error and keeps span UNSET if createSession fails after end()', async () => {
      const {
        database: coldDatabase,
        createSessionEntered,
        createSessionGate,
      } = harness.createColdDatabase();
      try {
        const sessionDone = observeGetSessionCompletion(coldDatabase);
        const resultStream = coldDatabase.runStream(SQL_MULTI_ROW_OPEN);
        const errorSpy = harness.sandbox.spy();
        resultStream.on('error', errorSpy);

        await createSessionEntered.promise;
        resultStream.end();
        createSessionGate.reject(
          Object.assign(new Error('late session failure after end'), {
            code: grpc.status.PERMISSION_DENIED,
          }),
        );

        await awaitColdSessionSettlement(sessionDone);
        assert.strictEqual(harness.requestStreamSpy.callCount, 0);
        assert.strictEqual(harness.executeStreamingSqlCount, 0);
        assert.strictEqual(errorSpy.callCount, 0);

        harness.assertFinishedSpanStatus(
          'CloudSpanner.Database.runStream',
          SpanStatusCode.UNSET,
        );
      } finally {
        await coldDatabase.close();
      }
    });

    it('cancels cold-start multi-row stream cleanly on for-await break', async () => {
      const {
        database: coldDatabase,
        createSessionEntered,
        createSessionGate,
      } = harness.createColdDatabase();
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

        await createSessionEntered.promise;
        createSessionGate.resolve();

        await loopPromise;
        await harness.serverCancelled;
        assert.strictEqual(rowsReceived, 1);
        assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

        await harness.assertMetricsStatus(
          'executeStreamingSql',
          'CANCELLED',
          'OK',
        );
        harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
      } finally {
        await coldDatabase.close();
      }
    });

    it('cancels cold-start stream and marks spans UNSET when pipeline destination is destroyed early', async () => {
      const {
        database: coldDatabase,
        createSessionEntered,
        createSessionGate,
      } = harness.createColdDatabase();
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

        await createSessionEntered.promise;
        createSessionGate.resolve();

        const pipelineError = await pipelinePromise;
        await harness.serverCancelled;
        assert.strictEqual(rowsReceived, 1);
        assert.strictEqual(pipelineError?.code, 'ERR_STREAM_PREMATURE_CLOSE');
        assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

        await harness.assertMetricsStatus(
          'executeStreamingSql',
          'CANCELLED',
          'OK',
        );
        harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
      } finally {
        await coldDatabase.close();
      }
    });

    it('propagates custom error and records ERROR span status on cold-start destroy(error)', async () => {
      const {
        database: coldDatabase,
        createSessionEntered,
        createSessionGate,
      } = harness.createColdDatabase();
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

        await createSessionEntered.promise;
        createSessionGate.resolve();

        await donePromise;
        await harness.serverCancelled;
        assert.strictEqual(receivedError, callerError);
        assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

        await harness.assertMetricsStatus(
          'executeStreamingSql',
          'CANCELLED',
          'OK',
        );
        harness.assertRunStreamSpansStatus(
          SpanStatusCode.ERROR,
          'cold-caller-abort',
        );
      } finally {
        await coldDatabase.close();
      }
    });

    it('records ERROR span status and ends snapshot on cold-start server RPC error', async () => {
      const {
        database: coldDatabase,
        createSessionEntered,
        createSessionGate,
      } = harness.createColdDatabase();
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

        await createSessionEntered.promise;
        createSessionGate.resolve();

        await donePromise;
        assert.ok(receivedError);
        assert.ok(receivedError!.message.includes('Invalid query'));
        assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

        harness.assertRunStreamSpansStatus(SpanStatusCode.ERROR);
      } finally {
        await coldDatabase.close();
      }
    });

    it('cancels cold-start multi-row stream cleanly when this.end() is called after session resolves', async () => {
      const {
        database: coldDatabase,
        createSessionEntered,
        createSessionGate,
      } = harness.createColdDatabase();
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

        await createSessionEntered.promise;
        createSessionGate.resolve();

        await donePromise;
        await harness.serverCancelled;
        assert.strictEqual(rowsReceived, 1);
        assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

        await harness.assertMetricsStatus(
          'executeStreamingSql',
          'CANCELLED',
          'OK',
        );
        harness.assertRunStreamSpansStatus(SpanStatusCode.UNSET);
      } finally {
        await coldDatabase.close();
      }
    });

    it('emits Database is closed error when called on a closed database', async () => {
      const closedDatabase = await harness.createClosedDatabase();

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
      assert.strictEqual(harness.requestStreamSpy.callCount, 0);
      assert.strictEqual(harness.executeStreamingSqlCount, 0);

      await flushEventLoop();
      harness.assertFinishedSpanStatus(
        'CloudSpanner.Database.runStream',
        SpanStatusCode.ERROR,
      );
    });

    it('handles two concurrent cold-start streams when one is destroyed while createSession is pending and the other completes', async () => {
      const {
        database: coldDatabase,
        createSessionEntered,
        createSessionGate,
      } = harness.createColdDatabase();
      try {
        const destroyedStream = coldDatabase.runStream(SQL_MULTI_ROW_OPEN);
        const activeStream = coldDatabase.runStream(SQL_MULTI_CHUNK_COMPLETE);
        const errorSpy = harness.sandbox.spy();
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

        await createSessionEntered.promise;
        destroyedStream.destroy();
        createSessionGate.resolve();

        await activeDone;
        assert.strictEqual(activeRows, 4);
        assert.strictEqual(harness.executeStreamingSqlCount, 1);
        assert.strictEqual(harness.snapshotEndSpy.callCount, 1);
        assert.strictEqual(errorSpy.callCount, 0);

        const databaseSpans = harness.getFinishedSpansByName(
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
});
