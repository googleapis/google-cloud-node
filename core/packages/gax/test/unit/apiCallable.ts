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

import assert from 'assert';
import {spawnSync} from 'child_process';
import * as path from 'path';
import {PassThrough} from 'stream';
import {Metadata, status} from '@grpc/grpc-js';
import * as protobuf from 'protobufjs';
import {
  Context,
  ContextManager,
  ROOT_CONTEXT,
  Span,
  SpanKind,
  SpanStatusCode,
  context,
  trace,
} from '@opentelemetry/api';
import {GoogleAuth, PassThroughClient} from 'google-auth-library';
import * as loggingUtils from 'google-logging-utils';
import {afterEach, beforeEach, describe, it} from 'mocha';
import * as sinon from 'sinon';
import echoProtoJson = require('../fixtures/echo.json');

import {
  CancellableStream,
  GRPCCall,
  GRPCCallResult,
  RequestType,
  ResultTuple,
} from '../../src/apitypes';
import {createApiCall as gaxCreateApiCall} from '../../src/createApiCall';
import {
  createApiCall as fallbackCreateApiCall,
  GrpcClient as FallbackGrpcClient,
} from '../../src/fallback';
import {GrpcClient} from '../../src/grpc';
import {PageDescriptor, StreamDescriptor} from '../../src/descriptor';
import {StreamType} from '../../src/streamingCalls/streaming';
import * as gax from '../../src/gax';
import {GoogleError} from '../../src/googleError';
import {OtelHarness} from './otelHarness';
import * as loggerHelper from '../../src/observability/LoggerHelper';
import * as tracerHelper from '../../src/observability/TracerHelper';
import {clearMetadataCache} from '../../src/observability/contextUtil';
import * as utils from './utils';
import * as retries from '../../src/normalCalls/retries';

const fail = utils.fail;
const createApiCall = utils.createApiCall;
const FAKE_STATUS_CODE_1 = utils.FAKE_STATUS_CODE_1;
const FAKE_STATUS_CODE_2 = utils.FAKE_STATUS_CODE_1 + 1;

describe('createApiCall', () => {
  afterEach(() => {
    sinon.restore();
  });
  it('calls api call', done => {
    let deadlineArg: {};
    function func(
      argument: {},
      metadata: {},
      options: {deadline: string},
      callback: Function,
    ) {
      deadlineArg = options.deadline;
      callback(null, argument);
    }
    const apiCall = createApiCall(func);
    void apiCall(42, undefined, (err, resp) => {
      try {
        assert.strictEqual(err, null);
        assert.strictEqual(resp, 42);
        assert.ok(deadlineArg);
        done();
      } catch (err) {
        done(err);
      }
    });
  });

  it('is customized by call options', done => {
    function func(
      argument: {},
      metadata: {},
      options: {deadline: {getTime: Function}},
      callback: Function,
    ) {
      callback(null, options.deadline.getTime());
    }
    const apiCall = createApiCall(func, {settings: {timeout: 100}});
    void apiCall({}, {timeout: 200}, (err, resp) => {
      const now = new Date();
      const originalDeadline = now.getTime() + 100;
      const expectedDeadline = now.getTime() + 200;
      try {
        assert.strictEqual(err, null);
        assert((resp as unknown as number)! > originalDeadline);
        assert((resp as unknown as number)! <= expectedDeadline);
        done();
      } catch (err) {
        done(err);
      }
    });
  });

  it('chooses the proper timeout', done => {
    function func(
      argument: {},
      metadata: {},
      options: {deadline: {getTime: Function}},
      callback: Function,
    ) {
      callback(null, options.deadline.getTime());
    }

    // The settings originally from the 'config_service_v2_client_config.json'
    // in @google-cloud/logging library.
    // See https://github.com/googleapis/gax-nodejs/issues/136
    const apiCall = createApiCall(func, {
      settings: {
        timeout: 30000,
        retry: gax.createRetryOptions(
          [],
          gax.createBackoffSettings(100, 1.2, 1000, 2000, 1.5, 30000, 45000),
        ),
      },
    });

    const start = new Date().getTime();
    void apiCall({}, undefined, (err, resp) => {
      try {
        assert.strictEqual(err, null);
        // The verifying value is slightly bigger than the expected number
        // 2000 / 30000, because sometimes runtime can consume some time before
        // the call starts.
        assert(Number(resp) - start > 2100);
        assert(Number(resp) - start <= 30100);
        done();
      } catch (err) {
        done(err);
      }
    });
  });

  it('default to `timeout` for idempotent API calls', done => {
    function func(
      argument: {},
      metadata: {},
      options: {deadline: {getTime: Function}},
      callback: Function,
    ) {
      callback(null, options.deadline.getTime());
    }

    const apiCall = createApiCall(func, {
      settings: {
        retry: gax.createRetryOptions([1], {
          initialRetryDelayMillis: 100,
          retryDelayMultiplier: 1.2,
          maxRetryDelayMillis: 1000,
          rpcTimeoutMultiplier: 1.5,
          maxRpcTimeoutMillis: 3000,
          totalTimeoutMillis: 4500,
        }),
      },
    });

    const start = new Date().getTime();
    void apiCall({}, undefined, (err, resp) => {
      try {
        assert.strictEqual(err, null);
        // The verifying value is slightly bigger than the expected number
        // 2000 / 30000, because sometimes runtime can consume some time before
        // the call starts.
        assert(Number(resp) - start > 2100);
        assert(Number(resp) - start <= 30100);
        done();
      } catch (err) {
        done(err);
      }
    });
  });
  it('override just custom retry.retryCodes with retry codes', done => {
    const initialRetryCodes = [1];
    const overrideRetryCodes = [1, 2, 3];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    sinon.stub(retries, 'retryable').callsFake((func, retry): any => {
      try {
        assert.strictEqual(retry.retryCodes, overrideRetryCodes);
        return func;
      } catch (err) {
        done(err);
      }
      return func;
    });

    function func() {
      done();
    }
    const apiCall = createApiCall(func, {
      settings: {
        retry: gax.createRetryOptions(initialRetryCodes, {
          initialRetryDelayMillis: 100,
          retryDelayMultiplier: 1.2,
          maxRetryDelayMillis: 1000,
          rpcTimeoutMultiplier: 1.5,
          maxRpcTimeoutMillis: 3000,
          totalTimeoutMillis: 4500,
        }),
      },
    });

    void apiCall(
      {},
      {
        retry: {
          retryCodes: overrideRetryCodes,
        },
      },
    );
  });
  it('errors when you override custom retry.shouldRetryFn with a function on a non streaming call', async () => {
    function neverRetry() {
      return false;
    }
    const initialRetryCodes = [1];
    const overrideRetryCodes = neverRetry;

    function func() {
      return Promise.resolve();
    }

    const apiCall = createApiCall(func, {
      settings: {
        retry: gax.createRetryOptions(initialRetryCodes, {
          initialRetryDelayMillis: 100,
          retryDelayMultiplier: 1.2,
          maxRetryDelayMillis: 1000,
          rpcTimeoutMultiplier: 1.5,
          maxRpcTimeoutMillis: 3000,
          totalTimeoutMillis: 4500,
        }),
      },
    });
    try {
      await apiCall(
        {},
        {
          retry: {
            shouldRetryFn: overrideRetryCodes,
          },
        },
      );
    } catch (err) {
      assert(err instanceof Error);
      assert.strictEqual(
        err.message,
        'Using a function to determine retry eligibility is only supported with server streaming calls',
      );
    }
  });

  it('override just custom retry.backoffSettings', done => {
    const initialBackoffSettings = gax.createDefaultBackoffSettings();
    const overriBackoffSettings = gax.createBackoffSettings(
      100,
      1.2,
      1000,
      null,
      1.5,
      3000, // added 2 zeroes
      4500,
    );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    sinon.stub(retries, 'retryable').callsFake((func, retry): any => {
      try {
        assert.strictEqual(retry.backoffSettings, overriBackoffSettings);

        return func;
      } catch (err) {
        done(err);
      }
    });

    function func() {
      done();
    }

    const apiCall = createApiCall(func, {
      settings: {
        retry: gax.createRetryOptions([1], initialBackoffSettings),
      },
    });

    void apiCall(
      {},
      {
        retry: {
          backoffSettings: overriBackoffSettings,
        },
      },
    );
  });

  it('errors when a resumption strategy is passed for a non streaming call', async () => {
    const initialBackoffSettings = gax.createDefaultBackoffSettings();
    const overriBackoffSettings = gax.createBackoffSettings(
      100,
      1.2,
      1000,
      null,
      1.5,
      3000,
      4500,
    );
    // "resumption" strategy is to just return the original request
    const getResumptionRequestFn = (originalRequest: RequestType) => {
      return originalRequest;
    };

    function func() {
      return Promise.resolve();
    }
    const apiCall = createApiCall(func, {
      settings: {
        retry: gax.createRetryOptions(
          [1],
          initialBackoffSettings,
          undefined,
          getResumptionRequestFn,
        ),
      },
    });

    try {
      await apiCall(
        {},
        {
          retry: {
            backoffSettings: overriBackoffSettings,
          },
        },
      );
    } catch (err) {
      assert(err instanceof Error);
      assert.strictEqual(
        err.message,
        'Resumption strategy can only be used with server streaming retries',
      );
    }
  });

  describe('in regards to OpenTelemetry Tracing', () => {
    let harness: OtelHarness;

    beforeEach(() => {
      clearMetadataCache();
      harness = new OtelHarness();
      harness.setup();
    });

    afterEach(() => {
      clearMetadataCache();
      harness.teardown();
      delete process.env.GOOGLE_SDK_NODE_ENABLE_TRACING;
    });

    it('calls traceCall with dynamicArgs, staticArgs, and isStreamingCall when tracing is enabled', async () => {
      const traceCallSpy = sinon.spy(tracerHelper, 'traceCall');

      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        otherArgs: {
          internalMethodName: 'Echo',
          headers: {
            'x-goog-api-client': 'gapic/1.2.3',
          },
        },
      });

      function func(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        callback(null, {data: 'hello'});
        return {cancel: () => {}};
      }

      const apiCall = gaxCreateApiCall(func, settings);
      await apiCall({param: 'test'}, undefined);

      assert.strictEqual(traceCallSpy.calledOnce, true);
      const [dynamicArgs, staticArgs, fn, isStreamingCall] =
        traceCallSpy.firstCall.args;

      assert.deepStrictEqual(dynamicArgs, {
        clientName: 'EchoClient',
        methodName: 'Echo',
        rpcType: 'grpc',
        apiName: 'google.example.v1.Echo',
      });
      assert.deepStrictEqual(staticArgs, {
        gcpClientService: 'example',
        gcpVersion: '1.2.3',
        gcpRepo: 'googleapis/google-cloud-node',
        gcpArtifact: '@google-cloud/example',
      });
      assert.strictEqual(typeof fn, 'function');
      assert.strictEqual(isStreamingCall, false);
    });

    it('passes isStreamingCall as true to traceCall for streaming calls when tracing is enabled', () => {
      const traceCallSpy = sinon.spy(tracerHelper, 'traceCall');

      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      const spy = sinon.spy(() => {
        const s = new PassThrough({objectMode: true});
        s.push(null);
        return Object.assign(s, {cancel: () => {}});
      });

      const apiCall = gaxCreateApiCall(
        spy as unknown as GRPCCall,
        settings,
        new StreamDescriptor(StreamType.SERVER_STREAMING, true),
      );
      void apiCall({}, undefined);

      assert.strictEqual(traceCallSpy.calledOnce, true);
      const [, , , isStreamingCall] = traceCallSpy.firstCall.args;
      assert.strictEqual(isStreamingCall, true);
    });

    it('gracefully handles missing apiName and internalMethodName when tracing is enabled', async () => {
      const traceCallSpy = sinon.spy(tracerHelper, 'traceCall');

      const settings = new gax.CallSettings({
        enableTelemetryTracing: true,
      });

      function func(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        callback(null, {data: 'hello'});
        return {cancel: () => {}};
      }

      const apiCall = gaxCreateApiCall(func, settings);
      await apiCall({}, undefined);

      assert.strictEqual(traceCallSpy.calledOnce, true);
      const [dynamicArgs] = traceCallSpy.firstCall.args;
      assert.deepStrictEqual(dynamicArgs, {
        clientName: '',
        methodName: '',
        rpcType: 'grpc',
        apiName: '',
      });
    });

    it('returns invokeCall directly without calling traceCall when tracing is disabled', async () => {
      const traceCallSpy = sinon.spy(tracerHelper, 'traceCall');

      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: false,
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      function func(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        callback(null, {data: 'hello'});
        return {cancel: () => {}};
      }

      const apiCall = gaxCreateApiCall(func, settings);
      await apiCall({}, undefined);

      assert.strictEqual(traceCallSpy.called, false);
      assert.strictEqual(harness.getSpans('google-gax').length, 0);
    });

    it('correctly pipes telemetry information into the active span for gRPC calls', async () => {
      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        otherArgs: {
          internalMethodName: 'Echo',
          servicePath: 'example.googleapis.com',
          headers: {
            'x-goog-api-client': 'gapic/1.2.3',
          },
        },
      });

      function func(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        callback(null, {data: 'hello'});
        return {
          cancel: () => {},
        };
      }

      const apiCall = gaxCreateApiCall(func, settings);
      const [response] = (await apiCall({}, undefined)) as [
        {data: string},
        unknown,
        unknown,
      ];
      assert.deepStrictEqual(response, {data: 'hello'});

      const spans = harness.getSpans('google-gax');
      assert.strictEqual(spans.length, 2);
      const attemptSpan = spans[0];
      const span = spans[1];
      assert.strictEqual(attemptSpan.name, 'google.example.v1.Echo/Echo');
      assert.strictEqual(attemptSpan.kind, SpanKind.CLIENT);
      assert.strictEqual(
        attemptSpan.spanContext().traceId,
        span.spanContext().traceId,
      );
      assert.strictEqual(
        attemptSpan.parentSpanContext?.spanId,
        span.spanContext().spanId,
      );
      assert.strictEqual(
        attemptSpan.attributes['url.domain'],
        'example.googleapis.com',
      );
      harness.assertServerAddressAndPort(
        {address: 'example.googleapis.com', port: 443},
        {span: attemptSpan},
      );
      assert.strictEqual(
        attemptSpan.attributes['rpc.method'],
        'google.example.v1.Echo/Echo',
      );
      assert.strictEqual(
        attemptSpan.attributes['http.request.method'],
        undefined,
      );
      assert.strictEqual(attemptSpan.attributes['gcp.client.version'], '1.2.3');
      harness.assertResponseStatus({rpcStatus: 'OK'}, {span: attemptSpan});
      assert.strictEqual(span.name, 'EchoClient.Echo');
      assert.strictEqual(span.kind, SpanKind.INTERNAL);
      assert.strictEqual(span.ended, true);
      assert.strictEqual(span.attributes['gcp.client.service'], 'example');
      assert.strictEqual(span.attributes['gcp.client.version'], '1.2.3');
      assert.strictEqual(
        span.attributes['gcp.client.repo'],
        'googleapis/google-cloud-node',
      );
      assert.strictEqual(
        span.attributes['gcp.client.artifact'],
        '@google-cloud/example',
      );
      assert.strictEqual(span.attributes['rpc.system.name'], 'grpc');
      assert.strictEqual(
        span.attributes['rpc.method'],
        'google.example.v1.Echo/Echo',
      );
      assert.strictEqual(
        span.attributes['url.domain'],
        'example.googleapis.com',
      );
      harness.assertResponseStatus({rpcStatus: 'OK'}, {span});
    });

    it('uses servicePath for cloud*.googleapis.com APIs and omits url.domain and server.address when servicePath is unset', async () => {
      function func(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        callback(null, {data: 'hello'});
        return {cancel: () => {}};
      }

      const kmsWithPath = gaxCreateApiCall(
        func,
        new gax.CallSettings({
          apiName: 'google.cloud.kms.v1.KeyManagementService',
          enableTelemetryTracing: true,
          otherArgs: {
            internalMethodName: 'GetKeyRing',
            servicePath: 'cloudkms.googleapis.com',
          },
        }),
      );
      await kmsWithPath({}, undefined);
      let spans = harness.getSpans('google-gax');
      assert.strictEqual(spans.length, 2);
      assert.strictEqual(
        spans[0].attributes['url.domain'],
        'cloudkms.googleapis.com',
      );
      assert.strictEqual(
        spans[1].attributes['url.domain'],
        'cloudkms.googleapis.com',
      );
      harness.assertServerAddressAndPort(
        {address: 'cloudkms.googleapis.com', port: 443},
        {span: spans[0]},
      );
      assert.strictEqual(spans[1].attributes['gcp.client.service'], 'kms');

      harness.reset();
      const kmsWithoutPath = gaxCreateApiCall(
        func,
        new gax.CallSettings({
          apiName: 'google.cloud.kms.v1.KeyManagementService',
          enableTelemetryTracing: true,
          otherArgs: {internalMethodName: 'GetKeyRing'},
        }),
      );
      await kmsWithoutPath({}, undefined);
      spans = harness.getSpans('google-gax');
      assert.strictEqual(spans.length, 2);
      assert.strictEqual(spans[0].attributes['url.domain'], undefined);
      assert.strictEqual(spans[0].attributes['server.address'], undefined);
      assert.strictEqual(spans[0].attributes['server.port'], undefined);
      assert.strictEqual(spans[1].attributes['url.domain'], undefined);
      assert.strictEqual(spans[1].attributes['server.address'], undefined);
    });

    it('enables tracing purely through GOOGLE_SDK_NODE_ENABLE_TRACING and resolves static metadata dynamically at runtime', async () => {
      process.env.GOOGLE_SDK_NODE_ENABLE_TRACING = 'true';
      const settings = new gax.CallSettings({
        apiName: 'google.cloud.redis.v1.CloudRedis',
        otherArgs: {
          internalMethodName: 'GetInstance',
          headers: {
            'x-goog-api-client': 'gapic/1.2.3',
          },
        },
      });

      function func(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        callback(null, {data: 'hello'});
        return {
          cancel: () => {},
        };
      }

      const apiCall = gaxCreateApiCall(func, settings);
      const [response] = (await apiCall({}, undefined)) as [
        {data: string},
        unknown,
        unknown,
      ];
      assert.deepStrictEqual(response, {data: 'hello'});

      const spans = harness.getSpans('google-gax');
      assert.strictEqual(spans.length, 2);
      const attemptSpan = spans[0];
      const span = spans[1];
      assert.strictEqual(
        attemptSpan.name,
        'google.cloud.redis.v1.CloudRedis/GetInstance',
      );
      assert.strictEqual(attemptSpan.kind, SpanKind.CLIENT);
      assert.strictEqual(attemptSpan.attributes['gcp.client.version'], '1.2.3');
      assert.strictEqual(span.name, 'CloudRedisClient.GetInstance');
      assert.strictEqual(span.ended, true);
      assert.strictEqual(span.attributes['gcp.client.service'], 'redis');
      assert.strictEqual(span.attributes['gcp.client.version'], '1.2.3');
      assert.ok(span.attributes['gcp.client.repo']);
      assert.ok(span.attributes['gcp.client.artifact']);
      assert.strictEqual(span.attributes['rpc.system.name'], 'grpc');
    });

    it('passes fallback flag through when using fallback createApiCall with default options', async () => {
      const traceCallSpy = sinon.spy(tracerHelper, 'traceCall');

      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        otherArgs: {
          internalMethodName: 'Echo',
          servicePath: 'example.googleapis.com',
        },
      });

      function func(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        callback(null, {data: 'hello'});
        return {
          cancel: () => {},
        };
      }

      const apiCall = fallbackCreateApiCall(func, settings);
      await apiCall({}, undefined);

      assert.strictEqual(traceCallSpy.calledOnce, true);
      const [dynamicArgs] = traceCallSpy.firstCall.args;
      assert.strictEqual(dynamicArgs.rpcType, 'http');

      const spans = harness.getSpans('google-gax');
      assert.strictEqual(spans.length, 2);
      const attemptSpan = spans[0];
      const span = spans[1];
      assert.strictEqual(attemptSpan.name, 'POST');
      assert.strictEqual(attemptSpan.kind, SpanKind.CLIENT);
      assert.strictEqual(
        attemptSpan.spanContext().traceId,
        span.spanContext().traceId,
      );
      assert.strictEqual(
        attemptSpan.parentSpanContext?.spanId,
        span.spanContext().spanId,
      );
      assert.strictEqual(attemptSpan.attributes['rpc.system.name'], 'http');
      assert.strictEqual(attemptSpan.attributes['http.request.method'], 'POST');
      assert.strictEqual(attemptSpan.attributes['rpc.method'], undefined);
      harness.assertServerAddressAndPort(
        {address: 'example.googleapis.com', port: 443},
        {span: attemptSpan},
      );
      harness.assertResponseStatus({httpStatus: 200}, {span: attemptSpan});
      assert.strictEqual(span.name, 'EchoClient.Echo');
      assert.strictEqual(span.kind, SpanKind.INTERNAL);
      assert.strictEqual(span.ended, true);
      assert.strictEqual(span.attributes['rpc.system.name'], 'http');
      assert.strictEqual(
        span.attributes['rpc.method'],
        'google.example.v1.Echo/Echo',
      );
      harness.assertResponseStatus({httpStatus: 200}, {span});
    });

    it('overrides an explicit _fallback argument, since the call is a fallback call by definition', async () => {
      const traceCallSpy = sinon.spy(tracerHelper, 'traceCall');

      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      function func(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        callback(null, {data: 'hello'});
        return {
          cancel: () => {},
        };
      }

      // `_fallback` is documented as "unused; for compatibility only" and is
      // never read. Reaching this function at all means the call is going over
      // the fallback transport, so `false` must not be able to mislabel it.
      const apiCall = fallbackCreateApiCall(func, settings, undefined, false);
      await apiCall({}, undefined);

      assert.strictEqual(traceCallSpy.calledOnce, true);
      const [dynamicArgs] = traceCallSpy.firstCall.args;
      assert.strictEqual(dynamicArgs.rpcType, 'http');

      const spans = harness.getSpans('google-gax');
      assert.strictEqual(spans.length, 2);
      const span = spans[1];
      assert.strictEqual(span.attributes['rpc.system.name'], 'http');
    });

    it('passes fallback flag and isStreamingCall as true for server-streaming fallback calls', () => {
      const traceCallSpy = sinon.spy(tracerHelper, 'traceCall');

      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      const spy = sinon.spy(() => {
        const s = new PassThrough({objectMode: true});
        s.push(null);
        return Object.assign(s, {cancel: () => {}});
      });

      const apiCall = fallbackCreateApiCall(
        spy as unknown as GRPCCall,
        settings,
        new StreamDescriptor(StreamType.SERVER_STREAMING, true),
      );
      void apiCall({}, undefined);

      assert.strictEqual(traceCallSpy.calledOnce, true);
      const [dynamicArgs, , , isStreamingCall] = traceCallSpy.firstCall.args;
      assert.strictEqual(dynamicArgs.rpcType, 'http');
      assert.strictEqual(isStreamingCall, true);
    });

    it('sets rpcType to grpc when _fallback is boolean false', async () => {
      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      function func(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        callback(null, {data: 'hello'});
        return {
          cancel: () => {},
        };
      }

      const apiCall = gaxCreateApiCall(func, settings, undefined, false);
      await apiCall({}, undefined);

      const spans = harness.getSpans('google-gax');
      assert.strictEqual(spans.length, 2);
      assert.strictEqual(spans[0].attributes['rpc.system.name'], 'grpc');
      assert.strictEqual(spans[1].attributes['rpc.system.name'], 'grpc');
    });

    it('sets rpcType to http when _fallback is "rest"', async () => {
      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      function func(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        callback(null, {data: 'hello'});
        return {
          cancel: () => {},
        };
      }

      const apiCall = gaxCreateApiCall(func, settings, undefined, 'rest');
      await apiCall({}, undefined);

      const spans = harness.getSpans('google-gax');
      assert.strictEqual(spans.length, 2);
      assert.strictEqual(spans[0].attributes['rpc.system.name'], 'http');
      assert.strictEqual(spans[1].attributes['rpc.system.name'], 'http');
    });

    it('sets rpcType to http when _fallback is "proto"', async () => {
      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      function func(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        callback(null, {data: 'hello'});
        return {
          cancel: () => {},
        };
      }

      const apiCall = gaxCreateApiCall(func, settings, undefined, 'proto');
      await apiCall({}, undefined);

      const spans = harness.getSpans('google-gax');
      assert.strictEqual(spans.length, 2);
      assert.strictEqual(spans[0].attributes['rpc.system.name'], 'http');
      assert.strictEqual(spans[1].attributes['rpc.system.name'], 'http');
    });

    it('records error details on the span when the API call fails', async () => {
      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      function failingFunc(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        const error = new GoogleError('RPC test failure');
        setImmediate(() => {
          callback(error);
        });
        return {
          cancel: () => {},
        };
      }

      const apiCall = gaxCreateApiCall(failingFunc, settings);
      const promise = apiCall({}, undefined);
      assert.strictEqual(harness.getSpans('google-gax').length, 0);

      await assert.rejects(
        async () => {
          await promise;
        },
        (err: GoogleError) => {
          assert.strictEqual(err.message, 'RPC test failure');
          return true;
        },
      );

      const spans = harness.getSpans('google-gax');
      assert.strictEqual(spans.length, 2);
      for (const span of spans) {
        assert.strictEqual(span.ended, true);
        assert.strictEqual(span.status.message, 'RPC test failure');
        assert.strictEqual(
          span.attributes['status.message'],
          'RPC test failure',
        );
        assert.strictEqual(span.events.length, 1);
        assert.strictEqual(span.events[0].name, 'exception');
      }
    });

    it('does not end span prematurely for successful asynchronous API calls', async () => {
      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      function asyncFunc(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        setImmediate(() => {
          callback(null, {data: 'hello'});
        });
        return {
          cancel: () => {},
        };
      }

      const apiCall = gaxCreateApiCall(asyncFunc, settings);
      const promise = apiCall({}, undefined);

      // Verify the span is not ended prematurely while the call is in flight
      assert.strictEqual(harness.getSpans('google-gax').length, 0);

      const [response] = (await promise) as [{data: string}, unknown, unknown];
      assert.deepStrictEqual(response, {data: 'hello'});

      // Spans must only be ended after completion
      const spans = harness.getSpans('google-gax');
      assert.strictEqual(spans.length, 2);
      assert.strictEqual(spans[0].ended, true);
      assert.strictEqual(spans[0].name, 'google.example.v1.Echo/Echo');
      const span = spans[1];
      assert.strictEqual(span.ended, true);
      assert.strictEqual(span.name, 'EchoClient.Echo');
    });

    it('cancels the call and ends the span', async () => {
      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      function cancellableFunc(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        const timeoutId = setTimeout(() => {
          callback(null, {data: 'done'});
        }, 5000);
        return {
          cancel: () => {
            clearTimeout(timeoutId);
            const err = new GoogleError('cancelled');
            err.code = status.CANCELLED;
            callback(err);
          },
        };
      }

      const apiCall = gaxCreateApiCall(cancellableFunc, settings);
      const promise = apiCall({}, undefined);
      assert.strictEqual(typeof promise.cancel, 'function');
      promise.cancel();

      await assert.rejects(async () => {
        await promise;
      });

      const spans = harness.getSpans('google-gax');
      assert.strictEqual(spans.length, 1);
      const span = spans[0];
      assert.strictEqual(span.ended, true);
    });

    it('manages span lifetime for streaming API calls until stream ends', done => {
      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      const spy = sinon.spy(() => {
        const s = new PassThrough({
          objectMode: true,
        });
        s.push({data: 'chunk1'});
        s.push({data: 'chunk2'});
        s.push(null);
        return Object.assign(s, {cancel: () => {}});
      });

      const apiCall = gaxCreateApiCall(
        spy as unknown as GRPCCall,
        settings,
        new StreamDescriptor(StreamType.SERVER_STREAMING, true),
      );
      const stream = apiCall({}, undefined) as CancellableStream;
      assert.strictEqual(harness.getSpans('google-gax').length, 0);

      const received: unknown[] = [];
      stream.on('data', chunk => {
        received.push(chunk);
        // Span must remain active while streaming chunks
        assert.strictEqual(harness.getSpans('google-gax').length, 0);
      });
      stream.on('end', () => {
        try {
          assert.strictEqual(received.length, 2);
          const spans = harness.getSpans('google-gax');
          assert.strictEqual(spans.length, 2);
          const attemptSpan = spans[0];
          const span = spans[1];
          assert.strictEqual(attemptSpan.ended, true);
          assert.strictEqual(attemptSpan.name, 'google.example.v1.Echo/Echo');
          assert.strictEqual(attemptSpan.kind, SpanKind.CLIENT);
          assert.strictEqual(span.ended, true);
          assert.strictEqual(span.name, 'EchoClient.Echo');
          assert.strictEqual(span.attributes['rpc.system.name'], 'grpc');
          done();
        } catch (e) {
          done(e);
        }
      });
    });

    it('records error details on the span when a streaming API call errors', done => {
      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      const spy = sinon.spy(() => {
        const s = new PassThrough({
          objectMode: true,
        });
        setImmediate(() => {
          s.emit('error', new GoogleError('streaming test failure'));
        });
        return Object.assign(s, {cancel: () => {}});
      });

      const apiCall = gaxCreateApiCall(
        spy as unknown as GRPCCall,
        settings,
        new StreamDescriptor(StreamType.SERVER_STREAMING, true),
      );
      const stream = apiCall({}, undefined) as CancellableStream;
      assert.strictEqual(harness.getSpans('google-gax').length, 0);

      stream.on('error', (err: GoogleError) => {
        try {
          assert.strictEqual(err.message, 'streaming test failure');
          const spans = harness.getSpans('google-gax');
          assert.strictEqual(spans.length, 2);
          for (const span of spans) {
            assert.strictEqual(span.ended, true);
            assert.strictEqual(span.status.message, 'streaming test failure');
            assert.strictEqual(
              span.attributes['status.message'],
              'streaming test failure',
            );
            assert.strictEqual(span.events.length, 1);
            assert.strictEqual(span.events[0].name, 'exception');
          }
          done();
        } catch (e) {
          done(e);
        }
      });
    });

    describe('resend count', () => {
      // The unary retry loop is shared by both transports, and the only thing
      // that distinguishes them on the span is `rpc.system.name` and the name
      // the count is reported under. Running the same cases through both entry
      // points is what stops the count from being reported on one transport
      // only, or from being reported under the other transport's name.
      const transports = [
        {
          name: 'gRPC',
          rpcType: 'grpc',
          createApiCall: gaxCreateApiCall,
        },
        {
          name: 'HTTP fallback',
          rpcType: 'http',
          createApiCall: fallbackCreateApiCall,
        },
      ] as const;

      const retryingSettings = () =>
        new gax.CallSettings({
          apiName: 'google.example.v1.Echo',
          enableTelemetryTracing: true,
          timeout: 0,
          retry: utils.createRetryOptions(0, 0, 0, 0, 0, 0, 100),
          otherArgs: {
            internalMethodName: 'Echo',
          },
        });

      for (const transport of transports) {
        const expectedAttemptSpanName =
          transport.rpcType === 'http' ? 'POST' : 'google.example.v1.Echo/Echo';
        describe(`over ${transport.name}`, () => {
          it('omits resend count when the call succeeds on the first attempt', async () => {
            let attempts = 0;
            function func(
              argument: {},
              metadata: {},
              options: {},
              callback: (err: GoogleError | null, resp?: unknown) => void,
            ) {
              attempts++;
              callback(null, {data: 'hello'});
              return {cancel: () => {}};
            }

            const apiCall = transport.createApiCall(func, retryingSettings());
            await apiCall({}, undefined);

            assert.strictEqual(attempts, 1);
            const spans = harness.getSpans('google-gax');
            assert.strictEqual(spans.length, 1 + attempts);
            const span = spans.find(s => s.name === 'EchoClient.Echo')!;
            assert.ok(span);
            // Asserting the transport too, so that a span accidentally
            // produced by the other one cannot satisfy this test.
            assert.strictEqual(
              span.attributes['rpc.system.name'],
              transport.rpcType,
            );
            harness.assertResendCount(0, {span});
            const attemptSpans = spans.filter(
              s => s.name === expectedAttemptSpanName,
            );
            assert.strictEqual(attemptSpans.length, attempts);
            harness.assertResendCount(0, {span: attemptSpans[0]});
          });

          it('reports one resend per retry', async () => {
            let attempts = 0;
            function func(
              argument: {},
              metadata: {},
              options: {},
              callback: (err: GoogleError | null, resp?: unknown) => void,
            ) {
              attempts++;
              if (attempts < 3) {
                const error = new GoogleError('transient failure');
                error.code = FAKE_STATUS_CODE_1;
                callback(error);
              } else {
                callback(null, {data: 'hello'});
              }
              return {cancel: () => {}};
            }

            const apiCall = transport.createApiCall(func, retryingSettings());
            await apiCall({}, undefined);

            assert.strictEqual(attempts, 3);
            const spans = harness.getSpans('google-gax');
            assert.strictEqual(spans.length, 1 + attempts);
            const span = spans.find(s => s.name === 'EchoClient.Echo')!;
            assert.ok(span);
            assert.strictEqual(
              span.attributes['rpc.system.name'],
              transport.rpcType,
            );
            // Resend count is only set on low level network attempt spans, not client request spans.
            harness.assertResendCount(0, {span});
            const attemptSpans = spans.filter(
              s => s.name === expectedAttemptSpanName,
            );
            assert.strictEqual(attemptSpans.length, attempts);
            attemptSpans.forEach((attemptSpan, idx) => {
              assert.strictEqual(attemptSpan.kind, SpanKind.CLIENT);
              assert.strictEqual(
                attemptSpan.parentSpanContext?.spanId,
                span.spanContext().spanId,
              );
              harness.assertResendCount(idx, {span: attemptSpan});
              if (idx < attempts - 1) {
                assert.strictEqual(
                  attemptSpan.status.code,
                  SpanStatusCode.ERROR,
                );
                assert.strictEqual(
                  attemptSpan.status.message,
                  'transient failure',
                );
                assert.strictEqual(attemptSpan.events.length, 1);
                assert.strictEqual(attemptSpan.events[0].name, 'exception');
              } else {
                assert.strictEqual(
                  attemptSpan.status.code,
                  SpanStatusCode.UNSET,
                );
                harness.assertResponseStatus(
                  transport.rpcType === 'http'
                    ? {httpStatus: 200}
                    : {rpcStatus: 'OK'},
                  {span: attemptSpan},
                );
              }
            });
            assert.strictEqual(span.status.code, SpanStatusCode.UNSET);
            harness.assertResponseStatus(
              transport.rpcType === 'http'
                ? {httpStatus: 200}
                : {rpcStatus: 'OK'},
              {span},
            );
          });

          it('reports resends correctly when retries are exhausted by maxRetries', async () => {
            let attempts = 0;
            function func(
              argument: {},
              metadata: {},
              options: {},
              callback: (err: GoogleError | null, resp?: unknown) => void,
            ) {
              attempts++;
              const error = new GoogleError('retryable');
              error.code = FAKE_STATUS_CODE_1;
              callback(error);
              return {cancel: () => {}};
            }

            const settings = new gax.CallSettings({
              apiName: 'google.example.v1.Echo',
              enableTelemetryTracing: true,
              timeout: 0,
              maxRetries: 2,
              retry: gax.createRetryOptions([FAKE_STATUS_CODE_1], {
                initialRetryDelayMillis: 1,
                retryDelayMultiplier: 1,
                maxRetryDelayMillis: 1,
                initialRpcTimeoutMillis: 0,
                rpcTimeoutMultiplier: 1,
                maxRpcTimeoutMillis: 0,
                maxRetries: 2,
              }),
              otherArgs: {
                internalMethodName: 'Echo',
              },
            });

            const apiCall = transport.createApiCall(func, settings);
            await assert.rejects(async () => {
              await apiCall({}, undefined);
            });

            assert.strictEqual(attempts, 2);
            const spans = harness.getSpans('google-gax');
            assert.strictEqual(spans.length, 1 + attempts);
            const span = spans.find(s => s.name === 'EchoClient.Echo')!;
            assert.ok(span);
            assert.strictEqual(
              span.attributes['rpc.system.name'],
              transport.rpcType,
            );
            // 2 attempts made: initial send + 1 resend. The 2nd retry was not sent because maxRetries was reached.
            harness.assertResendCount(0, {span});
            const attemptSpans = spans.filter(
              s => s.name === expectedAttemptSpanName,
            );
            assert.strictEqual(attemptSpans.length, attempts);
            attemptSpans.forEach((attemptSpan, idx) => {
              harness.assertResendCount(idx, {span: attemptSpan});
            });
          });

          it('reports resends correctly when retries are exhausted by totalTimeoutMillis', async () => {
            let attempts = 0;
            function func(
              argument: {},
              metadata: {},
              options: {},
              callback: (err: GoogleError | null, resp?: unknown) => void,
            ) {
              attempts++;
              const error = new GoogleError('retryable');
              error.code = FAKE_STATUS_CODE_1;
              callback(error);
              return {cancel: () => {}};
            }

            const settings = new gax.CallSettings({
              apiName: 'google.example.v1.Echo',
              enableTelemetryTracing: true,
              timeout: 0,
              retry: gax.createRetryOptions([FAKE_STATUS_CODE_1], {
                initialRetryDelayMillis: 20,
                retryDelayMultiplier: 1,
                maxRetryDelayMillis: 20,
                initialRpcTimeoutMillis: 0,
                rpcTimeoutMultiplier: 1,
                maxRpcTimeoutMillis: 0,
                totalTimeoutMillis: 10,
              }),
              otherArgs: {
                internalMethodName: 'Echo',
              },
            });

            const apiCall = transport.createApiCall(func, settings);
            await assert.rejects(async () => {
              await apiCall({}, undefined);
            });

            const spans = harness.getSpans('google-gax');
            assert.strictEqual(spans.length, 1 + attempts);
            const span = spans.find(s => s.name === 'EchoClient.Echo')!;
            assert.ok(span);
            assert.strictEqual(
              span.attributes['rpc.system.name'],
              transport.rpcType,
            );
            harness.assertResendCount(0, {span});
            const attemptSpans = spans.filter(
              s => s.name === expectedAttemptSpanName,
            );
            assert.strictEqual(attemptSpans.length, attempts);
            attemptSpans.forEach((attemptSpan, idx) => {
              harness.assertResendCount(idx, {span: attemptSpan});
            });
          });

          it('omits resend count across multiple pages of an auto-paginated call when no retries occur', async () => {
            const pageDescriptor = new PageDescriptor(
              'pageToken',
              'nextPageToken',
              'secrets',
            );
            let pageRequests = 0;
            function func(
              argument: {pageToken?: string},
              metadata: {},
              options: {},
              callback: (err: GoogleError | null, resp?: unknown) => void,
            ) {
              pageRequests++;
              if (!argument.pageToken) {
                callback(null, {
                  secrets: [{name: 's1'}],
                  nextPageToken: 'page-2',
                });
              } else if (argument.pageToken === 'page-2') {
                callback(null, {
                  secrets: [{name: 's2'}],
                  nextPageToken: 'page-3',
                });
              } else {
                callback(null, {
                  secrets: [{name: 's3'}],
                  nextPageToken: '',
                });
              }
              return {cancel: () => {}};
            }

            const apiCall = transport.createApiCall(
              func,
              retryingSettings(),
              pageDescriptor,
            );
            const [resources] = (await apiCall({}, undefined)) as ResultTuple;

            assert.strictEqual(pageRequests, 3);
            assert.deepStrictEqual(resources, [
              {name: 's1'},
              {name: 's2'},
              {name: 's3'},
            ]);
            const spans = harness.getSpans('google-gax');
            assert.strictEqual(spans.length, 1 + pageRequests);
            const span = spans.find(s => s.name === 'EchoClient.Echo')!;
            assert.ok(span);
            harness.assertResendCount(0, {span});
            const attemptSpans = spans.filter(
              s => s.name === expectedAttemptSpanName,
            );
            assert.strictEqual(attemptSpans.length, pageRequests);
            for (const attemptSpan of attemptSpans) {
              harness.assertResendCount(0, {span: attemptSpan});
            }
          });

          it('resets per-attempt resend count on subsequent pages after an earlier page retries', async () => {
            const pageDescriptor = new PageDescriptor(
              'pageToken',
              'nextPageToken',
              'secrets',
            );
            let totalCalls = 0;
            function func(
              argument: {pageToken?: string},
              metadata: {},
              options: {},
              callback: (err: GoogleError | null, resp?: unknown) => void,
            ) {
              totalCalls++;
              if (!argument.pageToken && totalCalls === 1) {
                const error = new GoogleError('transient');
                error.code = FAKE_STATUS_CODE_1;
                callback(error);
              } else if (!argument.pageToken) {
                callback(null, {
                  secrets: [{name: 's1'}],
                  nextPageToken: 'page-2',
                });
              } else {
                callback(null, {
                  secrets: [{name: 's2'}],
                  nextPageToken: '',
                });
              }
              return {cancel: () => {}};
            }

            const apiCall = transport.createApiCall(
              func,
              retryingSettings(),
              pageDescriptor,
            );
            await apiCall({}, undefined);

            assert.strictEqual(totalCalls, 3);
            const spans = harness.getSpans('google-gax');
            assert.strictEqual(spans.length, 1 + totalCalls);
            const span = spans.find(s => s.name === 'EchoClient.Echo')!;
            assert.ok(span);
            harness.assertResendCount(0, {span});
            const attemptSpans = spans.filter(
              s => s.name === expectedAttemptSpanName,
            );
            assert.strictEqual(attemptSpans.length, 3);
            // Page 1 initial attempt: 0, Page 1 retry: 1, Page 2 initial attempt: 0
            harness.assertResendCount(0, {span: attemptSpans[0]});
            harness.assertResendCount(1, {span: attemptSpans[1]});
            harness.assertResendCount(0, {span: attemptSpans[2]});
          });
        });
      }

      // Server-streaming is gRPC-only here by construction: the fallback
      // serves server-streaming through the `rest` branch of `setStream`,
      // which has no retry loop at all, so there is no resend to count.
      it('reports resends for a retried server-streaming gRPC call', done => {
        const settings = new gax.CallSettings({
          apiName: 'google.example.v1.Echo',
          enableTelemetryTracing: true,
          otherArgs: {
            internalMethodName: 'Echo',
          },
        });

        const retryableError = Object.assign(new GoogleError('UNAVAILABLE'), {
          code: status.UNAVAILABLE,
        });

        let attempts = 0;
        const spy = sinon.spy(() => {
          attempts++;
          const s = new PassThrough({objectMode: true});
          setImmediate(() => {
            s.emit('error', retryableError);
          });
          return Object.assign(s, {cancel: () => {}});
        });

        const apiCall = gaxCreateApiCall(
          spy as unknown as GRPCCall,
          settings,
          new StreamDescriptor(StreamType.SERVER_STREAMING, false, true),
        );

        // Server-streaming calls retry inside the stream rather than through
        // `retryable`, so this covers the other half of the wiring. The budget
        // is capped with maxRetries so the call terminates deterministically
        // instead of racing a wall-clock timeout.
        const stream = apiCall(
          {},
          {
            retry: gax.createRetryOptions([status.UNAVAILABLE], {
              initialRetryDelayMillis: 1,
              retryDelayMultiplier: 1,
              maxRetryDelayMillis: 1,
              initialRpcTimeoutMillis: 0,
              rpcTimeoutMultiplier: 1,
              maxRpcTimeoutMillis: 0,
              maxRetries: 2,
            }),
          },
        ) as CancellableStream;

        stream.on('error', () => {
          try {
            // Three attempts: the initial send plus the two allowed resends.
            assert.strictEqual(attempts, 3);
            const spans = harness.getSpans('google-gax');
            assert.strictEqual(spans.length, 1 + attempts);
            const span = spans.find(s => s.name === 'EchoClient.Echo')!;
            assert.ok(span);
            assert.strictEqual(span.attributes['rpc.system.name'], 'grpc');
            harness.assertResendCount(0, {span});
            const attemptSpans = spans.filter(
              s => s.name === 'google.example.v1.Echo/Echo',
            );
            assert.strictEqual(attemptSpans.length, attempts);
            attemptSpans.forEach((attemptSpan, idx) => {
              harness.assertResendCount(idx, {span: attemptSpan});
            });
            done();
          } catch (e) {
            done(e);
          }
        });
      });

      it('reports resends for a default retry-request server-streaming gRPC call', done => {
        const settings = new gax.CallSettings({
          apiName: 'google.example.v1.Echo',
          enableTelemetryTracing: true,
          otherArgs: {
            internalMethodName: 'Echo',
          },
        });

        const retryableError = Object.assign(new GoogleError('UNAVAILABLE'), {
          code: status.UNAVAILABLE,
        });

        let attempts = 0;
        const spy = sinon.spy(() => {
          attempts++;
          const s = new PassThrough({objectMode: true});
          setImmediate(() => {
            s.emit('error', retryableError);
          });
          return Object.assign(s, {cancel: () => {}});
        });

        const apiCall = gaxCreateApiCall(
          spy as unknown as GRPCCall,
          settings,
          new StreamDescriptor(StreamType.SERVER_STREAMING),
        );

        const stream = apiCall(
          {},
          {
            retryRequestOptions: {
              retries: 2,
              shouldRetryFn: () => true,
            },
          },
        ) as CancellableStream;

        stream.on('error', () => {
          try {
            assert.strictEqual(attempts, 3);
            const spans = harness.getSpans('google-gax');
            assert.strictEqual(spans.length, 1 + attempts);
            const span = spans.find(s => s.name === 'EchoClient.Echo')!;
            assert.ok(span);
            assert.strictEqual(span.attributes['rpc.system.name'], 'grpc');
            harness.assertResendCount(0, {span});
            const attemptSpans = spans.filter(
              s => s.name === 'google.example.v1.Echo/Echo',
            );
            assert.strictEqual(attemptSpans.length, attempts);
            attemptSpans.forEach((attemptSpan, idx) => {
              harness.assertResendCount(idx, {span: attemptSpan});
            });
            done();
          } catch (e) {
            done(e);
          }
        });
      });
    });

    describe('client request span to low level network per-attempt span correlation', () => {
      it('populates url.template and updates low level network span name when using a real REST fallback stub', async () => {
        const authClient = new PassThroughClient();
        const fallbackClient = new FallbackGrpcClient({
          auth: new GoogleAuth({authClient}),
          servicePath: 'echo.googleapis.com',
          port: 443,
          enableTelemetryTracing: true,
        });
        const protos = fallbackClient.loadProto(echoProtoJson);
        const echoService = protos.lookupService('Echo');
        utils.setMockFallbackResponse(
          fallbackClient,
          new Response(Buffer.from(JSON.stringify({content: 'hello'}))),
        );

        const defaults = fallbackClient.constructSettings(
          'google.showcase.v1beta1.Echo',
          {
            interfaces: {
              'google.showcase.v1beta1.Echo': {
                methods: {
                  Echo: {timeout_millis: 5000},
                },
              },
            },
          },
          {},
          {'x-goog-api-client': 'test'},
        );

        const stubPromise = fallbackClient
          .createStub(echoService, {
            servicePath: 'echo.googleapis.com',
            port: 443,
          })
          .then(stub => stub.echo.bind(stub) as unknown as GRPCCall);

        const apiCall = fallbackCreateApiCall(stubPromise, defaults.echo);
        await apiCall({content: 'hello'}, undefined);

        const spans = harness.getSpans('google-gax');
        assert.strictEqual(spans.length, 2);

        const networkSpan = spans.find(
          s => s.name === 'POST /v1beta1/echo:echo',
        )!;
        const clientRequestSpan = spans.find(
          s => s.name === 'EchoClient.Echo',
        )!;
        assert.ok(networkSpan);
        assert.ok(clientRequestSpan);
        assert.strictEqual(
          networkSpan.attributes['http.request.method'],
          'POST',
        );
        assert.strictEqual(
          networkSpan.attributes['url.template'],
          '/v1beta1/echo:echo',
        );
        assert.strictEqual(
          clientRequestSpan.attributes['url.template'],
          '/v1beta1/echo:echo',
        );
      });

      it('ties concurrent low level network attempt spans to their respective client request spans without cross-talk', async () => {
        const echoSettings = new gax.CallSettings({
          apiName: 'google.example.v1.Echo',
          enableTelemetryTracing: true,
          otherArgs: {
            internalMethodName: 'Echo',
          },
        });

        const expandSettings = new gax.CallSettings({
          apiName: 'google.example.v1.Echo',
          enableTelemetryTracing: true,
          otherArgs: {
            internalMethodName: 'Expand',
          },
        });

        const makeStub = (delayMs: number): GRPCCall => {
          return ((
            argument: {},
            metadata: {},
            options: {},
            callback: Function,
          ): GRPCCallResult => {
            setTimeout(() => {
              callback(null, {ok: true});
            }, delayMs);
            return {cancel: () => {}};
          }) as unknown as GRPCCall;
        };

        const echoCall = gaxCreateApiCall(makeStub(15), echoSettings);
        const expandCall = gaxCreateApiCall(makeStub(5), expandSettings);

        await Promise.all([
          echoCall({id: 1}, undefined),
          expandCall({id: 2}, undefined),
        ]);

        const spans = harness.getSpans('google-gax');
        assert.strictEqual(spans.length, 4);

        const clientRequestEcho = spans.find(
          s => s.name === 'EchoClient.Echo',
        )!;
        const clientRequestExpand = spans.find(
          s => s.name === 'EchoClient.Expand',
        )!;
        const networkEcho = spans.find(
          s => s.name === 'google.example.v1.Echo/Echo',
        )!;
        const networkExpand = spans.find(
          s => s.name === 'google.example.v1.Echo/Expand',
        )!;

        assert.ok(
          clientRequestEcho &&
            clientRequestExpand &&
            networkEcho &&
            networkExpand,
        );
        assert.notStrictEqual(
          clientRequestEcho.spanContext().spanId,
          clientRequestExpand.spanContext().spanId,
        );

        assert.strictEqual(
          networkEcho.spanContext().traceId,
          clientRequestEcho.spanContext().traceId,
        );
        assert.strictEqual(
          networkEcho.parentSpanContext?.spanId,
          clientRequestEcho.spanContext().spanId,
        );

        assert.strictEqual(
          networkExpand.spanContext().traceId,
          clientRequestExpand.spanContext().traceId,
        );
        assert.strictEqual(
          networkExpand.parentSpanContext?.spanId,
          clientRequestExpand.spanContext().spanId,
        );
      });
    });
  });

  describe('in regards to Telemetry Logging', () => {
    interface CapturedLog {
      namespace: string;
      fields: loggerHelper.GaxLogFields;
      args: unknown[];
    }

    class TestLogSink implements loggingUtils.DebugLogBackend {
      logs: CapturedLog[] = [];
      filters: string[] = [];

      log(
        namespace: string,
        fields: loggingUtils.LogFields,
        ...args: unknown[]
      ): void {
        this.logs.push({
          namespace,
          fields: fields as loggerHelper.GaxLogFields,
          args,
        });
      }

      setFilters(filters: string[]): void {
        this.filters = filters;
      }
    }

    let sink: TestLogSink;
    let harness: OtelHarness;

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

    it('calls logCall and logNetworkAttempt with attemptDynamicArgs, staticArgs, and isStreamingCall when logging is enabled', async () => {
      const logCallSpy = sinon.spy(loggerHelper, 'logCall');
      const logNetworkAttemptSpy = sinon.spy(loggerHelper, 'logNetworkAttempt');

      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryLogging: true,
        otherArgs: {
          internalMethodName: 'Echo',
          headers: {
            'x-goog-api-client': 'gapic/1.2.3',
          },
        },
      });

      function func(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        callback(null, {data: 'hello'});
        return {cancel: () => {}};
      }

      const apiCall = gaxCreateApiCall(func, settings);
      await apiCall({param: 'test'}, undefined);

      assert.strictEqual(logCallSpy.calledOnce, true);
      assert.strictEqual(logNetworkAttemptSpy.calledOnce, true);

      const expectedDynamicArgs = {
        clientName: 'EchoClient',
        methodName: 'Echo',
        rpcType: 'grpc',
        apiName: 'google.example.v1.Echo',
      };
      const expectedStaticArgs = {
        gcpClientService: 'example',
        gcpVersion: '1.2.3',
        gcpRepo: 'googleapis/google-cloud-node',
        gcpArtifact: '@google-cloud/example',
      };

      const [callDynamicArgs, callStaticArgs, callFn, callIsStreaming] =
        logCallSpy.firstCall.args;
      assert.deepStrictEqual(callDynamicArgs, expectedDynamicArgs);
      assert.deepStrictEqual(callStaticArgs, expectedStaticArgs);
      assert.strictEqual(typeof callFn, 'function');
      assert.strictEqual(callIsStreaming, false);

      const [
        attemptDynamicArgs,
        attemptStaticArgs,
        attemptFn,
        attemptIsStreaming,
      ] = logNetworkAttemptSpy.firstCall.args;
      assert.deepStrictEqual(attemptDynamicArgs, expectedDynamicArgs);
      assert.deepStrictEqual(attemptStaticArgs, expectedStaticArgs);
      assert.strictEqual(typeof attemptFn, 'function');
      assert.strictEqual(attemptIsStreaming, false);

      assert.strictEqual(sink.logs.length, 0);

      // Verify streaming flag is forwarded as true for streaming calls.
      const streamSpy = sinon.spy(() => {
        const s = new PassThrough({objectMode: true});
        s.push(null);
        return Object.assign(s, {cancel: () => {}});
      });
      const streamingApiCall = gaxCreateApiCall(
        streamSpy as unknown as GRPCCall,
        settings,
        new StreamDescriptor(StreamType.SERVER_STREAMING, true),
      );
      void streamingApiCall({}, undefined);
      await new Promise<void>(resolve => setImmediate(resolve));

      assert.strictEqual(logCallSpy.secondCall.args[3], true);
      assert.strictEqual(logNetworkAttemptSpy.secondCall.args[3], true);
    });

    it('returns invokeCall directly without calling logCall or logNetworkAttempt when logging and tracing are disabled', async () => {
      const logCallSpy = sinon.spy(loggerHelper, 'logCall');
      const logNetworkAttemptSpy = sinon.spy(loggerHelper, 'logNetworkAttempt');

      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryLogging: false,
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      function func(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        callback(new GoogleError('RPC failure'));
        return {cancel: () => {}};
      }

      const apiCall = gaxCreateApiCall(func, settings);
      await assert.rejects(async () => {
        await apiCall({}, undefined);
      });

      assert.strictEqual(logCallSpy.called, false);
      assert.strictEqual(logNetworkAttemptSpy.called, false);
      assert.strictEqual(sink.logs.length, 0);
    });

    it('emits L4 DEBUG logs for failed retry attempts and omits L3 WARNING log when retry succeeds', async () => {
      let attempts = 0;
      function func(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        attempts++;
        if (attempts < 3) {
          const error = new GoogleError('transient failure');
          error.code = FAKE_STATUS_CODE_1;
          callback(error);
        } else {
          callback(null, {data: 'hello'});
        }
        return {cancel: () => {}};
      }

      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryLogging: true,
        timeout: 0,
        retry: utils.createRetryOptions(0, 0, 0, 0, 0, 0, 100),
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      const apiCall = gaxCreateApiCall(func, settings);
      await apiCall({}, undefined);

      assert.strictEqual(attempts, 3);
      assert.strictEqual(sink.logs.length, 2);
      for (const entry of sink.logs) {
        assert.strictEqual(entry.fields.severity, 'DEBUG');
        assert.strictEqual(entry.fields.other, undefined);
        assert.deepStrictEqual(entry.args, [
          'RPC attempt failed: %s',
          'transient failure',
        ]);
      }
    });

    it('correlates L4 DEBUG logs with the T4 attempt span and L3 WARNING log with the T3 client request span when tracing and logging are both enabled', async () => {
      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        enableTelemetryLogging: true,
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      function failingFunc(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        setImmediate(() => {
          callback(new GoogleError('correlated failure'));
        });
        return {cancel: () => {}};
      }

      const apiCall = gaxCreateApiCall(failingFunc, settings);
      await assert.rejects(async () => {
        await apiCall({}, undefined);
      });

      const spans = harness.getSpans('google-gax');
      assert.strictEqual(spans.length, 2);
      const attemptSpan = spans.find(
        s => s.name === 'google.example.v1.Echo/Echo',
      )!;
      const clientRequestSpan = spans.find(s => s.name === 'EchoClient.Echo')!;
      assert.ok(attemptSpan);
      assert.ok(clientRequestSpan);

      assert.strictEqual(sink.logs.length, 2);
      const attemptLog = sink.logs.find(l => l.fields.severity === 'DEBUG')!;
      const callLog = sink.logs.find(l => l.fields.severity === 'WARNING')!;
      assert.ok(attemptLog);
      assert.ok(callLog);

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
        clientRequestSpan.spanContext().traceId,
      );
      assert.strictEqual(
        callLog.fields.span_id,
        clientRequestSpan.spanContext().spanId,
      );
      assert.strictEqual(callLog.fields.trace_sampled, true);
    });

    it('emits logs with rpc.method and without spans when logging is enabled and tracing is disabled', async () => {
      const logCallSpy = sinon.spy(loggerHelper, 'logCall');
      const logNetworkAttemptSpy = sinon.spy(loggerHelper, 'logNetworkAttempt');
      const traceCallSpy = sinon.spy(tracerHelper, 'traceCall');
      const traceAttemptSpy = sinon.spy(tracerHelper, 'traceAttempt');

      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: false,
        enableTelemetryLogging: true,
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      function failingFunc(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        setImmediate(() => {
          callback(new GoogleError('logging only failure'));
        });
        return {cancel: () => {}};
      }

      const apiCall = gaxCreateApiCall(failingFunc, settings);
      await assert.rejects(async () => {
        await apiCall({}, undefined);
      });

      assert.strictEqual(logCallSpy.calledOnce, true);
      assert.strictEqual(logNetworkAttemptSpy.calledOnce, true);
      assert.strictEqual(traceCallSpy.called, false);
      assert.strictEqual(traceAttemptSpy.called, false);
      assert.strictEqual(harness.getSpans('google-gax').length, 0);

      assert.strictEqual(sink.logs.length, 2);
      const [attemptLog, callLog] = sink.logs;
      assert.strictEqual(attemptLog.fields.severity, 'DEBUG');
      assert.strictEqual(attemptLog.fields.trace_id, undefined);
      assert.strictEqual(attemptLog.fields.span_id, undefined);
      assert.strictEqual(attemptLog.fields.trace_sampled, undefined);
      assert.strictEqual(attemptLog.fields.other, undefined);
      assert.strictEqual(
        attemptLog.fields['rpc.method'],
        'google.example.v1.Echo/Echo',
      );
      assert.strictEqual(callLog.fields.severity, 'WARNING');
      assert.strictEqual(callLog.fields.trace_id, undefined);
      assert.strictEqual(callLog.fields.span_id, undefined);
      assert.strictEqual(callLog.fields.trace_sampled, undefined);
      assert.strictEqual(callLog.fields.other, undefined);
      assert.strictEqual(
        callLog.fields['rpc.method'],
        'google.example.v1.Echo/Echo',
      );
    });

    it('emits spans without logs when tracing is enabled and logging is disabled', async () => {
      const logCallSpy = sinon.spy(loggerHelper, 'logCall');
      const logNetworkAttemptSpy = sinon.spy(loggerHelper, 'logNetworkAttempt');
      const traceCallSpy = sinon.spy(tracerHelper, 'traceCall');
      const traceAttemptSpy = sinon.spy(tracerHelper, 'traceAttempt');

      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        enableTelemetryLogging: false,
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      function failingFunc(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        setImmediate(() => {
          callback(new GoogleError('tracing only failure'));
        });
        return {cancel: () => {}};
      }

      const apiCall = gaxCreateApiCall(failingFunc, settings);
      await assert.rejects(async () => {
        await apiCall({}, undefined);
      });

      assert.strictEqual(traceCallSpy.calledOnce, true);
      assert.strictEqual(traceAttemptSpy.calledOnce, true);
      assert.strictEqual(logCallSpy.called, false);
      assert.strictEqual(logNetworkAttemptSpy.called, false);
      assert.strictEqual(sink.logs.length, 0);

      const spans = harness.getSpans('google-gax');
      assert.strictEqual(spans.length, 2);
      assert.ok(spans.find(s => s.name === 'google.example.v1.Echo/Echo'));
      assert.ok(spans.find(s => s.name === 'EchoClient.Echo'));
    });

    it('preserves outer OpenTelemetry span correlation across funcPromise and retries in logging-only mode without async context propagation', async () => {
      // Replace OtelHarness's AsyncLocalStorageContextManager with a synchronous
      // stack-only ContextManager so context.active() resets to ROOT_CONTEXT across
      // funcPromise.then(...) microtasks and retry timers.
      harness.teardown();
      class StackOnlyContextManager implements ContextManager {
        private stack: Context[] = [];
        active(): Context {
          return this.stack[this.stack.length - 1] ?? ROOT_CONTEXT;
        }
        with<A extends unknown[], F extends (...args: A) => ReturnType<F>>(
          ctx: Context,
          fn: F,
          thisArg?: ThisParameterType<F>,
          ...args: A
        ): ReturnType<F> {
          this.stack.push(ctx);
          try {
            return fn.apply(thisArg, args);
          } finally {
            this.stack.pop();
          }
        }
        bind<T>(_ctx: Context, target: T): T {
          return target;
        }
        enable(): this {
          return this;
        }
        disable(): this {
          this.stack = [];
          return this;
        }
      }
      context.setGlobalContextManager(new StackOnlyContextManager().enable());
      trace.setGlobalTracerProvider(harness.provider);

      let attempts = 0;
      function failingRetriedFunc(
        argument: {},
        metadata: {},
        options: {},
        callback: (err: GoogleError | null, resp?: unknown) => void,
      ) {
        attempts++;
        setTimeout(() => {
          const error = new GoogleError(
            attempts === 1 ? 'retryable failure' : 'terminal failure',
          );
          error.code = attempts === 1 ? FAKE_STATUS_CODE_1 : FAKE_STATUS_CODE_2;
          callback(error);
        }, 0);
        return {cancel: () => {}};
      }

      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: false,
        enableTelemetryLogging: true,
        timeout: 0,
        retry: utils.createRetryOptions(1, 1, 1, 0, 0, 0, 500),
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      const apiCall = gaxCreateApiCall(
        Promise.resolve(failingRetriedFunc),
        settings,
      );

      let outerSpan: Span | undefined;
      const callPromise = trace
        .getTracer('external-app')
        .startActiveSpan('outer-request', span => {
          outerSpan = span;
          const p = apiCall({}, undefined);
          span.end();
          return p;
        });

      await assert.rejects(async () => {
        await callPromise;
      });

      assert.ok(outerSpan);
      assert.strictEqual(attempts, 2);
      // 2 L4 DEBUG attempt logs + 1 L3 WARNING call log, all correlated to outerSpan.
      assert.strictEqual(sink.logs.length, 3);
      assert.deepStrictEqual(
        sink.logs.map(l => l.fields.severity),
        ['DEBUG', 'DEBUG', 'WARNING'],
      );
      for (const logEntry of sink.logs) {
        assert.strictEqual(logEntry.fields.other, undefined);
        assert.strictEqual(
          logEntry.fields.trace_id,
          outerSpan.spanContext().traceId,
        );
        assert.strictEqual(
          logEntry.fields.span_id,
          outerSpan.spanContext().spanId,
        );
        assert.strictEqual(logEntry.fields.trace_sampled, true);
      }
    });

    it('emits one L4 DEBUG log and one L3 WARNING log when a streaming API call emits an error', async () => {
      const settings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        enableTelemetryLogging: true,
        otherArgs: {
          internalMethodName: 'Echo',
          servicePath: 'example.googleapis.com',
        },
      });

      const streamError = Object.assign(
        new GoogleError('streaming test failure'),
        {
          code: status.UNAVAILABLE,
        },
      );
      const spy = sinon.spy(() => {
        const s = new PassThrough({objectMode: true});
        setImmediate(() => {
          s.emit('error', streamError);
        });
        return Object.assign(s, {cancel: () => {}});
      });

      const apiCall = gaxCreateApiCall(
        spy as unknown as GRPCCall,
        settings,
        new StreamDescriptor(StreamType.SERVER_STREAMING, true),
      );
      const stream = apiCall({}, undefined) as CancellableStream;
      assert.strictEqual(sink.logs.length, 0);

      const caught = await new Promise<GoogleError>(resolve => {
        stream.on('error', (err: GoogleError) => resolve(err));
      });
      // Allow StreamProxy / downstream 'error' listeners installed after caller listener (if any) to settle.
      await new Promise<void>(resolve => setImmediate(resolve));

      assert.strictEqual(caught, streamError);
      assert.strictEqual(sink.logs.length, 2);

      const debugLogs = sink.logs.filter(l => l.fields.severity === 'DEBUG');
      const warnLogs = sink.logs.filter(l => l.fields.severity === 'WARNING');
      assert.strictEqual(debugLogs.length, 1);
      assert.strictEqual(warnLogs.length, 1);

      const attemptLog = debugLogs[0];
      const callLog = warnLogs[0];
      assert.deepStrictEqual(attemptLog.args, [
        'RPC attempt failed: %s',
        'streaming test failure',
      ]);
      assert.deepStrictEqual(callLog.args, [
        'Client API call failed: %s',
        'streaming test failure',
      ]);

      assert.strictEqual(attemptLog.fields.other, undefined);
      assert.strictEqual(callLog.fields.other, undefined);
      assert.strictEqual(
        attemptLog.fields['rpc.method'],
        'google.example.v1.Echo/Echo',
      );
      assert.strictEqual(
        attemptLog.fields['rpc.response.status_code'],
        'UNAVAILABLE',
      );
      assert.strictEqual(
        attemptLog.fields['server.address'],
        'example.googleapis.com',
      );
      assert.strictEqual('exception.type' in attemptLog.fields, false);
      assert.strictEqual('exception.message' in attemptLog.fields, false);
      assert.strictEqual('exception.stacktrace' in attemptLog.fields, false);
      assert.strictEqual(
        callLog.fields['rpc.method'],
        'google.example.v1.Echo/Echo',
      );
      assert.strictEqual(
        callLog.fields['rpc.response.status_code'],
        'UNAVAILABLE',
      );
      assert.strictEqual(
        callLog.fields['server.address'],
        'example.googleapis.com',
      );
      assert.strictEqual(callLog.fields['exception.type'], 'GoogleError');
      assert.strictEqual(
        callLog.fields['exception.message'],
        'streaming test failure',
      );
      assert.strictEqual(
        typeof callLog.fields['exception.stacktrace'],
        'string',
      );

      const spans = harness.getSpans('google-gax');
      assert.strictEqual(spans.length, 2);
      const attemptSpan = spans.find(
        s => s.name === 'google.example.v1.Echo/Echo',
      )!;
      const clientRequestSpan = spans.find(s => s.name === 'EchoClient.Echo')!;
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
        clientRequestSpan.spanContext().traceId,
      );
      assert.strictEqual(
        callLog.fields.span_id,
        clientRequestSpan.spanContext().spanId,
      );
      assert.strictEqual(callLog.fields.trace_sampled, true);
    });

    describe('with default NodeBackend (no custom setBackend or .on("log"))', () => {
      interface ParsedStderrLog {
        namespace: string;
        severity: string;
        message: string;
        fields: loggerHelper.GaxLogFields;
      }

      // eslint-disable-next-line no-control-regex
      const ANSI_ESCAPE_RE = /\u001b\[[0-9;]*m/g;
      function stripAnsi(value: string): string {
        return value.replace(ANSI_ESCAPE_RE, '');
      }

      function parseStderrLogs(stderrStub: sinon.SinonStub): ParsedStderrLog[] {
        return stderrStub.getCalls().map(call => {
          assert.strictEqual(call.args[0], '%s [%s|%s] %s%s');
          const namespace = stripAnsi(String(call.args[2]));
          const severity = stripAnsi(String(call.args[3]));
          const message = stripAnsi(String(call.args[4]));
          const rawFields = stripAnsi(String(call.args[5] ?? '')).trim();
          const fields = (
            rawFields ? JSON.parse(rawFields) : {}
          ) as loggerHelper.GaxLogFields;
          return {namespace, severity, message, fields};
        });
      }

      beforeEach(() => {
        // Clear parent beforeEach's TestLogSink so google-logging-utils runs its real default NodeBackend.
        loggingUtils.setBackend(undefined);
        delete process.env.GOOGLE_SDK_NODE_LOGGING;
      });

      it('emits correlated L4 DEBUG and L3 WARNING logs through NodeBackend for GrpcClient.constructSettings + createApiCall with enableTelemetryLogging: true and GOOGLE_SDK_NODE_LOGGING unset', async () => {
        const stderrStub = sinon.stub(console, 'error');
        const gaxGrpc = new GrpcClient({
          auth: new GoogleAuth({authClient: new PassThroughClient()}),
          servicePath: 'cloudkms.googleapis.com',
          port: 443,
          enableTelemetryTracing: true,
          enableTelemetryLogging: true,
        });
        const serviceName = 'google.cloud.kms.v1.KeyManagementService';
        const clientConfig: gax.ClientConfig = {
          interfaces: {
            [serviceName]: {
              retry_codes: {retryable: ['UNAVAILABLE']},
              retry_params: {
                default: {
                  initial_retry_delay_millis: 1,
                  retry_delay_multiplier: 1,
                  max_retry_delay_millis: 1,
                  initial_rpc_timeout_millis: 500,
                  rpc_timeout_multiplier: 1,
                  max_rpc_timeout_millis: 500,
                  total_timeout_millis: 2000,
                },
              },
              methods: {
                GetKeyRing: {
                  timeout_millis: 500,
                  retry_codes_name: 'retryable',
                  retry_params_name: 'default',
                },
              },
            },
          },
        };
        const defaults = gaxGrpc.constructSettings(
          serviceName,
          clientConfig,
          {},
          {},
        );
        // Simulate generated GAPIC constructor initializing `this._log = logging.log('kms')`.
        loggingUtils.log('kms');

        let attempts = 0;
        const apiCall = gaxCreateApiCall(
          (
            _arg: {},
            _metadata: {},
            _opts: {},
            cb: (err: GoogleError | null, resp?: unknown) => void,
          ) => {
            attempts++;
            setImmediate(() => {
              const err = new GoogleError(
                attempts === 1 ? 'backend unavailable' : 'permission denied',
              );
              err.code =
                attempts === 1 ? status.UNAVAILABLE : status.PERMISSION_DENIED;
              cb(err);
            });
            return {cancel: () => {}};
          },
          defaults.getKeyRing,
        );

        await assert.rejects(async () => {
          await apiCall({}, undefined);
        });

        assert.strictEqual(attempts, 2);
        const spans = harness.getSpans('google-gax');
        const attemptSpans = spans.filter(
          s => s.name === 'google.cloud.kms.v1.KeyManagementService/GetKeyRing',
        );
        const clientSpan = spans.find(
          s => s.name === 'KeyManagementServiceClient.GetKeyRing',
        )!;
        assert.strictEqual(attemptSpans.length, 2);
        assert.ok(clientSpan);

        const records = parseStderrLogs(stderrStub);
        assert.strictEqual(records.length, 3);
        const [attempt1, attempt2, callLog] = records;

        for (const [idx, rec] of [attempt1, attempt2].entries()) {
          assert.strictEqual(rec.namespace, 'kms');
          assert.strictEqual(rec.severity, 'DEBUG');
          assert.strictEqual(rec.fields.other, undefined);
          assert.strictEqual(
            rec.fields.trace_id,
            attemptSpans[idx].spanContext().traceId,
          );
          assert.strictEqual(
            rec.fields.span_id,
            attemptSpans[idx].spanContext().spanId,
          );
          assert.strictEqual(rec.fields.trace_sampled, true);
          assert.strictEqual(rec.fields['gcp.client.service'], 'kms');
          assert.strictEqual(
            rec.fields['url.domain'],
            'cloudkms.googleapis.com',
          );
          assert.strictEqual(
            rec.fields['server.address'],
            'cloudkms.googleapis.com',
          );
          assert.strictEqual(
            rec.fields['rpc.method'],
            'google.cloud.kms.v1.KeyManagementService/GetKeyRing',
          );
          assert.strictEqual('exception.type' in rec.fields, false);
          assert.strictEqual('exception.message' in rec.fields, false);
          assert.strictEqual('exception.stacktrace' in rec.fields, false);
        }
        assert.strictEqual(
          attempt1.message,
          'RPC attempt failed: backend unavailable',
        );
        assert.strictEqual(
          attempt2.message,
          'RPC attempt failed: permission denied',
        );

        assert.strictEqual(callLog.namespace, 'kms');
        assert.strictEqual(callLog.severity, 'WARNING');
        assert.strictEqual(
          callLog.message,
          'Client API call failed: permission denied',
        );
        assert.strictEqual(callLog.fields.other, undefined);
        assert.strictEqual(
          callLog.fields.trace_id,
          clientSpan.spanContext().traceId,
        );
        assert.strictEqual(
          callLog.fields.span_id,
          clientSpan.spanContext().spanId,
        );
        assert.strictEqual(callLog.fields.trace_sampled, true);
        assert.strictEqual(
          callLog.fields['url.domain'],
          'cloudkms.googleapis.com',
        );
        assert.strictEqual(
          callLog.fields['server.address'],
          'cloudkms.googleapis.com',
        );
        assert.strictEqual(
          callLog.fields['rpc.response.status_code'],
          'PERMISSION_DENIED',
        );
        assert.strictEqual(callLog.fields['exception.type'], 'GoogleError');
        assert.strictEqual(
          callLog.fields['exception.message'],
          'permission denied',
        );
        assert.strictEqual(
          typeof callLog.fields['exception.stacktrace'],
          'string',
        );
      });

      it('honors GOOGLE_SDK_NODE_LOGGING filters and enableTelemetryLogging overrides end-to-end through FallbackGrpcClient and NodeBackend', async () => {
        const stderrStub = sinon.stub(console, 'error');
        const json404Body = JSON.stringify({
          error: {
            code: 404,
            message: 'Secret not found',
            status: 'NOT_FOUND',
          },
        });
        const serviceName = 'google.example.v1beta1.Echo';
        const clientConfig: gax.ClientConfig = {
          interfaces: {
            [serviceName]: {
              retry_codes: {non_idempotent: []},
              retry_params: {
                default: {
                  initial_retry_delay_millis: 100,
                  retry_delay_multiplier: 1.3,
                  max_retry_delay_millis: 1000,
                  initial_rpc_timeout_millis: 5000,
                  rpc_timeout_multiplier: 1,
                  max_rpc_timeout_millis: 5000,
                  total_timeout_millis: 5000,
                },
              },
              methods: {
                Echo: {
                  timeout_millis: 5000,
                  retry_codes_name: 'non_idempotent',
                  retry_params_name: 'default',
                },
              },
            },
          },
        };

        const runFallbackEcho = async (
          envValue: string | undefined,
          enableTelemetryLogging?: boolean,
        ): Promise<ParsedStderrLog[]> => {
          stderrStub.resetHistory();
          clearMetadataCache();
          loggingUtils.setBackend(undefined);
          if (envValue === undefined) {
            delete process.env.GOOGLE_SDK_NODE_LOGGING;
          } else {
            process.env.GOOGLE_SDK_NODE_LOGGING = envValue;
          }
          // Pre-warm namespace logger as generated GAPIC constructors do.
          loggingUtils.log('example');

          const gaxGrpc = new FallbackGrpcClient({
            auth: new GoogleAuth({authClient: new PassThroughClient()}),
            fallback: 'rest',
            servicePath: 'example.googleapis.com',
            port: 443,
            ...(enableTelemetryLogging !== undefined
              ? {enableTelemetryLogging}
              : {}),
          });
          const protos = gaxGrpc.loadProto(echoProtoJson);
          const echoService = protos.lookupService('Echo');
          utils.setMockFallbackHttpResponse(
            gaxGrpc,
            new Response(json404Body, {status: 404}),
          );
          const echoStub = await gaxGrpc.createStub(echoService, {
            servicePath: 'example.googleapis.com',
            port: 443,
          });
          const defaults = gaxGrpc.constructSettings(
            serviceName,
            clientConfig,
            {},
            {},
          );
          const apiCall = fallbackCreateApiCall(
            Promise.resolve(
              echoStub.echo.bind(echoStub) as unknown as GRPCCall,
            ),
            defaults.echo,
          );
          await assert.rejects(async () => {
            await apiCall({content: 'hello'}, undefined);
          });
          return parseStderrLogs(stderrStub);
        };

        // Matching GOOGLE_SDK_NODE_LOGGING filters emit L4 DEBUG + L3 WARNING records via NodeBackend.
        for (const accepted of [
          'example',
          'storage,EXAMPLE',
          'storage, example',
          ' , example , ',
          'exam*',
          '*',
          'all',
          'true',
          ' true ',
          ' all ',
          'foo,true',
        ]) {
          const records = await runFallbackEcho(accepted, undefined);
          assert.strictEqual(
            records.length,
            2,
            `expected 2 stderr records for GOOGLE_SDK_NODE_LOGGING=${JSON.stringify(accepted)}`,
          );
          const [attemptLog, callLog] = records;
          assert.strictEqual(attemptLog.namespace, 'example');
          assert.strictEqual(attemptLog.severity, 'DEBUG');
          assert.strictEqual(attemptLog.fields.other, undefined);
          assert.strictEqual(attemptLog.fields['rpc.system.name'], 'http');
          assert.strictEqual(
            attemptLog.fields['rpc.method'],
            'google.example.v1beta1.Echo/Echo',
          );
          assert.strictEqual(
            attemptLog.fields['http.response.status_code'],
            404,
          );
          assert.strictEqual(
            attemptLog.fields['rpc.response.status_code'],
            'NOT_FOUND',
          );
          assert.strictEqual(
            attemptLog.fields['response.payload'],
            json404Body,
          );
          assert.strictEqual(
            attemptLog.fields['url.domain'],
            'example.googleapis.com',
          );
          assert.strictEqual(
            attemptLog.fields['server.address'],
            'example.googleapis.com',
          );

          assert.strictEqual(callLog.namespace, 'example');
          assert.strictEqual(callLog.severity, 'WARNING');
          assert.strictEqual(callLog.fields.other, undefined);
          assert.strictEqual(callLog.fields['rpc.system.name'], 'http');
          assert.strictEqual('response.payload' in callLog.fields, false);
          assert.strictEqual(callLog.fields['exception.type'], 'GoogleError');
        }

        // Non-matching, empty/whitespace, or invalid filters rejected by DebugLogBackendBase.compileFilters() emit zero logs.
        for (const rejected of [
          undefined,
          '',
          '   ',
          ',',
          ' , , ',
          '1',
          'TRUE',
          'ALL',
          'storage, bigquery',
          'spanner',
          'false',
        ]) {
          const records = await runFallbackEcho(rejected, undefined);
          assert.strictEqual(
            records.length,
            0,
            `expected 0 stderr records for GOOGLE_SDK_NODE_LOGGING=${JSON.stringify(rejected)}`,
          );
        }

        // Explicit enableTelemetryLogging: true emits once even when GOOGLE_SDK_NODE_LOGGING mismatches or is false/unset.
        for (const overridden of [undefined, 'spanner', 'false', '1']) {
          const records = await runFallbackEcho(overridden, true);
          assert.strictEqual(
            records.length,
            2,
            `expected 2 stderr records with enableTelemetryLogging: true and GOOGLE_SDK_NODE_LOGGING=${JSON.stringify(overridden)}`,
          );
        }

        // Explicit enableTelemetryLogging: false suppresses matching GOOGLE_SDK_NODE_LOGGING filters.
        for (const suppressed of ['*', 'all', 'true', 'example']) {
          const records = await runFallbackEcho(suppressed, false);
          assert.strictEqual(
            records.length,
            0,
            `expected 0 stderr records with enableTelemetryLogging: false and GOOGLE_SDK_NODE_LOGGING=${JSON.stringify(suppressed)}`,
          );
        }
      });

      it('writes real L4 and L3 records to process.stderr in a fresh child Node process that never calls setBackend or .on("log")', () => {
        const compiledEntry = path.resolve(
          __dirname,
          __filename.endsWith('.js')
            ? '../../src/index.js'
            : '../../build/src/index.js',
        );
        const childScript = `
          const gaxPkg = require(${JSON.stringify(compiledEntry)});
          const optEnabled = process.env.CHILD_ENABLE_OPT === 'true';
          const settings = new gaxPkg.CallSettings({
            apiName: 'google.example.v1.Echo',
            enableTelemetryLogging: optEnabled ? true : undefined,
            otherArgs: {
              internalMethodName: 'Echo',
              servicePath: 'example.googleapis.com',
            },
          });
          // Simulate GAPIC client constructor calling loggingUtils.log(ns) before any RPC.
          gaxPkg.loggingUtils.log('example');
          const apiCall = gaxPkg.createApiCall(
            (_arg, _meta, _opts, cb) => {
              const err = new gaxPkg.GoogleError('cold-process failure');
              err.code = gaxPkg.Status.UNAVAILABLE;
              cb(err);
              return {cancel: () => {}};
            },
            settings,
          );
          apiCall({}, undefined).catch(() => {});
        `;

        for (const childEnv of [
          {
            CHILD_ENABLE_OPT: 'true',
          },
          {
            GOOGLE_SDK_NODE_LOGGING: 'storage,example',
          },
        ]) {
          const envCopy: NodeJS.ProcessEnv = {...process.env, ...childEnv};
          if (!('GOOGLE_SDK_NODE_LOGGING' in childEnv)) {
            delete envCopy.GOOGLE_SDK_NODE_LOGGING;
          }
          const result = spawnSync(process.execPath, ['-e', childScript], {
            encoding: 'utf8',
            env: envCopy,
          });
          assert.strictEqual(result.status, 0, result.stderr);
          const stderr = result.stderr;
          const lines = stderr
            .split(/\r?\n/)
            .map(l => stripAnsi(l).trim())
            .filter(Boolean);
          assert.strictEqual(
            lines.length,
            2,
            `expected 2 stderr lines from child process, got: ${stderr}`,
          );
          assert.match(
            lines[0],
            /\[example\|DEBUG\] RPC attempt failed: cold-process failure \{/,
          );
          assert.match(
            lines[1],
            /\[example\|WARNING\] Client API call failed: cold-process failure \{/,
          );
          const attemptJson = JSON.parse(
            lines[0].slice(lines[0].indexOf('{')),
          ) as loggerHelper.GaxLogFields;
          const callJson = JSON.parse(
            lines[1].slice(lines[1].indexOf('{')),
          ) as loggerHelper.GaxLogFields;
          assert.strictEqual(attemptJson.other, undefined);
          assert.strictEqual(callJson.other, undefined);
          assert.strictEqual(
            attemptJson['rpc.method'],
            'google.example.v1.Echo/Echo',
          );
          assert.strictEqual(
            attemptJson['rpc.response.status_code'],
            'UNAVAILABLE',
          );
          assert.strictEqual('exception.type' in attemptJson, false);
          assert.strictEqual(callJson['exception.type'], 'GoogleError');
          assert.strictEqual(
            callJson['exception.message'],
            'cold-process failure',
          );
        }
      });
    });
  });
});

describe('Promise', () => {
  it('calls api call', async () => {
    let deadlineArg = '';
    function func(
      argument: {},
      metadata: {},
      options: {deadline: string},
      callback: Function,
    ) {
      deadlineArg = options.deadline;
      callback(null, 42);
    }
    const apiCall = createApiCall(func);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const response = await (apiCall as any)(null);
    assert.ok(Array.isArray(response));
    assert.strictEqual(response[0], 42);
    assert.ok(deadlineArg);
  });

  it('emits error on rejected promise', async () => {
    const reason = 'reject reason';
    function func() {
      return Promise.reject(reason);
    }
    const apiCall = createApiCall(func);
    await assert.rejects(apiCall({}, undefined), new Error(reason));
  });

  it('emits error on failure', async () => {
    const apiCall = createApiCall(fail);
    await assert.rejects(apiCall({}, undefined));
  });

  it('has cancel method', async () => {
    function func(argument: {}, metadata: {}, options: {}, callback: Function) {
      setTimeout(() => {
        callback(null, 42);
      }, 0);
    }
    const apiCall = createApiCall(func);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const promise = (apiCall as any)(null);
    promise.cancel();
    await assert.rejects(promise, (err: unknown) => {
      assert(err instanceof GoogleError);
      assert.strictEqual(err.code, status.CANCELLED);
      return true;
    });
  });

  it('cancels retrying call', async () => {
    const retryOptions = utils.createRetryOptions(0, 0, 0, 0, 0, 0, 100);

    let callCount = 0;
    function func(argument: {}, metadata: {}, options: {}, callback: Function) {
      callCount++;
      let err: GoogleError;
      let response: number;
      if (callCount <= 3) {
        err = new GoogleError();
        err.code = FAKE_STATUS_CODE_1;
      } else {
        response = 42;
      }
      const timeoutId = setTimeout(() => {
        callback(err, response);
      }, 10);
      return function cancelFunc() {
        clearTimeout(timeoutId);
        callback(new Error('canceled'));
      };
    }
    const apiCall = createApiCall(func, {
      settings: {retry: retryOptions},
      returnCancelFunc: true,
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const promise = (apiCall as any)(null);
    setTimeout(() => {
      promise.cancel();
    }, 15);
    await assert.rejects(promise);
    assert(callCount < 4);
  });

  it('does not return promise when callback is supplied', done => {
    function func(argument: {}, metadata: {}, options: {}, callback: Function) {
      callback(null, 42);
    }
    const apiCall = createApiCall(func);
    assert.strictEqual(
      apiCall({}, undefined, (err, response) => {
        assert.strictEqual(err, null);
        assert.strictEqual(response, 42);
        done();
      }),
      undefined,
    );
  });

  it('cancels promise-based call via AbortSignal', async () => {
    function func(argument: {}, metadata: {}, options: {}, callback: Function) {
      setTimeout(() => {
        callback(null, 42);
      }, 10);
    }
    const controller = new AbortController();
    const apiCall = createApiCall(func);
    const promise = apiCall({}, {signal: controller.signal});
    controller.abort();
    await assert.rejects(promise, (err: unknown) => {
      assert(err instanceof GoogleError);
      assert.strictEqual(err.code, status.CANCELLED);
      return true;
    });
  });

  it('cancels callback-based call via AbortSignal', done => {
    let cancelCalled = false;
    function func(argument: {}, metadata: {}, options: {}, callback: Function) {
      const timer = setTimeout(() => {
        callback(null, 42);
      }, 50);
      return () => {
        cancelCalled = true;
        clearTimeout(timer);
        const err = new GoogleError('cancelled');
        err.code = status.CANCELLED;
        callback(err);
      };
    }
    const controller = new AbortController();
    const apiCall = createApiCall(func, {returnCancelFunc: true});
    void apiCall({}, {signal: controller.signal}, err => {
      try {
        assert.strictEqual(cancelCalled, true);
        assert(err instanceof GoogleError);
        assert.strictEqual(err.code, status.CANCELLED);
        done();
      } catch (assertErr) {
        done(assertErr);
      }
    });
    setTimeout(() => {
      controller.abort();
    }, 5);
  });

  it('immediately cancels call when AbortSignal is already aborted', done => {
    let funcCalled = false;
    let returnedSynchronously = false;
    function func(argument: {}, metadata: {}, options: {}, callback: Function) {
      funcCalled = true;
      callback(null, 42);
    }
    const controller = new AbortController();
    controller.abort();
    const apiCall = createApiCall(func);
    void apiCall({}, {signal: controller.signal}, err => {
      try {
        assert.strictEqual(returnedSynchronously, true);
        assert.strictEqual(funcCalled, false);
        assert(err instanceof GoogleError);
        assert.strictEqual(err.code, status.CANCELLED);
        done();
      } catch (assertErr) {
        done(assertErr);
      }
    });
    returnedSynchronously = true;
  });

  it('removes abort listener from AbortSignal when call completes', async () => {
    function func(argument: {}, metadata: {}, options: {}, callback: Function) {
      callback(null, 42);
    }
    const controller = new AbortController();
    const removeSpy = sinon.spy(controller.signal, 'removeEventListener');
    const apiCall = createApiCall(func);
    const [response] = await apiCall({}, {signal: controller.signal});
    assert.strictEqual(response, 42);
    assert.strictEqual(removeSpy.calledWith('abort'), true);
    removeSpy.restore();
  });

  it('returns GoogleError with parsed details when gRPC unary promise call fails with a plain Error', async () => {
    const errorInfoObj = {
      reason: 'SERVICE_DISABLED',
      domain: 'googleapis.com',
      metadata: {
        service: 'translate.googleapis.com',
      },
    };
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const errorProtoJson = require('../../protos/status.json');
    const root = protobuf.Root.fromJSON(errorProtoJson);
    const errorInfoType = root.lookupType('ErrorInfo');
    const buffer = errorInfoType.encode(errorInfoObj).finish() as Buffer;
    const statusBuffer = root
      .lookupType('google.rpc.Status')
      .encode({
        code: status.PERMISSION_DENIED,
        message: 'API disabled',
        details: [
          {
            type_url: 'type.googleapis.com/google.rpc.ErrorInfo',
            value: buffer,
          },
        ],
      })
      .finish() as Buffer;
    const metadata = new Metadata();
    metadata.set('grpc-status-details-bin', statusBuffer);

    const grpcServiceError = Object.assign(
      new Error('7 PERMISSION_DENIED: API disabled'),
      {
        code: status.PERMISSION_DENIED,
        details: 'API disabled',
        metadata,
      },
    );
    function func(argument: {}, md: {}, options: {}, callback: Function) {
      callback(grpcServiceError);
    }
    const apiCall = createApiCall(func);
    await assert.rejects(apiCall({}, undefined), (err: unknown) => {
      assert(err instanceof GoogleError);
      assert.strictEqual(err.code, status.PERMISSION_DENIED);
      assert.strictEqual(err.message, '7 PERMISSION_DENIED: API disabled');
      assert.strictEqual((err as {details?: string}).details, 'API disabled');
      assert.strictEqual(err.metadata, metadata);
      assert.strictEqual(err.domain, errorInfoObj.domain);
      assert.strictEqual(err.reason, errorInfoObj.reason);
      assert.strictEqual(
        JSON.stringify(err.errorInfoMetadata),
        JSON.stringify(errorInfoObj.metadata),
      );
      return true;
    });
  });

  it('returns GoogleError when gRPC unary promise call fails with plain Error and empty metadata', async () => {
    const metadata = new Metadata();
    const grpcServiceError = Object.assign(new Error('5 NOT_FOUND: missing'), {
      code: status.NOT_FOUND,
      details: 'missing',
      metadata,
    });
    function func(argument: {}, md: {}, options: {}, callback: Function) {
      callback(grpcServiceError);
    }
    const apiCall = createApiCall(func);
    await assert.rejects(apiCall({}, undefined), (err: unknown) => {
      assert(err instanceof GoogleError);
      assert.strictEqual(err.code, status.NOT_FOUND);
      assert.strictEqual(err.message, '5 NOT_FOUND: missing');
      assert.strictEqual(err.metadata, metadata);
      return true;
    });
  });

  it('returns GoogleError with parsed details when gRPC unary callback call fails with a plain Error', done => {
    const errorInfoObj = {
      reason: 'SERVICE_DISABLED',
      domain: 'googleapis.com',
      metadata: {
        service: 'translate.googleapis.com',
      },
    };
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const errorProtoJson = require('../../protos/status.json');
    const root = protobuf.Root.fromJSON(errorProtoJson);
    const buffer = root
      .lookupType('ErrorInfo')
      .encode(errorInfoObj)
      .finish() as Buffer;
    const statusBuffer = root
      .lookupType('google.rpc.Status')
      .encode({
        code: status.PERMISSION_DENIED,
        message: 'API disabled',
        details: [
          {
            type_url: 'type.googleapis.com/google.rpc.ErrorInfo',
            value: buffer,
          },
        ],
      })
      .finish() as Buffer;
    const metadata = new Metadata();
    metadata.set('grpc-status-details-bin', statusBuffer);

    const grpcServiceError = Object.assign(
      new Error('7 PERMISSION_DENIED: API disabled'),
      {
        code: status.PERMISSION_DENIED,
        details: 'API disabled',
        metadata,
      },
    );
    function func(argument: {}, md: {}, options: {}, callback: Function) {
      callback(grpcServiceError);
    }
    const apiCall = createApiCall(func);
    void apiCall({}, undefined, err => {
      try {
        assert(err instanceof GoogleError);
        assert.strictEqual(err.code, status.PERMISSION_DENIED);
        assert.strictEqual(err.domain, errorInfoObj.domain);
        assert.strictEqual(err.reason, errorInfoObj.reason);
        done();
      } catch (assertErr) {
        done(assertErr);
      }
    });
  });

  it('returns GoogleError preserving note on non-retryable plain gRPC Error', async () => {
    const metadata = new Metadata();
    const grpcServiceError = Object.assign(
      new Error('7 PERMISSION_DENIED: denied'),
      {
        code: status.PERMISSION_DENIED,
        details: 'denied',
        metadata,
      },
    );
    function func(argument: {}, md: {}, options: {}, callback: Function) {
      callback(grpcServiceError);
    }
    const apiCall = createApiCall(func, {
      settings: {
        retry: gax.createRetryOptions(
          [status.UNAVAILABLE],
          gax.createBackoffSettings(10, 1.2, 100, 10, 1.2, 100, 1000),
        ),
      },
    });
    await assert.rejects(apiCall({}, undefined), (err: unknown) => {
      assert(err instanceof GoogleError);
      assert.strictEqual(err.code, status.PERMISSION_DENIED);
      assert.strictEqual(
        err.note,
        'Exception occurred in retry method that was not classified as transient',
      );
      return true;
    });
  });
});

describe('retryable', () => {
  const retryOptions = utils.createRetryOptions(0, 0, 0, 0, 0, 0, 100);
  const settings = {
    settings: {timeout: 0, retry: retryOptions, apiName: 'TestApi'},
  };

  it('retries the API call', done => {
    let toAttempt = 3;
    let deadlineArg: string;
    function func(
      argument: {},
      metadata: {},
      options: {deadline: string},
      callback: Function,
    ) {
      deadlineArg = options.deadline;
      toAttempt--;
      if (toAttempt > 0) {
        fail(argument, metadata, options, callback);
        return;
      }
      callback(null, 1729);
    }
    const apiCall = createApiCall(func, settings);
    void apiCall({}, undefined, (err, resp) => {
      try {
        assert.strictEqual(err, null);
        assert.strictEqual(resp, 1729);
        assert.strictEqual(toAttempt, 0);
        assert(deadlineArg);
        done();
      } catch (err) {
        done(err);
      }
    });
  });

  it('retries the API call with promise', async () => {
    let toAttempt = 3;
    let deadlineArg = '';
    function func(
      argument: {},
      metadata: {},
      options: {deadline: string},
      callback: Function,
    ) {
      deadlineArg = options.deadline;
      toAttempt--;
      if (toAttempt > 0) {
        fail(argument, metadata, options, callback);
        return;
      }
      callback(null, 1729);
    }
    const apiCall = createApiCall(func, settings);
    const resp = await apiCall({}, undefined);
    assert.ok(Array.isArray(resp));
    assert.strictEqual(resp[0], 1729);
    assert.strictEqual(toAttempt, 0);
    assert.ok(deadlineArg);
  });

  it('cancels in the middle of retries', async () => {
    let callCount = 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function func(argument: {}, metadata: {}, options: {}, callback: Function) {
      callCount++;
      if (callCount <= 2) {
        fail(argument, metadata, options, callback);
        return;
      }
      setTimeout(() => {
        promise.cancel();
      }, 0);
      setTimeout(() => {
        callback(null, null, 1729);
      }, 10);
    }
    const apiCall = createApiCall(func, settings);
    const promise = apiCall({}, undefined);
    await assert.rejects(promise, (err: unknown) => {
      assert(err instanceof Error);
      return true;
    });
  });

  it('does not retry when cancelled in-flight even if Status.CANCELLED is in retryCodes', async () => {
    const retryWithCancelled = gax.createRetryOptions(
      [status.CANCELLED],
      gax.createBackoffSettings(1, 1, 5, 50, 1, 50, 500),
    );
    const cancelRetrySettings = {
      settings: {timeout: 0, retry: retryWithCancelled, apiName: 'TestApi'},
      returnCancelFunc: true,
    };

    let callCount = 0;
    function func(argument: {}, metadata: {}, options: {}, callback: Function) {
      callCount++;
      const timer = setTimeout(() => {
        callback(null, 42);
      }, 50);
      return () => {
        clearTimeout(timer);
        const err = new GoogleError('cancelled by caller');
        err.code = status.CANCELLED;
        callback(err);
      };
    }

    const controller = new AbortController();
    const apiCall = createApiCall(func, cancelRetrySettings);
    const promise = apiCall({}, {signal: controller.signal});
    setTimeout(() => {
      controller.abort();
    }, 5);

    await assert.rejects(promise, (err: unknown) => {
      assert(err instanceof GoogleError);
      assert.strictEqual(err.code, status.CANCELLED);
      return true;
    });
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.strictEqual(callCount, 1);
  });

  it("doesn't retry if no codes", done => {
    const retryOptions = gax.createRetryOptions(
      [],
      gax.createBackoffSettings(1, 2, 3, 4, 5, 6, 7),
    );
    const settings = {settings: {timeout: 0, retry: retryOptions}};
    const spy = sinon.spy(fail);
    const apiCall = createApiCall(spy, settings);
    void apiCall({}, undefined, err => {
      try {
        assert.ok(err instanceof Error);
        assert.strictEqual(err!.code, FAKE_STATUS_CODE_1);
        assert.strictEqual(err!.note, undefined);
        assert.strictEqual(spy.callCount, 1);
        done();
      } catch (err) {
        done(err);
      }
    });
  });

  it('aborts retries', done => {
    const apiCall = createApiCall(fail, settings);
    void apiCall({}, undefined, err => {
      try {
        assert(err instanceof GoogleError);
        assert.strictEqual(err!.code, status.DEADLINE_EXCEEDED);
        done();
      } catch (err) {
        done(err);
      }
    });
  });

  it.skip('times out', done => {
    const toAttempt = 3;
    const spy = sinon.spy(fail);
    const apiCall = createApiCall(spy, settings);
    void apiCall({}, undefined, err => {
      assert(err instanceof Error);
      assert.strictEqual(err!.code, FAKE_STATUS_CODE_1);
      assert(err!.note);
      assert.strictEqual(spy.callCount, toAttempt);
      done();
    });
  });

  it('errors on maxRetries and surfaces original error', done => {
    const toAttempt = 5;
    const backoff = gax.createMaxRetriesBackoffSettings(
      0,
      0,
      0,
      0,
      0,
      0,
      toAttempt,
    );
    const maxRetriesRetryOptions = utils.createRetryOptions(backoff);

    const maxRetrySettings = {
      settings: {timeout: 0, retry: maxRetriesRetryOptions},
    };
    const spy = sinon.spy(fail);
    const apiCall = createApiCall(spy, maxRetrySettings);
    void apiCall({}, undefined, err => {
      try {
        assert.ok(err instanceof GoogleError);
        assert.strictEqual(err!.code, status.DEADLINE_EXCEEDED);
        assert.strictEqual(spy.callCount, toAttempt);
        assert.match(
          err.message,
          /Exceeded maximum number of retries retrying error Error before any response was received/,
        );
        done();
      } catch (err) {
        done(err);
      }
    });
  });

  it('retry fails for exceeding total timeout, surfacing original error', done => {
    const spy = sinon.spy(fail);
    const apiCall = createApiCall(spy, settings);
    void apiCall({}, undefined, err => {
      try {
        assert.ok(err instanceof GoogleError);
        assert.match(
          err.message,
          /Total timeout of API TestApi exceeded 100 milliseconds retrying error Error {2}before any response was received/,
        );
        assert.strictEqual(err!.code, status.DEADLINE_EXCEEDED);
        done();
      } catch (err) {
        done(err);
      }
    });
  });

  it('retry fails for exceeding total timeout, surfacing original error and previous errors', done => {
    const spy = sinon.spy(fail);
    const apiCall = createApiCall(spy, settings);
    void apiCall({}, undefined, err => {
      try {
        assert.ok(err instanceof GoogleError);
        assert.match(err.message, /Previous errors/);
        assert.strictEqual(err!.code, status.DEADLINE_EXCEEDED);
        done();
      } catch (err) {
        done(err);
      }
    });
  });

  it('runs attempt #1 once with a 0ms deadline and T4 span then stops when totalTimeoutMillis is 0', async () => {
    const harness = new OtelHarness();
    harness.setup();
    const deadlines: number[] = [];
    function func(
      argument: {},
      metadata: {},
      options: {deadline?: Date},
      callback: (err: GoogleError | null) => void,
    ) {
      deadlines.push(options.deadline!.getTime());
      const error = new GoogleError('Deadline Exceeded');
      error.code = status.DEADLINE_EXCEEDED;
      callback(error);
      return {cancel: () => {}};
    }
    try {
      const baseSettings = new gax.CallSettings({
        apiName: 'google.example.v1.Echo',
        enableTelemetryTracing: true,
        timeout: 30000,
        retry: gax.createRetryOptions(
          [status.DEADLINE_EXCEEDED],
          gax.createBackoffSettings(100, 1.3, 60000, 2000, 1.5, 30000, 45000),
        ),
        otherArgs: {
          internalMethodName: 'Echo',
        },
      });

      const apiCall = gaxCreateApiCall(func, baseSettings);
      const before = Date.now();
      await assert.rejects(
        async () => {
          await apiCall({}, {timeout: 0});
        },
        (err: GoogleError) => {
          assert.strictEqual(err.code, status.DEADLINE_EXCEEDED);
          assert.match(
            err.message,
            /Total timeout of API google\.example\.v1\.Echo exceeded 0 milliseconds/,
          );
          return true;
        },
      );
      const after = Date.now();

      // Attempt #1 ran exactly once with a 0ms per-attempt deadline (not infinite loop, not 30s).
      assert.strictEqual(deadlines.length, 1);
      assert(deadlines[0] >= before && deadlines[0] <= after);

      const spans = harness.getSpans('google-gax');
      const attemptSpans = spans.filter(
        s => s.name === 'google.example.v1.Echo/Echo',
      );
      assert.strictEqual(attemptSpans.length, 1);
      assert.strictEqual(attemptSpans[0].status.code, SpanStatusCode.ERROR);
    } finally {
      harness.teardown();
    }
  });

  it('defaults { timeout: 0, retry: null } to 30000ms deadline and does not corrupt subsequent calls', async () => {
    const observedDeadlines: number[] = [];
    let failZeroDeadline = true;
    function func(
      argument: {},
      metadata: {},
      options: {deadline?: Date},
      callback: (err: GoogleError | null, resp?: unknown) => void,
    ) {
      const remainingMs = options.deadline!.getTime() - Date.now();
      observedDeadlines.push(remainingMs);
      if (failZeroDeadline && remainingMs <= 0) {
        const err = new GoogleError('Deadline Exceeded');
        err.code = status.DEADLINE_EXCEEDED;
        callback(err);
      } else {
        callback(null, {ok: true});
      }
      return {cancel: () => {}};
    }

    const baseSettings = new gax.CallSettings({
      timeout: 30000,
      retry: gax.createRetryOptions(
        [status.DEADLINE_EXCEEDED],
        gax.createBackoffSettings(100, 1.3, 60000, 5000, 1.5, 30000, 45000),
      ),
    });
    const apiCall = gaxCreateApiCall(func, baseSettings);

    // 1. { timeout: 0, retry: null } falls back to default 30000ms deadline (e.g. proto3 default 0).
    const [firstResp] = (await apiCall(
      {},
      {timeout: 0, retry: null},
    )) as ResultTuple;
    assert.deepStrictEqual(firstResp, {ok: true});
    assert(observedDeadlines[0] > 29000 && observedDeadlines[0] <= 30000);

    // 2. { timeout: 0 } on retrying call must not permanently overwrite baseSettings.retry.backoffSettings.
    await assert.rejects(async () => {
      await apiCall({}, {timeout: 0});
    });

    // 3. Subsequent default call on the same callable still gets its normal non-zero deadline and succeeds.
    failZeroDeadline = true;
    const [resp] = (await apiCall({}, undefined)) as ResultTuple;
    assert.deepStrictEqual(resp, {ok: true});
    assert(observedDeadlines[2] > 4000 && observedDeadlines[2] <= 5000);
    assert.strictEqual(
      baseSettings.retry!.backoffSettings.initialRpcTimeoutMillis,
      5000,
    );
    assert.strictEqual(
      baseSettings.retry!.backoffSettings.totalTimeoutMillis,
      45000,
    );
  });

  // maxRetries is unsupported, and intended for internal use only or
  // use with retry-request backwards compatibility
  it('errors when totalTimeoutMillis and maxRetries set', done => {
    const maxRetries = 5;
    const backoff = gax.createMaxRetriesBackoffSettings(
      0,
      0,
      0,
      0,
      0,
      0,
      maxRetries,
    );
    const maxRetriesRetryOptions = utils.createRetryOptions(backoff);
    maxRetriesRetryOptions.backoffSettings.totalTimeoutMillis = 100;
    const maxRetrySettings = {
      settings: {timeout: 0, retry: maxRetriesRetryOptions},
    };
    const spy = sinon.spy(fail);
    const apiCall = createApiCall(spy, maxRetrySettings);
    void apiCall({}, undefined, err => {
      try {
        assert(err instanceof GoogleError);
        assert.strictEqual(err!.code, status.INVALID_ARGUMENT);
        assert.strictEqual(spy.callCount, 0);
        done();
      } catch (err) {
        done(err);
      }
    });
  });

  it('aborts on unexpected exception', done => {
    function func(argument: {}, metadata: {}, options: {}, callback: Function) {
      const error = new GoogleError();
      error.code = FAKE_STATUS_CODE_2;
      callback(error);
    }
    const spy = sinon.spy(func);
    const apiCall = createApiCall(spy, settings);
    void apiCall({}, undefined, err => {
      try {
        assert(err instanceof Error);
        assert.strictEqual(err!.code, FAKE_STATUS_CODE_2);
        assert(err!.note);
        assert.strictEqual(spy.callCount, 1);
        done();
      } catch (err) {
        done(err);
      }
    });
  });

  it('does not retry even when no responses', done => {
    function func(argument: {}, metadata: {}, options: {}, callback: Function) {
      callback(null, null);
    }
    const apiCall = createApiCall(func, settings);
    void apiCall({}, undefined, (err, resp) => {
      try {
        assert.strictEqual(err, null);
        assert.strictEqual(resp, null);
        done();
      } catch (err) {
        done(err);
      }
    });
  });

  it.skip('retries with exponential backoff', done => {
    const startTime = new Date();
    const spy = sinon.spy(fail);

    const backoff = gax.createBackoffSettings(3, 2, 24, 5, 2, 80, 2500);
    const retryOptions = new gax.RetryOptions([FAKE_STATUS_CODE_1], backoff);
    const apiCall = createApiCall(spy, {
      settings: {timeout: 0, retry: retryOptions},
    });

    void apiCall({}, undefined, err => {
      assert(err instanceof Error);
      assert.strictEqual(err!.code, FAKE_STATUS_CODE_1);
      assert(err!.note);
      const now = new Date();
      assert(
        now.getTime() - startTime.getTime() >= backoff.totalTimeoutMillis!,
      );
      const callsLowerBound =
        backoff.totalTimeoutMillis! /
        (backoff.maxRetryDelayMillis + backoff.maxRpcTimeoutMillis!);
      const callsUpperBound =
        backoff.totalTimeoutMillis! / backoff.initialRetryDelayMillis;
      assert(spy.callCount > callsLowerBound);
      assert(spy.callCount < callsUpperBound);
      done();
    });
  });

  it.skip('reports A/B testing', () => {
    function func(argument: {}, metadata: {}, options: {}, callback: Function) {
      callback(null, argument);
    }
    const mockBuilder = sinon.mock();
    const settings = {
      settings: {
        timeout: 0,
        retry: retryOptions,
        otherArgs: {metadataBuilder: mockBuilder},
      },
    };
    const apiCall = createApiCall(func, settings);
    mockBuilder.withExactArgs({retry: '2'});
    return apiCall({}, undefined)
      .then(() => {
        mockBuilder.verify();
        mockBuilder.reset();
        const backoff = gax.createMaxRetriesBackoffSettings(
          0,
          0,
          0,
          0,
          0,
          0,
          5,
        );
        mockBuilder.withExactArgs({retry: '1'});
        return apiCall({}, {retry: utils.createRetryOptions(backoff)});
      })
      .then(() => {
        mockBuilder.verify();
        mockBuilder.reset();
        mockBuilder.withExactArgs({retry: '2'});
        const options = {
          retry: utils.createRetryOptions(0, 0, 0, 0, 0, 0, 200),
        };
        return apiCall({}, options);
      })
      .then(() => {
        mockBuilder.verify();
        return;
      });
  });

  it('forwards metadata to builder', async () => {
    function func(argument: {}, metadata: {}, options: {}, callback: Function) {
      callback(null, {});
    }

    let gotHeaders: {h1?: string; h2?: string} = {};
    const mockBuilder = (abTest: {}, headers: {}) => {
      gotHeaders = headers;
    };
    const settings = {
      settings: {
        otherArgs: {metadataBuilder: mockBuilder},
      },
    };
    const apiCall = createApiCall(func, settings);
    const headers = {
      h1: 'val1',
      h2: 'val2',
    };
    await apiCall({}, {otherArgs: {headers}});
    assert.strictEqual(gotHeaders.h1, 'val1');
    assert.strictEqual(gotHeaders.h2, 'val2');
  });
});
