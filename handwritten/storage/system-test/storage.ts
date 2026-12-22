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
import {after, afterEach, before, beforeEach, describe, it} from 'mocha';
import * as crypto from 'crypto';
import * as fs from 'fs';
import pLimit from 'p-limit';
import * as path from 'path';
import * as tmp from 'tmp';
import {
  AccessControlObject,
  Bucket,
  CRC32C,
  DeleteBucketCallback,
  File,
  GaxiosError,
  GaxiosResponse,
  IdempotencyStrategy,
  LifecycleRule,
  Notification,
  Storage,
  UploadOptions,
} from '../src/index.js';
import nock from 'nock';
import {Transform} from 'stream';
import {gzipSync} from 'zlib';

interface ErrorCallbackFunction {
  (err: Error | null): void;
}
import {PubSub, Subscription, Topic} from '@google-cloud/pubsub';
import {getDirName} from '../src/util.js';
import {GoogleAuth} from 'google-auth-library';
import {BucketMetadata} from '../src/bucket.js';
import {
  KMS_PRIMARY_CRYPTO_KEY_ID,
  KMS_ROTATED_CRYPTO_KEY_ID,
  KmsRequestFn,
  KmsRequestOptions,
  KmsResourceConfig,
  buildKmsKeyName,
  ensureCryptoKey,
  ensureCryptoKeyIamBinding,
  ensureKeyRing,
  getHttpErrorStatus,
  resolveKmsKeyRingId,
} from './kms-helper.js';

class HTTPError extends Error {
  code: number;
  constructor(message: string, code: number) {
    super(message);
    this.code = code;
  }
}

// When set to true, skips all tests that is not compatible for
// running inside VPCSC.
const RUNNING_IN_VPCSC = !!process.env['GOOGLE_CLOUD_TESTS_IN_VPCSC'];

const UNIFORM_ACCESS_TIMEOUT = 60 * 1000; // 60s see: https://cloud.google.com/storage/docs/consistency#eventually_consistent_operations
const UNIFORM_ACCESS_WAIT_TIME = 5 * 1000; // 5s
const BUCKET_METADATA_UPDATE_WAIT_TIME = 1250; // 1.25s buckets have a max rate of one metadata update per second.

// block all attempts to chat with the metadata server (kokoro runs on GCE)
nock('http://metadata.google.internal')
  .get(() => true)
  .replyWithError({code: 'ENOTFOUND'})
  .persist();

// eslint-disable-next-line prefer-arrow-callback
describe('storage', function () {
  this.retries(3);

  const USER_ACCOUNT = 'user-spsawchuk@gmail.com';
  const TESTS_PREFIX = `storage-tests-${shortUUID()}-`;
  const RETENTION_DURATION_SECONDS = 10;

  const storage = new Storage({
    projectId: process.env.PROJECT_ID,
    retryOptions: {
      idempotencyStrategy: IdempotencyStrategy.RetryAlways,
    },
  });
  const bucket = storage.bucket(generateName());

  const pubsub = new PubSub({
    projectId: process.env.PROJECT_ID,
  });
  let topic: Topic;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const FILES: {[index: string]: any} = {
    logo: {
      path: path.join(
        getDirName(),
        '../../../system-test/data/CloudPlatform_128px_Retina.png',
      ),
    },
    big: {
      path: path.join(
        getDirName(),
        '../../../system-test/data/three-mb-file.tif',
      ),
      hash: undefined,
    },
    html: {
      path: path.join(
        getDirName(),
        '../../../system-test/data/long-html-file.html',
      ),
    },
    empty: {
      path: path.join(getDirName(), '../../../system-test/data/empty-file.txt'),
    },
  };

  before(async () => {
    await bucket.create();
    const data = await pubsub.createTopic(generateName());
    topic = data[0];
    storage.projectId ||=
      await storage.storageTransport.authClient.getProjectId();
    const [serviceAccount] = await storage.getServiceAccount();
    await topic.iam.setPolicy({
      bindings: [
        {
          role: 'roles/pubsub.publisher',
          members: [`serviceAccount:${serviceAccount!.emailAddress}`],
        },
      ],
    });
  });

  after(() => {
    return Promise.all([deleteAllBucketsAsync(), deleteAllTopicsAsync()]);
  });

  describe('without authentication', () => {
    let privateBucket: Bucket;
    let privateFile: File;
    let storageWithoutAuth: Storage;

    let GOOGLE_APPLICATION_CREDENTIALS: string | undefined;
    let GOOGLE_CLOUD_PROJECT: string | undefined;

    before(async () => {
      // CI authentication is done with ADC. Cache it here, restore it `after`
      GOOGLE_APPLICATION_CREDENTIALS =
        process.env.GOOGLE_APPLICATION_CREDENTIALS;
      GOOGLE_CLOUD_PROJECT = process.env.GOOGLE_CLOUD_PROJECT;

      privateBucket = bucket; // `bucket` was created in the global `before`
      privateFile = privateBucket.file('file-name');
      await privateFile.save('data');
    });

    beforeEach(() => {
      delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
      delete process.env.GOOGLE_CLOUD_PROJECT;

      storageWithoutAuth = new Storage({
        authClient: new GoogleAuth({
          credentials: {client_email: 'fake', private_key: 'fake'},
        }),
        retryOptions: {
          idempotencyStrategy: IdempotencyStrategy.RetryAlways,
          retryDelayMultiplier: 3,
        },
      });
    });

    after(() => {
      if (GOOGLE_APPLICATION_CREDENTIALS !== undefined) {
        process.env.GOOGLE_APPLICATION_CREDENTIALS =
          GOOGLE_APPLICATION_CREDENTIALS;
      } else {
        delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
      }
      if (GOOGLE_CLOUD_PROJECT !== undefined) {
        process.env.GOOGLE_CLOUD_PROJECT = GOOGLE_CLOUD_PROJECT;
      } else {
        delete process.env.GOOGLE_CLOUD_PROJECT;
      }
    });

    describe('public data', () => {
      before(function () {
        if (RUNNING_IN_VPCSC) this.skip();
      });

      let bucket: Bucket;

      beforeEach(() => {
        bucket = storageWithoutAuth.bucket('gcp-public-data-landsat');
      });

      it('should list and download a file', async () => {
        const [files] = await bucket.getFiles({autoPaginate: false});
        const file = files[0];
        const [isPublic] = await file.isPublic();
        assert.strictEqual(isPublic, true);
        await assert.doesNotReject(file.download());
      });
    });

    describe('private data', () => {
      let bucket: Bucket;
      let file: File;

      beforeEach(() => {
        bucket = storageWithoutAuth.bucket(privateBucket.id!);
        file = bucket.file(privateFile.id!);
      });

      it.skip('should not download a file', async () => {
        // Test skipped due to kokoro to GCB migration.
        const [isPublic] = await file.isPublic();
        assert.strictEqual(isPublic, false);
        await assert.rejects(
          file.download(),
          (err: Error) =>
            err.message.indexOf('does not have storage.objects.get') > -1,
        );
      });

      it('should not upload a file', async () => {
        try {
          await file.save('new data');
        } catch (e) {
          const allowedErrorMessages = [
            /Could not load the default credentials/,
            /does not have storage\.objects\.create access/,
          ];
          assert(
            allowedErrorMessages.some(msg => msg.test((e as Error).message)),
          );
        }
      });
    });
  });

  describe('acls', () => {
    let bucket: Bucket;

    before(async function () {
      bucket = storage.bucket(generateName());
      try {
        await bucket.create({
          iamConfiguration: {
            uniformBucketLevelAccess: {
              enabled: false,
            },
          },
        });
      } catch (e) {
        if (
          (e as Error).message?.includes(
            'constraints/storage.uniformBucketLevelAccess',
          )
        ) {
          this.skip();
        }
        throw e;
      }
    });

    after(async () => {
      if (bucket) {
        await bucket.delete().catch(() => {});
      }
    });
    describe('buckets', () => {
      // Some bucket update operations have a rate limit.
      // Introduce a delay between tests to avoid getting an error.
      beforeEach(async () => {
        await new Promise(resolve =>
          setTimeout(resolve, BUCKET_METADATA_UPDATE_WAIT_TIME),
        );
      });

      it('should get access controls', async () => {
        const accessControls = await bucket.acl.get();
        assert(Array.isArray(accessControls));
      });

      it('should add entity to default access controls', async () => {
        const [accessControl] = await bucket.acl.default.add({
          entity: USER_ACCOUNT,
          role: storage.acl.OWNER_ROLE,
        });
        assert.strictEqual(accessControl!.role, storage.acl.OWNER_ROLE);

        const [updatedAccessControl] = await bucket.acl.default.update({
          entity: USER_ACCOUNT,
          role: storage.acl.READER_ROLE,
        });
        assert.strictEqual(updatedAccessControl.role, storage.acl.READER_ROLE);
        await bucket.acl.default.delete({entity: USER_ACCOUNT});
      });

      it('should get default access controls', async () => {
        const accessControls = await bucket.acl.default.get();
        assert(Array.isArray(accessControls));
      });

      it('should grant an account access', async () => {
        const [accessControl] = await bucket.acl.add({
          entity: USER_ACCOUNT,
          role: storage.acl.OWNER_ROLE,
        });
        assert.strictEqual(accessControl!.role, storage.acl.OWNER_ROLE);
        const opts = {entity: USER_ACCOUNT};
        const [accessControlGet] = await bucket.acl.get(opts);
        assert.strictEqual(
          (accessControlGet as AccessControlObject).role,
          storage.acl.OWNER_ROLE,
        );
        await bucket.acl.delete(opts);
      });

      it('should update an account', async () => {
        const [accessControl] = await bucket.acl.add({
          entity: USER_ACCOUNT,
          role: storage.acl.OWNER_ROLE,
        });
        assert.strictEqual(accessControl!.role, storage.acl.OWNER_ROLE);
        const [updatedAcl] = await bucket.acl.update({
          entity: USER_ACCOUNT,
          role: storage.acl.WRITER_ROLE,
        });
        assert.strictEqual(updatedAcl!.role, storage.acl.WRITER_ROLE);
        await bucket.acl.delete({entity: USER_ACCOUNT});
      });

      /**
       * TODO: Re-enable once the test environment allows public IAM roles.
       * Currently disabled to avoid 403 errors when adding 'allUsers' or
       * 'allAuthenticatedUsers' permissions.
       */
      it.skip('should make a bucket public', async () => {
        await bucket.makePublic();
        const [aclObject] = await bucket.acl.get({entity: 'allUsers'});
        assert.deepStrictEqual(aclObject, {
          entity: 'allUsers',
          role: 'READER',
        });
        await new Promise(resolve =>
          setTimeout(resolve, BUCKET_METADATA_UPDATE_WAIT_TIME),
        );
        await bucket.acl.delete({entity: 'allUsers'});
      });

      /**
       * TODO: Re-enable once the test environment allows public IAM roles.
       * Currently disabled to avoid 403 errors when adding 'allUsers' or
       * 'allAuthenticatedUsers' permissions.
       */
      it.skip('should make files public', async () => {
        await Promise.all(
          ['a', 'b', 'c'].map(text => createFileWithContentPromise(text)),
        );

        await bucket.makePublic({includeFiles: true});
        const [files] = await bucket.getFiles();
        const resps = await Promise.all(
          files.map(file => isFilePublicAsync(file)),
        );
        resps.forEach(resp => assert.strictEqual(resp, true));
        await Promise.all([
          bucket.acl.default.delete({entity: 'allUsers'}),
          bucket.deleteFiles(),
        ]);
      });

      /**
       * TODO: Re-enable once the test environment allows public IAM roles.
       * Currently disabled to avoid 403 errors when adding 'allUsers' or
       * 'allAuthenticatedUsers' permissions.
       */
      it.skip('should make a bucket private', async () => {
        try {
          await bucket.makePublic();
          await new Promise(resolve =>
            setTimeout(resolve, BUCKET_METADATA_UPDATE_WAIT_TIME),
          );
          await bucket.makePrivate();
          await assert.rejects(bucket.acl.get({entity: 'allUsers'}), err => {
            assert.strictEqual((err as GaxiosError).status, 404);
            assert.strictEqual((err as GaxiosError).message, 'notFound');
          });
        } catch (err) {
          assert.ifError(err);
        }
      });

      it('should make files private', async () => {
        await Promise.all(
          ['a', 'b', 'c'].map(text =>
            createFileWithContentPromise(text, bucket),
          ),
        );

        await bucket.makePrivate({includeFiles: true});
        const [files] = await bucket.getFiles();
        const resps = await Promise.all(
          files.map(file => isFilePublicAsync(file)),
        );
        resps.forEach(resp => {
          assert.strictEqual(resp, false);
        });
        await bucket.deleteFiles();
      });
    });

    describe('files', () => {
      let file: File;

      beforeEach(async () => {
        const options = {
          destination: generateName() + '.png',
        };
        [file] = await bucket.upload(FILES.logo.path, options);
      });

      afterEach(async () => {
        await file.delete();
      });

      it('should get access controls', async () => {
        const [accessControls] = await file.acl.get();
        assert(Array.isArray(accessControls));
      });

      it('should not expose default api', () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        assert.strictEqual(typeof (file as any).default, 'undefined');
      });

      it('should grant an account access', async () => {
        const [accessControl] = await file.acl.add({
          entity: USER_ACCOUNT,
          role: storage.acl.OWNER_ROLE,
        });
        assert.strictEqual(accessControl!.role, storage.acl.OWNER_ROLE);
        const [accessControlGet] = await file.acl.get({entity: USER_ACCOUNT});
        assert.strictEqual(
          (accessControlGet as AccessControlObject).role,
          storage.acl.OWNER_ROLE,
        );
        await file.acl.delete({entity: USER_ACCOUNT});
      });

      it('should update an account', async () => {
        const [accessControl] = await file.acl.add({
          entity: USER_ACCOUNT,
          role: storage.acl.OWNER_ROLE,
        });
        assert.strictEqual(accessControl!.role, storage.acl.OWNER_ROLE);
        const [accessControlUpdate] = await file.acl.update({
          entity: USER_ACCOUNT,
          role: storage.acl.READER_ROLE,
        });
        assert.strictEqual(accessControlUpdate!.role, storage.acl.READER_ROLE);
        await file.acl.delete({entity: USER_ACCOUNT});
      });

      /**
       * TODO: Re-enable once the test environment allows public IAM roles.
       * Currently disabled to avoid 403 errors when adding 'allUsers' or
       * 'allAuthenticatedUsers' permissions.
       */
      it.skip('should make a file public', async () => {
        await file.makePublic();
        const [aclObject] = await file.acl.get({entity: 'allUsers'});
        assert.deepStrictEqual(aclObject, {
          entity: 'allUsers',
          role: 'READER',
        });
        await file.acl.delete({entity: 'allUsers'});
      });

      /**
       * TODO: Re-enable once the test environment allows public IAM roles.
       * Currently disabled to avoid 403 errors when adding 'allUsers' or
       * 'allAuthenticatedUsers' permissions.
       */
      it.skip('should make a file private', async () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const validateMakeFilePrivateRejects = (err: any) => {
          assert.strictEqual(err.code, 404);
          assert.strictEqual(err!.errors![0].reason, 'notFound');
          return true;
        };
        await assert.doesNotReject(file.makePublic());
        await assert.doesNotReject(file.makePrivate());
        await assert.rejects(
          file.acl.get({entity: 'allUsers'}),
          validateMakeFilePrivateRejects,
        );
      });

      it('should set custom encryption during the upload', async () => {
        const key = crypto.randomBytes(32);
        const [file] = await bucket.upload(FILES.big.path, {
          encryptionKey: key,
          resumable: false,
        });
        const [metadata] = await file.getMetadata();
        const encryptionAlgorithm =
          metadata.customerEncryption?.encryptionAlgorithm;
        assert.strictEqual(encryptionAlgorithm, 'AES256');
      });

      it('should set custom encryption in a resumable upload', async () => {
        const key = crypto.randomBytes(32);
        const [file] = await bucket.upload(FILES.big.path, {
          encryptionKey: key,
          resumable: true,
        });
        const [metadata] = await file.getMetadata();
        const encryptionAlgorithm =
          metadata.customerEncryption?.encryptionAlgorithm;
        assert.strictEqual(encryptionAlgorithm, 'AES256');
      });

      /**
       * TODO: Re-enable once the test environment allows public IAM roles.
       * Currently disabled to avoid 403 errors when adding 'allUsers' or
       * 'allAuthenticatedUsers' permissions.
       */
      it.skip('should make a file public during the upload', async () => {
        const [file] = await bucket.upload(FILES.big.path, {
          resumable: false,
          public: true,
        });

        const [aclObject] = await file.acl.get({entity: 'allUsers'});
        assert.deepStrictEqual(aclObject, {
          entity: 'allUsers',
          role: 'READER',
        });
      });

      /**
       * TODO: Re-enable once the test environment allows public IAM roles.
       * Currently disabled to avoid 403 errors when adding 'allUsers' or
       * 'allAuthenticatedUsers' permissions.
       */
      it.skip('should make a file public from a resumable upload', async () => {
        const [file] = await bucket.upload(FILES.big.path, {
          resumable: true,
          public: true,
        });
        const [aclObject] = await file.acl.get({entity: 'allUsers'});
        assert.deepStrictEqual(aclObject, {
          entity: 'allUsers',
          role: 'READER',
        });
      });

      /**
       * TODO: Re-enable once the test environment allows public IAM roles.
       * Currently disabled to avoid 403 errors when adding 'allUsers' or
       * 'allAuthenticatedUsers' permissions.
       */
      it.skip('should make a file private from a resumable upload', async () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const validateMakeFilePrivateRejects = (err: any) => {
          assert.strictEqual(err!.code, 404);
          assert.strictEqual(err.errors![0].reason, 'notFound');
          return true;
        };
        await assert.doesNotReject(
          bucket.upload(FILES.big.path, {
            resumable: true,
            private: true,
          }),
        );
        await assert.rejects(
          file.acl.get({entity: 'allUsers'}),
          validateMakeFilePrivateRejects,
        );
      });
    });
  });

  describe('iam', () => {
    let PROJECT_ID: string;

    before(async () => {
      PROJECT_ID = await storage.storageTransport.authClient.getProjectId();
    });

    describe('buckets', () => {
      let bucket: Bucket;

      before(async () => {
        bucket = storage.bucket(generateName());
        await bucket.create();
      });

      it('should get a policy', async () => {
        const [policy] = await bucket.iam.getPolicy();
        assert.deepStrictEqual(policy!.bindings, [
          {
            members: [
              'projectEditor:' + PROJECT_ID,
              'projectOwner:' + PROJECT_ID,
            ],
            role: 'roles/storage.legacyBucketOwner',
          },
          {
            members: ['projectViewer:' + PROJECT_ID],
            role: 'roles/storage.legacyBucketReader',
          },
        ]);
      });

      /**
       * TODO: Re-enable once the test environment allows public IAM roles.
       * Currently disabled to avoid 403 errors when adding 'allUsers' or
       * 'allAuthenticatedUsers' permissions.
       */
      it.skip('should set a policy', async () => {
        const [serviceAccount] = await storage.getServiceAccount();
        const [policy] = await bucket.iam.getPolicy();
        const member = `serviceAccount:${serviceAccount!.emailAddress}`;
        const binding = policy!.bindings.find(
          b => b.role === 'roles/storage.legacyBucketReader',
        );
        if (binding) {
          binding.members.push(member);
        } else {
          policy!.bindings.push({
            role: 'roles/storage.legacyBucketReader',
            members: [member],
          });
        }
        const [newPolicy] = await bucket.iam.setPolicy(policy);
        const legacyBucketReaderBinding = newPolicy!.bindings.find(
          b => b.role === 'roles/storage.legacyBucketReader',
        );
        assert(legacyBucketReaderBinding?.members.includes(member));
      });

      it('should test the iam permissions', async () => {
        const testPermissions = [
          'storage.buckets.get',
          'storage.buckets.getIamPolicy',
        ];
        const [permissions] = await bucket.iam.testPermissions(testPermissions);
        assert.deepStrictEqual(permissions, {
          'storage.buckets.get': true,
          'storage.buckets.getIamPolicy': true,
        });
      });


      /**
       * TODO: Re-enable once the test environment allows public IAM roles.
       * Currently disabled to avoid 403 errors when adding 'allUsers' or
       * 'allAuthenticatedUsers' permissions.
       */
      it.skip('should get-modify-set a conditional policy', async () => {
        // Uniform-bucket-level-access is required to use IAM Conditions.
        await bucket.setMetadata({
          iamConfiguration: {
            uniformBucketLevelAccess: {
              enabled: true,
            },
          },
        });

        const [policy] = await bucket.iam.getPolicy();

        const [serviceAccount] = await storage.getServiceAccount();

        const conditionalBinding = {
          role: 'roles/storage.objectViewer',
          members: [`serviceAccount:${serviceAccount!.emailAddress}`],
          condition: {
            title: 'always-true',
            description: 'this condition is always effective',
            expression: 'true',
          },
        };

        policy.version = 3;
        policy.bindings.push(conditionalBinding);

        await bucket.iam.setPolicy(policy);

        const [newPolicy] = await bucket.iam.getPolicy({
          requestedPolicyVersion: 3,
        });
        assert.deepStrictEqual(newPolicy.bindings, policy.bindings);
      });
    });
  });

  describe('public access prevention', () => {
    let bucket: Bucket;

    const PUBLIC_ACCESS_PREVENTION_INHERITED = 'inherited';
    const PUBLIC_ACCESS_PREVENTION_ENFORCED = 'enforced';

    const createBucket = () => {
      bucket = storage.bucket(generateName());
      return bucket.create();
    };

    const setPublicAccessPrevention = (
      bucket: Bucket,
      configuration: string,
    ) => {
      return bucket.setMetadata({
        iamConfiguration: {
          publicAccessPrevention: configuration,
        },
      });
    };

    const validateUnexpectedPublicAccessPreventionValueError = (
      err: GaxiosError,
    ) => {
      assert.strictEqual(err.code, 400);
      return true;
    };

    const validateConfiguringPublicAccessWhenPAPEnforcedError = (
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      err: any,
    ) => {
      const status = Number(err.status || err.code || 0);
      const message = err.message || '';
      const reason =
        err.errors?.[0]?.reason ||
        err.response?.data?.error?.errors?.[0]?.reason ||
        '';

      // 412: Public Access Prevention (PAP) enforced
      if (status === 412) {
        return true;
      }

      // Uniform Bucket-Level Access (UBLA) blocks ACL operations via 400/404
      if (status === 400 || status === 404) {
        const isUblaError =
          reason === 'cannotUseAclWithUniformBucketLevelAccess' ||
          reason === 'conditionNotMet' ||
          /uniform bucket-level access/i.test(message);

        assert.ok(
          isUblaError,
          `Received unexpected ${status} error: "${message}". Expected a UBLA/PAP policy restriction.`,
        );
        return true;
      }

      assert.fail(
        `Expected 412 or UBLA-restricted error, but received ${status}: ${message}`,
      );
    };

    beforeEach(createBucket);

    it('inserts a bucket with enforced public access prevention', async () => {
      await setPublicAccessPrevention(
        bucket,
        PUBLIC_ACCESS_PREVENTION_ENFORCED,
      );
      const [bucketMetadata] = await bucket.getMetadata();
      const publicAccessPreventionStatus =
        bucketMetadata!.iamConfiguration!.publicAccessPrevention;
      return assert.strictEqual(
        publicAccessPreventionStatus,
        PUBLIC_ACCESS_PREVENTION_ENFORCED,
      );
    });

    describe('enforced public access prevention behavior', () => {
      let bucket: Bucket;
      let file: File;

      before(async () => {
        bucket = storage.bucket(generateName());
        await bucket.create();

        const name = 'enforcedPAPBucketFile';
        const contents =
          'Enforced public access prevention bucket file contents';
        file = bucket.file(name);
        await file.save(contents);

        await setPublicAccessPrevention(
          bucket,
          PUBLIC_ACCESS_PREVENTION_ENFORCED,
        );
      });

      it('bucket cannot be made public', async () => {
        return assert.rejects(
          () => bucket.makePublic(),
          validateConfiguringPublicAccessWhenPAPEnforcedError,
        );
      });

      it('object cannot be made public via ACL', async () => {
        return assert.rejects(
          () => file.makePublic(),
          validateConfiguringPublicAccessWhenPAPEnforcedError,
        );
      });
    });

    it('inserts a bucket with inherited public access prevention', async () => {
      await setPublicAccessPrevention(
        bucket,
        PUBLIC_ACCESS_PREVENTION_INHERITED,
      );
      const [bucketMetadata] = await bucket.getMetadata();
      const publicAccessPreventionStatus =
        bucketMetadata!.iamConfiguration!.publicAccessPrevention;
      return assert.strictEqual(
        publicAccessPreventionStatus,
        PUBLIC_ACCESS_PREVENTION_INHERITED,
      );
    });

    it('makes public a bucket with inherited public access prevention', async () => {
      await setPublicAccessPrevention(
        bucket,
        PUBLIC_ACCESS_PREVENTION_INHERITED,
      );
      return assert.ok(() => bucket.makePublic());
    });

    it('should fail to insert a bucket with unexpected public access prevention value', async () => {
      await assert.rejects(
        () => setPublicAccessPrevention(bucket, 'unexpected value'),
        validateUnexpectedPublicAccessPreventionValueError,
      );
    });

    it('UBLA modification on PAP bucket does not affect pap setting', async () => {
      const [bucketMetadata] = await bucket.getMetadata();
      const publicAccessPreventionStatus =
        bucketMetadata!.iamConfiguration!.publicAccessPrevention;
      await bucket.setMetadata({
        iamConfiguration: {
          uniformBucketLevelAccess: {
            enabled: true,
          },
        },
      });
      const [updatedBucketMetadata] = await bucket.getMetadata();
      return assert.strictEqual(
        updatedBucketMetadata!.iamConfiguration!.publicAccessPrevention,
        publicAccessPreventionStatus,
      );
    });

    it('PAP modification on UBLA bucket should not affect UBLA setting', async () => {
      await bucket.setMetadata({
        iamConfiguration: {
          uniformBucketLevelAccess: {
            enabled: true,
          },
        },
      });
      const [bucketMetadata] = await bucket.getMetadata();
      const ublaSetting =
        bucketMetadata!.iamConfiguration!.uniformBucketLevelAccess!.enabled;
      await setPublicAccessPrevention(
        bucket,
        PUBLIC_ACCESS_PREVENTION_INHERITED,
      );
      const [updatedBucketMetadata] = await bucket.getMetadata();
      return assert.strictEqual(
        updatedBucketMetadata!.iamConfiguration!.uniformBucketLevelAccess!
          .enabled,
        ublaSetting,
      );
    });
  });

  describe('turbo replication', () => {
    let bucket: Bucket;

    const RPO_ASYNC_TURBO = 'ASYNC_TURBO';
    const RPO_DEFAULT = 'DEFAULT';

    const createBucket = () => {
      bucket = storage.bucket(generateName());
      return bucket.create({location: 'NAM4'});
    };

    const setTurboReplication = (
      bucket: Bucket,
      turboReplicationConfiguration: string,
    ) => {
      return bucket.setMetadata({
        rpo: turboReplicationConfiguration,
      });
    };

    beforeEach(createBucket);

    afterEach(async () => {
      await bucket.delete();
    });

    it("sets bucket's RPO to ASYNC_TURBO", async () => {
      await setTurboReplication(bucket, RPO_ASYNC_TURBO);
      const [bucketMetadata] = await bucket.getMetadata();
      return assert.strictEqual(bucketMetadata.rpo, RPO_ASYNC_TURBO);
    });

    it("sets a bucket's RPO to DEFAULT", async () => {
      await setTurboReplication(bucket, RPO_DEFAULT);
      const [bucketMetadata] = await bucket.getMetadata();
      return assert.strictEqual(bucketMetadata.rpo, RPO_DEFAULT);
    });
  });

  describe('soft-delete', () => {
    describe.skip('buckets', () => {
      // Test skipped due to kokoro to GCB migration.
      let bucket: Bucket;
      const SOFT_DELETE_RETENTION_SECONDS = 7 * 24 * 60 * 60; //7 days in seconds;
      let generation: string;

      before(async () => {
        bucket = storage.bucket(generateName());
        await bucket.create();
        await bucket.setMetadata({
          softDeletePolicy: {
            retentionDurationSeconds: SOFT_DELETE_RETENTION_SECONDS,
          },
        });

        const [metadata] = await bucket.getMetadata();
        generation = metadata!.generation!;
        await bucket.delete();
      });

      after(async () => {
        await bucket.delete();
      });

      it('should be listing soft-deleted buckets', async () => {
        const [buckets] = await storage.getBuckets({softDeleted: true});
        assert(buckets.length > 0);

        buckets.forEach(bucket => {
          assert(bucket.name);
          assert(bucket.metadata.generation);
          assert(bucket.metadata.softDeleteTime);
          assert(bucket.metadata.hardDeleteTime);
        });
      });

      it('should GET a soft-deleted bucket', async () => {
        const [softDeletedBucket] = await storage
          .bucket(bucket.name)
          .getMetadata({
            softDeleted: true,
            generation: generation,
          });
        assert(softDeletedBucket);
        assert.strictEqual(softDeletedBucket.generation, generation);
        assert(softDeletedBucket.softDeleteTime);
        assert(softDeletedBucket.hardDeleteTime);
      });

      it.skip('should restore a soft-deleted bucket', async () => {
        // Test skipped due to kokoro to GCB migration.
        const restoredBucket = await storage.bucket(bucket.name).restore({
          generation: generation,
        });
        assert(restoredBucket);
        const [metadata] = await bucket.getMetadata();
        assert(metadata);
      });
    });

    describe('files', () => {
      let bucket: Bucket;
      let hnsBucket: Bucket;
      const SOFT_DELETE_RETENTION_SECONDS = 7 * 24 * 60 * 60; //7 days in seconds;

      beforeEach(async () => {
        bucket = storage.bucket(generateName());
        await bucket.create();
        await bucket.setMetadata({
          softDeletePolicy: {
            retentionDurationSeconds: SOFT_DELETE_RETENTION_SECONDS,
          },
        });

        hnsBucket = storage.bucket(generateName());
        await storage.createBucket(hnsBucket.name, {
          hierarchicalNamespace: {enabled: true},
          iamConfiguration: {
            uniformBucketLevelAccess: {
              enabled: true,
            },
          },
          softDeletePolicy: {
            retentionDurationSeconds: SOFT_DELETE_RETENTION_SECONDS,
          },
        });
      });

      afterEach(async () => {
        await bucket.deleteFiles({force: true, versions: true});
        await bucket.delete();
        await hnsBucket.deleteFiles({force: true, versions: true});
        await hnsBucket.delete();
      });

      it('should set softDeletePolicy correctly', async () => {
        const metadata = await bucket.getMetadata();
        assert(metadata[0].softDeletePolicy);
        assert(metadata[0].softDeletePolicy.effectiveTime);
        assert.deepStrictEqual(
          metadata[0].softDeletePolicy.retentionDurationSeconds,
          SOFT_DELETE_RETENTION_SECONDS.toString(),
        );
      });

      it('should LIST soft-deleted files', async () => {
        const f1 = bucket.file('file1');
        const f2 = bucket.file('file2');
        await f1.save('file1');
        await f2.save('file2');
        await f1.delete();
        await f2.delete();
        const [notSoftDeletedFiles] = await bucket.getFiles();
        assert.strictEqual(notSoftDeletedFiles.length, 0);
        const [softDeletedFiles] = await bucket.getFiles({softDeleted: true});
        assert.strictEqual(softDeletedFiles.length, 2);
      });

      it('should GET a soft-deleted file', async () => {
        const f1 = bucket.file('file3');
        await f1.save('file3');
        const [metadata] = await f1.getMetadata();
        await f1.delete();
        const [softDeletedFile] = await f1.get({
          softDeleted: true,
          generation: parseInt(metadata.generation?.toString() || '0'),
        });
        assert(softDeletedFile);
        assert.strictEqual(
          softDeletedFile.metadata.generation,
          metadata.generation,
        );
      });

      it.skip('should restore a soft-deleted file', async () => {
        // Test skipped due to kokoro to GCB migration.
        const f1 = bucket.file('file4');
        await f1.save('file4');
        const [metadata] = await f1.getMetadata();
        await f1.delete();
        let [files] = await bucket.getFiles();
        assert.strictEqual(files.length, 0);
        const restoredFile = await f1.restore({
          generation: parseInt(metadata.generation?.toString() || '0'),
        });
        assert(restoredFile);
        [files] = await bucket.getFiles();
        assert.strictEqual(files.length, 1);
      });

      it('should LIST soft-deleted files with restore token', async () => {
        const f1 = hnsBucket.file('file5a');
        const f2 = hnsBucket.file('file5b');
        await f1.save('file5a');
        await f2.save('file5b');
        await f1.delete();
        await f2.delete();
        const [notSoftDeletedFiles] = await hnsBucket.getFiles();
        assert.strictEqual(notSoftDeletedFiles.length, 0);
        const [softDeletedFiles] = await hnsBucket.getFiles({
          softDeleted: true,
        });
        assert.strictEqual(softDeletedFiles.length, 2);
        assert.notStrictEqual(
          softDeletedFiles![0].metadata.restoreToken,
          undefined,
        );
      });

      it('should GET a soft-deleted file with restore token', async () => {
        const f1 = hnsBucket.file('file6');
        await f1.save('file6');
        const [metadata] = await f1.getMetadata();
        await f1.delete();
        const [softDeletedFile] = await f1.get({
          softDeleted: true,
          generation: parseInt(metadata.generation?.toString() || '0'),
        });
        assert(softDeletedFile);
        assert.strictEqual(
          softDeletedFile.metadata.generation,
          metadata.generation,
        );
        assert.notStrictEqual(softDeletedFile.metadata.restoreToken, undefined);
      });

      it.skip('should restore a soft-deleted file using restoreToken', async () => {
        // Test skipped due to kokoro to GCB migration.
        const f1 = hnsBucket.file('file7');
        await f1.save('file7');
        const [metadata] = await f1.getMetadata();
        await f1.delete();
        let [files] = await hnsBucket.getFiles();
        assert.strictEqual(files.length, 0);
        const [softDeletedFile] = await f1.get({
          softDeleted: true,
          generation: parseInt(metadata.generation?.toString() || '0'),
        });
        assert(softDeletedFile);
        const restoredFile = await f1.restore({
          generation: parseInt(
            softDeletedFile.metadata.generation?.toString() || '0',
          ),
          restoreToken: softDeletedFile.metadata.restoreToken,
        });
        assert(restoredFile);
        [files] = await hnsBucket.getFiles();
        assert.strictEqual(files.length, 1);
      });
    });
  });

  describe('dual-region', () => {
    let bucket: Bucket;

    const LOCATION = 'US';
    const REGION1 = 'US-EAST1';
    const REGION2 = 'US-WEST1';

    beforeEach(() => {
      bucket = storage.bucket(generateName());
    });

    it('creates a dual-region bucket', async () => {
      await bucket.create({
        location: LOCATION,
        customPlacementConfig: {
          dataLocations: [REGION1, REGION2],
        },
      });

      const [exists] = await bucket.exists();
      assert.strictEqual(exists, true);

      const [bucketMetadata] = await bucket.getMetadata();

      assert.strictEqual(bucketMetadata.location, LOCATION);

      assert(bucketMetadata.customPlacementConfig);
      assert(Array.isArray(bucketMetadata.customPlacementConfig.dataLocations));

      const dataLocations = bucketMetadata.customPlacementConfig.dataLocations;

      assert(dataLocations.includes(REGION1));
      assert(dataLocations.includes(REGION2));

      assert.strictEqual(bucketMetadata.locationType, 'dual-region');
    });
  });

  describe('uniform bucket-level access', () => {
    let bucket: Bucket;

    const customAcl = {
      entity: USER_ACCOUNT,
      role: storage.acl.OWNER_ROLE,
    };

    const createBucket = () => {
      bucket = storage.bucket(generateName());
      return bucket.create();
    };

    const setUniformBucketLevelAccess = (bucket: Bucket, enabled: boolean) => {
      return bucket.setMetadata({
        iamConfiguration: {
          uniformBucketLevelAccess: {
            enabled,
          },
        },
      });
    };

    describe('files', () => {
      before(createBucket);

      it('can be written to the bucket by project owner w/o configuration', async () => {
        await setUniformBucketLevelAccess(bucket, true);
        const file = bucket.file(`file-${crypto.randomUUID()}`);
        return assert.doesNotReject(() => file.save('data'));
      });
    });

    describe('disables file ACL', () => {
      let file: File;

      const validateUniformBucketLevelAccessEnabledError = (
        err: GaxiosError,
      ) => {
        assert.strictEqual(err.code, 400);
        return true;
      };

      before(async () => {
        await createBucket();
        await setUniformBucketLevelAccess(bucket, true);

        file = bucket.file(`file-${crypto.randomUUID()}`);
        await file.save('data', {resumable: false});
      });

      it('should fail to get file ACL', async () => {
        // Setting uniform bucket level access is eventually consistent and may take up to a minute to be reflected
        for (;;) {
          try {
            await file.acl.get();
            await new Promise(res => setTimeout(res, UNIFORM_ACCESS_WAIT_TIME));
          } catch (err) {
            assert(
              validateUniformBucketLevelAccessEnabledError(err as GaxiosError),
            );
            break;
          }
        }
      }).timeout(UNIFORM_ACCESS_TIMEOUT);

      it('should fail to update file ACL', async () => {
        // Setting uniform bucket level access is eventually consistent and may take up to a minute to be reflected
        for (;;) {
          try {
            await file.acl.update(customAcl);
            await new Promise(res => setTimeout(res, UNIFORM_ACCESS_WAIT_TIME));
          } catch (err) {
            assert(
              validateUniformBucketLevelAccessEnabledError(err as GaxiosError),
            );
            break;
          }
        }
      }).timeout(UNIFORM_ACCESS_TIMEOUT);
    });
  });

  describe('unicode validation', () => {
    before(function () {
      if (RUNNING_IN_VPCSC) this.skip();
    });

    let bucket: Bucket;

    before(async () => {
      [bucket] = await storage.createBucket(generateName());
    });

    // Normalization form C: a single character for e-acute;
    // URL should end with Cafe%CC%81
    it('should not perform normalization form C', async () => {
      const name = 'Caf\u00e9';
      const expectedContents = 'Normalization Form C';

      const file = bucket.file(name);
      await file.save(expectedContents);

      return file
        .get()
        .then(data => {
          const receivedFile = data[0];
          assert.strictEqual(receivedFile.name, name);
          return receivedFile.download();
        })
        .then(contents => {
          assert.strictEqual(contents.toString(), expectedContents);
        });
    });

    // Normalization form D: an ASCII character followed by U+0301 combining
    // character; URL should end with Caf%C3%A9
    it('should not perform normalization form D', async () => {
      const name = 'Cafe\u0301';
      const expectedContents = 'Normalization Form D';

      const file = bucket.file(name);
      await file.save(expectedContents);

      return file
        .get()
        .then(data => {
          const receivedFile = data[0];
          assert.strictEqual(receivedFile.name, name);
          return receivedFile.download();
        })
        .then(contents => {
          assert.strictEqual(contents.toString(), expectedContents);
        });
    });
  });

  describe('getting buckets', () => {
    const bucketsToCreate = [generateName(), generateName()];

    before(async () => {
      await Promise.all(bucketsToCreate.map(b => storage.createBucket(b)));
    });

    after(async () => {
      await Promise.all(
        bucketsToCreate.map(bucket => storage.bucket(bucket).delete()),
      );
    });

    it('should get buckets', async () => {
      const [buckets] = await storage.getBuckets();
      const createdBuckets = buckets.filter(bucket => {
        return bucketsToCreate.indexOf(bucket.name) > -1;
      });
      assert.strictEqual(createdBuckets.length, bucketsToCreate.length);
    });

    it('should get buckets as a stream', done => {
      let bucketEmitted = false;

      storage
        .getBucketsStream()
        .on('error', done)
        .on('data', bucket => {
          bucketEmitted = bucket instanceof Bucket;
        })
        .on('end', () => {
          assert.strictEqual(bucketEmitted, true);
          done();
        });
    });
  });

  describe('bucket metadata', () => {
    describe('ipFilter', () => {
      let ipFilterBucket: Bucket;

      before(async () => {
        ipFilterBucket = storage.bucket(generateName());
        await ipFilterBucket.create();
      });

      after(async () => {
        await ipFilterBucket.delete().catch(() => { });
      });


      it('should create a bucket with ipFilter', async () => {
        const metadata: BucketMetadata = {
          ipFilter: {
            mode: 'Disabled',
            publicNetworkSource: {
              allowedIpCidrRanges: ['0.0.0.0/0'],
            },
            allowAllServiceAgentAccess: true,
          },
        };
        const bucketToCreate = storage.bucket(generateName());
        const [bucket, apiResponse] = await bucketToCreate.create(metadata);
        
        assert.strictEqual(apiResponse.ipFilter?.mode, metadata.ipFilter?.mode);
        assert.deepStrictEqual(apiResponse.ipFilter?.publicNetworkSource?.allowedIpCidrRanges, metadata.ipFilter?.publicNetworkSource?.allowedIpCidrRanges);
        assert.strictEqual(apiResponse.ipFilter?.allowAllServiceAgentAccess, metadata.ipFilter?.allowAllServiceAgentAccess);
        
        await bucket.delete().catch(() => {});
      });

      it('should set ipFilter', async () => {
        const metadata: BucketMetadata = {
          ipFilter: {
            mode: 'Disabled',
            publicNetworkSource: {
              allowedIpCidrRanges: ['0.0.0.0/0', '::/0'],
            },
            allowAllServiceAgentAccess: false,
          },
        };
        const [meta] = await ipFilterBucket.setMetadata(metadata);
        assert.deepStrictEqual(meta.ipFilter, metadata.ipFilter);
      });

      it('should get ipFilter', async () => {
        const [meta] = await ipFilterBucket.getMetadata();
        assert.strictEqual(meta.ipFilter?.mode, 'Disabled');
        assert.deepStrictEqual(
          meta.ipFilter?.publicNetworkSource?.allowedIpCidrRanges,
          ['0.0.0.0/0', '::/0']
        );
      });

      it('should update ipFilter', async () => {
        const metadata: BucketMetadata = {
          ipFilter: {
            mode: 'Disabled',
            publicNetworkSource: {
              allowedIpCidrRanges: ['203.0.113.0/24'],
            },
            allowAllServiceAgentAccess: false,
          },
        };
        const [meta] = await ipFilterBucket.setMetadata(metadata);
        assert.deepStrictEqual(meta.ipFilter, metadata.ipFilter);
      });

      it('should clear allowedIpCidrRanges', async () => {
        const [getMeta] = await ipFilterBucket.getMetadata();
        assert.strictEqual(getMeta.ipFilter?.mode, 'Disabled');
        assert.deepStrictEqual(
          getMeta.ipFilter?.publicNetworkSource?.allowedIpCidrRanges,
          ['203.0.113.0/24']
        );

        const metadata: BucketMetadata = {
          ipFilter: {
            mode: 'Disabled',
            publicNetworkSource: {
              // The API omits the field when the array is cleared.
              allowedIpCidrRanges: [],
            },
            allowAllServiceAgentAccess: false,
          },
        };
        const [meta] = await ipFilterBucket.setMetadata(metadata);
        assert.strictEqual(meta.ipFilter?.mode, 'Disabled');
        assert.strictEqual(meta.ipFilter?.publicNetworkSource?.allowedIpCidrRanges, undefined);
        assert.strictEqual(meta.ipFilter?.allowAllServiceAgentAccess, false);
      });
    });

    it('should allow setting metadata on a bucket', async () => {
      const metadata = {
        website: {
          mainPageSuffix: 'http://fakeuri',
          notFoundPage: 'http://fakeuri/404.html',
        },
      };
      const [meta] = await bucket.setMetadata(metadata);
      assert.deepStrictEqual(meta.website, metadata.website);
    });

    it('should allow changing the storage class', async () => {
      const bucket = storage.bucket(generateName());
      await bucket.create();
      let [metadata] = await bucket.getMetadata();
      assert.strictEqual(metadata.storageClass, 'STANDARD');
      await bucket.setStorageClass('coldline');
      [metadata] = await bucket.getMetadata();
      assert.strictEqual(metadata.storageClass, 'COLDLINE');
    });

    it('should allow enabling & disabling autoclass', async () => {
      const [bucket] = await storage.createBucket(generateName(), {
        autoclass: {
          enabled: true,
          terminalStorageClass: 'ARCHIVE',
        },
      });
      let [metadata] = await bucket.getMetadata();
      const timestampEnabled = metadata!.autoclass!.toggleTime;
      assert.strictEqual(metadata!.autoclass!.enabled, true);
      assert.strictEqual(metadata!.autoclass?.terminalStorageClass, 'ARCHIVE');
      [metadata] = await bucket.setMetadata({
        autoclass: {
          enabled: false,
        },
      });
      const timestampDisabled = metadata!.autoclass!.toggleTime;
      assert.strictEqual(metadata!.autoclass!.enabled, false);
      assert.strictEqual(timestampDisabled! > timestampEnabled!, true);
    });

    describe('locationType', () => {
      const types = ['multi-region', 'region', 'dual-region'];

      beforeEach(() => {
        bucket.metadata = {};
      });

      it('should be available from getting a bucket', async () => {
        const [metadata] = await bucket.getMetadata();
        assert(types.includes(metadata.locationType!));
      });

      it('should be available from creating a bucket', async () => {
        const [bucket] = await storage.createBucket(generateName());
        assert(types.includes(bucket.metadata.locationType!));
        return bucket.delete();
      });

      it('should be available from listing buckets', async () => {
        const [buckets] = await storage.getBuckets();

        assert(buckets.length > 0);

        const myBucket = buckets.find(b => b.name === bucket.name); 

        assert(myBucket);
        assert(types.includes(myBucket.metadata?.locationType!));
      });

      it('should be available from setting retention policy', async () => {
        await bucket.setRetentionPeriod(RETENTION_DURATION_SECONDS);
        assert(types.includes(bucket.metadata.locationType!));
        await bucket.removeRetentionPeriod();
      });

      it('should be available from updating a bucket', async () => {
        await bucket.setMetadata({labels: {a: 'b'}});
        assert(types.includes(bucket.metadata.locationType!));
      });
    });

    describe('labels', () => {
      const LABELS = {
        label: 'labelvalue', // no caps or spaces allowed (?)
        labeltwo: 'labelvaluetwo',
      };

      beforeEach(async () => {
        const [metadata] = await bucket.getMetadata();
        const labels: {[index: string]: string | null} = {};
        if (metadata.labels) {
          for (const curLabel of Object.keys(metadata.labels)) {
            labels[curLabel] = null;
          }
          await bucket.setMetadata({labels});
        }
      });

      it('should set labels', async () => {
        await bucket.setMetadata({labels: LABELS});
        const [metadata] = await bucket.getMetadata();
        assert.deepStrictEqual(metadata.labels, LABELS);
      });

      it('should update labels', async () => {
        const newLabels = {
          siblinglabel: 'labelvalue',
        };
        await bucket.setMetadata({labels: LABELS});
        await bucket.setMetadata({labels: newLabels});
        const [metadata] = await bucket.getMetadata();
        assert.deepStrictEqual(
          metadata.labels,
          Object.assign({}, LABELS, newLabels),
        );
      });

      it('should delete a single label', async () => {
        if (Object.keys(LABELS).length <= 1) {
          throw new Error('Maintainer Error: `LABELS` needs 2 labels.');
        }

        const labelKeyToDelete = Object.keys(LABELS)[0];
        await bucket.setMetadata({labels: LABELS});
        const labelsToDelete = {
          [labelKeyToDelete]: null,
        };
        await bucket.setMetadata({labels: labelsToDelete});
        const [metadata] = await bucket.getMetadata();
        const expectedLabels = Object.assign({}, LABELS);
        delete (expectedLabels as {[index: string]: {}})[labelKeyToDelete];

        assert.deepStrictEqual(metadata.labels, expectedLabels);
      });

      it('should delete all labels', async () => {
        let [metadata] = await bucket.getMetadata();
        if (metadata.labels) {
          const labels: {[index: string]: string | null} = {};
          for (const curLabel of Object.keys(metadata.labels)) {
            labels[curLabel] = null;
          }
          await bucket.setMetadata({labels});
        }
        [metadata] = await bucket.getMetadata();
        assert.deepStrictEqual(metadata.labels, undefined);
      });
    });
  });

  describe('bucket object lifecycle management', () => {
    it('should add a rule', async () => {
      await bucket.addLifecycleRule({
        action: {
          type: 'Delete',
        },
        condition: {
          age: 30,
          isLive: true,
        },
      });

      const rules = [].slice.call(bucket.metadata?.lifecycle?.rule);
      assert.deepStrictEqual(rules.pop(), {
        action: {
          type: 'Delete',
        },
        condition: {
          age: 30,
          isLive: true,
        },
      });
    });

    it('should append a new rule', async () => {
      const numExistingRules =
        (bucket.metadata?.lifecycle &&
          bucket.metadata?.lifecycle?.rule?.length) ||
        0;

      await bucket.addLifecycleRule({
        action: {
          type: 'Delete',
        },
        condition: {
          age: 30,
          isLive: true,
        },
      });
      await bucket.addLifecycleRule({
        action: {
          type: 'SetStorageClass',
          storageClass: 'coldline',
        },
        condition: {
          age: 60,
          isLive: true,
        },
      });
      await bucket.getMetadata();
      assert.strictEqual(
        bucket.metadata?.lifecycle?.rule?.length,
        numExistingRules + 2,
      );
    });

    it('should add a prefix rule', async () => {
      await bucket.addLifecycleRule({
        action: {
          type: 'Delete',
        },
        condition: {
          matchesPrefix: [TESTS_PREFIX],
        },
      });

      assert(
        bucket.metadata?.lifecycle?.rule?.some(
          (rule: LifecycleRule) =>
            typeof rule.action === 'object' &&
            rule.action.type === 'Delete' &&
            typeof rule.condition.matchesPrefix === 'object' &&
            (rule.condition.matchesPrefix as string[]).length === 1 &&
            Array.isArray(rule.condition.matchesPrefix),
        ),
      );
    });

    it('should add a suffix rule', async () => {
      await bucket.addLifecycleRule({
        action: {
          type: 'Delete',
        },
        condition: {
          matchesSuffix: [TESTS_PREFIX, 'test_suffix'],
        },
      });

      assert(
        bucket.metadata?.lifecycle?.rule?.some(
          (rule: LifecycleRule) =>
            typeof rule.action === 'object' &&
            rule.action.type === 'Delete' &&
            Array.isArray(rule.condition.matchesSuffix),
        ),
      );
    });

    it('should convert a rule with createdBefore to a date in string', async () => {
      await bucket.addLifecycleRule({
        action: {
          type: 'Delete',
        },
        condition: {
          createdBefore: new Date('2018'),
        },
      });
      const rules = [].slice.call(bucket.metadata?.lifecycle?.rule);
      assert.deepStrictEqual(rules.pop(), {
        action: {
          type: 'Delete',
        },
        condition: {
          createdBefore: '2018-01-01',
        },
      });
    });

    it('should add a noncurrent time rule', async () => {
      const NONCURRENT_TIME_BEFORE = '2020-01-01';

      await bucket.addLifecycleRule({
        action: {
          type: 'Delete',
        },
        condition: {
          noncurrentTimeBefore: new Date(NONCURRENT_TIME_BEFORE),
          daysSinceNoncurrentTime: 100,
        },
      });

      assert(
        bucket.metadata?.lifecycle?.rule?.some(
          (rule: LifecycleRule) =>
            typeof rule.action === 'object' &&
            rule.action.type === 'Delete' &&
            rule.condition.noncurrentTimeBefore === NONCURRENT_TIME_BEFORE &&
            rule.condition.daysSinceNoncurrentTime === 100,
        ),
      );
    });

    it('should add a custom time rule', async () => {
      const CUSTOM_TIME_BEFORE = '2020-01-01';

      await bucket.addLifecycleRule({
        action: {
          type: 'Delete',
        },
        condition: {
          customTimeBefore: new Date(CUSTOM_TIME_BEFORE),
          daysSinceCustomTime: 100,
        },
      });

      assert(
        bucket.metadata?.lifecycle?.rule?.some(
          (rule: LifecycleRule) =>
            typeof rule.action === 'object' &&
            rule.action.type === 'Delete' &&
            rule.condition.customTimeBefore === CUSTOM_TIME_BEFORE &&
            rule.condition.daysSinceCustomTime === 100,
        ),
      );
    });

    it('should remove all existing rules', async () => {
      await bucket.setMetadata({
        lifecycle: null,
      });

      assert.strictEqual(bucket.metadata?.lifecycle, undefined);
    });
  });

  describe('cors configuration', () => {
    const corsEntry = [
      {
        maxAgeSeconds: 1600,
      },
      {
        maxAgeSeconds: 3600,
        method: ['GET', 'POST'],
        origin: ['*'],
        responseHeader: ['Content-Type', 'Access-Control-Allow-Origin'],
      },
    ];

    describe('bucket', () => {
      it('should create a bucket with a CORS configuration when passed in', async () => {
        const bucket = storage.bucket(generateName());
        await storage.createBucket(bucket.name, {
          cors: corsEntry,
        });

        await bucket.getMetadata();
        assert.deepStrictEqual(bucket.metadata.cors, corsEntry);
      });

      it('should set a CORS configuration', async () => {
        const bucket = storage.bucket(generateName());
        await bucket.create();
        await bucket.setCorsConfiguration(corsEntry);
        await bucket.getMetadata();
        assert.deepStrictEqual(bucket.metadata.cors, corsEntry);
      });

      it('should remove a CORS configuration', async () => {
        const bucket = storage.bucket(generateName());
        await bucket.create();
        await bucket.setCorsConfiguration(corsEntry);
        await bucket.getMetadata();
        assert.deepStrictEqual(bucket.metadata.cors, corsEntry);

        // And now test the removing
        await bucket.setCorsConfiguration([]);
        assert.ok(!bucket.metadata.cors);
      });
    });
  });

  describe('bucket versioning', () => {
    describe('bucket', () => {
      it('should create a bucket with versioning enabled', async () => {
        const bucket = storage.bucket(generateName());
        await storage.createBucket(bucket.name, {
          versioning: {
            enabled: true,
          },
        });
        await bucket.getMetadata();
        assert.strictEqual(bucket.metadata!.versioning!.enabled, true);
      });

      it('should by default create a bucket without versioning set', async () => {
        const bucket = storage.bucket(generateName());
        await storage.createBucket(bucket.name);
        await bucket.getMetadata();
        assert.strictEqual(bucket.metadata.versioning, undefined);
      });
    });
  });

  describe('bucket hierarchical namespace', async () => {
    let bucket: Bucket;

    beforeEach(() => {
      bucket = storage.bucket(generateName());
    });

    afterEach(async () => {
      try {
        await bucket.delete();
      } catch {
        //Ignore errors
      }
    });

    it('should create a bucket without hierarchical namespace enabled (implicit)', async () => {
      await storage.createBucket(bucket.name);
      const [metadata] = await bucket.getMetadata();
      assert(
        [undefined, false].includes(metadata?.hierarchicalNamespace?.enabled),
      );
    });

    it('should create a bucket without hierarchical namespace enabled (explicit)', async () => {
      await storage.createBucket(bucket.name, {
        hierarchicalNamespace: {enabled: false},
      });
      const [metadata] = await bucket.getMetadata();
      assert(
        [undefined, false].includes(metadata?.hierarchicalNamespace?.enabled),
      );
    });

    it('should create a bucket with hierarchical namespace enabled', async () => {
      await storage.createBucket(bucket.name, {
        hierarchicalNamespace: {enabled: true},
        iamConfiguration: {
          uniformBucketLevelAccess: {
            enabled: true,
          },
        },
      });
      const [metadata] = await bucket.getMetadata();
      assert(metadata.hierarchicalNamespace);
      assert.strictEqual(metadata.hierarchicalNamespace.enabled, true);
    });
  });

  describe('bucket retention policies', () => {
    describe('bucket', () => {
      it('should create a bucket with a retention policy', async () => {
        const bucket = storage.bucket(generateName());
        await storage.createBucket(bucket.name, {
          retentionPolicy: {
            retentionPeriod: RETENTION_DURATION_SECONDS,
          },
        });
        await bucket.getMetadata();
        assert.strictEqual(
          bucket.metadata!.retentionPolicy!.retentionPeriod,
          `${RETENTION_DURATION_SECONDS}`,
        );
      });

      it('should set a retention policy', async () => {
        const bucket = storage.bucket(generateName());
        await bucket.create();
        await bucket.setRetentionPeriod(RETENTION_DURATION_SECONDS);
        await bucket.getMetadata();
        assert.strictEqual(
          bucket.metadata!.retentionPolicy!.retentionPeriod,
          `${RETENTION_DURATION_SECONDS}`,
        );
      });

      it('should lock the retention period', async () => {
        const bucket = storage.bucket(generateName());
        await bucket.create();
        await bucket.setRetentionPeriod(RETENTION_DURATION_SECONDS);
        await bucket.getMetadata();

        await bucket.lock(bucket.metadata!.metageneration!.toString());
        await assert.rejects(
          bucket.setRetentionPeriod(RETENTION_DURATION_SECONDS / 2),
          (err: GaxiosError) => {
            return err.status === 403;
          },
        );
      });

      it('should remove a retention period', async () => {
        const bucket = storage.bucket(generateName());
        await bucket.create();
        await bucket.setRetentionPeriod(RETENTION_DURATION_SECONDS);
        await bucket.getMetadata();
        assert.strictEqual(
          bucket.metadata!.retentionPolicy!.retentionPeriod,
          `${RETENTION_DURATION_SECONDS}`,
        );

        await bucket.removeRetentionPeriod();
        await bucket.getMetadata();
        assert.strictEqual(bucket.metadata.retentionPolicy, undefined);
      });
    });

    describe('file', () => {
      const BUCKET = storage.bucket(generateName());
      const FILE = BUCKET.file(generateName());

      const BUCKET_RETENTION_PERIOD = 1;
      before(async () => {
        await BUCKET.create({
          retentionPolicy: {
            retentionPeriod: BUCKET_RETENTION_PERIOD,
          },
        });
        await FILE.save('data');
      });

      afterEach(() => {
        return FILE.setMetadata({temporaryHold: null, eventBasedHold: null});
      });

      after(done => {
        setTimeout(() => FILE.delete(done), BUCKET_RETENTION_PERIOD * 1000);
      });

      it('should set and release an event-based hold', async () => {
        await FILE.setMetadata({eventBasedHold: true});
        assert.strictEqual(FILE.metadata.eventBasedHold, true);
        await FILE.setMetadata({eventBasedHold: false});
        assert.strictEqual(FILE.metadata.eventBasedHold, false);
      });

      it('should set and release a temporary hold', async () => {
        await FILE.setMetadata({temporaryHold: true});
        assert.strictEqual(FILE.metadata.temporaryHold, true);
        await FILE.setMetadata({temporaryHold: false});
        assert.strictEqual(FILE.metadata.temporaryHold, false);
      });

      it('should get an expiration date', async () => {
        const [expirationDate] = await FILE.getExpirationDate();
        assert(expirationDate instanceof Date);
      });
    });

    describe('operations on held objects', () => {
      const BUCKET = storage.bucket(generateName());
      const FILES: File[] = [];

      const RETENTION_PERIOD_SECONDS = 5; // Each test has this much time!

      async function createFile(): Promise<File> {
        const file = BUCKET.file(generateName());
        await file.save('data');
        FILES.push(file);
        return file;
      }

      before(async () => {
        await BUCKET.create({
          retentionPolicy: {
            retentionPeriod: RETENTION_PERIOD_SECONDS,
          },
        });
      });

      after(async () => {
        await new Promise(resolve =>
          setTimeout(resolve, RETENTION_PERIOD_SECONDS * 1000),
        );
        await Promise.all(
          FILES.map(async file => {
            return file.delete();
          }),
        );
      });

      it('should block an overwrite request', async () => {
        const file = await createFile();
        await assert.rejects(file.save('new data'), (err: GaxiosError) => {
          assert.strictEqual(err.code, 403);
          return true;
        });
      });

      it('should block a delete request', async () => {
        const file = await createFile();
        await assert.rejects(file.delete(), (err: GaxiosError) => {
          assert.strictEqual(err.code, 403);
          return true;
        });
      });
    });
  });

  describe('bucket logging', () => {
    const PREFIX = 'sys-test';

    it('should enable logging on current bucket by default', async () => {
      const [metadata] = await bucket.enableLogging({prefix: PREFIX});
      assert.deepStrictEqual(metadata.logging, {
        logBucket: bucket.id,
        logObjectPrefix: PREFIX,
      });
    });

    it('should enable logging on another bucket', async () => {
      const bucketForLogging = storage.bucket(generateName());
      await bucketForLogging.create();

      // Eventual Consistency: Wait for the bucket to be visible globally
      // before the logging service attempts to use it.
      await new Promise(resolve => setTimeout(resolve, 5000));

      const [metadata] = await bucket.enableLogging({
        bucket: bucketForLogging,
        prefix: PREFIX,
      });
      assert.deepStrictEqual(metadata.logging, {
        logBucket: bucketForLogging.id,
        logObjectPrefix: PREFIX,
      });
    });
  });

  describe.skip('object retention lock', () => {
    // Test skipped due to kokoro to GCB migration.
    const fileName = generateName();
    let objectRetentionBucket: Bucket;

    before(async () => {
      objectRetentionBucket = storage.bucket(generateName());
    });

    after(async () => {
      await objectRetentionBucket.deleteFiles({force: true});
      await objectRetentionBucket.delete();
    });

    it.skip('should create a bucket with object retention enabled', async () => {
      // Test skipped due to kokoro to GCB migration.
      const result = await objectRetentionBucket.create({
        enableObjectRetention: true,
      });

      assert.deepStrictEqual(result[0].metadata.objectRetention, {
        mode: 'Enabled',
      });
    });

    it.skip('should create a file with object retention enabled', async () => {
      // Test skipped due to kokoro to GCB migration.
      const time = new Date();
      time.setMinutes(time.getMinutes() + 1);
      const retention = {
        mode: 'Unlocked',
        retainUntilTime: time.toISOString(),
      };
      const file = new File(objectRetentionBucket, fileName);
      await objectRetentionBucket.upload(FILES.big.path, {
        metadata: {
          retention,
        },
        destination: fileName,
      });
      const [metadata] = await file.getMetadata();
      assert.deepStrictEqual(metadata.retention, retention);
    });

    it.skip('should disable object retention on the file', async () => {
      // Test skipped due to kokoro to GCB migration.
      const file = new File(objectRetentionBucket, fileName);
      const [metadata] = await file.setMetadata(
        {retention: null},
        {overrideUnlockedRetention: true},
      );
      assert.strictEqual(metadata.retention, undefined);
    });
  });

  describe.skip('requester pays', () => {
    // Test skipped due to kokoro to GCB migration.
    const HAS_2ND_PROJECT =
      process.env.GCN_STORAGE_2ND_PROJECT_ID !== undefined;
    let bucket: Bucket;

    before(async () => {
      bucket = storage.bucket(generateName());

      await bucket.create({
        requesterPays: true,
      });
    });

    after(async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await bucket.delete({userProject: process.env.PROJECT_ID} as any);
    });

    it('should have enabled requesterPays functionality', async () => {
      const [metadata] = await bucket.getMetadata({
        userProject: process.env.PROJECT_ID,
      });
      assert.strictEqual(metadata.billing!.requesterPays, true);
    });

    // These tests will verify that the requesterPays functionality works from
    // the perspective of another project.
    (HAS_2ND_PROJECT ? describe : describe.skip)('existing bucket', () => {
      const storageNonAllowList = new Storage({
        projectId: process.env.GCN_STORAGE_2ND_PROJECT_ID,
        keyFilename: process.env.GCN_STORAGE_2ND_PROJECT_KEY,
        retryOptions: {
          idempotencyStrategy: IdempotencyStrategy.RetryAlways,
          retryDelayMultiplier: 3,
        },
      });
      // the source bucket, which will have requesterPays enabled.
      let bucket: Bucket;
      // the bucket object from the requesting user.
      let bucketNonAllowList: Bucket;

      async function isRequesterPaysEnabled(): Promise<boolean> {
        const [metadata] = await bucket.getMetadata();
        const billing = metadata.billing || {};
        return !!billing && billing.requesterPays === true;
      }

      before(async () => {
        bucket = storage.bucket(generateName());
        bucketNonAllowList = storageNonAllowList.bucket(bucket.name);
        await bucket.create();
      });

      it('should enable requesterPays', async () => {
        let isEnabled = await isRequesterPaysEnabled();
        assert.strictEqual(isEnabled, false);
        await bucket.enableRequesterPays();
        isEnabled = await isRequesterPaysEnabled();
        assert.strictEqual(isEnabled, true);
      });

      it('should disable requesterPays', async () => {
        await bucket.enableRequesterPays();
        let isEnabled = await isRequesterPaysEnabled();
        assert.strictEqual(isEnabled, true);
        await bucket.disableRequesterPays();
        isEnabled = await isRequesterPaysEnabled();
        assert.strictEqual(isEnabled, false);
      });

      describe('methods that accept userProject', () => {
        let file: File;
        let notification: Notification;
        let topicName: string;

        const USER_PROJECT_OPTIONS = {
          userProject: process.env.GCN_STORAGE_2ND_PROJECT_ID,
        };

        // This acts as a test for the following methods:
        //
        // - file.save()
        //   -> file.createWriteStream()
        before(async () => {
          file = bucketNonAllowList.file(generateName());

          await bucket.enableRequesterPays();
          const data = await bucket.iam.getPolicy();
          const policy = data[0];
          // Allow an absolute or relative path (from project root)
          // for the key file.
          let key2 = process.env.GCN_STORAGE_2ND_PROJECT_KEY;
          if (key2 && key2.charAt(0) === '.') {
            key2 = `${getDirName()}/../../../${key2}`;
          }
          // Get the service account for the "second" account (the
          // one that will read the requester pays file).
          const clientEmail = JSON.parse(
            fs.readFileSync(key2!, 'utf-8'),
          ).client_email;
          policy.bindings.push({
            role: 'roles/storage.admin',
            members: [`serviceAccount:${clientEmail}`],
          });
          await bucket.iam.setPolicy(policy);
          await file.save('abc', USER_PROJECT_OPTIONS);
          const data_2 = await topic.getMetadata();
          topicName = data_2[0].name!;
        });

        // This acts as a test for the following methods:
        //
        //  - bucket.delete({ userProject: ... })
        //    -> bucket.deleteFiles({ userProject: ... })
        //       -> bucket.getFiles({ userProject: ... })
        //          -> file.delete({ userProject: ... })
        after(done => {
          deleteBucket(bucketNonAllowList, USER_PROJECT_OPTIONS, done);
        });

        beforeEach(() => {
          bucketNonAllowList = storageNonAllowList.bucket(bucket.name);
          file = bucketNonAllowList.file(file.name);
        });

        /**
         * A type for requester pays functions. The `options` parameter
         *
         * Using `typeof USER_PROJECT_OPTIONS` ensures the function should
         * support requester pays options, otherwise will fail early at build-
         * time rather than runtime.
         */
        type requesterPaysFunction<
          T = {} | typeof USER_PROJECT_OPTIONS,
          R = {} | void,
        > = (options?: T) => Promise<R>;

        /**
         * Accepts a function and runs 2 tests - a test where the requester pays
         * option is absent and another where it is present:
         * - The missing requester pays test will assert the expected error
         * - The added request pays test will return the function's result
         *
         * @param testFunction The function/method to test.
         * @returns The result of the successful request pays operation.
         */
        async function requesterPaysDoubleTest<F extends requesterPaysFunction>(
          testFunction: F,
        ): Promise<ReturnType<F>> {
          const failureMessage =
            'Bucket is a requester pays bucket but no user project provided.';

          await assert.rejects(testFunction(), err => {
            assert(
              (err as Error).message.includes(failureMessage),
              `Expected '${
                (err as Error).message
              }' to include '${failureMessage}'`,
            );
            return true;
          });

          // Validate the desired functionality
          const results = await testFunction(USER_PROJECT_OPTIONS);
          return results as ReturnType<F>;
        }

        it('bucket#combine', async () => {
          const files = [
            {file: bucketNonAllowList.file('file-one.txt'), contents: '123'},
            {file: bucketNonAllowList.file('file-two.txt'), contents: '456'},
          ];

          await Promise.all(files.map(file => createFileAsync(file)));

          const sourceFiles = files.map(x => x.file);
          const destinationFile = bucketNonAllowList.file('file-one-n-two.txt');
          await bucketNonAllowList.combine(
            sourceFiles,
            destinationFile,
            USER_PROJECT_OPTIONS,
          );

          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          function createFileAsync(fileObject: any) {
            return fileObject.file.save(
              fileObject.contents,
              USER_PROJECT_OPTIONS,
            );
          }
        });

        it('bucket#createNotification', async () => {
          const [notif] = await requesterPaysDoubleTest(async options => {
            return bucketNonAllowList.createNotification(topicName, options);
          });

          notification = notif;
        });

        it('bucket#exists', async () => {
          await requesterPaysDoubleTest(async options => {
            return bucketNonAllowList.exists(options);
          });
        });

        it('bucket#get', async () => {
          await requesterPaysDoubleTest(async options => {
            return bucketNonAllowList.get(options);
          });
        });

        it('bucket#getMetadata', async () => {
          await requesterPaysDoubleTest(async options => {
            return bucketNonAllowList.getMetadata(options);
          });
        });

        it('bucket#getNotifications', async () => {
          await requesterPaysDoubleTest(async options => {
            return bucketNonAllowList.getNotifications(options);
          });
        });

        it('bucket#makePrivate', async () => {
          await requesterPaysDoubleTest(async options => {
            return bucketNonAllowList.makePrivate(options);
          });
        });

        it('bucket#setMetadata', async () => {
          await requesterPaysDoubleTest(async options => {
            return bucketNonAllowList.setMetadata({newMetadata: true}, options);
          });
        });

        it('bucket#setStorageClass', async () => {
          await requesterPaysDoubleTest(async options => {
            return bucketNonAllowList.setStorageClass(
              'multi-regional',
              options,
            );
          });
        });

        it('bucket#upload', async () => {
          await requesterPaysDoubleTest(async options => {
            return bucketNonAllowList.upload(FILES.big.path, options);
          });
        });

        it('file#copy', async () => {
          await requesterPaysDoubleTest(async options => {
            return file.copy('new-file.txt', options);
          });
        });

        it('file#createReadStream', async () => {
          await requesterPaysDoubleTest(async options => {
            await new Promise((resolve, reject) => {
              return file
                .createReadStream(options)
                .on('error', reject)
                .on('end', resolve)
                .on('data', () => {});
            });
          });
        });

        it('file#createResumableUpload', async () => {
          await requesterPaysDoubleTest(async options => {
            const [uri] = await file.createResumableUpload(options);

            await new Promise((resolve, reject) => {
              return file
                .createWriteStream({uri})
                .on('error', reject)
                .on('finish', resolve)
                .end('Test data');
            });
          });
        });

        it('file#download', async () => {
          await requesterPaysDoubleTest(async options => {
            return file.download(options);
          });
        });

        it('file#exists', async () => {
          await requesterPaysDoubleTest(async options => {
            return file.exists(options);
          });
        });

        it('file#get', async () => {
          await requesterPaysDoubleTest(async options => {
            return file.get(options);
          });
        });

        it('file#getMetadata', async () => {
          await requesterPaysDoubleTest(async options => {
            return file.getMetadata(options);
          });
        });

        it('file#makePrivate', async () => {
          await requesterPaysDoubleTest(async options => {
            return file.makePrivate(options);
          });
        });

        it('file#move', async () => {
          await requesterPaysDoubleTest(async options => {
            const newFile = bucketNonAllowList.file(generateName());

            await file.move(newFile, options);

            // Re-create the file. The tests need it.
            await file.save('newcontent', options);
          });
        });

        it('file#rename', async () => {
          await requesterPaysDoubleTest(async options => {
            const newFile = bucketNonAllowList.file(generateName());

            await file.rename(newFile, options);

            // Re-create the file. The tests need it.
            await file.save('newcontent', options);
          });
        });

        it('file#setMetadata', async () => {
          await requesterPaysDoubleTest(async options => {
            return file.setMetadata({newMetadata: true}, options);
          });
        });

        it('file#setStorageClass', async () => {
          await requesterPaysDoubleTest(async options => {
            return file.setStorageClass('multi-regional', options);
          });
        });

        it('acl#add', async () => {
          await requesterPaysDoubleTest(async options => {
            return bucketNonAllowList.acl.add({
              entity: USER_ACCOUNT,
              role: storage.acl.OWNER_ROLE,
              ...options,
            });
          });
        });

        it('acl#update', async () => {
          await requesterPaysDoubleTest(async options => {
            return bucketNonAllowList.acl.update({
              entity: USER_ACCOUNT,
              role: storage.acl.WRITER_ROLE,
              ...options,
            });
          });
        });

        it('acl#get', async () => {
          await requesterPaysDoubleTest(async options => {
            return bucketNonAllowList.acl.get({
              entity: USER_ACCOUNT,
              ...options,
            });
          });
        });

        it('acl#delete', async () => {
          await requesterPaysDoubleTest(async options => {
            return bucketNonAllowList.acl.delete({
              entity: USER_ACCOUNT,
              ...options,
            });
          });
        });

        it('iam#getPolicy', async () => {
          await requesterPaysDoubleTest(async options => {
            return bucketNonAllowList.iam.getPolicy(options);
          });
        });

        /**
         * TODO: Re-enable once the test environment allows public IAM roles.
         * Currently disabled to avoid 403 errors when adding 'allUsers' or
         * 'allAuthenticatedUsers' permissions.
         */
        it.skip('iam#setPolicy', async () => {
          await requesterPaysDoubleTest(async options => {
            const [policy] = await bucket.iam.getPolicy();

            policy.bindings.push({
              role: 'roles/storage.objectViewer',
              members: ['allUsers'],
            });

            return bucketNonAllowList.iam.setPolicy(policy, options);
          });
        });

        it('iam#testPermissions', async () => {
          await requesterPaysDoubleTest(async options => {
            const tests = ['storage.buckets.delete'];

            return bucketNonAllowList.iam.testPermissions(tests, options);
          });
        });

        it('notification#get', async () => {
          await requesterPaysDoubleTest(async options => {
            return notification.get(options);
          });
        });

        it('notification#getMetadata', async () => {
          await requesterPaysDoubleTest(async options => {
            return notification.getMetadata(options);
          });
        });

        it('notification#delete', async () => {
          await requesterPaysDoubleTest(async options => {
            return notification.delete(options);
          });
        });
      });
    });
  });

  describe('write, read, and remove files', () => {
    const FILE_DOWNLOAD_START_BYTE = 0;
    const FILE_DOWNLOAD_END_BYTE = 20;

    before(async () => {
      function setHash(filesKey: string) {
        const file = FILES[filesKey];
        const hash = crypto.createHash('md5');

        return new Promise<void>(resolve =>
          fs
            .createReadStream(file.path)
            .on('data', hash.update.bind(hash))
            .on('end', () => {
              file.hash = hash.digest('base64');
              resolve();
            }),
        );
      }
      await Promise.all(Object.keys(FILES).map(key => setHash(key)));
    });

    it('should read/write from/to a file in a directory', done => {
      const file = bucket.file('directory/file');
      const contents = 'test';

      const writeStream = file.createWriteStream({resumable: false});
      writeStream.write(contents);
      writeStream.end();

      writeStream.on('error', done);
      writeStream.on('finish', () => {
        let data = Buffer.from('', 'utf8');

        file
          .createReadStream()
          .on('error', done)
          .on('data', (chunk: Buffer) => {
            data = Buffer.concat([data, chunk]);
          })
          .on('end', () => {
            assert.strictEqual(data.toString(), contents);
            done();
          });
      });
    });

    it('should not push data when a file cannot be read', done => {
      const file = bucket.file('non-existing-file');
      let dataEmitted = false;

      file
        .createReadStream()
        .on('data', () => {
          dataEmitted = true;
        })
        .on('error', err => {
          assert.strictEqual(dataEmitted, false);
          assert.strictEqual((err as GaxiosError).code, 404);
          done();
        });
    });

    it('should throw original error message on non JSON response on large metadata', async () => {
      const largeCustomMeta = (size: number) => {
        let str = '';
        for (let i = 0; i < size; i++) {
          str += 'a';
        }
        return str;
      };

      const file = bucket.file('large-metadata-error-test');
      await assert.rejects(
        file.save('test', {
          resumable: false,
          metadata: {
            metadata: {
              custom: largeCustomMeta(2.1e6),
            },
          },
        }),
        /Metadata part is too large/,
      );
    });

    it('should read a byte range from a file', done => {
      bucket.upload(FILES.big.path, (err: Error | null, file?: File | null) => {
        assert.ifError(err);

        const fileSize = parseInt(file!.metadata.size!.toString());
        const byteRange = {
          start: Math.floor((fileSize * 1) / 3),
          end: Math.floor((fileSize * 2) / 3),
        };
        const expectedContentSize = byteRange.start + 1;

        let sizeStreamed = 0;
        file!
          .createReadStream(byteRange)
          .on('data', chunk => {
            sizeStreamed += chunk.length;
          })
          .on('error', done)
          .on('end', () => {
            assert.strictEqual(sizeStreamed, expectedContentSize);
            file!.delete(done);
          });
      });
    });

    it('should support readable[Symbol.asyncIterator]()', async () => {
      const fileContents = fs.readFileSync(FILES.big.path);

      const [file] = await bucket.upload(FILES.big.path);
      const stream = file.createReadStream();
      const chunks: Buffer[] = [];
      for await (const chunk of stream) {
        chunks.push(chunk);
      }
      const remoteContents = Buffer.concat(chunks).toString();
      assert.strictEqual(String(fileContents), String(remoteContents));
    });

    it('should download a file to memory', async () => {
      const fileContents = fs.readFileSync(FILES.big.path);
      const [file] = await bucket.upload(FILES.big.path);
      const [remoteContents] = await file.download();
      assert.strictEqual(String(fileContents), String(remoteContents));
    });

    it('should download an entire file if range `start:0` is provided', async () => {
      const fileContents = fs.readFileSync(FILES.big.path);
      const [file] = await bucket.upload(FILES.big.path);
      const [result] = await file.download({start: 0});

      assert.strictEqual(result.toString(), fileContents.toString());
    });

    it('should download an empty file', async () => {
      const fileContents = fs.readFileSync(FILES.empty.path);
      const [file] = await bucket.upload(FILES.empty.path);
      const [remoteContents] = await file.download();
      assert.strictEqual(String(fileContents), String(remoteContents));
    });

    it('should download the specified bytes of a file', async () => {
      const fileContents = fs.readFileSync(FILES.big.path);
      const [file] = await bucket.upload(FILES.big.path);
      const [remoteContents] = await file!.download({
        start: FILE_DOWNLOAD_START_BYTE,
        end: FILE_DOWNLOAD_END_BYTE,
      });
      assert.strictEqual(
        String(fileContents).slice(0, 20),
        String(remoteContents),
      );
    });

    it('should handle non-network errors', async () => {
      const file = bucket.file('hi.jpg');
      await assert.rejects(file.download(), (err: GaxiosError) => {
        assert.strictEqual((err as GaxiosError).code, 404);
        return true;
      });
    });

    it('should gzip a file on the fly and download it', async () => {
      const options = {
        gzip: true,
      };
      const expectedContents = fs.readFileSync(FILES.html.path, 'utf-8');
      const [file] = await bucket.upload(FILES.html.path, options);
      const [contents] = await file.download();
      assert.strictEqual(contents.toString(), expectedContents);
      await file.delete();
    });

    it('should upload a gzipped file and download it', async () => {
      const options = {
        metadata: {
          contentEncoding: 'gzip',
          contentType: 'text/html',
        },
      };

      const expectedContents = fs.readFileSync(FILES.html.path, 'utf-8');

      // Prepare temporary gzip file for upload
      tmp.setGracefulCleanup();
      const {name: tmpGzFilePath} = tmp.fileSync({postfix: '.gz'});
      fs.writeFileSync(tmpGzFilePath, gzipSync(expectedContents));

      const [file] = await bucket.upload(tmpGzFilePath, options);
      const [contents] = await file.download();
      assert.strictEqual(contents.toString(), expectedContents);
      await file.delete();
    });

    it('should skip validation if file is served decompressed', async () => {
      const filename = 'logo-gzipped.png';
      await bucket.upload(FILES.logo.path, {
        destination: filename,
        gzip: true,
      });

      const file = bucket.file(filename);

      const [contents] = await file.download();
      const expectedContents = fs.readFileSync(FILES.logo.path);
      assert.ok(expectedContents.equals(contents));
      await file.delete();
    });

    describe('simple write', () => {
      it('should save arbitrary data', async () => {
        const file = bucket.file('TestFile');
        const data = 'hello';
        await file!.save(data);
        const [contents] = await file!.download();
        assert.strictEqual(contents.toString(), data);
      });
    });

    describe('stream write', () => {
      it('should stream write, then remove file (3mb)', done => {
        const file = bucket.file('LargeFile');
        fs.createReadStream(FILES.big.path)
          .pipe(file!.createWriteStream({resumable: false}))
          .on('error', done)
          .on('finish', () => {
            assert.strictEqual(file.metadata.md5Hash, FILES.big.hash);
            file.delete(done);
          });
      });

      it('should write metadata', async () => {
        const options = {
          metadata: {contentType: 'image/png'},
          resumable: false,
        };
        const [file] = await bucket.upload(FILES.logo.path, options);
        const [metadata] = await file.getMetadata();
        assert.strictEqual(metadata.contentType, options.metadata.contentType);
        await file.delete();
      });

      it('should resume an upload after an interruption', done => {
        fs.stat(FILES.big.path, (err, metadata) => {
          assert.ifError(err);

          const file = bucket.file(generateName());
          const fileSize = metadata.size;
          upload({interrupt: true}, err => {
            assert.strictEqual(err!.message, 'Interrupted.');
            upload({interrupt: false}, err => {
              assert.ifError(err);
              assert.strictEqual(Number(file.metadata.size), fileSize);
              file.delete(done);
            });
          });

          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          function upload(opts: any, callback: ErrorCallbackFunction) {
            const ws = file.createWriteStream();
            let sizeStreamed = 0;

            const streamTransform = new Transform({
              transform(chunk, enc, next) {
                sizeStreamed += chunk.length;

                if (opts.interrupt && sizeStreamed >= fileSize / 2) {
                  // stop sending data half way through.
                  this.push(chunk);
                  this.destroy();
                  process.nextTick(() => {
                    ws.destroy(new Error('Interrupted.'));
                  });
                } else {
                  this.push(chunk);
                  next();
                }
              },
            });
            fs.createReadStream(FILES.big.path)
              .pipe(streamTransform)
              .pipe(ws)
              .on('error', callback)
              .on('finish', callback);
          }
        });
      });

      it('should write/read/remove from a buffer', done => {
        tmp.setGracefulCleanup();
        tmp.file((err, tmpFilePath) => {
          assert.ifError(err);

          const file = bucket.file('MyBuffer');
          const fileContent = 'Hello World';

          const writable = file.createWriteStream();

          writable.write(fileContent);
          writable.end();

          writable.on('finish', () => {
            file
              .createReadStream()
              .on('error', done)
              .pipe(fs.createWriteStream(tmpFilePath))
              .on('error', done)
              .on('finish', async () => {
                await file.delete((err: GaxiosError | null) => {
                  assert.ifError(err);

                  fs.readFile(tmpFilePath, (err, data) => {
                    assert.strictEqual(data.toString(), fileContent);
                    done();
                  });
                });
              });
          });
        });
      });
    });

    describe('customer-supplied encryption keys', () => {
      const encryptionKey = crypto.randomBytes(32);
      const fileName = `encrypted-file-${Date.now()}`;
      let file: File;
      let unencryptedFile: File;

      before(async () => {
        file = bucket.file(fileName, {
          encryptionKey,
        });
        unencryptedFile = bucket.file(file.name);
        await file.save('secret data', {resumable: false});
      });

      it('should not get the hashes from the unencrypted file', async () => {
        const [metadata] = await unencryptedFile.getMetadata();
        assert.strictEqual(metadata.crc32c, undefined);
      });

      it('should get the hashes from the encrypted file', async () => {
        const [metadata] = await file.getMetadata();
        assert.strictEqual(typeof metadata.crc32c, 'string');
        assert.notStrictEqual(metadata.crc32c, undefined);
      });

      it('should not download from the unencrypted file', async () => {
        await assert.rejects(unencryptedFile.download(), (err: GaxiosError) => {
          assert(
            err!.message.indexOf(
              [
                'The target object is encrypted by a',
                'customer-supplied encryption key.',
              ].join(' '),
            ) > -1,
          );
          return true;
        });
      });

      it('should download from the encrypted file', async () => {
        const [contents] = await file.download();
        assert.strictEqual(contents.toString(), 'secret data');
      });

      it('should rotate encryption keys', async () => {
        const newEncryptionKey = crypto.randomBytes(32);
        await file.rotateEncryptionKey(newEncryptionKey);
        file.setEncryptionKey(newEncryptionKey);
        const [contents] = await file.download();
        assert.strictEqual(contents.toString(), 'secret data');
      });

      it('should copy a CSEK-encrypted file to a standard non-CSEK destination when destination key is null', async () => {
        const srcFile = bucket.file('encrypted-source');
        srcFile.setEncryptionKey('a'.repeat(32));

        await srcFile.save('csek data', { resumable: false });

        const dstFile = bucket.file('non-csek-destination');
        dstFile.setEncryptionKey(null);

        await srcFile.copy(dstFile);

        const [metadata] = await dstFile.getMetadata();
        assert.strictEqual(metadata.customerEncryption, undefined);

        const [contents] = await dstFile.download();
        assert.strictEqual(contents.toString(), 'csek data');
      });
    });

    describe.skip('kms keys', () => {
      // Test skipped due to kokoro to GCB migration.
      const FILE_CONTENTS = 'secret data';

      const BUCKET_LOCATION = 'us';
      let PROJECT_ID: string;
      let SERVICE_ACCOUNT_EMAIL: string;

      const keyRingId = resolveKmsKeyRingId();
      let kmsConfig: KmsResourceConfig;

      const request: KmsRequestFn = <T = unknown>(opts: KmsRequestOptions) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const reqOpts: any = {
          method: opts.method,
          url: opts.uri,
        };

        if (opts.qs) {
          reqOpts.queryParameters = opts.qs;
        }

        if (opts.json) {
          reqOpts.body = JSON.stringify(opts.json);
          reqOpts.headers = {
            ...opts.headers,
            'Content-Type': 'application/json',
          };
        } else if (opts.headers) {
          reqOpts.headers = opts.headers;
        }
        return new Promise<T>((resolve, reject) => {
          // We use the storageTransport we've been fixing to ensure
          // headers and Node 18 compatibility are handled correctly.
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (storage as any).storageTransport.makeRequest(
            reqOpts,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (err: Error | null, body: any) => {
              if (err) reject(err);
              else resolve(body as T);
            },
          );
        });
      };

      let bucket: Bucket;
      let kmsKeyName: string;
      let rotatedKmsKeyName: string;
      let primaryKmsKeyVersionName: string;
      let primaryKmsKeyVersionId: string;

      function setProjectId(projectId: string) {
        PROJECT_ID = projectId;
        kmsConfig = {
          projectId: PROJECT_ID,
          location: BUCKET_LOCATION,
          keyRingId,
        };
        kmsKeyName = buildKmsKeyName(kmsConfig, KMS_PRIMARY_CRYPTO_KEY_ID);
        rotatedKmsKeyName = buildKmsKeyName(
          kmsConfig,
          KMS_ROTATED_CRYPTO_KEY_ID,
        );
      }

      before(async () => {
        bucket = storage.bucket(generateName());

        const projectId =
          await storage.storageTransport.authClient.getProjectId();
        storage.projectId ||= projectId;
        setProjectId(projectId);
        await bucket.create({location: BUCKET_LOCATION});

        await ensureKeyRing(request, kmsConfig);

        if (!SERVICE_ACCOUNT_EMAIL) {
          const [serviceAccount] = await storage.getServiceAccount();
          SERVICE_ACCOUNT_EMAIL = serviceAccount!.emailAddress!;
        }

        primaryKmsKeyVersionName = await ensureCryptoKey(
          request,
          kmsConfig,
          KMS_PRIMARY_CRYPTO_KEY_ID,
        );
        primaryKmsKeyVersionId = primaryKmsKeyVersionName.split('/').pop()!;
        await ensureCryptoKeyIamBinding(
          request,
          kmsConfig,
          KMS_PRIMARY_CRYPTO_KEY_ID,
          SERVICE_ACCOUNT_EMAIL,
        );

        await ensureCryptoKey(request, kmsConfig, KMS_ROTATED_CRYPTO_KEY_ID);
        await ensureCryptoKeyIamBinding(
          request,
          kmsConfig,
          KMS_ROTATED_CRYPTO_KEY_ID,
          SERVICE_ACCOUNT_EMAIL,
        );
      });

      describe('files', () => {
        let file: File;

        before(async () => {
          file = bucket.file('kms-encrypted-file', {kmsKeyName});
          await file.save(FILE_CONTENTS, {
            resumable: false,
            userProject: PROJECT_ID,
          });
        });

        it('should have set kmsKeyName on created file', async () => {
          const [metadata] = await file.getMetadata();

          // Strip the project ID, as it could be the placeholder locally, but
          // the real value upstream.
          const projectIdRegExp = /^.+\/locations/;
          const actualKmsKeyName = metadata!.kmsKeyName!.replace(
            projectIdRegExp,
            '',
          );
          const expectedKmsKeyName = primaryKmsKeyVersionName.replace(
            projectIdRegExp,
            '',
          );

          assert.strictEqual(actualKmsKeyName, expectedKmsKeyName);
        });

        it('should set kmsKeyName on resumable uploaded file', async () => {
          const file = bucket.file('resumable-file', {kmsKeyName});
          await file.save(FILE_CONTENTS, {resumable: true});
          const [metadata] = await file.getMetadata();

          // Strip the project ID, as it could be the placeholder locally,
          // but the real value upstream.
          const projectIdRegExp = /^.+\/locations/;
          const actualKmsKeyName = metadata!.kmsKeyName!.replace(
            projectIdRegExp,
            '',
          );
          const expectedKmsKeyName = primaryKmsKeyVersionName.replace(
            projectIdRegExp,
            '',
          );

          assert.strictEqual(actualKmsKeyName, expectedKmsKeyName);
        });

        it('should rotate encryption keys', async () => {
          await file.rotateEncryptionKey({kmsKeyName: rotatedKmsKeyName});
          const [contents] = await file.download();
          assert.strictEqual(contents.toString(), FILE_CONTENTS);
        });

        it('should convert CSEK to KMS key', async () => {
          const encryptionKey = crypto.randomBytes(32);
          const originalName = `csek-to-kms-${Date.now()}`;
          const csekFile = bucket.file(originalName, {encryptionKey});

          await csekFile.save(FILE_CONTENTS, {resumable: false});
          await csekFile.rotateEncryptionKey({kmsKeyName});
          const kmsFile = bucket.file(originalName);
          const [contents] = await kmsFile.download();
          assert.strictEqual(contents.toString(), FILE_CONTENTS);
          const [metadata] = await kmsFile.getMetadata();
          assert.ok(
            metadata.kmsKeyName && metadata.kmsKeyName.includes(kmsKeyName),
          );
          assert.strictEqual(metadata.customerEncryption, undefined);
        });
      });

      describe('buckets', () => {
        let bucket: Bucket;

        before(async () => {
          bucket = storage.bucket(generateName(), {kmsKeyName});
          await bucket.create({location: BUCKET_LOCATION});
        });

        beforeEach(async () => {
          await new Promise(res =>
            setTimeout(res, BUCKET_METADATA_UPDATE_WAIT_TIME),
          );
          await bucket.setMetadata({
            encryption: {
              defaultKmsKeyName: kmsKeyName,
            },
          });
        });

        afterEach(async () => {
          await new Promise(res =>
            setTimeout(res, BUCKET_METADATA_UPDATE_WAIT_TIME),
          );
          await bucket.setMetadata({
            encryption: null,
          });
        });

        it('should have set defaultKmsKeyName on created bucket', async () => {
          const [metadata] = await bucket.getMetadata();
          // Strip the project ID, as it could be the placeholder locally, but
          // the real value upstream.
          const projectIdRegExp = /^.+\/locations/;
          const actualKmsKeyName =
            metadata!.encryption!.defaultKmsKeyName!.replace(
              projectIdRegExp,
              '',
            );
          const expectedKmsKeyName = kmsKeyName.replace(projectIdRegExp, '');
          assert.strictEqual(actualKmsKeyName, expectedKmsKeyName);
        });

        it('should update the defaultKmsKeyName', async () => {
          await new Promise(res =>
            setTimeout(res, BUCKET_METADATA_UPDATE_WAIT_TIME),
          );
          await bucket.setMetadata({
            encryption: {
              defaultKmsKeyName: rotatedKmsKeyName,
            },
          });
        });

        it('should insert an object that inherits the kms key name', async () => {
          const file = bucket.file('kms-encrypted-file');
          const [metadata] = await bucket.getMetadata();
          await file.save(FILE_CONTENTS, {resumable: false});
          const [fileMetadata] = await file.getMetadata();

          assert.strictEqual(
            fileMetadata.kmsKeyName,
            `${metadata!.encryption!.defaultKmsKeyName}/cryptoKeyVersions/${primaryKmsKeyVersionId}`,
          );
        });

        describe('encryption enforcement', () => {
          it('should enforce FullyRestricted CSEK policy', async () => {
            await bucket.setMetadata({
              encryption: {
                defaultKmsKeyName: kmsKeyName,
                customerSuppliedEncryptionEnforcementConfig: {
                  restrictionMode: 'FullyRestricted',
                },
              },
            });

            await new Promise(res =>
              setTimeout(res, BUCKET_METADATA_UPDATE_WAIT_TIME),
            );

            const encryptionKey = crypto.randomBytes(32);
            const file = bucket.file('csek-attempt', {encryptionKey});

            await assert.rejects(
              file.save(FILE_CONTENTS, {resumable: false}),
              (err: GaxiosError) => {
                const failureMessage =
                  "Requested encryption type for object is not compliant with the bucket's encryption enforcement configuration.";
                assert.strictEqual(err.code, 412);
                assert.ok(err.message.includes(failureMessage));
                return true;
              },
            );
          });

          it.skip('should allow uploads that comply with enforcement', async () => {
            // Test skipped due to kokoro to GCB migration.
            await bucket.setMetadata({
              encryption: {
                googleManagedEncryptionEnforcementConfig: {
                  restrictionMode: 'NotRestricted',
                },
              },
            });

            const file = bucket.file('compliant-file');
            await file.save(FILE_CONTENTS);

            const [metadata] = await file.getMetadata();

            assert.ok(metadata.kmsKeyName);
          });

          it('should retain defaultKmsKeyName when updating enforcement settings independently', async () => {
            await bucket.setMetadata({
              encryption: {
                defaultKmsKeyName: kmsKeyName,
              },
            });

            await new Promise(res =>
              setTimeout(res, BUCKET_METADATA_UPDATE_WAIT_TIME),
            );

            await bucket.setMetadata({
              encryption: {
                googleManagedEncryptionEnforcementConfig: {
                  restrictionMode: 'FullyRestricted',
                },
              },
            });

            await new Promise(res =>
              setTimeout(res, BUCKET_METADATA_UPDATE_WAIT_TIME),
            );

            const [metadata] = await bucket.getMetadata();
            assert.strictEqual(
              metadata.encryption?.defaultKmsKeyName,
              kmsKeyName,
            );

            assert.strictEqual(
              metadata.encryption?.googleManagedEncryptionEnforcementConfig
                ?.restrictionMode,
              'FullyRestricted',
            );
          });
        });
      });
    });

    it('should copy an existing file', async () => {
      const opts = {destination: 'CloudLogo'};
      const [file] = await bucket.upload(FILES.logo.path, opts);
      const [copiedFile] = await file.copy('CloudLogoCopy');
      await Promise.all([file.delete(), copiedFile.delete()]);
    });

    it('should copy an existing file and overwrite custom metadata', async () => {
      const opts = {
        destination: 'CloudLogo',
        metadata: {
          metadata: {
            originalProperty: 'true',
          },
        },
      };
      const [file] = await bucket.upload(FILES.logo.path, opts);
      const copyOpts = {metadata: {newProperty: 'true'}};
      const [copiedFile] = await file.copy('CloudLogoCopy', copyOpts);
      const [metadata] = await copiedFile.getMetadata();
      assert.strictEqual(
        typeof metadata!.metadata!.originalProperty,
        'undefined',
      );
      assert.strictEqual(metadata!.metadata!.newProperty, 'true');
      await Promise.all([file.delete(), copiedFile.delete()]);
    });

    it('should copy an existing file and overwrite metadata', async () => {
      const opts = {
        destination: 'CloudLogo',
      };
      const CACHE_CONTROL = 'private';
      const CONTENT_ENCODING = 'gzip';
      const CONTENT_TYPE = 'text/plain';
      const [file] = await bucket.upload(FILES.logo.path, opts);
      const copyOpts = {
        cacheControl: CACHE_CONTROL,
        contentEncoding: CONTENT_ENCODING,
        contentType: CONTENT_TYPE,
      };
      const [copiedFile] = await file.copy('CloudLogoCopy', copyOpts);
      const [metadata] = await copiedFile.getMetadata();
      assert.strictEqual(metadata.contentEncoding, CONTENT_ENCODING);
      assert.strictEqual(metadata.cacheControl, CACHE_CONTROL);
      assert.strictEqual(metadata.contentType, CONTENT_TYPE);
      await Promise.all([file.delete(), copiedFile.delete()]);
    });

    /**
     * TODO: Re-enable once the test environment allows public IAM roles.
     * Currently disabled to avoid 403 errors when adding 'allUsers' or
     * 'allAuthenticatedUsers' permissions.
     */
    it.skip('should respect predefined Acl at file#copy', async () => {
      const opts = {destination: 'CloudLogo'};
      const [file] = await bucket.upload(FILES.logo.path, opts);
      const copyOpts = {predefinedAcl: 'publicRead'};
      const [copiedFile] = await file.copy('CloudLogoCopy', copyOpts);
      const publicAcl = await isFilePublicAsync(copiedFile);
      assert.strictEqual(publicAcl, true);
      await Promise.all([file.delete(), copiedFile.delete()]);
    });

    it('should copy a large file', async () => {
      const otherBucket = storage.bucket(generateName());
      const file = bucket.file('Big');
      const copiedFile = otherBucket.file(file.name);
      await bucket.upload(FILES.logo.path, {destination: file});
      await otherBucket.create({
        location: 'ASIA-EAST1',
        dra: true,
      });
      await file.copy(copiedFile);
      await copiedFile.delete();
      await otherBucket.delete();
      await file.delete();
    });

    it('should copy to another bucket given a gs:// URL', async () => {
      const opts = {destination: 'CloudLogo'};
      const [file] = await bucket.upload(FILES.logo.path, opts);
      const otherBucket = storage.bucket(generateName());
      await otherBucket.create();
      const destPath = 'gs://' + otherBucket.name + '/CloudLogoCopy';
      await file!.copy(destPath);
      const [files] = await otherBucket.getFiles();
      assert.strictEqual(files!.length, 1);
      const newFile = files![0];
      assert.strictEqual(newFile.name, 'CloudLogoCopy');
    });

    it('should allow changing the storage class', async () => {
      const file = bucket.file(generateName());
      await bucket.upload(FILES.logo.path, {destination: file});
      await file.setStorageClass('standard');
      const [metadata] = await file.getMetadata();
      assert.strictEqual(metadata.storageClass, 'STANDARD');
    });
  });

  describe('resumable upload', () => {
    describe('multi-chunk upload', () => {
      describe('upload configurations', () => {
        const filePath: string = FILES.big.path;
        const fileSize = fs.statSync(filePath).size;
        let crc32c: string;

        before(async () => {
          // get a CRC32C value from the file
          crc32c = (await CRC32C.fromFile(filePath)).toString();
        });

        async function uploadAndVerify(
          file: File,
          options: Omit<UploadOptions, 'destination'>,
        ) {
          await bucket.upload(filePath, {
            destination: file,
            ...options,
          });

          const [metadata] = await file.getMetadata();

          // assert we uploaded the expected data
          assert.equal(metadata.crc32c, crc32c);
        }

        it('should support uploads where `contentLength < chunkSize`', async () => {
          const file = bucket.file(generateName());

          const metadata = {contentLength: fileSize};
          // off by +1 to ensure `contentLength < chunkSize`
          const chunkSize = fileSize + 1;

          await uploadAndVerify(file, {chunkSize, metadata});
        });

        it('should support uploads where `contentLength % chunkSize != 0`', async () => {
          const file = bucket.file(generateName());

          const metadata = {contentLength: fileSize};
          // off by -1 to ensure `contentLength % chunkSize != 0`
          const chunkSize = fileSize - 1;

          await uploadAndVerify(file, {chunkSize, metadata});
        });

        it('should support uploads where `fileSize % chunkSize != 0` && `!contentLength`', async () => {
          const file = bucket.file(generateName());
          // off by +1 to ensure `fileSize % chunkSize != 0`
          const chunkSize = fileSize + 1;

          await uploadAndVerify(file, {chunkSize});
        });

        it('should support uploads where `fileSize < chunkSize && `!contentLength`', async () => {
          const file = bucket.file(generateName());
          // off by `* 2 +1` to ensure `fileSize < chunkSize`
          const chunkSize = fileSize * 2 + 1;

          await uploadAndVerify(file, {chunkSize});
        });

        it('should support uploads where `fileSize > chunkSize` && `!contentLength`', async () => {
          const file = bucket.file(generateName());
          // off by -1 to ensure `fileSize > chunkSize`
          const chunkSize = fileSize - 1;

          await uploadAndVerify(file, {chunkSize});
        });
      });
    });
  });

  describe('bucket upload with progress', () => {
    it('show bytes sent with resumable upload', async () => {
      const fileSize = fs.statSync(FILES.big.path).size;
      let called = false;
      function onUploadProgress(evt: {bytesWritten: number}) {
        called = true;
        assert.strictEqual(typeof evt.bytesWritten, 'number');
        assert.ok(evt.bytesWritten >= 0 && evt.bytesWritten <= fileSize);
      }

      await bucket.upload(FILES.big.path, {
        resumable: true,
        onUploadProgress,
      });

      assert.strictEqual(called, true);
    });

    it('show bytes sent with simple upload', async () => {
      const fileSize = fs.statSync(FILES.big.path).size;
      let called = false;
      function onUploadProgress(evt: {bytesWritten: number}) {
        called = true;
        assert.strictEqual(typeof evt.bytesWritten, 'number');
        assert.ok(evt.bytesWritten >= 0 && evt.bytesWritten <= fileSize);
      }
      await bucket.upload(FILES.big.path, {
        resumable: false,
        onUploadProgress,
      });

      assert.strictEqual(called, true);
    });

    it('should maintain the same invocationId across the upload lifecycle', async () => {
      const invocationIds: string[] = [];

      const originalRequest = bucket.storageTransport.authClient.request.bind(
        bucket.storageTransport.authClient,
      );

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      bucket.storageTransport.authClient.request = async (config: any) => {
        const headers = config.headers || {};
        const apiHeaderKey = Object.keys(headers).find(
          key => key.toLowerCase() === 'x-goog-api-client',
        );

        if (apiHeaderKey) {
          const val = headers[apiHeaderKey];
          const match = val.match(/gccl-invocation-id\/([a-f0-9-]+)/);
          if (match) {
            invocationIds.push(match[1]);
          }
        }
        return originalRequest(config);
      };

      try {
        const destination = `test-id-${Date.now()}.txt`;
        await bucket.upload(FILES.big.path, {destination, resumable: false});

        assert.ok(invocationIds.length >= 1);
        const uniqueIds = [...new Set(invocationIds)];
        assert.strictEqual(uniqueIds.length, 1);
      } finally {
        bucket.storageTransport.authClient.request = originalRequest;
      }
    });
  });

  describe('channels', () => {
    it('should stop a channel', async () => {
      // We can't actually create a channel. But we can test to see that we're
      // reaching the right endpoint with the API request.
      const channel = storage.channel('id', 'resource-id');
      await assert.rejects(channel.stop(), (err: GaxiosError) => {
        assert.strictEqual((err as GaxiosError).code, 403);
        assert.strictEqual(err!.message, 'Object change notifications is deprecated.');
        return true;
      });
    });
  });

  describe('file#moveFileAtomic', async () => {
    it('Should move a file to a new name within the bucket.', async () => {
      // Create a source file in the bucket and save some content.
      const f1 = bucket.file('move-src-obj');
      await f1.save('move-src-obj');
      assert(f1);
      const [f1_metadata] = await f1.getMetadata();

      // Move the source file to a new destination name within the same bucket.
      await f1.moveFileAtomic('move-dst-obj');
      const f2 = bucket.file('move-dst-obj');
      assert(f2);
      const [f2_metadata] = await f2.getMetadata();

      // Assert that the generation of the destination file is different from the source file,
      // indicating a new file was created.
      assert.notStrictEqual(f1_metadata.generation, f2_metadata.generation);

      const [f1_exists] = await f1.exists();
      const [f2_exists] = await f2.exists();
      // Assert that the source file no longer exists after the move.
      assert.strictEqual(f1_exists, false);
      // Assert that the destination file exists after the move.
      assert.strictEqual(f2_exists, true);
    });
  });

  describe('combine files', () => {
    it('should combine multiple files into one', async () => {
      const files = [
        {file: bucket.file('file-one.txt'), contents: '123'},
        {file: bucket.file('file-two.txt'), contents: '456'},
      ];

      await Promise.all(files.map(file => createFileAsync(file)));

      const sourceFiles = files.map(x => x.file);
      let destinationFile = bucket.file('file-one-and-two.txt');

      [destinationFile] = await bucket.combine(sourceFiles, destinationFile);
      const [contents] = await destinationFile.download();
      assert.strictEqual(
        contents.toString(),
        files.map(x => x.contents).join(''),
      );

      await Promise.all(
        sourceFiles
          .concat([destinationFile])
          .map(file => deleteFileAsync(file)),
      );
    });
  });

  // TODO: Undo this skip once https://github.com/googleapis/nodejs-storage/issues/2461 is complete.
  describe.skip('HMAC keys', () => {
    // This is generally a valid service account for a project.
    const ALTERNATE_SERVICE_ACCOUNT = `${process.env.PROJECT_ID}@appspot.gserviceaccount.com`;
    const SERVICE_ACCOUNT =
      process.env.HMAC_KEY_TEST_SERVICE_ACCOUNT || ALTERNATE_SERVICE_ACCOUNT;
    const HMAC_PROJECT = process.env.HMAC_KEY_TEST_SERVICE_ACCOUNT
      ? process.env.HMAC_PROJECT
      : process.env.PROJECT_ID;
    // Second service account to test listing HMAC keys from different accounts.
    const SECOND_SERVICE_ACCOUNT =
      process.env.HMAC_KEY_TEST_SECOND_SERVICE_ACCOUNT;

    let accessId: string;

    const delay = async (test: Mocha.Context, accessId: string) => {
      const retries = test.currentRetry();
      // see: https://cloud.google.com/storage/docs/exponential-backoff:
      const ms = Math.pow(2, retries) * 1000 + Math.random() * 1000;
      return new Promise(done => {
        console.info(
          `retrying "${test.title}" with accessId ${accessId} in ${ms}ms`,
        );
        setTimeout(done, ms);
      });
    };

    before(async () => {
      await deleteStaleHmacKeys(SERVICE_ACCOUNT, HMAC_PROJECT!);
      if (SECOND_SERVICE_ACCOUNT) {
        await deleteStaleHmacKeys(SECOND_SERVICE_ACCOUNT, HMAC_PROJECT!);
      }
    });

    it('should create an HMAC key for a service account', async () => {
      const [hmacKey, secret] = await storage.createHmacKey(SERVICE_ACCOUNT, {
        projectId: HMAC_PROJECT,
      });
      // We should always get a 40 character secret, which is valid base64.
      assert.strictEqual(secret.length, 40);
      accessId = hmacKey.id!;
      const metadata = hmacKey.metadata!;
      assert.strictEqual(metadata.accessId, accessId);
      assert.strictEqual(metadata.state, 'ACTIVE');
      assert.strictEqual(metadata.projectId, HMAC_PROJECT);
      assert.strictEqual(metadata.serviceAccountEmail, SERVICE_ACCOUNT);
      assert(typeof metadata.etag === 'string');
      assert(typeof metadata.timeCreated === 'string');
      assert(typeof metadata.updated === 'string');
    });

    it('should get metadata for an HMAC key', async function () {
      await delay(this, accessId);
      const hmacKey = storage.hmacKey(accessId, {projectId: HMAC_PROJECT});
      const [metadata] = await hmacKey.getMetadata();
      assert.strictEqual(metadata.accessId, accessId);
    });

    it('should show up from getHmacKeys() without serviceAccountEmail param', async () => {
      const [hmacKeys] = await storage.getHmacKeys({projectId: HMAC_PROJECT});
      assert(hmacKeys.length > 0);
      assert(
        hmacKeys.some(hmacKey => hmacKey.id === accessId),
        'created HMAC key not found from getHmacKeys result',
      );
    });

    it('should make the key INACTIVE', async () => {
      const hmacKey = storage.hmacKey(accessId, {projectId: HMAC_PROJECT});
      let [metadata] = await hmacKey.setMetadata({state: 'INACTIVE'});
      assert.strictEqual(metadata.state, 'INACTIVE');

      [metadata] = await hmacKey.getMetadata();
      assert.strictEqual(metadata.state, 'INACTIVE');
    });

    it('should delete the key', async () => {
      const hmacKey = storage.hmacKey(accessId, {projectId: HMAC_PROJECT});
      await hmacKey.delete();
      const [metadata] = await hmacKey.getMetadata();
      assert.strictEqual(metadata.state, 'DELETED');
      assert.strictEqual(hmacKey.metadata!.state, 'DELETED');
    });

    it('deleted key should not show up from getHmacKeys() by default', async () => {
      const [hmacKeys] = await storage.getHmacKeys({
        serviceAccountEmail: SERVICE_ACCOUNT,
        projectId: HMAC_PROJECT,
      });
      assert(Array.isArray(hmacKeys));
      assert(
        !hmacKeys.some(hmacKey => hmacKey.id === accessId),
        'deleted HMAC key is found from getHmacKeys result',
      );
    });

    describe('second service account', () => {
      let accessId: string;

      before(function () {
        if (!SECOND_SERVICE_ACCOUNT) {
          this.skip();
        }
      });

      after(async () => {
        const hmacKey = storage.hmacKey(accessId, {projectId: HMAC_PROJECT});
        await hmacKey.setMetadata({state: 'INACTIVE'});
        await hmacKey.delete();
      });

      it('should create key for a second service account', async () => {
        const [hmacKey] = await storage.createHmacKey(SECOND_SERVICE_ACCOUNT!, {
          projectId: HMAC_PROJECT,
        });
        accessId = hmacKey.id!;
      });

      it('get HMAC keys for both service accounts', async () => {
        // Create a key for the first service account
        await storage.createHmacKey(SERVICE_ACCOUNT!, {
          projectId: HMAC_PROJECT,
        });

        const [hmacKeys] = await storage.getHmacKeys({
          projectId: HMAC_PROJECT,
        });
        assert(
          hmacKeys.some(
            hmacKey =>
              hmacKey.metadata!.serviceAccountEmail === SERVICE_ACCOUNT,
          ),
          `Expected at least 1 key for service account: ${SERVICE_ACCOUNT}`,
        );
        assert(
          hmacKeys.some(
            hmacKey =>
              hmacKey.metadata!.serviceAccountEmail === SECOND_SERVICE_ACCOUNT,
          ),
          `Expected at least 1 key for service account: ${SECOND_SERVICE_ACCOUNT}`,
        );
      });

      it('filter by service account email', async () => {
        const [hmacKeys] = await storage.getHmacKeys({
          serviceAccountEmail: SECOND_SERVICE_ACCOUNT,
          projectId: HMAC_PROJECT,
        });
        assert(
          hmacKeys.every(
            hmacKey =>
              hmacKey.metadata!.serviceAccountEmail === SECOND_SERVICE_ACCOUNT,
          ),
          'HMAC key belonging to other service accounts unexpected',
        );
      });
    });
  });

  describe('list files', () => {
    const DIRECTORY_NAME = 'directory-name';

    const NEW_FILES = [
      bucket.file('CloudLogo1'),
      bucket.file('CloudLogo2'),
      bucket.file('CloudLogo3'),
      bucket.file(`${DIRECTORY_NAME}/CloudLogo4`),
      bucket.file(`${DIRECTORY_NAME}/CloudLogo5`),
      bucket.file(`${DIRECTORY_NAME}/inner/CloudLogo6`),
    ];

    before(async () => {
      await bucket.deleteFiles();
      const originalFile = NEW_FILES[0];
      const cloneFiles = NEW_FILES.slice(1);
      await bucket.upload(FILES.logo.path, {
        destination: originalFile,
      });
      await Promise.all(cloneFiles.map(f => originalFile.copy(f)));
    });

    after(async () => {
      await Promise.all(NEW_FILES.map(file => deleteFileAsync(file)));
    });

    it('should get files', async () => {
      const [files] = await bucket.getFiles();
      assert.strictEqual(files!.length, NEW_FILES.length);
    });

    it('returns file name only when fields is set as name', async () => {
      const expected = [
        {name: 'CloudLogo1'},
        {name: 'CloudLogo2'},
        {name: 'CloudLogo3'},
        {name: `${DIRECTORY_NAME}/CloudLogo4`},
        {name: `${DIRECTORY_NAME}/CloudLogo5`},
        {name: `${DIRECTORY_NAME}/inner/CloudLogo6`},
      ];
      const [files] = await bucket.getFiles({fields: 'items(name)'});

      assert.deepStrictEqual(files, expected);
    });

    it('returns folders as prefixes when includeFoldersAsPrefixes is set', async () => {
      const expected = [`${DIRECTORY_NAME}/`];
      const [, , result] = await bucket.getFiles({
        delimiter: '/',
        includeFoldersAsPrefixes: true,
        autoPaginate: false,
      });

      const actualPrefixes =
        (result as GaxiosResponse).data?.prefixes ??
        (result as {prefixes: string[]}).prefixes;

      assert.deepStrictEqual(actualPrefixes, expected);
    });

    it('should get files as a stream', done => {
      let numFilesEmitted = 0;

      bucket
        .getFilesStream()
        .on('error', done)
        .on('data', () => {
          numFilesEmitted++;
        })
        .on('end', () => {
          assert.strictEqual(numFilesEmitted, NEW_FILES.length);
          done();
        });
    });

    it('should only get files matching the supplied matchGlob argument', async () => {
      let expectedFileNames = ['CloudLogo1', 'CloudLogo2', 'CloudLogo3'];
      let [files] = await bucket.getFiles({matchGlob: 'CloudLogo*'});
      assert.strictEqual(files.length, expectedFileNames.length);
      for (const curFile of files) {
        assert.strictEqual(expectedFileNames.includes(curFile.name), true);
      }

      expectedFileNames = [
        `${DIRECTORY_NAME}/CloudLogo4`,
        `${DIRECTORY_NAME}/CloudLogo5`,
        `${DIRECTORY_NAME}/inner/CloudLogo6`,
      ];
      [files] = await bucket.getFiles({
        matchGlob: `${DIRECTORY_NAME}/**/CloudLogo*`,
      });
      assert.strictEqual(files.length, expectedFileNames.length);
      for (const curFile of files) {
        assert.strictEqual(expectedFileNames.includes(curFile.name), true);
      }
    });

    it('should paginate the list', async () => {
      const query = {
        maxResults: NEW_FILES.length - 1,
      };

      const [files, nextQuery] = await bucket.getFiles(query);

      assert.strictEqual(files!.length, NEW_FILES.length - 1);
      assert(nextQuery);
      const [nextFiles] = await bucket.getFiles(nextQuery);
      assert.strictEqual(nextFiles!.length, 1);
    });
  });

  describe('object contexts', () => {
    after(async () => {
      await bucket.deleteFiles();
    });

    it.skip('should create, retrieve, and update object contexts', async () => {
      // Test skipped due to kokoro to GCB migration.
      const file = bucket.file('test-context-obj.txt');
      const initialContexts = {
        custom: {
          'team-owner': {value: 'storage-team'},
          priority: {value: 'high'},
        },
      };

      await file.save('hello world', {
        metadata: {contexts: initialContexts},
      });

      const [metadata] = await file.getMetadata();
      assert.ok(metadata.contexts?.custom);
      assert.strictEqual(
        metadata.contexts.custom['team-owner']?.value,
        'storage-team',
      );
      assert.ok(metadata.contexts.custom['team-owner'].createTime);

      const patchMetadata = {
        contexts: {
          custom: {
            priority: {value: 'critical'}, // Update existing
            env: {value: 'prod'}, // Add new
            'team-owner': null, // Remove existing
          },
        },
      };
      await file.setMetadata(patchMetadata);

      const [updatedMetadata] = await file.getMetadata();
      const finalCustom = updatedMetadata.contexts!.custom!;
      assert.strictEqual(finalCustom['priority']?.value, 'critical');
      assert.strictEqual(finalCustom['env']?.value, 'prod');
      assert.strictEqual(finalCustom['team-owner'], undefined);
      assert.ok(finalCustom['priority'].updateTime);
    });

    it.skip('should get contexts and server-generated timestamps in response', async () => {
      // Test skipped due to kokoro to GCB migration.
      const file = bucket.file('test-context-obj.txt');
      await file.save('data', {
        metadata: {contexts: {custom: {status: {value: 'active'}}}},
      });

      const [metadata] = await file.getMetadata();

      assert.ok(metadata.contexts?.custom?.status);
      const context = metadata.contexts.custom.status;
      assert.strictEqual(context.value, 'active');
      assert.ok(context.createTime);
      assert.ok(context.updateTime);
    });

    it.skip('should clear all contexts of an existing object', async () => {
      // Test skipped due to kokoro to GCB migration.
      const file = bucket.file('test-context-obj-clear-all.txt');
      await file.save('data', {
        metadata: {
          contexts: {
            custom: {
              'temp-key': {value: 'temp'},
              status: {value: 'to-be-cleared'},
            },
          },
        },
      });

      await file.setMetadata({
        contexts: {
          custom: null,
        },
      });
      const [metadata] = await file.getMetadata();

      assert.strictEqual(metadata.contexts?.custom, undefined);
    });

    describe('copy/rewrite object with contexts', () => {
      it.skip('should inherit contexts from the source by default', async () => {
        // Test skipped due to kokoro to GCB migration.
        const source = bucket.file('test-context-obj-src-copy.txt');
        const dest = bucket.file('test-context-obj-dest-copy.txt');

        await source.save('content', {
          metadata: {contexts: {custom: {tag: {value: 'original'}}}},
        });

        await source.copy(dest);

        const [metadata] = await dest.getMetadata();
        assert.strictEqual(metadata.contexts?.custom?.tag?.value, 'original');
      });

      it.skip('should override contexts during copy', async () => {
        // Test skipped due to kokoro to GCB migration.
        const source = bucket.file('test-context-obj-src-ovr.txt');
        const dest = bucket.file('test-context-obj-dest-ovr.txt');

        await source.save('content', {
          metadata: {contexts: {custom: {tag: {value: 'original'}}}},
        });

        await source.copy(dest, {
          contexts: {custom: {tag: {value: 'overridden'}}},
        });

        const [metadata] = await dest.getMetadata();
        assert.strictEqual(metadata.contexts?.custom?.tag?.value, 'overridden');
      });
    });

    describe('combine object with contexts', () => {
      it.skip('should inherit contexts from the first source object', async () => {
        // Test skipped due to kokoro to GCB migration.
        const file1 = bucket.file('test-context-obj-c1.txt');
        const file2 = bucket.file('test-context-obj-c2.txt');
        const combined = bucket.file('test-context-obj-combined.txt');

        await file1.save('a', {
          metadata: {contexts: {custom: {source: {value: 'file1'}}}},
        });
        await file2.save('b');

        await bucket.combine([file1, file2], combined);

        const [metadata] = await combined.getMetadata();
        assert.strictEqual(metadata.contexts?.custom?.source?.value, 'file1');
      });

      it.skip('should override contexts for the composed object', async () => {
        // Test skipped due to kokoro to GCB migration.
        const file1 = bucket.file('test-context-obj-o1.txt');
        const file2 = bucket.file('test-context-obj-o2.txt');
        const combined = bucket.file('test-context-obj-combined-ovr.txt');

        await file1.save('a');
        await file2.save('b');

        await bucket.combine([file1, file2], combined, {
          contexts: {custom: {status: {value: 'composed'}}},
        });

        const [metadata] = await combined.getMetadata();
        assert.strictEqual(
          metadata.contexts?.custom?.status?.value,
          'composed',
        );
      });
    });

    describe.skip('list objects with contexts filter', () => {
      // Test skipped due to kokoro to GCB migration.
      const FILE_ACTIVE = bucket.file('test-context-obj-filter-active.txt');
      const FILE_INACTIVE = bucket.file('test-context-obj-filter-inactive.txt');
      const FILE_NO_CONTEXT = bucket.file('test-context-obj-filter-none.txt');

      before(async () => {
        await bucket.deleteFiles();
        await Promise.all([
          FILE_ACTIVE.save('content', {
            metadata: {contexts: {custom: {status: {value: 'active'}}}},
          }),
          FILE_INACTIVE.save('content', {
            metadata: {contexts: {custom: {status: {value: 'inactive'}}}},
          }),
          FILE_NO_CONTEXT.save('content'),
        ]);
      });

      it('should list all objects matching a prefix', async () => {
        // Test skipped due to kokoro to GCB migration.
        const [files] = await bucket.getFiles();
        assert.strictEqual(files.length, 3);
      });

      it('should filter by presence of key/value pair', async () => {
        const query = {
          filter: 'contexts."status"="active"',
        };
        const [files] = await bucket.getFiles(query);

        assert.strictEqual(files.length, 1);
        assert.strictEqual(files[0].name, FILE_ACTIVE.name);
      });

      it('should filter by absence of key/value pair (NOT)', async () => {
        const query = {
          filter: '-contexts."status"="active"',
        };
        const [files] = await bucket.getFiles(query);

        assert.strictEqual(files.length, 2);
        const names = files.map(f => f.name);
        assert.ok(names.includes(FILE_INACTIVE.name));
        assert.ok(names.includes(FILE_NO_CONTEXT.name));
      });

      it('should filter by presence of key regardless of value (Existence)', async () => {
        const query = {
          filter: 'contexts."status":*',
        };
        const [files] = await bucket.getFiles(query);

        assert.strictEqual(files.length, 2);
        const names = files.map(f => f.name);
        assert.ok(names.includes(FILE_ACTIVE.name));
        assert.ok(names.includes(FILE_INACTIVE.name));
      });

      it('should filter by absence of key regardless of value (Non-existence)', async () => {
        const query = {
          filter: '-contexts."status":*',
        };
        const [files] = await bucket.getFiles(query);

        assert.strictEqual(files.length, 1);
        assert.strictEqual(files[0].name, FILE_NO_CONTEXT.name);
      });

      it('should return empty list when no contexts match the filter', async () => {
        const query = {
          filter: 'contexts."status"="non-existent"',
        };

        const [files] = await bucket.getFiles(query);

        assert.strictEqual(files.length, 0);
      });

      it('should correctly handle double quotes in filter keys', async () => {
        const file = bucket.file('test-context-quoted-test.txt');
        await file.save('data', {
          metadata: {
            contexts: {
              custom: {
                priority: {value: 'quoted-val'},
              },
            },
          },
        });
        const query = {
          filter: 'contexts."priority"="quoted-val"',
        };

        const [files] = await bucket.getFiles(query);

        assert.strictEqual(files.length, 1);
        assert.strictEqual(files[0].name, file.name);
        await file.delete();
      });
    });
  });

  describe('offset', () => {
    const NEW_FILES = [
      bucket.file('startOffset_file1'),
      bucket.file('startOffset_file2'),
      bucket.file('file3_endOffset'),
    ];

    before(async () => {
      await bucket.deleteFiles();
      const originalFile = NEW_FILES[0];
      const cloneFiles = NEW_FILES.slice(1);
      await bucket.upload(FILES.logo.path, {
        destination: originalFile,
      });
      await Promise.all(cloneFiles.map(f => originalFile.copy(f)));
    });

    after(async () => {
      await Promise.all(NEW_FILES.map(file => deleteFileAsync(file)));
    });

    it('should get files with offset', async () => {
      // Listing files with startOffset.
      const [filesWithStartOffset] = await bucket.getFiles({
        startOffset: 'startOffset',
      });
      assert.strictEqual(filesWithStartOffset!.length, 2);

      // Listing files with endOffset.
      const [filesWithEndOffset] = await bucket.getFiles({
        endOffset: 'set',
      });
      assert.strictEqual(filesWithEndOffset!.length, 1);

      // Listing files with startOffset and endOffset.
      const [filesWithStartAndEndOffset] = await bucket.getFiles({
        startOffset: 'startOffset',
        endOffset: 'endOffset',
      });
      assert.strictEqual(filesWithStartAndEndOffset!.length, 0);
    });
  });

  describe('file generations', () => {
    const bucketWithVersioning = storage.bucket(generateName());

    before(async () => {
      await bucketWithVersioning.create({
        versioning: {
          enabled: true,
        },
      });
    });

    after(async () => {
      await bucketWithVersioning.deleteFiles({
        versions: true,
      });
      await bucketWithVersioning.delete();
    });

    it('should overwrite file, then get older version', async () => {
      const versionedFile = bucketWithVersioning.file(generateName());
      await versionedFile.save('a');
      const [metadata] = await versionedFile.getMetadata();
      const initialGeneration = metadata.generation;
      await versionedFile.save('b');
      const firstGenFile = bucketWithVersioning.file(versionedFile.name, {
        generation: initialGeneration,
      });
      const [contents] = await firstGenFile.download();
      assert.strictEqual(contents.toString(), 'a');
    });

    it('should get all files scoped to their version', async () => {
      const filesToCreate = [
        {file: bucketWithVersioning.file('file-one.txt'), contents: '123'},
        {file: bucketWithVersioning.file('file-one.txt'), contents: '456'},
      ];

      await Promise.all(filesToCreate.map(file => createFileAsync(file)));

      const [files] = await bucketWithVersioning.getFiles({versions: true});
      assert.strictEqual(files![0].name, files![1].name);
      assert.notStrictEqual(
        files![0].metadata.generation,
        files![1].metadata.generation,
      );
    });

    it('should throw an error Precondition Failed on overwrite with version 0, then save file with and without resumable', async () => {
      const fileName = `test-${Date.now()}.txt`;

      await bucketWithVersioning
        .file(fileName)
        .save('hello1', {resumable: false});
      await assert.rejects(
        bucketWithVersioning.file(fileName, {generation: 0}).save('hello2'),
        (err: any) => {
          assert.strictEqual(err.code, 412);
          assert.strictEqual(err.errors?.[0]?.reason, 'conditionNotMet');
          return true;
        },
      );
      await bucketWithVersioning
        .file(fileName)
        .save('hello3', {resumable: false});
      await bucketWithVersioning.file(fileName).save('hello4');
    });
  });

  describe('v2 signed urls', () => {
    const localFile = fs.readFileSync(FILES.logo.path);
    let file: File;

    before(done => {
      file = bucket.file('LogoToSign.jpg');
      fs.createReadStream(FILES.logo.path)
        .pipe(file.createWriteStream())
        .on('error', done)
        .on('finish', done.bind(null, null));
    });

    it.skip('should create a signed read url', async () => {
      // Test skipped due to kokoro to GCB migration.
      const [signedReadUrl] = await file.getSignedUrl({
        version: 'v2',
        action: 'read',
        expires: Date.now() + 5000,
      });

      const res = await fetch(signedReadUrl);
      const body = await res.text();
      assert.strictEqual(body, localFile.toString());
    });

    it.skip('should work with multi-valued extension headers', async () => {
      // Test skipped due to kokoro to GCB migration.
      const HEADERS = {
        'x-goog-custom-header': ['value1', 'value2'],
      };
      const [signedReadUrl] = await file.getSignedUrl({
        action: 'read',
        expires: Date.now() + 5000,
        extensionHeaders: HEADERS,
      });

      const res = await fetch(signedReadUrl, {
        headers: {'x-goog-custom-header': 'value1,value2'},
      });
      const body = await res.text();
      assert.strictEqual(body, localFile.toString());
    });

    it.skip('should create a signed delete url', async () => {
      // Test skipped due to kokoro to GCB migration.
      await file.delete();
      const [signedDeleteUrl] = await file.getSignedUrl({
        version: 'v2',
        action: 'delete',
        expires: Date.now() + 5000,
      });

      await fetch(signedDeleteUrl, {method: 'DELETE'});
      await assert.rejects(
        () => file.getMetadata(),
        (err: GaxiosError) => err.code === 404,
      );
    });
  });

  describe('v2 signed url with special characters in file name', () => {
    const localFile = fs.readFileSync(FILES.logo.path);
    let file: File;

    before(done => {
      file = bucket.file("special/azAZ!*'()*%/file.jpg");
      fs.createReadStream(FILES.logo.path)
        .pipe(file.createWriteStream())
        .on('error', done)
        .on('finish', done.bind(null, null));
    });

    after(() => file.delete());

    it.skip('should create a signed read url and fetch a file', async () => {
      // Test skipped due to kokoro to GCB migration.
      const [signedUrl] = await file.getSignedUrl({
        version: 'v2',
        action: 'read',
        expires: Date.now() + 5000,
      });

      const res = await fetch(signedUrl);
      const body = await res.text();
      assert.strictEqual(body, localFile.toString());
    });
  });

  describe('v4 signed urls', () => {
    const localFile = fs.readFileSync(FILES.logo.path);
    let file: File;

    before(done => {
      file = bucket.file('LogoToSign.jpg');
      fs.createReadStream(FILES.logo.path)
        .pipe(file.createWriteStream())
        .on('error', done)
        .on('finish', done.bind(null, null));
    });

    it.skip('should create a signed read url', async () => {
      // Test skipped due to kokoro to GCB migration.
      const [signedReadUrl] = await file.getSignedUrl({
        version: 'v4',
        action: 'read',
        expires: Date.now() + 5000,
      });

      const res = await fetch(signedReadUrl);
      const body = await res.text();
      assert.strictEqual(body, localFile.toString());
    });

    it.skip('should not throw with expiration of exactly 7 days', async () => {
      // Test skipped due to kokoro to GCB migration.
      const ACCESSIBLE_AT = new Date().setMilliseconds(999).valueOf();
      const SEVEN_DAYS_IN_SECONDS = 7 * 24 * 60 * 60;
      const SEVEN_DAYS_IN_MS = SEVEN_DAYS_IN_SECONDS * 1000;
      await assert.doesNotReject(
        async () => {
          await file.getSignedUrl({
            version: 'v4',
            action: 'read',
            accessibleAt: ACCESSIBLE_AT,
            expires: ACCESSIBLE_AT + SEVEN_DAYS_IN_MS,
            virtualHostedStyle: true,
          });
        },
        err => {
          assert(err instanceof Error);
          assert.strictEqual(
            err.message,
            `Max allowed expiration is seven days (${SEVEN_DAYS_IN_SECONDS.toString()} seconds).`,
          );
          return true;
        },
      );
    });

    it.skip('should create a signed read url with accessibleAt in the past', async () => {
      // Test skipped due to kokoro to GCB migration.
      const [signedReadUrl] = await file.getSignedUrl({
        version: 'v4',
        action: 'read',
        accessibleAt: Date.now() - 5000,
        expires: Date.now() + 5000,
      });

      const res = await fetch(signedReadUrl);
      const body = await res.text();
      assert.strictEqual(body, localFile.toString());
    });

    it.skip('should create a signed read url with accessibleAt in the future', async () => {
      // Test skipped due to kokoro to GCB migration.
      const accessibleAtDate = new Date();
      const accessibleAtMinutes = accessibleAtDate.getMinutes();
      const expiresDate = new Date();
      const expiresMinutes = expiresDate.getMinutes();
      const [signedReadUrl] = await file.getSignedUrl({
        version: 'v4',
        action: 'read',
        accessibleAt: accessibleAtDate.setMinutes(accessibleAtMinutes + 60),
        expires: expiresDate.setMinutes(expiresMinutes + 90),
      });
      const res = await fetch(signedReadUrl);
      assert.strictEqual(res.status, 403);
    });

    it.skip('should work with special characters in extension headers', async () => {
      // Test skipped due to kokoro to GCB migration.
      const HEADERS = {
        'x-goog-custom-header': ['value1', "azAZ!*'()*%"],
      };
      const [signedReadUrl] = await file.getSignedUrl({
        version: 'v4',
        action: 'read',
        expires: Date.now() + 5000,
        extensionHeaders: HEADERS,
      });

      const res = await fetch(signedReadUrl, {
        headers: {'x-goog-custom-header': "value1,azAZ!*'()*%"},
      });
      const body = await res.text();
      assert.strictEqual(body, localFile.toString());
    });

    it.skip('should create a virtual-hosted style URL', async () => {
      // Test skipped due to kokoro to GCB migration.
      const [signedUrl] = await file.getSignedUrl({
        virtualHostedStyle: true,
        version: 'v4',
        action: 'read',
        expires: Date.now() + 5000,
      });

      const res = await fetch(signedUrl);
      const body = await res.text();
      assert.strictEqual(body, localFile.toString());
    });

    it.skip('should create a signed delete url', async () => {
      // Test skipped due to kokoro to GCB migration.
      const [signedDeleteUrl] = await file.getSignedUrl({
        version: 'v4',
        action: 'delete',
        expires: Date.now() + 5000,
      });
      await fetch(signedDeleteUrl!, {method: 'DELETE'});
      const [exists] = await file.exists();
      assert.strictEqual(exists, false);
    });

    it.skip('should create a signed list bucket url', async () => {
      // Test skipped due to kokoro to GCB migration.
      const [signedUrl] = await bucket.getSignedUrl({
        version: 'v4',
        action: 'list',
        expires: Date.now() + 5000,
      });
      const res = await fetch(signedUrl!, {method: 'GET'});
      const body = await res.text();
      assert.strictEqual(res.status, 200);
      assert(body.includes('ListBucketResult'));
    });
  });

  describe('v4 signed url with special characters in file name', () => {
    const localFile = fs.readFileSync(FILES.logo.path);
    let file: File;

    before(done => {
      file = bucket.file("special/azAZ!*'()*%/file.jpg");
      fs.createReadStream(FILES.logo.path)
        .pipe(file.createWriteStream())
        .on('error', done)
        .on('finish', done.bind(null, null));
    });

    after(async () => file.delete());

    it.skip('should create a signed read url and fetch a file', async () => {
      // Test skipped due to kokoro to GCB migration.
      const [signedUrl] = await file.getSignedUrl({
        version: 'v4',
        action: 'read',
        expires: Date.now() + 5000,
      });

      const res = await fetch(signedUrl);
      const body = await res.text();
      assert.strictEqual(body, localFile.toString());
    });
  });

  describe('sign policy', () => {
    let file: File;

    before(() => {
      file = bucket.file('LogoToSign.jpg');
    });

    beforeEach(function () {
      if (!storage.projectId) {
        this.skip();
      }
    });

    it.skip('should create a V2 policy', async () => {
      // Test skipped due to kokoro to GCB migration.
      const expires = Date.now() + 60 * 1000; // one minute
      const expectedExpiration = new Date(expires).toISOString();

      const options = {
        equals: ['$Content-Type', 'image/jpeg'],
        expires,
        contentLengthRange: {
          min: 0,
          max: 1024,
        },
      };

      const [policy] = await file.generateSignedPostPolicyV2(options);

      const policyJson = JSON.parse(policy!.string);
      assert.strictEqual(policyJson.expiration, expectedExpiration);
    });

    it.skip('should create a V4 policy', async () => {
      // Test skipped due to kokoro to GCB migration.
      const expires = Date.now() + 60 * 1000; // one minute
      const options = {
        expires,
        contentLengthRange: {
          min: 0,
          max: 50000,
        },
        fields: {'x-goog-meta-test': 'data'},
      };

      const [policy] = await file.generateSignedPostPolicyV4(options);
      const form = new FormData();
      for (const [key, value] of Object.entries(policy.fields)) {
        form.append(key, value);
      }

      const CONTENT = 'my-content';

      form.append('file', CONTENT);
      const res = await fetch(policy.url, {method: 'POST', body: form});
      assert.strictEqual(res.status, 204);

      const [buf] = await file.download();
      assert.strictEqual(buf.toString(), CONTENT);
    });
  });

  describe('notifications', () => {
    let notification: Notification;
    let subscription: Subscription;

    before(async () => {
      const createNotificationData = await bucket.createNotification(
        topic.name,
        {
          eventTypes: ['OBJECT_FINALIZE'],
        },
      );
      notification = createNotificationData[0];
      subscription = topic.subscription(generateName());
      await subscription.create();
    });

    after(async () => {
      await subscription?.close().catch(() => {});
      await subscription?.delete().catch(() => {});
      const notifications = await bucket.getNotifications();
      const notificationsToDelete = notifications[0].map(notification => {
        return notification.delete();
      });
      await Promise.all(notificationsToDelete);
    });

    it('should get an existing notification', async () => {
      await notification.get();
      assert(Object.keys(notification.metadata).length > 0);
    });

    it('should get a notifications metadata', async () => {
      const [metadata] = await notification.getMetadata();
      assert(metadata !== null && typeof metadata === 'object');
    });

    it('should tell us if a notification exists', async () => {
      const [exists] = await notification.exists();
      assert(exists);
    });

    it('should tell us if a notification does not exist', async () => {
      const notification = bucket.notification('123');
      const [exists] = await notification.exists();
      assert.strictEqual(exists, false);
    });

    it('should get a list of notifications', async () => {
      const [notifications] = await bucket.getNotifications();
      assert.strictEqual(notifications!.length, 1);
    });

    it('should emit events to a subscription', done => {
      let finished = false;
      const finish = (err?: Error) => {
        if (finished) {
          return;
        }
        finished = true;
        subscription.removeListener('error', onError);
        subscription.removeListener('message', onMessage);
        done(err);
      };
      const onError = (err: Error) => {
        finish(err);
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const onMessage = (message: any) => {
        message.ack();
        try {
          const attrs = message.attributes;
          assert.strictEqual(attrs.eventType, 'OBJECT_FINALIZE');
          finish();
        } catch (err) {
          finish(err as Error);
        }
      };

      subscription.on('error', onError).on('message', onMessage);

      bucket.upload(FILES.logo.path, (err: Error | null) => {
        if (err) {
          finish(err);
        }
      });
    });

    it('should delete a notification', () => {
      let notificationCount = 0;
      let notification: Notification;

      return bucket
        .createNotification(topic.name, {
          eventTypes: ['OBJECT_DELETE'],
        })
        .then(data => {
          notification = data[0];
          return bucket.getNotifications();
        })
        .then(data => {
          notificationCount = data[0].length;
          return notification.delete();
        })
        .then(() => {
          return bucket.getNotifications();
        })
        .then(data => {
          assert.strictEqual(data[0].length, notificationCount - 1);
        });
    });
  });

  describe('CRC32C', () => {
    const KNOWN_INPUT_TO_CRC32C = {
      /** empty string (i.e. nothing to 'update') */
      '': 'AAAAAA==',
      /** known case #1 - validated from actual GCS object upload + metadata retrieval */
      data: 'rth90Q==',
      /** known case #2 - validated from actual GCS object upload + metadata retrieval */
      'some text\n': 'DkjKuA==',
      /** arbitrary large string */
      ['a'.repeat(2 ** 16)]: 'TpXtPw==',
    } as const;

    it('should generate the appropriate hashes', async () => {
      const file = bucket.file('crc32c-test-file');

      for (const [input, expected] of Object.entries(KNOWN_INPUT_TO_CRC32C)) {
        const buffer = Buffer.from(input);
        const crc32c = new CRC32C();

        await file.save(buffer);
        crc32c.update(buffer);

        const [metadata] = await file.getMetadata();

        assert.equal(metadata.crc32c, expected);
        assert(crc32c.validate(metadata.crc32c!));
      }
    });
  });

  describe.skip('universeDomainTests', () => {
    // Test skipped due to kokoro to GCB migration.
    let universeDomainStorage: Storage;
    const bucketName = generateName();
    const localFile = fs.readFileSync(FILES.logo.path);
    let universeBucket: Bucket;
    let file: File;

    before(async () => {
      const TEST_UNIVERSE_DOMAIN = isNullOrUndefined('TEST_UNIVERSE_DOMAIN');
      const TEST_PROJECT_ID = isNullOrUndefined('TEST_UNIVERSE_PROJECT_ID');
      const TEST_UNIVERSE_LOCATION = isNullOrUndefined(
        'TEST_UNIVERSE_LOCATION',
      );
      const CREDENTIAL_PATH = isNullOrUndefined(
        'TEST_UNIVERSE_DOMAIN_CREDENTIAL',
      );
      // Create a client with universe domain credentials
      universeDomainStorage = new Storage({
        projectId: TEST_PROJECT_ID,
        keyFilename: CREDENTIAL_PATH,
        universeDomain: TEST_UNIVERSE_DOMAIN,
      });

      [universeBucket] = await universeDomainStorage.createBucket(bucketName, {
        location: TEST_UNIVERSE_LOCATION,
      });

      file = universeBucket.file('LogoToSign.jpg');
      fs.createReadStream(FILES.logo.path).pipe(file.createWriteStream());
    });

    after(async () => {
      if (file) {
        await deleteFileAsync(file).catch(() => {});
      }
      if (universeBucket) {
        await deleteBucketAsync(universeBucket);
      }
    });

    it.skip('should get bucket', async () => {
      // Test skipped due to kokoro to GCB migration.
      const [buckets] = await universeDomainStorage.getBuckets();
      const getBucket = buckets.filter(item => item.name === bucketName);
      assert.strictEqual(getBucket[0].name, bucketName);
    });

    it('should get files', async () => {
      const fileName = await universeDomainStorage
        .bucket(bucketName)
        .file(file.name).name;
      assert.strictEqual(fileName, file.name);
    });

    it.skip('should create a signed read url', async () => {
      // Test skipped due to kokoro to GCB migration.
      const [signedReadUrl] = await file.getSignedUrl({
        version: 'v2',
        action: 'read',
        expires: Date.now() + 5000,
        virtualHostedStyle: true,
      });

      const res = await fetch(signedReadUrl);
      const body = await res.text();
      assert.strictEqual(body, localFile.toString());
    });
  });

  function isOnlyNotFoundError(err: unknown): boolean {
    if (Array.isArray(err)) {
      return (
        err.length > 0 && err.every(item => getHttpErrorStatus(item) === 404)
      );
    }
    return getHttpErrorStatus(err) === 404;
  }

  async function deleteBucketAsync(
    bucket: Bucket,
    options?: {userProject?: string},
  ) {
    // After files are deleted, eventual consistency may require a bit of a
    // delay to ensure that the bucket recognizes that the files don't exist
    // anymore.
    const CONSISTENCY_DELAY_MS = 250;
    const MAX_DELETE_ATTEMPTS = 5;

    const deleteFilesOptions = Object.assign({}, options, {
      force: true,
      versions: true,
    });
    const deleteBucketOptions = Object.assign({}, options, {
      ignoreNotFound: true,
    });

    for (let attempt = 1; attempt <= MAX_DELETE_ATTEMPTS; attempt++) {
      try {
        await bucket.deleteFiles(deleteFilesOptions);
      } catch (err) {
        if (!isOnlyNotFoundError(err)) {
          throw err;
        }
      }
      await new Promise(resolve =>
        setTimeout(resolve, CONSISTENCY_DELAY_MS * attempt),
      );
      try {
        await bucket.delete(deleteBucketOptions);
        return;
      } catch (err) {
        const status = getHttpErrorStatus(err);
        if (status === 404) {
          return;
        }
        if (status === 409 && attempt < MAX_DELETE_ATTEMPTS) {
          continue;
        }
        throw err;
      }
    }
  }

  function deleteBucket(
    bucket: Bucket,
    options: {},
    callback: DeleteBucketCallback,
  ): void;
  function deleteBucket(bucket: Bucket, callback: DeleteBucketCallback): void;
  function deleteBucket(
    bucket: Bucket,
    optsOrCb: {} | DeleteBucketCallback,
    callback?: DeleteBucketCallback,
  ) {
    let options = typeof optsOrCb === 'object' ? optsOrCb : {};
    callback =
      typeof optsOrCb === 'function'
        ? (optsOrCb as DeleteBucketCallback)
        : callback;

    // After files are deleted, eventual consistency may require a bit of a
    // delay to ensure that the bucket recognizes that the files don't exist
    // anymore.
    const CONSISTENCY_DELAY_MS = 250;

    options = Object.assign({}, options, {
      versions: true,
    });

    bucket.deleteFiles(options, err => {
      if (err) {
        callback!(err as Error);
        return;
      }

      setTimeout(() => {
        bucket.delete(options, callback!);
      }, CONSISTENCY_DELAY_MS);
    });
  }

  function deleteFileAsync(file: File) {
    return file.delete();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function deleteTopicAsync(topic: any) {
    return topic.delete();
  }

  function shortUUID() {
    return crypto.randomUUID().split('-').shift();
  }

  function generateName() {
    return TESTS_PREFIX + shortUUID();
  }

  async function deleteAllBucketsAsync() {
    const [buckets] = await storage.getBuckets({prefix: TESTS_PREFIX});
    const limit = pLimit(10);
    await new Promise(resolve =>
      setTimeout(resolve, RETENTION_DURATION_SECONDS * 1000),
    );
    const results = await Promise.allSettled(
      buckets.map(bucket =>
        limit(() =>
          deleteBucketAsync(bucket).catch((err: GaxiosError) => {
            if (getHttpErrorStatus(err) !== 404) {
              throw err;
            }
          }),
        ),
      ),
    );
    const failures = results.filter(
      (result): result is PromiseRejectedResult => result.status === 'rejected',
    );
    if (failures.length > 0) {
      console.error(
        `Failed to delete ${failures.length} test bucket(s):`,
        failures.map(f => f.reason),
      );
      throw failures[0].reason;
    }
  }

  async function deleteAllTopicsAsync() {
    const [topics] = await pubsub.getTopics();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filteredTopics = (topics as any[]).filter(topic => {
      return topic.name.indexOf(TESTS_PREFIX) > -1;
    });
    const limit = pLimit(10);
    return Promise.all(
      filteredTopics.map(topic => limit(() => deleteTopicAsync(topic))),
    );
  }

  async function isFilePublicAsync(file: File) {
    try {
      const [aclObject] = await file.acl.get({entity: 'allUsers'});
      if (
        (aclObject as AccessControlObject).entity === 'allUsers' &&
        (aclObject as AccessControlObject).role === 'READER'
      ) {
        return true;
      } else {
        return false;
      }
    } catch (error) {
      const err = error as HTTPError;
      if (err.code === 404) {
        return false;
      } else {
        throw error;
      }
    }
  }

  async function deleteStaleHmacKeys(
    serviceAccountEmail: string,
    projectId: string,
  ) {
    const old = new Date();
    old.setHours(old.getHours() - 1);
    const [hmacKeys] = await storage.getHmacKeys({
      serviceAccountEmail,
      projectId,
    });

    const limit = pLimit(10);
    await Promise.all(
      hmacKeys
        .filter(hmacKey => {
          const hmacKeyCreated = new Date(hmacKey.metadata!.timeCreated!);
          return hmacKey.metadata!.state !== 'DELETED' && hmacKeyCreated < old;
        })
        .map(hmacKey =>
          limit(async () => {
            await hmacKey.setMetadata({state: 'INACTIVE'});
            await hmacKey.delete();
          }),
        ),
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function createFileAsync(fileObject: any) {
    return fileObject.file.save(fileObject.contents);
  }

  function createFileWithContentPromise(
    content: string,
    bucketInstance: Bucket = bucket,
  ) {
    return bucketInstance.file(`${generateName()}.txt`).save(content);
  }

  function isNullOrUndefined(envVarName: string) {
    const value = process.env[envVarName];
    if (value === undefined || value === null) {
      throw new Error(`Please set the ${envVarName} environment variable.`);
    }
    return value;
  }
});
