/**
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/* eslint-disable @typescript-eslint/ban-ts-comment */
/* eslint-disable no-prototype-builtins */
/* eslint-disable @typescript-eslint/no-var-requires */

import assert from 'assert';
import * as path from 'path';
import * as sinon from 'sinon';
import fs, {mkdirSync, writeFileSync} from 'fs';
import * as fsp from 'fs/promises';
import {afterEach, describe, it, beforeEach} from 'mocha';

import {protobuf} from '../../src/index';
import {
  GoogleProtoFilesRoot,
  GrpcClient,
  GrpcClientOptions,
  GrpcModule,
} from '../../src/grpc';
import {ClientConfig} from '../../src/gax';
import {Compute, OAuth2Client, PassThroughClient} from 'google-auth-library';

function gaxGrpc(options?: GrpcClientOptions) {
  return new GrpcClient(options);
}

describe('grpc', () => {
  describe('grpcVersion', () => {
    it('holds the proper grpc version', () => {
      const grpcModule = '@grpc/grpc-js';
      const grpcVersion = require(`${grpcModule}/package.json`).version;
      assert.strictEqual(gaxGrpc().grpcVersion, grpcVersion);
    });

    it('returns unknown when grpc module is mocked', () => {
      const mockGrpc = {} as unknown as GrpcModule;
      assert.strictEqual(gaxGrpc({grpc: mockGrpc}).grpcVersion, '');
    });
  });

  describe('metadataBuilder', () => {
    const grpcClient = gaxGrpc();

    it('builds metadata', () => {
      const headers: {[name: string]: string} = {
        'X-Dummy-Header': 'Dummy value',
        'Other-Header': 'Other value',
        'X-Goog-Api-Client': 'gl-node/6.6.0 gccl/0.7.0 gax/0.11.0 grpc/1.1.0',
      };
      const builder = grpcClient.metadataBuilder(headers);
      const metadata = builder();
      for (const key in headers) {
        assert.deepStrictEqual(metadata.get(key), [headers[key]]);
      }
    });

    it('adds user metadata', () => {
      const headers = {
        'X-Dummy-Header': 'Dummy value',
        'Other-Header': 'Other value',
        'X-Goog-Api-Client': 'gl-node/6.6.0 gccl/0.7.0 gax/0.11.0 grpc/1.1.0',
      };
      const builder = grpcClient.metadataBuilder(headers);
      const abTesting: {} | null = null;
      const moreHeaders = {foo: 'bar'};
      const metadata = builder(abTesting!, moreHeaders);
      assert.deepStrictEqual(metadata.get('foo'), ['bar']);
    });

    it('does not override x-goog-api-client', () => {
      const headers = {
        'X-Dummy-Header': 'Dummy value',
        'Other-Header': 'Other value',
        'X-Goog-Api-Client': 'gl-node/6.6.0 gccl/0.7.0 gax/0.11.0 grpc/1.1.0',
      };
      const builder = grpcClient.metadataBuilder(headers);
      const abTesting: {} | null = null;
      const moreHeaders = {'x-GOOG-api-CLIENT': 'something else'};
      const metadata = builder(abTesting!, moreHeaders);
      assert.deepStrictEqual(metadata.get('x-goog-api-client'), [
        'gl-node/6.6.0 gccl/0.7.0 gax/0.11.0 grpc/1.1.0',
      ]);
    });

    it.skip('customize api-client header for A/B testing', () => {
      const headers = {
        'X-Goog-Api-Client': 'gl-node/nodeVersion gax/gaxVersion',
      };
      const builder = grpcClient.metadataBuilder(headers);
      let metadata = builder({retry: '1'});
      assert.deepStrictEqual(metadata.get('X-Goog-Api-Client'), [
        'gl-node/nodeVersion gax/gaxVersion gl-abkey1/retry gl-abval1/1',
      ]);

      metadata = builder({retry: '2'});
      assert.deepStrictEqual(metadata.get('X-Goog-Api-Client'), [
        'gl-node/nodeVersion gax/gaxVersion gl-abkey1/retry gl-abval1/2',
      ]);

      metadata = builder();
      assert.deepStrictEqual(metadata.get('X-Goog-Api-Client'), [
        'gl-node/nodeVersion gax/gaxVersion',
      ]);
    });
  });

  class DummyStub {
    constructor(
      public address: {},
      public creds: {},
      public options: {[index: string]: string | number | Function},
    ) {}
  }

  describe('constructSettings', () => {
    const grpcClient = gaxGrpc();
    const serviceConfig = {
      interfaces: {
        'google.fake.service': {
          methods: {
            method: {
              timeout_millis: 10,
            },
          },
        },
      },
    };

    afterEach(() => {
      delete process.env.GOOGLE_SDK_NODE_ENABLE_TRACING;
      delete process.env.GOOGLE_SDK_NODE_LOGGING;
    });

    it('constructs settings without telemetry options', () => {
      const settings = grpcClient.constructSettings(
        'google.fake.service',
        serviceConfig as unknown as ClientConfig,
        {} as unknown as ClientConfig,
        {},
      );
      assert.strictEqual(settings.method.timeout, 10);
      assert.strictEqual(settings.method.enableTelemetryTracing, undefined);
      assert.strictEqual(settings.method.enableTelemetryLogging, undefined);
      assert.strictEqual(
        settings.method.otherArgs.internalMethodName,
        undefined,
      );
    });

    it('constructs settings when enableTelemetryTracing: true is passed in client options', () => {
      const clientWithTracing = gaxGrpc({
        enableTelemetryTracing: true,
      });
      const settings = clientWithTracing.constructSettings(
        'google.fake.service',
        serviceConfig as unknown as ClientConfig,
        {} as unknown as ClientConfig,
        {},
      );
      assert.strictEqual(settings.method.timeout, 10);
      assert.strictEqual(settings.method.enableTelemetryTracing, true);
      assert.strictEqual(
        settings.method.otherArgs.internalMethodName,
        'method',
      );
    });

    it('constructs settings when GOOGLE_SDK_NODE_ENABLE_TRACING=true environment variable is set', () => {
      process.env.GOOGLE_SDK_NODE_ENABLE_TRACING = 'true';
      const settings = grpcClient.constructSettings(
        'google.fake.service',
        serviceConfig as unknown as ClientConfig,
        {} as unknown as ClientConfig,
        {},
      );
      assert.strictEqual(settings.method.timeout, 10);
      assert.strictEqual(settings.method.enableTelemetryTracing, true);
      assert.strictEqual(
        settings.method.otherArgs.internalMethodName,
        'method',
      );
    });

    it('constructs settings when enableTelemetryLogging: true is passed in client options', () => {
      const clientWithLogging = gaxGrpc({
        enableTelemetryLogging: true,
      });
      const settings = clientWithLogging.constructSettings(
        'google.fake.service',
        serviceConfig as unknown as ClientConfig,
        {} as unknown as ClientConfig,
        {},
      );
      assert.strictEqual(settings.method.timeout, 10);
      assert.strictEqual(settings.method.enableTelemetryLogging, true);
      assert.strictEqual(
        settings.method.otherArgs.internalMethodName,
        'method',
      );
    });

    it('accepts legacy 6-argument constructSettings calls while ignoring internalTelemetryInfo', () => {
      const legacyTelemetryInfo = {
        gcpClientService: 'fake',
        gcpVersion: 'v1',
        gcpRepo: 'googleapis/google-cloud-node',
        gcpArtifact: '@google-cloud/fake',
      };
      const settings = grpcClient.constructSettings(
        'google.fake.service',
        serviceConfig as unknown as ClientConfig,
        {} as unknown as ClientConfig,
        {},
        true,
        legacyTelemetryInfo,
      );
      assert.strictEqual(settings.method.timeout, 10);
      assert.strictEqual(settings.method.enableTelemetryTracing, true);
      assert.strictEqual(
        settings.method.otherArgs.internalTelemetryInfo,
        undefined,
      );
      assert.strictEqual(
        settings.method.otherArgs.internalMethodName,
        'method',
      );
    });

    it('captures GAPIC auth.defaultServicePath as canonical url.domain across default, emulator, and merged settings', () => {
      const {
        resolveEndpointAndDomain,
        resolveStaticTraceContext,
      } = require('../../src/observability/contextUtil');
      const kmsConfig = {
        interfaces: {
          'google.cloud.kms.v1.KeyManagementService': {
            methods: {GetKeyRing: {timeout_millis: 10}},
          },
        },
      };

      const defaultClient = gaxGrpc({
        servicePath: 'cloudkms.googleapis.com',
        port: 443,
      });
      defaultClient.auth.defaultServicePath = 'cloudkms.googleapis.com';
      const defaultSettings = defaultClient.constructSettings(
        'google.cloud.kms.v1.KeyManagementService',
        kmsConfig as unknown as ClientConfig,
        {} as unknown as ClientConfig,
        {},
      );
      assert.deepStrictEqual(
        resolveEndpointAndDomain(
          {
            clientName: 'KeyManagementServiceClient',
            methodName: 'GetKeyRing',
            rpcType: 'grpc',
          },
          resolveStaticTraceContext(defaultSettings.getKeyRing.merge()),
          443,
        ),
        {
          rawAddress: 'cloudkms.googleapis.com',
          rawPort: 443,
          urlDomain: 'cloudkms.googleapis.com',
        },
      );

      const emulatorClient = gaxGrpc({
        servicePath: '127.0.0.1',
        port: 8080,
      });
      emulatorClient.auth.defaultServicePath = 'cloudkms.googleapis.com';
      const emulatorSettings = emulatorClient.constructSettings(
        'google.cloud.kms.v1.KeyManagementService',
        kmsConfig as unknown as ClientConfig,
        {} as unknown as ClientConfig,
        {},
      );
      assert.deepStrictEqual(
        resolveEndpointAndDomain(
          {
            clientName: 'KeyManagementServiceClient',
            methodName: 'GetKeyRing',
            rpcType: 'grpc',
          },
          resolveStaticTraceContext(
            emulatorSettings.getKeyRing.merge({timeout: 50}),
          ),
          443,
        ),
        {
          rawAddress: '127.0.0.1',
          rawPort: 8080,
          urlDomain: 'cloudkms.googleapis.com',
        },
      );
    });
  });

  describe('createStub', () => {
    let grpcClient: GrpcClient;
    const dummyChannelCreds = {channelCreds: 'dummyChannelCreds'};
    const stubAuth = {getClient: sinon.stub(), getUniverseDomain: sinon.stub()};
    const stubGrpc = {
      credentials: {
        createSsl: sinon.stub(),
        combineChannelCredentials: sinon.stub(),
        createFromGoogleCredential: sinon.stub(),
      },
    };

    beforeEach(() => {
      const dummyAuth = new PassThroughClient();
      dummyAuth.getRequestHeaders = async () => {
        return new Headers(dummyChannelCreds);
      };

      const dummySslCreds = {sslCreds: 'dummySslCreds'};
      const dummyGrpcAuth = {grpcAuth: 'dummyGrpcAuth'};
      stubAuth.getClient.reset();
      stubGrpc.credentials.createSsl.reset();
      stubGrpc.credentials.combineChannelCredentials.reset();
      stubGrpc.credentials.createFromGoogleCredential.reset();

      stubAuth.getClient.resolves(dummyAuth);
      stubAuth.getUniverseDomain.resolves('googleapis.com');
      stubGrpc.credentials.createSsl.returns(dummySslCreds);
      stubGrpc.credentials.createFromGoogleCredential.returns(dummyGrpcAuth);
      stubGrpc.credentials.combineChannelCredentials
        .withArgs(dummySslCreds, dummyGrpcAuth)
        .returns(dummyChannelCreds);
      grpcClient = gaxGrpc({
        auth: stubAuth,
        grpc: stubGrpc,
      } as unknown as GrpcClientOptions);
    });

    it('creates a stub', async () => {
      const opts = {servicePath: 'foo.example.com', port: 443};
      // @ts-ignore
      const stub = await grpcClient.createStub(DummyStub, opts);
      assert(stub instanceof DummyStub);
      assert.strictEqual(stub.address, 'foo.example.com:443');
      assert.deepStrictEqual(stub.creds, dummyChannelCreds);
      assert.deepStrictEqual(stub.options, {
        'grpc.max_receive_message_length': -1,
        'grpc.max_send_message_length': -1,
        'grpc.initial_reconnect_backoff_ms': 1000,
      });
    });

    it('validates universe domain if set', async () => {
      stubAuth.getClient.resolves(new OAuth2Client());
      const opts = {
        servicePath: 'foo.example.com',
        port: 443,
        universeDomain: 'example.com',
      };
      await assert.rejects(
        // @ts-ignore
        grpcClient.createStub(DummyStub, opts),
        /configured universe domain/,
      );
    });

    it('validates universe domain if unset', async () => {
      stubAuth.getClient.resolves(new OAuth2Client());
      const opts = {servicePath: 'foo.example.com', port: 443};
      stubAuth.getUniverseDomain.reset();
      stubAuth.getUniverseDomain.resolves('example.com');
      await assert.rejects(
        // @ts-ignore
        grpcClient.createStub(DummyStub, opts),
        /configured universe domain/,
      );
    });

    it('skips universe validation for Compute, PassThroughClient, and missing ADC', async () => {
      stubAuth.getUniverseDomain.resetHistory();
      stubAuth.getClient.resolves(new Compute());
      // @ts-ignore
      await grpcClient.createStub(DummyStub, {
        servicePath: 'foo.example.com',
        port: 443,
        universeDomain: 'example.com',
      });
      assert.strictEqual(stubAuth.getUniverseDomain.callCount, 0);

      stubAuth.getClient.resolves(new PassThroughClient());
      // @ts-ignore
      await grpcClient.createStub(DummyStub, {
        servicePath: 'foo.example.com',
        port: 443,
        universeDomain: 'example.com',
      });
      assert.strictEqual(stubAuth.getUniverseDomain.callCount, 0);

      const adcError = new Error('Could not load the default credentials');
      stubAuth.getClient.rejects(adcError);
      await assert.rejects(
        // @ts-ignore
        grpcClient.createStub(DummyStub, {
          servicePath: 'foo.example.com',
          port: 443,
          universeDomain: 'example.com',
        }),
        /Could not load the default credentials/,
      );
      assert.strictEqual(stubAuth.getUniverseDomain.callCount, 0);
    });

    it('strips universeDomain before constructing GoogleAuth', async () => {
      const oauthClient = new OAuth2Client({universeDomain: 'googleapis.com'});
      const clientOpts: GrpcClientOptions = {
        authClient: oauthClient,
        universeDomain: 'example.com',
        grpc: stubGrpc as unknown as GrpcModule,
      };
      const client = gaxGrpc(clientOpts);
      assert.strictEqual(clientOpts.universeDomain, 'example.com');
      assert.strictEqual(
        await client.auth.getUniverseDomain(),
        'googleapis.com',
      );
      await assert.rejects(
        // @ts-ignore
        client.createStub(DummyStub, {
          servicePath: 'foo.example.com',
          port: 443,
          universeDomain: 'example.com',
        }),
        /configured universe domain \(example\.com\) does not match.*\(googleapis\.com\)/,
      );
    });

    it('preserves universeDomain only when apiKey is the sole auth option', async () => {
      const apiKeyClient = gaxGrpc({
        apiKey: 'my-api-key',
        projectId: 'test-project',
        universeDomain: 'example.com',
        grpc: stubGrpc as unknown as GrpcModule,
      });
      assert.strictEqual(
        await apiKeyClient.auth.getUniverseDomain(),
        'example.com',
      );
      // @ts-ignore
      const stub = await apiKeyClient.createStub(DummyStub, {
        servicePath: 'foo.example.com',
        port: 443,
        universeDomain: 'example.com',
      });
      assert(stub instanceof DummyStub);

      const mixedClient = gaxGrpc({
        apiKey: 'my-api-key',
        authClient: new OAuth2Client({universeDomain: 'googleapis.com'}),
        universeDomain: 'example.com',
        grpc: stubGrpc as unknown as GrpcModule,
      });
      assert.strictEqual(
        await mixedClient.auth.getUniverseDomain(),
        'googleapis.com',
      );

      const explicitClientOpts = gaxGrpc({
        apiKey: 'my-api-key',
        projectId: 'test-project',
        clientOptions: {universeDomain: 'googleapis.com'},
        universeDomain: 'example.com',
        grpc: stubGrpc as unknown as GrpcModule,
      });
      assert.strictEqual(
        await explicitClientOpts.auth.getUniverseDomain(),
        'googleapis.com',
      );
    });

    it('handles clientOptions apiKey and universe fields without mutating caller clientOptions', async () => {
      const nestedApiKeyOptions = {apiKey: 'test-key'};
      const nestedApiKeyClient = gaxGrpc({
        clientOptions: nestedApiKeyOptions,
        universeDomain: 'example.com',
        grpc: stubGrpc as unknown as GrpcModule,
      });
      assert.deepStrictEqual(nestedApiKeyOptions, {apiKey: 'test-key'});
      assert.strictEqual(
        await nestedApiKeyClient.auth.getUniverseDomain(),
        'example.com',
      );
      // @ts-ignore
      const stub = await nestedApiKeyClient.createStub(DummyStub, {
        servicePath: 'foo.example.com',
        port: 443,
      });
      assert(stub instanceof DummyStub);

      const legacyClientOptions = {universe_domain: 'other.example.com'};
      const legacyClient = gaxGrpc({
        apiKey: 'test-key',
        clientOptions: legacyClientOptions,
        universeDomain: 'example.com',
        grpc: stubGrpc,
      } as unknown as GrpcClientOptions);
      assert.deepStrictEqual(legacyClientOptions, {
        universe_domain: 'other.example.com',
      });
      assert.strictEqual(
        await legacyClient.auth.getUniverseDomain(),
        'other.example.com',
      );
      await assert.rejects(
        // @ts-ignore
        legacyClient.createStub(DummyStub, {
          servicePath: 'foo.example.com',
          port: 443,
        }),
        /configured universe domain \(example\.com\) does not match.*\(other\.example\.com\)/,
      );

      const emptyUniverseOptions = {universeDomain: ''};
      const emptyUniverseClient = gaxGrpc({
        apiKey: 'test-key',
        clientOptions: emptyUniverseOptions,
        universeDomain: 'example.com',
        grpc: stubGrpc as unknown as GrpcModule,
      });
      assert.deepStrictEqual(emptyUniverseOptions, {universeDomain: ''});
      assert.strictEqual(
        await emptyUniverseClient.auth.getUniverseDomain(),
        '',
      );
    });

    it('validates snake_case universe_domain and rejects conflicting options', async () => {
      stubAuth.getClient.resolves(new OAuth2Client());
      await assert.rejects(
        // @ts-ignore
        grpcClient.createStub(DummyStub, {
          servicePath: 'foo.example.com',
          port: 443,
          universe_domain: 'example.com',
        }),
        /configured universe domain \(example\.com\)/,
      );
      await assert.rejects(
        // @ts-ignore
        grpcClient.createStub(DummyStub, {
          servicePath: 'foo.example.com',
          port: 443,
          universeDomain: 'example.com',
          universe_domain: 'other.example.com',
        }),
        /Please set either universe_domain or universeDomain, but not both/,
      );
    });

    it('validates GOOGLE_CLOUD_UNIVERSE_DOMAIN and treats empty env var as unset', async () => {
      stubAuth.getClient.resolves(new OAuth2Client());
      const saved = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      try {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env.example.com';
        await assert.rejects(
          // @ts-ignore
          grpcClient.createStub(DummyStub, {
            servicePath: 'foo.example.com',
            port: 443,
          }),
          /configured universe domain \(env\.example\.com\)/,
        );

        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '';
        // @ts-ignore
        const stub = await grpcClient.createStub(DummyStub, {
          servicePath: 'foo.example.com',
          port: 443,
        });
        assert(stub instanceof DummyStub);
      } finally {
        if (saved === undefined) {
          delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
        } else {
          process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = saved;
        }
      }
    });

    it('rejects an explicit empty universeDomain option', async () => {
      await assert.rejects(
        // @ts-ignore
        grpcClient.createStub(DummyStub, {
          servicePath: 'foo.example.com',
          port: 443,
          universeDomain: '',
        }),
        /universe domain cannot be empty/,
      );
    });

    describe('universeDomain constructor and createStub inheritance', () => {
      let savedUniverseEnv: string | undefined;
      let savedUseClientCert: string | undefined;
      let savedUseMtlsEndpoint: string | undefined;

      beforeEach(() => {
        savedUniverseEnv = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
        savedUseClientCert = process.env.GOOGLE_API_USE_CLIENT_CERTIFICATE;
        savedUseMtlsEndpoint = process.env.GOOGLE_API_USE_MTLS_ENDPOINT;
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
        delete process.env.GOOGLE_API_USE_CLIENT_CERTIFICATE;
        delete process.env.GOOGLE_API_USE_MTLS_ENDPOINT;
      });

      afterEach(() => {
        if (savedUniverseEnv === undefined) {
          delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
        } else {
          process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = savedUniverseEnv;
        }
        if (savedUseClientCert === undefined) {
          delete process.env.GOOGLE_API_USE_CLIENT_CERTIFICATE;
        } else {
          process.env.GOOGLE_API_USE_CLIENT_CERTIFICATE = savedUseClientCert;
        }
        if (savedUseMtlsEndpoint === undefined) {
          delete process.env.GOOGLE_API_USE_MTLS_ENDPOINT;
        } else {
          process.env.GOOGLE_API_USE_MTLS_ENDPOINT = savedUseMtlsEndpoint;
        }
      });

      it('accepts universe_domain in constructor and propagates it to createStub and apiKey auth', async () => {
        stubAuth.getClient.resolves(new OAuth2Client());
        stubAuth.getUniverseDomain.resolves('googleapis.com');
        const legacyClient = gaxGrpc({
          auth: stubAuth,
          grpc: stubGrpc,
          universe_domain: 'example.com',
        } as unknown as GrpcClientOptions);
        await assert.rejects(
          // @ts-ignore
          legacyClient.createStub(DummyStub, {
            servicePath: 'foo.example.com',
            port: 443,
          }),
          /configured universe domain \(example\.com\) does not match.*\(googleapis\.com\)/,
        );

        const apiKeyLegacyClient = gaxGrpc({
          apiKey: 'my-api-key',
          projectId: 'test-project',
          universe_domain: 'example.com',
          grpc: stubGrpc,
        } as unknown as GrpcClientOptions);
        assert.strictEqual(
          await apiKeyLegacyClient.auth.getUniverseDomain(),
          'example.com',
        );
        // @ts-ignore
        const stub = await apiKeyLegacyClient.createStub(DummyStub, {
          servicePath: 'foo.example.com',
          port: 443,
        });
        assert(stub instanceof DummyStub);
      });

      it('throws synchronously in constructor on empty or conflicting universe domain options', () => {
        assert.throws(
          () =>
            gaxGrpc({
              universeDomain: '',
              grpc: stubGrpc as unknown as GrpcModule,
            }),
          /The universe domain cannot be empty\./,
        );
        assert.throws(
          () =>
            gaxGrpc({
              universe_domain: '',
              grpc: stubGrpc,
            } as unknown as GrpcClientOptions),
          /The universe domain cannot be empty\./,
        );
        assert.throws(
          () =>
            gaxGrpc({
              universeDomain: null as unknown as string,
              grpc: stubGrpc as unknown as GrpcModule,
            }),
          /universe domain cannot be empty/,
        );
        assert.throws(
          () =>
            gaxGrpc({
              universe_domain: null,
              grpc: stubGrpc,
            } as unknown as GrpcClientOptions),
          /universe domain cannot be empty/,
        );
        assert.throws(
          () =>
            gaxGrpc({
              universeDomain: 'a.example.com',
              universe_domain: 'b.example.com',
              grpc: stubGrpc,
            } as unknown as GrpcClientOptions),
          /Please set either universe_domain or universeDomain, but not both\./,
        );
      });

      it('rejects null universe domain options in createStub without clearing inherited universeDomain', async () => {
        stubAuth.getClient.resolves(new OAuth2Client());
        stubAuth.getUniverseDomain.resolves('googleapis.com');
        const inheritedClient = gaxGrpc({
          auth: stubAuth,
          grpc: stubGrpc,
          universeDomain: 'example.com',
        } as unknown as GrpcClientOptions);
        await assert.rejects(
          // @ts-ignore
          inheritedClient.createStub(DummyStub, {
            servicePath: 'foo.example.com',
            port: 443,
            universeDomain: null,
          }),
          /universe domain cannot be empty/,
        );
        await assert.rejects(
          // @ts-ignore
          inheritedClient.createStub(DummyStub, {
            servicePath: 'foo.example.com',
            port: 443,
            universe_domain: null,
          }),
          /universe domain cannot be empty/,
        );
        await assert.rejects(
          // @ts-ignore
          inheritedClient.createStub(DummyStub, {
            servicePath: 'foo.example.com',
            port: 443,
          }),
          /configured universe domain \(example\.com\) does not match.*\(googleapis\.com\)/,
        );
      });

      it('accepts matching universeDomain and universe_domain in constructor', async () => {
        stubAuth.getClient.resolves(new OAuth2Client());
        stubAuth.getUniverseDomain.resolves('example.com');
        const client = gaxGrpc({
          auth: stubAuth,
          grpc: stubGrpc,
          universeDomain: 'example.com',
          universe_domain: 'example.com',
        } as unknown as GrpcClientOptions);
        const opts: {
          servicePath: string;
          port: number;
          universeDomain?: string;
        } = {
          servicePath: 'foo.example.com',
          port: 443,
        };
        // @ts-ignore
        const stub = await client.createStub(DummyStub, opts);
        assert(stub instanceof DummyStub);
        assert.strictEqual(opts.universeDomain, 'example.com');
      });

      it('does not snapshot GOOGLE_CLOUD_UNIVERSE_DOMAIN when unset in constructor', async () => {
        stubAuth.getClient.resolves(new OAuth2Client());
        stubAuth.getUniverseDomain.resolves('googleapis.com');

        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env.example.com';
        const clientBuiltWithEnv = gaxGrpc({
          auth: stubAuth,
          grpc: stubGrpc,
        } as unknown as GrpcClientOptions);
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
        // @ts-ignore
        const stub = await clientBuiltWithEnv.createStub(DummyStub, {
          servicePath: 'foo.googleapis.com',
          port: 443,
        });
        assert(stub instanceof DummyStub);

        const clientBuiltWithoutEnv = gaxGrpc({
          auth: stubAuth,
          grpc: stubGrpc,
        } as unknown as GrpcClientOptions);
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'late.example.com';
        await assert.rejects(
          // @ts-ignore
          clientBuiltWithoutEnv.createStub(DummyStub, {
            servicePath: 'foo.example.com',
            port: 443,
          }),
          /configured universe domain \(late\.example\.com\) does not match.*\(googleapis\.com\)/,
        );
      });

      it('inherits constructor universeDomain in createStub for auth validation', async () => {
        stubAuth.getClient.resolves(new OAuth2Client());
        stubAuth.getUniverseDomain.resolves('googleapis.com');
        const client = gaxGrpc({
          auth: stubAuth,
          grpc: stubGrpc,
          universeDomain: 'example.com',
        } as unknown as GrpcClientOptions);
        await assert.rejects(
          // @ts-ignore
          client.createStub(DummyStub, {
            servicePath: 'foo.example.com',
            port: 443,
          }),
          /configured universe domain \(example\.com\) does not match.*\(googleapis\.com\)/,
        );

        stubAuth.getUniverseDomain.resolves('example.com');
        const opts: {
          servicePath: string;
          port: number;
          universeDomain?: string;
        } = {
          servicePath: 'foo.example.com',
          port: 443,
        };
        // @ts-ignore
        const stub = await client.createStub(DummyStub, opts);
        assert(stub instanceof DummyStub);
        assert.strictEqual(opts.universeDomain, 'example.com');
      });

      it('inherits constructor universeDomain in createStub for mTLS certificate and endpoint guards', async () => {
        const client = gaxGrpc({
          auth: stubAuth,
          grpc: stubGrpc,
          universeDomain: 'example.com',
        } as unknown as GrpcClientOptions);

        process.env.GOOGLE_API_USE_CLIENT_CERTIFICATE = 'true';
        await assert.rejects(
          // @ts-ignore
          client.createStub(DummyStub, {
            servicePath: 'foo.example.com',
            port: 443,
          }),
          /mTLS is not supported outside of googleapis\.com universe domain\./,
        );

        delete process.env.GOOGLE_API_USE_CLIENT_CERTIFICATE;
        process.env.GOOGLE_API_USE_MTLS_ENDPOINT = 'always';
        // @ts-ignore
        const stub = await client.createStub(DummyStub, {
          servicePath: 'foo.googleapis.com',
          port: 443,
        });
        assert.strictEqual(
          (stub as unknown as DummyStub).address,
          'foo.googleapis.com:443',
        );
      });

      it('allows explicit stub universeDomain or universe_domain to override constructor universeDomain', async () => {
        stubAuth.getClient.resolves(new OAuth2Client());
        stubAuth.getUniverseDomain.resolves('googleapis.com');
        const client = gaxGrpc({
          auth: stubAuth,
          grpc: stubGrpc,
          universeDomain: 'example.com',
        } as unknown as GrpcClientOptions);

        // @ts-ignore
        const overrideStub = await client.createStub(DummyStub, {
          servicePath: 'foo.googleapis.com',
          port: 443,
          universeDomain: 'googleapis.com',
        });
        assert(overrideStub instanceof DummyStub);

        // @ts-ignore
        const legacyStub = await client.createStub(DummyStub, {
          servicePath: 'foo.googleapis.com',
          port: 443,
          universe_domain: 'googleapis.com',
        });
        assert(legacyStub instanceof DummyStub);
      });

      it('allows explicit constructor universeDomain googleapis.com to override GOOGLE_CLOUD_UNIVERSE_DOMAIN env var', async () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env.example.com';
        stubAuth.getClient.resolves(new OAuth2Client());
        stubAuth.getUniverseDomain.resolves('googleapis.com');
        const client = gaxGrpc({
          auth: stubAuth,
          grpc: stubGrpc,
          universeDomain: 'googleapis.com',
        } as unknown as GrpcClientOptions);
        const opts: {
          servicePath: string;
          port: number;
          universeDomain?: string;
        } = {
          servicePath: 'foo.googleapis.com',
          port: 443,
        };
        // @ts-ignore
        const stub = await client.createStub(DummyStub, opts);
        assert(stub instanceof DummyStub);
        assert.strictEqual(opts.universeDomain, 'googleapis.com');
      });

      it('rejects apiKey universe mismatches from env var or stub override', async () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env.example.com';
        const envApiKeyClient = gaxGrpc({
          apiKey: 'k',
          grpc: stubGrpc as unknown as GrpcModule,
        });
        await assert.rejects(
          // @ts-ignore
          envApiKeyClient.createStub(DummyStub, {
            servicePath: 'foo.env.example.com',
            port: 443,
          }),
          /configured universe domain \(env\.example\.com\) does not match.*\(googleapis\.com\)/,
        );
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;

        const scopedApiKeyClient = gaxGrpc({
          apiKey: 'k',
          universeDomain: 'a.example.com',
          grpc: stubGrpc as unknown as GrpcModule,
        });
        await assert.rejects(
          // @ts-ignore
          scopedApiKeyClient.createStub(DummyStub, {
            servicePath: 's.b.example.com',
            port: 443,
            universeDomain: 'b.example.com',
          }),
          /configured universe domain \(b\.example\.com\) does not match.*\(a\.example\.com\)/,
        );
      });

      it('covers empty universe_domain, explicit undefined override, env mTLS guard, sslCreds skip, and credentials with universe_domain', async () => {
        stubAuth.getClient.resolves(new OAuth2Client());
        stubAuth.getUniverseDomain.resolves('googleapis.com');
        const inheritedClient = gaxGrpc({
          auth: stubAuth,
          grpc: stubGrpc,
          universeDomain: 'example.com',
        } as unknown as GrpcClientOptions);

        await assert.rejects(
          // @ts-ignore
          inheritedClient.createStub(DummyStub, {
            servicePath: 'foo.example.com',
            port: 443,
            universe_domain: '',
          }),
          /universe domain cannot be empty/,
        );

        await assert.rejects(
          // @ts-ignore
          inheritedClient.createStub(DummyStub, {
            servicePath: 'foo.example.com',
            port: 443,
            universeDomain: undefined,
          }),
          /configured universe domain \(example\.com\) does not match.*\(googleapis\.com\)/,
        );

        // @ts-ignore
        const sslStub = await inheritedClient.createStub(DummyStub, {
          servicePath: 'foo.example.com',
          port: 443,
          sslCreds: dummyChannelCreds,
        });
        assert(sslStub instanceof DummyStub);

        const defaultClient = gaxGrpc({
          auth: stubAuth,
          grpc: stubGrpc,
        } as unknown as GrpcClientOptions);
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env.example.com';
        process.env.GOOGLE_API_USE_CLIENT_CERTIFICATE = 'true';
        await assert.rejects(
          // @ts-ignore
          defaultClient.createStub(DummyStub, {
            servicePath: 'foo.env.example.com',
            port: 443,
          }),
          /mTLS is not supported outside of googleapis\.com universe domain\./,
        );
        delete process.env.GOOGLE_API_USE_CLIENT_CERTIFICATE;
        process.env.GOOGLE_API_USE_MTLS_ENDPOINT = 'always';
        stubAuth.getUniverseDomain.resolves('env.example.com');
        // @ts-ignore
        const nonMtlsStub = await defaultClient.createStub(DummyStub, {
          servicePath: 'foo.googleapis.com',
          port: 443,
        });
        assert.strictEqual(
          (nonMtlsStub as unknown as DummyStub).address,
          'foo.googleapis.com:443',
        );
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;

        const credClient = gaxGrpc({
          credentials: {
            client_email: 'test@example.iam.gserviceaccount.com',
            private_key: 'fake-key',
          },
          universe_domain: 'example.com',
          grpc: stubGrpc,
        } as unknown as GrpcClientOptions);
        assert.strictEqual(
          await credClient.auth.getUniverseDomain(),
          'googleapis.com',
        );
      });
    });

    it('supports optional parameters', async () => {
      const opts = {
        servicePath: 'foo.example.com',
        port: 443,
        'grpc.max_send_message_length': 10 * 1024 * 1024,
        'grpc.initial_reconnect_backoff_ms': 10000,
        other_dummy_options: 'test',
        'grpc.callInvocationTransformer': () => {
          return 42;
        },
        'grpc.channelFactoryOverride': () => {},
        'grpc.gcpApiConfig': {},
        'grpc-node.max_session_memory': 10,
      };
      // @ts-ignore
      const stub = await grpcClient.createStub(DummyStub, opts);
      assert(stub instanceof DummyStub);
      assert.strictEqual(stub.address, 'foo.example.com:443');
      assert.deepStrictEqual(stub.creds, dummyChannelCreds);
      [
        'grpc.max_send_message_length',
        'grpc.initial_reconnect_backoff_ms',
        'grpc.max_receive_message_length', // added by createStub
        'callInvocationTransformer', // note: no grpc. prefix for grpc-gcp options
        'channelFactoryOverride',
        'gcpApiConfig',
        'grpc-node.max_session_memory',
      ].forEach(k => {
        assert(stub.options.hasOwnProperty(k));
      });
      // check values
      const dummyStub = stub as unknown as DummyStub;
      assert.strictEqual(
        dummyStub.options['grpc.max_send_message_length'],
        10 * 1024 * 1024,
      );
      assert.strictEqual(
        (dummyStub.options['callInvocationTransformer'] as Function)(),
        42,
      );
      assert.strictEqual(dummyStub.options['grpc-node.max_session_memory'], 10);
      ['servicePath', 'port', 'other_dummy_options'].forEach(k => {
        assert.strictEqual(stub.options.hasOwnProperty(k), false);
      });
    });

    it('supports the older grpc options logic for compatibility', async () => {
      const opts = {
        servicePath: 'foo.example.com',
        port: 443,
        'grpc.grpc.max_send_message_length': 10 * 1024 * 1024,
      };
      // @ts-ignore
      const stub = await grpcClient.createStub(DummyStub, opts);
      assert(stub instanceof DummyStub);
      [
        'grpc.max_send_message_length',
        'grpc.max_receive_message_length', // added by createStub
      ].forEach(k => {
        assert(stub.options.hasOwnProperty(k));
      });
      ['servicePath', 'port'].forEach(k => {
        assert.strictEqual(stub.options.hasOwnProperty(k), false);
      });
    });

    it('makes it possible to override grpc.max_receive_message_length', async () => {
      const opts = {
        servicePath: 'foo.example.com',
        port: 443,
        'grpc.max_receive_message_length': 10 * 1024 * 1024,
      };
      // @ts-ignore
      const stub = await grpcClient.createStub(DummyStub, opts);
      assert(stub instanceof DummyStub);
      assert(stub.options.hasOwnProperty('grpc.max_receive_message_length'));
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ['servicePath', 'port'].forEach(k => {
        assert.strictEqual(stub.options.hasOwnProperty(k), false);
      });
      const dummyStub = stub as unknown as DummyStub;
      assert.strictEqual(
        dummyStub.options['grpc.max_receive_message_length'],
        10 * 1024 * 1024,
      );
    });

    it('uses the passed grpc channel credentials', async () => {
      const customCreds = {channelCreds: 'custom'};
      const opts = {
        servicePath: 'foo.example.com',
        port: 443,
        sslCreds: customCreds,
      };
      // @ts-ignore
      const stub = await grpcClient.createStub(DummyStub, opts);
      assert(stub instanceof DummyStub);
      assert.strictEqual(stub.address, 'foo.example.com:443');
      assert.deepStrictEqual(stub.creds, customCreds);
      assert.strictEqual(stubAuth.getClient.callCount, 0);
      const credentials = stubGrpc.credentials;
      assert.strictEqual(credentials.createSsl.callCount, 0);
      assert.strictEqual(credentials.combineChannelCredentials.callCount, 0);
      assert.strictEqual(credentials.createFromGoogleCredential.callCount, 0);
    });
  });

  describe('loadProto', () => {
    const grpcClient = gaxGrpc();
    const TEST_FILE = path.join(
      'google',
      'example',
      'library',
      'v1',
      'library.proto',
    );
    const TEST_FILE_NO_DEPS = path.join(
      'google',
      'example',
      'library',
      'v1',
      'test.proto',
    );
    const TEST_PATH = path.resolve(__dirname, '..', '..', 'test', 'fixtures');
    const TEST_JSON = path.resolve(
      __dirname,
      '..',
      '..',
      'test',
      'fixtures',
      'library.json',
    );

    it('should load the test file', () => {
      // no-any disabled because if the accessed fields are non-existent, this
      // test will fail anyway.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const protos = grpcClient.loadProto(TEST_PATH, TEST_FILE) as any;
      assert.strictEqual(
        typeof protos.google.example.library.v1.LibraryService,
        'function',
      );
    });

    it('should load the test file as JSON', () => {
      // no-any disabled because if the accessed fields are non-existent, this
      // test will fail anyway.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const protos = grpcClient.loadProtoJSON(require(TEST_JSON)) as any;
      assert.strictEqual(
        typeof protos.google.example.library.v1.LibraryService,
        'function',
      );
    });

    it('should load the test file with no dependencies using single parameter syntax', () => {
      // no-any disabled because if the accessed fields are non-existent, this
      // test will fail anyway.
      const protos = grpcClient.loadProto(
        path.join(TEST_PATH, TEST_FILE_NO_DEPS),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ) as any;
      assert(protos.test.TestMessage);
    });

    it('should load a common proto', () => {
      const nonExistentDir = path.join(__dirname, 'nonexistent', 'dir');
      const iamService = path.join('google', 'iam', 'v1', 'iam_policy.proto');
      // no-any disabled because if the accessed fields are non-existent, this
      // test will fail anyway.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const protos = grpcClient.loadProto(nonExistentDir, iamService) as any;
      assert.strictEqual(typeof protos.google.iam.v1.IAMPolicy, 'function');
    });

    it('should be able to load no files', () => {
      const protos = grpcClient.loadProto('.', []);
      assert.deepStrictEqual(protos, {});
    });

    it('should load multiple files', () => {
      const iamService = path.join('google', 'iam', 'v1', 'iam_policy.proto');
      // no-any disabled because if the accessed fields are non-existent, this
      // test will fail anyway.
      const protos = grpcClient.loadProto(TEST_PATH, [
        TEST_FILE,
        iamService,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ]) as any;
      assert.strictEqual(
        typeof protos.google.example.library.v1.LibraryService,
        'function',
      );
      assert.strictEqual(typeof protos.google.iam.v1.IAMPolicy, 'function');
    });

    it('should emit an error for not found proto', () => {
      const nonExistentDir = path.join(__dirname, 'nonexistent', 'dir');
      const nonExistentFile = 'nonexistent.proto';
      assert.throws(
        grpcClient.loadProto.bind(null, nonExistentDir, nonExistentFile),
      );
    });

    it('should cache the loaded proto', () => {
      const proto1 = grpcClient.loadProto(TEST_PATH, TEST_FILE);
      const proto2 = grpcClient.loadProto(TEST_PATH, TEST_FILE);
      assert.strictEqual(proto1, proto2);
    });

    it('should cache the loaded JSON proto', () => {
      const proto1 = grpcClient.loadProtoJSON(require(TEST_JSON));
      const proto2 = grpcClient.loadProtoJSON(require(TEST_JSON));
      assert.strictEqual(proto1, proto2);
    });

    it('should not take proto from cache if parameters differ', () => {
      const iamService = path.join('google', 'iam', 'v1', 'iam_policy.proto');
      const proto1 = grpcClient.loadProto(TEST_PATH, TEST_FILE);
      const proto2 = grpcClient.loadProto(TEST_PATH, iamService);
      assert.notStrictEqual(proto1, proto2);
    });

    it('should ignore cache if asked', () => {
      const proto1 = grpcClient.loadProto(
        TEST_PATH,
        TEST_FILE,
        /*ignoreCache:*/ true,
      );
      const proto2 = grpcClient.loadProto(
        TEST_PATH,
        TEST_FILE,
        /*ignoreCache:*/ true,
      );
      assert.notStrictEqual(proto1, proto2);
    });

    it('should ignore cache if asked for JSON protos', () => {
      const proto1 = grpcClient.loadProtoJSON(
        require(TEST_JSON),
        /*ignoreCache:*/ true,
      );
      const proto2 = grpcClient.loadProtoJSON(
        require(TEST_JSON),
        /*ignoreCache:*/ true,
      );
      assert.notStrictEqual(proto1, proto2);
    });

    it('should clear the proto cache if asked', () => {
      const proto1 = grpcClient.loadProto(TEST_PATH, TEST_FILE);
      GrpcClient.clearProtoCache();
      const proto2 = grpcClient.loadProto(TEST_PATH, TEST_FILE);
      assert.notStrictEqual(proto1, proto2);
    });
  });

  describe('GoogleProtoFilesRoot', () => {
    const FIXTURES_DIR = path.join(
      path.resolve(__dirname, '../../test'),
      'fixtures',
      'google',
      'example',
      'library',
      'v1',
    );
    const TEST_FILE = path.join(FIXTURES_DIR, 'library.proto');
    const NON_EXISTENT_FILE = path.join(
      __dirname,
      'does',
      'not',
      'exist.proto',
    );
    const MISSING_INCLUDE_FILE = path.join(
      FIXTURES_DIR,
      'missing_include.proto',
    );

    describe('use with protobufjs load', () => {
      it('should not be able to load test file using protobufjs directly', async () => {
        await assert.rejects(protobuf.load(TEST_FILE));
      });

      it('should load a test file', async () => {
        const root = await protobuf.load(TEST_FILE, new GoogleProtoFilesRoot());
        assert(root instanceof protobuf.Root);
        assert(
          root.lookup('google.example.library.v1.LibraryService') instanceof
            protobuf.Service,
        );
        assert(root.lookup('test.TestMessage') instanceof protobuf.Type);
      });

      it('should fail trying to load a non existent file.', async () => {
        await assert.rejects(
          protobuf.load(NON_EXISTENT_FILE, new GoogleProtoFilesRoot()),
        );
      });

      it('should fail loading a file with a missing include.', async () => {
        await assert.rejects(
          protobuf.load(MISSING_INCLUDE_FILE, new GoogleProtoFilesRoot()),
        );
      });
    });

    describe('use with protobufjs loadSync', () => {
      it('should not be able to load test file using protobufjs directly', () => {
        assert.throws(() => {
          protobuf.loadSync(TEST_FILE);
        });
      });

      it('should load a test file that relies on common protos', () => {
        const root = protobuf.loadSync(TEST_FILE, new GoogleProtoFilesRoot());
        assert(root instanceof protobuf.Root);
        assert(
          root.lookup('google.example.library.v1.LibraryService') instanceof
            protobuf.Service,
        );
        assert(root.lookup('test.TestMessage') instanceof protobuf.Type);
      });

      it('should fail trying to load a non existent file.', () => {
        assert.throws(
          protobuf.loadSync.bind(
            null,
            NON_EXISTENT_FILE,
            new GoogleProtoFilesRoot(),
          ),
        );
      });

      it('should fail loading a file with a missing include', () => {
        assert.throws(
          protobuf.loadSync.bind(
            null,
            MISSING_INCLUDE_FILE,
            new GoogleProtoFilesRoot(),
          ),
        );
      });
    });

    describe('_findIncludePath', () => {
      const originPath = path.join('test', 'path', 'location');
      const includePath = path.join('example', 'import.proto');

      afterEach(() => {
        sinon.restore();
      });

      it('should throw an error if a file is not found', () => {
        sinon.stub(fs, 'existsSync').returns(false);
        assert.throws(
          GoogleProtoFilesRoot._findIncludePath.bind(
            null,
            originPath,
            includePath,
          ),
        );
      });

      it('should return the correct resolved import path', () => {
        const correctPath = path.join('test', 'example', 'import.proto');
        sinon
          .stub(fs, 'existsSync')
          .callsFake((p: fs.PathLike) => p === correctPath);
        assert.strictEqual(
          GoogleProtoFilesRoot._findIncludePath(originPath, includePath),
          correctPath,
        );
      });
    });
  });

  describe('_mtlsServicePath', () => {
    afterEach(() => {
      delete process.env.GOOGLE_API_USE_MTLS_ENDPOINT;
    });
    it('returns custom service path if one provided', () => {
      const expected = 'https://foo.googleapis.com';
      const client = gaxGrpc();
      const servicePath = client._mtlsServicePath(expected, true, true);
      assert.strictEqual(servicePath, expected);
    });
    it('returns original service path if GOOGLE_API_USE_MTLS_ENDPOINT=never', () => {
      process.env.GOOGLE_API_USE_MTLS_ENDPOINT = 'never';
      const expected = 'https://foo.googleapis.com';
      const client = gaxGrpc();
      const servicePath = client._mtlsServicePath(expected, false, true);
      assert.strictEqual(servicePath, expected);
    });
    it('returns mTLS service path if certificate found, and discovery is auto', () => {
      const expected = 'https://foo.mtls.googleapis.com';
      const client = gaxGrpc();
      const servicePath = client._mtlsServicePath(
        'https://foo.googleapis.com',
        false,
        true,
      );
      assert.strictEqual(servicePath, expected);
    });
    it('does not rewrite service path for non-default universe domain', () => {
      process.env.GOOGLE_API_USE_MTLS_ENDPOINT = 'always';
      const expected = 'https://foo.googleapis.com';
      const client = gaxGrpc();
      const servicePath = client._mtlsServicePath(
        expected,
        false,
        true,
        'example.com',
      );
      assert.strictEqual(servicePath, expected);
    });
    it('returns mTLS service path if certificate found, and GOOGLE_API_USE_MTLS_ENDPOINT=always', () => {
      process.env.GOOGLE_API_USE_MTLS_ENDPOINT = 'always';
      const expected = 'https://foo.mtls.googleapis.com';
      const client = gaxGrpc();
      const servicePath = client._mtlsServicePath(
        'https://foo.googleapis.com',
        false,
        false,
      );
      assert.strictEqual(servicePath, expected);
    });
  });
  describe('_detectClientCertificate', () => {
    const tmpFolder = 'tmp-secure-context';
    const sandbox = sinon.createSandbox();
    const certExpected = `-----BEGIN CERTIFICATE-----
qwerty
-----END CERTIFICATE-----`;
    const keyExpected = `-----BEGIN PRIVATE KEY-----
dvorak
-----END PRIVATE KEY-----`;
    const metadataFileContents = {
      cert_provider_command: ['echo', certExpected, keyExpected],
    };
    afterEach(() => {
      sandbox.restore();
      delete process.env.GOOGLE_API_USE_CLIENT_CERTIFICATE;
    });
    it('does not read certificate if GOOGLE_API_USE_CLIENT_CERTIFICATE not set', async () => {
      const client = gaxGrpc();
      const [cert, key] = await client._detectClientCertificate();
      assert.strictEqual(cert, undefined);
      assert.strictEqual(key, undefined);
    });
    it('reads certificate and key from command in metadata file', async () => {
      // Pretend that "tmp-secure-context" in the current folder is the
      // home directory, so that we can test logic for loading
      // context_aware_metadata.json from well known location:
      const tmpdir = path.join(tmpFolder, '.secureConnect');
      mkdirSync(tmpdir, {recursive: true});
      const metadataFile = path.join(tmpdir, 'context_aware_metadata.json');
      writeFileSync(metadataFile, JSON.stringify(metadataFileContents), 'utf8');
      // Create a client and test the certificate detection flow:
      process.env.GOOGLE_API_USE_CLIENT_CERTIFICATE = 'true';
      const client = gaxGrpc();
      client.baseDirectory = tmpFolder;
      const [cert, key] = await client._detectClientCertificate();
      assert.ok(cert.includes('qwerty'));
      assert.ok(key.includes('dvorak'));
      await fsp.rm(tmpFolder, {recursive: true, force: true}); // Cleanup.
    });
    it('throws if attempted to use mTLS in non-default universe', async () => {
      // Pretend that "tmp-secure-context" in the current folder is the
      // home directory, so that we can test logic for loading
      // context_aware_metadata.json from well known location:
      const tmpdir = path.join(tmpFolder, '.secureConnect');
      mkdirSync(tmpdir, {recursive: true});
      const metadataFile = path.join(tmpdir, 'context_aware_metadata.json');
      writeFileSync(metadataFile, JSON.stringify(metadataFileContents), 'utf8');
      // Create a client and test the certificate detection flow:
      process.env.GOOGLE_API_USE_CLIENT_CERTIFICATE = 'true';
      const client = gaxGrpc();
      client.baseDirectory = tmpFolder;
      await assert.rejects(
        // @ts-ignore
        client.createStub(DummyStub, {universeDomain: 'example.com'}),
        /mTLS is not supported outside of googleapis.com universe domain/,
      );
      await assert.rejects(
        // @ts-ignore
        client.createStub(DummyStub, {universe_domain: 'example.com'}),
        /mTLS is not supported outside of googleapis.com universe domain/,
      );
      await fsp.rm(tmpFolder, {recursive: true, force: true}); // Cleanup.
    });
  });
});
