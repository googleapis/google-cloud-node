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

import {describe} from 'mocha';
import * as fs from 'fs';
import * as http from 'http';
import * as os from 'os';
import * as path from 'path';
import {AddressInfo} from 'net';
import {Readable} from 'stream';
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
            req.resume();
            req.on('end', () => {
              res.writeHead(200, {'content-type': 'application/json'});
              res.end(
                JSON.stringify({name: 'o', bucket: 'b', generation: '1'}),
              );
            });
            return;
          }
          res.writeHead(statusCode, {'content-type': 'application/json'});
          res.end(
            JSON.stringify({
              error: {code: statusCode, message: 'service down'},
            }),
          );
        };
        if (responseDelayMs > 0) {
          setTimeout(sendResponse, responseDelayMs);
        } else {
          sendResponse();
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

    it('should preserve transport retries for Readable File#save({resumable: false}) with preconditions', async () => {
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
      assert.strictEqual(hits, 3);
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
