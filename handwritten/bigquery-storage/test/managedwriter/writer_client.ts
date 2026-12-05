// Copyright 2026 Google LLC
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     https://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import * as assert from 'assert';
import {EventEmitter} from 'events';
import {describe, it, afterEach} from 'mocha';
import * as sinon from 'sinon';
import * as gax from 'google-gax';
import {BigQueryWriteClient} from '@google-cloud/bigquery-storage-api';
import {WriterClient} from '../../src/managedwriter/writer_client';
import {StreamConnection} from '../../src/managedwriter/stream_connection';

class FakeCancellableStream extends EventEmitter {
  destroyed = false;
  closed = false;

  end() {
    this.closed = true;
    return this;
  }

  destroy() {
    this.destroyed = true;
    return this;
  }

  write(_chunk: unknown, cb?: (err?: Error | null) => void) {
    if (cb) {
      cb(null);
    }
    return true;
  }

  cancel() {
    this.destroyed = true;
  }
}

function createMockedWriterClient() {
  const client = new WriterClient({projectId: 'test-project'});
  const fakeGapicClient = {
    initialize: sinon.stub().resolves(),
    appendRows: sinon.stub().callsFake(() => {
      return new FakeCancellableStream() as unknown as gax.CancellableStream;
    }),
  } as unknown as BigQueryWriteClient;
  client.setClient(fakeGapicClient);
  return {client, fakeGapicClient};
}

function getConnectionList(client: WriterClient): StreamConnection[] {
  return (
    client as unknown as {
      _connections: {connectionList: StreamConnection[]};
    }
  )._connections.connectionList;
}

describe('managedwriter.WriterClient', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('removes a StreamConnection from connectionList when closed', async () => {
    const {client} = createMockedWriterClient();
    const conn1 = await client.createStreamConnection({
      streamId: 'projects/p/datasets/d/tables/t/streams/s1',
    });
    const conn2 = await client.createStreamConnection({
      streamId: 'projects/p/datasets/d/tables/t/streams/s2',
    });

    assert.strictEqual(getConnectionList(client).length, 2);

    conn1.close();
    assert.strictEqual(getConnectionList(client).length, 1);
    assert.strictEqual(getConnectionList(client)[0], conn2);

    // Calling close() again should be a no-op.
    conn1.close();
    assert.strictEqual(getConnectionList(client).length, 1);

    conn2.close();
    assert.strictEqual(getConnectionList(client).length, 0);
  });

  it('removes a StreamConnection when closed after underlying stream already died', async () => {
    const {client} = createMockedWriterClient();
    const conn = await client.createStreamConnection({
      streamId: 'projects/p/datasets/d/tables/t/streams/s1',
    });

    const underlying = (conn as unknown as {_connection: FakeCancellableStream})
      ._connection;
    underlying.destroyed = true;
    underlying.closed = true;

    conn.close();
    assert.strictEqual(getConnectionList(client).length, 0);
  });

  it('keeps a StreamConnection in connectionList across reconnect and closes it on client.close()', async () => {
    const {client} = createMockedWriterClient();
    const conn = await client.createStreamConnection({
      streamId: 'projects/p/datasets/d/tables/t/streams/s1',
    });

    conn.reconnect();
    assert.strictEqual(getConnectionList(client).length, 1);
    assert.strictEqual(getConnectionList(client)[0], conn);
    assert.strictEqual(conn.isOpen(), true);

    client.close();
    assert.strictEqual(getConnectionList(client).length, 0);
    assert.strictEqual(conn.isOpen(), false);
  });

  it('closes all remaining connections on client.close()', async () => {
    const {client} = createMockedWriterClient();
    const conn1 = await client.createStreamConnection({
      streamId: 'projects/p/datasets/d/tables/t/streams/s1',
    });
    const conn2 = await client.createStreamConnection({
      streamId: 'projects/p/datasets/d/tables/t/streams/s2',
    });
    const conn3 = await client.createStreamConnection({
      streamId: 'projects/p/datasets/d/tables/t/streams/s3',
    });

    client.close();
    assert.strictEqual(getConnectionList(client).length, 0);
    assert.strictEqual(conn1.isOpen(), false);
    assert.strictEqual(conn2.isOpen(), false);
    assert.strictEqual(conn3.isOpen(), false);
  });
});
