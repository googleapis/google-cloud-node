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

import {util} from '../src/nodejs-common/index.js';
import assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {describe, it, before, beforeEach, after, afterEach} from 'mocha';
import {
  Bucket,
  Channel,
  CRC32C_DEFAULT_VALIDATOR_GENERATOR,
  CRC32CValidator,
  GaxiosError,
  GaxiosOptionsPrepared,
  TransferManager,
} from '../src/index.js';
import {
  Gaxios,
  GaxiosOptions,
  GaxiosResponse,
  instance as defaultGaxios,
} from 'gaxios';
import {
  Compute,
  DEFAULT_UNIVERSE,
  gcpMetadata,
  GoogleAuth,
  JWT,
  OAuth2Client,
  PassThroughClient,
} from 'google-auth-library';
import {Readable} from 'stream';
import * as sinon from 'sinon';
import {HmacKeyOptions} from '../src/hmacKey.js';
import {
  CreateHmacKeyOptions,
  GetBucketsRequest,
  GetHmacKeysOptions,
  Storage,
  StorageExceptionMessages,
} from '../src/storage.js';
import {SigningError} from '../src/signer.js';
import {StorageTransport} from '../src/storage-transport.js';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const hmacKeyModule = require('../src/hmacKey');

describe('Storage', () => {
  const PROJECT_ID = 'project-id';
  const BUCKET_NAME = 'new-bucket-name';

  let storage: Storage;
  let sandbox: sinon.SinonSandbox;
  let storageTransport: StorageTransport;
  let bucket: Bucket;
  let savedTopLevelUniverseEnv: string | undefined;

  before(() => {
    sandbox = sinon.createSandbox();
  });

  beforeEach(() => {
    savedTopLevelUniverseEnv = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    storageTransport = sandbox.createStubInstance(StorageTransport);
    storage = new Storage({projectId: PROJECT_ID});
    storage.storageTransport = storageTransport;
    bucket = new Bucket(storage, BUCKET_NAME);
  });

  afterEach(() => {
    sandbox.restore();
    if (savedTopLevelUniverseEnv === undefined) {
      delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    } else {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = savedTopLevelUniverseEnv;
    }
  });

  describe('instantiation', () => {
    it('should set publicly accessible properties', () => {
      const baseUrl = 'https://storage.googleapis.com/storage/v1';
      assert.strictEqual(storage.baseUrl, baseUrl);
      assert.strictEqual(storage.projectId, PROJECT_ID);
      assert.strictEqual(storage.storageTransport, storageTransport);
      assert.strictEqual(storage.name, '');
    });

    it('should propagate the apiEndpoint option', () => {
      const apiEndpoint = 'https://some.fake.endpoint';
      const storage = new Storage({
        projectId: PROJECT_ID,
        apiEndpoint,
      });
      assert.strictEqual(storage.baseUrl, `${apiEndpoint}/storage/v1`);
      assert.strictEqual(storage.apiEndpoint, `${apiEndpoint}`);
    });

    it('should not set `customEndpoint` if `apiEndpoint` matches default', () => {
      const apiEndpoint = 'https://storage.googleapis.com';
      const storage = new Storage({
        apiEndpoint,
      });

      assert.strictEqual(storage.apiEndpoint, apiEndpoint);
      assert.strictEqual(storage.customEndpoint, false);
    });

    it('should not set `customEndpoint` if `apiEndpoint` matches default (w/ universe domain)', () => {
      const universeDomain = 'my.universe';
      const apiEndpoint = `https://storage.${universeDomain}`;
      const storage = new Storage({
        apiEndpoint,
        universeDomain,
      });

      assert.strictEqual(storage.apiEndpoint, apiEndpoint);
      assert.strictEqual(storage.customEndpoint, false);
    });

    it('should propagate autoRetry in retryOptions', () => {
      const autoRetry = false;
      const storage = new Storage({
        projectId: PROJECT_ID,
        retryOptions: {autoRetry},
      });
      assert.strictEqual(storage.retryOptions.autoRetry, autoRetry);
    });

    it('should propagate retryDelayMultiplier', () => {
      const retryDelayMultiplier = 4;
      const storage = new Storage({
        projectId: PROJECT_ID,
        retryOptions: {retryDelayMultiplier},
      });
      assert.strictEqual(
        storage.retryOptions.retryDelayMultiplier,
        retryDelayMultiplier,
      );
    });

    it('should propagate totalTimeout', () => {
      const totalTimeout = 60;
      const storage = new Storage({
        projectId: PROJECT_ID,
        retryOptions: {totalTimeout},
      });
      assert.strictEqual(storage.retryOptions.totalTimeout, totalTimeout);
    });

    it('should propagate maxRetryDelay', () => {
      const maxRetryDelay = 640;
      const storage = new Storage({
        projectId: PROJECT_ID,
        retryOptions: {maxRetryDelay},
      });
      assert.strictEqual(storage.retryOptions.maxRetryDelay, maxRetryDelay);
    });

    it('should set correct defaults for retry configs', () => {
      const autoRetryDefault = true;
      const maxRetryDefault = 3;
      const retryDelayMultiplierDefault = 2;
      const totalTimeoutDefault = 600;
      const maxRetryDelayDefault = 64;
      const storage = new Storage({
        projectId: PROJECT_ID,
      });
      assert.strictEqual(storage.retryOptions.autoRetry, autoRetryDefault);
      assert.strictEqual(storage.retryOptions.maxRetries, maxRetryDefault);
      assert.strictEqual(
        storage.retryOptions.retryDelayMultiplier,
        retryDelayMultiplierDefault,
      );
      assert.strictEqual(
        storage.retryOptions.totalTimeout,
        totalTimeoutDefault,
      );
      assert.strictEqual(
        storage.retryOptions.maxRetryDelay,
        maxRetryDelayDefault,
      );
    });

    it('should propagate maxRetries in retryOptions', () => {
      const maxRetries = 1;
      const storage = new Storage({
        projectId: PROJECT_ID,
        retryOptions: {maxRetries},
      });
      assert.strictEqual(storage.retryOptions.maxRetries, maxRetries);
    });

    it('should set retryFunction', () => {
      const storage = new Storage({
        projectId: PROJECT_ID,
      });
      assert(storage.retryOptions.retryableErrorFn);
    });

    it('should retry a 502 error', () => {
      const storage = new Storage({
        projectId: PROJECT_ID,
      });
      const mockConfig = {
        method: 'GET',
        url: 'http://127.0.0.1/test',
        params: {},
        headers: {},
      } as unknown as GaxiosOptionsPrepared;

      const error = new GaxiosError('502 Error', mockConfig);
      error.status = 502;
      error.code = '502';

      assert.strictEqual(storage.retryOptions.retryableErrorFn!(error), true);
    });

    it('should not retry blank error', () => {
      const storage = new Storage({
        projectId: PROJECT_ID,
      });
      const error = new GaxiosError('', {} as GaxiosOptionsPrepared);
      assert.strictEqual(storage.retryOptions.retryableErrorFn!(error), false);
    });

    it('should retry a reset connection error', () => {
      const storage = new Storage({
        projectId: PROJECT_ID,
      });
      const error = new GaxiosError(
        'Connection Reset By Peer error',
        {} as GaxiosOptionsPrepared,
      );
      error.code = 'ECONNRESET';
      assert.strictEqual(storage.retryOptions.retryableErrorFn!(error), true);
    });

    it('should retry a broken pipe error', () => {
      const storage = new Storage({
        projectId: PROJECT_ID,
      });
      const error = new GaxiosError('Broken pipe', {} as GaxiosOptionsPrepared);
      error.code = 'EPIPE';
      assert.strictEqual(storage.retryOptions.retryableErrorFn!(error), true);
    });

    it('should retry a socket connection timeout', () => {
      const storage = new Storage({
        projectId: PROJECT_ID,
      });
      const mockConfig = {
        method: 'GET',
        url: 'http://127.0.0.1/test',
        headers: {},
      } as unknown as GaxiosOptionsPrepared;

      const error = new GaxiosError('socket connection timeout', mockConfig);

      error.code = 'ETIMEDOUT';
      assert.strictEqual(storage.retryOptions.retryableErrorFn!(error), true);
    });

    it('should not retry a 999 error', () => {
      const storage = new Storage({
        projectId: PROJECT_ID,
      });
      const error = new GaxiosError('999 Error', {} as GaxiosOptionsPrepared);
      error.status = 999;
      assert.strictEqual(storage.retryOptions.retryableErrorFn!(error), false);
    });

    it('should return false if reason and code are both undefined', () => {
      const storage = new Storage({
        projectId: PROJECT_ID,
      });
      const error = new GaxiosError(
        'error without a code',
        {} as GaxiosOptionsPrepared,
      );
      error.code = 'some error message';

      assert.strictEqual(storage.retryOptions.retryableErrorFn!(error), false);
    });

    it('should retry a 999 error if dictated by custom function', () => {
      const customRetryFunc = function (err?: GaxiosError) {
        if (err) {
          if ([999].indexOf(err.status!) !== -1) {
            return true;
          }
        }
        return false;
      };
      const storage = new Storage({
        projectId: PROJECT_ID,
        retryOptions: {retryableErrorFn: customRetryFunc},
      });
      const error = new GaxiosError('999 Error', {} as GaxiosOptionsPrepared);
      error.status = 999;
      assert.strictEqual(storage.retryOptions.retryableErrorFn!(error), true);
    });

    it('should set customEndpoint to true when using apiEndpoint', () => {
      const storage = new Storage({
        projectId: PROJECT_ID,
        apiEndpoint: 'https://apiendpoint',
      });

      assert.strictEqual(storage.customEndpoint, true);
    });

    it('should prepend apiEndpoint with default protocol', () => {
      const protocollessApiEndpoint = 'some.fake.endpoint';
      const storage = new Storage({
        projectId: PROJECT_ID,
        apiEndpoint: protocollessApiEndpoint,
      });
      assert.strictEqual(
        storage.baseUrl,
        `https://${protocollessApiEndpoint}/storage/v1`,
      );
      assert.strictEqual(
        storage.apiEndpoint,
        `https://${protocollessApiEndpoint}`,
      );
    });

    it('should strip trailing slash from apiEndpoint', () => {
      const apiEndpoint = 'https://some.fake.endpoint/';
      const storage = new Storage({
        projectId: PROJECT_ID,
        apiEndpoint,
      });
      assert.strictEqual(storage.baseUrl, `${apiEndpoint}storage/v1`);
      assert.strictEqual(storage.apiEndpoint, 'https://some.fake.endpoint');
    });

    it('should accept a `crc32cGenerator`', () => {
      const validator: CRC32CValidator = {
        validate: function (): boolean {
          throw new Error('Function not implemented.');
        },
        update: function (): void {
          throw new Error('Function not implemented.');
        },
      };
      const crc32cGenerator = () => {
        return validator;
      };

      const storage = new Storage({crc32cGenerator});
      assert.strictEqual(storage.crc32cGenerator, crc32cGenerator);
    });

    it('should use `CRC32C_DEFAULT_VALIDATOR_GENERATOR` by default', () => {
      assert.strictEqual(
        storage.crc32cGenerator,
        CRC32C_DEFAULT_VALIDATOR_GENERATOR,
      );
    });

    it('should accept and use a `universeDomain`', () => {
      const universeDomain = 'my-universe.com';

      const storage = new Storage({universeDomain});

      assert.equal(storage.apiEndpoint, `https://storage.${universeDomain}`);
    });

    describe('STORAGE_EMULATOR_HOST', () => {
      // Note: EMULATOR_HOST is an experimental configuration variable. Use apiEndpoint instead.
      const EMULATOR_HOST = 'https://internal.benchmark.com/path';
      before(() => {
        process.env.STORAGE_EMULATOR_HOST = EMULATOR_HOST;
      });

      after(() => {
        delete process.env.STORAGE_EMULATOR_HOST;
      });

      it('should set baseUrl to env var STORAGE_EMULATOR_HOST', () => {
        const storage = new Storage({
          projectId: PROJECT_ID,
        });

        assert.strictEqual(storage.baseUrl, EMULATOR_HOST);
        assert.strictEqual(
          storage.apiEndpoint,
          'https://internal.benchmark.com/path',
        );
      });

      it('should be overridden by apiEndpoint', () => {
        const storage = new Storage({
          projectId: PROJECT_ID,
          apiEndpoint: 'https://some.api.com',
        });

        assert.strictEqual(storage.baseUrl, EMULATOR_HOST);
        assert.strictEqual(storage.apiEndpoint, 'https://some.api.com');
      });

      it('should prepend default protocol and strip trailing slash', () => {
        const EMULATOR_HOST = 'internal.benchmark.com/path/';
        process.env.STORAGE_EMULATOR_HOST = EMULATOR_HOST;

        const storage = new Storage({
          projectId: PROJECT_ID,
        });

        assert.strictEqual(storage.baseUrl, EMULATOR_HOST);
        assert.strictEqual(
          storage.apiEndpoint,
          'https://internal.benchmark.com/path',
        );
      });

      it('should set customEndpoint to true', () => {
        const storage = new Storage({
          projectId: PROJECT_ID,
        });

        assert.strictEqual(storage.customEndpoint, true);
      });
    });
  });

  describe('bucket', () => {
    it('should throw if no name was provided', () => {
      assert.throws(() => {
        (storage.bucket(''), StorageExceptionMessages.BUCKET_NAME_REQUIRED);
      });
    });

    it('should accept a string for a name', () => {
      const newBucketName = 'new-bucket-name';
      const bucket = storage.bucket(newBucketName);
      assert(bucket instanceof Bucket);
      assert.strictEqual(bucket.name, newBucketName);
    });

    it('should optionally accept options', () => {
      const options = {
        userProject: 'grape-spaceship-123',
      };

      const bucket = storage.bucket('bucket-name', options);
      assert.strictEqual(bucket.userProject, options.userProject);
    });
  });

  describe('channel', () => {
    const ID = 'channel-id';
    const RESOURCE_ID = 'resource-id';

    it('should create a Channel object', () => {
      const channel = storage.channel(ID, RESOURCE_ID);

      assert(channel instanceof Channel);
      assert.strictEqual(channel.storageTransport, storage.storageTransport);
      assert.strictEqual(channel.metadata.id, ID);
      assert.strictEqual(channel.metadata.resourceId, RESOURCE_ID);
    });
  });

  describe('hmacKey', () => {
    let hmacKeyCtor: sinon.SinonSpy;
    beforeEach(() => {
      hmacKeyCtor = sandbox.spy(hmacKeyModule, 'HmacKey');
    });

    afterEach(() => {
      hmacKeyCtor.restore();
    });

    it('should throw if accessId is not provided', () => {
      assert.throws(() => {
        (storage.hmacKey(''), StorageExceptionMessages.HMAC_ACCESS_ID);
      });
    });

    it('should pass options object to HmacKey constructor', () => {
      const options: HmacKeyOptions = {projectId: 'hello-world'};
      storage.hmacKey('access-id', options);
      assert.deepStrictEqual(hmacKeyCtor.getCall(0).args, [
        storage,
        'access-id',
        options,
      ]);
    });
  });

  describe('createHmacKey', () => {
    const SERVICE_ACCOUNT_EMAIL = 'service-account@gserviceaccount.com';
    const ACCESS_ID = 'some-access-id';
    const metadataResponse = {
      accessId: ACCESS_ID,
      etag: 'etag',
      id: ACCESS_ID,
      projectId: 'project-id',
      serviceAccountEmail: SERVICE_ACCOUNT_EMAIL,
      state: 'ACTIVE',
      timeCreated: '20190101T00:00:00Z',
      updated: '20190101T00:00:00Z',
    };
    const response = {
      secret: 'my-secret',
      metadata: metadataResponse,
    };
    const OPTIONS: CreateHmacKeyOptions = {
      userProject: 'some-project',
    };

    let hmacKeyCtor: sinon.SinonSpy;
    beforeEach(() => {
      hmacKeyCtor = sandbox.spy(hmacKeyModule, 'HmacKey');
    });

    afterEach(() => {
      hmacKeyCtor.restore();
    });

    it('should make correct API request', async () => {
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          assert.strictEqual(reqOpts.method, 'POST');
          assert.strictEqual(
            reqOpts.url,
            `/storage/v1/projects/${storage.projectId}/hmacKeys`,
          );
          assert.strictEqual(
            reqOpts.queryParameters!.serviceAccountEmail,
            SERVICE_ACCOUNT_EMAIL,
          );
          callback(null, response);
          return Promise.resolve({data: response});
        });

      await storage.createHmacKey(SERVICE_ACCOUNT_EMAIL);
    });

    it('should throw without a serviceAccountEmail', async () => {
      await assert.rejects(
        storage.createHmacKey({} as unknown as string),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            StorageExceptionMessages.HMAC_SERVICE_ACCOUNT,
          );
          return true;
        },
      );
    });

    it('should throw when first argument is not a string', async () => {
      await assert.rejects(
        storage.createHmacKey({
          userProject: 'my-project',
        } as unknown as string),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            StorageExceptionMessages.HMAC_SERVICE_ACCOUNT,
          );
          return true;
        },
      );
    });

    it('should make request with method options as query parameter', async () => {
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          assert.deepStrictEqual(_reqOpts.queryParameters, {
            serviceAccountEmail: SERVICE_ACCOUNT_EMAIL,
            ...OPTIONS,
          });
          callback(null, response);
          return Promise.resolve({data: response});
        });

      await storage.createHmacKey(SERVICE_ACCOUNT_EMAIL, OPTIONS);
    });

    it('should not modify the options object', () => {
      storage.storageTransport.makeRequest = sandbox.stub().resolves(response);
      const originalOptions = Object.assign({}, OPTIONS);

      storage.createHmacKey(SERVICE_ACCOUNT_EMAIL, OPTIONS, err => {
        assert.ifError(err);
        assert.deepStrictEqual(OPTIONS, originalOptions);
      });
    });

    it('should invoke callback with a secret and an HmacKey instance', () => {
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(null, response);
          return Promise.resolve();
        });

      storage.createHmacKey(SERVICE_ACCOUNT_EMAIL, (err, hmacKey, secret) => {
        assert.ifError(err);
        assert.strictEqual(secret, response.secret);
        assert.deepStrictEqual(hmacKeyCtor.getCall(0).args, [
          storage,
          response.metadata.accessId,
          {projectId: response.metadata.projectId},
        ]);
        assert.strictEqual(hmacKey!.metadata, metadataResponse);
      });
    });

    it('should invoke callback with raw apiResponse', () => {
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(null, response, response);
          return Promise.reject();
        });

      storage.createHmacKey(
        SERVICE_ACCOUNT_EMAIL,
        (err, _hmacKey, _secret, apiResponse) => {
          assert.ifError(err);
          assert.strictEqual(apiResponse, response);
        },
      );
    });

    it('should execute callback with request error', () => {
      const error = new Error('Request error');
      const response = {success: false};
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(error, null, response);
          return Promise.resolve();
        });

      storage.createHmacKey(SERVICE_ACCOUNT_EMAIL, err => {
        assert.strictEqual(err, error);
      });
    });
  });

  describe('createBucket', () => {
    const METADATA = {a: 'b', c: {d: 'e'}};

    it('should make correct API request', done => {
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          const body = JSON.parse(reqOpts.body);
          assert.strictEqual(reqOpts.method, 'POST');
          assert.strictEqual(reqOpts.url, '/storage/v1/b');
          assert.strictEqual(
            reqOpts.queryParameters!.project,
            storage.projectId,
          );
          assert.strictEqual(body.name, BUCKET_NAME);
          callback(null);
          return Promise.resolve({});
        });

      storage.createBucket(BUCKET_NAME, done);
    });

    it('should accept a name, metadata and callback', done => {
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          const body = JSON.parse(reqOpts.body);
          assert.deepStrictEqual(
            body,
            Object.assign(METADATA, {name: BUCKET_NAME}),
          );
          callback(null, METADATA);
          return Promise.resolve(METADATA);
        });
      storage.bucket = (name: string) => {
        assert.strictEqual(name, BUCKET_NAME);
        return bucket;
      };
      storage.createBucket(BUCKET_NAME, METADATA, err => {
        assert.ifError(err);
        done();
      });
    });

    it('should accept a name and callback only', done => {
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(null);
          return Promise.resolve();
        });
      storage.createBucket(BUCKET_NAME, done);
    });

    it('should throw if no name is provided', async () => {
      await assert.rejects(storage.createBucket(''), (err: Error) => {
        assert.strictEqual(
          err.message,
          StorageExceptionMessages.BUCKET_NAME_REQUIRED_CREATE,
        );
        return true;
      });
    });

    it('should honor the userProject option', done => {
      const options = {
        userProject: 'grape-spaceship-123',
      };

      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(
            reqOpts.queryParameters!.userProject,
            options.userProject,
          );
          done();
        });

      storage.createBucket(BUCKET_NAME, options, assert.ifError);
    });

    it('should execute callback with bucket', () => {
      storage.bucket = () => {
        return bucket;
      };
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(null, METADATA);
          return Promise.resolve();
        });
      storage.createBucket(BUCKET_NAME, (err, buck) => {
        assert.ifError(err);
        assert.deepStrictEqual(buck, bucket);
        assert.deepStrictEqual(buck.metadata, METADATA);
      });
    });

    it('should execute callback on error', done => {
      const error = new Error('Error.');
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(error);
          return Promise.resolve();
        });
      storage.createBucket(BUCKET_NAME, err => {
        assert.strictEqual(err, error);
        done();
      });
    });

    it('should execute callback with apiResponse', () => {
      const resp = {success: true};
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(null, resp, resp);
          return Promise.resolve();
        });
      storage.createBucket(BUCKET_NAME, (err, bucket, apiResponse) => {
        assert.strictEqual(resp, apiResponse);
      });
    });

    it('should allow a user-specified storageClass', done => {
      const storageClass = 'nearline';
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          const body = JSON.parse(reqOpts.body);
          assert.strictEqual(body.storageClass, storageClass);
          done();
        });
      storage.createBucket(BUCKET_NAME, {storageClass}, done);
    });

    it('should allow settings `storageClass` to same value as provided storage class name', done => {
      const storageClass = 'coldline';
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          const body = JSON.parse(reqOpts.body);
          assert.strictEqual(body.storageClass, storageClass.toUpperCase());
          done();
        });

      assert.doesNotThrow(() => {
        storage.createBucket(
          BUCKET_NAME,
          {storageClass, [storageClass]: true},
          done,
        );
      });
    });

    it('should allow setting rpo', done => {
      const location = 'NAM4';
      const rpo = 'ASYNC_TURBO';
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          const body = JSON.parse(reqOpts.body);
          assert.strictEqual(body.location, location);
          assert.strictEqual(body.rpo, rpo);
          done();
        });
      storage.createBucket(BUCKET_NAME, {location, rpo}, done);
    });

    it('should throw when `storageClass` is set to different value than provided storageClass name', () => {
      assert.throws(() => {
        storage.createBucket(
          BUCKET_NAME,
          {
            storageClass: 'nearline',
            coldline: true,
          },
          assert.ifError,
        );
      }, /Both `coldline` and `storageClass` were provided./);
    });

    it('should allow enabling object retention', done => {
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(
            reqOpts.queryParameters!.enableObjectRetention,
            true,
          );
          done();
        });
      storage.createBucket(BUCKET_NAME, {enableObjectRetention: true}, done);
    });

    it('should allow enabling hierarchical namespace', done => {
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          const body = JSON.parse(reqOpts.body);
          assert.strictEqual(body.hierarchicalNamespace.enabled, true);
          done();
        });
      storage.createBucket(
        BUCKET_NAME,
        {hierarchicalNamespace: {enabled: true}},
        done,
      );
    });

    describe('storage classes', () => {
      it('should expand metadata.archive', done => {
        storage.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            const body = JSON.parse(reqOpts.body);
            assert.strictEqual(body.storageClass, 'ARCHIVE');
            done();
          });

        storage.createBucket(BUCKET_NAME, {archive: true}, assert.ifError);
      });

      it('should expand metadata.coldline', done => {
        storage.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            const body = JSON.parse(reqOpts.body);
            assert.strictEqual(body.storageClass, 'COLDLINE');
            done();
          });

        storage.createBucket(BUCKET_NAME, {coldline: true}, assert.ifError);
      });

      it('should expand metadata.dra', done => {
        storage.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            const body = JSON.parse(reqOpts.body);
            assert.strictEqual(
              body.storageClass,
              'DURABLE_REDUCED_AVAILABILITY',
            );
            done();
          });

        storage.createBucket(BUCKET_NAME, {dra: true}, assert.ifError);
      });

      it('should expand metadata.multiRegional', done => {
        storage.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            const body = JSON.parse(reqOpts.body);
            assert.strictEqual(body.storageClass, 'MULTI_REGIONAL');
            done();
          });

        storage.createBucket(
          BUCKET_NAME,
          {
            multiRegional: true,
          },
          assert.ifError,
        );
      });

      it('should expand metadata.nearline', done => {
        storage.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            const body = JSON.parse(reqOpts.body);
            assert.strictEqual(body.storageClass, 'NEARLINE');
            done();
          });

        storage.createBucket(BUCKET_NAME, {nearline: true}, assert.ifError);
      });

      it('should expand metadata.regional', done => {
        storage.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            const body = JSON.parse(reqOpts.body);
            assert.strictEqual(body.storageClass, 'REGIONAL');
            done();
          });

        storage.createBucket(BUCKET_NAME, {regional: true}, assert.ifError);
      });

      it('should expand metadata.standard', done => {
        storage.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            const body = JSON.parse(reqOpts.body);
            assert.strictEqual(body.storageClass, 'STANDARD');
            done();
          });

        storage.createBucket(BUCKET_NAME, {standard: true}, assert.ifError);
      });
    });

    describe('requesterPays', () => {
      it('should accept requesterPays setting', done => {
        const options = {
          requesterPays: true,
        };
        storage.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            const body = JSON.parse(reqOpts.body);
            assert.deepStrictEqual(body.billing, options);
            assert.strictEqual(body.requesterPays, undefined);
            done();
          });
        storage.createBucket(BUCKET_NAME, options, assert.ifError);
      });
    });
  });

  describe('getBuckets', () => {
    it('should get buckets without a query', done => {
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(reqOpts.url, '/storage/v1/b');
          assert.deepStrictEqual(reqOpts.queryParameters, {
            project: storage.projectId,
          });
          done();
        });
      storage.getBuckets(util.noop);
    });

    it('should get buckets with a query', done => {
      const token = 'next-page-token';
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.deepStrictEqual(reqOpts.queryParameters, {
            project: storage.projectId,
            maxResults: 5,
            pageToken: token,
          });
          done();
        });
      storage.getBuckets({maxResults: 5, pageToken: token}, util.noop);
    });

    it('should execute callback with error', () => {
      const error = new Error('Error.');
      const apiResponse = {};

      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(error, apiResponse);
          return Promise.resolve();
        });

      storage.getBuckets({}, err => {
        assert.strictEqual(err, error);
      });
    });

    it('should return nextQuery if more results exist', () => {
      const token = 'next-page-token';
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .resolves({data: {nextPageToken: token, items: []}});
      storage.getBuckets({maxResults: 5}, (err, results, nextQuery) => {
        const query = nextQuery as GetBucketsRequest;
        assert.strictEqual(query.pageToken, token);
        assert.strictEqual(query.maxResults, 5);
      });
    });

    it('should return null nextQuery if there are no more results', () => {
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .resolves({data: {items: []}});
      storage.getBuckets({maxResults: 5}, (err, results, nextQuery) => {
        assert.strictEqual(nextQuery, null);
      });
    });

    it('should return Bucket objects', () => {
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .resolves({data: {items: [{id: 'fake-bucket-name'}]}});
      storage.getBuckets((err, buckets) => {
        assert.ifError(err);
        assert(buckets[0] instanceof Bucket);
      });
    });

    it('should return apiResponse', () => {
      const resp = {items: [{id: 'fake-bucket-name'}]};
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .resolves({data: resp, resp});
      storage.getBuckets((err, buckets, nextQuery, apiResponse) => {
        assert.deepStrictEqual(resp, apiResponse);
      });
    });

    it('should populate returned Bucket object with metadata', () => {
      const bucketMetadata = {
        id: 'bucketname',
        contentType: 'x-zebra',
        metadata: {
          my: 'custom metadata',
        },
      };
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .resolves({data: {item: [bucketMetadata]}});
      storage.getBuckets((err, buckets) => {
        assert.ifError(err);
        assert.deepStrictEqual(buckets[0].metadata, bucketMetadata);
      });
    });

    describe('returnPartialSuccess', () => {
      it('should return unreachable when returnPartialSuccess is true', async () => {
        const unreachableList = ['projects/_/buckets/fail-bucket'];
        const itemsList = [{id: 'fake-bucket-name'}];
        const resp = {items: itemsList, unreachable: unreachableList};

        storage.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((config, callback) => {
            callback(null, resp, {status: 200});
            return Promise.resolve();
          });

        const [buckets] = await storage.getBuckets({
          returnPartialSuccess: true,
        });

        assert.strictEqual(buckets.length, 2);

        const reachableBucket = buckets.find(
          b => b.name === 'fake-bucket-name',
        );
        assert.ok(reachableBucket);
        assert.strictEqual(reachableBucket.unreachable, false);

        const unreachableBucket = buckets.find(b => b.name === 'fail-bucket');
        assert.ok(unreachableBucket);
        assert.strictEqual(unreachableBucket.unreachable, true);
      });

      it('should handle partial failure with zero reachable buckets', async () => {
        const unreachableList = ['projects/_/buckets/fail-bucket'];
        const resp = {items: [], unreachable: unreachableList};

        storage.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((config, callback) => {
            callback(null, resp, {status: 200});
            return Promise.resolve();
          });

        const [buckets] = await storage.getBuckets({
          returnPartialSuccess: true,
        });

        assert.strictEqual(buckets.length, 1);
        assert.strictEqual(buckets[0].name, 'fail-bucket');
        assert.strictEqual(buckets[0].unreachable, true);
        assert.deepStrictEqual(buckets[0].metadata, {});
      });

      it('should handle API success where zero items and zero unreachable items are returned', async () => {
        const resp = {items: [], unreachable: []};

        storage.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((config, callback) => {
            callback(null, resp, {status: 200});
            return Promise.resolve();
          });

        const [buckets] = await storage.getBuckets({
          returnPartialSuccess: true,
        });

        assert.strictEqual(buckets.length, 0);
      });
    });

    it('should list buckets with ipFilter summary', done => {
      const bucketsResponse = [
        {
          id: 'bucket-with-filter',
          name: 'bucket-with-filter',
          ipFilter: {
            mode: 'Enabled',
            allowCrossOrgVpcs: true,
            allowAllServiceAgentAccess: true,
          },
        },
        {
          id: 'bucket-without-filter',
          name: 'bucket-without-filter',
          location: 'US',
        },
      ];
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(
          (
            reqOpts: unknown,
            callback: (
              err: null,
              data: {items: typeof bucketsResponse},
              resp: unknown,
            ) => void,
          ) => {
            if (callback) {
              callback(null, {items: bucketsResponse}, {} as GaxiosResponse);
            }
            return Promise.resolve({
              data: {items: bucketsResponse},
            } as GaxiosResponse);
          },
        );

      storage.getBuckets((err: Error | null, buckets: Bucket[]) => {
        if (err) return done(err);

        const filteredBucket = buckets.find(
          (b: Bucket) => b.name === 'bucket-with-filter',
        )!;
        const normalBucket = buckets.find(
          (b: Bucket) => b.name === 'bucket-without-filter',
        )!;

        assert.ok(filteredBucket.metadata.ipFilter);
        assert.strictEqual(filteredBucket.metadata.ipFilter.mode, 'Enabled');
        assert.strictEqual(
          filteredBucket.metadata.ipFilter.allowCrossOrgVpcs,
          true,
        );

        assert.strictEqual(normalBucket.metadata.ipFilter, undefined);

        done();
      });
    });
  });

  describe('getHmacKeys', () => {
    const SERVICE_ACCOUNT_EMAIL = 'service-account@gserviceaccount.com';
    const ACCESS_ID = 'some-access-id';
    const metadataResponse = {
      accessId: ACCESS_ID,
      etag: 'etag',
      id: ACCESS_ID,
      projectId: 'project-id',
      serviceAccountEmail: SERVICE_ACCOUNT_EMAIL,
      state: 'ACTIVE',
      timeCreated: '20190101T00:00:00Z',
      updated: '20190101T00:00:00Z',
    };

    beforeEach(() => {
      storage.storageTransport.makeRequest = sandbox.stub().resolves({});
    });

    let hmacKeyCtor: sinon.SinonSpy;
    beforeEach(() => {
      hmacKeyCtor = sandbox.spy(hmacKeyModule, 'HmacKey');
    });

    afterEach(() => {
      hmacKeyCtor.restore();
    });

    it('should get HmacKeys without a query', done => {
      storage.storageTransport.makeRequest = sandbox.stub().callsFake(opts => {
        assert.strictEqual(
          opts.uri,
          `/storage/v1/projects/${storage.projectId}/hmacKeys`,
        );
        assert.deepStrictEqual(opts.queryParameters, {});
      });
      storage.getHmacKeys(() => {
        done();
      });
    });

    it('should get HmacKeys with a query', done => {
      const query = {
        maxResults: 5,
        pageToken: 'next-page-token',
        serviceAccountEmail: SERVICE_ACCOUNT_EMAIL,
        showDeletedKeys: false,
      };

      storage.storageTransport.makeRequest = sandbox.stub().callsFake(opts => {
        assert.strictEqual(
          opts.url,
          `/storage/v1/projects/${storage.projectId}/hmacKeys`,
        );
        assert.deepStrictEqual(opts.queryParameters, query);
        done();
      });
      storage.getHmacKeys(query, () => {
        done();
      });
    });

    it('should execute callback with error', () => {
      const error = new Error('Error.');
      const apiResponse = {};

      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(error, apiResponse);
          return Promise.resolve();
        });

      storage.getHmacKeys({}, err => {
        assert.strictEqual(err, error);
      });
    });

    it('should return nextQuery if more results exist', () => {
      const token = 'next-page-token';
      const query: GetHmacKeysOptions = {
        serviceAccountEmail: 'fake-email',
        autoPaginate: false,
      };
      const expectedNextQuery = Object.assign({}, query, {pageToken: token});
      const resp = {nextPageToken: token, items: []};
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .resolves({data: resp});

      storage.getHmacKeys(query, (err, _hmacKeys, nextQuery) => {
        assert.ifError(err);
        assert.deepStrictEqual(nextQuery, expectedNextQuery);
      });
    });

    it('should return null nextQuery if there are no more results', () => {
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .resolves({data: {item: []}});

      storage.getHmacKeys(
        {autoPaginate: false},
        (err, _hmacKeys, nextQuery) => {
          assert.ifError(err);
          assert.strictEqual(nextQuery, null);
        },
      );
    });

    it('should return apiResponse', () => {
      const resp = {items: [metadataResponse]};
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .resolves({data: resp, resp});

      storage.getHmacKeys((err, _hmacKeys, _nextQuery, apiResponse) => {
        assert.ifError(err);
        assert.deepStrictEqual(resp, apiResponse);
      });
    });

    it('should populate returned HmacKey object with accessId and metadata', () => {
      const resp = {item: [metadataResponse]};
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .resolves({data: resp});

      storage.getHmacKeys((err, hmacKeys) => {
        assert.ifError(err);
        assert.deepStrictEqual(hmacKeyCtor.getCall(0).args, [
          storage,
          metadataResponse.accessId,
          {projectId: metadataResponse.projectId},
        ]);
        assert.deepStrictEqual(hmacKeys![0].metadata, metadataResponse);
      });
    });
  });

  describe('getServiceAccount', () => {
    it('should make the correct request', done => {
      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(
            reqOpts.url,
            `/storage/v1/projects/${storage.projectId}/serviceAccount`,
          );
          assert.deepStrictEqual(reqOpts.queryParameters, {});
          done();
        });

      storage.getServiceAccount(assert.ifError);
    });

    it('should allow user options', done => {
      const options = {
        projectIdentifier: 'test-identifier',
        userProject: 'test-user-project',
      };

      storage.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.deepStrictEqual(reqOpts.queryParameters, options);
          done();
        });

      storage.getServiceAccount(options, assert.ifError);
    });

    describe('error', () => {
      const ERROR = new Error('Error.');
      const API_RESPONSE = {};

      beforeEach(() => {
        storage.storageTransport.makeRequest = sandbox
          .stub()
          .rejects({ERROR, data: API_RESPONSE, resp: API_RESPONSE});
      });

      it('should return the error and apiResponse', () => {
        storage.getServiceAccount((err, serviceAccount, apiResponse) => {
          assert.strictEqual(err, ERROR);
          assert.strictEqual(serviceAccount, null);
          assert.strictEqual(apiResponse, API_RESPONSE);
        });
      });
    });

    describe('success', () => {
      const API_RESPONSE = {};

      beforeEach(() => {
        storage.storageTransport.makeRequest = sandbox
          .stub()
          .resolves({data: API_RESPONSE, resp: API_RESPONSE});
      });

      it('should convert snake_case response to camelCase', () => {
        const apiResponse = {
          snake_case: true,
        };

        storage.storageTransport.makeRequest = sandbox
          .stub()
          .rejects({data: apiResponse, resp: apiResponse});

        storage.getServiceAccount((err, serviceAccount) => {
          assert.ifError(err);
          assert.strictEqual(serviceAccount!.snakeCase, apiResponse.snake_case);
          assert.strictEqual(serviceAccount!.snake_case, undefined);
        });
      });

      it('should return the serviceAccount and apiResponse', () => {
        storage.storageTransport.makeRequest = sandbox
          .stub()
          .resolves({data: API_RESPONSE, resp: API_RESPONSE});

        storage.getServiceAccount((err, serviceAccount, apiResponse) => {
          assert.ifError(err);
          assert.deepStrictEqual(serviceAccount, {});
          assert.strictEqual(apiResponse, API_RESPONSE);
        });
      });
    });
  });

  describe('universe domain', () => {
    const OTHER_UNIVERSE = 'example-universe.test';
    const MISMATCH =
      /does not match the universe domain found in the credentials/;
    const OTHER_UNIVERSE_CREDENTIALS = {
      type: 'service_account',
      client_email: 'test@example.iam.gserviceaccount.com',
      private_key: 'not-a-real-key',
      universe_domain: OTHER_UNIVERSE,
    };
    const DEFAULT_UNIVERSE_CREDENTIALS = {
      type: 'service_account',
      client_email: 'test@example.iam.gserviceaccount.com',
      private_key: 'not-a-real-key',
    };
    let otherStorage: Storage;
    let savedEmulatorEnv: string | undefined;

    beforeEach(() => {
      savedEmulatorEnv = process.env.STORAGE_EMULATOR_HOST;
      delete process.env.STORAGE_EMULATOR_HOST;

      otherStorage = new Storage({
        projectId: PROJECT_ID,
        credentials: OTHER_UNIVERSE_CREDENTIALS,
      });
    });

    afterEach(() => {
      if (savedEmulatorEnv === undefined) {
        delete process.env.STORAGE_EMULATOR_HOST;
      } else {
        process.env.STORAGE_EMULATOR_HOST = savedEmulatorEnv;
      }
    });

    it('should reject a request with credentials of another universe domain', async () => {
      await assert.rejects(otherStorage.getBuckets(), MISMATCH);
    });

    it('should reject a request with a client that was not created for the configured universe domain', async () => {
      const storage = new Storage({
        projectId: PROJECT_ID,
        authClient: new OAuth2Client(),
        universeDomain: OTHER_UNIVERSE,
      });

      await assert.rejects(storage.getBuckets(), MISMATCH);
    });

    it('should report the error to a callback', done => {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      otherStorage.bucket(BUCKET_NAME).getMetadata((err: Error | null) => {
        assert.match(err!.message, MISMATCH);
        done();
      });
    });

    it('should report the error when reading a file', async () => {
      await assert.rejects(
        otherStorage.bucket(BUCKET_NAME).file('file-name').download(),
        MISMATCH,
      );
    });

    describe('resolution and precedence', () => {
      function mismatchMessage(configured: string, found: string): string {
        return (
          `The configured universe domain (${configured}) does not match the universe domain found in the credentials (${found}). ` +
          "If you haven't configured the universe domain explicitly, googleapis.com is the default."
        );
      }

      function expectUniverseMismatch(expectedUniverse: string) {
        return {
          message: mismatchMessage(expectedUniverse, DEFAULT_UNIVERSE),
        };
      }

      async function assertBlankUniverseRejected(
        expectedUniverse: string,
        options: {universeDomain?: string} = {},
        checkResumableUpload = false,
      ) {
        const s = new Storage({
          projectId: PROJECT_ID,
          credentials: DEFAULT_UNIVERSE_CREDENTIALS,
          ...options,
        });
        assert.strictEqual(s.universeDomain, expectedUniverse);
        assert.strictEqual(
          s.apiEndpoint,
          `https://storage.${expectedUniverse}`,
        );
        await assert.rejects(
          s.getBuckets(),
          expectUniverseMismatch(expectedUniverse),
        );
        if (checkResumableUpload) {
          await assert.rejects(
            s.bucket(BUCKET_NAME).file('file-name').createResumableUpload(),
            expectUniverseMismatch(expectedUniverse),
          );
        }
      }

      it('should resolve from GOOGLE_CLOUD_UNIVERSE_DOMAIN when options are unset', async () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;

        const s = new Storage({
          projectId: PROJECT_ID,
          credentials: OTHER_UNIVERSE_CREDENTIALS,
        });

        assert.strictEqual(s.universeDomain, OTHER_UNIVERSE);
        assert.strictEqual(s.apiEndpoint, `https://storage.${OTHER_UNIVERSE}`);
        assert.strictEqual(
          s.baseUrl,
          `https://storage.${OTHER_UNIVERSE}/storage/v1`,
        );
        assert.strictEqual(s.customEndpoint, false);

        const requestStub = sandbox
          .stub(s.storageTransport.authClient, 'request')
          .resolves({data: {items: []}, headers: new Headers()} as never);

        await s.getBuckets();
        assert.strictEqual(requestStub.calledOnce, true);
        assert.strictEqual(
          requestStub.firstCall.args[0].url,
          `https://storage.${OTHER_UNIVERSE}/storage/v1/b`,
        );
      });

      it('should reject default-universe credentials when GOOGLE_CLOUD_UNIVERSE_DOMAIN is set', async () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;

        const s = new Storage({
          projectId: PROJECT_ID,
          credentials: DEFAULT_UNIVERSE_CREDENTIALS,
        });

        await assert.rejects(s.getBuckets(), MISMATCH);
      });

      it('should fall through to googleapis.com when GOOGLE_CLOUD_UNIVERSE_DOMAIN is empty', () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '';
        const emptyEnvStorage = new Storage({projectId: PROJECT_ID});
        assert.strictEqual(emptyEnvStorage.universeDomain, DEFAULT_UNIVERSE);
        assert.strictEqual(
          emptyEnvStorage.apiEndpoint,
          `https://storage.${DEFAULT_UNIVERSE}`,
        );
      });

      it('should preserve whitespace-only GOOGLE_CLOUD_UNIVERSE_DOMAIN and reject default credentials', async () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '   ';
        await assertBlankUniverseRejected('   ', {}, true);

        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '\t';
        await assertBlankUniverseRejected('\t');
      });

      it('should preserve explicit empty or whitespace-only universeDomain instead of falling back', async () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;
        await assertBlankUniverseRejected('', {universeDomain: ''}, true);
        await assertBlankUniverseRejected('   ', {universeDomain: '   '});
      });

      it('should reject default credentials when explicit empty universeDomain is paired with custom apiEndpoint', async () => {
        const s = new Storage({
          projectId: PROJECT_ID,
          universeDomain: '',
          apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
          credentials: DEFAULT_UNIVERSE_CREDENTIALS,
        });
        await assert.rejects(s.getBuckets(), expectUniverseMismatch(''));
      });

      it('should use GOOGLE_CLOUD_UNIVERSE_DOMAIN when universeDomain option is undefined', () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;
        const s = new Storage({
          projectId: PROJECT_ID,
          universeDomain: undefined,
        });
        assert.strictEqual(s.universeDomain, OTHER_UNIVERSE);
      });

      it('should prioritize universeDomain over GOOGLE_CLOUD_UNIVERSE_DOMAIN', () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env-universe.test';

        const explicitStorage = new Storage({
          projectId: PROJECT_ID,
          universeDomain: 'explicit-universe.test',
        });
        assert.strictEqual(
          explicitStorage.universeDomain,
          'explicit-universe.test',
        );
        assert.strictEqual(
          explicitStorage.apiEndpoint,
          'https://storage.explicit-universe.test',
        );
      });

      it('should allow explicit DEFAULT_UNIVERSE via universeDomain to override GOOGLE_CLOUD_UNIVERSE_DOMAIN', async () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;

        const defaultStorage = new Storage({
          projectId: PROJECT_ID,
          universeDomain: DEFAULT_UNIVERSE,
          credentials: OTHER_UNIVERSE_CREDENTIALS,
        });
        assert.strictEqual(defaultStorage.universeDomain, DEFAULT_UNIVERSE);
        assert.strictEqual(
          defaultStorage.apiEndpoint,
          `https://storage.${DEFAULT_UNIVERSE}`,
        );
        await assert.rejects(defaultStorage.getBuckets(), MISMATCH);
      });

      it('should reject default-universe credentials when GOOGLE_CLOUD_UNIVERSE_DOMAIN is non-default even with explicit default apiEndpoint', async () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;

        const s = new Storage({
          projectId: PROJECT_ID,
          apiEndpoint: `https://storage.${DEFAULT_UNIVERSE}`,
          useAuthWithCustomEndpoint: true,
          credentials: DEFAULT_UNIVERSE_CREDENTIALS,
        });
        assert.strictEqual(s.universeDomain, OTHER_UNIVERSE);
        assert.strictEqual(
          s.apiEndpoint,
          `https://storage.${DEFAULT_UNIVERSE}`,
        );
        assert.strictEqual(s.customEndpoint, true);
        await assert.rejects(s.getBuckets(), (err: Error) => {
          assert.strictEqual(
            err.message,
            mismatchMessage(OTHER_UNIVERSE, DEFAULT_UNIVERSE),
          );
          return true;
        });
      });

      it('should allow default-universe credentials with explicit default apiEndpoint when universeDomain is explicitly set to googleapis.com', async () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;

        const s = new Storage({
          projectId: PROJECT_ID,
          apiEndpoint: `https://storage.${DEFAULT_UNIVERSE}`,
          universeDomain: DEFAULT_UNIVERSE,
          credentials: DEFAULT_UNIVERSE_CREDENTIALS,
        });
        assert.strictEqual(s.universeDomain, DEFAULT_UNIVERSE);
        assert.strictEqual(
          s.apiEndpoint,
          `https://storage.${DEFAULT_UNIVERSE}`,
        );
        assert.strictEqual(s.customEndpoint, false);

        const req = sandbox
          .stub(s.storageTransport.authClient, 'request')
          .resolves({data: {items: []}, headers: new Headers()} as never);

        await s.getBuckets();
        assert.strictEqual(req.calledOnce, true);
      });

      const assertApiKeyBuckets = async (
        s: Storage,
        expectedUniverse: string,
      ) => {
        assert.strictEqual(s.universeDomain, expectedUniverse);
        assert.strictEqual(
          s.apiEndpoint,
          `https://storage.${expectedUniverse}`,
        );
        const req = sandbox
          .stub(s.storageTransport.gaxiosInstance, 'request')
          .resolves({
            status: 200,
            statusText: 'OK',
            data: {items: []},
            headers: new Headers(),
          } as never);

        await s.getBuckets();
        assert.strictEqual(req.calledOnce, true);
        const callOpts = req.firstCall.args[0];
        assert.ok(callOpts);
        assert.ok(
          callOpts.url
            ?.toString()
            .startsWith(`https://storage.${expectedUniverse}/`),
        );
        assert.strictEqual(
          new Headers(callOpts.headers).get('X-Goog-Api-Key'),
          'test-api-key',
        );
      };

      it('should allow API-key-only clients with explicit universeDomain', async () => {
        await assertApiKeyBuckets(
          new Storage({
            projectId: PROJECT_ID,
            apiKey: 'test-api-key',
            universeDomain: OTHER_UNIVERSE,
          }),
          OTHER_UNIVERSE,
        );
      });

      it('should allow API-key-only clients configured via clientOptions.apiKey with explicit universeDomain', async () => {
        await assertApiKeyBuckets(
          new Storage({
            projectId: PROJECT_ID,
            clientOptions: {apiKey: 'test-api-key'},
            universeDomain: OTHER_UNIVERSE,
          }),
          OTHER_UNIVERSE,
        );
      });

      it('should allow API-key-only clients with GOOGLE_CLOUD_UNIVERSE_DOMAIN', async () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;
        await assertApiKeyBuckets(
          new Storage({projectId: PROJECT_ID, apiKey: 'test-api-key'}),
          OTHER_UNIVERSE,
        );
      });

      it('should default API-key-only clients to googleapis.com when no universeDomain is configured', async () => {
        await assertApiKeyBuckets(
          new Storage({projectId: PROJECT_ID, apiKey: 'test-api-key'}),
          DEFAULT_UNIVERSE,
        );
      });

      it('should enforce universe validation when apiKey is combined with authClient', async () => {
        await assert.rejects(
          new Storage({
            projectId: PROJECT_ID,
            apiKey: 'test-api-key',
            authClient: new OAuth2Client(),
            universeDomain: OTHER_UNIVERSE,
          }).getBuckets(),
          MISMATCH,
        );
      });

      it('should reject PEM keyFilename credentials when a non-default universeDomain is configured', async () => {
        const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcs-pem-'));
        const pemFile = path.join(tmpDir, 'key.pem');
        try {
          fs.writeFileSync(
            pemFile,
            '-----BEGIN PRIVATE KEY-----\nfake-key\n-----END PRIVATE KEY-----\n',
          );
          const s = new Storage({
            projectId: PROJECT_ID,
            keyFilename: pemFile,
            universeDomain: OTHER_UNIVERSE,
          });

          await assert.rejects(s.getBuckets(), MISMATCH);
        } finally {
          fs.rmSync(tmpDir, {recursive: true, force: true});
        }
      });

      it('should preserve customEndpoint behavior and emit standard mismatch error for non-canonical default apiEndpoint', async () => {
        const nonCanonicalDefault = new Storage({
          projectId: PROJECT_ID,
          apiEndpoint: `storage.${DEFAULT_UNIVERSE}/`,
          useAuthWithCustomEndpoint: true,
          credentials: OTHER_UNIVERSE_CREDENTIALS,
        });
        assert.strictEqual(
          nonCanonicalDefault.universeDomain,
          DEFAULT_UNIVERSE,
        );
        assert.strictEqual(
          nonCanonicalDefault.apiEndpoint,
          `https://storage.${DEFAULT_UNIVERSE}`,
        );
        assert.strictEqual(nonCanonicalDefault.customEndpoint, true);
        await assert.rejects(nonCanonicalDefault.getBuckets(), (err: Error) => {
          assert.strictEqual(
            err.message,
            mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
          );
          return true;
        });
      });

      it('should preserve apiEndpoint precedence over resolved universe domain', () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;

        const customProxy = new Storage({
          projectId: PROJECT_ID,
          apiEndpoint: 'https://proxy.internal.test',
        });
        assert.strictEqual(customProxy.universeDomain, OTHER_UNIVERSE);
        assert.strictEqual(
          customProxy.apiEndpoint,
          'https://proxy.internal.test',
        );
        assert.strictEqual(customProxy.customEndpoint, true);
      });

      it('should preserve STORAGE_EMULATOR_HOST precedence over resolved universe domain', () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;
        process.env.STORAGE_EMULATOR_HOST = 'http://localhost:9000';

        const emulatorStorage = new Storage({projectId: PROJECT_ID});
        assert.strictEqual(emulatorStorage.universeDomain, OTHER_UNIVERSE);
        assert.strictEqual(
          emulatorStorage.apiEndpoint,
          'http://localhost:9000',
        );
        assert.strictEqual(emulatorStorage.baseUrl, 'http://localhost:9000');
        assert.strictEqual(emulatorStorage.customEndpoint, true);
      });

      it('should not mutate frozen clientOptions', () => {
        const frozenClientOptions = Object.freeze({quotaProjectId: 'my-proj'});
        const s = new Storage({
          projectId: PROJECT_ID,
          clientOptions: frozenClientOptions,
          universeDomain: OTHER_UNIVERSE,
        });
        assert.strictEqual(s.universeDomain, OTHER_UNIVERSE);
        assert.strictEqual(
          (frozenClientOptions as Record<string, unknown>).universeDomain,
          undefined,
        );
      });

      it('should not leak universeDomain across shared clientOptions', async () => {
        const sharedClientOptions: {
          quotaProjectId: string;
          universeDomain?: string;
        } = {quotaProjectId: 'my-proj'};

        new Storage({
          projectId: PROJECT_ID,
          clientOptions: sharedClientOptions,
          universeDomain: OTHER_UNIVERSE,
        });
        assert.strictEqual(sharedClientOptions.universeDomain, undefined);

        const s2 = new Storage({
          projectId: PROJECT_ID,
          clientOptions: sharedClientOptions,
          credentials: DEFAULT_UNIVERSE_CREDENTIALS,
        });
        const req2 = sandbox
          .stub(s2.storageTransport.authClient, 'request')
          .resolves({data: {items: []}, headers: new Headers()} as never);
        await s2.getBuckets();
        assert.strictEqual(req2.calledOnce, true);
      });

      const conflictingClientOptionCases: Array<
        [string, () => Storage, string, string]
      > = [
        [
          'clientOptions.universeDomain conflicts with universeDomain',
          () =>
            new Storage({
              projectId: PROJECT_ID,
              universeDomain: DEFAULT_UNIVERSE,
              clientOptions: {universeDomain: OTHER_UNIVERSE},
              credentials: DEFAULT_UNIVERSE_CREDENTIALS,
            }),
          DEFAULT_UNIVERSE,
          OTHER_UNIVERSE,
        ],
        [
          'clientOptions.universe_domain conflicts with universeDomain',
          () =>
            new Storage({
              projectId: PROJECT_ID,
              universeDomain: DEFAULT_UNIVERSE,
              clientOptions: {universe_domain: OTHER_UNIVERSE},
              credentials: DEFAULT_UNIVERSE_CREDENTIALS,
            }),
          DEFAULT_UNIVERSE,
          OTHER_UNIVERSE,
        ],
        [
          'clientOptions.universeDomain conflicts with GOOGLE_CLOUD_UNIVERSE_DOMAIN',
          () => {
            process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env-universe.test';
            return new Storage({
              projectId: PROJECT_ID,
              clientOptions: {universeDomain: OTHER_UNIVERSE},
              credentials: {
                ...DEFAULT_UNIVERSE_CREDENTIALS,
                universe_domain: 'env-universe.test',
              },
            });
          },
          'env-universe.test',
          OTHER_UNIVERSE,
        ],
        [
          'clientOptions.universe_domain conflicts with GOOGLE_CLOUD_UNIVERSE_DOMAIN',
          () => {
            process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env-universe.test';
            return new Storage({
              projectId: PROJECT_ID,
              clientOptions: {universe_domain: OTHER_UNIVERSE},
              credentials: {
                ...DEFAULT_UNIVERSE_CREDENTIALS,
                universe_domain: 'env-universe.test',
              },
            });
          },
          'env-universe.test',
          OTHER_UNIVERSE,
        ],
        [
          'clientOptions.universeDomain conflicts with default googleapis.com',
          () =>
            new Storage({
              projectId: PROJECT_ID,
              clientOptions: {universeDomain: OTHER_UNIVERSE},
              credentials: DEFAULT_UNIVERSE_CREDENTIALS,
            }),
          DEFAULT_UNIVERSE,
          OTHER_UNIVERSE,
        ],
        [
          'clientOptions.universe_domain conflicts with default googleapis.com',
          () =>
            new Storage({
              projectId: PROJECT_ID,
              clientOptions: {universe_domain: OTHER_UNIVERSE},
              credentials: DEFAULT_UNIVERSE_CREDENTIALS,
            }),
          DEFAULT_UNIVERSE,
          OTHER_UNIVERSE,
        ],
      ];

      for (const [
        label,
        createStorage,
        expectedUniverse,
        expectedFound,
      ] of conflictingClientOptionCases) {
        it(`should not throw in constructor and fail closed on request when ${label}`, async () => {
          const s = createStorage();
          assert.strictEqual(s.universeDomain, expectedUniverse);
          const requestStub = sandbox.stub(
            s.storageTransport.authClient,
            'request',
          );

          await assert.rejects(s.getBuckets(), (err: Error) => {
            assert.strictEqual(
              err.message,
              mismatchMessage(expectedUniverse, expectedFound),
            );
            return true;
          });
          assert.strictEqual(requestStub.called, false);
        });
      }

      it('should not throw in constructor and fail closed on request when clientOptions.universeDomain and clientOptions.universe_domain conflict', async () => {
        const s = new Storage({
          projectId: PROJECT_ID,
          universeDomain: 'b.test',
          clientOptions: {
            universeDomain: 'a.test',
            universe_domain: 'b.test',
          },
          credentials: {
            ...DEFAULT_UNIVERSE_CREDENTIALS,
            universe_domain: 'b.test',
          },
        });
        assert.strictEqual(s.universeDomain, 'b.test');
        const requestStub = sandbox.stub(
          s.storageTransport.authClient,
          'request',
        );

        await assert.rejects(s.getBuckets(), (err: Error) => {
          assert.strictEqual(err.message, mismatchMessage('b.test', 'a.test'));
          return true;
        });
        assert.strictEqual(requestStub.called, false);
      });

      it('should not throw in constructor and fail closed on request for API-key clients with conflicting clientOptions.universeDomain', async () => {
        const s = new Storage({
          projectId: PROJECT_ID,
          apiKey: 'test-api-key',
          universeDomain: 'a.test',
          clientOptions: {universeDomain: 'b.test'},
        });
        assert.strictEqual(s.universeDomain, 'a.test');
        const requestStub = sandbox.stub(
          s.storageTransport.authClient,
          'request',
        );

        await assert.rejects(s.getBuckets(), (err: Error) => {
          assert.strictEqual(err.message, mismatchMessage('a.test', 'b.test'));
          return true;
        });
        assert.strictEqual(requestStub.called, false);
      });

      it('should not throw at construction when authClient is provided alongside conflicting clientOptions.universe_domain', () => {
        const s = new Storage({
          projectId: PROJECT_ID,
          authClient: new OAuth2Client(),
          clientOptions: {universe_domain: OTHER_UNIVERSE},
        });
        assert.strictEqual(s.universeDomain, DEFAULT_UNIVERSE);
      });

      it('should allow matching clientOptions.universeDomain and clientOptions.universe_domain after trimming', async () => {
        const s = new Storage({
          projectId: PROJECT_ID,
          universeDomain: OTHER_UNIVERSE,
          clientOptions: {
            universeDomain: ` ${OTHER_UNIVERSE} `,
            universe_domain: ` ${OTHER_UNIVERSE} `,
          },
          credentials: OTHER_UNIVERSE_CREDENTIALS,
        });
        const req = sandbox
          .stub(s.storageTransport.authClient, 'request')
          .resolves({data: {items: []}, headers: new Headers()} as never);

        await s.getBuckets();
        assert.strictEqual(req.calledOnce, true);
      });

      describe('custom apiEndpoint behavior and mismatch errors', () => {
        it('should keep default universe domain and emit standard mismatch error on StorageTransport when only apiEndpoint is set', async () => {
          const s = new Storage({
            projectId: PROJECT_ID,
            apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
            useAuthWithCustomEndpoint: true,
            credentials: OTHER_UNIVERSE_CREDENTIALS,
          });

          assert.strictEqual(s.universeDomain, DEFAULT_UNIVERSE);
          assert.strictEqual(
            s.apiEndpoint,
            `https://storage.${OTHER_UNIVERSE}`,
          );
          assert.strictEqual(s.customEndpoint, true);
          await assert.rejects(s.getBuckets(), (err: Error) => {
            assert.strictEqual(
              err.message,
              mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
            );
            return true;
          });
        });

        it('should emit standard mismatch error on simple upload when only apiEndpoint is set', async () => {
          const s = new Storage({
            projectId: PROJECT_ID,
            apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
            useAuthWithCustomEndpoint: true,
            credentials: OTHER_UNIVERSE_CREDENTIALS,
          });
          const testFile = s.bucket(BUCKET_NAME).file('test-file.txt');

          await assert.rejects(
            new Promise<void>((resolve, reject) => {
              const ws = testFile.createWriteStream({resumable: false});
              ws.on('error', reject);
              ws.on('finish', resolve);
              ws.end('hello');
            }),
            (err: Error) => {
              assert.strictEqual(
                err.message,
                mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
              );
              return true;
            },
          );
        });

        it('should preserve SigningError and emit standard mismatch error on signed URL when only apiEndpoint is set', async () => {
          const s = new Storage({
            projectId: PROJECT_ID,
            apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
            credentials: OTHER_UNIVERSE_CREDENTIALS,
          });
          const testFile = s.bucket(BUCKET_NAME).file('test-file.txt');

          await assert.rejects(
            testFile.getSignedUrl({
              version: 'v4',
              action: 'read',
              expires: Date.now() + 60_000,
            }),
            (err: Error) => {
              assert.ok(err instanceof SigningError);
              assert.strictEqual(
                err.message,
                mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
              );
              return true;
            },
          );
        });

        it('should preserve SigningError and emit standard mismatch error on V2 signed URL when only apiEndpoint is set', async () => {
          const s = new Storage({
            projectId: PROJECT_ID,
            apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
            credentials: OTHER_UNIVERSE_CREDENTIALS,
          });
          const testFile = s.bucket(BUCKET_NAME).file('test-file.txt');

          await assert.rejects(
            testFile.getSignedUrl({
              version: 'v2',
              action: 'read',
              expires: Date.now() + 60_000,
            }),
            (err: Error) => {
              assert.ok(err instanceof SigningError);
              assert.strictEqual(
                err.message,
                mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
              );
              return true;
            },
          );
        });

        it('should preserve SigningError and emit standard mismatch error on POST policy when only apiEndpoint is set', async () => {
          const s = new Storage({
            projectId: PROJECT_ID,
            apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
            credentials: OTHER_UNIVERSE_CREDENTIALS,
          });
          const testFile = s.bucket(BUCKET_NAME).file('test-file.txt');

          await assert.rejects(
            testFile.generateSignedPostPolicyV4({
              expires: Date.now() + 60_000,
            }),
            (err: Error) => {
              assert.ok(err instanceof SigningError);
              assert.strictEqual(
                err.message,
                mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
              );
              return true;
            },
          );
        });

        it('should preserve SigningError and emit standard mismatch error on V2 POST policy when only apiEndpoint is set', async () => {
          const s = new Storage({
            projectId: PROJECT_ID,
            apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
            credentials: OTHER_UNIVERSE_CREDENTIALS,
          });
          const testFile = s.bucket(BUCKET_NAME).file('test-file.txt');

          await assert.rejects(
            testFile.generateSignedPostPolicyV2({
              expires: Date.now() + 60_000,
            }),
            (err: Error) => {
              assert.ok(err instanceof SigningError);
              assert.strictEqual(
                err.message,
                mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
              );
              return true;
            },
          );
        });

        it('should emit standard mismatch error on authenticated resumable upload when only apiEndpoint is set', async () => {
          const s = new Storage({
            projectId: PROJECT_ID,
            apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
            useAuthWithCustomEndpoint: true,
            credentials: OTHER_UNIVERSE_CREDENTIALS,
          });
          await assert.rejects(
            s.bucket(BUCKET_NAME).file('test-file.txt').createResumableUpload(),
            (err: Error) => {
              assert.strictEqual(
                err.message,
                mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
              );
              return true;
            },
          );
        });

        it('should emit standard mismatch error when no custom apiEndpoint is set', async () => {
          const s = new Storage({
            projectId: PROJECT_ID,
            credentials: OTHER_UNIVERSE_CREDENTIALS,
          });
          await assert.rejects(s.getBuckets(), (err: Error) => {
            assert.strictEqual(
              err.message,
              mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
            );
            return true;
          });
        });

        it('should emit standard mismatch error when apiEndpoint matches default endpoint', async () => {
          const s = new Storage({
            projectId: PROJECT_ID,
            apiEndpoint: `https://storage.${DEFAULT_UNIVERSE}`,
            credentials: OTHER_UNIVERSE_CREDENTIALS,
          });
          assert.strictEqual(s.customEndpoint, false);
          await assert.rejects(s.getBuckets(), (err: Error) => {
            assert.strictEqual(
              err.message,
              mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
            );
            return true;
          });
        });

        it('should emit standard mismatch error when universeDomain is configured alongside custom apiEndpoint', async () => {
          const withOption = new Storage({
            projectId: PROJECT_ID,
            apiEndpoint: 'https://proxy.internal.test',
            useAuthWithCustomEndpoint: true,
            universeDomain: 'another-universe.test',
            credentials: OTHER_UNIVERSE_CREDENTIALS,
          });
          await assert.rejects(withOption.getBuckets(), (err: Error) => {
            assert.strictEqual(
              err.message,
              mismatchMessage('another-universe.test', OTHER_UNIVERSE),
            );
            return true;
          });
        });

        it('should emit standard mismatch error when GOOGLE_CLOUD_UNIVERSE_DOMAIN is configured alongside custom apiEndpoint', async () => {
          process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'another-universe.test';
          const withEnv = new Storage({
            projectId: PROJECT_ID,
            apiEndpoint: 'https://proxy.internal.test',
            useAuthWithCustomEndpoint: true,
            credentials: OTHER_UNIVERSE_CREDENTIALS,
          });
          await assert.rejects(withEnv.getBuckets(), (err: Error) => {
            assert.strictEqual(
              err.message,
              mismatchMessage('another-universe.test', OTHER_UNIVERSE),
            );
            return true;
          });
        });

        it('should emit standard mismatch error when custom endpoint comes from STORAGE_EMULATOR_HOST rather than apiEndpoint', async () => {
          process.env.STORAGE_EMULATOR_HOST = 'http://localhost:9000';
          const s = new Storage({
            projectId: PROJECT_ID,
            useAuthWithCustomEndpoint: true,
            credentials: OTHER_UNIVERSE_CREDENTIALS,
          });
          assert.strictEqual(s.customEndpoint, true);
          await assert.rejects(s.getBuckets(), (err: Error) => {
            assert.strictEqual(
              err.message,
              mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
            );
            return true;
          });
        });
      });

      describe('authClient non-inference and regression checks', () => {
        it('should not infer universe domain from OAuth2Client when universeDomain and env are unset', async () => {
          const oauthStorage = new Storage({
            projectId: PROJECT_ID,
            authClient: new OAuth2Client({universeDomain: OTHER_UNIVERSE}),
          });
          assert.strictEqual(oauthStorage.universeDomain, DEFAULT_UNIVERSE);
          assert.strictEqual(
            oauthStorage.apiEndpoint,
            `https://storage.${DEFAULT_UNIVERSE}`,
          );
          await assert.rejects(oauthStorage.getBuckets(), (err: Error) => {
            assert.strictEqual(
              err.message,
              mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
            );
            return true;
          });
        });

        it('should not infer universe domain from JWT when universeDomain and env are unset', async () => {
          const jwtStorage = new Storage({
            projectId: PROJECT_ID,
            authClient: new JWT({
              email: OTHER_UNIVERSE_CREDENTIALS.client_email,
              key: OTHER_UNIVERSE_CREDENTIALS.private_key,
              universeDomain: OTHER_UNIVERSE,
            }),
          });
          assert.strictEqual(jwtStorage.universeDomain, DEFAULT_UNIVERSE);
          await assert.rejects(jwtStorage.getBuckets(), (err: Error) => {
            assert.strictEqual(
              err.message,
              mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
            );
            return true;
          });
        });

        it('should not infer universe domain from GoogleAuth when universeDomain and env are unset', async () => {
          const googleAuthStorage = new Storage({
            projectId: PROJECT_ID,
            authClient: new GoogleAuth({
              universeDomain: OTHER_UNIVERSE,
              credentials: OTHER_UNIVERSE_CREDENTIALS,
            }),
          });
          assert.strictEqual(
            googleAuthStorage.universeDomain,
            DEFAULT_UNIVERSE,
          );
          await assert.rejects(googleAuthStorage.getBuckets(), (err: Error) => {
            assert.strictEqual(
              err.message,
              mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
            );
            return true;
          });
        });

        it('should reject custom apiEndpoint with non-default authClient on StorageTransport when universeDomain and env are unset', async () => {
          const oauth2 = new OAuth2Client({universeDomain: OTHER_UNIVERSE});
          const s = new Storage({
            projectId: PROJECT_ID,
            apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
            useAuthWithCustomEndpoint: true,
            authClient: oauth2,
          });
          const requestStub = sandbox.stub(
            s.storageTransport.authClient,
            'request',
          );

          assert.strictEqual(s.universeDomain, DEFAULT_UNIVERSE);
          await assert.rejects(s.getBuckets(), (err: Error) => {
            assert.strictEqual(
              err.message,
              mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
            );
            return true;
          });
          assert.strictEqual(requestStub.called, false);
        });

        it('should reject custom apiEndpoint with non-default authClient on TransferManager when universeDomain and env are unset', async () => {
          const oauth2 = new OAuth2Client({universeDomain: OTHER_UNIVERSE});
          const s = new Storage({
            projectId: PROJECT_ID,
            apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
            useAuthWithCustomEndpoint: true,
            authClient: oauth2,
          });
          const requestStub = sandbox.stub(
            s.storageTransport.authClient,
            'request',
          );
          const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcs-tm-'));
          const tmpFile = path.join(tmpDir, 'chunk-test.bin');
          try {
            fs.writeFileSync(tmpFile, Buffer.alloc(16, 'a'));
            const tm = new TransferManager(s.bucket(BUCKET_NAME));
            await assert.rejects(
              tm.uploadFileInChunks(tmpFile, {
                chunkSizeBytes: 8,
                validation: false,
              }),
              (err: Error) => {
                assert.strictEqual(
                  err.message,
                  mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
                );
                return true;
              },
            );
            assert.strictEqual(requestStub.called, false);
          } finally {
            fs.rmSync(tmpDir, {recursive: true, force: true});
          }
        });

        it('should reject custom apiEndpoint with non-default authClient on createResumableUpload when universeDomain and env are unset', async () => {
          const oauth2 = new OAuth2Client({universeDomain: OTHER_UNIVERSE});
          const s = new Storage({
            projectId: PROJECT_ID,
            apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
            useAuthWithCustomEndpoint: true,
            authClient: oauth2,
          });
          const requestStub = sandbox.stub(
            s.storageTransport.authClient,
            'request',
          );
          const testFile = s.bucket(BUCKET_NAME).file('test-file.txt');

          await assert.rejects(
            testFile.createResumableUpload(),
            (err: Error) => {
              assert.strictEqual(
                err.message,
                mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
              );
              return true;
            },
          );
          assert.strictEqual(requestStub.called, false);
        });

        it('should reject custom apiEndpoint with non-default authClient on resumable createWriteStream when universeDomain and env are unset', async () => {
          const oauth2 = new OAuth2Client({universeDomain: OTHER_UNIVERSE});
          const s = new Storage({
            projectId: PROJECT_ID,
            apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
            useAuthWithCustomEndpoint: true,
            authClient: oauth2,
          });
          const requestStub = sandbox.stub(
            s.storageTransport.authClient,
            'request',
          );
          const testFile = s.bucket(BUCKET_NAME).file('test-file.txt');

          await assert.rejects(
            new Promise<void>((resolve, reject) => {
              const stream = testFile.createWriteStream({
                resumable: true,
                validation: false,
              });
              stream.on('error', reject);
              stream.on('finish', resolve);
              stream.end('hello');
            }),
            (err: Error) => {
              assert.strictEqual(
                err.message,
                mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
              );
              return true;
            },
          );
          assert.strictEqual(requestStub.called, false);
        });

        it('should allow non-default authClient when matching universeDomain is configured', async () => {
          const oauth2 = new OAuth2Client({universeDomain: OTHER_UNIVERSE});
          const sOption = new Storage({
            projectId: PROJECT_ID,
            universeDomain: OTHER_UNIVERSE,
            authClient: oauth2,
          });
          const reqOption = sandbox
            .stub(sOption.storageTransport.authClient, 'request')
            .resolves({data: {items: []}, headers: new Headers()} as never);

          await sOption.getBuckets();
          assert.strictEqual(reqOption.calledOnce, true);
        });

        it('should allow non-default authClient when matching GOOGLE_CLOUD_UNIVERSE_DOMAIN is configured', async () => {
          process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;
          const sEnv = new Storage({
            projectId: PROJECT_ID,
            authClient: new GoogleAuth({
              universeDomain: OTHER_UNIVERSE,
              credentials: OTHER_UNIVERSE_CREDENTIALS,
            }),
          });
          const reqEnv = sandbox
            .stub(sEnv.storageTransport.authClient, 'request')
            .resolves({data: {items: []}, headers: new Headers()} as never);

          await sEnv.getBuckets();
          assert.strictEqual(reqEnv.calledOnce, true);
        });

        describe('GCE Compute credentials', () => {
          let metadataLookup: sinon.SinonStub;
          let metadataUniverse: sinon.SinonStub;

          beforeEach(() => {
            metadataLookup = sandbox
              .stub(GoogleAuth.prototype, 'getUniverseDomainFromMetadataServer')
              .rejects(new Error('unexpected metadata server call'));
            metadataUniverse = sandbox
              .stub(gcpMetadata, 'universe')
              .rejects(new Error('unexpected metadata server call'));
          });

          afterEach(() => {
            assert.strictEqual(metadataLookup.called, false);
            assert.strictEqual(metadataUniverse.called, false);
          });

          it('should allow default GCE Compute credentials with default and custom universeDomain without querying the metadata server', async () => {
            const defaultComputeStorage = new Storage({
              projectId: PROJECT_ID,
              authClient: new Compute(),
            });
            assert.strictEqual(
              defaultComputeStorage.universeDomain,
              DEFAULT_UNIVERSE,
            );
            const defaultRequestStub = sandbox
              .stub(
                defaultComputeStorage.storageTransport.authClient,
                'request',
              )
              .resolves({data: {items: []}, headers: new Headers()} as never);

            await defaultComputeStorage.getBuckets();
            assert.strictEqual(defaultRequestStub.calledOnce, true);

            const customComputeStorage = new Storage({
              projectId: PROJECT_ID,
              universeDomain: OTHER_UNIVERSE,
              authClient: new Compute(),
            });
            const customRequestStub = sandbox
              .stub(customComputeStorage.storageTransport.authClient, 'request')
              .resolves({data: {items: []}, headers: new Headers()} as never);

            await customComputeStorage.getBuckets();
            assert.strictEqual(customRequestStub.calledOnce, true);
          });

          it('should validate explicit non-default Compute universeDomain overrides without querying the metadata server', async () => {
            const mismatchedStorage = new Storage({
              projectId: PROJECT_ID,
              authClient: new Compute({universeDomain: OTHER_UNIVERSE}),
            });
            const mismatchedRequestStub = sandbox.stub(
              mismatchedStorage.storageTransport.authClient,
              'request',
            );

            await assert.rejects(mismatchedStorage.getBuckets(), MISMATCH);
            assert.strictEqual(mismatchedRequestStub.called, false);

            const matchingStorage = new Storage({
              projectId: PROJECT_ID,
              universeDomain: OTHER_UNIVERSE,
              authClient: new Compute({universeDomain: OTHER_UNIVERSE}),
            });
            const matchingRequestStub = sandbox
              .stub(matchingStorage.storageTransport.authClient, 'request')
              .resolves({data: {items: []}, headers: new Headers()} as never);

            await matchingStorage.getBuckets();
            assert.strictEqual(matchingRequestStub.calledOnce, true);
          });

          it('should validate explicit googleAuth.clientOptions overrides for Compute credentials without querying the metadata server', async () => {
            const mismatchedStorage = new Storage({
              projectId: PROJECT_ID,
              authClient: new GoogleAuth({
                authClient: new Compute(),
                clientOptions: {universeDomain: OTHER_UNIVERSE},
              }),
            });
            const mismatchedRequestStub = sandbox.stub(
              mismatchedStorage.storageTransport.authClient,
              'request',
            );

            await assert.rejects(mismatchedStorage.getBuckets(), MISMATCH);
            assert.strictEqual(mismatchedRequestStub.called, false);

            const matchingStorage = new Storage({
              projectId: PROJECT_ID,
              universeDomain: OTHER_UNIVERSE,
              authClient: new GoogleAuth({
                authClient: new Compute(),
                clientOptions: {universe_domain: OTHER_UNIVERSE},
              }),
            });
            const matchingRequestStub = sandbox
              .stub(matchingStorage.storageTransport.authClient, 'request')
              .resolves({data: {items: []}, headers: new Headers()} as never);

            await matchingStorage.getBuckets();
            assert.strictEqual(matchingRequestStub.calledOnce, true);
          });
        });

        it('should allow PassThroughClient for emulator workflows without universe mismatch', async () => {
          const s = new Storage({
            projectId: PROJECT_ID,
            authClient: new PassThroughClient(),
            apiEndpoint: 'http://localhost:9000',
            useAuthWithCustomEndpoint: true,
          });
          const requestStub = sandbox
            .stub(s.storageTransport.authClient, 'request')
            .resolves({data: {items: []}, headers: new Headers()} as never);

          await s.getBuckets();
          assert.strictEqual(requestStub.calledOnce, true);
        });
      });
    });

    describe('downstream propagation', () => {
      let s: Storage;
      let auth: GoogleAuth;
      let testBucket: Bucket;
      let testFile: ReturnType<Bucket['file']>;
      let signStub: sinon.SinonStub;

      beforeEach(() => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;
        s = new Storage({
          projectId: PROJECT_ID,
          credentials: OTHER_UNIVERSE_CREDENTIALS,
        });
        auth = s.storageTransport.authClient;
        testBucket = s.bucket(BUCKET_NAME);
        testFile = testBucket.file('test-file.txt');
        signStub = sandbox
          .stub(auth, 'sign')
          .resolves(Buffer.from('sig').toString('base64'));
        sandbox.stub(auth, 'getCredentials').resolves({
          client_email: OTHER_UNIVERSE_CREDENTIALS.client_email,
        });
      });

      it('should propagate GOOGLE_CLOUD_UNIVERSE_DOMAIN to signed URLs and signBlob IAM endpoint', async () => {
        const [signedUrl] = await testFile.getSignedUrl({
          version: 'v4',
          action: 'read',
          expires: Date.now() + 60_000,
          virtualHostedStyle: true,
        });
        assert.ok(
          signedUrl.startsWith(
            `https://${BUCKET_NAME}.storage.${OTHER_UNIVERSE}/test-file.txt`,
          ),
        );
        assert.strictEqual(
          signStub.lastCall.args[1],
          `https://iamcredentials.${OTHER_UNIVERSE}/v1/projects/-/serviceAccounts/`,
        );
      });

      it('should propagate GOOGLE_CLOUD_UNIVERSE_DOMAIN to V2 signed POST policies', async () => {
        await testFile.generateSignedPostPolicyV2({
          expires: Date.now() + 60_000,
        });
        assert.strictEqual(
          signStub.lastCall.args[1],
          `https://iamcredentials.${OTHER_UNIVERSE}/v1/projects/-/serviceAccounts/`,
        );
      });

      it('should propagate GOOGLE_CLOUD_UNIVERSE_DOMAIN to V4 signed POST policies', async () => {
        const [postPolicyV4] = await testFile.generateSignedPostPolicyV4({
          expires: Date.now() + 60_000,
        });
        assert.strictEqual(
          postPolicyV4.url,
          `https://storage.${OTHER_UNIVERSE}/${BUCKET_NAME}/`,
        );
        assert.strictEqual(
          signStub.lastCall.args[1],
          `https://iamcredentials.${OTHER_UNIVERSE}/v1/projects/-/serviceAccounts/`,
        );
      });

      it('should propagate GOOGLE_CLOUD_UNIVERSE_DOMAIN to Bucket#createNotification', async () => {
        let capturedTopic: string | undefined;
        sandbox.stub(auth, 'request').callsFake(async reqOpts => {
          const body = JSON.parse(reqOpts.body as string);
          capturedTopic = body.topic;
          return {data: {id: '1'}, headers: new Headers()} as never;
        });

        await testBucket.createNotification('my-topic');
        assert.strictEqual(
          capturedTopic,
          `//pubsub.${OTHER_UNIVERSE}/projects/${PROJECT_ID}/topics/my-topic`,
        );
      });

      it('should propagate GOOGLE_CLOUD_UNIVERSE_DOMAIN to createResumableUpload', async () => {
        const seenUrls: string[] = [];
        sandbox.stub(auth, 'request').callsFake(async reqOpts => {
          seenUrls.push(String(reqOpts.url));
          return {
            status: 200,
            data: {name: 'test-file.txt'},
            headers: new Headers({
              location: `https://storage.${OTHER_UNIVERSE}/upload/session`,
            }),
          } as never;
        });

        const [uri] = await testFile.createResumableUpload();
        assert.strictEqual(
          uri,
          `https://storage.${OTHER_UNIVERSE}/upload/session`,
        );
        assert.ok(
          seenUrls.some(url =>
            url.startsWith(
              `https://storage.${OTHER_UNIVERSE}/upload/storage/v1/b/${BUCKET_NAME}/o`,
            ),
          ),
        );
      });

      it('should propagate GOOGLE_CLOUD_UNIVERSE_DOMAIN to resumable createWriteStream', async () => {
        const seenUrls: string[] = [];
        sandbox.stub(auth, 'request').callsFake(async reqOpts => {
          seenUrls.push(String(reqOpts.url));
          if (
            reqOpts.body &&
            typeof (reqOpts.body as AsyncIterable<unknown>)[
              Symbol.asyncIterator
            ] === 'function'
          ) {
            for await (const chunk of reqOpts.body as AsyncIterable<unknown>) {
              void chunk;
            }
          }
          return {
            status: 200,
            data: {name: 'test-file.txt'},
            headers: new Headers({
              location: `https://storage.${OTHER_UNIVERSE}/upload/session`,
            }),
          } as never;
        });

        await new Promise<void>((resolve, reject) => {
          const stream = testFile.createWriteStream({
            resumable: true,
            validation: false,
          });
          stream.on('error', reject);
          stream.on('finish', resolve);
          stream.end('hello');
        });
        assert.ok(
          seenUrls.some(url =>
            url.startsWith(
              `https://storage.${OTHER_UNIVERSE}/upload/storage/v1/b/${BUCKET_NAME}/o`,
            ),
          ),
        );
        assert.ok(
          seenUrls.includes(`https://storage.${OTHER_UNIVERSE}/upload/session`),
        );
      });

      it('should propagate GOOGLE_CLOUD_UNIVERSE_DOMAIN to simple uploads', async () => {
        const seenUrls: string[] = [];
        sandbox.stub(auth, 'request').callsFake(async reqOpts => {
          seenUrls.push(String(reqOpts.url));
          if (
            reqOpts.body &&
            typeof (reqOpts.body as AsyncIterable<unknown>)[
              Symbol.asyncIterator
            ] === 'function'
          ) {
            for await (const chunk of reqOpts.body as AsyncIterable<unknown>) {
              void chunk;
            }
          }
          return {
            status: 200,
            data: {name: 'test-file.txt'},
            headers: new Headers(),
          } as never;
        });

        await new Promise<void>((resolve, reject) => {
          const stream = testFile.createWriteStream({
            resumable: false,
            validation: false,
          });
          stream.on('error', reject);
          stream.on('finish', resolve);
          stream.end('hello simple');
        });
        assert.ok(
          seenUrls.some(url =>
            url.startsWith(
              `https://storage.${OTHER_UNIVERSE}/upload/storage/v1/b/${BUCKET_NAME}/o`,
            ),
          ),
        );
      });

      it('should propagate GOOGLE_CLOUD_UNIVERSE_DOMAIN to TransferManager XML multipart uploads', async () => {
        const seenUrls: string[] = [];
        sandbox.stub(auth, 'request').callsFake(async reqOpts => {
          const reqUrl = String(reqOpts.url);
          seenUrls.push(reqUrl);
          if (reqUrl.includes('?uploads')) {
            return {
              status: 200,
              data: '<InitiateMultipartUploadResult><UploadId>mpu-1</UploadId></InitiateMultipartUploadResult>',
              headers: new Headers(),
            } as never;
          }
          if (reqUrl.includes('partNumber=')) {
            return {
              status: 200,
              data: '',
              headers: new Headers({etag: '"etag-1"'}),
            } as never;
          }
          return {
            status: 200,
            data: '<CompleteMultipartUploadResult/>',
            headers: new Headers(),
          } as never;
        });

        const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcs-tm-'));
        const tmpFile = path.join(tmpDir, 'chunk-test.bin');
        try {
          fs.writeFileSync(tmpFile, Buffer.alloc(16, 'a'));
          const tm = new TransferManager(testBucket);
          await tm.uploadFileInChunks(tmpFile, {
            chunkSizeBytes: 8,
            uploadName: 'chunk-test.bin',
            validation: false,
          });
          assert.ok(
            seenUrls.some(url =>
              url.startsWith(
                `https://${BUCKET_NAME}.storage.${OTHER_UNIVERSE}/chunk-test.bin?uploads`,
              ),
            ),
          );
        } finally {
          fs.rmSync(tmpDir, {recursive: true, force: true});
        }
      });
    });
  });

  describe('custom endpoint authentication', () => {
    const CUSTOM_ENDPOINT = 'http://localhost:4443';
    const OTHER_UNIVERSE = 'example-universe.test';
    const OTHER_UNIVERSE_CREDENTIALS = {
      type: 'service_account',
      client_email: 'test@example.iam.gserviceaccount.com',
      private_key: 'not-a-real-key',
      universe_domain: OTHER_UNIVERSE,
    };
    const MISMATCH =
      /does not match the universe domain found in the credentials/;
    let savedEmulatorHost: string | undefined;
    let savedDefaultFetch: GaxiosOptions['fetchImplementation'];

    beforeEach(() => {
      savedEmulatorHost = process.env.STORAGE_EMULATOR_HOST;
      delete process.env.STORAGE_EMULATOR_HOST;
      savedDefaultFetch = defaultGaxios.defaults.fetchImplementation;
    });

    afterEach(() => {
      if (savedEmulatorHost === undefined) {
        delete process.env.STORAGE_EMULATOR_HOST;
      } else {
        process.env.STORAGE_EMULATOR_HOST = savedEmulatorHost;
      }
      if (savedDefaultFetch === undefined) {
        delete defaultGaxios.defaults.fetchImplementation;
      } else {
        defaultGaxios.defaults.fetchImplementation = savedDefaultFetch;
      }
    });

    function stubNoAdc() {
      const adcError = new Error('Could not load the default credentials');
      const authRequestStub = sandbox
        .stub(GoogleAuth.prototype, 'request')
        .rejects(adcError);
      const getClientStub = sandbox
        .stub(GoogleAuth.prototype, 'getClient')
        .rejects(adcError);
      const getProjectIdStub = sandbox
        .stub(GoogleAuth.prototype, 'getProjectId')
        .rejects(adcError);
      return {authRequestStub, getClientStub, getProjectIdStub};
    }

    for (const useAuthWithCustomEndpoint of [undefined, false]) {
      it(`should bypass auth on JSON API operations without ADC when apiEndpoint is set and useAuthWithCustomEndpoint is ${String(useAuthWithCustomEndpoint)}`, async () => {
        const {authRequestStub, getClientStub, getProjectIdStub} = stubNoAdc();

        const gaxiosRequestStub = sandbox
          .stub(Gaxios.prototype, 'request')
          .callsFake(async (opts?: GaxiosOptions) => {
            assert.strictEqual(
              new Headers(opts?.headers).get('authorization'),
              null,
            );

            const url = opts?.url?.toString() || '';
            if (opts?.responseType === 'stream') {
              return {
                data: Readable.from(['file-content']),
                headers: new Headers({'content-length': '12'}),
                status: 200,
                statusText: 'OK',
              } as unknown as GaxiosResponse;
            }
            if (url.endsWith('/storage/v1/b')) {
              return {
                data: {items: [{id: BUCKET_NAME}]},
                headers: new Headers(),
                status: 200,
                statusText: 'OK',
              } as unknown as GaxiosResponse;
            }
            if (url.endsWith(`/storage/v1/b/${BUCKET_NAME}/o`)) {
              return {
                data: {items: [{name: 'test.txt'}]},
                headers: new Headers(),
                status: 200,
                statusText: 'OK',
              } as unknown as GaxiosResponse;
            }
            if (url.includes('/rewriteTo/')) {
              return {
                data: {done: true, resource: {name: 'dest.txt'}},
                headers: new Headers(),
                status: 200,
                statusText: 'OK',
              } as unknown as GaxiosResponse;
            }
            return {
              data: {name: 'test.txt', bucket: BUCKET_NAME},
              headers: new Headers(),
              status: 200,
              statusText: 'OK',
            } as unknown as GaxiosResponse;
          });

        const customStorage = new Storage({
          apiEndpoint: CUSTOM_ENDPOINT,
          useAuthWithCustomEndpoint,
        });
        const customBucket = customStorage.bucket(BUCKET_NAME);
        const customFile = customBucket.file('test.txt');

        const [exists] = await customFile.exists();
        assert.strictEqual(exists, true);

        const [buckets] = await customStorage.getBuckets();
        assert.strictEqual(buckets.length, 1);
        assert.strictEqual(buckets[0].name, BUCKET_NAME);

        const [metadata] = await customFile.getMetadata();
        assert.strictEqual(metadata.name, 'test.txt');

        await customFile.delete();

        const streamChunks: Buffer[] = [];
        await new Promise<void>((resolve, reject) => {
          customFile
            .createReadStream({validation: false})
            .on('data', chunk => streamChunks.push(Buffer.from(chunk)))
            .on('error', reject)
            .on('end', resolve);
        });
        assert.strictEqual(
          Buffer.concat(streamChunks).toString(),
          'file-content',
        );

        await customFile.save('hello', {resumable: false, validation: false});

        const [downloaded] = await customFile.download({validation: false});
        assert.strictEqual(downloaded.toString(), 'file-content');

        const [files] = await customBucket.getFiles();
        assert.strictEqual(files.length, 1);

        await customFile.copy('dest.txt');

        assert.strictEqual(gaxiosRequestStub.callCount, 9);
        assert.strictEqual(authRequestStub.called, false);
        assert.strictEqual(getClientStub.called, false);
        assert.strictEqual(getProjectIdStub.called, false);
      });
    }

    it('should bypass auth without ADC when STORAGE_EMULATOR_HOST is set', async () => {
      process.env.STORAGE_EMULATOR_HOST = CUSTOM_ENDPOINT;
      const {authRequestStub, getClientStub, getProjectIdStub} = stubNoAdc();
      const gaxiosRequestStub = sandbox
        .stub(Gaxios.prototype, 'request')
        .resolves({
          data: {name: 'emulator.txt'},
          headers: new Headers(),
          status: 200,
          statusText: 'OK',
        } as unknown as GaxiosResponse);

      const emulatorStorage = new Storage();
      const [exists] = await emulatorStorage
        .bucket(BUCKET_NAME)
        .file('emulator.txt')
        .exists();

      assert.strictEqual(exists, true);
      assert.strictEqual(gaxiosRequestStub.calledOnce, true);
      const calledOpts = gaxiosRequestStub.firstCall.args[0];
      assert.strictEqual(
        calledOpts?.url,
        `${CUSTOM_ENDPOINT}/storage/v1/b/${BUCKET_NAME}/o/emulator.txt`,
      );
      assert.strictEqual(authRequestStub.called, false);
      assert.strictEqual(getClientStub.called, false);
      assert.strictEqual(getProjectIdStub.called, false);
    });

    it('should not attach Authorization header on custom endpoint when credentials exist and useAuthWithCustomEndpoint is false', async () => {
      const oauthClient = new OAuth2Client();
      oauthClient.setCredentials({
        access_token: 'leaked-token',
        expiry_date: Date.now() + 3_600_000,
      });
      const getRequestHeadersSpy = sandbox.spy(
        oauthClient,
        'getRequestHeaders',
      );
      let capturedHeaders: Headers | undefined;

      const customStorage = new Storage({
        apiEndpoint: CUSTOM_ENDPOINT,
        authClient: oauthClient,
        useAuthWithCustomEndpoint: false,
      });
      const mockFetch: GaxiosOptions['fetchImplementation'] = async (
        _url,
        init,
      ) => {
        capturedHeaders = new Headers(init?.headers);
        return new Response(JSON.stringify({name: 'obj'}), {
          status: 200,
          headers: {'content-type': 'application/json'},
        });
      };
      customStorage.storageTransport.gaxiosInstance.defaults.fetchImplementation =
        mockFetch;

      await customStorage.bucket(BUCKET_NAME).file('obj').getMetadata();

      assert.strictEqual(getRequestHeadersSpy.called, false);
      assert.ok(capturedHeaders);
      assert.strictEqual(capturedHeaders.get('authorization'), null);
    });

    it('should use authClient.request and attach Authorization header when STORAGE_EMULATOR_HOST and useAuthWithCustomEndpoint: true are set', async () => {
      process.env.STORAGE_EMULATOR_HOST = CUSTOM_ENDPOINT;
      const oauthClient = new OAuth2Client();
      oauthClient.setCredentials({
        access_token: 'emulator-token',
        expiry_date: Date.now() + 3_600_000,
      });
      let capturedHeaders: Headers | undefined;

      const emulatorStorage = new Storage({
        authClient: oauthClient,
        useAuthWithCustomEndpoint: true,
      });
      const authRequestSpy = sandbox.spy(
        emulatorStorage.storageTransport.authClient,
        'request',
      );
      const mockFetch: GaxiosOptions['fetchImplementation'] = async (
        _url,
        init,
      ) => {
        capturedHeaders = new Headers(init?.headers);
        return new Response(JSON.stringify({name: 'obj'}), {
          status: 200,
          headers: {'content-type': 'application/json'},
        });
      };
      emulatorStorage.storageTransport.gaxiosInstance.defaults.fetchImplementation =
        mockFetch;

      await emulatorStorage.bucket(BUCKET_NAME).file('obj').getMetadata();

      assert.strictEqual(authRequestSpy.calledOnce, true);
      assert.strictEqual(
        capturedHeaders?.get('authorization'),
        'Bearer emulator-token',
      );
    });

    it('should skip universe domain validation on custom endpoint when useAuthWithCustomEndpoint is false (including simple save)', async () => {
      const gaxiosRequestStub = sandbox
        .stub(Gaxios.prototype, 'request')
        .resolves({
          data: {name: 'obj'},
          headers: new Headers(),
          status: 200,
          statusText: 'OK',
        } as unknown as GaxiosResponse);

      const customStorage = new Storage({
        apiEndpoint: CUSTOM_ENDPOINT,
        useAuthWithCustomEndpoint: false,
        credentials: OTHER_UNIVERSE_CREDENTIALS,
      });
      const file = customStorage.bucket(BUCKET_NAME).file('obj');

      await file.getMetadata();
      await file.save('data', {resumable: false, validation: false});
      assert.strictEqual(gaxiosRequestStub.calledTwice, true);
    });

    it('should enforce universe domain validation on custom endpoint when useAuthWithCustomEndpoint is true', async () => {
      const customStorage = new Storage({
        apiEndpoint: CUSTOM_ENDPOINT,
        useAuthWithCustomEndpoint: true,
        credentials: OTHER_UNIVERSE_CREDENTIALS,
      });
      const file = customStorage.bucket(BUCKET_NAME).file('obj');

      await assert.rejects(file.getMetadata(), MISMATCH);
      await assert.rejects(
        file.save('data', {resumable: false, validation: false}),
        MISMATCH,
      );

      const oauthCustomStorage = new Storage({
        apiEndpoint: CUSTOM_ENDPOINT,
        useAuthWithCustomEndpoint: true,
        authClient: new OAuth2Client(),
        universeDomain: OTHER_UNIVERSE,
      });
      await assert.rejects(
        oauthCustomStorage.bucket(BUCKET_NAME).file('obj').getMetadata(),
        MISMATCH,
      );
    });

    it('should allow PassThroughClient on custom endpoint with useAuthWithCustomEndpoint: true and non-default universeDomain', async () => {
      const getProjectIdStub = sandbox
        .stub(GoogleAuth.prototype, 'getProjectId')
        .rejects(new Error('Could not load the default credentials'));
      const customStorage = new Storage({
        apiEndpoint: CUSTOM_ENDPOINT,
        useAuthWithCustomEndpoint: true,
        authClient: new PassThroughClient(),
        universeDomain: OTHER_UNIVERSE,
      });
      const mockFetch: GaxiosOptions['fetchImplementation'] = async () =>
        new Response(JSON.stringify({name: 'obj'}), {
          status: 200,
          headers: {'content-type': 'application/json'},
        });
      customStorage.storageTransport.gaxiosInstance.defaults.fetchImplementation =
        mockFetch;

      const [metadata] = await customStorage
        .bucket(BUCKET_NAME)
        .file('obj')
        .getMetadata();
      assert.strictEqual(metadata.name, 'obj');
      assert.strictEqual(getProjectIdStub.called, false);
    });

    it('should not send Authorization header to storage.googleapis.com when a non-default universeDomain is configured without useAuthWithCustomEndpoint', async () => {
      const oauthClient = new OAuth2Client();
      oauthClient.setCredentials({
        access_token: 'other-universe-token',
        expiry_date: Date.now() + 3_600_000,
      });
      let capturedHeaders: Headers | undefined;

      const customStorage = new Storage({
        apiEndpoint: 'https://storage.googleapis.com',
        universeDomain: OTHER_UNIVERSE,
        authClient: oauthClient,
      });
      assert.strictEqual(customStorage.customEndpoint, true);
      const mockFetch: GaxiosOptions['fetchImplementation'] = async (
        _url,
        init,
      ) => {
        capturedHeaders = new Headers(init?.headers);
        return new Response(JSON.stringify({name: 'obj'}), {
          status: 200,
          headers: {'content-type': 'application/json'},
        });
      };
      customStorage.storageTransport.gaxiosInstance.defaults.fetchImplementation =
        mockFetch;

      await customStorage.bucket(BUCKET_NAME).file('obj').getMetadata();
      assert.ok(capturedHeaders);
      assert.strictEqual(capturedHeaders.get('authorization'), null);
    });

    it('should replace {{projectId}} with explicit Storage projectId and omit placeholder cleanly when projectId is omitted without calling getProjectId', async () => {
      const {authRequestStub, getClientStub, getProjectIdStub} = stubNoAdc();
      const capturedUrls: string[] = [];
      const mockFetch: GaxiosOptions['fetchImplementation'] = async url => {
        capturedUrls.push(String(url));
        return new Response(
          JSON.stringify({items: [{id: BUCKET_NAME}], name: BUCKET_NAME}),
          {
            status: 200,
            headers: {'content-type': 'application/json'},
          },
        );
      };

      // Explicit projectId on Storage replaces {{projectId}} in URLs and query params
      const withProjectStorage = new Storage({
        apiEndpoint: CUSTOM_ENDPOINT,
        projectId: 'explicit-proj',
      });
      withProjectStorage.storageTransport.gaxiosInstance.defaults.fetchImplementation =
        mockFetch;

      await withProjectStorage.getBuckets();
      await withProjectStorage.createBucket(BUCKET_NAME);
      await withProjectStorage.storageTransport.makeRequest({
        url: '/storage/v1/projects/{{projectId}}/hmacKeys',
        queryParameters: {
          project: '{{projectId}}',
          userProject: '{{projectId}}',
        },
      });

      assert.strictEqual(
        capturedUrls[0],
        `${CUSTOM_ENDPOINT}/storage/v1/b?project=explicit-proj`,
      );
      assert.strictEqual(
        capturedUrls[1],
        `${CUSTOM_ENDPOINT}/storage/v1/b?project=explicit-proj`,
      );
      assert.strictEqual(
        capturedUrls[2],
        `${CUSTOM_ENDPOINT}/storage/v1/projects/explicit-proj/hmacKeys?project=explicit-proj&userProject=explicit-proj`,
      );

      // Omitted projectId on Storage omits project query param cleanly without trailing '?' or literal {{projectId}}
      const withoutProjectStorage = new Storage({
        apiEndpoint: CUSTOM_ENDPOINT,
      });
      withoutProjectStorage.storageTransport.gaxiosInstance.defaults.fetchImplementation =
        mockFetch;

      await withoutProjectStorage.getBuckets();
      await withoutProjectStorage.createBucket(BUCKET_NAME);

      assert.strictEqual(capturedUrls[3], `${CUSTOM_ENDPOINT}/storage/v1/b`);
      assert.strictEqual(capturedUrls[4], `${CUSTOM_ENDPOINT}/storage/v1/b`);

      for (const sentUrl of capturedUrls) {
        assert.strictEqual(sentUrl.includes('{{projectId}}'), false);
        assert.strictEqual(
          sentUrl.includes(encodeURIComponent('{{projectId}}')),
          false,
        );
      }
      assert.strictEqual(authRequestStub.called, false);
      assert.strictEqual(getClientStub.called, false);
      assert.strictEqual(getProjectIdStub.called, false);
    });

    it('should bypass ADC, Authorization, and universe domain checks for resumable uploads (resumable omitted/true), createResumableUpload, and bucket.iam on unauthenticated custom endpoints', async () => {
      const {authRequestStub, getClientStub, getProjectIdStub} = stubNoAdc();
      const capturedRequests: Array<{
        url: string;
        method?: string;
        authorization: string | null;
      }> = [];

      const mockFetch: GaxiosOptions['fetchImplementation'] = async (
        url,
        init,
      ) => {
        const urlStr = String(url);
        const headers = new Headers(init?.headers);
        capturedRequests.push({
          url: urlStr,
          method: init?.method,
          authorization: headers.get('authorization'),
        });

        if (
          init?.body &&
          typeof (init.body as AsyncIterable<unknown>)[Symbol.asyncIterator] ===
            'function'
        ) {
          for await (const chunk of init.body as AsyncIterable<unknown>) {
            void chunk;
          }
        }

        if (urlStr.includes('uploadType=resumable')) {
          return new Response('', {
            status: 200,
            headers: {
              location: `${CUSTOM_ENDPOINT}/upload/session/123`,
            },
          });
        }
        if (urlStr.includes('/upload/session/123')) {
          return new Response(
            JSON.stringify({name: 'resumable.txt', bucket: BUCKET_NAME}),
            {
              status: 200,
              headers: {'content-type': 'application/json'},
            },
          );
        }
        if (urlStr.includes('/iam/testPermissions')) {
          return new Response(
            JSON.stringify({permissions: ['storage.buckets.get']}),
            {
              status: 200,
              headers: {'content-type': 'application/json'},
            },
          );
        }
        if (urlStr.endsWith('/iam')) {
          return new Response(JSON.stringify({bindings: []}), {
            status: 200,
            headers: {'content-type': 'application/json'},
          });
        }
        return new Response(JSON.stringify({}), {
          status: 200,
          headers: {'content-type': 'application/json'},
        });
      };

      defaultGaxios.defaults.fetchImplementation = mockFetch;
      const customStorage = new Storage({
        apiEndpoint: CUSTOM_ENDPOINT,
        credentials: OTHER_UNIVERSE_CREDENTIALS,
      });
      customStorage.storageTransport.gaxiosInstance.defaults.fetchImplementation =
        mockFetch;

      const customBucket = customStorage.bucket(BUCKET_NAME);
      const customFile = customBucket.file('resumable.txt');

      // 1. Default resumable upload (resumable omitted)
      await customFile.save('hello resumable', {validation: false});

      // 2. Explicit resumable: true upload
      await customFile.save('hello explicit resumable', {
        resumable: true,
        validation: false,
      });

      // 3. Explicit createResumableUpload()
      const [sessionUri] = await customFile.createResumableUpload();
      assert.strictEqual(sessionUri, `${CUSTOM_ENDPOINT}/upload/session/123`);

      // 4. Bucket IAM operations (getPolicy + testPermissions)
      const [policy] = await customBucket.iam.getPolicy();
      assert.deepStrictEqual(policy.bindings, []);
      const [permissions] = await customBucket.iam.testPermissions([
        'storage.buckets.get',
      ]);
      assert.deepStrictEqual(permissions, {'storage.buckets.get': true});

      assert.strictEqual(capturedRequests.length, 7);
      for (const req of capturedRequests) {
        assert.strictEqual(req.authorization, null);
      }
      assert.strictEqual(authRequestStub.called, false);
      assert.strictEqual(getClientStub.called, false);
      assert.strictEqual(getProjectIdStub.called, false);
    });
  });
});
