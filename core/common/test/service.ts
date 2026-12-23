// Copyright 2015 Google LLC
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
import {describe, it, before, beforeEach, after} from 'mocha';
import * as extend from 'extend';
import {proxyquire} from 'google-test-utils';
import {Request} from 'teeny-request';
import {AuthClient, GoogleAuth, OAuth2Client} from 'google-auth-library';

import {Interceptor} from '../src';
import {
  DEFAULT_PROJECT_ID_TOKEN,
  ServiceConfig,
  ServiceOptions,
} from '../src/service';
import {
  BodyResponseCallback,
  DecorateRequestOptions,
  MakeAuthenticatedRequest,
  MakeAuthenticatedRequestFactoryConfig,
  util,
  Util,
} from '../src/util';

proxyquire.noPreserveCache();

const fakeCfg = {} as ServiceConfig;

const makeAuthRequestFactoryCache = util.makeAuthenticatedRequestFactory;
let makeAuthenticatedRequestFactoryOverride:
  | null
  | ((
      config: MakeAuthenticatedRequestFactoryConfig,
    ) => MakeAuthenticatedRequest);

util.makeAuthenticatedRequestFactory = function (
  this: Util,
  config: MakeAuthenticatedRequestFactoryConfig,
) {
  if (makeAuthenticatedRequestFactoryOverride) {
    return makeAuthenticatedRequestFactoryOverride.call(this, config);
  }
  return makeAuthRequestFactoryCache.call(this, config);
};

describe('Service', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let service: any;
  const Service = proxyquire('../src/service', {
    './util': util,
  }).Service;

  const CONFIG = {
    scopes: [],
    baseUrl: 'base-url',
    projectIdRequired: false,
    apiEndpoint: 'common.endpoint.local',
    packageJson: {
      name: '@google-cloud/service',
      version: '0.2.0',
    },
  };

  const OPTIONS = {
    authClient: new GoogleAuth(),
    credentials: {},
    keyFile: {},
    email: 'email',
    projectId: 'project-id',
    token: 'token',
  } as ServiceOptions;

  beforeEach(() => {
    makeAuthenticatedRequestFactoryOverride = null;
    service = new Service(CONFIG, OPTIONS);
  });

  describe('instantiation', () => {
    it('should not require options', () => {
      assert.doesNotThrow(() => {
        new Service(CONFIG);
      });
    });

    it('should create an authenticated request factory', () => {
      const authenticatedRequest = {} as MakeAuthenticatedRequest;

      makeAuthenticatedRequestFactoryOverride = (
        config: MakeAuthenticatedRequestFactoryConfig,
      ) => {
        const expectedConfig = extend({}, CONFIG, {
          authClient: OPTIONS.authClient,
          credentials: OPTIONS.credentials,
          keyFile: OPTIONS.keyFilename,
          email: OPTIONS.email,
          projectIdRequired: CONFIG.projectIdRequired,
          projectId: OPTIONS.projectId,
          token: OPTIONS.token,
          universeDomain: 'googleapis.com',
        });

        assert.deepStrictEqual(config, expectedConfig);

        return authenticatedRequest;
      };

      const svc = new Service(CONFIG, OPTIONS);
      assert.strictEqual(svc.makeAuthenticatedRequest, authenticatedRequest);
    });

    it('should localize the authClient', () => {
      const authClient = {};
      makeAuthenticatedRequestFactoryOverride = () => {
        return {
          authClient,
        } as MakeAuthenticatedRequest;
      };
      const service = new Service(CONFIG, OPTIONS);
      assert.strictEqual(service.authClient, authClient);
    });

    it('should localize the provided authClient', () => {
      const service = new Service(CONFIG, OPTIONS);
      assert.strictEqual(service.authClient, OPTIONS.authClient);
    });

    describe('`AuthClient` support', () => {
      // Using a custom `AuthClient` to ensure any `AuthClient` would work
      class CustomAuthClient extends AuthClient {
        async getAccessToken() {
          return {token: '', res: undefined};
        }

        async getRequestHeaders() {
          return {} as Headers;
        }

        request = OAuth2Client.prototype.request.bind(this);
      }

      it('should accept an `AuthClient` passed to config', async () => {
        const authClient = new CustomAuthClient();
        const serviceObject = new Service({...CONFIG, authClient});

        // The custom `AuthClient` should be passed to `GoogleAuth` and used internally
        const client = await serviceObject.authClient.getClient();

        assert.strictEqual(client, authClient);
      });

      it('should accept an `AuthClient` passed to options', async () => {
        const authClient = new CustomAuthClient();
        const serviceObject = new Service(CONFIG, {authClient});

        // The custom `AuthClient` should be passed to `GoogleAuth` and used internally
        const client = await serviceObject.authClient.getClient();

        assert.strictEqual(client, authClient);
      });
    });

    it('should localize the baseUrl', () => {
      assert.strictEqual(service.baseUrl, CONFIG.baseUrl);
    });

    it('should localize the apiEndpoint', () => {
      assert.strictEqual(service.apiEndpoint, CONFIG.apiEndpoint);
    });

    describe('universeDomain', () => {
      let savedEnv: string | undefined;

      before(() => {
        savedEnv = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      });

      beforeEach(() => {
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      });

      after(() => {
        if (savedEnv === undefined) {
          delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
        } else {
          process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = savedEnv;
        }
      });

      it('should default universeDomain to googleapis.com', () => {
        assert.strictEqual(service.universeDomain, 'googleapis.com');
      });

      it('should use GOOGLE_CLOUD_UNIVERSE_DOMAIN when option is unset', () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env.example.com';
        const svc = new Service(CONFIG);
        assert.strictEqual(svc.universeDomain, 'env.example.com');
      });

      it('should prefer options.universeDomain over GOOGLE_CLOUD_UNIVERSE_DOMAIN', () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env.example.com';
        const svc = new Service(CONFIG, {universeDomain: 'opt.example.com'});
        assert.strictEqual(svc.universeDomain, 'opt.example.com');
      });

      it('should reject an explicit empty universeDomain instead of falling back', () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env.example.com';
        assert.throws(
          () => new Service(CONFIG, {universeDomain: ''}),
          /universe domain cannot be empty/,
        );
      });

      it('should treat an empty GOOGLE_CLOUD_UNIVERSE_DOMAIN env var as unset', () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '';
        const svc = new Service(CONFIG);
        assert.strictEqual(svc.universeDomain, 'googleapis.com');
      });

      it('should not rewrite config.apiEndpoint or config.baseUrl when universeDomain is set', () => {
        const svc = new Service(
          {
            ...CONFIG,
            apiEndpoint: 'dns.googleapis.com',
            baseUrl: 'https://dns.googleapis.com/dns/v1',
          },
          {universeDomain: 'example.com'},
        );
        assert.strictEqual(svc.universeDomain, 'example.com');
        assert.strictEqual(svc.apiEndpoint, 'dns.googleapis.com');
        assert.strictEqual(svc.baseUrl, 'https://dns.googleapis.com/dns/v1');
      });

      it('should allow subclasses to override universeDomain with a getter', () => {
        class SubService extends Service {
          private _universeDomain: string;
          constructor(config: ServiceConfig, options?: ServiceOptions) {
            super(config, options);
            this._universeDomain = options?.universeDomain || 'googleapis.com';
          }
          get universeDomain() {
            return this._universeDomain;
          }
        }

        const svc = new SubService(CONFIG, {universeDomain: 'sub.example.com'});
        assert.strictEqual(svc.universeDomain, 'sub.example.com');
      });
    });

    it('should default the timeout to undefined', () => {
      assert.strictEqual(service.timeout, undefined);
    });

    it('should localize the timeout', () => {
      const timeout = 10000;
      const options = extend({}, OPTIONS, {timeout});
      const service = new Service(fakeCfg, options);
      assert.strictEqual(service.timeout, timeout);
    });

    it('should localize the getCredentials method', () => {
      function getCredentials() {}

      makeAuthenticatedRequestFactoryOverride = () => {
        return {
          authClient: {},
          getCredentials,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any;
      };

      const service = new Service(CONFIG, OPTIONS);
      assert.strictEqual(service.getCredentials, getCredentials);
    });

    it('should default globalInterceptors to an empty array', () => {
      assert.deepStrictEqual(service.globalInterceptors, []);
    });

    it('should preserve the original global interceptors', () => {
      const globalInterceptors: Interceptor[] = [];
      const options = extend({}, OPTIONS);
      options.interceptors_ = globalInterceptors;
      const service = new Service(fakeCfg, options);
      assert.strictEqual(service.globalInterceptors, globalInterceptors);
    });

    it('should default interceptors to an empty array', () => {
      assert.deepStrictEqual(service.interceptors, []);
    });

    it('should localize package.json', () => {
      assert.strictEqual(service.packageJson, CONFIG.packageJson);
    });

    it('should localize the projectId', () => {
      assert.strictEqual(service.projectId, OPTIONS.projectId);
    });

    it('should default projectId with placeholder', () => {
      const service = new Service(fakeCfg, {});
      assert.strictEqual(service.projectId, DEFAULT_PROJECT_ID_TOKEN);
    });

    it('should localize the projectIdRequired', () => {
      assert.strictEqual(service.projectIdRequired, CONFIG.projectIdRequired);
    });

    it('should default projectIdRequired to true', () => {
      const service = new Service(fakeCfg, OPTIONS);
      assert.strictEqual(service.projectIdRequired, true);
    });

    it('should disable forever agent for Cloud Function envs', () => {
      process.env.FUNCTION_NAME = 'cloud-function-name';
      const service = new Service(CONFIG, OPTIONS);
      delete process.env.FUNCTION_NAME;

      const interceptor = service.interceptors[0];

      const modifiedReqOpts = interceptor.request({forever: true});
      assert.strictEqual(modifiedReqOpts.forever, false);
    });
  });

  describe('getRequestInterceptors', () => {
    it('should call the request interceptors in order', () => {
      // Called first.
      service.globalInterceptors.push({
        request(reqOpts: {order: string}) {
          reqOpts.order = '1';
          return reqOpts;
        },
      });

      // Called third.
      service.interceptors.push({
        request(reqOpts: {order: string}) {
          reqOpts.order += '3';
          return reqOpts;
        },
      });

      // Called second.
      service.globalInterceptors.push({
        request(reqOpts: {order: string}) {
          reqOpts.order += '2';
          return reqOpts;
        },
      });

      // Called fourth.
      service.interceptors.push({
        request(reqOpts: {order: string}) {
          reqOpts.order += '4';
          return reqOpts;
        },
      });

      const reqOpts: {order?: string} = {};
      const requestInterceptors = service.getRequestInterceptors();
      requestInterceptors.forEach((requestInterceptor: Function) => {
        Object.assign(reqOpts, requestInterceptor(reqOpts));
      });
      assert.strictEqual(reqOpts.order, '1234');
    });

    it('should not affect original interceptor arrays', () => {
      function request(reqOpts: DecorateRequestOptions) {
        return reqOpts;
      }

      service.globalInterceptors = [{request}];
      service.interceptors = [{request}];

      const originalGlobalInterceptors = [].slice.call(
        service.globalInterceptors,
      );
      const originalLocalInterceptors = [].slice.call(service.interceptors);

      service.getRequestInterceptors();

      assert.deepStrictEqual(
        service.globalInterceptors,
        originalGlobalInterceptors,
      );
      assert.deepStrictEqual(service.interceptors, originalLocalInterceptors);
    });

    it('should not call unrelated interceptors', () => {
      service.interceptors.push({
        anotherInterceptor() {
          throw new Error('Unrelated interceptor was called.');
        },
        request() {
          return {};
        },
      });

      const requestInterceptors = service.getRequestInterceptors();
      requestInterceptors.forEach((requestInterceptor: Function) => {
        requestInterceptor();
      });
    });
  });

  describe('getProjectId', () => {
    it('should get the project ID from the auth client', done => {
      service.authClient = {
        getProjectId() {
          done();
        },
      };

      service.getProjectId(assert.ifError);
    });

    it('should return error from auth client', done => {
      const error = new Error('Error.');

      service.authClient = {
        async getProjectId() {
          throw error;
        },
      };

      service.getProjectId((err: Error) => {
        assert.strictEqual(err, error);
        done();
      });
    });

    it('should update and return the project ID if found', done => {
      const service = new Service(fakeCfg, {});
      const projectId = 'detected-project-id';

      service.authClient = {
        async getProjectId() {
          return projectId;
        },
      };

      service.getProjectId((err: Error, projectId_: string) => {
        assert.ifError(err);
        assert.strictEqual(service.projectId, projectId);
        assert.strictEqual(projectId_, projectId);
        done();
      });
    });

    it('should return a promise if no callback is provided', () => {
      const value = {};
      service.getProjectIdAsync = () => value;
      assert.strictEqual(service.getProjectId(), value);
    });
  });

  describe('request_', () => {
    let reqOpts: DecorateRequestOptions;

    beforeEach(() => {
      reqOpts = {
        uri: 'uri',
      };
    });

    it('should compose the correct request', done => {
      const expectedUri = [service.baseUrl, reqOpts.uri].join('/');
      service.makeAuthenticatedRequest = (
        reqOpts_: DecorateRequestOptions,
        callback: BodyResponseCallback,
      ) => {
        assert.notStrictEqual(reqOpts_, reqOpts);
        assert.strictEqual(reqOpts_.uri, expectedUri);
        assert.strictEqual(reqOpts.interceptors_, undefined);
        callback(null); // done()
      };
      service.request_(reqOpts, () => done());
    });

    it('should support same-origin absolute uris', done => {
      const svc = new Service(
        extend({}, CONFIG, {baseUrl: 'https://api.example.com/v1'}),
        OPTIONS,
      );
      const expectedUri = 'https://api.example.com/v2/items';

      svc.makeAuthenticatedRequest = (reqOpts: DecorateRequestOptions) => {
        assert.strictEqual(reqOpts.uri, expectedUri);
        done();
      };

      svc.request_({uri: expectedUri}, assert.ifError);
    });

    it('should support same-origin absolute uris with default port and host case normalization', done => {
      const svc = new Service(
        extend({}, CONFIG, {baseUrl: 'https://api.example.com/v1'}),
        OPTIONS,
      );

      svc.makeAuthenticatedRequest = (reqOpts: DecorateRequestOptions) => {
        assert.strictEqual(reqOpts.uri, 'https://api.example.com/v2/items');
        done();
      };

      svc.request_(
        {uri: 'HTTPS://API.EXAMPLE.COM:443/v2/items'},
        assert.ifError,
      );
    });

    it('should support same-origin absolute uris for HTTP baseUrl endpoints', done => {
      const svc = new Service(
        extend({}, CONFIG, {baseUrl: 'http://localhost:9050/v1'}),
        OPTIONS,
      );
      const expectedUri = 'http://localhost:9050/upload/v1/items';

      svc.makeAuthenticatedRequest = (reqOpts: DecorateRequestOptions) => {
        assert.strictEqual(reqOpts.uri, expectedUri);
        done();
      };

      svc.request_({uri: expectedUri}, assert.ifError);
    });

    it('should treat http-prefixed relative paths and colon paths as relative uris', done => {
      const svc = new Service(
        extend({}, CONFIG, {baseUrl: 'https://api.example.com/v1'}),
        OPTIONS,
      );
      const seenUris: string[] = [];

      svc.makeAuthenticatedRequest = (
        reqOpts: DecorateRequestOptions,
        cb: BodyResponseCallback,
      ) => {
        seenUris.push(reqOpts.uri);
        cb(null);
      };

      svc.request_({uri: 'http-checks/123'}, (err: Error | null) => {
        assert.ifError(err);
        svc.request_({uri: 'events:report'}, (err2: Error | null) => {
          assert.ifError(err2);
          assert.deepStrictEqual(seenUris, [
            'https://api.example.com/v1/http-checks/123',
            'https://api.example.com/v1/events:report',
          ]);
          done();
        });
      });
    });

    describe('absolute URI origin validation', () => {
      const invalidCases = [
        {
          name: 'cross-origin host',
          uri: 'https://other.example.com/v1/items',
          expectedError: /does not match configured baseUrl origin/,
        },
        {
          name: 'HTTP protocol downgrade on same host',
          uri: 'http://api.example.com/v1/items',
          expectedError: /does not match configured baseUrl origin/,
        },
        {
          name: 'different port on same host',
          uri: 'https://api.example.com:8443/v1/items',
          expectedError: /does not match configured baseUrl origin/,
        },
        {
          name: 'subdomain suffix mismatch',
          uri: 'https://api.example.com.other.example/v1/items',
          expectedError: /does not match configured baseUrl origin/,
        },
        {
          name: 'userinfo host redirect',
          uri: 'https://api.example.com@other.example.com/v1/items',
          expectedError: /does not match configured baseUrl origin/,
        },
        {
          name: 'embedded credentials on same host',
          uri: 'https://user:pass@api.example.com/v1/items',
          expectedError: /must not contain embedded credentials/,
        },
        {
          name: 'uppercase HTTP scheme',
          uri: 'HTTP://other.example.com/v1/items',
          expectedError: /does not match configured baseUrl origin/,
        },
        {
          name: 'leading whitespace before scheme',
          uri: '  https://other.example.com/v1/items',
          expectedError:
            /must not contain whitespace, control characters, or backslashes/,
        },
        {
          name: 'leading whitespace before same-origin scheme',
          uri: '  https://api.example.com/v1/items',
          expectedError:
            /must not contain whitespace, control characters, or backslashes/,
        },
        {
          name: 'embedded tab in scheme',
          uri: 'ht\ttp://other.example.com/v1/items',
          expectedError:
            /must not contain whitespace, control characters, or backslashes/,
        },
        {
          name: 'backslash in same-origin URI',
          uri: 'https://api.example.com\\@other.example.com/v1/items',
          expectedError:
            /must not contain whitespace, control characters, or backslashes/,
        },
        {
          name: 'slashless http scheme',
          uri: 'http:other.example.com/v1/items',
          expectedError: /does not match configured baseUrl origin/,
        },
        {
          name: 'single-slash http scheme',
          uri: 'http:/other.example.com/v1/items',
          expectedError: /does not match configured baseUrl origin/,
        },
      ];

      for (const {name, uri, expectedError} of invalidCases) {
        it(`should reject ${name} via callback without making a request`, done => {
          const svc = new Service(
            extend({}, CONFIG, {baseUrl: 'https://api.example.com/v1'}),
            OPTIONS,
          );
          let called = false;
          svc.makeAuthenticatedRequest = () => {
            called = true;
          };

          svc.request_({uri}, (err: Error | null) => {
            assert(err instanceof Error);
            assert.match(err.message, expectedError);
            assert.strictEqual(called, false);
            done();
          });
        });
      }

      it('should reject absolute URIs when baseUrl is not an HTTP(S) URL', done => {
        let called = false;
        service.makeAuthenticatedRequest = () => {
          called = true;
        };

        service.request_(
          {uri: 'https://api.example.com/v1/items'},
          (err: Error | null) => {
            assert(err instanceof Error);
            assert.match(err.message, /require a valid HTTP\(S\) baseUrl/);
            assert.strictEqual(called, false);
            done();
          },
        );
      });

      it('should reject relative colon-prefixed URI that alters port on a pathless baseUrl', done => {
        const svc = new Service(
          extend({}, CONFIG, {baseUrl: 'https://api.example.com'}),
          OPTIONS,
        );
        let called = false;
        svc.makeAuthenticatedRequest = () => {
          called = true;
        };

        svc.request_({uri: ':8443/items'}, (err: Error | null) => {
          assert(err instanceof Error);
          assert.match(err.message, /does not match configured baseUrl origin/);
          assert.strictEqual(called, false);
          done();
        });
      });

      it('should emit error on returned stream for cross-origin absolute URI', done => {
        const svc = new Service(
          extend({}, CONFIG, {baseUrl: 'https://api.example.com/v1'}),
          OPTIONS,
        );
        let called = false;
        svc.makeAuthenticatedRequest = () => {
          called = true;
        };

        const reqStream = svc.requestStream({
          uri: 'http://other.example.com/v1/items',
        });
        reqStream.on('error', (err: Error) => {
          assert.match(err.message, /does not match configured baseUrl origin/);
          assert.strictEqual(called, false);
          done();
        });
      });

      it('should throw when request_ is called without callback or stream mode', () => {
        const svc = new Service(
          extend({}, CONFIG, {baseUrl: 'https://api.example.com/v1'}),
          OPTIONS,
        );
        assert.throws(() => {
          svc.request_({uri: 'http://other.example.com/v1/items'});
        }, /does not match configured baseUrl origin/);
      });

      it('should reject cross-origin URI rewritten by a request interceptor', done => {
        const svc = new Service(
          extend({}, CONFIG, {baseUrl: 'https://api.example.com/v1'}),
          OPTIONS,
        );
        let called = false;
        svc.makeAuthenticatedRequest = () => {
          called = true;
        };
        svc.interceptors.push({
          request(reqOpts_: DecorateRequestOptions) {
            reqOpts_.uri = 'https://other.example.com/v1/items';
            return reqOpts_;
          },
        });

        svc.request_({uri: '/items'}, (err: Error | null) => {
          assert(err instanceof Error);
          assert.match(err.message, /does not match configured baseUrl origin/);
          assert.strictEqual(called, false);
          done();
        });
      });

      it('should allow same-origin URI rewritten by a request interceptor', done => {
        const svc = new Service(
          extend({}, CONFIG, {baseUrl: 'https://api.example.com/v1'}),
          OPTIONS,
        );
        svc.makeAuthenticatedRequest = (reqOpts_: DecorateRequestOptions) => {
          assert.strictEqual(
            reqOpts_.uri,
            'https://api.example.com/v1/projects/override/items',
          );
          done();
        };
        svc.interceptors.push({
          request(reqOpts_: DecorateRequestOptions) {
            reqOpts_.uri = reqOpts_.uri.replace(
              '/items',
              '/projects/override/items',
            );
            return reqOpts_;
          },
        });

        svc.request_({uri: '/items'}, assert.ifError);
      });
    });

    it('should trim slashes', done => {
      const reqOpts = {
        uri: '//1/2//',
      };

      const expectedUri = [service.baseUrl, '1/2'].join('/');

      service.makeAuthenticatedRequest = (reqOpts_: DecorateRequestOptions) => {
        assert.strictEqual(reqOpts_.uri, expectedUri);
        done();
      };

      service.request_(reqOpts, assert.ifError);
    });

    it('should replace path/:subpath with path:subpath', done => {
      const reqOpts = {
        uri: ':test',
      };

      const expectedUri = service.baseUrl + reqOpts.uri;
      service.makeAuthenticatedRequest = (reqOpts_: DecorateRequestOptions) => {
        assert.strictEqual(reqOpts_.uri, expectedUri);
        done();
      };
      service.request_(reqOpts, assert.ifError);
    });

    it('should not set timeout', done => {
      service.makeAuthenticatedRequest = (reqOpts_: DecorateRequestOptions) => {
        assert.strictEqual(reqOpts_.timeout, undefined);
        done();
      };
      service.request_(reqOpts, assert.ifError);
    });

    it('should set reqOpt.timeout', done => {
      const timeout = 10000;
      const config = extend({}, CONFIG);
      const options = extend({}, OPTIONS, {timeout});
      const service = new Service(config, options);

      service.makeAuthenticatedRequest = (reqOpts_: DecorateRequestOptions) => {
        assert.strictEqual(reqOpts_.timeout, timeout);
        done();
      };
      service.request_(reqOpts, assert.ifError);
    });

    it('should add the User Agent', done => {
      const userAgent = 'user-agent/0.0.0';

      const getUserAgentFn = util.getUserAgentFromPackageJson;
      util.getUserAgentFromPackageJson = packageJson => {
        util.getUserAgentFromPackageJson = getUserAgentFn;
        assert.strictEqual(packageJson, service.packageJson);
        return userAgent;
      };

      service.makeAuthenticatedRequest = (reqOpts: DecorateRequestOptions) => {
        assert.strictEqual(reqOpts.headers!['User-Agent'], userAgent);
        done();
      };

      service.request_(reqOpts, assert.ifError);
    });

    it('should add the provided User Agent', done => {
      const userAgent = 'user-agent/0.0.0';
      const providedUserAgent = 'test';

      service.providedUserAgent = providedUserAgent;

      const getUserAgentFn = util.getUserAgentFromPackageJson;
      util.getUserAgentFromPackageJson = packageJson => {
        util.getUserAgentFromPackageJson = getUserAgentFn;
        assert.strictEqual(packageJson, service.packageJson);
        return userAgent;
      };

      service.makeAuthenticatedRequest = (reqOpts: DecorateRequestOptions) => {
        assert.strictEqual(
          reqOpts.headers!['User-Agent'],
          `${providedUserAgent} ${userAgent}`,
        );
        done();
      };

      service.request_(reqOpts, assert.ifError);
    });

    it('should add the api-client header', done => {
      service.makeAuthenticatedRequest = (reqOpts: DecorateRequestOptions) => {
        const pkg = service.packageJson;
        assert.strictEqual(
          reqOpts.headers!['x-goog-api-client'],
          `gl-node/${process.versions.node} gccl/${pkg.version}`,
        );
        done();
      };

      service.request_(reqOpts, assert.ifError);
    });

    describe('projectIdRequired', () => {
      describe('false', () => {
        it('should include the projectId', done => {
          const config = extend({}, CONFIG, {projectIdRequired: false});
          const service = new Service(config, OPTIONS);

          const expectedUri = [service.baseUrl, reqOpts.uri].join('/');

          service.makeAuthenticatedRequest = (
            reqOpts_: DecorateRequestOptions,
          ) => {
            assert.strictEqual(reqOpts_.uri, expectedUri);

            done();
          };

          service.request_(reqOpts, assert.ifError);
        });
      });

      describe('true', () => {
        it('should not include the projectId', done => {
          const config = extend({}, CONFIG, {projectIdRequired: true});
          const service = new Service(config, OPTIONS);

          const expectedUri = [
            service.baseUrl,
            'projects',
            service.projectId,
            reqOpts.uri,
          ].join('/');

          service.makeAuthenticatedRequest = (
            reqOpts_: DecorateRequestOptions,
          ) => {
            assert.strictEqual(reqOpts_.uri, expectedUri);

            done();
          };

          service.request_(reqOpts, assert.ifError);
        });

        it('should use projectId override', done => {
          const config = extend({}, CONFIG, {projectIdRequired: true});
          const service = new Service(config, OPTIONS);
          const projectOverride = 'turing';

          reqOpts.projectId = projectOverride;

          const expectedUri = [
            service.baseUrl,
            'projects',
            projectOverride,
            reqOpts.uri,
          ].join('/');

          service.makeAuthenticatedRequest = (
            reqOpts_: DecorateRequestOptions,
          ) => {
            assert.strictEqual(reqOpts_.uri, expectedUri);

            done();
          };

          service.request_(reqOpts, assert.ifError);
        });

        it('should preserve DEFAULT_PROJECT_ID_TOKEN placeholder when projectId is not provided', done => {
          const config = extend({}, CONFIG, {projectIdRequired: true});
          const serviceWithoutProject = new Service(config);

          const expectedUri = [
            serviceWithoutProject.baseUrl,
            'projects',
            DEFAULT_PROJECT_ID_TOKEN,
            reqOpts.uri,
          ].join('/');

          serviceWithoutProject.makeAuthenticatedRequest = (
            reqOpts_: DecorateRequestOptions,
          ) => {
            assert.strictEqual(reqOpts_.uri, expectedUri);
            done();
          };

          serviceWithoutProject.request_(reqOpts, assert.ifError);
        });
      });
    });

    describe('request interceptors', () => {
      type FakeRequestOptions = DecorateRequestOptions & {a: string; b: string};

      it('should include request interceptors', done => {
        const requestInterceptors = [
          (reqOpts: FakeRequestOptions) => {
            reqOpts.a = 'a';
            return reqOpts;
          },
          (reqOpts: FakeRequestOptions) => {
            reqOpts.b = 'b';
            return reqOpts;
          },
        ];

        service.getRequestInterceptors = () => {
          return requestInterceptors;
        };

        service.makeAuthenticatedRequest = (reqOpts: FakeRequestOptions) => {
          assert.strictEqual(reqOpts.a, 'a');
          assert.strictEqual(reqOpts.b, 'b');
          done();
        };

        service.request_(reqOpts, assert.ifError);
      });

      it('should combine reqOpts interceptors', done => {
        const requestInterceptors = [
          (reqOpts: FakeRequestOptions) => {
            reqOpts.a = 'a';
            return reqOpts;
          },
        ];

        service.getRequestInterceptors = () => {
          return requestInterceptors;
        };

        reqOpts.interceptors_ = [
          {
            request: (reqOpts: FakeRequestOptions) => {
              reqOpts.b = 'b';
              return reqOpts;
            },
          },
        ];

        service.makeAuthenticatedRequest = (reqOpts: FakeRequestOptions) => {
          assert.strictEqual(reqOpts.a, 'a');
          assert.strictEqual(reqOpts.b, 'b');
          assert.strictEqual(typeof reqOpts.interceptors_, 'undefined');
          done();
        };

        service.request_(reqOpts, assert.ifError);
      });
    });

    describe('error handling', () => {
      it('should re-throw any makeAuthenticatedRequest callback error', done => {
        const err = new Error('🥓');
        const res = {body: undefined};
        service.makeAuthenticatedRequest = (_: void, callback: Function) => {
          callback(err, res.body, res);
        };
        service.request_({uri: ''}, (e: Error) => {
          assert.strictEqual(e, err);
          done();
        });
      });
    });
  });

  describe('request', () => {
    let request_: Request;

    before(() => {
      request_ = Service.prototype.request_;
    });

    after(() => {
      Service.prototype.request_ = request_;
    });

    it('should call through to _request', async () => {
      const fakeOpts = {};
      Service.prototype.request_ = async (reqOpts: DecorateRequestOptions) => {
        assert.strictEqual(reqOpts, fakeOpts);
        return Promise.resolve({});
      };
      await service.request(fakeOpts);
    });

    it('should accept a callback', done => {
      const fakeOpts = {};
      const response = {body: {abc: '123'}, statusCode: 200};
      Service.prototype.request_ = (
        reqOpts: DecorateRequestOptions,
        callback: Function,
      ) => {
        assert.strictEqual(reqOpts, fakeOpts);
        callback(null, response.body, response);
      };

      service.request(fakeOpts, (err: Error, body: {}, res: {}) => {
        assert.ifError(err);
        assert.deepStrictEqual(res, response);
        assert.deepStrictEqual(body, response.body);
        done();
      });
    });
  });

  describe('requestStream', () => {
    let request_: Request;

    before(() => {
      request_ = Service.prototype.request_;
    });

    after(() => {
      Service.prototype.request_ = request_;
    });

    it('should return whatever _request returns', async () => {
      const fakeOpts = {};
      const fakeStream = {};

      Service.prototype.request_ = async (reqOpts: DecorateRequestOptions) => {
        assert.strictEqual(reqOpts, fakeOpts);
        return fakeStream;
      };

      const stream = await service.requestStream(fakeOpts);
      assert.strictEqual(stream, fakeStream);
    });
  });
});
