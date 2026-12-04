// Copyright 2026 Google LLC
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

import {
  Service,
  ServiceConfig,
  ServiceOptions,
  util,
} from '@google-cloud/common';
import * as promisify from '@google-cloud/promisify';
import arrify = require('arrify');
import * as assert from 'assert';
import {describe, it, before, beforeEach, afterEach} from 'mocha';
import {proxyquire} from 'google-test-utils';
import {CoreOptions, OptionsWithUri, Response} from 'request';

import {Zone} from '../src';

let extended = false;
const fakePaginator = {
  paginator: {
    extend(esClass: Function, methods: string[]) {
      if (esClass.name !== 'DNS') {
        return;
      }
      extended = true;
      methods = arrify(methods);
      assert.strictEqual(esClass.name, 'DNS');
      assert.deepStrictEqual(methods, ['getZones']);
    },
    streamify(methodName: string) {
      return methodName;
    },
  },
};

class FakeService extends Service {
  calledWith_: IArguments;
  constructor(config: ServiceConfig, options?: ServiceOptions) {
    super(config, options);
    // eslint-disable-next-line prefer-rest-params
    this.calledWith_ = arguments;
  }
}

const fakeUtil = Object.assign({}, util, {
  makeAuthenticatedRequestFactory() {},
});
const originalFakeUtil = Object.assign({}, fakeUtil);

let promisified = false;
const fakePromisify = Object.assign({}, promisify, {
  // tslint:disable-next-line:variable-name
  promisifyAll(esClass: Function, options: promisify.PromisifyAllOptions) {
    if (esClass.name !== 'DNS') {
      return;
    }
    promisified = true;
    assert.deepStrictEqual(options.exclude, ['zone']);
  },
});

class FakeZone {
  calledWith_: IArguments;
  constructor() {
    // eslint-disable-next-line prefer-rest-params
    this.calledWith_ = arguments;
  }
}

describe('DNS', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let DNS: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let dns: any;

  const PROJECT_ID = 'project-id';

  before(() => {
    DNS = proxyquire('../src', {
      '@google-cloud/common': {
        Service: FakeService,
      },
      '@google-cloud/paginator': fakePaginator,
      '@google-cloud/promisify': fakePromisify,
      './zone': {
        Zone: FakeZone,
      },
    }).DNS;
  });

  beforeEach(() => {
    Object.assign(fakeUtil, originalFakeUtil);
    dns = new DNS({
      projectId: PROJECT_ID,
    });
  });

  describe('instantiation', () => {
    it('should extend the correct methods', () => {
      assert(extended); // See `fakePaginator.extend`
    });

    it('should streamify the correct methods', () => {
      assert.strictEqual(dns.getZonesStream, 'getZones');
    });

    it('should promisify all the things', () => {
      assert(promisified);
    });

    it('should inherit from Service', () => {
      assert(dns instanceof Service);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const calledWith = (dns as any).calledWith_[0];

      const baseUrl = 'https://dns.googleapis.com/dns/v1';
      assert.strictEqual(calledWith.baseUrl, baseUrl);
      assert.deepStrictEqual(calledWith.scopes, [
        'https://www.googleapis.com/auth/ndev.clouddns.readwrite',
        'https://www.googleapis.com/auth/cloud-platform',
      ]);
      assert.deepStrictEqual(
        calledWith.packageJson,
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        require('../../package.json'),
      );
    });

    it('should enable apiEndpoint override', () => {
      const apiEndpoint = 'fake.endpoint';
      dns = new DNS({
        projectId: PROJECT_ID,
        apiEndpoint,
      });
      const calledWith = dns.calledWith_[0];
      assert.strictEqual(calledWith.apiEndpoint, apiEndpoint);
      assert.strictEqual(calledWith.baseUrl, `https://${apiEndpoint}/dns/v1`);
    });

    describe('universeDomain', () => {
      const originalEnv = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;

      beforeEach(() => {
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      });

      afterEach(() => {
        if (originalEnv === undefined) {
          delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
        } else {
          process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = originalEnv;
        }
      });

      it('should default universeDomain to googleapis.com', () => {
        dns = new DNS({projectId: PROJECT_ID});
        const [calledConfig, calledOptions] = dns.calledWith_;
        assert.strictEqual(dns.universeDomain, 'googleapis.com');
        assert.strictEqual(calledConfig.apiEndpoint, 'dns.googleapis.com');
        assert.strictEqual(
          calledConfig.baseUrl,
          'https://dns.googleapis.com/dns/v1',
        );
        assert.strictEqual(calledConfig.universeDomain, undefined);
        assert.strictEqual(calledOptions.universeDomain, 'googleapis.com');
      });

      it('should derive apiEndpoint and baseUrl from universeDomain option', () => {
        const inputOptions = {
          projectId: PROJECT_ID,
          universeDomain: 'my-universe.com',
        };
        dns = new DNS(inputOptions);
        const [calledConfig, calledOptions] = dns.calledWith_;
        assert.strictEqual(dns.universeDomain, 'my-universe.com');
        assert.strictEqual(calledConfig.apiEndpoint, 'dns.my-universe.com');
        assert.strictEqual(
          calledConfig.baseUrl,
          'https://dns.my-universe.com/dns/v1',
        );
        assert.strictEqual(calledConfig.universeDomain, undefined);
        assert.strictEqual(calledOptions.universeDomain, 'my-universe.com');
        assert.strictEqual(
          (inputOptions as {apiEndpoint?: string}).apiEndpoint,
          undefined,
        );
      });

      it('should trim whitespace and trailing slashes from universeDomain', () => {
        dns = new DNS({
          projectId: PROJECT_ID,
          universeDomain: '  my-universe.com/// ',
        });
        const calledConfig = dns.calledWith_[0];
        assert.strictEqual(dns.universeDomain, 'my-universe.com');
        assert.strictEqual(calledConfig.apiEndpoint, 'dns.my-universe.com');
        assert.strictEqual(
          calledConfig.baseUrl,
          'https://dns.my-universe.com/dns/v1',
        );
      });

      it('should read universeDomain from GOOGLE_CLOUD_UNIVERSE_DOMAIN env var', () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'my-universe.com/';
        dns = new DNS({projectId: PROJECT_ID});
        const [calledConfig, calledOptions] = dns.calledWith_;
        assert.strictEqual(dns.universeDomain, 'my-universe.com');
        assert.strictEqual(calledConfig.apiEndpoint, 'dns.my-universe.com');
        assert.strictEqual(
          calledConfig.baseUrl,
          'https://dns.my-universe.com/dns/v1',
        );
        assert.strictEqual(calledOptions.universeDomain, 'my-universe.com');
      });

      it('should prioritize explicit universeDomain option over GOOGLE_CLOUD_UNIVERSE_DOMAIN', () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env-universe.com';
        dns = new DNS({
          projectId: PROJECT_ID,
          universeDomain: 'code-universe.com',
        });
        const calledConfig = dns.calledWith_[0];
        assert.strictEqual(dns.universeDomain, 'code-universe.com');
        assert.strictEqual(calledConfig.apiEndpoint, 'dns.code-universe.com');
        assert.strictEqual(
          calledConfig.baseUrl,
          'https://dns.code-universe.com/dns/v1',
        );
      });

      it('should allow explicit googleapis.com to override GOOGLE_CLOUD_UNIVERSE_DOMAIN', () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env-universe.com';
        dns = new DNS({
          projectId: PROJECT_ID,
          universeDomain: 'googleapis.com',
        });
        const calledConfig = dns.calledWith_[0];
        assert.strictEqual(dns.universeDomain, 'googleapis.com');
        assert.strictEqual(calledConfig.apiEndpoint, 'dns.googleapis.com');
        assert.strictEqual(
          calledConfig.baseUrl,
          'https://dns.googleapis.com/dns/v1',
        );
      });

      it('should treat empty GOOGLE_CLOUD_UNIVERSE_DOMAIN env var as unset', () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '';
        dns = new DNS({projectId: PROJECT_ID});
        const calledConfig = dns.calledWith_[0];
        assert.strictEqual(dns.universeDomain, 'googleapis.com');
        assert.strictEqual(calledConfig.apiEndpoint, 'dns.googleapis.com');
        assert.strictEqual(
          calledConfig.baseUrl,
          'https://dns.googleapis.com/dns/v1',
        );
      });

      it('should throw when explicit universeDomain is empty or whitespace', () => {
        assert.throws(() => {
          new DNS({projectId: PROJECT_ID, universeDomain: ''});
        }, /The universe domain cannot be an empty string\./);

        assert.throws(() => {
          new DNS({projectId: PROJECT_ID, universeDomain: '   '});
        }, /The universe domain cannot be an empty string\./);

        assert.throws(() => {
          new DNS({projectId: PROJECT_ID, universeDomain: '/'});
        }, /The universe domain cannot be an empty string\./);
      });

      it('should throw when universeDomain is not a string', () => {
        assert.throws(() => {
          new DNS({
            projectId: PROJECT_ID,
            universeDomain: 123 as unknown as string,
          });
        }, /The universe domain must be a string\./);
      });

      it('should prioritize explicit apiEndpoint over universeDomain and env var', () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env-universe.com';
        dns = new DNS({
          projectId: PROJECT_ID,
          universeDomain: 'my-universe.com',
          apiEndpoint: 'custom.dns.endpoint',
        });
        const [calledConfig, calledOptions] = dns.calledWith_;
        assert.strictEqual(dns.universeDomain, 'my-universe.com');
        assert.strictEqual(calledConfig.apiEndpoint, 'custom.dns.endpoint');
        assert.strictEqual(
          calledConfig.baseUrl,
          'https://custom.dns.endpoint/dns/v1',
        );
        assert.strictEqual(calledOptions.universeDomain, 'my-universe.com');
      });

      it('should support protocol-prefixed apiEndpoint values', () => {
        dns = new DNS({
          projectId: PROJECT_ID,
          apiEndpoint: 'http://localhost:8080/',
        });
        const calledConfig = dns.calledWith_[0];
        assert.strictEqual(calledConfig.apiEndpoint, 'localhost:8080');
        assert.strictEqual(
          calledConfig.baseUrl,
          'http://localhost:8080/dns/v1',
        );
      });

      it('should throw when protocol-prefixed apiEndpoint has an empty hostname', () => {
        assert.throws(() => {
          new DNS({projectId: PROJECT_ID, apiEndpoint: 'https://'});
        }, /The API endpoint cannot be an empty hostname\./);
      });
    });
  });

  describe('createZone', () => {
    const zoneName = 'zone-name';
    const config = {dnsName: 'dns-name'};

    it('should throw if a zone name is not provided', () => {
      assert.throws(() => {
        dns.createZone();
      }, /A zone name is required/);
    });

    it('should throw if a zone dnsname is not provided', () => {
      assert.throws(() => {
        dns.createZone(zoneName);
      }, /A zone dnsName is required/);

      assert.throws(() => {
        dns.createZone(zoneName, {});
      }, /A zone dnsName is required/);
    });

    it('should use a provided description', done => {
      const cfg = Object.assign({}, config, {description: 'description'});

      dns.request = (reqOpts: CoreOptions) => {
        assert.strictEqual(reqOpts.json.description, cfg.description);
        done();
      };

      dns.createZone(zoneName, cfg, assert.ifError);
    });

    it('should default a description to ""', done => {
      dns.request = (reqOpts: CoreOptions) => {
        assert.strictEqual(reqOpts.json.description, '');
        done();
      };

      dns.createZone(zoneName, config, assert.ifError);
    });

    it('should make the correct API request', done => {
      dns.request = (reqOpts: OptionsWithUri) => {
        assert.strictEqual(reqOpts.method, 'POST');
        assert.strictEqual(reqOpts.uri, '/managedZones');
        const expectedBody = Object.assign({}, config, {
          name: zoneName,
          description: '',
        });
        assert.deepStrictEqual(reqOpts.json, expectedBody);

        done();
      };

      dns.createZone(zoneName, config, assert.ifError);
    });

    describe('error', () => {
      const error = new Error('Error.');
      const apiResponse = {a: 'b', c: 'd'};

      beforeEach(() => {
        dns.request = (reqOpts: {}, callback: Function) => {
          callback(error, apiResponse);
        };
      });

      it('should execute callback with error and API response', done => {
        dns.createZone(
          zoneName,
          config,
          (err: Error, zone: Zone, apiResponse_: Response) => {
            assert.strictEqual(err, error);
            assert.strictEqual(zone, null);
            assert.strictEqual(apiResponse_, apiResponse);
            done();
          },
        );
      });
    });

    describe('success', () => {
      const apiResponse = {name: zoneName};
      const zone = {};

      beforeEach(() => {
        dns.request = (reqOpts: {}, callback: Function) => {
          callback(null, apiResponse);
        };

        dns.zone = () => {
          return zone;
        };
      });

      it('should create a zone from the response', done => {
        dns.zone = (name: string) => {
          assert.strictEqual(name, apiResponse.name);
          setImmediate(done);
          return zone;
        };

        dns.createZone(zoneName, config, assert.ifError);
      });

      it('should execute callback with zone and API response', done => {
        dns.createZone(
          zoneName,
          config,
          (err: Error, zone_: Zone, apiResponse_: Response) => {
            assert.ifError(err);
            assert.strictEqual(zone_, zone);
            assert.strictEqual(apiResponse_, apiResponse);

            done();
          },
        );
      });

      it('should set the metadata to the response', done => {
        dns.createZone(zoneName, config, (err: Error, zone: Zone) => {
          assert.strictEqual(zone.metadata, apiResponse);
          done();
        });
      });
    });
  });

  describe('getZones', () => {
    it('should make the correct request', done => {
      const query = {a: 'b', c: 'd'};

      dns.request = (reqOpts: OptionsWithUri) => {
        assert.strictEqual(reqOpts.uri, '/managedZones');
        assert.strictEqual(reqOpts.qs, query);

        done();
      };

      dns.getZones(query, assert.ifError);
    });

    it('should use an empty query if one was not provided', done => {
      dns.request = (reqOpts: CoreOptions) => {
        assert.strictEqual(Object.keys(reqOpts.qs).length, 0);
        done();
      };

      dns.getZones(assert.ifError);
    });

    describe('error', () => {
      const error = new Error('Error.');
      const apiResponse = {a: 'b', c: 'd'};

      beforeEach(() => {
        dns.request = (reqOpts: {}, callback: Function) => {
          callback(error, apiResponse);
        };
      });

      it('should execute callback with error and API response', done => {
        dns.getZones(
          {},
          (
            err: Error,
            zones: Zone[],
            nextQuery: {},
            apiResponse_: Response,
          ) => {
            assert.strictEqual(err, error);
            assert.strictEqual(zones, null);
            assert.strictEqual(nextQuery, null);
            assert.strictEqual(apiResponse_, apiResponse);

            done();
          },
        );
      });
    });

    describe('success', () => {
      const zone = {name: 'zone-1', a: 'b', c: 'd'};
      const apiResponse = {managedZones: [zone]};

      beforeEach(() => {
        dns.request = (reqOpts: {}, callback: Function) => {
          callback(null, apiResponse);
        };

        dns.zone = () => {
          return zone;
        };
      });

      it('should create zones from the response', done => {
        dns.zone = (zoneName: string) => {
          assert.strictEqual(zoneName, zone.name);
          setImmediate(done);
          return zone;
        };

        dns.getZones({}, assert.ifError);
      });

      it('should set a nextQuery if necessary', done => {
        const apiResponseWithNextPageToken = Object.assign({}, apiResponse, {
          nextPageToken: 'next-page-token',
        });

        const query = {a: 'b', c: 'd'};
        const originalQuery = Object.assign({}, query);

        dns.request = (reqOpts: {}, callback: Function) => {
          callback(null, apiResponseWithNextPageToken);
        };

        dns.getZones(query, (err: Error, zones: Zone[], nextQuery: {}) => {
          assert.ifError(err);

          // Check the original query wasn't modified.
          assert.deepStrictEqual(query, originalQuery);

          assert.deepStrictEqual(
            nextQuery,
            Object.assign({}, query, {
              pageToken: apiResponseWithNextPageToken.nextPageToken,
            }),
          );

          done();
        });
      });

      it('should execute callback with zones and API response', done => {
        dns.getZones(
          {},
          (
            err: Error,
            zones: Zone[],
            nextQuery: {},
            apiResponse_: Response,
          ) => {
            assert.ifError(err);
            assert.strictEqual(zones[0], zone);
            assert.strictEqual(nextQuery, null);
            assert.strictEqual(apiResponse_, apiResponse);

            done();
          },
        );
      });

      it('should assign metadata to zones', done => {
        dns.getZones({}, (err: Error, zones: Zone[]) => {
          assert.ifError(err);
          assert.strictEqual(zones[0].metadata, zone);
          done();
        });
      });
    });
  });

  describe('zone', () => {
    it('should throw if a name is not provided', () => {
      assert.throws(() => {
        dns.zone();
      }, /A zone name is required/);
    });

    it('should return a Zone', () => {
      const newZoneName = 'new-zone-name';
      const newZone = dns.zone(newZoneName);
      assert(newZone instanceof FakeZone);
      assert.strictEqual(newZone.calledWith_[0], dns);
      assert.strictEqual(newZone.calledWith_[1], newZoneName);
    });
  });
});
