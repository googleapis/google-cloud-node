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
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {describe, it, before, after, beforeEach, afterEach} from 'mocha';
import Module from 'module';
import * as sinon from 'sinon';
import {
  Compute,
  DEFAULT_UNIVERSE,
  GoogleAuth,
  JWT,
  JWTInput,
  OAuth2Client,
  PassThroughClient,
} from 'google-auth-library';
import {
  assertUniverseDomain,
  buildGoogleAuthOptions,
  isCustomEndpoint,
  normalizeUniverseDomain,
  resolveConfiguredUniverseDomain,
  sanitizeEndpoint,
  assertUniverseDomainIfKnown,
  signBlob,
} from '../src/util.js';

const utilPath = require.resolve('../src/util.js');

function loadFreshUtil(): typeof import('../src/util.js') {
  delete require.cache[utilPath];
  return module.require(utilPath);
}

describe('util lazy imports', () => {
  let originalRequire: typeof Module.prototype.require;
  let originalUtilCacheEntry: NodeModule | undefined;

  before(() => {
    originalUtilCacheEntry = require.cache[utilPath];
  });

  after(() => {
    if (originalUtilCacheEntry) {
      require.cache[utilPath] = originalUtilCacheEntry;
    } else {
      delete require.cache[utilPath];
    }
  });

  beforeEach(() => {
    originalRequire = Module.prototype.require;
  });

  afterEach(() => {
    Module.prototype.require = originalRequire;
  });

  describe('getMime', () => {
    describe('Promise caching', () => {
      it('should return the identical promise instance for concurrent calls', async () => {
        const util = loadFreshUtil();
        const p1 = util.getMime();
        const p2 = util.getMime();
        assert.strictEqual(p1, p2);

        const [mime1, mime2] = await Promise.all([p1, p2]);
        assert.strictEqual(mime1, mime2);
      });

      it('should return the identical promise instance for sequential calls after resolution', async () => {
        const util = loadFreshUtil();
        const p1 = util.getMime();
        const mime1 = await p1;

        const p2 = util.getMime();
        assert.strictEqual(p2, p1);

        const mime2 = await p2;
        assert.strictEqual(mime2, mime1);
      });

      it('should resolve to a functional mime module with expected methods', async () => {
        const util = loadFreshUtil();
        const mime = await util.getMime();

        assert.ok(mime);
        assert.strictEqual(typeof mime.getType, 'function');
        assert.strictEqual(mime.getType('file.txt'), 'text/plain');
        assert.strictEqual(mime.getType('photo.png'), 'image/png');
        assert.strictEqual(mime.getType('archive.zip'), 'application/zip');
        assert.strictEqual(
          mime.getType('unknown.nonexistentextension123'),
          null,
        );
      });
    });

    describe('Error recovery', () => {
      it('should reset the cached promise and allow recovery on subsequent call if import fails', async () => {
        const util = loadFreshUtil();
        let shouldFail = true;

        Module.prototype.require = Object.assign(function (
          this: NodeModule,
          request: string,
        ) {
          if (request === 'mime' && shouldFail) {
            throw new Error('Simulated mime import failure');
          }
          return originalRequire.call(this, request);
        }, originalRequire);

        await assert.rejects(
          async () => {
            await util.getMime();
          },
          {
            message: 'Simulated mime import failure',
          },
        );

        // Verify recovery: after error is resolved, next call creates a new promise and succeeds
        shouldFail = false;
        const pRecovered = util.getMime();
        const mimeRecovered = await pRecovered;

        assert.ok(mimeRecovered);
        assert.strictEqual(typeof mimeRecovered.getType, 'function');
        assert.strictEqual(
          mimeRecovered.getType('test.json'),
          'application/json',
        );

        // Subsequent call should now cache and return the recovered promise
        assert.strictEqual(util.getMime(), pRecovered);
      });
    });
  });

  describe('getPLimit', () => {
    describe('Promise caching', () => {
      it('should return the identical promise instance for concurrent calls', async () => {
        const util = loadFreshUtil();
        const p1 = util.getPLimit();
        const p2 = util.getPLimit();
        assert.strictEqual(p1, p2);

        const [pLimit1, pLimit2] = await Promise.all([p1, p2]);
        assert.strictEqual(pLimit1, pLimit2);
      });

      it('should return the identical promise instance for sequential calls after resolution', async () => {
        const util = loadFreshUtil();
        const p1 = util.getPLimit();
        const pLimit1 = await p1;

        const p2 = util.getPLimit();
        assert.strictEqual(p2, p1);

        const pLimit2 = await p2;
        assert.strictEqual(pLimit2, pLimit1);
      });

      it('should resolve to a functional p-limit function that throttles concurrency', async () => {
        const util = loadFreshUtil();
        const pLimit = await util.getPLimit();

        assert.ok(pLimit);
        assert.strictEqual(typeof pLimit, 'function');

        const concurrency = 2;
        const limit = pLimit(concurrency);
        let active = 0;
        let maxActive = 0;

        const runTask = async (durationMs: number) => {
          return limit(async () => {
            active++;
            maxActive = Math.max(maxActive, active);
            await new Promise(resolve => setTimeout(resolve, durationMs));
            active--;
          });
        };

        await Promise.all([
          runTask(20),
          runTask(20),
          runTask(20),
          runTask(20),
          runTask(20),
        ]);

        assert.strictEqual(maxActive, concurrency);
      });
    });

    describe('Error recovery', () => {
      it('should reset the cached promise and allow recovery on subsequent call if import fails', async () => {
        const util = loadFreshUtil();
        let shouldFail = true;

        Module.prototype.require = Object.assign(function (
          this: NodeModule,
          request: string,
        ) {
          if (request === 'p-limit' && shouldFail) {
            throw new Error('Simulated p-limit import failure');
          }
          return originalRequire.call(this, request);
        }, originalRequire);

        await assert.rejects(
          async () => {
            await util.getPLimit();
          },
          {
            message: 'Simulated p-limit import failure',
          },
        );

        // Verify recovery: after error is resolved, next call creates a new promise and succeeds
        shouldFail = false;
        const pRecovered = util.getPLimit();
        const pLimitRecovered = await pRecovered;

        assert.ok(pLimitRecovered);
        assert.strictEqual(typeof pLimitRecovered, 'function');

        const limit = pLimitRecovered(1);
        const result = await limit(() => Promise.resolve('recovered'));
        assert.strictEqual(result, 'recovered');

        // Subsequent call should now cache and return the recovered promise
        assert.strictEqual(util.getPLimit(), pRecovered);
      });
    });
  });
});

describe('universe domain', () => {
  const OTHER_UNIVERSE = 'example-universe.test';
  const MISMATCH =
    /does not match the universe domain found in the credentials/;
  let sandbox: sinon.SinonSandbox;

  function serviceAccount(universeDomain?: string): JWTInput {
    return {
      type: 'service_account',
      client_email: 'test@example.iam.gserviceaccount.com',
      private_key: 'not-a-real-key',
      ...(universeDomain ? {universe_domain: universeDomain} : {}),
    };
  }

  function authFor(credentials: object) {
    return new GoogleAuth({credentials: credentials as JWTInput});
  }

  beforeEach(() => {
    sandbox = sinon.createSandbox();
  });

  afterEach(() => {
    sandbox.restore();
  });

  describe('assertUniverseDomain', () => {
    it('should accept credentials of the configured universe domain', async () => {
      await assertUniverseDomain(
        authFor(serviceAccount(OTHER_UNIVERSE)),
        OTHER_UNIVERSE,
      );
      await assertUniverseDomain(
        authFor(serviceAccount(DEFAULT_UNIVERSE)),
        DEFAULT_UNIVERSE,
      );
    });

    it('should reject credentials of another universe domain', async () => {
      await assert.rejects(
        assertUniverseDomain(
          authFor(serviceAccount(OTHER_UNIVERSE)),
          DEFAULT_UNIVERSE,
        ),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            `The configured universe domain (${DEFAULT_UNIVERSE}) does not match the universe domain found in the credentials (${OTHER_UNIVERSE}). ` +
              "If you haven't configured the universe domain explicitly, googleapis.com is the default.",
          );
          assert.strictEqual(err.message.includes('apiEndpoint'), false);
          return true;
        },
      );
      await assert.rejects(
        assertUniverseDomain(
          authFor(serviceAccount(DEFAULT_UNIVERSE)),
          OTHER_UNIVERSE,
        ),
        MISMATCH,
      );
    });

    it('should include custom-endpoint guidance hint only when showCustomEndpointHint is true', async () => {
      await assert.rejects(
        assertUniverseDomain(
          authFor(serviceAccount(OTHER_UNIVERSE)),
          DEFAULT_UNIVERSE,
          {showCustomEndpointHint: true},
        ),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /Setting apiEndpoint does not configure the universe domain; also set universeDomain or GOOGLE_CLOUD_UNIVERSE_DOMAIN alongside apiEndpoint\./,
          );
          return true;
        },
      );

      await assert.rejects(
        assertUniverseDomain(
          authFor(serviceAccount(OTHER_UNIVERSE)),
          DEFAULT_UNIVERSE,
          {showCustomEndpointHint: false},
        ),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.strictEqual(err.message.includes('apiEndpoint'), false);
          return true;
        },
      );
    });

    it('should treat a credential file without a universe domain as the default one', async () => {
      await assertUniverseDomain(authFor(serviceAccount()), DEFAULT_UNIVERSE);
      await assert.rejects(
        assertUniverseDomain(authFor(serviceAccount()), OTHER_UNIVERSE),
        MISMATCH,
      );
    });

    it('should use the source credentials of an impersonation file', async () => {
      const file = {
        type: 'impersonated_service_account',
        service_account_impersonation_url: `https://iamcredentials.${OTHER_UNIVERSE}/v1/projects/-/serviceAccounts/target@example.iam.gserviceaccount.com:generateAccessToken`,
        source_credentials: serviceAccount(OTHER_UNIVERSE),
      };

      await assertUniverseDomain(authFor(file), OTHER_UNIVERSE);
      await assert.rejects(
        assertUniverseDomain(authFor(file), DEFAULT_UNIVERSE),
        MISMATCH,
      );
    });

    it('should read a universe domain named in camel case', async () => {
      const credentials = {
        type: 'external_account',
        audience:
          '//iam.googleapis.com/projects/1/locations/global/workloadIdentityPools/pool/providers/provider',
        subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
        token_url: `https://sts.${OTHER_UNIVERSE}/v1/token`,
        credential_source: {file: '/path/to/token'},
        universeDomain: OTHER_UNIVERSE,
      };

      await assertUniverseDomain(authFor(credentials), OTHER_UNIVERSE);
      await assert.rejects(
        assertUniverseDomain(authFor(credentials), DEFAULT_UNIVERSE),
        MISMATCH,
      );
    });

    it('should use the universe domain reported by the auth client', async () => {
      const auth = new GoogleAuth({
        authClient: new OAuth2Client({universeDomain: OTHER_UNIVERSE}),
      });

      await assertUniverseDomain(auth, OTHER_UNIVERSE);
      await assert.rejects(
        assertUniverseDomain(auth, DEFAULT_UNIVERSE),
        MISMATCH,
      );
    });

    it('should use the universe domain of the client, not the one given to its auth object', async () => {
      const auth = new GoogleAuth({
        authClient: new OAuth2Client(),
        universeDomain: OTHER_UNIVERSE,
      });

      await assertUniverseDomain(auth, DEFAULT_UNIVERSE);
      await assert.rejects(
        assertUniverseDomain(auth, OTHER_UNIVERSE),
        MISMATCH,
      );
    });

    it('should verify a client used without an auth object', async () => {
      await assertUniverseDomain(new OAuth2Client(), DEFAULT_UNIVERSE);
      await assert.rejects(
        assertUniverseDomain(new OAuth2Client(), OTHER_UNIVERSE),
        MISMATCH,
      );
    });

    it('should verify an auth object held as the client of another one', async () => {
      const auth = {
        getClient: async () => authFor(serviceAccount(OTHER_UNIVERSE)),
      };

      await assertUniverseDomain(auth, OTHER_UNIVERSE);
      await assert.rejects(
        assertUniverseDomain(auth, DEFAULT_UNIVERSE),
        MISMATCH,
      );
    });

    it('should accept a custom object that does not report a universe domain', async () => {
      const client = {request: async () => ({})};

      await assertUniverseDomain(client, OTHER_UNIVERSE);
      await assertUniverseDomain(
        {getClient: async () => client},
        OTHER_UNIVERSE,
      );
      await assertUniverseDomain(undefined, OTHER_UNIVERSE);
    });

    it('should reject a custom object that reports another universe domain', async () => {
      const client = {
        request: async () => ({}),
        universeDomain: OTHER_UNIVERSE,
      };

      await assert.rejects(
        assertUniverseDomain(client, DEFAULT_UNIVERSE),
        MISMATCH,
      );
    });

    it('should accept a client that sends no credentials', async () => {
      const auth = new GoogleAuth({authClient: new PassThroughClient()});

      await assertUniverseDomain(auth, OTHER_UNIVERSE);
    });

    it('should accept a client that sends no credentials created by another copy of the auth library', async () => {
      // Has the name of the class, without being an instance of it.
      const client = new (class PassThroughClient {
        universeDomain = DEFAULT_UNIVERSE;
      })();

      await assertUniverseDomain(
        {getClient: async () => client},
        OTHER_UNIVERSE,
      );
    });

    it('should ignore jsonContent for an API-key-only JWT while still validating client.universeDomain', async () => {
      const apiKeyJwt = new JWT({
        apiKey: 'test-api-key',
        universeDomain: OTHER_UNIVERSE,
      });
      const auth = {
        getClient: async () => apiKeyJwt,
        jsonContent: serviceAccount(DEFAULT_UNIVERSE),
      };

      await assertUniverseDomain(auth, OTHER_UNIVERSE);
      await assert.rejects(
        assertUniverseDomain(auth, DEFAULT_UNIVERSE),
        MISMATCH,
      );
      await assert.rejects(
        assertUniverseDomain(auth, OTHER_UNIVERSE, {
          validateApiKeyFallbackCredentials: true,
        }),
        MISMATCH,
      );
    });

    it('should recognize an API-key-only JWT created by another copy of the auth library', async () => {
      const client = new (class JWT {
        apiKey = 'test-api-key';
        universeDomain = OTHER_UNIVERSE;
      })();
      const auth = {
        getClient: async () => client,
        jsonContent: serviceAccount(DEFAULT_UNIVERSE),
      };

      await assertUniverseDomain(auth, OTHER_UNIVERSE);
      await assert.rejects(
        assertUniverseDomain(auth, DEFAULT_UNIVERSE),
        MISMATCH,
      );
      await assert.rejects(
        assertUniverseDomain(auth, OTHER_UNIVERSE, {
          validateApiKeyFallbackCredentials: true,
        }),
        MISMATCH,
      );
    });

    it('should still validate jsonContent when a JWT has non-API-key credentials or blank apiKey', async () => {
      const cases: Array<{name: string; makeClient: () => JWT}> = [
        {
          name: 'whitespace apiKey',
          makeClient: () =>
            new JWT({apiKey: '   ', universeDomain: OTHER_UNIVERSE}),
        },
        {
          name: 'email',
          makeClient: () =>
            new JWT({
              apiKey: 'test-api-key',
              email: 'sa@example.iam.gserviceaccount.com',
              universeDomain: OTHER_UNIVERSE,
            }),
        },
        {
          name: 'key',
          makeClient: () =>
            new JWT({
              apiKey: 'test-api-key',
              key: 'fake-key',
              universeDomain: OTHER_UNIVERSE,
            }),
        },
        {
          name: 'keyFile',
          makeClient: () =>
            new JWT({
              apiKey: 'test-api-key',
              keyFile: '/path/to/key.pem',
              universeDomain: OTHER_UNIVERSE,
            }),
        },
        {
          name: 'subject',
          makeClient: () =>
            new JWT({
              apiKey: 'test-api-key',
              subject: 'user@example.com',
              universeDomain: OTHER_UNIVERSE,
            }),
        },
        {
          name: 'keyId',
          makeClient: () =>
            new JWT({
              apiKey: 'test-api-key',
              keyId: 'key-id',
              universeDomain: OTHER_UNIVERSE,
            }),
        },
        {
          name: 'clientId',
          makeClient: () =>
            new JWT({
              apiKey: 'test-api-key',
              clientId: 'oauth-client-id',
              universeDomain: OTHER_UNIVERSE,
            }),
        },
        {
          name: 'clientSecret',
          makeClient: () =>
            new JWT({
              apiKey: 'test-api-key',
              clientSecret: 'oauth-client-secret',
              universeDomain: OTHER_UNIVERSE,
            }),
        },
        {
          name: 'refreshHandler',
          makeClient: () => {
            const client = new JWT({
              apiKey: 'test-api-key',
              universeDomain: OTHER_UNIVERSE,
            });
            client.refreshHandler = async () => ({
              access_token: 'tok',
              expiry_date: Date.now() + 60_000,
            });
            return client;
          },
        },
        {
          name: 'credentials.access_token',
          makeClient: () => {
            const client = new JWT({
              apiKey: 'test-api-key',
              universeDomain: OTHER_UNIVERSE,
            });
            client.setCredentials({access_token: 'tok'});
            return client;
          },
        },
        {
          name: 'credentials.id_token',
          makeClient: () => {
            const client = new JWT({
              apiKey: 'test-api-key',
              universeDomain: OTHER_UNIVERSE,
            });
            client.setCredentials({id_token: 'id-tok'});
            return client;
          },
        },
        {
          name: 'non-placeholder credentials.refresh_token',
          makeClient: () => {
            const client = new JWT({
              apiKey: 'test-api-key',
              universeDomain: OTHER_UNIVERSE,
            });
            client.setCredentials({refresh_token: 'real-refresh-token'});
            return client;
          },
        },
      ];

      for (const {name, makeClient} of cases) {
        const auth = {
          getClient: async () => makeClient(),
          jsonContent: serviceAccount(DEFAULT_UNIVERSE),
        };
        await assert.rejects(
          assertUniverseDomain(auth, OTHER_UNIVERSE),
          MISMATCH,
          `expected jsonContent mismatch for ${name}`,
        );
      }
    });

    describe('credentials of a VM', () => {
      let lookup: sinon.SinonStub;

      beforeEach(() => {
        lookup = sandbox.stub(
          GoogleAuth.prototype,
          'getUniverseDomainFromMetadataServer',
        );
      });

      it('should use the universe domain reported by the metadata server', async () => {
        lookup.resolves(OTHER_UNIVERSE);

        await assertUniverseDomain(
          new GoogleAuth({authClient: new Compute()}),
          OTHER_UNIVERSE,
        );
        await assert.rejects(
          assertUniverseDomain(
            new GoogleAuth({authClient: new Compute()}),
            DEFAULT_UNIVERSE,
          ),
          MISMATCH,
        );
      });

      it('should not use the universe domain given to the credentials of the VM', async () => {
        lookup.resolves(DEFAULT_UNIVERSE);
        const auth = new GoogleAuth({
          authClient: new Compute({universeDomain: OTHER_UNIVERSE}),
          universeDomain: OTHER_UNIVERSE,
        });

        await assertUniverseDomain(auth, DEFAULT_UNIVERSE);
        await assert.rejects(
          assertUniverseDomain(auth, OTHER_UNIVERSE),
          MISMATCH,
        );
      });

      it('should recognise credentials of a VM created by another copy of the auth library', async () => {
        lookup.resolves(OTHER_UNIVERSE);
        // Has the name of the class, without being an instance of it.
        const client = new (class Compute {
          universeDomain = DEFAULT_UNIVERSE;
        })();
        const auth = {getClient: async () => client};

        await assertUniverseDomain(auth, OTHER_UNIVERSE);
        await assert.rejects(
          assertUniverseDomain(auth, DEFAULT_UNIVERSE),
          MISMATCH,
        );
      });

      it('should share one read of the universe domain for the same credentials', async () => {
        lookup.resolves(DEFAULT_UNIVERSE);
        const auth = new GoogleAuth({authClient: new Compute()});

        await Promise.all([
          assertUniverseDomain(auth, DEFAULT_UNIVERSE),
          assertUniverseDomain(auth, DEFAULT_UNIVERSE),
        ]);
        await assertUniverseDomain(auth, DEFAULT_UNIVERSE);

        assert.strictEqual(lookup.callCount, 1);
      });

      it('should reject when the metadata server cannot be read', async () => {
        lookup.rejects(new Error('unavailable'));
        const auth = new GoogleAuth({authClient: new Compute()});

        await assert.rejects(
          assertUniverseDomain(auth, DEFAULT_UNIVERSE),
          /Unable to read the universe domain from the metadata server: unavailable/,
        );

        // A failed read is not remembered.
        lookup.resolves(DEFAULT_UNIVERSE);
        await assertUniverseDomain(auth, DEFAULT_UNIVERSE);
      });

      it('should normalize valid VM metadata server responses and still reject whitespace-only ones', async () => {
        lookup.resolves(` ${OTHER_UNIVERSE}\n`);
        const auth = new GoogleAuth({authClient: new Compute()});

        await assertUniverseDomain(auth, OTHER_UNIVERSE);

        lookup.resolves('   ');
        const badVmAuth = new GoogleAuth({authClient: new Compute()});
        await assert.rejects(
          assertUniverseDomain(badVmAuth, DEFAULT_UNIVERSE),
          MISMATCH,
        );
      });
    });

    it('should reject credentials reporting empty, whitespace-only, or padded universe domains', async () => {
      await assert.rejects(
        assertUniverseDomain(
          new OAuth2Client({universeDomain: ''}),
          DEFAULT_UNIVERSE,
        ),
        MISMATCH,
      );
      await assert.rejects(
        assertUniverseDomain(
          new OAuth2Client({universeDomain: '   '}),
          DEFAULT_UNIVERSE,
        ),
        MISMATCH,
      );
      await assert.rejects(
        assertUniverseDomain(
          new OAuth2Client({universeDomain: ` ${OTHER_UNIVERSE} `}),
          OTHER_UNIVERSE,
        ),
        MISMATCH,
      );
      await assert.rejects(
        assertUniverseDomain(
          authFor({
            type: 'service_account',
            client_email: 'test@example.iam.gserviceaccount.com',
            private_key: 'not-a-real-key',
            universe_domain: '   ',
          }),
          DEFAULT_UNIVERSE,
        ),
        MISMATCH,
      );
    });
  });

  describe('assertUniverseDomainIfKnown', () => {
    it('should reject credentials of another universe domain', async () => {
      await assert.rejects(
        assertUniverseDomainIfKnown(
          authFor(serviceAccount(OTHER_UNIVERSE)),
          DEFAULT_UNIVERSE,
        ),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.strictEqual(err.message.includes('apiEndpoint'), false);
          return true;
        },
      );
    });

    it('should include custom-endpoint guidance hint when showCustomEndpointHint is true', async () => {
      await assert.rejects(
        assertUniverseDomainIfKnown(
          authFor(serviceAccount(OTHER_UNIVERSE)),
          DEFAULT_UNIVERSE,
          {showCustomEndpointHint: true},
        ),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /Setting apiEndpoint does not configure the universe domain; also set universeDomain or GOOGLE_CLOUD_UNIVERSE_DOMAIN alongside apiEndpoint\./,
          );
          return true;
        },
      );
    });

    it('should accept an auth object that finds no credentials', async () => {
      const auth = new GoogleAuth();
      sandbox
        .stub(auth, 'getClient')
        .rejects(new Error('Could not load the default credentials.'));

      await assertUniverseDomainIfKnown(auth, DEFAULT_UNIVERSE);
      await assertUniverseDomainIfKnown(auth, OTHER_UNIVERSE);
    });

    it('should accept a VM when the metadata server cannot be read', async () => {
      sandbox
        .stub(GoogleAuth.prototype, 'getUniverseDomainFromMetadataServer')
        .rejects(new Error('unavailable'));

      await assertUniverseDomainIfKnown(
        new GoogleAuth({authClient: new Compute()}),
        DEFAULT_UNIVERSE,
      );
    });
  });

  describe('signBlob', () => {
    it('should sign with the IAM endpoint of the configured universe domain', async () => {
      const auth = authFor(serviceAccount(OTHER_UNIVERSE));
      const sign = sandbox.stub(auth, 'sign').resolves('signature');

      const signature = await signBlob(auth, OTHER_UNIVERSE, 'data');

      assert.strictEqual(signature, 'signature');
      assert.deepStrictEqual(sign.firstCall.args, [
        'data',
        `https://iamcredentials.${OTHER_UNIVERSE}/v1/projects/-/serviceAccounts/`,
      ]);
    });

    it('should build the IAM endpoint from the normalized universe domain', async () => {
      const auth = authFor(serviceAccount(OTHER_UNIVERSE));
      const sign = sandbox.stub(auth, 'sign').resolves('signature');

      await signBlob(auth, ` ${OTHER_UNIVERSE} `, 'data');

      assert.deepStrictEqual(sign.firstCall.args, [
        'data',
        `https://iamcredentials.${OTHER_UNIVERSE}/v1/projects/-/serviceAccounts/`,
      ]);
    });

    it('should sign with a custom endpoint when one is given', async () => {
      const auth = authFor(serviceAccount());
      const sign = sandbox.stub(auth, 'sign').resolves('signature');

      await signBlob(auth, DEFAULT_UNIVERSE, 'data', 'https://my-endpoint.com');

      assert.deepStrictEqual(sign.firstCall.args, [
        'data',
        'https://my-endpoint.com',
      ]);
    });

    it('should not sign with credentials of another universe domain', async () => {
      const auth = authFor(serviceAccount(OTHER_UNIVERSE));
      const sign = sandbox.stub(auth, 'sign').resolves('signature');

      await assert.rejects(
        signBlob(auth, DEFAULT_UNIVERSE, 'data'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.strictEqual(err.message.includes('apiEndpoint'), false);
          return true;
        },
      );
      await assert.rejects(
        signBlob(auth, DEFAULT_UNIVERSE, 'data', undefined, {
          showCustomEndpointHint: true,
        }),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /Setting apiEndpoint does not configure the universe domain; also set universeDomain or GOOGLE_CLOUD_UNIVERSE_DOMAIN alongside apiEndpoint\./,
          );
          return true;
        },
      );
      assert.strictEqual(sign.called, false);
    });

    it('should reject signBlob when API-key-only GoogleAuth has mismatched jsonContent from GOOGLE_APPLICATION_CREDENTIALS', async () => {
      const envKeys = [
        'GOOGLE_APPLICATION_CREDENTIALS',
        'google_application_credentials',
        'GOOGLE_CLOUD_PROJECT',
        'google_cloud_project',
        'GCLOUD_PROJECT',
        'gcloud_project',
      ] as const;
      const savedEnv = Object.fromEntries(
        envKeys.map(k => [k, process.env[k]]),
      );
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcs-sign-gac-'));
      const defaultAdcFile = path.join(tmpDir, 'default-adc.json');
      const otherAdcFile = path.join(tmpDir, 'other-adc.json');
      try {
        fs.writeFileSync(
          defaultAdcFile,
          JSON.stringify({
            ...serviceAccount(DEFAULT_UNIVERSE),
            project_id: 'default-proj',
          }),
        );
        fs.writeFileSync(
          otherAdcFile,
          JSON.stringify({
            ...serviceAccount(OTHER_UNIVERSE),
            project_id: 'other-proj',
          }),
        );
        for (const k of envKeys) {
          delete process.env[k];
        }

        // Non-default target with default-universe ADC file
        process.env.GOOGLE_APPLICATION_CREDENTIALS = defaultAdcFile;
        const nonDefaultAuth = new GoogleAuth(
          buildGoogleAuthOptions({apiKey: 'test-api-key'}, OTHER_UNIVERSE),
        );
        const sign1 = sandbox.stub(nonDefaultAuth, 'sign');
        await assert.rejects(
          signBlob(nonDefaultAuth, OTHER_UNIVERSE, 'data'),
          MISMATCH,
        );
        assert.ok(nonDefaultAuth.jsonContent);
        assert.strictEqual(sign1.called, false);

        // Default target with non-default ADC file
        process.env.GOOGLE_APPLICATION_CREDENTIALS = otherAdcFile;
        const defaultAuth = new GoogleAuth(
          buildGoogleAuthOptions({apiKey: 'test-api-key'}),
        );
        const sign2 = sandbox.stub(defaultAuth, 'sign');
        await assert.rejects(
          signBlob(defaultAuth, DEFAULT_UNIVERSE, 'data'),
          MISMATCH,
        );
        assert.ok(defaultAuth.jsonContent);
        assert.strictEqual(sign2.called, false);
      } finally {
        for (const k of envKeys) {
          if (savedEnv[k] === undefined) {
            delete process.env[k];
          } else {
            process.env[k] = savedEnv[k];
          }
        }
        fs.rmSync(tmpDir, {recursive: true, force: true});
      }
    });

    it('should validate GCE metadata universe for signBlob with API-key-only GoogleAuth when jsonContent is absent', async () => {
      const metadataStub = sandbox.stub(
        GoogleAuth.prototype,
        'getUniverseDomainFromMetadataServer',
      );

      // Default-universe VM with non-default target universe
      metadataStub.resolves(DEFAULT_UNIVERSE);
      const nonDefaultAuth = new GoogleAuth(
        buildGoogleAuthOptions(
          {projectId: 'test-project', apiKey: 'test-api-key'},
          OTHER_UNIVERSE,
        ),
      );
      sandbox.stub(nonDefaultAuth, '_checkIsGCE').resolves(true);
      const sign1 = sandbox.stub(nonDefaultAuth, 'sign').resolves('sig');
      await assert.rejects(
        signBlob(nonDefaultAuth, OTHER_UNIVERSE, 'data'),
        MISMATCH,
      );
      assert.strictEqual(sign1.called, false);

      // Non-default VM with default target universe
      metadataStub.resolves(OTHER_UNIVERSE);
      const defaultAuth = new GoogleAuth(
        buildGoogleAuthOptions({
          projectId: 'test-project',
          apiKey: 'test-api-key',
        }),
      );
      sandbox.stub(defaultAuth, '_checkIsGCE').resolves(true);
      const sign2 = sandbox.stub(defaultAuth, 'sign').resolves('sig');
      await assert.rejects(
        signBlob(defaultAuth, DEFAULT_UNIVERSE, 'data'),
        MISMATCH,
      );
      assert.strictEqual(sign2.called, false);

      // Matching VM universe and target universe
      metadataStub.resolves(OTHER_UNIVERSE);
      const matchingAuth = new GoogleAuth(
        buildGoogleAuthOptions(
          {projectId: 'test-project', apiKey: 'test-api-key'},
          OTHER_UNIVERSE,
        ),
      );
      sandbox.stub(matchingAuth, '_checkIsGCE').resolves(true);
      const sign3 = sandbox.stub(matchingAuth, 'sign').resolves('sig');
      const signature = await signBlob(matchingAuth, OTHER_UNIVERSE, 'data');
      assert.strictEqual(signature, 'sig');
      assert.deepStrictEqual(sign3.firstCall.args, [
        'data',
        `https://iamcredentials.${OTHER_UNIVERSE}/v1/projects/-/serviceAccounts/`,
      ]);

      // Non-GCE host does not query metadata server
      const callsBefore = metadataStub.callCount;
      const nonGceAuth = new GoogleAuth(
        buildGoogleAuthOptions(
          {projectId: 'test-project', apiKey: 'test-api-key'},
          OTHER_UNIVERSE,
        ),
      );
      sandbox.stub(nonGceAuth, '_checkIsGCE').resolves(false);
      const sign4 = sandbox.stub(nonGceAuth, 'sign').resolves('sig');
      await signBlob(nonGceAuth, OTHER_UNIVERSE, 'data');
      assert.strictEqual(metadataStub.callCount, callsBefore);
      assert.strictEqual(sign4.calledOnce, true);
    });
  });

  describe('normalizeUniverseDomain', () => {
    it('should trim non-empty strings and return undefined for empty or non-string values', () => {
      assert.strictEqual(
        normalizeUniverseDomain(` ${OTHER_UNIVERSE} `),
        OTHER_UNIVERSE,
      );
      assert.strictEqual(normalizeUniverseDomain(''), undefined);
      assert.strictEqual(normalizeUniverseDomain('   '), undefined);
      assert.strictEqual(normalizeUniverseDomain(undefined), undefined);
      assert.strictEqual(normalizeUniverseDomain(null), undefined);
    });
  });

  describe('resolveConfiguredUniverseDomain', () => {
    let savedEnv: string | undefined;

    beforeEach(() => {
      savedEnv = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    });

    afterEach(() => {
      if (savedEnv === undefined) {
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      } else {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = savedEnv;
      }
    });

    it('should return undefined when nothing is configured', () => {
      assert.strictEqual(resolveConfiguredUniverseDomain(), undefined);
    });

    it('should resolve explicit universeDomain option and trim whitespace', () => {
      assert.strictEqual(
        resolveConfiguredUniverseDomain(` ${OTHER_UNIVERSE} `),
        OTHER_UNIVERSE,
      );
    });

    it('should resolve from GOOGLE_CLOUD_UNIVERSE_DOMAIN when option is unset', () => {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;
      assert.strictEqual(resolveConfiguredUniverseDomain(), OTHER_UNIVERSE);
    });

    it('should fall through when GOOGLE_CLOUD_UNIVERSE_DOMAIN is empty or whitespace', () => {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '';
      assert.strictEqual(resolveConfiguredUniverseDomain(), undefined);

      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '   ';
      assert.strictEqual(resolveConfiguredUniverseDomain(), undefined);
    });

    it('should prioritize explicit universeDomain over GOOGLE_CLOUD_UNIVERSE_DOMAIN', () => {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env.test';
      assert.strictEqual(
        resolveConfiguredUniverseDomain('explicit.test'),
        'explicit.test',
      );
    });

    it('should fall through from whitespace-only option to GOOGLE_CLOUD_UNIVERSE_DOMAIN', () => {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;
      assert.strictEqual(
        resolveConfiguredUniverseDomain('   '),
        OTHER_UNIVERSE,
      );
    });
  });

  describe('sanitizeEndpoint and isCustomEndpoint', () => {
    it('should prepend https protocol and strip trailing slashes', () => {
      assert.strictEqual(
        sanitizeEndpoint('storage.googleapis.com///'),
        'https://storage.googleapis.com',
      );
      assert.strictEqual(
        sanitizeEndpoint('http://localhost:9000/'),
        'http://localhost:9000',
      );
    });

    it('should compare custom endpoints after sanitizing', () => {
      assert.strictEqual(isCustomEndpoint(undefined, DEFAULT_UNIVERSE), false);
      assert.strictEqual(
        isCustomEndpoint('storage.googleapis.com/', DEFAULT_UNIVERSE),
        false,
      );
      assert.strictEqual(
        isCustomEndpoint(
          'HTTPS://STORAGE.GOOGLEAPIS.COM:443/',
          DEFAULT_UNIVERSE,
        ),
        false,
      );
      assert.strictEqual(
        isCustomEndpoint(`https://storage.${OTHER_UNIVERSE}/`, OTHER_UNIVERSE),
        false,
      );
      assert.strictEqual(
        isCustomEndpoint(
          `https://storage.${OTHER_UNIVERSE}`,
          OTHER_UNIVERSE.toUpperCase(),
        ),
        false,
      );
      assert.strictEqual(
        isCustomEndpoint('http://storage.googleapis.com', DEFAULT_UNIVERSE),
        true,
      );
      assert.strictEqual(
        isCustomEndpoint(
          'https://user@storage.googleapis.com',
          DEFAULT_UNIVERSE,
        ),
        true,
      );
      assert.strictEqual(
        isCustomEndpoint(
          'https://:pass@storage.googleapis.com',
          DEFAULT_UNIVERSE,
        ),
        true,
      );
      assert.strictEqual(
        isCustomEndpoint(
          'https://user:pass@storage.googleapis.com',
          DEFAULT_UNIVERSE,
        ),
        true,
      );
      assert.strictEqual(
        isCustomEndpoint(
          'https://storage.googleapis.com:8443',
          DEFAULT_UNIVERSE,
        ),
        true,
      );
      assert.strictEqual(
        isCustomEndpoint(
          'https://storage.googleapis.com/custom',
          DEFAULT_UNIVERSE,
        ),
        true,
      );
      assert.strictEqual(
        isCustomEndpoint(
          'https://storage.googleapis.com/?foo=bar',
          DEFAULT_UNIVERSE,
        ),
        true,
      );
      assert.strictEqual(
        isCustomEndpoint(
          'https://storage.googleapis.com/#section',
          DEFAULT_UNIVERSE,
        ),
        true,
      );
      assert.strictEqual(
        isCustomEndpoint('https://[invalid-url', DEFAULT_UNIVERSE),
        true,
      );
      assert.strictEqual(
        isCustomEndpoint('https://storage.bad host', 'bad host'),
        false,
      );
      assert.strictEqual(
        isCustomEndpoint(`https://storage.${OTHER_UNIVERSE}`, DEFAULT_UNIVERSE),
        true,
      );
    });
  });

  describe('buildGoogleAuthOptions', () => {
    it('should clone clientOptions without mutating frozen caller options and omit universeDomain', () => {
      const frozen = Object.freeze({quotaProjectId: 'my-proj'});
      const result = buildGoogleAuthOptions(
        {clientOptions: frozen, universeDomain: OTHER_UNIVERSE},
        OTHER_UNIVERSE,
      );

      assert.notStrictEqual(result.clientOptions, frozen);
      assert.deepStrictEqual(result.clientOptions, {quotaProjectId: 'my-proj'});
      assert.strictEqual('universeDomain' in result, false);
    });

    it('should preserve resolved universeDomain for API-key-only options without mutating frozen inputs', async () => {
      const frozenClientOptions = Object.freeze({quotaProjectId: 'my-proj'});
      const frozenOptions = Object.freeze({
        projectId: 'test-project',
        apiKey: 'test-api-key',
        universeDomain: ` ${OTHER_UNIVERSE} `,
        clientOptions: frozenClientOptions,
      });
      const result = buildGoogleAuthOptions(frozenOptions, OTHER_UNIVERSE);

      assert.notStrictEqual(result, frozenOptions);
      assert.notStrictEqual(result.clientOptions, frozenClientOptions);
      assert.strictEqual(result.universeDomain, OTHER_UNIVERSE);

      const auth = new GoogleAuth(result);
      await assertUniverseDomain(auth, OTHER_UNIVERSE);
      assert.strictEqual(await auth.getUniverseDomain(), OTHER_UNIVERSE);
      assert.strictEqual(
        (frozenClientOptions as Record<string, unknown>).universeDomain,
        undefined,
      );
      assert.strictEqual(frozenOptions.universeDomain, ` ${OTHER_UNIVERSE} `);
    });

    it('should preserve options.universeDomain for API-key-only options when configuredUniverse is omitted or whitespace', () => {
      const omittedResult = buildGoogleAuthOptions({
        apiKey: 'test-api-key',
        universeDomain: ` ${OTHER_UNIVERSE} `,
      });
      assert.strictEqual(omittedResult.universeDomain, OTHER_UNIVERSE);

      const blankResult = buildGoogleAuthOptions(
        {
          apiKey: 'test-api-key',
          universeDomain: ` ${OTHER_UNIVERSE} `,
        },
        '   ',
      );
      assert.strictEqual(blankResult.universeDomain, OTHER_UNIVERSE);

      const overrideResult = buildGoogleAuthOptions(
        {
          apiKey: 'test-api-key',
          universeDomain: 'from-options.test',
        },
        'from-configured.test',
      );
      assert.strictEqual(overrideResult.universeDomain, 'from-configured.test');
    });

    it('should preserve universeDomain for API-key-only options when clientOptions has only blank universe keys', () => {
      const result = buildGoogleAuthOptions(
        {
          apiKey: 'test-api-key',
          clientOptions: {
            quotaProjectId: 'my-proj',
            universeDomain: '   ',
            universe_domain: '',
          },
        },
        OTHER_UNIVERSE,
      );

      assert.strictEqual(result.universeDomain, OTHER_UNIVERSE);
      assert.deepStrictEqual(result.clientOptions, {quotaProjectId: 'my-proj'});
    });

    it('should strip top-level universeDomain and retain matching clientOptions universe keys for apiKey', async () => {
      const camelResult = buildGoogleAuthOptions(
        {
          projectId: 'test-project',
          apiKey: 'test-api-key',
          universeDomain: OTHER_UNIVERSE,
          clientOptions: {universeDomain: ` ${OTHER_UNIVERSE} `},
        },
        OTHER_UNIVERSE,
      );
      assert.strictEqual('universeDomain' in camelResult, false);
      assert.strictEqual(
        (camelResult.clientOptions as {universeDomain?: string}).universeDomain,
        OTHER_UNIVERSE,
      );
      await assertUniverseDomain(new GoogleAuth(camelResult), OTHER_UNIVERSE);

      const snakeResult = buildGoogleAuthOptions(
        {
          projectId: 'test-project',
          apiKey: 'test-api-key',
          universeDomain: OTHER_UNIVERSE,
          clientOptions: {universe_domain: ` ${OTHER_UNIVERSE} `},
        },
        OTHER_UNIVERSE,
      );
      assert.strictEqual('universeDomain' in snakeResult, false);
      assert.strictEqual(
        (snakeResult.clientOptions as {universe_domain?: string})
          .universe_domain,
        OTHER_UNIVERSE,
      );
      await assertUniverseDomain(new GoogleAuth(snakeResult), OTHER_UNIVERSE);
    });

    it('should allow API-key-only client without projectId when GOOGLE_APPLICATION_CREDENTIALS points to another universe', async () => {
      const envKeys = [
        'GOOGLE_APPLICATION_CREDENTIALS',
        'google_application_credentials',
        'GOOGLE_CLOUD_PROJECT',
        'google_cloud_project',
        'GCLOUD_PROJECT',
        'gcloud_project',
      ] as const;
      const savedEnv = Object.fromEntries(
        envKeys.map(k => [k, process.env[k]]),
      );
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gcs-gac-'));
      const keyFile = path.join(tmpDir, 'adc.json');
      try {
        fs.writeFileSync(
          keyFile,
          JSON.stringify({
            type: 'service_account',
            project_id: 'adc-project',
            client_email: 'adc@example.iam.gserviceaccount.com',
            private_key: 'fake-key',
          }),
        );
        for (const k of envKeys) {
          delete process.env[k];
        }
        process.env.GOOGLE_APPLICATION_CREDENTIALS = keyFile;

        const auth = new GoogleAuth(
          buildGoogleAuthOptions({apiKey: 'test-api-key'}, OTHER_UNIVERSE),
        );
        await assertUniverseDomain(auth, OTHER_UNIVERSE);
        assert.ok(auth.jsonContent);
        assert.strictEqual(await auth.getUniverseDomain(), OTHER_UNIVERSE);
      } finally {
        for (const k of envKeys) {
          if (savedEnv[k] === undefined) {
            delete process.env[k];
          } else {
            process.env[k] = savedEnv[k];
          }
        }
        fs.rmSync(tmpDir, {recursive: true, force: true});
      }
    });

    it('should use options.universeDomain for clientOptions conflict and matching checks when configuredUniverse is omitted', () => {
      assert.throws(
        () =>
          buildGoogleAuthOptions({
            universeDomain: OTHER_UNIVERSE,
            clientOptions: {universeDomain: DEFAULT_UNIVERSE},
          }),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            `The configured universe domain (${OTHER_UNIVERSE}) does not match the universe domain in clientOptions (${DEFAULT_UNIVERSE}). ` +
              'Set universeDomain or GOOGLE_CLOUD_UNIVERSE_DOMAIN instead of clientOptions.',
          );
          return true;
        },
      );

      const matched = buildGoogleAuthOptions({
        universeDomain: OTHER_UNIVERSE,
        clientOptions: {universeDomain: ` ${OTHER_UNIVERSE} `},
      });
      assert.strictEqual('universeDomain' in matched, false);
      assert.strictEqual(
        (matched.clientOptions as {universeDomain?: string}).universeDomain,
        OTHER_UNIVERSE,
      );
    });

    it('should resolve API-key-only options to googleapis.com when universeDomain is unset', async () => {
      const result = buildGoogleAuthOptions({
        projectId: 'test-project',
        apiKey: 'test-api-key',
      });

      assert.strictEqual(result.universeDomain, DEFAULT_UNIVERSE);
      const auth = new GoogleAuth(result);
      await assertUniverseDomain(auth, DEFAULT_UNIVERSE);
      assert.strictEqual(await auth.getUniverseDomain(), DEFAULT_UNIVERSE);
    });

    it('should strip forwarded top-level universe_domain for both API-key-only and credential options', () => {
      const apiKeyResult = buildGoogleAuthOptions(
        {
          apiKey: 'test-api-key',
          universe_domain: 'forwarded.test',
        } as unknown as Parameters<typeof buildGoogleAuthOptions>[0],
        OTHER_UNIVERSE,
      );
      assert.strictEqual(apiKeyResult.universeDomain, OTHER_UNIVERSE);
      assert.strictEqual('universe_domain' in apiKeyResult, false);

      const credResult = buildGoogleAuthOptions(
        {
          keyFilename: '/path/to/key.json',
          universeDomain: OTHER_UNIVERSE,
          universe_domain: OTHER_UNIVERSE,
        } as unknown as Parameters<typeof buildGoogleAuthOptions>[0],
        OTHER_UNIVERSE,
      );
      assert.strictEqual('universeDomain' in credResult, false);
      assert.strictEqual('universe_domain' in credResult, false);
    });

    it('should strip universeDomain when apiKey is combined with another auth option or clientOptions universe', () => {
      type AuthOpts = Parameters<typeof buildGoogleAuthOptions>[0];
      const negativeCases: Array<{name: string; opts: AuthOpts}> = [
        {
          name: 'keyFilename',
          opts: {
            apiKey: 'test-api-key',
            keyFilename: '/path/to/key.json',
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'keyFile',
          opts: {
            apiKey: 'test-api-key',
            keyFile: '/path/to/key.json',
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'credentials',
          opts: {
            apiKey: 'test-api-key',
            credentials: {
              type: 'service_account',
              client_email: 'sa@example.iam.gserviceaccount.com',
              private_key: 'fake-key',
            },
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'authClient',
          opts: {
            apiKey: 'test-api-key',
            authClient: new OAuth2Client(),
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'auth',
          opts: {
            apiKey: 'test-api-key',
            auth: new GoogleAuth(),
            universeDomain: OTHER_UNIVERSE,
          } as unknown as AuthOpts,
        },
        {
          name: 'clientOptions.universeDomain',
          opts: {
            apiKey: 'test-api-key',
            clientOptions: {universeDomain: OTHER_UNIVERSE},
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'clientOptions.universe_domain',
          opts: {
            apiKey: 'test-api-key',
            clientOptions: {universe_domain: OTHER_UNIVERSE},
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'clientOptions.credentials',
          opts: {
            apiKey: 'test-api-key',
            clientOptions: {
              credentials: {
                access_token: 'tok',
              },
            },
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'clientOptions.key',
          opts: {
            apiKey: 'test-api-key',
            clientOptions: {key: 'fake-private-key'},
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'clientOptions.keyFile',
          opts: {
            apiKey: 'test-api-key',
            clientOptions: {keyFile: '/path/to/key.pem'},
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'clientOptions.keyFilename',
          opts: {
            apiKey: 'test-api-key',
            clientOptions: {keyFilename: '/path/to/key.pem'} as Record<
              string,
              unknown
            >,
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'clientOptions.email',
          opts: {
            apiKey: 'test-api-key',
            clientOptions: {email: 'sa@example.iam.gserviceaccount.com'},
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'clientOptions.subject',
          opts: {
            apiKey: 'test-api-key',
            clientOptions: {subject: 'user@example.com'},
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'clientOptions.keyId',
          opts: {
            apiKey: 'test-api-key',
            clientOptions: {keyId: 'key-id'},
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'clientOptions.clientId',
          opts: {
            apiKey: 'test-api-key',
            clientOptions: {clientId: 'oauth-client-id'},
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'clientOptions.client_id',
          opts: {
            apiKey: 'test-api-key',
            clientOptions: {client_id: 'oauth-client-id'},
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'clientOptions.clientSecret',
          opts: {
            apiKey: 'test-api-key',
            clientOptions: {clientSecret: 'oauth-client-secret'},
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'clientOptions.client_secret',
          opts: {
            apiKey: 'test-api-key',
            clientOptions: {client_secret: 'oauth-client-secret'},
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'whitespace apiKey',
          opts: {
            apiKey: '   ',
            universeDomain: OTHER_UNIVERSE,
          },
        },
        {
          name: 'nested clientOptions.apiKey only',
          opts: {
            clientOptions: {apiKey: 'nested-api-key'},
            universeDomain: OTHER_UNIVERSE,
          },
        },
      ];

      for (const {name, opts} of negativeCases) {
        const result = buildGoogleAuthOptions(opts, OTHER_UNIVERSE);
        assert.strictEqual(
          'universeDomain' in result,
          false,
          `expected universeDomain to be stripped for ${name}`,
        );
      }
    });

    it('should delete universeDomain when not explicitly configured and normalize matching clientOptions', () => {
      const result = buildGoogleAuthOptions(
        {
          universeDomain: '   ',
          clientOptions: {
            universeDomain: ` ${DEFAULT_UNIVERSE} `,
            universe_domain: ` ${DEFAULT_UNIVERSE} `,
          },
        },
        undefined,
      );

      assert.strictEqual('universeDomain' in result, false);
      assert.strictEqual(
        (result.clientOptions as {universeDomain?: string}).universeDomain,
        DEFAULT_UNIVERSE,
      );
      assert.strictEqual(
        (result.clientOptions as {universe_domain?: string}).universe_domain,
        DEFAULT_UNIVERSE,
      );
    });

    it('should allow matching clientOptions.universeDomain and clientOptions.universe_domain after trimming', () => {
      const result = buildGoogleAuthOptions(
        {
          clientOptions: {
            universeDomain: ` ${OTHER_UNIVERSE} `,
            universe_domain: ` ${OTHER_UNIVERSE} `,
          },
        },
        ` ${OTHER_UNIVERSE} `,
      );

      assert.strictEqual('universeDomain' in result, false);
      assert.strictEqual(
        (result.clientOptions as {universeDomain?: string}).universeDomain,
        OTHER_UNIVERSE,
      );
      assert.strictEqual(
        (result.clientOptions as {universe_domain?: string}).universe_domain,
        OTHER_UNIVERSE,
      );
    });

    it('should skip clientOptions universe conflict check and strip universe keys when authClient is provided while still cloning clientOptions', () => {
      const frozen = Object.freeze({
        quotaProjectId: 'my-proj',
        universeDomain: OTHER_UNIVERSE,
        universe_domain: OTHER_UNIVERSE,
      });
      const result = buildGoogleAuthOptions(
        {
          authClient: new OAuth2Client(),
          clientOptions: frozen,
        },
        undefined,
      );

      assert.notStrictEqual(result.clientOptions, frozen);
      assert.strictEqual('universeDomain' in result.clientOptions!, false);
      assert.strictEqual('universe_domain' in result.clientOptions!, false);
      assert.deepStrictEqual(result.clientOptions, {quotaProjectId: 'my-proj'});
      assert.strictEqual(frozen.universeDomain, OTHER_UNIVERSE);
      assert.strictEqual(frozen.universe_domain, OTHER_UNIVERSE);
    });

    it('should delete whitespace-only clientOptions universe keys from the clone', () => {
      const callerClientOptions = {
        quotaProjectId: 'my-proj',
        universeDomain: '   ',
        universe_domain: '',
      };
      const result = buildGoogleAuthOptions(
        {clientOptions: callerClientOptions},
        undefined,
      );

      assert.notStrictEqual(result.clientOptions, callerClientOptions);
      assert.strictEqual('universeDomain' in result.clientOptions!, false);
      assert.strictEqual('universe_domain' in result.clientOptions!, false);
      assert.deepStrictEqual(result.clientOptions, {quotaProjectId: 'my-proj'});
      assert.strictEqual(callerClientOptions.universeDomain, '   ');
      assert.strictEqual(callerClientOptions.universe_domain, '');
    });

    it('should delete blank clientOptions.universe_domain so it cannot shadow a valid clientOptions.universeDomain', () => {
      const result = buildGoogleAuthOptions(
        {
          clientOptions: {
            universeDomain: OTHER_UNIVERSE,
            universe_domain: '   ',
          },
        },
        OTHER_UNIVERSE,
      );

      assert.strictEqual(
        (result.clientOptions as {universeDomain?: string}).universeDomain,
        OTHER_UNIVERSE,
      );
      assert.strictEqual('universe_domain' in result.clientOptions!, false);
    });

    it('should reject conflicting clientOptions.universeDomain when defaulting to googleapis.com', () => {
      assert.throws(
        () =>
          buildGoogleAuthOptions(
            {clientOptions: {universeDomain: OTHER_UNIVERSE}},
            undefined,
          ),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            `The configured universe domain (${DEFAULT_UNIVERSE}) does not match the universe domain in clientOptions (${OTHER_UNIVERSE}). ` +
              "If you haven't configured the universe domain explicitly, googleapis.com is the default. " +
              'Set universeDomain or GOOGLE_CLOUD_UNIVERSE_DOMAIN instead of clientOptions.',
          );
          return true;
        },
      );
    });

    it('should reject conflicting clientOptions.universeDomain when universeDomain is configured', () => {
      assert.throws(
        () =>
          buildGoogleAuthOptions(
            {clientOptions: {universeDomain: ' another.test '}},
            OTHER_UNIVERSE,
          ),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            `The configured universe domain (${OTHER_UNIVERSE}) does not match the universe domain in clientOptions (another.test). ` +
              'Set universeDomain or GOOGLE_CLOUD_UNIVERSE_DOMAIN instead of clientOptions.',
          );
          return true;
        },
      );
    });

    it('should reject conflicting clientOptions.universe_domain when defaulting to googleapis.com', () => {
      assert.throws(
        () =>
          buildGoogleAuthOptions(
            {clientOptions: {universe_domain: OTHER_UNIVERSE}},
            undefined,
          ),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            `The configured universe domain (${DEFAULT_UNIVERSE}) does not match the universe domain in clientOptions (${OTHER_UNIVERSE}). ` +
              "If you haven't configured the universe domain explicitly, googleapis.com is the default. " +
              'Set universeDomain or GOOGLE_CLOUD_UNIVERSE_DOMAIN instead of clientOptions.',
          );
          return true;
        },
      );
    });

    it('should reject conflicting clientOptions.universe_domain when universeDomain is configured', () => {
      assert.throws(
        () =>
          buildGoogleAuthOptions(
            {clientOptions: {universe_domain: ' another.test '}},
            OTHER_UNIVERSE,
          ),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            `The configured universe domain (${OTHER_UNIVERSE}) does not match the universe domain in clientOptions (another.test). ` +
              'Set universeDomain or GOOGLE_CLOUD_UNIVERSE_DOMAIN instead of clientOptions.',
          );
          return true;
        },
      );
    });
  });
});
