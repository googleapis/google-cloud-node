// Copyright 2025 Google LLC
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

import {EventEmitter} from 'events';
import * as fs from 'fs';
import * as http from 'http';
import * as os from 'os';
import * as path from 'path';
import {AddressInfo} from 'net';
import {PassThrough, Readable, getDefaultHighWaterMark} from 'stream';
import {describe} from 'mocha';
import nock from 'nock';
import {
  StorageRequestOptions,
  StorageTransport,
  buildAsyncRetryOptions,
  buildGaxiosRetryConfig,
} from '../src/storage-transport.js';
import {
  AuthClient,
  GoogleAuth,
  JWT,
  OAuth2Client,
  PassThroughClient,
} from 'google-auth-library';
import sinon, {createSandbox} from 'sinon';
import assert from 'assert';
import {GCCL_GCS_CMD_KEY} from '../src/nodejs-common/util.js';
import {
  EXPLICIT_IDEMPOTENCY_STRATEGY,
  IdempotencyStrategy,
  RETRYABLE_ERR_FN_DEFAULT,
  RetryOptionsInternal,
  Storage,
} from '../src/storage.js';
import {
  Gaxios,
  GaxiosError,
  GaxiosInterceptor,
  GaxiosOptions,
  GaxiosOptionsPrepared,
  GaxiosResponse,
} from 'gaxios';

describe('Storage Transport', () => {
  let sandbox: sinon.SinonSandbox;
  let transport: StorageTransport;
  let authClientStub: GoogleAuth;
  const baseUrl = 'https://storage.googleapis.com';

  beforeEach(() => {
    sandbox = createSandbox();

    authClientStub = new GoogleAuth();
    sandbox.stub(authClientStub, 'request');
    sandbox.stub(authClientStub, 'getClient').resolves();
    sandbox.stub(authClientStub, 'getProjectId').resolves('project-id');

    transport = new StorageTransport({
      apiEndpoint: baseUrl,
      baseUrl,
      authClient: authClientStub,
      projectId: 'project-id',
      retryOptions: {
        maxRetries: 3,
        retryDelayMultiplier: 2,
        maxRetryDelay: 100,
        totalTimeout: 1000,
        retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
      },
      scopes: ['https://www.googleapis.com/auth/could-platform'],
      packageJson: {name: 'test-package', version: '1.0.0'},
    });
  });

  afterEach(() => {
    sandbox.restore();
  });

  it('should make a request with the correct parameters', async () => {
    const response = {
      data: {success: true},
      headers: new Map(),
      status: 200,
      statusText: 'OK',
    };
    const requestStub = authClientStub.request as sinon.SinonStub;
    requestStub.resolves(response);

    const reqOpts: StorageRequestOptions = {
      url: '/bucket/object',
      queryParameters: {alt: 'json', userProject: 'user-project'},
      headers: {'content-encoding': 'gzip'},
    };
    const _response = await transport.makeRequest(reqOpts);

    assert.strictEqual(requestStub.calledOnce, true);
    const calledWith = requestStub.getCall(0).args[0];
    assert.strictEqual(calledWith.headers['content-encoding'], 'gzip');
    const headers = calledWith.headers;
    const userAgent = headers['User-Agent'] || headers['user-agent'];
    assert.ok(userAgent.includes('gcloud-node-storage/'));
    assert.deepStrictEqual(_response, response);
  });

  it('should handle retry options correctly', async () => {
    const requestStub = authClientStub.request as sinon.SinonStub;
    requestStub.resolves({
      data: {},
      headers: new Map(),
    });
    const reqOpts: StorageRequestOptions = {
      url: '/bucket/object',
    };
    await transport.makeRequest(reqOpts);

    const calledWith = requestStub.getCall(0).args[0];

    assert.strictEqual(calledWith.retryConfig.retry, 3);
    assert.strictEqual(calledWith.retryConfig.noResponseRetries, 3);
    assert.strictEqual(calledWith.retryConfig.retryDelayMultiplier, 2);
    assert.strictEqual(calledWith.retryConfig.maxRetryDelay, 100_000);
    assert.strictEqual(calledWith.retryConfig.totalTimeout, 1_000_000);
  });

  it('should append GCCL_GCS_CMD_KEY to x-goog-api-client header if present', async () => {
    const reqOpts: StorageRequestOptions = {
      url: '/bucket/object',
      headers: {'x-goog-api-client': 'base-client'},
      [GCCL_GCS_CMD_KEY]: 'test-key',
    };

    (authClientStub.request as sinon.SinonStub).resolves({
      data: {},
      headers: new Map(),
    });

    await transport.makeRequest(reqOpts);

    const calledWith = (authClientStub.request as sinon.SinonStub).getCall(0)
      .args[0];

    assert.ok(
      calledWith.headers['x-goog-api-client'].includes('gccl-gcs-cmd/test-key'),
    );
  });

  it('should clear and add interceptors if provided', async () => {
    const interceptorStub: GaxiosInterceptor<GaxiosOptionsPrepared> = {
      resolved: sandbox.stub(),
      rejected: sandbox.stub(),
    };
    const reqOpts: StorageRequestOptions = {
      url: '/bucket/object',
      interceptors: [interceptorStub],
    };

    const gaxiosRequestStub = sandbox
      .stub(Gaxios.prototype, 'request')
      .resolves({data: {}} as GaxiosResponse);

    const requestStub = authClientStub.request as sinon.SinonStub;
    requestStub.resolves({data: {}});

    await transport.makeRequest(reqOpts);

    assert.strictEqual(requestStub.calledOnce, true);
    const calledWith = requestStub.getCall(0).args[0];
    assert.ok(calledWith.adapter);

    // Manually call the adapter (simulating what the real authClient request does)
    await calledWith.adapter({headers: {}});

    assert.strictEqual(gaxiosRequestStub.calledOnce, true);
    const capturedGaxiosInstance = gaxiosRequestStub.getCall(0)
      .thisValue as Gaxios;
    assert.ok(capturedGaxiosInstance);
    const interceptorSet = capturedGaxiosInstance.interceptors
      .request as unknown as Set<GaxiosInterceptor<GaxiosOptionsPrepared>>;
    assert.strictEqual(interceptorSet.size, 1);
    const handlers = Array.from(interceptorSet);
    assert.strictEqual(handlers[0].resolved, interceptorStub.resolved);
    assert.strictEqual(handlers[0].rejected, interceptorStub.rejected);
  });

  it('should initialize a new GoogleAuth instance when authClient is not an instance of GoogleAuth', async () => {
    const mockAuthClient = undefined;

    const options = {
      apiEndpoint: baseUrl,
      baseUrl,
      authClient: mockAuthClient,
      retryOptions: {
        maxRetries: 3,
        retryDelayMultiplier: 2,
        maxRetryDelay: 100,
        totalTimeout: 1000,
        retryableErrorFn: () => true,
      },
      scopes: ['https://www.googleapis.com/auth/could-platform'],
      packageJson: {name: 'test-package', version: '1.0.0'},
      clientOptions: {keyFile: 'path/to/key.json'},
      userAgent: 'custom-agent',
      url: 'http://example..com',
    };
    sandbox.stub(GoogleAuth.prototype, 'request');

    const transport = new StorageTransport(options);
    assert.ok(transport.authClient instanceof GoogleAuth);
  });

  it('should use the provided invocationId in x-goog-api-client header', async () => {
    const invocationId = 'manual-id-5678';
    const mockResponse = {
      config: {},
      data: {},
      headers: {},
      status: 200,
      statusText: 'OK',
      request: {},
    } as unknown as GaxiosResponse;

    const requestStub = transport.authClient.request as sinon.SinonStub;
    requestStub.resolves(mockResponse);

    await transport.makeRequest({
      url: 'http://test',
      invocationId: invocationId,
    });

    const headers = requestStub.firstCall.args[0].headers as Record<
      string,
      string
    >;
    const apiClientHeader = headers['x-goog-api-client'];

    assert.ok(apiClientHeader.includes(`gccl-invocation-id/${invocationId}`));
  });

  it('should generate a new random ID if none is provided', async () => {
    const mockResponse = {
      config: {},
      data: {},
      headers: {},
      status: 200,
      statusText: 'OK',
    } as GaxiosResponse;
    const requestStub = transport.authClient.request as sinon.SinonStub;
    requestStub.resolves(mockResponse);

    await transport.makeRequest({url: 'http://test'});
    const headers = requestStub.firstCall.args[0].headers as Record<
      string,
      string
    >;
    const apiClientHeader = headers['x-goog-api-client'];

    assert.ok(apiClientHeader.includes('gccl-invocation-id/'));
    const id = apiClientHeader.split('gccl-invocation-id/')[1];
    assert.strictEqual(id.length, 36);
  });

  it('should handle absolute URLs and project validation', async () => {
    const requestStub = authClientStub.request as sinon.SinonStub;
    requestStub.resolves({data: {}, headers: new Map()});

    await transport.makeRequest({url: 'https://my-custom-endpoint.com/v1/b'});
    assert.strictEqual(
      requestStub.getCall(0).args[0].url,
      'https://my-custom-endpoint.com/v1/b',
    );
  });

  describe('Storage Transport shouldRetry logic', () => {
    it('should retry POST if preconditions are present', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      requestStub.resolves({data: {}, headers: new Map()});

      await transport.makeRequest({
        method: 'POST',
        url: '/b/bucket/o',
        queryParameters: {ifGenerationMatch: 123},
      });

      const retryConfig = requestStub.getCall(0).args[0].retryConfig;
      const error503 = {
        response: {status: 503},
        config: {
          method: 'POST',
          url: '/b/bucket/o',
          params: {ifGenerationMatch: 123},
        },
      } as unknown as GaxiosError;

      assert.strictEqual(retryConfig.shouldRetry(error503), true);
    });

    it('should retry on malformed JSON responses (SyntaxError)', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      requestStub.resolves({data: {}, headers: new Map()});

      await transport.makeRequest({url: '/test'});

      const retryConfig = requestStub.getCall(0).args[0].retryConfig;

      const malformedError = new Error(
        'Unexpected token < in JSON at position 0',
      ) as unknown as GaxiosError & {stack: string};
      malformedError.stack = 'SyntaxError: Unexpected token <';
      malformedError.config = {
        method: 'GET',
        url: new URL('https://storage.googleapis.com/test'),
      } as unknown as GaxiosOptionsPrepared;

      assert.strictEqual(retryConfig.shouldRetry(malformedError), true);
    });

    it('should retry on 503 for idempotent PUT requests', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      requestStub.resolves({data: {}, headers: new Map()});

      await transport.makeRequest({
        method: 'PUT',
        url: '/bucket/object',
      });

      const retryConfig = requestStub.getCall(0).args[0].retryConfig;

      const error503 = {
        response: {status: 503},
        config: {url: '/bucket/object'},
      } as unknown as GaxiosError;

      assert.strictEqual(retryConfig.shouldRetry(error503), true);
    });

    it('should NOT retry on 401 Unauthorized', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      requestStub.resolves({data: {}, headers: new Map()});

      await transport.makeRequest({url: '/test'});

      const retryConfig = requestStub.getCall(0).args[0].retryConfig;

      const error401 = {
        response: {status: 401},
      } as unknown as GaxiosError;

      assert.strictEqual(retryConfig.shouldRetry(error401), false);
    });

    it('should treat 308 as a valid status for resumable uploads', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      requestStub.resolves({data: '308-metadata', headers: new Map()});

      await transport.makeRequest({
        url: '/upload/storage/v1/b/bucket/o?uploadType=resumable',
        queryParameters: {uploadType: 'resumable'},
      });

      const callArgs = requestStub.getCall(0).args[0];

      assert.strictEqual(callArgs.validateStatus(308), true);
    });

    it('should retry when GCS reason is rateLimitExceeded', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      requestStub.resolves({data: {}, headers: new Map()});

      await transport.makeRequest({url: '/test'});
      const retryConfig = requestStub.getCall(0).args[0].retryConfig;

      const rateLimitError = {
        response: {
          status: 429,
          data: {
            error: {
              errors: [{reason: 'rateLimitExceeded'}],
            },
          },
        },
        config: {method: 'GET', url: '/test'},
      } as unknown as GaxiosError;

      assert.strictEqual(retryConfig.shouldRetry(rateLimitError), true);
    });

    it('should retry on transient network errors (no response)', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      requestStub.resolves({data: {}, headers: new Map()});

      await transport.makeRequest({url: '/test'});
      const retryConfig = requestStub.getCall(0).args[0].retryConfig;

      const connReset = {
        code: 'ECONNRESET',
        config: {method: 'GET', url: '/test'},
      } as unknown as GaxiosError;
      assert.strictEqual(retryConfig.shouldRetry(connReset), true);
    });

    it('should allow retries for bucket creation and safe deletes', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      requestStub.resolves({data: {}, headers: new Map()});

      await transport.makeRequest({method: 'POST', url: '/v1/b'});
      const retryConfig = requestStub.getCall(0).args[0].retryConfig;

      // No status code (network error) on bucket create should retry
      assert.strictEqual(
        retryConfig.shouldRetry({
          code: 'ECONNRESET',
          config: {method: 'POST', url: '/v1/b'},
        }),
        true,
      );
    });

    it('should handle HMAC and IAM retry logic', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      requestStub.resolves({data: {}, headers: new Map()});

      // Test HMAC PUT without ETag (should NOT retry)
      await transport.makeRequest({
        method: 'PUT',
        url: '/hmacKeys/test',
        body: JSON.stringify({noEtag: true}),
      });
      let retryConfig = requestStub.getCall(0).args[0].retryConfig;
      assert.strictEqual(
        retryConfig.shouldRetry({
          response: {status: 503},
          config: {
            method: 'PUT',
            url: '/hmacKeys/test',
            data: JSON.stringify({noEtag: true}),
          },
        }),
        false,
      );

      // Test IAM PUT with ETag (should retry)
      await transport.makeRequest({
        method: 'PUT',
        url: '/iam/test',
        body: JSON.stringify({etag: '123'}),
      });
      retryConfig = requestStub.getCall(1).args[0].retryConfig;
      assert.strictEqual(
        retryConfig.shouldRetry({
          response: {status: 503},
          config: {
            method: 'PUT',
            url: '/iam/test',
            data: JSON.stringify({etag: '123'}),
          },
        }),
        true,
      );
    });

    it('should retain query parameters in adapter if url was not modified', async () => {
      const gaxios = new Gaxios();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let capturedOpts: any;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      sandbox.stub(gaxios, 'request').callsFake(async (opts: any) => {
        capturedOpts = opts;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return {data: {}, headers: new Map(), status: 200} as any;
      });
      const customTransport = new StorageTransport({
        apiEndpoint: baseUrl,
        baseUrl,
        authClient: authClientStub,
        gaxiosInstance: gaxios,
        projectId: 'project-id',
        retryOptions: {
          maxRetries: 3,
          retryDelayMultiplier: 2,
          maxRetryDelay: 100,
          totalTimeout: 1000,
          retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
        },
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
        packageJson: {name: 'test-package', version: '1.0.0'},
      });
      const requestStub = authClientStub.request as sinon.SinonStub;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      requestStub.callsFake(async (opts: any) => {
        return opts.adapter(opts);
      });

      await customTransport.makeRequest({
        method: 'GET',
        url: '/test',
        queryParameters: {foo: 'bar'},
      });

      assert.deepStrictEqual(capturedOpts.params, {foo: 'bar'});
    });

    it('should clear params in adapter if url already has params serialized', async () => {
      const gaxios = new Gaxios();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let capturedOpts: any;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      sandbox.stub(gaxios, 'request').callsFake(async (opts: any) => {
        capturedOpts = opts;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return {data: {}, headers: new Map(), status: 200} as any;
      });
      const customTransport = new StorageTransport({
        apiEndpoint: baseUrl,
        baseUrl,
        authClient: authClientStub,
        gaxiosInstance: gaxios,
        projectId: 'project-id',
        retryOptions: {
          maxRetries: 3,
          retryDelayMultiplier: 2,
          maxRetryDelay: 100,
          totalTimeout: 1000,
          retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
        },
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
        packageJson: {name: 'test-package', version: '1.0.0'},
      });
      const requestStub = authClientStub.request as sinon.SinonStub;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      requestStub.callsFake(async (opts: any) => {
        const preparedOpts = {
          ...opts,
          url: `${opts.url}?foo=bar`,
        };
        return opts.adapter(preparedOpts);
      });

      await customTransport.makeRequest({
        method: 'GET',
        url: '/test',
        queryParameters: {foo: 'bar'},
      });

      assert.strictEqual(capturedOpts.params, undefined);
      assert.strictEqual(capturedOpts.url, `${baseUrl}/test?foo=bar`);
    });

    it('should safely handle error with object message in RETRYABLE_ERR_FN_DEFAULT', () => {
      const err = {
        config: {method: 'GET', url: 'http://test'},
        response: {status: 503},
        message: {error: {message: 'Retry Test: Caused a 503'}},
      } as unknown as GaxiosError;

      assert.doesNotThrow(() => {
        const result = RETRYABLE_ERR_FN_DEFAULT(err);
        assert.strictEqual(result, true);
      });
    });

    it('should enrich GaxiosError with string message when apiError message is nested object', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      const apiErrorData = {
        error: {
          code: '400',
          message: {
            error: {
              message: 'Retry Test: Caused a 400',
            },
          },
        },
      };
      const gaxiosError = {
        response: {
          status: 400,
          data: apiErrorData,
        },
        message: '[object Object]',
      };
      requestStub.rejects(gaxiosError);

      await assert.rejects(
        transport.makeRequest({url: '/test'}),
        (err: Error) => {
          assert.strictEqual(err.message, 'Retry Test: Caused a 400');
          return true;
        },
      );
    });

    it('should handle default, explicit, and implicit-symbol RetryConditional strategies per request', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      requestStub.resolves({data: {}, headers: new Map()});

      const makeTransport = (retryOptions: RetryOptionsInternal) =>
        new StorageTransport({
          apiEndpoint: baseUrl,
          baseUrl,
          authClient: authClientStub,
          projectId: 'project-id',
          retryOptions: {
            maxRetries: 3,
            retryDelayMultiplier: 2,
            maxRetryDelay: 100,
            totalTimeout: 1000,
            retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
            ...retryOptions,
          },
          scopes: ['https://www.googleapis.com/auth/cloud-platform'],
          packageJson: {name: 'test-package', version: '1.0.0'},
        });

      const explicitTransport = makeTransport({
        idempotencyStrategy: IdempotencyStrategy.RetryConditional,
      });
      const implicitSymbolTransport = makeTransport({
        idempotencyStrategy: IdempotencyStrategy.RetryConditional,
        [EXPLICIT_IDEMPOTENCY_STRATEGY]: false,
      });

      const checkShouldRetry = async (
        t: StorageTransport,
        reqOpts: StorageRequestOptions,
      ) => {
        requestStub.resetHistory();
        await t.makeRequest(reqOpts);
        const callArgs = requestStub.getCall(0).args[0];
        return {
          callArgs,
          shouldRetry: callArgs.retryConfig.shouldRetry({
            response: {status: 503},
            config: callArgs,
          } as unknown as GaxiosError),
        };
      };

      const objectOps: StorageRequestOptions[] = [
        {method: 'DELETE', url: '/storage/v1/b/bucket/o/object'},
        {method: 'PATCH', url: '/storage/v1/b/bucket/o/object'},
        {method: 'POST', url: '/upload/storage/v1/b/bucket/o'},
      ];

      for (const reqOpts of objectOps) {
        const defaultRes = await checkShouldRetry(transport, reqOpts);
        assert.strictEqual(defaultRes.callArgs.explicitRetryConditional, false);
        assert.strictEqual(defaultRes.shouldRetry, true);

        const explicitRes = await checkShouldRetry(explicitTransport, reqOpts);
        assert.strictEqual(explicitRes.callArgs.explicitRetryConditional, true);
        assert.strictEqual(explicitRes.shouldRetry, false);
      }

      // Bucket PATCH without preconditions still does not retry by default
      const bucketPatchRes = await checkShouldRetry(transport, {
        method: 'PATCH',
        url: '/storage/v1/b/bucket',
      });
      assert.strictEqual(bucketPatchRes.shouldRetry, false);

      // Passing explicit symbol false preserves default retries (matches new Storage())
      const implicitRes = await checkShouldRetry(implicitSymbolTransport, {
        method: 'DELETE',
        url: '/storage/v1/b/bucket/o/object',
      });
      assert.strictEqual(implicitRes.callArgs.explicitRetryConditional, false);
      assert.strictEqual(implicitRes.shouldRetry, true);

      // Explicit RetryConditional with a precondition still retries
      const precondRes = await checkShouldRetry(explicitTransport, {
        method: 'DELETE',
        url: '/storage/v1/b/bucket/o/object',
        queryParameters: {ifGenerationMatch: 1},
      });
      assert.strictEqual(precondRes.callArgs.explicitRetryConditional, true);
      assert.strictEqual(precondRes.callArgs.hasPrecondition, true);
      assert.strictEqual(precondRes.shouldRetry, true);
    });

    it('should convert 404 to 204 only on retried object DELETE, preserve Fetch headers, disable nested retries, and enforce maxRetries', async () => {
      const makeError = (status: number, config: GaxiosOptionsPrepared) => {
        const err = new GaxiosError(`HTTP ${status}`, config, {
          status,
          statusText: `HTTP ${status}`,
          headers: new Headers({'x-test': 'from-error'}),
          data: {},
          config,
        } as unknown as GaxiosResponse);
        err.status = status;
        return err;
      };

      const outerGaxios = new Gaxios();
      const innerGaxios = new Gaxios();
      const outcomes: Array<number | {resolveResponse: GaxiosResponse}> = [];
      let innerCalls = 0;
      sandbox.stub(innerGaxios, 'request').callsFake(async opts => {
        innerCalls++;
        assert.strictEqual(opts?.retry, false);
        assert.strictEqual(opts?.retryConfig, undefined);
        const next = outcomes.shift() ?? 404;
        if (typeof next === 'object') {
          return next.resolveResponse;
        }
        throw makeError(next, opts as GaxiosOptionsPrepared);
      });

      let seenRetryErrParams: unknown;
      const customTransport = new StorageTransport({
        apiEndpoint: baseUrl,
        baseUrl,
        authClient: authClientStub,
        gaxiosInstance: innerGaxios,
        projectId: 'project-id',
        retryOptions: {
          maxRetries: 2,
          retryDelayMultiplier: 0.001,
          maxRetryDelay: 1,
          totalTimeout: 1000,
          retryableErrorFn: (err: GaxiosError) => {
            seenRetryErrParams = err?.config?.params;
            return RETRYABLE_ERR_FN_DEFAULT(err);
          },
        },
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
        packageJson: {name: 'test-package', version: '1.0.0'},
      });

      const requestStub = authClientStub.request as sinon.SinonStub;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      requestStub.callsFake(async (opts: any) => outerGaxios.request(opts));

      // 2-attempt retry on object DELETE (503 -> 404 error) with queryParameters preserves err.config.params and resolves 204 with ok: true
      outcomes.push(503, 404);
      innerCalls = 0;
      seenRetryErrParams = undefined;
      const resp = await customTransport.makeRequest({
        method: 'DELETE',
        url: '/storage/v1/b/bucket/o/object',
        queryParameters: {userProject: 'proj-1'},
      });
      assert.strictEqual(resp.status, 204);
      assert.strictEqual(resp.ok, true);
      assert.strictEqual(resp.headers.get('x-test'), 'from-error');
      assert.deepStrictEqual(seenRetryErrParams, {userProject: 'proj-1'});
      assert.strictEqual(innerCalls, 2);

      // Retried 404 resolved as Fetch Response (non-enumerable headers/ok getters) preserves headers, ok, & config
      const fetchResp = new Response('', {
        status: 404,
        headers: {'x-test': 'from-fetch'},
      }) as unknown as GaxiosResponse;
      outcomes.push(503, {resolveResponse: fetchResp});
      innerCalls = 0;
      const respFromTry = await customTransport.makeRequest({
        method: 'DELETE',
        url: '/storage/v1/b/bucket/o/object',
      });
      assert.strictEqual(respFromTry.status, 204);
      assert.strictEqual(respFromTry.ok, true);
      assert.strictEqual(respFromTry.headers.get('x-test'), 'from-fetch');
      assert.ok(respFromTry.config);
      assert.strictEqual(innerCalls, 2);

      // Initial 404 on object DELETE rejects with 404
      outcomes.push(404);
      innerCalls = 0;
      await assert.rejects(
        customTransport.makeRequest({
          method: 'DELETE',
          url: '/storage/v1/b/bucket/o/object',
        }),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (err: any) => err.code === 404,
      );
      assert.strictEqual(innerCalls, 1);

      // Retried 404 on GET or bucket DELETE must NOT be converted to 204
      for (const reqOpts of [
        {method: 'GET', url: '/storage/v1/b/bucket/o/object'},
        {method: 'DELETE', url: '/storage/v1/b/bucket'},
      ] as StorageRequestOptions[]) {
        outcomes.push(503, 404);
        innerCalls = 0;
        await assert.rejects(
          customTransport.makeRequest(reqOpts),
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (err: any) => err.code === 404,
        );
        assert.strictEqual(innerCalls, 2);
      }

      // reqOpts.maxRetries: 0 disables retries (1 attempt only)
      outcomes.push(503, 200);
      innerCalls = 0;
      await assert.rejects(
        customTransport.makeRequest({
          method: 'DELETE',
          url: '/storage/v1/b/bucket/o/object',
          maxRetries: 0,
        }),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (err: any) => err.code === 503,
      );
      assert.strictEqual(innerCalls, 1);

      // Retry exhaustion stops after maxRetries + 1 attempts (1 initial + 2 retries = 3)
      outcomes.length = 0;
      outcomes.push(503, 503, 503, 503);
      innerCalls = 0;
      await assert.rejects(
        customTransport.makeRequest({
          method: 'DELETE',
          url: '/storage/v1/b/bucket/o/object',
        }),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (err: any) => err.code === 503,
      );
      assert.strictEqual(innerCalls, 3);

      // Simulated 401/403 token-refresh replay (no retry) returning 404 rejects with 404
      outcomes.length = 0;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      requestStub.callsFake(async (opts: any) => {
        try {
          return await opts.adapter(opts, () => Promise.resolve({}));
        } catch {
          return opts.adapter(opts, () => Promise.resolve({}));
        }
      });
      outcomes.push(401, 404);
      innerCalls = 0;
      await assert.rejects(
        customTransport.makeRequest({
          method: 'DELETE',
          url: '/storage/v1/b/bucket/o/object',
        }),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (err: any) => err.code === 404,
      );
      assert.strictEqual(innerCalls, 2);

      // shouldRetry caps via Math.max(currentRetryAttempt, retryCount) even if currentRetryAttempt stays 0
      requestStub.resetHistory();
      requestStub.resolves({data: {}, headers: new Map()});
      await customTransport.makeRequest({
        method: 'DELETE',
        url: '/storage/v1/b/bucket/o/object',
      });
      const callArgs = requestStub.getCall(0).args[0];
      const errWithZeroAttempt = {
        response: {status: 503},
        config: {
          ...callArgs,
          retryConfig: {...callArgs.retryConfig, currentRetryAttempt: 0},
        },
      } as unknown as GaxiosError;
      assert.strictEqual(
        callArgs.retryConfig.shouldRetry(errWithZeroAttempt),
        true,
      );
      assert.strictEqual(
        callArgs.retryConfig.shouldRetry(errWithZeroAttempt),
        true,
      );
      assert.strictEqual(
        callArgs.retryConfig.shouldRetry(errWithZeroAttempt),
        false,
      );
    });
  });

  describe('error augmentation', () => {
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

    it('should append CPU starvation hint when fetch fails with UND_ERR_CONNECT_TIMEOUT', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      const cause = Object.assign(new Error('Connect Timeout Error'), {
        code: 'UND_ERR_CONNECT_TIMEOUT',
      });
      const fetchError = createFetchError(cause);
      const originalStack = fetchError.stack;
      requestStub.rejects(fetchError);

      await assert.rejects(
        transport.makeRequest({url: '/test'}),
        (err: Error & {cause?: unknown}) => {
          assert.strictEqual(err, fetchError);
          assert.ok(err instanceof TypeError);
          assert.strictEqual(err.message, `fetch failed${cpuStarvationHint}`);
          assert.strictEqual(err.cause, cause);
          assert.strictEqual(err.stack, originalStack);
          return true;
        },
      );
    });

    it('should append CPU starvation hint when fetch fails with a TLS cause message', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      const cause = new Error(
        'Client network socket disconnected before secure TLS connection was established',
      );
      const fetchError = createFetchError(cause);
      requestStub.rejects(fetchError);

      await assert.rejects(
        transport.makeRequest({url: '/test'}),
        (err: Error & {cause?: unknown}) => {
          assert.ok(err instanceof TypeError);
          assert.ok(err.message.includes(cpuStarvationHint));
          assert.strictEqual(err.cause, cause);
          return true;
        },
      );
    });

    it('should append CPU starvation hint when GaxiosError wraps a fetch failed TypeError', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      const undiciCause = Object.assign(new Error('Connect Timeout Error'), {
        code: 'UND_ERR_CONNECT_TIMEOUT',
      });
      const fetchError = createFetchError(undiciCause);
      const gaxiosError = new GaxiosError(
        fetchError.message,
        {
          headers: new Headers(),
          url: new URL('https://storage.googleapis.com/test'),
        },
        undefined,
        fetchError,
      );
      requestStub.rejects(gaxiosError);

      await assert.rejects(
        transport.makeRequest({url: '/test'}),
        (err: Error & {cause?: unknown}) => {
          assert.strictEqual(err.cause, fetchError);
          assert.ok(err instanceof GaxiosError);
          assert.strictEqual(err.message, `fetch failed${cpuStarvationHint}`);
          return true;
        },
      );
    });

    it('should not append CPU starvation hint when fetch fails with an unrelated cause', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      const cause = Object.assign(new Error('connect ECONNREFUSED'), {
        code: 'ECONNREFUSED',
      });
      const fetchError = createFetchError(cause);
      requestStub.rejects(fetchError);

      await assert.rejects(
        transport.makeRequest({url: '/test'}),
        (err: Error) => {
          assert.strictEqual(err.message, 'fetch failed');
          return true;
        },
      );
    });

    it('should not append CPU starvation hint when fetch fails with an unrelated TLS error', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      const cause = new Error('TLS certificate verification failed');
      const fetchError = createFetchError(cause);
      requestStub.rejects(fetchError);

      await assert.rejects(
        transport.makeRequest({url: '/test'}),
        (err: Error) => {
          assert.strictEqual(err.message, 'fetch failed');
          return true;
        },
      );
    });

    it('should append in-flight token expiration hint when request returns a 401 status', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      const cause = new Error('Underlying auth failure');
      const gaxiosError = new GaxiosError(
        'Invalid Credentials',
        {
          headers: new Headers(),
          url: new URL('https://storage.googleapis.com/test'),
        },
        {
          bodyUsed: true,
          config: {
            headers: new Headers(),
            url: new URL('https://storage.googleapis.com/test'),
          },
          data: {
            error: {
              code: 401,
              message: 'Invalid Credentials',
            },
          },
          headers: new Headers(),
          status: 401,
          statusText: 'Unauthorized',
        } as unknown as GaxiosResponse,
        cause,
      );
      const originalStack = gaxiosError.stack;
      requestStub.rejects(gaxiosError);

      await assert.rejects(
        transport.makeRequest({url: '/test'}),
        (err: Error & {code?: number; status?: number; cause?: unknown}) => {
          assert.strictEqual(err, gaxiosError);
          assert.ok(err instanceof GaxiosError);
          assert.strictEqual(
            err.message,
            `Invalid Credentials${tokenExpirationHint}`,
          );
          assert.strictEqual(err.status, 401);
          assert.strictEqual(err.code, 401);
          assert.strictEqual(err.cause, cause);
          assert.strictEqual(err.stack, originalStack);
          return true;
        },
      );
    });

    it('should preserve prototype, stack, and cause when error is frozen', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      const cause = Object.assign(new Error('Connect Timeout Error'), {
        code: 'UND_ERR_CONNECT_TIMEOUT',
      });
      const fetchError = Object.freeze(createFetchError(cause));
      const originalStack = fetchError.stack;
      requestStub.rejects(fetchError);

      await assert.rejects(
        transport.makeRequest({url: '/test'}),
        (err: Error & {cause?: unknown}) => {
          assert.ok(err instanceof TypeError);
          assert.strictEqual(err.message, `fetch failed${cpuStarvationHint}`);
          assert.strictEqual(err.cause, cause);
          assert.strictEqual(err.stack, originalStack);
          return true;
        },
      );
    });

    it('should safely decorate and augment a frozen GaxiosError with response error metadata', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      const cause = new Error('Underlying auth failure');
      const apiErrors = [{reason: 'authError', message: 'Invalid Credentials'}];
      const frozenGaxiosError = Object.freeze(
        new GaxiosError(
          'Request failed with status code 401',
          {
            headers: new Headers(),
            url: new URL('https://storage.googleapis.com/test'),
          },
          {
            bodyUsed: true,
            config: {
              headers: new Headers(),
              url: new URL('https://storage.googleapis.com/test'),
            },
            data: {
              error: {
                code: 401,
                message: 'Invalid Credentials',
                errors: apiErrors,
              },
            },
            headers: new Headers(),
            status: 401,
            statusText: 'Unauthorized',
          } as unknown as GaxiosResponse,
          cause,
        ),
      );
      const originalStack = frozenGaxiosError.stack;
      requestStub.rejects(frozenGaxiosError);

      await assert.rejects(
        transport.makeRequest({url: '/test'}),
        (
          err: Error & {
            code?: number;
            status?: number;
            errors?: unknown[];
            cause?: unknown;
          },
        ) => {
          assert.strictEqual(err.cause, cause);
          assert.strictEqual(err.code, 401);
          assert.strictEqual(err.status, 401);
          assert.deepStrictEqual(err.errors, apiErrors);
          assert.strictEqual(err.stack, originalStack);
          assert.ok(err instanceof GaxiosError);
          assert.strictEqual(
            err.message,
            `Invalid Credentials${tokenExpirationHint}`,
          );
          return true;
        },
      );
    });

    it('should append CPU starvation hint when wrapper modifies outer error message', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      const undiciCause = Object.assign(new Error('Connect Timeout Error'), {
        code: 'UND_ERR_CONNECT_TIMEOUT',
      });
      const fetchError = createFetchError(undiciCause);
      const gaxiosError = new GaxiosError(
        'The operation was aborted due to timeout',
        {
          headers: new Headers(),
          url: new URL('https://storage.googleapis.com/test'),
        },
        undefined,
        fetchError,
      );
      requestStub.rejects(gaxiosError);

      await assert.rejects(
        transport.makeRequest({url: '/test'}),
        (err: Error & {cause?: unknown}) => {
          assert.strictEqual(err.cause, fetchError);
          assert.ok(err instanceof GaxiosError);
          assert.strictEqual(
            err.message,
            `The operation was aborted due to timeout${cpuStarvationHint}`,
          );
          return true;
        },
      );
    });

    it('should mark accessor descriptors as configurable when cloning a frozen error', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      const baseError = new Error();
      Object.defineProperty(baseError, 'message', {
        get: () => 'Original getter message',
        enumerable: false,
        configurable: true,
      });
      Object.defineProperty(baseError, 'detail', {
        get: () => 'accessor detail',
        enumerable: true,
        configurable: false,
      });
      Object.defineProperty(baseError, 'status', {
        value: 401,
        writable: true,
        enumerable: true,
        configurable: true,
      });
      const frozenAccessorError = Object.freeze(baseError);
      requestStub.rejects(frozenAccessorError);

      await assert.rejects(
        transport.makeRequest({url: '/test'}),
        (err: Error & {code?: number; status?: number; detail?: string}) => {
          assert.strictEqual(err.code, 401);
          assert.strictEqual(err.status, 401);
          assert.strictEqual(err.detail, 'accessor detail');
          const detailDesc = Object.getOwnPropertyDescriptor(err, 'detail');
          assert.strictEqual(detailDesc?.configurable, true);
          assert.strictEqual(typeof detailDesc?.get, 'function');
          assert.strictEqual(
            err.message,
            `Original getter message${tokenExpirationHint}`,
          );
          return true;
        },
      );
    });

    it('should clone and enrich errors and message on a frozen error when code already matches response.status', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      const apiErrors = [{reason: 'authError', message: 'Invalid Credentials'}];
      const frozenError = Object.freeze(
        Object.assign(new Error('Request failed with status code 401'), {
          code: 401,
          response: {
            status: 401,
            data: {
              error: {
                code: 401,
                message: 'Invalid Credentials',
                errors: apiErrors,
              },
            },
          } as unknown as GaxiosResponse,
        }),
      );
      const originalStack = frozenError.stack;
      requestStub.rejects(frozenError);

      await assert.rejects(
        transport.makeRequest({url: '/test'}),
        (err: Error & {code?: number; errors?: unknown[]}) => {
          assert.notStrictEqual(err, frozenError);
          assert.ok(err instanceof Error);
          assert.strictEqual(err.code, 401);
          assert.deepStrictEqual(err.errors, apiErrors);
          assert.strictEqual(
            err.message,
            `Invalid Credentials${tokenExpirationHint}`,
          );
          assert.strictEqual(err.stack, originalStack);
          return true;
        },
      );
    });

    it('should clone and enrich message on a frozen error when code matches response.status and apiError has no errors', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      const frozenError = Object.freeze(
        Object.assign(new Error('Request failed with status code 401'), {
          code: 401,
          response: {
            status: 401,
            data: {
              error: {
                code: 401,
                message: 'Invalid Credentials',
              },
            },
          } as unknown as GaxiosResponse,
        }),
      );
      const originalStack = frozenError.stack;
      requestStub.rejects(frozenError);

      await assert.rejects(
        transport.makeRequest({url: '/test'}),
        (err: Error & {code?: number; errors?: unknown[]}) => {
          assert.notStrictEqual(err, frozenError);
          assert.ok(err instanceof Error);
          assert.strictEqual(err.code, 401);
          assert.strictEqual(err.errors, undefined);
          assert.strictEqual(
            err.message,
            `Invalid Credentials${tokenExpirationHint}`,
          );
          assert.strictEqual(err.stack, originalStack);
          return true;
        },
      );
    });

    it('should return the original frozen error if a response.data getter throws after cloning on code', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      const throwingResponse = {status: 500};
      Object.defineProperty(throwingResponse, 'data', {
        get() {
          throw new Error('response.data getter failed');
        },
        enumerable: true,
        configurable: true,
      });
      const frozenError = Object.freeze(
        Object.assign(new Error('Original frozen error'), {
          response: throwingResponse as unknown as GaxiosResponse,
        }),
      );
      requestStub.rejects(frozenError);

      await assert.rejects(
        transport.makeRequest({url: '/test'}),
        (err: Error & {code?: number}) => {
          assert.strictEqual(err, frozenError);
          assert.strictEqual('code' in err, false);
          assert.strictEqual(err.message, 'Original frozen error');
          return true;
        },
      );
    });
  });

  describe('universe domain', () => {
    const OTHER_UNIVERSE = 'example-universe.test';
    function mismatchMessage(configured: string, found: string): string {
      return (
        `The configured universe domain (${configured}) does not match the universe domain found in the credentials (${found}). ` +
        "If you haven't configured the universe domain explicitly, googleapis.com is the default."
      );
    }
    const credentials = {
      type: 'service_account',
      client_email: 'test@example.iam.gserviceaccount.com',
      private_key: 'not-a-real-key',
      universe_domain: OTHER_UNIVERSE,
    };
    const defaultCredentials = {
      type: 'service_account',
      client_email: 'test@example.iam.gserviceaccount.com',
      private_key: 'not-a-real-key',
    };
    let savedUniverseEnv: string | undefined;

    beforeEach(() => {
      savedUniverseEnv = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    });

    afterEach(() => {
      if (savedUniverseEnv === undefined) {
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      } else {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = savedUniverseEnv;
      }
    });

    function createTransport(
      authClient: GoogleAuth | AuthClient | undefined,
      universeDomain?: string,
      extraOptions: {
        apiEndpoint?: string;
        baseUrl?: string;
        clientOptions?: Record<string, unknown>;
        credentials?: Record<string, unknown>;
      } = {},
    ) {
      return new StorageTransport({
        apiEndpoint: baseUrl,
        baseUrl,
        authClient,
        universeDomain,
        ...extraOptions,
        retryOptions: {
          maxRetries: 3,
          retryDelayMultiplier: 2,
          maxRetryDelay: 100,
          totalTimeout: 1000,
          retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
        },
        scopes: ['https://www.googleapis.com/auth/could-platform'],
        packageJson: {name: 'test-package', version: '1.0.0'},
      });
    }

    function createAuth() {
      const auth = new GoogleAuth({credentials});
      const requestStub = sandbox.stub(auth, 'request') as sinon.SinonStub;
      requestStub.resolves({data: {}, headers: new Map()});
      const projectIdStub = sandbox
        .stub(auth, 'getProjectId')
        .resolves('project-id');
      return {auth, requestStub, projectIdStub};
    }

    it('should not use credentials of another universe domain', async () => {
      const {auth, requestStub, projectIdStub} = createAuth();

      await assert.rejects(
        createTransport(auth).makeRequest({url: '/bucket/object'}),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            mismatchMessage('googleapis.com', OTHER_UNIVERSE),
          );
          return true;
        },
      );
      assert.strictEqual(projectIdStub.called, false);
      assert.strictEqual(requestStub.called, false);
    });

    it('should emit the standard mismatch error when a custom apiEndpoint is configured and no universeDomain is set', async () => {
      const {auth, requestStub} = createAuth();
      const customTransport = createTransport(auth, undefined, {
        apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
        baseUrl: `https://storage.${OTHER_UNIVERSE}/storage/v1`,
      });

      await assert.rejects(
        customTransport.makeRequest({url: '/bucket/object'}),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            mismatchMessage('googleapis.com', OTHER_UNIVERSE),
          );
          return true;
        },
      );
      assert.strictEqual(requestStub.called, false);
    });

    it('should emit the standard mismatch error when universeDomain is configured alongside custom apiEndpoint', async () => {
      const {auth} = createAuth();
      const customTransport = createTransport(auth, 'another-universe.test', {
        apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
        baseUrl: `https://storage.${OTHER_UNIVERSE}/storage/v1`,
      });

      await assert.rejects(
        customTransport.makeRequest({url: '/bucket/object'}),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            mismatchMessage('another-universe.test', OTHER_UNIVERSE),
          );
          return true;
        },
      );
    });

    it('should reject custom apiEndpoint with non-default authClient when universeDomain is unset', async () => {
      const oauth2 = new OAuth2Client({universeDomain: OTHER_UNIVERSE});
      const customTransport = createTransport(oauth2, undefined, {
        apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
        baseUrl: `https://storage.${OTHER_UNIVERSE}/storage/v1`,
      });
      const requestStub = sandbox.stub(customTransport.authClient, 'request');

      await assert.rejects(
        customTransport.makeRequest({url: '/bucket/object'}),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            mismatchMessage('googleapis.com', OTHER_UNIVERSE),
          );
          return true;
        },
      );
      assert.strictEqual(requestStub.called, false);
    });

    it('should send a request with credentials of the configured universe domain', async () => {
      const {auth, requestStub} = createAuth();

      await createTransport(auth, OTHER_UNIVERSE).makeRequest({
        url: '/bucket/object',
      });

      assert.strictEqual(requestStub.calledOnce, true);
    });

    it('should not mutate caller clientOptions when setting universeDomain', () => {
      const frozenClientOptions = Object.freeze({quotaProjectId: 'my-proj'});
      const transport = createTransport(
        new OAuth2Client({universeDomain: OTHER_UNIVERSE}),
        OTHER_UNIVERSE,
        {clientOptions: frozenClientOptions},
      );
      assert.ok(transport.authClient);
      assert.strictEqual(
        (frozenClientOptions as Record<string, unknown>).universeDomain,
        undefined,
      );
    });

    it('should ignore GOOGLE_CLOUD_UNIVERSE_DOMAIN when universeDomain option is unset', async () => {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = OTHER_UNIVERSE;
      const {auth, requestStub} = createAuth();

      await assert.rejects(
        createTransport(auth).makeRequest({url: '/bucket/object'}),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            mismatchMessage('googleapis.com', OTHER_UNIVERSE),
          );
          return true;
        },
      );
      assert.strictEqual(requestStub.called, false);
    });

    it('should not throw in constructor and fail closed on request when clientOptions.universeDomain conflicts with universeDomain', async () => {
      const transport = createTransport(undefined, 'googleapis.com', {
        clientOptions: {universeDomain: OTHER_UNIVERSE},
        credentials: defaultCredentials,
      });
      const projectIdStub = sandbox
        .stub(transport.authClient, 'getProjectId')
        .rejects(new Error('unexpected getProjectId call'));
      const requestStub = sandbox.stub(transport.authClient, 'request');

      await assert.rejects(
        transport.makeRequest({url: '/bucket/object'}),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            mismatchMessage('googleapis.com', OTHER_UNIVERSE),
          );
          return true;
        },
      );
      assert.strictEqual(projectIdStub.called, false);
      assert.strictEqual(requestStub.called, false);
    });

    it('should not throw in constructor and fail closed on request when clientOptions.universe_domain conflicts with universeDomain', async () => {
      const transport = createTransport(undefined, 'googleapis.com', {
        clientOptions: {universe_domain: OTHER_UNIVERSE},
        credentials: defaultCredentials,
      });
      const projectIdStub = sandbox
        .stub(transport.authClient, 'getProjectId')
        .rejects(new Error('unexpected getProjectId call'));
      const requestStub = sandbox.stub(transport.authClient, 'request');

      await assert.rejects(
        transport.makeRequest({url: '/bucket/object'}),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            mismatchMessage('googleapis.com', OTHER_UNIVERSE),
          );
          return true;
        },
      );
      assert.strictEqual(projectIdStub.called, false);
      assert.strictEqual(requestStub.called, false);
    });

    it('should not throw in constructor and fail closed on request when clientOptions.universeDomain and clientOptions.universe_domain conflict', async () => {
      const transport = createTransport(undefined, OTHER_UNIVERSE, {
        clientOptions: {
          universeDomain: 'a.test',
          universe_domain: OTHER_UNIVERSE,
        },
        credentials,
      });
      const projectIdStub = sandbox
        .stub(transport.authClient, 'getProjectId')
        .rejects(new Error('unexpected getProjectId call'));
      const requestStub = sandbox.stub(transport.authClient, 'request');

      await assert.rejects(
        transport.makeRequest({url: '/bucket/object'}),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            mismatchMessage(OTHER_UNIVERSE, 'a.test'),
          );
          return true;
        },
      );
      assert.strictEqual(projectIdStub.called, false);
      assert.strictEqual(requestStub.called, false);
    });

    it('should ignore conflicting clientOptions universe domain when authClient is provided', () => {
      const frozenClientOptions = Object.freeze({
        universe_domain: 'conflict.test',
      });
      const transport = createTransport(
        new OAuth2Client({universeDomain: OTHER_UNIVERSE}),
        OTHER_UNIVERSE,
        {clientOptions: frozenClientOptions},
      );
      assert.ok(transport.authClient);
      assert.strictEqual(
        (frozenClientOptions as Record<string, unknown>).universeDomain,
        undefined,
      );
    });

    it('should preserve explicit empty or whitespace-only universeDomain and reject default credentials', async () => {
      const customOpts = {
        apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
        baseUrl: `https://storage.${OTHER_UNIVERSE}/storage/v1`,
      };

      const emptyAuth = new GoogleAuth({credentials: defaultCredentials});
      const emptyReqStub = sandbox.stub(emptyAuth, 'request');
      await assert.rejects(
        createTransport(emptyAuth, '', customOpts).makeRequest({
          url: '/bucket/object',
        }),
        {message: mismatchMessage('', 'googleapis.com')},
      );
      assert.strictEqual(emptyReqStub.called, false);

      const spacesTransport = createTransport(undefined, '   ', {
        credentials: defaultCredentials,
        ...customOpts,
      });
      const spacesReqStub = sandbox.stub(spacesTransport.authClient, 'request');
      await assert.rejects(
        spacesTransport.makeRequest({url: '/bucket/object'}),
        {message: mismatchMessage('   ', 'googleapis.com')},
      );
      assert.strictEqual(spacesReqStub.called, false);

      const assertConflict = async (explicit: string) => {
        const transport = createTransport(undefined, explicit, {
          clientOptions: {universeDomain: 'googleapis.com'},
          credentials: defaultCredentials,
        });
        const reqStub = sandbox.stub(transport.authClient, 'request');
        await assert.rejects(transport.makeRequest({url: '/bucket/object'}), {
          message: mismatchMessage(explicit, 'googleapis.com'),
        });
        assert.strictEqual(reqStub.called, false);
      };
      await assertConflict('');
      await assertConflict('   ');
    });

    it('should verify the credentials on every request', async () => {
      const {auth, requestStub} = createAuth();
      const transport = createTransport(auth, OTHER_UNIVERSE);
      await transport.makeRequest({url: '/bucket/object'});

      transport.authClient = new GoogleAuth({
        credentials: {...credentials, universe_domain: 'googleapis.com'},
      });

      await assert.rejects(
        transport.makeRequest({url: '/bucket/object'}),
        (err: Error) => {
          assert.strictEqual(
            err.message,
            mismatchMessage(OTHER_UNIVERSE, 'googleapis.com'),
          );
          return true;
        },
      );
      assert.strictEqual(requestStub.calledOnce, true);
    });
  });

  describe('multipart streaming', () => {
    const UUID_BOUNDARY_REGEX =
      /^multipart\/related; boundary="([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"$/;

    beforeEach(() => nock.enableNetConnect('127.0.0.1'));
    afterEach(() => nock.disableNetConnect());

    function createLiveTransport(endpoint: string) {
      const oauthClient = new OAuth2Client();
      oauthClient.setCredentials({
        access_token: 'test-secret-token',
        expiry_date: Date.now() + 600_000,
      });
      return new StorageTransport({
        apiEndpoint: endpoint,
        baseUrl: endpoint,
        authClient: oauthClient,
        projectId: 'project-id',
        retryOptions: {
          maxRetries: 3,
          retryDelayMultiplier: 2,
          maxRetryDelay: 100,
          totalTimeout: 1000,
          retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
        },
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
        packageJson: {name: 'test-package', version: '1.0.0'},
      });
    }

    async function withServer(
      handler: (req: http.IncomingMessage, res: http.ServerResponse) => void,
      fn: (endpoint: string) => Promise<void>,
    ): Promise<void> {
      const server = http.createServer(handler);
      await new Promise<void>(resolve =>
        server.listen(0, '127.0.0.1', resolve),
      );
      const {port} = server.address() as AddressInfo;
      try {
        await fn(`http://127.0.0.1:${port}`);
      } finally {
        server.closeAllConnections?.();
        await new Promise<void>(resolve => server.close(() => resolve()));
      }
    }

    function createCaptureHandler(
      opts: {
        trigger?: string | number;
        earlyStatus?: number;
        earlyBody?: unknown;
        responseBody?: unknown;
      } = {},
    ) {
      let resolveTriggered!: () => void;
      const triggered = new Promise<void>(resolve => {
        resolveTriggered = resolve;
      });
      const state = {
        headers: {} as http.IncomingHttpHeaders,
        chunks: [] as Buffer[],
        sawEnd: false,
        requestCount: 0,
      };
      const handler = (req: http.IncomingMessage, res: http.ServerResponse) => {
        state.requestCount++;
        state.headers = req.headers;
        let text = '';
        let bytes = 0;
        let responded = false;
        req.on('data', (chunk: Buffer) => {
          state.chunks.push(chunk);
          bytes += chunk.length;
          if (typeof opts.trigger === 'string') {
            text += chunk.toString('utf8');
          }
          const matched =
            typeof opts.trigger === 'string'
              ? text.includes(opts.trigger)
              : typeof opts.trigger === 'number'
                ? bytes >= opts.trigger
                : false;
          if (matched && !responded) {
            resolveTriggered();
            if (opts.earlyStatus !== undefined) {
              responded = true;
              res.writeHead(opts.earlyStatus, {
                'Content-Type': 'application/json',
              });
              res.end(JSON.stringify(opts.earlyBody ?? {}));
            }
          }
        });
        req.on('end', () => {
          state.sawEnd = true;
          if (!responded) {
            res.writeHead(200, {'Content-Type': 'application/json'});
            res.end(JSON.stringify(opts.responseBody ?? {}));
          }
        });
      };
      return {handler, triggered, state};
    }

    function multipartParts(
      media: unknown,
      metadata = '{}',
      contentType = 'application/octet-stream',
    ) {
      return [
        {
          headers: new Headers({'Content-Type': 'application/json'}),
          content: metadata,
        },
        {
          headers: new Headers({'Content-Type': contentType}),
          content: media as Readable,
        },
      ];
    }

    function parseMultipartParts(
      body: Buffer,
      boundary: string,
    ): Array<{headers: string; body: Buffer}> {
      const delimiter = Buffer.from(`--${boundary}`);
      const closing = Buffer.from(`--${boundary}--`);
      const parts: Array<{headers: string; body: Buffer}> = [];
      let offset = body.indexOf(delimiter);
      while (offset !== -1) {
        if (body.subarray(offset, offset + closing.length).equals(closing)) {
          break;
        }
        const headerStart = offset + delimiter.length + 2;
        const headerEnd = body.indexOf(Buffer.from('\r\n\r\n'), headerStart);
        assert.notStrictEqual(headerEnd, -1, 'Expected part header separator');
        const nextBoundary = body.indexOf(
          Buffer.from(`\r\n--${boundary}`),
          headerEnd + 4,
        );
        assert.notStrictEqual(nextBoundary, -1, 'Expected next boundary');
        parts.push({
          headers: body.subarray(headerStart, headerEnd).toString('utf8'),
          body: body.subarray(headerEnd + 4, nextBoundary),
        });
        offset = nextBoundary + 2;
      }
      return parts;
    }

    function captureAddedListeners(
      stream: EventEmitter,
      events: ReadonlyArray<string>,
      fn: () => void,
    ): Map<string, Array<(...args: unknown[]) => void>> {
      const before = new Map(
        events.map(event => [event, new Set(stream.listeners(event))]),
      );
      fn();
      const added = new Map<string, Array<(...args: unknown[]) => void>>();
      for (const event of events) {
        const listeners = (
          stream.listeners(event) as Array<(...args: unknown[]) => void>
        ).filter(listener => !before.get(event)!.has(listener));
        assert.ok(
          listeners.length > 0,
          `Expected makeRequest to attach at least one '${event}' listener`,
        );
        added.set(event, listeners);
      }
      return added;
    }

    function assertListenersRemoved(
      stream: EventEmitter,
      addedListeners: Map<string, Array<(...args: unknown[]) => void>>,
    ): void {
      for (const [event, captured] of addedListeners) {
        const remaining = stream.listeners(event);
        for (const listener of captured) {
          assert.strictEqual(
            remaining.includes(listener),
            false,
            `Expected captured '${event}' listener to be removed`,
          );
        }
      }
      for (const event of ['readable', 'data', 'error', 'close', 'end']) {
        assert.strictEqual(
          stream.listenerCount(event),
          0,
          `Expected 0 '${event}' listeners remaining`,
        );
      }
    }

    function trackedMultipartRequest<T = unknown>(
      targetTransport: StorageTransport,
      media: EventEmitter,
      extraOpts: Partial<StorageRequestOptions> = {},
      metadata = '{}',
      contentType = 'application/octet-stream',
    ) {
      let reqPromise!: Promise<GaxiosResponse<T>>;
      const addedListeners = captureAddedListeners(
        media,
        ['error', 'close', 'end'],
        () => {
          reqPromise = targetTransport.makeRequest<T>({
            url: '/upload',
            method: 'POST',
            responseType: 'json',
            multipart: multipartParts(media, metadata, contentType),
            ...extraOpts,
          });
        },
      );
      return {reqPromise, addedListeners};
    }

    function createDelayedTransport() {
      const auth = new GoogleAuth();
      const requestStub = sandbox.stub(auth, 'request').resolves({
        data: {},
        headers: new Map(),
      } as unknown as GaxiosResponse);
      sandbox.stub(auth, 'getClient').resolves();
      sandbox.stub(auth, 'getProjectId').callsFake(async () => {
        await new Promise(resolve => setTimeout(resolve, 20));
        return 'project-id';
      });
      return {
        requestStub,
        delayedTransport: new StorageTransport({
          apiEndpoint: baseUrl,
          baseUrl,
          authClient: auth,
          retryOptions: {
            maxRetries: 3,
            retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
          },
          scopes: ['https://www.googleapis.com/auth/cloud-platform'],
          packageJson: {name: 'test-package', version: '1.0.0'},
        }),
      };
    }

    // Plain EventEmitter with pipe/pause/resume (not instanceof Readable, no Symbol.asyncIterator).
    class LegacyStream extends EventEmitter {
      paused = false;
      destroyed?: boolean;
      errored?: Error | null;
      onResume?: () => void;
      onPause?: () => void;
      private resumeWaiters: Array<() => void> = [];
      pipe<T extends NodeJS.WritableStream>(dest: T): T {
        return dest;
      }
      pause() {
        this.paused = true;
        this.onPause?.();
        return this;
      }
      resume() {
        this.paused = false;
        this.onResume?.();
        const waiters = this.resumeWaiters.splice(0);
        for (const resolve of waiters) {
          resolve();
        }
        return this;
      }
      waitForResume(): Promise<void> {
        return new Promise(resolve => {
          this.resumeWaiters.push(resolve);
        });
      }
    }

    it('should stream multipart chunks incrementally before the source stream finishes', async () => {
      const cap = createCaptureHandler({
        trigger: 'first-chunk-payload',
        responseBody: {name: 'streamed.txt'},
      });

      await withServer(cap.handler, async endpoint => {
        const media = new PassThrough();
        const {reqPromise, addedListeners} = trackedMultipartRequest<{
          name: string;
        }>(
          createLiveTransport(endpoint),
          media,
          {
            url: '/upload/storage/v1/b/test-bucket/o',
            queryParameters: {name: 'streamed.txt', uploadType: 'multipart'},
          },
          JSON.stringify({name: 'streamed.txt'}),
          'text/plain',
        );

        media.write(Buffer.from('first-chunk-payload-'));
        // Proves streaming: server must receive the first chunk before media ends.
        await Promise.race([
          cap.triggered,
          reqPromise.then(() => {
            throw new Error('Request resolved before first chunk arrived');
          }),
        ]);
        media.end(Buffer.from('second-chunk-payload'));

        const resp = await reqPromise;
        assert.strictEqual(resp.status, 200);
        assert.strictEqual(resp.data.name, 'streamed.txt');
        assert.strictEqual(cap.state.headers['transfer-encoding'], 'chunked');
        assert.strictEqual(cap.state.headers['content-length'], undefined);

        const ctMatch =
          cap.state.headers['content-type']?.match(UUID_BOUNDARY_REGEX);
        assert.ok(ctMatch);
        const parts = parseMultipartParts(
          Buffer.concat(cap.state.chunks),
          ctMatch[1],
        );
        assert.strictEqual(parts.length, 2);
        assert.strictEqual(
          parts[0].body.toString('utf8'),
          '{"name":"streamed.txt"}',
        );
        assert.strictEqual(
          parts[1].body.toString('utf8'),
          'first-chunk-payload-second-chunk-payload',
        );
        assertListenersRemoved(media, addedListeners);
      });
    });

    it('should generate unique random boundaries per request and preserve payloads containing the legacy boundary', async () => {
      const boundaries: string[] = [];
      const extractedPayloads: string[] = [];
      const trickyPayload =
        'prefix\r\n--===============storage_multipart_boundary==\r\n' +
        'Content-Type: text/plain\r\n\r\n' +
        '===============storage_multipart_boundary==--\r\nsuffix';

      await withServer(
        (req, res) => {
          const chunks: Buffer[] = [];
          req.on('data', (chunk: Buffer) => chunks.push(chunk));
          req.on('end', () => {
            const ctMatch =
              req.headers['content-type']?.match(UUID_BOUNDARY_REGEX);
            assert.ok(ctMatch);
            boundaries.push(ctMatch[1]);
            const parts = parseMultipartParts(
              Buffer.concat(chunks),
              ctMatch[1],
            );
            assert.strictEqual(parts.length, 2);
            extractedPayloads.push(parts[1].body.toString('utf8'));
            res.writeHead(200, {'Content-Type': 'application/json'});
            res.end(JSON.stringify({ok: true}));
          });
        },
        async endpoint => {
          const liveTransport = createLiveTransport(endpoint);
          for (let i = 0; i < 2; i++) {
            const resp = await liveTransport.makeRequest({
              url: '/upload/storage/v1/b/test-bucket/o',
              method: 'POST',
              responseType: 'json',
              multipart: multipartParts(
                Readable.from([Buffer.from(trickyPayload)]),
                JSON.stringify({attempt: i}),
              ),
            });
            assert.strictEqual(resp.status, 200);
          }

          assert.strictEqual(boundaries.length, 2);
          assert.notStrictEqual(boundaries[0], boundaries[1]);
          assert.deepStrictEqual(extractedPayloads, [
            trickyPayload,
            trickyPayload,
          ]);
        },
      );
    });

    it('should support plain-object part headers, Buffer/Uint8Array/ArrayBuffer/Blob parts, empty streams, and strip stale Content-Length', async () => {
      const cap = createCaptureHandler({responseBody: {ok: true}});

      await withServer(cap.handler, async endpoint => {
        const resp = await createLiveTransport(endpoint).makeRequest({
          url: '/upload',
          method: 'POST',
          headers: {'Content-Length': '999999'},
          responseType: 'json',
          multipart: [
            {
              headers: {
                'content-type': 'application/json',
              } as unknown as Headers,
              content: '{"meta":true}',
            },
            {
              headers: new Headers({
                'Content-Type': 'application/octet-stream',
              }),
              content: Buffer.from('buf-part') as unknown as Readable,
            },
            {
              headers: new Headers({
                'Content-Type': 'application/octet-stream',
              }),
              content: new Uint8Array([65, 66, 67]) as unknown as Readable,
            },
            {
              headers: new Headers({
                'Content-Type': 'application/octet-stream',
              }),
              content: new Uint8Array([68, 69, 70])
                .buffer as unknown as Readable,
            },
            {
              headers: new Headers({'Content-Type': 'text/plain'}),
              content: new Blob(['blob-part']) as unknown as Readable,
            },
            {
              headers: new Headers({'Content-Type': 'text/plain'}),
              content: Readable.from([]),
            },
          ],
        });

        assert.strictEqual(resp.status, 200);
        assert.strictEqual(cap.state.headers['content-length'], undefined);
        assert.strictEqual(cap.state.headers['transfer-encoding'], 'chunked');
        const ctMatch =
          cap.state.headers['content-type']?.match(UUID_BOUNDARY_REGEX);
        assert.ok(ctMatch);
        const parts = parseMultipartParts(
          Buffer.concat(cap.state.chunks),
          ctMatch[1],
        );
        assert.strictEqual(parts.length, 6);
        assert.strictEqual(parts[0].headers, 'Content-Type: application/json');
        assert.strictEqual(parts[0].body.toString('utf8'), '{"meta":true}');
        assert.strictEqual(parts[1].body.toString('utf8'), 'buf-part');
        assert.strictEqual(parts[2].body.toString('utf8'), 'ABC');
        assert.strictEqual(parts[3].body.toString('utf8'), 'DEF');
        assert.strictEqual(parts[4].body.toString('utf8'), 'blob-part');
        assert.strictEqual(parts[5].body.length, 0);
      });
    });

    it('should abort cleanly and surface the error when a Blob-only multipart upload fails in Blob.stream()', async () => {
      // 1. Mid-upload ReadableStream failure on a metadata + Blob upload (no other stream parts).
      const cap = createCaptureHandler({trigger: 'blob-err-1'});
      await withServer(cap.handler, async endpoint => {
        const blobErr = new Error('blob stream boom');
        const failingBlob = new Blob(['blob-err-1']);
        let pullCount = 0;
        Object.defineProperty(failingBlob, 'stream', {
          value: () =>
            new ReadableStream<Uint8Array>({
              async pull(controller) {
                if (++pullCount === 1) {
                  controller.enqueue(new Uint8Array(Buffer.from('blob-err-1')));
                  return;
                }
                await cap.triggered;
                throw blobErr;
              },
            }),
        });

        await assert.rejects(
          createLiveTransport(endpoint).makeRequest({
            url: '/upload',
            method: 'POST',
            responseType: 'json',
            multipart: multipartParts(failingBlob, '{}', 'text/plain'),
          }),
          (err: GaxiosError) => {
            assert.ok(err instanceof GaxiosError);
            assert.strictEqual(err.config?.signal?.aborted, true);
            assert.strictEqual(err.config?.signal?.reason, blobErr);
            return true;
          },
        );
        assert.strictEqual(cap.state.sawEnd, false);
      });

      // 2. Synchronous throw from Blob.stream() aborts the multipart signal and rejects with the error.
      const syncBlobErr = new Error('sync blob.stream() boom');
      const syncFailingBlob = new Blob(['x']);
      Object.defineProperty(syncFailingBlob, 'stream', {
        value: () => {
          throw syncBlobErr;
        },
      });
      let capturedSignal: AbortSignal | null | undefined;
      (authClientStub.request as sinon.SinonStub).callsFake(
        async (opts: GaxiosOptions) => {
          capturedSignal = opts.signal;
          for await (const chunk of opts.body as unknown as Readable) {
            assert.ok(chunk);
          }
          return {status: 200, data: {}, headers: new Headers()};
        },
      );
      await assert.rejects(
        transport.makeRequest({
          url: '/upload',
          method: 'POST',
          multipart: multipartParts(syncFailingBlob, '{}', 'text/plain'),
        }),
        err => err === syncBlobErr,
      );
      assert.strictEqual(capturedSignal?.aborted, true);
      assert.strictEqual(capturedSignal?.reason, syncBlobErr);
    });

    it('should cancel and unlock stalled ReadableStream and Blob.stream() parts on abort', async () => {
      for (const kind of ['ReadableStream', 'Blob'] as const) {
        const cap = createCaptureHandler({trigger: `${kind}-stall-1`});
        await withServer(cap.handler, async endpoint => {
          let pullCount = 0;
          let cancelCalls = 0;
          const stalledStream = new ReadableStream<Uint8Array>({
            pull(controller) {
              if (++pullCount === 1) {
                controller.enqueue(
                  new Uint8Array(Buffer.from(`${kind}-stall-1`)),
                );
                return;
              }
              return new Promise(() => {});
            },
            cancel() {
              cancelCalls++;
            },
          });

          let partContent: unknown = stalledStream;
          if (kind === 'Blob') {
            const blob = new Blob([`${kind}-stall-1`]);
            Object.defineProperty(blob, 'stream', {
              value: () => stalledStream,
            });
            partContent = blob;
          }

          const controller = new AbortController();
          const abortReason = new Error(`abort stalled ${kind}`);
          const reqPromise = createLiveTransport(endpoint).makeRequest({
            url: '/upload',
            method: 'POST',
            responseType: 'json',
            signal: controller.signal,
            multipart: multipartParts(partContent, '{}', 'text/plain'),
          });

          await cap.triggered;
          controller.abort(abortReason);

          await assert.rejects(reqPromise, (err: GaxiosError) => {
            assert.ok(err instanceof GaxiosError);
            assert.strictEqual(err.code, 'AbortError');
            assert.strictEqual(err.config?.signal?.reason, abortReason);
            assert.ok(err.config?.body instanceof Readable);
            assert.strictEqual(err.config.body.destroyed, true);
            return true;
          });

          assert.strictEqual(cap.state.sawEnd, false);
          assert.strictEqual(cancelCalls, 1);
          assert.strictEqual(stalledStream.locked, false);
        });
      }
    });

    it('should reject multipart part Content-Type with CR/LF and unsupported {pipe}-only parts', async () => {
      for (const badContentType of [
        'text/plain\r\nX-Injected: true',
        'text/plain\nX-Injected: true',
      ]) {
        const media = new PassThrough();
        try {
          const {reqPromise, addedListeners} = trackedMultipartRequest(
            transport,
            media,
            {
              multipart: [
                {
                  headers: {
                    'Content-Type': badContentType,
                  } as unknown as Headers,
                  content: '{}',
                },
                {
                  headers: new Headers({'Content-Type': 'text/plain'}),
                  content: media,
                },
              ],
            },
          );
          await assert.rejects(reqPromise, (err: unknown) => {
            assert.ok(err instanceof TypeError);
            assert.match(err.message, /CR or LF/);
            return true;
          });
          assertListenersRemoved(media, addedListeners);
        } finally {
          media.destroy();
        }
      }

      const sibling = new PassThrough();
      try {
        const {reqPromise, addedListeners} = trackedMultipartRequest(
          transport,
          sibling,
          {
            multipart: [
              {
                headers: new Headers({'Content-Type': 'text/plain'}),
                content: {pipe: () => {}} as unknown as Readable,
              },
              {
                headers: new Headers({'Content-Type': 'text/plain'}),
                content: sibling,
              },
            ],
          },
        );
        await assert.rejects(reqPromise, (err: unknown) => {
          assert.ok(err instanceof TypeError);
          assert.match(err.message, /Unsupported multipart part content/);
          return true;
        });
        assertListenersRemoved(sibling, addedListeners);
      } finally {
        sibling.destroy();
      }
      assert.strictEqual(
        (authClientStub.request as sinon.SinonStub).called,
        false,
      );
    });

    for (const scenario of [
      {
        title:
          'should reject cleanly and abort the HTTP upload when a stream part errors mid-upload',
        payload: 'partial-payload',
        destroy: (media: PassThrough) => {
          const err = new Error('stream boom');
          media.destroy(err);
          return err;
        },
        assertError: (err: GaxiosError, expected?: Error) => {
          assert.strictEqual(err.code, 'AbortError');
          assert.strictEqual(err.config?.signal?.reason, expected);
          assert.strictEqual(
            (err.config?.signal?.reason as Error).message,
            'stream boom',
          );
        },
      },
      {
        title:
          'should reject cleanly when a stream part is destroyed prematurely without an error argument',
        payload: 'partial-destroy',
        destroy: (media: PassThrough) => {
          media.destroy();
          return undefined;
        },
        assertError: (err: GaxiosError) => {
          assert.ok(
            err.code === 'ERR_STREAM_PREMATURE_CLOSE' ||
              err.code === 'AbortError',
            `Expected ERR_STREAM_PREMATURE_CLOSE or AbortError, got ${String(err.code)}`,
          );
          const reason = err.config?.signal?.reason as
            NodeJS.ErrnoException | undefined;
          assert.ok(reason instanceof Error);
          assert.strictEqual(reason.code, 'ERR_STREAM_PREMATURE_CLOSE');
          assert.strictEqual(reason.message, 'Premature close');
        },
      },
    ]) {
      it(scenario.title, async () => {
        const cap = createCaptureHandler({trigger: scenario.payload});

        await withServer(cap.handler, async endpoint => {
          const media = new PassThrough();
          const {reqPromise, addedListeners} = trackedMultipartRequest(
            createLiveTransport(endpoint),
            media,
          );

          media.write(Buffer.from(scenario.payload));
          await cap.triggered;
          const expectedErr = scenario.destroy(media);

          await assert.rejects(reqPromise, (err: GaxiosError) => {
            assert.ok(err instanceof GaxiosError);
            assert.strictEqual(err.config?.signal?.aborted, true);
            scenario.assertError(err, expectedErr);
            return true;
          });
          assert.strictEqual(cap.state.sawEnd, false);
          assertListenersRemoved(media, addedListeners);
        });
      });
    }

    it('should not leak listeners when a Readable part emits error synchronously inside _read()', async () => {
      // Covers both post-read `destroyed` and `earlyErrors.get(stream)` guards.
      for (const destroyOnAbort of [false, true]) {
        const syncErr = new Error(
          `sync _read boom (destroyOnAbort=${destroyOnAbort})`,
        );
        let readCalled = false;
        const syncErrStream = new Readable({
          read() {
            if (!readCalled) {
              readCalled = true;
              this.emit('error', syncErr);
            }
          },
        });

        (authClientStub.request as sinon.SinonStub).callsFake(
          async (opts: GaxiosOptions) => {
            const body = opts.body as unknown as Readable;
            if (destroyOnAbort) {
              opts.signal?.addEventListener('abort', () =>
                body.destroy(opts.signal?.reason as Error),
              );
            }
            for await (const chunk of body) {
              assert.ok(chunk);
            }
            if (opts.signal?.aborted) {
              throw opts.signal.reason;
            }
            return {status: 200, data: {}, headers: new Headers()};
          },
        );

        try {
          const {reqPromise, addedListeners} = trackedMultipartRequest(
            transport,
            syncErrStream,
          );
          await assert.rejects(reqPromise, err => err === syncErr);
          assert.strictEqual(readCalled, true);
          assertListenersRemoved(syncErrStream, addedListeners);
        } finally {
          syncErrStream.destroy();
        }
      }
    });

    it('should not emit an unhandled error when a Readable part calls this.destroy(err) synchronously inside _read()', async () => {
      // 1. Cached transport: first-pull synchronous destroy(err) inside _read()
      // triggers AbortSignal abort so cleanup runs before nextTick.
      const firstPullErr = new Error('sync _read destroy on first pull');
      let firstPullReadCount = 0;
      const firstPullStream = new Readable({
        read() {
          if (++firstPullReadCount === 1) {
            this.destroy(firstPullErr);
          }
        },
      });
      (authClientStub.request as sinon.SinonStub).callsFake(
        (opts: GaxiosOptions) =>
          new Promise((resolve, reject) => {
            const onAbort = () => reject(opts.signal?.reason);
            opts.signal?.addEventListener('abort', onAbort, {once: true});
            const body = opts.body as unknown as Readable;
            body.on('data', () => {});
            body.once('end', () => {
              opts.signal?.removeEventListener('abort', onAbort);
              resolve({status: 200, data: {}, headers: new Headers()});
            });
            body.once('error', () => {});
          }),
      );
      const firstPullReq = trackedMultipartRequest(transport, firstPullStream);
      await assert.rejects(
        firstPullReq.reqPromise,
        err => err === firstPullErr,
      );
      await new Promise(resolve => setImmediate(resolve));
      assert.strictEqual(firstPullReadCount, 1);
      assertListenersRemoved(firstPullStream, firstPullReq.addedListeners);

      // 2. Live HTTP multipart upload: Part 1 establishes the TCP connection
      // and finishes in a microtask, then Part 2's first _read() calls
      // this.destroy(err) synchronously so cleanup runs before nextTick.
      const liveCap = createCaptureHandler({trigger: 'live-sync-destroy-1'});
      await withServer(liveCap.handler, async endpoint => {
        const liveDestroyErr = new Error('live sync _read destroy boom');
        let destroyedInRead = false;
        const gatePart: AsyncIterable<Buffer> = {
          async *[Symbol.asyncIterator]() {
            yield Buffer.from('live-sync-destroy-1');
            await liveCap.triggered;
          },
        };
        const liveDestroyStream = new Readable({
          read() {
            destroyedInRead = true;
            this.destroy(liveDestroyErr);
          },
        });
        const liveReq = trackedMultipartRequest(
          createLiveTransport(endpoint),
          liveDestroyStream,
          {
            multipart: [
              {
                headers: new Headers({'Content-Type': 'application/json'}),
                content: '{}',
              },
              {
                headers: new Headers({
                  'Content-Type': 'application/octet-stream',
                }),
                content: gatePart as unknown as Readable,
              },
              {
                headers: new Headers({
                  'Content-Type': 'application/octet-stream',
                }),
                content: liveDestroyStream,
              },
            ],
          },
        );
        await assert.rejects(liveReq.reqPromise, (err: GaxiosError) => {
          assert.ok(err instanceof GaxiosError);
          assert.strictEqual(err.config?.signal?.aborted, true);
          assert.strictEqual(err.config?.signal?.reason, liveDestroyErr);
          return true;
        });
        await new Promise(resolve => setImmediate(resolve));
        assert.strictEqual(destroyedInRead, true);
        assert.strictEqual(liveCap.state.sawEnd, false);
        assertListenersRemoved(liveDestroyStream, liveReq.addedListeners);
      });
    });

    it('should not emit unhandled errors or leak listeners for streams with async _destroy()', async () => {
      const createAsyncDestroyStream = (opts: {
        onRead?: (this: Readable) => void;
        destroyErrOverride?: Error | null;
      }) => {
        let resolveDestroyDone!: () => void;
        const destroyDone = new Promise<void>(resolve => {
          resolveDestroyDone = resolve;
        });
        const stream = new Readable({
          read() {
            opts.onRead?.call(this);
          },
          destroy(err, cb) {
            setTimeout(() => {
              cb(
                opts.destroyErrOverride !== undefined
                  ? opts.destroyErrOverride
                  : err,
              );
              resolveDestroyDone();
            }, 15);
          },
        });
        return {stream, destroyDone};
      };

      const waitUntilClosed = async (stream: Readable) => {
        while (!stream.closed) {
          await new Promise(resolve => setTimeout(resolve, 5));
        }
        await new Promise(resolve => setImmediate(resolve));
      };

      // Pre-errored Readable with async _destroy(err, cb) (hits if (stream.errored) cleanup).
      const preAsyncErr = new Error('pre-errored async _destroy boom');
      const preErrored = createAsyncDestroyStream({});
      preErrored.stream.destroy(preAsyncErr);
      assert.strictEqual(preErrored.stream.closed, false);
      let preErroredPromise!: Promise<GaxiosResponse<unknown>>;
      const preErroredListeners = captureAddedListeners(
        preErrored.stream,
        ['error'],
        () => {
          preErroredPromise = transport.makeRequest({
            url: '/upload',
            method: 'POST',
            multipart: multipartParts(preErrored.stream),
          });
        },
      );
      await assert.rejects(preErroredPromise, err => err === preAsyncErr);
      assert.strictEqual(
        (authClientStub.request as sinon.SinonStub).called,
        false,
      );
      await preErrored.destroyDone;
      await new Promise(resolve => setImmediate(resolve));
      assert.strictEqual(preErrored.stream.closed, true);
      assertListenersRemoved(preErrored.stream, preErroredListeners);

      // Real fs.createReadStream destroyed before makeRequest.
      const tmpFile = path.join(
        os.tmpdir(),
        `gcs-async-destroy-${process.pid}-${Date.now()}.txt`,
      );
      fs.writeFileSync(tmpFile, 'hello async destroy');
      try {
        const fsErr = new Error('fs stream destroyed pre-request');
        const fsStream = fs.createReadStream(tmpFile);
        fsStream.destroy(fsErr);
        let fsReqPromise!: Promise<GaxiosResponse<unknown>>;
        const fsListeners = captureAddedListeners(fsStream, ['error'], () => {
          fsReqPromise = transport.makeRequest({
            url: '/upload',
            method: 'POST',
            multipart: multipartParts(fsStream),
          });
        });
        await assert.rejects(fsReqPromise, err => err === fsErr);
        await waitUntilClosed(fsStream);
        assertListenersRemoved(fsStream, fsListeners);
      } finally {
        fs.rmSync(tmpFile, {force: true});
      }

      // Pre-destroyed Readable without error arg where async _destroy finishes
      // with 'close' only (verifies paired one-shot 'error' listener cleans up)
      // and where async _destroy later emits an error with stream.errored initially unset.
      for (const closeErr of [
        null,
        new Error('async close err without sync errored'),
      ]) {
        const preDestroyed = createAsyncDestroyStream({
          destroyErrOverride: closeErr,
        });
        preDestroyed.stream.destroy();
        assert.strictEqual(preDestroyed.stream.errored, null);
        assert.strictEqual(preDestroyed.stream.closed, false);
        let preDestroyedPromise!: Promise<GaxiosResponse<unknown>>;
        const preDestroyedListeners = captureAddedListeners(
          preDestroyed.stream,
          ['error'],
          () => {
            preDestroyedPromise = transport.makeRequest({
              url: '/upload',
              method: 'POST',
              multipart: multipartParts(preDestroyed.stream),
            });
          },
        );
        await assert.rejects(
          preDestroyedPromise,
          (err: NodeJS.ErrnoException) =>
            err.code === 'ERR_STREAM_PREMATURE_CLOSE',
        );
        await preDestroyed.destroyDone;
        await new Promise(resolve => setImmediate(resolve));
        assert.strictEqual(preDestroyed.stream.closed, true);
        assertListenersRemoved(preDestroyed.stream, preDestroyedListeners);
      }

      // Live HTTP multipart upload where Part 2 has an async _destroy(err, cb)
      // and triggers cleanup before _destroy invokes cb(err) (and also cb(null)).
      for (const liveDestroyErr of [
        new Error('live async _destroy boom'),
        null,
      ]) {
        const liveCap = createCaptureHandler({
          trigger: 'live-async-destroy-1',
        });
        await withServer(liveCap.handler, async endpoint => {
          let destroyedInRead = false;
          const gatePart: AsyncIterable<Buffer> = {
            async *[Symbol.asyncIterator]() {
              yield Buffer.from('live-async-destroy-1');
              await liveCap.triggered;
            },
          };
          const livePart = createAsyncDestroyStream({
            onRead() {
              destroyedInRead = true;
              if (liveDestroyErr) {
                this.destroy(liveDestroyErr);
              } else {
                this.destroy();
              }
            },
          });
          const liveReq = trackedMultipartRequest(
            createLiveTransport(endpoint),
            livePart.stream,
            {
              multipart: [
                {
                  headers: new Headers({'Content-Type': 'application/json'}),
                  content: '{}',
                },
                {
                  headers: new Headers({
                    'Content-Type': 'application/octet-stream',
                  }),
                  content: gatePart as unknown as Readable,
                },
                {
                  headers: new Headers({
                    'Content-Type': 'application/octet-stream',
                  }),
                  content: livePart.stream,
                },
              ],
            },
          );
          await assert.rejects(liveReq.reqPromise, (err: GaxiosError) => {
            assert.ok(err instanceof GaxiosError);
            assert.strictEqual(err.config?.signal?.aborted, true);
            if (liveDestroyErr) {
              assert.strictEqual(err.config?.signal?.reason, liveDestroyErr);
            } else {
              assert.strictEqual(
                (err.config?.signal?.reason as NodeJS.ErrnoException)?.code,
                'ERR_STREAM_PREMATURE_CLOSE',
              );
            }
            return true;
          });
          await livePart.destroyDone;
          await new Promise(resolve => setImmediate(resolve));
          assert.strictEqual(destroyedInRead, true);
          assert.strictEqual(livePart.stream.closed, true);
          assert.strictEqual(liveCap.state.sawEnd, false);
          assertListenersRemoved(livePart.stream, liveReq.addedListeners);
        });
      }
    });

    it('should abort a streaming multipart upload across >64 KiB chunks when the caller AbortSignal aborts mid-upload', async () => {
      const cap = createCaptureHandler({trigger: 16 * 1024});

      await withServer(cap.handler, async endpoint => {
        const media = new PassThrough();
        const controller = new AbortController();
        try {
          const {reqPromise, addedListeners} = trackedMultipartRequest(
            createLiveTransport(endpoint),
            media,
            {signal: controller.signal},
          );

          // Write >64 KiB across chunks to exceed highWaterMark and pause mid-drain.
          for (let i = 0; i < 4; i++) {
            media.write(Buffer.alloc(32 * 1024, 0x61 + i));
          }
          await cap.triggered;

          const abortReason = new Error('caller aborted upload');
          controller.abort(abortReason);

          await assert.rejects(reqPromise, (err: GaxiosError) => {
            assert.ok(err instanceof GaxiosError);
            assert.strictEqual(err.code, 'AbortError');
            assert.notStrictEqual(err.config?.signal, controller.signal);
            assert.strictEqual(err.config?.signal?.aborted, true);
            assert.strictEqual(err.config?.signal?.reason, abortReason);
            assert.ok(err.config?.body instanceof Readable);
            assert.strictEqual(err.config.body.destroyed, true);
            return true;
          });

          assert.strictEqual(cap.state.sawEnd, false);
          assert.strictEqual(media.destroyed, false);
          assertListenersRemoved(media, addedListeners);

          const nextChunk = Buffer.from('after-abort-payload');
          media.end(nextChunk);
          const remaining: Buffer[] = [];
          for await (const chunk of media) {
            remaining.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          assert.ok(
            Buffer.concat(remaining)
              .subarray(-nextChunk.length)
              .equals(nextChunk),
          );
        } finally {
          media.destroy();
        }
      });
    });

    it('should reject immediately and clean up when a streaming multipart upload receives a pre-aborted caller AbortSignal', async () => {
      const cap = createCaptureHandler();

      await withServer(cap.handler, async endpoint => {
        const media = new PassThrough();
        const controller = new AbortController();
        const abortReason = new Error('already aborted');
        controller.abort(abortReason);
        try {
          const {reqPromise, addedListeners} = trackedMultipartRequest(
            createLiveTransport(endpoint),
            media,
            {signal: controller.signal},
          );

          await assert.rejects(reqPromise, (err: GaxiosError) => {
            assert.ok(err instanceof GaxiosError);
            assert.strictEqual(err.code, 'AbortError');
            assert.notStrictEqual(err.config?.signal, controller.signal);
            assert.strictEqual(err.config?.signal?.aborted, true);
            assert.strictEqual(err.config?.signal?.reason, abortReason);
            assert.ok(err.config?.body instanceof Readable);
            assert.strictEqual(err.config.body.destroyed, true);
            return true;
          });

          assert.strictEqual(cap.state.requestCount, 0);
          assertListenersRemoved(media, addedListeners);
        } finally {
          media.destroy();
        }
      });
    });

    it('should stream raw AsyncIterable parts incrementally and invoke iterator.return() on abort and errors', async () => {
      const triggers: Record<string, () => void> = {};
      const waitFor = (marker: string) =>
        new Promise<void>(resolve => {
          triggers[marker] = resolve;
        });
      let streamedMedia = '';

      await withServer(
        (req, res) => {
          const chunks: Buffer[] = [];
          let acc = '';
          req.on('data', (chunk: Buffer) => {
            chunks.push(chunk);
            acc += chunk.toString('utf8');
            for (const marker of Object.keys(triggers)) {
              if (acc.includes(marker)) {
                triggers[marker]();
                delete triggers[marker];
              }
            }
          });
          req.on('end', () => {
            const ctMatch =
              req.headers['content-type']?.match(UUID_BOUNDARY_REGEX);
            if (ctMatch && acc.includes('async-iter-2')) {
              streamedMedia = parseMultipartParts(
                Buffer.concat(chunks),
                ctMatch[1],
              )[1].body.toString('utf8');
            }
            res.writeHead(200, {'Content-Type': 'application/json'});
            res.end(JSON.stringify({ok: true}));
          });
        },
        async endpoint => {
          const liveTransport = createLiveTransport(endpoint);

          // 1. Happy path: raw AsyncIterable streams incrementally.
          const firstSent = waitFor('async-iter-1-');
          const healthyIterable: AsyncIterable<Buffer> = {
            async *[Symbol.asyncIterator]() {
              yield Buffer.from('async-iter-1-');
              await firstSent;
              yield Buffer.from('async-iter-2');
            },
          };
          const resp = await liveTransport.makeRequest({
            url: '/upload',
            method: 'POST',
            responseType: 'json',
            multipart: multipartParts(healthyIterable, '{}', 'text/plain'),
          });
          assert.strictEqual(resp.status, 200);
          assert.strictEqual(streamedMedia, 'async-iter-1-async-iter-2');

          // 2. Mid-upload abort invokes iterator.return() once and tolerates sync throw.
          const abortChunkSent = waitFor('async-abort-1');
          let returnCalls = 0;
          let abortStep = 0;
          const abortIterable: AsyncIterable<Buffer> = {
            [Symbol.asyncIterator]: () => ({
              next: () =>
                ++abortStep === 1
                  ? Promise.resolve({
                      done: false,
                      value: Buffer.from('async-abort-1'),
                    })
                  : new Promise(() => {}),
              return: () => {
                returnCalls++;
                throw new Error('sync return throw');
              },
            }),
          };
          const controller = new AbortController();
          const abortReason = new Error('abort async iterable');
          const abortReq = liveTransport.makeRequest({
            url: '/upload',
            method: 'POST',
            responseType: 'json',
            signal: controller.signal,
            multipart: multipartParts(abortIterable, '{}', 'text/plain'),
          });
          await abortChunkSent;
          controller.abort(abortReason);
          await assert.rejects(abortReq, (err: GaxiosError) => {
            assert.ok(err instanceof GaxiosError);
            assert.strictEqual(err.code, 'AbortError');
            assert.strictEqual(err.config?.signal?.reason, abortReason);
            assert.ok(err.config?.body instanceof Readable);
            assert.strictEqual(err.config.body.destroyed, true);
            return true;
          });
          assert.strictEqual(returnCalls, 1);

          // 3. Mid-upload next() rejection invokes iterator.return() once and aborts with reason.
          const errChunkSent = waitFor('async-err-1');
          const iterErr = new Error('iter next failed');
          let errReturnCalls = 0;
          let errStep = 0;
          const failingIterable: AsyncIterable<Buffer> = {
            [Symbol.asyncIterator]: () => ({
              next: async () => {
                if (++errStep === 1) {
                  return {done: false, value: Buffer.from('async-err-1')};
                }
                await errChunkSent;
                throw iterErr;
              },
              return: () => {
                errReturnCalls++;
                throw new Error('sync return throw on error');
              },
            }),
          };
          await assert.rejects(
            liveTransport.makeRequest({
              url: '/upload',
              method: 'POST',
              responseType: 'json',
              multipart: multipartParts(failingIterable, '{}', 'text/plain'),
            }),
            (err: GaxiosError) => {
              assert.ok(err instanceof GaxiosError);
              assert.strictEqual(err.config?.signal?.aborted, true);
              assert.strictEqual(err.config?.signal?.reason, iterErr);
              return true;
            },
          );
          assert.strictEqual(errReturnCalls, 1);
        },
      );
    });

    it('should stream legacy EventEmitter streams directly and detach listeners on abort even if pause() throws', async () => {
      for (const throwOnPause of [false, true]) {
        const cap = createCaptureHandler({trigger: 'legacy-chunk-1'});

        await withServer(cap.handler, async endpoint => {
          const legacy = new LegacyStream();
          const controller = new AbortController();
          const resumed = legacy.waitForResume();
          const {reqPromise, addedListeners} = trackedMultipartRequest(
            createLiveTransport(endpoint),
            legacy,
            {signal: controller.signal},
          );

          await resumed;
          legacy.emit('data', Buffer.from('legacy-chunk-1'));
          await cap.triggered;

          if (throwOnPause) {
            legacy.onPause = () => {
              throw new Error('pause boom');
            };
          }
          const abortReason = new Error('abort legacy stream');
          controller.abort(abortReason);

          await assert.rejects(reqPromise, (err: GaxiosError) => {
            assert.ok(err instanceof GaxiosError);
            assert.strictEqual(err.code, 'AbortError');
            assert.strictEqual(err.config?.signal?.reason, abortReason);
            assert.ok(err.config?.body instanceof Readable);
            assert.strictEqual(err.config.body.destroyed, true);
            return true;
          });

          assert.strictEqual(cap.state.sawEnd, false);
          assert.strictEqual(legacy.paused, true);
          assertListenersRemoved(legacy, addedListeners);

          // Subsequent error must only reach caller's listener (no detached wrapper crash).
          const laterErr = new Error('later legacy error');
          let observedLaterErr: Error | undefined;
          legacy.once('error', (err: Error) => {
            observedLaterErr = err;
          });
          legacy.emit('error', laterErr);
          assert.strictEqual(observedLaterErr, laterErr);
        });
      }
    });

    it('should stream legacy EventEmitter multi-chunk, empty Buffer.alloc(0), onEnd, mid-stream error/close, queued-chunk error, and sync resume() error', async () => {
      // 1. Multi-chunk + sync Buffer.alloc(0) inside resume() + onEnd.
      const cap = createCaptureHandler({responseBody: {ok: true}});
      await withServer(cap.handler, async endpoint => {
        const legacy = new LegacyStream();
        let resumeCount = 0;
        legacy.onResume = () => {
          resumeCount++;
          if (resumeCount === 1) {
            // Sync empty chunk must NOT pause the stream or hang.
            legacy.emit('data', Buffer.alloc(0));
            assert.strictEqual(legacy.paused, false);
            setImmediate(() => legacy.emit('data', Buffer.from('legacy-1-')));
          } else if (resumeCount === 2) {
            setImmediate(() => legacy.emit('data', Buffer.from('legacy-2')));
          } else if (resumeCount === 3) {
            setImmediate(() => legacy.emit('end'));
          }
        };
        const {reqPromise, addedListeners} = trackedMultipartRequest(
          createLiveTransport(endpoint),
          legacy,
        );
        const resp = await reqPromise;
        assert.strictEqual(resp.status, 200);
        const ctMatch =
          cap.state.headers['content-type']?.match(UUID_BOUNDARY_REGEX);
        assert.ok(ctMatch);
        const parts = parseMultipartParts(
          Buffer.concat(cap.state.chunks),
          ctMatch[1],
        );
        assert.strictEqual(parts[1].body.toString('utf8'), 'legacy-1-legacy-2');
        assertListenersRemoved(legacy, addedListeners);
      });

      // 2. Mid-stream onError and premature onClose inside readLegacyStreamPart.
      // Drain opts.body directly without aborting on opts.signal so only
      // readLegacyStreamPart's own onError/onClose can wake and reject it.
      for (const mode of ['error', 'close'] as const) {
        const legacy = new LegacyStream();
        const firstResume = legacy.waitForResume();
        let capturedSignal: AbortSignal | null | undefined;
        let sawFirstChunk = '';
        let resolveChunkObserved!: () => void;
        const chunkObserved = new Promise<void>(resolve => {
          resolveChunkObserved = resolve;
        });
        (authClientStub.request as sinon.SinonStub).callsFake(
          async (opts: GaxiosOptions) => {
            capturedSignal = opts.signal;
            for await (const chunk of opts.body as unknown as Readable) {
              sawFirstChunk += (chunk as Buffer).toString('utf8');
              if (sawFirstChunk.includes(`legacy-${mode}-1`)) {
                resolveChunkObserved();
              }
            }
            return {status: 200, data: {}, headers: new Headers()};
          },
        );

        const {reqPromise, addedListeners} = trackedMultipartRequest(
          transport,
          legacy,
        );
        await firstResume;
        const secondResume = legacy.waitForResume();
        legacy.emit('data', Buffer.from(`legacy-${mode}-1`));
        await Promise.all([secondResume, chunkObserved]);

        const legacyErr = new Error('legacy mid-stream boom');
        if (mode === 'error') {
          legacy.emit('error', legacyErr);
        } else {
          legacy.emit('close');
        }

        await assert.rejects(reqPromise, (err: unknown) => {
          if (mode === 'error') {
            assert.strictEqual(err, legacyErr);
          } else {
            assert.ok(err instanceof Error);
            assert.strictEqual(
              (err as NodeJS.ErrnoException).code,
              'ERR_STREAM_PREMATURE_CLOSE',
            );
          }
          return true;
        });
        assert.ok(sawFirstChunk.includes(`legacy-${mode}-1`));
        assert.strictEqual(capturedSignal?.aborted, true);
        assertListenersRemoved(legacy, addedListeners);
      }

      // 3. Error mid-queue-drain stops before yielding remaining buffered chunks.
      const queuedErr = new Error('queued legacy boom');
      const queuedLegacy = new LegacyStream();
      const qChunk1 = Buffer.alloc(getDefaultHighWaterMark(false), 0x41);
      let queuedResumed = false;
      queuedLegacy.onResume = () => {
        if (!queuedResumed) {
          queuedResumed = true;
          queuedLegacy.emit('data', qChunk1);
          queuedLegacy.emit('data', Buffer.from('q-chunk-2-must-not-yield'));
        }
      };
      let seenText = '';
      let emittedQueuedErr = false;
      (authClientStub.request as sinon.SinonStub).callsFake(
        async (opts: GaxiosOptions) => {
          const body = opts.body as unknown as Readable;
          for await (const chunk of body) {
            seenText += (chunk as Buffer).toString('utf8');
            if (!emittedQueuedErr && seenText.includes('AAAA')) {
              emittedQueuedErr = true;
              queuedLegacy.emit('error', queuedErr);
            }
          }
          return {status: 200, data: {}, headers: new Headers()};
        },
      );
      const queuedReq = trackedMultipartRequest(transport, queuedLegacy);
      await assert.rejects(queuedReq.reqPromise, err => err === queuedErr);
      assert.strictEqual(seenText.includes('q-chunk-2-must-not-yield'), false);
      assertListenersRemoved(queuedLegacy, queuedReq.addedListeners);

      // 4. Sync stream.errored set inside resume() fails cleanly instead of hanging.
      const syncResumeErr = new Error('sync resume errored');
      const syncErrLegacy = new LegacyStream();
      syncErrLegacy.onResume = () => {
        syncErrLegacy.errored = syncResumeErr;
      };
      (authClientStub.request as sinon.SinonStub).callsFake(
        async (opts: GaxiosOptions) => {
          const body = opts.body as unknown as Readable;
          for await (const chunk of body) {
            assert.ok(chunk);
          }
          return {status: 200, data: {}, headers: new Headers()};
        },
      );
      const syncReq = trackedMultipartRequest(transport, syncErrLegacy);
      await assert.rejects(syncReq.reqPromise, err => err === syncResumeErr);
      await new Promise(resolve => setImmediate(resolve));
      assertListenersRemoved(syncErrLegacy, syncReq.addedListeners);
    });

    it('should detach media listeners and destroy unfinished multipartStream on early HTTP 200 response', async () => {
      const cap = createCaptureHandler({
        trigger: 'early-200-chunk',
        earlyStatus: 200,
        earlyBody: {name: 'early.txt'},
      });

      await withServer(cap.handler, async endpoint => {
        const media = new PassThrough();
        try {
          const {reqPromise, addedListeners} = trackedMultipartRequest<{
            name: string;
          }>(createLiveTransport(endpoint), media);

          media.write(Buffer.from('early-200-chunk'));
          const resp = await reqPromise;

          assert.strictEqual(resp.status, 200);
          assert.strictEqual(resp.data.name, 'early.txt');
          assert.strictEqual(media.destroyed, false);
          assertListenersRemoved(media, addedListeners);

          const nextChunk = Buffer.from('post-early-200');
          media.write(nextChunk);
          assert.deepStrictEqual(media.read(), nextChunk);
        } finally {
          media.destroy();
        }
      });
    });

    it('should clean up multipartStream and part listeners when synchronous request setup throws', async () => {
      const media = new PassThrough();
      try {
        const {reqPromise, addedListeners} = trackedMultipartRequest(
          transport,
          media,
          // Triggers synchronous TypeError inside AbortSignal.any() after
          // multipartStream has been created.
          {signal: {} as unknown as AbortSignal},
        );

        await assert.rejects(reqPromise, TypeError);
        assert.strictEqual(
          (authClientStub.request as sinon.SinonStub).called,
          false,
        );
        assertListenersRemoved(media, addedListeners);
      } finally {
        media.destroy();
      }
    });

    for (const kind of ['PassThrough', 'LegacyStream'] as const) {
      it(`should reject without calling authClient.request if a ${kind} part errors during pre-request awaits`, async () => {
        const {requestStub, delayedTransport} = createDelayedTransport();
        const media =
          kind === 'PassThrough' ? new PassThrough() : new LegacyStream();
        const {reqPromise, addedListeners} = trackedMultipartRequest(
          delayedTransport,
          media,
        );

        if (media instanceof PassThrough) {
          media.destroy(new Error('early stream failure'));
        } else {
          media.emit('error', new Error('early stream failure'));
        }

        await assert.rejects(reqPromise, /early stream failure/);
        assert.strictEqual(requestStub.called, false);
        assertListenersRemoved(media, addedListeners);
      });
    }

    it('should handle pre-request destroyed, ended, and errored-on-close legacy streams without readableEnded', async () => {
      // 1. Pre-destroyed without readableEnded rejects with ERR_STREAM_PREMATURE_CLOSE.
      const preDestroyed = new LegacyStream();
      preDestroyed.destroyed = true;
      await assert.rejects(
        transport.makeRequest({
          url: '/upload',
          method: 'POST',
          multipart: multipartParts(preDestroyed),
        }),
        (err: NodeJS.ErrnoException) =>
          err.code === 'ERR_STREAM_PREMATURE_CLOSE',
      );
      assert.strictEqual(
        (authClientStub.request as sinon.SinonStub).called,
        false,
      );

      // 2. Pre-request 'end' + 'close' without readableEnded completes as an empty part.
      const {requestStub: endStub, delayedTransport: endTransport} =
        createDelayedTransport();
      const drained: Buffer[] = [];
      endStub.callsFake(async (opts: GaxiosOptions) => {
        for await (const chunk of opts.body as unknown as Readable) {
          drained.push(chunk as Buffer);
        }
        return {
          status: 200,
          data: {ok: true},
          headers: new Headers(),
        } as unknown as GaxiosResponse;
      });
      const earlyEndLegacy = new LegacyStream();
      const endReq = trackedMultipartRequest(endTransport, earlyEndLegacy);
      earlyEndLegacy.emit('end');
      earlyEndLegacy.emit('close');
      const endResp = await endReq.reqPromise;
      assert.strictEqual(endResp.status, 200);
      assert.ok(Buffer.concat(drained).toString('utf8').includes('--\r\n'));
      assertListenersRemoved(earlyEndLegacy, endReq.addedListeners);

      // 3. Pre-request 'close' with stream.errored prefers stream.errored over premature close.
      const {requestStub: closeStub, delayedTransport: closeTransport} =
        createDelayedTransport();
      const closeErr = new Error('errored before close');
      const erroredCloseLegacy = new LegacyStream();
      const closeReq = trackedMultipartRequest(
        closeTransport,
        erroredCloseLegacy,
      );
      erroredCloseLegacy.errored = closeErr;
      erroredCloseLegacy.emit('close');
      await assert.rejects(closeReq.reqPromise, err => err === closeErr);
      await new Promise(resolve => setImmediate(resolve));
      assert.strictEqual(closeStub.called, false);
      assertListenersRemoved(erroredCloseLegacy, closeReq.addedListeners);

      // 4. Pre-request 'close' without 'end' and with stream.errored unset falls back to ERR_STREAM_PREMATURE_CLOSE.
      const {requestStub: premStub, delayedTransport: premTransport} =
        createDelayedTransport();
      const prematureCloseLegacy = new LegacyStream();
      const premReq = trackedMultipartRequest(
        premTransport,
        prematureCloseLegacy,
      );
      prematureCloseLegacy.emit('close');
      await assert.rejects(
        premReq.reqPromise,
        (err: NodeJS.ErrnoException) =>
          err.code === 'ERR_STREAM_PREMATURE_CLOSE',
      );
      assert.strictEqual(premStub.called, false);
      assertListenersRemoved(prematureCloseLegacy, premReq.addedListeners);

      // 5. Same-tick stream.destroy(err) before makeRequest does not emit unhandled 'error'
      // on either cached (fast) or delayed transports, and deferred cleanup removes listeners
      // even when the stream already emitted 'error' on an earlier tick.
      const {requestStub: sameTickStub, delayedTransport: sameTickTransport} =
        createDelayedTransport();
      const cachedNoAuthTransport = new StorageTransport({
        apiEndpoint: baseUrl,
        baseUrl,
        customEndpoint: true,
        projectId: 'project-id',
        retryOptions: {
          maxRetries: 3,
          retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
        },
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
        packageJson: {name: 'test-package', version: '1.0.0'},
      });
      const cachedNoAuthSpy = sandbox.spy(
        cachedNoAuthTransport.gaxiosInstance,
        'request',
      );
      for (const [target, stub] of [
        [transport, authClientStub.request as sinon.SinonStub],
        [cachedNoAuthTransport, cachedNoAuthSpy],
        [sameTickTransport, sameTickStub],
      ] as const) {
        const sameTickErr = new Error('same-tick destroy boom');
        const preErroredStream = new PassThrough();
        preErroredStream.destroy(sameTickErr);
        let sameTickPromise!: Promise<GaxiosResponse<unknown>>;
        const sameTickListeners = captureAddedListeners(
          preErroredStream,
          ['error'],
          () => {
            sameTickPromise = target.makeRequest({
              url: '/upload',
              method: 'POST',
              multipart: multipartParts(preErroredStream),
            });
          },
        );
        await assert.rejects(sameTickPromise, err => err === sameTickErr);
        await new Promise(resolve => setImmediate(resolve));
        assert.strictEqual(stub.called, false);
        assertListenersRemoved(preErroredStream, sameTickListeners);
      }

      // Stream destroyed on an earlier tick (so 'error' won't fire again) still cleans up via nextTick.
      const priorTickErr = new Error('prior-tick destroy boom');
      const priorErroredStream = new PassThrough();
      priorErroredStream.once('error', () => {});
      priorErroredStream.destroy(priorTickErr);
      await new Promise(resolve => setImmediate(resolve));
      let priorTickPromise!: Promise<GaxiosResponse<unknown>>;
      const priorTickListeners = captureAddedListeners(
        priorErroredStream,
        ['error'],
        () => {
          priorTickPromise = transport.makeRequest({
            url: '/upload',
            method: 'POST',
            multipart: multipartParts(priorErroredStream),
          });
        },
      );
      await assert.rejects(priorTickPromise, err => err === priorTickErr);
      await new Promise(resolve => setImmediate(resolve));
      assertListenersRemoved(priorErroredStream, priorTickListeners);
    });

    it('should disable gaxios retries on stream bodies while preserving hasPrecondition and setting byte-mode Readable', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      requestStub.resolves({data: {}, headers: new Map()});

      const media = new PassThrough();
      media.end('hello');
      const originalMultipart = multipartParts(media, '{}', 'text/plain');
      const reqOpts: StorageRequestOptions = {
        url: '/upload/storage/v1/b/bucket/o',
        method: 'POST',
        queryParameters: {uploadType: 'multipart', ifGenerationMatch: 0},
        multipart: originalMultipart,
      };

      await transport.makeRequest(reqOpts);

      assert.strictEqual(requestStub.calledOnce, true);
      const calledWith = requestStub.getCall(0).args[0];
      assert.strictEqual(calledWith.multipart, undefined);
      assert.ok(calledWith.body instanceof Readable);
      assert.strictEqual(calledWith.body.readableObjectMode, false);
      assert.strictEqual(
        calledWith.body.readableHighWaterMark,
        getDefaultHighWaterMark(false),
      );
      assert.strictEqual(calledWith.data, calledWith.body);
      assert.strictEqual(calledWith.hasPrecondition, true);
      assert.strictEqual(calledWith.retryConfig.retry, 0);
      assert.strictEqual(calledWith.retryConfig.noResponseRetries, 0);
      assert.strictEqual(
        calledWith.retryConfig.shouldRetry({
          response: {status: 503},
          config: {method: 'POST', url: '/upload', hasPrecondition: true},
        } as unknown as GaxiosError),
        false,
      );
      assert.strictEqual(reqOpts.multipart, originalMultipart);
    });

    it('should redact sensitive headers cleanly on streaming multipart early 403 errors and tolerate non-function forEach/set fields', async () => {
      const cap = createCaptureHandler({
        trigger: 'early-403-chunk',
        earlyStatus: 403,
        earlyBody: {
          forEach: 'not-a-function',
          set: 123,
          client_secret: 'resp-secret',
          error: {code: 403, message: 'Access Denied'},
        },
      });

      await withServer(cap.handler, async endpoint => {
        const media = new PassThrough();
        try {
          const {reqPromise, addedListeners} = trackedMultipartRequest(
            createLiveTransport(endpoint),
            media,
            {url: '/upload-stream?token=secret-query-token'},
          );
          media.write(Buffer.from('early-403-chunk'));

          await assert.rejects(reqPromise, (err: GaxiosError) => {
            assert.strictEqual(err.code, 403);
            assert.strictEqual(err.message, 'Access Denied');
            assert.ok(
              err.config?.headers?.get('authorization')?.includes('REDACTED'),
            );
            assert.ok(
              err.config?.url?.searchParams.get('token')?.includes('REDACTED'),
            );
            return true;
          });
          assertListenersRemoved(media, addedListeners);
        } finally {
          media.destroy();
        }
      });

      // Verify redactField tolerates non-function forEach/set on config.data and response.data.
      await withServer(
        (req, res) => {
          req.resume();
          req.once('end', () => {
            res.writeHead(403, {'Content-Type': 'application/json'});
            res.end(
              JSON.stringify({
                forEach: 'not-a-function',
                set: 123,
                client_secret: 'resp-secret',
                error: {code: 403, message: 'Access Denied'},
              }),
            );
          });
        },
        async endpoint => {
          await assert.rejects(
            createLiveTransport(endpoint).makeRequest({
              url: '/upload-bin',
              method: 'POST',
              body: Buffer.from('x'),
              data: {
                forEach: 'not-a-function',
                set: 123,
                client_secret: 'req-secret',
              },
              maxRetries: 0,
              responseType: 'json',
            }),
            (err: GaxiosError) => {
              assert.strictEqual(err.code, 403);
              assert.strictEqual(err.message, 'Access Denied');
              assert.ok(
                String(
                  (err.config?.data as Record<string, unknown>)?.client_secret,
                ).includes('REDACTED'),
              );
              assert.ok(
                String(
                  (err.response?.data as Record<string, unknown>)
                    ?.client_secret,
                ).includes('REDACTED'),
              );
              return true;
            },
          );
        },
      );
    });

    it('should redact sensitive headers without blocking the event loop on large binary error paths', async () => {
      let bufferResponseSentAt = 0;

      await withServer(
        (req, res) => {
          // Drain body before replying to avoid TCP RST (ECONNRESET) on Windows.
          req.resume();
          req.once('end', () => {
            bufferResponseSentAt = Date.now();
            res.writeHead(403, {'Content-Type': 'application/json'});
            res.end(
              JSON.stringify({error: {code: 403, message: 'Access Denied'}}),
            );
          });
        },
        async endpoint => {
          const largeBuf = Buffer.alloc(64 * 1024 * 1024);
          await assert.rejects(
            createLiveTransport(endpoint).makeRequest({
              url: '/upload-buffer?token=secret-buf-token',
              method: 'POST',
              body: largeBuf,
              maxRetries: 0,
              responseType: 'json',
            }),
            (err: GaxiosError) => {
              assert.strictEqual(err.code, 403);
              assert.ok(
                err.config?.headers?.get('authorization')?.includes('REDACTED'),
              );
              assert.ok(
                err.config?.url?.searchParams
                  .get('token')
                  ?.includes('REDACTED'),
              );
              return true;
            },
          );
          assert.ok(bufferResponseSentAt > 0);
          const elapsedMs = Date.now() - bufferResponseSentAt;
          assert.ok(
            elapsedMs < 1500,
            `Expected O(1) error redaction without event-loop stall, took ${elapsedMs}ms`,
          );
        },
      );
    });
  });

  describe('buildGaxiosRetryConfig', () => {
    it('should enforce maxRetries and noResponseRetries caps in shouldRetry', () => {
      const before = Date.now();
      const retryConfig = buildGaxiosRetryConfig({
        maxRetries: 2,
        maxRetryDelay: 64,
        totalTimeout: 600,
        retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
      });
      const after = Date.now();

      assert.strictEqual(retryConfig.retry, 2);
      assert.strictEqual(retryConfig.noResponseRetries, 2);
      assert.strictEqual(retryConfig.maxRetryDelay, 64_000);
      assert.strictEqual(retryConfig.totalTimeout, 600_000);
      assert.strictEqual(typeof retryConfig.timeOfFirstRequest, 'number');
      assert.ok(
        retryConfig.timeOfFirstRequest! >= before &&
          retryConfig.timeOfFirstRequest! <= after,
      );

      const mkHttpErr = (attempt: number) =>
        ({
          response: {status: 503},
          config: {
            method: 'GET',
            url: 'https://storage.googleapis.com/test',
            retryConfig: {
              retry: 2,
              noResponseRetries: 1,
              currentRetryAttempt: attempt,
              timeOfFirstRequest: Date.now(),
            },
          },
        }) as unknown as GaxiosError;

      assert.strictEqual(retryConfig.shouldRetry!(mkHttpErr(0)), true);
      assert.strictEqual(retryConfig.shouldRetry!(mkHttpErr(1)), true);
      assert.strictEqual(retryConfig.shouldRetry!(mkHttpErr(2)), false);

      const netRetryConfig = buildGaxiosRetryConfig({
        maxRetries: 2,
        maxRetryDelay: 64,
        totalTimeout: 600,
        retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
      });
      const mkNetErr = (attempt: number) =>
        ({
          code: 'ECONNREFUSED',
          config: {
            method: 'GET',
            url: 'https://storage.googleapis.com/test',
            retryConfig: {
              retry: 5,
              noResponseRetries: 1,
              currentRetryAttempt: attempt,
              timeOfFirstRequest: Date.now(),
            },
          },
        }) as unknown as GaxiosError;

      assert.strictEqual(netRetryConfig.shouldRetry!(mkNetErr(0)), true);
      assert.strictEqual(netRetryConfig.shouldRetry!(mkNetErr(1)), false);
    });

    it('should stop retrying once totalTimeout has elapsed or is zero', () => {
      const retryConfig = buildGaxiosRetryConfig({
        maxRetries: 5,
        totalTimeout: 10,
        retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
      });

      const expiredErr = {
        response: {status: 503},
        config: {
          method: 'GET',
          url: 'https://storage.googleapis.com/test',
          retryConfig: {
            retry: 5,
            currentRetryAttempt: 0,
            timeOfFirstRequest: Date.now() - 10_001,
          },
        },
      } as unknown as GaxiosError;

      assert.strictEqual(retryConfig.shouldRetry!(expiredErr), false);

      const zeroTimeoutConfig = buildGaxiosRetryConfig({
        maxRetries: 5,
        totalTimeout: 0,
        retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
      });
      assert.strictEqual(
        zeroTimeoutConfig.shouldRetry!({
          response: {status: 503},
          config: {
            method: 'GET',
            url: 'https://storage.googleapis.com/test',
            retryConfig: {
              retry: 5,
              currentRetryAttempt: 0,
              timeOfFirstRequest: Date.now(),
            },
          },
        } as unknown as GaxiosError),
        false,
      );
    });

    it('should not retry user-initiated aborts, autoRetry: false, RetryNever, or maxRetries: 0', () => {
      const retryConfig = buildGaxiosRetryConfig({
        maxRetries: 3,
        retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
      });

      // User abort via config.signal.aborted only (no code: 'AbortError')
      const controller = new AbortController();
      controller.abort();
      const signalAbortOnlyErr = {
        message: 'The operation was aborted',
        config: {
          method: 'GET',
          url: 'https://storage.googleapis.com/test',
          signal: controller.signal,
          retryConfig: {retry: 3, currentRetryAttempt: 0},
        },
      } as unknown as GaxiosError;
      assert.strictEqual(retryConfig.shouldRetry!(signalAbortOnlyErr), false);

      // User abort via code: 'AbortError' only (no config.signal)
      const codeAbortOnlyErr = {
        code: 'AbortError',
        message: 'The operation was aborted',
        config: {
          method: 'GET',
          url: 'https://storage.googleapis.com/test',
          retryConfig: {retry: 3, currentRetryAttempt: 0},
        },
      } as unknown as GaxiosError;
      assert.strictEqual(retryConfig.shouldRetry!(codeAbortOnlyErr), false);

      // Timeout via code: 'TimeoutError' only (signal.aborted true, no TimeoutError reason)
      const codeTimeoutOnlyErr = {
        code: 'TimeoutError',
        message: 'The operation was aborted due to timeout',
        config: {
          method: 'GET',
          url: 'https://storage.googleapis.com/test',
          signal: {aborted: true},
          retryConfig: {retry: 3, currentRetryAttempt: 0},
        },
      } as unknown as GaxiosError;
      assert.strictEqual(retryConfig.shouldRetry!(codeTimeoutOnlyErr), true);

      // Timeout via signal.reason.name === 'TimeoutError' only (code is 'AbortError')
      const signalReasonTimeoutOnlyErr = {
        code: 'AbortError',
        message: 'The operation was aborted due to timeout',
        config: {
          method: 'GET',
          url: 'https://storage.googleapis.com/test',
          signal: {aborted: true, reason: {name: 'TimeoutError'}},
          retryConfig: {retry: 3, currentRetryAttempt: 0},
        },
      } as unknown as GaxiosError;
      assert.strictEqual(
        retryConfig.shouldRetry!(signalReasonTimeoutOnlyErr),
        true,
      );

      const err503 = {
        response: {status: 503},
        config: {method: 'GET', url: 'https://storage.googleapis.com/test'},
      } as unknown as GaxiosError;

      assert.strictEqual(
        buildGaxiosRetryConfig({autoRetry: false}).shouldRetry!(err503),
        false,
      );
      assert.strictEqual(
        buildGaxiosRetryConfig({
          idempotencyStrategy: IdempotencyStrategy.RetryNever,
        }).shouldRetry!(err503),
        false,
      );
      assert.strictEqual(
        buildGaxiosRetryConfig({maxRetries: 0}).shouldRetry!(err503),
        false,
      );
    });

    it('should still cap retries and enforce totalTimeout via closure fallback when errors lack config.retryConfig', () => {
      const retryConfig = buildGaxiosRetryConfig({
        maxRetries: 2,
        retryableErrorFn: () => true,
      });

      const bareErr = {
        response: {status: 503},
      } as unknown as GaxiosError;

      assert.strictEqual(retryConfig.shouldRetry!(bareErr), true);
      assert.strictEqual(retryConfig.shouldRetry!(bareErr), true);
      assert.strictEqual(retryConfig.shouldRetry!(bareErr), false);

      const clock = sandbox.useFakeTimers({now: 1_000_000});
      const timedConfig = buildGaxiosRetryConfig({
        maxRetries: 5,
        totalTimeout: 10,
        retryableErrorFn: () => true,
      });
      assert.strictEqual(timedConfig.timeOfFirstRequest, 1_000_000);
      assert.strictEqual(timedConfig.shouldRetry!(bareErr), true);
      clock.tick(5_000);
      assert.strictEqual(timedConfig.shouldRetry!(bareErr), true);
      clock.tick(5_001);
      assert.strictEqual(timedConfig.shouldRetry!(bareErr), false);

      // Bare error on attempt 0 after totalTimeout has already elapsed must not retry
      const preExpiredConfig = buildGaxiosRetryConfig({
        maxRetries: 5,
        totalTimeout: 10,
        retryableErrorFn: () => true,
      });
      clock.tick(10_001);
      assert.strictEqual(preExpiredConfig.shouldRetry!(bareErr), false);
    });

    it('should configure immediate retryBackoff when maxRetryDelay is 0', async () => {
      const zeroDelayConfig = buildGaxiosRetryConfig({
        maxRetries: 3,
        maxRetryDelay: 0,
      });
      assert.strictEqual(zeroDelayConfig.maxRetryDelay, 0);
      assert.strictEqual(typeof zeroDelayConfig.retryBackoff, 'function');
      await zeroDelayConfig.retryBackoff!({} as GaxiosError, 1000);

      const nonZeroDelayConfig = buildGaxiosRetryConfig({
        maxRetries: 3,
        maxRetryDelay: 5,
      });
      assert.strictEqual(nonZeroDelayConfig.maxRetryDelay, 5_000);
      assert.strictEqual(nonZeroDelayConfig.retryBackoff, undefined);
    });
  });

  describe('buildAsyncRetryOptions', () => {
    it('should clamp minTimeout when maxRetryDelay is 0 and disable retries when totalTimeout <= 0', () => {
      assert.deepStrictEqual(
        buildAsyncRetryOptions({
          autoRetry: true,
          maxRetries: 3,
          retryDelayMultiplier: 2,
          maxRetryDelay: 0,
          totalTimeout: 600,
        }),
        {
          retries: 3,
          factor: 2,
          minTimeout: 0,
          maxTimeout: 0,
          maxRetryTime: 600_000,
        },
      );

      assert.deepStrictEqual(
        buildAsyncRetryOptions({
          autoRetry: true,
          maxRetries: 3,
          retryDelayMultiplier: 2,
          maxRetryDelay: 64,
          totalTimeout: 0,
        }),
        {
          retries: 0,
          factor: 2,
          minTimeout: 1000,
          maxTimeout: 64_000,
        },
      );

      assert.deepStrictEqual(
        buildAsyncRetryOptions({
          autoRetry: false,
          maxRetries: 3,
        }),
        {retries: 0},
      );

      assert.deepStrictEqual(
        buildAsyncRetryOptions({
          autoRetry: true,
          maxRetries: 3,
          idempotencyStrategy: IdempotencyStrategy.RetryNever,
        }),
        {retries: 0},
      );

      assert.deepStrictEqual(buildAsyncRetryOptions({}), {retries: 3});

      assert.deepStrictEqual(
        buildAsyncRetryOptions(
          {
            autoRetry: true,
            maxRetries: 3,
            totalTimeout: 600,
          },
          0,
        ),
        {
          retries: 0,
          maxRetryTime: 600_000,
        },
      );
    });
  });

  describe('end-to-end bounded retry behavior (loopback HTTP)', () => {
    let server: http.Server;
    let endpoint: string;
    let hits: number;
    let statusCode: number;
    let allowPostSuccess: boolean;
    let responseDelayMs: number;

    function createAuthClient() {
      const auth = new JWT({email: 'test@example.com', key: 'fake'});
      auth.credentials = {
        access_token: 'fake-token',
        expiry_date: Date.now() + 3600_000,
      };
      return auth;
    }

    beforeEach(async () => {
      nock.enableNetConnect('127.0.0.1');
      hits = 0;
      statusCode = 503;
      allowPostSuccess = false;
      responseDelayMs = 0;
      server = http.createServer((req, res) => {
        hits++;
        const sendResponse = () => {
          if (allowPostSuccess && req.method === 'POST') {
            res.writeHead(200, {'content-type': 'application/json'});
            res.end(JSON.stringify({name: 'o', bucket: 'b', generation: '1'}));
            return;
          }
          res.writeHead(statusCode, {'content-type': 'application/json'});
          res.end(
            JSON.stringify({
              error: {code: statusCode, message: 'service down'},
            }),
          );
        };
        const finish = () => {
          if (responseDelayMs > 0) {
            setTimeout(sendResponse, responseDelayMs);
          } else {
            sendResponse();
          }
        };
        // Drain streaming chunked request bodies before replying so keep-alive
        // sockets do not observe trailing body bytes on Bun or RST on Windows.
        req.resume();
        if (req.complete) {
          finish();
        } else {
          req.once('end', finish);
        }
      });
      await new Promise<void>(resolve =>
        server.listen(0, '127.0.0.1', resolve),
      );
      const addr = server.address() as AddressInfo;
      endpoint = `http://127.0.0.1:${addr.port}`;
    });

    afterEach(async () => {
      await new Promise<void>(resolve => server.close(() => resolve()));
      nock.disableNetConnect();
    });

    it('should stop after maxRetries+1 attempts with no TimeoutNegativeWarning and single-layer retry checks', async () => {
      const warnings: string[] = [];
      const onWarning = (w: Error) => warnings.push(`${w.name}: ${w.message}`);
      process.on('warning', onWarning);

      const seenAttempts: number[] = [];
      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {
          maxRetries: 2,
          retryableErrorFn: err => {
            seenAttempts.push(
              err?.config?.retryConfig?.currentRetryAttempt ?? -1,
            );
            return RETRYABLE_ERR_FN_DEFAULT(err);
          },
        },
      });

      try {
        await assert.rejects(
          storage.bucket('b').file('o').getMetadata(),
          (err: {code?: number}) => {
            assert.strictEqual(err.code, 503);
            return true;
          },
        );
        // 1 initial attempt + 2 retries = 3 requests
        assert.strictEqual(hits, 3);
        // Inner adapter must not re-run retries; retryableErrorFn only runs while attempt < maxRetries
        assert.deepStrictEqual(seenAttempts, [0, 1]);
        assert.deepStrictEqual(
          warnings.filter(w => w.includes('TimeoutNegativeWarning')),
          [],
        );
      } finally {
        process.removeListener('warning', onWarning);
      }
    });

    it('should stop retrying when totalTimeout (in seconds) expires before maxRetries', async () => {
      const warnings: string[] = [];
      const onWarning = (w: Error) => warnings.push(`${w.name}: ${w.message}`);
      process.on('warning', onWarning);

      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {
          maxRetries: 10,
          totalTimeout: 0.25,
          maxRetryDelay: 64,
        },
      });

      try {
        const t0 = Date.now();
        await assert.rejects(
          storage.bucket('b').file('o').getMetadata(),
          (err: {code?: number}) => {
            assert.strictEqual(err.code, 503);
            return true;
          },
        );
        const elapsed = Date.now() - t0;
        assert.ok(hits >= 2 && hits < 10, `Expected bounded hits, got ${hits}`);
        assert.ok(
          elapsed < 2000,
          `Expected quick timeout stop, took ${elapsed}ms`,
        );
        assert.deepStrictEqual(
          warnings.filter(w => w.includes('TimeoutNegativeWarning')),
          [],
        );
      } finally {
        process.removeListener('warning', onWarning);
      }
    });

    it('should bound retries on 429 for idempotent simple uploads and honor maxRetries: 0', async () => {
      statusCode = 429;
      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {maxRetries: 0},
      });

      await assert.rejects(
        storage
          .bucket('b')
          .file('o')
          .save(Buffer.from('hello'), {
            resumable: false,
            validation: false,
            preconditionOpts: {ifGenerationMatch: 0},
          }),
        (err: {code?: number}) => {
          assert.strictEqual(err.code, 429);
          return true;
        },
      );
      assert.strictEqual(hits, 1);
    });

    it('should bound retries on File#isPublic and respect autoRetry: false', async () => {
      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {maxRetries: 1},
      });

      await assert.rejects(storage.bucket('b').file('o').isPublic());
      assert.strictEqual(hits, 2);

      hits = 0;
      storage.retryOptions.autoRetry = false;
      await assert.rejects(storage.bucket('b').file('o').isPublic());
      assert.strictEqual(hits, 1);
    });

    it('should restore autoRetry after save({resumable: false}) and bound subsequent exists() retries', async () => {
      allowPostSuccess = true;
      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {maxRetries: 1},
      });

      await storage
        .bucket('b')
        .file('o')
        .save('hello', {resumable: false, validation: false});
      assert.strictEqual(storage.retryOptions.autoRetry, true);

      hits = 0;
      await assert.rejects(
        storage.bucket('b').file('o').exists(),
        (err: {code?: number}) => {
          assert.strictEqual(err.code, 503);
          return true;
        },
      );
      assert.strictEqual(hits, 2);
    });

    it('should honor maxRetryDelay: 0 without falling back to uncapped Gaxios backoff', async () => {
      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {
          maxRetries: 3,
          maxRetryDelay: 0,
          retryDelayMultiplier: 2,
        },
      });

      const t0 = Date.now();
      await assert.rejects(
        storage.bucket('b').file('o').getMetadata(),
        (err: {code?: number}) => {
          assert.strictEqual(err.code, 503);
          return true;
        },
      );
      const elapsed = Date.now() - t0;
      // 1 initial attempt + 3 retries = 4 requests
      assert.strictEqual(hits, 4);
      // Without immediate retryBackoff, Gaxios treats maxRetryDelay: 0 as
      // falsy -> Number.MAX_SAFE_INTEGER and sleeps 100 + 500 + 1500 = 2100ms.
      assert.ok(
        elapsed < 500,
        `Expected 0ms retry cap to complete quickly, took ${elapsed}ms`,
      );
    });

    it('should not double-retry File#save({resumable: false}) with preconditions on 503', async () => {
      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {
          maxRetries: 2,
          maxRetryDelay: 0,
          retryDelayMultiplier: 1,
        },
      });

      await assert.rejects(
        storage
          .bucket('b')
          .file('o')
          .save(Buffer.from('hello'), {
            resumable: false,
            validation: false,
            preconditionOpts: {ifGenerationMatch: 0},
          }),
        (err: {code?: number}) => {
          assert.strictEqual(err.code, 503);
          return true;
        },
      );
      // Exactly maxRetries + 1 = 3 requests (not (maxRetries + 1)^2 = 9)
      assert.strictEqual(hits, 3);
    });

    it('should not double-retry Bucket#upload({resumable: false}) with preconditions on 503', async () => {
      const tmpFile = path.join(
        os.tmpdir(),
        `gcs-retry-test-${process.pid}-${Date.now()}.txt`,
      );
      fs.writeFileSync(tmpFile, 'hello');

      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {
          maxRetries: 2,
          maxRetryDelay: 0,
          retryDelayMultiplier: 1,
        },
      });

      try {
        await assert.rejects(
          storage.bucket('b').upload(tmpFile, {
            destination: 'o',
            resumable: false,
            validation: false,
            preconditionOpts: {ifGenerationMatch: 0},
          }),
          (err: {code?: number}) => {
            assert.strictEqual(err.code, 503);
            return true;
          },
        );
        // Exactly maxRetries + 1 = 3 requests (not (maxRetries + 1)^2 = 9)
        assert.strictEqual(hits, 3);
      } finally {
        fs.rmSync(tmpFile, {force: true});
      }
    });

    it('should send only 1 HTTP request for unguarded simple uploads under explicit RetryConditional and RetryNever on 503', async () => {
      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {
          maxRetries: 2,
          maxRetryDelay: 0,
          idempotencyStrategy: IdempotencyStrategy.RetryConditional,
        },
      });

      // Unguarded File#save({resumable: false}) under RetryConditional
      await assert.rejects(
        storage
          .bucket('b')
          .file('o')
          .save(Buffer.from('hello'), {resumable: false, validation: false}),
        (err: {code?: number}) => {
          assert.strictEqual(err.code, 503);
          return true;
        },
      );
      assert.strictEqual(hits, 1);

      // Direct unguarded File#createWriteStream({resumable: false}) under RetryConditional
      hits = 0;
      await assert.rejects(
        new Promise<void>((resolve, reject) => {
          const ws = storage
            .bucket('b')
            .file('o')
            .createWriteStream({resumable: false, validation: false});
          ws.on('error', reject);
          ws.on('finish', resolve);
          ws.end(Buffer.from('hello'));
        }),
        (err: {code?: number}) => {
          assert.strictEqual(err.code, 503);
          return true;
        },
      );
      assert.strictEqual(hits, 1);

      // Guarded simple upload under IdempotencyStrategy.RetryNever
      const neverStorage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {
          maxRetries: 2,
          maxRetryDelay: 0,
          idempotencyStrategy: IdempotencyStrategy.RetryNever,
        },
      });

      hits = 0;
      await assert.rejects(
        neverStorage
          .bucket('b')
          .file('o')
          .save(Buffer.from('hello'), {
            resumable: false,
            validation: false,
            preconditionOpts: {ifGenerationMatch: 0},
          }),
        (err: {code?: number}) => {
          assert.strictEqual(err.code, 503);
          return true;
        },
      );
      assert.strictEqual(hits, 1);

      hits = 0;
      await assert.rejects(
        new Promise<void>((resolve, reject) => {
          const ws = neverStorage
            .bucket('b')
            .file('o')
            .createWriteStream({
              resumable: false,
              validation: false,
              preconditionOpts: {ifGenerationMatch: 0},
            });
          ws.on('error', reject);
          ws.on('finish', resolve);
          ws.end(Buffer.from('hello'));
        }),
        (err: {code?: number}) => {
          assert.strictEqual(err.code, 503);
          return true;
        },
      );
      assert.strictEqual(hits, 1);
    });

    it('should bound retries on refused connections (no response)', async () => {
      // Grab an unused ephemeral port and immediately close it so connections are refused
      const closedServer = http.createServer();
      await new Promise<void>(resolve =>
        closedServer.listen(0, '127.0.0.1', resolve),
      );
      const {port} = closedServer.address() as AddressInfo;
      await new Promise<void>(resolve => closedServer.close(() => resolve()));

      let retryableErrorFnCalls = 0;
      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: `http://127.0.0.1:${port}`,
        useAuthWithCustomEndpoint: true,
        retryOptions: {
          maxRetries: 1,
          retryableErrorFn: err => {
            retryableErrorFnCalls++;
            return RETRYABLE_ERR_FN_DEFAULT(err);
          },
        },
      });

      const requestSpy = sandbox.spy(
        storage.storageTransport.gaxiosInstance,
        'request',
      );

      await assert.rejects(storage.bucket('b').file('o').getMetadata());
      // 1 initial attempt + 1 retry = 2 transport attempts; retryableErrorFn
      // is invoked once on the initial failure and short-circuited at the cap.
      assert.strictEqual(requestSpy.callCount, 2);
      assert.strictEqual(retryableErrorFnCalls, 1);
    });

    it('should perform bounded retries via inner Gaxios when custom authClient invokes adapter directly without defaultAdapter', async () => {
      const customAuth = createAuthClient();
      customAuth.request = (async (opts: unknown) => {
        const options = opts as {adapter?: (o: unknown) => Promise<unknown>};
        return options.adapter!(opts);
      }) as typeof customAuth.request;

      const storage = new Storage({
        projectId: 'p',
        authClient: customAuth,
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {maxRetries: 2},
      });

      await assert.rejects(
        storage.bucket('b').file('o').getMetadata(),
        (err: {code?: number}) => {
          assert.strictEqual(err.code, 503);
          return true;
        },
      );
      assert.strictEqual(hits, 3);
    });

    it('should restore err.config.params in retryableErrorFn when query params were serialized onto url', async () => {
      const seenParams: Array<Record<string, unknown> | undefined> = [];
      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {
          maxRetries: 1,
          maxRetryDelay: 0,
          retryableErrorFn: err => {
            seenParams.push(
              err?.config?.params as Record<string, unknown> | undefined,
            );
            return RETRYABLE_ERR_FN_DEFAULT(err);
          },
        },
      });

      await assert.rejects(
        storage.bucket('b').file('o').getMetadata({userProject: 'my-proj'}),
        (err: {code?: number}) => {
          assert.strictEqual(err.code, 503);
          return true;
        },
      );
      assert.strictEqual(hits, 2);
      assert.deepStrictEqual(seenParams, [{userProject: 'my-proj'}]);
    });

    it('should not replay single-use Readable File#save({resumable: false}) across transport retries', async () => {
      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {
          maxRetries: 2,
          maxRetryDelay: 0,
        },
      });

      await assert.rejects(
        storage
          .bucket('b')
          .file('o')
          .save(Readable.from([Buffer.from('hello')]), {
            resumable: false,
            validation: false,
            preconditionOpts: {ifGenerationMatch: 0},
          }),
        (err: {code?: number}) => {
          assert.strictEqual(err.code, 503);
          return true;
        },
      );
      // Streaming multipart uploads do not buffer single-use Readable streams
      // in memory, so transport retries are disabled for stream bodies
      // (callers needing retries pass a PipelineSourceFunction).
      assert.strictEqual(hits, 1);
    });

    it('should perform 0 retries for File#save and Bucket#upload when totalTimeout is 0', async () => {
      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {
          maxRetries: 3,
          maxRetryDelay: 0,
          totalTimeout: 0,
        },
      });

      await assert.rejects(
        storage
          .bucket('b')
          .file('o')
          .save(Buffer.from('hello'), {
            resumable: false,
            validation: false,
            preconditionOpts: {ifGenerationMatch: 0},
          }),
        (err: {code?: number}) => {
          assert.strictEqual(err.code, 503);
          return true;
        },
      );
      assert.strictEqual(hits, 1);

      const tmpFile = path.join(
        os.tmpdir(),
        `gcs-zero-timeout-test-${process.pid}-${Date.now()}.txt`,
      );
      fs.writeFileSync(tmpFile, 'hello');
      hits = 0;
      try {
        await assert.rejects(
          storage.bucket('b').upload(tmpFile, {
            destination: 'o',
            resumable: false,
            validation: false,
            preconditionOpts: {ifGenerationMatch: 0},
          }),
          (err: {code?: number}) => {
            assert.strictEqual(err.code, 503);
            return true;
          },
        );
        assert.strictEqual(hits, 1);
      } finally {
        fs.rmSync(tmpFile, {force: true});
      }
    });

    it('should observe shared retryOptions updates without racing across concurrent unguarded mutations', async () => {
      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {
          maxRetries: 2,
          maxRetryDelay: 0,
          idempotencyStrategy: IdempotencyStrategy.RetryConditional,
        },
      });

      // Start unguarded delete, setMetadata, copy, and moveFileAtomic BEFORE
      // getMetadata() so any shared autoRetry mutation would disable retries on
      // the trailing getMetadata() call.
      const results = await Promise.allSettled([
        storage.bucket('b').file('o').delete(),
        storage.bucket('b').file('o').setMetadata({contentType: 'text/plain'}),
        storage.bucket('b').file('o').copy('dest'),
        storage.bucket('b').file('o').moveFileAtomic('dest'),
        storage.bucket('b').setMetadata({labels: {a: 'b'}}),
        storage.bucket('b').file('o').getMetadata(),
      ]);
      assert.strictEqual(
        results.every(r => r.status === 'rejected'),
        true,
      );
      assert.strictEqual(storage.retryOptions.autoRetry, true);
      // 1 each for the 5 unguarded ops + 3 attempts for getMetadata = 8
      assert.strictEqual(hits, 8);

      // Verify retryConfig is snapshotted synchronously before await assertUniverseDomain:
      // flip autoRetry to false inside getClient() before assertUniverseDomain resolves.
      hits = 0;
      const authClient = storage.storageTransport.authClient;
      const origGetClient = authClient.getClient.bind(authClient);
      let flippedDuringAwait = false;
      sandbox.stub(authClient, 'getClient').callsFake(async () => {
        if (!flippedDuringAwait) {
          flippedDuringAwait = true;
          storage.retryOptions.autoRetry = false;
        }
        return origGetClient();
      });
      await assert.rejects(storage.bucket('b').file('o').getMetadata());
      assert.strictEqual(flippedDuringAwait, true);
      assert.strictEqual(storage.retryOptions.autoRetry, false);
      assert.strictEqual(hits, 3);

      // Subsequent request observes the updated storage.retryOptions.autoRetry = false
      hits = 0;
      await assert.rejects(storage.bucket('b').file('o').getMetadata());
      assert.strictEqual(hits, 1);
    });

    it('should retry precondition-guarded copy, moveFileAtomic, delete, File#setMetadata, and Bucket#setMetadata', async () => {
      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {
          maxRetries: 1,
          maxRetryDelay: 0,
        },
      });

      const ops = [
        () =>
          storage
            .bucket('b')
            .file('o')
            .copy('dest', {preconditionOpts: {ifGenerationMatch: 0}}),
        () =>
          storage
            .bucket('b')
            .file('o')
            .moveFileAtomic('dest', {preconditionOpts: {ifGenerationMatch: 0}}),
        () => storage.bucket('b').file('o').delete({ifGenerationMatch: 0}),
        () =>
          storage
            .bucket('b')
            .file('o')
            .setMetadata(
              {contentType: 'text/plain'},
              {ifMetagenerationMatch: 0},
            ),
        () =>
          storage
            .bucket('b')
            .setMetadata({labels: {a: 'b'}}, {ifMetagenerationMatch: 0}),
      ];

      for (const op of ops) {
        hits = 0;
        await assert.rejects(op(), (err: {code?: number}) => {
          assert.strictEqual(err.code, 503);
          return true;
        });
        assert.strictEqual(hits, 2);
      }
    });

    it('should not double-retry function-sourced File#save({resumable: false}) or default resumable File#save and Bucket#upload on 503', async () => {
      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {
          maxRetries: 2,
          maxRetryDelay: 0,
          retryDelayMultiplier: 1,
        },
      });

      // PipelineSourceFunction with resumable: false -> exactly maxRetries + 1 = 3
      await assert.rejects(
        storage
          .bucket('b')
          .file('o')
          .save(() => Readable.from([Buffer.from('hello')]), {
            resumable: false,
            validation: false,
            preconditionOpts: {ifGenerationMatch: 0},
          }),
        (err: {code?: number}) => {
          assert.strictEqual(err.code, 503);
          return true;
        },
      );
      assert.strictEqual(hits, 3);

      // Default resumable File#save -> Upload owns retries, exactly maxRetries + 1 = 3
      hits = 0;
      await assert.rejects(
        storage
          .bucket('b')
          .file('o')
          .save(Buffer.from('hello'), {
            validation: false,
            preconditionOpts: {ifGenerationMatch: 0},
          }),
      );
      assert.strictEqual(hits, 3);

      // Default resumable Bucket#upload -> Upload owns retries, exactly maxRetries + 1 = 3
      const tmpFile = path.join(
        os.tmpdir(),
        `gcs-resumable-retry-test-${process.pid}-${Date.now()}.txt`,
      );
      fs.writeFileSync(tmpFile, 'hello');
      hits = 0;
      try {
        await assert.rejects(
          storage.bucket('b').upload(tmpFile, {
            destination: 'o',
            validation: false,
            preconditionOpts: {ifGenerationMatch: 0},
          }),
        );
        assert.strictEqual(hits, 3);
      } finally {
        fs.rmSync(tmpFile, {force: true});
      }
    });

    it('should not retry when the initial request already exceeds totalTimeout', async () => {
      responseDelayMs = 150;
      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {
          maxRetries: 3,
          maxRetryDelay: 0,
          totalTimeout: 0.1,
        },
      });

      await assert.rejects(
        storage.bucket('b').file('o').getMetadata(),
        (err: {code?: number}) => {
          assert.strictEqual(err.code, 503);
          return true;
        },
      );
      assert.strictEqual(hits, 1);
    });

    it('should refresh timeOfFirstRequest after pre-dispatch awaits before dispatching the request', async () => {
      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {
          maxRetries: 2,
          maxRetryDelay: 0,
          totalTimeout: 0.2,
        },
      });

      const authClient = storage.storageTransport.authClient;
      const origGetClient = authClient.getClient.bind(authClient);
      let delayedPreDispatch = false;
      sandbox.stub(authClient, 'getClient').callsFake(async () => {
        if (!delayedPreDispatch) {
          delayedPreDispatch = true;
          await new Promise(resolve => setTimeout(resolve, 250));
        }
        return origGetClient();
      });

      await assert.rejects(
        storage.bucket('b').file('o').getMetadata(),
        (err: {code?: number}) => {
          assert.strictEqual(err.code, 503);
          return true;
        },
      );
      assert.strictEqual(delayedPreDispatch, true);
      // Pre-dispatch delay past totalTimeout must not prevent retries once dispatched
      assert.strictEqual(hits, 3);
    });

    it('should bound retries on File#createReadStream and emit error once after retry limit is reached', async () => {
      const warnings: string[] = [];
      const onWarning = (w: Error) => warnings.push(`${w.name}: ${w.message}`);
      process.on('warning', onWarning);

      const readUntilError = (storage: Storage) =>
        new Promise<{errors: Array<{code?: number}>}>((resolve, reject) => {
          const errors: Array<{code?: number}> = [];
          const stream = storage.bucket('b').file('o').createReadStream();
          stream.on('error', (err: {code?: number}) => {
            errors.push(err);
            // Allow any microtask (.catch -> destroy) to settle so duplicate
            // error emissions would be caught.
            setImmediate(() => resolve({errors}));
          });
          stream.on('end', () =>
            reject(new Error('Expected createReadStream to emit error')),
          );
          stream.resume();
        });

      const storage = new Storage({
        projectId: 'p',
        authClient: createAuthClient(),
        apiEndpoint: endpoint,
        useAuthWithCustomEndpoint: true,
        retryOptions: {maxRetries: 2},
      });

      try {
        const {errors} = await readUntilError(storage);
        assert.strictEqual(errors.length, 1);
        assert.strictEqual(errors[0].code, 503);
        assert.strictEqual(hits, 3);
        assert.deepStrictEqual(
          warnings.filter(w => w.includes('TimeoutNegativeWarning')),
          [],
        );

        hits = 0;
        storage.retryOptions.autoRetry = false;
        const {errors: noRetryErrors} = await readUntilError(storage);
        assert.strictEqual(noRetryErrors.length, 1);
        assert.strictEqual(noRetryErrors[0].code, 503);
        assert.strictEqual(hits, 1);
      } finally {
        process.removeListener('warning', onWarning);
      }
    });
  });

  describe('dot-segment path validation', () => {
    for (const badUrl of [
      '/storage/v1/b/my-bucket/o/../acl',
      '/storage/v1/b/my-bucket/o/./acl',
      '/storage/v1/b/my-bucket/o/../restore',
      '/storage/v1/b/my-bucket/o/%2E%2E/acl',
      '/storage/v1/b/my-bucket/o/%2E/acl',
      '/storage/v1/b/my-bucket/o/.%2e/restore',
      '/storage/v1/b/my-bucket/o/..',
      'storage/v1/b/my-bucket/o/../acl',
      '..',
      '\\..\\acl',
      '\t/../acl',
      '//../acl',
      '//storage.googleapis.com/storage/v1/b/my-bucket/o/../acl',
      'https://storage.googleapis.com/storage/v1/b/my-bucket/o/../acl',
      'https://storage.googleapis.com/storage/v1/b/my-bucket/o/%2E%2E/restore',
    ]) {
      it(`should reject request URL containing dot path segment before authClient.request: ${JSON.stringify(badUrl)}`, async () => {
        const requestStub = authClientStub.request as sinon.SinonStub;
        const getClientStub = authClientStub.getClient as sinon.SinonStub;
        requestStub.resolves({data: {}, headers: new Map()});

        await assert.rejects(transport.makeRequest({url: badUrl}), {
          message:
            "Invalid request URL: path cannot contain '.' or '..' segments.",
        });
        assert.strictEqual(requestStub.called, false);
        assert.strictEqual(getClientStub.called, false);
      });
    }

    for (const validName of ['.gitignore', 'folder/../file']) {
      it(`should allow encoded dot-containing object name "${validName}" and resolve under /o/`, async () => {
        const requestStub = authClientStub.request as sinon.SinonStub;
        requestStub.resolves({data: {}, headers: new Map()});
        const encoded = encodeURIComponent(validName);

        await transport.makeRequest({
          url: `/storage/v1/b/my-bucket/o/${encoded}/acl`,
        });

        assert.strictEqual(requestStub.calledOnce, true);
        assert.strictEqual(
          requestStub.firstCall.args[0].url,
          `${baseUrl}/storage/v1/b/my-bucket/o/${encoded}/acl`,
        );
      });
    }
  });

  describe('callback mode error handling', () => {
    let unhandledRejections: unknown[];
    const onUnhandledRejection = (reason: unknown) => {
      unhandledRejections.push(reason);
    };

    beforeEach(() => {
      unhandledRejections = [];
      process.on('unhandledRejection', onUnhandledRejection);
    });

    afterEach(() => {
      process.off('unhandledRejection', onUnhandledRejection);
    });

    const flushMacroTask = () =>
      new Promise<void>(resolve => setImmediate(resolve));

    it('should invoke callback once with decorated data and resolve undefined on success', async () => {
      const headers = new Headers({'content-type': 'application/json'});
      const body = {id: 'my-bucket'};
      const response = {
        data: body,
        headers,
        status: 200,
        statusText: 'OK',
      } as unknown as GaxiosResponse<{id: string}>;

      (authClientStub.request as sinon.SinonStub).resolves(response);

      let calls = 0;
      let capturedErr: GaxiosError | null | undefined;
      let capturedData: {id: string} | null | undefined;
      let capturedResp: GaxiosResponse | undefined;

      const result = await transport.makeRequest<{id: string}>(
        {url: '/b/my-bucket'},
        (err, data, resp) => {
          calls++;
          capturedErr = err;
          capturedData = data;
          capturedResp = resp;
        },
      );
      await flushMacroTask();

      assert.strictEqual(result, undefined);
      assert.strictEqual(calls, 1);
      assert.strictEqual(capturedErr, null);
      assert.strictEqual(capturedData, body);
      assert.strictEqual(
        (capturedData as unknown as {headers?: Headers}).headers,
        headers,
      );
      assert.strictEqual(
        (capturedData as unknown as {status?: number}).status,
        200,
      );
      assert.strictEqual(capturedResp, response);
      assert.strictEqual(unhandledRejections.length, 0);
    });

    it('should invoke callback once and resolve undefined when metadata decoration throws', async () => {
      const frozenData = Object.freeze({id: 'my-bucket'});
      (authClientStub.request as sinon.SinonStub).resolves({
        data: frozenData,
        headers: new Headers(),
        status: 200,
        statusText: 'OK',
      });

      let calls = 0;
      let capturedErr: GaxiosError | null = null as GaxiosError | null;
      let capturedData: unknown;
      let capturedResp: GaxiosResponse | undefined;

      const result = await transport.makeRequest(
        {url: '/b/my-bucket'},
        (err, data, resp) => {
          calls++;
          capturedErr = err;
          capturedData = data;
          capturedResp = resp;
        },
      );
      await flushMacroTask();

      assert.strictEqual(result, undefined);
      assert.strictEqual(calls, 1);
      assert.ok(capturedErr instanceof TypeError);
      assert.strictEqual(capturedData, null);
      assert.strictEqual(capturedResp, undefined);
      assert.strictEqual(unhandledRejections.length, 0);
    });

    it('should invoke callback once and not reject on HTTP error', async () => {
      const config = {
        url: new URL('https://storage.googleapis.com/b/my-bucket'),
        headers: new Headers(),
        responseType: 'json',
      } as GaxiosOptionsPrepared;
      const response = {
        status: 404,
        data: {error: {code: 404, message: 'Not Found'}},
        headers: new Headers({'content-type': 'application/json'}),
        config,
      } as unknown as GaxiosResponse;
      const gaxiosError = new GaxiosError(
        'Request failed with status code 404',
        config,
        response,
      );
      gaxiosError.status = 404;

      (authClientStub.request as sinon.SinonStub).rejects(gaxiosError);

      let calls = 0;
      let capturedErr: GaxiosError | null = null as GaxiosError | null;
      let capturedData: unknown;
      let capturedResp: GaxiosResponse | undefined;

      const result = await transport.makeRequest(
        {url: '/b/my-bucket'},
        (err, data, resp) => {
          calls++;
          capturedErr = err;
          capturedData = data;
          capturedResp = resp;
        },
      );
      await flushMacroTask();

      assert.strictEqual(result, undefined);
      assert.strictEqual(calls, 1);
      assert.strictEqual(capturedErr, gaxiosError);
      assert.strictEqual(capturedErr!.code, 404);
      assert.strictEqual(capturedErr!.message, 'Not Found');
      assert.strictEqual(capturedData, null);
      assert.strictEqual(capturedResp, response);
      assert.strictEqual(unhandledRejections.length, 0);
    });

    it('should invoke callback once and not reject on pre-request failure', async () => {
      const projectIdErr = new Error('Unable to detect project ID');
      const noProjectAuth = new GoogleAuth();
      const requestStub = sandbox.stub(noProjectAuth, 'request');
      sandbox.stub(noProjectAuth, 'getClient').resolves();
      sandbox.stub(noProjectAuth, 'getProjectId').rejects(projectIdErr);

      const noProjectTransport = new StorageTransport({
        apiEndpoint: baseUrl,
        baseUrl,
        authClient: noProjectAuth,
        retryOptions: {autoRetry: false},
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
        packageJson: {name: 'test-package', version: '1.0.0'},
      });

      let calls = 0;
      let capturedErr: GaxiosError | null = null as GaxiosError | null;
      let capturedData: unknown;
      let capturedResp: GaxiosResponse | undefined;

      const result = await noProjectTransport.makeRequest(
        {url: '/b/my-bucket'},
        (err, data, resp) => {
          calls++;
          capturedErr = err;
          capturedData = data;
          capturedResp = resp;
        },
      );
      await flushMacroTask();

      assert.strictEqual(result, undefined);
      assert.strictEqual(calls, 1);
      assert.strictEqual(capturedErr, projectIdErr);
      assert.strictEqual(capturedData, null);
      assert.strictEqual(capturedResp, undefined);
      assert.strictEqual('code' in capturedErr!, false);
      assert.strictEqual(requestStub.called, false);
      assert.strictEqual(unhandledRejections.length, 0);
    });

    it('should invoke callback once without throwing when decorating DOMException, frozen, or circular errors', async () => {
      const domErr = new DOMException(
        'The operation was aborted',
        'AbortError',
      );
      Object.defineProperty(domErr, 'status', {value: 499});

      const frozenResponse = {
        status: 500,
        data: {
          error: {
            message: 'Frozen Server Error',
            errors: [{reason: 'backendError'}],
          },
        },
      } as unknown as GaxiosResponse;
      const frozenErr = Object.freeze(
        Object.assign(new Error('Frozen failure'), {
          status: 500,
          response: frozenResponse,
        }),
      );

      const circularMessage: Record<string, unknown> = {};
      circularMessage.self = circularMessage;
      const circularApiError = {
        code: 500,
        message: circularMessage,
        errors: [{reason: 'backendError'}],
      };
      const circularResponse = {
        status: 502,
        data: {error: circularApiError},
      } as unknown as GaxiosResponse;
      const circularErr = Object.assign(new Error('Circular failure'), {
        response: circularResponse,
      });

      for (const [thrownErr, expectedResp, expectSameRef] of [
        [domErr, undefined, true],
        [frozenErr, frozenResponse, false],
        [circularErr, circularResponse, true],
      ] as const) {
        (authClientStub.request as sinon.SinonStub).rejects(thrownErr);

        let calls = 0;
        let capturedErr: unknown;
        let capturedData: unknown;
        let capturedResp: GaxiosResponse | undefined;

        const result = await transport.makeRequest(
          {url: '/b/my-bucket'},
          (err, data, resp) => {
            calls++;
            capturedErr = err;
            capturedData = data;
            capturedResp = resp;
          },
        );
        await flushMacroTask();

        assert.strictEqual(result, undefined);
        assert.strictEqual(calls, 1);
        if (expectSameRef) {
          assert.strictEqual(capturedErr, thrownErr);
        } else {
          const decoratedFrozenErr = capturedErr as Error & {
            code?: unknown;
            errors?: unknown;
          };
          assert.ok(decoratedFrozenErr instanceof Error);
          assert.strictEqual(decoratedFrozenErr.code, frozenResponse.status);
          assert.strictEqual(decoratedFrozenErr.message, 'Frozen Server Error');
          assert.deepStrictEqual(decoratedFrozenErr.errors, [
            {reason: 'backendError'},
          ]);
          assert.strictEqual(decoratedFrozenErr.stack, frozenErr.stack);
        }
        assert.strictEqual(capturedData, null);
        assert.strictEqual(capturedResp, expectedResp);
      }

      const decoratedCircularErr = circularErr as unknown as Error & {
        code?: unknown;
        errors?: unknown;
      };
      assert.strictEqual(decoratedCircularErr.code, circularResponse.status);
      assert.deepStrictEqual(
        decoratedCircularErr.errors,
        circularApiError.errors,
      );
      assert.strictEqual(decoratedCircularErr.message, 'Circular failure');
      assert.strictEqual(unhandledRejections.length, 0);
    });

    it('should safely enrich fields when error code is read-only', async () => {
      const apiErrors = [{reason: 'conflict'}];
      const partialResponse = {
        status: 409,
        data: {
          error: {
            code: 409,
            message: 'Conflict details',
            errors: apiErrors,
          },
        },
      } as unknown as GaxiosResponse;
      const partialErr: Error & {
        response: GaxiosResponse;
        code?: unknown;
        errors?: unknown;
      } = Object.assign(new Error('Original conflict'), {
        response: partialResponse,
      });
      Object.defineProperty(partialErr, 'code', {
        value: 'READ_ONLY',
        writable: false,
        enumerable: true,
        configurable: true,
      });

      (authClientStub.request as sinon.SinonStub).rejects(partialErr);

      let calls = 0;
      let capturedErr: typeof partialErr | null | undefined;
      let capturedData: unknown;
      let capturedResp: GaxiosResponse | undefined;

      const result = await transport.makeRequest(
        {url: '/b/my-bucket'},
        (err, data, resp) => {
          calls++;
          capturedErr = err as unknown as typeof partialErr;
          capturedData = data;
          capturedResp = resp;
        },
      );
      await flushMacroTask();

      assert.strictEqual(result, undefined);
      assert.strictEqual(calls, 1);
      assert.strictEqual(capturedErr, partialErr);
      assert.strictEqual(capturedData, null);
      assert.strictEqual(capturedResp, partialResponse);
      assert.strictEqual(capturedErr!.code, partialResponse.status);
      assert.deepStrictEqual(capturedErr!.errors, apiErrors);
      assert.strictEqual(capturedErr!.message, 'Conflict details');
      assert.strictEqual(unhandledRejections.length, 0);
    });

    it('should safely enrich fields when error errors is read-only', async () => {
      const originalErrors = [{reason: 'existing'}];
      const apiErrors = [{reason: 'conflict'}];
      const partialResponse = {
        status: 409,
        data: {
          error: {
            code: 409,
            message: 'Conflict details',
            errors: apiErrors,
          },
        },
      } as unknown as GaxiosResponse;
      const partialErr: Error & {
        response: GaxiosResponse;
        code?: unknown;
        errors?: unknown;
      } = Object.assign(new Error('Original conflict'), {
        response: partialResponse,
      });
      Object.defineProperty(partialErr, 'errors', {
        value: originalErrors,
        writable: false,
        enumerable: true,
        configurable: true,
      });

      (authClientStub.request as sinon.SinonStub).rejects(partialErr);

      let calls = 0;
      let capturedErr: typeof partialErr | null | undefined;
      let capturedData: unknown;
      let capturedResp: GaxiosResponse | undefined;

      const result = await transport.makeRequest(
        {url: '/b/my-bucket'},
        (err, data, resp) => {
          calls++;
          capturedErr = err as unknown as typeof partialErr;
          capturedData = data;
          capturedResp = resp;
        },
      );
      await flushMacroTask();

      assert.strictEqual(result, undefined);
      assert.strictEqual(calls, 1);
      assert.strictEqual(capturedErr, partialErr);
      assert.strictEqual(capturedData, null);
      assert.strictEqual(capturedResp, partialResponse);
      assert.strictEqual(capturedErr!.code, partialResponse.status);
      assert.deepStrictEqual(capturedErr!.errors, apiErrors);
      assert.strictEqual(capturedErr!.message, 'Conflict details');
      assert.strictEqual(unhandledRejections.length, 0);
    });

    it('should not invoke error callback path when success callback throws synchronously', async () => {
      (authClientStub.request as sinon.SinonStub).resolves({
        data: {id: 'my-bucket'},
        headers: new Headers(),
        status: 200,
        statusText: 'OK',
      });

      const callbackErr = new Error('User callback threw');
      let calls = 0;

      await assert.rejects(
        transport.makeRequest({url: '/b/my-bucket'}, err => {
          calls++;
          assert.strictEqual(err, null);
          throw callbackErr;
        }),
        callbackErr,
      );

      assert.strictEqual(calls, 1);
    });

    it('should still reject returned promise when no callback is provided', async () => {
      const syncErr = new Error('Sync failure without callback');
      (authClientStub.request as sinon.SinonStub).throws(syncErr);

      await assert.rejects(
        transport.makeRequest({url: '/b/my-bucket'}),
        syncErr,
      );
    });
  });

  describe('custom endpoint authentication', () => {
    const CUSTOM_ENDPOINT = 'http://localhost:4443';
    const OTHER_UNIVERSE = 'example-universe.test';
    const OTHER_UNIVERSE_CREDENTIALS = {
      type: 'service_account',
      client_email: 'test@example.iam.gserviceaccount.com',
      private_key: 'not-a-real-key',
      universe_domain: OTHER_UNIVERSE,
    };
    const defaultRetryOptions = {
      maxRetries: 3,
      retryDelayMultiplier: 2,
      maxRetryDelay: 100,
      totalTimeout: 1000,
      retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
    };

    const createNoAdcAuth = () => {
      const auth = new GoogleAuth();
      const err = new Error('Could not load the default credentials');
      return {
        auth,
        requestStub: sandbox.stub(auth, 'request').rejects(err),
        getClientStub: sandbox.stub(auth, 'getClient').rejects(err),
        getProjectIdStub: sandbox.stub(auth, 'getProjectId').rejects(err),
      };
    };

    const createCustomTransport = (
      overrides: Partial<
        ConstructorParameters<typeof StorageTransport>[0]
      > = {},
    ) =>
      new StorageTransport({
        apiEndpoint: CUSTOM_ENDPOINT,
        baseUrl: `${CUSTOM_ENDPOINT}/storage/v1`,
        customEndpoint: true,
        retryOptions: defaultRetryOptions,
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
        packageJson: {name: 'test-package', version: '1.0.0'},
        ...overrides,
      });

    const createJsonGaxios = (
      body: unknown = {ok: true},
      onReq?: (url: string, init?: RequestInit) => void,
    ) =>
      new Gaxios({
        fetchImplementation: async (url, init) => {
          onReq?.(String(url), init);
          return new Response(JSON.stringify(body), {
            status: 200,
            headers: {'content-type': 'application/json'},
          });
        },
      });

    const headerInterceptor = (
      name: string,
      value: string,
      onConfig?: (cfg: GaxiosOptionsPrepared) => void,
    ) => ({
      resolved: async (cfg: GaxiosOptionsPrepared) => {
        cfg.headers.set(name, value);
        onConfig?.(cfg);
        return cfg;
      },
    });

    for (const [label, useAuth, withToken] of [
      ['omitted without ADC', undefined, false],
      ['false with credentials', false, true],
      ['true with credentials', true, true],
    ] as const) {
      it(`should dispatch correctly when useAuthWithCustomEndpoint is ${label}`, async () => {
        let capturedUrl = '';
        let capturedAuth: string | null | undefined;
        const gaxios = createJsonGaxios({ok: true}, (url, init) => {
          capturedUrl = url;
          capturedAuth = new Headers(init?.headers).get('authorization');
        });
        const gaxiosSpy = sandbox.spy(gaxios, 'request');

        let auth: GoogleAuth;
        let authReqSpy: sinon.SinonSpy;
        let extraSpies: sinon.SinonSpy[];
        if (withToken) {
          const oauth = new OAuth2Client();
          oauth.setCredentials({
            access_token: 'custom-token',
            expiry_date: Date.now() + 3_600_000,
          });
          auth = new GoogleAuth({authClient: oauth});
          authReqSpy = sandbox.spy(auth, 'request');
          extraSpies = [sandbox.spy(oauth, 'getRequestHeaders')];
        } else {
          const noAdc = createNoAdcAuth();
          auth = noAdc.auth;
          authReqSpy = noAdc.requestStub;
          extraSpies = [noAdc.getClientStub, noAdc.getProjectIdStub];
        }

        const res = await createCustomTransport({
          authClient: auth,
          useAuthWithCustomEndpoint: useAuth,
          projectIdRequired: false,
          gaxiosInstance: gaxios,
        }).makeRequest({
          method: 'GET',
          url: '/storage/v1/b/test-bucket/o/test-file',
          responseType: 'json',
        });

        assert.deepStrictEqual(res.data, {ok: true});
        assert.strictEqual(
          capturedUrl,
          `${CUSTOM_ENDPOINT}/storage/v1/b/test-bucket/o/test-file`,
        );
        const expectAuth = useAuth === true;
        assert.strictEqual(
          capturedAuth,
          expectAuth ? 'Bearer custom-token' : null,
        );
        assert.strictEqual(authReqSpy.calledOnce, expectAuth);
        if (!expectAuth) {
          extraSpies.forEach(s => assert.strictEqual(s.called, false));
          assert.strictEqual(gaxiosSpy.firstCall.args[0]?.adapter, undefined);
        }
        assert.strictEqual(gaxiosSpy.calledOnce, true);
      });
    }

    it('should gate universe domain validation by useAuthWithCustomEndpoint and allow PassThroughClient', async () => {
      const auth = new GoogleAuth({credentials: OTHER_UNIVERSE_CREDENTIALS});
      const authReqStub = sandbox.stub(auth, 'request');
      const gaxios = createJsonGaxios({ok: true});

      await createCustomTransport({
        authClient: auth,
        useAuthWithCustomEndpoint: false,
        gaxiosInstance: gaxios,
      }).makeRequest({url: '/storage/v1/b/my-bucket'});
      await assert.rejects(
        createCustomTransport({
          authClient: auth,
          useAuthWithCustomEndpoint: true,
        }).makeRequest({url: '/storage/v1/b/my-bucket'}),
        /The configured universe domain \(googleapis\.com\) does not match the universe domain found in the credentials \(example-universe\.test\)/,
      );
      assert.strictEqual(authReqStub.called, false);

      const ptAuth = new GoogleAuth({authClient: new PassThroughClient()});
      const ptGetProject = sandbox
        .stub(ptAuth, 'getProjectId')
        .rejects(new Error('Could not load the default credentials'));
      const ptRes = await createCustomTransport({
        authClient: ptAuth,
        useAuthWithCustomEndpoint: true,
        projectIdRequired: false,
        universeDomain: OTHER_UNIVERSE,
        gaxiosInstance: gaxios,
      }).makeRequest({url: '/storage/v1/b/my-bucket', responseType: 'json'});
      assert.deepStrictEqual(ptRes.data, {ok: true});
      assert.strictEqual(ptGetProject.called, false);
    });

    it('should preserve defaults, interceptors, timeouts, retries, retry:false, error decoration, and streaming when bypassing auth', async () => {
      const {auth, requestStub, getProjectIdStub} = createNoAdcAuth();
      let attempts = 0;
      const seenHeaders: Array<Record<string, string | null>> = [];
      const seenTimeouts: Array<number | undefined> = [];

      const gaxios = new Gaxios({
        fetchImplementation: async (_url, init) => {
          attempts++;
          const h = new Headers(init?.headers);
          seenHeaders.push({
            def: h.get('x-gaxios-default'),
            gaxiosReq: h.get('x-gaxios-req'),
            shared: h.get('x-shared'),
            perReq: h.get('x-per-request'),
            auth: h.get('authorization'),
          });
          if (attempts <= 3) {
            return new Response(
              JSON.stringify({
                error: {
                  message: 'Backend unavailable',
                  errors: [{reason: 'backendError'}],
                },
              }),
              {status: 503, headers: {'content-type': 'application/json'}},
            );
          }
          return new Response(JSON.stringify({ok: true}), {
            status: 200,
            headers: {'content-type': 'application/json'},
          });
        },
        headers: {'x-gaxios-default': 'from-defaults'},
        timeout: 7777,
      });

      const gaxiosResSpy = sandbox.spy(async (res: GaxiosResponse) => res);
      gaxios.interceptors.request.add(
        headerInterceptor('x-gaxios-req', 'from-gaxios-req'),
      );
      gaxios.interceptors.response.add({resolved: gaxiosResSpy});

      const customTransport = createCustomTransport({
        authClient: auth,
        gaxiosInstance: gaxios,
        timeout: 12345,
        interceptors: [
          headerInterceptor('x-shared', 'yes', c =>
            seenTimeouts.push(c.timeout),
          ),
        ],
        retryOptions: {
          ...defaultRetryOptions,
          maxRetries: 2,
          maxRetryDelay: 0,
          retryDelayMultiplier: 1,
        },
      });
      const perReqInterceptor = headerInterceptor('x-per-request', 'per-req');

      // Exhausts 1 initial + 2 retries = 3 attempts, copies all interceptors/defaults, decorates error
      await assert.rejects(
        customTransport.makeRequest({
          method: 'GET',
          url: '/storage/v1/b/retry-exhaust',
          responseType: 'json',
          interceptors: [perReqInterceptor],
        }),
        (err: Error & {code?: number; errors?: Array<{reason: string}>}) => {
          assert.strictEqual(err.code, 503);
          assert.strictEqual(err.message, 'Backend unavailable');
          assert.deepStrictEqual(err.errors, [{reason: 'backendError'}]);
          return true;
        },
      );
      assert.strictEqual(attempts, 3);
      assert.strictEqual(seenTimeouts[0], 12345);
      for (const h of seenHeaders) {
        assert.deepStrictEqual(h, {
          def: 'from-defaults',
          gaxiosReq: 'from-gaxios-req',
          shared: 'yes',
          perReq: 'per-req',
          auth: null,
        });
      }

      // Subsequent request succeeds (invoking response interceptor) and per-request timeout overrides default
      const okRes = await customTransport.makeRequest({
        method: 'GET',
        url: '/storage/v1/b/ok',
        timeout: 4567,
        responseType: 'json',
        interceptors: [perReqInterceptor],
      });
      assert.deepStrictEqual(okRes.data, {ok: true});
      assert.strictEqual(gaxiosResSpy.calledOnce, true);
      assert.strictEqual(seenTimeouts[seenTimeouts.length - 1], 4567);

      // retry: false disables retries on a retryable GET request
      attempts = 0;
      await assert.rejects(
        customTransport.makeRequest({
          method: 'GET',
          url: '/storage/v1/b/no-retry',
          retry: false,
          responseType: 'json',
        }),
        (err: Error & {code?: number}) => err.code === 503,
      );
      assert.strictEqual(attempts, 1);

      // Streaming support via callback on plain Gaxios path
      const streamGaxios = new Gaxios();
      const bodyStream = Readable.from(['hello stream']);
      sandbox.stub(streamGaxios, 'request').resolves({
        data: bodyStream,
        headers: new Headers(),
        status: 200,
      } as unknown as GaxiosResponse);
      const streamResult = await new Promise<Readable>((resolve, reject) => {
        void createCustomTransport({
          authClient: auth,
          gaxiosInstance: streamGaxios,
        }).makeRequest<Readable>(
          {url: '/storage/v1/b/b/o/f', responseType: 'stream'},
          (err, data) => (err ? reject(err) : resolve(data!)),
        );
      });
      assert.strictEqual(streamResult, bodyStream);
      assert.strictEqual(requestStub.called, false);
      assert.strictEqual(getProjectIdStub.called, false);
    });

    it('should handle {{projectId}} in constructor, URL, params, arrays, interceptors, and lazy getProjectId', async () => {
      // 1. Constructor strips '{{projectId}}' from authOptions and leaves transport.projectId undefined
      const ctorOpts = {
        apiEndpoint: CUSTOM_ENDPOINT,
        baseUrl: `${CUSTOM_ENDPOINT}/storage/v1`,
        customEndpoint: true,
        projectId: '{{projectId}}',
        projectIdRequired: false,
        retryOptions: defaultRetryOptions,
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
        packageJson: {name: 'test-package', version: '1.0.0'},
      };
      const placeholderTransport = new StorageTransport(ctorOpts);
      assert.strictEqual(
        (placeholderTransport as unknown as {projectId?: string}).projectId,
        undefined,
      );
      assert.strictEqual(
        (
          placeholderTransport.authClient as unknown as {
            _cachedProjectId?: string | null;
          }
        )._cachedProjectId,
        null,
      );
      assert.strictEqual(ctorOpts.projectId, '{{projectId}}');
      const findStub = sandbox
        .stub(
          placeholderTransport.authClient as unknown as {
            findAndCacheProjectId: () => Promise<string>;
          },
          'findAndCacheProjectId',
        )
        .resolves('detected-project');
      assert.strictEqual(
        await placeholderTransport.authClient.getProjectId(),
        'detected-project',
      );
      assert.strictEqual(findStub.calledOnce, true);

      // 2. Explicit, per-request, and unset projectId resolve/strip URL, params, arrays, and interceptor config
      const {auth, getProjectIdStub} = createNoAdcAuth();
      const capturedUrls: string[] = [];
      const observed: Array<{
        params?: unknown;
        queryParameters?: Record<string, unknown>;
      }> = [];
      const inspectInterceptor = {
        resolved: async (
          cfg: GaxiosOptionsPrepared & {
            queryParameters?: Record<string, unknown>;
          },
        ) => {
          observed.push({
            params: cfg.params,
            queryParameters: cfg.queryParameters
              ? {...cfg.queryParameters}
              : undefined,
          });
          return cfg;
        },
      };
      const fetchGaxios = createJsonGaxios({ok: true}, u =>
        capturedUrls.push(u),
      );

      const withProject = createCustomTransport({
        authClient: auth,
        projectId: 'explicit-project',
        gaxiosInstance: fetchGaxios,
      });
      const rawTags = ['{{projectId}}', 'prefix-{{projectId}}', 'literal'];
      const rawQuery = {
        project: undefined,
        userProject: '{{projectId}}',
        scope: 'projects/{{projectId}}/buckets',
        tags: rawTags as unknown as string,
      };
      await withProject.makeRequest({
        url: '/storage/v1/projects/{{projectId}}/hmacKeys',
        queryParameters: rawQuery,
        interceptors: [inspectInterceptor],
      });
      const expectedResolved = {
        project: 'explicit-project',
        userProject: 'explicit-project',
        scope: 'projects/explicit-project/buckets',
        tags: ['explicit-project', 'prefix-explicit-project', 'literal'],
      };
      assert.deepStrictEqual(observed[0].params, expectedResolved);
      assert.deepStrictEqual(observed[0].queryParameters, expectedResolved);
      assert.strictEqual(
        capturedUrls[0],
        `${CUSTOM_ENDPOINT}/storage/v1/projects/explicit-project/hmacKeys?project=explicit-project&userProject=explicit-project&scope=projects%2Fexplicit-project%2Fbuckets&tags=explicit-project&tags=prefix-explicit-project&tags=literal`,
      );
      assert.deepStrictEqual(rawTags, [
        '{{projectId}}',
        'prefix-{{projectId}}',
        'literal',
      ]);
      assert.strictEqual(rawQuery.userProject, '{{projectId}}');

      await withProject.makeRequest({
        url: new URL(`${CUSTOM_ENDPOINT}/storage/v1/projects/{{projectId}}/b`),
      });
      assert.strictEqual(
        capturedUrls[1],
        `${CUSTOM_ENDPOINT}/storage/v1/projects/explicit-project/b`,
      );

      const withoutProject = createCustomTransport({
        authClient: auth,
        projectIdRequired: false,
        gaxiosInstance: fetchGaxios,
      });
      const urlCases: Array<
        [StorageRequestOptions, string, Record<string, unknown>?]
      > = [
        [
          {
            url: '/storage/v1/projects/{{projectId}}/serviceAccount',
            projectId: 'per-req-project',
          },
          `${CUSTOM_ENDPOINT}/storage/v1/projects/per-req-project/serviceAccount`,
        ],
        [
          {url: '/storage/v1/b', queryParameters: {project: 'query-proj'}},
          `${CUSTOM_ENDPOINT}/storage/v1/b?project=query-proj`,
        ],
        [
          {
            url: '/storage/v1/b',
            queryParameters: {
              project: '{{projectId}}',
              userProject: '{{projectId}}',
              prefix: 'logs/',
              tags: ['{{projectId}}', 'keep'] as unknown as string,
              onlyToken: ['{{projectId}}'] as unknown as string,
              permissions: [] as unknown as string,
            },
            interceptors: [inspectInterceptor],
          },
          `${CUSTOM_ENDPOINT}/storage/v1/b?prefix=logs%2F&tags=keep`,
          {prefix: 'logs/', tags: ['keep'], permissions: []},
        ],
        [
          {url: '/storage/v1/b?project={{projectId}}&prefix=foo'},
          `${CUSTOM_ENDPOINT}/storage/v1/b?prefix=foo`,
        ],
        [
          {
            url: new URL(
              `${CUSTOM_ENDPOINT}/storage/v1/b?project={{projectId}}`,
            ),
          },
          `${CUSTOM_ENDPOINT}/storage/v1/b`,
        ],
        [
          {url: '/storage/v1/b', queryParameters: {}},
          `${CUSTOM_ENDPOINT}/storage/v1/b`,
        ],
        [
          {url: '/storage/v1/b', queryParameters: {project: undefined}},
          `${CUSTOM_ENDPOINT}/storage/v1/b`,
        ],
        [
          {
            url: '/storage/v1/b',
            queryParameters: {permissions: [] as unknown as string},
            interceptors: [inspectInterceptor],
          },
          `${CUSTOM_ENDPOINT}/storage/v1/b`,
          {permissions: []},
        ],
        [
          {
            url: '/storage/v1/b',
            queryParameters: {
              project: undefined,
              maxResults: 0,
              versions: false,
              prefix: '',
              ifGenerationMatch: 0,
            },
          },
          `${CUSTOM_ENDPOINT}/storage/v1/b?maxResults=0&versions=false&prefix=&ifGenerationMatch=0`,
        ],
      ];
      for (const [req, expectedUrl, expectedObs] of urlCases) {
        await withoutProject.makeRequest(req);
        assert.strictEqual(capturedUrls[capturedUrls.length - 1], expectedUrl);
        if (expectedObs) {
          assert.deepStrictEqual(
            observed[observed.length - 1].queryParameters,
            expectedObs,
          );
        }
      }

      // 3. Unresolved path and embedded query tokens reject before HTTP (promise & callback mode)
      const countBeforeReject = capturedUrls.length;
      const rejectReqs: StorageRequestOptions[] = [
        {url: '/storage/v1/projects/{{projectId}}/hmacKeys'},
        {
          url: new URL(
            `${CUSTOM_ENDPOINT}/storage/v1/projects/{{projectId}}/b`,
          ),
        },
        {
          url: '/storage/v1/b',
          queryParameters: {scope: 'projects/{{projectId}}/buckets'},
        },
        {
          url: '/storage/v1/b',
          queryParameters: {
            scopes: ['projects/{{projectId}}/buckets'] as unknown as string,
          },
        },
      ];
      for (const req of rejectReqs) {
        await assert.rejects(
          withoutProject.makeRequest(req),
          /projectId is required/,
        );
      }
      let cbCalls = 0;
      let cbErr: Error | null = null;
      await withoutProject.makeRequest(rejectReqs[0], err => {
        cbCalls++;
        cbErr = err;
      });
      assert.strictEqual(cbCalls, 1);
      assert.match(cbErr!.message, /projectId is required/);

      // 3b. Project ID validation rejects invalid values during {{projectId}} substitution before any HTTP request
      for (const badProjectId of [
        '..',
        '../b/my-bucket/o?prefix=',
        0,
      ] as unknown[]) {
        const badProjectTransport = createCustomTransport({
          authClient: auth,
          projectId: badProjectId as string,
          gaxiosInstance: fetchGaxios,
        });
        await assert.rejects(
          badProjectTransport.makeRequest({
            url: '/storage/v1/projects/{{projectId}}/hmacKeys',
          }),
          /Invalid project ID/i,
          `Expected rejection for transport projectId=${JSON.stringify(badProjectId)}`,
        );
        await assert.rejects(
          withoutProject.makeRequest({
            url: '/storage/v1/projects/{{projectId}}/hmacKeys',
            projectId: badProjectId as string,
          }),
          /Invalid project ID/i,
          `Expected rejection for request projectId=${JSON.stringify(badProjectId)}`,
        );
        await assert.rejects(
          withProject.makeRequest({
            url: '/storage/v1/projects/%7B%7BprojectId%7D%7D/hmacKeys',
            projectId: badProjectId as string,
          }),
          /Invalid project ID/i,
          `Expected rejection for encoded token with projectId=${JSON.stringify(badProjectId)}`,
        );
        await assert.rejects(
          withProject.makeRequest({
            url: '/storage/v1/b',
            queryParameters: {userProject: '{{projectId}}'},
            projectId: badProjectId as string,
          }),
          /Invalid project ID/i,
          `Expected rejection for query parameter token with projectId=${JSON.stringify(badProjectId)}`,
        );
      }
      assert.strictEqual(capturedUrls.length, countBeforeReject);
      assert.strictEqual(getProjectIdStub.called, false);

      // 3c. Domain-scoped project ID preserves literal ':' during {{projectId}} substitution
      await withoutProject.makeRequest({
        url: '/storage/v1/projects/{{projectId}}/hmacKeys',
        projectId: 'example.com:project',
      });
      assert.strictEqual(
        capturedUrls[capturedUrls.length - 1],
        `${CUSTOM_ENDPOINT}/storage/v1/projects/example.com:project/hmacKeys`,
      );

      // 4. Authenticated transport with projectIdRequired: false lazily calls getProjectId once and caches this.projectId
      const createLazyTransport = () => {
        const lazyAuth = new GoogleAuth();
        sandbox.stub(lazyAuth, 'getClient').resolves();
        const lazyReqStub = sandbox.stub(lazyAuth, 'request').resolves({
          data: {},
          headers: new Headers(),
          status: 200,
        } as unknown as GaxiosResponse);
        const lazyProjectStub = sandbox
          .stub(lazyAuth, 'getProjectId')
          .resolves('detected-project');
        const lazyTransport = createCustomTransport({
          apiEndpoint: baseUrl,
          baseUrl,
          authClient: lazyAuth,
          customEndpoint: false,
          projectIdRequired: false,
        });
        return {lazyTransport, lazyReqStub, lazyProjectStub};
      };

      // 4a. URL token triggers getProjectId once; subsequent project placeholder reuses cached this.projectId
      const lazyUrl = createLazyTransport();
      await lazyUrl.lazyTransport.makeRequest({
        url: '/storage/v1/b/bucket/o/file',
      });
      assert.strictEqual(lazyUrl.lazyProjectStub.called, false);
      await lazyUrl.lazyTransport.makeRequest({
        url: '/storage/v1/projects/{{projectId}}/hmacKeys',
      });
      assert.strictEqual(lazyUrl.lazyProjectStub.calledOnce, true);
      assert.strictEqual(
        lazyUrl.lazyReqStub.secondCall.args[0].url,
        `${baseUrl}/storage/v1/projects/detected-project/hmacKeys`,
      );
      await lazyUrl.lazyTransport.makeRequest({
        url: '/storage/v1/b',
        queryParameters: {project: undefined},
      });
      assert.strictEqual(lazyUrl.lazyProjectStub.calledOnce, true);
      assert.deepStrictEqual(lazyUrl.lazyReqStub.thirdCall.args[0].params, {
        project: 'detected-project',
      });

      // 4b. Param token triggers getProjectId once; subsequent URL token reuses cached this.projectId
      const lazyParam = createLazyTransport();
      await lazyParam.lazyTransport.makeRequest({
        url: '/storage/v1/b',
        queryParameters: {userProject: '{{projectId}}'},
      });
      assert.strictEqual(lazyParam.lazyProjectStub.calledOnce, true);
      assert.deepStrictEqual(lazyParam.lazyReqStub.firstCall.args[0].params, {
        userProject: 'detected-project',
      });
      await lazyParam.lazyTransport.makeRequest({
        url: '/storage/v1/projects/{{projectId}}/hmacKeys',
      });
      assert.strictEqual(lazyParam.lazyProjectStub.calledOnce, true);
      assert.strictEqual(
        lazyParam.lazyReqStub.secondCall.args[0].url,
        `${baseUrl}/storage/v1/projects/detected-project/hmacKeys`,
      );

      // 4c. Project placeholder triggers getProjectId once on a fresh transport
      const lazyProjectParam = createLazyTransport();
      await lazyProjectParam.lazyTransport.makeRequest({
        url: '/storage/v1/b',
        queryParameters: {project: undefined},
      });
      assert.strictEqual(lazyProjectParam.lazyProjectStub.calledOnce, true);
      const lazyProjectReq = lazyProjectParam.lazyReqStub.firstCall
        .args[0] as StorageRequestOptions;
      assert.deepStrictEqual(lazyProjectReq.params, {
        project: 'detected-project',
      });
      assert.deepStrictEqual(lazyProjectReq.queryParameters, {
        project: 'detected-project',
      });
    });

    it('should treat retried DELETE 404 as 204 and respect explicit RetryConditional when bypassing auth', async () => {
      const {auth, requestStub} = createNoAdcAuth();
      const outcomes: number[] = [];
      let attempts = 0;
      const gaxios = new Gaxios({
        fetchImplementation: async (_url, init) => {
          attempts++;
          assert.strictEqual(
            new Headers(init?.headers).get('authorization'),
            null,
          );
          const status = outcomes.shift() ?? 204;
          return status === 204
            ? new Response(null, {status: 204})
            : new Response(JSON.stringify({error: {code: status}}), {
                status,
                headers: {'content-type': 'application/json'},
              });
        },
      });

      const defaultTransport = createCustomTransport({
        authClient: auth,
        gaxiosInstance: gaxios,
        retryOptions: {
          maxRetries: 2,
          maxRetryDelay: 0,
          retryDelayMultiplier: 1,
          retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
        },
      });

      // Retried DELETE receiving 404 adapts to 204 No Content
      outcomes.push(503, 404);
      attempts = 0;
      const resp = await defaultTransport.makeRequest({
        method: 'DELETE',
        url: '/storage/v1/b/test-bucket/o/test-object',
      });
      assert.strictEqual(attempts, 2);
      assert.strictEqual(resp.status, 204);
      assert.strictEqual(resp.data, '');

      // Initial (non-retried) DELETE 404 still rejects
      outcomes.push(404);
      attempts = 0;
      await assert.rejects(
        defaultTransport.makeRequest({
          method: 'DELETE',
          url: '/storage/v1/b/test-bucket/o/test-object',
        }),
        (err: Error & {code?: number}) => err.code === 404,
      );
      assert.strictEqual(attempts, 1);

      // Explicit RetryConditional opts out of unpreconditioned DELETE retries on !useAuth
      const conditionalTransport = createCustomTransport({
        authClient: auth,
        gaxiosInstance: gaxios,
        retryOptions: {
          maxRetries: 2,
          maxRetryDelay: 0,
          retryDelayMultiplier: 1,
          idempotencyStrategy: IdempotencyStrategy.RetryConditional,
          retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
        },
      });
      outcomes.push(503, 204);
      attempts = 0;
      await assert.rejects(
        conditionalTransport.makeRequest({
          method: 'DELETE',
          url: '/storage/v1/b/test-bucket/o/test-object',
        }),
        (err: Error & {code?: number}) => err.code === 503,
      );
      assert.strictEqual(attempts, 1);
      assert.strictEqual(requestStub.called, false);
    });
  });
});
