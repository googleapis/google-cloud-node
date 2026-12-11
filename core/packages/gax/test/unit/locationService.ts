// Copyright 2021 Google LLC
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     https://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import * as protos from '../../protos/locations';
import assert from 'assert';
import * as sinon from 'sinon';
import {SinonStub} from 'sinon';
import {afterEach, beforeEach, describe, it} from 'mocha';
import {LocationsClient} from '../../src/locationService';
import {GrpcClient as OriginalGrpcClient} from '../../src/grpc';

import * as protobuf from 'protobufjs';
import {
  Compute,
  GoogleAuth,
  OAuth2Client,
  PassThroughClient,
} from 'google-auth-library';
import {clearMetadataCache, fallback, loggingUtils} from '../../src';
import {OtelHarness} from './otelHarness';
import {setMockFallbackResponse} from './utils';
import type {GaxLogFields} from '../../src/observability/LoggerHelper';

function generateSampleMessage<T extends object>(instance: T) {
  const filledObject = (
    instance.constructor as typeof protobuf.Message
  ).toObject(instance as protobuf.Message<T>, {defaults: true});
  return (instance.constructor as typeof protobuf.Message).fromObject(
    filledObject,
  ) as T;
}

function stubSimpleCall<ResponseType>(response?: ResponseType, error?: Error) {
  return error
    ? sinon.stub().rejects(error)
    : sinon.stub().resolves([response]);
}

function stubSimpleCallWithCallback<ResponseType>(
  response?: ResponseType,
  error?: Error,
) {
  return error
    ? sinon.stub().callsArgWith(2, error)
    : sinon.stub().callsArgWith(2, null, response);
}

function stubAsyncIterationCall<ResponseType>(
  responses?: ResponseType[],
  error?: Error,
) {
  let counter = 0;
  const asyncIterable = {
    [Symbol.asyncIterator]() {
      return {
        async next() {
          if (error) {
            return Promise.reject(error);
          }
          if (counter >= responses!.length) {
            return Promise.resolve({done: true, value: undefined});
          }
          return Promise.resolve({done: false, value: responses![counter++]});
        },
      };
    },
  };
  return sinon.stub().returns(asyncIterable);
}

/**
 * The tests in this file do not require end-to-end auth functionality (including ADC)
 */
class GrpcClient extends OriginalGrpcClient {
  auth = new GoogleAuth({authClient: new PassThroughClient()});
}

describe('LocationsClient', () => {
  describe('getLocation', () => {
    it('invokes getLocation without error', async () => {
      const grpcClient = new GrpcClient();
      const client = new LocationsClient(grpcClient, {
        credentials: {client_email: 'bogus', private_key: 'bogus'},
        projectId: 'bogus',
      });
      await client.initialize();
      const request = generateSampleMessage(
        new protos.google.cloud.location.GetLocationRequest(),
      );
      request.name = '';
      const expectedHeaderRequestParams = 'name=';
      const expectedOptions = {
        otherArgs: {
          headers: {
            'x-goog-request-params': expectedHeaderRequestParams,
          },
        },
      };
      const expectedResponse = generateSampleMessage(
        new protos.google.cloud.location.Location(),
      );
      client.innerApiCalls.getLocation = stubSimpleCall(expectedResponse);
      const response = await client.getLocation(request, expectedOptions);
      assert.deepStrictEqual(response, [expectedResponse]);
      assert(
        (client.innerApiCalls.getLocation as SinonStub)
          .getCall(0)
          .calledWith(request, expectedOptions, undefined),
      );
    });

    it('invokes getLocation without error using callback', async () => {
      const grpcClient = new GrpcClient();
      const client = new LocationsClient(grpcClient, {
        credentials: {client_email: 'bogus', private_key: 'bogus'},
        projectId: 'bogus',
      });
      await client.initialize();
      const request = generateSampleMessage(
        new protos.google.cloud.location.GetLocationRequest(),
      );
      request.name = '';
      const expectedHeaderRequestParams = 'name=';
      const expectedOptions = {
        otherArgs: {
          headers: {
            'x-goog-request-params': expectedHeaderRequestParams,
          },
        },
      };
      const expectedResponse = generateSampleMessage(
        new protos.google.cloud.location.Location(),
      );
      client.innerApiCalls.getLocation =
        stubSimpleCallWithCallback(expectedResponse);
      const promise = new Promise((resolve, reject) => {
        client
          .getLocation(
            request,
            (
              err?: Error | null,
              result?: protos.google.cloud.location.ILocation | null,
            ) => {
              if (err) {
                reject(err);
              } else {
                resolve(result);
              }
            },
          )
          .catch(reject);
      });
      const response = await promise;
      assert.deepStrictEqual(response, expectedResponse);
      assert(
        (client.innerApiCalls.getLocation as SinonStub)
          .getCall(0)
          .calledWith(request, expectedOptions /*, callback defined above */),
      );
    });

    it('invokes getLocation with error', async () => {
      const grpcClient = new GrpcClient();
      const client = new LocationsClient(grpcClient, {
        projectId: 'bogus',
      });
      await client.initialize();
      const request = generateSampleMessage(
        new protos.google.cloud.location.GetLocationRequest(),
      );
      request.name = '';
      const expectedHeaderRequestParams = 'name=';
      const expectedOptions = {
        otherArgs: {
          headers: {
            'x-goog-request-params': expectedHeaderRequestParams,
          },
        },
      };
      const expectedError = new Error('expected');
      client.innerApiCalls.getLocation = stubSimpleCall(
        undefined,
        expectedError,
      );
      await assert.rejects(
        client.getLocation(request, expectedOptions),
        expectedError,
      );
      assert(
        (client.innerApiCalls.getLocation as SinonStub)
          .getCall(0)
          .calledWith(request, expectedOptions, undefined),
      );
    });
  });

  describe('listLocations', () => {
    it('invokes listLocations without error', async () => {
      const grpcClient = new GrpcClient();
      const client = new LocationsClient(grpcClient, {
        credentials: {client_email: 'bogus', private_key: 'bogus'},
        projectId: 'bogus',
      });
      await client.initialize();
      const request = generateSampleMessage(
        new protos.google.cloud.location.ListLocationsRequest(),
      );
      request.name = '';
      const expectedHeaderRequestParams = 'name=';
      const expectedOptions = {
        otherArgs: {
          headers: {
            'x-goog-request-params': expectedHeaderRequestParams,
          },
        },
      };
      const expectedResponse = [
        generateSampleMessage(new protos.google.cloud.location.Location()),
        generateSampleMessage(new protos.google.cloud.location.Location()),
        generateSampleMessage(new protos.google.cloud.location.Location()),
      ];
      client.innerApiCalls.listLocations = stubSimpleCall(expectedResponse);
      const [response] = await client.listLocations(request, expectedOptions);
      assert.deepStrictEqual(response, expectedResponse);
      assert(
        (client.innerApiCalls.listLocations as SinonStub)
          .getCall(0)
          .calledWith(request, expectedOptions, undefined),
      );
    });

    it('invokes listLocations without error using callback', async () => {
      const grpcClient = new GrpcClient();
      const client = new LocationsClient(grpcClient, {
        credentials: {client_email: 'bogus', private_key: 'bogus'},
        projectId: 'bogus',
      });
      await client.initialize();
      const request = generateSampleMessage(
        new protos.google.cloud.location.ListLocationsRequest(),
      );
      request.name = '';
      const expectedHeaderRequestParams = 'name=';
      const expectedOptions = {
        otherArgs: {
          headers: {
            'x-goog-request-params': expectedHeaderRequestParams,
          },
        },
      };
      const expectedResponse = [
        generateSampleMessage(new protos.google.cloud.location.Location()),
        generateSampleMessage(new protos.google.cloud.location.Location()),
        generateSampleMessage(new protos.google.cloud.location.Location()),
      ];
      client.innerApiCalls.listLocations =
        stubSimpleCallWithCallback(expectedResponse);
      const promise = new Promise((resolve, reject) => {
        client.listLocations(
          request,
          (
            err?: Error | null,
            result?: protos.google.cloud.location.ILocation[] | null,
          ) => {
            if (err) {
              reject(err);
            } else {
              resolve(result);
            }
          },
        );
      });
      const response = await promise;
      assert.deepStrictEqual(response, expectedResponse);
      assert(
        (client.innerApiCalls.listLocations as SinonStub)
          .getCall(0)
          .calledWith(request, expectedOptions /*, callback defined above */),
      );
    });

    it('invokes listLocations with error', async () => {
      const grpcClient = new GrpcClient();
      const client = new LocationsClient(grpcClient, {
        credentials: {client_email: 'bogus', private_key: 'bogus'},
        projectId: 'bogus',
      });
      await client.initialize();
      const request = generateSampleMessage(
        new protos.google.cloud.location.ListLocationsRequest(),
      );
      request.name = '';
      const expectedHeaderRequestParams = 'name=';
      const expectedOptions = {
        otherArgs: {
          headers: {
            'x-goog-request-params': expectedHeaderRequestParams,
          },
        },
      };
      const expectedError = new Error('expected');
      client.innerApiCalls.listLocations = stubSimpleCall(
        undefined,
        expectedError,
      );
      await assert.rejects(
        client.listLocations(request, expectedOptions),
        expectedError,
      );
      assert(
        (client.innerApiCalls.listLocations as SinonStub)
          .getCall(0)
          .calledWith(request, expectedOptions, undefined),
      );
    });

    it('uses async iteration with listLocations without error', async () => {
      const grpcClient = new GrpcClient();
      const client = new LocationsClient(grpcClient, {
        credentials: {client_email: 'bogus', private_key: 'bogus'},
        projectId: 'bogus',
      });
      await client.initialize();
      const request = generateSampleMessage(
        new protos.google.cloud.location.ListLocationsRequest(),
      );
      request.name = '';
      const expectedHeaderRequestParams = 'name=';
      const expectedResponse = [
        generateSampleMessage(new protos.google.cloud.location.Location()),
        generateSampleMessage(new protos.google.cloud.location.Location()),
        generateSampleMessage(new protos.google.cloud.location.Location()),
      ];
      client.descriptors.page.listLocations.asyncIterate =
        stubAsyncIterationCall(expectedResponse);
      const responses: protos.google.cloud.location.ILocation[] = [];
      const iterable = client.listLocationsAsync(request);
      for await (const resource of iterable) {
        responses.push(resource!);
      }
      assert.deepStrictEqual(responses, expectedResponse);
      assert.deepStrictEqual(
        (
          client.descriptors.page.listLocations.asyncIterate as SinonStub
        ).getCall(0).args[1],
        request,
      );
      assert.strictEqual(
        (
          client.descriptors.page.listLocations.asyncIterate as SinonStub
        ).getCall(0).args[2].otherArgs.headers['x-goog-request-params'],
        expectedHeaderRequestParams,
      );
    });

    it('uses async iteration with listLocations with error', async () => {
      const grpcClient = new GrpcClient();
      const client = new LocationsClient(grpcClient, {
        credentials: {client_email: 'bogus', private_key: 'bogus'},
        projectId: 'bogus',
      });
      await client.initialize();
      const request = generateSampleMessage(
        new protos.google.cloud.location.ListLocationsRequest(),
      );
      request.name = '';
      const expectedHeaderRequestParams = 'name=';
      const expectedError = new Error('expected');
      client.descriptors.page.listLocations.asyncIterate =
        stubAsyncIterationCall(undefined, expectedError);
      const iterable = client.listLocationsAsync(request);
      await assert.rejects(async () => {
        const responses: protos.google.cloud.location.ILocation[] = [];
        for await (const resource of iterable) {
          responses.push(resource!);
        }
      });
      assert.deepStrictEqual(
        (
          client.descriptors.page.listLocations.asyncIterate as SinonStub
        ).getCall(0).args[1],
        request,
      );
      assert.strictEqual(
        (
          client.descriptors.page.listLocations.asyncIterate as SinonStub
        ).getCall(0).args[2].otherArgs.headers['x-goog-request-params'],
        expectedHeaderRequestParams,
      );
    });
  });

  describe('telemetry propagation', () => {
    class TestLogSink implements loggingUtils.DebugLogBackend {
      logs: Array<{namespace: string; fields: GaxLogFields}> = [];
      filters: string[] = [];
      log(namespace: string, fields: loggingUtils.LogFields): void {
        this.logs.push({namespace, fields: fields as GaxLogFields});
      }
      setFilters(filters: string[]): void {
        this.filters = filters;
      }
    }

    let harness: OtelHarness;
    let sink: TestLogSink;

    beforeEach(() => {
      clearMetadataCache();
      sink = new TestLogSink();
      loggingUtils.setBackend(sink);
      harness = new OtelHarness();
      harness.setup();
    });

    afterEach(() => {
      clearMetadataCache();
      loggingUtils.setBackend(undefined);
      harness.teardown();
      delete process.env.GOOGLE_SDK_NODE_LOGGING;
      delete process.env.GOOGLE_SDK_NODE_ENABLE_TRACING;
    });

    it('propagates tracing, logging, servicePath, port, and REST fallback in LocationsClient', async () => {
      const errorJson = {
        error: {code: 404, message: 'location not found', status: 'NOT_FOUND'},
      };
      const fallbackGrpc = new fallback.GrpcClient({fallback: 'rest'});
      setMockFallbackResponse(
        fallbackGrpc,
        new Response(Buffer.from(JSON.stringify(errorJson)), {status: 404}),
      );
      (
        fallbackGrpc.auth as unknown as {defaultServicePath: string}
      ).defaultServicePath = 'secretmanager.googleapis.com';

      const client = new LocationsClient(fallbackGrpc, {
        servicePath: '127.0.0.1',
        port: 8080,
        fallback: 'rest',
        enableTelemetryTracing: true,
        enableTelemetryLogging: true,
      });

      await assert.rejects(
        client.getLocation({name: 'projects/p/locations/us-central1'}, {}),
      );

      const spans = harness.getSpans('google-gax');
      assert.strictEqual(spans.length, 2);
      const attemptSpan = spans.find(
        s => s.name === 'GET /v1/{name=projects/*/locations/*}',
      )!;
      const clientSpan = spans.find(
        s => s.name === 'LocationsClient.GetLocation',
      )!;
      assert.ok(attemptSpan);
      assert.ok(clientSpan);
      assert.strictEqual(
        clientSpan.attributes['rpc.method'],
        'google.cloud.location.Locations/GetLocation',
      );
      assert.strictEqual(attemptSpan.attributes['rpc.system.name'], 'http');
      assert.strictEqual(clientSpan.attributes['rpc.system.name'], 'http');
      assert.strictEqual(attemptSpan.attributes['http.request.method'], 'GET');
      assert.strictEqual(
        attemptSpan.attributes['url.template'],
        '/v1/{name=projects/*/locations/*}',
      );
      assert.strictEqual(
        attemptSpan.attributes['http.response.status_code'],
        404,
      );
      assert.strictEqual(attemptSpan.attributes['server.address'], '127.0.0.1');
      assert.strictEqual(attemptSpan.attributes['server.port'], 8080);
      assert.strictEqual(
        attemptSpan.attributes['url.domain'],
        'secretmanager.googleapis.com',
      );
      assert.strictEqual(clientSpan.attributes['server.address'], '127.0.0.1');
      assert.strictEqual(clientSpan.attributes['server.port'], 8080);
      assert.strictEqual(
        clientSpan.attributes['url.domain'],
        'secretmanager.googleapis.com',
      );

      assert.strictEqual(sink.logs.length, 2);
      const [attemptLog, callLog] = sink.logs;
      assert.strictEqual(attemptLog.fields.other, undefined);
      assert.strictEqual(callLog.fields.other, undefined);
      assert.strictEqual(
        attemptLog.fields.trace_id,
        attemptSpan.spanContext().traceId,
      );
      assert.strictEqual(
        attemptLog.fields.span_id,
        attemptSpan.spanContext().spanId,
      );
      assert.strictEqual(attemptLog.fields.trace_sampled, true);
      assert.strictEqual(
        callLog.fields.trace_id,
        clientSpan.spanContext().traceId,
      );
      assert.strictEqual(
        callLog.fields.span_id,
        clientSpan.spanContext().spanId,
      );
      assert.strictEqual(callLog.fields.trace_sampled, true);
      assert.strictEqual(attemptLog.fields['rpc.system.name'], 'http');
      assert.strictEqual(callLog.fields['rpc.system.name'], 'http');
      assert.strictEqual(
        attemptLog.fields['rpc.method'],
        'google.cloud.location.Locations/GetLocation',
      );
      assert.strictEqual(
        callLog.fields['rpc.method'],
        'google.cloud.location.Locations/GetLocation',
      );
      assert.strictEqual(attemptLog.fields['http.response.status_code'], 404);
      assert.strictEqual(callLog.fields['http.response.status_code'], 404);
      assert.strictEqual(attemptLog.fields['error.type'], '404');
      assert.strictEqual(callLog.fields['error.type'], '404');
      assert.strictEqual(attemptLog.fields['server.address'], '127.0.0.1');
      assert.strictEqual(
        attemptLog.fields['url.domain'],
        'secretmanager.googleapis.com',
      );
      assert.strictEqual(callLog.fields['server.address'], '127.0.0.1');
      assert.strictEqual(
        callLog.fields['url.domain'],
        'secretmanager.googleapis.com',
      );
    });
  });

  describe('universeDomain default host resolution', () => {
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

    it('defaults to cloud.googleapis.com when unset, empty env var, undefined option, or googleapis.com', async () => {
      const grpcClient = new GrpcClient();
      const createStub = sinon
        .stub(grpcClient, 'createStub')
        .resolves({} as never);
      try {
        const cases: Array<{
          env?: string;
          opts: ConstructorParameters<typeof LocationsClient>[1];
        }> = [
          {opts: {}},
          {env: '', opts: {}},
          {opts: {universeDomain: undefined}},
          {opts: {universeDomain: 'googleapis.com'}},
          {opts: {universe_domain: 'googleapis.com'}},
          {env: 'googleapis.com', opts: {}},
        ];
        for (const [index, testCase] of cases.entries()) {
          if (testCase.env === undefined) {
            delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
          } else {
            process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = testCase.env;
          }
          grpcClient.auth.defaultScopes = undefined;
          const client = new LocationsClient(grpcClient, testCase.opts);
          await client.initialize();
          assert.strictEqual(
            createStub.getCall(index).args[1].servicePath,
            'cloud.googleapis.com',
          );
          assert.strictEqual(
            createStub.getCall(index).args[1].universeDomain,
            'googleapis.com',
          );
          assert.strictEqual(createStub.getCall(index).args[2], false);
          assert.deepStrictEqual(
            grpcClient.auth.defaultScopes,
            LocationsClient.scopes,
          );
        }
      } finally {
        createStub.restore();
      }
    });

    it('rejects default host fallback outside googleapis.com for gRPC and fallback GrpcClient', () => {
      const grpcClient = new GrpcClient();
      const auth = new GoogleAuth({authClient: new PassThroughClient()});
      const fallbackClient = new fallback.GrpcClient({auth, fallback: true});
      const expectedError =
        /Cannot determine service API path for service Locations\. Provide servicePath or apiEndpoint/;

      for (const transport of [grpcClient, fallbackClient]) {
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
        assert.throws(() => {
          new LocationsClient(transport, {universeDomain: 'example.com'});
        }, expectedError);

        assert.throws(() => {
          new LocationsClient(transport, {
            universe_domain: 'legacy.example.com',
          });
        }, expectedError);

        assert.throws(() => {
          new LocationsClient(transport, {
            servicePath: '',
            universeDomain: 'example.com',
          });
        }, expectedError);

        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env.example.com';
        assert.throws(() => {
          new LocationsClient(transport, {});
        }, expectedError);

        assert.throws(() => {
          new LocationsClient(transport, {universeDomain: undefined});
        }, expectedError);
      }
    });

    it('accepts explicit servicePath, apiEndpoint, and inherited gaxGrpc._servicePath in a non-default universe', async () => {
      const grpcClient = new GrpcClient();
      const createStub = sinon
        .stub(grpcClient, 'createStub')
        .resolves({} as never);
      try {
        const withServicePath = new LocationsClient(grpcClient, {
          servicePath: 'custom.example.com',
          universeDomain: 'example.com',
        });
        await withServicePath.initialize();
        assert.strictEqual(
          createStub.getCall(0).args[1].servicePath,
          'custom.example.com',
        );
        assert.strictEqual(
          createStub.getCall(0).args[1].universeDomain,
          'example.com',
        );
        assert.deepStrictEqual(
          createStub.getCall(0).args[1].scopes,
          LocationsClient.scopes,
        );
        assert.strictEqual(createStub.getCall(0).args[2], true);

        const withApiEndpoint = new LocationsClient(grpcClient, {
          apiEndpoint: 'endpoint.example.com',
          universeDomain: 'example.com',
        });
        await withApiEndpoint.initialize();
        assert.strictEqual(
          createStub.getCall(1).args[1].servicePath,
          'endpoint.example.com',
        );
        assert.strictEqual(
          createStub.getCall(1).args[1].universeDomain,
          'example.com',
        );
        assert.deepStrictEqual(
          createStub.getCall(1).args[1].scopes,
          LocationsClient.scopes,
        );
        assert.strictEqual(createStub.getCall(1).args[2], true);

        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env.example.com';
        const withEnvApiEndpoint = new LocationsClient(grpcClient, {
          apiEndpoint: 'custom.env.example.com',
        });
        await withEnvApiEndpoint.initialize();
        assert.strictEqual(
          createStub.getCall(2).args[1].servicePath,
          'custom.env.example.com',
        );
        assert.strictEqual(
          createStub.getCall(2).args[1].universeDomain,
          'env.example.com',
        );
        assert.strictEqual(createStub.getCall(2).args[2], true);
      } finally {
        createStub.restore();
      }

      delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      const auth = new GoogleAuth({authClient: new PassThroughClient()});
      const inheritedCases = [
        {
          transport: new GrpcClient({servicePath: 'secretmanager.example.com'}),
          opts: {universeDomain: 'example.com'},
          expectedHost: 'secretmanager.example.com',
          expectedUniverse: 'example.com',
        },
        {
          // Simulates generated GAPIC initialization passing {servicePath: undefined}.
          transport: new GrpcClient({apiEndpoint: 'kms.example.com'}),
          opts: {servicePath: undefined, universeDomain: 'example.com'},
          expectedHost: 'kms.example.com',
          expectedUniverse: 'example.com',
        },
        {
          transport: new fallback.GrpcClient({
            auth,
            fallback: true,
            servicePath: 'secretmanager.rest.example.com',
          }),
          opts: {universeDomain: 'rest.example.com'},
          expectedHost: 'secretmanager.rest.example.com',
          expectedUniverse: 'rest.example.com',
        },
        {
          transport: new fallback.GrpcClient({
            auth,
            fallback: true,
            apiEndpoint: 'kms.rest.example.com',
          }),
          opts: {servicePath: undefined, universe_domain: 'rest.example.com'},
          expectedHost: 'kms.rest.example.com',
          expectedUniverse: 'rest.example.com',
        },
      ];
      for (const testCase of inheritedCases) {
        const stub = sinon
          .stub(testCase.transport, 'createStub')
          .resolves({} as never);
        try {
          const client = new LocationsClient(testCase.transport, testCase.opts);
          await client.initialize();
          assert.strictEqual(
            stub.firstCall.args[1].servicePath,
            testCase.expectedHost,
          );
          assert.strictEqual(
            stub.firstCall.args[1].universeDomain,
            testCase.expectedUniverse,
          );
          assert.deepStrictEqual(
            stub.firstCall.args[1].scopes,
            LocationsClient.scopes,
          );
          assert.strictEqual(stub.firstCall.args[2], true);
        } finally {
          stub.restore();
        }
      }
    });

    it('allows explicit googleapis.com option to override GOOGLE_CLOUD_UNIVERSE_DOMAIN', async () => {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env.example.com';
      const grpcClient = new GrpcClient();
      const createStub = sinon
        .stub(grpcClient, 'createStub')
        .resolves({} as never);
      try {
        const universeOverride = new LocationsClient(grpcClient, {
          universeDomain: 'googleapis.com',
        });
        await universeOverride.initialize();
        assert.strictEqual(
          createStub.getCall(0).args[1].servicePath,
          'cloud.googleapis.com',
        );
        assert.strictEqual(
          createStub.getCall(0).args[1].universeDomain,
          'googleapis.com',
        );
        assert.strictEqual(createStub.getCall(0).args[2], false);

        const legacyOverride = new LocationsClient(grpcClient, {
          universe_domain: 'googleapis.com',
        });
        await legacyOverride.initialize();
        assert.strictEqual(
          createStub.getCall(1).args[1].servicePath,
          'cloud.googleapis.com',
        );
        assert.strictEqual(
          createStub.getCall(1).args[1].universeDomain,
          'googleapis.com',
        );
        assert.strictEqual(createStub.getCall(1).args[2], false);
      } finally {
        createStub.restore();
      }
    });

    it('accepts matching universe options and rejects conflicting or empty values', async () => {
      const grpcClient = new GrpcClient();
      const createStub = sinon
        .stub(grpcClient, 'createStub')
        .resolves({} as never);
      try {
        const matchingClient = new LocationsClient(grpcClient, {
          servicePath: 'custom.example.com',
          universeDomain: 'example.com',
          universe_domain: 'example.com',
        });
        await matchingClient.initialize();
        assert.strictEqual(
          createStub.firstCall.args[1].servicePath,
          'custom.example.com',
        );
        assert.strictEqual(
          createStub.firstCall.args[1].universeDomain,
          'example.com',
        );
        assert.strictEqual(createStub.firstCall.args[2], true);
      } finally {
        createStub.restore();
      }

      assert.throws(() => {
        new LocationsClient(grpcClient, {
          universeDomain: 'example.com',
          universe_domain: 'other.example.com',
        });
      }, /Please set either universe_domain or universeDomain, but not both/);

      assert.throws(() => {
        new LocationsClient(grpcClient, {universeDomain: ''});
      }, /universe domain cannot be empty/);

      assert.throws(() => {
        new LocationsClient(grpcClient, {universe_domain: ''});
      }, /universe domain cannot be empty/);
    });

    it('fails closed in unstubbed createStub when mixin omits universeDomain for non-default credentials or apiKey', async () => {
      const mismatchError =
        /configured universe domain \(googleapis\.com\) does not match.*\(example\.com\)/;

      const oauthGrpc = new OriginalGrpcClient({
        authClient: new OAuth2Client({universeDomain: 'example.com'}),
        universeDomain: 'example.com',
      });
      await assert.rejects(
        new LocationsClient(oauthGrpc, {}).initialize(),
        mismatchError,
      );

      const apiKeyGrpc = new OriginalGrpcClient({
        apiKey: 'test-key',
        projectId: 'test-project',
        universeDomain: 'example.com',
      });
      await assert.rejects(
        new LocationsClient(apiKeyGrpc, {}).initialize(),
        mismatchError,
      );

      const oauthFallback = new fallback.GrpcClient({
        auth: new GoogleAuth({
          authClient: new OAuth2Client({universeDomain: 'example.com'}),
        }),
        fallback: true,
        universeDomain: 'example.com',
      });
      await assert.rejects(
        new LocationsClient(oauthFallback, {}).initialize(),
        mismatchError,
      );

      const apiKeyFallback = new fallback.GrpcClient({
        apiKey: 'test-key',
        projectId: 'test-project',
        fallback: true,
        universeDomain: 'example.com',
      });
      await assert.rejects(
        new LocationsClient(apiKeyFallback, {}).initialize(),
        mismatchError,
      );
    });

    it('succeeds in unstubbed createStub with explicit servicePath and matching universe for OAuth2Client, apiKey, and Compute', async () => {
      const matchingGrpc = new OriginalGrpcClient({
        authClient: new OAuth2Client({universeDomain: 'example.com'}),
        universeDomain: 'example.com',
      });
      const matchingLocations = new LocationsClient(matchingGrpc, {
        servicePath: 'secretmanager.example.com',
        universeDomain: 'example.com',
      });
      assert.ok(await matchingLocations.initialize());
      await matchingLocations.close();

      // Verify universe_domain succeeds through real createStub
      // alongside the resolved universeDomain injected by LocationsClient.
      const matchingFallback = new fallback.GrpcClient({
        auth: new GoogleAuth({
          authClient: new OAuth2Client({universeDomain: 'rest.example.com'}),
        }),
        fallback: true,
      });
      const legacyLocations = new LocationsClient(matchingFallback, {
        servicePath: 'secretmanager.rest.example.com',
        universe_domain: 'rest.example.com',
      });
      assert.ok(await legacyLocations.initialize());

      const apiKeyGrpc = new OriginalGrpcClient({
        apiKey: 'test-key',
        projectId: 'test-project',
        universeDomain: 'example.com',
      });
      const apiKeyLocations = new LocationsClient(apiKeyGrpc, {
        servicePath: 'secretmanager.example.com',
        universeDomain: 'example.com',
      });
      assert.ok(await apiKeyLocations.initialize());
      await apiKeyLocations.close();

      const computeGrpc = new OriginalGrpcClient({
        authClient: new Compute(),
        universeDomain: 'example.com',
      });
      const computeLocations = new LocationsClient(computeGrpc, {
        servicePath: 'secretmanager.example.com',
        universeDomain: 'example.com',
      });
      assert.ok(await computeLocations.initialize());
      await computeLocations.close();
    });
  });
});
