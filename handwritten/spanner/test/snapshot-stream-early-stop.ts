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
import {Transform} from 'stream';
import {grpc} from 'google-gax';
import {SpanStatusCode} from '@opentelemetry/api';
import {
  SQL_WARMUP,
  StreamTestHarness,
  captureTimersInRange,
  createInt64Fields,
  flushEventLoop,
} from './mockserver/stream-test-harness';

describe('Snapshot and BatchTransaction streaming early-stop', () => {
  const SQL_MULTI_ROW_OPEN = 'SELECT id FROM MultiRowOpen';
  const TABLE_MULTI_ROW_OPEN = 'TableMultiRowOpen';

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
    harness.registerOpenRead(TABLE_MULTI_ROW_OPEN);
  });

  afterEach(async () => {
    await harness.cleanupAfterEach();
  });

  describe('Snapshot#runStream direct early-stop', () => {
    it('stops after first row and cancels open multi-row stream on this.end()', async () => {
      const [snapshot] = await harness.warmDatabase.getSnapshot();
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

        await harness.serverCancelled;
        assert.strictEqual(rowsReceived, 1);

        await harness.assertMetricsStatus(
          'executeStreamingSql',
          'CANCELLED',
          'OK',
        );
        harness.assertFinishedSpanStatus(
          'CloudSpanner.Snapshot.runStream',
          SpanStatusCode.UNSET,
        );
      } finally {
        snapshot.end();
      }
    });

    it('does not error on this.end() when snapshot chunk ends mid-row', async () => {
      const sql = 'SELECT id, value FROM MidRowOpen';
      harness.registerOpenSql(sql, [
        {
          metadata: createInt64Fields('id', 'value'),
          values: [{stringValue: '1'}, {stringValue: '10'}, {stringValue: '2'}],
          resumeToken: Buffer.from('00000001'),
        },
      ]);

      const [snapshot] = await harness.warmDatabase.getSnapshot();
      try {
        const resultStream = snapshot.runStream(sql);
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
      } finally {
        snapshot.end();
      }
    });

    it('cancels stream and ends span even if removeAllListeners() is called before destroy()', async () => {
      const [snapshot] = await harness.warmDatabase.getSnapshot();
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

        await harness.serverCancelled;
        assert.strictEqual(rowsReceived, 1);

        await harness.assertMetricsStatus(
          'executeStreamingSql',
          'CANCELLED',
          'OK',
        );

        await flushEventLoop();
        harness.assertFinishedSpanStatus(
          'CloudSpanner.Snapshot.runStream',
          SpanStatusCode.UNSET,
        );
      } finally {
        snapshot.end();
      }
    });

    it('attaches no internal error listeners to Snapshot#runStream or Snapshot#createReadStream', async () => {
      const [snapshot] = await harness.warmDatabase.getSnapshot();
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

    it('cancels user-held Snapshot#createReadStream() on early stop while keeping snapshot usable', async () => {
      const [snapshot] = await harness.warmDatabase.getSnapshot();
      try {
        const readStream = snapshot.createReadStream(TABLE_MULTI_ROW_OPEN, {
          keys: ['1'],
          columns: ['id'],
        });
        let rowsReceived = 0;

        await new Promise<void>((resolve, reject) => {
          readStream.on('data', () => {
            rowsReceived++;
            readStream.destroy();
          });
          readStream.on('error', reject);
          readStream.on('close', () => resolve());
        });

        await harness.serverCancelled;
        assert.strictEqual(rowsReceived, 1);
        assert.strictEqual(snapshot.ended, false);
        harness.assertFinishedSpanStatus(
          'CloudSpanner.Snapshot.createReadStream',
          SpanStatusCode.UNSET,
        );

        const [rows] = await snapshot.run(SQL_WARMUP);
        assert.strictEqual(rows.length, 1);
      } finally {
        snapshot.end();
      }
    });

    it('records ERROR span status when upstream error carries ABORT_ERR', async () => {
      const [snapshot] = await harness.warmDatabase.getSnapshot();
      const upstreamAbortError = Object.assign(new Error('Upstream abort'), {
        code: 'ABORT_ERR',
      });
      const fakeRequestStream = new Transform({
        objectMode: true,
        transform(chunk, _encoding, callback) {
          callback(null, chunk);
        },
      });
      snapshot.requestStream = (() =>
        fakeRequestStream) as typeof snapshot.requestStream;

      try {
        let receivedError: Error | undefined;
        await new Promise<void>(resolve => {
          const resultStream = snapshot.runStream(SQL_MULTI_ROW_OPEN);
          resultStream.on('data', () => {});
          resultStream.on('error', error => {
            receivedError = error;
          });
          resultStream.on('close', () => resolve());
          setImmediate(() => fakeRequestStream.destroy(upstreamAbortError));
        });

        assert.strictEqual(receivedError, upstreamAbortError);
        harness.assertFinishedSpanStatus(
          'CloudSpanner.Snapshot.runStream',
          SpanStatusCode.ERROR,
          'Upstream abort',
        );
      } finally {
        snapshot.end();
      }
    });

    it('keeps multi-use snapshot usable for subsequent queries after early stop on runStream()', async () => {
      const [snapshot] = await harness.warmDatabase.getSnapshot();
      try {
        const resultStream = snapshot.runStream(SQL_MULTI_ROW_OPEN);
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
        assert.strictEqual(snapshot.ended, false);

        const [rows] = await snapshot.run(SQL_WARMUP);
        assert.strictEqual(rows.length, 1);
        assert.strictEqual(snapshot.ended, false);
      } finally {
        snapshot.end();
      }
    });

    it('cancels Snapshot#run backoff retry timer and settles immediately when snapshot.end() is called', async () => {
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

      const [snapshot] = await harness.warmDatabase.getSnapshot();
      const timerCapture = captureTimersInRange(45000, 60000);
      try {
        const runPromise = snapshot.run({
          sql,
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

        const delayMs = await timerCapture.firstDelay;
        assert.ok(delayMs >= 48000 && delayMs <= 60000);

        snapshot.end();

        await assert.rejects(
          () => runPromise,
          (error: grpc.ServiceError) => error.code === grpc.status.UNAVAILABLE,
        );
        assert.strictEqual(timerCapture.scheduledHandles.length, 1);
        assert.strictEqual(
          timerCapture.clearedHandles.has(timerCapture.scheduledHandles[0]),
          true,
        );
        assert.strictEqual(attemptCount, 1);
        harness.assertFinishedSpanStatus(
          'CloudSpanner.Snapshot.run',
          SpanStatusCode.ERROR,
        );
        harness.assertFinishedSpanStatus(
          'CloudSpanner.Snapshot.runStream',
          SpanStatusCode.ERROR,
        );
      } finally {
        timerCapture.restore();
        snapshot.end();
      }
    });

    it('cancels 12 concurrent Snapshot#run backoff timers on snapshot.end() without MaxListenersExceededWarning', async () => {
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

      const [snapshot] = await harness.warmDatabase.getSnapshot();
      const timerCapture = captureTimersInRange(45000, 60000, 12);
      const maxListenerWarnings: Error[] = [];
      const onWarning = (warning: Error) => {
        if (warning.name === 'MaxListenersExceededWarning') {
          maxListenerWarnings.push(warning);
        }
      };
      process.on('warning', onWarning);

      try {
        const runPromises = Array.from({length: 12}, () =>
          snapshot.run({
            sql,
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
          }),
        );

        await timerCapture.allScheduled;
        snapshot.end();

        const results = await Promise.allSettled(runPromises);
        await new Promise<void>(resolve => setImmediate(resolve));

        assert.strictEqual(results.length, 12);
        for (const result of results) {
          assert.strictEqual(result.status, 'rejected');
          assert.strictEqual(
            (result as PromiseRejectedResult).reason.code,
            grpc.status.UNAVAILABLE,
          );
        }
        assert.strictEqual(timerCapture.scheduledHandles.length, 12);
        for (const handle of timerCapture.scheduledHandles) {
          assert.strictEqual(timerCapture.clearedHandles.has(handle), true);
        }
        assert.strictEqual(attemptCount, 12);
        assert.strictEqual(
          maxListenerWarnings.length,
          0,
          `Unexpected MaxListenersExceededWarning: ${maxListenerWarnings.map(w => w.message).join('; ')}`,
        );
      } finally {
        process.removeListener('warning', onWarning);
        timerCapture.restore();
        snapshot.end();
      }
    });
  });

  describe('BatchTransaction#executeStream early-stop', () => {
    it('cancels partitioned query stream cleanly on destroy() inside data handler', async () => {
      const [batchTransaction] =
        await harness.warmDatabase.createBatchTransaction();
      try {
        const resultStream = batchTransaction.executeStream({
          sql: SQL_MULTI_ROW_OPEN,
          partitionToken: Buffer.from('partition-1'),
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

        await harness.serverCancelled;
        assert.strictEqual(rowsReceived, 1);
        await harness.assertMetricsStatus(
          'executeStreamingSql',
          'CANCELLED',
          'OK',
        );
        harness.assertFinishedSpanStatus(
          'CloudSpanner.Snapshot.runStream',
          SpanStatusCode.UNSET,
        );
      } finally {
        await batchTransaction.close();
      }
    });
  });
});
