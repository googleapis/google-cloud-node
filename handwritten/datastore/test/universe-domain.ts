// Copyright 2026 Google LLC
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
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
import {afterEach, before, beforeEach, describe, it} from 'mocha';
import * as gax from 'google-gax';
import * as sinon from 'sinon';

import {
  Datastore,
  DatastoreAdminClient,
  DatastoreClient,
  DatastoreOptions,
} from '../src';

interface ExtendedDatastoreOptions extends DatastoreOptions {
  servicePath?: string;
  auth?: gax.GoogleAuth;
}

const ENV_VARS = [
  'GOOGLE_CLOUD_UNIVERSE_DOMAIN',
  'DATASTORE_EMULATOR_HOST',
  'DATASTORE_PROJECT_ID',
  'GCLOUD_PROJECT',
  'GOOGLE_CLOUD_PROJECT',
  'gcloud_project',
  'google_cloud_project',
  'GOOGLE_APPLICATION_CREDENTIALS',
  'google_application_credentials',
  'GOOGLE_API_USE_CLIENT_CERTIFICATE',
  'GOOGLE_API_USE_MTLS_ENDPOINT',
  'CLOUDSDK_CONFIG',
  'http_proxy',
  'https_proxy',
  'HTTP_PROXY',
  'HTTPS_PROXY',
  'grpc_proxy',
  'GRPC_PROXY',
] as const;

const PROJECT_ID = 'test-project';
const CUSTOM_UNIVERSE = 'my-tpc.example.com';
const OTHER_UNIVERSE = 'other-tpc.example.com';

function makeCredentials(
  privateKey: string,
  universeDomain?: string,
  projectId = PROJECT_ID,
) {
  return {
    type: 'service_account',
    project_id: projectId,
    client_email: `sa@${projectId}.iam.gserviceaccount.com`,
    private_key: privateKey,
    ...(universeDomain ? {universe_domain: universeDomain} : {}),
  };
}

function assertGrpcTarget(stub: unknown, expectedHostPort: string) {
  const channel = (stub as {getChannel(): {getTarget(): string}}).getChannel();
  const target = channel.getTarget().replace(/^dns:(\/\/\/)?/, '');
  assert.strictEqual(target, expectedHostPort);
}

describe('Datastore universeDomain', () => {
  let sandbox: sinon.SinonSandbox;
  let savedEnv: Record<string, string | undefined>;
  let syntheticPrivateKey: string;
  let gduCreds: ReturnType<typeof makeCredentials>;
  let tpcCreds: ReturnType<typeof makeCredentials>;
  let otherTpcCreds: ReturnType<typeof makeCredentials>;
  let clientsToClose: Array<{close(): Promise<void>}>;
  let tempDirs: string[];

  before(() => {
    const {privateKey} = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
    });
    syntheticPrivateKey = privateKey
      .export({type: 'pkcs8', format: 'pem'})
      .toString();
    gduCreds = makeCredentials(syntheticPrivateKey);
    tpcCreds = makeCredentials(syntheticPrivateKey, CUSTOM_UNIVERSE);
    otherTpcCreds = makeCredentials(syntheticPrivateKey, OTHER_UNIVERSE);
  });

  beforeEach(() => {
    sandbox = sinon.createSandbox();
    clientsToClose = [];
    tempDirs = [];
    savedEnv = {};
    for (const key of ENV_VARS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
    const emptyConfigDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'datastore-gcloud-'),
    );
    tempDirs.push(emptyConfigDir);
    process.env.CLOUDSDK_CONFIG = emptyConfigDir;
  });

  afterEach(async () => {
    sandbox.restore();
    for (const client of clientsToClose) {
      await client.close().catch(() => {});
    }
    for (const dir of tempDirs) {
      fs.rmSync(dir, {recursive: true, force: true});
    }
    for (const key of ENV_VARS) {
      if (savedEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = savedEnv[key];
      }
    }
  });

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

  async function prepareClient(
    datastore: Datastore,
    clientName: 'DatastoreClient' | 'DatastoreAdminClient',
    method: string,
  ): Promise<DatastoreClient | DatastoreAdminClient> {
    await new Promise<void>((resolve, reject) => {
      datastore.prepareGaxRequest_(
        {client: clientName, method, reqOpts: {}, gaxOpts: {}},
        (err: Error | null) => (err ? reject(err) : resolve()),
      );
    });
    const client = datastore.clients_.get(clientName) as unknown as
      DatastoreClient | DatastoreAdminClient;
    assert.ok(client);
    clientsToClose.push(client);
    return client;
  }

  function writeTempFile(filename: string, contents: string): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'datastore-universe-'));
    tempDirs.push(dir);
    const filePath = path.join(dir, filename);
    fs.writeFileSync(filePath, contents, 'utf8');
    return filePath;
  }

  it('routes DatastoreClient and DatastoreAdminClient to the configured universeDomain', async () => {
    const defaultDs = new Datastore({
      projectId: PROJECT_ID,
      credentials: gduCreds,
    });
    assert.strictEqual('servicePath' in defaultDs.options, false);
    assert.strictEqual(defaultDs.options.universeDomain, 'googleapis.com');
    assertGrpcTarget(
      await (
        await prepareClient(defaultDs, 'DatastoreClient', 'lookup')
      ).initialize(),
      'datastore.googleapis.com:443',
    );

    const cases: Array<{
      env?: string;
      opts: ExtendedDatastoreOptions;
    }> = [
      {
        env: OTHER_UNIVERSE,
        opts: {
          projectId: PROJECT_ID,
          universeDomain: `  ${CUSTOM_UNIVERSE}  `,
          credentials: tpcCreds,
        },
      },
      {
        env: CUSTOM_UNIVERSE,
        opts: {projectId: PROJECT_ID, credentials: tpcCreds},
      },
    ];

    for (const {env, opts} of cases) {
      if (env) {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = env;
      } else {
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      }
      const ds = new Datastore(opts);
      assert.strictEqual('servicePath' in ds.options, false);
      assert.strictEqual(ds.options.universeDomain, CUSTOM_UNIVERSE);

      const dataClient = (await prepareClient(
        ds,
        'DatastoreClient',
        'lookup',
      )) as DatastoreClient;
      assert.strictEqual(dataClient.auth, ds.auth);
      assertGrpcTarget(
        await dataClient.initialize(),
        `datastore.${CUSTOM_UNIVERSE}:443`,
      );

      const adminClient = (await prepareClient(
        ds,
        'DatastoreAdminClient',
        'listIndexes',
      )) as DatastoreAdminClient;
      assert.strictEqual(adminClient.auth, ds.auth);
      assertGrpcTarget(
        await adminClient.initialize(),
        `datastore.${CUSTOM_UNIVERSE}:443`,
      );
      assertGrpcTarget(
        await adminClient.operationsClient.operationsStub,
        `datastore.${CUSTOM_UNIVERSE}:443`,
      );
    }

    for (const emptyEnv of ['', '   ']) {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = emptyEnv;
      const fallbackDefaultDs = new Datastore({
        projectId: PROJECT_ID,
        credentials: gduCreds,
      });
      assert.strictEqual(
        fallbackDefaultDs.options.universeDomain,
        'googleapis.com',
      );
      assertGrpcTarget(
        await createDataClient(fallbackDefaultDs).initialize(),
        'datastore.googleapis.com:443',
      );
    }

    delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    const restDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      credentials: tpcCreds,
      fallback: true,
    });
    const capturedUrls: string[] = [];
    sandbox.stub(restDs.auth, 'fetch').callsFake((async (url: string | URL) => {
      capturedUrls.push(String(url));
      throw new Error('intercepted-rest-fetch');
    }) as typeof restDs.auth.fetch);
    const restStub = await createDataClient(restDs).initialize();
    await new Promise<void>(resolve =>
      restStub.lookup({projectId: PROJECT_ID, keys: []}, {}, {}, () =>
        resolve(),
      ),
    );
    assert.strictEqual(capturedUrls.length, 1);
    assert.ok(
      capturedUrls[0].startsWith(`https://datastore.${CUSTOM_UNIVERSE}:443/`),
    );
  });

  it('validates empty universeDomain options and rejects mismatched credentials', async () => {
    assert.throws(
      () => new Datastore({universeDomain: ''}),
      /cannot be an empty string/,
    );
    assert.throws(
      () => new Datastore({universeDomain: '   '}),
      /cannot be an empty string/,
    );

    for (const fallback of [false, true]) {
      const tpcWithGdu = new Datastore({
        projectId: PROJECT_ID,
        universeDomain: CUSTOM_UNIVERSE,
        credentials: gduCreds,
        fallback,
      });
      await assert.rejects(
        () => createDataClient(tpcWithGdu).initialize(),
        /does not match the universe domain found in the credentials/,
      );
    }

    for (const fallback of [false, true]) {
      const gduWithTpc = new Datastore({
        projectId: PROJECT_ID,
        credentials: tpcCreds,
        fallback,
      });
      await assert.rejects(
        () => createDataClient(gduWithTpc).initialize(),
        /does not match the universe domain found in the credentials/,
      );
    }

    process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = CUSTOM_UNIVERSE;
    const envMismatch = new Datastore({
      projectId: PROJECT_ID,
      credentials: otherTpcCreds,
    });
    await assert.rejects(
      () => createAdminClient(envMismatch).initialize(),
      /does not match the universe domain found in the credentials/,
    );

    process.env.GOOGLE_API_USE_CLIENT_CERTIFICATE = 'true';
    const mtlsTpc = new Datastore({
      projectId: PROJECT_ID,
      credentials: tpcCreds,
    });
    await assert.rejects(
      () => createDataClient(mtlsTpc).initialize(),
      /mTLS is not supported outside of googleapis\.com/,
    );
  });

  it('preserves custom apiEndpoint, explicit servicePath, blank servicePath, and emulator', async () => {
    const customDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      apiEndpoint: 'https://regional.example.com:8443',
      credentials: tpcCreds,
    });
    assertGrpcTarget(
      await createDataClient(customDs).initialize(),
      'regional.example.com:8443',
    );

    const customMismatchDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      apiEndpoint: 'https://regional.example.com:8443',
      credentials: gduCreds,
    });
    await assert.rejects(
      () => createDataClient(customMismatchDs).initialize(),
      /does not match the universe domain found in the credentials/,
    );

    const explicitServicePathDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      servicePath: 'explicit.example.com',
      credentials: tpcCreds,
    } as ExtendedDatastoreOptions);
    assertGrpcTarget(
      await createDataClient(explicitServicePathDs).initialize(),
      'explicit.example.com:443',
    );

    const blankServicePathDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      servicePath: '   ',
      credentials: tpcCreds,
    } as ExtendedDatastoreOptions);
    assert.strictEqual('servicePath' in blankServicePathDs.options, false);
    assertGrpcTarget(
      await createDataClient(blankServicePathDs).initialize(),
      `datastore.${CUSTOM_UNIVERSE}:443`,
    );

    process.env.DATASTORE_EMULATOR_HOST = 'localhost:8081';
    const emulatorDs = new Datastore({projectId: PROJECT_ID});
    assert.ok(emulatorDs.options.sslCreds);
    const emulatorMetaStub = sandbox
      .stub(emulatorDs.auth, 'getUniverseDomainFromMetadataServer')
      .rejects(new Error('metadata unreachable'));
    assert.strictEqual(
      await emulatorDs.auth.getUniverseDomain(),
      'googleapis.com',
    );
    assertGrpcTarget(
      await createDataClient(emulatorDs).initialize(),
      'localhost:8081',
    );
    assert.strictEqual(emulatorMetaStub.callCount, 0);

    process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = CUSTOM_UNIVERSE;
    const emulatorWithTpcEnv = new Datastore({projectId: PROJECT_ID});
    assert.strictEqual(
      await emulatorWithTpcEnv.auth.getUniverseDomain(),
      CUSTOM_UNIVERSE,
    );
    assertGrpcTarget(
      await createDataClient(emulatorWithTpcEnv).initialize(),
      'localhost:8081',
    );
    delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;

    process.env.GOOGLE_APPLICATION_CREDENTIALS = writeTempFile(
      'tpc.json',
      JSON.stringify(tpcCreds),
    );
    const emulatorWithAmbientTpc = new Datastore({projectId: PROJECT_ID});
    assert.strictEqual(
      await emulatorWithAmbientTpc.auth.getUniverseDomain(),
      'googleapis.com',
    );
    assertGrpcTarget(
      await createDataClient(emulatorWithAmbientTpc).initialize(),
      'localhost:8081',
    );
    delete process.env.GOOGLE_APPLICATION_CREDENTIALS;

    const paddedCustomDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      apiEndpoint: '  https://regional.example.com:8443  ',
      credentials: tpcCreds,
    });
    assert.strictEqual(
      paddedCustomDs.options.apiEndpoint,
      'https://regional.example.com:8443',
    );
    assertGrpcTarget(
      await createDataClient(paddedCustomDs).initialize(),
      'regional.example.com:8443',
    );

    process.env.DATASTORE_EMULATOR_HOST = '   ';
    const blankEmulatorDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      credentials: gduCreds,
    });
    assert.strictEqual(blankEmulatorDs.customEndpoint_, undefined);
    assert.strictEqual(blankEmulatorDs.options.sslCreds, undefined);
    assert.strictEqual('servicePath' in blankEmulatorDs.options, false);
    await assert.rejects(
      () => createDataClient(blankEmulatorDs).initialize(),
      /does not match the universe domain found in the credentials/,
    );

    delete process.env.DATASTORE_EMULATOR_HOST;
    const blankApiEndpointDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      apiEndpoint: '   ',
      credentials: tpcCreds,
    });
    assert.strictEqual('apiEndpoint' in blankApiEndpointDs.options, false);
    assertGrpcTarget(
      await createDataClient(blankApiEndpointDs).initialize(),
      `datastore.${CUSTOM_UNIVERSE}:443`,
    );
  });

  it('handles apiKey, JSON keyfiles, explicit clientOptions/auth, and self-signed JWTs', async () => {
    const apiKeyDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      apiKey: 'synthetic-api-key',
    });
    assert.strictEqual(
      await apiKeyDs.auth.getUniverseDomain(),
      CUSTOM_UNIVERSE,
    );
    assertGrpcTarget(
      await createDataClient(apiKeyDs).initialize(),
      `datastore.${CUSTOM_UNIVERSE}:443`,
    );

    const apiKeyMismatchDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      apiKey: 'synthetic-api-key',
      clientOptions: {universeDomain: OTHER_UNIVERSE},
    });
    await assert.rejects(
      () => createDataClient(apiKeyMismatchDs).initialize(),
      /does not match the universe domain found in the credentials/,
    );

    const gduJsonPath = writeTempFile('gdu.json', JSON.stringify(gduCreds));
    const mismatchedJsonDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      keyFilename: gduJsonPath,
    });
    await assert.rejects(
      () => createDataClient(mismatchedJsonDs).initialize(),
      /does not match the universe domain found in the credentials/,
    );

    const callerClientOptions = {universeDomain: CUSTOM_UNIVERSE};
    const overrideDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      clientOptions: callerClientOptions,
      credentials: gduCreds,
    });
    assertGrpcTarget(
      await createDataClient(overrideDs).initialize(),
      `datastore.${CUSTOM_UNIVERSE}:443`,
    );
    assert.deepStrictEqual(callerClientOptions, {
      universeDomain: CUSTOM_UNIVERSE,
    });

    const callerAuth = new gax.GoogleAuth({
      projectId: PROJECT_ID,
      credentials: tpcCreds,
    });
    const callerAuthDs = new Datastore({
      universeDomain: CUSTOM_UNIVERSE,
      auth: callerAuth,
    } as ExtendedDatastoreOptions);
    assert.strictEqual(callerAuthDs.auth, callerAuth);
    assert.strictEqual(await callerAuthDs.getProjectId(), PROJECT_ID);
    const callerAuthClient = await prepareClient(
      callerAuthDs,
      'DatastoreClient',
      'lookup',
    );
    assert.strictEqual(callerAuthClient.auth, callerAuth);
    assert.strictEqual(
      await callerAuthClient.auth.getClient(),
      await callerAuth.getClient(),
    );
    assertGrpcTarget(
      await callerAuthClient.initialize(),
      `datastore.${CUSTOM_UNIVERSE}:443`,
    );

    const callerApiKeyClientOpts = {apiKey: 'synthetic-api-key'};
    const clientOptsApiKeyDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      clientOptions: callerApiKeyClientOpts,
    });
    assertGrpcTarget(
      await createDataClient(clientOptsApiKeyDs).initialize(),
      `datastore.${CUSTOM_UNIVERSE}:443`,
    );
    assert.deepStrictEqual(callerApiKeyClientOpts, {
      apiKey: 'synthetic-api-key',
    });

    const keyfileDs = new Datastore({keyFilename: gduJsonPath});
    const keyfileClient = await prepareClient(
      keyfileDs,
      'DatastoreClient',
      'lookup',
    );
    assert.strictEqual(keyfileClient.auth, keyfileDs.auth);
    await keyfileClient.initialize();
    const jwtClient = (await keyfileClient.auth.getClient()) as unknown as {
      useJWTAccessWithScope?: boolean;
      transporter: {request: Function};
      getRequestHeaders(url?: string): Promise<Headers>;
    };
    assert.strictEqual(jwtClient.useJWTAccessWithScope, true);
    const tokenStub = sandbox
      .stub(jwtClient.transporter, 'request')
      .throws(new Error('Unexpected token HTTP request'));
    const headers = await jwtClient.getRequestHeaders(
      'https://datastore.googleapis.com/google.datastore.v1.Datastore',
    );
    assert.ok(headers.get('authorization')?.startsWith('Bearer '));
    assert.strictEqual(tokenStub.callCount, 0);
  });
});
