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

import * as sinon from 'sinon';
import {proxyquire} from 'google-test-utils';
import assert from 'assert';
import {describe, it, beforeEach, afterEach} from 'mocha';
import {util, ServiceObject} from '../src/nodejs-common/index.js';
import {
  HmacKey,
  HmacKeyMetadata,
  IdempotencyStrategy,
  Storage,
} from '../src/index.js';

const sandbox = sinon.createSandbox();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let STORAGE: any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let hmacKey: any;

const ACCESS_ID = 'fake-access-id';

class HTTPError extends Error {
  code: number;
  constructor(message: string, code: number) {
    super(message);
    this.code = code;
  }
}

describe('HmacKey', () => {
  afterEach(() => sandbox.restore());

  describe('initialization', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let serviceObjectSpy: sinon.SinonSpy;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let commonModule: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let HmacKey: any;

    beforeEach(() => {
      commonModule = {ServiceObject};
      serviceObjectSpy = sandbox.spy(commonModule, 'ServiceObject');

      HmacKey = proxyquire('../src/hmacKey', {
        './nodejs-common': commonModule,
      }).HmacKey;

      STORAGE = {
        request: util.noop,
        projectId: 'my-project',
        retryOptions: {
          autoRetry: true,
          maxRetries: 3,
          retryDelayMultiplier: 2,
          totalTimeout: 600,
          maxRetryDelay: 60,
          retryableErrorFn: (err: HTTPError) => {
            return err.code === 500;
          },
          idempotencyStrategy: IdempotencyStrategy.RetryConditional,
        },
      };

      hmacKey = new HmacKey(STORAGE, ACCESS_ID);
    });

    it('should inherit from ServiceObject', () => {
      assert(hmacKey instanceof ServiceObject);
      const ctorArg = serviceObjectSpy.firstCall.args[0];
      assert(ctorArg.parent, STORAGE);
      assert(ctorArg.id, ACCESS_ID);
      assert(ctorArg.baseUrl, '/projects/my-project/hmacKeys');
      assert.deepStrictEqual(ctorArg.methods, {
        delete: true,
        get: true,
        getMetadata: true,
        setMetadata: {
          reqOpts: {
            method: 'PUT',
          },
        },
      });
    });

    it('should form baseUrl using options.projectId if given', () => {
      hmacKey = new HmacKey(STORAGE, ACCESS_ID, {projectId: 'another-project'});
      const ctorArg = serviceObjectSpy.firstCall.args[0];
      assert(ctorArg.baseUrl, '/projects/another-project/hmacKeys');
    });

    it('should correctly call setMetadata', done => {
      hmacKey.setMetadata = (metadata: HmacKeyMetadata, callback: Function) => {
        assert.deepStrictEqual(metadata.accessId, ACCESS_ID);
        process.nextTick(() => callback(null));
      };

      hmacKey.setMetadata({accessId: ACCESS_ID}, done);
    });
  });

  describe('setMetadata', () => {
    it('should pass maxRetries: 0 based on etag and idempotencyStrategy without mutating shared autoRetry', async () => {
      const storage = {
        projectId: 'my-project',
        retryOptions: {
          autoRetry: true,
          idempotencyStrategy: IdempotencyStrategy.RetryConditional,
        },
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const realHmacKey = new HmacKey(storage as any, ACCESS_ID);

      const seenMaxRetries: Array<number | undefined> = [];
      sandbox
        .stub(ServiceObject.prototype, 'setMetadata')
        .callsFake(async (_metadata, opts) => {
          assert.strictEqual(storage.retryOptions.autoRetry, true);
          seenMaxRetries.push((opts as {maxRetries?: number})?.maxRetries);
          return [{} as HmacKeyMetadata];
        });

      // RetryConditional: absent etag disables retries; present etag allows retries
      await realHmacKey.setMetadata({state: 'INACTIVE'});
      assert.strictEqual(storage.retryOptions.autoRetry, true);

      await realHmacKey.setMetadata({state: 'INACTIVE', etag: 'test-etag'});
      assert.strictEqual(storage.retryOptions.autoRetry, true);

      // RetryAlways: absent etag still allows retries
      storage.retryOptions.idempotencyStrategy =
        IdempotencyStrategy.RetryAlways;
      await realHmacKey.setMetadata({state: 'INACTIVE'});
      assert.strictEqual(storage.retryOptions.autoRetry, true);

      // RetryNever: even present etag disables retries
      storage.retryOptions.idempotencyStrategy = IdempotencyStrategy.RetryNever;
      await realHmacKey.setMetadata({state: 'INACTIVE', etag: 'test-etag'});
      assert.strictEqual(storage.retryOptions.autoRetry, true);

      assert.deepStrictEqual(seenMaxRetries, [0, undefined, undefined, 0]);
    });
  });

  describe('resource ID and projectId path validation and encoding', () => {
    const BASE = 'https://storage.googleapis.com/storage/v1/projects';
    const base = (p: string) => `/storage/v1/projects/${p}/hmacKeys`;
    const stub = (projectId?: string) => {
      const s = new Storage({projectId, retryOptions: {autoRetry: false}});
      const auth = s.storageTransport.authClient;
      sandbox.stub(auth, 'getClient').resolves();
      const ok = {data: {}, headers: new Headers(), status: 200} as never;
      return {s, auth, req: sandbox.stub(auth, 'request').resolves(ok)};
    };

    it('should encode reserved chars and preserve colons in projectId', async () => {
      const {s, req} = stub('default-project');
      const p = 'proj/../other?p=1#h';
      const id = 'key/../other?x=1#frag';
      const k = new HmacKey(s, id, {projectId: p});
      await Promise.all([
        k.delete(),
        k.getMetadata(),
        k.setMetadata({state: 'INACTIVE'}),
      ]);
      const u = `${BASE}/${encodeURIComponent(p)}/hmacKeys/${encodeURIComponent(id)}`;
      const scoped = new HmacKey(s, ACCESS_ID, {projectId: 'example.com:proj'});
      assert.strictEqual(scoped.baseUrl, base('example.com:proj'));
      await scoped.getMetadata();
      const sUrl = `${BASE}/example.com:proj/hmacKeys/${ACCESS_ID}`;
      assert.deepStrictEqual(
        req.getCalls().map(c => c.args[0].url),
        [u, u, u, sUrl],
      );
    });

    it('should fall back on empty/null projectId and resolve {{projectId}}', async () => {
      const {s} = stub('client-project');
      for (const projectId of ['', null as unknown as string, undefined]) {
        const k = new HmacKey(s, ACCESS_ID, {projectId});
        assert.strictEqual(k.baseUrl, base('client-project'));
      }
      for (const pid of [undefined, '']) {
        const {s: unset, auth, req} = stub(pid);
        sandbox.stub(auth, 'getProjectId').resolves('detected-project');
        const k = new HmacKey(unset, ACCESS_ID);
        assert.strictEqual(k.baseUrl, base('{{projectId}}'));
        await k.getMetadata();
        const url = req.firstCall.args[0].url;
        assert.strictEqual(
          url,
          `${BASE}/detected-project/hmacKeys/${ACCESS_ID}`,
        );
      }
    });

    it('should reject invalid projectId and accessId values', async () => {
      const {s, req} = stub('valid-project');
      for (const bad of ['.', '..', '\uD800']) {
        assert.throws(() => s.hmacKey(ACCESS_ID, {projectId: bad}), /project/);
        assert.throws(() => new HmacKey(stub(bad).s, ACCESS_ID), /project/);
      }
      for (const bad of ['', '.', '..']) {
        const k = new HmacKey(s, bad);
        await assert.rejects(k.delete(), /Invalid resource ID/);
        await assert.rejects(k.getMetadata(), /Invalid resource ID/);
        await assert.rejects(k.setMetadata({}), /Invalid resource ID/);
      }
      assert.strictEqual(req.called, false);
    });
  });
});
