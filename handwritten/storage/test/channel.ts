// Copyright 2019 Google LLC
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

/*!
 * @module storage/channel
 */

import assert from 'assert';
import {describe, it, before, beforeEach} from 'mocha';
import {Channel} from '../src/channel.js';
import {Storage} from '../src/storage.js';
import * as sinon from 'sinon';
import {GaxiosError} from 'gaxios';
import {GoogleAuth, PassThroughClient} from 'google-auth-library';
import {StorageTransport} from '../src/storage-transport.js';

describe('Channel', () => {
  let STORAGE: Storage;
  const ID = 'channel-id';
  const RESOURCE_ID = 'resource-id';
  let channel: Channel;
  let sandbox: sinon.SinonSandbox;
  let storageTransport: StorageTransport;

  before(() => {
    sandbox = sinon.createSandbox();
    storageTransport = sandbox.createStubInstance(StorageTransport);
    STORAGE = sandbox.createStubInstance(Storage);
    STORAGE.storageTransport = storageTransport;
  });

  beforeEach(() => {
    channel = new Channel(STORAGE, ID, RESOURCE_ID);
  });

  afterEach(() => {
    sandbox.restore();
  });

  describe('initialization', () => {
    it('should set the default metadata', () => {
      assert.deepStrictEqual(channel.metadata, {
        id: ID,
        resourceId: RESOURCE_ID,
      });
    });
  });

  describe('stop', () => {
    it('should make the correct request', () => {
      channel.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(reqOpts.method, 'POST');
          assert.strictEqual(reqOpts.url, '/storage/v1/channels/stop');
          assert.deepStrictEqual(JSON.parse(reqOpts.body), channel.metadata);

          return Promise.resolve();
        });

      channel.stop(assert.ifError);
    });

    it('should execute callback with an error & API response', () => {
      const error = {};
      const apiResponse = {};

      channel.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(error as GaxiosError, null, apiResponse);
          return Promise.resolve();
        });

      channel.stop((err, apiResponse_) => {
        assert.strictEqual(err, error);
        assert.strictEqual(apiResponse_, apiResponse);
      });
    });

    it('should not require a callback', async () => {
      channel.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          assert.doesNotThrow(() => callback());
          return Promise.resolve();
        });

      await channel.stop();
    });

    it('should invoke the callback once on HTTP 404 with real StorageTransport', async () => {
      const unhandledRejections: unknown[] = [];
      const onUnhandledRejection = (reason: unknown) => {
        unhandledRejections.push(reason);
      };
      process.on('unhandledRejection', onUnhandledRejection);

      try {
        const realTransport = new StorageTransport({
          apiEndpoint: 'https://storage.googleapis.com',
          baseUrl: 'https://storage.googleapis.com/storage/v1',
          packageJson: {name: '@google-cloud/storage', version: '9.0.0'},
          projectId: 'test-project',
          retryOptions: {autoRetry: false},
          scopes: [],
          authClient: new GoogleAuth({authClient: new PassThroughClient()}),
        });
        realTransport.gaxiosInstance.defaults.fetchImplementation = async () =>
          new Response(
            JSON.stringify({error: {code: 404, message: 'Not Found'}}),
            {
              status: 404,
              headers: {'content-type': 'application/json'},
            },
          );
        const channelWithRealTransport = new Channel(
          {storageTransport: realTransport} as unknown as Storage,
          ID,
          RESOURCE_ID,
        );

        let calls = 0;
        let capturedErr: GaxiosError | null = null as GaxiosError | null;
        let capturedResp: {status?: number} | undefined;

        await new Promise<void>(resolve => {
          channelWithRealTransport.stop((err, resp) => {
            calls++;
            capturedErr = err;
            capturedResp = resp;
            resolve();
          });
        });
        await new Promise<void>(resolve => setImmediate(resolve));

        assert.strictEqual(calls, 1);
        assert.strictEqual(capturedErr!.code, 404);
        assert.strictEqual(capturedErr!.message, 'Not Found');
        assert.strictEqual(capturedResp?.status, 404);
        assert.strictEqual(unhandledRejections.length, 0);
      } finally {
        process.off('unhandledRejection', onUnhandledRejection);
      }
    });
  });
});
