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

import assert from 'assert';
import {describe, it, before, beforeEach, afterEach} from 'mocha';
import {
  File,
  Bucket,
  Storage,
  CRC32C,
  GaxiosError,
  Notification,
  IdempotencyStrategy,
  CreateWriteStreamOptions,
  GaxiosOptionsPrepared,
} from '../src/index.js';
import {GaxiosResponse} from 'gaxios';
import sinon, {createSandbox} from 'sinon';
import {
  StorageRequestOptions,
  StorageTransport,
} from '../src/storage-transport.js';
import {GoogleAuth} from 'google-auth-library';
import {
  AvailableServiceObjectMethods,
  BucketExceptionMessages,
  BucketMetadata,
  EnableLoggingOptions,
  GetBucketSignedUrlConfig,
  LifecycleRule,
  ComposeCleanupError,
  IpFilter,
} from '../src/bucket.js';
import mime from 'mime';
import {
  CreateWriteStreamOptionsInternal,
  FileExceptionMessages,
} from '../src/file.js';
import {convertObjKeysToSnakeCase, getDirName} from '../src/util.js';
import {DeleteOptions, util} from '../src/nodejs-common/index.js';
import {RetryOptions} from '../src/nodejs-common/util.js';
import {
  EXPLICIT_IDEMPOTENCY_STRATEGY,
  isExplicitIdempotencyStrategy,
  RetryOptionsInternal,
} from '../src/storage.js';
import path from 'path';
import fs from 'fs';
import * as stream from 'stream';
import {Transform} from 'stream';

class HTTPError extends Error {
  code: number;
  constructor(message: string, code: number) {
    super(message);
    this.code = code;
  }
}

describe('Bucket', () => {
  let bucket: Bucket;
  let STORAGE: Storage;
  let sandbox: sinon.SinonSandbox;
  let storageTransport: StorageTransport;
  let originalRetryOptions: RetryOptions;
  const PROJECT_ID = 'project-id';
  const BUCKET_NAME = 'test-bucket';

  before(() => {
    sandbox = createSandbox();
    STORAGE = new Storage({projectId: PROJECT_ID});
    storageTransport = sandbox.createStubInstance(StorageTransport);
    STORAGE.storageTransport = storageTransport;
    STORAGE.retryOptions.autoRetry = true;
    originalRetryOptions = Object.assign({}, STORAGE.retryOptions);
  });

  beforeEach(() => {
    bucket = new Bucket(STORAGE, BUCKET_NAME);
  });

  afterEach(() => {
    sandbox.restore();
    for (const key of Object.keys(STORAGE.retryOptions)) {
      if (!(key in originalRetryOptions)) {
        delete (STORAGE.retryOptions as Record<string, unknown>)[key];
      }
    }
    Object.assign(STORAGE.retryOptions, originalRetryOptions);
    (STORAGE.retryOptions as RetryOptionsInternal)[
      EXPLICIT_IDEMPOTENCY_STRATEGY
    ] = isExplicitIdempotencyStrategy(originalRetryOptions);
  });

  describe('instantiation', () => {
    it('should remove a leading gs://', () => {
      const bucket = new Bucket(STORAGE, 'gs://bucket-name');
      assert.strictEqual(bucket.name, 'bucket-name');
    });

    it('should remove a trailing /', () => {
      const bucket = new Bucket(STORAGE, 'bucket-name/');
      assert.strictEqual(bucket.name, 'bucket-name');
    });

    it('should localize the name', () => {
      assert.strictEqual(bucket.name, BUCKET_NAME);
    });

    it('should localize the storage instance', () => {
      assert.strictEqual(bucket.storage, STORAGE);
    });

    describe('create', () => {
      it('should make the correct request', async () => {
        const options = {userProject: 'user-project'};
        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((reqOpts, callback) => {
            assert.strictEqual(reqOpts.method, 'POST');
            assert.strictEqual(reqOpts.url, '/storage/v1/b');
            assert.deepStrictEqual(
              reqOpts.queryParameters!.userProject,
              options.userProject,
            );
            callback(null, {data: {}});
            return Promise.resolve({data: {}});
          });
        await bucket.create(options);
      });

      it('should return an error if the request fails', done => {
        const error = new GaxiosError('err', {} as GaxiosOptionsPrepared);

        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((_reqOpts, callback) => {
            callback(error);
            return Promise.resolve();
          });
        void bucket.create((err: GaxiosError | null) => {
          assert.strictEqual(err, error);
          done();
        });
      });
    });

    describe('delete', () => {
      it('should make the correct request', () => {
        const options = {userProject: 'user-project'};
        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            assert.strictEqual(reqOpts.method, 'DELETE');
            assert.strictEqual(reqOpts.url, `/storage/v1/b/${BUCKET_NAME}`);
            assert.deepStrictEqual(
              reqOpts.queryParameters!.userProject,
              options.userProject,
            );
            return Promise.resolve();
          });
        bucket.delete(options, err => {
          assert.ifError(err);
        });
      });

      it('should return an error if the request fails', done => {
        const error = new GaxiosError('err', {} as GaxiosOptionsPrepared);

        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((_reqOpts, callback) => {
            callback(error);
            return Promise.resolve();
          });
        void bucket.delete((err: GaxiosError | null) => {
          assert.strictEqual(err, error);
          done();
        });
      });
    });

    describe('exists', () => {
      it('should make the correct request', () => {
        const options = {userProject: 'user-project'};
        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            assert.strictEqual(reqOpts.method, 'GET');
            assert.strictEqual(reqOpts.url, `/storage/v1/b/${BUCKET_NAME}`);
            assert.deepStrictEqual(
              reqOpts.queryParameters!.userProject,
              options.userProject,
            );
            return Promise.resolve();
          });
        bucket.exists(options, err => {
          assert.ifError(err);
        });
      });

      it('should return an error if the request fails', done => {
        const error = new GaxiosError('err', {} as GaxiosOptionsPrepared);

        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((_reqOpts, callback) => {
            callback(error);
            return Promise.resolve();
          });
        void bucket.exists((err: GaxiosError | null) => {
          assert.strictEqual(err, error);
          done();
        });
      });
    });

    describe('get', () => {
      it('should make the correct request', () => {
        const options = {userProject: 'user-project'};
        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            assert.strictEqual(reqOpts.method, 'GET');
            assert.strictEqual(reqOpts.url, `/storage/v1/b/${BUCKET_NAME}`);
            assert.deepStrictEqual(
              reqOpts.queryParameters!.userProject,
              options.userProject,
            );
            return Promise.resolve();
          });
        bucket.get(options, err => {
          assert.ifError(err);
        });
      });

      it('should return an error if the request fails', done => {
        const error = new GaxiosError('err', {} as GaxiosOptionsPrepared);

        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((_reqOpts, callback) => {
            callback(error);
            return Promise.resolve();
          });
        bucket.get((err: GaxiosError | null) => {
          assert.strictEqual(err, error);
          done();
        });
      });
    });

    describe('getMetadata', () => {
      it('should make the correct request', () => {
        const options = {userProject: 'user-project'};
        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            assert.strictEqual(reqOpts.method, 'GET');
            assert.strictEqual(reqOpts.url, `/storage/v1/b/${BUCKET_NAME}`);
            assert.deepStrictEqual(
              reqOpts.queryParameters!.userProject,
              options.userProject,
            );
            return Promise.resolve();
          });
        bucket.getMetadata(options, err => {
          assert.ifError(err);
        });
      });

      it('should return an error if the request fails', done => {
        const error = new GaxiosError('err', {} as GaxiosOptionsPrepared);

        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((_reqOpts, callback) => {
            callback(error);
            return Promise.resolve();
          });
        void bucket.getMetadata((err: GaxiosError | null) => {
          assert.strictEqual(err, error);
          done();
        });
      });
    });

    describe('setMetadata', () => {
      it('should make the correct request', async () => {
        const options = {
          versioning: {
            enabled: true,
          },
        };
        STORAGE.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(reqOpts => {
            assert.strictEqual(reqOpts.method, 'PATCH');
            assert.strictEqual(reqOpts.url, `/storage/v1/b/${BUCKET_NAME}`);
            assert.deepStrictEqual(
              reqOpts.queryParameters!.versioning,
              options.versioning,
            );
            return Promise.resolve();
          });
        await bucket.setMetadata(options, assert.ifError);
      });
    });

    describe('ACL objects', () => {
      it('should create an ACL object', () => {
        assert.strictEqual(bucket.acl.pathPrefix, '/acl');
        assert.strictEqual(bucket.acl.parent, bucket);
        assert.strictEqual(bucket.acl.storageTransport, storageTransport);
      });

      it('should create a default ACL object', () => {
        assert.strictEqual(bucket.acl.default.pathPrefix, '/defaultObjectAcl');
        assert.strictEqual(bucket.acl.default.parent, bucket);
        assert.strictEqual(
          bucket.acl.default.storageTransport,
          storageTransport,
        );
      });
    });

    it('should accept a `crc32cGenerator`', () => {
      const crc32cGenerator = () => {
        return new CRC32C();
      };

      const bucket = new Bucket(STORAGE, 'bucket-name', {crc32cGenerator});
      assert.strictEqual(bucket.crc32cGenerator, crc32cGenerator);
    });

    it("should use storage's `crc32cGenerator` by default", () => {
      assert.strictEqual(bucket.crc32cGenerator, STORAGE.crc32cGenerator);
    });
  });

  describe('cloudStorageURI', () => {
    it('should return the appropriate `gs://` URI', () => {
      const bucket = new Bucket(STORAGE, BUCKET_NAME);

      assert(bucket.cloudStorageURI instanceof URL);
      assert.equal(bucket.cloudStorageURI.host, BUCKET_NAME);
    });
  });

  describe('addLifecycleRule', () => {
    beforeEach(() => {
      bucket.getMetadata = sandbox.stub().callsFake(callback => {
        callback(null, {}, {});
      });
    });

    it('should accept raw input', done => {
      const rule: LifecycleRule = {
        action: {
          type: 'Delete',
        },
        condition: {},
      };

      bucket.setMetadata = sandbox
        .stub()
        .callsFake((metadata, options, callback) => {
          assert.deepStrictEqual(metadata.lifecycle!.rule, [rule]);
          callback(null);
          done();
        });

      bucket.addLifecycleRule(rule, assert.ifError);
    });

    it('should properly set condition', done => {
      const rule: LifecycleRule = {
        action: {
          type: 'Delete',
        },
        condition: {
          age: 30,
        },
      };

      bucket.setMetadata = sandbox
        .stub()
        .callsFake((metadata, options, callback) => {
          assert.deepStrictEqual(metadata.lifecycle?.rule, [
            {
              action: {
                type: 'Delete',
              },
              condition: rule.condition,
            },
          ]);
          callback(null);
          done();
        });

      bucket.addLifecycleRule(rule, assert.ifError);
    });

    it('should convert Date object to date string for condition', done => {
      const date = new Date();

      const rule: LifecycleRule = {
        action: {
          type: 'Delete',
        },
        condition: {
          createdBefore: date,
        },
      };

      bucket.setMetadata = sandbox
        .stub()
        .callsFake((metadata, options, callback) => {
          const expectedDateString = date.toISOString().replace(/T.+$/, '');

          const rule = metadata!.lifecycle!.rule![0];
          assert.strictEqual(rule.condition.createdBefore, expectedDateString);
          callback(null);
          done();
        });

      bucket.addLifecycleRule(rule, assert.ifError);
    });

    it('should optionally overwrite existing rules', done => {
      const rule: LifecycleRule = {
        action: {
          type: 'Delete',
        },
        condition: {},
      };

      const options = {
        append: false,
      };

      bucket.getMetadata = sandbox.stub().callsFake(() => {
        done(
          new GaxiosError(
            'Metadata should not be refreshed.',
            {} as GaxiosOptionsPrepared,
          ),
        );
      });

      bucket.setMetadata = sandbox
        .stub()
        .callsFake((metadata, options, callback) => {
          assert.strictEqual(metadata!.lifecycle!.rule!.length, 1);
          assert.deepStrictEqual(metadata.lifecycle?.rule, [rule]);
          callback(null);
          done();
        });

      bucket.addLifecycleRule(rule, options, assert.ifError);
    });

    it('should combine rule with existing rules by default', done => {
      const existingRule: LifecycleRule = {
        action: {
          type: 'Delete',
        },
        condition: {},
      };

      const newRule: LifecycleRule = {
        action: {
          type: 'Delete',
        },
        condition: {},
      };

      bucket.getMetadata = sandbox.stub().callsFake(callback => {
        callback(null, {lifecycle: {rule: [existingRule]}});
      });

      bucket.setMetadata = sandbox
        .stub()
        .callsFake((metadata, options, callback) => {
          assert.strictEqual(metadata!.lifecycle!.rule!.length, 2);
          assert.deepStrictEqual(metadata.lifecycle?.rule, [
            existingRule,
            newRule,
          ]);
          callback(null);
          done();
        });

      bucket.addLifecycleRule(newRule, assert.ifError);
    });

    it('should accept multiple rules', done => {
      const existingRule: LifecycleRule = {
        action: {
          type: 'Delete',
        },
        condition: {},
      };

      const newRules: LifecycleRule[] = [
        {
          action: {
            type: 'Delete',
          },
          condition: {},
        },
        {
          action: {
            type: 'Delete',
          },
          condition: {},
        },
      ];

      bucket.getMetadata = sandbox.stub().callsFake(callback => {
        callback(null, {lifecycle: {rule: [existingRule]}}, {});
      });

      bucket.setMetadata = sandbox
        .stub()
        .callsFake((metadata, options, callback) => {
          assert.strictEqual(metadata!.lifecycle!.rule!.length, 3);
          assert.deepStrictEqual(metadata.lifecycle?.rule, [
            existingRule,
            newRules[0],
            newRules[1],
          ]);
          callback(null);
          done();
        });

      bucket.addLifecycleRule(newRules, assert.ifError);
    });

    it('should pass error from getMetadata to callback', done => {
      const error = new GaxiosError(
        'from getMetadata',
        {} as GaxiosOptionsPrepared,
      );
      const rule: LifecycleRule = {
        action: {
          type: 'Delete',
        },
        condition: {},
      };

      bucket.getMetadata = sandbox.stub().callsFake(callback => {
        callback(error);
      });

      bucket.addLifecycleRule(rule, err => {
        assert.strictEqual(err, error);
        done();
      });
    });

    it('should pass error from setMetadata to callback', done => {
      const error = new GaxiosError(
        'from setMetadata',
        {} as GaxiosOptionsPrepared,
      );
      const rule: LifecycleRule = {
        action: {
          type: 'Delete',
        },
        condition: {},
      };

      bucket.getMetadata = sandbox.stub().callsFake(callback => {
        callback(null, {lifecycle: {rule: []}});
      });

      bucket.setMetadata = sandbox
        .stub()
        .callsFake((metadata, options, callback) => {
          callback(error);
        });

      bucket.addLifecycleRule(rule, err => {
        assert.strictEqual(err, error);
        done();
      });
    });
  });

  describe('combine', () => {
    it('should throw if invalid sources are provided', () => {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      assert.rejects(bucket.combine([], 'destination-file'), (err: Error) => {
        assert.strictEqual(
          err.message,
          BucketExceptionMessages.PROVIDE_SOURCE_FILE,
        );
      });
    });

    it('should throw if a destination is not provided', () => {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      assert.rejects(bucket.combine(['1', '2'], ''), (err: Error) => {
        assert.strictEqual(
          err.message,
          BucketExceptionMessages.DESTINATION_FILE_NOT_SPECIFIED,
        );
      });
    });

    it('should accept string or file input for sources', done => {
      const file1 = bucket.file('1.txt');
      const file2 = bucket.file('2.txt');
      const destinationFileName = bucket.file('destination.txt');

      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          const body = JSON.parse(reqOpts.body);
          assert.strictEqual(reqOpts.method, 'POST');
          assert.strictEqual(
            reqOpts.url,
            '/storage/v1/b/test-bucket/o/destination.txt/compose',
          );
          assert.strictEqual(body.sourceObjects[0].name, file1.name);
          assert.strictEqual(body.sourceObjects[1].name, file2.name);
          done();
        });

      bucket.combine([file1, file2], destinationFileName, done);
    });

    it('should use content type from the destination metadata', async () => {
      const destination = bucket.file('destination.txt');

      storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          const body = JSON.parse(reqOpts.body);
          assert.strictEqual(
            body.destination.contentType,
            mime.getType(destination.name),
          );
          callback(null, {});
          return Promise.resolve({});
        });

      await bucket.combine(['1', '2'], destination);
    });

    it('should use content type from the destination metadata', async () => {
      const destination = bucket.file('destination.txt');
      destination.metadata = {contentType: 'content-type'};

      storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          const body = JSON.parse(reqOpts.body);
          assert.strictEqual(
            body.destination.contentType,
            destination.metadata.contentType,
          );
          callback(null, {});
          return Promise.resolve({});
        });

      await bucket.combine(['1', '2'], destination);
    });

    it('should detect dest content type if not in metadata', async () => {
      const destination = bucket.file('destination.txt');

      storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          const body = JSON.parse(reqOpts.body);
          assert.strictEqual(
            body.destination.contentType,
            mime.getType(destination.name),
          );
          callback(null, {});
          return Promise.resolve({});
        });

      await bucket.combine(['1', '2'], destination);
    });

    it('should make correct API request', done => {
      const sources = [bucket.file('1.foo'), bucket.file('2.foo')];
      const destination = bucket.file('destination.foo');

      storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        const body = JSON.parse(reqOpts.body);
        assert.strictEqual(
          reqOpts.url,
          '/storage/v1/b/test-bucket/o/destination.foo/compose',
        );
        assert.deepStrictEqual(body, {
          destination: {},
          sourceObjects: [{name: sources[0].name}, {name: sources[1].name}],
        });
        done();
      });

      bucket.combine(sources, destination, done);
    });

    it('should encode the destination file name', done => {
      const sources = [bucket.file('1.txt'), bucket.file('2.txt')];
      const destination = bucket.file('needs encoding.jpg');

      storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        assert.strictEqual(reqOpts.url.indexOf(destination), -1);
        done();
      });

      bucket.combine(sources, destination, done);
    });

    for (const invalidName of ['.', '..']) {
      it(`should reject a mutated dot-only destination file name "${invalidName}" without sending a request`, async () => {
        const sources = [bucket.file('1.txt'), bucket.file('2.txt')];
        const destination = bucket.file('destination.txt');
        destination.name = invalidName;
        const makeRequestStub = sandbox.stub().resolves({});
        storageTransport.makeRequest = makeRequestStub;
        const initialAutoRetry = bucket.storage.retryOptions.autoRetry;

        await assert.rejects(bucket.combine(sources, destination), {
          message: FileExceptionMessages.INVALID_FILE_NAME,
        });
        assert.strictEqual(makeRequestStub.called, false);
        assert.strictEqual(
          bucket.storage.retryOptions.autoRetry,
          initialAutoRetry,
        );
      });

      it(`should deliver mutated dot-only destination error "${invalidName}" to callback`, async () => {
        const sources = [bucket.file('1.txt'), bucket.file('2.txt')];
        const destination = bucket.file('destination.txt');
        destination.name = invalidName;
        const makeRequestStub = sandbox.stub().resolves({});
        storageTransport.makeRequest = makeRequestStub;
        const initialAutoRetry = bucket.storage.retryOptions.autoRetry;

        await new Promise<void>((resolve, reject) => {
          bucket.combine(sources, destination, err => {
            try {
              assert.ok(err instanceof Error);
              assert.strictEqual(
                err.message,
                FileExceptionMessages.INVALID_FILE_NAME,
              );
              assert.strictEqual(makeRequestStub.called, false);
              assert.strictEqual(
                bucket.storage.retryOptions.autoRetry,
                initialAutoRetry,
              );
              resolve();
            } catch (assertionErr) {
              reject(assertionErr);
            }
          });
        });
      });

      it(`should reject string dot-only source/destination "${invalidName}" in Promise and callback modes without leaking autoRetry`, async () => {
        const makeRequestStub = sandbox.stub().resolves({});
        storageTransport.makeRequest = makeRequestStub;
        bucket.storage.retryOptions.autoRetry = true;
        const freshBucket = new Bucket(bucket.storage, BUCKET_NAME);

        await assert.rejects(freshBucket.combine(['1.txt'], invalidName), {
          message: FileExceptionMessages.INVALID_FILE_NAME,
        });
        assert.strictEqual(freshBucket.storage.retryOptions.autoRetry, true);

        await assert.rejects(freshBucket.combine([invalidName], 'dest.txt'), {
          message: FileExceptionMessages.INVALID_FILE_NAME,
        });
        assert.strictEqual(freshBucket.storage.retryOptions.autoRetry, true);

        const expectInvalidCallback = (
          sources: string[],
          destination: string,
        ) =>
          new Promise<void>((resolve, reject) => {
            freshBucket.combine(sources, destination, err => {
              try {
                assert.ok(err instanceof Error);
                assert.strictEqual(
                  err.message,
                  FileExceptionMessages.INVALID_FILE_NAME,
                );
                assert.strictEqual(
                  freshBucket.storage.retryOptions.autoRetry,
                  true,
                );
                resolve();
              } catch (assertionErr) {
                reject(assertionErr);
              }
            });
          });

        await expectInvalidCallback(['1.txt'], invalidName);
        await expectInvalidCallback([invalidName], 'dest.txt');
        assert.strictEqual(makeRequestStub.called, false);
      });
    }

    it('should send a source generation value if available', done => {
      const sources = [bucket.file('1.txt'), bucket.file('2.txt')];
      sources[0].metadata = {generation: 1};
      sources[1].metadata = {generation: 2};

      const destination = bucket.file('destination.txt');

      storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        const body = JSON.parse(reqOpts.body);
        assert.deepStrictEqual(body.sourceObjects, [
          {name: sources[0].name, generation: sources[0].metadata.generation},
          {name: sources[1].name, generation: sources[1].metadata.generation},
        ]);
        done();
      });

      bucket.combine(sources, destination, done);
    });

    it('should accept userProject option', () => {
      const options = {
        userProject: 'user-project-id',
      };

      const sources = [bucket.file('1.txt'), bucket.file('2.txt')];
      const destination = bucket.file('destination.txt');

      storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        assert.deepStrictEqual(reqOpts.queryParameters, options);
        return Promise.resolve({});
      });

      bucket.combine(sources, destination, options, assert.ifError);
    });

    it('should accept precondition options', () => {
      const options = {
        ifGenerationMatch: 100,
        ifGenerationNotMatch: 101,
        ifMetagenerationMatch: 102,
        ifMetagenerationNotMatch: 103,
      };

      const sources = [bucket.file('1.txt'), bucket.file('2.txt')];
      const destination = bucket.file('destination.txt');

      storageTransport.makeRequest = sandbox.stub().callsFake(reqOpts => {
        assert.strictEqual(
          reqOpts.queryParameters.ifGenerationMatch,
          options.ifGenerationMatch,
        );
        assert.strictEqual(
          reqOpts.queryParameters.ifGenerationNotMatch,
          options.ifGenerationNotMatch,
        );
        assert.strictEqual(
          reqOpts.queryParameters.ifMetagenerationMatch,
          options.ifMetagenerationMatch,
        );
        assert.strictEqual(
          reqOpts.queryParameters.ifMetagenerationNotMatch,
          options.ifMetagenerationNotMatch,
        );
        return Promise.resolve({});
      });

      bucket.combine(sources, destination, options, assert.ifError);
    });

    it('should execute the callback', async () => {
      const sources = [bucket.file('1.txt'), bucket.file('2.txt')];
      const destination = bucket.file('destination.txt');

      storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(null);
          return Promise.resolve();
        });

      await bucket.combine(sources, destination);
    });

    it('should execute the callback with an error', () => {
      const sources = [bucket.file('1.txt'), bucket.file('2.txt')];
      const destination = bucket.file('destination.txt');

      const error = new GaxiosError('Error.', {} as GaxiosOptionsPrepared);

      storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(error);
          return Promise.resolve();
        });

      bucket.combine(sources, destination, err => {
        assert.strictEqual(err, error);
      });
    });

    it('should execute the callback with apiResponse', () => {
      const sources = [bucket.file('1.txt'), bucket.file('2.txt')];
      const destination = bucket.file('destination.txt');
      const resp = {success: true};

      storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(null, resp);
          return Promise.resolve();
        });

      bucket.combine(sources, destination, (err, obj, apiResponse) => {
        assert.strictEqual(resp, apiResponse);
      });
    });

    it('should set maxRetries to 0 when ifGenerationMatch is undefined', done => {
      const sources = [bucket.file('1.txt'), bucket.file('2.txt')];
      const destination = bucket.file('destination.txt');

      storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          assert.strictEqual(reqOpts.maxRetries, 0);
          callback(null);
          return Promise.resolve();
        });

      bucket.combine(sources, destination, done);
    });

    it('should delete source objects if deleteSourceObjects is true', done => {
      const sources = [bucket.file('1.foo'), bucket.file('2.foo')];
      const destination = bucket.file('destination.foo');

      // Set generation on the first file and leave second file without generation
      sources[0].generation = 12345;

      let deletedCount = 0;
      sources[0].delete = async (opts?: DeleteOptions) => {
        assert.strictEqual(opts?.userProject, 'user-project-id');
        assert.strictEqual(opts?.ignoreNotFound, true);
        assert.strictEqual(opts?.ifGenerationMatch, 12345);
        deletedCount++;
        return [{}] as unknown as [GaxiosResponse];
      };
      sources[1].delete = async (opts?: DeleteOptions) => {
        assert.strictEqual(opts?.userProject, 'user-project-id');
        assert.strictEqual(opts?.ignoreNotFound, true);
        assert.strictEqual(opts?.ifGenerationMatch, undefined);
        deletedCount++;
        return [{}] as unknown as [GaxiosResponse];
      };

      storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          assert.strictEqual(
            (reqOpts.queryParameters as Record<string, unknown>)
              ?.deleteSourceObjects,
            undefined,
          );
          const body = JSON.parse(reqOpts.body as string);
          assert.strictEqual(body.deleteSourceObjects, undefined);
          assert.strictEqual(body.sourceObjects[0].generation, 12345);
          callback!(null, {});
          return Promise.resolve();
        });

      bucket.combine(
        sources,
        destination,
        {deleteSourceObjects: true, userProject: 'user-project-id'},
        (err: Error | null) => {
          assert.ifError(err);
          assert.strictEqual(deletedCount, 2);
          done();
        },
      );
    });

    it('should not delete source objects if deleteSourceObjects is false/omitted', done => {
      const sources = [bucket.file('1.foo'), bucket.file('2.foo')];
      const destination = bucket.file('destination.foo');

      let deletedCount = 0;
      sources.forEach(source => {
        source.delete = async () => {
          deletedCount++;
          return [{}] as unknown as [GaxiosResponse];
        };
      });

      storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          const body = JSON.parse(reqOpts.body as string);
          assert.strictEqual(body.deleteSourceObjects, undefined);
          callback!(null, {});
          return Promise.resolve();
        });

      bucket.combine(sources, destination, (err: Error | null) => {
        assert.ifError(err);
        assert.strictEqual(deletedCount, 0);
        done();
      });
    });

    it('should not delete source objects if compose operation fails', done => {
      const sources = [bucket.file('1.foo'), bucket.file('2.foo')];
      const destination = bucket.file('destination.foo');
      const composeError = new Error('Compose failed.');

      let deletedCount = 0;
      sources.forEach(source => {
        source.delete = async () => {
          deletedCount++;
          return [{}] as unknown as [GaxiosResponse];
        };
      });

      storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          const body = JSON.parse(reqOpts.body as string);
          assert.strictEqual(body.deleteSourceObjects, undefined);
          callback!(composeError);
          return Promise.resolve();
        });

      bucket.combine(
        sources,
        destination,
        {deleteSourceObjects: true},
        (err: Error | null) => {
          assert.strictEqual(err, composeError);
          assert.strictEqual(deletedCount, 0);
          done();
        },
      );
    });

    it('should return ComposeCleanupError if deleting source objects fails', done => {
      const sources = [bucket.file('1.foo'), bucket.file('2.foo')];
      const destination = bucket.file('destination.foo');
      const deleteError = new Error('Delete failed.');

      sources[0].delete = async (opts?: DeleteOptions) => {
        assert.strictEqual(opts?.userProject, 'user-project-id');
        assert.strictEqual(opts?.ignoreNotFound, true);
        throw deleteError;
      };
      sources[1].delete = async (opts?: DeleteOptions) => {
        assert.strictEqual(opts?.userProject, 'user-project-id');
        assert.strictEqual(opts?.ignoreNotFound, true);
        return [{}] as unknown as [GaxiosResponse];
      };

      storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          const body = JSON.parse(reqOpts.body as string);
          assert.strictEqual(body.deleteSourceObjects, undefined);
          callback!(null, {success: true});
          return Promise.resolve();
        });

      void bucket.combine(
        sources,
        destination,
        {deleteSourceObjects: true, userProject: 'user-project-id'},
        (err, newFile, apiResponse) => {
          try {
            assert.ok(err instanceof ComposeCleanupError);
            assert.strictEqual(err!.name, 'ComposeCleanupError');
            assert.deepStrictEqual(err!.errors, [deleteError]);
            assert.strictEqual(err!.newFile, destination);
            assert.deepStrictEqual(err!.apiResponse, {success: true});

            // Also check callback arguments
            assert.strictEqual(newFile, destination);
            assert.deepStrictEqual(apiResponse, {success: true});
            done();
          } catch (assertErr) {
            done(assertErr);
          }
        },
      );
    });

    it('should not mutate or overwrite storage.retryOptions.autoRetry during combine', async () => {
      const sources = [bucket.file('1.foo'), bucket.file('2.foo')];
      const destination = bucket.file('destination.foo');

      bucket.storage.retryOptions.autoRetry = true;
      storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          // Unguarded combine must pass maxRetries: 0 without mutating shared autoRetry
          assert.strictEqual(reqOpts.maxRetries, 0);
          assert.strictEqual(bucket.storage.retryOptions.autoRetry, true);
          // Simulate a concurrent caller toggling autoRetry while combine is in flight
          bucket.storage.retryOptions.autoRetry = false;
          callback!(null, {success: true});
          return Promise.resolve();
        });

      await bucket.combine(sources, destination);
      // Callback must not clobber concurrent autoRetry back to true
      assert.strictEqual(bucket.storage.retryOptions.autoRetry, false);
    });
  });

  describe('createChannel', () => {
    const ID = 'id';
    const CONFIG = {
      address: 'https://...',
    };

    it('should throw if an ID is not provided', () => {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      assert.rejects(
        bucket.createChannel(undefined as unknown as string, CONFIG),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            BucketExceptionMessages.CHANNEL_ID_REQUIRED,
          );
        },
      );
    });

    it('should make the correct request', done => {
      const config = Object.assign({}, CONFIG, {
        a: 'b',
        c: 'd',
      });
      const originalConfig = Object.assign({}, config);

      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(reqOpts.method, 'POST');
          assert.strictEqual(
            reqOpts.url,
            `/storage/v1/b/${BUCKET_NAME}/o/watch`,
          );

          const expectedJson = Object.assign({}, config, {
            id: ID,
            type: 'web_hook',
          });
          assert.deepStrictEqual(JSON.parse(reqOpts.body), expectedJson);
          assert.deepStrictEqual(config, originalConfig);

          done();
        });

      bucket.createChannel(ID, config, assert.ifError);
    });

    it('should accept userProject option', done => {
      const options = {
        userProject: 'user-project-id',
      };

      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.deepStrictEqual(reqOpts.queryParameters, options);
          done();
        });

      bucket.createChannel(ID, CONFIG, options, assert.ifError);
    });

    describe('error', () => {
      const error = new GaxiosError('Error.', {} as GaxiosOptionsPrepared);
      const apiResponse = {};

      beforeEach(() => {
        bucket.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake((_reqOpts, callback) => {
            callback(error, null, apiResponse);
            return Promise.resolve();
          });
      });

      it('should execute callback with error & API response', done => {
        bucket.createChannel(ID, CONFIG, {}, (err, channel, apiResponse_) => {
          assert.strictEqual(err, error);
          assert.strictEqual(channel, null);
          assert.strictEqual(apiResponse_, apiResponse);
          done();
        });
      });
    });

    describe('success', () => {
      const apiResponse = {
        resourceId: 'resource-id',
      };

      beforeEach(() => {
        bucket.storageTransport.makeRequest = sandbox
          .stub()
          .resolves(apiResponse);
      });

      it('should exec a callback with Channel & API response', () => {
        const channel = {};

        bucket.storage.channel = sandbox
          .stub()
          .callsFake((id: string, resourceId: string) => {
            assert.strictEqual(id, ID);
            assert.strictEqual(resourceId, apiResponse.resourceId);
            return channel;
          });

        bucket.createChannel(ID, CONFIG, {}, (err, channel_, apiResponse_) => {
          assert.ifError(err);
          assert.strictEqual(channel_, channel);
          assert.strictEqual(channel_.metadata, apiResponse);
          assert.strictEqual(apiResponse_, apiResponse);
        });
      });
    });
  });

  describe('createNotification', () => {
    const PUBSUB_SERVICE_PATH = '//pubsub.googleapis.com/';
    const TOPIC = 'my-topic';
    const FULL_TOPIC_NAME =
      PUBSUB_SERVICE_PATH + `projects/${PROJECT_ID}/topics/` + TOPIC;

    it('should throw an error if a valid topic is not provided', () => {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      assert.rejects(
        bucket.createNotification(undefined as unknown as string),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            BucketExceptionMessages.TOPIC_NAME_REQUIRED,
          );
        },
      );
    });

    it('should throw an error if topic is not a string', () => {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      assert.rejects(
        bucket.createNotification(123 as unknown as string),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            BucketExceptionMessages.TOPIC_NAME_REQUIRED,
          );
        },
      );
    });

    it('should make the correct request', done => {
      const topic = 'projects/my-project/topics/my-topic';
      const options = {payloadFormat: 'NONE'};
      const expectedTopic = PUBSUB_SERVICE_PATH + topic;
      const expectedJson = Object.assign(
        {topic: expectedTopic},
        convertObjKeysToSnakeCase(options),
      );

      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(reqOpts.method, 'POST');
          assert.strictEqual(
            reqOpts.url,
            `/storage/v1/b/${BUCKET_NAME}/notificationConfigs`,
          );
          assert.deepStrictEqual(JSON.parse(reqOpts.body), expectedJson);
          assert.notStrictEqual(reqOpts.body, options);
          done();
        });

      bucket.createNotification(topic, options, assert.ifError);
    });

    it('should accept incomplete topic names', done => {
      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          const body = JSON.parse(reqOpts.body);
          assert.strictEqual(body.topic, FULL_TOPIC_NAME);
          done();
        });

      bucket.createNotification(TOPIC, {}, assert.ifError);
    });

    it('should set a default payload format', done => {
      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          const body = JSON.parse(reqOpts.body);
          assert.strictEqual(body.payload_format, 'JSON_API_V1');
          done();
        });

      bucket.createNotification(TOPIC, {}, assert.ifError);
    });

    it('should optionally accept options', done => {
      const expectedJson = {
        topic: FULL_TOPIC_NAME,
        payload_format: 'JSON_API_V1',
      };

      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.deepStrictEqual(JSON.parse(reqOpts.body), expectedJson);
          done();
        });

      bucket.createNotification(TOPIC, assert.ifError);
    });

    it('should accept a userProject', done => {
      const options = {
        userProject: 'grape-spaceship-123',
      };

      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(
            reqOpts.queryParameters.userProject,
            options.userProject,
          );
          done();
        });

      bucket.createNotification(TOPIC, options, assert.ifError);
    });

    it('should return errors to the callback', done => {
      const error = new GaxiosError('err', {} as GaxiosOptionsPrepared);
      const response = {};

      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          callback(error, null, response);
          return Promise.resolve();
        });

      bucket.createNotification(TOPIC, {}, (err, notification, resp) => {
        assert.strictEqual(err, error);
        assert.strictEqual(notification, null);
        assert.strictEqual(resp, response);
        done();
      });
    });

    it('should return a notification object', () => {
      const fakeId = '123';
      const response = {id: fakeId};
      const fakeNotification = {};

      bucket.storageTransport.makeRequest = sandbox.stub().resolves(response);

      bucket.notification = sandbox.stub().callsFake(id => {
        assert.strictEqual(id, fakeId);
        return fakeNotification;
      });

      bucket.createNotification(TOPIC, {}, (err, notification) => {
        assert.ifError(err);
        assert.strictEqual(notification, fakeNotification);
        assert.strictEqual(notification.metadata, response);
      });
    });
  });

  describe('deleteFiles', () => {
    it('should accept only a callback', done => {
      const file = new File(bucket, '1');
      sandbox.stub(file, 'delete').resolves();

      const readable = stream.Readable.from([file]);

      bucket.getFilesStream = (query: {}) => {
        assert.deepStrictEqual(query, {});
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return readable as any;
      };

      bucket.deleteFiles(done);
    });

    it('should get files from the bucket', done => {
      const query = {
        prefix: 'my-folder/',
        force: true,
      };
      const file = new File(bucket, '1');
      sandbox.stub(file, 'delete').resolves();

      const readable = stream.Readable.from([file]);

      bucket.getFilesStream = (query_: {}) => {
        assert.deepStrictEqual(query_, query);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return readable as any;
      };

      bucket.deleteFiles(query, done);
    });

    it('should delete the files', done => {
      const query = {force: true};
      let timesCalled = 0;

      const files = [new File(bucket, '1'), new File(bucket, '2')];
      files.forEach(file => {
        sandbox.stub(file, 'delete').callsFake(query_ => {
          timesCalled++;
          assert.strictEqual(query_, query);
          return Promise.resolve();
        });
      });

      bucket.getFilesStream = (query_: {}) => {
        assert.strictEqual(query_, query);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return stream.Readable.from(files) as any;
      };

      bucket.deleteFiles(query, err => {
        assert.ifError(err);
        assert.strictEqual(timesCalled, files.length);
        done();
      });
    });

    it('should execute callback with error from getting files', done => {
      const error = new Error('Error.');
      const readable = new stream.Readable({
        read() {
          this.destroy(error);
        },
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      bucket.getFilesStream = () => readable as any;

      bucket.deleteFiles({}, err => {
        assert.strictEqual(err, error);
        done();
      });
    });

    it('should execute callback with error from deleting file', done => {
      const error = new Error('Error.');
      const file = new File(bucket, '1');
      sandbox.stub(file, 'delete').rejects(error);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      bucket.getFilesStream = () => stream.Readable.from([file]) as any;

      bucket.deleteFiles({}, err => {
        assert.strictEqual(err, error);
        done();
      });
    });

    it('should execute callback with error from deleting file', done => {
      const error = new Error('Error.');
      const files = [new File(bucket, '1'), new File(bucket, '2')];

      files.forEach(f => sandbox.stub(f, 'delete').rejects(error));
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      bucket.getFilesStream = () => stream.Readable.from(files) as any;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      void bucket.deleteFiles({force: true}, (errs: any) => {
        assert.ok(Array.isArray(errs));
        assert.strictEqual(errs[0], error);
        assert.strictEqual(errs[1], error);
        done();
      });
    });
  });

  describe('deleteLabels', () => {
    describe('all labels', () => {
      it('should get all of the label names', done => {
        sandbox.stub(bucket, 'getLabels').callsFake(() => {
          done();
        });

        bucket.deleteLabels(assert.ifError);
      });

      it('should return an error from getLabels()', () => {
        const error = new GaxiosError('Error.', {} as GaxiosOptionsPrepared);

        bucket.getLabels = sandbox.stub().rejects(error);

        bucket.deleteLabels(err => {
          assert.strictEqual(err, error);
        });
      });

      it('should call setLabels with all label names', done => {
        const labels = {
          labelone: 'labelonevalue',
          labeltwo: 'labeltwovalue',
        };

        bucket.getLabels = sandbox.stub().callsFake(callback => {
          callback(null, labels);
        });

        bucket.setLabels = sandbox.stub().callsFake((labels, callback) => {
          assert.deepStrictEqual(labels, {
            labelone: null,
            labeltwo: null,
          });
          callback();
        });

        bucket.deleteLabels(done);
      });
    });

    describe('single label', () => {
      const LABEL = 'labelname';

      it('should call setLabels with a single label', done => {
        bucket.setLabels = sandbox.stub().callsFake((labels, callback) => {
          assert.deepStrictEqual(labels, {
            [LABEL]: null,
          });
          callback();
        });

        bucket.deleteLabels(LABEL, done);
      });
    });

    describe('multiple labels', () => {
      const LABELS = ['labelonename', 'labeltwoname'];

      it('should call setLabels with multiple labels', done => {
        bucket.setLabels = sandbox.stub().callsFake((labels, callback) => {
          assert.deepStrictEqual(labels, {
            labelonename: null,
            labeltwoname: null,
          });
          callback();
        });

        bucket.deleteLabels(LABELS, done);
      });
    });
  });

  describe('disableRequesterPays', () => {
    it('should call setMetadata correctly', done => {
      bucket.setMetadata = sandbox
        .stub()
        .callsFake(
          (metadata: {}, _optionsOrCallback: {}, callback: Function) => {
            assert.deepStrictEqual(metadata, {
              billing: {
                requesterPays: false,
              },
            });
            process.nextTick(() => callback(null));
          },
        );

      bucket.disableRequesterPays(done);
    });

    it('should not require a callback', () => {
      bucket.setMetadata = sandbox
        .stub()
        .callsFake(
          (metadata: {}, optionsOrCallback: {}, callback: Function) => {
            assert.equal(callback, undefined);
          },
        );

      void bucket.disableRequesterPays();
    });

    it('should disable retries via maxRetries: 0 without mutating shared autoRetry when ifMetagenerationMatch is undefined', done => {
      const setMetadataStub = sandbox
        .stub(Object.getPrototypeOf(Bucket.prototype), 'setMetadata')
        .callsFake((_metadata, opts) => {
          assert.strictEqual((opts as {maxRetries?: number})?.maxRetries, 0);
          assert.strictEqual(bucket.storage.retryOptions.autoRetry, true);
          return Promise.resolve([]);
        });

      bucket.disableRequesterPays(err => {
        assert.ifError(err);
        assert.strictEqual(setMetadataStub.calledOnce, true);
        assert.strictEqual(bucket.storage.retryOptions.autoRetry, true);
        done();
      });
    });
  });

  describe('enableLogging', () => {
    const PREFIX = 'prefix';

    beforeEach(() => {
      sandbox.stub(bucket.iam, 'getPolicy').resolves([{bindings: []}]);
      sandbox.stub(bucket.iam, 'setPolicy').resolves();
      sandbox.stub(bucket, 'setMetadata').resolves([]);
    });

    it('should throw if a config object is not provided', () => {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      assert.rejects(
        bucket.enableLogging(undefined as unknown as EnableLoggingOptions),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            BucketExceptionMessages.CONFIGURATION_OBJECT_PREFIX_REQUIRED,
          );
        },
      );
    });

    it('should throw if config is a function', () => {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises, @typescript-eslint/no-explicit-any
      assert.rejects(bucket.enableLogging({} as any), (err: Error) => {
        assert.strictEqual(
          err.message,
          BucketExceptionMessages.CONFIGURATION_OBJECT_PREFIX_REQUIRED,
        );
      });
    });

    it('should throw if a prefix is not provided', () => {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      assert.rejects(
        bucket.enableLogging({
          bucket: 'bucket-name',
        } as unknown as EnableLoggingOptions),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            BucketExceptionMessages.CONFIGURATION_OBJECT_PREFIX_REQUIRED,
          );
        },
      );
    });

    it('should add IAM permissions', () => {
      const policy = {
        bindings: [{}],
      };
      bucket.iam.setPolicy = sandbox.stub().callsFake(policy_ => {
        assert.deepStrictEqual(policy, policy_);
        assert.deepStrictEqual(policy_.bindings, [
          policy.bindings[0],
          {
            members: ['group:cloud-storage-analytics@google.com'],
            role: 'roles/storage.objectCreator',
          },
        ]);
        return Promise.resolve();
      });

      bucket.enableLogging({prefix: PREFIX}, assert.ifError);
    });

    it('should return an error from getting the IAM policy', done => {
      const error = new GaxiosError('Error.', {} as GaxiosOptionsPrepared);

      bucket.iam.getPolicy = sandbox.stub().callsFake(() => {
        throw error;
      });

      bucket.enableLogging({prefix: PREFIX}, err => {
        assert.strictEqual(err, error);
        done();
      });
    });

    it('should return an error from setting the IAM policy', done => {
      const error = new GaxiosError('Error.', {} as GaxiosOptionsPrepared);

      bucket.iam.setPolicy = sandbox.stub().callsFake(() => {
        throw error;
      });

      bucket.enableLogging({prefix: PREFIX}, err => {
        assert.strictEqual(err, error);
        done();
      });
    });

    it('should update the logging metadata configuration', done => {
      bucket.setMetadata = sandbox.stub().callsFake(metadata => {
        assert.deepStrictEqual(metadata.logging, {
          logBucket: bucket.id,
          logObjectPrefix: PREFIX,
        });
        setImmediate(done);
        return Promise.resolve([]);
      });

      bucket.enableLogging({prefix: PREFIX}, assert.ifError);
    });

    it('should allow a custom bucket to be provided', done => {
      const bucketName = 'bucket-name';

      bucket.setMetadata = sandbox.stub().callsFake(metadata => {
        assert.deepStrictEqual(metadata!.logging!.logBucket, bucketName);
        setImmediate(done);
        return Promise.resolve([]);
      });

      bucket.enableLogging(
        {
          prefix: PREFIX,
          bucket: bucketName,
        },
        assert.ifError,
      );
    });

    it('should accept a Bucket object', done => {
      const bucketForLogging = new Bucket(STORAGE, 'bucket-name');

      bucket.setMetadata = sandbox.stub().callsFake(metadata => {
        assert.deepStrictEqual(
          metadata!.logging!.logBucket,
          bucketForLogging.id,
        );
        setImmediate(done);
        return Promise.resolve([]);
      });

      bucket.enableLogging(
        {
          prefix: PREFIX,
          bucket: bucketForLogging,
        },
        assert.ifError,
      );
    });

    it('should execute the callback with the setMetadata response', done => {
      const setMetadataResponse = {};

      bucket.setMetadata = sandbox
        .stub()
        .callsFake(
          (metadata: {}, optionsOrCallback: {}, callback: Function) => {
            process.nextTick(() => callback(null, setMetadataResponse));
          },
        );

      bucket.enableLogging({prefix: PREFIX}, (err, response) => {
        assert.ifError(err);
        assert.strictEqual(response, setMetadataResponse);
        done();
      });
    });

    it('should return an error from the setMetadata call failing', done => {
      const error = new GaxiosError('Error.', {} as GaxiosOptionsPrepared);

      bucket.setMetadata = sandbox.stub().callsFake(() => {
        throw error;
      });

      bucket.enableLogging({prefix: PREFIX}, err => {
        assert.strictEqual(err, error);
        done();
      });
    });
  });

  describe('enableRequesterPays', () => {
    it('should call setMetadata correctly', done => {
      bucket.setMetadata = sandbox
        .stub()
        .callsFake(
          (metadata: {}, optionsOrCallback: {}, callback: Function) => {
            assert.deepStrictEqual(metadata, {
              billing: {
                requesterPays: true,
              },
            });
            process.nextTick(() => callback(null));
          },
        );

      bucket.enableRequesterPays(done);
    });

    it('should not require a callback', () => {
      bucket.setMetadata = sandbox
        .stub()
        .callsFake(
          (metadata: {}, optionsOrCallback: {}, callback: Function) => {
            assert.equal(callback, undefined);
          },
        );

      void bucket.enableRequesterPays();
    });
  });

  describe('file', () => {
    const FILE_NAME = 'remote-file-name.jpg';
    let file: File;
    const options = {generation: 123};

    beforeEach(() => {
      file = bucket.file(FILE_NAME, options);
    });

    it('should throw if no name is provided', () => {
      assert.throws(
        () => {
          bucket.file('');
        },
        (err: Error) => {
          assert.strictEqual(
            err.message,
            BucketExceptionMessages.SPECIFY_FILE_NAME,
          );
          return true;
        },
      );
    });

    for (const invalidName of ['.', '..']) {
      it(`should throw if name is "${invalidName}"`, () => {
        assert.throws(
          () => {
            bucket.file(invalidName);
          },
          (err: Error) => {
            assert.strictEqual(
              err.message,
              FileExceptionMessages.INVALID_FILE_NAME,
            );
            return true;
          },
        );
      });
    }

    for (const validName of ['.env', '.gitignore', 'folder/../file']) {
      it(`should allow valid dot-containing name "${validName}"`, () => {
        const dotFile = bucket.file(validName);
        assert.strictEqual(dotFile.name, validName);
      });
    }

    it('should return a File object', () => {
      assert(file instanceof File);
    });

    it('should pass bucket to File object', () => {
      assert.deepStrictEqual(file.bucket, bucket);
    });

    it('should pass filename to File object', () => {
      assert.strictEqual(file.name, FILE_NAME);
    });

    it('should pass configuration object to File', () => {
      assert.deepStrictEqual(file.generation, options.generation);
    });
  });

  describe('getFiles', () => {
    it('should get files without a query', () => {
      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(reqOpts.url, `/storage/v1/b/${BUCKET_NAME}/o`);
          assert.deepStrictEqual(reqOpts.queryParameters, {});
        });

      bucket.getFiles(util.noop);
    });

    it('should get files with a query', done => {
      const token = 'next-page-token';
      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.deepStrictEqual(reqOpts.queryParameters, {
            maxResults: 5,
            pageToken: token,
            includeFoldersAsPrefixes: true,
            delimiter: '/',
            autoPaginate: false,
          });
          done();
        });
      bucket.getFiles(
        {
          maxResults: 5,
          pageToken: token,
          includeFoldersAsPrefixes: true,
          delimiter: '/',
          autoPaginate: false,
        },
        util.noop,
      );
    });

    it('should return nextQuery if more results exist', () => {
      const token = 'next-page-token';
      const nextQuery_ = {maxResults: 5, pageToken: token};

      bucket.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
        return Promise.resolve({
          nextPageToken: token,
          items: [],
        });
      });

      bucket.getFiles(
        {maxResults: 5, pageToken: token},
        (err, results, nextQuery) => {
          assert.ifError(err);
          assert.deepStrictEqual(nextQuery, nextQuery_);
        },
      );
    });

    it('should return null nextQuery if there are no more results', () => {
      bucket.storageTransport.makeRequest = sandbox.stub().callsFake(() => {
        return Promise.resolve({
          items: [],
        });
      });
      bucket.getFiles({maxResults: 5}, (err, results, nextQuery) => {
        assert.strictEqual(nextQuery, null);
      });
    });

    it('should return File objects', () => {
      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .resolves({items: [{name: 'fake-file-name', generation: 1}]});
      bucket.getFiles((err, files) => {
        assert.ifError(err);
        assert(files instanceof File);
        assert.strictEqual(typeof files[0].generation, 'undefined');
      });
    });

    it('should return versioned Files if queried for versions', () => {
      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .resolves({items: [{name: 'fake-file-name', generation: 1}]});

      bucket.getFiles({versions: true}, (err, files) => {
        assert.ifError(err);
        assert(files instanceof File);
        assert.strictEqual(files[0].generation, 1);
      });
    });

    it('should return Files with specified values if queried for fields', () => {
      bucket.storageTransport.makeRequest = sandbox.stub().resolves({
        items: [{name: 'fake-file-name'}],
      });

      bucket.getFiles({fields: 'items(name)'}, (err, files) => {
        assert.ifError(err);
        assert(files instanceof File);
        assert.strictEqual(files[0].name, 'fake-file-name');
      });
    });

    it('should add nextPageToken to fields for autoPaginate', async () => {
      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(
            reqOpts.queryParameters.fields,
            'items(name),nextPageToken',
          );
          return Promise.resolve({
            items: [{name: 'fake-file-name'}],
            nextPageToken: 'fake-page-token',
          });
        });

      bucket.getFiles(
        {fields: 'items(name)', autoPaginate: true},
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (err: Error | null, files?: File[], nextQuery?: any) => {
          assert.ifError(err);
          assert.strictEqual(files![0].name, 'fake-file-name');
          assert.strictEqual(nextQuery.pageToken, 'fake-page-token');
        },
      );
    });

    it('should return soft-deleted Files if queried for softDeleted', () => {
      const softDeletedTime = new Date('1/1/2024').toISOString();
      bucket.storageTransport.makeRequest = sandbox.stub().resolves({
        items: [{name: 'fake-file-name', generation: 1, softDeletedTime}],
      });

      bucket.getFiles({softDeleted: true}, (err, files) => {
        assert.ifError(err);
        assert(files instanceof File);
        assert.strictEqual(files[0].metadata.softDeletedTime, softDeletedTime);
      });
    });

    it('should set kmsKeyName on file', () => {
      const kmsKeyName = 'kms-key-name';

      bucket.storageTransport.makeRequest = sandbox.stub().resolves({
        items: [{name: 'fake-file-name', kmsKeyName}],
      });

      bucket.getFiles({versions: true}, (err, files) => {
        assert.ifError(err);
        assert(files instanceof File);
        assert.strictEqual(files[0].kmsKeyName, kmsKeyName);
      });
    });

    it('should return apiResponse in callback', () => {
      const resp = {items: [{name: 'fake-file-name'}]};
      bucket.storageTransport.makeRequest = sandbox.stub().resolves(resp);
      bucket.getFiles((err, files, nextQuery, apiResponse) => {
        assert.deepStrictEqual(resp, apiResponse);
      });
    });

    it('should execute callback with error & API response', done => {
      const error = new GaxiosError('Error.', {} as GaxiosOptionsPrepared);
      const apiResponse = {};

      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          callback(error, null, apiResponse);
          return Promise.resolve();
        });

      bucket.getFiles(
        {autoPaginate: false},
        (err, files, nextQuery, apiResponse_) => {
          assert.strictEqual(err, error);
          assert.strictEqual(files, null);
          assert.strictEqual(nextQuery, null);
          assert.strictEqual(apiResponse_, apiResponse);
          done();
        },
      );
    });

    it('should populate returned File object with metadata', () => {
      const fileMetadata = {
        name: 'filename',
        contentType: 'x-zebra',
        metadata: {
          my: 'custom metadata',
        },
      };
      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .resolves({items: [fileMetadata]});
      bucket.getFiles((err, files) => {
        assert.ifError(err);
        assert(files![0] instanceof File);
        assert.deepStrictEqual(files![0].metadata, fileMetadata);
      });
    });

    it('should filter by presence of key/value pair', done => {
      const filter = 'contexts."status"="active"';
      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(reqOpts.queryParameters.filter, filter);
          done();
          return Promise.resolve({items: []});
        });

      bucket.getFiles({filter}, util.noop);
    });

    it('should filter by absence of key/value pair (NOT)', done => {
      const filter = '-contexts."status"="active"';
      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(reqOpts.queryParameters.filter, filter);
          done();
          return Promise.resolve({items: []});
        });

      bucket.getFiles({filter}, util.noop);
    });

    it('should filter by presence of key regardless of value (Existence)', done => {
      const filter = 'contexts."status":*';
      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(reqOpts.queryParameters.filter, filter);
          done();
          return Promise.resolve({items: []});
        });

      bucket.getFiles({filter}, util.noop);
    });

    it('should filter by absence of key regardless of value (Non-existence)', done => {
      const filter = '-contexts."status":*';
      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(reqOpts.queryParameters.filter, filter);
          done();
          return Promise.resolve({items: []});
        });

      bucket.getFiles({filter}, util.noop);
    });

    it('should include contexts in the returned File metadata', done => {
      const fileMetadata = {
        name: 'filename',
        contexts: {
          custom: {
            dept: {value: 'eng', createTime: '...'},
          },
        },
      };

      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          const response = {items: [fileMetadata]};
          if (typeof callback === 'function') {
            process.nextTick(() => callback(null, response));
          }
          return Promise.resolve(response);
        });

      bucket.getFiles((err, files) => {
        assert.ifError(err);
        assert.deepStrictEqual(
          files![0].metadata.contexts,
          fileMetadata.contexts,
        );
        done();
      });
    });

    it('should pass invalid object name error from listing item to callback', async () => {
      const apiResponse = {status: 200, data: {items: [{name: '..'}]}};
      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          if (typeof callback === 'function') {
            process.nextTick(() =>
              callback(null, apiResponse.data, apiResponse),
            );
          }
          return Promise.resolve(apiResponse);
        });

      await new Promise<void>((resolve, reject) => {
        bucket.getFiles(
          {autoPaginate: false},
          (err, files, nextQuery, resp) => {
            try {
              assert.ok(err instanceof Error);
              assert.strictEqual(
                err.message,
                FileExceptionMessages.INVALID_FILE_NAME,
              );
              assert.strictEqual(files, null);
              assert.strictEqual(nextQuery, null);
              assert.strictEqual(resp, apiResponse);
              resolve();
            } catch (assertionErr) {
              reject(assertionErr);
            }
          },
        );
      });

      await assert.rejects(bucket.getFiles(), {
        message: FileExceptionMessages.INVALID_FILE_NAME,
      });
    });
  });

  describe('getLabels', () => {
    it('should refresh metadata', done => {
      bucket.getMetadata = sandbox.stub().callsFake(() => {
        done();
      });

      bucket.getLabels(assert.ifError);
    });

    it('should accept an options object', done => {
      const options = {};

      bucket.getMetadata = sandbox.stub().callsFake((options_: {}) => {
        assert.strictEqual(options_, options);
        done();
      });

      bucket.getLabels(options, assert.ifError);
    });

    it('should return error from getMetadata', done => {
      const error = new GaxiosError('Error.', {} as GaxiosOptionsPrepared);

      bucket.getMetadata = sandbox
        .stub()
        .callsFake((options: {}, callback: Function) => {
          callback(error);
        });

      bucket.getLabels(err => {
        assert.strictEqual(err, error);
        done();
      });
    });

    it('should return labels metadata property', done => {
      const metadata = {
        labels: {
          label: 'labelvalue',
        },
      };

      bucket.getMetadata = sandbox
        .stub()
        .callsFake((options: {}, callback: Function) => {
          callback(null, metadata);
        });

      bucket.getLabels((err, labels) => {
        assert.ifError(err);
        assert.strictEqual(labels, metadata.labels);
        done();
      });
    });

    it('should return empty object if no labels exist', done => {
      const metadata = {};

      bucket.getMetadata = sandbox
        .stub()
        .callsFake((options: {}, callback: Function) => {
          callback(null, metadata);
        });

      bucket.getLabels((err, labels) => {
        assert.ifError(err);
        assert.deepStrictEqual(labels, {});
        done();
      });
    });
  });

  describe('getNotifications', () => {
    it('should make the correct request', done => {
      const options = {};

      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(
            reqOpts.url,
            `/storage/v1/b/${BUCKET_NAME}/notificationConfigs`,
          );
          assert.deepStrictEqual(reqOpts.queryParameters, options);
          done();
        });

      bucket.getNotifications(options, assert.ifError);
    });

    it('should optionally accept options', done => {
      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.deepStrictEqual(reqOpts.queryParameters, {});
          done();
        });

      bucket.getNotifications(assert.ifError);
    });

    it('should return any errors to the callback', done => {
      const error = new GaxiosError('err', {} as GaxiosOptionsPrepared);
      const response = {};

      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          callback(error, null, response);
          return Promise.resolve();
        });

      bucket.getNotifications((err, notifications, resp) => {
        assert.strictEqual(err, error);
        assert.strictEqual(notifications, null);
        assert.strictEqual(resp, response);
        done();
      });
    });

    it('should return a list of notification objects', done => {
      const fakeItems = [{id: '1'}, {id: '2'}, {id: '3'}];
      const response = {items: fakeItems};

      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(null, response);
          return Promise.resolve();
        });

      let callCount = 0;
      const fakeNotifications = [{}, {}, {}];

      bucket.notification = sandbox.stub().callsFake(id => {
        const expectedId = fakeItems[callCount].id;
        assert.strictEqual(id, expectedId);
        return fakeNotifications[callCount++];
      });

      bucket.getNotifications((err, notifications) => {
        assert.ifError(err);
        if (notifications) {
          notifications.forEach((notification, i) => {
            assert.strictEqual(notification, fakeNotifications[i]);
            assert.strictEqual(notification.metadata, fakeItems[i]);
          });
        }
        done();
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
    let SIGNED_URL_CONFIG: GetBucketSignedUrlConfig;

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
        action: 'list',
        cname: CNAME,
      };
    });

    afterEach(() => sandbox.restore());

    it('should construct a URLSigner and call getSignedUrl', done => {
      assert.strictEqual(bucket.signer, undefined);

      bucket.getSignedUrl(SIGNED_URL_CONFIG, (err, signedUrl) => {
        assert.ifError(err);
        assert.strictEqual(bucket.signer, signer);
        assert.strictEqual(signedUrl, EXPECTED_SIGNED_URL);

        const ctorArgs = urlSignerStub.getCall(0).args;
        assert.strictEqual(
          ctorArgs[0],
          bucket.storage.storageTransport.authClient,
        );
        assert.strictEqual(ctorArgs[0], bucket);

        const getSignedUrlArgs = signerGetSignedUrlStub.getCall(0).args;
        assert.deepStrictEqual(getSignedUrlArgs[0], {
          method: 'GET',
          version: 'v4',
          expires: SIGNED_URL_CONFIG.expires,
          extensionHeaders: {},
          host: undefined,
          queryParams: {},
          cname: CNAME,
          signingEndpoint: undefined,
        });
      });
      done();
    });
  });

  describe('lock', () => {
    it('should throw if a metageneration is not provided', () => {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      assert.rejects(bucket.lock({} as unknown as string), (err: Error) => {
        assert.strictEqual(
          err.message,
          BucketExceptionMessages.METAGENERATION_NOT_PROVIDED,
        );
      });
    });

    it('should make the correct request', done => {
      const metageneration = 8;

      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          assert.deepStrictEqual(reqOpts, {
            method: 'POST',
            url: `/storage/v1/b/${BUCKET_NAME}/lockRetentionPolicy`,
            queryParameters: {
              ifMetagenerationMatch: metageneration,
            },
          });
          callback(null, {});
          return Promise.resolve({});
        });

      bucket.lock(metageneration, done);
    });
  });

  describe('makePrivate', () => {
    it('should set predefinedAcl & privatize files', done => {
      let didSetPredefinedAcl = false;
      let didMakeFilesPrivate = false;
      const opts = {
        includeFiles: true,
        force: true,
      };

      bucket.setMetadata = sandbox
        .stub()
        .callsFake((metadata: {}, options: {}, callback) => {
          assert.deepStrictEqual(metadata, {acl: null});
          assert.deepStrictEqual(options, {predefinedAcl: 'projectPrivate'});

          didSetPredefinedAcl = true;
          bucket.makeAllFilesPublicPrivate_(opts, callback);
        });

      bucket.makeAllFilesPublicPrivate_ = sandbox
        .stub()
        .callsFake((opts, callback) => {
          assert.strictEqual(opts.private, true);
          assert.strictEqual(opts.force, true);
          didMakeFilesPrivate = true;
          callback();
        });

      bucket.makePrivate(opts, err => {
        assert.ifError(err);
        assert(didSetPredefinedAcl);
        assert(didMakeFilesPrivate);
        done();
      });
    });

    it('should accept metadata', done => {
      const options = {
        metadata: {a: 'b', c: 'd'},
      };
      bucket.setMetadata = sandbox.stub().callsFake(metadata => {
        assert.deepStrictEqual(metadata, {
          acl: null,
          ...options.metadata,
        });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        assert.strictEqual(typeof (options.metadata as any).acl, 'undefined');
        done();
      });
      bucket.makePrivate(options, assert.ifError);
    });

    it('should accept userProject', done => {
      const options = {
        userProject: 'user-project-id',
      };
      bucket.setMetadata = sandbox.stub().callsFake((metadata, options_) => {
        assert.strictEqual(options_.userProject, options.userProject);
        done();
      });
      bucket.makePrivate(options, done);
    });

    it('should not make files private by default', done => {
      bucket.setMetadata = sandbox
        .stub()
        .callsFake((metadata: {}, options: {}, callback) => {
          callback();
        });

      bucket.makeAllFilesPublicPrivate_ = () => {
        throw new Error('Please, no. I do not want to be called.');
      };

      bucket.makePrivate(done);
    });

    it('should execute callback with error', done => {
      const error = new GaxiosError('Error.', {} as GaxiosOptionsPrepared);

      bucket.setMetadata = sandbox
        .stub()
        .callsFake((metadata: {}, options: {}, callback) => {
          callback(error);
        });

      bucket.makePrivate(err => {
        assert.strictEqual(err, error);
        done();
      });
    });
  });

  describe('makePublic', () => {
    it('should set ACL, default ACL, and publicize files', done => {
      let didSetAcl = false;
      let didSetDefaultAcl = false;
      let didMakeFilesPublic = false;

      bucket.acl.add = sandbox.stub().callsFake(opts => {
        assert.strictEqual(opts.entity, 'allUsers');
        assert.strictEqual(opts.role, 'READER');
        didSetAcl = true;
        return Promise.resolve();
      });

      bucket.acl.default.add = sandbox.stub().callsFake(opts => {
        assert.strictEqual(opts.entity, 'allUsers');
        assert.strictEqual(opts.role, 'READER');
        didSetDefaultAcl = true;
        return Promise.resolve();
      });

      bucket.makeAllFilesPublicPrivate_ = sandbox
        .stub()
        .callsFake((opts, callback) => {
          assert.strictEqual(opts.public, true);
          assert.strictEqual(opts.force, true);
          didMakeFilesPublic = true;
          callback();
        });

      bucket.makePublic(
        {
          includeFiles: true,
          force: true,
        },
        err => {
          assert.ifError(err);
          assert(didSetAcl);
          assert(didSetDefaultAcl);
          assert(didMakeFilesPublic);
          done();
        },
      );
    });

    it('should not make files public by default', done => {
      bucket.acl.add = sandbox.stub().callsFake(() => Promise.resolve());
      bucket.acl.default.add = sandbox
        .stub()
        .callsFake(() => Promise.resolve());
      bucket.makeAllFilesPublicPrivate_ = () => {
        throw new Error('Please, no. I do not want to be called.');
      };
      bucket.makePublic(done);
    });

    it('should execute callback with error', done => {
      const error = new GaxiosError('Error.', {} as GaxiosOptionsPrepared);
      bucket.acl.add = sandbox.stub().callsFake(() => Promise.reject(error));
      bucket.makePublic(err => {
        assert.strictEqual(err, error);
        done();
      });
    });
  });

  describe('notification', () => {
    it('should throw an error if an id is not provided', () => {
      assert.throws(
        () => {
          bucket.notification(undefined as unknown as string);
        },
        (err: Error) => {
          assert.strictEqual(
            err.message,
            BucketExceptionMessages.SUPPLY_NOTIFICATION_ID,
          );
          return true;
        },
      );
    });

    it('should return a Notification object', () => {
      const fakeId = '123';
      const notification = bucket.notification(fakeId);

      assert(notification instanceof Notification);
      assert.strictEqual(notification.id, fakeId);
    });
  });

  describe('removeRetentionPeriod', () => {
    it('should call setMetadata correctly', done => {
      bucket.setMetadata = sandbox
        .stub()
        .callsFake((metadata, _optionsOrCallback, callback) => {
          assert.deepStrictEqual(metadata, {
            retentionPolicy: null,
          });

          process.nextTick(() => callback(null));
        });

      bucket.removeRetentionPeriod(done);
    });
  });

  describe('restore', () => {
    it('should pass options to underlying request call', async () => {
      bucket.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.deepStrictEqual(reqOpts, {
            method: 'POST',
            url: `/storage/v1/b/${BUCKET_NAME}/restore`,
            queryParameters: {generation: '123456789'},
          });
          return [];
        });

      await bucket.restore({generation: '123456789'});
    });
  });

  describe('setLabels', () => {
    it('should correctly call setMetadata', done => {
      const labels = {};
      bucket.setMetadata = sandbox
        .stub()
        .callsFake((metadata, _callbackOrOptions, callback) => {
          assert.strictEqual(metadata.labels, labels);
          process.nextTick(() => callback(null));
        });
      bucket.setLabels(labels, done);
    });

    it('should accept an options object', done => {
      const labels = {};
      const options = {};
      bucket.setMetadata = sandbox.stub().callsFake((metadata, options_) => {
        assert.strictEqual(options_, options);
        done();
      });
      bucket.setLabels(labels, options, done);
    });
  });

  describe('setRetentionPeriod', () => {
    it('should call setMetadata correctly', done => {
      const duration = 90000;

      bucket.setMetadata = sandbox
        .stub()
        .callsFake((metadata, _callbackOrOptions, callback) => {
          assert.deepStrictEqual(metadata, {
            retentionPolicy: {
              retentionPeriod: `${duration}`,
            },
          });

          process.nextTick(() => callback(null));
        });

      bucket.setRetentionPeriod(duration, done);
    });
  });

  describe('setCorsConfiguration', () => {
    it('should call setMetadata correctly', done => {
      const corsConfiguration = [{maxAgeSeconds: 3600}];

      bucket.setMetadata = sandbox
        .stub()
        .callsFake((metadata, _callbackOrOptions, callback) => {
          assert.deepStrictEqual(metadata, {
            cors: corsConfiguration,
          });

          process.nextTick(() => callback(null));
        });

      bucket.setCorsConfiguration(corsConfiguration, done);
    });
  });

  describe('setStorageClass', () => {
    const STORAGE_CLASS = 'NEW_STORAGE_CLASS';
    const OPTIONS = {};
    const CALLBACK = util.noop;

    it('should convert camelCase to snake_case', done => {
      bucket.setMetadata = sandbox.stub().callsFake(metadata => {
        assert.strictEqual(metadata.storageClass, 'CAMEL_CASE');
        done();
      });

      bucket.setStorageClass('camelCase', OPTIONS, CALLBACK);
    });

    it('should convert hyphenate to snake_case', done => {
      bucket.setMetadata = sandbox.stub().callsFake(metadata => {
        assert.strictEqual(metadata.storageClass, 'HYPHENATED_CLASS');
        done();
      });

      bucket.setStorageClass('hyphenated-class', OPTIONS, CALLBACK);
    });

    it('should call setMetadata correctly', () => {
      bucket.setMetadata = sandbox
        .stub()
        .callsFake((metadata, options, callback) => {
          assert.deepStrictEqual(metadata, {storageClass: STORAGE_CLASS});
          assert.strictEqual(options, OPTIONS);
          process.nextTick(() => callback(null));
        });

      bucket.setStorageClass(STORAGE_CLASS, OPTIONS, CALLBACK);
    });
  });

  describe('setUserProject', () => {
    const USER_PROJECT = 'grape-spaceship-123';

    it('should set the userProject property', () => {
      bucket.setUserProject(USER_PROJECT);
      assert.strictEqual(bucket.userProject, USER_PROJECT);
    });
  });

  describe('upload', () => {
    const basename = 'testfile.json';
    const filepath = path.join(
      getDirName(),
      '../../../test/testdata/' + basename,
    );
    const nonExistentFilePath = path.join(
      getDirName(),
      '../../../test/testdata/',
      'non-existent-file',
    );
    const metadata = {
      metadata: {
        a: 'b',
        c: 'd',
      },
    };

    beforeEach(() => {
      sandbox.stub(bucket, 'file').returns(new File(bucket, basename));
    });

    it('should return early in snippet sandbox', () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (global as any)['GCLOUD_SANDBOX_ENV'] = true;
      const returnValue = bucket.upload(filepath, assert.ifError);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (global as any)['GCLOUD_SANDBOX_ENV'];
      assert.strictEqual(returnValue, undefined);
    });

    it('should accept a path & cb', () => {
      bucket.upload(filepath, (err, file) => {
        assert.ifError(err);
        assert.strictEqual(file?.bucket.name, bucket.name);
        assert.strictEqual(file.name, basename);
      });
    });

    it('should accept a path, metadata, & cb', async () => {
      const options = {
        metadata,
        encryptionKey: 'key',
        kmsKeyName: 'kms-key-name',
      };
      await bucket.upload(filepath, options, (err, file) => {
        assert.ifError(err);
        assert.strictEqual(file?.bucket.name, bucket.name);
        assert.deepStrictEqual(file.metadata, metadata);
        assert.strictEqual(file.kmsKeyName, options.kmsKeyName);
      });
    });

    it('should accept a path, a string dest, & cb', async () => {
      const newFileName = 'new-file-name.png';
      const options = {
        destination: newFileName,
        encryptionKey: 'key',
        kmsKeyName: 'kms-key-name',
      };
      await bucket.upload(filepath, options, (err, file) => {
        assert.ifError(err);
        assert.strictEqual(file?.bucket.name, bucket.name);
        assert.strictEqual(file.name, newFileName);
        assert.strictEqual(file.kmsKeyName, options.kmsKeyName);
      });
    });

    it('should accept a path, a string dest, metadata, & cb', async () => {
      const newFileName = 'new-file-name.png';
      const options = {
        destination: newFileName,
        metadata,
        encryptionKey: 'key',
        kmsKeyName: 'kms-key-name',
      };
      await bucket.upload(filepath, options, (err, file) => {
        assert.ifError(err);
        assert.strictEqual(file?.bucket.name, bucket.name);
        assert.strictEqual(file.name, newFileName);
        assert.deepStrictEqual(file.metadata, metadata);
        assert.strictEqual(file.kmsKeyName, options.kmsKeyName);
      });
    });

    it('should accept a path, a File dest, & cb', async () => {
      const fakeFile = new File(bucket, 'file-name');
      const options = {destination: fakeFile};
      await bucket.upload(filepath, options, (err, file) => {
        assert.ifError(err);
        assert.strictEqual(file, fakeFile);
      });
    });

    it('should accept a path, a File dest, metadata, & cb', async () => {
      const fakeFile = new File(bucket, 'file-name');
      const options = {destination: fakeFile, metadata};
      await bucket.upload(filepath, options, (err, file) => {
        assert.ifError(err);
        assert.deepStrictEqual(file?.metadata, metadata);
      });
    });

    describe('resumable uploads', () => {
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

      beforeEach(() => {
        sandbox.stub().callsFake((path, callback) => {
          callback(null, {size: 1});
        });
      });

      it('should respect setting a resumable upload to false', done => {
        const fakeFile = new File(bucket, 'file-name');
        const options = {destination: fakeFile, resumable: false};
        fakeFile.createWriteStream = (options_: CreateWriteStreamOptions) => {
          const ws = new stream.Writable();
          ws.write = () => true;
          setImmediate(() => {
            assert.strictEqual(options_.resumable, options.resumable);
            done();
          });
          return ws;
        };
        bucket.upload(filepath, options, assert.ifError);
      });

      it('should not retry a nonretryable error code', done => {
        const fakeFile = new File(bucket, 'file-name');
        const options = {destination: fakeFile, resumable: true};
        let retryCount = 0;
        fakeFile.createWriteStream = (options_: CreateWriteStreamOptions) => {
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
          setImmediate(() => {
            assert.strictEqual(options_.resumable, true);
            retryCount++;
            done();
          });
          return new DelayedStream403Error();
        };

        bucket.upload(filepath, options, err => {
          assert.strictEqual(err?.message, 'first error');
          assert.ok(retryCount === 2);
          done();
        });
      });

      it('resumable upload should retry', done => {
        const fakeFile = new File(bucket, 'file-name');
        const options = {destination: fakeFile, resumable: true};
        let retryCount = 0;
        fakeFile.createWriteStream = (options_: CreateWriteStreamOptions) => {
          setImmediate(() => {
            assert.strictEqual(options_.resumable, true);
            retryCount++;
            done();
          });
          return new DelayedStream500Error(retryCount);
        };
        bucket.upload(filepath, options, err => {
          assert.strictEqual(err?.message, 'first error');
          assert.ok(retryCount === 1);
          done();
        });
      });
    });

    describe('multipart uploads', () => {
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

      beforeEach(() => {
        sandbox.stub().callsFake((path, callback) => {
          callback(null, {size: 1});
        });
      });

      it('should save with no errors', done => {
        const fakeFile = new File(bucket, 'file-name');
        const options = {destination: fakeFile, resumable: false};
        fakeFile.createWriteStream = (options_: CreateWriteStreamOptions) => {
          class DelayedStreamNoError extends Transform {
            _transform(
              chunk: string | Buffer,
              _encoding: string,
              done: Function,
            ) {
              this.push(chunk);
              setTimeout(() => {
                done();
              }, 5);
            }
          }
          assert.strictEqual(options_.resumable, false);
          return new DelayedStreamNoError();
        };
        bucket.upload(filepath, options, err => {
          assert.ifError(err);
          done();
        });
      });

      it('should retry on first failure', done => {
        const fakeFile = new File(bucket, 'file-name');
        const options = {destination: fakeFile, resumable: false};
        let retryCount = 0;
        fakeFile.createWriteStream = (options_: CreateWriteStreamOptions) => {
          setImmediate(() => {
            assert.strictEqual(options_.resumable, false);
            retryCount++;
            done();
          });
          return new DelayedStream500Error(retryCount);
        };
        bucket.upload(filepath, options, (err, file) => {
          assert.ifError(err);
          assert.deepStrictEqual(file?.metadata, metadata);
          assert.ok(retryCount === 2);
          done();
        });
      });

      it('should not retry if nonretryable error code', done => {
        const fakeFile = new File(bucket, 'file-name');
        const options = {destination: fakeFile, resumable: false};
        let retryCount = 0;
        fakeFile.createWriteStream = (options_: CreateWriteStreamOptions) => {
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
          setImmediate(() => {
            assert.strictEqual(options_.resumable, false);
            retryCount++;
            done();
          });
          return new DelayedStream403Error();
        };

        bucket.upload(filepath, options, err => {
          assert.strictEqual(err?.message, 'first error');
          assert.ok(retryCount === 2);
          done();
        });
      });

      it('non-multipart upload should not retry', done => {
        const fakeFile = new File(bucket, 'file-name');
        const options = {destination: fakeFile, resumable: true};
        let retryCount = 0;
        fakeFile.createWriteStream = (options_: CreateWriteStreamOptions) => {
          setImmediate(() => {
            assert.strictEqual(options_.resumable, true);
            retryCount++;
            done();
          });
          return new DelayedStream500Error(retryCount);
        };
        bucket.upload(filepath, options, err => {
          assert.strictEqual(err?.message, 'first error');
          assert.ok(retryCount === 1);
          done();
        });
      });

      it('should use the same invocationId across retries in a multipart upload', done => {
        const fakeFile = new File(bucket, 'file-name');
        const options = {
          destination: fakeFile,
          resumable: false,
          preconditionOpts: {ifGenerationMatch: 123},
        };
        let retryCount = 0;
        let firstInvocationId: string | undefined;

        bucket.storage.retryOptions.autoRetry = true;
        bucket.storage.retryOptions.maxRetries = 2;
        bucket.storage.retryOptions.idempotencyStrategy = 1;
        bucket.storage.retryOptions.retryableErrorFn = () => true;

        fakeFile.createWriteStream = options_ => {
          retryCount++;
          const currentId = (options_ as CreateWriteStreamOptionsInternal)
            ?.invocationId;

          if (retryCount === 1) {
            firstInvocationId = currentId;
          } else {
            assert.strictEqual(currentId, firstInvocationId);
          }

          const ws = new stream.PassThrough();
          ws.resume();

          setImmediate(() => {
            if (retryCount === 1) {
              const error = new Error('Retryable failure') as GaxiosError;
              error.code = 500;
              error.status = 500;
              ws.destroy(error);
            } else {
              ws.emit('metadata', {});
            }
          });

          return ws;
        };

        bucket.upload(filepath, options, err => {
          assert.ifError(err);
          assert.strictEqual(retryCount, 2);
          done();
        });
      });

      it('should use the same invocationId in x-goog-api-client header across retries', done => {
        const fakeFile = new File(bucket, 'file-name');

        const options = {
          destination: fakeFile,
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
          retryOptions: STORAGE.retryOptions,
          scopes: ['https://www.googleapis.com/auth/cloud-platform'],
          packageJson: {name: 'test-package', version: '1.0.0'},
        });

        // Swap storage transport to test real header compilation
        const originalTransport = bucket.storage.storageTransport;
        bucket.storage.storageTransport = realTransport;

        // Update existing file instance to use new transport
        const originalFileTransport = fakeFile.storageTransport;
        fakeFile.storageTransport = realTransport;

        let retryCount = 0;
        let firstInvocationId: string | undefined;

        bucket.storage.retryOptions.autoRetry = true;
        bucket.storage.retryOptions.maxRetries = 2;
        bucket.storage.retryOptions.idempotencyStrategy = 1;
        bucket.storage.retryOptions.retryableErrorFn = () => true;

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
          const match = apiClientHeader.match(
            /gccl-invocation-id\/([a-f0-9-]+)/,
          );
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

        bucket.upload(filepath, options, err => {
          bucket.storage.storageTransport = originalTransport;
          fakeFile.storageTransport = originalFileTransport;
          assert.ifError(err);
          assert.strictEqual(retryCount, 2);
          done();
        });
      });

      it('should retry by default without preconditions, respect File destination preconditions under explicit RetryConditional, handle undefined maxRetries, and avoid leaking autoRetry across concurrent uploads', async () => {
        const textfilepath = path.join(
          getDirName(),
          '../../../test/testdata/textfile.txt',
        );

        // 1. Default retries without preconditions succeed on retry
        const defaultStorage = new Storage({
          projectId: 'project-id',
          retryOptions: {maxRetries: 2, retryableErrorFn: () => true},
        });
        const defaultBucket = new Bucket(defaultStorage, 'default-bucket');
        const defaultFile = new File(defaultBucket, 'default-upload');
        let defaultAttempts = 0;
        defaultFile.createWriteStream = () => {
          defaultAttempts++;
          return new DelayedStream500Error(defaultAttempts);
        };
        await defaultBucket.upload(textfilepath, {
          destination: defaultFile,
          resumable: false,
        });
        assert.strictEqual(defaultAttempts, 2);

        // 2. Explicit RetryConditional: File destination uses its own instancePreconditionOpts, not bucket's
        const explicitStorage = new Storage({
          projectId: 'project-id',
          retryOptions: {
            autoRetry: true,
            maxRetries: 2,
            idempotencyStrategy: IdempotencyStrategy.RetryConditional,
            retryableErrorFn: () => true,
          },
        });
        const bucketWithPrecond = new Bucket(
          explicitStorage,
          'precond-bucket',
          {
            preconditionOpts: {ifGenerationMatch: 0},
          },
        );
        const fileWithInstancePrecond = new File(
          new Bucket(explicitStorage, 'plain-bucket'),
          'file-with-precond',
          {preconditionOpts: {ifGenerationMatch: 0}},
        );
        const fileWithoutPrecond = new File(
          bucketWithPrecond,
          'file-without-precond',
        );

        let withPrecondAttempts = 0;
        fileWithInstancePrecond.createWriteStream = opts => {
          withPrecondAttempts++;
          assert.strictEqual(
            (opts as CreateWriteStreamOptionsInternal)?.maxRetries,
            0,
          );
          assert.strictEqual(explicitStorage.retryOptions.autoRetry, true);
          return new DelayedStream500Error(withPrecondAttempts);
        };

        let releaseUnprecond!: () => void;
        const unprecondGate = new Promise<void>(resolve => {
          releaseUnprecond = resolve;
        });
        let unprecondAttempts = 0;
        const unprecondStarted = new Promise<void>(resolve => {
          fileWithoutPrecond.createWriteStream = opts => {
            unprecondAttempts++;
            assert.strictEqual(
              (opts as CreateWriteStreamOptionsInternal)?.maxRetries,
              0,
            );
            assert.strictEqual(explicitStorage.retryOptions.autoRetry, true);
            resolve();
            return new stream.Writable({
              write(_c, _e, cb) {
                cb();
              },
              final(cb) {
                void (async () => {
                  await unprecondGate;
                  cb(new HTTPError('transient upload error', 500));
                })();
              },
            });
          };
        });

        const unprecondPromise = bucketWithPrecond.upload(textfilepath, {
          destination: fileWithoutPrecond,
          resumable: false,
        });
        await unprecondStarted;
        const precondPromise = new Bucket(
          explicitStorage,
          'plain-bucket',
        ).upload(textfilepath, {
          destination: fileWithInstancePrecond,
          resumable: false,
        });
        releaseUnprecond();

        await assert.rejects(unprecondPromise, /transient upload error/);
        await precondPromise;
        assert.strictEqual(unprecondAttempts, 1);
        assert.strictEqual(withPrecondAttempts, 2);
        assert.strictEqual(explicitStorage.retryOptions.autoRetry, true);

        // 3. Undefined maxRetries does not default to 10 retries
        defaultStorage.retryOptions.maxRetries = undefined;
        let undefAttempts = 0;
        let capturedMaxRetries: number | undefined;
        defaultFile.createWriteStream = opts => {
          undefAttempts++;
          capturedMaxRetries = (opts as CreateWriteStreamOptionsInternal)
            ?.maxRetries;
          return new DelayedStream500Error(1);
        };
        await assert.rejects(
          defaultBucket.upload(textfilepath, {
            destination: defaultFile,
            resumable: false,
          }),
          /first error/,
        );
        assert.strictEqual(undefAttempts, 1);
        assert.strictEqual(capturedMaxRetries, 0);

        // 4. resumable: true does not stack outer AsyncRetry (allowed -> maxRetries: undefined; disallowed -> maxRetries: 0)
        defaultStorage.retryOptions.maxRetries = 2;
        let resumableAllowedCalls = 0;
        let resumableAllowedMaxRetries: number | undefined = -1;
        defaultFile.createWriteStream = opts => {
          resumableAllowedCalls++;
          resumableAllowedMaxRetries = (
            opts as CreateWriteStreamOptionsInternal
          )?.maxRetries;
          return new DelayedStream500Error(1);
        };
        await assert.rejects(
          defaultBucket.upload(textfilepath, {
            destination: defaultFile,
            resumable: true,
          }),
          /first error/,
        );
        assert.strictEqual(resumableAllowedCalls, 1);
        assert.strictEqual(resumableAllowedMaxRetries, undefined);

        let resumableDisallowedCalls = 0;
        let resumableDisallowedMaxRetries: number | undefined;
        fileWithoutPrecond.createWriteStream = opts => {
          resumableDisallowedCalls++;
          resumableDisallowedMaxRetries = (
            opts as CreateWriteStreamOptionsInternal
          )?.maxRetries;
          return new DelayedStream500Error(1);
        };
        await assert.rejects(
          bucketWithPrecond.upload(textfilepath, {
            destination: fileWithoutPrecond,
            resumable: true,
          }),
          /first error/,
        );
        assert.strictEqual(resumableDisallowedCalls, 1);
        assert.strictEqual(resumableDisallowedMaxRetries, 0);
        assert.strictEqual(explicitStorage.retryOptions.autoRetry, true);
      });

      it('should count destination File generation on Bucket#upload under explicit RetryConditional', async () => {
        const textfilepath = path.join(
          getDirName(),
          '../../../test/testdata/textfile.txt',
        );
        const explicitStorage = new Storage({
          projectId: 'project-id',
          retryOptions: {
            autoRetry: true,
            maxRetries: 2,
            idempotencyStrategy: IdempotencyStrategy.RetryConditional,
            retryableErrorFn: () => true,
          },
        });
        const uploadBucket = new Bucket(explicitStorage, 'upload-bucket');

        for (const generation of [0, 123]) {
          const genFile = new File(uploadBucket, `gen-${generation}`, {
            generation,
          });

          // Simple upload retries via outer AsyncRetry
          let simpleAttempts = 0;
          genFile.createWriteStream = opts => {
            simpleAttempts++;
            assert.strictEqual(
              (opts as CreateWriteStreamOptionsInternal)?.maxRetries,
              0,
            );
            return new DelayedStream500Error(simpleAttempts);
          };
          await uploadBucket.upload(textfilepath, {
            destination: genFile,
            resumable: false,
          });
          assert.strictEqual(simpleAttempts, 2);

          // Resumable upload keeps inner Upload retries enabled (maxRetries: undefined)
          let resumableCalls = 0;
          let resumableMaxRetries: number | undefined = -1;
          genFile.createWriteStream = opts => {
            resumableCalls++;
            resumableMaxRetries = (opts as CreateWriteStreamOptionsInternal)
              ?.maxRetries;
            return new DelayedStream500Error(1);
          };
          await assert.rejects(
            uploadBucket.upload(textfilepath, {
              destination: genFile,
              resumable: true,
            }),
            /first error/,
          );
          assert.strictEqual(resumableCalls, 1);
          assert.strictEqual(resumableMaxRetries, undefined);
        }

        // String destination has no generation pin, so retries stay disabled
        let stringDestAttempts = 0;
        let stringDestMaxRetries: number | undefined;
        const originalFile = uploadBucket.file.bind(uploadBucket);
        uploadBucket.file = (name, options) => {
          const created = originalFile(name, options);
          created.createWriteStream = opts => {
            stringDestAttempts++;
            stringDestMaxRetries = (opts as CreateWriteStreamOptionsInternal)
              ?.maxRetries;
            return new DelayedStream500Error(1);
          };
          return created;
        };
        await assert.rejects(
          uploadBucket.upload(textfilepath, {
            destination: 'unpinned-string-dest',
            resumable: false,
          }),
          /first error/,
        );
        assert.strictEqual(stringDestAttempts, 1);
        assert.strictEqual(stringDestMaxRetries, 0);

        // RetryNever still disables retries even on a generation-pinned File
        explicitStorage.retryOptions.idempotencyStrategy =
          IdempotencyStrategy.RetryNever;
        const neverGenFile = new File(uploadBucket, 'gen-never', {
          generation: 0,
        });
        let neverCalls = 0;
        let neverMaxRetries: number | undefined;
        neverGenFile.createWriteStream = opts => {
          neverCalls++;
          neverMaxRetries = (opts as CreateWriteStreamOptionsInternal)
            ?.maxRetries;
          return new DelayedStream500Error(1);
        };
        await assert.rejects(
          uploadBucket.upload(textfilepath, {
            destination: neverGenFile,
            resumable: true,
          }),
          /first error/,
        );
        assert.strictEqual(neverCalls, 1);
        assert.strictEqual(neverMaxRetries, 0);
      });

      it('should not mutate storage.retryOptions.autoRetry when numberOfRetries is 0', done => {
        const fakeFile = new File(bucket, 'file-name');
        const options = {destination: fakeFile, resumable: false};

        bucket.storage.retryOptions.autoRetry = true;
        bucket.storage.retryOptions.idempotencyStrategy =
          IdempotencyStrategy.RetryConditional;

        let seenAutoRetryDuringUpload: boolean | undefined;
        fakeFile.createWriteStream = () => {
          seenAutoRetryDuringUpload = bucket.storage.retryOptions.autoRetry;
          const ws = new stream.PassThrough();
          ws.resume();
          return ws;
        };

        bucket.upload(filepath, options, err => {
          assert.ifError(err);
          assert.strictEqual(seenAutoRetryDuringUpload, true);
          assert.strictEqual(bucket.storage.retryOptions.autoRetry, true);
          done();
        });
      });
    });

    it('should destroy the local read stream if write stream fails', done => {
      const fakeFile = new File(bucket, 'file-name');
      const options = {destination: fakeFile, resumable: false};
      const textfilepath = path.join(
        getDirName(),
        '../../../test/testdata/textfile.txt',
      );
      const originalCreateReadStream = fs.createReadStream;
      let readStream: fs.ReadStream | undefined;
      sandbox.stub(fs, 'createReadStream').callsFake((filePath, opts) => {
        const streamInstance = originalCreateReadStream(filePath, opts);
        if (filePath === textfilepath) {
          readStream = streamInstance;
        }
        return streamInstance;
      });

      fakeFile.createWriteStream = () => {
        const ws = new stream.Writable({
          write(chunk, encoding, callback) {
            callback(new Error('write error'));
          },
        });
        return ws;
      };

      bucket.upload(textfilepath, options, (err: Error | null) => {
        try {
          assert.strictEqual(err!.message, 'write error');
          assert.ok(readStream);
          assert.ok(readStream.destroyed);
          done();
        } catch (e) {
          done(e);
        }
      });
    });

    it('should allow overriding content type', done => {
      const fakeFile = new File(bucket, 'file-name');
      const metadata = {contentType: 'made-up-content-type'};
      const options = {destination: fakeFile, metadata};
      fakeFile.createWriteStream = (options: CreateWriteStreamOptions) => {
        const ws = new stream.Writable();
        ws.write = () => true;
        setImmediate(() => {
          assert.strictEqual(
            options!.metadata!.contentType,
            metadata.contentType,
          );
          done();
        });
        return ws;
      };
      bucket.upload(filepath, options, assert.ifError);
    });

    it('should execute callback on error', done => {
      const error = new GaxiosError('Error.', {} as GaxiosOptionsPrepared);
      const fakeFile = new File(bucket, 'file-name');
      const options = {destination: fakeFile};
      fakeFile.createWriteStream = () => {
        const ws = new stream.Writable({
          write(_chunk, _enc, cb) {
            cb();
          },
          final() {},
        });
        setImmediate(() => {
          ws.destroy(error);
        });
        return ws;
      };
      bucket.upload(filepath, options, err => {
        assert.strictEqual(err, error);
        done();
      });
    });

    it('should return file and metadata', done => {
      const fakeFile = new File(bucket, 'file-name');
      const options = {destination: fakeFile};
      const metadata = {};

      fakeFile.createWriteStream = () => {
        const ws = new stream.PassThrough();
        fakeFile.metadata = metadata;
        setImmediate(() => {
          ws.end();
        });
        return ws;
      };

      bucket.upload(filepath, options, (err, file, apiResponse) => {
        assert.ifError(err);
        assert.strictEqual(file, fakeFile);
        assert.strictEqual(apiResponse, metadata);
        done();
      });
    });

    it('should capture and throw on non-existent files', done => {
      bucket.upload(nonExistentFilePath, err => {
        assert(err);
        assert(err.message.includes('ENOENT'));
        done();
      });
    });
  });

  describe('makeAllFilesPublicPrivate_', () => {
    it('should get all files from the bucket', done => {
      const options = {};
      bucket.getFiles = sandbox.stub().callsFake(options_ => {
        assert.strictEqual(options_, options);
        return Promise.resolve([[]]);
      });
      bucket.makeAllFilesPublicPrivate_(options, done);
    });

    it('should process 10 files at a time', done => {
      sandbox.stub().callsFake(limit => {
        assert.strictEqual(limit, 10);
        setImmediate(done);
        return () => {};
      });

      bucket.getFiles = sandbox.stub().callsFake(() => Promise.resolve([[]]));
      bucket.makeAllFilesPublicPrivate_({}, done);
    });

    it('should make files public', () => {
      let timesCalled = 0;
      const files = [bucket.file('1'), bucket.file('2')].map(file => {
        file.makePublic = sandbox.stub().callsFake(() => {
          timesCalled++;
          return Promise.resolve();
        });
        return file;
      });
      bucket.getFiles = sandbox
        .stub()
        .callsFake(() => Promise.resolve([files]));
      bucket.makeAllFilesPublicPrivate_({public: true}, err => {
        assert.ifError(err);
        assert.strictEqual(timesCalled, files.length);
      });
    });

    it('should make files private', () => {
      const options = {
        private: true,
      };
      let timesCalled = 0;

      const files = [bucket.file('1'), bucket.file('2')].map(file => {
        file.makePrivate = sandbox.stub().callsFake(() => {
          timesCalled++;
          return Promise.resolve();
        });
        return file;
      });

      bucket.getFiles = sandbox
        .stub()
        .callsFake(() => Promise.resolve([files]));
      bucket.makeAllFilesPublicPrivate_(options, err => {
        assert.ifError(err);
        assert.strictEqual(timesCalled, files.length);
      });
    });

    it('should execute callback with error from getting files', done => {
      const error = new GaxiosError('Error.', {} as GaxiosOptionsPrepared);
      bucket.getFiles = sandbox.stub().callsFake(() => Promise.reject(error));
      bucket.makeAllFilesPublicPrivate_({}, err => {
        assert.strictEqual(err, error);
        done();
      });
    });

    it('should execute callback with error from changing file', () => {
      const error = new Error('Error.');
      const files = [bucket.file('1'), bucket.file('2')].map(file => {
        file.makePublic = sandbox.stub().callsFake(() => Promise.reject(error));
        return file;
      });
      bucket.getFiles = sandbox
        .stub()
        .callsFake(() => Promise.resolve([files]));
      bucket.makeAllFilesPublicPrivate_({public: true}, err => {
        assert.strictEqual(err, error);
      });
    });

    it('should execute callback with queued errors', () => {
      const error = new Error('Error.');
      const files = [bucket.file('1'), bucket.file('2')].map(file => {
        file.makePublic = sandbox.stub().callsFake(() => Promise.reject(error));
        return file;
      });
      bucket.getFiles = sandbox
        .stub()
        .callsFake(() => Promise.resolve([files]));
      bucket.makeAllFilesPublicPrivate_(
        {
          public: true,
          force: true,
        },
        errs => {
          assert.deepStrictEqual(errs, [error, error]);
        },
      );
    });

    it('should execute callback with files changed', () => {
      const error = new Error('Error.');
      const successFiles = [bucket.file('1'), bucket.file('2')].map(file => {
        file.makePublic = sandbox.stub().callsFake(() => Promise.resolve());
        return file;
      });
      const errorFiles = [bucket.file('3'), bucket.file('4')].map(file => {
        file.makePublic = sandbox.stub().callsFake(() => Promise.reject(error));
        return file;
      });

      bucket.getFiles = sandbox.stub().callsFake(() => {
        const files = successFiles.concat(errorFiles);
        return Promise.resolve([files]);
      });

      bucket.makeAllFilesPublicPrivate_(
        {
          public: true,
          force: true,
        },
        (errs, files) => {
          assert.deepStrictEqual(errs, [error, error]);
          assert.deepStrictEqual(files, successFiles);
        },
      );
    });
  });

  describe('disableAutoRetryConditionallyIdempotent_', () => {
    beforeEach(() => {
      bucket.storage.retryOptions.autoRetry = true;
      STORAGE.retryOptions.idempotencyStrategy =
        IdempotencyStrategy.RetryConditional;
    });

    it('should set autoRetry to false when IdempotencyStrategy is set to RetryNever', done => {
      STORAGE.retryOptions.idempotencyStrategy = IdempotencyStrategy.RetryNever;
      bucket = new Bucket(STORAGE, BUCKET_NAME, {
        preconditionOpts: {
          ifMetagenerationMatch: 100,
        },
      });
      bucket.disableAutoRetryConditionallyIdempotent_(
        bucket.delete,
        AvailableServiceObjectMethods.delete,
      );
      assert.strictEqual(bucket.storage.retryOptions.autoRetry, false);
      done();
    });

    it('autoRetry should remain true when ifMetagenerationMatch is not undefined', done => {
      bucket = new Bucket(STORAGE, BUCKET_NAME, {
        preconditionOpts: {
          ifMetagenerationMatch: 100,
        },
      });
      bucket.disableAutoRetryConditionallyIdempotent_(
        bucket.delete,
        AvailableServiceObjectMethods.delete,
      );
      assert.strictEqual(bucket.storage.retryOptions.autoRetry, true);
      done();
    });

    it('should disable autoRetry when ifMetagenerationMatch is absent on object coreOpts', () => {
      bucket.disableAutoRetryConditionallyIdempotent_(
        {},
        AvailableServiceObjectMethods.setMetadata,
      );
      assert.strictEqual(bucket.storage.retryOptions.autoRetry, false);

      bucket.storage.retryOptions.autoRetry = true;
      bucket.disableAutoRetryConditionallyIdempotent_(
        {},
        AvailableServiceObjectMethods.delete,
      );
      assert.strictEqual(bucket.storage.retryOptions.autoRetry, false);
    });

    it('should preserve autoRetry when coreOpts.reqOpts.queryParameters.ifMetagenerationMatch is set', () => {
      bucket.disableAutoRetryConditionallyIdempotent_(
        {reqOpts: {queryParameters: {ifMetagenerationMatch: 0}}},
        AvailableServiceObjectMethods.setMetadata,
      );
      assert.strictEqual(bucket.storage.retryOptions.autoRetry, true);

      bucket.disableAutoRetryConditionallyIdempotent_(
        {reqOpts: {queryParameters: {ifMetagenerationMatch: 0}}},
        AvailableServiceObjectMethods.delete,
      );
      assert.strictEqual(bucket.storage.retryOptions.autoRetry, true);
    });

    it('should preserve autoRetry when instancePreconditionOpts.ifMetagenerationMatch is set on object coreOpts', () => {
      const guardedBucket = new Bucket(STORAGE, BUCKET_NAME, {
        preconditionOpts: {ifMetagenerationMatch: 0},
      });
      guardedBucket.disableAutoRetryConditionallyIdempotent_(
        {},
        AvailableServiceObjectMethods.setMetadata,
      );
      assert.strictEqual(guardedBucket.storage.retryOptions.autoRetry, true);

      guardedBucket.disableAutoRetryConditionallyIdempotent_(
        {},
        AvailableServiceObjectMethods.delete,
      );
      assert.strictEqual(guardedBucket.storage.retryOptions.autoRetry, true);
    });
  });

  describe('setMetadata', () => {
    describe('encryption enforcement', () => {
      const effectiveTime = '2026-02-02T12:00:00Z';
      it('should correctly format restrictionMode for all enforcement types', async () => {
        const encryptionMetadata: BucketMetadata = {
          encryption: {
            defaultKmsKeyName: 'kms-key-name',
            googleManagedEncryptionEnforcementConfig: {
              restrictionMode: 'FullyRestricted',
              effectiveTime: effectiveTime,
            },
            customerManagedEncryptionEnforcementConfig: {
              restrictionMode: 'NotRestricted',
              effectiveTime: effectiveTime,
            },
            customerSuppliedEncryptionEnforcementConfig: {
              restrictionMode: 'FullyRestricted',
              effectiveTime: effectiveTime,
            },
          },
        };

        const setMetadataStub = sandbox
          .stub(bucket, 'setMetadata')
          .resolves([encryptionMetadata, {}]);

        await bucket.setMetadata(encryptionMetadata);

        // Verify the stub was called with the correct object
        const calledMetadata = setMetadataStub.getCall(0).args[0];

        assert.strictEqual(
          calledMetadata.encryption?.defaultKmsKeyName,
          encryptionMetadata.encryption?.defaultKmsKeyName,
        );
        assert.deepStrictEqual(
          calledMetadata.encryption?.googleManagedEncryptionEnforcementConfig,
          {restrictionMode: 'FullyRestricted', effectiveTime: effectiveTime},
        );
      });

      it('should preserve existing encryption fields during a partial update', async () => {
        // In a real scenario, the library might merge this.
        // Here we verify what is passed TO the method.
        const patch: BucketMetadata = {
          encryption: {
            customerSuppliedEncryptionEnforcementConfig: {
              restrictionMode: 'FullyRestricted',
            },
          },
        };

        const setMetadataStub = sandbox
          .stub(bucket, 'setMetadata')
          .resolves([{}, {}]);

        await bucket.setMetadata(patch);

        const calledMetadata = setMetadataStub.getCall(0).args[0];
        assert.strictEqual(
          calledMetadata.encryption?.customerSuppliedEncryptionEnforcementConfig
            ?.restrictionMode,
          'FullyRestricted',
        );
      });

      it('should reject or handle invalid restrictionMode values', async () => {
        const invalidMetadata = {
          encryption: {
            googleManagedEncryptionEnforcementConfig: {
              restrictionMode: 'fully_restricted',
            },
          },
        };

        const setMetadataStub = sandbox
          .stub(bucket, 'setMetadata')
          .resolves([{}, {}]);

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await bucket.setMetadata(invalidMetadata as any);

        const calledMetadata = setMetadataStub.getCall(0).args[0];
        assert.strictEqual(
          calledMetadata.encryption?.googleManagedEncryptionEnforcementConfig
            ?.restrictionMode,
          'fully_restricted',
        );
      });

      it('should not include enforcement configs that are not provided', async () => {
        const partialMetadata: BucketMetadata = {
          encryption: {
            defaultKmsKeyName: 'test-key',
            googleManagedEncryptionEnforcementConfig: {
              restrictionMode: 'FullyRestricted',
            },
          },
        };

        const setMetadataStub = sandbox
          .stub(bucket, 'setMetadata')
          .resolves([{}, {}]);

        await bucket.setMetadata(partialMetadata);

        const calledMetadata = setMetadataStub.getCall(0).args[0];
        assert.ok(
          calledMetadata.encryption?.googleManagedEncryptionEnforcementConfig,
        );
        assert.strictEqual(
          calledMetadata.encryption?.customerManagedEncryptionEnforcementConfig,
          undefined,
        );
        assert.strictEqual(
          calledMetadata.encryption
            ?.customerSuppliedEncryptionEnforcementConfig,
          undefined,
        );
      });

      it('should allow nullifying encryption enforcement', async () => {
        const clearMetadata = {
          encryption: null,
        };

        const setMetadataStub = sandbox
          .stub(bucket, 'setMetadata')
          .resolves([{}, {}]);

        await bucket.setMetadata(clearMetadata);

        const calledMetadata = setMetadataStub.getCall(0).args[0];
        assert.strictEqual(calledMetadata.encryption, null);
      });
    });

    describe('ipFilter', () => {
      it('should pass ipFilter to create', done => {
        const metadata = {
          ipFilter: {
            mode: 'Disabled',
            publicNetworkSource: {
              allowedIpCidrRanges: ['192.168.0.0/16'],
            },
            allowAllServiceAgentAccess: true,
          },
        };

        const storageMock = Object.assign({}, bucket.storage, {
          createBucket: (
            name: string,
            options: unknown,
            callback: Function,
          ) => {
            assert.strictEqual(name, bucket.name);
            assert.deepStrictEqual(options, metadata);
            callback(null, bucket, metadata);
          },
        });

        const testBucket = new Bucket(storageMock, bucket.name);
        testBucket.create(metadata, (err: Error | null) => {
          assert.ifError(err);
          done();
        });
      });

      it('should enable ipFilter', async () => {
        const metadata: BucketMetadata = {
          ipFilter: {
            mode: 'Enabled',
            publicNetworkSource: {
              allowedIpCidrRanges: ['192.168.1.1/32'],
            },
          },
        };

        bucket.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(
            (
              reqOpts: StorageRequestOptions,
              callback: (err: null, data: BucketMetadata) => void,
            ) => {
              assert.strictEqual(reqOpts.method, 'PATCH');
              assert.deepStrictEqual(
                JSON.parse(reqOpts.body as string).ipFilter,
                metadata.ipFilter,
              );
              if (callback) {
                callback(null, metadata);
              }
              return Promise.resolve({data: metadata} as GaxiosResponse);
            },
          );

        await bucket.setMetadata(metadata);
      });

      it('should update ipFilter', async () => {
        const metadata: BucketMetadata = {
          ipFilter: {
            mode: 'Enabled',
            vpcNetworkSources: [
              {
                network: 'projects/my-project/global/networks/my-vpc',
                allowedIpCidrRanges: ['10.0.0.0/8'],
              },
            ],
          },
        };

        bucket.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(
            (
              reqOpts: StorageRequestOptions,
              callback: (err: null, data: BucketMetadata) => void,
            ) => {
              assert.strictEqual(reqOpts.method, 'PATCH');
              assert.deepStrictEqual(
                JSON.parse(reqOpts.body as string).ipFilter,
                metadata.ipFilter,
              );
              if (callback) {
                callback(null, metadata);
              }
              return Promise.resolve({data: metadata} as GaxiosResponse);
            },
          );

        await bucket.setMetadata(metadata);
      });

      it('should get ipFilter', async () => {
        const ipFilter: IpFilter = {
          mode: 'Enabled',
          publicNetworkSource: {
            allowedIpCidrRanges: ['192.168.1.1/32'],
          },
          vpcNetworkSources: [
            {
              network: 'projects/my-project/global/networks/my-vpc',
              allowedIpCidrRanges: ['10.0.0.0/8'],
            },
          ],
          allowAllServiceAgentAccess: true,
          allowCrossOrgVpcs: true,
        };

        bucket.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(
            (
              reqOpts: StorageRequestOptions,
              callback: (err: null, data: {ipFilter: IpFilter}) => void,
            ) => {
              if (callback) {
                callback(null, {ipFilter});
              }
              return Promise.resolve({
                data: {ipFilter},
              } as GaxiosResponse);
            },
          );

        const [metadata] = await bucket.getMetadata();
        assert.deepStrictEqual(metadata.ipFilter, ipFilter);
      });

      it('should clear allowedIpCidrRanges', async () => {
        const initialIpFilter: IpFilter = {
          mode: 'Disabled',
          publicNetworkSource: {
            allowedIpCidrRanges: ['203.0.113.0/24'],
          },
        };

        const updatedIpFilter: IpFilter = {
          mode: 'Disabled',
          publicNetworkSource: {
            allowedIpCidrRanges: undefined,
          },
          allowAllServiceAgentAccess: false,
        };

        bucket.storageTransport.makeRequest = sandbox
          .stub()
          .callsFake(
            (
              reqOpts: StorageRequestOptions,
              callback: (err: null, data: {ipFilter: IpFilter}) => void,
            ) => {
              if (reqOpts.method === 'PATCH') {
                assert.deepStrictEqual(
                  JSON.parse(reqOpts.body as string).ipFilter
                    ?.publicNetworkSource?.allowedIpCidrRanges,
                  [],
                );
                if (callback) {
                  callback(null, {ipFilter: updatedIpFilter});
                }
                return Promise.resolve({
                  data: {ipFilter: updatedIpFilter},
                } as GaxiosResponse);
              } else {
                if (callback) {
                  callback(null, {ipFilter: initialIpFilter});
                }
                return Promise.resolve({
                  data: {ipFilter: initialIpFilter},
                } as GaxiosResponse);
              }
            },
          );

        const [getMeta] = await bucket.getMetadata();
        assert.strictEqual(getMeta?.ipFilter?.mode, 'Disabled');
        assert.deepStrictEqual(
          getMeta?.ipFilter?.publicNetworkSource?.allowedIpCidrRanges,
          ['203.0.113.0/24'],
        );

        const metadataUpdate: BucketMetadata = {
          ipFilter: {
            mode: 'Disabled',
            publicNetworkSource: {
              allowedIpCidrRanges: [],
            },
            allowAllServiceAgentAccess: false,
          },
        };

        const [meta] = await bucket.setMetadata(metadataUpdate);
        assert.strictEqual(meta?.ipFilter?.mode, 'Disabled');
        assert.strictEqual(
          meta?.ipFilter?.publicNetworkSource?.allowedIpCidrRanges,
          undefined,
        );
        assert.strictEqual(meta?.ipFilter?.allowAllServiceAgentAccess, false);
      });
    });
  });

  describe('resource ID path validation and encoding', () => {
    const stub = () => {
      const s = new Storage({projectId: 'p', retryOptions: {autoRetry: false}});
      const auth = s.storageTransport.authClient;
      sandbox.stub(auth, 'getClient').resolves();
      const ok = {data: {}, headers: new Headers(), status: 200} as never;
      return {s, req: sandbox.stub(auth, 'request').resolves(ok)};
    };
    it('should encode reserved characters in bucket name', async () => {
      const {s, req} = stub();
      const raw = 'my-bucket/../other?x=1#frag';
      const b = new Bucket(s, raw);
      await Promise.all([b.delete(), b.getMetadata(), b.setMetadata({})]);
      const u = `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(raw)}`;
      const urls = req.getCalls().map(c => c.args[0].url);
      assert.deepStrictEqual(urls, [u, u, u]);
    });
    it('should reject empty and dot-only bucket names', async () => {
      const {s, req} = stub();
      for (const bad of ['', '.', '..']) {
        await assert.rejects(new Bucket(s, bad).delete(), /Invalid resource/);
      }
      assert.strictEqual(req.called, false);
    });
  });
});
