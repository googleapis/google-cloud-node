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

import {describe, it, before, after, beforeEach, afterEach} from 'mocha';
import assert from 'assert';
import {
  Bucket,
  CRC32C,
  CreateReadStreamOptions,
  CreateWriteStreamOptions,
  File,
  GaxiosError,
  GaxiosOptionsPrepared,
  Storage,
} from '../src/index.js';
import * as http from 'http';
import {AddressInfo} from 'net';
import nock from 'nock';
import {
  AvailableServiceObjectMethods,
  BucketExceptionMessages,
} from '../src/bucket.js';
import {
  StorageRequestOptions,
  StorageTransport,
} from '../src/storage-transport.js';
import sinon, {createSandbox} from 'sinon';
import {GoogleAuth, OAuth2Client} from 'google-auth-library';
import {
  FileExceptionMessages,
  FileMetadata,
  FileOptions,
  GenerateSignedPostPolicyV2Options,
  GenerateSignedPostPolicyV4Options,
  GetSignedUrlConfig,
  MoveOptions,
  RequestError,
  SaveOptions,
  SetFileMetadataOptions,
  STORAGE_POST_POLICY_BASE_URL,
  CreateWriteStreamOptionsInternal,
} from '../src/file.js';
import {
  Duplex,
  PassThrough,
  Readable,
  Stream,
  Transform,
  Writable,
  pipeline,
} from 'stream';
import * as crypto from 'crypto';
import duplexify from 'duplexify';
import {GCCL_GCS_CMD_KEY} from '../src/nodejs-common/util.js';
import {
  ExceptionMessages,
  IdempotencyStrategy,
  RetryOptions,
} from '../src/storage.js';
import * as fs from 'fs';
import * as path from 'path';
import * as tmp from 'tmp';
import {formatAsUTCISO} from '../src/util.js';
import {Gaxios, GaxiosResponse} from 'gaxios';
import {proxyquire} from 'google-test-utils';
import * as zlib from 'zlib';

const zlibCached = zlib;
let createGunzipOverride: Function | null = null;
const fakeZlib = {
  ...zlib,
  createGunzip(...args: Array<{}>) {
    return (createGunzipOverride || zlibCached.createGunzip)(...args);
  },
};

let pipelineOverride: Function | null = null;
const fakeStream = {
  Readable,
  PassThrough,
  Stream,
  Duplex,
  Transform,
  pipeline(...args: Array<{}>) {
    return (pipelineOverride || (pipeline as Function))(...args);
  },
};

class HTTPError extends Error {
  code: number;
  constructor(message: string, code: number) {
    super(message);
    this.code = code;
  }
}

describe('File', () => {
  let STORAGE: Storage;
  let BUCKET: Bucket;
  let file: File;
  let ProxiedFile: typeof File;
  let sandbox: sinon.SinonSandbox;
  let storageTransport: StorageTransport;
  const PROJECT_ID = 'project-id';

  const FILE_NAME = 'file-name.png';
  let directoryFile: File;

  const DATA = 'test data';
  const MISMATCH =
    /does not match the universe domain found in the credentials/;
  const OTHER_UNIVERSE_CREDENTIALS = {
    type: 'service_account',
    client_email: 'test@example.iam.gserviceaccount.com',
    private_key: 'not-a-real-key',
    universe_domain: 'example-universe.test',
  };
  // crc32c hash of 'test data'
  const CRC32C_HASH = 'M3m0yg==';
  // md5 hash of 'test data'
  const MD5_HASH = '63M6AMDJ0zbmVpGjerVCkw==';

  let defaultRetryableErrorFn: RetryOptions['retryableErrorFn'];
  let savedSuiteUniverseEnv: string | undefined;
  let savedUniverseEnv: string | undefined;

  before(() => {
    savedSuiteUniverseEnv = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    sandbox = createSandbox();
    STORAGE = new Storage({projectId: PROJECT_ID});
    defaultRetryableErrorFn = STORAGE.retryOptions.retryableErrorFn;
    storageTransport = sandbox.createStubInstance(StorageTransport);
    STORAGE.storageTransport = storageTransport;
    ProxiedFile = proxyquire('../src/file.js', {
      stream: fakeStream,
      zlib: fakeZlib,
    }).File;
  });

  after(() => {
    if (savedSuiteUniverseEnv === undefined) {
      delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    } else {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = savedSuiteUniverseEnv;
    }
  });

  beforeEach(() => {
    savedUniverseEnv = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    STORAGE.retryOptions.autoRetry = true;
    STORAGE.retryOptions.maxRetries = 3;
    STORAGE.retryOptions.retryableErrorFn = defaultRetryableErrorFn;
    STORAGE.retryOptions.idempotencyStrategy = undefined;
    BUCKET = new Bucket(STORAGE, 'bucket-name');

    file = new File(BUCKET, FILE_NAME);

    directoryFile = new File(BUCKET, 'directory/file.jpg');
  });

  afterEach(() => {
    createGunzipOverride = null;
    pipelineOverride = null;
    sandbox.restore();
    if (savedUniverseEnv === undefined) {
      delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    } else {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = savedUniverseEnv;
    }
  });

  describe('initialization', () => {
    it('should assign file name', () => {
      assert.strictEqual(file.name, FILE_NAME);
    });

    it('should assign the bucket instance', () => {
      assert.strictEqual(file.bucket, BUCKET);
    });

    it('should assign the storage instance', () => {
      assert.strictEqual(file.storage, BUCKET.storage);
    });

    it('should not strip leading slashes', () => {
      const file = new File(BUCKET, '/name');
      assert.strictEqual(file.name, '/name');
    });

    it('should assign KMS key name', () => {
      const kmsKeyName = 'kms-key-name';
      const file = new File(BUCKET, '/name', {kmsKeyName});
      assert.strictEqual(file.kmsKeyName, kmsKeyName);
    });

    it('should accept specifying a generation', () => {
      const file = new File(BUCKET, 'name', {generation: 2});
      assert.strictEqual(file.generation, 2);
    });

    it('should not strip leading slash name in ServiceObject', () => {
      const file = new File(BUCKET, '/name');

      assert.strictEqual(file.id, encodeURIComponent('/name'));
    });

    it('should accept a `crc32cGenerator`', () => {
      const crc32cGenerator = () => {
        return new CRC32C();
      };

      const file = new File(BUCKET, 'name', {crc32cGenerator});
      assert.strictEqual(file.crc32cGenerator, crc32cGenerator);
    });

    it("should use the bucket's `crc32cGenerator` by default", () => {
      assert.strictEqual(file.crc32cGenerator, BUCKET.crc32cGenerator);
    });

    it('should throw if no name is provided', () => {
      assert.throws(() => new File(BUCKET, ''), {
        message: BucketExceptionMessages.SPECIFY_FILE_NAME,
      });
    });

    for (const invalidName of ['.', '..']) {
      it(`should throw for dot-only object name "${invalidName}"`, () => {
        assert.throws(() => new File(BUCKET, invalidName), {
          message: FileExceptionMessages.INVALID_FILE_NAME,
        });
      });
    }

    for (const validName of ['.env', '.gitignore', 'folder/../file']) {
      it(`should accept valid dot-containing object name "${validName}"`, () => {
        const dotFile = new File(BUCKET, validName);
        assert.strictEqual(dotFile.name, validName);
        assert.strictEqual(dotFile.id, encodeURIComponent(validName));
      });
    }

    describe('delete', () => {
      let localStorage: Storage;
      let localBucket: Bucket;
      let localFile: File;

      beforeEach(() => {
        localStorage = new Storage({projectId: PROJECT_ID});
        localBucket = new Bucket(localStorage, 'bucket-name');
        localFile = new File(localBucket, FILE_NAME);
      });

      it('should set the correct query string with options and omit transport options', async () => {
        const options = {
          generation: 2,
          userProject: 'user-project',
          ifGenerationMatch: 100,
          ifGenerationNotMatch: 101,
          ifMetagenerationMatch: 102,
          ifMetagenerationNotMatch: 103,
        };
        const apiResponse = {status: 204, data: ''} as GaxiosResponse;

        const makeRequestStub = sandbox
          .stub(localStorage.storageTransport, 'makeRequest')
          .callsFake((reqOpts, cb) => {
            cb?.(null, null, apiResponse);
            return Promise.resolve(apiResponse);
          });

        const [resp] = await localFile.delete(options);
        assert.strictEqual(resp, apiResponse);
        assert.strictEqual(makeRequestStub.calledOnce, true);

        const reqOpts = makeRequestStub.firstCall.args[0];
        assert.strictEqual(reqOpts.method, 'DELETE');
        assert.strictEqual(
          reqOpts.url,
          '/storage/v1/b/bucket-name/o/file-name.png',
        );
        assert.deepStrictEqual(reqOpts.queryParameters, options);
        assert.strictEqual('responseType' in reqOpts.queryParameters!, false);
        assert.strictEqual('validateStatus' in reqOpts.queryParameters!, false);
      });

      it('should not include responseType or validateStatus in the outgoing request URL', async () => {
        const apiResponse = {status: 204, data: ''} as GaxiosResponse;
        const options = {
          ifGenerationMatch: 100,
          userProject: 'user-project',
          ignoreNotFound: true,
        };
        sandbox
          .stub(localStorage.storageTransport.authClient, 'getClient')
          .resolves();
        const requestStub = sandbox
          .stub(localStorage.storageTransport.authClient, 'request')
          .resolves(apiResponse);

        await localFile.delete(options);

        assert.strictEqual(options.ignoreNotFound, true);
        assert.strictEqual(requestStub.calledOnce, true);
        const gaxiosOpts = requestStub.firstCall.args[0];
        const params = gaxiosOpts.params as Record<string, unknown>;
        assert.strictEqual(
          gaxiosOpts.url,
          'https://storage.googleapis.com/storage/v1/b/bucket-name/o/file-name.png',
        );
        assert.strictEqual(params.ifGenerationMatch, 100);
        assert.strictEqual(params.userProject, 'user-project');
        assert.strictEqual('responseType' in params, false);
        assert.strictEqual('validateStatus' in params, false);
        assert.strictEqual('ignoreNotFound' in params, false);
      });

      it('should resolve without error on 404 when ignoreNotFound is true', async () => {
        const notFoundResponse = {status: 404, data: {}} as GaxiosResponse;
        const error = new GaxiosError(
          'Not Found',
          {} as GaxiosOptionsPrepared,
          notFoundResponse,
        );
        sandbox
          .stub(localStorage.storageTransport.authClient, 'getClient')
          .resolves();
        sandbox
          .stub(localStorage.storageTransport.authClient, 'request')
          .rejects(error);

        const [resp] = await localFile.delete({ignoreNotFound: true});
        assert.strictEqual(resp, notFoundResponse);
        assert.strictEqual(localStorage.retryOptions.autoRetry, true);
      });

      it('should resolve without error on 404 without response when ignoreNotFound is true', async () => {
        const error = new GaxiosError('Not Found', {} as GaxiosOptionsPrepared);
        error.status = 404;
        sandbox
          .stub(localStorage.storageTransport.authClient, 'getClient')
          .resolves();
        sandbox
          .stub(localStorage.storageTransport.authClient, 'request')
          .rejects(error);

        const [resp] = await localFile.delete({ignoreNotFound: true});
        assert.strictEqual(resp, undefined);
        assert.strictEqual(localStorage.retryOptions.autoRetry, true);
      });

      it('should resolve without error on 404 when ignoreNotFound is true with callback', done => {
        const notFoundResponse = {status: 404, data: {}} as GaxiosResponse;
        const error = new GaxiosError(
          'Not Found',
          {} as GaxiosOptionsPrepared,
          notFoundResponse,
        );
        sandbox
          .stub(localStorage.storageTransport.authClient, 'getClient')
          .resolves();
        sandbox
          .stub(localStorage.storageTransport.authClient, 'request')
          .rejects(error);

        localFile.delete({ignoreNotFound: true}, (err, resp) => {
          assert.ifError(err);
          assert.strictEqual(resp, notFoundResponse);
          assert.strictEqual(localStorage.retryOptions.autoRetry, true);
          done();
        });
      });

      it('should reject on 404 when ignoreNotFound is not set', async () => {
        const notFoundResponse = {status: 404, data: {}} as GaxiosResponse;
        const error = new GaxiosError(
          'Not Found',
          {} as GaxiosOptionsPrepared,
          notFoundResponse,
        );
        sandbox
          .stub(localStorage.storageTransport.authClient, 'getClient')
          .resolves();
        sandbox
          .stub(localStorage.storageTransport.authClient, 'request')
          .rejects(error);

        await assert.rejects(
          localFile.delete(),
          (err: Error & {code?: number}) => {
            assert.strictEqual(err.code, 404);
            return true;
          },
        );
        assert.strictEqual(localStorage.retryOptions.autoRetry, true);
      });

      it('should reject on 403 even when ignoreNotFound is true', async () => {
        const forbiddenResponse = {status: 403, data: {}} as GaxiosResponse;
        const error = new GaxiosError(
          'Forbidden',
          {} as GaxiosOptionsPrepared,
          forbiddenResponse,
        );
        sandbox
          .stub(localStorage.storageTransport.authClient, 'getClient')
          .resolves();
        sandbox
          .stub(localStorage.storageTransport.authClient, 'request')
          .rejects(error);

        await assert.rejects(
          localFile.delete({ignoreNotFound: true}),
          (err: Error & {code?: number}) => {
            assert.strictEqual(err.code, 403);
            return true;
          },
        );
        assert.strictEqual(localStorage.retryOptions.autoRetry, true);
      });

      it('should return an error if the request fails', done => {
        const error = new GaxiosError('err', {} as GaxiosOptionsPrepared);

        sandbox
          .stub(localStorage.storageTransport, 'makeRequest')
          .callsFake((_reqOpts, cb) => {
            cb?.(error);
            return Promise.resolve({} as GaxiosResponse);
          });
        localFile.delete((err: Error | null) => {
          assert.strictEqual(err, error);
          assert.strictEqual(localStorage.retryOptions.autoRetry, true);
          done();
        });
      });

      it('should keep retries enabled by default, pass local maxRetries: 0 when RetryConditional is explicit unless top-level/instance precondition is set, and cover disableAutoRetryConditionallyIdempotent_', async () => {
        const captured: StorageRequestOptions[] = [];
        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((reqOpts, cb) => {
            captured.push(reqOpts);
            assert.strictEqual(file.storage.retryOptions.autoRetry, true);
            const resp = {status: 204, data: ''};
            if (cb) cb(null, resp.data, resp);
            return Promise.resolve(resp);
          });

        // Default implicit RetryConditional: retries enabled without preconditions
        await file.delete();
        assert.strictEqual(captured[0].maxRetries, undefined);

        // Explicit RetryConditional: unpreconditioned and nested preconditionOpts disable retries
        file.storage.retryOptions.idempotencyStrategy =
          IdempotencyStrategy.RetryConditional;
        await file.delete();
        assert.strictEqual(captured[1].maxRetries, 0);
        assert.strictEqual(captured[1].queryParameters?.maxRetries, undefined);

        await file.delete({
          preconditionOpts: {ifGenerationMatch: 0},
        } as unknown as Record<string, unknown>);
        assert.strictEqual(captured[2].maxRetries, 0);

        // Top-level precondition keeps retries enabled
        await file.delete({ifGenerationMatch: 0});
        assert.strictEqual(captured[3].maxRetries, undefined);

        // Instance precondition on File keeps retries enabled without call options
        const instancePrecondFile = new File(BUCKET, 'instance-precond-file', {
          preconditionOpts: {ifGenerationMatch: 0},
        });
        await instancePrecondFile.delete();
        assert.strictEqual(captured[4].maxRetries, undefined);

        // Direct disableAutoRetryConditionallyIdempotent_ checks
        const directFile = new File(BUCKET, 'direct-file');
        const directMethods = (
          directFile as unknown as {
            methods: {delete: unknown; setMetadata: unknown};
          }
        ).methods;
        directFile.disableAutoRetryConditionallyIdempotent_(
          directMethods.delete,
          AvailableServiceObjectMethods.delete,
          {preconditionOpts: {ifGenerationMatch: 0}} as unknown as Record<
            string,
            unknown
          >,
        );
        assert.strictEqual(STORAGE.retryOptions.autoRetry, false);

        STORAGE.retryOptions.autoRetry = true;
        directFile.disableAutoRetryConditionallyIdempotent_(
          {reqOpts: {queryParameters: {ifGenerationMatch: 0}}},
          AvailableServiceObjectMethods.delete,
        );
        assert.strictEqual(STORAGE.retryOptions.autoRetry, true);

        directFile.disableAutoRetryConditionallyIdempotent_(
          directMethods.delete,
          AvailableServiceObjectMethods.delete,
          {ifGenerationMatch: 0},
        );
        assert.strictEqual(STORAGE.retryOptions.autoRetry, true);

        STORAGE.retryOptions.idempotencyStrategy =
          IdempotencyStrategy.RetryNever;
        directFile.disableAutoRetryConditionallyIdempotent_(
          directMethods.setMetadata,
          AvailableServiceObjectMethods.setMetadata,
          {ifMetagenerationMatch: 1},
        );
        assert.strictEqual(STORAGE.retryOptions.autoRetry, false);
      });

      it('should recover 404 on retried file.delete() as 204 with ok: true', async () => {
        const storage = new Storage({
          projectId: PROJECT_ID,
          retryOptions: {
            maxRetries: 2,
            retryDelayMultiplier: 0.001,
            maxRetryDelay: 1,
            totalTimeout: 1000,
          },
        });
        const outerGaxios = new Gaxios();
        const innerGaxios = storage.storageTransport.gaxiosInstance;
        const statuses = [503, 404];
        sandbox.stub(innerGaxios, 'request').callsFake(async opts => {
          const status = statuses.shift() ?? 404;
          const err = new GaxiosError(
            `HTTP ${status}`,
            opts as GaxiosOptionsPrepared,
            {
              status,
              statusText: `HTTP ${status}`,
              headers: new Headers({'x-test': 'delete-retry'}),
              data: {},
              config: opts as GaxiosOptionsPrepared,
            } as unknown as GaxiosResponse,
          );
          err.status = status;
          throw err;
        });
        sandbox
          .stub(storage.storageTransport.authClient, 'getClient')
          .resolves();
        sandbox
          .stub(storage.storageTransport.authClient, 'request')
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .callsFake(async (opts: any) => outerGaxios.request(opts));

        const deleteFile = new File(
          new Bucket(storage, 'bucket-name'),
          FILE_NAME,
        );
        const [resp] = await deleteFile.delete();
        assert.strictEqual(resp.status, 204);
        assert.strictEqual(resp.ok, true);
        assert.strictEqual(resp.headers.get('x-test'), 'delete-retry');
      });
    });

    describe('exists', () => {
      it('should set the correct query string with options', async () => {
        const options = {
          generation: 2,
          userProject: 'user-project',
          preconditionOpts: {
            ifGenerationMatch: 100,
            ifGenerationNotMatch: 100,
            ifMetagenerationMatch: 100,
            ifMetagenerationNotMatch: 100,
          },
        };

        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((reqOpts, callback) => {
            assert.strictEqual(reqOpts.method, 'GET');
            assert.strictEqual(
              reqOpts.url,
              '/storage/v1/b/bucket-name/o/file-name.png',
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.generation,
              options.generation,
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.userProject,
              options.userProject,
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.preconditionOpts.ifGenerationMatch,
              options.preconditionOpts.ifGenerationMatch,
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.preconditionOpts.ifGenerationNotMatch,
              options.preconditionOpts.ifGenerationNotMatch,
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.preconditionOpts.ifMetagenerationMatch,
              options.preconditionOpts.ifMetagenerationMatch,
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.preconditionOpts.ifMetagenerationNotMatch,
              options.preconditionOpts.ifMetagenerationNotMatch,
            );
            callback(null);
            return Promise.resolve({data: {}});
          });
        await file.exists(options);
      });

      it('should return an error if the request fails', done => {
        const error = new GaxiosError('err', {} as GaxiosOptionsPrepared);

        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((_reqOpts, callback) => {
            callback(error);
            return Promise.resolve();
          });
        void file.exists((err: GaxiosError | null) => {
          assert.strictEqual(err, error);
          done();
        });
      });
    });

    describe('get', () => {
      it('should set the correct query string with options', async () => {
        const options = {
          generation: 2,
          userProject: 'user-project',
          preconditionOpts: {
            ifGenerationMatch: 100,
            ifGenerationNotMatch: 100,
            ifMetagenerationMatch: 100,
            ifMetagenerationNotMatch: 100,
          },
        };

        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((reqOpts, callback) => {
            assert.strictEqual(reqOpts.method, 'GET');
            assert.strictEqual(
              reqOpts.url,
              '/storage/v1/b/bucket-name/o/file-name.png',
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.generation,
              options.generation,
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.userProject,
              options.userProject,
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.preconditionOpts.ifGenerationMatch,
              options.preconditionOpts.ifGenerationMatch,
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.preconditionOpts.ifGenerationNotMatch,
              options.preconditionOpts.ifGenerationNotMatch,
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.preconditionOpts.ifMetagenerationMatch,
              options.preconditionOpts.ifMetagenerationMatch,
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.preconditionOpts.ifMetagenerationNotMatch,
              options.preconditionOpts.ifMetagenerationNotMatch,
            );
            callback(null);
            return Promise.resolve({data: {}});
          });
        await file.get(options);
      });

      it('should return an error if the request fails', done => {
        const error = new GaxiosError('err', {} as GaxiosOptionsPrepared);

        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((_reqOpts, callback) => {
            callback(error);
            return Promise.resolve();
          });
        file.get((err: GaxiosError | null) => {
          assert.strictEqual(err, error);
          done();
        });
      });
    });

    describe('getMetadata', () => {
      it('should set the correct query string with options', async () => {
        const options = {
          generation: 2,
          userProject: 'user-project',
          preconditionOpts: {
            ifGenerationMatch: 100,
            ifGenerationNotMatch: 100,
            ifMetagenerationMatch: 100,
            ifMetagenerationNotMatch: 100,
          },
        };

        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((reqOpts, callback) => {
            assert.strictEqual(reqOpts.method, 'GET');
            assert.strictEqual(
              reqOpts.url,
              '/storage/v1/b/bucket-name/o/file-name.png',
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.generation,
              options.generation,
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.userProject,
              options.userProject,
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.preconditionOpts.ifGenerationMatch,
              options.preconditionOpts.ifGenerationMatch,
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.preconditionOpts.ifGenerationNotMatch,
              options.preconditionOpts.ifGenerationNotMatch,
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.preconditionOpts.ifMetagenerationMatch,
              options.preconditionOpts.ifMetagenerationMatch,
            );
            assert.deepStrictEqual(
              reqOpts.queryParameters.preconditionOpts.ifMetagenerationNotMatch,
              options.preconditionOpts.ifMetagenerationNotMatch,
            );
            callback(null);
            return Promise.resolve({data: {}});
          });
        await file.getMetadata(options);
      });

      it('should return an error if the request fails', done => {
        const error = new GaxiosError('err', {} as GaxiosOptionsPrepared);

        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((_reqOpts, callback) => {
            callback(error);
            return Promise.resolve();
          });
        void file.getMetadata((err: GaxiosError | null) => {
          assert.strictEqual(err, error);
          done();
        });
      });
    });

    describe('setMetadata', () => {
      it('should set the correct query string with options', async () => {
        const options = {
          temporaryHold: true,
        };

        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((reqOpts, callback) => {
            const body = JSON.parse(reqOpts.body);
            assert.strictEqual(reqOpts.method, 'PATCH');
            assert.strictEqual(
              reqOpts.url,
              '/storage/v1/b/bucket-name/o/file-name.png',
            );
            assert.deepStrictEqual(body.temporaryHold, options.temporaryHold);
            callback(null);
            return Promise.resolve();
          });
        await file.setMetadata(options);
      });

      it('should return an error if the request fails', done => {
        const error = new GaxiosError('err', {} as GaxiosOptionsPrepared);

        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((_reqOpts, callback) => {
            callback(error);
            return Promise.resolve();
          });

        void file.setMetadata({}, (err: GaxiosError | null) => {
          assert.strictEqual(err, error);
          done();
        });
      });
    });

    describe('userProject', () => {
      const USER_PROJECT = 'grapce-spaceship-123';

      it('should localize the Bucket#userProject', () => {
        const bucket = new Bucket(STORAGE, 'bucket-name', {
          userProject: USER_PROJECT,
        });

        const file = new File(bucket, '/name');
        assert.strictEqual(file.userProject, USER_PROJECT);
      });

      it('should accept a userProject option', () => {
        const file = new File(BUCKET, '/name', {
          userProject: USER_PROJECT,
        });

        assert.strictEqual(file.userProject, USER_PROJECT);
      });
    });
  });

  describe('cloudStorageURI', () => {
    it('should return the appropriate `gs://` URI', () => {
      assert(file.cloudStorageURI instanceof URL);
      assert.equal(file.cloudStorageURI.host, BUCKET.name);
      assert.equal(file.cloudStorageURI.pathname, `/${FILE_NAME}`);
    });
  });

  describe('copy', () => {
    it('should throw if no destination is provided', () => {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      assert.rejects(
        file.copy(undefined as unknown as string),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            FileExceptionMessages.DESTINATION_NO_NAME,
          );
        },
      );
    });

    it('should URI encode file names', done => {
      const newFile = new File(BUCKET, 'nested/file.jpg');

      const expectedPath = `/storage/v1/b/${BUCKET.name}/o/${encodeURIComponent(directoryFile.name)}/rewriteTo/b/${
        file.bucket.name
      }/o/${encodeURIComponent(newFile.name)}`;

      directoryFile.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(reqOpts.url, expectedPath);
          done();
        });

      directoryFile.copy(newFile, done);
    });

    it('should execute callback with error & API response', () => {
      const error = new Error('Error.');
      const apiResponse = {};

      const newFile = new File(BUCKET, 'new-file');

      file.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(error, null, apiResponse);
          return Promise.resolve();
        });

      file.copy(newFile, (err, file, apiResponse_) => {
        assert.strictEqual(err, error);
        assert.strictEqual(file, null);
        assert.strictEqual(apiResponse_, apiResponse);
      });
    });

    it('should send query.sourceGeneration if File has one', done => {
      const versionedFile = new File(BUCKET, 'name', {generation: 1});
      const newFile = new File(BUCKET, 'new-file');

      versionedFile.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(reqOpts.queryParameters.sourceGeneration, 1);
          assert.strictEqual(reqOpts.maxRetries, 0);
          done();
        });

      versionedFile.copy(newFile, assert.ifError);
    });

    it('should accept an options object', done => {
      const newFile = new File(BUCKET, 'name');
      const METADATA = {
        metadataKey: 'metadataValue',
      };
      const options = {
        option: true,
        metadata: METADATA,
      };

      file.storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        const body = JSON.parse(reqOpts.body);
        assert.deepStrictEqual(body, options);
        assert.deepStrictEqual(body.metadata, METADATA);
        done();
      });

      file.copy(newFile, options, assert.ifError);
    });

    it('should pass through userProject', done => {
      const options = {
        userProject: 'user-project',
      };
      const originalOptions = Object.assign({}, options);
      const newFile = new File(BUCKET, 'new-file');

      file.storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        assert.strictEqual(
          reqOpts.queryParameters.userProject,
          options.userProject,
        );
        assert.strictEqual(reqOpts.body.userProject, undefined);
        assert.deepStrictEqual(options, originalOptions);
        done();
      });

      file.copy(newFile, options, assert.ifError);
    });

    it('should set correct headers when file is encrypted', done => {
      file.setEncryptionKey('sourceKey');

      const newFile = new File(BUCKET, 'new-file');

      file.storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        const filePrivate = file as unknown as Record<string, string>;
        assert.deepStrictEqual(
          Object.fromEntries((reqOpts.headers as Headers).entries()),
          {
            'content-type': 'application/json',
            'x-goog-copy-source-encryption-algorithm': 'AES256',
            'x-goog-copy-source-encryption-key':
              filePrivate.encryptionKeyBase64,
            'x-goog-copy-source-encryption-key-sha256':
              filePrivate.encryptionKeyHash,
            'x-goog-encryption-algorithm': 'AES256',
            'x-goog-encryption-key': filePrivate.encryptionKeyBase64,
            'x-goog-encryption-key-sha256': filePrivate.encryptionKeyHash,
          },
        );
        done();
      });

      file.copy(newFile, assert.ifError);
    });

    it('should set encryption key on the new File instance', done => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const file = new (File as any)(BUCKET, FILE_NAME);
      Object.assign(file, {
        encryptionKey: 'source-key',
        encryptionKeyBase64: 'base64',
        encryptionKeyHash: 'hash',
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const newFile = new (File as any)(BUCKET, 'new-file');
      Object.assign(newFile, {
        encryptionKey: 'dest-key',
        encryptionKeyBase64: 'base64-dest',
        encryptionKeyHash: 'hash-dest',
      });

      storageTransport.makeRequest = sandbox
        .stub()
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .callsFake(async (reqOpts: any, callback?: any) => {
          try {
            const actualHeaders = Object.fromEntries(reqOpts.headers.entries());
            assert.deepStrictEqual(actualHeaders, {
              'content-type': 'application/json',
              'x-goog-copy-source-encryption-algorithm': 'AES256',
              'x-goog-copy-source-encryption-key': 'base64',
              'x-goog-copy-source-encryption-key-sha256': 'hash',
              'x-goog-encryption-algorithm': 'AES256',
              'x-goog-encryption-key': 'base64-dest',
              'x-goog-encryption-key-sha256': 'hash-dest',
            });
            callback?.(null, {done: true}, {});
          } catch (e) {
            done(e);
          }
        });

      file.copy(newFile, (err: Error | null) => {
        assert.ifError(err);
        done();
      });
    });

    it('should set destination KMS key name', done => {
      const newFile = new File(BUCKET, 'new-file');
      newFile.kmsKeyName = 'kms-key-name';

      file.storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        assert.strictEqual(
          reqOpts.queryParameters.destinationKmsKeyName,
          newFile.kmsKeyName,
        );
        assert.strictEqual(file.kmsKeyName, newFile.kmsKeyName);
        done();
      });

      file.copy(newFile, assert.ifError);
    });

    it('should set destination KMS key name from option', done => {
      const newFile = new File(BUCKET, 'new-file');
      const destinationKmsKeyName = 'destination-kms-key-name';

      file.storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        assert.strictEqual(
          reqOpts.queryParameters.destinationKmsKeyName,
          destinationKmsKeyName,
        );
        assert.strictEqual(file.kmsKeyName, destinationKmsKeyName);
        done();
      });

      file.copy(newFile, {destinationKmsKeyName}, assert.ifError);
    });

    it('should set destination KMS key name when source file is encrypted with CSEK', done => {
      file.setEncryptionKey('sourceKey');

      const newFile = new File(BUCKET, 'new-file');
      newFile.kmsKeyName = 'kms-key-name';

      file.storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        const filePrivate = file as unknown as Record<string, string>;
        const newFilePrivate = newFile as unknown as Record<string, unknown>;
        const headers = Object.fromEntries(
          (reqOpts.headers as Headers).entries(),
        );
        assert.strictEqual(
          headers['x-goog-copy-source-encryption-algorithm'],
          'AES256',
        );
        assert.strictEqual(
          headers['x-goog-copy-source-encryption-key'],
          filePrivate.encryptionKeyBase64,
        );
        assert.strictEqual(
          headers['x-goog-copy-source-encryption-key-sha256'],
          filePrivate.encryptionKeyHash,
        );
        assert.strictEqual(headers['x-goog-encryption-algorithm'], undefined);
        assert.strictEqual(headers['x-goog-encryption-key'], undefined);
        assert.strictEqual(headers['x-goog-encryption-key-sha256'], undefined);
        assert.strictEqual(
          reqOpts.queryParameters.destinationKmsKeyName,
          newFile.kmsKeyName,
        );
        assert.strictEqual(file.kmsKeyName, newFile.kmsKeyName);
        assert.strictEqual(newFilePrivate.encryptionKey, undefined);
        done();
      });

      file.copy(newFile, assert.ifError);
    });

    it('should set destination KMS key name from option when source file is encrypted with CSEK', done => {
      file.setEncryptionKey('sourceKey');

      const newFile = new File(BUCKET, 'new-file');
      const destinationKmsKeyName = 'destination-kms-key-name';

      file.storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        const filePrivate = file as unknown as Record<string, string>;
        const newFilePrivate = newFile as unknown as Record<string, unknown>;
        const headers = Object.fromEntries(
          (reqOpts.headers as Headers).entries(),
        );
        assert.strictEqual(
          headers['x-goog-copy-source-encryption-algorithm'],
          'AES256',
        );
        assert.strictEqual(
          headers['x-goog-copy-source-encryption-key'],
          filePrivate.encryptionKeyBase64,
        );
        assert.strictEqual(
          headers['x-goog-copy-source-encryption-key-sha256'],
          filePrivate.encryptionKeyHash,
        );
        assert.strictEqual(headers['x-goog-encryption-algorithm'], undefined);
        assert.strictEqual(headers['x-goog-encryption-key'], undefined);
        assert.strictEqual(headers['x-goog-encryption-key-sha256'], undefined);
        assert.strictEqual(
          reqOpts.queryParameters.destinationKmsKeyName,
          destinationKmsKeyName,
        );
        assert.strictEqual(file.kmsKeyName, destinationKmsKeyName);
        assert.strictEqual(newFilePrivate.encryptionKey, undefined);
        done();
      });

      file.copy(newFile, {destinationKmsKeyName}, assert.ifError);
    });

    it('should set destination KMS key name from kmsKeyName option', done => {
      const newFile = new File(BUCKET, 'new-file');
      const kmsKeyName = 'kms-key-name';

      file.storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        const body = JSON.parse(reqOpts.body);
        assert.strictEqual(
          reqOpts.queryParameters.destinationKmsKeyName,
          kmsKeyName,
        );
        assert.strictEqual(file.kmsKeyName, kmsKeyName);
        assert.strictEqual(body.kmsKeyName, undefined);
        done();
      });

      file.copy(newFile, {kmsKeyName}, assert.ifError);
    });

    it('should set destination KMS key name from kmsKeyName option when source file is encrypted with CSEK', done => {
      file.setEncryptionKey('sourceKey');

      const newFile = new File(BUCKET, 'new-file');
      const kmsKeyName = 'kms-key-name';

      file.storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        const filePrivate = file as unknown as Record<string, string>;
        const newFilePrivate = newFile as unknown as Record<string, unknown>;
        const headers = Object.fromEntries(
          (reqOpts.headers as Headers).entries(),
        );
        const body = JSON.parse(reqOpts.body);
        assert.strictEqual(
          headers['x-goog-copy-source-encryption-algorithm'],
          'AES256',
        );
        assert.strictEqual(
          headers['x-goog-copy-source-encryption-key'],
          filePrivate.encryptionKeyBase64,
        );
        assert.strictEqual(
          headers['x-goog-copy-source-encryption-key-sha256'],
          filePrivate.encryptionKeyHash,
        );
        assert.strictEqual(headers['x-goog-encryption-algorithm'], undefined);
        assert.strictEqual(headers['x-goog-encryption-key'], undefined);
        assert.strictEqual(headers['x-goog-encryption-key-sha256'], undefined);
        assert.strictEqual(
          reqOpts.queryParameters.destinationKmsKeyName,
          kmsKeyName,
        );
        assert.strictEqual(file.kmsKeyName, kmsKeyName);
        assert.strictEqual(newFilePrivate.encryptionKey, undefined);
        assert.strictEqual(body.kmsKeyName, undefined);
        done();
      });

      file.copy(newFile, {kmsKeyName}, assert.ifError);
    });

    it('should accept predefined Acl', done => {
      const options = {
        predefinedAcl: 'authenticatedRead',
      };
      const newFile = new File(BUCKET, 'new-file');
      file.storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        assert.strictEqual(
          reqOpts.queryParameters.destinationPredefinedAcl,
          options.predefinedAcl,
        );
        done();
      });

      file.copy(newFile, options, assert.ifError);
    });

    it('should favor the option over the File KMS name', done => {
      const newFile = new File(BUCKET, 'new-file');
      newFile.kmsKeyName = 'incorrect-kms-key-name';
      const destinationKmsKeyName = 'correct-kms-key-name';

      file.storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        assert.strictEqual(
          reqOpts.queryParameters.destinationKmsKeyName,
          destinationKmsKeyName,
        );
        assert.strictEqual(file.kmsKeyName, destinationKmsKeyName);
        done();
      });

      file.copy(newFile, {destinationKmsKeyName}, assert.ifError);
    });

    it('should remove custom encryption interceptor if rotating to KMS', done => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let file: any;
      // eslint-disable-next-line prefer-const, @typescript-eslint/no-explicit-any
      file = new (File as any)(BUCKET, FILE_NAME);
      const newFile = new File(BUCKET, 'new-file');
      const destinationKmsKeyName = 'correct-kms-key-name';

      file.encryptionKeyInterceptor = {};
      file.interceptors = [{}, file.encryptionKeyInterceptor, {}];

      file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
        assert.strictEqual(file.interceptors.length, 3);
        assert(file.interceptors.indexOf(file.encryptionKeyInterceptor) === 1);
        done();
      });

      file.copy(newFile, {destinationKmsKeyName}, assert.ifError);
    });

    describe('destination types', () => {
      function assertPathEquals(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        file: File,
        expectedPath: string,
        callback: Function,
      ) {
        file.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            assert.strictEqual(reqOpts.url, expectedPath);
            callback();
          });
      }

      it('should allow a string', done => {
        const newFileName = 'new-file-name.png';
        const newFile = new File(BUCKET, newFileName);
        const expectedPath = `/storage/v1/b/${BUCKET.name}/o/${encodeURIComponent(file.name)}/rewriteTo/b/${file.bucket.name}/o/${newFile.name}`;
        assertPathEquals(file, expectedPath, done);
        file.copy(newFileName, done);
      });

      it('should allow a string with leading slash.', done => {
        const newFileName = '/new-file-name.png';
        const newFile = new File(BUCKET, newFileName);
        // File uri encodes file name when calling this.request during copy
        const expectedPath = `/storage/v1/b/${BUCKET.name}/o/${encodeURIComponent(file.name)}/rewriteTo/b/${
          file.bucket.name
        }/o/${encodeURIComponent(newFile.name)}`;
        assertPathEquals(file, expectedPath, done);
        file.copy(newFileName, done);
      });

      it('should allow a "gs://..." string', done => {
        const newFileName = 'gs://other-bucket/new-file-name.png';
        const expectedPath = `/storage/v1/b/${BUCKET.name}/o/${file.name}/rewriteTo/b/other-bucket/o/new-file-name.png`;
        assertPathEquals(file, expectedPath, done);
        file.copy(newFileName, done);
      });

      it('should allow a Bucket', done => {
        const expectedPath = `/storage/v1/b/${BUCKET.name}/o/${file.name}/rewriteTo/b/${BUCKET.name}/o/${file.name}`;
        assertPathEquals(file, expectedPath, done);
        file.copy(BUCKET, done);
      });

      it('should allow a File', done => {
        const newFile = new File(BUCKET, 'new-file');
        const expectedPath = `/storage/v1/b/${BUCKET.name}/o/${file.name}/rewriteTo/b/${BUCKET.name}/o/${newFile.name}`;
        assertPathEquals(file, expectedPath, done);
        file.copy(newFile, done);
      });

      it('should throw if a destination cannot be parsed', () => {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        assert.rejects(
          file.copy(undefined as unknown as string),
          (err: Error) => {
            assert.strictEqual(
              err.message,
              FileExceptionMessages.DESTINATION_NO_NAME,
            );
          },
        );
      });
    });

    describe('not finished copying', () => {
      const apiResponse = {
        rewriteToken: '...',
      };

      it('should continue attempting to copy', () => {
        const newFile = new File(BUCKET, 'new-file');

        file.storageTransport.makeRequest = sandbox
          .stub()
          .resolves(apiResponse);

        file.copy(newFile, apiResponse_ => {
          assert.strictEqual(apiResponse, apiResponse_);
        });
      });

      it('should pass the userProject in subsequent requests', done => {
        const newFile = new File(BUCKET, 'new-file');
        const fakeOptions = {
          userProject: 'grapce-spaceship-123',
        };

        file.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            assert.notStrictEqual(reqOpts, fakeOptions);
            assert.strictEqual(
              reqOpts.queryParameters.userProject,
              fakeOptions.userProject,
            );
            done();
          });

        file.copy(newFile, fakeOptions, assert.ifError);
      });

      it('should pass the KMS key name in subsequent requests', done => {
        const newFile = new File(BUCKET, 'new-file');
        const fakeOptions = {
          destinationKmsKeyName: 'kms-key-name',
        };

        file.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            assert.strictEqual(
              reqOpts.queryParameters.destinationKmsKeyName,
              fakeOptions.destinationKmsKeyName,
            );
            done();
          });

        file.copy(newFile, fakeOptions, assert.ifError);
      });

      it('should make the subsequent correct API request', done => {
        const newFile = new File(BUCKET, 'new-file');

        file.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            assert.strictEqual(
              reqOpts.queryParameters.rewriteToken,
              apiResponse.rewriteToken,
            );
            done();
          });

        file.copy(newFile, {token: apiResponse.rewriteToken}, assert.ifError);
      });
    });

    describe('returned File object', () => {
      beforeEach(() => {
        const resp = {success: true};
        file.storageTransport.makeRequest = sandbox
          .stub()
          .resolves({file, resp});
      });

      it('should re-use file object if one is provided', () => {
        const newFile = new File(BUCKET, 'new-file');
        file.copy(newFile, (err, copiedFile) => {
          assert.ifError(err);
          assert.deepStrictEqual(copiedFile, newFile);
        });
      });

      it('should create new file on the same bucket', () => {
        const newFilename = 'new-filename';
        file.copy(newFilename, (err, copiedFile) => {
          assert.ifError(err);
          assert.strictEqual(copiedFile?.bucket.name, BUCKET.name);
          assert.strictEqual(copiedFile?.name, newFilename);
        });
      });

      it('should create new file on the destination bucket', () => {
        file.copy(BUCKET, (err, copiedFile) => {
          assert.ifError(err);
          assert.strictEqual(copiedFile?.bucket.name, BUCKET.name);
          assert.strictEqual(copiedFile?.name, file.name);
        });
      });

      it('should pass apiResponse into callback', () => {
        file.copy(BUCKET, (err, copiedFile, apiResponse) => {
          assert.ifError(err);
          assert.deepStrictEqual({success: true}, apiResponse);
        });
      });
    });
  });

  describe('createReadStream', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockGaxiosResponse = (headers: any, body: any, statusCode = 200) => {
      const stream = new PassThrough();
      stream.write(body);
      stream.end();
      return {
        headers,
        data: stream,
        status: statusCode,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any;
    };

    beforeEach(() => {
      const rawResponseStream = new PassThrough();
      const headers = {};
      setImmediate(() => {
        rawResponseStream.emit('response', headers);
        rawResponseStream.write(DATA);
        rawResponseStream.end();
      });
      return rawResponseStream;
    });

    it('should throw if both a range and validation is given', () => {
      assert.throws(() => {
        file.createReadStream({
          validation: true,
          start: 3,
          end: 8,
        });
      }, /Cannot use validation with file ranges \(start\/end\)\./);

      assert.throws(() => {
        file.createReadStream({
          validation: true,
          start: 3,
        });
      }, /Cannot use validation with file ranges \(start\/end\)\./);

      assert.throws(() => {
        file.createReadStream({
          validation: true,
          end: 8,
        });
      }, /Cannot use validation with file ranges \(start\/end\)\./);

      assert.doesNotThrow(() => {
        file.createReadStream({
          start: 3,
          end: 8,
        });
      });
    });

    it('should send query.generation if File has one', () => {
      const versionedFile = new File(BUCKET, 'file.txt', {generation: 1});

      // const compressedContent = zlib.gzipSync('test content');
      const mockResponse = mockGaxiosResponse(
        {'content-encoding': 'test content'},
        'test content',
        200,
      );

      versionedFile.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(rOpts => {
          assert.strictEqual(rOpts.queryParameters.generation, 1);
          return duplexify();
        })
        .resolves(mockResponse);

      versionedFile.createReadStream().resume();
    });

    it('should send query.userProject if provided', () => {
      const options = {
        userProject: 'user-project-id',
      };

      file.storageTransport.makeRequest = sandbox.stub().callsFake(rOpts => {
        assert.strictEqual(
          rOpts.queryParameters.userProject,
          options.userProject,
        );
        return Promise.resolve(duplexify());
      });

      file.createReadStream(options).resume();
    });

    it('should pass the `GCCL_GCS_CMD_KEY` to `requestStream`', () => {
      const expected = 'expected/value';

      file.storageTransport.makeRequest = sandbox.stub().callsFake(opts => {
        assert.equal(opts[GCCL_GCS_CMD_KEY], expected);

        return Promise.resolve(duplexify());
      });

      file
        .createReadStream({
          [GCCL_GCS_CMD_KEY]: expected,
        })
        .resume();
    });

    it('should pass highWaterMark to the returned stream', () => {
      const options: CreateReadStreamOptions = {highWaterMark: 12345};
      const stream = file.createReadStream(options);
      assert.strictEqual(stream.readableHighWaterMark, 12345);
    });

    describe('authenticating', () => {
      it('should create an authenticated request', () => {
        file.storageTransport.makeRequest = sandbox.stub().callsFake(opts => {
          assert.deepStrictEqual(opts, {
            url: '/storage/v1/b/bucket-name/o/file-name.png',
            headers: {
              'Accept-Encoding': 'gzip',
              'Cache-Control': 'no-store',
            },
            decompress: true,
            compress: false,
            responseType: 'stream',
            queryParameters: {
              alt: 'media',
            },
          });

          return Promise.resolve(duplexify());
        });

        file.createReadStream().resume();
      });
      describe('errors', () => {
        const ERROR = new GaxiosError('Error.', {} as GaxiosOptionsPrepared);
        it('should emit an error from authenticating', done => {
          file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
            const requestStream = new PassThrough();

            setImmediate(() => {
              requestStream.emit('Error', ERROR);
            });
            done();
            return Promise.resolve(requestStream);
          });
          file
            .createReadStream()
            .once('error', err => {
              assert.strictEqual(err, ERROR);
              done();
            })
            .resume();
        });
      });
    });

    describe('requestStream', () => {
      it('should get readable stream from request', done => {
        file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
          setImmediate(() => {
            done();
          });

          return Promise.resolve(new PassThrough());
        });

        file.createReadStream().resume();
      });

      it('should destroy throughStream if stream is null', done => {
        file.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((reqOpts, callback) => {
            callback(null, null, {headers: {}});
            return Promise.resolve();
          });

        file
          .createReadStream({validation: false})
          .on('response', () => {
            done(new Error('Response event should not have been emitted.'));
          })
          .on('error', err => {
            assert.strictEqual(
              err?.message,
              FileExceptionMessages.STREAM_NOT_AVAILABLE,
            );
            done();
          })
          .resume();
      });

      it('should emit response event from request', done => {
        file.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((reqOpts, callback) => {
            const mockStream = new PassThrough();
            callback(null, mockStream, {headers: {}});
            return Promise.resolve();
          });

        file
          .createReadStream({validation: false})
          .on('response', () => {
            done();
          })
          .resume();
      });

      it('should let util.handleResp handle the response', done => {
        const response = {a: 'b', c: 'd'};

        file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
          const rowRequestStream = new PassThrough();
          setImmediate(() => {
            rowRequestStream.emit('response', response);
          });
          done();
          return Promise.resolve(rowRequestStream);
        });

        file
          .createReadStream()
          .on('response', (err, response_, body) => {
            assert.strictEqual(err, null);
            assert.strictEqual(response_, response);
            assert.strictEqual(body, null);
            done();
          })
          .resume();
      });

      describe('errors', () => {
        const ERROR = new GaxiosError('Error.', {} as GaxiosOptionsPrepared);
        it('should emit the error', done => {
          file.storageTransport.makeRequest = sandbox
            .stub()
            .callsFake((_reqOpts, callback) => {
              setImmediate(() => callback(ERROR));
              return Promise.resolve();
            });

          file
            .createReadStream()
            .once('error', err => {
              assert.deepStrictEqual(err, ERROR);
              done();
            })
            .resume();
        });

        it('should parse a response stream for a better error', done => {
          const rawResponsePayload = 'error message from body';
          const rawResponseStream = new PassThrough();
          const requestStream = new PassThrough();

          file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
            setImmediate(() => {
              requestStream.emit('response', rawResponseStream);
            });
            done();
            return Promise.resolve(requestStream);
          });

          file
            .createReadStream()
            .once('error', (err: Error) => {
              assert.strictEqual(err, ERROR);
              assert.strictEqual(err.message, rawResponsePayload);
              done();
            })
            .resume();
        });

        it('should emit errors from the request stream', done => {
          const error = new Error('Error.');
          const requestStream = new PassThrough();
          const rawResponseStream = new PassThrough();

          file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
            setImmediate(() => {
              requestStream.emit('response', rawResponseStream);
            });
            done();
            return Promise.resolve(requestStream);
          });

          file
            .createReadStream()
            .on('error', err => {
              assert.strictEqual(err, error);
              done();
            })
            .resume();
        });

        it('should not handle both error and end events', done => {
          const error = new Error('Error.');
          const rawResponseStream = new PassThrough();
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (rawResponseStream as any).toJSON = () => {
            return {headers: {}};
          };
          const requestStream = new PassThrough();

          file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
            setImmediate(() => {
              requestStream.emit('response', rawResponseStream);
            });
            done();
            return Promise.resolve(requestStream);
          });

          file
            .createReadStream({validation: false})
            .on('error', err => {
              assert.strictEqual(err, error);
              rawResponseStream.emit('end');
              setImmediate(done);
            })
            .on('end', () => {
              done(new Error('Should not have been called.'));
            })
            .resume();
        });

        it('should destroy rawResponseStream and transformStreams and return early if throughStream is already destroyed', done => {
          const proxiedFile = new ProxiedFile(BUCKET, FILE_NAME);
          const rawResponseStream = new PassThrough();
          const gunzipStream = new PassThrough();
          createGunzipOverride = () => gunzipStream;
          const destroySpy = sandbox.spy(rawResponseStream, 'destroy');
          const gunzipDestroySpy = sandbox.spy(gunzipStream, 'destroy');
          const pipelineSpy = sandbox.spy();
          pipelineOverride = pipelineSpy;

          proxiedFile.storageTransport.makeRequest = sandbox
            .stub()
            .callsFake(async (_reqOpts, callback) => {
              readStream.destroy();
              assert.strictEqual(readStream.destroyed, true);

              const rawResponse = {
                headers: new Headers({'content-encoding': 'gzip'}),
                data: rawResponseStream,
              } as unknown as GaxiosResponse;

              await callback(null, rawResponseStream, rawResponse);
              assert.strictEqual(pipelineSpy.called, false);
              assert.strictEqual(destroySpy.calledOnce, true);
              assert.strictEqual(rawResponseStream.destroyed, true);
              assert.strictEqual(gunzipDestroySpy.calledOnce, true);
              assert.strictEqual(gunzipStream.destroyed, true);
              done();
              return rawResponse;
            });

          const readStream = proxiedFile.createReadStream({validation: false});
          readStream.resume();
        });

        it('should destroy rawResponseStream and return early if throughStream is closed', done => {
          const proxiedFile = new ProxiedFile(BUCKET, FILE_NAME);
          const rawResponseStream = new PassThrough();
          const destroySpy = sandbox.spy(rawResponseStream, 'destroy');
          const pipelineSpy = sandbox.spy();
          pipelineOverride = pipelineSpy;

          proxiedFile.storageTransport.makeRequest = sandbox
            .stub()
            .callsFake(async (_reqOpts, callback) => {
              Object.defineProperty(readStream, 'closed', {value: true});
              assert.strictEqual(readStream.destroyed, false);
              assert.strictEqual(readStream.closed, true);

              const rawResponse = {
                headers: new Headers(),
                data: rawResponseStream,
              } as unknown as GaxiosResponse;

              await callback(null, rawResponseStream, rawResponse);
              assert.strictEqual(pipelineSpy.called, false);
              assert.strictEqual(destroySpy.calledOnce, true);
              assert.strictEqual(rawResponseStream.destroyed, true);
              done();
              return rawResponse;
            });

          const readStream = proxiedFile.createReadStream({validation: false});
          readStream.on('error', done);
          readStream.resume();
        });

        it('should destroy rawResponseStream and return early if throughStream is already writableEnded', done => {
          const proxiedFile = new ProxiedFile(BUCKET, FILE_NAME);
          const rawResponseStream = new PassThrough();
          const destroySpy = sandbox.spy(rawResponseStream, 'destroy');
          const pipelineSpy = sandbox.spy();
          pipelineOverride = pipelineSpy;

          proxiedFile.storageTransport.makeRequest = sandbox
            .stub()
            .callsFake((_reqOpts, callback) => {
              const rawResponse = {
                headers: new Headers(),
                data: rawResponseStream,
              } as unknown as GaxiosResponse;

              setImmediate(async () => {
                (readStream as unknown as PassThrough).end();
                assert.strictEqual(
                  (readStream as unknown as PassThrough).writableEnded,
                  true,
                );
                await callback(null, rawResponseStream, rawResponse);
                assert.strictEqual(pipelineSpy.called, false);
                assert.strictEqual(destroySpy.calledOnce, true);
                assert.strictEqual(rawResponseStream.destroyed, true);
                done();
              });
              return Promise.resolve(rawResponse);
            });

          const readStream = proxiedFile.createReadStream({validation: false});
          readStream.on('error', done);
          readStream.resume();
        });

        it('should catch ERR_STREAM_UNABLE_TO_PIPE, ignore onComplete, and destroy rawResponseStream and transformStreams', done => {
          const proxiedFile = new ProxiedFile(BUCKET, FILE_NAME);
          const rawResponseStream = new PassThrough();
          const gunzipStream = new PassThrough();
          createGunzipOverride = () => gunzipStream;
          const destroySpy = sandbox.spy(rawResponseStream, 'destroy');
          const gunzipDestroySpy = sandbox.spy(gunzipStream, 'destroy');

          pipelineOverride = (...args: unknown[]) => {
            const onComplete = args[args.length - 1] as (
              err: Error | null,
            ) => void;
            const err = new Error(
              'Cannot pipe to a closed or destroyed stream',
            ) as Error & {code?: string};
            err.code = 'ERR_STREAM_UNABLE_TO_PIPE';
            process.nextTick(() => {
              onComplete(err);
            });
            throw err;
          };

          proxiedFile.storageTransport.makeRequest = sandbox
            .stub()
            .callsFake(async (_reqOpts, callback) => {
              assert.strictEqual(readStream.destroyed, false);

              const rawResponse = {
                headers: new Headers({'content-encoding': 'gzip'}),
                data: rawResponseStream,
              } as unknown as GaxiosResponse;

              await callback(null, rawResponseStream, rawResponse);
              assert.strictEqual(destroySpy.calledOnce, true);
              assert.strictEqual(rawResponseStream.destroyed, true);
              assert.strictEqual(gunzipDestroySpy.calledOnce, true);
              assert.strictEqual(gunzipStream.destroyed, true);
              setImmediate(() => {
                assert.strictEqual(readStream.destroyed, false);
                done();
              });
              return rawResponse;
            });

          const readStream = proxiedFile.createReadStream({validation: false});
          readStream.on('error', done);
          readStream.resume();
        });

        it('should rethrow unexpected errors from pipeline', done => {
          const proxiedFile = new ProxiedFile(BUCKET, FILE_NAME);
          const rawResponseStream = new PassThrough();
          const unexpectedErr = new Error(
            'Unexpected pipeline error',
          ) as Error & {
            code?: string;
          };
          unexpectedErr.code = 'ERR_INVALID_ARG_TYPE';

          pipelineOverride = () => {
            throw unexpectedErr;
          };

          proxiedFile.storageTransport.makeRequest = sandbox
            .stub()
            .callsFake(async (_reqOpts, callback) => {
              const rawResponse = {
                headers: new Headers(),
                data: rawResponseStream,
              } as unknown as GaxiosResponse;

              await assert.rejects(
                () => callback(null, rawResponseStream, rawResponse),
                unexpectedErr,
              );
              done();
              return rawResponse;
            });

          const readStream = proxiedFile.createReadStream({validation: false});
          readStream.resume();
        });
      });
    });

    describe('validation', () => {
      const responseCRC32C = CRC32C_HASH;
      const responseMD5 = MD5_HASH;

      beforeEach(() => {
        const rawResponseStream = new PassThrough();
        const headers = {
          'x-goog-hash': `crc32c=${responseCRC32C},md5=${responseMD5}`,
          'x-google-stored-content-encoding': 'identity',
        };

        file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
          setImmediate(() => {
            rawResponseStream.emit('response', {headers});
            rawResponseStream.write(DATA);
            rawResponseStream.end();
          });
          return Promise.resolve(rawResponseStream);
        });
      });

      describe('server decompression', () => {
        it('should skip validation if file was stored compressed and served decompressed', done => {
          file.metadata.crc32c = '.invalid.';
          file.metadata.contentEncoding = 'gzip';
          const rawResponseStream = new PassThrough();
          const headers = {
            'x-goog-hash': `crc32c=${responseCRC32C},md5=${responseMD5}`,
            'x-goog-stored-content-encoding': 'gzip',
          };

          file.storageTransport.makeRequest = sandbox
            .stub()
            .callsFake((reqOpts, callback) => {
              setImmediate(() => {
                rawResponseStream.emit('response', {headers});
                rawResponseStream.write(DATA);
                rawResponseStream.end(DATA);
              });
              const mockStream = new PassThrough();
              callback(null, mockStream, rawResponseStream);
              done();
              return Promise.resolve(rawResponseStream);
            });

          file
            .createReadStream({validation: 'crc32c'})
            .on('end', done)
            .resume();
        });
      });

      it('should perform validation if file was stored compressed and served compressed', done => {
        file.metadata.crc32c = '.invalid.';
        file.metadata.contentEncoding = 'gzip';
        const rawResponseStream = new PassThrough();
        const expectedError = new Error('test error');
        const headers = {
          'x-goog-hash': `crc32c=${responseCRC32C},md5=${responseMD5}`,
          'x-goog-stored-content-encoding': 'gzip',
          'content-encoding': 'gzip',
        };

        file.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((reqOpts, callback) => {
            setImmediate(() => {
              rawResponseStream.emit('response', {headers});
              rawResponseStream.write(DATA);
              rawResponseStream.end(DATA);
            });
            const mockStream = new PassThrough();
            callback(null, mockStream, rawResponseStream);
            done();
            return Promise.resolve(rawResponseStream);
          });

        file
          .createReadStream({validation: 'crc32c'})
          .on('error', (err: Error) => {
            assert(err === expectedError);
            done();
          })
          .resume();
      });

      it('should emit errors from the validation stream', done => {
        const expectedError = new Error('test error');
        const rawResponseStream = new PassThrough();
        const headers = {
          'x-goog-hash': `crc32c=dummy-hash,md5=${responseMD5}`,
          'x-google-stored-content-encoding': 'identity',
        };

        file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
          setImmediate(() => {
            rawResponseStream.emit('response', headers);
            rawResponseStream.write(DATA);
            rawResponseStream.end();
          });
          done();
          return Promise.resolve(rawResponseStream);
        });

        file
          .createReadStream()
          .on('error', (err: Error) => {
            assert(err === expectedError);

            done();
          })
          .resume();
      });

      it('should not handle both error and end events', done => {
        const expectedError = new Error('test error');
        const rawResponseStream = new PassThrough();
        const headers = {
          'x-goog-hash': `crc32c=dummy-hash,md5=${responseMD5}`,
          'x-google-stored-content-encoding': 'identity',
        };

        file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
          setImmediate(() => {
            rawResponseStream.emit('response', headers);
            rawResponseStream.write(DATA);
            rawResponseStream.end();
          });
          done();
          return Promise.resolve(rawResponseStream);
        });

        file
          .createReadStream()
          .on('error', (err: Error) => {
            assert(err === expectedError);

            setImmediate(done);
          })
          .on('end', () => {
            done(new Error('Should not have been called.'));
          })
          .resume();
      });

      it('should validate with crc32c', done => {
        const rawResponseStream = new PassThrough();
        const headers = {
          'x-goog-hash': `crc32c=${CRC32C_HASH}`,
          'x-google-stored-content-encoding': 'identity',
        };

        file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
          setImmediate(() => {
            rawResponseStream.emit('response', {headers});
            rawResponseStream.write(DATA);
            rawResponseStream.end();
          });
          done();
          return Promise.resolve(rawResponseStream);
        });

        file
          .createReadStream({validation: 'crc32c'})
          .on('error', done)
          .on('end', done)
          .resume();
      });

      it('should emit an error if crc32c validation fails', done => {
        const rawResponseStream = new PassThrough();
        const headers = {
          'x-goog-hash': 'crc32c=invalid-crc32c',
          'x-google-stored-content-encoding': 'identity',
        };

        file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
          setImmediate(() => {
            rawResponseStream.emit('response', {headers});
            rawResponseStream.write(DATA);
            rawResponseStream.end();
          });
          done();
          return Promise.resolve(rawResponseStream);
        });

        file
          .createReadStream({validation: 'crc32c'})
          .on('error', err => {
            assert.strictEqual(err.message, 'CONTENT_DOWNLOAD_MISMATCH');
            done();
          })
          .resume();
      });

      it('should validate with md5', done => {
        const rawResponseStream = new PassThrough();
        const headers = {
          'x-google-hash': `md5=${MD5_HASH}`,
          'x-google-stored-content-encoding': 'identity',
        };

        file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
          setImmediate(() => {
            rawResponseStream.emit('response', {headers});
            rawResponseStream.write(DATA);
            rawResponseStream.end();
          });
          done();
          return Promise.resolve(rawResponseStream);
        });

        file
          .createReadStream({validation: 'md5'})
          .on('error', done)
          .on('end', done)
          .resume();
      });

      it('should emit an error if md5 validation fails', done => {
        const rawResponseStream = new PassThrough();
        const headers = {
          'x-google-hash': 'md5=invalid-md5',
          'x-google-stored-content-encoding': 'identity',
        };

        file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
          setImmediate(() => {
            rawResponseStream.emit('response', {headers});
            rawResponseStream.write(DATA);
            rawResponseStream.end();
          });
          done();
          return Promise.resolve(rawResponseStream);
        });

        file
          .createReadStream({validation: 'md5'})
          .on('error', err => {
            assert.strictEqual(err.message, 'CONTENT_DOWNLOAD_MISMATCH');
            done();
          })
          .resume();
      });

      it('should default to crc32c validation', done => {
        const rawResponseStream = new PassThrough();
        const headers = {
          'x-goog-hash': `crc32c=${CRC32C_HASH}`,
          'x-google-stored-content-encoding': 'identity',
        };

        file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
          setImmediate(() => {
            rawResponseStream.emit('response', {headers});
            rawResponseStream.write(DATA);
            rawResponseStream.end();
          });
          done();
          return Promise.resolve(rawResponseStream);
        });

        file
          .createReadStream()
          .on('error', err => {
            assert.strictEqual(err.message, 'CONTENT_DOWNLOAD_MISMATCH');
            done();
          })
          .resume();
      });

      it('should ignore a data mismatch if validation: false', done => {
        const rawResponseStream = new PassThrough();

        file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
          setImmediate(() => {
            rawResponseStream.write(DATA);
            rawResponseStream.end();
          });
          done();
          return Promise.resolve(rawResponseStream);
        });

        file
          .createReadStream({validation: false})
          .resume()
          .on('error', done)
          .on('end', done);
      });

      it('should handle x-goog-hash with only crc32c', done => {
        const rawResponseStream = new PassThrough();
        const headers = {
          'x-goog-hash': `crc32c=${CRC32C_HASH}`,
        };

        file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
          setImmediate(() => {
            rawResponseStream.emit('response', {headers});
            rawResponseStream.end(DATA);
          });
          done();
          return Promise.resolve(rawResponseStream);
        });

        file.createReadStream().on('error', done).on('end', done).resume();
      });

      describe('destroying the through stream', () => {
        it('should destroy after failed validation', done => {
          const rawResponseStream = new PassThrough();
          const headers = {
            'x-google-hash': `md5=${MD5_HASH}`,
            'x-google-stored-content-encoding': 'identity',
          };

          file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
            setImmediate(() => {
              rawResponseStream.emit('response', {headers});
              rawResponseStream.write(DATA);
              rawResponseStream.end();
            });
            done();
            return Promise.resolve(rawResponseStream);
          });

          const readStream = file.createReadStream({validation: 'md5'});
          readStream
            .on('error', err => {
              assert.strictEqual(err.message, 'CONTENT_DOWNLOAD_MISMATCH');
              done();
            })
            .on('end', () => {
              done();
            });

          readStream.resume();
        });

        it('should destroy if MD5 is requested but absent', done => {
          const rawResponseStream = new PassThrough();
          const headers = {
            'x-google-stored-content-encoding': 'identity',
          };

          file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
            setImmediate(() => {
              rawResponseStream.emit('response', {headers});
              rawResponseStream.write(DATA);
              rawResponseStream.end();
            });
            done();
            return Promise.resolve(rawResponseStream);
          });

          const readStream = file.createReadStream({validation: 'md5'});

          readStream
            .on('error', err => {
              assert.strictEqual(err.message, 'MD5_NOT_AVAILABLE');
              done();
            })
            .on('end', () => {
              done();
            });

          readStream.resume();
        });
      });
    });

    describe('range requests', () => {
      it('should accept a start range', done => {
        const startOffset = 100;

        file.storageTransport.makeRequest = sandbox.stub().callsFake(opts => {
          setImmediate(() => {
            assert.strictEqual(
              opts.headers!.Range,
              'bytes=' + startOffset + '-',
            );
            done();
          });
          return Promise.resolve(duplexify());
        });

        file.createReadStream({start: startOffset}).resume();
      });

      it('should accept an end range and set start to 0', done => {
        const endOffset = 100;

        file.storageTransport.makeRequest = sandbox.stub().callsFake(opts => {
          setImmediate(() => {
            assert.strictEqual(opts.headers!.Range, 'bytes=0-' + endOffset);
            done();
          });
          return Promise.resolve(duplexify());
        });

        file.createReadStream({end: endOffset}).resume();
      });

      it('should accept both a start and end range', done => {
        const startOffset = 100;
        const endOffset = 101;

        file.storageTransport.makeRequest = sandbox.stub().callsFake(opts => {
          setImmediate(() => {
            const expectedRange = 'bytes=' + startOffset + '-' + endOffset;
            assert.strictEqual(opts.headers!.Range, expectedRange);
            done();
          });
          return Promise.resolve(duplexify());
        });

        file.createReadStream({start: startOffset, end: endOffset}).resume();
      });

      it('should accept range start and end as 0', done => {
        const startOffset = 0;
        const endOffset = 0;

        file.storageTransport.makeRequest = sandbox.stub().callsFake(opts => {
          setImmediate(() => {
            const expectedRange = 'bytes=0-0';
            assert.strictEqual(opts.headers!.Range, expectedRange);
            done();
          });
          return Promise.resolve(duplexify());
        });

        file.createReadStream({start: startOffset, end: endOffset}).resume();
      });

      it('should end the through stream', done => {
        const rawResponseStream = new PassThrough();
        const headers = {
          'x-google-hash': `md5=${MD5_HASH}`,
          'x-google-stored-content-encoding': 'identity',
        };

        file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
          setImmediate(() => {
            rawResponseStream.emit('response', {headers});
            rawResponseStream.write(DATA);
            rawResponseStream.end();
          });
          done();
          return Promise.resolve(rawResponseStream);
        });

        const readStream = file.createReadStream({start: 100});
        readStream.on('end', done);
        readStream.resume();
      });
    });

    describe('tail requests', () => {
      it('should make a request for the tail bytes', done => {
        const endOffset = -10;

        file.storageTransport.makeRequest = sandbox.stub().callsFake(opts => {
          setImmediate(() => {
            assert.strictEqual(opts.headers!.Range, 'bytes=' + endOffset);
            done();
          });
          return Promise.resolve(duplexify());
        });

        file.createReadStream({end: endOffset}).resume();
      });
    });
  });

  describe('createResumableUpload', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let file: any;
    let resumableUploadStub: sinon.SinonStub;

    beforeEach(() => {
      file = {
        name: FILE_NAME,
        bucket: {
          name: 'bucket-name',
          storage: {
            authClient: {},
            apiEndpoint: 'https://storage.googleapis.com',
            universeDomain: 'universe-domain',
            retryOptions: {
              autoRetry: true,
              idempotencyStrategy: IdempotencyStrategy.RetryConditional,
            },
          },
        },
        storage: {
          retryOptions: {
            autoRetry: true,
            idempotencyStrategy: IdempotencyStrategy.RetryConditional,
          },
        },
        getRequestInterceptors: sandbox
          .stub()
          .returns([
            (reqOpts: object) => ({...reqOpts, customOption: 'custom-value'}),
          ]),
        generation: 123,
        encryptionKey: 'test-encryption-key',
        kmsKeyName: 'test-kms-key-name',
        userProject: 'test-user-project',
        instancePreconditionOpts: {ifGenerationMatch: 123},
        createResumableUpload: sandbox.spy(),
      };

      resumableUploadStub = sandbox.stub();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (global as any).resumableUpload = {createURI: resumableUploadStub};
    });

    afterEach(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (global as any).resumableUpload;
    });

    it('should reject credentials of another universe domain', async () => {
      const storage = new Storage({
        projectId: PROJECT_ID,
        credentials: OTHER_UNIVERSE_CREDENTIALS,
      });
      const otherFile = new File(new Bucket(storage, 'bucket-name'), FILE_NAME);

      await assert.rejects(otherFile.createResumableUpload(), MISMATCH);
    });

    it('should not require options', () => {
      resumableUploadStub.callsFake((opts, callback) => {
        assert.strictEqual(opts.metadata, undefined);
        callback();
      });

      file.createResumableUpload();
    });

    it('should call resumableUpload.createURI with the correct parameters', () => {
      const options = {
        metadata: {contentType: 'text/plain'},
        offset: 1024,
        origin: 'https://example.com',
        predefinedAcl: 'publicRead',
        private: true,
        public: false,
        userProject: 'custom-user-project',
        preconditionOpts: {ifMetagenerationMatch: 123},
      };

      resumableUploadStub.callsFake((opts, callback) => {
        assert.strictEqual(opts.authClient, file.bucket.storage.authClient);
        assert.strictEqual(opts.apiEndpoint, file.bucket.storage.apiEndpoint);
        assert.strictEqual(opts.bucket, file.bucket.name);
        assert.strictEqual(opts.file, file.name);
        assert.strictEqual(opts.generation, file.generation);
        assert.strictEqual(opts.key, file.encryptionKey);
        assert.strictEqual(opts.kmsKeyName, file.kmsKeyName);
        assert.deepEqual(opts.metadata, options.metadata);
        assert.strictEqual(opts.offset, options.offset);
        assert.strictEqual(opts.origin, options.origin);
        assert.strictEqual(opts.predefinedAcl, options.predefinedAcl);
        assert.strictEqual(opts.private, options.private);
        assert.strictEqual(opts.public, options.public);
        assert.strictEqual(opts.userProject, options.userProject);
        assert.deepEqual(opts.params, options.preconditionOpts);
        assert.strictEqual(
          opts.universeDomain,
          file.bucket.storage.universeDomain,
        );
        assert.deepEqual(opts.customRequestOptions, {
          customOption: 'custom-value',
        });

        callback(null, 'https://example.com/resumable-upload-uri');
      });

      file.createResumableUpload(
        options,
        (err: Error | null, uri: string | undefined) => {
          assert.strictEqual(err, null);
          assert.strictEqual(uri, 'https://example.com/resumable-upload-uri');
          assert.strictEqual(resumableUploadStub.calledOnce, true);
        },
      );
    });

    it('should use default options if no options are provided', () => {
      resumableUploadStub.callsFake((opts, callback) => {
        assert.strictEqual(opts.userProject, file.userProject);
        assert.deepEqual(opts.params, file.instancePreconditionOpts);
        callback(null, 'https://example.com/resumable-upload-uri');
      });

      file.createResumableUpload(
        (err: Error | null, uri: string | undefined) => {
          assert.strictEqual(err, null);
          assert.strictEqual(uri, 'https://example.com/resumable-upload-uri');
          assert.strictEqual(resumableUploadStub.calledOnce, true);
        },
      );
    });

    it('should correctly apply precondition options', () => {
      const options = {preconditionOpts: {ifGenerationMatch: 123}};

      resumableUploadStub.callsFake((opts, callback) => {
        assert.deepEqual(opts.params, options.preconditionOpts);
        callback(null, 'https://example.com/resumable-upload-uri');
      });

      file.createResumableUpload(
        options,
        (err: Error | null, uri: string | undefined) => {
          assert.strictEqual(err, null);
          assert.strictEqual(file.storage.retryOptions.autoRetry, true);
          assert.strictEqual(uri, 'https://example.com/resumable-upload-uri');
          assert.strictEqual(resumableUploadStub.calledOnce, true);
        },
      );
    });

    it('should clone retryOptions without mutating storage.retryOptions when ifGenerationMatch is undefined', async () => {
      const storage = new Storage({
        projectId: PROJECT_ID,
        retryOptions: {
          autoRetry: true,
          maxRetries: 3,
          maxRetryDelay: 0,
          idempotencyStrategy: IdempotencyStrategy.RetryConditional,
          retryableErrorFn: () => true,
        },
      });
      const authClient = storage.storageTransport.authClient;
      sandbox.stub(authClient, 'getClient').resolves({
        universeDomain: 'googleapis.com',
      } as unknown as Awaited<ReturnType<typeof authClient.getClient>>);
      const requestStub = sandbox
        .stub(authClient, 'request')
        .callsFake(async () => {
          assert.strictEqual(storage.retryOptions.autoRetry, true);
          assert.strictEqual(storage.retryOptions.maxRetries, 3);
          return {
            headers: {location: 'https://example.com/resumable-upload-uri'},
            data: {},
          } as unknown as GaxiosResponse;
        });

      const realFile = new File(new Bucket(storage, 'bucket-name'), FILE_NAME);
      const [uri] = await realFile.createResumableUpload({
        preconditionOpts: {ifGenerationMatch: undefined},
      });

      assert.strictEqual(uri, 'https://example.com/resumable-upload-uri');
      assert.strictEqual(requestStub.calledOnce, true);
      assert.strictEqual(storage.retryOptions.autoRetry, true);
      assert.strictEqual(storage.retryOptions.maxRetries, 3);

      // Verify the cloned retryOptions actually disabled retries for the unguarded upload
      requestStub.resetHistory();
      requestStub.rejects(new Error('transient'));
      await assert.rejects(
        realFile.createResumableUpload({
          preconditionOpts: {ifGenerationMatch: undefined},
        }),
        /transient/,
      );
      assert.strictEqual(requestStub.calledOnce, true);
      assert.strictEqual(storage.retryOptions.autoRetry, true);
      assert.strictEqual(storage.retryOptions.maxRetries, 3);
    });
  });

  describe('createWriteStream', () => {
    const METADATA = {a: 'b', c: 'd'};

    it('should return a stream', () => {
      assert(file.createWriteStream() instanceof Stream);
    });

    it('should start a simple upload if specified', done => {
      const options = {
        metadata: METADATA,
        resumable: false,
        customValue: true,
      };
      const writable = file.createWriteStream(options);

      file.startSimpleUpload_ = sandbox.stub().callsFake(() => {
        done();
      });

      writable.write('data');
    });

    it('should start a resumable upload if specified', done => {
      const options = {
        metadata: METADATA,
        resumable: true,
        customValue: true,
      };
      const writable = file.createWriteStream(options);

      file.startResumableUpload_ = sandbox.stub().callsFake(() => {
        done();
      });

      writable.write('data');
    });

    it('should default to a resumable upload', done => {
      const writable = file.createWriteStream({
        metadata: METADATA,
      });

      file.startResumableUpload_ = sandbox.stub().callsFake(() => {
        done();
      });

      writable.write('data');
    });

    it('should set highWaterMark on the returned stream', () => {
      const options: CreateWriteStreamOptions = {highWaterMark: 12345};
      const writable = file.createWriteStream(options);
      assert.strictEqual(writable.writableHighWaterMark, 12345);
    });

    it('should propagate highWaterMark to resumable upload', done => {
      const highWaterMark = 12345;
      const options: CreateWriteStreamOptions = {
        highWaterMark,
        resumable: true,
      };

      file.startResumableUpload_ = sandbox.stub().callsFake((_dup, opts) => {
        assert.strictEqual(opts.highWaterMark, highWaterMark);
        done();
      });

      const writable = file.createWriteStream(options);
      assert.strictEqual(writable.writableHighWaterMark, highWaterMark);
      writable.write('data');
    });

    it('should propagate highWaterMark to simple upload', done => {
      const highWaterMark = 12345;
      const options: CreateWriteStreamOptions = {
        highWaterMark,
        resumable: false,
      };

      file.startSimpleUpload_ = sandbox.stub().callsFake((_dup, opts) => {
        assert.strictEqual(opts.highWaterMark, highWaterMark);
        done();
      });

      const writable = file.createWriteStream(options);
      assert.strictEqual(writable.writableHighWaterMark, highWaterMark);
      writable.write('data');
    });

    it('should not load credentials before a resumable upload', done => {
      const getClient = sandbox.stub().rejects(new Error('no credentials'));
      sandbox.define(file.storageTransport, 'authClient', {getClient});
      const writable = file.createWriteStream({metadata: METADATA});

      file.startResumableUpload_ = sandbox.stub().callsFake(() => {
        assert.strictEqual(getClient.called, false);
        done();
      });
      writable.write('data');
    });

    it('should alias contentType to metadata object', done => {
      const contentType = 'text/html';
      const writable = file.createWriteStream({contentType});
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      file.startResumableUpload_ = sandbox
        .stub()
        .callsFake((stream, options) => {
          assert.strictEqual(options.metadata.contentType, contentType);
          done();
        });

      writable.write('data');
    });

    it('should not call getMime if contentType is provided', done => {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const utilModule = require('../src/util.js');
      const getMimeSpy = sandbox.spy(utilModule, 'getMime');

      const f = new File(BUCKET, 'test.png');
      const writable = f.createWriteStream({contentType: 'text/plain'});
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      f.startResumableUpload_ = (
        stream: {},
        options: {metadata: {contentType?: string}},
      ) => {
        assert.strictEqual(options.metadata.contentType, 'text/plain');
        assert.strictEqual(getMimeSpy.called, false);
        done();
      };
      writable.write('data');
    });

    it('should not call getMime if metadata.contentType is provided', done => {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const utilModule = require('../src/util.js');
      const getMimeSpy = sandbox.spy(utilModule, 'getMime');

      const f = new File(BUCKET, 'test.png');
      const writable = f.createWriteStream({
        metadata: {contentType: 'application/json'},
      });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      f.startResumableUpload_ = (
        stream: {},
        options: {metadata: {contentType?: string}},
      ) => {
        assert.strictEqual(options.metadata.contentType, 'application/json');
        assert.strictEqual(getMimeSpy.called, false);
        done();
      };
      writable.write('data');
    });

    it('should detect contentType with contentType:auto', () => {
      const writable = file.createWriteStream({contentType: 'auto'});
      file.startResumableUpload_ = sandbox
        .stub()
        .callsFake((stream, options) => {
          assert.strictEqual(options.metadata.contentType, 'image/png');
        });

      writable.write('data');
    });

    it('should detect contentType if not defined', () => {
      const writable = file.createWriteStream();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      file.startResumableUpload_ = sandbox
        .stub()
        .callsFake((stream, options) => {
          assert.strictEqual(options.metadata.contentType, 'image/png');
        });

      writable.write('data');
    });

    it('should not set a contentType if mime lookup failed', done => {
      const file = new File(BUCKET, 'file-without-ext');
      const writable = file.createWriteStream();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      file.startResumableUpload_ = sandbox
        .stub()
        .callsFake((stream, options) => {
          assert.strictEqual(typeof options.metadata.contentType, 'undefined');
          done();
        });

      writable.write('data');
    });

    it('should set encoding with gzip:true', done => {
      const writable = file.createWriteStream({gzip: true});
      file.startResumableUpload_ = sandbox
        .stub()
        .callsFake((stream, options) => {
          assert.strictEqual(options.metadata.contentEncoding, 'gzip');
          done();
        });

      writable.write('data');
    });

    it('should set ifGenerationMatch with 100', done => {
      const writable = file.createWriteStream({
        preconditionOpts: {ifGenerationMatch: 100},
      });
      file.startResumableUpload_ = sandbox
        .stub()
        .callsFake((stream, options) => {
          assert.strictEqual(options.preconditionOpts.ifGenerationMatch, 100);
          done();
        });

      writable.write('data');
    });

    it('should set ifGenerationNotMatch with 100', done => {
      const writable = file.createWriteStream({
        preconditionOpts: {ifGenerationNotMatch: 100},
      });
      file.startResumableUpload_ = sandbox
        .stub()
        .callsFake((stream, options) => {
          assert.strictEqual(
            options.preconditionOpts.ifGenerationNotMatch,
            100,
          );
          done();
        });

      writable.write('data');
    });

    it('should set ifMetagenerationMatch with 100', done => {
      const writable = file.createWriteStream({
        preconditionOpts: {ifMetagenerationMatch: 100},
      });
      file.startResumableUpload_ = sandbox
        .stub()
        .callsFake((stream, options) => {
          assert.strictEqual(
            options.preconditionOpts.ifMetagenerationMatch,
            100,
          );
          done();
        });

      writable.write('data');
    });

    it('should set ifMetagenerationNotMatch with 100', done => {
      const writable = file.createWriteStream({
        preconditionOpts: {ifMetagenerationNotMatch: 100},
      });
      file.startResumableUpload_ = sandbox
        .stub()
        .callsFake((stream, options) => {
          assert.strictEqual(
            options.preconditionOpts.ifMetagenerationNotMatch,
            100,
          );
          done();
        });

      writable.write('data');
    });

    it('should set encoding with gzip:auto & compressible', done => {
      const writable = file.createWriteStream({
        gzip: 'auto',
        contentType: 'text/html', // (compressible)
      });

      file.startResumableUpload_ = sandbox
        .stub()
        .callsFake((stream, options) => {
          assert.strictEqual(options.metadata.contentEncoding, 'gzip');
          done();
        });

      writable.write('data');
    });

    it('should not set encoding with gzip:auto & non-compressible', done => {
      const writable = file.createWriteStream({gzip: 'auto'});
      file.startResumableUpload_ = sandbox
        .stub()
        .callsFake((stream, options) => {
          assert.strictEqual(options.metadata.contentEncoding, undefined);
          done();
        });
      writable.write('data');
    });

    it('should re-emit response event', done => {
      const writable = file.createWriteStream();
      const resp = {};

      file.startResumableUpload_ = sandbox
        .stub()
        .callsFake((stream: Duplex) => {
          stream.emit('response', resp);
        });

      writable.on('response', (resp_: {}) => {
        assert.strictEqual(resp_, resp);
        done();
      });

      writable.write('data');
    });

    it('should emit `finish` only after underlying pipeline is complete', done => {
      const writable = file.createWriteStream({
        resumable: false,
        validation: false,
      });

      let streamFinishedCalled = false;

      writable.on('finish', () => {
        try {
          assert(streamFinishedCalled);
          done();
        } catch (e) {
          done(e);
        }
      });

      file.startSimpleUpload_ = sandbox
        .stub()
        .callsFake((stream: duplexify.Duplexify) => {
          stream.setWritable(new PassThrough());
          stream.emit('metadata');

          stream.on('finish', () => {
            streamFinishedCalled = true;
          });
        });

      writable.end('data');
    });

    describe('validation', () => {
      const data = 'test';

      const fakeMetadata = {
        crc32c: {crc32c: 'hqBywA=='},
        md5: {md5Hash: 'CY9rzUYh03PK3k6DJie09g=='},
      };

      it('should validate with crc32c', done => {
        const writable = file.createWriteStream({validation: 'crc32c'});

        file.startResumableUpload_ = sandbox
          .stub()
          .callsFake((stream: duplexify.Duplexify) => {
            stream.setWritable(new PassThrough());
            stream.emit('metadata');

            stream.on('finish', () => {
              file.metadata = fakeMetadata.crc32c;
            });
          });

        writable.end(data);

        writable.on('error', done).on('finish', done);
      });

      it('should emit an error if crc32c validation fails', done => {
        const writable = file.createWriteStream({validation: 'crc32c'});

        file.startResumableUpload_ = sandbox
          .stub()
          .callsFake((stream: duplexify.Duplexify) => {
            stream.setWritable(new PassThrough());
            stream.emit('metadata');

            stream.on('finish', () => {
              file.metadata = fakeMetadata.crc32c;
            });
          });

        sandbox.stub(file, 'delete').callsFake(() => {});

        writable.write('bad-data');
        writable.end();

        writable.on('error', (err: RequestError) => {
          assert.strictEqual(err.code, 'FILE_NO_UPLOAD');
          done();
        });
      });

      it('should validate with md5', done => {
        const writable = file.createWriteStream({validation: 'md5'});

        file.startResumableUpload_ = sandbox
          .stub()
          .callsFake((stream: duplexify.Duplexify) => {
            stream.setWritable(new PassThrough());
            stream.emit('metadata');

            stream.on('finish', () => {
              file.metadata = fakeMetadata.md5;
            });
          });

        writable.write(data);
        writable.end();

        writable.on('error', done).on('finish', done);
      });

      it('should emit an error if md5 validation fails', done => {
        const writable = file.createWriteStream({validation: 'md5'});

        file.startResumableUpload_ = sandbox
          .stub()
          .callsFake((stream: duplexify.Duplexify) => {
            stream.setWritable(new PassThrough());
            stream.emit('metadata');

            stream.on('finish', () => {
              file.metadata = fakeMetadata.md5;
            });
          });

        sandbox.stub(file, 'delete').callsFake(() => {});

        writable.write('bad-data');
        writable.end();

        writable.on('error', (err: RequestError) => {
          assert.strictEqual(err.code, 'FILE_NO_UPLOAD');
          done();
        });
      });

      it('should default to md5 validation', done => {
        const writable = file.createWriteStream();

        file.startResumableUpload_ = sandbox
          .stub()
          .callsFake((stream: duplexify.Duplexify) => {
            stream.setWritable(new PassThrough());
            stream.emit('metadata');

            stream.on('finish', () => {
              file.metadata = {md5Hash: 'bad-hash'};
            });
          });

        sandbox.stub(file, 'delete').callsFake(() => {});

        writable.write(data);
        writable.end();

        writable.on('error', (err: RequestError) => {
          assert.strictEqual(err.code, 'FILE_NO_UPLOAD');
          done();
        });
      });

      it('should ignore a data mismatch if validation: false', done => {
        const writable = file.createWriteStream({validation: false});

        file.startResumableUpload_ = sandbox
          .stub()
          .callsFake((stream: duplexify.Duplexify) => {
            stream.setWritable(new PassThrough());
            stream.emit('metadata');

            stream.on('finish', () => {
              file.metadata = {md5Hash: 'bad-hash'};
            });
          });

        writable.write(data);
        writable.end();

        writable.on('error', done);
        writable.on('finish', done);
      });

      it('should delete the file if validation fails', done => {
        const writable = file.createWriteStream();

        file.startResumableUpload_ = sandbox
          .stub()
          .callsFake((stream: duplexify.Duplexify) => {
            stream.setWritable(new PassThrough());
            stream.emit('metadata');

            stream.on('finish', () => {
              file.metadata = {md5Hash: 'bad-hash'};
            });
          });

        sandbox.stub(file, 'delete').callsFake(() => {});

        writable.on('error', (err: RequestError) => {
          assert.equal(err.code, 'FILE_NO_UPLOAD');
          done();
        });

        writable.write(data);
        writable.end();
      });

      it('should emit an error if MD5 is requested but absent', done => {
        const writable = file.createWriteStream({validation: 'md5'});

        file.startResumableUpload_ = sandbox
          .stub()
          .callsFake((stream: duplexify.Duplexify) => {
            stream.setWritable(new PassThrough());
            stream.emit('metadata');

            stream.on('finish', () => {
              file.metadata = {crc32c: 'not-md5'};
            });
          });

        sandbox.stub(file, 'delete').callsFake(() => {});

        writable.write(data);
        writable.end();

        writable.on('error', (err: RequestError) => {
          assert.strictEqual(err.code, 'MD5_NOT_AVAILABLE');
          done();
        });
      });

      it('should emit a different error if delete fails', done => {
        const writable = file.createWriteStream();

        file.startResumableUpload_ = sandbox
          .stub()
          .callsFake((stream: duplexify.Duplexify) => {
            stream.setWritable(new PassThrough());
            stream.emit('metadata');

            stream.on('finish', () => {
              file.metadata = {md5Hash: 'bad-hash'};
            });
          });

        const deleteErrorMessage = 'Delete error message.';
        const deleteError = new Error(deleteErrorMessage);
        file.delete = async () => {
          throw deleteError;
        };

        writable.write(data);
        writable.end();

        writable.on('error', (err: RequestError) => {
          assert.strictEqual(err.code, 'FILE_NO_UPLOAD_DELETE');
          assert(err.message.indexOf(deleteErrorMessage) > -1);
          done();
        });
      });
    });
  });

  describe('download', () => {
    let fileReadStream: Readable;
    let originalSetEncryptionKey: typeof file.setEncryptionKey;

    beforeEach(() => {
      fileReadStream = new Readable();
      sandbox.stub(fileReadStream, '_read').callsFake(() => {});

      fileReadStream.on('end', () => {
        fileReadStream.emit('complete');
      });

      file.createReadStream = () => {
        return fileReadStream;
      };

      originalSetEncryptionKey = file.setEncryptionKey;
      file.setEncryptionKey = sandbox.stub();
    });

    afterEach(() => {
      file.setEncryptionKey = originalSetEncryptionKey;
    });

    it('should accept just a callback', () => {
      file.download(assert.ifError);
    });

    it('should accept an options object and callback', () => {
      file.download({}, assert.ifError);
    });

    it('should pass the provided options to createReadStream', done => {
      const readOptions = {start: 100, end: 200};

      sandbox.stub(file, 'createReadStream').callsFake(options => {
        assert.deepStrictEqual(options, readOptions);
        done();
        return fileReadStream;
      });

      file.download(readOptions, assert.ifError);
    });

    it('should call setEncryptionKey with the provided key and not pass it to createReadStream', done => {
      const encryptionKey = Buffer.from('encryption-key');
      const downloadOptions = {
        encryptionKey: encryptionKey,
        userProject: 'user-project-id',
      };

      file.createReadStream = (options: {}) => {
        assert.deepStrictEqual(options, {userProject: 'user-project-id'});
        return fileReadStream;
      };

      file.download(downloadOptions, err => {
        assert.ifError(err);
        // Verify that setEncryptionKey was called with the correct key
        assert.ok(
          (file.setEncryptionKey as sinon.SinonStub).calledWith(encryptionKey),
        );
        done();
      });

      fileReadStream.push('some data');
      fileReadStream.push(null);
    });

    it('should only execute callback once', done => {
      Object.assign(fileReadStream, {
        _read(this: Readable) {
          process.nextTick(() => {
            this.emit('error', new Error('Error.'));
            this.emit('error', new Error('Error.'));
          });
        },
      });

      file.download(() => {
        done();
      });
    });

    describe('into memory', () => {
      it('should buffer a file into memory if no destination', done => {
        const fileContents = 'abcdefghijklmnopqrstuvwxyz';

        Object.assign(fileReadStream, {
          _read(this: Readable) {
            this.push(fileContents);
            this.push(null);
          },
        });

        file.download((err, remoteFileContents) => {
          assert.ifError(err);

          assert.strictEqual(fileContents, remoteFileContents.toString());
          done();
        });
      });

      it('should execute callback with error', done => {
        const error = new Error('Error.');

        Object.assign(fileReadStream, {
          _read(this: Readable) {
            process.nextTick(() => {
              this.emit('error', error);
            });
          },
        });

        file.download(err => {
          assert.strictEqual(err, error);
          done();
        });
      });
    });

    describe('with destination', () => {
      const sandbox = createSandbox();

      afterEach(() => {
        sandbox.restore();
      });

      it('should write the file to a destination if provided', done => {
        tmp.setGracefulCleanup();
        tmp.file((err, tmpFilePath) => {
          assert.ifError(err);

          const fileContents = 'abcdefghijklmnopqrstuvwxyz';

          Object.assign(fileReadStream, {
            _read(this: Readable) {
              this.push(fileContents);
              this.push(null);
            },
          });

          file.download({destination: tmpFilePath}, err => {
            assert.ifError(err);

            fs.readFile(tmpFilePath, (err, tmpFileContents) => {
              assert.ifError(err);

              assert.strictEqual(fileContents, tmpFileContents.toString());
              done();
            });
          });
        });
      });

      it('should process the entire stream', done => {
        tmp.setGracefulCleanup();
        tmp.file(async (err, tmpFilePath) => {
          assert.ifError(err);

          const fileContents = 'abcdefghijklmnopqrstuvwxyz';

          fileReadStream.on('resume', () => {
            fileReadStream.emit('data', fileContents);
            fileReadStream.emit('data', fileContents);
            setImmediate(() => {
              fileReadStream.emit('end');
            });
          });

          file.download({destination: tmpFilePath}, err => {
            assert.ifError(err);
            fs.readFile(tmpFilePath, (err, tmpFileContents) => {
              assert.ifError(err);
              assert.strictEqual(
                fileContents + fileContents,
                tmpFileContents.toString(),
              );
              done();
            });
          });
        });
      });

      it('empty file should be processed correctly', done => {
        tmp.setGracefulCleanup();
        tmp.file(async (err, tmpFilePath) => {
          assert.ifError(err);

          fileReadStream.on('resume', () => {
            setImmediate(() => {
              fileReadStream.emit('end');
            });
          });

          file.download({destination: tmpFilePath}, err => {
            assert.ifError(err);
            fs.readFile(tmpFilePath, (err, tmpFileContents) => {
              assert.ifError(err);
              assert.strictEqual('', tmpFileContents.toString());
              done();
            });
          });
        });
      });

      it('file contents should remain unchanged if file nonexistent', done => {
        tmp.setGracefulCleanup();
        tmp.file(async (err, tmpFilePath) => {
          assert.ifError(err);

          const fileContents = 'file contents that should remain unchanged';
          fs.writeFileSync(tmpFilePath, fileContents, 'utf-8');

          const error = new Error('Error.');
          fileReadStream.on('resume', () => {
            setImmediate(() => {
              fileReadStream.emit('error', error);
            });
          });

          file.download({destination: tmpFilePath}, err => {
            assert.strictEqual(err, error);
            fs.readFile(tmpFilePath, (err, tmpFileContents) => {
              assert.ifError(err);
              assert.strictEqual(fileContents, tmpFileContents.toString());
              done();
            });
          });
        });
      });

      it('should execute callback with error', done => {
        tmp.setGracefulCleanup();
        tmp.file((err, tmpFilePath) => {
          assert.ifError(err);

          const error = new Error('Error.');

          Object.assign(fileReadStream, {
            _read(this: Readable) {
              this.emit('error', error);
            },
          });

          file.download({destination: tmpFilePath}, err => {
            assert.strictEqual(err, error);
            done();
          });
        });
      });

      it('should fail if provided destination directory does not exist', done => {
        tmp.setGracefulCleanup();
        tmp.dir(async (err, tmpDirPath) => {
          assert.ifError(err);

          const fileContents = 'nested-abcdefghijklmnopqrstuvwxyz';

          Object.assign(fileReadStream, {
            _read(this: Readable) {
              this.push(fileContents);
              this.push(null);
            },
          });

          const nestedPath = path.join(tmpDirPath, 'a', 'b', 'c', 'file.txt');

          file.download({destination: nestedPath}, err => {
            assert.ok(err);
            done();
          });
        });
      });
    });
  });

  describe('getExpirationDate', () => {
    it('should refresh metadata', done => {
      file.getMetadata = sandbox.stub().callsFake(() => {
        done();
      });

      file.getExpirationDate(assert.ifError);
    });

    it('should return error from getMetadata', done => {
      const error = new Error('Error.');
      const apiResponse = {};

      file.getMetadata = sandbox.stub().callsFake(callback => {
        callback(error, null, apiResponse);
      });

      file.getExpirationDate((err, expirationDate, apiResponse_) => {
        assert.strictEqual(err, error);
        assert.strictEqual(expirationDate, null);
        assert.strictEqual(apiResponse_, apiResponse);
        done();
      });
    });

    it('should return an error if there is no expiration time', done => {
      const apiResponse = {};

      file.getMetadata = sandbox.stub().callsFake(callback => {
        callback(null, {}, apiResponse);
      });

      file.getExpirationDate((err, expirationDate, apiResponse_) => {
        assert.strictEqual(
          err?.message,
          FileExceptionMessages.EXPIRATION_TIME_NA,
        );
        assert.strictEqual(expirationDate, null);
        assert.strictEqual(apiResponse_, apiResponse);
        done();
      });
    });

    it('should return the expiration time as a Date object', done => {
      const expirationTime = new Date();

      const apiResponse = {
        retentionExpirationTime: expirationTime.toJSON(),
      };

      file.getMetadata = sandbox.stub().callsFake(callback => {
        callback(null, apiResponse, apiResponse);
      });

      file.getExpirationDate((err, expirationDate, apiResponse_) => {
        assert.ifError(err);
        assert.deepStrictEqual(expirationDate, expirationTime);
        assert.strictEqual(apiResponse_, apiResponse);
        done();
      });
    });
  });

  describe('generateSignedPostPolicyV2', () => {
    let CONFIG: GenerateSignedPostPolicyV2Options;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let sandbox: any;
    let bucket: Bucket;
    let file: File;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let mockAuthClient: any;

    beforeEach(() => {
      sandbox = createSandbox();
      const storage = new Storage({projectId: PROJECT_ID});
      bucket = new Bucket(storage, 'bucket-name');
      file = new File(bucket, FILE_NAME);

      mockAuthClient = {sign: sandbox.stub().resolves('signature')};
      file.storage.storageTransport.authClient = mockAuthClient;

      CONFIG = {
        expires: Date.now() + 2000,
      };
    });

    afterEach(() => {
      sandbox.restore();
    });

    it('should create a signed policy', () => {
      file.storage.storageTransport.authClient.sign = (blobToSign: string) => {
        const policy = Buffer.from(blobToSign, 'base64').toString();
        assert.strictEqual(typeof JSON.parse(policy), 'object');
        return Promise.resolve('signature');
      };

      file.generateSignedPostPolicyV2(CONFIG, (err, signedPolicy) => {
        assert.ifError(err);
        assert.strictEqual(typeof signedPolicy?.string, 'string');
        assert.strictEqual(typeof signedPolicy?.base64, 'string');
        assert.strictEqual(typeof signedPolicy?.signature, 'string');
      });
    });

    it('should not modify the configuration object', done => {
      const originalConfig = Object.assign({}, CONFIG);

      file.generateSignedPostPolicyV2(CONFIG, err => {
        assert.ifError(err);
        assert.deepStrictEqual(CONFIG, originalConfig);
        done();
      });
    });

    it('should return an error if signBlob errors', done => {
      const error = new Error('Error.');

      file.storage.storageTransport.authClient.sign = () => {
        return Promise.reject(error);
      };

      file.generateSignedPostPolicyV2(CONFIG, err => {
        assert.strictEqual(err?.name, 'SigningError');
        assert.strictEqual(err?.message, error.message);
        done();
      });
    });

    it('should return an error for credentials of another universe domain', done => {
      const authClient = new GoogleAuth({
        credentials: OTHER_UNIVERSE_CREDENTIALS,
      });
      const sign = sandbox.stub(authClient, 'sign').resolves('signature');
      file.storage.storageTransport.authClient = authClient;

      file.generateSignedPostPolicyV2(CONFIG, err => {
        assert.strictEqual(err?.name, 'SigningError');
        assert.match(err!.message, MISMATCH);
        assert.strictEqual(sign.called, false);
        done();
      });
    });

    it('should sign with the IAM endpoint of the configured universe domain', async () => {
      const universeDomain = OTHER_UNIVERSE_CREDENTIALS.universe_domain;
      const storage = new Storage({
        projectId: PROJECT_ID,
        credentials: OTHER_UNIVERSE_CREDENTIALS,
        universeDomain,
      });
      const sign = sandbox
        .stub(storage.storageTransport.authClient, 'sign')
        .resolves('signature');
      const otherFile = new File(new Bucket(storage, 'bucket-name'), FILE_NAME);

      await otherFile.generateSignedPostPolicyV2(CONFIG);

      assert.strictEqual(
        sign.firstCall.args[1],
        `https://iamcredentials.${universeDomain}/v1/projects/-/serviceAccounts/`,
      );
    });

    it('should add key equality condition', done => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      file.generateSignedPostPolicyV2(CONFIG, (err, signedPolicy: any) => {
        const conditionString = '["eq","$key","' + file.name + '"]';
        assert.ifError(err);
        assert(signedPolicy.string.indexOf(conditionString) > -1);
        done();
      });
    });

    it('should add ACL condition', done => {
      file.generateSignedPostPolicyV2(
        {
          expires: Date.now() + 2000,
          acl: '<acl>',
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (err, signedPolicy: any) => {
          const conditionString = '{"acl":"<acl>"}';
          assert.ifError(err);
          assert(signedPolicy.string.indexOf(conditionString) > -1);
          done();
        },
      );
    });

    it('should add success redirect', done => {
      const redirectUrl = 'http://redirect';

      file.generateSignedPostPolicyV2(
        {
          expires: Date.now() + 2000,
          successRedirect: redirectUrl,
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (err, signedPolicy: any) => {
          assert.ifError(err);

          const policy = JSON.parse(signedPolicy.string);

          assert(
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            policy.conditions.some((condition: any) => {
              return condition.success_action_redirect === redirectUrl;
            }),
          );

          done();
        },
      );
    });

    it('should add success status', done => {
      const successStatus = '200';

      file.generateSignedPostPolicyV2(
        {
          expires: Date.now() + 2000,
          successStatus,
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (err, signedPolicy: any) => {
          assert.ifError(err);

          const policy = JSON.parse(signedPolicy.string);

          assert(
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            policy.conditions.some((condition: any) => {
              return condition.success_action_status === successStatus;
            }),
          );

          done();
        },
      );
    });

    describe('expires', () => {
      it('should accept Date objects', done => {
        const expires = new Date(Date.now() + 1000 * 60);

        file.generateSignedPostPolicyV2(
          {
            expires,
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (err, policy: any) => {
            assert.ifError(err);
            const expires_ = JSON.parse(policy.string).expiration;
            assert.strictEqual(expires_, expires.toISOString());
            done();
          },
        );
      });

      it('should accept numbers', done => {
        const expires = Date.now() + 1000 * 60;

        file.generateSignedPostPolicyV2(
          {
            expires,
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (err, policy: any) => {
            assert.ifError(err);
            const expires_ = JSON.parse(policy.string).expiration;
            assert.strictEqual(expires_, new Date(expires).toISOString());
            done();
          },
        );
      });

      it('should accept strings', done => {
        const expires = '12-12-2099';

        file.generateSignedPostPolicyV2(
          {
            expires,
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (err, policy: any) => {
            assert.ifError(err);
            const expires_ = JSON.parse(policy.string).expiration;
            assert.strictEqual(expires_, new Date(expires).toISOString());
            done();
          },
        );
      });

      it('should throw if a date is invalid', () => {
        const expires = new Date('31-12-2019');

        assert.throws(() => {
          (file.generateSignedPostPolicyV2(
            {
              expires,
            },
            () => {},
          ),
            ExceptionMessages.EXPIRATION_DATE_INVALID);
        });
      });

      it('should throw if a date from the past is given', () => {
        const expires = Date.now() - 5;

        assert.throws(() => {
          (file.generateSignedPostPolicyV2(
            {
              expires,
            },
            () => {},
          ),
            ExceptionMessages.EXPIRATION_DATE_PAST);
        });
      });
    });

    describe('equality conditions', () => {
      it('should add equality conditions (array of arrays)', done => {
        file.generateSignedPostPolicyV2(
          {
            expires: Date.now() + 2000,
            equals: [['$<field>', '<value>']],
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (err, signedPolicy: any) => {
            const conditionString = '["eq","$<field>","<value>"]';
            assert.ifError(err);
            assert(signedPolicy.string.indexOf(conditionString) > -1);
            done();
          },
        );
      });

      it('should add equality condition (array)', done => {
        file.generateSignedPostPolicyV2(
          {
            expires: Date.now() + 2000,
            equals: ['$<field>', '<value>'],
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (err, signedPolicy: any) => {
            const conditionString = '["eq","$<field>","<value>"]';
            assert.ifError(err);
            assert(signedPolicy.string.indexOf(conditionString) > -1);
            done();
          },
        );
      });

      it('should throw if equal condition is not an array', () => {
        assert.throws(() => {
          (file.generateSignedPostPolicyV2(
            {
              expires: Date.now() + 2000,
              equals: [],
            },
            () => {},
          ),
            FileExceptionMessages.EQUALS_CONDITION_TWO_ELEMENTS);
        });
      });

      it('should throw if equal condition length is not 2', () => {
        assert.throws(() => {
          (file.generateSignedPostPolicyV2(
            {
              expires: Date.now() + 2000,
              equals: [['1', '2', '3']],
            },
            () => {},
          ),
            FileExceptionMessages.EQUALS_CONDITION_TWO_ELEMENTS);
        });
      });
    });

    describe('prefix conditions', () => {
      it('should add prefix conditions (array of arrays)', done => {
        file.generateSignedPostPolicyV2(
          {
            expires: Date.now() + 2000,
            startsWith: [['$<field>', '<value>']],
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (err, signedPolicy: any) => {
            const conditionString = '["starts-with","$<field>","<value>"]';
            assert.ifError(err);
            assert(signedPolicy.string.indexOf(conditionString) > -1);
            done();
          },
        );
      });

      it('should add prefix condition (array)', done => {
        file.generateSignedPostPolicyV2(
          {
            expires: Date.now() + 2000,
            startsWith: ['$<field>', '<value>'],
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (err, signedPolicy: any) => {
            const conditionString = '["starts-with","$<field>","<value>"]';
            assert.ifError(err);
            assert(signedPolicy.string.indexOf(conditionString) > -1);
            done();
          },
        );
      });

      it('should throw if prefix condition is not an array', () => {
        assert.throws(() => {
          void (file.generateSignedPostPolicyV2(
            {
              expires: Date.now() + 2000,
              startsWith: [[]],
            },
            () => {},
          ),
          FileExceptionMessages.STARTS_WITH_TWO_ELEMENTS);
        });
      });

      it('should throw if prefix condition length is not 2', () => {
        assert.throws(() => {
          (file.generateSignedPostPolicyV2(
            {
              expires: Date.now() + 2000,
              startsWith: [['1', '2', '3']],
            },
            () => {},
          ),
            FileExceptionMessages.STARTS_WITH_TWO_ELEMENTS);
        });
      });
    });

    describe('content length', () => {
      it('should add content length condition', done => {
        file.generateSignedPostPolicyV2(
          {
            expires: Date.now() + 2000,
            contentLengthRange: {min: 0, max: 1},
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (err, signedPolicy: any) => {
            const conditionString = '["content-length-range",0,1]';
            assert.ifError(err);
            assert(signedPolicy.string.indexOf(conditionString) > -1);
            done();
          },
        );
      });

      it('should throw if content length has no min', () => {
        assert.throws(() => {
          (file.generateSignedPostPolicyV2(
            {
              expires: Date.now() + 2000,
              contentLengthRange: {max: 1},
            },
            () => {},
          ),
            FileExceptionMessages.CONTENT_LENGTH_RANGE_MIN_MAX);
        });
      });

      it('should throw if content length has no max', () => {
        assert.throws(() => {
          (file.generateSignedPostPolicyV2(
            {
              expires: Date.now() + 2000,
              contentLengthRange: {min: 0},
            },
            () => {},
          ),
            FileExceptionMessages.CONTENT_LENGTH_RANGE_MIN_MAX);
        });
      });
    });
  });

  describe('generateSignedPostPolicyV4', () => {
    let CONFIG: GenerateSignedPostPolicyV4Options;

    const NOW = new Date('2020-01-01');
    const CLIENT_EMAIL = 'test@domain.com';
    const SIGNATURE = 'signature';

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let BUCKET: any;

    beforeEach(() => {
      sandbox.useFakeTimers(NOW);
      CONFIG = {
        expires: NOW.valueOf() + 2000,
      };

      BUCKET = {
        name: BUCKET,
        storage: {
          storageTransport: {
            authClient: {
              sign: sandbox.stub().resolves(SIGNATURE),
              getCredentials: sandbox
                .stub()
                .resolves({client_email: CLIENT_EMAIL}),
            },
          },
        },
      };
    });

    const fieldsToConditions = (fields: object) =>
      Object.entries(fields).map(([k, v]) => ({[k]: v}));

    it('should create a signed policy', () => {
      CONFIG.fields = {
        'x-goog-meta-foo': 'bar',
      };

      const requiredFields = {
        key: file.name,
        'x-goog-date': '20200101T000000Z',
        'x-goog-credential': `${CLIENT_EMAIL}/20200101/auto/storage/goog4_request`,
        'x-goog-algorithm': 'GOOG4-RSA-SHA256',
      };

      const policy = {
        conditions: [
          ...fieldsToConditions(CONFIG.fields),
          {bucket: BUCKET.name},
          ...fieldsToConditions(requiredFields),
        ],
        expiration: formatAsUTCISO(new Date(CONFIG.expires), true, '-', ':'),
      };

      const policyString = JSON.stringify(policy);
      const EXPECTED_POLICY = Buffer.from(policyString).toString('base64');
      const EXPECTED_SIGNATURE = Buffer.from(SIGNATURE, 'base64').toString(
        'hex',
      );
      const EXPECTED_FIELDS = {
        ...CONFIG.fields,
        ...requiredFields,
        'x-goog-signature': EXPECTED_SIGNATURE,
        policy: EXPECTED_POLICY,
      };

      //   eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-floating-promises
      file.generateSignedPostPolicyV4(CONFIG, (err, res) => {
        assert.ifError(err);
        assert(res?.url, `${STORAGE_POST_POLICY_BASE_URL}/${BUCKET.name}`);

        assert.deepStrictEqual(res?.fields, EXPECTED_FIELDS);

        const signStub = BUCKET.storage.storageTransport.authClient.sign;
        assert.deepStrictEqual(
          Buffer.from(signStub.getCall(0).args[0], 'base64').toString(),
          policyString,
        );
      });
    });

    it('should not modify the configuration object', () => {
      const originalConfig = Object.assign({}, CONFIG);

      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      file.generateSignedPostPolicyV4(CONFIG, err => {
        assert.ifError(err);
        assert.deepStrictEqual(CONFIG, originalConfig);
      });
    });

    it('should return an error if signBlob errors', () => {
      const error = new Error('Error.');

      BUCKET.storage.storageTransport.authClient.sign.rejects(error);

      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      file.generateSignedPostPolicyV4(CONFIG, err => {
        assert.strictEqual(err?.name, 'SigningError');
        assert.strictEqual(err?.message, error.message);
      });
    });

    it('should return an error for credentials of another universe domain', async () => {
      const storage = new Storage({
        projectId: PROJECT_ID,
        credentials: OTHER_UNIVERSE_CREDENTIALS,
      });
      const otherFile = new File(new Bucket(storage, 'bucket-name'), FILE_NAME);

      await assert.rejects(
        otherFile.generateSignedPostPolicyV4(CONFIG),
        MISMATCH,
      );
    });

    it('should sign with the IAM endpoint of the configured universe domain', async () => {
      const universeDomain = OTHER_UNIVERSE_CREDENTIALS.universe_domain;
      const storage = new Storage({
        projectId: PROJECT_ID,
        credentials: OTHER_UNIVERSE_CREDENTIALS,
        universeDomain,
      });
      const sign = sandbox
        .stub(storage.storageTransport.authClient, 'sign')
        .resolves('signature');
      const otherFile = new File(new Bucket(storage, 'bucket-name'), FILE_NAME);

      await otherFile.generateSignedPostPolicyV4(CONFIG);

      assert.strictEqual(
        sign.firstCall.args[1],
        `https://iamcredentials.${universeDomain}/v1/projects/-/serviceAccounts/`,
      );
    });

    it('should add key condition', () => {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      file.generateSignedPostPolicyV4(CONFIG, (err, res) => {
        assert.ifError(err);

        assert.strictEqual(res?.fields['key'], file.name);
        const EXPECTED_POLICY_ELEMENT = `{"key":"${file.name}"}`;
        assert(
          Buffer.from(res?.fields.policy, 'base64')
            .toString('utf-8')
            .includes(EXPECTED_POLICY_ELEMENT),
        );
      });
    });

    it('should include fields in conditions', () => {
      CONFIG = {
        fields: {
          'x-goog-meta-foo': 'bar',
        },
        ...CONFIG,
      };

      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      file.generateSignedPostPolicyV4(CONFIG, (err, res) => {
        assert.ifError(err);

        const expectedConditionString = JSON.stringify(CONFIG.fields);
        assert.strictEqual(res?.fields['x-goog-meta-foo'], 'bar');
        const decodedPolicy = Buffer.from(res.fields.policy, 'base64').toString(
          'utf-8',
        );
        assert(decodedPolicy.includes(expectedConditionString));
      });
    });

    it('should encode special characters in policy', () => {
      CONFIG = {
        fields: {
          'x-goog-meta-foo': 'bår',
        },
        ...CONFIG,
      };

      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      file.generateSignedPostPolicyV4(CONFIG, (err, res) => {
        assert.ifError(err);

        assert.strictEqual(res?.fields['x-goog-meta-foo'], 'bår');
        const decodedPolicy = Buffer.from(res.fields.policy, 'base64').toString(
          'utf-8',
        );
        assert(decodedPolicy.includes('"x-goog-meta-foo":"b\\u00e5r"'));
      });
    });

    it('should not include fields with x-ignore- prefix in conditions', () => {
      CONFIG = {
        fields: {
          'x-ignore-foo': 'bar',
        },
        ...CONFIG,
      };

      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      file.generateSignedPostPolicyV4(CONFIG, (err, res) => {
        assert.ifError(err);

        const expectedConditionString = JSON.stringify(CONFIG.fields);
        assert.strictEqual(res?.fields['x-ignore-foo'], 'bar');
        const decodedPolicy = Buffer.from(res.fields.policy, 'base64').toString(
          'utf-8',
        );
        assert(!decodedPolicy.includes(expectedConditionString));

        const signStub = BUCKET.storage.storageTransport.authClient.sign;
        assert(!signStub.getCall(0).args[0].includes('x-ignore-foo'));
      });
    });

    it('should accept conditions', () => {
      CONFIG = {
        conditions: [['starts-with', '$key', 'prefix-']],
        ...CONFIG,
      };

      // eslint-disable-next-line @typescript-eslint/no-floating-promises, @typescript-eslint/no-explicit-any
      file.generateSignedPostPolicyV4(CONFIG, (err, res: any) => {
        assert.ifError(err);

        const expectedConditionString = JSON.stringify(CONFIG.conditions);
        const decodedPolicy = Buffer.from(res.fields.policy, 'base64').toString(
          'utf-8',
        );
        assert(decodedPolicy.includes(expectedConditionString));

        const signStub = BUCKET.storage.storageTransport.authClient.sign;
        assert(!signStub.getCall(0).args[0].includes(expectedConditionString));
      });
    });

    it('should output url with cname', () => {
      CONFIG.bucketBoundHostname = 'http://domain.tld';

      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      file.generateSignedPostPolicyV4(CONFIG, (err, res) => {
        assert.ifError(err);
        assert(res?.url, CONFIG.bucketBoundHostname);
      });
    });

    it('should output a virtualHostedStyle url', () => {
      CONFIG.virtualHostedStyle = true;

      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      file.generateSignedPostPolicyV4(CONFIG, (err, res) => {
        assert.ifError(err);
        assert(res?.url, `https://${BUCKET.name}.storage.googleapis.com/`);
      });
    });

    it('should prefer a customEndpoint > virtualHostedStyle, cname', () => {
      let STORAGE: Storage;
      // eslint-disable-next-line prefer-const
      STORAGE = new Storage({projectId: PROJECT_ID});
      const customEndpoint = 'https://my-custom-endpoint.com';

      STORAGE.apiEndpoint = customEndpoint;
      STORAGE.customEndpoint = true;

      CONFIG.virtualHostedStyle = true;
      CONFIG.bucketBoundHostname = 'http://domain.tld';

      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      file.generateSignedPostPolicyV4(CONFIG, (err, res) => {
        assert.ifError(err);
        assert(res?.url, `https://${BUCKET.name}.storage.googleapis.com/`);
      });
    });

    describe('expires', () => {
      it('should accept Date objects', () => {
        const expires = new Date(Date.now() + 1000 * 60);

        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        file.generateSignedPostPolicyV4(
          {
            expires,
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (err, response: any) => {
            assert.ifError(err);
            const policy = JSON.parse(
              Buffer.from(response.fields.policy, 'base64').toString(),
            );
            assert.strictEqual(
              policy.expiration,
              formatAsUTCISO(expires, true, '-', ':'),
            );
          },
        );
      });

      it('should accept numbers', () => {
        const expires = Date.now() + 1000 * 60;

        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        file.generateSignedPostPolicyV4(
          {
            expires,
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (err, response: any) => {
            assert.ifError(err);
            const policy = JSON.parse(
              Buffer.from(response.fields.policy, 'base64').toString(),
            );
            assert.strictEqual(
              policy.expiration,
              formatAsUTCISO(new Date(expires), true, '-', ':'),
            );
          },
        );
      });

      it('should accept strings', () => {
        const expires = formatAsUTCISO(
          new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
          false,
          '-',
        );

        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        file.generateSignedPostPolicyV4(
          {
            expires,
          },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (err, response: any) => {
            assert.ifError(err);
            const policy = JSON.parse(
              Buffer.from(response.fields.policy, 'base64').toString(),
            );
            assert.strictEqual(
              policy.expiration,
              formatAsUTCISO(new Date(expires), true, '-', ':'),
            );
          },
        );
      });

      it('should throw if a date is invalid', () => {
        const expires = new Date('31-12-2019');

        assert.throws(() => {
          (file.generateSignedPostPolicyV4(
            {
              expires,
            },
            () => {},
          ),
            ExceptionMessages.EXPIRATION_DATE_INVALID);
        });
      });

      it('should throw if a date from the past is given', () => {
        const expires = Date.now() - 5;

        assert.throws(() => {
          (file.generateSignedPostPolicyV4(
            {
              expires,
            },
            () => {},
          ),
            ExceptionMessages.EXPIRATION_DATE_PAST);
        });
      });

      it('should throw if a date beyond 7 days is given', () => {
        const expires = Date.now() + 7.1 * 24 * 60 * 60 * 1000;

        assert.throws(() => {
          (file.generateSignedPostPolicyV4(
            {
              expires,
            },
            () => {},
          ),
            {
              message: 'Max allowed expiration is seven days (604800 seconds).',
            });
        });
      });
    });
  });

  describe('getSignedUrl', () => {
    const EXPECTED_SIGNED_URL = 'signed-url';
    const CNAME = 'https://www.example.com';
    const fakeSigner = {
      URLSigner: () => {},
    };

    let sandbox: sinon.SinonSandbox;
    let signer: {getSignedUrl: Function};
    let signerGetSignedUrlStub: sinon.SinonStub;
    let urlSignerStub: sinon.SinonStub;
    let SIGNED_URL_CONFIG: GetSignedUrlConfig;

    beforeEach(() => {
      sandbox = createSandbox();

      signerGetSignedUrlStub = sandbox.stub().resolves(EXPECTED_SIGNED_URL);

      signer = {
        getSignedUrl: signerGetSignedUrlStub,
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      urlSignerStub = (sandbox.stub as any)(fakeSigner, 'URLSigner').returns(
        signer,
      );

      SIGNED_URL_CONFIG = {
        version: 'v4',
        expires: new Date().valueOf() + 2000,
        action: 'read',
        cname: CNAME,
      };
    });

    afterEach(() => sandbox.restore());

    it('should construct a URLSigner and call getSignedUrl', () => {
      const accessibleAtDate = new Date();
      const config = {
        contentMd5: 'md5-hash',
        contentType: 'application/json',
        accessibleAt: accessibleAtDate,
        virtualHostedStyle: true,
        ...SIGNED_URL_CONFIG,
      };
      // assert signer is lazily-initialized.
      assert.strictEqual(file.signer, undefined);
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      file.getSignedUrl(config, (err: Error | null, signedUrl) => {
        assert.ifError(err);
        assert.strictEqual(file.signer, signer);
        assert.strictEqual(signedUrl, EXPECTED_SIGNED_URL);

        const ctorArgs = urlSignerStub.getCall(0).args;
        assert.strictEqual(
          ctorArgs[0],
          file.storage.storageTransport.authClient,
        );
        assert.strictEqual(ctorArgs[1], file.bucket);
        assert.strictEqual(ctorArgs[2], file);

        const getSignedUrlArgs = signerGetSignedUrlStub.getCall(0).args;
        assert.deepStrictEqual(getSignedUrlArgs[0], {
          method: 'GET',
          version: 'v4',
          expires: config.expires,
          accessibleAt: accessibleAtDate,
          extensionHeaders: {},
          host: undefined,
          queryParams: {},
          contentMd5: config.contentMd5,
          contentType: config.contentType,
          cname: CNAME,
          virtualHostedStyle: true,
          signingEndpoint: undefined,
        });
      });
    });

    it('should pass signingEndpoint to URLSigner', () => {
      const signingEndpoint = 'https://my-endpoint.com';
      const config = {
        ...SIGNED_URL_CONFIG,
        signingEndpoint,
      };

      file.getSignedUrl(config, (err: Error | null) => {
        assert.ifError(err);
        const getSignedUrlArgs = signerGetSignedUrlStub.getCall(0).args;
        assert.strictEqual(
          getSignedUrlArgs[0]['signingEndpoint'],
          signingEndpoint,
        );
      });
    });

    it('should add "x-goog-resumable: start" header if action is resumable', () => {
      SIGNED_URL_CONFIG.action = 'resumable';
      SIGNED_URL_CONFIG.extensionHeaders = {
        'another-header': 'value',
      };

      file.getSignedUrl(SIGNED_URL_CONFIG, (err: Error | null) => {
        assert.ifError(err);
        const getSignedUrlArgs = signerGetSignedUrlStub.getCall(0).args;
        assert.strictEqual(getSignedUrlArgs[0]['method'], 'POST');
        assert.deepStrictEqual(getSignedUrlArgs[0]['extensionHeaders'], {
          'another-header': 'value',
          'x-goog-resumable': 'start',
        });
      });
    });

    it('should add response-content-type query parameter', () => {
      SIGNED_URL_CONFIG.responseType = 'application/json';
      file.getSignedUrl(SIGNED_URL_CONFIG, (err: Error | null) => {
        assert.ifError(err);
        const getSignedUrlArgs = signerGetSignedUrlStub.getCall(0).args;
        assert.deepStrictEqual(getSignedUrlArgs[0]['queryParams'], {
          'response-content-type': 'application/json',
        });
      });
    });

    it('should respect promptSaveAs argument', () => {
      const filename = 'fname.txt';
      SIGNED_URL_CONFIG.promptSaveAs = filename;
      file.getSignedUrl(SIGNED_URL_CONFIG, (err: Error | null) => {
        assert.ifError(err);
        const getSignedUrlArgs = signerGetSignedUrlStub.getCall(0).args;
        assert.deepStrictEqual(getSignedUrlArgs[0]['queryParams'], {
          'response-content-disposition':
            'attachment; filename="' + filename + '"',
        });
      });
    });

    it('should add response-content-disposition query parameter', () => {
      const disposition = 'attachment; filename="fname.ext"';
      SIGNED_URL_CONFIG.responseDisposition = disposition;
      file.getSignedUrl(SIGNED_URL_CONFIG, (err: Error | null) => {
        assert.ifError(err);
        const getSignedUrlArgs = signerGetSignedUrlStub.getCall(0).args;
        assert.deepStrictEqual(getSignedUrlArgs[0]['queryParams'], {
          'response-content-disposition': disposition,
        });
      });
    });

    it('should ignore promptSaveAs if set', () => {
      const saveAs = 'fname2.ext';
      const disposition = 'attachment; filename="fname.ext"';
      SIGNED_URL_CONFIG.promptSaveAs = saveAs;
      SIGNED_URL_CONFIG.responseDisposition = disposition;

      file.getSignedUrl(SIGNED_URL_CONFIG, (err: Error | null) => {
        assert.ifError(err);
        const getSignedUrlArgs = signerGetSignedUrlStub.getCall(0).args;
        assert.deepStrictEqual(getSignedUrlArgs[0]['queryParams'], {
          'response-content-disposition': disposition,
        });
      });
    });

    it('should add generation to query parameter', () => {
      file.generation = 246680131;

      file.getSignedUrl(SIGNED_URL_CONFIG, (err: Error | null) => {
        assert.ifError(err);
        const getSignedUrlArgs = signerGetSignedUrlStub.getCall(0).args;
        assert.deepStrictEqual(getSignedUrlArgs[0]['queryParams'], {
          generation: file.generation,
        });
      });
    });
  });

  describe('makePrivate', () => {
    it('should execute callback with API response', done => {
      const apiResponse = {};

      sandbox
        .stub(file, 'setMetadata')
        .callsFake((metadata, optionsOrCallback, cb) => {
          process.nextTick(() => cb(null, apiResponse));
        });

      file.makePrivate((err, apiResponse_) => {
        assert.ifError(err);
        assert.strictEqual(apiResponse_, apiResponse);

        done();
      });
    });

    it('should make the file private to project by default', done => {
      sandbox.stub(file, 'setMetadata').callsFake((metadata: {}, query: {}) => {
        assert.deepStrictEqual(metadata, {acl: null});
        assert.deepStrictEqual(query, {predefinedAcl: 'projectPrivate'});
        done();
      });

      file.makePrivate(() => {});
    });

    it('should make the file private to user if strict = true', done => {
      sandbox.stub(file, 'setMetadata').callsFake((metadata: {}, query: {}) => {
        assert.deepStrictEqual(query, {predefinedAcl: 'private'});
        done();
      });

      file.makePrivate({strict: true}, () => {});
    });

    it('should accept metadata', done => {
      const options = {
        metadata: {a: 'b', c: 'd'},
      };
      sandbox.stub(file, 'setMetadata').callsFake((metadata: {}) => {
        assert.deepStrictEqual(metadata, {
          acl: null,
          ...options.metadata,
        });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        assert.strictEqual(typeof (options.metadata as any).acl, 'undefined');
        done();
      });
      file.makePrivate(options, assert.ifError);
    });

    it('should accept userProject', done => {
      const options = {
        userProject: 'user-project-id',
      };

      sandbox
        .stub(file, 'setMetadata')
        .callsFake((metadata: {}, query: SetFileMetadataOptions) => {
          assert.strictEqual(query.userProject, options.userProject);
          done();
        });

      file.makePrivate(options, assert.ifError);
    });
  });

  describe('makePublic', () => {
    it('should execute callback', done => {
      sandbox
        .stub(file.acl, 'add')
        .callsFake((options: {}, callback: Function) => {
          callback();
        });

      file.makePublic(done);
    });

    it('should make the file public', done => {
      sandbox.stub(file.acl, 'add').callsFake((options: {}) => {
        assert.deepStrictEqual(options, {entity: 'allUsers', role: 'READER'});
        done();
      });

      file.makePublic(() => {});
    });
  });

  describe('publicUrl', () => {
    it('should return the public URL', done => {
      const NAME = 'file-name';
      const file = new File(BUCKET, NAME);
      assert.strictEqual(
        file.publicUrl(),
        `https://storage.googleapis.com/bucket-name/${encodeURIComponent(NAME)}`,
      );
      done();
    });

    it('with slash in the name', done => {
      const NAME = 'parent/child';
      const file = new File(BUCKET, NAME);
      assert.strictEqual(
        file.publicUrl(),
        `https://storage.googleapis.com/bucket-name/${encodeURIComponent(NAME)}`,
      );
      done();
    });

    it('with tilde in the name', done => {
      const NAME = 'foo~bar';
      const file = new File(BUCKET, NAME);
      assert.strictEqual(
        file.publicUrl(),
        `https://storage.googleapis.com/bucket-name/${encodeURIComponent(NAME)}`,
      );
      done();
    });

    it('with non ascii in the name', done => {
      const NAME = '\u2603';
      const file = new File(BUCKET, NAME);
      assert.strictEqual(
        file.publicUrl(),
        `https://storage.googleapis.com/bucket-name/${encodeURIComponent(NAME)}`,
      );
      done();
    });

    it('with an ampersand in the name', done => {
      const NAME = '&foo';
      const file = new File(BUCKET, NAME);
      assert.strictEqual(
        file.publicUrl(),
        `https://storage.googleapis.com/bucket-name/${encodeURIComponent(NAME)}`,
      );
      done();
    });
  });

  describe('isPublic', () => {
    let gaxiosStub: sinon.SinonStub;

    beforeEach(() => {
      gaxiosStub = sandbox.stub(Gaxios.prototype, 'request');
    });

    it('should execute callback with `true` in response', done => {
      gaxiosStub.resolves({data: {}});

      file.isPublic((err, resp) => {
        assert.ifError(err);
        assert.strictEqual(resp, true);
        done();
      });
    });

    it('should execute callback with `false` in response on 403', done => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const error = new GaxiosError('Permission Denied.', {} as any);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      error.response = {status: 403} as any;
      gaxiosStub.rejects(error);
      file.isPublic((err, resp) => {
        assert.ifError(err);
        assert.strictEqual(resp, false);
        done();
      });
    });

    it('should propagate non-403/401 errors to user', done => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const error = new GaxiosError('404 Not Found.', {} as any);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      error.response = {status: 404} as any;
      gaxiosStub.rejects(error);

      file.isPublic(err => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        assert.strictEqual((err as any).response.status, 404);
        done();
      });
    });

    it('should correctly format URL and method in the request', done => {
      gaxiosStub.resolves({data: {}});
      // const expectedUrl = `https://${file.storage.apiEndpoint}/storage/v1/b/${BUCKET.name}/o/${encodeURIComponent(file.name)}`;
      const baseUrl = file.storage.apiEndpoint.startsWith('http')
        ? file.storage.apiEndpoint
        : `https://${file.storage.apiEndpoint}`;

      const expectedUrl = `${baseUrl}/storage/v1/b/${BUCKET.name}/o/${encodeURIComponent(file.name)}`;

      file.isPublic(err => {
        assert.ifError(err);
        const callArgs = gaxiosStub.getCall(0).args[0];
        assert.strictEqual(callArgs.method, 'GET');
        assert.strictEqual(callArgs.url, expectedUrl);
        done();
      });
    });

    it('should reject credentials of another universe domain', async () => {
      gaxiosStub.resolves({data: {}});
      const storage = new Storage({
        projectId: PROJECT_ID,
        credentials: OTHER_UNIVERSE_CREDENTIALS,
      });
      const otherFile = new File(new Bucket(storage, 'bucket-name'), FILE_NAME);

      await assert.rejects(otherFile.isPublic(), (err: Error) => {
        assert.strictEqual(
          err.message,
          `The configured universe domain (googleapis.com) does not match the universe domain found in the credentials (${OTHER_UNIVERSE_CREDENTIALS.universe_domain}). ` +
            "If you haven't configured the universe domain explicitly, googleapis.com is the default.",
        );
        return true;
      });
      assert.strictEqual(gaxiosStub.called, false);
    });

    it('should emit the standard mismatch error when only apiEndpoint is set with useAuthWithCustomEndpoint', async () => {
      gaxiosStub.resolves({data: {}});
      const storage = new Storage({
        projectId: PROJECT_ID,
        apiEndpoint: `https://storage.${OTHER_UNIVERSE_CREDENTIALS.universe_domain}`,
        useAuthWithCustomEndpoint: true,
        credentials: OTHER_UNIVERSE_CREDENTIALS,
      });
      const otherFile = new File(new Bucket(storage, 'bucket-name'), FILE_NAME);

      await assert.rejects(otherFile.isPublic(), (err: Error) => {
        assert.strictEqual(
          err.message,
          `The configured universe domain (googleapis.com) does not match the universe domain found in the credentials (${OTHER_UNIVERSE_CREDENTIALS.universe_domain}). ` +
            "If you haven't configured the universe domain explicitly, googleapis.com is the default.",
        );
        return true;
      });
      assert.strictEqual(gaxiosStub.called, false);
    });

    it('should skip universe domain validation on an unauthenticated custom endpoint', async () => {
      gaxiosStub.resolves({data: {}});
      const storage = new Storage({
        projectId: PROJECT_ID,
        apiEndpoint: 'http://localhost:4443',
        credentials: OTHER_UNIVERSE_CREDENTIALS,
      });
      const getClientSpy = sandbox.spy(
        storage.storageTransport.authClient,
        'getClient',
      );
      const otherFile = new File(new Bucket(storage, 'bucket-name'), FILE_NAME);

      const [isPublic] = await otherFile.isPublic();

      assert.strictEqual(isPublic, true);
      assert.strictEqual(getClientSpy.called, false);
      assert.strictEqual(gaxiosStub.calledOnce, true);
    });

    it('should send the request when no credentials are found', async () => {
      gaxiosStub.resolves({data: {}});
      const storage = new Storage({projectId: PROJECT_ID});
      sandbox
        .stub(storage.storageTransport.authClient, 'getClient')
        .rejects(new Error('Could not load the default credentials.'));
      const otherFile = new File(new Bucket(storage, 'bucket-name'), FILE_NAME);

      const [isPublic] = await otherFile.isPublic();

      assert.strictEqual(isPublic, true);
      assert.strictEqual(gaxiosStub.calledOnce, true);
    });

    it('should configure bounded ms-scaled retryConfig and respect autoRetry', async () => {
      gaxiosStub.resolves({data: {}});
      const originalRetryOptions = {...file.storage.retryOptions};
      file.storage.retryOptions.maxRetries = 2;
      file.storage.retryOptions.maxRetryDelay = 64;
      file.storage.retryOptions.totalTimeout = 600;
      file.storage.retryOptions.autoRetry = true;

      try {
        await file.isPublic();
        const {retryConfig} = gaxiosStub.getCall(0).args[0];
        assert.strictEqual(retryConfig.retry, 2);
        assert.strictEqual(retryConfig.noResponseRetries, 2);
        assert.strictEqual(retryConfig.maxRetryDelay, 64_000);
        assert.strictEqual(retryConfig.totalTimeout, 600_000);

        const err503AtLimit = {
          response: {status: 503},
          config: {
            method: 'GET',
            url: 'https://storage.googleapis.com/storage/v1/b/b/o/o',
            retryConfig: {
              retry: 2,
              currentRetryAttempt: 2,
              timeOfFirstRequest: Date.now(),
            },
          },
        } as unknown as GaxiosError;
        assert.strictEqual(retryConfig.shouldRetry(err503AtLimit), false);

        file.storage.retryOptions.autoRetry = false;
        await file.isPublic();
        const {retryConfig: disabledConfig} = gaxiosStub.getCall(1).args[0];
        assert.strictEqual(disabledConfig.retry, 0);
        assert.strictEqual(
          disabledConfig.shouldRetry({
            response: {status: 503},
            config: {method: 'GET', url: '/test'},
          }),
          false,
        );
      } finally {
        Object.assign(file.storage.retryOptions, originalRetryOptions);
      }
    });
  });

  describe('moveFileAtomic', () => {
    function assertmoveFileAtomic(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      file: any,
      expectedDestination: string | File,
      callback: Function,
    ) {
      file.moveFileAtomic = (destination: string | File) => {
        assert.strictEqual(destination, expectedDestination);
        callback();
      };
    }

    it('should throw if no destination is provided', async () => {
      try {
        await file.moveFileAtomic(undefined as unknown as string);
      } catch (error) {
        assert.strictEqual(
          (error as Error).message,
          FileExceptionMessages.DESTINATION_NO_NAME,
        );
      }
    });

    it('should URI encode file names', async () => {
      const newFile = new File(BUCKET, 'nested/file.jpg');

      const expectedPath = `/storage/v1/b/${BUCKET.id}/o/${directoryFile.id}/moveTo/o/${encodeURIComponent(newFile.name)}`;

      directoryFile.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(reqOpts.url, expectedPath);
          return Promise.resolve();
        });
      await directoryFile.moveFileAtomic(newFile, err => {
        assert.ifError(err);
      });
    });

    it('should call moveFileAtomic with string', async done => {
      const newFileName = 'new-file-name.png';
      assertmoveFileAtomic(file, newFileName, done);
      await file.moveFileAtomic(newFileName);
    });

    it('should call moveFileAtomic with File', async done => {
      const newFile = new File(BUCKET, 'new-file');
      assertmoveFileAtomic(file, newFile, done);
      await file.moveFileAtomic(newFile);
    });

    it('should execute callback with error & API response', async () => {
      const error = new GaxiosError('Error.', {} as GaxiosOptionsPrepared);
      const apiResponse = {};

      const newFile = new File(BUCKET, 'new-file');

      file.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(error, null, apiResponse);
          return Promise.resolve();
        });

      await file.moveFileAtomic(newFile, (err, file, apiResponse_) => {
        assert.strictEqual(err, error);
        assert.strictEqual(file, null);
        assert.strictEqual(apiResponse_, apiResponse);
      });
    });

    it('should pass through userProject', done => {
      const options = {
        userProject: 'user-project',
      };
      const originalOptions = Object.assign({}, options);
      const newFile = new File(BUCKET, 'new-file');

      file.storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        assert.strictEqual(
          reqOpts.queryParameters?.userProject,
          options.userProject,
        );
        assert.strictEqual(reqOpts.body.userProject, undefined);
        assert.deepStrictEqual(options, originalOptions);
        done();
      });

      file.moveFileAtomic(newFile, options, assert.ifError);
    });

    it('should handle optionsOrCallback being the options', done => {
      const options = {
        preconditionOpts: {ifGenerationMatch: 123},
      };
      const originalOptions = Object.assign({}, options);
      const newFile = new File(BUCKET, 'new-file');

      file.storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        assert.strictEqual(
          reqOpts.queryParameters?.ifGenerationMatch,
          options.preconditionOpts.ifGenerationMatch,
        );
        assert.strictEqual(reqOpts.body?.userProject, undefined);
        assert.deepStrictEqual(options, originalOptions);
        done();
      });

      file.moveFileAtomic(newFile, options, assert.ifError);
    });

    it('should not treat File generation as a retry precondition', async () => {
      for (const generation of [0, 1]) {
        const versionedFile = new File(BUCKET, `name-${generation}`, {
          generation,
        });
        const newFile = new File(BUCKET, 'new-file');
        let capturedReqOpts: StorageRequestOptions | undefined;

        versionedFile.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((reqOpts, callback) => {
            capturedReqOpts = reqOpts;
            callback(null, {}, {});
            return Promise.resolve();
          });

        await versionedFile.moveFileAtomic(newFile);
        assert.strictEqual(capturedReqOpts?.maxRetries, 0);
      }
    });

    describe('destination types', () => {
      function assertPathEquals(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        file: any,
        expectedPath: string,
        callback: Function,
      ) {
        file.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            assert.strictEqual(reqOpts.url, expectedPath);
            callback();
          });
      }

      it('should allow a string', async done => {
        const newFileName = 'new-file-name.png';
        const newFile = new File(BUCKET, newFileName);
        const expectedPath = `/storage/v1/b/${BUCKET.id}/o/${file.id}/moveTo/o/${newFile.name}`;
        assertPathEquals(file, expectedPath, done);
        await file.moveFileAtomic(newFileName);
      });

      it('should allow a string with leading slash.', async done => {
        const newFileName = '/new-file-name.png';
        const newFile = new File(BUCKET, newFileName);
        const expectedPath = `/storage/v1/b/${BUCKET.id}/o/${file.id}/moveTo/o/${encodeURIComponent(newFile.name)}`;
        assertPathEquals(file, expectedPath, done);
        await file.moveFileAtomic(newFileName);
      });

      it('should allow a "gs://..." string', async done => {
        const newFileName = 'gs://other-bucket/new-file-name.png';
        const expectedPath = `/storage/v1/b/${BUCKET.id}/o/${file.id}/moveTo/o/new-file-name.png`;
        assertPathEquals(file, expectedPath, done);
        await file.moveFileAtomic(newFileName);
      });

      it('should allow a File', async done => {
        const newFile = new File(BUCKET, 'new-file');
        const expectedPath = `/storage/v1/b/${BUCKET.id}/o/${file.id}/moveTo/o/${newFile.name}`;
        assertPathEquals(file, expectedPath, done);
        await file.moveFileAtomic(newFile);
      });

      it('should throw if a destination cannot be parsed', async () => {
        try {
          await file.moveFileAtomic(undefined as unknown as string);
        } catch (error) {
          assert.strictEqual(
            (error as Error).message,
            FileExceptionMessages.DESTINATION_NO_NAME,
          );
        }
      });
    });

    describe('returned File object', () => {
      beforeEach(() => {
        const resp = {success: true};
        file.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((reqOpts, callback) => {
            callback(null, resp);
          });
      });

      it('should re-use file object if one is provided', async done => {
        const newFile = new File(BUCKET, 'new-file');
        await file.moveFileAtomic(newFile, (err, copiedFile) => {
          assert.ifError(err);
          assert.deepStrictEqual(copiedFile, newFile);
          done();
        });
      });

      it('should create new file on the same bucket', async done => {
        const newFilename = 'new-filename';
        await file.moveFileAtomic(newFilename, (err, copiedFile) => {
          assert.ifError(err);
          assert.strictEqual(copiedFile?.bucket.name, BUCKET.name);
          assert.strictEqual(copiedFile?.name, newFilename);
          done();
        });
      });
    });
  });

  describe('move', () => {
    describe('copy to destination', () => {
      function assertCopyFile(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        file: any,
        expectedDestination: string | Bucket | File,
        callback: Function,
      ) {
        file.copy = (destination: string) => {
          assert.strictEqual(destination, expectedDestination);
          callback();
        };
      }

      it('should call copy with string', done => {
        const newFileName = 'new-file-name.png';
        assertCopyFile(file, newFileName, done);
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        file.move(newFileName);
      });

      it('should call copy with Bucket', done => {
        assertCopyFile(file, BUCKET, done);
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        file.move(BUCKET);
      });

      it('should call copy with File', done => {
        const newFile = new File(BUCKET, 'new-file');
        assertCopyFile(file, newFile, done);
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        file.move(newFile);
      });

      it('should accept an options object', done => {
        const newFile = new File(BUCKET, 'name');
        const options = {};

        sandbox
          .stub(file, 'copy')
          .callsFake((destination: {}, options_: {}) => {
            assert.strictEqual(options_, options);
            done();
          });

        file.move(newFile, options, assert.ifError);
      });

      it('should fail if copy fails', done => {
        const originalErrorMessage = 'Original error message.';
        const error = new Error(originalErrorMessage);
        sandbox
          .stub(file, 'copy')
          .callsFake((destination: {}, options: {}, callback: Function) => {
            callback(error);
          });
        file.move('new-filename', err => {
          assert.strictEqual(err, error);
          assert.strictEqual(
            err.message,
            `file#copy failed with an error - ${originalErrorMessage}`,
          );
          done();
        });
      });
    });

    describe('delete original file', () => {
      it('should call the callback with destinationFile and copyApiResponse', done => {
        const copyApiResponse = {};
        const newFile = new File(BUCKET, 'new-filename');
        sandbox
          .stub(file, 'copy')
          .callsFake((destination, options, callback) => {
            callback(null, newFile, copyApiResponse);
          });
        sandbox.stub(file, 'delete').callsFake(() => {
          done();
        });

        file.move('new-filename', (err, destinationFile, apiResponse) => {
          assert.ifError(err);
          assert.strictEqual(destinationFile, newFile);
          assert.strictEqual(apiResponse, copyApiResponse);
          done();
        });
      });

      it('should delete if copy is successful', done => {
        const destinationFile = {bucket: {}};
        sandbox
          .stub(file, 'copy')
          .callsFake((destination: {}, options: {}, callback: Function) => {
            callback(null, destinationFile);
          });
        Object.assign(file, {
          delete() {
            assert.strictEqual(this, file);
            done();
          },
        });
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        file.move('new-filename');
      });

      it('should not delete if copy fails', done => {
        let deleteCalled = false;
        sandbox
          .stub(file, 'copy')
          .callsFake((destination: {}, options: {}, callback: Function) => {
            callback(new Error('Error.'));
          });
        sandbox.stub(file, 'delete').callsFake(() => {
          deleteCalled = true;
        });
        file.move('new-filename', () => {
          assert.strictEqual(deleteCalled, false);
          done();
        });
      });

      it('should not delete the destination is same as origin', () => {
        file.storageTransport.makeRequest = sandbox.stub().resolves({});
        const deleteStub = sandbox.stub(file, 'delete');
        // destination is same bucket as object
        file.move(BUCKET, err => {
          assert.ifError(err);
          // destination is same file as object
          file.move(file, err => {
            assert.ifError(err);
            // destination is same file name as string
            file.move(file.name, err => {
              assert.ifError(err);
              assert.ok(deleteStub.notCalled);
              deleteStub.reset();
            });
          });
        });
      });

      it('should pass options to delete', done => {
        const options = {};
        const destinationFile = {bucket: {}};

        sandbox
          .stub(file, 'copy')
          .callsFake((destination: {}, options: {}, callback: Function) => {
            callback(null, destinationFile);
          });

        sandbox.stub(file, 'delete').callsFake(options_ => {
          assert.strictEqual(options_, options);
          done();
        });

        file.move('new-filename', options, assert.ifError);
      });

      it('should fail if delete fails', done => {
        const originalErrorMessage = 'Original error message.';
        const error = new Error(originalErrorMessage);
        const destinationFile = {bucket: {}};
        sandbox
          .stub(file, 'copy')
          .callsFake((destination: {}, options: {}, callback: Function) => {
            callback(null, destinationFile);
          });
        sandbox.stub(file, 'delete').callsFake(() => {
          done();
        });
        file.move('new-filename', err => {
          assert.strictEqual(err, error);
          assert.strictEqual(
            err.message,
            `file#delete failed with an error - ${originalErrorMessage}`,
          );
          done();
        });
      });
    });
  });

  describe('rename', () => {
    it('should correctly call File#move', done => {
      const newFileName = 'renamed-file.txt';
      const options = {};
      sandbox.stub(file, 'move').callsFake((dest, opts, cb) => {
        assert.strictEqual(dest, newFileName);
        assert.strictEqual(opts, options);
        assert.strictEqual(cb, done);
        cb();
      });
      file.rename(newFileName, options, done);
    });

    it('should accept File object', done => {
      const newFileObject = new File(BUCKET, 'renamed-file.txt');
      const options = {};
      sandbox.stub(file, 'move').callsFake((dest, opts, cb) => {
        assert.strictEqual(dest, newFileObject);
        assert.strictEqual(opts, options);
        assert.strictEqual(cb, done);
        cb();
      });
      file.rename(newFileObject, options, done);
    });

    it('should not require options', done => {
      file.move = sandbox
        .stub()
        .callsFake((dest: string, opts: MoveOptions, cb: Function) => {
          assert.deepStrictEqual(opts, {});
          cb();
        });
      file.rename('new-name', done);
    });
  });

  describe('restore', () => {
    it('should pass options to underlying request call', async () => {
      file.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback_) => {
          assert.deepStrictEqual(reqOpts, {
            method: 'POST',
            url: `/storage/v1/b/${file.bucket.name}/o/${encodeURIComponent(file.name)}/restore`,
            queryParameters: {generation: 123},
          });
          assert.strictEqual(callback_, undefined);
          return [];
        });

      await file.restore({generation: 123});
    });
  });

  describe('rotateEncryptionKey', () => {
    it('should create new File correctly', done => {
      const options = {};

      file.bucket.file = sandbox
        .stub()
        .callsFake((name: string, options_: {}) => {
          assert.strictEqual(name, file.name);
          assert.strictEqual(options_, options);
          done();
        });

      file.rotateEncryptionKey(options, assert.ifError);
    });

    it('should create new File with file.name for nested paths', done => {
      const expectedPath = `/storage/v1/b/${BUCKET.name}/o/${encodeURIComponent(
        directoryFile.name,
      )}/rewriteTo/b/${BUCKET.name}/o/${encodeURIComponent(
        directoryFile.name,
      )}`;
      const bucketFileSpy = sandbox.spy(directoryFile.bucket, 'file');
      let capturedUrl: string | undefined;

      directoryFile.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          capturedUrl = reqOpts.url;
          callback(null, {done: true}, {});
          return Promise.resolve();
        });

      directoryFile.rotateEncryptionKey({}, (err, newFile) => {
        assert.ifError(err);
        assert.strictEqual(bucketFileSpy.firstCall.args[0], directoryFile.name);
        assert.strictEqual(capturedUrl, expectedPath);
        assert.strictEqual(newFile?.name, directoryFile.name);
        assert.strictEqual(newFile?.id, directoryFile.id);
        done();
      });
    });

    it('should default to customer-supplied encryption key', done => {
      const encryptionKey = 'encryption-key';

      file.bucket.file = sandbox
        .stub()
        .callsFake((id: {}, options: FileOptions) => {
          assert.strictEqual(options.encryptionKey, encryptionKey);
          done();
        });

      file.rotateEncryptionKey(encryptionKey, assert.ifError);
    });

    it('should accept a Buffer for customer-supplied encryption key', done => {
      const encryptionKey = crypto.randomBytes(32);

      file.bucket.file = sandbox
        .stub()
        .callsFake((id: {}, options: FileOptions) => {
          assert.strictEqual(options.encryptionKey, encryptionKey);
          done();
        });

      file.rotateEncryptionKey(encryptionKey, assert.ifError);
    });

    it('should call copy correctly', done => {
      const newFile = {};

      file.bucket.file = sandbox.stub().callsFake(() => {
        return newFile;
      });

      sandbox.stub(file, 'copy').callsFake((destination, options, callback) => {
        assert.strictEqual(destination, newFile);
        assert.deepStrictEqual(options, {});
        callback(null);
      });

      file.rotateEncryptionKey({}, done);
    });

    it('should update encryption key on success', done => {
      const oldKey = 'old-key';
      const newKey = 'new-key';
      file.setEncryptionKey(oldKey);

      const newFile = {};
      sandbox.stub(file.bucket, 'file').callsFake(() => {
        return newFile as File;
      });

      sandbox
        .stub(file, 'copy')
        .callsFake((_destination, _options, callback) => {
          callback(null);
        });

      file.rotateEncryptionKey(newKey, (err: unknown) => {
        assert.ifError(err);
        assert.strictEqual(
          (file as unknown as Record<string, unknown>).encryptionKey,
          newKey,
        );
        done();
      });
    });

    it('should update KMS key on success', done => {
      const oldKey = 'old-key';
      const kmsKeyName = 'kms-key';
      file.setEncryptionKey(oldKey);

      const newFile = {};
      sandbox.stub(file.bucket, 'file').callsFake(() => {
        return newFile as File;
      });

      sandbox
        .stub(file, 'copy')
        .callsFake((_destination, _options, callback) => {
          callback(null);
        });

      file.rotateEncryptionKey({kmsKeyName}, (err: unknown) => {
        assert.ifError(err);
        assert.strictEqual(
          (file as unknown as Record<string, unknown>).encryptionKey,
          null,
        );
        assert.strictEqual(file.kmsKeyName, kmsKeyName);
        done();
      });
    });

    it('should not update encryption key on failure', done => {
      const oldKey = 'old-key';
      const newKey = 'new-key';
      file.setEncryptionKey(oldKey);

      const newFile = {};
      sandbox.stub(file.bucket, 'file').callsFake(() => {
        return newFile as File;
      });

      const copyError = new Error('Copy failed');
      sandbox
        .stub(file, 'copy')
        .callsFake((_destination, _options, callback) => {
          callback(copyError);
        });

      file.rotateEncryptionKey(newKey, (err: unknown) => {
        assert.strictEqual(err, copyError);
        assert.strictEqual(
          (file as unknown as Record<string, unknown>).encryptionKey,
          oldKey,
        );
        done();
      });
    });
  });

  describe('save', () => {
    const DATA = 'Data!';
    const BUFFER_DATA = Buffer.from(DATA, 'utf8');
    const UINT8_ARRAY_DATA = Uint8Array.from(
      Array.from(DATA).map(l => l.charCodeAt(0)),
    );

    class DelayedStreamNoError extends Transform {
      _transform(chunk: string | Buffer, _encoding: string, done: Function) {
        this.push(chunk);
        setTimeout(() => {
          done();
        }, 5);
      }
    }

    class DelayedStream500Error extends Transform {
      retryCount: number;
      constructor(retryCount: number) {
        super();
        this.retryCount = retryCount;
      }
      _transform(chunk: string | Buffer, _encoding: string, done: Function) {
        this.push(chunk);
        setTimeout(() => {
          if (this.retryCount === 1) {
            done(new HTTPError('first error', 500));
          } else {
            done();
          }
        }, 5);
      }
    }

    describe('retry multipart upload', () => {
      it('should save a string with no errors', async () => {
        const options = {resumable: false};
        sandbox.stub(file, 'createWriteStream').callsFake(() => {
          return new DelayedStreamNoError();
        });
        await file.save(DATA, options, assert.ifError);
      });

      it('should save a buffer with no errors', async () => {
        const options = {resumable: false};
        sandbox.stub(file, 'createWriteStream').callsFake(() => {
          return new DelayedStreamNoError();
        });
        await file.save(BUFFER_DATA, options, assert.ifError);
      });

      it('should save a Uint8Array with no errors', async () => {
        const options = {resumable: false};
        sandbox.stub(file, 'createWriteStream').callsFake(() => {
          return new DelayedStreamNoError();
        });
        await file.save(UINT8_ARRAY_DATA, options, assert.ifError);
      });

      it('string upload should not retry if nonretryable error code', async () => {
        const options = {resumable: false};
        let retryCount = 0;
        sandbox.stub(file, 'createWriteStream').callsFake(() => {
          class DelayedStream403Error extends Transform {
            _transform(
              chunk: string | Buffer,
              _encoding: string,
              done: Function,
            ) {
              this.push(chunk);
              setTimeout(() => {
                retryCount++;
                if (retryCount === 1) {
                  done(new HTTPError('first error', 403));
                } else {
                  done();
                }
              }, 5);
            }
          }
          return new DelayedStream403Error();
        });
        try {
          await file.save(DATA, options);
          throw Error('unreachable');
        } catch (e) {
          assert.strictEqual((e as Error).message, 'first error');
        }
      });

      it('should save a Readable with no errors (String)', done => {
        const options = {resumable: false};
        sandbox.stub(file, 'createWriteStream').callsFake(() => {
          const writeStream = new PassThrough();
          writeStream.on('data', data => {
            assert.strictEqual(data.toString(), DATA);
          });
          writeStream.once('finish', done);
          return writeStream;
        });

        const readable = new Readable({
          read() {
            this.push(DATA);
            this.push(null);
          },
        });

        void file.save(readable, options);
      });

      it('should save a Readable with no errors (Buffer)', done => {
        const options = {resumable: false};
        sandbox.stub(file, 'createWriteStream').callsFake(() => {
          const writeStream = new PassThrough();
          writeStream.on('data', data => {
            assert.strictEqual(data.toString(), DATA);
          });
          writeStream.once('finish', done);
          return writeStream;
        });

        const readable = new Readable({
          read() {
            this.push(BUFFER_DATA);
            this.push(null);
          },
        });

        void file.save(readable, options);
      });

      it('should save a Readable with no errors (Uint8Array)', done => {
        const options = {resumable: false};
        sandbox.stub(file, 'createWriteStream').callsFake(() => {
          const writeStream = new PassThrough();
          writeStream.on('data', data => {
            assert.strictEqual(data.toString(), DATA);
          });
          writeStream.once('finish', done);
          return writeStream;
        });

        const readable = new Readable({
          read() {
            this.push(UINT8_ARRAY_DATA);
            this.push(null);
          },
        });

        void file.save(readable, options);
      });

      it('should propagate Readable errors', done => {
        const options = {resumable: false};
        sandbox.stub(file, 'createWriteStream').callsFake(() => {
          const writeStream = new PassThrough();
          let errorCalled = false;
          writeStream.on('data', data => {
            assert.strictEqual(data.toString(), DATA);
          });
          writeStream.on('error', err => {
            errorCalled = true;
            assert.strictEqual(err.message, 'Error!');
          });
          writeStream.on('finish', () => {
            assert.ok(errorCalled);
          });
          return writeStream;
        });

        const readable = new Readable({
          read() {
            setTimeout(() => {
              this.push(DATA);
              this.destroy(new Error('Error!'));
            }, 50);
          },
        });

        file.save(readable, options, err => {
          assert.strictEqual(err?.message, 'Error!');
          done();
        });
      });

      it('Readable upload should not retry', async () => {
        const options = {resumable: false};

        let retryCount = 0;

        sandbox.stub(file, 'createWriteStream').callsFake(() => {
          retryCount++;
          return new Transform({
            transform(
              chunk: string | Buffer,
              _encoding: string,
              done: Function,
            ) {
              this.push(chunk);
              setTimeout(() => {
                done(new HTTPError('retryable error', 408));
              }, 5);
            },
          });
        });
        try {
          const readable = new Readable({
            read() {
              this.push(DATA);
              this.push(null);
            },
          });

          await file.save(readable, options);
          throw Error('unreachable');
        } catch (e) {
          assert.strictEqual((e as Error).message, 'retryable error');
          assert.ok(retryCount === 1);
        }
      });

      it('should save a generator with no error', done => {
        const options = {resumable: false};
        sandbox.stub(file, 'createWriteStream').callsFake(() => {
          const writeStream = new PassThrough();
          writeStream.on('data', data => {
            assert.strictEqual(data.toString(), DATA);
            done();
          });
          return writeStream;
        });

        const generator = async function* (arg?: {signal?: AbortSignal}) {
          await new Promise(resolve => setTimeout(resolve, 5));
          if (arg?.signal?.aborted) return;
          yield DATA;
        };

        void file.save(generator, options);
      });

      it('should propagate async iterable errors', done => {
        const options = {resumable: false};
        sandbox.stub(file, 'createWriteStream').callsFake(() => {
          const writeStream = new PassThrough();
          let errorCalled = false;
          writeStream.on('data', data => {
            assert.strictEqual(data.toString(), DATA);
          });
          writeStream.on('error', err => {
            errorCalled = true;
            assert.strictEqual(err.message, 'Error!');
          });
          writeStream.on('finish', () => {
            assert.ok(errorCalled);
          });
          return writeStream;
        });

        const generator = async function* () {
          yield DATA;
          throw new Error('Error!');
        };

        file.save(generator(), options, err => {
          assert.strictEqual(err?.message, 'Error!');
          done();
        });
      });

      it('should not retry if ifMetagenerationMatch is undefined', async () => {
        const options = {
          resumable: true,
          preconditionOpts: {ifGenerationMatch: 100},
        };
        let retryCount = 0;
        sandbox.stub(file, 'createWriteStream').callsFake(() => {
          retryCount++;
          return new DelayedStream500Error(retryCount);
        });
        try {
          await file.save(BUFFER_DATA, options);
        } catch {
          assert.strictEqual(retryCount, 1);
        }
      });
    });

    it('should execute callback', async () => {
      const options = {resumable: true};
      let retryCount = 0;
      sandbox.stub(file, 'createWriteStream').callsFake(() => {
        retryCount++;
        return new DelayedStream500Error(retryCount);
      });

      file.save(DATA, options, err => {
        assert.strictEqual(err?.stack, 500);
      });
    });

    it('should accept an options object', async () => {
      const options = {resumable: false};

      sandbox.stub(file, 'createWriteStream').callsFake(options_ => {
        const {invocationId, maxRetries, ...rest} = (options_ || {}) as Record<
          string,
          unknown
        >;
        assert.ok(invocationId);
        assert.strictEqual(maxRetries, 0);
        assert.deepStrictEqual(rest, {resumable: false});
        const ws = new PassThrough();
        setImmediate(() => ws.emit('finish'));
        return ws;
      });

      await file.save(DATA, options, assert.ifError);
    });

    it('should not require options', async () => {
      sandbox.stub(file, 'createWriteStream').callsFake(options_ => {
        const {invocationId, ...rest} = (options_ || {}) as Record<
          string,
          unknown
        >;
        assert.ok(invocationId);
        assert.deepStrictEqual(rest, {});
        const ws = new PassThrough();
        setImmediate(() => ws.emit('finish'));
        return ws;
      });

      await file.save(DATA, assert.ifError);
    });

    it('should register the error listener', done => {
      sandbox.stub(file, 'createWriteStream').callsFake(() => {
        const writeStream = new PassThrough();
        writeStream.on('error', done);
        setImmediate(() => {
          writeStream.emit('error');
        });
        return writeStream;
      });

      file.save(DATA, assert.ifError);
    });

    it('should register the finish listener', done => {
      sandbox.stub(file, 'createWriteStream').callsFake(() => {
        const writeStream = new PassThrough();
        writeStream.once('finish', done);
        return writeStream;
      });

      file.save(DATA, assert.ifError);
    });

    it('should register the progress listener if onUploadProgress is passed', done => {
      const onUploadProgress = () => {};
      sandbox.stub(file, 'createWriteStream').callsFake(() => {
        const writeStream = new PassThrough();
        setImmediate(() => {
          const [listener] = writeStream.listeners('progress');
          assert.strictEqual(listener, onUploadProgress);
          done();
        });
        return writeStream;
      });

      file.save(DATA, {onUploadProgress}, assert.ifError);
    });

    it('should write the data', done => {
      sandbox.stub(file, 'createWriteStream').callsFake(() => {
        const writeStream = new PassThrough();
        writeStream.on('data', data => {
          assert.strictEqual(data.toString(), DATA);
          done();
        });
        return writeStream;
      });

      file.save(DATA, assert.ifError);
    });

    it('should generate a single invocationId and pass it to createWriteStream', async () => {
      const options = {resumable: false};
      const createWriteStreamStub = sandbox
        .stub(file, 'createWriteStream')
        .callsFake(() => {
          return new DelayedStreamNoError();
        });

      await file.save(DATA, options);

      // Verify createWriteStream was called with an invocationId
      const calledOptions = createWriteStreamStub.firstCall
        .args[0] as CreateWriteStreamOptionsInternal;
      assert.ok(calledOptions?.invocationId);
      assert.strictEqual(typeof calledOptions?.invocationId, 'string');
    });

    it('should use the same invocationId across retries in a simple upload', async () => {
      const options = {
        resumable: false,
        preconditionOpts: {ifGenerationMatch: 123},
      };
      let retryCount = 0;
      let firstInvocationId: string | undefined;

      file.storage.retryOptions.autoRetry = true;
      file.storage.retryOptions.maxRetries = 2;
      file.storage.retryOptions.idempotencyStrategy = 1;
      file.storage.retryOptions.retryableErrorFn = () => true;

      sandbox.stub(file, 'createWriteStream').callsFake(options_ => {
        retryCount++;
        const currentId = (options_ as CreateWriteStreamOptionsInternal)
          ?.invocationId;

        if (retryCount === 1) {
          firstInvocationId = currentId;
        } else {
          assert.strictEqual(currentId, firstInvocationId);
        }

        return new DelayedStream500Error(retryCount);
      });

      await file.save(DATA, options);
      assert.strictEqual(retryCount, 2);
    });

    it('should use the same invocationId in x-goog-api-client header across retries', async () => {
      const options = {
        resumable: false,
        validation: false,
        preconditionOpts: {ifGenerationMatch: 123},
      };

      const authClient = new GoogleAuth();
      sandbox.stub(authClient, 'request');
      sandbox.stub(authClient, 'getClient').resolves();

      const realTransport = new StorageTransport({
        apiEndpoint: 'https://storage.googleapis.com',
        baseUrl: 'https://storage.googleapis.com',
        authClient: authClient,
        projectId: 'project-id',
        retryOptions: file.storage.retryOptions,
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
        packageJson: {name: 'test-package', version: '1.0.0'},
      });
      // Use real transport to verify StorageTransport header formatting
      const originalTransport = file.storageTransport;
      file.storageTransport = realTransport;

      let retryCount = 0;
      let firstInvocationId: string | undefined;

      file.storage.retryOptions.autoRetry = true;
      file.storage.retryOptions.maxRetries = 2;
      file.storage.retryOptions.idempotencyStrategy = 1;
      file.storage.retryOptions.retryableErrorFn = () => true;

      // Stub the authClient.request method used by the transport
      const requestStub = realTransport.authClient.request as sinon.SinonStub;
      requestStub.callsFake(async reqOpts => {
        if (reqOpts.method !== 'POST') {
          return {
            config: {},
            data: {},
            headers: {},
            status: 204,
            statusText: 'No Content',
          } as GaxiosResponse;
        }

        if (reqOpts.multipart && Array.isArray(reqOpts.multipart)) {
          const part = reqOpts.multipart[1];
          if (
            part &&
            part.content &&
            typeof part.content.resume === 'function'
          ) {
            part.content.resume();
          }
        }

        retryCount++;
        const headers = reqOpts.headers || {};
        const apiClientHeader = headers['x-goog-api-client'] || '';
        const match = apiClientHeader.match(/gccl-invocation-id\/([a-f0-9-]+)/);
        const currentId = match ? match[1] : undefined;

        if (retryCount === 1) {
          firstInvocationId = currentId;
          const error = new Error('Retryable failure') as GaxiosError;
          error.code = 500;
          error.status = 500;
          throw error;
        } else {
          assert.strictEqual(currentId, firstInvocationId);
          return {
            config: {},
            data: {},
            headers: {},
            status: 200,
            statusText: 'OK',
          } as GaxiosResponse;
        }
      });

      try {
        await file.save(DATA, options);
      } finally {
        file.storageTransport = originalTransport;
      }
      assert.strictEqual(retryCount, 2);
    });

    it('should retry by default when precondition is absent, unless RetryConditional is explicit', async () => {
      let retryCount = 0;
      file.storage.retryOptions.autoRetry = true;
      file.storage.retryOptions.maxRetries = 2;
      file.storage.retryOptions.idempotencyStrategy = undefined;
      file.storage.retryOptions.retryableErrorFn = () => true;

      sandbox.stub(file, 'createWriteStream').callsFake(() => {
        retryCount++;
        return new DelayedStream500Error(retryCount);
      });

      await file.save(DATA, {resumable: false});
      assert.strictEqual(retryCount, 2);

      // Explicitly setting RetryConditional disables unpreconditioned retries
      retryCount = 0;
      file.storage.retryOptions.idempotencyStrategy =
        IdempotencyStrategy.RetryConditional;
      await assert.rejects(() => file.save(DATA, {resumable: false}));
      assert.strictEqual(retryCount, 1);
      assert.strictEqual(file.storage.retryOptions.autoRetry, true);
    });

    it('should not leak autoRetry = false across concurrent file.save calls on the same Storage client', async () => {
      const storage = new Storage({
        projectId: PROJECT_ID,
        retryOptions: {
          autoRetry: true,
          maxRetries: 2,
          idempotencyStrategy: IdempotencyStrategy.RetryConditional,
          retryableErrorFn: () => true,
        },
      });
      const sharedBucket = new Bucket(storage, 'shared-bucket');
      const unprecondFile = new File(sharedBucket, 'file-no-precond');
      const precondFile = new File(sharedBucket, 'file-with-precond');

      let unprecondAttempts = 0;
      let precondAttempts = 0;
      let releaseUnprecond!: () => void;
      const unprecondGate = new Promise<void>(resolve => {
        releaseUnprecond = resolve;
      });
      const unprecondStarted = new Promise<void>(resolve => {
        sandbox.stub(unprecondFile, 'createWriteStream').callsFake(opts => {
          unprecondAttempts++;
          assert.strictEqual(
            (opts as CreateWriteStreamOptionsInternal)?.maxRetries,
            0,
          );
          assert.strictEqual(storage.retryOptions.autoRetry, true);
          resolve();
          return new Writable({
            write(_c, _e, cb) {
              cb();
            },
            final(cb) {
              void (async () => {
                await unprecondGate;
                cb(new HTTPError('transient error', 500));
              })();
            },
          });
        });
      });

      sandbox.stub(precondFile, 'createWriteStream').callsFake(opts => {
        precondAttempts++;
        assert.strictEqual(
          (opts as CreateWriteStreamOptionsInternal)?.maxRetries,
          0,
        );
        assert.strictEqual(storage.retryOptions.autoRetry, true);
        return new DelayedStream500Error(precondAttempts);
      });

      const unprecondPromise = unprecondFile.save(DATA, {resumable: false});
      await unprecondStarted;
      const precondPromise = precondFile.save(DATA, {
        resumable: false,
        preconditionOpts: {ifGenerationMatch: 0},
      });
      releaseUnprecond();

      await assert.rejects(unprecondPromise, /transient error/);
      await precondPromise;
      assert.strictEqual(unprecondAttempts, 1);
      assert.strictEqual(precondAttempts, 2);
      assert.strictEqual(storage.retryOptions.autoRetry, true);
    });

    it('should not stack outer AsyncRetry on resumable uploads when createWriteStream fails with a retryable error', async () => {
      let createWriteStreamCalls = 0;
      file.storage.retryOptions.autoRetry = true;
      file.storage.retryOptions.maxRetries = 2;
      file.storage.retryOptions.retryableErrorFn = () => true;

      sandbox.stub(file, 'createWriteStream').callsFake(opts => {
        createWriteStreamCalls++;
        assert.strictEqual(
          (opts as CreateWriteStreamOptionsInternal)?.maxRetries,
          undefined,
        );
        return new DelayedStream500Error(1);
      });

      await assert.rejects(
        () => file.save(DATA, {resumable: true}),
        /first error/,
      );
      assert.strictEqual(createWriteStreamCalls, 1);
    });

    it('should pass maxRetries: 0 on resumable: true when retries are disallowed', async () => {
      const scenarios: Array<{
        retryOptions: Partial<RetryOptions>;
        saveOptions: SaveOptions;
      }> = [
        {
          retryOptions: {autoRetry: false, maxRetries: 2},
          saveOptions: {resumable: true},
        },
        {
          retryOptions: {
            autoRetry: true,
            maxRetries: 2,
            idempotencyStrategy: IdempotencyStrategy.RetryConditional,
          },
          saveOptions: {resumable: true},
        },
        {
          retryOptions: {
            autoRetry: true,
            maxRetries: 2,
            idempotencyStrategy: IdempotencyStrategy.RetryNever,
          },
          saveOptions: {
            resumable: true,
            preconditionOpts: {ifGenerationMatch: 0},
          },
        },
      ];

      for (const {retryOptions, saveOptions} of scenarios) {
        const storage = new Storage({
          projectId: PROJECT_ID,
          retryOptions: {
            ...retryOptions,
            retryableErrorFn: () => true,
          },
        });
        const targetFile = new File(
          new Bucket(storage, 'bucket-name'),
          FILE_NAME,
        );
        let calls = 0;
        let capturedMaxRetries: number | undefined;

        sandbox.stub(targetFile, 'createWriteStream').callsFake(opts => {
          calls++;
          capturedMaxRetries = (opts as CreateWriteStreamOptionsInternal)
            ?.maxRetries;
          return new DelayedStream500Error(1);
        });

        await assert.rejects(
          () => targetFile.save(DATA, saveOptions),
          /first error/,
        );
        assert.strictEqual(calls, 1);
        assert.strictEqual(capturedMaxRetries, 0);
        assert.strictEqual(
          storage.retryOptions.autoRetry,
          retryOptions.autoRetry ?? true,
        );
      }
    });

    it('should count this.generation on file.save under explicit RetryConditional', async () => {
      const storage = new Storage({
        projectId: PROJECT_ID,
        retryOptions: {
          autoRetry: true,
          maxRetries: 2,
          idempotencyStrategy: IdempotencyStrategy.RetryConditional,
          retryableErrorFn: () => true,
        },
      });
      const sharedBucket = new Bucket(storage, 'bucket-name');

      for (const generation of [0, 123]) {
        const genFile = new File(sharedBucket, `gen-${generation}`, {
          generation,
        });

        // Replayable simple upload retries via outer AsyncRetry (inner maxRetries: 0)
        let simpleAttempts = 0;
        const simpleStub = sandbox
          .stub(genFile, 'createWriteStream')
          .callsFake(opts => {
            simpleAttempts++;
            assert.strictEqual(
              (opts as CreateWriteStreamOptionsInternal)?.maxRetries,
              0,
            );
            return new DelayedStream500Error(simpleAttempts);
          });
        await genFile.save(DATA, {resumable: false});
        assert.strictEqual(simpleAttempts, 2);
        simpleStub.restore();

        // Non-replayable Readable simple upload preserves inner retries (maxRetries: undefined)
        let streamMaxRetries: number | undefined = -1;
        const streamStub = sandbox
          .stub(genFile, 'createWriteStream')
          .callsFake(opts => {
            streamMaxRetries = (opts as CreateWriteStreamOptionsInternal)
              ?.maxRetries;
            return new DelayedStreamNoError();
          });
        await genFile.save(Readable.from([DATA]), {resumable: false});
        assert.strictEqual(streamMaxRetries, undefined);
        streamStub.restore();

        // Resumable upload keeps inner Upload retries enabled (maxRetries: undefined)
        let resumableCalls = 0;
        let resumableMaxRetries: number | undefined = -1;
        const resumableStub = sandbox
          .stub(genFile, 'createWriteStream')
          .callsFake(opts => {
            resumableCalls++;
            resumableMaxRetries = (opts as CreateWriteStreamOptionsInternal)
              ?.maxRetries;
            return new DelayedStream500Error(1);
          });
        await assert.rejects(
          () => genFile.save(DATA, {resumable: true}),
          /first error/,
        );
        assert.strictEqual(resumableCalls, 1);
        assert.strictEqual(resumableMaxRetries, undefined);
        resumableStub.restore();
      }

      // Unpinned File without preconditions still disables retries under explicit RetryConditional
      const unpinnedFile = new File(sharedBucket, 'unpinned-file');
      let unpinnedStreamMaxRetries: number | undefined;
      sandbox.stub(unpinnedFile, 'createWriteStream').callsFake(opts => {
        unpinnedStreamMaxRetries = (opts as CreateWriteStreamOptionsInternal)
          ?.maxRetries;
        return new DelayedStreamNoError();
      });
      await unpinnedFile.save(Readable.from([DATA]), {resumable: false});
      assert.strictEqual(unpinnedStreamMaxRetries, 0);
    });

    it('should not replay non-replayable Readable and AsyncIterable simple uploads while retrying PipelineSourceFunction', async () => {
      const makeAsyncIterable = async function* () {
        yield Buffer.from(DATA);
      };

      const runSave = async (
        source: Readable | AsyncIterable<Buffer> | (() => Readable),
      ) => {
        const storage = new Storage({
          projectId: PROJECT_ID,
          retryOptions: {
            maxRetries: 2,
            retryDelayMultiplier: 0.001,
            maxRetryDelay: 1,
            totalTimeout: 1000,
          },
        });
        const outerGaxios = new Gaxios();
        const innerGaxios = storage.storageTransport.gaxiosInstance;
        let innerAttempts = 0;
        sandbox.stub(innerGaxios, 'request').callsFake(async opts => {
          innerAttempts++;
          if (innerAttempts === 1) {
            const err = new GaxiosError(
              'Service Unavailable',
              opts as GaxiosOptionsPrepared,
              {
                status: 503,
                statusText: 'Service Unavailable',
                headers: new Headers(),
                data: {},
                config: opts as GaxiosOptionsPrepared,
              } as unknown as GaxiosResponse,
            );
            err.status = 503;
            throw err;
          }
          return {
            status: 200,
            statusText: 'OK',
            headers: new Headers(),
            data: {name: FILE_NAME},
            config: opts as GaxiosOptionsPrepared,
          } as unknown as GaxiosResponse;
        });
        sandbox
          .stub(storage.storageTransport.authClient, 'getClient')
          .resolves();
        sandbox
          .stub(storage.storageTransport.authClient, 'request')
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .callsFake(async (opts: any) => outerGaxios.request(opts));

        const uploadFile = new File(
          new Bucket(storage, 'bucket-name'),
          FILE_NAME,
        );
        return {
          savePromise: uploadFile.save(source, {
            resumable: false,
            validation: false,
          }),
          getAttempts: () => innerAttempts,
        };
      };

      for (const source of [Readable.from([DATA]), makeAsyncIterable()]) {
        const {savePromise, getAttempts} = await runSave(source);
        await assert.rejects(
          savePromise,
          (err: {code?: number}) => err.code === 503,
        );
        assert.strictEqual(getAttempts(), 1);
      }

      const {savePromise, getAttempts} = await runSave(() =>
        Readable.from([DATA]),
      );
      await savePromise;
      assert.strictEqual(getAttempts(), 2);
    });

    for (const resumable of [false, true]) {
      it(`should reject credentials of another universe domain (resumable: ${resumable})`, async () => {
        const storage = new Storage({
          projectId: PROJECT_ID,
          credentials: OTHER_UNIVERSE_CREDENTIALS,
        });
        const requestStub = sandbox.stub(
          storage.storageTransport.authClient,
          'request',
        );
        const otherFile = new File(
          new Bucket(storage, 'bucket-name'),
          FILE_NAME,
        );

        await assert.rejects(
          otherFile.save(DATA, {resumable, validation: false}),
          MISMATCH,
        );
        assert.strictEqual(requestStub.called, false);
      });
    }
  });

  describe('setMetadata', () => {
    it('should accept overrideUnlockedRetention option and set query parameter', () => {
      const newFile = new File(BUCKET, 'new-file');

      newFile.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(
            reqOpts.queryParameters.overrideUnlockedRetention,
            true,
          );
        });

      newFile.setMetadata(
        {retention: null},
        {overrideUnlockedRetention: true},
        assert.ifError,
      );
    });

    it('should keep retries enabled by default, disable per-request under explicit RetryConditional (including nested preconditionOpts), and avoid leaking autoRetry concurrently', async () => {
      const storage = new Storage({projectId: PROJECT_ID});
      const sharedBucket = new Bucket(storage, 'shared-bucket');
      const fileA = new File(sharedBucket, 'file-a');
      const fileB = new File(sharedBucket, 'file-b');

      const capturedByUrl = new Map<string, StorageRequestOptions>();
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(async (reqOpts: StorageRequestOptions, cb) => {
          assert.strictEqual(storage.retryOptions.autoRetry, true);
          capturedByUrl.set(reqOpts.url?.toString() || '', reqOpts);
          const resp = {status: 200, data: {name: 'ok'}};
          if (cb) cb(null, resp.data, resp);
          return resp;
        });

      // Default implicit RetryConditional: retries enabled without precondition
      await fileA.setMetadata({contentType: 'text/plain'});
      assert.strictEqual(
        capturedByUrl.get('/storage/v1/b/shared-bucket/o/file-a')?.maxRetries,
        undefined,
      );

      // Explicit RetryConditional: nested preconditionOpts is ignored; top-level ifMetagenerationMatch enables retries
      storage.retryOptions.idempotencyStrategy =
        IdempotencyStrategy.RetryConditional;
      await fileA.setMetadata({contentType: 'text/plain'}, {
        preconditionOpts: {ifMetagenerationMatch: 1},
      } as unknown as Record<string, unknown>);
      assert.strictEqual(
        capturedByUrl.get('/storage/v1/b/shared-bucket/o/file-a')?.maxRetries,
        0,
      );
      assert.strictEqual(
        capturedByUrl.get('/storage/v1/b/shared-bucket/o/file-a')
          ?.queryParameters?.maxRetries,
        undefined,
      );

      // Explicit RetryConditional: instance precondition keeps retries enabled without call options
      const fileInstancePrecond = new File(
        sharedBucket,
        'file-instance-precond',
        {preconditionOpts: {ifMetagenerationMatch: 1}},
      );
      await fileInstancePrecond.setMetadata({contentType: 'text/plain'});
      assert.strictEqual(
        capturedByUrl.get('/storage/v1/b/shared-bucket/o/file-instance-precond')
          ?.maxRetries,
        undefined,
      );

      // Concurrent unpreconditioned vs preconditioned calls do not race on shared autoRetry
      capturedByUrl.clear();
      let releaseFirst!: () => void;
      const firstGate = new Promise<void>(resolve => {
        releaseFirst = resolve;
      });
      const firstInFlight = new Promise<void>(resolve => {
        storage.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(async (reqOpts: StorageRequestOptions, cb) => {
            assert.strictEqual(storage.retryOptions.autoRetry, true);
            const url = reqOpts.url?.toString() || '';
            capturedByUrl.set(url, reqOpts);
            if (url.endsWith('/file-a')) {
              resolve();
              await firstGate;
            }
            const resp = {status: 200, data: {name: 'ok'}};
            if (cb) cb(null, resp.data, resp);
            return resp;
          });
      });

      const p1 = fileA.setMetadata({contentType: 'text/plain'});
      await firstInFlight;
      const p2 = fileB.setMetadata(
        {contentType: 'text/plain'},
        {ifMetagenerationMatch: 1},
      );
      releaseFirst();

      await Promise.all([p1, p2]);
      assert.strictEqual(
        capturedByUrl.get('/storage/v1/b/shared-bucket/o/file-a')?.maxRetries,
        0,
      );
      assert.strictEqual(
        capturedByUrl.get('/storage/v1/b/shared-bucket/o/file-b')?.maxRetries,
        undefined,
      );
      assert.strictEqual(storage.retryOptions.autoRetry, true);
    });
  });

  describe('Object Contexts', () => {
    describe('Create a new object', () => {
      it('should include valid contexts in the upload request', async () => {
        const metadata = {
          contexts: {
            custom: {
              dept: {value: 'eng'},
              env: {value: 'prod'},
            },
          },
        };

        const stub = sandbox.stub(file, 'save').resolves();
        await file.save('data', {metadata});

        assert.strictEqual(stub.calledOnce, true);

        const callArgs = stub.getCall(0).args[1];
        assert.ok(callArgs);

        const sentMetadata = callArgs!.metadata as FileMetadata;
        assert.ok(sentMetadata);
        assert.strictEqual(
          sentMetadata!.contexts!.custom!['dept']!.value,
          'eng',
        );
      });

      it('should handle Unicode characters in keys and values', async () => {
        const metadata = {
          contexts: {
            custom: {
              '🚀-launcher': {value: '✨-sparkle'},
            },
          },
        };

        const stub = sandbox.stub(file, 'save').resolves();
        await file.save('data', {metadata});

        const options = stub.getCall(0).args[1];
        const {contexts} = (options!.metadata as FileMetadata)!;

        assert.strictEqual(
          contexts!.custom!['🚀-launcher']!.value,
          '✨-sparkle',
        );
      });

      it('should throw an error for invalid characters (double quotes) in keys', async () => {
        const metadata = {
          contexts: {
            custom: {
              'invalid"key': {value: 'some-value'},
            },
          },
        };

        try {
          await file.save('data', {metadata});
          assert.fail('Should have thrown validation error');
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (err: any) {
          assert.ok(err.message.includes('Forbidden character'));
        }
      });
    });

    describe('Update/Patch an existing object', () => {
      it('should replace all contexts (PUT semantics)', async () => {
        const newMetadata = {
          contexts: {
            custom: {'only-key': {value: 'only-val'}},
          },
        };

        const stub = sandbox.stub(file, 'setMetadata').resolves();
        await file.setMetadata(newMetadata);

        const sentMetadata = stub.getCall(0).args[0];

        assert.ok(sentMetadata.contexts);
        assert.ok(sentMetadata.contexts!.custom);
        assert.strictEqual(
          sentMetadata.contexts!.custom!['only-key']!.value,
          'only-val',
        );
        assert.strictEqual(
          sentMetadata.contexts!.custom!['new-key'],
          undefined,
        );
      });

      it('should add/modify individual contexts (PATCH semantics)', async () => {
        const patchMetadata = {
          contexts: {
            custom: {
              'new-key': {value: 'added'},
              'existing-key': {value: 'modified'},
            },
          },
        };

        const stub = sandbox.stub(file, 'setMetadata').resolves();
        await file.setMetadata(patchMetadata);

        const sentMetadata = stub.getCall(0).args[0];

        assert.ok(sentMetadata.contexts);
        assert.ok(sentMetadata.contexts!.custom);
        assert.strictEqual(
          sentMetadata.contexts!.custom!['new-key']!.value,
          'added',
        );
      });

      it('should remove an individual context by setting it to null', async () => {
        const patchMetadata = {
          contexts: {
            custom: {
              'key-to-delete': null,
            },
          },
        };

        const stub = sandbox.stub(file, 'setMetadata').resolves();
        await file.setMetadata(patchMetadata);

        const sentMetadata = stub.getCall(0).args[0];
        const custom = sentMetadata.contexts!.custom!;
        assert.strictEqual(custom['key-to-delete'], null);
      });

      it('should clear all contexts by setting custom to null', async () => {
        const clearMetadata = {
          contexts: {
            custom: null,
          },
        };

        const stub = sandbox.stub(file, 'setMetadata').resolves();
        await file.setMetadata(clearMetadata);
        const sentMetadata = stub.getCall(0).args[0];
        assert.strictEqual(sentMetadata.contexts!.custom, null);
      });
    });

    describe('Copying/Rewriting an object', () => {
      it('should include contexts when copying an object with overrides', async () => {
        const destFile = BUCKET.file('destination.txt');
        const metadata = {
          contexts: {
            custom: {tag: {value: 'overridden'}},
          },
        };

        const stub = sandbox.stub(file, 'copy').resolves();

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await file.copy(destFile, {metadata} as any);

        assert.strictEqual(stub.calledOnce, true);
        const options = stub.getCall(0).args[1];
        assert.deepStrictEqual(options.metadata?.contexts, metadata.contexts);
      });
    });

    describe('Composing objects', () => {
      it('should pass contexts to the destination object during combine', async () => {
        const sources = [BUCKET.file('src1.txt'), BUCKET.file('src2.txt')];
        const combinedFile = BUCKET.file('combined.txt');
        const metadata = {
          contexts: {
            custom: {status: {value: 'composed'}},
          },
        };

        const stub = sandbox.stub(BUCKET, 'combine').resolves();

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await BUCKET.combine(sources, combinedFile, {metadata} as any);

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const callOptions = stub.getCall(0).args[2] as any;
        assert.deepStrictEqual(
          callOptions.metadata.contexts,
          metadata.contexts,
        );
      });
    });

    it('should handle empty string values in contexts', async () => {
      const metadata = {
        contexts: {
          custom: {'empty-key': {value: ''}},
        },
      };

      const stub = sandbox.stub(file, 'save').resolves();
      await file.save('data', {metadata});

      const sentMetadata = stub.getCall(0).args[1].metadata as FileMetadata;
      assert.strictEqual(
        sentMetadata!.contexts!.custom!['empty-key']!.value,
        '',
      );
    });
  });

  describe('setStorageClass', () => {
    const STORAGE_CLASS = 'new_storage_class';

    it('should make the correct copy request', done => {
      sandbox.stub(file, 'copy').callsFake((newFile: {}, options: {}) => {
        assert.strictEqual(newFile, file);
        assert.deepStrictEqual(options, {
          storageClass: STORAGE_CLASS.toUpperCase(),
        });
        done();
      });

      file.setStorageClass(STORAGE_CLASS, assert.ifError);
    });

    it('should accept options', done => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const options: any = {
        a: 'b',
        c: 'd',
      };

      const expectedOptions = {
        a: 'b',
        c: 'd',
        storageClass: STORAGE_CLASS.toUpperCase(),
      };

      sandbox.stub(file, 'copy').callsFake((newFile: {}, options: {}) => {
        assert.deepStrictEqual(options, expectedOptions);
        done();
      });

      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      file.setStorageClass(STORAGE_CLASS, options, assert.ifError);
    });

    it('should convert camelCase to snake_case', done => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      sandbox.stub(file, 'copy').callsFake((newFile: {}, options: any) => {
        assert.strictEqual(options.storageClass, 'CAMEL_CASE');
        done();
      });

      file.setStorageClass('camelCase', assert.ifError);
    });

    it('should convert hyphenate to snake_case', done => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      sandbox.stub(file, 'copy').callsFake((newFile: {}, options: any) => {
        assert.strictEqual(options.storageClass, 'HYPHENATED_CLASS');
        done();
      });

      file.setStorageClass('hyphenated-class', assert.ifError);
    });

    describe('error', () => {
      const ERROR = new Error('Error.');
      const API_RESPONSE = {};

      beforeEach(() => {
        sandbox
          .stub(file, 'copy')
          .callsFake((newFile: {}, options: {}, callback: Function) => {
            callback(ERROR, null, API_RESPONSE);
          });
      });

      it('should execute callback with error & API response', done => {
        file.setStorageClass(STORAGE_CLASS, (err, apiResponse) => {
          assert.strictEqual(err, ERROR);
          assert.strictEqual(apiResponse, API_RESPONSE);
          done();
        });
      });
    });

    describe('success', () => {
      const METADATA = {};

      const COPIED_FILE = {
        metadata: METADATA,
      };

      const API_RESPONSE = {};

      beforeEach(() => {
        sandbox
          .stub(file, 'copy')
          .callsFake((newFile: {}, options: {}, callback: Function) => {
            callback(null, COPIED_FILE, API_RESPONSE);
          });
      });

      it('should update the metadata on the file', done => {
        file.setStorageClass(STORAGE_CLASS, err => {
          assert.ifError(err);
          assert.strictEqual(file.metadata, METADATA);
          done();
        });
      });

      it('should execute callback with api response', done => {
        file.setStorageClass(STORAGE_CLASS, (err, apiResponse) => {
          assert.ifError(err);
          assert.strictEqual(apiResponse, API_RESPONSE);
          done();
        });
      });
    });
  });

  describe('setEncryptionKey', () => {
    const KEY = crypto.randomBytes(32);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const KEY_BASE64 = Buffer.from(KEY as any).toString('base64');
    const KEY_HASH = crypto
      .createHash('sha256')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .update(KEY_BASE64, 'base64' as any)
      .digest('base64');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let _file: any;

    beforeEach(() => {
      _file = file.setEncryptionKey(KEY);
    });

    it('should localize the key', () => {
      assert.strictEqual(_file.encryptionKey, KEY);
    });

    it('should localize the base64 key', () => {
      assert.strictEqual(_file.encryptionKeyBase64, KEY_BASE64);
    });

    it('should localize the hash', () => {
      assert.strictEqual(_file.encryptionKeyHash, KEY_HASH);
    });

    it('should return the file instance', () => {
      assert.strictEqual(_file, file);
    });

    it('should push the correct request interceptor', async () => {
      const reqOpts = {headers: {}};
      const expectedHeaders = {
        'x-goog-encryption-algorithm': 'AES256',
        'x-goog-encryption-key': KEY_BASE64,
        'x-goog-encryption-key-sha256': KEY_HASH,
      };

      const actualInterceptor0 = await _file.interceptors[0].resolved(reqOpts);
      assert.deepStrictEqual(
        Object.fromEntries((actualInterceptor0.headers as Headers).entries()),
        expectedHeaders,
      );

      const actualInterceptorKey =
        await _file.encryptionKeyInterceptor.resolved(reqOpts);
      assert.deepStrictEqual(
        Object.fromEntries((actualInterceptorKey.headers as Headers).entries()),
        expectedHeaders,
      );
    });

    describe('null key', () => {
      beforeEach(() => {
        file.setEncryptionKey(KEY);
        file.setEncryptionKey(null);
      });

      it('should localize the key to null', () => {
        assert.strictEqual(
          (file as unknown as Record<string, unknown>).encryptionKey,
          null,
        );
      });

      it('should clear the base64 key', () => {
        assert.strictEqual(
          (file as unknown as Record<string, unknown>).encryptionKeyBase64,
          undefined,
        );
      });

      it('should clear the hash', () => {
        assert.strictEqual(
          (file as unknown as Record<string, unknown>).encryptionKeyHash,
          undefined,
        );
      });

      it('should remove the request interceptor', () => {
        assert.strictEqual(
          (file as unknown as Record<string, unknown>).encryptionKeyInterceptor,
          undefined,
        );
        assert.strictEqual(file.interceptors.length, 0);
      });
    });
  });

  describe('startResumableUpload_', () => {
    describe('starting', () => {
      it('should start a resumable upload', done => {
        const options = {
          metadata: {},
          offset: 1234,
          public: true,
          private: false,
          predefinedAcl: undefined,
          uri: 'http://resumable-uri',
          userProject: 'user-project-id',
          chunkSize: 262144, // 256 KiB
        };

        const resumableUpload = {
          upload: sandbox.stub().callsFake(opts => {
            const bucket = file.bucket;
            const storage = bucket.storage;
            const authClient = storage.storageTransport.authClient;

            assert.strictEqual(opts.authClient, authClient);
            assert.deepStrictEqual(opts.metadata, options.metadata);
            assert.strictEqual(opts.offset, options.offset);
            assert.strictEqual(opts.predefinedAcl, options.predefinedAcl);
            assert.strictEqual(opts.private, options.private);
            assert.strictEqual(opts.public, options.public);
            assert.strictEqual(opts.uri, options.uri);
            assert.strictEqual(opts.userProject, options.userProject);
            assert.strictEqual(opts.chunkSize, options.chunkSize);

            setImmediate(done);
            return new PassThrough();
          }),
        };

        resumableUpload.upload(options);
        file.startResumableUpload_(duplexify(), options);
      });

      it('should pass highWaterMark to the upload stream', done => {
        const dup = duplexify();
        const highWaterMark = 12345;

        dup.setWritable = (stream: Duplex) => {
          assert.strictEqual(stream.writableHighWaterMark, highWaterMark);
          done();
        };

        file.startResumableUpload_(dup, {highWaterMark});
      });

      it('should emit the response', done => {
        const resp = {};
        const uploadStream = new PassThrough();

        const resumableUpload = {
          upload: sandbox.stub().callsFake(() => {
            uploadStream.emit('response', resp);
            done();
            return uploadStream;
          }),
        };

        resumableUpload.upload();

        uploadStream.on('response', resp_ => {
          assert.strictEqual(resp_, resp);
          done();
        });

        file.startResumableUpload_(duplexify());
      });

      it('should set the metadata from the metadata event', done => {
        const metadata = {};
        const uploadStream = new PassThrough();
        const resumableUpload = {
          upload: sandbox.stub().callsFake(() => {
            uploadStream.emit('metadata', metadata);
            setImmediate(() => {
              assert.deepStrictEqual(file.metadata, metadata);
            });
            done();
            return uploadStream;
          }),
        };
        resumableUpload.upload();

        file.startResumableUpload_(duplexify());
      });

      it('should emit complete after the stream finishes', done => {
        const dup = duplexify();

        dup.on('complete', done);

        const resumableUpload = {
          upload: sandbox.stub().callsFake(() => {
            const uploadStream = new Transform();
            setImmediate(() => {
              uploadStream.end();
            });
            done();
            return uploadStream;
          }),
        };
        resumableUpload.upload();

        file.startResumableUpload_(dup);
      });

      it('should set the writable stream', done => {
        const dup = duplexify();
        const uploadStream = new PassThrough();

        dup.setWritable = (stream: Duplex) => {
          assert.strictEqual(stream, uploadStream);
          done();
        };

        const resumableUpload = {
          upload: sandbox.stub().callsFake(() => {
            done();
            return uploadStream;
          }),
        };
        resumableUpload.upload();

        file.startResumableUpload_(dup);
      });

      it('should emit progress event', done => {
        const progress = {};
        const dup = duplexify();
        dup.on('progress', evt => {
          assert.strictEqual(evt, progress);
          done();
        });

        const resumableUpload = {
          upload: sandbox.stub().callsFake(() => {
            const uploadStream = new Transform();
            setImmediate(() => {
              uploadStream.emit('progress', progress);
            });
            done();
            return uploadStream;
          }),
        };
        resumableUpload.upload();

        file.startResumableUpload_(dup);
      });

      it('should set autoRetry to false when ifMetagenerationMatch is undefined', done => {
        const dup = duplexify();
        const uploadStream = new PassThrough();

        dup.setWritable = sandbox.stub().callsFake((stream: Duplex) => {
          assert.strictEqual(stream, uploadStream);
          done();
        });

        const resumableUpload = {
          upload: sandbox.stub().callsFake(() => {
            done();
            return uploadStream;
          }),
        };
        resumableUpload.upload();

        file.startResumableUpload_(dup, {
          preconditionOpts: {ifGenerationMatch: undefined},
        });
        assert.strictEqual(file.storage.retryOptions.autoRetry, true);
      });
      it('should pass local retryOptions to resumableUpload.upload and createURI without mutating shared autoRetry', async () => {
        const capturedUploadCfgs: Array<{retryOptions?: RetryOptions}> = [];
        const capturedCreateUriCfgs: Array<{retryOptions?: RetryOptions}> = [];
        const ResumableProxiedFile: typeof File = proxyquire('../src/file.js', {
          './resumable-upload.js': {
            upload: (cfg: {retryOptions?: RetryOptions}) => {
              capturedUploadCfgs.push(cfg);
              return new PassThrough();
            },
            createURI: (
              cfg: {retryOptions?: RetryOptions},
              cb: (err: Error | null, uri?: string) => void,
            ) => {
              capturedCreateUriCfgs.push(cfg);
              cb(null, 'https://example.com/uri');
            },
          },
        }).File;

        const storage = new Storage({projectId: PROJECT_ID});
        const proxiedFile = new ResumableProxiedFile(
          new Bucket(storage, 'bucket-name'),
          FILE_NAME,
        );

        // Default implicit RetryConditional: autoRetry stays true without preconditions
        proxiedFile.startResumableUpload_(duplexify());
        await proxiedFile.createResumableUpload();
        assert.strictEqual(capturedUploadCfgs[0].retryOptions?.autoRetry, true);
        assert.strictEqual(
          capturedCreateUriCfgs[0].retryOptions?.autoRetry,
          true,
        );

        // Explicit maxRetries: 0 disables retries locally
        proxiedFile.startResumableUpload_(duplexify(), {
          maxRetries: 0,
        } as CreateWriteStreamOptionsInternal);
        assert.strictEqual(
          capturedUploadCfgs[1].retryOptions?.autoRetry,
          false,
        );
        assert.strictEqual(capturedUploadCfgs[1].retryOptions?.maxRetries, 0);
        assert.strictEqual(storage.retryOptions.autoRetry, true);

        // Explicit RetryConditional without preconditions disables retries locally
        storage.retryOptions.idempotencyStrategy =
          IdempotencyStrategy.RetryConditional;
        proxiedFile.startResumableUpload_(duplexify());
        await proxiedFile.createResumableUpload();
        assert.strictEqual(
          capturedUploadCfgs[2].retryOptions?.autoRetry,
          false,
        );
        assert.strictEqual(
          capturedCreateUriCfgs[1].retryOptions?.autoRetry,
          false,
        );
        assert.strictEqual(storage.retryOptions.autoRetry, true);

        // Explicit RetryConditional with ifGenerationMatch keeps retries enabled
        proxiedFile.startResumableUpload_(duplexify(), {
          preconditionOpts: {ifGenerationMatch: 0},
        });
        await proxiedFile.createResumableUpload({
          preconditionOpts: {ifGenerationMatch: 0},
        });
        assert.strictEqual(capturedUploadCfgs[3].retryOptions?.autoRetry, true);
        assert.strictEqual(
          capturedCreateUriCfgs[2].retryOptions?.autoRetry,
          true,
        );

        // Generation-pinned Files (including generation: 0) keep retries enabled under explicit RetryConditional
        for (const generation of [0, 123]) {
          const genFile = new ResumableProxiedFile(
            new Bucket(storage, 'bucket-name'),
            `gen-${generation}`,
            {generation},
          );
          const uploadIndex = capturedUploadCfgs.length;
          const createUriIndex = capturedCreateUriCfgs.length;
          genFile.startResumableUpload_(duplexify());
          await genFile.createResumableUpload();
          assert.strictEqual(
            capturedUploadCfgs[uploadIndex].retryOptions?.autoRetry,
            true,
          );
          assert.strictEqual(
            capturedCreateUriCfgs[createUriIndex].retryOptions?.autoRetry,
            true,
          );
        }

        // RetryNever still disables retries even on a generation-pinned File
        storage.retryOptions.idempotencyStrategy =
          IdempotencyStrategy.RetryNever;
        const retryNeverGenFile = new ResumableProxiedFile(
          new Bucket(storage, 'bucket-name'),
          'gen-never',
          {generation: 0},
        );
        const neverUploadIndex = capturedUploadCfgs.length;
        const neverCreateUriIndex = capturedCreateUriCfgs.length;
        retryNeverGenFile.startResumableUpload_(duplexify());
        await retryNeverGenFile.createResumableUpload();
        assert.strictEqual(
          capturedUploadCfgs[neverUploadIndex].retryOptions?.autoRetry,
          false,
        );
        assert.strictEqual(
          capturedCreateUriCfgs[neverCreateUriIndex].retryOptions?.autoRetry,
          false,
        );
      });
    });
  });

  describe('startSimpleUpload_', () => {
    it('should forward maxRetries and set maxRetries: 0 only when retries are disallowed', async () => {
      const captured: StorageRequestOptions[] = [];
      file.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts: StorageRequestOptions) => {
          captured.push(reqOpts);
          return Promise.resolve({});
        });

      // Default implicit RetryConditional: retries enabled without precondition
      await file.startSimpleUpload_(duplexify(), {});
      assert.strictEqual(captured[0].maxRetries, undefined);

      // Explicit options.maxRetries is forwarded
      await file.startSimpleUpload_(duplexify(), {maxRetries: 0});
      assert.strictEqual(captured[1].maxRetries, 0);

      // Explicit RetryConditional without precondition disables retries
      file.storage.retryOptions.idempotencyStrategy =
        IdempotencyStrategy.RetryConditional;
      await file.startSimpleUpload_(duplexify(), {});
      assert.strictEqual(captured[2].maxRetries, 0);

      // Explicit RetryConditional with ifGenerationMatch keeps retries enabled
      await file.startSimpleUpload_(duplexify(), {
        preconditionOpts: {ifGenerationMatch: 0},
      });
      assert.strictEqual(captured[3].maxRetries, undefined);

      // Generation-pinned Files (including generation: 0) retain retries under explicit RetryConditional
      for (const generation of [0, 123]) {
        const genFile = new File(BUCKET, `gen-file-${generation}`, {
          generation,
        });
        const idx = captured.length;
        await genFile.startSimpleUpload_(duplexify(), {});
        assert.strictEqual(
          captured[idx].queryParameters?.ifGenerationMatch,
          generation,
        );
        assert.strictEqual(captured[idx].maxRetries, undefined);
      }
    });

    it('should get a writable stream', async done => {
      file.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
        done();
      });

      await file.startSimpleUpload_(duplexify());
    });

    it('should pass the required arguments', async () => {
      const options = {
        metadata: {},
        predefinedAcl: undefined,
        private: true,
        public: true,
        timeout: 99,
      };

      file.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((options_: StorageRequestOptions) => {
          assert.deepStrictEqual(options_.queryParameters, {
            name: file.name,
            predefinedAcl: 'private',
            uploadType: 'multipart',
          });
          assert.strictEqual(options_.responseType, 'json');
          assert.strictEqual(options_.method, 'POST');
          assert.strictEqual(options_.timeout, options.timeout);
          assert.strictEqual(
            options_.url,
            'https://storage.googleapis.com/upload/storage/v1/b/' +
              file.bucket.name +
              '/o',
          );
          return Promise.resolve({});
        });

      await file.startSimpleUpload_(duplexify(), options);
    });

    it('should set predefinedAcl when public: true', async () => {
      file.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((options_: StorageRequestOptions) => {
          assert.strictEqual(
            options_.queryParameters?.predefinedAcl,
            'publicRead',
          );
          return Promise.resolve({});
        });

      await file.startSimpleUpload_(duplexify(), {public: true});
    });

    it('should set predefinedAcl when private: true', async () => {
      file.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((options_: StorageRequestOptions) => {
          assert.strictEqual(
            options_.queryParameters?.predefinedAcl,
            'private',
          );
          return Promise.resolve({});
        });

      await file.startSimpleUpload_(duplexify(), {private: true});
    });

    it('should send query.ifGenerationMatch if File has one', async () => {
      const versionedFile = new File(BUCKET, 'new-file.txt', {generation: 1});
      file.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((options: StorageRequestOptions) => {
          assert.strictEqual(options.queryParameters?.ifGenerationMatch, 1);
        })
        .resolves({});

      await versionedFile.startSimpleUpload_(duplexify(), {});
    });

    it('should send query.kmsKeyName if File has one', async () => {
      file.kmsKeyName = 'kms-key-name';
      file.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((options: StorageRequestOptions) => {
          assert.strictEqual(
            options.queryParameters?.kmsKeyName,
            file.kmsKeyName,
          );
        })
        .resolves({});

      await file.startSimpleUpload_(duplexify(), {});
    });

    it('should send userProject if set', async () => {
      const options = {
        userProject: 'user-project-id',
      };
      file.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((options_: StorageRequestOptions) => {
          assert.strictEqual(
            options_.queryParameters?.userProject,
            options.userProject,
          );
        })
        .resolves({});

      await file.startSimpleUpload_(duplexify(), options);
    });

    it('should pass the invocationId to the storageTransport', async () => {
      const options: CreateWriteStreamOptionsInternal = {
        invocationId: 'test-uuid-1234',
        userProject: 'user-project-id',
      };
      file.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((options_: StorageRequestOptions) => {
          assert.strictEqual(
            options_.queryParameters?.userProject,
            options.userProject,
          );
          assert.strictEqual(options_.invocationId, options.invocationId);
        })
        .resolves({});

      await file.startSimpleUpload_(duplexify(), options);
    });

    it('should pass highWaterMark if set', () => {
      const options: CreateWriteStreamOptions = {
        highWaterMark: 12345,
      };
      const dup = duplexify();
      let setWritableStream: Duplex | undefined;
      dup.setWritable = sandbox.stub().callsFake((stream: Duplex) => {
        setWritableStream = stream;
      });
      const makeRequestStub = sandbox
        .stub()
        .callsFake((options_: StorageRequestOptions) => {
          const mediaPart = options_.multipart?.[1];
          assert.strictEqual(mediaPart?.content, setWritableStream);
          assert.strictEqual(
            setWritableStream?.writableHighWaterMark,
            options.highWaterMark,
          );
          assert.strictEqual(
            setWritableStream?.readableHighWaterMark,
            options.highWaterMark,
          );
          return Promise.resolve({} as GaxiosResponse);
        });
      file.storageTransport.makeRequest = makeRequestStub;

      file.startSimpleUpload_(dup, options);
      assert.strictEqual(makeRequestStub.calledOnce, true);
    });

    it('should set reqOpts.maxRetries to 0 when unguarded under RetryConditional or under RetryNever', async () => {
      const originalStrategy = file.storage.retryOptions.idempotencyStrategy;
      try {
        file.storage.retryOptions.idempotencyStrategy =
          IdempotencyStrategy.RetryConditional;
        const makeRequestStub = sandbox.stub().resolves({});
        file.storageTransport.makeRequest = makeRequestStub;

        // Unguarded under RetryConditional -> maxRetries = 0
        await file.startSimpleUpload_(duplexify(), {});
        assert.strictEqual(makeRequestStub.getCall(0).args[0].maxRetries, 0);

        // Guarded with ifGenerationMatch under RetryConditional -> maxRetries left undefined
        await file.startSimpleUpload_(duplexify(), {
          preconditionOpts: {ifGenerationMatch: 0},
        });
        assert.strictEqual(
          makeRequestStub.getCall(1).args[0].maxRetries,
          undefined,
        );

        // Explicit options.maxRetries = 0 (used by File#save / Bucket#upload) -> maxRetries = 0
        await file.startSimpleUpload_(duplexify(), {
          preconditionOpts: {ifGenerationMatch: 0},
          maxRetries: 0,
        });
        assert.strictEqual(makeRequestStub.getCall(2).args[0].maxRetries, 0);

        // Guarded under RetryNever -> maxRetries = 0
        file.storage.retryOptions.idempotencyStrategy =
          IdempotencyStrategy.RetryNever;
        await file.startSimpleUpload_(duplexify(), {
          preconditionOpts: {ifGenerationMatch: 0},
        });
        assert.strictEqual(makeRequestStub.getCall(3).args[0].maxRetries, 0);
      } finally {
        file.storage.retryOptions.idempotencyStrategy = originalStrategy;
      }
    });

    describe('request', () => {
      describe('error', () => {
        const error = new Error('Error.');

        beforeEach(() => {
          file.storageTransport.makeRequest = sandbox
            .stub()
            .callsFake((_reqOpts, callback) => {
              setImmediate(() => callback(error));
              return Promise.resolve();
            });
        });

        it('should destroy the stream', done => {
          const stream = duplexify();
          file.startSimpleUpload_(stream);

          stream.on('error', (err: Error) => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            assert.strictEqual((stream as any).destroyed, true);
            assert.strictEqual(err, error);
            done();
          });
        });
      });

      describe('success', () => {
        const body = {};
        const resp = {};

        beforeEach(() => {
          file.storageTransport.makeRequest = sandbox
            .stub()
            .resolves({data: body, resp});
        });

        it('should set the metadata', () => {
          const stream = duplexify();

          file.startSimpleUpload_(stream);

          assert.deepEqual(file.metadata, body);
        });

        it('should emit the response', () => {
          const stream = duplexify();

          stream.on('response', resp_ => {
            assert.strictEqual(resp_, resp);
          });

          file.startSimpleUpload_(stream);
        });

        it('should emit complete', async () => {
          const stream = duplexify();

          stream.on('complete', () => {});

          await file.startSimpleUpload_(stream);
          stream.end();
        });

        it('should not emit complete or update metadata if stream is destroyed before completion', () => {
          const initialMetadata = {name: 'initial-name'};
          const responseMetadata = {name: 'updated-name', generation: '123'};
          const response = {status: 200, data: responseMetadata};
          file.metadata = initialMetadata;

          let transportCallback:
            | ((
                err: GaxiosError | null,
                body?: unknown,
                resp?: unknown,
              ) => void)
            | undefined;

          file.storageTransport.makeRequest = sandbox
            .stub()
            .callsFake((_reqOpts, cb) => {
              transportCallback = cb;
              return Promise.resolve(response);
            });

          const dup = duplexify();
          let completeEmitted = false;
          let metadataEmitted = false;
          let responseEmitted = false;
          dup.on('complete', () => {
            completeEmitted = true;
          });
          dup.on('metadata', () => {
            metadataEmitted = true;
          });
          dup.on('response', () => {
            responseEmitted = true;
          });

          file.startSimpleUpload_(dup);
          assert.ok(transportCallback, 'Expected makeRequest callback');

          dup.destroy();
          assert.strictEqual(dup.destroyed, true);

          transportCallback(null, responseMetadata, response);

          assert.strictEqual(completeEmitted, false);
          assert.strictEqual(metadataEmitted, false);
          assert.strictEqual(responseEmitted, false);
          assert.deepStrictEqual(file.metadata, initialMetadata);
        });
      });
    });
  });

  describe('disableAutoRetryConditionallyIdempotent_', () => {
    let originalAutoRetry: boolean | undefined;
    let originalStrategy: IdempotencyStrategy | undefined;

    beforeEach(() => {
      originalAutoRetry = file.storage.retryOptions.autoRetry;
      originalStrategy = file.storage.retryOptions.idempotencyStrategy;
      file.storage.retryOptions.autoRetry = true;
      file.storage.retryOptions.idempotencyStrategy =
        IdempotencyStrategy.RetryConditional;
    });

    afterEach(() => {
      file.storage.retryOptions.autoRetry = originalAutoRetry;
      file.storage.retryOptions.idempotencyStrategy = originalStrategy;
    });

    it('should disable autoRetry for delete when ifGenerationMatch is absent', () => {
      file.disableAutoRetryConditionallyIdempotent_(
        {},
        AvailableServiceObjectMethods.delete,
      );
      assert.strictEqual(file.storage.retryOptions.autoRetry, false);
    });

    it('should preserve autoRetry for delete when reqOpts.queryParameters.ifGenerationMatch is set', () => {
      file.disableAutoRetryConditionallyIdempotent_(
        {reqOpts: {queryParameters: {ifGenerationMatch: 0}}},
        AvailableServiceObjectMethods.delete,
      );
      assert.strictEqual(file.storage.retryOptions.autoRetry, true);
    });

    it('should preserve autoRetry for delete when instancePreconditionOpts.ifGenerationMatch is set', () => {
      const guardedFile = new File(BUCKET, FILE_NAME, {
        preconditionOpts: {ifGenerationMatch: 0},
      });
      guardedFile.disableAutoRetryConditionallyIdempotent_(
        {},
        AvailableServiceObjectMethods.delete,
      );
      assert.strictEqual(guardedFile.storage.retryOptions.autoRetry, true);
    });

    it('should disable autoRetry for setMetadata when ifMetagenerationMatch is absent', () => {
      file.disableAutoRetryConditionallyIdempotent_(
        {},
        AvailableServiceObjectMethods.setMetadata,
      );
      assert.strictEqual(file.storage.retryOptions.autoRetry, false);
    });

    it('should preserve autoRetry for setMetadata when reqOpts.queryParameters.ifMetagenerationMatch is set', () => {
      file.disableAutoRetryConditionallyIdempotent_(
        {reqOpts: {queryParameters: {ifMetagenerationMatch: 0}}},
        AvailableServiceObjectMethods.setMetadata,
      );
      assert.strictEqual(file.storage.retryOptions.autoRetry, true);
    });

    it('should preserve autoRetry for setMetadata when instancePreconditionOpts.ifMetagenerationMatch is set', () => {
      const guardedFile = new File(BUCKET, FILE_NAME, {
        preconditionOpts: {ifMetagenerationMatch: 0},
      });
      guardedFile.disableAutoRetryConditionallyIdempotent_(
        {},
        AvailableServiceObjectMethods.setMetadata,
      );
      assert.strictEqual(guardedFile.storage.retryOptions.autoRetry, true);
    });

    it('should disable autoRetry when IdempotencyStrategy is RetryNever even with preconditions', () => {
      file.storage.retryOptions.idempotencyStrategy =
        IdempotencyStrategy.RetryNever;

      file.disableAutoRetryConditionallyIdempotent_(
        {reqOpts: {queryParameters: {ifGenerationMatch: 0}}},
        AvailableServiceObjectMethods.delete,
      );
      assert.strictEqual(file.storage.retryOptions.autoRetry, false);

      file.storage.retryOptions.autoRetry = true;
      file.disableAutoRetryConditionallyIdempotent_(
        {reqOpts: {queryParameters: {ifMetagenerationMatch: 0}}},
        AvailableServiceObjectMethods.setMetadata,
      );
      assert.strictEqual(file.storage.retryOptions.autoRetry, false);
    });
  });

  describe('setUserProject', () => {
    it('should call the parent setUserProject function', done => {
      const userProject = 'grape-spaceship-123';

      file.parent.setUserProject = function (userProject_: string) {
        assert.strictEqual(this, file);
        assert.strictEqual(userProject_, userProject);
        done();
      };

      file.setUserProject(userProject);
    });
  });

  describe('from', () => {
    it('should create a File object from a gs:// formatted URL', () => {
      const gsUrl = 'gs://mybucket/myfile';
      const result = File.from(gsUrl, STORAGE);

      assert(result);
      assert.strictEqual(result.bucket.name, 'mybucket');
      assert.strictEqual(result.name, 'myfile');
    });

    it('should create a File object from a gs:// formatted URL including a folder', () => {
      const gsUrl = 'gs://mybucket/myfolder/myfile';
      const result = File.from(gsUrl, STORAGE);

      assert(result);
      assert.strictEqual(result.bucket.name, 'mybucket');
      assert.strictEqual(result.name, 'myfolder/myfile');
    });

    it('should create a File object from a https:// formatted URL', () => {
      const httpsUrl = 'https://storage.googleapis.com/mybucket/myfile';
      const result = File.from(httpsUrl, STORAGE);

      assert(result);
      assert.strictEqual(result.bucket.name, 'mybucket');
      assert.strictEqual(result.name, 'myfile');
    });

    it('should create a File object from a https:// formatted URL including a folder', () => {
      const httpsUrl =
        'https://storage.googleapis.com/mybucket/myfolder/myfile';
      const result = File.from(httpsUrl, STORAGE);

      assert(result);
      assert.strictEqual(result.bucket.name, 'mybucket');
      assert.strictEqual(result.name, 'myfolder/myfile');
    });

    it('should throw an error when invoked with an incorrectly formatted URL', () => {
      const invalidUrl = 'https://storage.com/mybucket/myfile';

      assert.throws(() => File.from(invalidUrl, STORAGE));
    });

    for (const invalidName of ['.', '..']) {
      it(`should throw when gs:// URL has dot-only object name "${invalidName}"`, () => {
        assert.throws(
          () => File.from(`gs://mybucket/${invalidName}`, STORAGE),
          {
            message: FileExceptionMessages.INVALID_FILE_NAME,
          },
        );
      });

      it(`should throw when https:// URL has dot-only object name "${invalidName}"`, () => {
        assert.throws(
          () =>
            File.from(
              `https://storage.googleapis.com/mybucket/${invalidName}`,
              STORAGE,
            ),
          {
            message: FileExceptionMessages.INVALID_FILE_NAME,
          },
        );
      });
    }

    it('should pass FileOptions to the created File', () => {
      const result = File.from(
        'https://storage.googleapis.com/mybucket/myfile',
        STORAGE,
        {generation: 1},
      );

      assert(result);
      assert.strictEqual(result.bucket.name, 'mybucket');
      assert.strictEqual(result.name, 'myfile');
      assert.strictEqual(result.generation, 1);
    });

    it('should parse an https url whose object name contains a gs scheme', () => {
      const httpsUrl =
        'https://storage.googleapis.com/mybucket/dir/gs://otherbucket/otherfile';
      const result = File.from(httpsUrl, STORAGE);

      assert(result);
      assert.strictEqual(result.bucket.name, 'mybucket');
      assert.strictEqual(result.name, 'dir/gs://otherbucket/otherfile');
    });

    const expectedInvalidUrlError =
      /URL string must be of format gs:\/\/bucket\/file or https:\/\/storage\.googleapis\.com\/bucket\/file/;
    const invalidUrlCases = [
      {
        description: 'a leading prefix before a gs:// url',
        url: 'https://example.com/gs://mybucket/myfile',
      },
      {
        description: 'a leading prefix before an https:// url',
        url: 'https://example.com/https://storage.googleapis.com/mybucket/myfile',
      },
      {
        description: 'trailing newline content after a gs:// url',
        url: 'gs://mybucket/myfile\nextra',
      },
      {
        description: 'trailing newline content after an https:// url',
        url: 'https://storage.googleapis.com/mybucket/myfile\nextra',
      },
      {
        description: 'an empty object name in a gs:// url',
        url: 'gs://mybucket/',
      },
      {
        description: 'an empty object name in an https:// url',
        url: 'https://storage.googleapis.com/mybucket/',
      },
      {
        description: 'an http:// scheme',
        url: 'http://storage.googleapis.com/mybucket/myfile',
      },
      {
        description: 'non-literal dot characters in the host',
        url: 'https://storageXgoogleapisXcom/mybucket/myfile',
      },
      {
        description: 'uppercase characters in the bucket name',
        url: 'gs://MyBucket/myfile',
      },
    ];

    for (const {description, url} of invalidUrlCases) {
      it(`should reject a url with ${description}`, () => {
        assert.throws(() => File.from(url, STORAGE), expectedInvalidUrlError);
      });
    }
  });

  describe('dot-only object name protection', () => {
    let realStorage: Storage;
    let realBucket: Bucket;
    let authRequestStub: sinon.SinonStub;
    let authSignStub: sinon.SinonStub;
    let authCredentialsStub: sinon.SinonStub;
    let gaxiosRequestStub: sinon.SinonStub;

    beforeEach(() => {
      const authClient = new GoogleAuth();
      authRequestStub = sandbox
        .stub(authClient, 'request')
        .resolves({data: {}, headers: new Map()} as unknown as GaxiosResponse);
      sandbox.stub(authClient, 'getClient').resolves();
      sandbox.stub(authClient, 'getProjectId').resolves(PROJECT_ID);
      authSignStub = sandbox.stub(authClient, 'sign').resolves('signed');
      authCredentialsStub = sandbox
        .stub(authClient, 'getCredentials')
        .resolves({client_email: 'test@example.com'});
      gaxiosRequestStub = sandbox
        .stub(Gaxios.prototype, 'request')
        .resolves({data: {}, headers: new Map()} as unknown as GaxiosResponse);

      realStorage = new Storage({projectId: PROJECT_ID, authClient});
      realBucket = realStorage.bucket('my-bucket');
    });

    for (const invalidName of ['.', '..']) {
      it(`should reject bucket.file("${invalidName}") upfront before any ACL or restore request`, () => {
        assert.throws(() => realBucket.file(invalidName), {
          message: FileExceptionMessages.INVALID_FILE_NAME,
        });
        assert.throws(
          () => realBucket.file([invalidName] as unknown as string),
          {
            message: FileExceptionMessages.INVALID_FILE_NAME,
          },
        );
        assert.strictEqual(authRequestStub.called, false);
        assert.strictEqual(gaxiosRequestStub.called, false);
      });

      it(`should block makePublic, acl methods, restore, and URL builders when file.name is mutated to "${invalidName}"`, async () => {
        const mutatedFile = realBucket.file('safe-name');
        mutatedFile.name = invalidName;

        await assert.rejects(mutatedFile.makePublic(), {
          message: FileExceptionMessages.INVALID_FILE_NAME,
        });
        await assert.rejects(mutatedFile.acl.get(), {
          message: FileExceptionMessages.INVALID_FILE_NAME,
        });
        await assert.rejects(
          mutatedFile.acl.add({entity: 'allUsers', role: 'READER'}),
          {
            message: FileExceptionMessages.INVALID_FILE_NAME,
          },
        );
        await assert.rejects(
          mutatedFile.acl.update({entity: 'allUsers', role: 'READER'}),
          {
            message: FileExceptionMessages.INVALID_FILE_NAME,
          },
        );
        await assert.rejects(mutatedFile.acl.delete({entity: 'allUsers'}), {
          message: FileExceptionMessages.INVALID_FILE_NAME,
        });
        await assert.rejects(mutatedFile.restore({generation: 1}), {
          message: FileExceptionMessages.INVALID_FILE_NAME,
        });
        assert.throws(() => mutatedFile.publicUrl(), {
          message: FileExceptionMessages.INVALID_FILE_NAME,
        });
        assert.throws(() => mutatedFile.cloudStorageURI, {
          message: FileExceptionMessages.INVALID_FILE_NAME,
        });
        await assert.rejects(
          mutatedFile.getSignedUrl({
            action: 'read',
            expires: Date.now() + 60_000,
          }),
          {
            message: FileExceptionMessages.INVALID_FILE_NAME,
          },
        );
        await assert.rejects(mutatedFile.isPublic(), {
          message: FileExceptionMessages.INVALID_FILE_NAME,
        });
        await assert.rejects(mutatedFile.copy('dest-name'), {
          message: FileExceptionMessages.INVALID_FILE_NAME,
        });
        await assert.rejects(mutatedFile.moveFileAtomic('dest-name'), {
          message: FileExceptionMessages.INVALID_FILE_NAME,
        });

        await new Promise<void>((resolve, reject) => {
          const readStream = mutatedFile.createReadStream();
          readStream.on('error', err => {
            try {
              assert.strictEqual(
                err.message,
                FileExceptionMessages.INVALID_FILE_NAME,
              );
              resolve();
            } catch (assertionErr) {
              reject(assertionErr);
            }
          });
          readStream.on('end', () => {
            reject(new Error('Expected createReadStream to emit an error.'));
          });
          readStream.resume();
        });

        assert.strictEqual(authRequestStub.called, false);
        assert.strictEqual(authSignStub.called, false);
        assert.strictEqual(authCredentialsStub.called, false);
        assert.strictEqual(gaxiosRequestStub.called, false);
      });

      it(`should deliver "${invalidName}" validation errors to callbacks in makePublic, isPublic, getSignedUrl, copy, and moveFileAtomic`, async () => {
        const sourceFile = realBucket.file('safe-source');
        const mutatedDest = realBucket.file('safe-dest');
        mutatedDest.name = invalidName;
        const mutatedSource = realBucket.file('mutated-source');
        mutatedSource.name = invalidName;

        const expectInvalidCallback = (
          invoke: (cb: (err?: Error | null) => void) => void,
        ) =>
          new Promise<void>((resolve, reject) => {
            invoke(err => {
              try {
                assert.ok(err instanceof Error);
                assert.strictEqual(
                  err.message,
                  FileExceptionMessages.INVALID_FILE_NAME,
                );
                resolve();
              } catch (assertionErr) {
                reject(assertionErr);
              }
            });
          });

        await expectInvalidCallback(cb => mutatedSource.makePublic(cb));
        await expectInvalidCallback(cb => mutatedSource.isPublic(cb));
        await expectInvalidCallback(cb =>
          mutatedSource.getSignedUrl(
            {action: 'read', expires: Date.now() + 60_000},
            cb,
          ),
        );
        await expectInvalidCallback(cb => sourceFile.copy(invalidName, cb));
        await expectInvalidCallback(cb =>
          sourceFile.copy(`gs://my-bucket/${invalidName}`, cb),
        );
        await expectInvalidCallback(cb => sourceFile.copy(mutatedDest, cb));
        await expectInvalidCallback(cb => mutatedSource.copy('valid-dest', cb));
        await expectInvalidCallback(cb =>
          sourceFile.moveFileAtomic(invalidName, cb),
        );
        await expectInvalidCallback(cb =>
          sourceFile.moveFileAtomic(mutatedDest, cb),
        );
        await expectInvalidCallback(cb =>
          mutatedSource.moveFileAtomic('valid-dest', cb),
        );

        assert.strictEqual(authRequestStub.called, false);
        assert.strictEqual(authSignStub.called, false);
        assert.strictEqual(authCredentialsStub.called, false);
        assert.strictEqual(gaxiosRequestStub.called, false);
      });
    }

    it('should reject empty mutated file.name and bucket dot traversal in isPublic and copy without leaking autoRetry', async () => {
      realStorage.retryOptions.autoRetry = true;
      const freshBucket = realStorage.bucket('my-bucket');
      const mutatedEmpty = freshBucket.file('safe-name');
      mutatedEmpty.name = '';

      await assert.rejects(mutatedEmpty.makePublic(), {
        message: BucketExceptionMessages.SPECIFY_FILE_NAME,
      });

      const dotBucketFile = realStorage.bucket('..').file('foo');
      await assert.rejects(dotBucketFile.isPublic(), {
        message:
          "Invalid request URL: path cannot contain '.' or '..' segments.",
      });

      const validFile = freshBucket.file('valid-source');
      await assert.rejects(validFile.copy('gs://../dest'), {
        message:
          "Invalid request URL: path cannot contain '.' or '..' segments.",
      });
      assert.strictEqual(realStorage.retryOptions.autoRetry, true);

      await assert.rejects(dotBucketFile.moveFileAtomic('dest'), {
        message:
          "Invalid request URL: path cannot contain '.' or '..' segments.",
      });
      assert.strictEqual(realStorage.retryOptions.autoRetry, true);

      assert.strictEqual(authRequestStub.called, false);
      assert.strictEqual(gaxiosRequestStub.called, false);
    });

    for (const validName of ['.gitignore', 'folder/../file']) {
      it(`should resolve object-level ACL and restore URLs for valid dot-containing name "${validName}"`, async () => {
        const dotFile = realBucket.file(validName);
        const encoded = encodeURIComponent(validName);

        await dotFile.makePublic();
        await dotFile.acl.get();
        await dotFile.acl.add({entity: 'allUsers', role: 'READER'});
        await dotFile.acl.update({entity: 'allUsers', role: 'READER'});
        await dotFile.acl.delete({entity: 'allUsers'});
        await dotFile.restore({generation: 1});

        const calledUrls = authRequestStub
          .getCalls()
          .map(call => call.args[0].url as string);

        assert.deepStrictEqual(calledUrls, [
          `https://storage.googleapis.com/storage/v1/b/my-bucket/o/${encoded}/acl`,
          `https://storage.googleapis.com/storage/v1/b/my-bucket/o/${encoded}/acl`,
          `https://storage.googleapis.com/storage/v1/b/my-bucket/o/${encoded}/acl`,
          `https://storage.googleapis.com/storage/v1/b/my-bucket/o/${encoded}/acl/allUsers`,
          `https://storage.googleapis.com/storage/v1/b/my-bucket/o/${encoded}/acl/allUsers`,
          `https://storage.googleapis.com/storage/v1/b/my-bucket/o/${encoded}/restore`,
        ]);
        for (const calledUrl of calledUrls) {
          assert.notStrictEqual(
            calledUrl,
            'https://storage.googleapis.com/storage/v1/b/my-bucket/acl',
          );
          assert.notStrictEqual(
            calledUrl,
            'https://storage.googleapis.com/storage/v1/b/my-bucket/restore',
          );
        }
      });
    }
  });

  describe('non-resumable multipart streaming', () => {
    const UUID_BOUNDARY_REGEX =
      /^multipart\/related; boundary="([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"$/;

    beforeEach(() => {
      nock.enableNetConnect('127.0.0.1');
    });

    afterEach(() => {
      nock.disableNetConnect();
    });

    async function startServer(
      handler: (req: http.IncomingMessage, res: http.ServerResponse) => void,
    ): Promise<{server: http.Server; endpoint: string}> {
      const server = http.createServer(handler);
      await new Promise<void>(resolve =>
        server.listen(0, '127.0.0.1', resolve),
      );
      const {port} = server.address() as AddressInfo;
      return {server, endpoint: `http://127.0.0.1:${port}`};
    }

    async function closeServer(server: http.Server): Promise<void> {
      server.closeAllConnections?.();
      await new Promise<void>(resolve => server.close(() => resolve()));
    }

    function createLiveFile(endpoint: string, name = 'stream-test.bin'): File {
      const oauthClient = new OAuth2Client();
      oauthClient.setCredentials({
        access_token: 'test-token',
        expiry_date: Date.now() + 600_000,
      });
      const liveStorage = new Storage({
        apiEndpoint: endpoint,
        projectId: PROJECT_ID,
        authClient: oauthClient,
      });
      return liveStorage.bucket('test-bucket').file(name);
    }

    function extractMediaPart(body: Buffer, boundary: string): Buffer {
      const firstDelim = Buffer.from(`--${boundary}`);
      const secondBoundaryMarker = Buffer.from(`\r\n--${boundary}\r\n`);
      const part2Start = body.indexOf(secondBoundaryMarker, firstDelim.length);
      assert.notStrictEqual(part2Start, -1, 'Expected second multipart part');
      const headerEnd = body.indexOf(Buffer.from('\r\n\r\n'), part2Start);
      assert.notStrictEqual(headerEnd, -1, 'Expected part 2 header separator');
      const closing = body.indexOf(
        Buffer.from(`\r\n--${boundary}--`),
        headerEnd + 4,
      );
      assert.notStrictEqual(closing, -1, 'Expected closing boundary');
      return body.subarray(headerEnd + 4, closing);
    }

    it('createWriteStream({resumable: false}) should stream incrementally and preserve legacy boundary strings', async () => {
      let resolveFirstChunk!: () => void;
      const firstChunkReceived = new Promise<void>(resolve => {
        resolveFirstChunk = resolve;
      });
      const chunk1 = Buffer.from(
        'hello-===============storage_multipart_boundary==-',
      );
      const chunk2 = Buffer.from('world-end');
      const receivedChunks: Buffer[] = [];
      let receivedHeaders: http.IncomingHttpHeaders = {};
      let accumulated = '';

      const {server, endpoint} = await startServer((req, res) => {
        receivedHeaders = req.headers;
        req.on('data', (chunk: Buffer) => {
          receivedChunks.push(chunk);
          accumulated += chunk.toString('utf8');
          if (accumulated.includes('hello-')) {
            resolveFirstChunk();
          }
        });
        req.on('end', () => {
          res.writeHead(200, {'Content-Type': 'application/json'});
          res.end(JSON.stringify({name: 'stream-test.bin'}));
        });
      });

      try {
        const liveFile = createLiveFile(endpoint);
        const ws = liveFile.createWriteStream({
          resumable: false,
          validation: false,
        });
        const finished = new Promise<void>((resolve, reject) => {
          ws.once('finish', resolve);
          ws.once('error', reject);
        });

        ws.write(chunk1);
        // Proves bytes reach the server before the write stream ends.
        await Promise.race([
          firstChunkReceived,
          finished.then(() => {
            throw new Error('Stream finished before first chunk arrived');
          }),
        ]);
        ws.end(chunk2);
        await finished;

        assert.strictEqual(receivedHeaders['transfer-encoding'], 'chunked');
        assert.strictEqual(receivedHeaders['content-length'], undefined);
        const ctMatch =
          receivedHeaders['content-type']?.match(UUID_BOUNDARY_REGEX);
        assert.ok(ctMatch);
        const media = extractMediaPart(
          Buffer.concat(receivedChunks),
          ctMatch[1],
        );
        assert.deepStrictEqual(media, Buffer.concat([chunk1, chunk2]));
      } finally {
        await closeServer(server);
      }
    });

    it('createWriteStream({resumable: false}) should surface real HTTP 403 error on early server rejection', async () => {
      const {server, endpoint} = await startServer((req, res) => {
        let received = '';
        let responded = false;
        req.on('data', (chunk: Buffer) => {
          if (responded) {
            return;
          }
          received += chunk.toString('utf8');
          if (received.includes('early-403-chunk')) {
            responded = true;
            res.writeHead(403, {'Content-Type': 'application/json'});
            res.end(
              JSON.stringify({error: {code: 403, message: 'Access Denied'}}),
            );
          }
        });
      });

      try {
        const liveFile = createLiveFile(endpoint);
        const ws = liveFile.createWriteStream({
          resumable: false,
          validation: false,
        });

        const errPromise = new Promise<Error & {code?: number}>(resolve => {
          ws.once('error', err => resolve(err as Error & {code?: number}));
        });

        ws.write(Buffer.from('early-403-chunk'));

        const err = await errPromise;
        assert.strictEqual(err.code, 403);
        assert.strictEqual(err.message, 'Access Denied');
      } finally {
        await closeServer(server);
      }
    });

    it('file.save(asyncGenerator, {resumable: false}) should stream incrementally and reject cleanly on generator errors without stalling the event loop', async () => {
      let resolveFirstChunk!: () => void;
      const firstChunkReceived = new Promise<void>(resolve => {
        resolveFirstChunk = resolve;
      });
      let serverBody = '';
      let serverSawEnd = false;
      let requestIndex = 0;

      const {server, endpoint} = await startServer((req, res) => {
        const idx = ++requestIndex;
        if (idx === 1) {
          const chunks: Buffer[] = [];
          req.on('data', (chunk: Buffer) => {
            chunks.push(chunk);
            serverBody += chunk.toString('utf8');
            if (serverBody.includes('gen-part-1')) {
              resolveFirstChunk();
            }
          });
          req.on('end', () => {
            res.writeHead(200, {'Content-Type': 'application/json'});
            res.end(JSON.stringify({name: 'gen.bin'}));
          });
        } else {
          req.on('data', () => {});
          req.on('end', () => {
            serverSawEnd = true;
            res.writeHead(200, {'Content-Type': 'application/json'});
            res.end(JSON.stringify({name: 'gen-fail.bin'}));
          });
        }
      });

      try {
        const liveFile = createLiveFile(endpoint, 'gen.bin');

        // 1. Incremental streaming via async generator.
        const healthyGenerator = async function* () {
          yield Buffer.from('gen-part-1-');
          await firstChunkReceived;
          yield Buffer.from('gen-part-2');
        };
        await liveFile.save(healthyGenerator(), {
          resumable: false,
          validation: false,
        });
        assert.ok(serverBody.includes('gen-part-1-gen-part-2'));

        // 2. Failing async generator rejects cleanly without event-loop stalls.
        let maxTickLagMs = 0;
        let lastTick = Date.now();
        const ticker = setInterval(() => {
          const now = Date.now();
          maxTickLagMs = Math.max(maxTickLagMs, now - lastTick - 10);
          lastTick = now;
        }, 10);

        const failingGenerator = async function* () {
          for (let i = 0; i < 4; i++) {
            yield Buffer.alloc(1024 * 1024, 0x62);
          }
          throw new Error('generator boom');
        };

        try {
          await assert.rejects(
            liveFile.save(failingGenerator(), {
              resumable: false,
              validation: false,
            }),
            /generator boom/,
          );
        } finally {
          clearInterval(ticker);
        }

        assert.strictEqual(serverSawEnd, false);
        assert.ok(
          maxTickLagMs < 250,
          `Expected non-blocking error path, observed max event-loop lag ${maxTickLagMs}ms`,
        );
      } finally {
        await closeServer(server);
      }
    });

    it('file.save(string, {resumable: false}) should retry a 503 via AsyncRetry with a fresh multipart stream and consistent invocationId', async () => {
      const attempts: Array<{
        boundary: string;
        invocationId: string;
        media: string;
      }> = [];

      const {server, endpoint} = await startServer((req, res) => {
        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer) => chunks.push(chunk));
        req.on('end', () => {
          const ctMatch =
            req.headers['content-type']?.match(UUID_BOUNDARY_REGEX);
          assert.ok(ctMatch);
          const apiClient = String(req.headers['x-goog-api-client'] || '');
          const invMatch = apiClient.match(/gccl-invocation-id\/([a-f0-9-]+)/);
          assert.ok(invMatch);
          const media = extractMediaPart(
            Buffer.concat(chunks),
            ctMatch[1],
          ).toString('utf8');
          attempts.push({
            boundary: ctMatch[1],
            invocationId: invMatch[1],
            media,
          });
          if (attempts.length === 1) {
            res.writeHead(503, {'Content-Type': 'application/json'});
            res.end(
              JSON.stringify({
                error: {code: 503, message: 'Service Unavailable'},
              }),
            );
          } else {
            res.writeHead(200, {'Content-Type': 'application/json'});
            res.end(JSON.stringify({name: 'retry.txt'}));
          }
        });
      });

      try {
        const liveFile = createLiveFile(endpoint, 'retry.txt');
        await liveFile.save('retry-payload', {
          resumable: false,
          validation: false,
          preconditionOpts: {ifGenerationMatch: 0},
        });

        assert.strictEqual(attempts.length, 2);
        assert.strictEqual(attempts[0].media, 'retry-payload');
        assert.strictEqual(attempts[1].media, 'retry-payload');
        assert.strictEqual(attempts[0].invocationId, attempts[1].invocationId);
        assert.notStrictEqual(attempts[0].boundary, attempts[1].boundary);
      } finally {
        await closeServer(server);
      }
    });
  });
});
