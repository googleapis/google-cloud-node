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
import {
  StorageRequestOptions,
  StorageTransport,
} from '../src/storage-transport.js';
import {AuthClient, GoogleAuth, OAuth2Client} from 'google-auth-library';
import sinon, {createSandbox} from 'sinon';
import assert from 'assert';
import {GCCL_GCS_CMD_KEY} from '../src/nodejs-common/util.js';
import {RETRYABLE_ERR_FN_DEFAULT} from '../src/storage.js';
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
    assert.strictEqual(calledWith.retryConfig.retryDelayMultiplier, 2);
    assert.strictEqual(calledWith.retryConfig.maxRetryDelay, 100);
    assert.strictEqual(calledWith.retryConfig.totalTimeout, 1000);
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
});
