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
import {describe, it, before, after, beforeEach, afterEach} from 'mocha';
import Module from 'module';
import * as sinon from 'sinon';
import {
  Compute,
  DEFAULT_UNIVERSE,
  gcpMetadata,
  GoogleAuth,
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

    describe('credentials of a VM', () => {
      let lookup: sinon.SinonStub;
      let metadataUniverse: sinon.SinonStub;

      beforeEach(() => {
        lookup = sandbox
          .stub(GoogleAuth.prototype, 'getUniverseDomainFromMetadataServer')
          .rejects(new Error('unexpected metadata server call'));
        metadataUniverse = sandbox
          .stub(gcpMetadata, 'universe')
          .rejects(new Error('unexpected metadata server call'));
      });

      it('should skip validation for default Compute credentials without querying the metadata server', async () => {
        await assertUniverseDomain(
          new GoogleAuth({authClient: new Compute()}),
          DEFAULT_UNIVERSE,
        );
        await assertUniverseDomain(
          new GoogleAuth({authClient: new Compute()}),
          OTHER_UNIVERSE,
        );
        await assertUniverseDomain(new Compute(), OTHER_UNIVERSE);
        assert.strictEqual(lookup.called, false);
        assert.strictEqual(metadataUniverse.called, false);
      });

      it('should validate explicit non-default universeDomain on Compute credentials', async () => {
        const auth = new GoogleAuth({
          authClient: new Compute({universeDomain: OTHER_UNIVERSE}),
        });

        await assertUniverseDomain(auth, OTHER_UNIVERSE);
        await assert.rejects(
          assertUniverseDomain(auth, DEFAULT_UNIVERSE),
          (err: Error) => {
            assert.match(err.message, MISMATCH);
            assert.match(err.message, new RegExp(`\\(${OTHER_UNIVERSE}\\)`));
            return true;
          },
        );
        await assert.rejects(
          assertUniverseDomain(auth, 'another-universe.test'),
          MISMATCH,
        );

        const directCompute = new Compute({universe_domain: OTHER_UNIVERSE});
        await assertUniverseDomain(directCompute, OTHER_UNIVERSE);
        await assert.rejects(
          assertUniverseDomain(directCompute, DEFAULT_UNIVERSE),
          MISMATCH,
        );
        assert.strictEqual(lookup.called, false);
        assert.strictEqual(metadataUniverse.called, false);
      });

      const singleOverrideCases: Array<
        [string, () => GoogleAuth, string, string]
      > = [
        [
          'top-level universeDomain set to custom universe',
          () =>
            new GoogleAuth({
              authClient: new Compute(),
              universeDomain: OTHER_UNIVERSE,
            }),
          OTHER_UNIVERSE,
          DEFAULT_UNIVERSE,
        ],
        [
          'clientOptions.universeDomain set to custom universe',
          () =>
            new GoogleAuth({
              authClient: new Compute(),
              clientOptions: {universeDomain: OTHER_UNIVERSE},
            }),
          OTHER_UNIVERSE,
          DEFAULT_UNIVERSE,
        ],
        [
          'clientOptions.universe_domain set to custom universe',
          () =>
            new GoogleAuth({
              authClient: new Compute(),
              clientOptions: {universe_domain: OTHER_UNIVERSE},
            }),
          OTHER_UNIVERSE,
          DEFAULT_UNIVERSE,
        ],
        [
          'clientOptions.universeDomain set to default universe',
          () =>
            new GoogleAuth({
              authClient: new Compute(),
              clientOptions: {universeDomain: DEFAULT_UNIVERSE},
            }),
          DEFAULT_UNIVERSE,
          OTHER_UNIVERSE,
        ],
        [
          'clientOptions.universe_domain set to default universe',
          () =>
            new GoogleAuth({
              authClient: new Compute(),
              clientOptions: {universe_domain: DEFAULT_UNIVERSE},
            }),
          DEFAULT_UNIVERSE,
          OTHER_UNIVERSE,
        ],
      ];

      for (const [
        label,
        createAuth,
        matchingUniverse,
        mismatchedUniverse,
      ] of singleOverrideCases) {
        it(`should validate Compute override for ${label}`, async () => {
          const auth = createAuth();
          await assertUniverseDomain(auth, matchingUniverse);
          await assert.rejects(
            assertUniverseDomain(auth, mismatchedUniverse),
            (err: Error) => {
              assert.match(err.message, MISMATCH);
              assert.strictEqual(
                err.message.includes(`(${matchingUniverse})`),
                true,
              );
              return true;
            },
          );
          assert.strictEqual(lookup.called, false);
          assert.strictEqual(metadataUniverse.called, false);
        });
      }

      it('should reject conflicting clientOptions and Compute universeDomain overrides', async () => {
        const conflictingAuth = new GoogleAuth({
          authClient: new Compute({universeDomain: OTHER_UNIVERSE}),
          clientOptions: {universeDomain: DEFAULT_UNIVERSE},
        });
        await assert.rejects(
          assertUniverseDomain(conflictingAuth, DEFAULT_UNIVERSE),
          MISMATCH,
        );
        await assert.rejects(
          assertUniverseDomain(conflictingAuth, OTHER_UNIVERSE),
          MISMATCH,
        );
        assert.strictEqual(lookup.called, false);
        assert.strictEqual(metadataUniverse.called, false);
      });

      it('should reject internal clientOptions universeDomain vs universe_domain conflict for Compute credentials when universe_domain matches target', async () => {
        const conflictingAuth = new GoogleAuth({
          authClient: new Compute(),
          clientOptions: {
            universeDomain: 'a.test',
            universe_domain: 'b.test',
          },
        });
        await assert.rejects(
          assertUniverseDomain(conflictingAuth, 'b.test'),
          (err: Error) => {
            assert.match(err.message, MISMATCH);
            assert.match(
              err.message,
              /The configured universe domain \(b\.test\) does not match the universe domain found in the credentials \(a\.test\)\./,
            );
            return true;
          },
        );
        assert.strictEqual(lookup.called, false);
        assert.strictEqual(metadataUniverse.called, false);
      });

      it('should reject internal clientOptions universeDomain vs universe_domain conflict for Compute credentials when universeDomain matches target', async () => {
        const conflictingAuth = new GoogleAuth({
          authClient: new Compute(),
          clientOptions: {
            universeDomain: 'a.test',
            universe_domain: 'b.test',
          },
        });
        await assert.rejects(
          assertUniverseDomain(conflictingAuth, 'a.test'),
          (err: Error) => {
            assert.match(err.message, MISMATCH);
            assert.match(
              err.message,
              /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(b\.test\)\./,
            );
            return true;
          },
        );
        assert.strictEqual(lookup.called, false);
        assert.strictEqual(metadataUniverse.called, false);
      });

      it('should ignore non-string values in googleAuth.clientOptions for Compute credentials', async () => {
        const nonStringClientOptionsAuth = {
          clientOptions: {universeDomain: null, universe_domain: 123},
          getClient: async () => new Compute(),
        };
        await assertUniverseDomain(nonStringClientOptionsAuth, OTHER_UNIVERSE);
        assert.strictEqual(lookup.called, false);
        assert.strictEqual(metadataUniverse.called, false);
      });

      it('should recognise credentials of a VM created by another copy of the auth library', async () => {
        // Has the name of the class, without being an instance of it.
        const defaultClient = new (class Compute {
          universeDomain = DEFAULT_UNIVERSE;
        })();
        const defaultAuth = {getClient: async () => defaultClient};

        await assertUniverseDomain(defaultAuth, DEFAULT_UNIVERSE);
        await assertUniverseDomain(defaultAuth, OTHER_UNIVERSE);

        const overrideClient = new (class Compute {
          universeDomain = OTHER_UNIVERSE;
        })();
        const overrideAuth = {getClient: async () => overrideClient};

        await assertUniverseDomain(overrideAuth, OTHER_UNIVERSE);
        await assert.rejects(
          assertUniverseDomain(overrideAuth, DEFAULT_UNIVERSE),
          MISMATCH,
        );

        // Cross-copy GoogleAuth wrapped inside an outer GoogleAuth exercises
        // the nested auth unwrapping path.
        const clientOptionsAuth = {
          clientOptions: {universeDomain: OTHER_UNIVERSE},
          getClient: async () => defaultClient,
        };
        const wrappedAuth = new GoogleAuth({
          authClient: clientOptionsAuth as never,
        });
        await assertUniverseDomain(wrappedAuth, OTHER_UNIVERSE);
        await assert.rejects(
          assertUniverseDomain(wrappedAuth, DEFAULT_UNIVERSE),
          MISMATCH,
        );

        assert.strictEqual(lookup.called, false);
        assert.strictEqual(metadataUniverse.called, false);
      });

      const invalidOverrideCases: Array<[string, () => object, string]> = [
        [
          'empty Compute universeDomain',
          () => new Compute({universeDomain: ''}),
          DEFAULT_UNIVERSE,
        ],
        [
          'whitespace-only Compute universeDomain',
          () => new Compute({universeDomain: '   '}),
          DEFAULT_UNIVERSE,
        ],
        [
          'padded default Compute universeDomain',
          () => new Compute({universeDomain: ` ${DEFAULT_UNIVERSE} `}),
          DEFAULT_UNIVERSE,
        ],
        [
          'padded custom Compute universeDomain',
          () => new Compute({universeDomain: ` ${OTHER_UNIVERSE} `}),
          OTHER_UNIVERSE,
        ],
        [
          'empty clientOptions.universeDomain',
          () =>
            new GoogleAuth({
              authClient: new Compute(),
              clientOptions: {universeDomain: ''},
            }),
          DEFAULT_UNIVERSE,
        ],
        [
          'whitespace-only clientOptions.universeDomain',
          () =>
            new GoogleAuth({
              authClient: new Compute(),
              clientOptions: {universeDomain: '   '},
            }),
          DEFAULT_UNIVERSE,
        ],
        [
          'empty clientOptions.universe_domain',
          () =>
            new GoogleAuth({
              authClient: new Compute(),
              clientOptions: {universe_domain: ''},
            }),
          DEFAULT_UNIVERSE,
        ],
        [
          'padded custom clientOptions.universe_domain',
          () =>
            new GoogleAuth({
              authClient: new Compute(),
              clientOptions: {universe_domain: ` ${OTHER_UNIVERSE} `},
            }),
          OTHER_UNIVERSE,
        ],
      ];

      for (const [label, createAuth, targetUniverse] of invalidOverrideCases) {
        it(`should reject ${label}`, async () => {
          await assert.rejects(
            assertUniverseDomain(createAuth(), targetUniverse),
            MISMATCH,
          );
          assert.strictEqual(lookup.called, false);
          assert.strictEqual(metadataUniverse.called, false);
        });
      }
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

    it('should reject credentials when clientOptions.universeDomain mismatches target', async () => {
      const auth = new GoogleAuth({
        credentials: serviceAccount('a.test'),
        clientOptions: {universeDomain: 'b.test'},
      });
      await assert.rejects(
        assertUniverseDomain(auth, 'a.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(b\.test\)\./,
          );
          return true;
        },
      );
    });

    it('should reject credentials when clientOptions.universe_domain mismatches target', async () => {
      const auth = new GoogleAuth({
        credentials: serviceAccount('a.test'),
        clientOptions: {universe_domain: 'b.test'},
      });
      await assert.rejects(
        assertUniverseDomain(auth, 'a.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(b\.test\)\./,
          );
          return true;
        },
      );
    });

    it('should reject internal clientOptions universeDomain vs universe_domain conflict when universe_domain matches target', async () => {
      const auth = new GoogleAuth({
        credentials: serviceAccount('b.test'),
        clientOptions: {
          universeDomain: 'a.test',
          universe_domain: 'b.test',
        },
      });
      await assert.rejects(
        assertUniverseDomain(auth, 'b.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(b\.test\) does not match the universe domain found in the credentials \(a\.test\)\./,
          );
          return true;
        },
      );
    });

    it('should reject internal clientOptions universeDomain vs universe_domain conflict when universeDomain matches target', async () => {
      const auth = new GoogleAuth({
        credentials: serviceAccount('a.test'),
        clientOptions: {
          universeDomain: 'a.test',
          universe_domain: 'b.test',
        },
      });
      await assert.rejects(
        assertUniverseDomain(auth, 'a.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(b\.test\)\./,
          );
          return true;
        },
      );
    });

    it('should reject internal clientOptions universeDomain vs universe_domain conflict for API-key clients', async () => {
      const auth = new GoogleAuth({
        projectId: 'test-project',
        apiKey: 'test-api-key',
        clientOptions: {
          universeDomain: 'a.test',
          universe_domain: 'b.test',
        },
      });
      await assert.rejects(
        assertUniverseDomain(auth, 'b.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(b\.test\) does not match the universe domain found in the credentials \(a\.test\)\./,
          );
          return true;
        },
      );
    });

    it('should fail closed before getClient I/O when uncached GoogleAuth has conflicting clientOptions without projectId', async () => {
      const auth = new GoogleAuth({
        clientOptions: {universeDomain: 'b.test'},
      });
      const getClientStub = sandbox
        .stub(auth, 'getClient')
        .rejects(new Error('unexpected getClient call'));
      const metadataAvailable = sandbox
        .stub(gcpMetadata, 'isAvailable')
        .rejects(new Error('unexpected metadata availability probe'));
      const metadataProject = sandbox
        .stub(gcpMetadata, 'project')
        .rejects(new Error('unexpected metadata project lookup'));

      await assert.rejects(
        assertUniverseDomain(auth, 'a.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(b\.test\)\./,
          );
          return true;
        },
      );
      assert.strictEqual(getClientStub.called, false);
      assert.strictEqual(metadataAvailable.called, false);
      assert.strictEqual(metadataProject.called, false);
    });

    it('should fail closed before getClient I/O for API-key GoogleAuth with conflicting clientOptions and no projectId', async () => {
      const auth = new GoogleAuth({
        apiKey: 'test-api-key',
        clientOptions: {universeDomain: 'b.test'},
      });
      const getClientStub = sandbox
        .stub(auth, 'getClient')
        .rejects(new Error('unexpected getClient call'));
      const metadataProject = sandbox
        .stub(gcpMetadata, 'project')
        .rejects(new Error('unexpected metadata project lookup'));

      await assert.rejects(
        assertUniverseDomain(auth, 'a.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(b\.test\)\./,
          );
          return true;
        },
      );
      assert.strictEqual(getClientStub.called, false);
      assert.strictEqual(metadataProject.called, false);
    });

    it('should fail closed on empty clientOptions.universeDomain for direct GoogleAuth even after getClient caches the credential', async () => {
      const auth = new GoogleAuth({
        credentials: serviceAccount('a.test'),
        clientOptions: {universeDomain: ''},
      });
      await auth.getClient();

      await assert.rejects(
        assertUniverseDomain(auth, 'a.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(\)\./,
          );
          return true;
        },
      );
    });

    it('should fail closed on empty clientOptions.universe_domain for direct GoogleAuth even after getClient caches the credential', async () => {
      const auth = new GoogleAuth({
        credentials: serviceAccount('a.test'),
        clientOptions: {universe_domain: ''},
      });
      await auth.getClient();

      await assert.rejects(
        assertUniverseDomain(auth, 'a.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(\)\./,
          );
          return true;
        },
      );
    });

    it('should reject internal clientOptions conflict for cached non-Compute credentials when universe_domain matches target', async () => {
      const auth = new GoogleAuth({
        credentials: serviceAccount('b.test'),
        clientOptions: {
          universeDomain: 'a.test',
          universe_domain: 'b.test',
        },
      });
      await auth.getClient();

      await assert.rejects(
        assertUniverseDomain(auth, 'b.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(b\.test\) does not match the universe domain found in the credentials \(a\.test\)\./,
          );
          return true;
        },
      );
    });

    it('should reject mismatched clientOptions.universeDomain for cached non-Compute credentials', async () => {
      const auth = new GoogleAuth({
        credentials: serviceAccount('a.test'),
        clientOptions: {universeDomain: 'b.test'},
      });
      await auth.getClient();

      await assert.rejects(
        assertUniverseDomain(auth, 'a.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(b\.test\)\./,
          );
          return true;
        },
      );
    });

    it('should short-circuit before nested getClient when a wrapped cross-copy GoogleAuth has conflicting clientOptions', async () => {
      const nestedGetClient = sandbox
        .stub()
        .rejects(new Error('unexpected nested getClient call'));
      const nestedAuth = {
        cachedCredential: null,
        clientOptions: {universeDomain: 'b.test'},
        getClient: nestedGetClient,
      };
      const outerAuth = new GoogleAuth({authClient: nestedAuth as never});

      await assert.rejects(
        assertUniverseDomain(outerAuth, 'a.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(b\.test\)\./,
          );
          return true;
        },
      );
      assert.strictEqual(nestedGetClient.called, false);
    });

    it('should fall back to nested clientOptions mismatch when a wrapped duck-typed auth rejects in getClient', async () => {
      const nestedAuth = {
        clientOptions: {universeDomain: 'b.test'},
        getClient: async () => {
          throw new Error('Could not load the default credentials.');
        },
      };
      const outerAuth = new GoogleAuth({authClient: nestedAuth as never});

      await assert.rejects(
        assertUniverseDomain(outerAuth, 'a.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(b\.test\)\./,
          );
          return true;
        },
      );
    });

    it('should reject conflicting clientOptions.universeDomain when a duck-typed auth object rejects in getClient', async () => {
      const auth = {
        clientOptions: {universeDomain: 'b.test'},
        getClient: async () => {
          throw new Error('Could not load the default credentials.');
        },
      };

      await assert.rejects(
        assertUniverseDomain(auth, 'a.test', {showCustomEndpointHint: true}),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(b\.test\)\./,
          );
          assert.match(
            err.message,
            /Setting apiEndpoint does not configure the universe domain; also set universeDomain or GOOGLE_CLOUD_UNIVERSE_DOMAIN alongside apiEndpoint\./,
          );
          return true;
        },
      );
    });

    it('should reject mismatched jsonContent when a duck-typed auth object rejects in getClient', async () => {
      const auth = {
        jsonContent: serviceAccount('b.test'),
        getClient: async () => {
          throw new Error('Could not load the default credentials.');
        },
      };

      await assert.rejects(
        assertUniverseDomain(auth, 'a.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(b\.test\)\./,
          );
          return true;
        },
      );
    });

    it('should reject internally conflicting clientOptions when a duck-typed auth object rejects in getClient', async () => {
      const auth = {
        clientOptions: {
          universeDomain: 'a.test',
          universe_domain: 'b.test',
        },
        getClient: async () => {
          throw new Error('Could not load the default credentials.');
        },
      };

      await assert.rejects(
        assertUniverseDomain(auth, 'a.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(b\.test\)\./,
          );
          return true;
        },
      );
    });

    it('should rethrow getClient error when clientOptions matches target universe', async () => {
      const auth = new GoogleAuth({
        clientOptions: {universeDomain: 'a.test'},
      });
      sandbox
        .stub(auth, 'getClient')
        .rejects(new Error('Could not load the default credentials.'));

      await assert.rejects(
        assertUniverseDomain(auth, 'a.test'),
        /Could not load the default credentials\./,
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

    it('should reject conflicting clientOptions.universeDomain before getClient when uncached GoogleAuth has no credentials', async () => {
      const auth = new GoogleAuth({
        clientOptions: {universeDomain: 'b.test'},
      });
      const getClientStub = sandbox
        .stub(auth, 'getClient')
        .rejects(new Error('Could not load the default credentials.'));

      await assert.rejects(
        assertUniverseDomainIfKnown(auth, 'a.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(b\.test\)\./,
          );
          return true;
        },
      );
      assert.strictEqual(getClientStub.called, false);
    });

    it('should reject conflicting clientOptions.universe_domain via catch fallback when a duck-typed auth rejects in getClient', async () => {
      const getClientStub = sandbox
        .stub()
        .rejects(new Error('Could not load the default credentials.'));
      const auth = {
        clientOptions: {universe_domain: 'b.test'},
        getClient: getClientStub,
      };

      await assert.rejects(
        assertUniverseDomainIfKnown(auth, 'a.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(b\.test\)\./,
          );
          return true;
        },
      );
      assert.strictEqual(getClientStub.calledOnce, true);
    });

    it('should accept matching clientOptions.universeDomain when getClient finds no credentials', async () => {
      const auth = new GoogleAuth({
        clientOptions: {universeDomain: 'a.test'},
      });
      const getClientStub = sandbox
        .stub(auth, 'getClient')
        .rejects(new Error('Could not load the default credentials.'));

      await assertUniverseDomainIfKnown(auth, 'a.test');
      assert.strictEqual(getClientStub.calledOnce, true);
    });

    it('should accept default Compute credentials without querying the metadata server', async () => {
      const lookup = sandbox
        .stub(GoogleAuth.prototype, 'getUniverseDomainFromMetadataServer')
        .rejects(new Error('unexpected metadata server call'));
      const metadataUniverse = sandbox
        .stub(gcpMetadata, 'universe')
        .rejects(new Error('unexpected metadata server call'));

      await assertUniverseDomainIfKnown(
        new GoogleAuth({authClient: new Compute()}),
        DEFAULT_UNIVERSE,
      );
      await assertUniverseDomainIfKnown(
        new GoogleAuth({authClient: new Compute()}),
        OTHER_UNIVERSE,
      );
      assert.strictEqual(lookup.called, false);
      assert.strictEqual(metadataUniverse.called, false);
    });

    it('should reject mismatched explicit Compute overrides', async () => {
      const lookup = sandbox
        .stub(GoogleAuth.prototype, 'getUniverseDomainFromMetadataServer')
        .rejects(new Error('unexpected metadata server call'));
      const metadataUniverse = sandbox
        .stub(gcpMetadata, 'universe')
        .rejects(new Error('unexpected metadata server call'));

      await assert.rejects(
        assertUniverseDomainIfKnown(
          new GoogleAuth({
            authClient: new Compute({universeDomain: OTHER_UNIVERSE}),
          }),
          DEFAULT_UNIVERSE,
        ),
        MISMATCH,
      );
      await assert.rejects(
        assertUniverseDomainIfKnown(
          new GoogleAuth({
            authClient: new Compute(),
            clientOptions: {universeDomain: DEFAULT_UNIVERSE},
          }),
          OTHER_UNIVERSE,
        ),
        MISMATCH,
      );
      assert.strictEqual(lookup.called, false);
      assert.strictEqual(metadataUniverse.called, false);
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

    it('should preserve resolved universeDomain for API-key-only options without mutating inputs', async () => {
      const frozenClientOptions = Object.freeze({quotaProjectId: 'my-proj'});
      const frozenOptions = Object.freeze({
        projectId: 'test-project',
        apiKey: 'test-api-key',
        universeDomain: OTHER_UNIVERSE,
        universe_domain: 'forwarded.test',
        clientOptions: frozenClientOptions,
      });
      const result = buildGoogleAuthOptions(
        frozenOptions as unknown as Parameters<
          typeof buildGoogleAuthOptions
        >[0],
        OTHER_UNIVERSE,
      );

      assert.notStrictEqual(result, frozenOptions);
      assert.notStrictEqual(result.clientOptions, frozenClientOptions);
      assert.strictEqual(result.universeDomain, OTHER_UNIVERSE);
      assert.strictEqual('universe_domain' in result, false);
      await assertUniverseDomain(new GoogleAuth(result), OTHER_UNIVERSE);

      const defaultResult = buildGoogleAuthOptions({
        projectId: 'test-project',
        apiKey: 'test-api-key',
      });
      assert.strictEqual(defaultResult.universeDomain, DEFAULT_UNIVERSE);
      await assertUniverseDomain(
        new GoogleAuth(defaultResult),
        DEFAULT_UNIVERSE,
      );
    });

    it('should preserve resolved universeDomain for clientOptions.apiKey without mutating inputs', async () => {
      const frozenClientOptions = Object.freeze({apiKey: 'test-api-key'});
      const frozenOptions = Object.freeze({
        projectId: 'test-project',
        universeDomain: OTHER_UNIVERSE,
        clientOptions: frozenClientOptions,
      });
      const result = buildGoogleAuthOptions(frozenOptions, OTHER_UNIVERSE);

      assert.notStrictEqual(result, frozenOptions);
      assert.notStrictEqual(result.clientOptions, frozenClientOptions);
      assert.strictEqual(result.universeDomain, OTHER_UNIVERSE);
      await assertUniverseDomain(new GoogleAuth(result), OTHER_UNIVERSE);
    });

    type AuthOpts = Parameters<typeof buildGoogleAuthOptions>[0];
    const stripUniverseCases: Array<[string, () => AuthOpts]> = [
      [
        'apiKey combined with keyFilename',
        () => ({apiKey: 'k', keyFilename: '/path/to/key.json'}),
      ],
      [
        'apiKey combined with keyFile',
        () => ({apiKey: 'k', keyFile: '/path/to/key.json'}),
      ],
      [
        'apiKey combined with credentials',
        () => ({apiKey: 'k', credentials: serviceAccount()}),
      ],
      [
        'apiKey combined with clientOptions.credentials',
        () => ({
          apiKey: 'k',
          clientOptions: {credentials: {access_token: 'test-token'}},
        }),
      ],
      [
        'clientOptions.apiKey combined with credentials',
        () => ({
          clientOptions: {apiKey: 'k'},
          credentials: serviceAccount(),
        }),
      ],
      [
        'apiKey combined with authClient',
        () => ({apiKey: 'k', authClient: new OAuth2Client()}),
      ],
      [
        'apiKey combined with auth',
        () => ({apiKey: 'k', auth: new GoogleAuth()}) as unknown as AuthOpts,
      ],
      [
        'apiKey combined with clientOptions.universeDomain',
        () => ({apiKey: 'k', clientOptions: {universeDomain: OTHER_UNIVERSE}}),
      ],
      [
        'apiKey combined with clientOptions.universe_domain',
        () => ({
          apiKey: 'k',
          clientOptions: {universe_domain: OTHER_UNIVERSE},
        }),
      ],
      ['whitespace-only apiKey', () => ({apiKey: '   '})],
      [
        'whitespace-only clientOptions.apiKey',
        () => ({clientOptions: {apiKey: '   '}}),
      ],
      [
        'whitespace-only apiKey shadowing clientOptions.apiKey',
        () => ({apiKey: '   ', clientOptions: {apiKey: 'k'}}),
      ],
    ];

    for (const [label, createOpts] of stripUniverseCases) {
      it(`should strip universeDomain for ${label}`, () => {
        const result = buildGoogleAuthOptions(
          {...createOpts(), universeDomain: OTHER_UNIVERSE},
          OTHER_UNIVERSE,
        );
        assert.strictEqual('universeDomain' in result, false);
      });
    }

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

    it('should strip clientOptions universe keys when authClient is provided while still cloning clientOptions', () => {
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

    it('should forward conflicting clientOptions.universeDomain without throwing when defaulting to googleapis.com', () => {
      const result = buildGoogleAuthOptions(
        {clientOptions: {universeDomain: OTHER_UNIVERSE}},
        undefined,
      );

      assert.strictEqual('universeDomain' in result, false);
      assert.strictEqual(
        (result.clientOptions as {universeDomain?: string}).universeDomain,
        OTHER_UNIVERSE,
      );
    });

    it('should forward conflicting clientOptions.universeDomain without throwing when universeDomain is configured', () => {
      const result = buildGoogleAuthOptions(
        {clientOptions: {universeDomain: ' another.test '}},
        OTHER_UNIVERSE,
      );

      assert.strictEqual('universeDomain' in result, false);
      assert.strictEqual(
        (result.clientOptions as {universeDomain?: string}).universeDomain,
        'another.test',
      );
    });

    it('should forward conflicting clientOptions.universe_domain without throwing when defaulting to googleapis.com', () => {
      const result = buildGoogleAuthOptions(
        {clientOptions: {universe_domain: OTHER_UNIVERSE}},
        undefined,
      );

      assert.strictEqual('universeDomain' in result, false);
      assert.strictEqual(
        (result.clientOptions as {universe_domain?: string}).universe_domain,
        OTHER_UNIVERSE,
      );
    });

    it('should forward conflicting clientOptions.universe_domain without throwing when universeDomain is configured', () => {
      const result = buildGoogleAuthOptions(
        {clientOptions: {universe_domain: ' another.test '}},
        OTHER_UNIVERSE,
      );

      assert.strictEqual('universeDomain' in result, false);
      assert.strictEqual(
        (result.clientOptions as {universe_domain?: string}).universe_domain,
        'another.test',
      );
    });

    it('should forward internally conflicting clientOptions.universeDomain and clientOptions.universe_domain without throwing', () => {
      const result = buildGoogleAuthOptions(
        {
          clientOptions: {
            universeDomain: ' a.test ',
            universe_domain: ' b.test ',
          },
        },
        'b.test',
      );

      assert.strictEqual('universeDomain' in result, false);
      assert.strictEqual(
        (result.clientOptions as {universeDomain?: string}).universeDomain,
        'a.test',
      );
      assert.strictEqual(
        (result.clientOptions as {universe_domain?: string}).universe_domain,
        'b.test',
      );
    });

    it('should strip top-level universeDomain and fail closed when apiKey is combined with conflicting clientOptions.universeDomain', async () => {
      const result = buildGoogleAuthOptions(
        {
          projectId: 'test-project',
          apiKey: 'test-api-key',
          universeDomain: 'a.test',
          clientOptions: {universeDomain: 'b.test'},
        },
        'a.test',
      );

      assert.strictEqual('universeDomain' in result, false);
      assert.strictEqual(
        (result.clientOptions as {universeDomain?: string}).universeDomain,
        'b.test',
      );
      await assert.rejects(
        assertUniverseDomain(new GoogleAuth(result), 'a.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(b\.test\)\./,
          );
          return true;
        },
      );
    });

    it('should strip top-level universeDomain and fail closed when apiKey is combined with conflicting clientOptions.universe_domain', async () => {
      const result = buildGoogleAuthOptions(
        {
          projectId: 'test-project',
          apiKey: 'test-api-key',
          universeDomain: 'a.test',
          clientOptions: {universe_domain: 'b.test'},
        },
        'a.test',
      );

      assert.strictEqual('universeDomain' in result, false);
      assert.strictEqual(
        (result.clientOptions as {universe_domain?: string}).universe_domain,
        'b.test',
      );
      await assert.rejects(
        assertUniverseDomain(new GoogleAuth(result), 'a.test'),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(a\.test\) does not match the universe domain found in the credentials \(b\.test\)\./,
          );
          return true;
        },
      );
    });
  });
});
