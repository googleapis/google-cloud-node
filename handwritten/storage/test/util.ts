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
  assertNoDotPathSegments,
  assertUniverseDomain,
  augmentError,
  buildGoogleAuthOptions,
  encodeObjectName,
  encodePathSegment,
  encodeProjectIdPathSegment,
  isCustomEndpoint,
  isUnsetProjectId,
  normalizeObjectName,
  normalizeUniverseDomain,
  resolveConfiguredUniverseDomain,
  resolveProjectIdPathSegment,
  sanitizeEndpoint,
  assertUniverseDomainIfKnown,
  setErrorProperty,
  signBlob,
} from '../src/util.js';
import {BucketExceptionMessages} from '../src/bucket.js';
import {FileExceptionMessages} from '../src/file.js';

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
  const BLANK_UNIVERSE_ERROR =
    /The configured universe domain cannot be empty or whitespace-only\./;
  function mismatchMessage(configured: string, found: string): string {
    return (
      `The configured universe domain (${configured}) does not match the universe domain found in the credentials (${found}). ` +
      "If you haven't configured the universe domain explicitly, googleapis.com is the default."
    );
  }
  let sandbox: sinon.SinonSandbox;

  function expectUniverseMismatch(expectedUniverse: string) {
    return {
      message: mismatchMessage(expectedUniverse, DEFAULT_UNIVERSE),
    };
  }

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
            mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
          );
          return true;
        },
      );
      await assert.rejects(
        assertUniverseDomain(
          authFor(serviceAccount(DEFAULT_UNIVERSE)),
          OTHER_UNIVERSE,
        ),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            mismatchMessage(OTHER_UNIVERSE, DEFAULT_UNIVERSE),
          );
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

    it('should reject when universeDomain on the auth object conflicts with its auth client', async () => {
      const auth = new GoogleAuth({
        authClient: new OAuth2Client(),
        universeDomain: OTHER_UNIVERSE,
      });

      await assert.rejects(
        assertUniverseDomain(auth, DEFAULT_UNIVERSE),
        MISMATCH,
      );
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
            assert.strictEqual(
              err.message,
              mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
            );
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
              assert.strictEqual(
                err.message,
                mismatchMessage(mismatchedUniverse, matchingUniverse),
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

      it('should reject internal clientOptions universeDomain vs universe_domain conflict for Compute credentials', async () => {
        const conflictingAuth = new GoogleAuth({
          authClient: new Compute(),
          clientOptions: {
            universeDomain: 'a.test',
            universe_domain: 'b.test',
          },
        });
        await assert.rejects(
          assertUniverseDomain(conflictingAuth, 'b.test'),
          MISMATCH,
        );
        await assert.rejects(
          assertUniverseDomain(conflictingAuth, 'a.test'),
          MISMATCH,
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

      it('should recognize credentials of a VM created by another copy of the auth library', async () => {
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

      it('should reject empty or whitespace-only target universe domain for default Compute credentials without querying the metadata server', async () => {
        await assert.rejects(
          assertUniverseDomain(new GoogleAuth({authClient: new Compute()}), ''),
          BLANK_UNIVERSE_ERROR,
        );
        await assert.rejects(
          assertUniverseDomain(
            new GoogleAuth({authClient: new Compute()}),
            '   ',
          ),
          BLANK_UNIVERSE_ERROR,
        );
        await assert.rejects(
          assertUniverseDomain(new Compute(), '\t'),
          BLANK_UNIVERSE_ERROR,
        );
        assert.strictEqual(lookup.called, false);
        assert.strictEqual(metadataUniverse.called, false);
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

    const clientOptionsMismatchCases: Array<
      [string, () => GoogleAuth, string, string]
    > = [
      [
        'mismatched clientOptions.universeDomain',
        () =>
          new GoogleAuth({
            credentials: serviceAccount('a.test'),
            clientOptions: {universeDomain: 'b.test'},
          }),
        'a.test',
        'b.test',
      ],
      [
        'mismatched clientOptions.universe_domain',
        () =>
          new GoogleAuth({
            credentials: serviceAccount('a.test'),
            clientOptions: {universe_domain: 'b.test'},
          }),
        'a.test',
        'b.test',
      ],
      [
        'conflicting clientOptions universeDomain vs universe_domain (matching universe_domain)',
        () =>
          new GoogleAuth({
            credentials: serviceAccount('b.test'),
            clientOptions: {
              universeDomain: 'a.test',
              universe_domain: 'b.test',
            },
          }),
        'b.test',
        'a.test',
      ],
      [
        'conflicting clientOptions universeDomain vs universe_domain (matching universeDomain)',
        () =>
          new GoogleAuth({
            credentials: serviceAccount('a.test'),
            clientOptions: {
              universeDomain: 'a.test',
              universe_domain: 'b.test',
            },
          }),
        'a.test',
        'b.test',
      ],
      [
        'empty clientOptions.universeDomain',
        () =>
          new GoogleAuth({
            credentials: serviceAccount('a.test'),
            clientOptions: {universeDomain: ''},
          }),
        'a.test',
        '',
      ],
      [
        'empty clientOptions.universe_domain',
        () =>
          new GoogleAuth({
            credentials: serviceAccount('a.test'),
            clientOptions: {universe_domain: ''},
          }),
        'a.test',
        '',
      ],
      [
        'API-key client with conflicting clientOptions.universeDomain',
        () =>
          new GoogleAuth({
            projectId: 'test-project',
            apiKey: 'test-api-key',
            clientOptions: {universeDomain: 'b.test'},
          }),
        'a.test',
        'b.test',
      ],
      [
        'API-key client with conflicting clientOptions universeDomain vs universe_domain',
        () =>
          new GoogleAuth({
            projectId: 'test-project',
            apiKey: 'test-api-key',
            clientOptions: {
              universeDomain: 'a.test',
              universe_domain: 'b.test',
            },
          }),
        'b.test',
        'a.test',
      ],
    ];

    for (const [
      label,
      createAuth,
      target,
      expectedFound,
    ] of clientOptionsMismatchCases) {
      it(`should reject ${label}`, async () => {
        await assert.rejects(
          assertUniverseDomain(createAuth(), target),
          (err: Error) => {
            assert.strictEqual(
              err.message,
              mismatchMessage(target, expectedFound),
            );
            return true;
          },
        );
      });
    }

    it('should reject default credentials when target universe domain is empty or whitespace-only', async () => {
      await assert.rejects(
        assertUniverseDomain(authFor(serviceAccount()), ''),
        expectUniverseMismatch(''),
      );
      await assert.rejects(
        assertUniverseDomain(authFor(serviceAccount()), '   '),
        expectUniverseMismatch('   '),
      );
    });

    it('should reject when both target and credential universe domain are empty or whitespace-only', async () => {
      await assert.rejects(
        assertUniverseDomain(new OAuth2Client({universeDomain: ''}), ''),
        BLANK_UNIVERSE_ERROR,
      );
      await assert.rejects(
        assertUniverseDomain(new OAuth2Client({universeDomain: '   '}), '   '),
        BLANK_UNIVERSE_ERROR,
      );
    });

    it('should allow blank universe domain when auth is undefined or reports no universe domain', async () => {
      assert.strictEqual(await assertUniverseDomain(undefined, ''), '');
      assert.strictEqual(await assertUniverseDomain(undefined, '   '), '   ');

      const authWithNoUniverse = new GoogleAuth();
      sandbox
        .stub(authWithNoUniverse, 'getClient')
        .resolves({universeDomain: undefined} as never);
      assert.strictEqual(
        await assertUniverseDomain(authWithNoUniverse, ''),
        '',
      );
      assert.strictEqual(
        await assertUniverseDomain(authWithNoUniverse, '   '),
        '   ',
      );
      assert.strictEqual(
        await assertUniverseDomain({universeDomain: undefined}, ''),
        '',
      );
      assert.strictEqual(
        await assertUniverseDomain({universeDomain: undefined}, '   '),
        '   ',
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
          assert.strictEqual(
            err.message,
            mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
          );
          return true;
        },
      );
    });

    it('should rethrow when both target and credential universe domain are empty or whitespace-only', async () => {
      await assert.rejects(
        assertUniverseDomainIfKnown(new OAuth2Client({universeDomain: ''}), ''),
        BLANK_UNIVERSE_ERROR,
      );
      await assert.rejects(
        assertUniverseDomainIfKnown(
          new OAuth2Client({universeDomain: '   '}),
          '   ',
        ),
        BLANK_UNIVERSE_ERROR,
      );
    });

    it('should rethrow empty or whitespace-only target universe domain for default Compute credentials', async () => {
      const lookup = sandbox
        .stub(GoogleAuth.prototype, 'getUniverseDomainFromMetadataServer')
        .rejects(new Error('unexpected metadata server call'));
      const metadataUniverse = sandbox
        .stub(gcpMetadata, 'universe')
        .rejects(new Error('unexpected metadata server call'));

      await assert.rejects(
        assertUniverseDomainIfKnown(
          new GoogleAuth({authClient: new Compute()}),
          '',
        ),
        BLANK_UNIVERSE_ERROR,
      );
      await assert.rejects(
        assertUniverseDomainIfKnown(new Compute(), '   '),
        BLANK_UNIVERSE_ERROR,
      );
      assert.strictEqual(lookup.called, false);
      assert.strictEqual(metadataUniverse.called, false);
    });

    it('should accept an auth object that finds no credentials', async () => {
      const auth = new GoogleAuth();
      sandbox
        .stub(auth, 'getClient')
        .rejects(new Error('Could not load the default credentials.'));

      await assertUniverseDomainIfKnown(auth, DEFAULT_UNIVERSE);
      await assertUniverseDomainIfKnown(auth, OTHER_UNIVERSE);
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
          assert.strictEqual(
            err.message,
            mismatchMessage(DEFAULT_UNIVERSE, OTHER_UNIVERSE),
          );
          return true;
        },
      );
      assert.strictEqual(sign.called, false);
    });

    it('should reject empty or whitespace-only universe domain without a custom signing endpoint', async () => {
      const sign = sandbox.stub().resolves('signature');
      await assert.rejects(signBlob({sign}, '', 'data'), BLANK_UNIVERSE_ERROR);
      await assert.rejects(
        signBlob({sign}, '   ', 'data'),
        BLANK_UNIVERSE_ERROR,
      );
      assert.strictEqual(sign.called, false);
    });

    it('should sign with a custom signing endpoint when universe domain is blank and auth reports no universe domain', async () => {
      const sign = sandbox.stub().resolves('signature');
      assert.strictEqual(
        await signBlob({sign}, '', 'data', 'https://my-endpoint.com'),
        'signature',
      );
      assert.strictEqual(
        await signBlob({sign}, ' ', 'data', 'https://my-endpoint.com'),
        'signature',
      );
      assert.strictEqual(sign.callCount, 2);
      assert.deepStrictEqual(sign.firstCall.args, [
        'data',
        'https://my-endpoint.com',
      ]);
      assert.deepStrictEqual(sign.secondCall.args, [
        'data',
        'https://my-endpoint.com',
      ]);
    });
  });

  describe('normalizeUniverseDomain', () => {
    it('should trim non-whitespace strings, preserve empty and whitespace-only strings, and return undefined for non-string values', () => {
      assert.strictEqual(
        normalizeUniverseDomain(` ${OTHER_UNIVERSE} `),
        OTHER_UNIVERSE,
      );
      assert.strictEqual(normalizeUniverseDomain(''), '');
      assert.strictEqual(normalizeUniverseDomain('   '), '   ');
      assert.strictEqual(normalizeUniverseDomain('\t'), '\t');
      assert.strictEqual(normalizeUniverseDomain('\n'), '\n');
      assert.strictEqual(normalizeUniverseDomain('\u00A0'), '\u00A0');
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

    it('should resolve explicit universeDomain option and trim surrounding whitespace on non-empty values', () => {
      assert.strictEqual(
        resolveConfiguredUniverseDomain(` ${OTHER_UNIVERSE} `),
        OTHER_UNIVERSE,
      );
    });

    it('should resolve from GOOGLE_CLOUD_UNIVERSE_DOMAIN when option is unset', () => {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;
      assert.strictEqual(resolveConfiguredUniverseDomain(), OTHER_UNIVERSE);
    });

    it('should fall through when GOOGLE_CLOUD_UNIVERSE_DOMAIN is empty', () => {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '';
      assert.strictEqual(resolveConfiguredUniverseDomain(), undefined);
    });

    it('should preserve whitespace-only GOOGLE_CLOUD_UNIVERSE_DOMAIN values instead of treating them as unset', () => {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '   ';
      assert.strictEqual(resolveConfiguredUniverseDomain(), '   ');
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '\t';
      assert.strictEqual(resolveConfiguredUniverseDomain(), '\t');
    });

    it('should prioritize explicit universeDomain over GOOGLE_CLOUD_UNIVERSE_DOMAIN', () => {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env.test';
      assert.strictEqual(
        resolveConfiguredUniverseDomain('explicit.test'),
        'explicit.test',
      );
    });

    it('should preserve explicit empty and whitespace-only universeDomain options instead of falling through to GOOGLE_CLOUD_UNIVERSE_DOMAIN', () => {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;
      assert.strictEqual(resolveConfiguredUniverseDomain(''), '');
      assert.strictEqual(resolveConfiguredUniverseDomain('   '), '   ');
      assert.strictEqual(resolveConfiguredUniverseDomain('\t'), '\t');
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
      assert.strictEqual(
        isCustomEndpoint('https://storage.googleapis.com', '   '),
        true,
      );
      assert.strictEqual(
        isCustomEndpoint('https://storage.googleapis.com', ''),
        true,
      );
      assert.strictEqual(isCustomEndpoint('https://storage.   ', '   '), false);
      assert.strictEqual(isCustomEndpoint('https://storage.\t', '\t'), false);
      assert.strictEqual(isCustomEndpoint('https://storage.', ''), false);
      assert.strictEqual(isCustomEndpoint('https://storage.   ', ''), true);
      assert.strictEqual(isCustomEndpoint('https://storage.', '   '), true);
      assert.strictEqual(
        isCustomEndpoint(
          'https://storage.my\tuniverse.test',
          'my\tuniverse.test',
        ),
        false,
      );
      assert.strictEqual(
        isCustomEndpoint('HTTPS://STORAGE.BAD HOST', 'BAD HOST'),
        false,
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

    it('should delete non-string clientOptions universe keys from the clone', () => {
      const callerClientOptions = {
        quotaProjectId: 'my-proj',
        universeDomain: undefined,
        universe_domain: null as unknown as string,
      };
      const result = buildGoogleAuthOptions(
        {clientOptions: callerClientOptions},
        undefined,
      );

      assert.notStrictEqual(result.clientOptions, callerClientOptions);
      assert.strictEqual('universeDomain' in result.clientOptions!, false);
      assert.strictEqual('universe_domain' in result.clientOptions!, false);
      assert.deepStrictEqual(result.clientOptions, {quotaProjectId: 'my-proj'});
      assert.strictEqual('universeDomain' in callerClientOptions, true);
      assert.strictEqual(callerClientOptions.universe_domain, null);
    });

    it('should forward empty or whitespace-only clientOptions universe keys without throwing and fail closed at request time', async () => {
      const cases: Array<
        [Record<string, string>, string | undefined, string, string]
      > = [
        [{universeDomain: ''}, undefined, DEFAULT_UNIVERSE, ''],
        [{universeDomain: '   '}, undefined, DEFAULT_UNIVERSE, '   '],
        [
          {universeDomain: OTHER_UNIVERSE, universe_domain: ''},
          OTHER_UNIVERSE,
          OTHER_UNIVERSE,
          '',
        ],
        [
          {universeDomain: OTHER_UNIVERSE, universe_domain: '   '},
          OTHER_UNIVERSE,
          OTHER_UNIVERSE,
          '   ',
        ],
      ];

      for (const [clientOptions, configured, target, expectedFound] of cases) {
        const result = buildGoogleAuthOptions(
          {credentials: serviceAccount(target), clientOptions},
          configured,
        );
        assert.strictEqual('universeDomain' in result, false);
        assert.deepStrictEqual(result.clientOptions, clientOptions);
        await assert.rejects(
          assertUniverseDomain(new GoogleAuth(result), target),
          {
            message: mismatchMessage(target, expectedFound),
          },
        );
      }
    });

    it('should forward conflicting clientOptions.universeDomain when configuredUniverse is explicit empty or whitespace-only and fail closed at request time', async () => {
      for (const configured of ['', '   ']) {
        const result = buildGoogleAuthOptions(
          {
            credentials: serviceAccount(),
            clientOptions: {universeDomain: DEFAULT_UNIVERSE},
          },
          configured,
        );
        assert.strictEqual('universeDomain' in result, false);
        assert.deepStrictEqual(result.clientOptions, {
          universeDomain: DEFAULT_UNIVERSE,
        });
        await assert.rejects(
          assertUniverseDomain(new GoogleAuth(result), configured),
          expectUniverseMismatch(configured),
        );
      }
    });

    it('should forward matching empty or whitespace-only clientOptions universe keys and fail closed for apiKey clients', async () => {
      const assertForwardedBlankApiKey = async (configured: string) => {
        const result = buildGoogleAuthOptions(
          {
            apiKey: 'test-api-key',
            projectId: 'my-proj',
            clientOptions: {
              quotaProjectId: 'my-proj',
              universeDomain: configured,
              universe_domain: configured,
            },
          },
          configured,
        );
        assert.strictEqual('universeDomain' in result, false);
        assert.deepStrictEqual(result.clientOptions, {
          quotaProjectId: 'my-proj',
          universeDomain: configured,
          universe_domain: configured,
        });
        await assert.rejects(
          assertUniverseDomain(new GoogleAuth(result), configured),
          BLANK_UNIVERSE_ERROR,
        );
      };
      await assertForwardedBlankApiKey('');
      await assertForwardedBlankApiKey('   ');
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

    it('should strip top-level universeDomain and forward conflicting clientOptions for API-key clients', async () => {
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
        MISMATCH,
      );
    });
  });
});

describe('setErrorProperty', () => {
  it('should redefine a configurable read-only property in place via Object.defineProperty', () => {
    const err = new Error('Original');
    Object.defineProperty(err, 'code', {
      value: 500,
      writable: false,
      enumerable: true,
      configurable: true,
    });

    const result = setErrorProperty(err, 'code', 401);

    assert.strictEqual(result, err);
    assert.strictEqual((result as Error & {code?: number}).code, 401);
    const desc = Object.getOwnPropertyDescriptor(result, 'code');
    assert.strictEqual(desc?.writable, true);
    assert.strictEqual(desc?.enumerable, true);
    assert.strictEqual(desc?.configurable, true);
  });

  it('should fall back to Object.defineProperty when a no-op setter ignores assignment', () => {
    const err = new Error('Original');
    Object.defineProperty(err, 'message', {
      get: () => 'Immutable getter value',
      set: () => {},
      enumerable: false,
      configurable: true,
    });

    const result = setErrorProperty(err, 'message', 'Updated message', false);

    assert.strictEqual(result, err);
    assert.strictEqual(result.message, 'Updated message');
    const desc = Object.getOwnPropertyDescriptor(result, 'message');
    assert.strictEqual(desc?.value, 'Updated message');
    assert.strictEqual(desc?.writable, true);
    assert.strictEqual(desc?.enumerable, false);
    assert.strictEqual(desc?.configurable, true);
  });

  it('should clone a frozen DOMException without throwing ERR_INVALID_THIS when reading name, message, or code', () => {
    const domErr = Object.freeze(
      new DOMException('The operation was aborted', 'AbortError'),
    );
    const originalStack = domErr.stack;

    const withStatus = setErrorProperty(domErr, 'status', 401);
    assert.notStrictEqual(withStatus, domErr);
    assert.ok(withStatus instanceof DOMException);
    assert.strictEqual(withStatus.name, 'AbortError');
    assert.strictEqual(withStatus.message, 'The operation was aborted');
    assert.strictEqual(withStatus.code, DOMException.ABORT_ERR);
    assert.strictEqual(withStatus.stack, originalStack);
    assert.strictEqual(
      (withStatus as DOMException & {status?: number}).status,
      401,
    );
    for (const prop of ['name', 'message', 'code'] as const) {
      const protoDesc = Object.getOwnPropertyDescriptor(
        DOMException.prototype,
        prop,
      );
      assert.strictEqual(
        Object.getOwnPropertyDescriptor(withStatus, prop)?.enumerable,
        protoDesc?.enumerable ?? false,
      );
    }

    const withCode = setErrorProperty(domErr, 'code', 499);
    assert.notStrictEqual(withCode, domErr);
    assert.ok(withCode instanceof DOMException);
    assert.strictEqual(withCode.name, 'AbortError');
    assert.strictEqual(withCode.message, 'The operation was aborted');
    assert.strictEqual(withCode.code, 499);
    assert.strictEqual(withCode.stack, originalStack);
    for (const prop of ['name', 'message'] as const) {
      const protoDesc = Object.getOwnPropertyDescriptor(
        DOMException.prototype,
        prop,
      );
      assert.strictEqual(
        Object.getOwnPropertyDescriptor(withCode, prop)?.enumerable,
        protoDesc?.enumerable ?? false,
      );
    }
  });

  it('should ignore throwing inherited getters and skip plain prototype data properties when cloning a frozen error', () => {
    const proto = Object.create(Error.prototype);
    Object.defineProperty(proto, 'code', {
      get() {
        throw new Error('inherited code getter failed');
      },
      enumerable: true,
      configurable: true,
    });
    const err = Object.create(proto) as Error & {status?: number};
    Object.defineProperty(err, 'message', {
      value: 'Original',
      writable: true,
      enumerable: false,
      configurable: true,
    });
    Object.freeze(err);

    const result = setErrorProperty(err, 'status', 401);

    assert.notStrictEqual(result, err);
    assert.strictEqual(result.status, 401);
    assert.strictEqual(result.message, 'Original');
    assert.strictEqual(result.name, 'Error');
    assert.strictEqual(
      Object.prototype.hasOwnProperty.call(result, 'code'),
      false,
    );
    assert.strictEqual(
      Object.prototype.hasOwnProperty.call(result, 'name'),
      false,
    );
  });

  for (const testCase of [
    {
      label: 'writable non-enumerable code',
      key: 'code',
      initialValue: 500,
      nextValue: 401,
      writable: true,
      enumerable: false,
      defaultEnumerable: true,
      frozen: false,
    },
    {
      label: 'read-only non-enumerable code',
      key: 'code',
      initialValue: 500,
      nextValue: 401,
      writable: false,
      enumerable: false,
      defaultEnumerable: true,
      frozen: false,
    },
    {
      label: 'frozen non-enumerable code',
      key: 'code',
      initialValue: 500,
      nextValue: 401,
      writable: true,
      enumerable: false,
      defaultEnumerable: true,
      frozen: true,
    },
    {
      label: 'writable enumerable message',
      key: 'message',
      initialValue: 'Original',
      nextValue: 'Updated',
      writable: true,
      enumerable: true,
      defaultEnumerable: false,
      frozen: false,
    },
    {
      label: 'read-only enumerable message',
      key: 'message',
      initialValue: 'Original',
      nextValue: 'Updated',
      writable: false,
      enumerable: true,
      defaultEnumerable: false,
      frozen: false,
    },
    {
      label: 'frozen enumerable message',
      key: 'message',
      initialValue: 'Original',
      nextValue: 'Updated',
      writable: true,
      enumerable: true,
      defaultEnumerable: false,
      frozen: true,
    },
  ]) {
    it(`should preserve existing enumerable value opposite to default for ${testCase.label}`, () => {
      const err = new Error('Original');
      Object.defineProperty(err, testCase.key, {
        value: testCase.initialValue,
        writable: testCase.writable,
        enumerable: testCase.enumerable,
        configurable: true,
      });
      if (testCase.frozen) {
        Object.freeze(err);
      }

      const result = setErrorProperty(
        err,
        testCase.key,
        testCase.nextValue,
        testCase.defaultEnumerable,
      );

      if (testCase.frozen) {
        assert.notStrictEqual(result, err);
      } else {
        assert.strictEqual(result, err);
      }
      assert.strictEqual(
        (result as unknown as Record<string, unknown>)[testCase.key],
        testCase.nextValue,
      );
      assert.strictEqual(
        Object.getOwnPropertyDescriptor(result, testCase.key)?.enumerable,
        testCase.enumerable,
      );
    });
  }
});

describe('augmentError', () => {
  const cpuStarvationHint =
    ' (Hint: This may be caused by severe CPU starvation or network throttling in constrained environments like Kubernetes.)';
  const tokenExpirationHint =
    ' (Hint: If this occurs intermittently under heavy load, check your container for CPU starvation which can cause tokens to expire in flight.)';

  const createFetchError = (cause: unknown): TypeError & {cause?: unknown} =>
    new (
      TypeError as unknown as new (
        message: string,
        options?: {cause?: unknown},
      ) => TypeError & {cause?: unknown}
    )('fetch failed', {cause});

  const createErrorWithCause = (
    message: string,
    cause: unknown,
  ): Error & {cause?: unknown} =>
    new (
      Error as unknown as new (
        message: string,
        options?: {cause?: unknown},
      ) => Error & {cause?: unknown}
    )(message, {cause});

  for (const tlsMessage of [
    'Client network socket disconnected before secure TLS connection was established',
    'TLS handshake timeout',
    'TLS handshake timed out',
  ]) {
    it(`should append CPU starvation hint for TLS disconnect/timeout cause: "${tlsMessage}"`, () => {
      const fetchError = createFetchError(new Error(tlsMessage));
      const augmented = augmentError(fetchError);
      assert.strictEqual(augmented.message, `fetch failed${cpuStarvationHint}`);
    });
  }

  for (const unrelatedMessage of [
    'TLS certificate verification failed',
    'TLSv1 alert protocol version',
    'TLS protocol error',
    'TLS handshake failed: wrong version number',
    'socket disconnected',
    'connection timeout',
    'request timed out',
  ]) {
    it(`should not append CPU starvation hint for non-matching cause: "${unrelatedMessage}"`, () => {
      const fetchError = createFetchError(new Error(unrelatedMessage));
      const augmented = augmentError(fetchError);
      assert.strictEqual(augmented.message, 'fetch failed');
    });
  }

  for (const primitiveOrNull of [null, undefined, 401, 'fetch failed']) {
    it(`should return ${String(primitiveOrNull)} unchanged`, () => {
      assert.strictEqual(augmentError(primitiveOrNull), primitiveOrNull);
    });
  }

  it('should append 401 hint when error has a missing or non-string message', () => {
    const missingMessageErr = {status: 401} as {
      status: number;
      message?: unknown;
    };
    const augmentedMissing = augmentError(missingMessageErr);
    assert.strictEqual(augmentedMissing, missingMessageErr);
    assert.strictEqual(augmentedMissing.message, tokenExpirationHint);

    const nonStringMessageErr = {code: 401, message: 123} as {
      code: number;
      message?: unknown;
    };
    const augmentedNonString = augmentError(nonStringMessageErr);
    assert.strictEqual(augmentedNonString, nonStringMessageErr);
    assert.strictEqual(augmentedNonString.message, tokenExpirationHint);
  });

  for (const [label, createError] of [
    [
      "status: '401'",
      () => Object.assign(new Error('Invalid Credentials'), {status: '401'}),
    ],
    [
      "code: '401'",
      () => Object.assign(new Error('Invalid Credentials'), {code: '401'}),
    ],
    [
      'response.status: 401',
      () =>
        Object.assign(new Error('Invalid Credentials'), {
          response: {status: 401},
        }),
    ],
    [
      "response.status: '401'",
      () =>
        Object.assign(new Error('Invalid Credentials'), {
          response: {status: '401'},
        }),
    ],
  ] as const) {
    it(`should append 401 hint when error has ${label}`, () => {
      const err = createError();
      const augmented = augmentError(err);
      assert.strictEqual(
        augmented.message,
        `Invalid Credentials${tokenExpirationHint}`,
      );
    });
  }

  it('should augment a frozen 401 DOMException without throwing ERR_INVALID_THIS', () => {
    const domErr = Object.freeze(
      Object.assign(new DOMException('Invalid Credentials', 'AbortError'), {
        status: 401,
      }),
    );
    const originalStack = domErr.stack;

    const augmented = augmentError(domErr);

    assert.notStrictEqual(augmented, domErr);
    assert.ok(augmented instanceof DOMException);
    assert.strictEqual(augmented.name, 'AbortError');
    assert.strictEqual(
      augmented.message,
      `Invalid Credentials${tokenExpirationHint}`,
    );
    assert.strictEqual(augmented.code, DOMException.ABORT_ERR);
    assert.strictEqual(augmented.status, 401);
    assert.strictEqual(augmented.stack, originalStack);
  });

  it('should not append duplicate hints when called repeatedly on a 401 error', () => {
    const err = Object.assign(new Error('Invalid Credentials'), {
      status: 401,
    });

    const first = augmentError(err);
    const second = augmentError(first);

    assert.strictEqual(second, first);
    assert.strictEqual(
      second.message,
      `Invalid Credentials${tokenExpirationHint}`,
    );
  });

  it('should not append duplicate hints when called repeatedly on a wrapped fetch timeout error', () => {
    const undiciCause = Object.assign(new Error('Connect Timeout Error'), {
      code: 'UND_ERR_CONNECT_TIMEOUT',
    });
    const fetchError = createFetchError(undiciCause);
    const wrappedError = createErrorWithCause('Request failed', fetchError);

    const first = augmentError(wrappedError);
    const second = augmentError(first);

    assert.strictEqual(second, first);
    assert.strictEqual(second.message, `Request failed${cpuStarvationHint}`);
  });
});

describe('path segment encoding and validation', () => {
  describe('normalizeObjectName', () => {
    it('should return normalized primitive string for valid object names', () => {
      assert.strictEqual(normalizeObjectName('.env'), '.env');
      assert.strictEqual(
        normalizeObjectName(new String('folder/../file') as unknown as string),
        'folder/../file',
      );
    });

    it('should reject empty, nullish, and dot-only object names', () => {
      assert.throws(() => normalizeObjectName(''), {
        message: BucketExceptionMessages.SPECIFY_FILE_NAME,
      });
      assert.throws(() => normalizeObjectName('.'), {
        message: FileExceptionMessages.INVALID_FILE_NAME,
      });
      assert.throws(() => normalizeObjectName('..'), {
        message: FileExceptionMessages.INVALID_FILE_NAME,
      });
    });
  });

  describe('encodeObjectName', () => {
    it('should reject an empty object name', () => {
      assert.throws(() => encodeObjectName(''), {
        message: BucketExceptionMessages.SPECIFY_FILE_NAME,
      });
      assert.throws(() => encodeObjectName(null as unknown as string), {
        message: BucketExceptionMessages.SPECIFY_FILE_NAME,
      });
      assert.throws(() => encodeObjectName(undefined as unknown as string), {
        message: BucketExceptionMessages.SPECIFY_FILE_NAME,
      });
      assert.throws(() => encodeObjectName([''] as unknown as string), {
        message: BucketExceptionMessages.SPECIFY_FILE_NAME,
      });
    });

    for (const invalidName of ['.', '..']) {
      it(`should reject dot-only object name "${invalidName}"`, () => {
        assert.throws(() => encodeObjectName(invalidName), {
          message: FileExceptionMessages.INVALID_FILE_NAME,
        });
      });
    }

    it('should reject non-string values coercing to "." or ".."', () => {
      for (const nonString of [
        ['.'],
        ['..'],
        new String('.'),
        new String('..'),
        {toString: () => '..'},
      ]) {
        assert.throws(() => encodeObjectName(nonString as unknown as string), {
          message: FileExceptionMessages.INVALID_FILE_NAME,
        });
      }
    });

    for (const validName of [
      '.env',
      '.gitignore',
      'folder/../file',
      '../file',
      'folder/..',
      'a/./b',
      '...',
      '..foo',
      'foo..',
      '%2e',
      '%2e%2e',
    ]) {
      it(`should encode valid dot-containing object name "${validName}" without collapsing path segments`, () => {
        const encoded = encodeObjectName(validName);
        assert.strictEqual(encoded, encodeURIComponent(validName));

        const resolved = new URL(
          `/storage/v1/b/my-bucket/o/${encoded}/acl`,
          'https://storage.googleapis.com/storage/v1',
        );
        assert.strictEqual(
          resolved.pathname,
          `/storage/v1/b/my-bucket/o/${encoded}/acl`,
        );
        assert.notStrictEqual(resolved.pathname, '/storage/v1/b/my-bucket/acl');
      });
    }
  });

  describe('encodePathSegment', () => {
    for (const invalidSegment of ['.', '..']) {
      it(`should reject dot-only segment "${invalidSegment}"`, () => {
        assert.throws(() => encodePathSegment(invalidSegment, 'ACL entity'), {
          message: "Invalid ACL entity: value cannot be '.' or '..'.",
        });
        assert.throws(() => encodePathSegment(invalidSegment), {
          message: "Invalid path segment: value cannot be '.' or '..'.",
        });
      });
    }

    it('should reject non-string segments coercing to "." or ".."', () => {
      assert.throws(
        () => encodePathSegment(['..'] as unknown as string, 'ACL entity'),
        {
          message: "Invalid ACL entity: value cannot be '.' or '..'.",
        },
      );
    });

    it('should encode valid path segments with encodeURIComponent', () => {
      assert.strictEqual(
        encodePathSegment('user-test@example.com', 'ACL entity'),
        encodeURIComponent('user-test@example.com'),
      );
      assert.strictEqual(
        encodePathSegment('domain-example.com', 'ACL entity'),
        'domain-example.com',
      );
    });
  });

  describe('encodeProjectIdPathSegment', () => {
    for (const invalid of [
      undefined,
      null,
      false,
      0,
      -1,
      1.5,
      NaN,
      Infinity,
      {},
      '',
      '   ',
      '\t',
    ]) {
      it(`should reject non-string or blank projectId: ${String(invalid)}`, () => {
        assert.throws(() => encodeProjectIdPathSegment(invalid), {
          message: 'Invalid project ID: value must be a non-empty string.',
        });
      });
    }

    for (const invalid of [
      '.',
      '..',
      '%2E%2E',
      '\x00..',
      'proj\nect',
      'proj\x7fect',
      ' .. ',
      ' my-project',
      'a/b',
      'a\\b',
      '../b/my-bucket/o?prefix=',
      'proj?x=1',
      'proj#frag',
      '{{projectId}}',
      'prefix-{{projectId}}',
      '\uD800',
    ]) {
      it(`should reject invalid path segment projectId: ${JSON.stringify(invalid)}`, () => {
        assert.throws(() => encodeProjectIdPathSegment(invalid), {
          message:
            'Invalid project ID: value must be a single URI path segment.',
        });
      });
    }

    for (const [validId, expected] of [
      ['my-project-123', 'my-project-123'],
      ['123456789012', '123456789012'],
      [123, '123'],
      ['example.com:project', 'example.com:project'],
      ['proj+1', 'proj%2B1'],
    ] as const) {
      it(`should accept and encode valid projectId: ${JSON.stringify(validId)}`, () => {
        const encoded = encodeProjectIdPathSegment(validId);
        assert.strictEqual(encoded, expected);
        const resolved = new URL(
          `/storage/v1/projects/${encoded}/hmacKeys`,
          'https://storage.googleapis.com/storage/v1',
        );
        assert.strictEqual(
          resolved.pathname,
          `/storage/v1/projects/${encoded}/hmacKeys`,
        );
      });
    }
  });

  describe('resolveProjectIdPathSegment', () => {
    for (const unset of [undefined, null, '', '{{projectId}}']) {
      it(`should treat ${JSON.stringify(unset)} as unset and return {{projectId}}`, () => {
        assert.strictEqual(isUnsetProjectId(unset), true);
        assert.strictEqual(resolveProjectIdPathSegment(unset), '{{projectId}}');
      });
    }

    it('should encode valid project IDs and reject invalid ones', () => {
      assert.strictEqual(isUnsetProjectId('example.com:project'), false);
      assert.strictEqual(
        resolveProjectIdPathSegment('example.com:project'),
        'example.com:project',
      );
      assert.throws(
        () => resolveProjectIdPathSegment('p/hmacKeys/OTHER?'),
        /Invalid project ID/i,
      );
    });
  });

  describe('assertNoDotPathSegments', () => {
    for (const badUrl of [
      '/storage/v1/b/my-bucket/o/./acl',
      '/storage/v1/b/my-bucket/o/../acl',
      '/storage/v1/b/my-bucket/o/../restore',
      '/storage/v1/b/my-bucket/o/%2E/acl',
      '/storage/v1/b/my-bucket/o/%2e/acl',
      '/storage/v1/b/my-bucket/o/%2E%2E/acl',
      '/storage/v1/b/my-bucket/o/%2e%2e/restore',
      '/storage/v1/b/my-bucket/o/.%2e/acl',
      '/storage/v1/b/my-bucket/o/%2e./acl',
      '/storage/v1/b/my-bucket/o/..',
      '/storage/v1/b/my-bucket/o/.',
      '/storage/v1/b/my-bucket/o\\..\\acl',
      '/storage/v1/b/my-bucket/o/.\t./acl',
      '/storage/v1/b/my-bucket/o/%2\ne%2e/acl',
      ' /storage/v1/b/my-bucket/o/.. ',
      ' ..',
      '\x00..',
      '..\x00',
      'https://storage.googleapis.com/storage/v1/b/my-bucket/o/../acl',
      'https://storage.googleapis.com/storage/v1/b/my-bucket/o/%2E%2E/restore',
      'https://storage.googleapis.com/storage/v1/b/my-bucket/o/../acl?generation=1',
      'https://user:pass@storage.googleapis.com:8080/storage/v1/b/my-bucket/o/../acl#frag',
      '//storage.googleapis.com/storage/v1/b/my-bucket/o/../acl',
      'storage/v1/b/my-bucket/o/../acl',
      '..',
    ]) {
      it(`should reject URL with dot path segment: ${JSON.stringify(badUrl)}`, () => {
        assert.throws(() => assertNoDotPathSegments(badUrl), {
          message:
            "Invalid request URL: path cannot contain '.' or '..' segments.",
        });
      });
    }

    for (const badRelative of [
      '/\\..\\acl',
      '\\..\\acl',
      '/\t/../acl',
      '//../acl',
    ]) {
      it(`should reject relative URL disguised as scheme-relative path: ${JSON.stringify(badRelative)}`, () => {
        assert.throws(() => assertNoDotPathSegments(badRelative, false), {
          message:
            "Invalid request URL: path cannot contain '.' or '..' segments.",
        });
      });
    }

    for (const validUrl of [
      '/storage/v1/b/my-bucket/o/.gitignore/acl',
      '/storage/v1/b/my-bucket/o/.env/restore',
      '/storage/v1/b/my-bucket/o/folder%2F..%2Ffile/acl',
      '/storage/v1/b/my-bucket/o/.../acl',
      '/storage/v1/b/my-bucket/o/%252e%252e/acl',
      '/storage/v1/b/my-bucket/o?prefix=..&delimiter=/',
      'https://storage.googleapis.com/storage/v1/b/my-bucket/o/.env',
      'https://storage.googleapis.com',
      'http://test',
    ]) {
      it(`should allow valid URL: ${validUrl}`, () => {
        assert.doesNotThrow(() => assertNoDotPathSegments(validUrl));
      });
    }
  });
});
