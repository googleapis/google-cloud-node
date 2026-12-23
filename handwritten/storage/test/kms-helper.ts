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

import assert from 'assert';
import {describe, it} from 'mocha';
import {
  DEFAULT_KMS_KEY_RING_ID,
  KMS_ENCRYPTER_DECRYPTER_ROLE,
  KMS_PRIMARY_CRYPTO_KEY_ID,
  KMS_ROTATED_CRYPTO_KEY_ID,
  KmsIamPolicy,
  KmsRequestFn,
  KmsRequestOptions,
  KmsResourceConfig,
  buildKmsKeyName,
  ensureCryptoKey,
  ensureCryptoKeyIamBinding,
  ensureKeyRing,
  getHttpErrorStatus,
  resolveKmsKeyRingId,
} from '../system-test/kms-helper.js';

function httpError(status: number, message = `HTTP ${status}`): Error {
  return Object.assign(new Error(message), {status});
}

describe('system-test kms-helper', () => {
  const CONFIG: KmsResourceConfig = {
    projectId: 'test-project',
    location: 'us',
    keyRingId: DEFAULT_KMS_KEY_RING_ID,
  };
  const KEY_RINGS_URL =
    'https://cloudkms.googleapis.com/v1/projects/test-project/locations/us/keyRings';
  const KEY_RING_URL = `${KEY_RINGS_URL}/${DEFAULT_KMS_KEY_RING_ID}`;
  const PRIMARY_KEY_URL = `${KEY_RING_URL}/cryptoKeys/${KMS_PRIMARY_CRYPTO_KEY_ID}`;
  const PRIMARY_VERSION_NAME = `projects/test-project/locations/us/keyRings/${DEFAULT_KMS_KEY_RING_ID}/cryptoKeys/${KMS_PRIMARY_CRYPTO_KEY_ID}/cryptoKeyVersions/1`;

  describe('resolveKmsKeyRingId', () => {
    it('returns the fixed default KeyRing ID when env override is unset or blank', () => {
      assert.strictEqual(
        resolveKmsKeyRingId(undefined),
        DEFAULT_KMS_KEY_RING_ID,
      );
      assert.strictEqual(resolveKmsKeyRingId(''), DEFAULT_KMS_KEY_RING_ID);
      assert.strictEqual(resolveKmsKeyRingId('   '), DEFAULT_KMS_KEY_RING_ID);
    });

    it('uses a default KeyRing ID that does not match leaked reaper prefixes', () => {
      assert.strictEqual(
        DEFAULT_KMS_KEY_RING_ID.startsWith('storage-tests-'),
        false,
      );
      assert.strictEqual(
        DEFAULT_KMS_KEY_RING_ID.startsWith('gcloud-storage-tests-'),
        false,
      );
      assert.notStrictEqual(
        KMS_PRIMARY_CRYPTO_KEY_ID,
        KMS_ROTATED_CRYPTO_KEY_ID,
      );
    });

    it('returns the trimmed env override when provided', () => {
      assert.strictEqual(
        resolveKmsKeyRingId('  custom-fixed-keyring  '),
        'custom-fixed-keyring',
      );
    });
  });

  describe('getHttpErrorStatus', () => {
    it('extracts status from response.status, status, and code', () => {
      assert.strictEqual(getHttpErrorStatus({response: {status: 409}}), 409);
      assert.strictEqual(getHttpErrorStatus({status: 404}), 404);
      assert.strictEqual(getHttpErrorStatus({code: 403}), 403);
      assert.strictEqual(getHttpErrorStatus({code: '404'}), 404);
      assert.strictEqual(getHttpErrorStatus({code: 'ENOTFOUND'}), undefined);
      assert.strictEqual(getHttpErrorStatus(null), undefined);
      assert.strictEqual(getHttpErrorStatus(undefined), undefined);
    });
  });

  describe('buildKmsKeyName', () => {
    it('builds the canonical Cloud KMS CryptoKey resource name', () => {
      assert.strictEqual(
        buildKmsKeyName(CONFIG, KMS_PRIMARY_CRYPTO_KEY_ID),
        `projects/test-project/locations/us/keyRings/${DEFAULT_KMS_KEY_RING_ID}/cryptoKeys/${KMS_PRIMARY_CRYPTO_KEY_ID}`,
      );
    });
  });

  describe('ensureKeyRing', () => {
    it('reuses an existing KeyRing without issuing POST', async () => {
      const calls: KmsRequestOptions[] = [];
      const request: KmsRequestFn = async <T>(opts: KmsRequestOptions) => {
        calls.push(opts);
        return {} as T;
      };

      await ensureKeyRing(request, CONFIG);

      assert.strictEqual(calls.length, 1);
      assert.deepStrictEqual(calls[0], {
        method: 'GET',
        uri: KEY_RING_URL,
      });
    });

    it('creates the KeyRing via POST when GET returns 404', async () => {
      const calls: KmsRequestOptions[] = [];
      const request: KmsRequestFn = async <T>(opts: KmsRequestOptions) => {
        calls.push(opts);
        if (opts.method === 'GET') {
          throw httpError(404);
        }
        return {} as T;
      };

      await ensureKeyRing(request, CONFIG);

      assert.strictEqual(calls.length, 2);
      assert.deepStrictEqual(calls[1], {
        method: 'POST',
        uri: KEY_RINGS_URL,
        qs: {keyRingId: DEFAULT_KMS_KEY_RING_ID},
      });
    });

    it('tolerates HTTP 409 ALREADY_EXISTS on concurrent POST creation', async () => {
      const request: KmsRequestFn = async () => {
        throw httpError(404);
      };
      let callCount = 0;
      const racingRequest: KmsRequestFn = async <T>(
        opts: KmsRequestOptions,
      ) => {
        callCount++;
        if (opts.method === 'GET') {
          return request<T>(opts);
        }
        throw httpError(409, 'ALREADY_EXISTS');
      };

      await assert.doesNotReject(() => ensureKeyRing(racingRequest, CONFIG));
      assert.strictEqual(callCount, 2);
    });

    it('fails closed on empty keyRingId and unexpected GET/POST errors', async () => {
      const noopRequest: KmsRequestFn = async <T>() => ({}) as T;
      await assert.rejects(
        () => ensureKeyRing(noopRequest, {...CONFIG, keyRingId: ''}),
        /keyRingId is empty/,
      );

      const forbiddenGet: KmsRequestFn = async () => {
        throw httpError(403, 'Forbidden');
      };
      await assert.rejects(() => ensureKeyRing(forbiddenGet, CONFIG), {
        status: 403,
      });

      const serverErrorPost: KmsRequestFn = async opts => {
        if (opts.method === 'GET') {
          throw httpError(404);
        }
        throw httpError(500, 'Internal Error');
      };
      await assert.rejects(() => ensureKeyRing(serverErrorPost, CONFIG), {
        status: 500,
      });
    });
  });

  describe('ensureCryptoKey', () => {
    it('reuses an existing ENABLED CryptoKey without calling POST', async () => {
      const calls: KmsRequestOptions[] = [];
      const request: KmsRequestFn = async <T>(opts: KmsRequestOptions) => {
        calls.push(opts);
        return {
          name: buildKmsKeyName(CONFIG, KMS_PRIMARY_CRYPTO_KEY_ID),
          primary: {
            name: PRIMARY_VERSION_NAME,
            state: 'ENABLED',
          },
        } as T;
      };

      const versionName = await ensureCryptoKey(
        request,
        CONFIG,
        KMS_PRIMARY_CRYPTO_KEY_ID,
      );

      assert.strictEqual(versionName, PRIMARY_VERSION_NAME);
      assert.strictEqual(calls.length, 1);
      assert.deepStrictEqual(calls[0], {
        method: 'GET',
        uri: PRIMARY_KEY_URL,
      });
    });

    it('creates the CryptoKey when GET returns 404', async () => {
      const calls: KmsRequestOptions[] = [];
      const request: KmsRequestFn = async <T>(opts: KmsRequestOptions) => {
        calls.push(opts);
        if (opts.method === 'GET') {
          throw httpError(404);
        }
        return {
          primary: {
            name: PRIMARY_VERSION_NAME,
            state: 'ENABLED',
          },
        } as T;
      };

      const versionName = await ensureCryptoKey(
        request,
        CONFIG,
        KMS_PRIMARY_CRYPTO_KEY_ID,
      );

      assert.strictEqual(versionName, PRIMARY_VERSION_NAME);
      assert.strictEqual(calls.length, 2);
      assert.deepStrictEqual(calls[1], {
        method: 'POST',
        uri: `${KEY_RING_URL}/cryptoKeys`,
        qs: {cryptoKeyId: KMS_PRIMARY_CRYPTO_KEY_ID},
        json: {purpose: 'ENCRYPT_DECRYPT'},
      });
    });

    it('recovers from HTTP 409 on POST by re-fetching the existing CryptoKey', async () => {
      let getAttempts = 0;
      const version2Name = `${buildKmsKeyName(CONFIG, KMS_PRIMARY_CRYPTO_KEY_ID)}/cryptoKeyVersions/2`;
      const request: KmsRequestFn = async <T>(opts: KmsRequestOptions) => {
        if (opts.method === 'GET') {
          getAttempts++;
          if (getAttempts === 1) {
            throw httpError(404);
          }
          return {
            primary: {
              name: version2Name,
              state: 'ENABLED',
            },
          } as T;
        }
        throw httpError(409);
      };

      const versionName = await ensureCryptoKey(
        request,
        CONFIG,
        KMS_PRIMARY_CRYPTO_KEY_ID,
      );

      assert.strictEqual(versionName, version2Name);
      assert.strictEqual(getAttempts, 2);
    });

    it('fails closed when the CryptoKey has no ENABLED primary version', async () => {
      const disabledKeyRequest: KmsRequestFn = async <T>() =>
        ({
          primary: {
            name: PRIMARY_VERSION_NAME,
            state: 'DISABLED',
          },
        }) as T;

      await assert.rejects(
        () =>
          ensureCryptoKey(
            disabledKeyRequest,
            CONFIG,
            KMS_PRIMARY_CRYPTO_KEY_ID,
          ),
        /no ENABLED primary version \(state: DISABLED\)/,
      );

      const missingPrimaryRequest: KmsRequestFn = async <T>() => ({}) as T;
      await assert.rejects(
        () =>
          ensureCryptoKey(
            missingPrimaryRequest,
            CONFIG,
            KMS_PRIMARY_CRYPTO_KEY_ID,
          ),
        /no ENABLED primary version \(state: missing\)/,
      );
    });

    it('fails closed on non-404 GET or non-409 POST errors', async () => {
      const forbiddenGet: KmsRequestFn = async () => {
        throw httpError(403);
      };
      await assert.rejects(
        () => ensureCryptoKey(forbiddenGet, CONFIG, KMS_PRIMARY_CRYPTO_KEY_ID),
        {status: 403},
      );

      const badPost: KmsRequestFn = async opts => {
        if (opts.method === 'GET') {
          throw httpError(404);
        }
        throw httpError(500);
      };
      await assert.rejects(
        () => ensureCryptoKey(badPost, CONFIG, KMS_PRIMARY_CRYPTO_KEY_ID),
        {status: 500},
      );
    });
  });

  describe('ensureCryptoKeyIamBinding', () => {
    const SA_EMAIL = 'service-123@gs-project-accounts.iam.gserviceaccount.com';
    const SA_MEMBER = `serviceAccount:${SA_EMAIL}`;

    it('skips setIamPolicy when the service account is already bound unconditionally', async () => {
      const calls: KmsRequestOptions[] = [];
      const request: KmsRequestFn = async <T>(opts: KmsRequestOptions) => {
        calls.push(opts);
        return {
          etag: 'etag-1',
          bindings: [
            {
              role: KMS_ENCRYPTER_DECRYPTER_ROLE,
              members: ['user:other@example.com', SA_MEMBER],
            },
          ],
        } as T;
      };

      await ensureCryptoKeyIamBinding(
        request,
        CONFIG,
        KMS_PRIMARY_CRYPTO_KEY_ID,
        SA_EMAIL,
      );

      assert.strictEqual(calls.length, 1);
      assert.deepStrictEqual(calls[0], {
        method: 'GET',
        uri: `${PRIMARY_KEY_URL}:getIamPolicy`,
        qs: {'options.requestedPolicyVersion': '3'},
      });
    });

    it('adds a new binding with members as an array while preserving existing bindings and etag', async () => {
      const calls: KmsRequestOptions[] = [];
      const existingPolicy: KmsIamPolicy = {
        etag: 'etag-abc',
        bindings: [
          {
            role: 'roles/cloudkms.viewer',
            members: ['group:auditors@example.com'],
          },
        ],
      };
      const request: KmsRequestFn = async <T>(opts: KmsRequestOptions) => {
        calls.push(opts);
        if (opts.method === 'GET') {
          return existingPolicy as T;
        }
        return {} as T;
      };

      await ensureCryptoKeyIamBinding(
        request,
        CONFIG,
        KMS_PRIMARY_CRYPTO_KEY_ID,
        SA_EMAIL,
      );

      assert.strictEqual(calls.length, 2);
      assert.deepStrictEqual(calls[1], {
        method: 'POST',
        uri: `${PRIMARY_KEY_URL}:setIamPolicy`,
        json: {
          policy: {
            etag: 'etag-abc',
            bindings: [
              {
                role: 'roles/cloudkms.viewer',
                members: ['group:auditors@example.com'],
              },
              {
                role: KMS_ENCRYPTER_DECRYPTER_ROLE,
                members: [SA_MEMBER],
              },
            ],
          },
        },
      });
    });

    it('appends to an existing unconditional role binding without mutating conditional bindings', async () => {
      const calls: KmsRequestOptions[] = [];
      const existingPolicy: KmsIamPolicy = {
        etag: 'etag-cond',
        version: 3,
        bindings: [
          {
            role: KMS_ENCRYPTER_DECRYPTER_ROLE,
            members: [SA_MEMBER],
            condition: {
              title: 'temp',
              expression: 'request.time < timestamp("2020-01-01T00:00:00Z")',
            },
          },
          {
            role: KMS_ENCRYPTER_DECRYPTER_ROLE,
            members: ['serviceAccount:other@example.com'],
          },
        ],
      };
      const request: KmsRequestFn = async <T>(opts: KmsRequestOptions) => {
        calls.push(opts);
        if (opts.method === 'GET') {
          return existingPolicy as T;
        }
        return {} as T;
      };

      await ensureCryptoKeyIamBinding(
        request,
        CONFIG,
        KMS_PRIMARY_CRYPTO_KEY_ID,
        SA_EMAIL,
      );

      assert.strictEqual(calls.length, 2);
      assert.deepStrictEqual(calls[0], {
        method: 'GET',
        uri: `${PRIMARY_KEY_URL}:getIamPolicy`,
        qs: {'options.requestedPolicyVersion': '3'},
      });
      assert.deepStrictEqual(calls[1].json, {
        policy: {
          etag: 'etag-cond',
          version: 3,
          bindings: [
            existingPolicy.bindings![0],
            {
              role: KMS_ENCRYPTER_DECRYPTER_ROLE,
              members: ['serviceAccount:other@example.com', SA_MEMBER],
            },
          ],
        },
      });
    });

    it('handles an existing unconditional role binding with missing members array', async () => {
      const calls: KmsRequestOptions[] = [];
      const request: KmsRequestFn = async <T>(opts: KmsRequestOptions) => {
        calls.push(opts);
        if (opts.method === 'GET') {
          return {
            etag: 'etag-empty-members',
            bindings: [{role: KMS_ENCRYPTER_DECRYPTER_ROLE}],
          } as T;
        }
        return {} as T;
      };

      await ensureCryptoKeyIamBinding(
        request,
        CONFIG,
        KMS_PRIMARY_CRYPTO_KEY_ID,
        SA_EMAIL,
      );

      assert.strictEqual(calls.length, 2);
      assert.deepStrictEqual(calls[1].json, {
        policy: {
          etag: 'etag-empty-members',
          bindings: [
            {
              role: KMS_ENCRYPTER_DECRYPTER_ROLE,
              members: [SA_MEMBER],
            },
          ],
        },
      });
    });

    it('retries once on HTTP 409 etag conflict and succeeds if another run already added the binding', async () => {
      let getCount = 0;
      let postCount = 0;
      const request: KmsRequestFn = async <T>(opts: KmsRequestOptions) => {
        if (opts.method === 'GET') {
          getCount++;
          if (getCount === 1) {
            return {etag: 'etag-1', bindings: []} as T;
          }
          return {
            etag: 'etag-2',
            bindings: [
              {
                role: KMS_ENCRYPTER_DECRYPTER_ROLE,
                members: [SA_MEMBER],
              },
            ],
          } as T;
        }
        postCount++;
        throw httpError(409, 'Concurrent policy change');
      };

      await ensureCryptoKeyIamBinding(
        request,
        CONFIG,
        KMS_PRIMARY_CRYPTO_KEY_ID,
        SA_EMAIL,
      );

      assert.strictEqual(getCount, 2);
      assert.strictEqual(postCount, 1);
    });

    it('fails closed on non-409 setIamPolicy errors and exhausted 409 retries', async () => {
      const forbiddenPost: KmsRequestFn = async <T>(
        opts: KmsRequestOptions,
      ) => {
        if (opts.method === 'GET') {
          return {bindings: []} as T;
        }
        throw httpError(403);
      };
      await assert.rejects(
        () =>
          ensureCryptoKeyIamBinding(
            forbiddenPost,
            CONFIG,
            KMS_PRIMARY_CRYPTO_KEY_ID,
            SA_EMAIL,
          ),
        {status: 403},
      );

      const persistentConflict: KmsRequestFn = async <T>(
        opts: KmsRequestOptions,
      ) => {
        if (opts.method === 'GET') {
          return {etag: 'stale', bindings: []} as T;
        }
        throw httpError(409);
      };
      await assert.rejects(
        () =>
          ensureCryptoKeyIamBinding(
            persistentConflict,
            CONFIG,
            KMS_PRIMARY_CRYPTO_KEY_ID,
            SA_EMAIL,
          ),
        {status: 409},
      );
    });
  });
});
