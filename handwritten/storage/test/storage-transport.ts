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
import * as http from 'http';
import {AddressInfo} from 'net';
import {PassThrough, Readable, getDefaultHighWaterMark} from 'stream';
import {describe} from 'mocha';
import nock from 'nock';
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

    beforeEach(() => {
      nock.enableNetConnect('127.0.0.1');
    });

    afterEach(() => {
      nock.disableNetConnect();
    });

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

    async function startServer(
      handler: (req: http.IncomingMessage, res: http.ServerResponse) => void,
    ): Promise<{server: http.Server; endpoint: string}> {
      const server = http.createServer(handler);
      await new Promise<void>(resolve =>
        server.listen(0, '127.0.0.1', resolve),
      );
      const {port} = server.address() as AddressInfo;
      return {server, endpoint: `http://127.0.0.1:${port}`};
    }

    async function closeServer(server: http.Server): Promise<void> {
      server.closeAllConnections?.();
      await new Promise<void>(resolve => server.close(() => resolve()));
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
        const headerStart = offset + delimiter.length + 2; // skip \r\n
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
        offset = nextBoundary + 2; // point at --boundary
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

    it('should stream multipart chunks incrementally before the source stream finishes', async () => {
      let resolveFirstChunk!: () => void;
      const firstChunkReceived = new Promise<void>(resolve => {
        resolveFirstChunk = resolve;
      });
      let receivedHeaders: http.IncomingHttpHeaders = {};
      const chunks: Buffer[] = [];
      let accumulated = '';

      const {server, endpoint} = await startServer((req, res) => {
        receivedHeaders = req.headers;
        req.on('data', (chunk: Buffer) => {
          chunks.push(chunk);
          accumulated += chunk.toString('utf8');
          if (accumulated.includes('first-chunk-payload')) {
            resolveFirstChunk();
          }
        });
        req.on('end', () => {
          res.writeHead(200, {'Content-Type': 'application/json'});
          res.end(JSON.stringify({name: 'streamed.txt'}));
        });
      });

      try {
        const liveTransport = createLiveTransport(endpoint);
        const media = new PassThrough();

        let reqPromise!: Promise<GaxiosResponse<{name: string}>>;
        const addedListeners = captureAddedListeners(
          media,
          ['error', 'close', 'end'],
          () => {
            reqPromise = liveTransport.makeRequest<{name: string}>({
              url: '/upload/storage/v1/b/test-bucket/o',
              method: 'POST',
              queryParameters: {name: 'streamed.txt', uploadType: 'multipart'},
              responseType: 'json',
              multipart: [
                {
                  headers: new Headers({'Content-Type': 'application/json'}),
                  content: JSON.stringify({name: 'streamed.txt'}),
                },
                {
                  headers: new Headers({'Content-Type': 'text/plain'}),
                  content: media,
                },
              ],
            });
          },
        );

        media.write(Buffer.from('first-chunk-payload-'));
        // Proves streaming: server must receive the first chunk before media ends.
        await Promise.race([
          firstChunkReceived,
          reqPromise.then(() => {
            throw new Error('Request resolved before first chunk arrived');
          }),
        ]);
        media.end(Buffer.from('second-chunk-payload'));

        const resp = await reqPromise;
        assert.strictEqual(resp.status, 200);
        assert.strictEqual(resp.data.name, 'streamed.txt');
        assert.strictEqual(receivedHeaders['transfer-encoding'], 'chunked');
        assert.strictEqual(receivedHeaders['content-length'], undefined);

        const ctMatch =
          receivedHeaders['content-type']?.match(UUID_BOUNDARY_REGEX);
        assert.ok(
          ctMatch,
          `Unexpected Content-Type: ${receivedHeaders['content-type']}`,
        );
        const parts = parseMultipartParts(Buffer.concat(chunks), ctMatch[1]);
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
      } finally {
        await closeServer(server);
      }
    });

    it('should generate unique random boundaries per request and preserve payloads containing the legacy boundary', async () => {
      const boundaries: string[] = [];
      const extractedPayloads: string[] = [];
      const trickyPayload =
        'prefix\r\n--===============storage_multipart_boundary==\r\n' +
        'Content-Type: text/plain\r\n\r\n' +
        '===============storage_multipart_boundary==--\r\nsuffix';

      const {server, endpoint} = await startServer((req, res) => {
        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer) => chunks.push(chunk));
        req.on('end', () => {
          const ctMatch =
            req.headers['content-type']?.match(UUID_BOUNDARY_REGEX);
          assert.ok(
            ctMatch,
            `Expected UUID boundary in ${req.headers['content-type']}`,
          );
          boundaries.push(ctMatch[1]);
          const parts = parseMultipartParts(Buffer.concat(chunks), ctMatch[1]);
          assert.strictEqual(parts.length, 2);
          extractedPayloads.push(parts[1].body.toString('utf8'));
          res.writeHead(200, {'Content-Type': 'application/json'});
          res.end(JSON.stringify({ok: true}));
        });
      });

      try {
        const liveTransport = createLiveTransport(endpoint);
        for (let i = 0; i < 2; i++) {
          const media = Readable.from([Buffer.from(trickyPayload)]);
          const resp = await liveTransport.makeRequest({
            url: '/upload/storage/v1/b/test-bucket/o',
            method: 'POST',
            responseType: 'json',
            multipart: [
              {
                headers: new Headers({'Content-Type': 'application/json'}),
                content: JSON.stringify({attempt: i}),
              },
              {
                headers: new Headers({
                  'Content-Type': 'application/octet-stream',
                }),
                content: media,
              },
            ],
          });
          assert.strictEqual(resp.status, 200);
        }

        assert.strictEqual(boundaries.length, 2);
        assert.notStrictEqual(boundaries[0], boundaries[1]);
        assert.deepStrictEqual(extractedPayloads, [
          trickyPayload,
          trickyPayload,
        ]);
      } finally {
        await closeServer(server);
      }
    });

    it('should support plain-object part headers, Buffer/Uint8Array/ArrayBuffer parts, empty streams, and strip stale Content-Length', async () => {
      let receivedHeaders: http.IncomingHttpHeaders = {};
      let parsedParts: Array<{headers: string; body: Buffer}> = [];

      const {server, endpoint} = await startServer((req, res) => {
        receivedHeaders = req.headers;
        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer) => chunks.push(chunk));
        req.on('end', () => {
          const ctMatch =
            req.headers['content-type']?.match(UUID_BOUNDARY_REGEX);
          assert.ok(ctMatch);
          parsedParts = parseMultipartParts(Buffer.concat(chunks), ctMatch[1]);
          res.writeHead(200, {'Content-Type': 'application/json'});
          res.end(JSON.stringify({ok: true}));
        });
      });

      try {
        const liveTransport = createLiveTransport(endpoint);
        const arrayBuf = new Uint8Array([68, 69, 70]).buffer;
        const resp = await liveTransport.makeRequest({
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
              content: arrayBuf as unknown as Readable,
            },
            {
              headers: new Headers({'Content-Type': 'text/plain'}),
              content: Readable.from([]),
            },
          ],
        });

        assert.strictEqual(resp.status, 200);
        assert.strictEqual(receivedHeaders['content-length'], undefined);
        assert.strictEqual(receivedHeaders['transfer-encoding'], 'chunked');
        assert.strictEqual(parsedParts.length, 5);
        assert.strictEqual(
          parsedParts[0].headers,
          'Content-Type: application/json',
        );
        assert.strictEqual(
          parsedParts[0].body.toString('utf8'),
          '{"meta":true}',
        );
        assert.strictEqual(parsedParts[1].body.toString('utf8'), 'buf-part');
        assert.strictEqual(parsedParts[2].body.toString('utf8'), 'ABC');
        assert.strictEqual(parsedParts[3].body.toString('utf8'), 'DEF');
        assert.strictEqual(parsedParts[4].body.length, 0);
      } finally {
        await closeServer(server);
      }
    });

    it('should reject cleanly and abort the HTTP upload when a stream part errors mid-upload', async () => {
      let resolveFirstChunk!: () => void;
      const firstChunkReceived = new Promise<void>(resolve => {
        resolveFirstChunk = resolve;
      });
      let serverSawEnd = false;
      let serverBody = '';

      const {server, endpoint} = await startServer((req, res) => {
        req.on('data', (chunk: Buffer) => {
          serverBody += chunk.toString('utf8');
          if (serverBody.includes('partial-payload')) {
            resolveFirstChunk();
          }
        });
        req.on('end', () => {
          serverSawEnd = true;
          res.writeHead(200, {'Content-Type': 'application/json'});
          res.end('{}');
        });
      });

      try {
        const liveTransport = createLiveTransport(endpoint);
        const media = new PassThrough();

        let reqPromise!: Promise<GaxiosResponse>;
        const addedListeners = captureAddedListeners(
          media,
          ['error', 'close', 'end'],
          () => {
            reqPromise = liveTransport.makeRequest({
              url: '/upload',
              method: 'POST',
              responseType: 'json',
              multipart: [
                {
                  headers: new Headers({'Content-Type': 'application/json'}),
                  content: '{}',
                },
                {
                  headers: new Headers({
                    'Content-Type': 'application/octet-stream',
                  }),
                  content: media,
                },
              ],
            });
          },
        );

        media.write(Buffer.from('partial-payload'));
        await firstChunkReceived;
        const streamErr = new Error('stream boom');
        media.destroy(streamErr);

        await assert.rejects(reqPromise, (err: GaxiosError) => {
          assert.ok(err instanceof GaxiosError);
          assert.strictEqual(err.code, 'AbortError');
          assert.strictEqual(err.config?.signal?.aborted, true);
          assert.strictEqual(err.config?.signal?.reason, streamErr);
          assert.strictEqual(
            (err.config?.signal?.reason as Error).message,
            'stream boom',
          );
          return true;
        });

        assert.strictEqual(serverSawEnd, false);
        assertListenersRemoved(media, addedListeners);
      } finally {
        await closeServer(server);
      }
    });

    it('should reject cleanly when a stream part is destroyed prematurely without an error argument', async () => {
      let resolveFirstChunk!: () => void;
      const firstChunkReceived = new Promise<void>(resolve => {
        resolveFirstChunk = resolve;
      });
      let serverSawEnd = false;
      let serverBody = '';

      const {server, endpoint} = await startServer((req, res) => {
        req.on('data', (chunk: Buffer) => {
          serverBody += chunk.toString('utf8');
          if (serverBody.includes('partial-destroy')) {
            resolveFirstChunk();
          }
        });
        req.on('end', () => {
          serverSawEnd = true;
          res.writeHead(200, {'Content-Type': 'application/json'});
          res.end('{}');
        });
      });

      try {
        const liveTransport = createLiveTransport(endpoint);
        const media = new PassThrough();

        let reqPromise!: Promise<GaxiosResponse>;
        const addedListeners = captureAddedListeners(
          media,
          ['error', 'close', 'end'],
          () => {
            reqPromise = liveTransport.makeRequest({
              url: '/upload',
              method: 'POST',
              responseType: 'json',
              multipart: [
                {
                  headers: new Headers({'Content-Type': 'application/json'}),
                  content: '{}',
                },
                {
                  headers: new Headers({
                    'Content-Type': 'application/octet-stream',
                  }),
                  content: media,
                },
              ],
            });
          },
        );

        media.write(Buffer.from('partial-destroy'));
        await firstChunkReceived;
        media.destroy();

        await assert.rejects(reqPromise, (err: GaxiosError) => {
          assert.ok(err instanceof GaxiosError);
          assert.ok(
            err.code === 'ERR_STREAM_PREMATURE_CLOSE' ||
              err.code === 'AbortError',
            `Expected ERR_STREAM_PREMATURE_CLOSE or AbortError, got ${String(err.code)}`,
          );
          assert.strictEqual(err.config?.signal?.aborted, true);
          const reason = err.config?.signal?.reason as
            NodeJS.ErrnoException | undefined;
          assert.ok(reason instanceof Error);
          assert.strictEqual(reason.code, 'ERR_STREAM_PREMATURE_CLOSE');
          assert.strictEqual(reason.message, 'Premature close');
          return true;
        });
        assert.strictEqual(serverSawEnd, false);
        assertListenersRemoved(media, addedListeners);
      } finally {
        await closeServer(server);
      }
    });

    it('should not leak listeners when a Readable part emits error synchronously inside _read()', async () => {
      // Test both when signal abort synchronously destroys multipartStream
      // (exercising the post-read `destroyed` guard) and when it does not
      // (exercising the post-read `earlyErrors.get(stream)` guard).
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

        const requestStub = authClientStub.request as sinon.SinonStub;
        requestStub.callsFake(async (opts: GaxiosOptions) => {
          const body = opts.body as unknown as Readable;
          if (destroyOnAbort) {
            opts.signal?.addEventListener('abort', () => {
              body.destroy(opts.signal?.reason as Error);
            });
          }
          for await (const chunk of body) {
            assert.ok(chunk);
          }
          if (opts.signal?.aborted) {
            throw opts.signal.reason;
          }
          return {status: 200, data: {}, headers: new Headers()};
        });

        try {
          let reqPromise!: Promise<GaxiosResponse>;
          const addedListeners = captureAddedListeners(
            syncErrStream,
            ['error', 'close', 'end'],
            () => {
              reqPromise = transport.makeRequest({
                url: '/upload',
                method: 'POST',
                responseType: 'json',
                multipart: [
                  {
                    headers: new Headers({'Content-Type': 'application/json'}),
                    content: '{}',
                  },
                  {
                    headers: new Headers({
                      'Content-Type': 'application/octet-stream',
                    }),
                    content: syncErrStream,
                  },
                ],
              });
            },
          );

          await assert.rejects(reqPromise, err => err === syncErr);
          assert.strictEqual(readCalled, true);
          assertListenersRemoved(syncErrStream, addedListeners);
        } finally {
          syncErrStream.destroy();
        }
      }
    });

    it('should abort a streaming multipart upload across >64 KiB chunks when the caller AbortSignal aborts mid-upload', async () => {
      let resolveEnoughData!: () => void;
      const enoughDataReceived = new Promise<void>(resolve => {
        resolveEnoughData = resolve;
      });
      let serverSawEnd = false;
      let serverBytes = 0;

      const {server, endpoint} = await startServer((req, res) => {
        req.on('data', (chunk: Buffer) => {
          serverBytes += chunk.length;
          if (serverBytes >= 16 * 1024) {
            resolveEnoughData();
          }
        });
        req.on('end', () => {
          serverSawEnd = true;
          res.writeHead(200, {'Content-Type': 'application/json'});
          res.end('{}');
        });
      });

      const media = new PassThrough();
      try {
        const liveTransport = createLiveTransport(endpoint);
        const controller = new AbortController();

        let reqPromise!: Promise<GaxiosResponse>;
        const addedListeners = captureAddedListeners(
          media,
          ['error', 'close', 'end'],
          () => {
            reqPromise = liveTransport.makeRequest({
              url: '/upload',
              method: 'POST',
              responseType: 'json',
              signal: controller.signal,
              multipart: [
                {
                  headers: new Headers({'Content-Type': 'application/json'}),
                  content: '{}',
                },
                {
                  headers: new Headers({
                    'Content-Type': 'application/octet-stream',
                  }),
                  content: media,
                },
              ],
            });
          },
        );

        // Write >64 KiB across multiple chunks to exceed highWaterMark and
        // exercise mid-drain pauses in readReadablePart.
        const chunkSize = 32 * 1024;
        for (let i = 0; i < 4; i++) {
          media.write(Buffer.alloc(chunkSize, 0x61 + i));
        }
        await enoughDataReceived;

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

        assert.strictEqual(serverSawEnd, false);
        assert.strictEqual(media.destroyed, false);
        assertListenersRemoved(media, addedListeners);

        // Verify subsequent writes to media are preserved rather than dropped
        // by a lingering multipart reader.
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
          'Expected post-abort write to remain readable at end of media stream',
        );
      } finally {
        media.destroy();
        await closeServer(server);
      }
    });

    it('should reject immediately and clean up when a streaming multipart upload receives a pre-aborted caller AbortSignal', async () => {
      let serverRequestCount = 0;

      const {server, endpoint} = await startServer((_req, res) => {
        serverRequestCount++;
        res.writeHead(200, {'Content-Type': 'application/json'});
        res.end('{}');
      });

      const media = new PassThrough();
      try {
        const liveTransport = createLiveTransport(endpoint);
        const controller = new AbortController();
        const abortReason = new Error('already aborted');
        controller.abort(abortReason);

        let reqPromise!: Promise<GaxiosResponse>;
        const addedListeners = captureAddedListeners(
          media,
          ['error', 'close', 'end'],
          () => {
            reqPromise = liveTransport.makeRequest({
              url: '/upload',
              method: 'POST',
              responseType: 'json',
              signal: controller.signal,
              multipart: [
                {
                  headers: new Headers({'Content-Type': 'application/json'}),
                  content: '{}',
                },
                {
                  headers: new Headers({
                    'Content-Type': 'application/octet-stream',
                  }),
                  content: media,
                },
              ],
            });
          },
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

        assert.strictEqual(serverRequestCount, 0);
        assertListenersRemoved(media, addedListeners);
      } finally {
        media.destroy();
        await closeServer(server);
      }
    });

    it('should stream raw AsyncIterable parts incrementally and invoke iterator.return() on abort and errors', async () => {
      let resolveFirstChunk!: () => void;
      const firstChunkReceived = new Promise<void>(resolve => {
        resolveFirstChunk = resolve;
      });
      let resolveAbortChunk!: () => void;
      const abortChunkReceived = new Promise<void>(resolve => {
        resolveAbortChunk = resolve;
      });
      let requestNum = 0;
      let streamedMedia = '';

      const {server, endpoint} = await startServer((req, res) => {
        const idx = ++requestNum;
        const chunks: Buffer[] = [];
        let acc = '';
        req.on('data', (chunk: Buffer) => {
          chunks.push(chunk);
          acc += chunk.toString('utf8');
          if (idx === 1 && acc.includes('async-iter-1-')) {
            resolveFirstChunk();
          }
          if (idx === 2 && acc.includes('async-abort-1')) {
            resolveAbortChunk();
          }
        });
        req.on('end', () => {
          if (idx === 1) {
            const ctMatch =
              req.headers['content-type']?.match(UUID_BOUNDARY_REGEX);
            assert.ok(ctMatch);
            const parts = parseMultipartParts(
              Buffer.concat(chunks),
              ctMatch[1],
            );
            streamedMedia = parts[1].body.toString('utf8');
          }
          res.writeHead(200, {'Content-Type': 'application/json'});
          res.end(JSON.stringify({ok: true}));
        });
      });

      try {
        const liveTransport = createLiveTransport(endpoint);

        // 1. Happy path: raw AsyncIterable streams incrementally.
        const healthyIterable: AsyncIterable<Buffer> = {
          async *[Symbol.asyncIterator]() {
            yield Buffer.from('async-iter-1-');
            await firstChunkReceived;
            yield Buffer.from('async-iter-2');
          },
        };
        const resp = await liveTransport.makeRequest({
          url: '/upload',
          method: 'POST',
          responseType: 'json',
          multipart: [
            {
              headers: new Headers({'Content-Type': 'application/json'}),
              content: '{}',
            },
            {
              headers: new Headers({'Content-Type': 'text/plain'}),
              content: healthyIterable as unknown as Readable,
            },
          ],
        });
        assert.strictEqual(resp.status, 200);
        assert.strictEqual(streamedMedia, 'async-iter-1-async-iter-2');

        // 2. Mid-upload abort invokes iterator.return() once and tolerates
        // a synchronous throw from iterator.return() without skipping cleanup.
        let returnCalls = 0;
        let step = 0;
        const syncThrowReturnIterable: AsyncIterable<Buffer> = {
          [Symbol.asyncIterator]() {
            return {
              next() {
                step++;
                if (step === 1) {
                  return Promise.resolve({
                    done: false,
                    value: Buffer.from('async-abort-1'),
                  });
                }
                return new Promise(() => {});
              },
              return() {
                returnCalls++;
                throw new Error('sync return throw');
              },
            };
          },
        };

        const controller = new AbortController();
        const abortReason = new Error('abort async iterable');
        const abortReq = liveTransport.makeRequest({
          url: '/upload',
          method: 'POST',
          responseType: 'json',
          signal: controller.signal,
          multipart: [
            {
              headers: new Headers({'Content-Type': 'application/json'}),
              content: '{}',
            },
            {
              headers: new Headers({'Content-Type': 'text/plain'}),
              content: syncThrowReturnIterable as unknown as Readable,
            },
          ],
        });

        await abortChunkReceived;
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

        // 3. Loop error invokes iterator.return() once via finally and guards
        // a synchronous throw from iterator.return().
        let errReturnCalls = 0;
        const failingIterable: AsyncIterable<unknown> = {
          [Symbol.asyncIterator]() {
            return {
              next() {
                return Promise.reject(new Error('iter next failed'));
              },
              return() {
                errReturnCalls++;
                throw new Error('sync return throw on error');
              },
            };
          },
        };

        const failingStreamReq = liveTransport.makeRequest({
          url: '/upload',
          method: 'POST',
          responseType: 'json',
          multipart: [
            {
              headers: new Headers({'Content-Type': 'application/json'}),
              content: '{}',
            },
            {
              headers: new Headers({'Content-Type': 'text/plain'}),
              content: failingIterable as unknown as Readable,
            },
          ],
        });

        await assert.rejects(failingStreamReq, /iter next failed/);
        assert.strictEqual(errReturnCalls, 1);
      } finally {
        await closeServer(server);
      }
    });

    it('should stream legacy EventEmitter streams directly, respect early errors, and detach listeners on abort', async () => {
      let resolveFirstChunk!: () => void;
      const firstChunkReceived = new Promise<void>(resolve => {
        resolveFirstChunk = resolve;
      });
      let serverSawEnd = false;
      let serverBody = '';

      const {server, endpoint} = await startServer((req, res) => {
        req.on('data', (chunk: Buffer) => {
          serverBody += chunk.toString('utf8');
          if (serverBody.includes('legacy-chunk-1')) {
            resolveFirstChunk();
          }
        });
        req.on('end', () => {
          serverSawEnd = true;
          res.writeHead(200, {'Content-Type': 'application/json'});
          res.end('{}');
        });
      });

      // Plain EventEmitter with pipe/pause/resume (not instanceof Readable, no Symbol.asyncIterator).
      class LegacyStream extends EventEmitter {
        paused = false;
        pipe<T extends NodeJS.WritableStream>(dest: T): T {
          return dest;
        }
        pause() {
          this.paused = true;
          return this;
        }
        resume() {
          this.paused = false;
          return this;
        }
      }

      try {
        const liveTransport = createLiveTransport(endpoint);
        const legacy = new LegacyStream();
        const controller = new AbortController();

        let reqPromise!: Promise<GaxiosResponse>;
        const addedListeners = captureAddedListeners(
          legacy,
          ['error', 'close', 'end'],
          () => {
            reqPromise = liveTransport.makeRequest({
              url: '/upload',
              method: 'POST',
              responseType: 'json',
              signal: controller.signal,
              multipart: [
                {
                  headers: new Headers({'Content-Type': 'application/json'}),
                  content: '{}',
                },
                {
                  headers: new Headers({
                    'Content-Type': 'application/octet-stream',
                  }),
                  content: legacy as unknown as Readable,
                },
              ],
            });
          },
        );

        // Wait a tick for createMultipartStream to attach its 'data' listener.
        await new Promise(resolve => setImmediate(resolve));
        legacy.emit('data', Buffer.from('legacy-chunk-1'));
        await firstChunkReceived;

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

        assert.strictEqual(serverSawEnd, false);
        assert.strictEqual(legacy.paused, true);
        assertListenersRemoved(legacy, addedListeners);

        // Emitting a subsequent error on the detached legacy stream must only
        // reach the caller's own error listener (no lingering wrapper crashes).
        const laterErr = new Error('later legacy error');
        let observedLaterErr: Error | undefined;
        legacy.once('error', (err: Error) => {
          observedLaterErr = err;
        });
        legacy.emit('error', laterErr);
        assert.strictEqual(observedLaterErr, laterErr);

        // Verify early error on a legacy stream during pre-request awaits is
        // surfaced cleanly without leaking listeners.
        const auth = new GoogleAuth();
        const requestStub = sandbox.stub(auth, 'request');
        sandbox.stub(auth, 'getClient').resolves();
        sandbox.stub(auth, 'getProjectId').callsFake(async () => {
          await new Promise(resolve => setTimeout(resolve, 20));
          return 'project-id';
        });
        const delayedTransport = new StorageTransport({
          apiEndpoint: baseUrl,
          baseUrl,
          authClient: auth,
          retryOptions: {
            maxRetries: 3,
            retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
          },
          scopes: ['https://www.googleapis.com/auth/cloud-platform'],
          packageJson: {name: 'test-package', version: '1.0.0'},
        });
        const earlyLegacy = new LegacyStream();
        let earlyReqPromise!: Promise<GaxiosResponse>;
        const earlyAdded = captureAddedListeners(
          earlyLegacy,
          ['error', 'close', 'end'],
          () => {
            earlyReqPromise = delayedTransport.makeRequest({
              url: '/upload',
              method: 'POST',
              multipart: [
                {
                  headers: new Headers({'Content-Type': 'application/json'}),
                  content: '{}',
                },
                {
                  headers: new Headers({
                    'Content-Type': 'application/octet-stream',
                  }),
                  content: earlyLegacy as unknown as Readable,
                },
              ],
            });
          },
        );
        earlyLegacy.emit('error', new Error('early legacy boom'));
        await assert.rejects(earlyReqPromise, /early legacy boom/);
        assert.strictEqual(requestStub.called, false);
        assertListenersRemoved(earlyLegacy, earlyAdded);
      } finally {
        await closeServer(server);
      }
    });

    it('should detach media listeners and destroy unfinished multipartStream on early HTTP 200 response', async () => {
      const {server, endpoint} = await startServer((req, res) => {
        let received = '';
        let responded = false;
        req.on('data', (chunk: Buffer) => {
          if (responded) {
            return;
          }
          received += chunk.toString('utf8');
          if (received.includes('early-200-chunk')) {
            responded = true;
            res.writeHead(200, {'Content-Type': 'application/json'});
            res.end(JSON.stringify({name: 'early.txt'}));
          }
        });
      });

      const media = new PassThrough();
      try {
        const liveTransport = createLiveTransport(endpoint);
        let reqPromise!: Promise<GaxiosResponse<{name: string}>>;
        const addedListeners = captureAddedListeners(
          media,
          ['error', 'close', 'end'],
          () => {
            reqPromise = liveTransport.makeRequest<{name: string}>({
              url: '/upload',
              method: 'POST',
              responseType: 'json',
              multipart: [
                {
                  headers: new Headers({'Content-Type': 'application/json'}),
                  content: '{}',
                },
                {
                  headers: new Headers({
                    'Content-Type': 'application/octet-stream',
                  }),
                  content: media,
                },
              ],
            });
          },
        );

        media.write(Buffer.from('early-200-chunk'));
        const resp = await reqPromise;

        assert.strictEqual(resp.status, 200);
        assert.strictEqual(resp.data.name, 'early.txt');
        assert.strictEqual(media.destroyed, false);
        assertListenersRemoved(media, addedListeners);

        const nextChunk = Buffer.from('post-early-200');
        media.write(nextChunk);
        assert.deepStrictEqual(media.read(), nextChunk);

        // Also verify via stubbed transport that resolves 200 without draining
        // opts.body so finally's multipartStream.destroy() is deterministically covered.
        const stubMedia = new PassThrough();
        let capturedBody: Readable | undefined;
        const requestStub = authClientStub.request as sinon.SinonStub;
        requestStub.callsFake(async (opts: GaxiosOptions) => {
          capturedBody = opts.body as unknown as Readable;
          stubMedia.write(Buffer.from('stub-early-200'));
          await new Promise<void>(resolve => {
            const onData = (chunk: Buffer) => {
              if (chunk.toString('utf8').includes('stub-early-200')) {
                capturedBody!.removeListener('data', onData);
                capturedBody!.pause();
                resolve();
              }
            };
            capturedBody!.on('data', onData);
          });
          return {
            status: 200,
            data: {name: 'stub-early.txt'},
            headers: new Headers(),
          };
        });

        let stubReqPromise!: Promise<GaxiosResponse>;
        const stubAdded = captureAddedListeners(
          stubMedia,
          ['error', 'close', 'end'],
          () => {
            stubReqPromise = transport.makeRequest({
              url: '/upload',
              method: 'POST',
              multipart: [
                {
                  headers: new Headers({'Content-Type': 'application/json'}),
                  content: '{}',
                },
                {
                  headers: new Headers({
                    'Content-Type': 'application/octet-stream',
                  }),
                  content: stubMedia,
                },
              ],
            });
          },
        );

        const stubResp = await stubReqPromise;
        assert.strictEqual(stubResp.status, 200);
        assert.ok(capturedBody instanceof Readable);
        assert.strictEqual(capturedBody.destroyed, true);
        assert.strictEqual(stubMedia.destroyed, false);
        assertListenersRemoved(stubMedia, stubAdded);
        stubMedia.destroy();
      } finally {
        media.destroy();
        await closeServer(server);
      }
    });

    it('should clean up multipartStream and part listeners when synchronous request setup throws', async () => {
      const media = new PassThrough();
      try {
        let reqPromise!: Promise<GaxiosResponse>;
        const addedListeners = captureAddedListeners(
          media,
          ['error', 'close', 'end'],
          () => {
            reqPromise = transport.makeRequest({
              url: '/upload',
              method: 'POST',
              // Triggers synchronous TypeError inside AbortSignal.any() after
              // multipartStream has been created.
              signal: {} as unknown as AbortSignal,
              multipart: [
                {
                  headers: new Headers({'Content-Type': 'application/json'}),
                  content: '{}',
                },
                {
                  headers: new Headers({
                    'Content-Type': 'application/octet-stream',
                  }),
                  content: media,
                },
              ],
            });
          },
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

    it('should reject without calling authClient.request if a stream part errors during pre-request awaits', async () => {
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

      const delayedTransport = new StorageTransport({
        apiEndpoint: baseUrl,
        baseUrl,
        authClient: auth,
        retryOptions: {
          maxRetries: 3,
          retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
        },
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
        packageJson: {name: 'test-package', version: '1.0.0'},
      });

      const media = new PassThrough();
      let reqPromise!: Promise<GaxiosResponse>;
      const addedListeners = captureAddedListeners(
        media,
        ['error', 'close', 'end'],
        () => {
          reqPromise = delayedTransport.makeRequest({
            url: '/upload',
            method: 'POST',
            multipart: [
              {
                headers: new Headers({'Content-Type': 'application/json'}),
                content: '{}',
              },
              {
                headers: new Headers({
                  'Content-Type': 'application/octet-stream',
                }),
                content: media,
              },
            ],
          });
        },
      );

      media.destroy(new Error('early stream failure'));

      await assert.rejects(reqPromise, /early stream failure/);
      assert.strictEqual(requestStub.called, false);
      assertListenersRemoved(media, addedListeners);
    });

    it('should disable gaxios retries on stream bodies while preserving hasPrecondition and setting byte-mode Readable', async () => {
      const requestStub = authClientStub.request as sinon.SinonStub;
      requestStub.resolves({data: {}, headers: new Map()});

      const media = new PassThrough();
      media.end('hello');

      const originalMultipart = [
        {
          headers: new Headers({'Content-Type': 'application/json'}),
          content: '{}',
        },
        {
          headers: new Headers({'Content-Type': 'text/plain'}),
          content: media,
        },
      ];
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
      // Verify caller's reqOpts was not mutated.
      assert.strictEqual(reqOpts.multipart, originalMultipart);
    });

    it('should redact sensitive headers cleanly on streaming multipart early 403 errors', async () => {
      const {server, endpoint} = await startServer((req, res) => {
        let received = '';
        let responded = false;
        req.on('data', (chunk: Buffer) => {
          if (responded) {
            return;
          }
          received += chunk.toString('utf8');
          if (received.includes('early-403-chunk')) {
            responded = true;
            res.writeHead(403, {'Content-Type': 'application/json'});
            res.end(
              JSON.stringify({error: {code: 403, message: 'Access Denied'}}),
            );
          }
        });
      });

      const media = new PassThrough();
      try {
        const liveTransport = createLiveTransport(endpoint);
        let streamReq!: Promise<GaxiosResponse>;
        const addedListeners = captureAddedListeners(
          media,
          ['error', 'close', 'end'],
          () => {
            streamReq = liveTransport.makeRequest({
              url: '/upload-stream?token=secret-query-token',
              method: 'POST',
              responseType: 'json',
              multipart: [
                {
                  headers: new Headers({'Content-Type': 'application/json'}),
                  content: '{}',
                },
                {
                  headers: new Headers({
                    'Content-Type': 'application/octet-stream',
                  }),
                  content: media,
                },
              ],
            });
          },
        );
        media.write(Buffer.from('early-403-chunk'));

        await assert.rejects(streamReq, (err: GaxiosError) => {
          assert.strictEqual(err.code, 403);
          assert.strictEqual(err.message, 'Access Denied');
          const authHeader = err.config?.headers?.get('authorization');
          assert.ok(authHeader && authHeader.includes('REDACTED'));
          assert.ok(
            err.config?.url?.searchParams.get('token')?.includes('REDACTED'),
          );
          return true;
        });
        assertListenersRemoved(media, addedListeners);
      } finally {
        media.destroy();
        await closeServer(server);
      }
    });

    it('should redact sensitive headers without blocking the event loop on large binary error paths', async () => {
      let bufferResponseSentAt = 0;

      const {server, endpoint} = await startServer((req, res) => {
        // Drain the full request body before replying so closing the socket
        // with unread bytes does not trigger TCP RST (ECONNRESET) on Windows.
        req.resume();
        req.once('end', () => {
          bufferResponseSentAt = Date.now();
          res.writeHead(403, {'Content-Type': 'application/json'});
          res.end(
            JSON.stringify({error: {code: 403, message: 'Access Denied'}}),
          );
        });
      });

      try {
        const liveTransport = createLiveTransport(endpoint);
        const largeBuf = Buffer.alloc(64 * 1024 * 1024);
        await assert.rejects(
          liveTransport.makeRequest({
            url: '/upload-buffer?token=secret-buf-token',
            method: 'POST',
            body: largeBuf,
            maxRetries: 0,
            responseType: 'json',
          }),
          (err: GaxiosError) => {
            assert.strictEqual(err.code, 403);
            const authHeader = err.config?.headers?.get('authorization');
            assert.ok(authHeader && authHeader.includes('REDACTED'));
            assert.ok(
              err.config?.url?.searchParams.get('token')?.includes('REDACTED'),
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
      } finally {
        await closeServer(server);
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

      for (const [thrownErr, expectedResp] of [
        [domErr, undefined],
        [frozenErr, frozenResponse],
        [circularErr, circularResponse],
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
        assert.strictEqual(capturedErr, thrownErr);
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

    it('should still enrich writable fields when error code is read-only', async () => {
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
      assert.strictEqual(capturedErr!.code, 'READ_ONLY');
      assert.deepStrictEqual(capturedErr!.errors, apiErrors);
      assert.strictEqual(capturedErr!.message, 'Conflict details');
      assert.strictEqual(unhandledRejections.length, 0);
    });

    it('should still enrich writable fields when error errors is read-only', async () => {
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
      assert.strictEqual(capturedErr!.errors, originalErrors);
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
