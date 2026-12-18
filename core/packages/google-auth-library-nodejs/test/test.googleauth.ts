// Copyright 2014 Google LLC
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
import {describe, it, beforeEach, afterEach} from 'mocha';
import * as child_process from 'child_process';
import * as crypto from 'crypto';
import {CredentialRequest, CredentialBody} from '../src/auth/credentials';
import * as fs from 'fs';
import {
  BASE_PATH,
  HEADERS,
  HOST_ADDRESS,
  SECONDARY_HOST_ADDRESS,
  resetIsAvailableCache,
} from 'gcp-metadata';
import * as gcpMetadata from 'gcp-metadata';
import * as nock from 'nock';
import * as os from 'os';
import * as path from 'path';
import * as sinon from 'sinon';

import {
  GoogleAuth,
  JWT,
  UserRefreshClient,
  IdTokenClient,
  ExternalAccountClient,
  OAuth2Client,
  ExternalAccountClientOptions,
  Impersonated,
  IdentityPoolClient,
  PassThroughClient,
  AnyAuthClient,
  GdchClient,
} from '../src';
import * as envDetect from '../src/auth/envDetect';
import {Compute} from '../src/auth/computeclient';
import {
  getServiceAccountImpersonationUrl,
  mockCloudResourceManager,
  mockGenerateAccessToken,
  mockStsTokenExchange,
  saEmail,
} from './externalclienthelper';
import {
  BaseExternalAccountClient,
  EXTERNAL_ACCOUNT_TYPE,
} from '../src/auth/baseexternalclient';
import {AuthClient, DEFAULT_UNIVERSE} from '../src/auth/authclient';
import {ExternalAccountAuthorizedUserClient} from '../src/auth/externalAccountAuthorizedUserClient';
import {stringify} from 'querystring';
import {
  GoogleAuthExceptionMessages,
  GoogleAuthOptions,
} from '../src/auth/googleauth';
import {IMPERSONATED_ACCOUNT_TYPE} from '../src/auth/impersonated';
import {USER_REFRESH_ACCOUNT_TYPE} from '../src/auth/refreshclient';
import {Gaxios, GaxiosError, GaxiosPromise, GaxiosResponse} from 'gaxios';

nock.disableNetConnect();

describe('googleauth', () => {
  const isWindows = process.platform === 'win32';

  const tokenPath = `${BASE_PATH}/instance/service-accounts/default/token`;
  const host = HOST_ADDRESS;
  const instancePath = `${BASE_PATH}/instance`;
  const svcAccountPath = `${instancePath}/service-accounts/default/email`;
  const universeDomainPath = `${BASE_PATH}/universe/universe-domain`;
  const API_KEY = 'test-123';
  const PEM_PATH = './test/fixtures/private.pem';
  const STUB_PROJECT = 'my-awesome-project';
  const ENDPOINT = '/events:report';
  const RESPONSE_BODY = 'RESPONSE_BODY';
  const BASE_URL = [
    'https://clouderrorreporting.googleapis.com/v1beta1/projects',
    STUB_PROJECT,
  ].join('/');

  const privateJSON = require('../../test/fixtures/private.json');
  const private2JSON = require('../../test/fixtures/private2.json');
  const refreshJSON = require('../../test/fixtures/refresh.json');
  const externalAccountJSON = require('../../test/fixtures/external-account-cred.json');
  const externalAccountAuthorizedUserJSON = require('../../test/fixtures/external-account-authorized-user-cred.json');
  const privateKey = fs.readFileSync('./test/fixtures/private.pem', 'utf-8');
  const wellKnownPathWindows = path.join(
    'C:',
    'fake',
    'home',
    'gcloud',
    'application_default_credentials.json',
  );
  const wellKnownPathLinux = path.join(
    '/',
    'fake',
    'user',
    '.config',
    'gcloud',
    'application_default_credentials.json',
  );
  function createGTokenMock(body: CredentialRequest) {
    return nock('https://oauth2.googleapis.com')
      .post('/token')
      .reply(200, body);
  }

  describe('googleauth', () => {
    let auth: GoogleAuth;
    const sandbox = sinon.createSandbox();
    let osStub: sinon.SinonStub<[], NodeJS.Platform>;
    let exposeWindowsWellKnownFile: boolean;
    let exposeLinuxWellKnownFile: boolean;
    let createLinuxWellKnownStream: Function;
    let createWindowsWellKnownStream: Function;
    beforeEach(() => {
      resetIsAvailableCache();
      auth = new GoogleAuth();
      exposeWindowsWellKnownFile = false;
      exposeLinuxWellKnownFile = false;
      createLinuxWellKnownStream = () => {
        throw new Error();
      };
      createWindowsWellKnownStream = () => {
        throw new Error();
      };
      const envVars = Object.assign({}, process.env, {
        GCLOUD_PROJECT: undefined,
        GOOGLE_APPLICATION_CREDENTIALS: undefined,
        google_application_credentials: undefined,
        GOOGLE_CLOUD_QUOTA_PROJECT: undefined,
        HOME: path.join('/', 'fake', 'user'),
      });
      sandbox.stub(process, 'env').value(envVars);
      osStub = sandbox.stub(os, 'platform').returns('linux');
      sandbox
        .stub(fs, 'existsSync')
        .callThrough()
        .withArgs(wellKnownPathLinux)
        .callsFake(() => exposeLinuxWellKnownFile)
        .withArgs(wellKnownPathWindows)
        .callsFake(() => exposeWindowsWellKnownFile);

      sandbox
        .stub(fs, 'createReadStream')
        .callThrough()
        .withArgs(wellKnownPathLinux)
        .callsFake(() => createLinuxWellKnownStream())
        .withArgs(wellKnownPathWindows)
        .callsFake(() => createWindowsWellKnownStream());

      sandbox
        .stub(fs, 'realpathSync')
        .callThrough()
        .withArgs(wellKnownPathLinux)
        .returnsArg(0)
        .withArgs(wellKnownPathWindows)
        .returnsArg(0);

      sandbox
        .stub(child_process, 'exec')
        .callThrough()
        .withArgs('gcloud config config-helper --format json', sinon.match.func)
        .callsArgWith(1, null, '', null);

      const fakeStat = {isFile: () => true} as fs.Stats;
      sandbox
        .stub(fs, 'lstatSync')
        .callThrough()
        .withArgs(wellKnownPathLinux)
        .returns(fakeStat)
        .withArgs(wellKnownPathWindows)
        .returns(fakeStat);
    });

    afterEach(() => {
      nock.cleanAll();
      sandbox.restore();
    });

    function mockWindows() {
      osStub.returns('win32');
      process.env.HOME = '';
      process.env.APPDATA = path.join('C:', 'fake', 'home');
    }

    function mockWindowsWellKnownFile() {
      exposeWindowsWellKnownFile = true;
      createWindowsWellKnownStream = () =>
        fs.createReadStream('./test/fixtures/private2.json');
    }

    function mockLinuxWellKnownFile(
      filePath = './test/fixtures/private2.json',
    ) {
      exposeLinuxWellKnownFile = true;
      createLinuxWellKnownStream = () => fs.createReadStream(filePath);
    }

    function nockIsGCE(opts = {universeDomain: 'my-universe.com'}) {
      const primary = nock(host).get(instancePath).reply(200, {}, HEADERS);
      const secondary = nock(SECONDARY_HOST_ADDRESS)
        .get(instancePath)
        .reply(200, {}, HEADERS);
      const universeDomain = nock(HOST_ADDRESS)
        .get(universeDomainPath)
        .reply(200, opts.universeDomain, HEADERS);

      return {
        done: () => {
          return Promise.allSettled([
            (async () => primary.done())(),
            (async () => secondary.done())(),
            (async () => universeDomain.done())(),
          ]);
        },
      };
    }

    function nockNotGCE() {
      const primary = nock(host)
        .get(instancePath)
        .replyWithError({code: 'ENOTFOUND'});
      const secondary = nock(SECONDARY_HOST_ADDRESS)
        .get(instancePath)
        .replyWithError({code: 'ENOTFOUND'});
      return {
        done: () => {
          try {
            primary.done();
            secondary.done();
          } catch (_err) {
            // secondary can sometimes complete prior to primary.
          }
        },
      };
    }

    function createGetProjectIdNock(projectId = 'not-real') {
      return nock(host)
        .get(`${BASE_PATH}/project/project-id`)
        .reply(200, projectId, HEADERS);
    }

    // Creates a standard JSON auth object for testing.
    function createJwtJSON() {
      return {
        private_key_id: 'key123',
        private_key: 'privatekey',
        client_email: 'hello@youarecool.com',
        client_id: 'client123',
        type: 'service_account',
      };
    }

    // Pretend that we're GCE, and mock an access token.
    function mockGCE() {
      const scope1 = nockIsGCE();
      const auth = new GoogleAuth();
      sinon
        .stub(auth as ReturnType<JSON['parse']>, 'getDefaultServiceProjectId')
        .resolves();
      const scope2 = nock(HOST_ADDRESS)
        .get(tokenPath)
        .reply(200, {access_token: 'abc123', expires_in: 10000}, HEADERS);
      return {auth, scopes: [scope1, scope2]};
    }

    // Intercepts the specified environment variable, returning the specified
    // value.
    function mockEnvVar(name: string, value = '') {
      const envVars = Object.assign({}, process.env, {[name]: value});
      return sandbox.stub(process, 'env').value(envVars);
    }

    describe('types', () => {
      it('should be type-compatible with itself by default', () => {
        class CustomAuthClient extends AuthClient {
          request<T>(): GaxiosPromise<T> {
            throw new Error('Method not implemented.');
          }
          getRequestHeaders(): Promise<Headers> {
            throw new Error('Method not implemented.');
          }
          getAccessToken(): Promise<{
            token?: string | null;
            res?: GaxiosResponse | null;
          }> {
            throw new Error('Method not implemented.');
          }
        }

        // default > default
        const defaultToDefault: GoogleAuth = new GoogleAuth();

        // Explicit > default
        const explicitToDefault: GoogleAuth =
          new GoogleAuth<PassThroughClient>();

        // custom > default
        const customToDefault: GoogleAuth = new GoogleAuth<CustomAuthClient>();

        // AnyAuthClient > default
        const anyToDefault: GoogleAuth = new GoogleAuth<AnyAuthClient>();

        // default > AnyAuthClient
        const defaultToAny: GoogleAuth<AnyAuthClient> = new GoogleAuth();

        // AuthClient > AnyAuthClient
        const baseClientToAny: GoogleAuth<AnyAuthClient> =
          new GoogleAuth<AuthClient>();

        assert(defaultToDefault);
        assert(explicitToDefault);
        assert(customToDefault);
        assert(anyToDefault);
        assert(defaultToAny);
        assert(baseClientToAny);
      });
    });

    it('should accept and use an `AuthClient`', async () => {
      const customRequestHeaders = new Headers({
        'my-unique': 'header',
      });

      // Using a custom `AuthClient` to ensure any `AuthClient` would work
      class MyAuthClient extends AuthClient {
        async getAccessToken() {
          return {token: '', res: undefined};
        }

        async getRequestHeaders() {
          return Gaxios.mergeHeaders(new Headers(), customRequestHeaders);
        }

        request = OAuth2Client.prototype.request.bind(this);
      }

      const authClient = new MyAuthClient();

      const auth = new GoogleAuth({authClient});

      assert.equal(auth.cachedCredential, authClient);
      assert.equal(await auth.getClient(), authClient);
      assert.deepEqual(await auth.getRequestHeaders(''), customRequestHeaders);
    });

    it('should accept and use an `apiKey`', async () => {
      const apiKey = 'myKey';
      const auth = new GoogleAuth({apiKey});
      const client = await auth.getClient();

      assert.equal(client.apiKey, apiKey);
      assert.deepEqual(
        await auth.getRequestHeaders(),
        new Headers({
          'X-Goog-Api-Key': apiKey,
        }),
      );
    });

    it('should not accept both an `apiKey` and `credentials`', async () => {
      const apiKey = 'myKey';
      assert.throws(
        () =>
          new GoogleAuth({
            credentials: {},
            // API key should supported via `clientOptions`
            clientOptions: {apiKey},
          }),
        new RangeError(GoogleAuthExceptionMessages.API_KEY_WITH_CREDENTIALS),
      );
    });

    it('fromJSON should support the instantiated named export', () => {
      const result = auth.fromJSON(createJwtJSON());
      assert(result);
    });

    it('fromJson should error on null json', () => {
      const auth = new GoogleAuth();
      assert.throws(() => {
        // Test verifies invalid parameter tests, which requires cast to any.
        (auth as ReturnType<JSON['parse']>).fromJSON(null);
      });
    });

    it('fromJson should not overwrite previous client configuration', async () => {
      const auth = new GoogleAuth({
        keyFilename: './test/fixtures/private.json',
      });
      auth.fromJSON({
        client_email: 'batman@example.com',
        private_key: 'abc123',
      });
      const client = (await auth.getClient()) as JWT;
      assert.strictEqual(client.email, 'hello@youarecool.com');
    });

    it('should make a request with the api key', async () => {
      const scope = nock(BASE_URL)
        .post(ENDPOINT)
        .reply(function () {
          assert.strictEqual(this.req.headers['x-goog-api-key'], API_KEY);
          return [200, RESPONSE_BODY];
        });
      const client = auth.fromAPIKey(API_KEY);
      const res = await client.request({
        url: BASE_URL + ENDPOINT,
        method: 'POST',
        data: {test: true},
      });
      assert.strictEqual(RESPONSE_BODY, res.data);
      scope.done();
    });

    it('should put the api key in the headers', async () => {
      const client = auth.fromAPIKey(API_KEY);
      const headers = await client.getRequestHeaders();
      assert.strictEqual(headers.get('X-Goog-Api-Key'), API_KEY);
    });

    it('should make a request while preserving original parameters', async () => {
      const OTHER_QS_PARAM = {test: 'abc'};
      const scope = nock(BASE_URL)
        .post(ENDPOINT)
        .query({test: OTHER_QS_PARAM.test})
        .reply(function (uri) {
          assert.strictEqual(this.req.headers['x-goog-api-key'], API_KEY);
          assert(uri.indexOf('test=' + OTHER_QS_PARAM.test) > -1);
          return [200, RESPONSE_BODY];
        });
      const client = auth.fromAPIKey(API_KEY);
      const res = await client.request({
        url: BASE_URL + ENDPOINT,
        method: 'POST',
        data: {test: true},
        params: OTHER_QS_PARAM,
      });
      assert.strictEqual(RESPONSE_BODY, res.data);
      scope.done();
    });

    it('should make client with eagerRetryThresholdMillis set', () => {
      const client = auth.fromAPIKey(API_KEY, {
        eagerRefreshThresholdMillis: 100,
      });
      assert.strictEqual(100, client.eagerRefreshThresholdMillis);
    });

    it('fromJSON should error on empty json', () => {
      const auth = new GoogleAuth();
      assert.throws(() => {
        auth.fromJSON({});
      });
    });

    it('fromJSON should error on missing client_email', () => {
      const json = createJwtJSON();
      delete (json as Partial<typeof json>).client_email;
      assert.throws(() => {
        auth.fromJSON(json);
      });
    });

    it('fromJSON should error on missing private_key', () => {
      const json = createJwtJSON();
      delete (json as Partial<typeof json>).private_key;
      assert.throws(() => {
        auth.fromJSON(json);
      });
    });

    it('fromJSON should create JWT with client_email', () => {
      const json = createJwtJSON();
      const result = auth.fromJSON(json);
      assert.strictEqual(json.client_email, (result as JWT).email);
    });

    it('fromJSON should create JWT with private_key', () => {
      const json = createJwtJSON();
      const result = auth.fromJSON(json);
      assert.strictEqual(json.private_key, (result as JWT).key);
    });

    it('fromJSON should set useJWTAccessWithScope with private key', () => {
      auth.useJWTAccessWithScope = true;
      const json = createJwtJSON();
      const result = auth.fromJSON(json);
      assert.ok((result as JWT).useJWTAccessWithScope);
    });

    it('fromJSON should set default service path with private key', () => {
      auth.defaultServicePath = 'a/b/c';
      const json = createJwtJSON();
      const result = auth.fromJSON(json);
      assert.strictEqual((result as JWT).defaultServicePath, 'a/b/c');
    });

    it('fromJSON should create JWT with null scopes', () => {
      const json = createJwtJSON();
      const result = auth.fromJSON(json);
      assert.strictEqual(undefined, (result as JWT).scopes);
    });
    it('fromJSON should set useJWTAccessWithScope with private key', () => {
      auth.useJWTAccessWithScope = true;
      const json = createJwtJSON();
      const result = auth.fromJSON(json);
      assert.ok((result as JWT).useJWTAccessWithScope);
    });

    it('fromJSON should set default service path with private key', () => {
      auth.defaultServicePath = 'a/b/c';
      const json = createJwtJSON();
      const result = auth.fromJSON(json);
      assert.strictEqual((result as JWT).defaultServicePath, 'a/b/c');
    });

    it('fromJSON should create JWT with null subject', () => {
      const json = createJwtJSON();
      const result = auth.fromJSON(json);
      assert.strictEqual(undefined, (result as JWT).subject);
    });

    it('fromJSON should create JWT with null keyFile', () => {
      const json = createJwtJSON();
      const result = auth.fromJSON(json);
      assert.strictEqual(undefined, (result as JWT).keyFile);
    });

    it('fromJSON should create JWT which eagerRefreshThresholdMillisset when this is set for GoogleAuth', () => {
      const json = createJwtJSON();
      const result = auth.fromJSON(json, {eagerRefreshThresholdMillis: 5000});
      assert.strictEqual(5000, (result as JWT).eagerRefreshThresholdMillis);
    });

    it('fromJSON should create JWT with 5min as value for eagerRefreshThresholdMillis', () => {
      const json = createJwtJSON();
      const result = auth.fromJSON(json);
      assert.strictEqual(300000, (result as JWT).eagerRefreshThresholdMillis);
    });

    it('fromJSON should create GdchClient for GDCH service account credentials', () => {
      const json = {
        type: 'gdch_service_account',
        format_version: '1',
        project: 'test-project',
        private_key_id: 'key-id-123',
        private_key: 'private-key-pem-content',
        name: 'sa-name',
        token_uri: 'https://token-server.local/token',
      };
      const result = auth.fromJSON(json);
      assert.ok(result instanceof GdchClient);
      assert.strictEqual((result as GdchClient).projectId, 'test-project');
      assert.strictEqual(
        (result as GdchClient).privateKey,
        'private-key-pem-content',
      );
    });

    it('fromStream should error on null stream', done => {
      // Test verifies invalid parameter tests, which requires cast to any.
      (auth as ReturnType<JSON['parse']>).fromStream(null, (err: Error) => {
        assert.strictEqual(true, err instanceof Error);
        done();
      });
    });

    it('fromStream should read the stream and create a jwt', async () => {
      const stream = fs.createReadStream('./test/fixtures/private.json');
      const res = await auth.fromStream(stream);
      const jwt = res as JWT;
      // Ensure that the correct bits were pulled from the stream.
      assert.strictEqual(privateJSON.private_key, jwt.key);
      assert.strictEqual(privateJSON.client_email, jwt.email);
      assert.strictEqual(undefined, jwt.keyFile);
      assert.strictEqual(undefined, jwt.subject);
      assert.strictEqual(undefined, jwt.scope);
    });

    it('fromStream should read the stream and create a jwt with eager refresh', async () => {
      const stream = fs.createReadStream('./test/fixtures/private.json');
      const auth = new GoogleAuth();
      const result = await auth.fromStream(stream, {
        eagerRefreshThresholdMillis: 1000 * 60 * 60,
      });
      const jwt = result as JWT;
      // Ensure that the correct bits were pulled from the stream.
      assert.strictEqual(privateJSON.private_key, jwt.key);
      assert.strictEqual(privateJSON.client_email, jwt.email);
      assert.strictEqual(undefined, jwt.keyFile);
      assert.strictEqual(undefined, jwt.subject);
      assert.strictEqual(undefined, jwt.scope);
      assert.strictEqual(1000 * 60 * 60, jwt.eagerRefreshThresholdMillis);
    });

    it('should read another stream and create a UserRefreshClient', async () => {
      const stream = fs.createReadStream('./test/fixtures/refresh.json');
      const auth = new GoogleAuth();
      const res = await auth.fromStream(stream);
      // Ensure that the correct bits were pulled from the stream.
      const rc = res as UserRefreshClient;
      assert.strictEqual(refreshJSON.client_id, rc._clientId);
      assert.strictEqual(refreshJSON.client_secret, rc._clientSecret);
      assert.strictEqual(refreshJSON.refresh_token, rc._refreshToken);
    });

    it('should read another stream and create a UserRefreshClient with eager refresh', async () => {
      const stream = fs.createReadStream('./test/fixtures/refresh.json');
      const auth = new GoogleAuth();
      const result = await auth.fromStream(stream, {
        eagerRefreshThresholdMillis: 100,
      });
      // Ensure that the correct bits were pulled from the stream.
      const rc = result as UserRefreshClient;
      assert.strictEqual(refreshJSON.client_id, rc._clientId);
      assert.strictEqual(refreshJSON.client_secret, rc._clientSecret);
      assert.strictEqual(refreshJSON.refresh_token, rc._refreshToken);
      assert.strictEqual(100, rc.eagerRefreshThresholdMillis);
    });

    it('getApplicationCredentialsFromFilePath should not error on valid symlink', async () => {
      if (isWindows) {
        // git does not create symlinks on Windows
        return;
      }
      await auth._getApplicationCredentialsFromFilePath(
        './test/fixtures/goodlink',
      );
    });

    it('getApplicationCredentialsFromFilePath should error on invalid symlink', async () => {
      await assert.rejects(
        auth._getApplicationCredentialsFromFilePath('./test/fixtures/badlink'),
      );
    });

    it('getApplicationCredentialsFromFilePath should error on valid link to invalid data', async () => {
      if (isWindows) {
        // git does not create symlinks on Windows
        return;
      }
      await assert.rejects(
        auth._getApplicationCredentialsFromFilePath(
          './test/fixtures/emptylink',
        ),
      );
    });

    it('getApplicationCredentialsFromFilePath should error on null file path', async () => {
      try {
        // Test verifies invalid parameter tests, which requires cast to any.
        await (
          auth as ReturnType<JSON['parse']>
        )._getApplicationCredentialsFromFilePath(null);
      } catch (e) {
        return;
      }
      assert.fail('failed to throw');
    });

    it('getApplicationCredentialsFromFilePath should error on empty file path', async () => {
      try {
        await auth._getApplicationCredentialsFromFilePath('');
      } catch (e) {
        return;
      }
      assert.fail('failed to throw');
    });

    it('getApplicationCredentialsFromFilePath should error on non-string file path', async () => {
      try {
        // Test verifies invalid parameter tests, which requires cast to any.
        await auth._getApplicationCredentialsFromFilePath(
          2 as ReturnType<JSON['parse']>,
        );
      } catch (e) {
        return;
      }
      assert.fail('failed to throw');
    });

    it('getApplicationCredentialsFromFilePath should error on invalid file path', async () => {
      try {
        await auth._getApplicationCredentialsFromFilePath(
          './nonexistantfile.json',
        );
      } catch (e) {
        return;
      }
      assert.fail('failed to throw');
    });

    it('getApplicationCredentialsFromFilePath should error on directory', async () => {
      // Make sure that the following path actually does point to a directory.
      const directory = './test/fixtures';
      await assert.rejects(
        auth._getApplicationCredentialsFromFilePath(directory),
      );
    });

    it('getApplicationCredentialsFromFilePath should handle errors thrown from createReadStream', async () => {
      await assert.rejects(
        auth._getApplicationCredentialsFromFilePath('./does/not/exist.json'),
        /ENOENT: no such file or directory/,
      );
    });

    it('getApplicationCredentialsFromFilePath should handle errors thrown from fromStream', async () => {
      sandbox.stub(auth, 'fromStream').throws('🤮');
      await assert.rejects(
        auth._getApplicationCredentialsFromFilePath(
          './test/fixtures/private.json',
        ),
        /🤮/,
      );
    });

    it('getApplicationCredentialsFromFilePath should handle errors passed from fromStream', async () => {
      // Set up a mock to return an error from the fromStream method.
      sandbox.stub(auth, 'fromStream').throws('🤮');
      await assert.rejects(
        auth._getApplicationCredentialsFromFilePath(
          './test/fixtures/private.json',
        ),
        /🤮/,
      );
    });

    it('getApplicationCredentialsFromFilePath should correctly read the file and create a valid JWT', async () => {
      const result = await auth._getApplicationCredentialsFromFilePath(
        './test/fixtures/private.json',
      );
      assert(result);
      const jwt = result as JWT;
      assert.strictEqual(privateJSON.private_key, jwt.key);
      assert.strictEqual(privateJSON.client_email, jwt.email);
      assert.strictEqual(undefined, jwt.keyFile);
      assert.strictEqual(undefined, jwt.subject);
      assert.strictEqual(undefined, jwt.scope);
    });

    it('getApplicationCredentialsFromFilePath should correctly read the file and create a valid JWT with eager refresh', async () => {
      const result = await auth._getApplicationCredentialsFromFilePath(
        './test/fixtures/private.json',
        {eagerRefreshThresholdMillis: 7000},
      );
      assert(result);
      const jwt = result as JWT;
      assert.strictEqual(privateJSON.private_key, jwt.key);
      assert.strictEqual(privateJSON.client_email, jwt.email);
      assert.strictEqual(undefined, jwt.keyFile);
      assert.strictEqual(undefined, jwt.subject);
      assert.strictEqual(undefined, jwt.scope);
      assert.strictEqual(7000, jwt.eagerRefreshThresholdMillis);
    });

    it('tryGetApplicationCredentialsFromEnvironmentVariable should return null when env const is not set', async () => {
      // Set up a mock to return a null path string.
      mockEnvVar('GOOGLE_APPLICATION_CREDENTIALS');
      const client =
        await auth._tryGetApplicationCredentialsFromEnvironmentVariable();
      assert.strictEqual(client, null);
    });

    it('tryGetApplicationCredentialsFromEnvironmentVariable should return null when env const is empty string', async () => {
      // Set up a mock to return an empty path string.
      mockEnvVar('GOOGLE_APPLICATION_CREDENTIALS');
      const client =
        await auth._tryGetApplicationCredentialsFromEnvironmentVariable();
      assert.strictEqual(client, null);
    });

    it('tryGetApplicationCredentialsFromEnvironmentVariable should handle invalid environment variable', async () => {
      // Set up a mock to return a path to an invalid file.
      mockEnvVar('GOOGLE_APPLICATION_CREDENTIALS', './nonexistantfile.json');
      await assert.rejects(
        auth._tryGetApplicationCredentialsFromEnvironmentVariable(),
        /Unable to read the credential file specified by the GOOGLE_APPLICATION_CREDENTIALS environment variable/,
      );
    });

    it('tryGetApplicationCredentialsFromEnvironmentVariable should handle valid environment variable', async () => {
      // Set up a mock to return path to a valid credentials file.
      mockEnvVar(
        'GOOGLE_APPLICATION_CREDENTIALS',
        './test/fixtures/private.json',
      );
      const result =
        await auth._tryGetApplicationCredentialsFromEnvironmentVariable();
      const jwt = result as JWT;
      assert.strictEqual(privateJSON.private_key, jwt.key);
      assert.strictEqual(privateJSON.client_email, jwt.email);
      assert.strictEqual(undefined, jwt.keyFile);
      assert.strictEqual(undefined, jwt.subject);
      assert.strictEqual(undefined, jwt.scope);
    });

    it('tryGetApplicationCredentialsFromEnvironmentVariable should handle valid environment variable when there is eager refresh set', async () => {
      // Set up a mock to return path to a valid credentials file.
      mockEnvVar(
        'GOOGLE_APPLICATION_CREDENTIALS',
        './test/fixtures/private.json',
      );
      const result =
        await auth._tryGetApplicationCredentialsFromEnvironmentVariable({
          eagerRefreshThresholdMillis: 60 * 60 * 1000,
        });
      const jwt = result as JWT;
      assert.strictEqual(privateJSON.private_key, jwt.key);
      assert.strictEqual(privateJSON.client_email, jwt.email);
      assert.strictEqual(undefined, jwt.keyFile);
      assert.strictEqual(undefined, jwt.subject);
      assert.strictEqual(undefined, jwt.scope);
      assert.strictEqual(60 * 60 * 1000, jwt.eagerRefreshThresholdMillis);
    });

    it('_tryGetApplicationCredentialsFromWellKnownFile should build the correct directory for Windows', async () => {
      mockWindows();
      mockWindowsWellKnownFile();
      const result =
        (await auth._tryGetApplicationCredentialsFromWellKnownFile()) as JWT;
      assert.ok(result);
      assert.strictEqual(result.email, private2JSON.client_email);
    });

    it('_tryGetApplicationCredentialsFromWellKnownFile should build the correct directory for non-Windows', async () => {
      mockLinuxWellKnownFile();
      const client =
        (await auth._tryGetApplicationCredentialsFromWellKnownFile()) as JWT;
      assert.strictEqual(client.email, private2JSON.client_email);
    });

    it('_tryGetApplicationCredentialsFromWellKnownFile should fail on Windows when APPDATA is not defined', async () => {
      mockWindows();
      mockEnvVar('APPDATA');
      mockWindowsWellKnownFile();
      const result =
        await auth._tryGetApplicationCredentialsFromWellKnownFile();
      assert.strictEqual(null, result);
    });

    it('_tryGetApplicationCredentialsFromWellKnownFile should fail on non-Windows when HOME is not defined', async () => {
      mockEnvVar('HOME');
      mockLinuxWellKnownFile();
      const result =
        await auth._tryGetApplicationCredentialsFromWellKnownFile();
      assert.strictEqual(null, result);
    });

    it('_tryGetApplicationCredentialsFromWellKnownFile should fail on Windows when file does not exist', async () => {
      mockWindows();
      const result =
        await auth._tryGetApplicationCredentialsFromWellKnownFile();
      assert.strictEqual(null, result);
    });

    it('_tryGetApplicationCredentialsFromWellKnownFile should fail on non-Windows when file does not exist', async () => {
      const result =
        await auth._tryGetApplicationCredentialsFromWellKnownFile();
      assert.strictEqual(null, result);
    });

    it('_tryGetApplicationCredentialsFromWellKnownFile should pass along a failure on Windows', async () => {
      mockWindows();
      mockWindowsWellKnownFile();
      sandbox
        .stub(auth, '_getApplicationCredentialsFromFilePath')
        .rejects('🤮');
      await assert.rejects(
        auth._tryGetApplicationCredentialsFromWellKnownFile(),
        /🤮/,
      );
    });

    it('_tryGetApplicationCredentialsFromWellKnownFile should pass along a failure on non-Windows', async () => {
      mockLinuxWellKnownFile();
      sandbox
        .stub(auth, '_getApplicationCredentialsFromFilePath')
        .rejects('🤮');
      await assert.rejects(
        auth._tryGetApplicationCredentialsFromWellKnownFile(),
        /🤮/,
      );
    });

    it('_tryGetApplicationCredentialsFromWellKnownFile should honor CLOUDSDK_CONFIG over the default location', async () => {
      // `gcloud` writes the ADC file under $CLOUDSDK_CONFIG when it is set, so
      // it must take precedence over the platform default ($HOME/.config/gcloud
      // here). The default Linux well-known file is left absent on purpose.
      const cloudSdkConfigDir = path.join('/', 'fake', 'cloudsdk', 'config');
      const cloudSdkAdcPath = path.join(
        cloudSdkConfigDir,
        'application_default_credentials.json',
      );
      mockEnvVar('CLOUDSDK_CONFIG', cloudSdkConfigDir);
      (fs.existsSync as sinon.SinonStub)
        .withArgs(cloudSdkAdcPath)
        .returns(true);
      (fs.createReadStream as sinon.SinonStub)
        .withArgs(cloudSdkAdcPath)
        .callsFake(() => fs.createReadStream('./test/fixtures/private2.json'));
      (fs.realpathSync as unknown as sinon.SinonStub)
        .withArgs(cloudSdkAdcPath)
        .returnsArg(0);
      (fs.lstatSync as sinon.SinonStub)
        .withArgs(cloudSdkAdcPath)
        .returns({isFile: () => true} as fs.Stats);

      const client =
        (await auth._tryGetApplicationCredentialsFromWellKnownFile()) as JWT;
      assert.strictEqual(client.email, private2JSON.client_email);
    });

    it('getProjectId should return a new projectId the first time and a cached projectId the second time', async () => {
      mockEnvVar('GCLOUD_PROJECT', STUB_PROJECT);

      // Ask for credentials, the first time.
      const projectIdPromise = auth.getProjectId();
      const projectId = await projectIdPromise;
      assert.strictEqual(projectId, STUB_PROJECT);

      // Null out all the private functions that make this method work
      const anyd = auth as ReturnType<JSON['parse']>;
      anyd.getProductionProjectId = null;
      anyd.getFileProjectId = null;
      anyd.getDefaultServiceProjectId = null;
      anyd.getGCEProjectId = null;

      // Ask for projectId again, from the same auth instance. If it isn't
      // cached, this will crash.
      const projectId2 = await auth.getProjectId();

      // Make sure we get the original cached projectId back
      assert.strictEqual(STUB_PROJECT, projectId2);

      // Now create a second GoogleAuth instance, and ask for projectId.
      // We should get a new projectId instance this time.
      const auth2 = new GoogleAuth();

      const getProjectIdPromise = auth2.getProjectId();
      assert.notStrictEqual(getProjectIdPromise, projectIdPromise);
    });

    it('getProjectId should use GCLOUD_PROJECT environment variable when it is set', async () => {
      mockEnvVar('GCLOUD_PROJECT', STUB_PROJECT);
      const projectId = await auth.getProjectId();
      assert.strictEqual(projectId, STUB_PROJECT);
    });

    it('getProjectId should use `gcloud_project` environment variable when it is set', async () => {
      process.env.gcloud_project = STUB_PROJECT;
      const projectId = await auth.getProjectId();
      assert.strictEqual(projectId, STUB_PROJECT);
    });

    it('getProjectId should use GOOGLE_CLOUD_PROJECT environment variable when it is set', async () => {
      process.env.GOOGLE_CLOUD_PROJECT = STUB_PROJECT;
      const projectId = await auth.getProjectId();
      assert.strictEqual(projectId, STUB_PROJECT);
    });

    it('getProjectId should use `google_cloud_project` environment variable when it is set', async () => {
      process.env['google_cloud_project'] = STUB_PROJECT;
      const projectId = await auth.getProjectId();
      assert.strictEqual(projectId, STUB_PROJECT);
    });

    it('getProjectId should use `keyFilename` when it is available', async () => {
      const auth = new GoogleAuth({
        keyFilename: './test/fixtures/private2.json',
      });
      const projectId = await auth.getProjectId();
      assert.strictEqual(projectId, STUB_PROJECT);
    });

    it('getProjectId should use GOOGLE_APPLICATION_CREDENTIALS file when it is available', async () => {
      process.env.GOOGLE_APPLICATION_CREDENTIALS =
        './test/fixtures/private2.json';
      const projectId = await auth.getProjectId();
      assert.strictEqual(projectId, STUB_PROJECT);
    });

    it('getProjectId should use `google_application_credentials` file when it is available', async () => {
      process.env['google_application_credentials'] =
        './test/fixtures/private2.json';
      const projectId = await auth.getProjectId();
      assert.strictEqual(projectId, STUB_PROJECT);
    });

    it('getProjectId should prefer configured projectId', async () => {
      mockEnvVar('GCLOUD_PROJECT', STUB_PROJECT);
      mockEnvVar('GOOGLE_CLOUD_PROJECT', STUB_PROJECT);
      mockEnvVar(
        'GOOGLE_APPLICATION_CREDENTIALS',
        './test/fixtures/private2.json',
      );
      const PROJECT_ID = 'configured-project-id-should-be-preferred';
      const auth = new GoogleAuth({projectId: PROJECT_ID});
      const projectId = await auth.getProjectId();
      assert.strictEqual(projectId, PROJECT_ID);
    });

    it('getProjectId should use Cloud SDK when it is available and env vars are not set', async () => {
      // Set up the creds.
      // * Environment variable is not set.
      // * Well-known file is set up to point to private2.json
      // * Running on GCE is set to true.
      const stdout = JSON.stringify({
        configuration: {properties: {core: {project: STUB_PROJECT}}},
      });

      (child_process.exec as unknown as sinon.SinonStub).restore();
      const stub = sandbox
        .stub(child_process, 'exec')
        .callsArgWith(1, null, stdout, null);
      const projectId = await auth.getProjectId();
      assert(stub.calledOnce);
      assert.strictEqual(projectId, STUB_PROJECT);
    });

    it('getProjectId should use GCE when well-known file and env const are not set', async () => {
      const scope = createGetProjectIdNock(STUB_PROJECT);
      const projectId = await auth.getProjectId();
      const stub = child_process.exec as unknown as sinon.SinonStub;
      stub.restore();
      assert(stub.calledOnce);
      assert.strictEqual(projectId, STUB_PROJECT);
      scope.done();
    });

    it('getApplicationDefault should return a new credential the first time and a cached credential the second time', async () => {
      // Create a function which will set up a GoogleAuth instance to match
      // on an environment variable json file, but not on anything else.
      mockEnvVar(
        'GOOGLE_APPLICATION_CREDENTIALS',
        './test/fixtures/private2.json',
      );

      // Ask for credentials, the first time.
      const result = await auth.getApplicationDefault();
      assert.notStrictEqual(null, result);

      // Capture the returned credential.
      const cachedCredential = result.credential;

      // Make sure our special test bit is not set yet, indicating that
      // this is a new credentials instance.
      // Test verifies invalid parameter tests, which requires cast to any.
      assert.strictEqual(
        undefined,
        (cachedCredential as ReturnType<JSON['parse']>).specialTestBit,
      );

      // Now set the special test bit.
      // Test verifies invalid parameter tests, which requires cast to any.
      (cachedCredential as ReturnType<JSON['parse']>).specialTestBit = 'monkey';

      // Ask for credentials again, from the same auth instance. We expect
      // a cached instance this time.
      const result2 = (await auth.getApplicationDefault()).credential;
      assert.notStrictEqual(null, result2);

      // Make sure the special test bit is set on the credentials we got
      // back, indicating that we got cached credentials. Also make sure
      // the object instance is the same.
      // Test verifies invalid parameter tests, which requires cast to
      // any.
      assert.strictEqual(
        'monkey',
        (result2 as ReturnType<JSON['parse']>).specialTestBit,
      );
      assert.strictEqual(cachedCredential, result2);

      // Now create a second GoogleAuth instance, and ask for
      // credentials. We should get a new credentials instance this time.
      const auth2 = new GoogleAuth();
      const result3 = (await auth2.getApplicationDefault()).credential;
      assert.notStrictEqual(null, result3);

      // Make sure we get a new (non-cached) credential instance back.
      // Test verifies invalid parameter tests, which requires cast to
      // any.
      assert.strictEqual(
        undefined,
        (result3 as ReturnType<JSON['parse']>).specialTestBit,
      );
      assert.notStrictEqual(cachedCredential, result3);
    });

    it('getApplicationDefault should cache the credential when using GCE', async () => {
      const scopes = [nockIsGCE(), createGetProjectIdNock()];

      // Ask for credentials, the first time.
      const result = await auth.getApplicationDefault();
      scopes.forEach(x => x.done());
      assert.notStrictEqual(null, result);

      // Capture the returned credential.
      const cachedCredential = result.credential;
      // Ask for credentials again, from the same auth instance. We expect
      // a cached instance this time.
      const result2 = (await auth.getApplicationDefault()).credential;
      assert.notStrictEqual(null, result2);

      // Make sure it's the same object
      assert.strictEqual(cachedCredential, result2);
    });

    it('getApplicationDefault should use environment variable when it is set', async () => {
      // Set up the creds.
      // * Environment variable is set up to point to private.json
      // * Well-known file is set up to point to private2.json
      // * Running on GCE is set to true.
      mockEnvVar(
        'GOOGLE_APPLICATION_CREDENTIALS',
        './test/fixtures/private2.json',
      );
      mockWindows();
      mockWindowsWellKnownFile();
      nockIsGCE();

      const res = await auth.getApplicationDefault();
      const client = res.credential as JWT;
      assert.strictEqual(private2JSON.private_key, client.key);
      assert.strictEqual(private2JSON.client_email, client.email);
      assert.strictEqual(undefined, client.keyFile);
      assert.strictEqual(undefined, client.subject);
      assert.strictEqual(undefined, client.scope);
    });

    it('should use well-known file when it is available and env const is not set', async () => {
      // Set up the creds.
      // * Environment variable is not set.
      // * Well-known file is set up to point to private2.json
      mockLinuxWellKnownFile();

      const res = await auth.getApplicationDefault();
      const client = res.credential as JWT;
      assert.strictEqual(private2JSON.private_key, client.key);
      assert.strictEqual(private2JSON.client_email, client.email);
      assert.strictEqual(undefined, client.keyFile);
      assert.strictEqual(undefined, client.subject);
      assert.strictEqual(undefined, client.scope);
    });

    it('explicitly set quota project should not be overriden by environment value', async () => {
      mockLinuxWellKnownFile(
        './test/fixtures/config-with-quota/.config/gcloud/application_default_credentials.json',
      );
      mockEnvVar('GOOGLE_CLOUD_QUOTA_PROJECT', 'quota_from_env');
      let result = await auth.getApplicationDefault();
      let client = result.credential as JWT;
      assert.strictEqual('quota_from_env', client.quotaProjectId);

      client.quotaProjectId = 'explicit_quota';
      result = await auth.getApplicationDefault();
      client = result.credential as JWT;
      assert.strictEqual('explicit_quota', client.quotaProjectId);
    });

    it('getApplicationDefault should use quota project id from file if environment variable is empty', async () => {
      mockLinuxWellKnownFile(
        './test/fixtures/config-with-quota/.config/gcloud/application_default_credentials.json',
      );
      mockEnvVar('GOOGLE_CLOUD_QUOTA_PROJECT', '');
      const result = await auth.getApplicationDefault();
      const client = result.credential as JWT;
      assert.strictEqual('my-quota-project', client.quotaProjectId);
    });

    it('getApplicationDefault should use quota project id from file if environment variable is not set', async () => {
      mockLinuxWellKnownFile(
        './test/fixtures/config-with-quota/.config/gcloud/application_default_credentials.json',
      );
      const result = await auth.getApplicationDefault();
      const client = result.credential as JWT;
      assert.strictEqual('my-quota-project', client.quotaProjectId);
    });

    it('getApplicationDefault should use GCE when well-known file and env const are not set', async () => {
      // Set up the creds.
      // * Environment variable is not set.
      // * Well-known file is not set.
      // * Running on GCE is set to true.
      const scopes = [nockIsGCE(), createGetProjectIdNock()];
      const res = await auth.getApplicationDefault();
      scopes.forEach(x => x.done());
      // This indicates that we got a ComputeClient instance back, rather than
      // a JWTClient.
      assert.strictEqual(
        'compute-placeholder',
        (res.credential as OAuth2Client).credentials.refresh_token,
      );
    });

    it('getApplicationDefault should report GCE error when checking for GCE fails', async () => {
      // Set up the creds.
      // * Environment variable is not set.
      // * Well-known file is not set.
      // * Running on GCE is set to true.
      mockWindows();
      const e = new Error('abc');

      sandbox.stub(auth, '_checkIsGCE').rejects(e);
      await assert.rejects(auth.getApplicationDefault(), e);
    });

    it('getApplicationDefault should also get project ID', async () => {
      // Set up the creds.
      // * Environment variable is set up to point to private.json
      // * Well-known file is set up to point to private2.json
      // * Running on GCE is set to true.
      mockEnvVar(
        'GOOGLE_APPLICATION_CREDENTIALS',
        './test/fixtures/private2.json',
      );
      mockEnvVar('GCLOUD_PROJECT', STUB_PROJECT);
      mockWindows();
      mockGCE();
      mockWindowsWellKnownFile();

      const res = await auth.getApplicationDefault();
      const client = res.credential as JWT;
      assert.strictEqual(private2JSON.private_key, client.key);
      assert.strictEqual(private2JSON.client_email, client.email);
      assert.strictEqual(res.projectId, STUB_PROJECT);
      assert.strictEqual(undefined, client.keyFile);
      assert.strictEqual(undefined, client.subject);
      assert.strictEqual(undefined, client.scope);
    });

    it("_checkIsGCE should be equalivalent should use GCP metadata's checks", async () => {
      nockNotGCE();

      const expected = await (gcpMetadata.getGCPResidency() ||
        gcpMetadata.isAvailable());

      assert.strict.notEqual(auth.isGCE, true);
      await auth._checkIsGCE();
      assert.strictEqual(auth.isGCE, expected);
    });

    it('getCredentials should get metadata from the server when running on GCE', async () => {
      const clientEmail = 'test-creds@test-creds.iam.gserviceaccount.com';
      const scopes = [
        nockIsGCE(),
        createGetProjectIdNock(),
        nock(host).get(svcAccountPath).reply(200, clientEmail, HEADERS),
      ];
      await auth._checkIsGCE();
      assert.strictEqual(true, auth.isGCE);
      const body = await auth.getCredentials();
      assert.ok(body);
      assert.strictEqual(body.client_email, clientEmail);
      assert.strictEqual(body.private_key, undefined);
      scopes.forEach(s => s.done());
    });

    it('getCredentials should handle valid environment variable', async () => {
      // Set up a mock to return path to a valid credentials file.
      mockEnvVar(
        'GOOGLE_APPLICATION_CREDENTIALS',
        './test/fixtures/private.json',
      );
      const result =
        await auth._tryGetApplicationCredentialsFromEnvironmentVariable();
      assert(result);
      const jwt = result as JWT;
      const body = await auth.getCredentials();
      assert.notStrictEqual(null, body);
      assert.strictEqual(jwt.email, body.client_email);
      assert.strictEqual(jwt.key, body.private_key);
    });

    it('getCredentials should call getClient to load credentials', async () => {
      // Set up a mock to return path to a valid credentials file.
      mockEnvVar(
        'GOOGLE_APPLICATION_CREDENTIALS',
        './test/fixtures/private.json',
      );

      const spy = sinon.spy(auth, 'getClient');
      const body = await auth.getCredentials();

      const result =
        await auth._tryGetApplicationCredentialsFromEnvironmentVariable();
      if (!(result instanceof JWT)) {
        throw new assert.AssertionError({
          message: 'Credentials are not a JWT object',
        });
      }

      assert.notStrictEqual(null, body);
      assert(spy.calledOnce);
      assert.strictEqual(result.email, body!.client_email);
      assert.strictEqual(result.key, body!.private_key);
    });

    it('getCredentials should handle valid file path', async () => {
      // Set up a mock to return path to a valid credentials file.
      mockWindows();
      auth._checkIsGCE = () => Promise.resolve(true);
      mockWindowsWellKnownFile();
      const result = await auth.getApplicationDefault();
      assert(result);
      const jwt = result.credential as JWT;
      const body = await auth.getCredentials();
      assert.notStrictEqual(null, body);
      assert.strictEqual(jwt.email, body!.client_email);
      assert.strictEqual(jwt.key, body!.private_key);
    });

    it('getCredentials should return error when env const is not set', async () => {
      // Set up a mock to return a null path string
      const client =
        await auth._tryGetApplicationCredentialsFromEnvironmentVariable();
      assert.strictEqual(null, client);
      await assert.rejects(auth.getCredentials());
    });

    it('should use jsonContent if available', async () => {
      const json = createJwtJSON();
      const auth = new GoogleAuth({credentials: json});
      // We know this returned a cached result if a nock scope isn't required
      const body = await auth.getCredentials();
      assert.notStrictEqual(body, null);
      assert.strictEqual(body!.client_email, 'hello@youarecool.com');
    });

    it('should accept keyFilename to get a client', async () => {
      const auth = new GoogleAuth({
        keyFilename: './test/fixtures/private.json',
      });
      const client = (await auth.getClient()) as JWT;
      assert.strictEqual(client.email, 'hello@youarecool.com');
    });

    it('should error when invalid keyFilename passed to getClient', async () => {
      const auth = new GoogleAuth({keyFilename: './funky/fresh.json'});
      await assert.rejects(
        auth.getClient(),
        /ENOENT: no such file or directory/,
      );
    });

    it('should accept credentials to get a client', async () => {
      const auth = new GoogleAuth({credentials: privateJSON});
      const client = (await auth.getClient()) as JWT;
      assert.strictEqual(client.email, 'hello@youarecool.com');
    });

    it('should prefer credentials over keyFilename', async () => {
      const credentials: CredentialBody = Object.assign({}, privateJSON, {
        client_email: 'hello@butiamcooler.com',
      });
      const auth = new GoogleAuth({
        credentials,
        keyFilename: './test/fixtures/private.json',
      });
      const client = (await auth.getClient()) as JWT;
      assert.strictEqual(client.email, credentials.client_email);
    });

    it('should allow passing scopes to get a client', async () => {
      const scopes = ['http://examples.com/is/a/scope'];
      const keyFilename = './test/fixtures/private.json';
      const auth = new GoogleAuth({scopes, keyFilename});
      const client = (await auth.getClient()) as JWT;
      assert.strictEqual(client.scopes, scopes);
    });

    it('should allow passing a scope to get a client', async () => {
      const scopes = 'http://examples.com/is/a/scope';
      const keyFilename = './test/fixtures/private.json';
      const auth = new GoogleAuth({scopes, keyFilename});
      const client = (await auth.getClient()) as JWT;
      assert.strictEqual(client.scopes, scopes);
    });

    it('should allow passing a scope to get a Compute client', async () => {
      const scopes = ['http://examples.com/is/a/scope'];
      const nockScopes = [nockIsGCE(), createGetProjectIdNock()];
      const auth = new GoogleAuth({scopes});
      const client = (await auth.getClient()) as Compute;
      assert.strictEqual(client.scopes, scopes);
      nockScopes.forEach(x => x.done());
    });

    it('should get an access token', async () => {
      const {auth, scopes} = mockGCE();
      scopes.push(createGetProjectIdNock());
      const token = await auth.getAccessToken();
      scopes.forEach(s => s.done());
      assert.strictEqual(token, 'abc123');
    });

    it('should get request headers', async () => {
      const {auth, scopes} = mockGCE();
      scopes.push(createGetProjectIdNock());
      const headers = await auth.getRequestHeaders();
      scopes.forEach(s => s.done());
      assert.deepStrictEqual(
        headers,
        new Headers({authorization: 'Bearer abc123'}),
      );
    });

    it('should authorize the request', async () => {
      const {auth, scopes} = mockGCE();
      scopes.push(createGetProjectIdNock());
      const opts = await auth.authorizeRequest({url: 'http://example.com'});
      scopes.forEach(s => s.done());
      assert.deepStrictEqual(
        opts.headers,
        new Headers({authorization: 'Bearer abc123'}),
      );
    });

    it('should get the current environment if GCE', async () => {
      envDetect.clear();
      const {auth} = mockGCE();
      const env = await auth.getEnv();
      assert.strictEqual(env, envDetect.GCPEnv.COMPUTE_ENGINE);
    });

    it('should get the current environment if GKE', async () => {
      envDetect.clear();
      const {auth} = mockGCE();
      const scope = nock(host)
        .get(`${instancePath}/attributes/cluster-name`)
        .reply(200, {}, HEADERS);
      const env = await auth.getEnv();
      assert.strictEqual(env, envDetect.GCPEnv.KUBERNETES_ENGINE);
      scope.done();
    });

    it('should cache prior call to getEnv(), when GCE', async () => {
      envDetect.clear();
      const {auth} = mockGCE();
      auth.getEnv().catch(console.error);
      const env = await auth.getEnv();
      assert.strictEqual(env, envDetect.GCPEnv.COMPUTE_ENGINE);
    });

    it('should cache prior call to getEnv(), when GKE', async () => {
      envDetect.clear();
      const {auth} = mockGCE();
      const scope = nock(host)
        .get(`${instancePath}/attributes/cluster-name`)
        .reply(200, {}, HEADERS);
      auth.getEnv().catch(console.error);
      const env = await auth.getEnv();
      assert.strictEqual(env, envDetect.GCPEnv.KUBERNETES_ENGINE);
      scope.done();
    });

    it('should get the current environment if GCF 8 and below', async () => {
      envDetect.clear();
      mockEnvVar('FUNCTION_NAME', 'DOGGY');
      const env = await auth.getEnv();
      assert.strictEqual(env, envDetect.GCPEnv.CLOUD_FUNCTIONS);
    });

    it('should get the current environment if GCF 10 and up', async () => {
      envDetect.clear();
      mockEnvVar('FUNCTION_TARGET', 'KITTY');
      const env = await auth.getEnv();
      assert.strictEqual(env, envDetect.GCPEnv.CLOUD_FUNCTIONS);
    });

    it('should get the current environment if GAE', async () => {
      envDetect.clear();
      mockEnvVar('GAE_SERVICE', 'KITTY');
      const env = await auth.getEnv();
      assert.strictEqual(env, envDetect.GCPEnv.APP_ENGINE);
    });

    it('should get the current environment if Cloud Run', async () => {
      envDetect.clear();
      mockEnvVar('K_CONFIGURATION', 'KITTY');
      const {auth} = mockGCE();
      const env = await auth.getEnv();
      assert.strictEqual(env, envDetect.GCPEnv.CLOUD_RUN);
    });

    it('should get the current environment if Cloud Run Jobs', async () => {
      envDetect.clear();
      mockEnvVar('CLOUD_RUN_JOB', 'KITTY');
      const {auth} = mockGCE();
      const env = await auth.getEnv();
      assert.strictEqual(env, envDetect.GCPEnv.CLOUD_RUN_JOBS);
    });

    it('should make the request via `#fetch`', async () => {
      const url = 'http://example.com';
      const {auth, scopes} = mockGCE();
      scopes.push(createGetProjectIdNock());
      const data = {breakfast: 'coffee'};
      scopes.push(nock(url).get('/').reply(200, data));
      const res = await auth.fetch(url);
      scopes.forEach(s => s.done());
      assert.deepStrictEqual(res.data, data);
    });

    it('should make the request via `#request`', async () => {
      const url = 'http://example.com';
      const {auth, scopes} = mockGCE();
      scopes.push(createGetProjectIdNock());
      const data = {breakfast: 'coffee'};
      scopes.push(nock(url).get('/').reply(200, data));
      const res = await auth.request({url});
      scopes.forEach(s => s.done());
      assert.deepStrictEqual(res.data, data);
    });

    it('sign should use the private key for JWT clients', async () => {
      const data = 'abc123';
      const auth = new GoogleAuth({
        credentials: {
          client_email: 'google@auth.library',
          private_key: privateKey,
        },
        universeDomain: DEFAULT_UNIVERSE,
      });
      const value = await auth.sign(data);
      const sign = crypto.createSign('RSA-SHA256');
      sign.update(data);
      const computed = sign.sign(privateKey, 'base64');
      assert.strictEqual(value, computed);
    });

    it('sign should hit the IAM endpoint if no projectId nor private_key is available', async () => {
      const {auth, scopes} = mockGCE();

      sinon
        .stub(
          auth as unknown as {getProjectIdAsync: () => Promise<string | null>},
          'getProjectIdAsync',
        )
        .resolves();

      const universe = await auth.getUniverseDomain();

      const email = 'google@auth.library';
      const iamUri = `https://iamcredentials.${universe}`;
      const iamPath = `/v1/projects/-/serviceAccounts/${email}:signBlob`;
      const signedBlob = 'erutangis';
      const data = 'abc123';
      scopes.push(
        nock(iamUri).post(iamPath).reply(200, {signedBlob}),
        nock(host).get(svcAccountPath).reply(200, email, HEADERS),
      );
      const value = await auth.sign(data);
      scopes.forEach(x => x.done());
      assert.strictEqual(value, signedBlob);
    });

    it('should pass options to the JWT constructor via constructor', async () => {
      const apiKey = 'my-api-key';
      const subject = 'science!';
      const auth = new GoogleAuth({
        keyFilename: './test/fixtures/private.json',
        clientOptions: {apiKey, subject},
      });
      const client = (await auth.getClient()) as JWT;
      assert.strictEqual(client.apiKey, apiKey);
      assert.strictEqual(client.subject, subject);
    });

    it('should throw if getProjectId cannot find a projectId', async () => {
      sinon
        .stub(auth as ReturnType<JSON['parse']>, 'getDefaultServiceProjectId')
        .resolves();
      await assert.rejects(
        auth.getProjectId(),
        /Unable to detect a Project Id in the current environment/,
      );
    });

    it('getRequestHeaders populates x-goog-user-project with quota_project if present', async () => {
      const tokenReq = mockApplicationDefaultCredentials(
        './test/fixtures/config-with-quota',
      );
      const auth = new GoogleAuth();
      const headers = await auth.getRequestHeaders();
      assert.strictEqual(
        headers.get('x-goog-user-project'),
        'my-quota-project',
      );
      tokenReq.done();
    });

    it('getRequestHeaders does not populate x-goog-user-project if quota_project is not present', async () => {
      const tokenReq = mockApplicationDefaultCredentials(
        './test/fixtures/config-no-quota',
      );
      const auth = new GoogleAuth();
      const headers = await auth.getRequestHeaders();
      assert.strictEqual(headers.get('x-goog-user-project'), null);
      tokenReq.done();
    });

    it('getRequestHeaders populates x-goog-user-project when called on returned client', async () => {
      const tokenReq = mockApplicationDefaultCredentials(
        './test/fixtures/config-with-quota',
      );
      const auth = new GoogleAuth();
      const client = await auth.getClient();
      assert(client instanceof UserRefreshClient);
      const headers = await client.getRequestHeaders();
      assert.strictEqual(
        headers.get('x-goog-user-project'),
        'my-quota-project',
      );
      tokenReq.done();
    });

    it('populates x-goog-user-project when request is made', async () => {
      const tokenReq = mockApplicationDefaultCredentials(
        './test/fixtures/config-with-quota',
      );
      const auth = new GoogleAuth();
      const client = await auth.getClient();
      assert(client instanceof UserRefreshClient);
      const apiReq = nock(BASE_URL)
        .post(ENDPOINT)
        .reply(function () {
          assert.strictEqual(
            this.req.headers['x-goog-user-project'],
            'my-quota-project',
          );
          return [200, RESPONSE_BODY];
        });
      const res = await client.request({
        url: BASE_URL + ENDPOINT,
        method: 'POST',
        data: {test: true},
      });
      assert.strictEqual(RESPONSE_BODY, res.data);
      tokenReq.done();
      apiReq.done();
    });

    it('should return a Compute client for getIdTokenClient', async () => {
      const nockScopes = [nockIsGCE(), createGetProjectIdNock()];
      const auth = new GoogleAuth();
      const client = await auth.getIdTokenClient('a-target-audience');
      assert(client instanceof IdTokenClient);
      assert(client.idTokenProvider instanceof Compute);
      nockScopes.forEach(s => s.done());
    });

    it('should return a JWT client for getIdTokenClient', async () => {
      // Set up a mock to return path to a valid credentials file.
      mockEnvVar(
        'GOOGLE_APPLICATION_CREDENTIALS',
        './test/fixtures/private.json',
      );

      const auth = new GoogleAuth();
      const client = await auth.getIdTokenClient('a-target-audience');
      assert(client instanceof IdTokenClient);
      assert(client.idTokenProvider instanceof JWT);
    });

    it('should return a UserRefreshClient client for getIdTokenClient', async () => {
      // Set up a mock to return path to a valid credentials file.
      mockEnvVar(
        'GOOGLE_APPLICATION_CREDENTIALS',
        './test/fixtures/refresh.json',
      );
      mockEnvVar('GOOGLE_CLOUD_PROJECT', 'some-project-id');

      const client = await auth.getIdTokenClient('a-target-audience');
      assert(client instanceof IdTokenClient);
      assert(client.idTokenProvider instanceof UserRefreshClient);
    });

    it('should properly use `UserRefreshClient` client for `getIdTokenClient`', async () => {
      // Set up a mock to return path to a valid credentials file.
      mockEnvVar(
        'GOOGLE_APPLICATION_CREDENTIALS',
        './test/fixtures/refresh.json',
      );
      mockEnvVar('GOOGLE_CLOUD_PROJECT', 'some-project-id');

      // Assert `UserRefreshClient`
      const baseClient = await auth.getClient();
      assert(baseClient instanceof UserRefreshClient);

      // Setup variables
      const idTokenPayload = Buffer.from(JSON.stringify({exp: 100})).toString(
        'base64',
      );
      const testIdToken = `TEST.${idTokenPayload}.TOKEN`;
      const targetAudience = 'a-target-audience';
      const tokenEndpoint = new URL(baseClient.endpoints.oauth2TokenUrl);
      const expectedTokenRequestBody = stringify({
        client_id: baseClient._clientId,
        client_secret: baseClient._clientSecret,
        grant_type: 'refresh_token',
        refresh_token: baseClient._refreshToken,
        target_audience: targetAudience,
      });
      const url = new URL('https://my-protected-endpoint.a.app');
      const expectedRes = {hello: true};

      // Setup mock endpoints
      nock(tokenEndpoint.origin)
        .post(tokenEndpoint.pathname, expectedTokenRequestBody)
        .reply(200, {id_token: testIdToken});
      nock(url.origin, {
        reqheaders: {
          authorization: `Bearer ${testIdToken}`,
        },
      })
        .get(url.pathname)
        .reply(200, expectedRes);

      // Make assertions
      const client = await auth.getIdTokenClient(targetAudience);
      assert(client instanceof IdTokenClient);
      assert(client.idTokenProvider instanceof UserRefreshClient);

      const res = await client.request({url});
      assert.deepStrictEqual(res.data, expectedRes);
    });

    it('should call getClient for getIdTokenClient', async () => {
      // Set up a mock to return path to a valid credentials file.
      mockEnvVar(
        'GOOGLE_APPLICATION_CREDENTIALS',
        './test/fixtures/private.json',
      );

      const spy = sinon.spy(auth, 'getClient');
      const client = await auth.getIdTokenClient('a-target-audience');
      assert(client instanceof IdTokenClient);
      assert(spy.calledOnce);
    });

    describe('getUniverseDomain', () => {
      it('should prefer `universeDomain` > metadata service when available', async () => {
        const universeDomain = 'my.universe.com';
        const auth = new GoogleAuth({universeDomain});

        assert.equal(await auth.getUniverseDomain(), universeDomain);
      });

      it('should prefer `clientOptions` > metadata service when available', async () => {
        const universeDomain = 'my.universe.com';
        const auth = new GoogleAuth({clientOptions: {universeDomain}});

        assert.equal(await auth.getUniverseDomain(), universeDomain);
      });

      it('should get the universe from ADC', async () => {
        mockEnvVar(
          'GOOGLE_APPLICATION_CREDENTIALS',
          './test/fixtures/private2.json',
        );
        const {universe_domain} = JSON.parse(
          fs.readFileSync('./test/fixtures/private2.json', 'utf-8'),
        );

        assert(universe_domain);
        assert.notEqual(universe_domain, DEFAULT_UNIVERSE);
        assert.equal(await auth.getUniverseDomain(), universe_domain);
      });

      it('should return DEFAULT_UNIVERSE when no ADC credentials are found', async () => {
        sandbox
          .stub(auth, 'getClient')
          .rejects(new Error(GoogleAuthExceptionMessages.NO_ADC_FOUND));

        assert.strictEqual(await auth.getUniverseDomain(), DEFAULT_UNIVERSE);
      });

      it('should propagate non-NO_ADC_FOUND errors instead of defaulting to googleapis.com', async () => {
        const failure = new Error('Credential preparation failed');
        sandbox.stub(auth, 'getClient').rejects(failure);

        await assert.rejects(auth.getUniverseDomain(), err => err === failure);
      });

      it('should roll back cachedCredential and fail closed when external account project lookup fails', async () => {
        const tmpDir = fs.mkdtempSync(
          path.join(os.tmpdir(), 'external-account-rollback-'),
        );
        const tmpFile = path.join(tmpDir, 'external-account.json');
        const customUniverse = 'example.com';
        fs.writeFileSync(
          tmpFile,
          JSON.stringify({
            type: EXTERNAL_ACCOUNT_TYPE,
            audience:
              '//iam.googleapis.com/projects/123456/locations/global/workloadIdentityPools/pool/providers/provider',
            subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
            token_url: `https://sts.${customUniverse}/v1/token`,
            universe_domain: customUniverse,
            credential_source: {
              file: tmpFile,
            },
          }),
        );

        try {
          mockEnvVar('GOOGLE_APPLICATION_CREDENTIALS', tmpFile);
          mockEnvVar('PATH', '');
          sandbox.stub(gcpMetadata, 'project').rejects(new Error('not GCE'));
          const crmError = new Error('CRM 403 Forbidden');
          let rejectInFlight!: (err: Error) => void;
          let markStarted!: () => void;
          const started = new Promise<void>(resolve => {
            markStarted = resolve;
          });
          sandbox
            .stub(BaseExternalAccountClient.prototype, 'getProjectId')
            .onFirstCall()
            .callsFake(() => {
              markStarted();
              return new Promise<string>((_resolve, reject) => {
                rejectInFlight = reject;
              });
            })
            .onSecondCall()
            .rejects(crmError)
            .onThirdCall()
            .resolves('recovered-project');

          const inFlightUniverse = auth.getUniverseDomain();
          await started;
          assert.strictEqual(auth.cachedCredential, null);
          const concurrentClient = auth.getClient();
          rejectInFlight(crmError);

          await assert.rejects(inFlightUniverse, err => err === crmError);
          await assert.rejects(concurrentClient, err => err === crmError);
          assert.strictEqual(auth.cachedCredential, null);
          const jsonAfterFailure = auth.jsonContent;
          assert.strictEqual(jsonAfterFailure, null);
          await assert.rejects(auth.getClient(), err => err === crmError);
          assert.strictEqual(await auth.getUniverseDomain(), customUniverse);
          assert.ok(auth.jsonContent && 'universe_domain' in auth.jsonContent);
          assert.strictEqual(auth.jsonContent.universe_domain, customUniverse);
        } finally {
          fs.rmSync(tmpDir, {recursive: true, force: true});
        }
      });

      it('should not poison cachedCredential or jsonContent when getProjectId precedes getClient on external account failure', async () => {
        const tmpDir = fs.mkdtempSync(
          path.join(os.tmpdir(), 'external-account-projectid-first-'),
        );
        const tmpFile = path.join(tmpDir, 'external-account.json');
        const customUniverse = 'example.com';
        fs.writeFileSync(
          tmpFile,
          JSON.stringify({
            type: EXTERNAL_ACCOUNT_TYPE,
            audience:
              '//iam.googleapis.com/projects/123456/locations/global/workloadIdentityPools/pool/providers/provider',
            subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
            token_url: `https://sts.${customUniverse}/v1/token`,
            universe_domain: customUniverse,
            credential_source: {
              file: tmpFile,
            },
          }),
        );

        try {
          mockEnvVar('GOOGLE_APPLICATION_CREDENTIALS', tmpFile);
          mockEnvVar('GOOGLE_CLOUD_QUOTA_PROJECT', 'quota-proj');
          mockEnvVar('PATH', '');
          sandbox.stub(gcpMetadata, 'project').rejects(new Error('not GCE'));
          const crmError = new Error('CRM 403 Forbidden');
          const observedUniverses: string[] = [];
          sandbox
            .stub(BaseExternalAccountClient.prototype, 'getProjectId')
            .onFirstCall()
            .callsFake(async function (this: BaseExternalAccountClient) {
              observedUniverses.push(this.universeDomain);
              throw crmError;
            })
            .onSecondCall()
            .callsFake(async function (this: BaseExternalAccountClient) {
              observedUniverses.push(this.universeDomain);
              return 'recovered-project';
            });

          const overrideUniverse = 'override.example.com';
          const authWithOverride = new GoogleAuth({
            universeDomain: overrideUniverse,
          });

          await assert.rejects(
            authWithOverride.getProjectId(),
            err => err === crmError,
          );
          assert.deepStrictEqual(observedUniverses, [overrideUniverse]);
          assert.strictEqual(authWithOverride.cachedCredential, null);
          assert.strictEqual(authWithOverride.jsonContent, null);

          const client = await authWithOverride.getClient();
          assert.strictEqual(client.universeDomain, overrideUniverse);
          assert.strictEqual(client.quotaProjectId, 'quota-proj');
        } finally {
          fs.rmSync(tmpDir, {recursive: true, force: true});
        }
      });
    });

    function mockApplicationDefaultCredentials(path: string) {
      // Fake a home directory in our fixtures path.
      mockEnvVar('GCLOUD_PROJECT', 'my-fake-project');
      mockEnvVar('HOME', path);
      mockEnvVar('APPDATA', `${path}/.config`);
      // The first time auth.getClient() is called /token endpoint is used to
      // fetch a JWT.
      return nock('https://oauth2.googleapis.com')
        .post('/token')
        .reply(200, {});
    }
    describe('for impersonated types', () => {
      describe('source clients', () => {
        it('should support a variety of source clients', async () => {
          const serviceAccountImpersonationURLBase =
            'https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/test@test-project.iam.gserviceaccount.com:generateToken';
          const samples: {
            creds: {
              type: typeof IMPERSONATED_ACCOUNT_TYPE;
              service_account_impersonation_url: string;
              source_credentials: {};
            };
            expectedSource: typeof AuthClient;
          }[] = [
            // USER_TO_SERVICE_ACCOUNT_JSON
            {
              creds: {
                type: IMPERSONATED_ACCOUNT_TYPE,
                service_account_impersonation_url: new URL(
                  './test@test-project.iam.gserviceaccount.com:generateAccessToken',
                  serviceAccountImpersonationURLBase,
                ).toString(),
                source_credentials: {
                  client_id: 'client',
                  client_secret: 'secret',
                  refresh_token: 'refreshToken',
                  type: USER_REFRESH_ACCOUNT_TYPE,
                },
              },
              expectedSource: UserRefreshClient,
            },
            // SERVICE_ACCOUNT_TO_SERVICE_ACCOUNT_JSON
            {
              creds: {
                type: IMPERSONATED_ACCOUNT_TYPE,
                service_account_impersonation_url: new URL(
                  './test@test-project.iam.gserviceaccount.com:generateIdToken',
                  serviceAccountImpersonationURLBase,
                ).toString(),
                source_credentials: {
                  type: 'service_account',
                  client_email: 'google@auth.library',
                  private_key: privateKey,
                },
              },
              expectedSource: JWT,
            },
            // EXTERNAL_ACCOUNT_TO_SERVICE_ACCOUNT_JSON
            {
              creds: {
                type: IMPERSONATED_ACCOUNT_TYPE,
                service_account_impersonation_url: new URL(
                  './test@test-project.iam.gserviceaccount.com:generateIdToken',
                  serviceAccountImpersonationURLBase,
                ).toString(),
                source_credentials: {
                  type: EXTERNAL_ACCOUNT_TYPE,
                  audience: 'audience',
                  subject_token_type: 'access_token',
                  token_url: 'https://sts.googleapis.com/v1/token',
                  credential_source: {url: 'https://example.com/token'},
                },
              },
              expectedSource: IdentityPoolClient,
            },
          ];

          const auth = new GoogleAuth();
          for (const {creds, expectedSource} of samples) {
            const client = auth.fromJSON(creds);

            assert(client instanceof Impersonated);

            // This is a private prop - we will refactor/remove in the future
            assert(
              (client as unknown as {sourceClient: {}}).sourceClient instanceof
                expectedSource,
            );
          }
        });
      });

      describe('for impersonated credentials signing', () => {
        const now = new Date().getTime();
        const saSuccessResponse = {
          accessToken: 'SA_ACCESS_TOKEN',
          expireTime: new Date(now + 3600 * 1000).toISOString(),
        };

        it('should use IAMCredentials signBlob endpoint when impersonation is used', async () => {
          // Set up a mock to return path to a valid credentials file.
          mockEnvVar(
            'GOOGLE_APPLICATION_CREDENTIALS',
            './test/fixtures/impersonated_application_default_credentials.json',
          );

          // Set up a mock to explicity return the Project ID, as needed for impersonated ADC
          mockEnvVar('GCLOUD_PROJECT', STUB_PROJECT);

          const auth = new GoogleAuth({
            universeDomain: DEFAULT_UNIVERSE,
          });
          const client = await auth.getClient();

          const email = 'target@project.iam.gserviceaccount.com';
          const iamUri = 'https://iamcredentials.googleapis.com';
          const iamPath = `/v1/projects/-/serviceAccounts/${email}:signBlob`;
          const signedBlob = 'erutangis';
          const keyId = '12345';
          const data = 'abc123';
          const scopes = [
            nock('https://oauth2.googleapis.com').post('/token').reply(200, {
              access_token: saSuccessResponse.accessToken,
            }),
            nock(iamUri)
              .post(
                iamPath,
                {
                  delegates: [],
                  payload: Buffer.from(data, 'utf-8').toString('base64'),
                },
                {
                  reqheaders: {
                    authorization: `Bearer ${saSuccessResponse.accessToken}`,
                    'content-type': 'application/json',
                  },
                },
              )
              .reply(200, {keyId: keyId, signedBlob: signedBlob}),
          ];

          const signed = await auth.sign(data);

          scopes.forEach(x => x.done());
          assert(client instanceof Impersonated);
          assert.strictEqual(signed, signedBlob);
        });
      });
    });

    describe('for external_account types', () => {
      let fromJsonSpy: sinon.SinonSpy<
        [ExternalAccountClientOptions],
        BaseExternalAccountClient | null
      >;
      const stsSuccessfulResponse = {
        access_token: 'ACCESS_TOKEN',
        issued_token_type: 'urn:ietf:params:oauth:token-type:access_token',
        token_type: 'Bearer',
        expires_in: 3600,
        scope: 'scope1 scope2',
      };
      const now = new Date().getTime();
      const saSuccessResponse = {
        accessToken: 'SA_ACCESS_TOKEN',
        expireTime: new Date(now + 3600 * 1000).toISOString(),
      };
      const fileSubjectToken = fs.readFileSync(
        externalAccountJSON.credential_source.file,
        'utf-8',
      );
      // Project number should match the project number in externalAccountJSON.
      const projectNumber = '123456';
      const projectId = 'my-proj-id';
      const projectInfoResponse = {
        projectNumber,
        projectId,
        lifecycleState: 'ACTIVE',
        name: 'project-name',
        createTime: '2018-11-06T04:42:54.109Z',
        parent: {
          type: 'folder',
          id: '12345678901',
        },
      };
      const refreshOptions = {
        eagerRefreshThresholdMillis: 5000,
        forceRefreshOnFailure: true,
      };
      const defaultScopes = ['http://examples.com/is/a/default/scope'];
      const userScopes = ['http://examples.com/is/a/scope'];

      /**
       * @return A copy of the external account JSON auth object for testing.
       */
      function createExternalAccountJSON() {
        const credentialSourceCopy = Object.assign(
          {},
          externalAccountJSON.credential_source,
        );
        const jsonCopy = Object.assign({}, externalAccountJSON);
        jsonCopy.credential_source = credentialSourceCopy;
        return jsonCopy;
      }

      /**
       * Creates mock HTTP handlers for retrieving access tokens and
       * optional ones for retrieving the project ID via cloud resource
       * manager.
       * @param mockProjectIdRetrieval Whether to mock project ID retrieval.
       * @param expectedScopes The list of expected scopes.
       * @param mockServiceAccountImpersonation Whether to mock IAMCredentials
       *   GenerateAccessToken.
       * @return The list of nock.Scope corresponding to the mocked HTTP
       *   requests.
       */
      function mockGetAccessTokenAndProjectId(
        mockProjectIdRetrieval = true,
        expectedScopes = ['https://www.googleapis.com/auth/cloud-platform'],
        mockServiceAccountImpersonation = false,
      ): nock.Scope[] {
        const stsScopes = mockServiceAccountImpersonation
          ? 'https://www.googleapis.com/auth/cloud-platform'
          : expectedScopes.join(' ');
        const scopes = [
          mockStsTokenExchange([
            {
              statusCode: 200,
              response: stsSuccessfulResponse,
              request: {
                grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
                audience: externalAccountJSON.audience,
                scope: stsScopes,
                requested_token_type:
                  'urn:ietf:params:oauth:token-type:access_token',
                subject_token: fileSubjectToken,
                subject_token_type: externalAccountJSON.subject_token_type,
              },
            },
          ]),
        ];
        if (mockServiceAccountImpersonation) {
          scopes.push(
            mockGenerateAccessToken({
              statusCode: 200,
              response: saSuccessResponse,
              token: stsSuccessfulResponse.access_token,
              scopes: expectedScopes,
            }),
          );
        }

        if (mockProjectIdRetrieval) {
          scopes.push(
            mockCloudResourceManager(
              projectNumber,
              stsSuccessfulResponse.access_token,
              200,
              projectInfoResponse,
            ),
          );
        }

        return scopes;
      }

      /**
       * Asserts that the provided client was initialized with the expected
       * JSON object and RefreshOptions.
       * @param actualClient The actual client to assert.
       * @param json The expected JSON object that the client should be
       *   initialized with.
       */
      function assertExternalAccountClientInitialized(
        actualClient: AuthClient,
        json: ExternalAccountClientOptions,
      ) {
        // Confirm expected client is initialized.
        assert(fromJsonSpy.calledOnceWithExactly(json));
        assert(fromJsonSpy.returned(actualClient as BaseExternalAccountClient));
      }

      beforeEach(() => {
        // Listen to external account initializations.
        // This is useful to confirm that a GoogleAuth returned client is
        // an external account initialized with the expected parameters.
        fromJsonSpy = sinon.spy(ExternalAccountClient, 'fromJSON');
      });

      afterEach(() => {
        fromJsonSpy.restore();
      });

      describe('fromJSON()', () => {
        it('should create the expected BaseExternalAccountClient', () => {
          const json = createExternalAccountJSON();
          const result = auth.fromJSON(json);

          assertExternalAccountClientInitialized(result, json);
        });

        it('should honor defaultScopes when no user scopes are available', () => {
          const json = createExternalAccountJSON();
          auth.defaultScopes = defaultScopes;
          const result = auth.fromJSON(json);

          assertExternalAccountClientInitialized(result, json);
          assert.strictEqual(
            (result as BaseExternalAccountClient).scopes,
            defaultScopes,
          );
        });

        it('should prefer user scopes over defaultScopes', () => {
          const json = createExternalAccountJSON();
          const auth = new GoogleAuth({scopes: userScopes});
          auth.defaultScopes = defaultScopes;
          const result = auth.fromJSON(json);

          assertExternalAccountClientInitialized(result, json);
          assert.strictEqual(
            (result as BaseExternalAccountClient).scopes,
            userScopes,
          );
        });

        it('should create client with custom RefreshOptions', () => {
          const json = createExternalAccountJSON();
          const result = auth.fromJSON(json, refreshOptions);

          assertExternalAccountClientInitialized(result, {
            ...json,
            ...refreshOptions,
          });
        });

        it('should throw on invalid json', () => {
          const invalidJson = createExternalAccountJSON();
          delete invalidJson.credential_source;
          const auth = new GoogleAuth();

          assert.throws(() => {
            auth.fromJSON(invalidJson);
          });
        });
      });

      describe('fromStream()', () => {
        it('should read the stream and create a client', async () => {
          const stream = fs.createReadStream(
            './test/fixtures/external-account-cred.json',
          );
          const actualClient = await auth.fromStream(stream);

          assertExternalAccountClientInitialized(
            actualClient,
            createExternalAccountJSON(),
          );
        });

        it('should include provided RefreshOptions in client', async () => {
          const stream = fs.createReadStream(
            './test/fixtures/external-account-cred.json',
          );
          const auth = new GoogleAuth();
          const result = await auth.fromStream(stream, refreshOptions);

          assertExternalAccountClientInitialized(result, {
            ...createExternalAccountJSON(),
            ...refreshOptions,
          });
        });
      });

      describe('getApplicationDefault()', () => {
        it('should use environment variable when it is set', async () => {
          const scopes = mockGetAccessTokenAndProjectId();
          // Environment variable is set up to point to
          // external-account-cred.json
          mockEnvVar(
            'GOOGLE_APPLICATION_CREDENTIALS',
            './test/fixtures/external-account-cred.json',
          );

          const res = await auth.getApplicationDefault();
          const client = res.credential;

          assertExternalAccountClientInitialized(
            client,
            createExternalAccountJSON(),
          );
          // Project ID should also be set.
          assert.deepEqual(client.projectId, projectId);
          scopes.forEach(s => s.done());
        });

        it('should use defaultScopes for environment variable ADC', async () => {
          const scopes = mockGetAccessTokenAndProjectId(true, defaultScopes);
          // Environment variable is set up to point to
          // external-account-cred.json
          mockEnvVar(
            'GOOGLE_APPLICATION_CREDENTIALS',
            './test/fixtures/external-account-cred.json',
          );

          const auth = new GoogleAuth();
          auth.defaultScopes = defaultScopes;
          const res = await auth.getApplicationDefault();
          const client = res.credential;

          assertExternalAccountClientInitialized(
            client,
            createExternalAccountJSON(),
          );
          assert.strictEqual(
            (client as BaseExternalAccountClient).scopes,
            defaultScopes,
          );
          scopes.forEach(s => s.done());
        });

        it('should prefer user scopes over defaultScopes for environment variable ADC', async () => {
          const scopes = mockGetAccessTokenAndProjectId(true, userScopes);
          // Environment variable is set up to point to
          // external-account-cred.json
          mockEnvVar(
            'GOOGLE_APPLICATION_CREDENTIALS',
            './test/fixtures/external-account-cred.json',
          );

          const auth = new GoogleAuth({scopes: userScopes});
          auth.defaultScopes = defaultScopes;
          const res = await auth.getApplicationDefault();
          const client = res.credential;

          assertExternalAccountClientInitialized(
            client,
            createExternalAccountJSON(),
          );
          assert.strictEqual(
            (client as BaseExternalAccountClient).scopes,
            userScopes,
          );
          scopes.forEach(s => s.done());
        });

        it('should use well-known file when it is available and env const is not set', async () => {
          // Set up the creds.
          // * Environment variable is not set.
          // * Well-known file is set up to point to external-account-cred.json
          mockLinuxWellKnownFile('./test/fixtures/external-account-cred.json');
          const scopes = mockGetAccessTokenAndProjectId();

          const res = await auth.getApplicationDefault();
          const client = res.credential;

          assertExternalAccountClientInitialized(
            client,
            createExternalAccountJSON(),
          );
          assert.deepEqual(client.projectId, projectId);
          scopes.forEach(s => s.done());
        });

        it('should use defaultScopes for well-known file ADC', async () => {
          // Set up the creds.
          // * Environment variable is not set.
          // * Well-known file is set up to point to external-account-cred.json
          mockLinuxWellKnownFile('./test/fixtures/external-account-cred.json');
          const scopes = mockGetAccessTokenAndProjectId(true, defaultScopes);

          const auth = new GoogleAuth();
          auth.defaultScopes = defaultScopes;
          const res = await auth.getApplicationDefault();
          const client = res.credential;

          assertExternalAccountClientInitialized(
            client,
            createExternalAccountJSON(),
          );
          assert.strictEqual(
            (client as BaseExternalAccountClient).scopes,
            defaultScopes,
          );
          scopes.forEach(s => s.done());
        });

        it('should prefer user scopes over defaultScopes for well-known file ADC', async () => {
          // Set up the creds.
          // * Environment variable is not set.
          // * Well-known file is set up to point to external-account-cred.json
          mockLinuxWellKnownFile('./test/fixtures/external-account-cred.json');
          const scopes = mockGetAccessTokenAndProjectId(true, userScopes);

          const auth = new GoogleAuth({scopes: userScopes});
          auth.defaultScopes = defaultScopes;
          const res = await auth.getApplicationDefault();
          const client = res.credential;

          assertExternalAccountClientInitialized(
            client,
            createExternalAccountJSON(),
          );
          assert.strictEqual(
            (client as BaseExternalAccountClient).scopes,
            userScopes,
          );
          scopes.forEach(s => s.done());
        });

        it('should return `null` for `projectId` when on cannot be found', async () => {
          // Environment variable is set up to point to external-account-cred.json
          mockEnvVar(
            'GOOGLE_APPLICATION_CREDENTIALS',
            './test/fixtures/external-account-cred.json',
          );

          const auth = new GoogleAuth();

          sandbox
            .stub(
              auth as {} as {
                getProjectIdAsync: Promise<string | null>;
              },
              'getProjectIdAsync',
            )
            .resolves(null);

          const res = await auth.getApplicationDefault();

          assert.equal(res.projectId, null);
        });
      });

      describe('getApplicationCredentialsFromFilePath()', () => {
        it('should correctly read the file and create a valid client', async () => {
          const actualClient =
            await auth._getApplicationCredentialsFromFilePath(
              './test/fixtures/external-account-cred.json',
            );

          assertExternalAccountClientInitialized(
            actualClient,
            createExternalAccountJSON(),
          );
        });

        it('should include provided RefreshOptions in client', async () => {
          const result = await auth._getApplicationCredentialsFromFilePath(
            './test/fixtures/external-account-cred.json',
            refreshOptions,
          );

          assertExternalAccountClientInitialized(result, {
            ...createExternalAccountJSON(),
            ...refreshOptions,
          });
        });
      });

      describe('getProjectId()', () => {
        it('should get projectId from cloud resource manager', async () => {
          const scopes = mockGetAccessTokenAndProjectId();
          const keyFilename = './test/fixtures/external-account-cred.json';
          const auth = new GoogleAuth({keyFilename});
          const actualProjectId = await auth.getProjectId();

          assert.deepEqual(actualProjectId, projectId);
          scopes.forEach(s => s.done());
        });

        it('should prioritize explicitly provided projectId', async () => {
          const explicitProjectId = 'my-explictly-specified-project-id';
          const auth = new GoogleAuth({
            credentials: createExternalAccountJSON(),
            projectId: explicitProjectId,
          });
          const actualProjectId = await auth.getProjectId();

          assert.deepEqual(actualProjectId, explicitProjectId);
        });

        it('should reject when client.getProjectId() fails', async () => {
          const scopes = mockGetAccessTokenAndProjectId(false);
          scopes.push(
            mockCloudResourceManager(
              projectNumber,
              stsSuccessfulResponse.access_token,
              403,
              {
                error: {
                  code: 403,
                  message: 'The caller does not have permission',
                  status: 'PERMISSION_DENIED',
                },
              },
            ),
          );
          const keyFilename = './test/fixtures/external-account-cred.json';
          const auth = new GoogleAuth({keyFilename});

          await assert.rejects(auth.getProjectId(), GaxiosError);
          scopes.forEach(s => s.done());
        });

        it('should reject on invalid external_account client', async () => {
          const invalidOptions = createExternalAccountJSON();
          invalidOptions.credential_source.file = 'invalid';
          const auth = new GoogleAuth({credentials: invalidOptions});

          await assert.rejects(
            auth.getProjectId(),
            /The file at invalid does not exist, or it is not a file/,
          );
        });

        it('should reject when projectId not determinable', async () => {
          const json = createExternalAccountJSON();
          json.audience = 'identitynamespace:1f12345:my_provider';
          const auth = new GoogleAuth({credentials: json});

          await assert.rejects(
            auth.getProjectId(),
            /Unable to detect a Project Id in the current environment/,
          );
        });
      });

      it('tryGetApplicationCredentialsFromEnvironmentVariable() should resolve', async () => {
        // Set up a mock to return path to a valid credentials file.
        mockEnvVar(
          'GOOGLE_APPLICATION_CREDENTIALS',
          './test/fixtures/external-account-cred.json',
        );
        const result =
          await auth._tryGetApplicationCredentialsFromEnvironmentVariable(
            refreshOptions,
          );

        assert(result);
        assertExternalAccountClientInitialized(result as AuthClient, {
          ...createExternalAccountJSON(),
          ...refreshOptions,
        });
      });

      it('tryGetApplicationCredentialsFromWellKnownFile() should resolve', async () => {
        // Set up a mock to return path to a valid credentials file.
        mockLinuxWellKnownFile('./test/fixtures/external-account-cred.json');
        const result =
          await auth._tryGetApplicationCredentialsFromWellKnownFile(
            refreshOptions,
          );

        assert(result);
        assertExternalAccountClientInitialized(result as AuthClient, {
          ...createExternalAccountJSON(),
          ...refreshOptions,
        });
      });

      it('getApplicationCredentialsFromFilePath() should resolve', async () => {
        const result = await auth._getApplicationCredentialsFromFilePath(
          './test/fixtures/external-account-cred.json',
          refreshOptions,
        );

        assertExternalAccountClientInitialized(result, {
          ...createExternalAccountJSON(),
          ...refreshOptions,
        });
      });

      describe('getClient()', () => {
        it('should initialize from credentials', async () => {
          const auth = new GoogleAuth({
            credentials: createExternalAccountJSON(),
          });
          const actualClient = await auth.getClient();

          assertExternalAccountClientInitialized(
            actualClient,
            createExternalAccountJSON(),
          );
        });

        it('should initialize from keyFileName', async () => {
          const keyFilename = './test/fixtures/external-account-cred.json';
          const auth = new GoogleAuth({keyFilename});
          const actualClient = await auth.getClient();

          assertExternalAccountClientInitialized(
            actualClient,
            createExternalAccountJSON(),
          );
        });

        it('should initialize from ADC', async () => {
          const scopes = mockGetAccessTokenAndProjectId();
          // Set up a mock to return path to a valid credentials file.
          mockEnvVar(
            'GOOGLE_APPLICATION_CREDENTIALS',
            './test/fixtures/external-account-cred.json',
          );
          const auth = new GoogleAuth();
          const client = await auth.getClient();

          assertExternalAccountClientInitialized(
            client,
            createExternalAccountJSON(),
          );
          scopes.forEach(s => s.done());
        });

        it('should initialize from impersonated ADC', async () => {
          // Set up a mock to return path to a valid credentials file.
          mockEnvVar(
            'GOOGLE_APPLICATION_CREDENTIALS',
            './test/fixtures/impersonated_application_default_credentials.json',
          );

          // Set up a mock to explicity return the Project ID, as needed for impersonated ADC
          mockEnvVar('GCLOUD_PROJECT', STUB_PROJECT);

          const auth = new GoogleAuth();
          const client = await auth.getClient();

          assert(client instanceof Impersonated);

          // Check if targetPrincipal gets extracted and used correctly
          const tomorrow = new Date();
          tomorrow.setDate(tomorrow.getDate() + 1);

          const scopes = [
            nock('https://oauth2.googleapis.com').post('/token').reply(200, {
              access_token: 'abc123',
            }),
            nock('https://iamcredentials.googleapis.com')
              .post(
                '/v1/projects/-/serviceAccounts/target@project.iam.gserviceaccount.com:generateAccessToken',
              )
              .reply(200, {
                accessToken: 'qwerty345',
                expireTime: tomorrow.toISOString(),
              }),
          ];

          await client.refreshAccessToken();
          scopes.forEach(s => s.done());
          assert.strictEqual(client.credentials.access_token, 'qwerty345');
        });

        it('should allow use defaultScopes when no scopes are available', async () => {
          const keyFilename = './test/fixtures/external-account-cred.json';
          const auth = new GoogleAuth({keyFilename});
          // Set defaultScopes on Auth instance. This should be set on the
          // underlying client.
          auth.defaultScopes = defaultScopes;
          const client = (await auth.getClient()) as BaseExternalAccountClient;

          assert.strictEqual(client.scopes, defaultScopes);
        });

        it('should prefer user scopes over defaultScopes', async () => {
          const keyFilename = './test/fixtures/external-account-cred.json';
          const auth = new GoogleAuth({scopes: userScopes, keyFilename});
          // Set defaultScopes on Auth instance. User scopes should be used.
          auth.defaultScopes = defaultScopes;
          const client = (await auth.getClient()) as BaseExternalAccountClient;

          assert.strictEqual(client.scopes, userScopes);
        });

        it('should allow passing scopes to get a client', async () => {
          const scopes = ['http://examples.com/is/a/scope'];
          const keyFilename = './test/fixtures/external-account-cred.json';
          const auth = new GoogleAuth({scopes, keyFilename});
          const client = (await auth.getClient()) as BaseExternalAccountClient;

          assert.strictEqual(client.scopes, scopes);
        });

        it('should allow passing a scope to get a client', async () => {
          const scopes = 'http://examples.com/is/a/scope';
          const keyFilename = './test/fixtures/external-account-cred.json';
          const auth = new GoogleAuth({scopes, keyFilename});
          const client = (await auth.getClient()) as BaseExternalAccountClient;

          assert.strictEqual(client.scopes, scopes);
        });
      });

      describe('sign()', () => {
        it('should reject when no impersonation is used', async () => {
          const auth = new GoogleAuth({
            credentials: createExternalAccountJSON(),
            universeDomain: DEFAULT_UNIVERSE,
          });

          await assert.rejects(
            auth.sign('abc123'),
            /Cannot sign data without `client_email`/,
          );
        });

        it('should use IAMCredentials endpoint when impersonation is used', async () => {
          const scopes = mockGetAccessTokenAndProjectId(
            false,
            ['https://www.googleapis.com/auth/cloud-platform'],
            true,
          );
          const email = saEmail;
          const configWithImpersonation = createExternalAccountJSON();
          configWithImpersonation.service_account_impersonation_url =
            getServiceAccountImpersonationUrl();
          const iamUri = 'https://iamcredentials.googleapis.com';
          const iamPath = `/v1/projects/-/serviceAccounts/${email}:signBlob`;
          const signedBlob = 'erutangis';
          const data = 'abc123';
          scopes.push(
            nock(iamUri)
              .post(
                iamPath,
                {
                  payload: Buffer.from(data, 'utf-8').toString('base64'),
                },
                {
                  reqheaders: {
                    authorization: `Bearer ${saSuccessResponse.accessToken}`,
                    'content-type': 'application/json',
                  },
                },
              )
              .reply(200, {signedBlob}),
          );
          const auth = new GoogleAuth({
            credentials: configWithImpersonation,
            universeDomain: DEFAULT_UNIVERSE,
          });

          const value = await auth.sign(data);

          scopes.forEach(x => x.done());
          assert.strictEqual(value, signedBlob);
        });
      });

      it('getIdTokenClient() should reject', async () => {
        const auth = new GoogleAuth({
          credentials: createExternalAccountJSON(),
          universeDomain: DEFAULT_UNIVERSE,
        });

        await assert.rejects(
          auth.getIdTokenClient('a-target-audience'),
          /Cannot fetch ID token in this environment/,
        );
      });

      it('getAccessToken() should get an access token', async () => {
        const scopes = mockGetAccessTokenAndProjectId(false);
        const keyFilename = './test/fixtures/external-account-cred.json';
        const auth = new GoogleAuth({keyFilename});
        const token = await auth.getAccessToken();

        assert.strictEqual(token, stsSuccessfulResponse.access_token);
        scopes.forEach(s => s.done());
      });

      it('getRequestHeaders() should inject authorization header', async () => {
        const scopes = mockGetAccessTokenAndProjectId(false);
        const keyFilename = './test/fixtures/external-account-cred.json';
        const auth = new GoogleAuth({keyFilename});
        const headers = await auth.getRequestHeaders();

        assert.deepStrictEqual(
          headers,
          new Headers({
            authorization: `Bearer ${stsSuccessfulResponse.access_token}`,
          }),
        );
        scopes.forEach(s => s.done());
      });

      it('authorizeRequest() should authorize the request', async () => {
        const scopes = mockGetAccessTokenAndProjectId(false);
        const keyFilename = './test/fixtures/external-account-cred.json';
        const auth = new GoogleAuth({keyFilename});
        const opts = await auth.authorizeRequest({url: 'http://example.com'});

        assert.deepStrictEqual(
          opts.headers,
          new Headers({
            authorization: `Bearer ${stsSuccessfulResponse.access_token}`,
          }),
        );
        scopes.forEach(s => s.done());
      });

      it('#fetch() should make the request with auth header', async () => {
        const url = 'http://example.com';
        const data = {breakfast: 'coffee'};
        const keyFilename = './test/fixtures/external-account-cred.json';
        const scopes = mockGetAccessTokenAndProjectId(false);
        scopes.push(
          nock(url)
            .get('/', undefined, {
              reqheaders: {
                authorization: `Bearer ${stsSuccessfulResponse.access_token}`,
              },
            })
            .reply(200, data),
        );

        const auth = new GoogleAuth({keyFilename});
        const res = await auth.fetch(url);

        assert.deepStrictEqual(res.data, data);
        scopes.forEach(s => s.done());
      });

      it('#request() should make the request with auth header', async () => {
        const url = 'http://example.com';
        const data = {breakfast: 'coffee'};
        const keyFilename = './test/fixtures/external-account-cred.json';
        const scopes = mockGetAccessTokenAndProjectId(false);
        scopes.push(
          nock(url)
            .get('/', undefined, {
              reqheaders: {
                authorization: `Bearer ${stsSuccessfulResponse.access_token}`,
              },
            })
            .reply(200, data),
        );

        const auth = new GoogleAuth({keyFilename});
        const res = await auth.request({url});

        assert.deepStrictEqual(res.data, data);
        scopes.forEach(s => s.done());
      });

      describe('getCredentials()', () => {
        it('getCredentials() should return the service account email for external accounts', async () => {
          // Set up a mock to return path to a valid credentials file.
          const email = saEmail;
          const configWithImpersonation = createExternalAccountJSON();
          configWithImpersonation.service_account_impersonation_url =
            getServiceAccountImpersonationUrl();
          const auth = new GoogleAuth({credentials: configWithImpersonation});
          const body = await auth.getCredentials();
          assert.notStrictEqual(null, body);
          assert.strictEqual(email, body.client_email);
        });
      });
    });

    describe('for impersonated_account types', () => {
      const userScopes = ['https://www.googleapis.com/auth/user.scope'];
      const defaultScopes = ['https://www.googleapis.com/auth/default.scope'];
      const jsonScopes = ['https://www.googleapis.com/auth/drive'];

      function mockGenerateAccessToken(
        expectedScopes: string[],
        serviceAccountEmail = 'service-account-email@project-name.iam.gserviceaccount.com',
      ) {
        nock('https://oauth2.googleapis.com').post('/token').reply(200, {
          access_token: 'source-token',
        });
        const scope = nock('https://iamcredentials.googleapis.com')
          .post(
            `/v1/projects/-/serviceAccounts/${serviceAccountEmail}:generateAccessToken`,
            (body: {scope: string[]}) => {
              assert.deepStrictEqual(body.scope, expectedScopes);
              return true;
            },
          )
          .reply(200, {
            accessToken: 'impersonated-token',
            expireTime: new Date(Date.now() + 3600 * 1000).toISOString(),
          });
        return scope;
      }

      it('should load scopes from the JSON file', async () => {
        const scope = mockGenerateAccessToken(jsonScopes);
        const auth = new GoogleAuth({
          keyFilename: './test/fixtures/impersonated-with-scopes.json',
        });
        const client = (await auth.getClient()) as Impersonated;
        await client.getRequestHeaders();
        scope.done();
      });

      it('should prefer user scopes over JSON scopes', async () => {
        const scope = mockGenerateAccessToken(userScopes);
        const auth = new GoogleAuth({
          keyFilename: './test/fixtures/impersonated-with-scopes.json',
          scopes: userScopes,
        });
        const client = (await auth.getClient()) as Impersonated;
        await client.getRequestHeaders();
        scope.done();
      });

      it('should prefer JSON scopes over default scopes', async () => {
        const scope = mockGenerateAccessToken(jsonScopes);
        const auth = new GoogleAuth({
          keyFilename: './test/fixtures/impersonated-with-scopes.json',
        });
        auth.defaultScopes = defaultScopes;
        const client = (await auth.getClient()) as Impersonated;
        await client.getRequestHeaders();
        scope.done();
      });

      it('should use user scopes when JSON has no scopes', async () => {
        const scope = mockGenerateAccessToken(
          userScopes,
          'target@project.iam.gserviceaccount.com',
        );
        const auth = new GoogleAuth({
          keyFilename:
            './test/fixtures/impersonated_application_default_credentials.json',
          scopes: userScopes,
        });
        const client = (await auth.getClient()) as Impersonated;
        await client.getRequestHeaders();
        scope.done();
      });

      it('should fall back to default scopes when no other scopes are present', async () => {
        const scope = mockGenerateAccessToken(
          defaultScopes,
          'target@project.iam.gserviceaccount.com',
        );
        const auth = new GoogleAuth({
          keyFilename:
            './test/fixtures/impersonated_application_default_credentials.json',
        });
        auth.defaultScopes = defaultScopes;
        const client = (await auth.getClient()) as Impersonated;
        await client.getRequestHeaders();
        scope.done();
      });
    });

    describe('for external_account_authorized_user types', () => {
      /**
       * @return A copy of the external account authorized user JSON auth object
       *   for testing.
       */
      function createExternalAccountAuthorizedUserJson() {
        return Object.assign({}, externalAccountAuthorizedUserJSON);
      }

      describe('fromJSON()', () => {
        it('should create the expected BaseExternalAccountClient', () => {
          const json = createExternalAccountAuthorizedUserJson();
          const result = auth.fromJSON(json);
          assert(result instanceof ExternalAccountAuthorizedUserClient);
        });
      });

      describe('fromStream()', () => {
        it('should read the stream and create a client', async () => {
          const stream = fs.createReadStream(
            './test/fixtures/external-account-authorized-user-cred.json',
          );
          const actualClient = await auth.fromStream(stream);

          assert(actualClient instanceof ExternalAccountAuthorizedUserClient);
        });
      });

      describe('getApplicationDefault()', () => {
        it('should use environment variable when it is set', async () => {
          mockEnvVar(
            'GOOGLE_APPLICATION_CREDENTIALS',
            './test/fixtures/external-account-authorized-user-cred.json',
          );

          const res = await auth.getApplicationDefault();
          const actualClient = res.credential;

          assert(actualClient instanceof ExternalAccountAuthorizedUserClient);
        });

        it('should use well-known file when it is available and env const is not set', async () => {
          mockLinuxWellKnownFile(
            './test/fixtures/external-account-authorized-user-cred.json',
          );

          const res = await auth.getApplicationDefault();
          const actualClient = res.credential;

          assert(actualClient instanceof ExternalAccountAuthorizedUserClient);
        });
      });

      describe('getApplicationCredentialsFromFilePath()', () => {
        it('should correctly read the file and create a valid client', async () => {
          const actualClient =
            await auth._getApplicationCredentialsFromFilePath(
              './test/fixtures/external-account-authorized-user-cred.json',
            );

          assert(actualClient instanceof ExternalAccountAuthorizedUserClient);
        });
      });

      describe('getClient()', () => {
        it('should initialize from credentials', async () => {
          const auth = new GoogleAuth({
            credentials: createExternalAccountAuthorizedUserJson(),
          });
          const actualClient = await auth.getClient();

          assert(actualClient instanceof ExternalAccountAuthorizedUserClient);
        });

        it('should initialize from keyFileName', async () => {
          const keyFilename =
            './test/fixtures/external-account-authorized-user-cred.json';
          const auth = new GoogleAuth({keyFilename});
          const actualClient = await auth.getClient();

          assert(actualClient instanceof ExternalAccountAuthorizedUserClient);
        });

        it('should initialize from ADC', async () => {
          // Set up a mock to return path to a valid credentials file.
          mockEnvVar(
            'GOOGLE_APPLICATION_CREDENTIALS',
            './test/fixtures/external-account-authorized-user-cred.json',
          );
          const auth = new GoogleAuth();
          const actualClient = await auth.getClient();

          assert(actualClient instanceof ExternalAccountAuthorizedUserClient);
        });

        it('should return the same instance for concurrent requests', async () => {
          // Set up a mock to return path to a valid credentials file.
          mockEnvVar(
            'GOOGLE_APPLICATION_CREDENTIALS',
            './test/fixtures/external-account-authorized-user-cred.json',
          );
          const auth = new GoogleAuth();

          let client: AuthClient | null = null;
          const getClientCalls = await Promise.all([
            auth.getClient(),
            auth.getClient(),
            auth.getClient(),
          ]);

          for (const resClient of getClientCalls) {
            if (!client) client = resClient;

            assert(client === resClient);
          }
        });
      });

      describe('sign()', () => {
        it('should reject', async () => {
          const auth = new GoogleAuth({
            credentials: createExternalAccountAuthorizedUserJson(),
            universeDomain: DEFAULT_UNIVERSE,
          });

          await assert.rejects(
            auth.sign('abc123'),
            /Cannot sign data without `client_email`/,
          );
        });
      });
    });
  });

  // Allows a client to be instantiated from a certificate,
  // See: https://github.com/googleapis/google-auth-library-nodejs/issues/808
  it('allows client to be instantiated from PEM key file', async () => {
    const auth = new GoogleAuth({
      keyFile: PEM_PATH,
      clientOptions: {
        scopes: 'http://foo',
        email: 'foo@serviceaccount.com',
        subject: 'bar@subjectaccount.com',
      },
    });
    const jwt = await auth.getClient();
    const scope = createGTokenMock({access_token: 'initial-access-token'});
    const headers = await jwt.getRequestHeaders();
    assert.deepStrictEqual(
      headers.get('authorization'),
      'Bearer initial-access-token',
    );
    scope.done();
    assert.strictEqual(
      'http://foo',
      (jwt as JWT).gtoken!.googleTokenOptions.scope,
    );
  });

  // Allows a client to be instantiated from a certificate,
  // See: https://github.com/googleapis/google-auth-library-nodejs/issues/808
  it('allows client to be instantiated from PEM key file', async () => {
    const auth = new GoogleAuth({
      keyFile: PEM_PATH,
      clientOptions: {
        scopes: 'http://foo',
        email: 'foo@serviceaccount.com',
        subject: 'bar@subjectaccount.com',
      },
    });
    const jwt = await auth.getClient();
    const scope = createGTokenMock({access_token: 'initial-access-token'});
    const headers = await jwt.getRequestHeaders();
    assert.deepStrictEqual(
      headers.get('authorization'),
      'Bearer initial-access-token',
    );
    scope.done();
    assert.strictEqual(
      'http://foo',
      (jwt as JWT).gtoken!.googleTokenOptions.scope,
    );
  });

  // Allows a client to be instantiated from a certificate,
  // See: https://github.com/googleapis/google-auth-library-nodejs/issues/808
  it('allows client to be instantiated from PEM key file', async () => {
    const auth = new GoogleAuth({
      keyFile: PEM_PATH,
      clientOptions: {
        scopes: 'http://foo',
        email: 'foo@serviceaccount.com',
        subject: 'bar@subjectaccount.com',
      },
    });
    const jwt = await auth.getClient();
    const scope = createGTokenMock({access_token: 'initial-access-token'});
    const headers = await jwt.getRequestHeaders();
    assert.deepStrictEqual(
      headers.get('authorization'),
      'Bearer initial-access-token',
    );
    scope.done();
    assert.strictEqual(
      'http://foo',
      (jwt as JWT).gtoken!.googleTokenOptions.scope,
    );
  });

  describe('GdchClient automatic audience resolution in getClient()', () => {
    const gdchJson = {
      type: 'gdch_service_account',
      format_version: '1',
      project: 'test-project',
      private_key_id: 'key-id-123',
      private_key: 'private-key-pem-content',
      name: 'sa-name',
      token_uri: 'https://token-server.local/token',
    };

    it('should dynamically resolve audience using apiEndpoint in clientOptions if missing', async () => {
      const auth = new GoogleAuth({
        credentials: gdchJson,
        clientOptions: {
          apiEndpoint: 'hardwaremanagement.us-west1.gdch.google.com',
        } as GoogleAuthOptions['clientOptions'],
      });

      const client = await auth.getClient();
      assert.ok(client instanceof GdchClient);
      assert.strictEqual(
        (client as GdchClient).apiAudience,
        'https://hardwaremanagement.us-west1.gdch.google.com',
      );
    });

    it('should dynamically resolve audience using servicePath in clientOptions if missing', async () => {
      const auth = new GoogleAuth({
        credentials: gdchJson,
        clientOptions: {
          servicePath: 'hardwaremanagement.us-west1.gdch.google.com',
        } as GoogleAuthOptions['clientOptions'],
      });

      const client = await auth.getClient();
      assert.ok(client instanceof GdchClient);
      assert.strictEqual(
        (client as GdchClient).apiAudience,
        'https://hardwaremanagement.us-west1.gdch.google.com',
      );
    });

    it('should format audience url correctly if it has http/https scheme or trailing slashes', async () => {
      const auth = new GoogleAuth({
        credentials: gdchJson,
        clientOptions: {
          apiEndpoint: 'http://hardwaremanagement.us-west1.gdch.google.com///',
        } as GoogleAuthOptions['clientOptions'],
      });

      const client = await auth.getClient();
      assert.ok(client instanceof GdchClient);
      assert.strictEqual(
        (client as GdchClient).apiAudience,
        'http://hardwaremanagement.us-west1.gdch.google.com',
      );
    });

    it('should keep explicit apiAudience if already provided', async () => {
      const auth = new GoogleAuth({
        credentials: gdchJson,
        clientOptions: {
          apiAudience: 'https://explicit-audience.local/',
          apiEndpoint: 'hardwaremanagement.us-west1.gdch.google.com',
        } as GoogleAuthOptions['clientOptions'],
      });

      const client = await auth.getClient();
      assert.ok(client instanceof GdchClient);
      assert.strictEqual(
        (client as GdchClient).apiAudience,
        'https://explicit-audience.local/',
      );
    });
  });

  describe('credential deprecation and validation warnings', () => {
    const keyFilenameWarning =
      'The `keyFilename` option is deprecated. Please use the `auth` object constructor instead. For more details, see https://cloud.google.com/docs/authentication/external/externally-sourced-credentials.';
    const credentialsWarning =
      'The `credentials` option is deprecated. Please use the `auth` object constructor instead. For more details, see https://cloud.google.com/docs/authentication/external/externally-sourced-credentials.';
    const fromJSONWarning =
      'The `fromJSON` method is deprecated. Please use the `JWT` constructor instead. For more details, see https://cloud.google.com/docs/authentication/external/externally-sourced-credentials.';
    const fromStreamWarning =
      'The `fromStream` method is deprecated. Please use the `JWT` constructor with a parsed stream instead. For more details, see https://cloud.google.com/docs/authentication/external/externally-sourced-credentials.';
    const externalAccountWarning =
      'The `fromJSON` method does not validate the credential configuration. A security risk occurs when a credential configuration configured with malicious URLs is used. When the credential configuration is accepted from an untrusted source, you should validate it before using it with this method. For more details, see https://cloud.google.com/docs/authentication/external/externally-sourced-credentials.';
    const impersonatedWarning =
      'The `Impersonated` constructor does not validate the credential configuration. A security risk occurs when a credential configuration configured with malicious URLs is used. When the credential configuration is accepted from an untrusted source, you should validate it before using it with this method. For more details, see https://cloud.google.com/docs/authentication/external/externally-sourced-credentials.';

    let sandbox: sinon.SinonSandbox;
    let auth: GoogleAuth;
    let warnSpy: sinon.SinonStub;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
      auth = new GoogleAuth();
      warnSpy = sandbox.stub(console, 'warn');
    });

    afterEach(() => {
      sandbox.restore();
    });

    it('should not warn when GoogleAuth is instantiated without keyFilename or credentials', () => {
      new GoogleAuth();
      assert.strictEqual(warnSpy.called, false);
    });

    it('should warn when GoogleAuth is instantiated with keyFilename or keyFile', () => {
      new GoogleAuth({keyFilename: './test/fixtures/private.json'});
      assert(warnSpy.calledOnceWithExactly(keyFilenameWarning));

      warnSpy.resetHistory();
      new GoogleAuth({keyFile: './test/fixtures/private.json'});
      assert(warnSpy.calledOnceWithExactly(keyFilenameWarning));
    });

    it('should warn when GoogleAuth is instantiated with credentials', () => {
      new GoogleAuth({credentials: privateJSON});
      assert(warnSpy.calledOnceWithExactly(credentialsWarning));
    });

    it('should warn when fromJSON is called directly', () => {
      auth.fromJSON(privateJSON);
      assert(warnSpy.calledOnceWithExactly(fromJSONWarning));
    });

    it('should warn for both fromJSON and ExternalAccountClient when fromJSON is called with external_account', () => {
      auth.fromJSON(externalAccountJSON);
      assert.strictEqual(warnSpy.callCount, 2);
      assert(warnSpy.firstCall.calledWithExactly(fromJSONWarning));
      assert(warnSpy.secondCall.calledWithExactly(externalAccountWarning));
    });

    it('should warn for both fromJSON and Impersonated (without duplicate fromJSON warning) when fromJSON is called with impersonated_service_account', () => {
      const impersonatedJson = JSON.parse(
        fs.readFileSync(
          './test/fixtures/impersonated_application_default_credentials.json',
          'utf-8',
        ),
      );
      auth.fromJSON(impersonatedJson);
      assert.strictEqual(warnSpy.callCount, 2);
      assert(warnSpy.firstCall.calledWithExactly(fromJSONWarning));
      assert(warnSpy.secondCall.calledWithExactly(impersonatedWarning));
    });

    it('should warn when fromStream is called directly (without duplicate fromJSON warning)', async () => {
      const stream = fs.createReadStream('./test/fixtures/private.json');
      await auth.fromStream(stream);
      assert(warnSpy.calledOnceWithExactly(fromStreamWarning));
    });

    it('should warn for both fromStream and ExternalAccountClient when fromStream is called with external_account', async () => {
      const stream = fs.createReadStream(
        './test/fixtures/external-account-cred.json',
      );
      await auth.fromStream(stream);
      assert.strictEqual(warnSpy.callCount, 2);
      assert(warnSpy.firstCall.calledWithExactly(fromStreamWarning));
      assert(warnSpy.secondCall.calledWithExactly(externalAccountWarning));
    });

    it('should warn for both fromStream and Impersonated when fromStream is called with impersonated_service_account', async () => {
      const stream = fs.createReadStream(
        './test/fixtures/impersonated_application_default_credentials.json',
      );
      await auth.fromStream(stream);
      assert.strictEqual(warnSpy.callCount, 2);
      assert(warnSpy.firstCall.calledWithExactly(fromStreamWarning));
      assert(warnSpy.secondCall.calledWithExactly(impersonatedWarning));
    });

    it('should warn only once for service_account via getClient() with credentials or keyFilename', async () => {
      const authWithCreds = new GoogleAuth({credentials: privateJSON});
      await authWithCreds.getClient();
      assert(warnSpy.calledOnceWithExactly(credentialsWarning));

      warnSpy.resetHistory();
      const authWithKeyFile = new GoogleAuth({
        keyFilename: './test/fixtures/private.json',
      });
      await authWithKeyFile.getClient();
      assert(warnSpy.calledOnceWithExactly(keyFilenameWarning));
    });

    it('should warn for credentials/keyFilename and ExternalAccountClient via getClient() with external_account', async () => {
      const authWithCreds = new GoogleAuth({credentials: externalAccountJSON});
      await authWithCreds.getClient();
      assert.strictEqual(warnSpy.callCount, 2);
      assert(warnSpy.firstCall.calledWithExactly(credentialsWarning));
      assert(warnSpy.secondCall.calledWithExactly(externalAccountWarning));

      warnSpy.resetHistory();
      const authWithKeyFile = new GoogleAuth({
        keyFilename: './test/fixtures/external-account-cred.json',
      });
      await authWithKeyFile.getClient();
      assert.strictEqual(warnSpy.callCount, 2);
      assert(warnSpy.firstCall.calledWithExactly(keyFilenameWarning));
      assert(warnSpy.secondCall.calledWithExactly(externalAccountWarning));
    });

    it('should warn for credentials/keyFilename and Impersonated via getClient() with impersonated_service_account', async () => {
      const impersonatedJson = JSON.parse(
        fs.readFileSync(
          './test/fixtures/impersonated_application_default_credentials.json',
          'utf-8',
        ),
      );
      const authWithCreds = new GoogleAuth({credentials: impersonatedJson});
      await authWithCreds.getClient();
      assert.strictEqual(warnSpy.callCount, 2);
      assert(warnSpy.firstCall.calledWithExactly(credentialsWarning));
      assert(warnSpy.secondCall.calledWithExactly(impersonatedWarning));

      warnSpy.resetHistory();
      const authWithKeyFile = new GoogleAuth({
        keyFilename:
          './test/fixtures/impersonated_application_default_credentials.json',
      });
      await authWithKeyFile.getClient();
      assert.strictEqual(warnSpy.callCount, 2);
      assert(warnSpy.firstCall.calledWithExactly(keyFilenameWarning));
      assert(warnSpy.secondCall.calledWithExactly(impersonatedWarning));
    });

    it('should preserve this.fromJSON in the call chain for fromStream, getClient, and fromImpersonatedJSON', async () => {
      const fromJsonSpy = sandbox.spy(auth, 'fromJSON');
      const stream = fs.createReadStream('./test/fixtures/private.json');
      await auth.fromStream(stream);
      assert.strictEqual(fromJsonSpy.callCount, 1);
      assert(warnSpy.calledOnceWithExactly(fromStreamWarning));

      fromJsonSpy.resetHistory();
      warnSpy.resetHistory();
      const impersonatedJson = JSON.parse(
        fs.readFileSync(
          './test/fixtures/impersonated_application_default_credentials.json',
          'utf-8',
        ),
      );
      auth.fromImpersonatedJSON(impersonatedJson);
      assert.strictEqual(fromJsonSpy.callCount, 1);
      assert(warnSpy.calledOnceWithExactly(impersonatedWarning));
    });

    it('should suppress warnings when loading credentials via ADC (_getApplicationCredentialsFromFilePath)', async () => {
      await auth._getApplicationCredentialsFromFilePath(
        './test/fixtures/private.json',
      );
      await auth._getApplicationCredentialsFromFilePath(
        './test/fixtures/refresh.json',
      );
      await auth._getApplicationCredentialsFromFilePath(
        './test/fixtures/external-account-cred.json',
      );
      await auth._getApplicationCredentialsFromFilePath(
        './test/fixtures/impersonated_application_default_credentials.json',
      );
      assert.strictEqual(warnSpy.called, false);
    });

    it('should not suppress warnings on concurrent non-ADC calls while ADC stream is reading', async () => {
      const otherAuth = new GoogleAuth();
      const adcPromise = auth._getApplicationCredentialsFromFilePath(
        './test/fixtures/external-account-cred.json',
      );
      // Direct fromJSON call interleaved while ADC stream I/O is in flight
      otherAuth.fromJSON(privateJSON);
      await adcPromise;
      assert(warnSpy.calledOnceWithExactly(fromJSONWarning));
    });

    it('should sync GAPIC JWT values on cachedCredential when getClient() is called after getProjectId()', async () => {
      const authWithKeyFile = new GoogleAuth({
        keyFilename: './test/fixtures/private.json',
        scopes: ['https://www.googleapis.com/auth/pubsub'],
      });
      // Resolve projectId from keyFilename, which caches the JWT client before GAPIC properties are set
      await authWithKeyFile.getProjectId();
      assert(authWithKeyFile.cachedCredential instanceof JWT);
      assert.strictEqual(
        authWithKeyFile.cachedCredential.useJWTAccessWithScope,
        undefined,
      );

      // Simulate GAPIC client constructor setting properties on the shared GoogleAuth instance
      authWithKeyFile.useJWTAccessWithScope = true;
      authWithKeyFile.defaultServicePath = 'pubsub.googleapis.com';
      authWithKeyFile.defaultScopes = [
        'https://www.googleapis.com/auth/pubsub',
      ];

      const client = (await authWithKeyFile.getClient()) as JWT;
      assert.strictEqual(client.useJWTAccessWithScope, true);
      assert.strictEqual(client.defaultServicePath, 'pubsub.googleapis.com');
      assert.deepStrictEqual(client.defaultScopes, [
        'https://www.googleapis.com/auth/pubsub',
      ]);
      client.key = fs.readFileSync('./test/fixtures/private.pem', 'utf8');
      const headers = await authWithKeyFile.getRequestHeaders();
      assert(headers.get('authorization')?.startsWith('Bearer '));
    });

    it('should not overwrite existing defined properties on JWT in setGapicJWTValues()', () => {
      const jwt = new JWT({
        email: 'test@example.com',
        key: 'key',
      });
      jwt.useJWTAccessWithScope = false;
      jwt.defaultServicePath = 'custom.googleapis.com';
      auth.useJWTAccessWithScope = undefined;
      auth.defaultServicePath = undefined;
      auth.defaultScopes = ['https://www.googleapis.com/auth/cloud-platform'];

      auth.setGapicJWTValues(jwt);
      assert.strictEqual(jwt.useJWTAccessWithScope, false);
      assert.strictEqual(jwt.defaultServicePath, 'custom.googleapis.com');
      assert.deepStrictEqual(jwt.defaultScopes, [
        'https://www.googleapis.com/auth/cloud-platform',
      ]);
    });
  });

  describe('universeDomain option propagation', () => {
    const savedEnv: Record<string, string | undefined> = {};
    const envKeys = [
      'GOOGLE_APPLICATION_CREDENTIALS',
      'GCLOUD_PROJECT',
      'GOOGLE_CLOUD_PROJECT',
    ];
    let sandbox: sinon.SinonSandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
      sandbox.stub(console, 'warn');
      for (const key of envKeys) {
        savedEnv[key] = process.env[key];
        delete process.env[key];
      }
    });

    afterEach(() => {
      nock.cleanAll();
      sandbox.restore();
      for (const key of envKeys) {
        if (savedEnv[key] === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = savedEnv[key];
        }
      }
    });

    it('should preserve clientOptions.universeDomain when getProjectId() loads GOOGLE_APPLICATION_CREDENTIALS before getClient()', async () => {
      process.env.GOOGLE_APPLICATION_CREDENTIALS =
        './test/fixtures/private.json';
      const auth = new GoogleAuth({universeDomain: 'my-universe.com'});

      const projectId = await auth.getProjectId();
      assert.strictEqual(projectId, 'not-a-project-id');

      const client = await auth.getClient();
      assert.strictEqual(client.universeDomain, 'my-universe.com');
      assert.strictEqual(await auth.getUniverseDomain(), 'my-universe.com');
    });

    it('should merge clientOptions when getApplicationDefault() is called without options', async () => {
      process.env.GOOGLE_APPLICATION_CREDENTIALS =
        './test/fixtures/private.json';
      const auth = new GoogleAuth({universeDomain: 'my-universe.com'});

      const {credential} = await auth.getApplicationDefault();
      assert.strictEqual(credential.universeDomain, 'my-universe.com');
    });

    it('should let explicit getApplicationDefault() options override clientOptions', async () => {
      process.env.GOOGLE_APPLICATION_CREDENTIALS =
        './test/fixtures/private.json';
      const auth = new GoogleAuth({universeDomain: 'my-universe.com'});
      const {credential} = await auth.getApplicationDefault({
        universeDomain: 'override-universe.com',
      });
      assert.strictEqual(credential.universeDomain, 'override-universe.com');

      const snakeAuth = new GoogleAuth({
        clientOptions: {universe_domain: 'my-universe.com'},
      });
      const {credential: snakeCred} = await snakeAuth.getApplicationDefault({
        universeDomain: 'override-universe.com',
      });
      assert.strictEqual(snakeCred.universeDomain, 'override-universe.com');
    });

    it('should preserve custom service_account_impersonation_url origin in fromImpersonatedJSON()', async () => {
      const tomorrow = new Date(Date.now() + 3600_000).toISOString();
      const customUniverse = 'my-universe.com';
      const impersonatedJson = {
        type: IMPERSONATED_ACCOUNT_TYPE,
        service_account_impersonation_url: `https://iamcredentials.${customUniverse}/v1/projects/-/serviceAccounts/target@project.iam.gserviceaccount.com:generateAccessToken`,
        source_credentials: {
          type: EXTERNAL_ACCOUNT_TYPE,
          audience: 'audience',
          subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
          token_url: `https://sts.${customUniverse}/v1/token`,
          credential_source: {
            file: './test/fixtures/private.json',
          },
        },
      };

      const scopes = [
        nock(`https://sts.${customUniverse}`).post('/v1/token').reply(200, {
          access_token: 'source-token',
          issued_token_type: 'urn:ietf:params:oauth:token-type:access_token',
          token_type: 'Bearer',
          expires_in: 3600,
        }),
        nock(`https://iamcredentials.${customUniverse}`)
          .post(
            '/v1/projects/-/serviceAccounts/target@project.iam.gserviceaccount.com:generateAccessToken',
          )
          .reply(200, {
            accessToken: 'impersonated-token',
            expireTime: tomorrow,
          }),
      ];

      const auth = new GoogleAuth();
      const client = auth.fromImpersonatedJSON(impersonatedJson);
      const token = await client.getAccessToken();
      assert.strictEqual(token.token, 'impersonated-token');
      scopes.forEach(s => s.done());
    });

    it('should throw when service_account_impersonation_url is not a valid URL', () => {
      const auth = new GoogleAuth();
      assert.throws(() => {
        auth.fromImpersonatedJSON({
          type: IMPERSONATED_ACCOUNT_TYPE,
          service_account_impersonation_url:
            'not-a-url/target@project.iam.gserviceaccount.com:generateAccessToken',
          source_credentials: {
            type: 'authorized_user',
            client_id: 'client',
            client_secret: 'secret',
            refresh_token: 'refresh',
          },
        });
      }, TypeError);
    });

    it('should preserve service_account_impersonation_url origin when fromJSON() applies universeDomain option', async () => {
      const tomorrow = new Date(Date.now() + 3600_000).toISOString();
      const customUniverse = 'my-universe.com';
      const impersonatedJson = {
        type: IMPERSONATED_ACCOUNT_TYPE,
        service_account_impersonation_url: `https://iamcredentials.${customUniverse}/v1/projects/-/serviceAccounts/target@project.iam.gserviceaccount.com:generateAccessToken`,
        source_credentials: {
          type: EXTERNAL_ACCOUNT_TYPE,
          audience: 'audience',
          subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
          token_url: `https://sts.${customUniverse}/v1/token`,
          credential_source: {
            file: './test/fixtures/private.json',
          },
        },
      };

      const scopes = [
        nock(`https://sts.${customUniverse}`).post('/v1/token').reply(200, {
          access_token: 'source-token',
          issued_token_type: 'urn:ietf:params:oauth:token-type:access_token',
          token_type: 'Bearer',
          expires_in: 3600,
        }),
        nock(`https://iamcredentials.${customUniverse}`)
          .post(
            '/v1/projects/-/serviceAccounts/target@project.iam.gserviceaccount.com:generateAccessToken',
          )
          .reply(200, {
            accessToken: 'impersonated-token',
            expireTime: tomorrow,
          }),
      ];

      const auth = new GoogleAuth({
        universeDomain: customUniverse,
        credentials: impersonatedJson,
      });
      const client = await auth.getClient();
      assert.strictEqual(client.universeDomain, customUniverse);
      const token = await client.getAccessToken();
      assert.strictEqual(token.token, 'impersonated-token');
      scopes.forEach(s => s.done());
    });
  });

  describe('createScoped', () => {
    let sandbox: sinon.SinonSandbox;

    beforeEach(() => {
      sandbox = sinon.createSandbox();
    });

    afterEach(() => {
      sandbox.restore();
    });

    it('should isolate GAPIC settings and scopes for credentials', async () => {
      const {privateKey: rsaKey} = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
        privateKeyEncoding: {type: 'pkcs8', format: 'pem'},
        publicKeyEncoding: {type: 'spki', format: 'pem'},
      });
      const creds = {
        client_email: 'sa@example-project.iam.gserviceaccount.com',
        private_key: rsaKey,
        universe_domain: 'my-universe.example',
      };
      const auth = new GoogleAuth({
        credentials: creds,
        scopes: ['https://www.googleapis.com/auth/spanner.data'],
      });
      auth.defaultServicePath = 'spanner.googleapis.com';
      auth.useJWTAccessWithScope = true;
      auth.defaultScopes = ['https://www.googleapis.com/auth/spanner.data'];

      const origClient = (await auth.getClient()) as JWT;

      const scoped = auth.createScoped([
        'https://www.googleapis.com/auth/monitoring.write',
      ]);
      assert.notStrictEqual(scoped, auth);
      assert.strictEqual(scoped.defaultServicePath, undefined);
      assert.strictEqual(scoped.useJWTAccessWithScope, undefined);
      assert.strictEqual(scoped.defaultScopes, undefined);

      scoped.defaultServicePath = 'monitoring.googleapis.com';
      scoped.useJWTAccessWithScope = true;

      const scopedClient = (await scoped.getClient()) as JWT;
      assert.notStrictEqual(scopedClient, origClient);
      assert.deepStrictEqual(scopedClient.scopes, [
        'https://www.googleapis.com/auth/monitoring.write',
      ]);
      assert.strictEqual(scopedClient.universeDomain, 'my-universe.example');
      assert.strictEqual(
        scopedClient.defaultServicePath,
        'monitoring.googleapis.com',
      );
      assert.strictEqual(
        origClient.defaultServicePath,
        'spanner.googleapis.com',
      );
      assert.deepStrictEqual(origClient.scopes, [
        'https://www.googleapis.com/auth/spanner.data',
      ]);

      const origHeaders = await auth.getRequestHeaders();
      const scopedHeaders = await scoped.getRequestHeaders();
      const decodeJwtPayload = (headers: Headers) => {
        const header = headers.get('authorization') || '';
        assert.ok(header.startsWith('Bearer '));
        const parts = header.slice('Bearer '.length).split('.');
        return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
      };
      assert.strictEqual(
        decodeJwtPayload(origHeaders).scope,
        'https://www.googleapis.com/auth/spanner.data',
      );
      assert.strictEqual(
        decodeJwtPayload(scopedHeaders).scope,
        'https://www.googleapis.com/auth/monitoring.write',
      );
    });

    it('should preserve keyFilename after getClient()', async () => {
      const auth = new GoogleAuth({
        keyFilename: './test/fixtures/private.json',
        scopes: ['scope-a'],
      });
      const origClient = (await auth.getClient()) as JWT;

      const scoped = auth.createScoped(['scope-b']);

      const scopedClient = (await scoped.getClient()) as JWT;
      assert.notStrictEqual(scopedClient, origClient);
      assert.deepStrictEqual(scopedClient.scopes, ['scope-b']);
      assert.deepStrictEqual(origClient.scopes, ['scope-a']);
    });

    it('should resolve ADC fresh with new scopes even after getClient() cached credentials', async () => {
      const prevEnv = process.env.GOOGLE_APPLICATION_CREDENTIALS;
      process.env.GOOGLE_APPLICATION_CREDENTIALS =
        './test/fixtures/private.json';
      const warnStub = sandbox.stub(console, 'warn');
      try {
        const auth = new GoogleAuth({scopes: ['scope-a']});
        const origClient = (await auth.getClient()) as JWT;
        warnStub.resetHistory();

        const scoped = auth.createScoped(['scope-b']);
        assert.strictEqual(warnStub.called, false);

        const scopedClient = (await scoped.getClient()) as JWT;
        assert.notStrictEqual(scopedClient, origClient);
        assert.deepStrictEqual(scopedClient.scopes, ['scope-b']);
        assert.deepStrictEqual(origClient.scopes, ['scope-a']);
      } finally {
        if (prevEnv === undefined) {
          delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
        } else {
          process.env.GOOGLE_APPLICATION_CREDENTIALS = prevEnv;
        }
      }
    });

    it('should preserve apiKey on the cloned GoogleAuth', async () => {
      const auth = new GoogleAuth({apiKey: API_KEY, scopes: ['scope-a']});
      const scoped = auth.createScoped(['scope-b']);
      assert.strictEqual(scoped.apiKey, API_KEY);

      const client = (await scoped.getClient()) as JWT;
      assert.strictEqual(client.apiKey, API_KEY);
      assert.deepStrictEqual(client.scopes, ['scope-b']);
    });

    it('should clone explicit JWT authClient with new scopes and clean GAPIC fields', async () => {
      const {privateKey: rsaKey} = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
        privateKeyEncoding: {type: 'pkcs8', format: 'pem'},
        publicKeyEncoding: {type: 'spki', format: 'pem'},
      });
      const jwt = new JWT({
        email: 'sa@example-project.iam.gserviceaccount.com',
        key: rsaKey,
        scopes: ['scope-a'],
        universeDomain: 'my-universe.example',
      });
      const auth = new GoogleAuth({authClient: jwt});
      auth.defaultServicePath = 'spanner.googleapis.com';
      auth.useJWTAccessWithScope = true;
      await auth.getClient();

      const scoped = auth.createScoped(['scope-b']);
      const scopedClient = (await scoped.getClient()) as JWT;
      assert.notStrictEqual(scopedClient, jwt);
      assert.deepStrictEqual(scopedClient.scopes, ['scope-b']);
      assert.strictEqual(scopedClient.universeDomain, 'my-universe.example');
      assert.strictEqual(scopedClient.defaultServicePath, undefined);
      assert.strictEqual(jwt.defaultServicePath, 'spanner.googleapis.com');
      assert.deepStrictEqual(jwt.scopes, ['scope-a']);

      const unscoped = auth.createScoped();
      const unscopedClient = (await unscoped.getClient()) as JWT;
      assert.notStrictEqual(unscopedClient, jwt);
      assert.strictEqual(unscopedClient.scopes, undefined);
    });

    it('should preserve explicit non-JWT authClient on a fresh GoogleAuth instance', async () => {
      const refreshClient = new UserRefreshClient({
        clientId: 'client-id',
        clientSecret: 'client-secret',
        refreshToken: 'refresh-token',
      });
      const auth = new GoogleAuth({authClient: refreshClient});
      auth.defaultServicePath = 'spanner.googleapis.com';

      const scoped = auth.createScoped(['scope-b']);
      assert.notStrictEqual(scoped, auth);
      assert.strictEqual(scoped.defaultServicePath, undefined);
      assert.strictEqual(await scoped.getClient(), refreshClient);
    });

    it('should preserve projectId, universeDomain, and clientOptions without sharing mutations', async () => {
      const clientOptions = {
        eagerRefreshThresholdMillis: 123456,
        forceRefreshOnFailure: true,
      };
      const auth = new GoogleAuth({
        projectId: STUB_PROJECT,
        universeDomain: 'my-universe.example',
        clientOptions,
        credentials: privateJSON,
      });

      const scoped = auth.createScoped(['scope-b']);
      clientOptions.eagerRefreshThresholdMillis = 999;

      assert.strictEqual(await scoped.getProjectId(), STUB_PROJECT);
      assert.strictEqual(
        await scoped.getUniverseDomain(),
        'my-universe.example',
      );
      const client = await scoped.getClient();
      assert.strictEqual(client.eagerRefreshThresholdMillis, 123456);
      assert.strictEqual(client.forceRefreshOnFailure, true);
      assert.strictEqual(client.universeDomain, 'my-universe.example');
    });
  });
});
