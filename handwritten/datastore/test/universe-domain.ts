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
  'GOOGLE_CLOUD_QUOTA_PROJECT',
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

  function stubComputeMetadata(
    auth: gax.GoogleAuth,
    resolveMetadata: () => Promise<string>,
  ) {
    const compute = new gax.googleAuthLibrary.Compute();
    sandbox
      .stub(
        auth as unknown as {getApplicationDefaultAsync: Function},
        'getApplicationDefaultAsync',
      )
      .resolves({
        credential: compute,
        projectId: PROJECT_ID,
      });
    return sandbox
      .stub(auth, 'getUniverseDomainFromMetadataServer')
      .callsFake(resolveMetadata);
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
    for (const emptyApiEndpoint of ['   ', null as unknown as string]) {
      const blankApiEndpointDs = new Datastore({
        projectId: PROJECT_ID,
        universeDomain: CUSTOM_UNIVERSE,
        apiEndpoint: emptyApiEndpoint,
        credentials: tpcCreds,
      });
      assert.strictEqual('apiEndpoint' in blankApiEndpointDs.options, false);
      assertGrpcTarget(
        await createDataClient(blankApiEndpointDs).initialize(),
        `datastore.${CUSTOM_UNIVERSE}:443`,
      );
    }

    const frozenOpts = Object.freeze({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      credentials: tpcCreds,
    });
    const frozenDs = new Datastore(frozenOpts);
    assertGrpcTarget(
      await createDataClient(frozenDs).initialize(),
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
    assert.ok(callerAuthClient.auth instanceof gax.GoogleAuth);
    assert.strictEqual(
      await callerAuthClient.auth.getClient(),
      await callerAuth.getClient(),
    );
    assert.strictEqual(
      Object.prototype.hasOwnProperty.call(callerAuth, 'getClient'),
      false,
    );
    assert.strictEqual(
      Object.prototype.hasOwnProperty.call(callerAuth, 'getUniverseDomain'),
      false,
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

  it('resolves non-GDU Compute ADC universe from metadata server without probing MDS on GDU', async () => {
    for (const opts of [
      {projectId: PROJECT_ID},
      {projectId: PROJECT_ID, universeDomain: 'googleapis.com'},
    ]) {
      for (const fallback of [false, true]) {
        const gduVmDs = new Datastore({...opts, fallback});
        const gduMetaStub = stubComputeMetadata(gduVmDs.auth, async () => {
          throw new Error('GDU must not query MDS universe endpoint');
        });
        const stub = await createDataClient(gduVmDs).initialize();
        if (!fallback) {
          assertGrpcTarget(stub, 'datastore.googleapis.com:443');
        }
        assert.strictEqual(gduMetaStub.callCount, 0);
      }
    }

    for (const useEnv of [false, true]) {
      if (useEnv) {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = CUSTOM_UNIVERSE;
      } else {
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      }
      const tpcVmDs = new Datastore(
        useEnv
          ? {projectId: PROJECT_ID}
          : {projectId: PROJECT_ID, universeDomain: CUSTOM_UNIVERSE},
      );
      const tpcMetaStub = stubComputeMetadata(
        tpcVmDs.auth,
        async () => CUSTOM_UNIVERSE,
      );
      assertGrpcTarget(
        await createDataClient(tpcVmDs).initialize(),
        `datastore.${CUSTOM_UNIVERSE}:443`,
      );
      assert.strictEqual(tpcMetaStub.callCount, 1);
    }
    delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;

    for (const fallback of [false, true]) {
      const tpcOnGduVm = new Datastore({
        projectId: PROJECT_ID,
        universeDomain: CUSTOM_UNIVERSE,
        fallback,
      });
      stubComputeMetadata(tpcOnGduVm.auth, async () => 'googleapis.com');
      await assert.rejects(
        () => createDataClient(tpcOnGduVm).initialize(),
        /does not match the universe domain found in the credentials/,
      );
    }

    const tpcOnOtherTpcVm = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
    });
    stubComputeMetadata(tpcOnOtherTpcVm.auth, async () => OTHER_UNIVERSE);
    await assert.rejects(
      () => createDataClient(tpcOnOtherTpcVm).initialize(),
      /does not match the universe domain found in the credentials/,
    );

    const retryDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
    });
    let attempts = 0;
    const retryStub = stubComputeMetadata(retryDs.auth, async () => {
      attempts++;
      if (attempts === 1) {
        throw new Error('transient metadata error');
      }
      return CUSTOM_UNIVERSE;
    });
    await assert.rejects(
      () => createDataClient(retryDs).initialize(),
      /transient metadata error/,
    );
    assertGrpcTarget(
      await createDataClient(retryDs).initialize(),
      `datastore.${CUSTOM_UNIVERSE}:443`,
    );
    assert.strictEqual(retryStub.callCount, 2);

    const explicitCompute = new gax.googleAuthLibrary.Compute();
    const explicitDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      authClient: explicitCompute,
    });
    const explicitMetadataStub = sandbox.stub(
      explicitDs.auth,
      'getUniverseDomainFromMetadataServer',
    );
    await assert.rejects(
      () => createDataClient(explicitDs).initialize(),
      /does not match the universe domain found in the credentials/,
    );
    assert.strictEqual(explicitMetadataStub.callCount, 0);
  });

  it('rolls back cachedCredential and fails closed on external_account and non-ADC errors', async () => {
    const tokenPath = writeTempFile('subject-token.txt', 'synthetic-token');
    const externalAccountPath = writeTempFile(
      'external-account.json',
      JSON.stringify({
        type: 'external_account',
        universe_domain: CUSTOM_UNIVERSE,
        audience: `//iam.${CUSTOM_UNIVERSE}/projects/123/locations/global/workloadIdentityPools/p/providers/pr`,
        subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
        token_url: `https://sts.${CUSTOM_UNIVERSE}/v1/token`,
        credential_source: {file: tokenPath},
      }),
    );
    process.env.GOOGLE_APPLICATION_CREDENTIALS = externalAccountPath;

    for (const fallback of [false, true]) {
      const gduExternalWithProjectDs = new Datastore({
        projectId: PROJECT_ID,
        fallback,
      });
      await assert.rejects(
        () => createDataClient(gduExternalWithProjectDs).initialize(),
        /does not match the universe domain found in the credentials/,
      );
    }

    for (const fallback of [false, true]) {
      const gduExternalDs = new Datastore({fallback});
      sandbox
        .stub(
          gduExternalDs.auth as unknown as {getProjectIdOptional: Function},
          'getProjectIdOptional',
        )
        .rejects(new Error('CRM project lookup failed'));
      await assert.rejects(
        () => createDataClient(gduExternalDs).initialize(),
        /CRM project lookup failed/,
      );
      assert.strictEqual(gduExternalDs.auth.cachedCredential, null);
      await assert.rejects(
        () => createDataClient(gduExternalDs).initialize(),
        /CRM project lookup failed/,
      );
    }

    const tpcExternalDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
    });
    assertGrpcTarget(
      await createDataClient(tpcExternalDs).initialize(),
      `datastore.${CUSTOM_UNIVERSE}:443`,
    );

    const tpcExternalRestDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      fallback: true,
    });
    const restExtUrls: string[] = [];
    sandbox.stub(tpcExternalRestDs.auth, 'fetch').callsFake((async (
      url: string | URL,
    ) => {
      restExtUrls.push(String(url));
      throw new Error('intercepted-rest-fetch');
    }) as typeof tpcExternalRestDs.auth.fetch);
    const tpcExternalRestStub =
      await createDataClient(tpcExternalRestDs).initialize();
    await new Promise<void>(resolve =>
      tpcExternalRestStub.lookup(
        {projectId: PROJECT_ID, keys: []},
        {},
        {},
        () => resolve(),
      ),
    );
    assert.strictEqual(restExtUrls.length, 1);
    assert.ok(
      restExtUrls[0].startsWith(`https://datastore.${CUSTOM_UNIVERSE}:443/`),
    );

    process.env.GOOGLE_APPLICATION_CREDENTIALS = path.join(
      path.dirname(externalAccountPath),
      'does-not-exist.json',
    );
    const brokenCredsDs = new Datastore({projectId: PROJECT_ID});
    await assert.rejects(
      () => createDataClient(brokenCredsDs).initialize(),
      /GOOGLE_APPLICATION_CREDENTIALS/,
    );
  });

  it('enforces non-GDU Compute metadata and fail-closed universe checks for caller-supplied auth', async () => {
    for (const fallback of [false, true]) {
      const callerAuth = new gax.GoogleAuth();
      const compute = new gax.googleAuthLibrary.Compute();
      sandbox
        .stub(
          callerAuth as unknown as {getApplicationDefaultAsync: Function},
          'getApplicationDefaultAsync',
        )
        .resolves({credential: compute, projectId: PROJECT_ID});
      const gduMetaStub = sandbox
        .stub(callerAuth, 'getUniverseDomainFromMetadataServer')
        .rejects(new Error('GDU must not query MDS universe endpoint'));

      const gduCallerAuthDs = new Datastore({
        projectId: PROJECT_ID,
        auth: callerAuth,
        fallback,
      } as ExtendedDatastoreOptions);
      assert.strictEqual(gduCallerAuthDs.auth, callerAuth);
      const stub = await createDataClient(gduCallerAuthDs).initialize();
      if (!fallback) {
        assertGrpcTarget(stub, 'datastore.googleapis.com:443');
      }
      assert.strictEqual(gduMetaStub.callCount, 0);
      assert.strictEqual(compute.universeDomain, 'googleapis.com');
      assert.strictEqual(
        Object.prototype.hasOwnProperty.call(callerAuth, 'getUniverseDomain'),
        false,
      );
    }

    const explicitUniverseCompute = new gax.googleAuthLibrary.Compute({
      universeDomain: OTHER_UNIVERSE,
    });
    const explicitComputeCallerAuth = new gax.GoogleAuth({
      projectId: PROJECT_ID,
      authClient: explicitUniverseCompute,
    });
    const explicitComputeMetaStub = sandbox
      .stub(explicitComputeCallerAuth, 'getUniverseDomainFromMetadataServer')
      .resolves(CUSTOM_UNIVERSE);
    const explicitComputeMismatchDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      auth: explicitComputeCallerAuth,
    } as ExtendedDatastoreOptions);
    await assert.rejects(
      () => createDataClient(explicitComputeMismatchDs).initialize(),
      /does not match the universe domain found in the credentials/,
    );
    assert.strictEqual(explicitComputeMetaStub.callCount, 0);

    const tpcCallerAuth = new gax.GoogleAuth();
    const tpcCompute = new gax.googleAuthLibrary.Compute();
    sandbox
      .stub(
        tpcCallerAuth as unknown as {getApplicationDefaultAsync: Function},
        'getApplicationDefaultAsync',
      )
      .resolves({credential: tpcCompute, projectId: PROJECT_ID});
    const tpcCallerMetaStub = sandbox
      .stub(tpcCallerAuth, 'getUniverseDomainFromMetadataServer')
      .resolves(CUSTOM_UNIVERSE);

    const tpcCallerAuthDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      auth: tpcCallerAuth,
    } as ExtendedDatastoreOptions);
    const tpcCallerClient = createDataClient(tpcCallerAuthDs);
    assert.strictEqual(tpcCallerClient.auth.constructor, gax.GoogleAuth);
    const wrappedTpcCompute = await tpcCallerClient.auth.getClient();
    assert.strictEqual(
      wrappedTpcCompute.constructor,
      gax.googleAuthLibrary.Compute,
    );
    assert.strictEqual(wrappedTpcCompute.universeDomain, CUSTOM_UNIVERSE);
    assertGrpcTarget(
      await tpcCallerClient.initialize(),
      `datastore.${CUSTOM_UNIVERSE}:443`,
    );
    assert.strictEqual(tpcCompute.universeDomain, 'googleapis.com');

    let capturedSignEndpoint = '';
    const signCredsStub = sandbox
      .stub(tpcCallerAuth, 'getCredentials')
      .resolves({client_email: 'sa@test-project.iam.gserviceaccount.com'});
    const signBlobStub = sandbox
      .stub(
        tpcCallerAuth as unknown as {
          signBlob(
            crypto: unknown,
            email: string,
            data: string,
            endpoint: string,
          ): Promise<string>;
        },
        'signBlob',
      )
      .callsFake(async (_crypto, _email, _data, endpoint) => {
        capturedSignEndpoint = endpoint;
        return 'signed';
      });
    assert.strictEqual(await tpcCallerClient.auth.sign('hello'), 'signed');
    assert.strictEqual(
      capturedSignEndpoint,
      `https://iamcredentials.${CUSTOM_UNIVERSE}/v1/projects/-/serviceAccounts/`,
    );
    signCredsStub.restore();
    signBlobStub.restore();

    const tpcCallerAuthRestDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      auth: tpcCallerAuth,
      fallback: true,
    } as ExtendedDatastoreOptions);
    const capturedRestUrls: string[] = [];
    sandbox.stub(tpcCompute, 'fetch').callsFake((async (url: string | URL) => {
      capturedRestUrls.push(String(url));
      throw new Error('intercepted-rest-fetch');
    }) as typeof tpcCompute.fetch);
    const tpcCallerRestStub =
      await createDataClient(tpcCallerAuthRestDs).initialize();
    await new Promise<void>(resolve =>
      tpcCallerRestStub.lookup({projectId: PROJECT_ID, keys: []}, {}, {}, () =>
        resolve(),
      ),
    );
    assert.strictEqual(capturedRestUrls.length, 1);
    assert.ok(
      capturedRestUrls[0].startsWith(
        `https://datastore.${CUSTOM_UNIVERSE}:443/`,
      ),
    );
    assert.strictEqual(tpcCallerMetaStub.callCount, 1);

    const tokenPath = writeTempFile('caller-subject-token.txt', 'token');
    const externalAccountPath = writeTempFile(
      'caller-external-account.json',
      JSON.stringify({
        type: 'external_account',
        universe_domain: CUSTOM_UNIVERSE,
        audience: `//iam.${CUSTOM_UNIVERSE}/projects/123/locations/global/workloadIdentityPools/p/providers/pr`,
        subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
        token_url: `https://sts.${CUSTOM_UNIVERSE}/v1/token`,
        credential_source: {file: tokenPath},
      }),
    );
    process.env.GOOGLE_APPLICATION_CREDENTIALS = externalAccountPath;
    for (const fallback of [false, true]) {
      const extCallerAuth = new gax.GoogleAuth();
      sandbox
        .stub(
          extCallerAuth as unknown as {getProjectIdOptional: Function},
          'getProjectIdOptional',
        )
        .rejects(new Error('CRM project lookup failed'));
      const gduExtCallerDs = new Datastore({
        auth: extCallerAuth,
        fallback,
      } as ExtendedDatastoreOptions);
      await assert.rejects(
        () => createDataClient(gduExtCallerDs).initialize(),
        /CRM project lookup failed/,
      );
      await assert.rejects(
        () => createDataClient(gduExtCallerDs).initialize(),
        /does not match the universe domain found in the credentials/,
      );
    }
    delete process.env.GOOGLE_APPLICATION_CREDENTIALS;

    const sharedApiKeyAuth = new gax.GoogleAuth({
      projectId: PROJECT_ID,
      apiKey: 'synthetic-api-key',
    });
    const apiKeyCallerDs1 = new Datastore({
      universeDomain: CUSTOM_UNIVERSE,
      auth: sharedApiKeyAuth,
    } as ExtendedDatastoreOptions);
    const apiKeyCallerDs2 = new Datastore({
      universeDomain: OTHER_UNIVERSE,
      auth: sharedApiKeyAuth,
    } as ExtendedDatastoreOptions);
    assertGrpcTarget(
      await createDataClient(apiKeyCallerDs1).initialize(),
      `datastore.${CUSTOM_UNIVERSE}:443`,
    );
    assertGrpcTarget(
      await createDataClient(apiKeyCallerDs2).initialize(),
      `datastore.${OTHER_UNIVERSE}:443`,
    );

    const brokenCallerAuth = new gax.GoogleAuth({
      projectId: PROJECT_ID,
      keyFilename: path.join(
        path.dirname(externalAccountPath),
        'does-not-exist.json',
      ),
    });
    sandbox.spy(brokenCallerAuth, 'getUniverseDomain');
    const brokenCallerDs = new Datastore({
      auth: brokenCallerAuth,
    } as ExtendedDatastoreOptions);
    await assert.rejects(
      () => createDataClient(brokenCallerDs).initialize(),
      /ENOENT/,
    );

    const gduKeyfilePath = writeTempFile(
      'reused-gdu.json',
      JSON.stringify(gduCreds),
    );
    process.env.GOOGLE_APPLICATION_CREDENTIALS = gduKeyfilePath;
    const emulatorSourceDs = new Datastore({
      projectId: PROJECT_ID,
      apiEndpoint: 'http://localhost:8081',
      universeDomain: CUSTOM_UNIVERSE,
    });
    const prodReusingEmulatorAuth = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      auth: emulatorSourceDs.auth,
    } as ExtendedDatastoreOptions);
    await assert.rejects(
      () => createDataClient(prodReusingEmulatorAuth).initialize(),
      /does not match the universe domain found in the credentials/,
    );
    delete process.env.GOOGLE_APPLICATION_CREDENTIALS;

    const emptyClientUniverseDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      credentials: gduCreds,
      clientOptions: {universeDomain: ''},
      fallback: true,
    });
    await assert.rejects(
      () => createDataClient(emptyClientUniverseDs).initialize(),
      /does not match the universe domain found in the credentials/,
    );
    const emptyCallerUniverseAuth = new gax.GoogleAuth({
      projectId: PROJECT_ID,
      credentials: gduCreds,
      clientOptions: {universeDomain: ''},
    });
    const emptyCallerUniverseDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      auth: emptyCallerUniverseAuth,
      fallback: true,
    } as ExtendedDatastoreOptions);
    await assert.rejects(
      () => createDataClient(emptyCallerUniverseDs).initialize(),
      /does not match the universe domain found in the credentials/,
    );
    assert.strictEqual(
      (await emptyCallerUniverseAuth.getClient()).universeDomain,
      '',
    );

    const emptyExternalUniversePath = writeTempFile(
      'empty-external-account.json',
      JSON.stringify({
        type: 'external_account',
        universe_domain: '',
        audience:
          '//iam.googleapis.com/projects/123/locations/global/workloadIdentityPools/p/providers/pr',
        subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
        token_url: 'https://sts.googleapis.com/v1/token',
        credential_source: {file: tokenPath},
      }),
    );
    process.env.GOOGLE_APPLICATION_CREDENTIALS = emptyExternalUniversePath;
    const emptyExtRestDs = new Datastore({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      fallback: true,
    });
    await assert.rejects(
      () => createDataClient(emptyExtRestDs).initialize(),
      /does not match the universe domain found in the credentials/,
    );
    delete process.env.GOOGLE_APPLICATION_CREDENTIALS;

    const tpcKeyfilePath = writeTempFile(
      'caller-tpc.json',
      JSON.stringify(tpcCreds),
    );
    for (const {keyPath, universe} of [
      {keyPath: tpcKeyfilePath, universe: CUSTOM_UNIVERSE},
      {keyPath: gduKeyfilePath, universe: 'googleapis.com'},
    ]) {
      const keyCallerAuth = new gax.GoogleAuth({keyFilename: keyPath});
      const keyCallerDs = new Datastore({
        universeDomain: universe,
        auth: keyCallerAuth,
        fallback: true,
      } as ExtendedDatastoreOptions);
      const keyCallerClient = await prepareClient(
        keyCallerDs,
        'DatastoreClient',
        'lookup',
      );
      await keyCallerClient.initialize();
      const jwt = (await keyCallerClient.auth.getClient()) as unknown as {
        useJWTAccessWithScope?: boolean;
        transporter: {request: Function};
        getRequestHeaders(url?: string): Promise<Headers>;
      };
      assert.strictEqual(jwt.useJWTAccessWithScope, true);
      const tokenStub = sandbox
        .stub(jwt.transporter, 'request')
        .throws(new Error('Unexpected token HTTP request'));
      const headers = await jwt.getRequestHeaders();
      assert.ok(headers.get('authorization')?.startsWith('Bearer '));
      assert.strictEqual(tokenStub.callCount, 0);
    }

    const explicitCallerAuth = new gax.GoogleAuth({
      projectId: PROJECT_ID,
      universeDomain: CUSTOM_UNIVERSE,
      credentials: gduCreds,
    });
    const explicitMatchDs = new Datastore({
      universeDomain: CUSTOM_UNIVERSE,
      auth: explicitCallerAuth,
    } as ExtendedDatastoreOptions);
    assertGrpcTarget(
      await createDataClient(explicitMatchDs).initialize(),
      `datastore.${CUSTOM_UNIVERSE}:443`,
    );
    const explicitMismatchDs = new Datastore({
      universeDomain: OTHER_UNIVERSE,
      auth: explicitCallerAuth,
    } as ExtendedDatastoreOptions);
    await assert.rejects(
      () => createDataClient(explicitMismatchDs).initialize(),
      /does not match the universe domain found in the credentials/,
    );
  });
});
