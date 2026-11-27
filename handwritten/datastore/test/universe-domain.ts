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

import * as assert from 'assert';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as gax from 'google-gax';
import {afterEach, before, beforeEach, describe, it} from 'mocha';
import * as sinon from 'sinon';

import {
  Datastore,
  DatastoreAdminClient,
  DatastoreClient,
  DatastoreOptions,
} from '../src';

const PROJECT_ID = 'test-project';
const CUSTOM_UNIVERSE = 'custom-universe.example.com';
const OTHER_UNIVERSE = 'other-universe.example.com';

const MANAGED_ENV_VARS = [
  'DATASTORE_EMULATOR_HOST',
  'DATASTORE_PROJECT_ID',
  'GOOGLE_API_USE_CLIENT_CERTIFICATE',
  'GOOGLE_API_USE_MTLS_ENDPOINT',
  'GOOGLE_APPLICATION_CREDENTIALS',
  'GOOGLE_CLOUD_UNIVERSE_DOMAIN',
  'grpc_proxy',
  'GRPC_PROXY',
  'http_proxy',
  'HTTP_PROXY',
  'https_proxy',
  'HTTPS_PROXY',
] as const;

type ExtendedDatastoreOptions = DatastoreOptions & {
  servicePath?: string;
  port?: number;
  auth?: gax.GoogleAuth;
  universe_domain?: string;
};

function makeCredentials(
  privateKey: string,
  universeDomain?: string,
  projectId = PROJECT_ID,
  clientEmail = `test@${projectId}.iam.gserviceaccount.com`,
) {
  return {
    type: 'service_account',
    project_id: projectId,
    private_key_id: 'synthetic-key-id',
    private_key: privateKey,
    client_email: clientEmail,
    client_id: '1234567890',
    ...(universeDomain ? {universe_domain: universeDomain} : {}),
  };
}

function getGrpcTarget(stub: unknown): string {
  const channel = (
    stub as {getChannel?: () => {getTarget?: () => string}}
  ).getChannel?.();
  return channel?.getTarget?.() || '';
}

function assertGrpcTarget(stub: unknown, expectedHostPort: string) {
  const target = getGrpcTarget(stub);
  assert.ok(
    target === expectedHostPort ||
      target === `dns:${expectedHostPort}` ||
      target === `dns:///${expectedHostPort}`,
    `Expected gRPC target to be "${expectedHostPort}", got "${target}"`,
  );
}

describe('Datastore universeDomain', () => {
  let syntheticPrivateKey: string;
  let defaultCreds: ReturnType<typeof makeCredentials>;
  let customCreds: ReturnType<typeof makeCredentials>;
  let otherCreds: ReturnType<typeof makeCredentials>;
  const savedEnv: Partial<
    Record<(typeof MANAGED_ENV_VARS)[number], string | undefined>
  > = {};
  const sandbox = sinon.createSandbox();
  let clientsToClose: Array<DatastoreClient | DatastoreAdminClient> = [];
  let tempDirs: string[] = [];

  function writeTempKeyFile(contents: object): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'datastore-universe-'));
    tempDirs.push(dir);
    const filePath = path.join(dir, 'key.json');
    fs.writeFileSync(filePath, JSON.stringify(contents), 'utf8');
    return filePath;
  }

  function createDataClient(datastore: Datastore): DatastoreClient {
    const client = new DatastoreClient(
      datastore.options as unknown as gax.ClientOptions,
    );
    clientsToClose.push(client);
    return client;
  }

  function createAdminClient(datastore: Datastore): DatastoreAdminClient {
    const client = new DatastoreAdminClient(
      datastore.options as unknown as gax.ClientOptions,
    );
    clientsToClose.push(client);
    return client;
  }

  async function prepareDataClient(
    datastore: Datastore,
  ): Promise<DatastoreClient> {
    await new Promise<void>((resolve, reject) => {
      datastore.prepareGaxRequest_(
        {
          client: 'DatastoreClient',
          method: 'lookup',
          reqOpts: {keys: []},
          gaxOpts: {},
        },
        (err: Error | null) => (err ? reject(err) : resolve()),
      );
    });
    const client = datastore.clients_.get(
      'DatastoreClient',
    ) as unknown as DatastoreClient;
    assert.ok(client);
    clientsToClose.push(client);
    return client;
  }

  before(() => {
    const {privateKey} = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: {type: 'pkcs8', format: 'pem'},
      publicKeyEncoding: {type: 'spki', format: 'pem'},
    });
    syntheticPrivateKey = privateKey;
    defaultCreds = makeCredentials(syntheticPrivateKey);
    customCreds = makeCredentials(syntheticPrivateKey, CUSTOM_UNIVERSE);
    otherCreds = makeCredentials(syntheticPrivateKey, OTHER_UNIVERSE);
  });

  beforeEach(() => {
    clientsToClose = [];
    tempDirs = [];
    for (const key of MANAGED_ENV_VARS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(async () => {
    sandbox.restore();
    for (const client of clientsToClose) {
      try {
        await client.close();
      } catch {
        // Ignore cleanup errors for stubs that rejected during initialization.
      }
    }
    clientsToClose = [];
    for (const dir of tempDirs) {
      fs.rmSync(dir, {recursive: true, force: true});
    }
    tempDirs = [];
    for (const key of MANAGED_ENV_VARS) {
      if (savedEnv[key] !== undefined) {
        process.env[key] = savedEnv[key];
      } else {
        delete process.env[key];
      }
    }
  });

  it('defaults to googleapis.com, omits servicePath, and allows mTLS auto-rewrite', async () => {
    const ds = new Datastore({
      projectId: PROJECT_ID,
      credentials: defaultCreds,
    });
    assert.strictEqual(ds.defaultBaseUrl_, 'datastore.googleapis.com');
    assert.strictEqual(ds.baseUrl_, 'datastore.googleapis.com');
    assert.strictEqual('servicePath' in ds.options, false);
    assert.strictEqual(ds.options.universeDomain, 'googleapis.com');

    const dataClient = createDataClient(ds);
    assert.strictEqual(
      (dataClient as unknown as {_providedCustomServicePath: boolean})
        ._providedCustomServicePath,
      false,
    );
    assertGrpcTarget(
      await dataClient.initialize(),
      'datastore.googleapis.com:443',
    );

    process.env.GOOGLE_API_USE_MTLS_ENDPOINT = 'always';
    const mtlsClient = createDataClient(
      new Datastore({projectId: PROJECT_ID, credentials: defaultCreds}),
    );
    assertGrpcTarget(
      await mtlsClient.initialize(),
      'datastore.mtls.googleapis.com:443',
    );
  });

  for (const {name, setup} of [
    {
      name: 'options.universeDomain',
      setup: (): ExtendedDatastoreOptions => ({
        projectId: PROJECT_ID,
        universeDomain: CUSTOM_UNIVERSE,
        credentials: customCreds,
      }),
    },
    {
      name: 'options.universe_domain',
      setup: (): ExtendedDatastoreOptions => ({
        projectId: PROJECT_ID,
        universe_domain: CUSTOM_UNIVERSE,
        credentials: customCreds,
      }),
    },
    {
      name: 'GOOGLE_CLOUD_UNIVERSE_DOMAIN',
      setup: (): ExtendedDatastoreOptions => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = CUSTOM_UNIVERSE;
        return {
          projectId: PROJECT_ID,
          credentials: customCreds,
        };
      },
    },
  ]) {
    it(`routes data, admin, and LRO clients to datastore.<universeDomain>:443 via ${name}`, async () => {
      const ds = new Datastore(setup());
      assert.strictEqual(ds.defaultBaseUrl_, `datastore.${CUSTOM_UNIVERSE}`);
      assert.strictEqual(ds.baseUrl_, `datastore.${CUSTOM_UNIVERSE}`);
      assert.strictEqual('servicePath' in ds.options, false);
      assert.strictEqual(ds.options.universeDomain, CUSTOM_UNIVERSE);
      assert.strictEqual(
        (ds.options as ExtendedDatastoreOptions).universe_domain,
        undefined,
      );

      const dataClient = await prepareDataClient(ds);
      const adminClient = createAdminClient(ds);
      assertGrpcTarget(
        await dataClient.initialize(),
        `datastore.${CUSTOM_UNIVERSE}:443`,
      );
      assertGrpcTarget(
        await adminClient.initialize(),
        `datastore.${CUSTOM_UNIVERSE}:443`,
      );
      assertGrpcTarget(
        await adminClient.operationsClient.operationsStub,
        `datastore.${CUSTOM_UNIVERSE}:443`,
      );
    });
  }

  it('enforces precedence, trims whitespace, and validates conflicting or empty values', () => {
    process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;
    assert.strictEqual(
      new Datastore({
        projectId: PROJECT_ID,
        universeDomain: `  ${CUSTOM_UNIVERSE}  `,
      }).options.universeDomain,
      CUSTOM_UNIVERSE,
    );
    assert.strictEqual(
      new Datastore({
        projectId: PROJECT_ID,
        universe_domain: CUSTOM_UNIVERSE,
      } as ExtendedDatastoreOptions).options.universeDomain,
      CUSTOM_UNIVERSE,
    );
    assert.strictEqual(
      new Datastore({
        projectId: PROJECT_ID,
        universeDomain: ` ${CUSTOM_UNIVERSE}`,
        universe_domain: `${CUSTOM_UNIVERSE} `,
      } as ExtendedDatastoreOptions).options.universeDomain,
      CUSTOM_UNIVERSE,
    );

    process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '   ';
    assert.strictEqual(
      new Datastore({projectId: PROJECT_ID}).options.universeDomain,
      'googleapis.com',
    );

    assert.throws(
      () =>
        new Datastore({
          universeDomain: CUSTOM_UNIVERSE,
          universe_domain: OTHER_UNIVERSE,
        } as ExtendedDatastoreOptions),
      /Please set either universe_domain or universeDomain, but not both\./,
    );
    assert.throws(
      () => new Datastore({universeDomain: '   '}),
      /cannot be an empty string/,
    );
    assert.throws(
      () =>
        new Datastore({
          universe_domain: '',
        } as ExtendedDatastoreOptions),
      /cannot be an empty string/,
    );
  });

  for (const {name, setup} of [
    {
      name: 'options.universeDomain with GDU credentials',
      setup: (): ExtendedDatastoreOptions => ({
        projectId: PROJECT_ID,
        universeDomain: CUSTOM_UNIVERSE,
        credentials: defaultCreds,
      }),
    },
    {
      name: 'options.universe_domain with GDU credentials',
      setup: (): ExtendedDatastoreOptions => ({
        projectId: PROJECT_ID,
        universe_domain: CUSTOM_UNIVERSE,
        credentials: defaultCreds,
      }),
    },
    {
      name: 'GOOGLE_CLOUD_UNIVERSE_DOMAIN with GDU credentials',
      setup: (): ExtendedDatastoreOptions => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = CUSTOM_UNIVERSE;
        return {projectId: PROJECT_ID, credentials: defaultCreds};
      },
    },
    {
      name: 'default GDU with TPC credentials',
      setup: (): ExtendedDatastoreOptions => ({
        projectId: PROJECT_ID,
        credentials: customCreds,
      }),
    },
    {
      name: 'mismatched TPC universes',
      setup: (): ExtendedDatastoreOptions => ({
        projectId: PROJECT_ID,
        universeDomain: CUSTOM_UNIVERSE,
        credentials: otherCreds,
      }),
    },
  ]) {
    it(`rejects credential universe mismatch for ${name}`, async () => {
      const ds = new Datastore(setup());
      await assert.rejects(
        () => createDataClient(ds).initialize(),
        /does not match the universe domain found in the credentials/,
      );
    });
  }

  it('rejects mTLS client certificates outside googleapis.com', async () => {
    process.env.GOOGLE_API_USE_CLIENT_CERTIFICATE = 'true';
    const ds = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      credentials: customCreds,
    });
    await assert.rejects(
      () => createDataClient(ds).initialize(),
      /mTLS is not supported outside of googleapis\.com universe domain/,
    );
  });

  it('routes REST fallback to custom universe and rejects mismatched credentials', async () => {
    const ds = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      fallback: 'rest',
      credentials: customCreds,
    });
    const capturedUrls: string[] = [];
    const gapicAuth = (ds.options as ExtendedDatastoreOptions)
      .auth as gax.GoogleAuth;
    sandbox.stub(gapicAuth, 'fetch').callsFake((async (url: string | URL) => {
      capturedUrls.push(String(url));
      throw new Error('intercepted-rest-fetch');
    }) as typeof gapicAuth.fetch);

    const dataStub = await createDataClient(ds).initialize();
    const adminClient = createAdminClient(ds);
    const adminStub = await adminClient.initialize();
    const opsStub = await adminClient.operationsClient.operationsStub;

    await new Promise<void>(resolve =>
      dataStub.lookup({projectId: PROJECT_ID, keys: []}, {}, {}, () =>
        resolve(),
      ),
    );
    await new Promise<void>(resolve =>
      adminStub.listIndexes({projectId: PROJECT_ID}, {}, {}, () => resolve()),
    );
    await new Promise<void>(resolve =>
      opsStub.getOperation(
        {name: `projects/${PROJECT_ID}/operations/op1`},
        {},
        {},
        () => resolve(),
      ),
    );

    assert.strictEqual(capturedUrls.length, 3);
    for (const url of capturedUrls) {
      assert.ok(
        url.startsWith(`https://datastore.${CUSTOM_UNIVERSE}:443/`),
        `Unexpected REST URL: ${url}`,
      );
    }

    const mismatched = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      fallback: 'rest',
      credentials: defaultCreds,
    });
    await assert.rejects(
      () => createDataClient(mismatched).initialize(),
      /does not match the universe domain found in the credentials/,
    );
  });

  it('supports apiEndpoint, explicit servicePath, empty servicePath, and emulator endpoints', async () => {
    const customEndpointDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      apiEndpoint: 'https://regional.example.com:8443',
      credentials: customCreds,
    });
    assertGrpcTarget(
      await createDataClient(customEndpointDs).initialize(),
      'regional.example.com:8443',
    );
    await assert.rejects(
      () =>
        createDataClient(
          new Datastore({
            projectId: PROJECT_ID,
            universeDomain: CUSTOM_UNIVERSE,
            apiEndpoint: 'https://regional.example.com:8443',
            credentials: defaultCreds,
          }),
        ).initialize(),
      /does not match the universe domain found in the credentials/,
    );

    const explicitServicePathDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      servicePath: 'explicit.example.com',
      credentials: customCreds,
    } as ExtendedDatastoreOptions);
    assertGrpcTarget(
      await createDataClient(explicitServicePathDs).initialize(),
      'explicit.example.com:443',
    );

    const blankServicePathDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      servicePath: '   ',
      credentials: customCreds,
    } as ExtendedDatastoreOptions);
    assert.strictEqual('servicePath' in blankServicePathDs.options, false);
    assertGrpcTarget(
      await createDataClient(blankServicePathDs).initialize(),
      `datastore.${CUSTOM_UNIVERSE}:443`,
    );

    process.env.DATASTORE_EMULATOR_HOST = 'localhost:8081';
    const emulatorDs = new Datastore({projectId: PROJECT_ID});
    assert.ok(emulatorDs.options.sslCreds);
    assertGrpcTarget(
      await createDataClient(emulatorDs).initialize(),
      'localhost:8081',
    );
  });

  it('preserves clientOptions.universeDomain, self-signed JWTs, and auth isolation without regressions', async () => {
    const callerClientOptions = {universeDomain: CUSTOM_UNIVERSE};
    const overrideDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      clientOptions: callerClientOptions,
      credentials: defaultCreds,
    });
    assertGrpcTarget(
      await createDataClient(overrideDs).initialize(),
      `datastore.${CUSTOM_UNIVERSE}:443`,
    );
    assert.deepStrictEqual(callerClientOptions, {
      universeDomain: CUSTOM_UNIVERSE,
    });

    const keyFilename = writeTempKeyFile(
      makeCredentials(
        syntheticPrivateKey,
        undefined,
        'keyfile-project',
        'sa@keyfile-project.iam.gserviceaccount.com',
      ),
    );
    const jwtClient = await prepareDataClient(new Datastore({keyFilename}));
    await jwtClient.initialize();
    const jwtAuthClient = (await jwtClient.auth.getClient()) as unknown as {
      useJWTAccessWithScope?: boolean;
      transporter: {request: Function};
      getRequestMetadataAsync(url?: string): Promise<{headers: Headers}>;
    };
    assert.strictEqual(jwtAuthClient.useJWTAccessWithScope, true);
    const tokenRequestStub = sandbox
      .stub(jwtAuthClient.transporter, 'request')
      .throws(new Error('Unexpected token HTTP request'));
    const metadata = await jwtAuthClient.getRequestMetadataAsync(
      'https://datastore.googleapis.com/google.datastore.v1.Datastore',
    );
    assert.ok(metadata.headers.get('authorization')?.startsWith('Bearer '));
    assert.strictEqual(tokenRequestStub.callCount, 0);

    process.env.GOOGLE_APPLICATION_CREDENTIALS = keyFilename;
    const inlineCreds = makeCredentials(
      syntheticPrivateKey,
      CUSTOM_UNIVERSE,
      'inline-project',
      'inline@inline-project.iam.gserviceaccount.com',
    );
    const inlineClient = await prepareDataClient(
      new Datastore({
        universeDomain: CUSTOM_UNIVERSE,
        credentials: inlineCreds,
      }),
    );
    await inlineClient.initialize();
    assert.strictEqual(
      ((await inlineClient.auth.getClient()) as {email?: string}).email,
      inlineCreds.client_email,
    );

    const callerAuth = new gax.GoogleAuth({credentials: inlineCreds});
    const callerAuthDs = new Datastore({
      universeDomain: CUSTOM_UNIVERSE,
      auth: callerAuth,
    } as ExtendedDatastoreOptions);
    assert.notStrictEqual(callerAuthDs.auth, callerAuth);
    const callerAuthClient = await prepareDataClient(callerAuthDs);
    assert.strictEqual(callerAuthClient.auth, callerAuth);
    await callerAuthClient.initialize();
    assert.strictEqual(
      ((await callerAuthClient.auth.getClient()) as {email?: string}).email,
      inlineCreds.client_email,
    );
  });
});
