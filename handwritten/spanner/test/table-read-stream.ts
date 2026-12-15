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
import {protos} from '@google-cloud/spanner-api';
import {
  StreamTestHarness,
  awaitColdSessionSettlement,
  captureRetryRequestTimers,
  createDeferred,
  multiRowChunks,
  observeGetSessionCompletion,
} from './mockserver/stream-test-harness';

import spannerProto = protos.google.spanner.v1;

describe('Table#createReadStream single-use and early-stop end-to-end behavior', () => {
  const TABLE_MULTI_ROW_OPEN = 'TableMultiRowOpen';
  const TABLE_MULTI_ROW_LAST = 'TableMultiRowLast';

  let harness: StreamTestHarness;

  before(async () => {
    harness = await StreamTestHarness.create();
  });

  after(async () => {
    await harness.close();
  });

  beforeEach(async () => {
    await harness.reset();
    harness.registerOpenRead(TABLE_MULTI_ROW_OPEN);
    harness.registerCompleteRead(TABLE_MULTI_ROW_LAST);
  });

  afterEach(async () => {
    await harness.cleanupAfterEach();
  });

  it('cancels open multi-row read stream cleanly on destroy() inside data handler', async () => {
    const table = harness.warmDatabase.table(TABLE_MULTI_ROW_OPEN);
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

    await harness.serverCancelled;
    assert.strictEqual(rowsReceived, 1);
    assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

    await harness.assertMetricsStatus('streamingRead', 'CANCELLED', 'OK');
    harness.assertFinishedSpanStatus(
      'CloudSpanner.Snapshot.createReadStream',
      SpanStatusCode.UNSET,
    );
  });

  it('cancels open multi-row read stream cleanly on this.end() inside data handler', async () => {
    const table = harness.warmDatabase.table(TABLE_MULTI_ROW_OPEN);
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

    await harness.serverCancelled;
    assert.strictEqual(rowsReceived, 1);
    assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

    await harness.assertMetricsStatus('streamingRead', 'CANCELLED', 'OK');
  });

  it('preserves OK metrics when destroy() is called on multi-row last=true read stream', async () => {
    const table = harness.warmDatabase.table(TABLE_MULTI_ROW_LAST);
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
    assert.strictEqual(harness.streamingReadCount, 1);

    await harness.assertMetricsStatus('streamingRead', 'OK', 'CANCELLED');
  });

  it('uses singleUse selector without BeginTransaction and accepts maxStaleness', async () => {
    const tableName = 'TableSingleUseRead';
    const readRequests: spannerProto.IReadRequest[] = [];
    harness.onRead(tableName, call => {
      readRequests.push(call.request);
      harness.endStream(call, multiRowChunks({last: true}));
    });

    const table = harness.warmDatabase.table(tableName);
    const rows: unknown[] = [];

    await new Promise<void>((resolve, reject) => {
      table
        .createReadStream({keys: ['1'], columns: ['id']}, {maxStaleness: 10000})
        .on('data', row => rows.push(row))
        .on('error', reject)
        .on('end', () => resolve());
    });

    assert.strictEqual(rows.length, 3);
    assert.strictEqual(harness.beginTransactionCount, 0);
    assert.strictEqual(readRequests.length, 1);
    assert.ok(readRequests[0].transaction?.singleUse?.readOnly);
    assert.strictEqual(
      Number(
        readRequests[0].transaction?.singleUse?.readOnly?.maxStaleness?.seconds,
      ),
      10,
    );
    assert.strictEqual(harness.snapshotEndSpy.callCount, 1);
  });

  it('does not schedule transport retries or re-execute read when cancelled before response headers', async () => {
    const tableName = 'TableHoldBeforeFirstChunk';
    const firstChunkHoldEntered = createDeferred<void>();
    harness.onRead(tableName, call => {
      harness.openStream(call, []);
      firstChunkHoldEntered.resolve();
    });

    const table = harness.warmDatabase.table(tableName);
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
      await harness.serverCancelled;
      await harness.assertMetricsStatus('streamingRead', 'CANCELLED', 'OK');
      await new Promise<void>(resolve => setImmediate(resolve));

      assert.strictEqual(
        retryCapture.timers.length,
        0,
        `Expected no retry-request timers after cancelling before response headers, found ${retryCapture.timers.length}`,
      );
      assert.strictEqual(harness.streamingReadCount, 1);
    } finally {
      retryCapture.restore();
    }
  });

  it('does not start streamingRead when destroyed while cold-start createSession is pending', async () => {
    const {
      database: coldDatabase,
      createSessionEntered,
      createSessionGate,
    } = harness.createColdDatabase();
    try {
      const sessionDone = observeGetSessionCompletion(coldDatabase);
      const table = coldDatabase.table(TABLE_MULTI_ROW_OPEN);
      const resultStream = table.createReadStream({
        keys: ['1'],
        columns: ['id'],
      });
      const errorSpy = harness.sandbox.spy();
      resultStream.on('data', () => {});
      resultStream.on('error', errorSpy);

      await createSessionEntered.promise;
      resultStream.destroy();
      createSessionGate.resolve();

      await awaitColdSessionSettlement(sessionDone);
      assert.strictEqual(harness.streamingReadCount, 0);
      assert.strictEqual(harness.snapshotEndSpy.callCount, 0);
      assert.strictEqual(errorSpy.callCount, 0);
    } finally {
      await coldDatabase.close();
    }
  });

  it('records ERROR span and ends snapshot on Table#createReadStream server error', async () => {
    const tableName = 'TableServerError';
    harness.registerErrorRead(
      tableName,
      Object.assign(new Error('Table read failed'), {
        code: grpc.status.INVALID_ARGUMENT,
      }) as grpc.ServiceError,
    );

    const table = harness.warmDatabase.table(tableName);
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
    assert.strictEqual(harness.snapshotEndSpy.callCount, 1);
    harness.assertFinishedSpanStatus(
      'CloudSpanner.Snapshot.createReadStream',
      SpanStatusCode.ERROR,
    );
  });

  it('emits session error on Table#createReadStream when cold-start createSession fails', async () => {
    const {
      database: coldDatabase,
      createSessionEntered,
      createSessionGate,
    } = harness.createColdDatabase();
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

      await createSessionEntered.promise;
      createSessionGate.reject(
        Object.assign(new Error('table session failure'), {
          code: grpc.status.PERMISSION_DENIED,
        }),
      );

      await donePromise;
      assert.ok(receivedError);
      assert.ok(receivedError!.message.includes('table session failure'));
      assert.strictEqual(harness.streamingReadCount, 0);
    } finally {
      await coldDatabase.close();
    }
  });

  it('cancels cold-start Table#createReadStream cleanly on this.end() after session resolves', async () => {
    const {
      database: coldDatabase,
      createSessionEntered,
      createSessionGate,
    } = harness.createColdDatabase();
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

      await createSessionEntered.promise;
      createSessionGate.resolve();

      await donePromise;
      await harness.serverCancelled;
      assert.strictEqual(rowsReceived, 1);
      assert.strictEqual(harness.snapshotEndSpy.callCount, 1);

      await harness.assertMetricsStatus('streamingRead', 'CANCELLED', 'OK');
      harness.assertFinishedSpanStatus(
        'CloudSpanner.Snapshot.createReadStream',
        SpanStatusCode.UNSET,
      );
    } finally {
      await coldDatabase.close();
    }
  });
});
