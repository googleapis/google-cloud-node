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
import {Readable} from 'stream';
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

  describe('universe domain', () => {
    const OTHER_UNIVERSE = 'example-universe.test';
    const MISMATCH =
      /does not match the universe domain found in the credentials/;
    const CUSTOM_ENDPOINT_HINT =
      /Setting apiEndpoint does not configure the universe domain; also set universeDomain or GOOGLE_CLOUD_UNIVERSE_DOMAIN alongside apiEndpoint\./;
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
        showCustomEndpointHint?: boolean;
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
            'The configured universe domain (googleapis.com) does not match the universe domain found in the credentials (example-universe.test). ' +
              "If you haven't configured the universe domain explicitly, googleapis.com is the default.",
          );
          assert.strictEqual(err.message.includes('apiEndpoint'), false);
          return true;
        },
      );
      assert.strictEqual(projectIdStub.called, false);
      assert.strictEqual(requestStub.called, false);
    });

    it('should include custom-endpoint guidance hint when a custom apiEndpoint is configured and no universeDomain is set', async () => {
      const {auth, requestStub} = createAuth();
      const customTransport = createTransport(auth, undefined, {
        apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
        baseUrl: `https://storage.${OTHER_UNIVERSE}/storage/v1`,
      });

      await assert.rejects(
        customTransport.makeRequest({url: '/bucket/object'}),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.match(err.message, CUSTOM_ENDPOINT_HINT);
          return true;
        },
      );
      assert.strictEqual(requestStub.called, false);
    });

    it('should omit custom-endpoint guidance hint when universeDomain is configured alongside custom apiEndpoint', async () => {
      const {auth} = createAuth();
      const customTransport = createTransport(auth, 'another-universe.test', {
        apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
        baseUrl: `https://storage.${OTHER_UNIVERSE}/storage/v1`,
      });

      await assert.rejects(
        customTransport.makeRequest({url: '/bucket/object'}),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.strictEqual(err.message.includes('apiEndpoint'), false);
          return true;
        },
      );
    });

    it('should omit custom-endpoint guidance hint when showCustomEndpointHint is false', async () => {
      const {auth} = createAuth();
      const transportNoHint = createTransport(auth, undefined, {
        apiEndpoint: `https://storage.${OTHER_UNIVERSE}`,
        baseUrl: `https://storage.${OTHER_UNIVERSE}/storage/v1`,
        showCustomEndpointHint: false,
      });

      await assert.rejects(
        transportNoHint.makeRequest({url: '/bucket/object'}),
        (err: Error) => {
          assert.match(err.message, MISMATCH);
          assert.strictEqual(err.message.includes('apiEndpoint'), false);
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
          assert.match(err.message, MISMATCH);
          assert.match(err.message, CUSTOM_ENDPOINT_HINT);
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
          assert.match(err.message, MISMATCH);
          assert.match(
            err.message,
            /The configured universe domain \(googleapis\.com\)/,
          );
          return true;
        },
      );
      assert.strictEqual(requestStub.called, false);
    });

    it('should reject conflicting clientOptions.universeDomain', () => {
      assert.throws(
        () =>
          createTransport(undefined, 'googleapis.com', {
            clientOptions: {universeDomain: OTHER_UNIVERSE},
            credentials: defaultCredentials,
          }),
        /The configured universe domain \(googleapis\.com\) does not match the universe domain in clientOptions \(example-universe\.test\)\./,
      );
    });

    it('should reject conflicting clientOptions.universe_domain', () => {
      assert.throws(
        () =>
          createTransport(undefined, 'googleapis.com', {
            clientOptions: {universe_domain: OTHER_UNIVERSE},
            credentials: defaultCredentials,
          }),
        /The configured universe domain \(googleapis\.com\) does not match the universe domain in clientOptions \(example-universe\.test\)\./,
      );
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

    it('should verify the credentials on every request', async () => {
      const {auth, requestStub} = createAuth();
      const transport = createTransport(auth, OTHER_UNIVERSE);
      await transport.makeRequest({url: '/bucket/object'});

      transport.authClient = new GoogleAuth({
        credentials: {...credentials, universe_domain: 'googleapis.com'},
      });

      await assert.rejects(
        transport.makeRequest({url: '/bucket/object'}),
        MISMATCH,
      );
      assert.strictEqual(requestStub.calledOnce, true);
    });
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

      const requestStub = authClientStub.request as sinon.SinonStub;
      requestStub.rejects(gaxiosError);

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

    it('should invoke callback once and emit no unhandled rejection when return value is ignored', async () => {
      const response = {
        status: 500,
        data: {error: {code: 500, message: 'Internal Error'}},
        headers: new Headers(),
      } as unknown as GaxiosResponse;
      const gaxiosError = new GaxiosError(
        'Internal Error',
        {} as GaxiosOptionsPrepared,
        response,
      );
      gaxiosError.status = 500;
      (authClientStub.request as sinon.SinonStub).rejects(gaxiosError);

      let calls = 0;
      let capturedErr: GaxiosError | null = null;

      await new Promise<void>(resolve => {
        void transport.makeRequest({url: '/b/my-bucket'}, err => {
          calls++;
          capturedErr = err;
          resolve();
        });
      });
      await flushMacroTask();

      assert.strictEqual(calls, 1);
      assert.strictEqual(capturedErr, gaxiosError);
      assert.strictEqual(unhandledRejections.length, 0);
    });

    it('should invoke callback once and not reject on synchronous error', async () => {
      const syncErr = new Error('Synchronous transport failure');
      (authClientStub.request as sinon.SinonStub).throws(syncErr);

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
      assert.strictEqual(capturedErr, syncErr);
      assert.strictEqual(capturedData, null);
      assert.strictEqual(capturedResp, undefined);
      assert.strictEqual(unhandledRejections.length, 0);
    });

    it('should invoke callback once and not reject when assertUniverseDomain fails', async () => {
      const mismatchedAuth = new GoogleAuth({
        credentials: {
          type: 'service_account',
          client_email: 'test@example.iam.gserviceaccount.com',
          private_key: 'not-a-real-key',
          universe_domain: 'example-universe.test',
        },
      });
      const requestStub = sandbox.stub(mismatchedAuth, 'request');
      const mismatchedTransport = new StorageTransport({
        apiEndpoint: baseUrl,
        baseUrl,
        authClient: mismatchedAuth,
        projectId: 'project-id',
        retryOptions: {autoRetry: false},
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
        packageJson: {name: 'test-package', version: '1.0.0'},
      });

      let calls = 0;
      let capturedErr: GaxiosError | null = null as GaxiosError | null;
      let capturedData: unknown;
      let capturedResp: GaxiosResponse | undefined;

      const result = await mismatchedTransport.makeRequest(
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
      assert.match(
        capturedErr!.message,
        /does not match the universe domain found in the credentials/,
      );
      assert.strictEqual(capturedData, null);
      assert.strictEqual(capturedResp, undefined);
      assert.strictEqual(requestStub.called, false);
      assert.strictEqual(unhandledRejections.length, 0);
    });

    it('should invoke callback once and not reject when getProjectId fails', async () => {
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
      assert.strictEqual(requestStub.called, false);
      assert.strictEqual(unhandledRejections.length, 0);
    });

    it('should invoke callback once and not reject when multipart stream errors', async () => {
      const streamErr = new Error('Multipart read stream failure');
      const failingStream = new Readable({
        read() {
          this.destroy(streamErr);
        },
      });

      let calls = 0;
      let capturedErr: GaxiosError | null = null;

      const result = await transport.makeRequest(
        {
          method: 'POST',
          url: '/upload/storage/v1/b/my-bucket/o',
          multipart: [
            {
              headers: new Headers({
                'Content-Type': 'application/octet-stream',
              }),
              content: failingStream,
            },
          ],
        } as StorageRequestOptions,
        err => {
          calls++;
          capturedErr = err;
        },
      );
      await flushMacroTask();

      assert.strictEqual(result, undefined);
      assert.strictEqual(calls, 1);
      assert.strictEqual(capturedErr, streamErr);
      assert.strictEqual(unhandledRejections.length, 0);
    });

    it('should not invoke error callback path when success callback throws synchronously', async () => {
      const response = {
        data: {id: 'my-bucket'},
        headers: new Headers(),
        status: 200,
        statusText: 'OK',
      };
      (authClientStub.request as sinon.SinonStub).resolves(response);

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

    it('should invoke callback once with decorated metadata on success', async () => {
      const headers = new Headers({'x-test': '1'});
      const response = {
        data: {id: 'my-bucket'},
        headers,
        status: 200,
        statusText: 'OK',
      } as unknown as GaxiosResponse<{id: string}>;
      (authClientStub.request as sinon.SinonStub).resolves(response);

      let calls = 0;
      let capturedErr: GaxiosError | null = null;
      let capturedData:
        ({id: string; headers?: Headers; status?: number} | null) | undefined;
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
      assert.strictEqual(capturedData?.id, 'my-bucket');
      assert.strictEqual(capturedData?.headers, headers);
      assert.strictEqual(capturedData?.status, 200);
      assert.strictEqual(
        Object.prototype.propertyIsEnumerable.call(capturedData, 'headers'),
        false,
      );
      assert.strictEqual(capturedResp, response);
      assert.strictEqual(unhandledRejections.length, 0);
    });

    it('should invoke callback once when response data is frozen', async () => {
      const frozenData = Object.freeze({id: 'frozen-bucket'});
      const response = {
        data: frozenData,
        headers: new Headers(),
        status: 200,
        statusText: 'OK',
      } as unknown as GaxiosResponse<{id: string}>;
      (authClientStub.request as sinon.SinonStub).resolves(response);

      let calls = 0;
      let capturedData: {id: string} | null | undefined;
      const result = await transport.makeRequest<{id: string}>(
        {url: '/b/frozen-bucket'},
        (err, data) => {
          calls++;
          assert.strictEqual(err, null);
          capturedData = data;
        },
      );
      await flushMacroTask();

      assert.strictEqual(result, undefined);
      assert.strictEqual(calls, 1);
      assert.strictEqual(capturedData, frozenData);
      assert.strictEqual(unhandledRejections.length, 0);
    });

    it('should invoke callback once when rejected error is frozen', async () => {
      const frozenErr = Object.freeze(
        Object.assign(new Error('Frozen failure'), {
          response: {
            status: 500,
            data: {error: {message: 'Server Error'}},
          },
        }),
      );
      (authClientStub.request as sinon.SinonStub).rejects(frozenErr);

      let calls = 0;
      let capturedErr: GaxiosError | null = null as GaxiosError | null;
      let capturedResp: GaxiosResponse | undefined;
      const result = await transport.makeRequest(
        {url: '/b/my-bucket'},
        (err, _data, resp) => {
          calls++;
          capturedErr = err;
          capturedResp = resp;
        },
      );
      await flushMacroTask();

      assert.strictEqual(result, undefined);
      assert.strictEqual(calls, 1);
      assert.strictEqual(capturedErr, frozenErr);
      assert.strictEqual(capturedResp, frozenErr.response);
      assert.strictEqual(unhandledRejections.length, 0);
    });

    it('should invoke error callback once when error callback throws synchronously', async () => {
      const requestErr = new Error('Request failed');
      const callbackErr = new Error('User error callback threw');
      (authClientStub.request as sinon.SinonStub).rejects(requestErr);

      let calls = 0;
      await assert.rejects(
        transport.makeRequest({url: '/b/my-bucket'}, err => {
          calls++;
          assert.strictEqual(err, requestErr);
          throw callbackErr;
        }),
        callbackErr,
      );

      assert.strictEqual(calls, 1);
    });

    it('should normalize falsy rejected values to an Error in callback mode', async () => {
      (authClientStub.request as sinon.SinonStub).callsFake(() =>
        Promise.reject(undefined),
      );

      let calls = 0;
      let capturedErr: GaxiosError | null = null as GaxiosError | null;
      const result = await transport.makeRequest({url: '/b/my-bucket'}, err => {
        calls++;
        capturedErr = err;
      });
      await flushMacroTask();

      assert.strictEqual(result, undefined);
      assert.strictEqual(calls, 1);
      assert.ok(capturedErr instanceof Error);
      assert.strictEqual(unhandledRejections.length, 0);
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
