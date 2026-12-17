// Copyright 2016 Google LLC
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
import {describe, it, before, after, afterEach, beforeEach} from 'mocha';
import {FakeConfiguration as Configuration} from '../fixtures/configuration';
import {ConfigurationOptions, Logger} from '../../src/configuration';
import {Fuzzer} from '../../utils/fuzzer';
import {deepStrictEqual} from '../util';
const level = process.env.GCLOUD_ERRORS_LOGLEVEL;
import {createLogger} from '../../src/logger';
const logger = createLogger({
  logLevel: typeof level === 'number' ? level : 4,
});
import * as nock from 'nock';

const METADATA_URL =
  'http://metadata.google.internal/computeMetadata/v1/project';

const configEnv = {
  NODE_ENV: process.env.NODE_ENV,
  GCLOUD_PROJECT: process.env.GCLOUD_PROJECT,
  GAE_MODULE_NAME: process.env.GAE_MODULE_NAME,
  GAE_MODULE_VERSION: process.env.GAE_MODULE_VERSION,
  GAE_SERVICE: process.env.GAE_SERVICE,
  GAE_VERSION: process.env.GAE_VERSION,
  FUNCTION_NAME: process.env.FUNCTION_NAME,
  K_SERVICE: process.env.K_SERVICE,
  K_REVISION: process.env.K_REVISION,
  GOOGLE_CLOUD_UNIVERSE_DOMAIN: process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN,
};
function sterilizeConfigEnv() {
  delete process.env.NODE_ENV;
  delete process.env.GCLOUD_PROJECT;
  delete process.env.GAE_MODULE_NAME;
  delete process.env.GAE_MODULE_VERSION;
  delete process.env.GAE_SERVICE;
  delete process.env.GAE_VERSION;
  delete process.env.FUNCTION_NAME;
  delete process.env.K_SERVICE;
  delete process.env.K_REVISION;
  delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
}
function restoreConfigEnv() {
  sterilizeConfigEnv();
  for (const [key, value] of Object.entries(configEnv)) {
    if (value !== undefined) {
      process.env[key] = value;
    }
  }
}
function createDeadMetadataService() {
  return nock(METADATA_URL).get('/project-id').times(1).reply(500);
}

describe('Configuration class', () => {
  before(() => {
    sterilizeConfigEnv();
  });
  after(() => {
    restoreConfigEnv();
  });
  describe('Initialization', () => {
    const f = new Fuzzer();
    describe('fuzzing the constructor', () => {
      it('Should return default values', () => {
        let c;
        f.fuzzFunctionForTypes(
          (givenConfigFuzz: ConfigurationOptions) => {
            c = new Configuration(givenConfigFuzz, logger);
            deepStrictEqual(c._givenConfiguration, {});
          },
          ['object'],
        );
      });
    });
    describe('valid config and default values', () => {
      let c: Configuration;
      const validConfig = {reportMode: 'always'} as {reportMode: 'always'};
      before(() => {
        process.env.NODE_ENV = 'development';
      });
      after(() => {
        sterilizeConfigEnv();
      });
      it('Should not throw with a valid configuration', () => {
        assert.doesNotThrow(() => {
          c = new Configuration(validConfig, logger);
        });
      });
      it('Should have a property reflecting the config argument', () => {
        deepStrictEqual(c._givenConfiguration, validConfig);
      });
      it('Should not have a project id', () => {
        assert.strictEqual(c._projectId, null);
      });
      it('Should not have a key', () => {
        assert.strictEqual(c.getKey(), null);
      });
      it('Should have a default service context', () => {
        deepStrictEqual(c.getServiceContext(), {
          service: 'node',
          version: undefined,
        });
      });
      it('Should specify to not report unhandledRejections', () => {
        assert.strictEqual(c.getReportUnhandledRejections(), false);
      });
      it('Should default universeDomain to googleapis.com', () => {
        assert.strictEqual(c.getUniverseDomain(), 'googleapis.com');
      });
    });
    describe('reportMode', () => {
      let nodeEnv: string | undefined;
      beforeEach(() => {
        nodeEnv = process.env.NODE_ENV;
      });

      afterEach(() => {
        if (nodeEnv === undefined) {
          delete process.env.NODE_ENV;
        } else {
          process.env.NODE_ENV = nodeEnv;
        }
      });

      it('Should print a deprecation warning if "ignoreEvnironmentCheck" is used', () => {
        let warnText = '';
        const logger = {
          warn: text => {
            warnText += text + '\n';
          },
        } as Logger;
        // tslint:disable-next-line:no-unused-expression
        new Configuration({ignoreEnvironmentCheck: true}, logger);
        assert.strictEqual(
          warnText,
          'The "ignoreEnvironmentCheck" config option is deprecated.  ' +
            'Use the "reportMode" config option instead.\n',
        );
      });

      it('Should print a warning if both "ignoreEnvironmentCheck" and "reportMode" are specified', () => {
        let warnText = '';
        const logger = {
          warn: text => {
            warnText += text + '\n';
          },
        } as Logger;
        // tslint:disable-next-line:no-unused-expression
        new Configuration(
          {ignoreEnvironmentCheck: true, reportMode: 'never'},
          logger,
        );
        assert.strictEqual(
          warnText,
          'The "ignoreEnvironmentCheck" config option is deprecated.  ' +
            'Use the "reportMode" config option instead.\nBoth the "ignoreEnvironmentCheck" ' +
            'and "reportMode" configuration options have been specified.  The "reportMode" ' +
            'option will take precedence.\n',
        );
      });

      it('Should set "reportMode" to "always" if "ignoreEnvironmentCheck" is true', () => {
        const conf = new Configuration({ignoreEnvironmentCheck: true}, logger);
        assert.strictEqual(conf._reportMode, 'always');
      });

      it('Should set "reportMode" to "production" if "ignoreEnvironmentCheck" is false', () => {
        const conf = new Configuration({ignoreEnvironmentCheck: false}, logger);
        assert.strictEqual(conf._reportMode, 'production');
      });

      it('Should prefer "reportMode" config if "ignoreEnvironmentCheck" is also set', () => {
        const conf = new Configuration(
          {ignoreEnvironmentCheck: true, reportMode: 'never'},
          logger,
        );
        assert.strictEqual(conf._reportMode, 'never');
      });

      it('Should be set to "production" by default', () => {
        const conf = new Configuration({}, logger);
        assert.strictEqual(conf._reportMode, 'production');
      });

      it('Should state reporting is enabled with mode "production"', () => {
        const conf = new Configuration({reportMode: 'production'}, logger);
        assert.strictEqual(conf.isReportingEnabled(), true);
      });

      it('Should state reporting is enabled with mode "always"', () => {
        const conf = new Configuration({reportMode: 'always'}, logger);
        assert.strictEqual(conf.isReportingEnabled(), true);
      });

      it('Should state reporting is not enabled with mode "never"', () => {
        const conf = new Configuration({reportMode: 'never'}, logger);
        assert.strictEqual(conf.isReportingEnabled(), false);
      });

      it('Should state reporting should proceed with mode "production" and env "production"', () => {
        process.env.NODE_ENV = 'production';
        const conf = new Configuration({reportMode: 'production'}, logger);
        assert.strictEqual(conf.getShouldReportErrorsToAPI(), true);
      });

      it('Should state reporting should not proceed with mode "production" and env not "production"', () => {
        process.env.NODE_ENV = 'dev';
        const conf = new Configuration({reportMode: 'production'}, logger);
        assert.strictEqual(conf.getShouldReportErrorsToAPI(), false);
      });

      it('Should state reporting should proceed with mode "always" and env "production"', () => {
        process.env.NODE_ENV = 'production';
        const conf = new Configuration({reportMode: 'always'}, logger);
        assert.strictEqual(conf.getShouldReportErrorsToAPI(), true);
      });

      it('Should state reporting should proceed with mode "always" and env not "production"', () => {
        process.env.NODE_ENV = 'dev';
        const conf = new Configuration({reportMode: 'always'}, logger);
        assert.strictEqual(conf.getShouldReportErrorsToAPI(), true);
      });

      it('Should state reporting should not proceed with mode "never" and env "production"', () => {
        process.env.NODE_ENV = 'production';
        const conf = new Configuration({reportMode: 'never'}, logger);
        assert.strictEqual(conf.getShouldReportErrorsToAPI(), false);
      });

      it('Should state reporting should not proceed with mode "never" and env not "production"', () => {
        process.env.NODE_ENV = 'dev';
        const conf = new Configuration({reportMode: 'never'}, logger);
        assert.strictEqual(conf.getShouldReportErrorsToAPI(), false);
      });
    });
    describe('with ignoreEnvironmentCheck', () => {
      const conf = Object.assign(
        {},
        {projectId: 'some-id'},
        {ignoreEnvironmentCheck: true},
      );
      const c = new Configuration(conf, logger);
      it('Should reportErrorsToAPI', () => {
        assert.strictEqual(c.getShouldReportErrorsToAPI(), true);
      });
    });
    describe('without ignoreEnvironmentCheck', () => {
      describe('report behaviour with production env', () => {
        let c: Configuration;
        before(() => {
          sterilizeConfigEnv();
          process.env.NODE_ENV = 'production';
          c = new Configuration(undefined, logger);
        });
        after(() => {
          sterilizeConfigEnv();
        });
        it('Should reportErrorsToAPI', () => {
          assert.strictEqual(c.getShouldReportErrorsToAPI(), true);
        });
      });
    });
    describe('exception behaviour', () => {
      it('Should throw if invalid type for reportMode', () => {
        assert.throws(() => {
          // tslint:disable-next-line:no-unused-expression
          new Configuration(
            {reportMode: new Date()} as {} as ConfigurationOptions,
            logger,
          );
        });
      });
      it('Should throw if invalid value for reportMode', () => {
        assert.throws(() => {
          // tslint:disable-next-line:no-unused-expression
          new Configuration(
            {reportMode: 'invalid-mode'} as {} as ConfigurationOptions,
            logger,
          );
        });
      });
      it('Should throw if invalid type for key', () => {
        assert.throws(() => {
          // we are intentionally providing an invalid configuration
          // thus an explicit cast is needed
          // tslint:disable-next-line:no-unused-expression
          new Configuration({key: null} as {} as ConfigurationOptions, logger);
        });
      });
      it('Should throw if invalid for ignoreEnvironmentCheck', () => {
        assert.throws(() => {
          // we are intentionally providing an invalid configuration
          // thus an explicit cast is needed
          // tslint:disable-next-line:no-unused-expression
          new Configuration(
            {ignoreEnvironmentCheck: null} as {} as ConfigurationOptions,
            logger,
          );
        });
      });
      it('Should throw if invalid for serviceContext.service', () => {
        assert.throws(() => {
          // we are intentionally providing an invalid configuration
          // thus an explicit cast is needed
          // tslint:disable-next-line:no-unused-expression
          new Configuration(
            {serviceContext: {service: false}} as {} as ConfigurationOptions,
            logger,
          );
        });
      });
      it('Should throw if invalid for serviceContext.version', () => {
        assert.throws(() => {
          // we are intentionally providing an invalid configuration
          // thus an explicit cast is needed
          // tslint:disable-next-line:no-unused-expression
          new Configuration(
            {serviceContext: {version: true}} as {} as ConfigurationOptions,
            logger,
          );
        });
      });
      it('Should throw if invalid for reportUnhandledRejections', () => {
        assert.throws(() => {
          // we are intentionally providing an invalid configuration
          // thus an explicit cast is needed
          // tslint:disable-next-line:no-unused-expression
          new Configuration(
            {
              reportUnhandledRejections: 'INVALID',
            } as {} as ConfigurationOptions,
            logger,
          );
        });
      });
      it('Should not throw given an empty object for serviceContext', () => {
        assert.doesNotThrow(() => {
          // tslint:disable-next-line:no-unused-expression
          new Configuration({serviceContext: {}}, logger);
        });
      });
      it('Should throw if universeDomain is not a string', () => {
        assert.throws(() => {
          new Configuration(
            {universeDomain: 123} as {} as ConfigurationOptions,
            logger,
          );
        }, /config\.universeDomain must be a string/);
      });
      it('Should throw if universeDomain is an empty or whitespace string', () => {
        assert.throws(() => {
          new Configuration({universeDomain: ''}, logger);
        }, /The universe domain cannot be empty\./);
        assert.throws(() => {
          new Configuration({universeDomain: '   '}, logger);
        }, /The universe domain cannot be empty\./);
      });
    });
    describe('Configuration resource aquisition', () => {
      before(() => {
        sterilizeConfigEnv();
      });
      describe('project id from configuration instance', () => {
        const pi = 'test';
        let c: Configuration;
        before(() => {
          c = new Configuration({projectId: pi}, logger);
        });
        after(() => {
          nock.cleanAll();
        });
        it('Should return the project id', () => {
          assert.strictEqual(c.getProjectId(), pi);
        });
      });
      describe('project number from configuration instance', () => {
        const pn = 1234;
        let c: Configuration;
        before(() => {
          sterilizeConfigEnv();
          c = new Configuration(
            {projectId: pn} as {} as ConfigurationOptions,
            logger,
          );
        });
        after(() => {
          nock.cleanAll();
          sterilizeConfigEnv();
        });
        it('Should return the project number', () => {
          assert.strictEqual(c.getProjectId(), pn.toString());
        });
      });
    });
    describe('Exception behaviour', () => {
      describe('While lacking a project id', () => {
        let c: Configuration;
        before(() => {
          sterilizeConfigEnv();
          createDeadMetadataService();
          c = new Configuration(undefined, logger);
        });
        after(() => {
          nock.cleanAll();
          sterilizeConfigEnv();
        });
        it('Should return null', () => {
          assert.strictEqual(c.getProjectId(), null);
        });
      });
      describe('Invalid type for projectId in runtime config', () => {
        let c: Configuration;
        before(() => {
          sterilizeConfigEnv();
          createDeadMetadataService();
          // we are intentionally providing an invalid configuration
          // thus an explicit cast is needed
          c = new Configuration(
            {projectId: null} as {} as ConfigurationOptions,
            logger,
          );
        });
        after(() => {
          nock.cleanAll();
          sterilizeConfigEnv();
        });
        it('Should return null', () => {
          assert.strictEqual(c.getProjectId(), null);
        });
      });
    });
    describe('Resource aquisition', () => {
      after(() => {
        /*
         * !! IMPORTANT !!
         * THE restoreConfigEnv FUNCTION SHOULD BE CALLED LAST AS THIS TEST FILE
         * EXITS AND SHOULD THEREFORE BE THE LAST THING TO EXECUTE FROM THIS
         * FILE.
         * !! IMPORTANT !!
         */
        restoreConfigEnv();
      });
      describe('via env', () => {
        before(() => {
          sterilizeConfigEnv();
        });
        afterEach(() => {
          sterilizeConfigEnv();
        });
        describe('no longer tests env itself', () => {
          let c: Configuration;
          const projectId = 'test-xyz';
          before(() => {
            process.env.GCLOUD_PROJECT = projectId;
            c = new Configuration(undefined, logger);
          });
          it('Should assign', () => {
            assert.strictEqual(c.getProjectId(), null);
          });
        });
        describe('serviceContext', () => {
          let c: Configuration;
          const projectId = 'test-abc';
          const serviceContext = {
            service: 'test',
            version: '1.x',
          };
          before(() => {
            process.env.GCLOUD_PROJECT = projectId;
            process.env.GAE_MODULE_NAME = serviceContext.service;
            process.env.GAE_MODULE_VERSION = serviceContext.version;
            c = new Configuration(undefined, logger);
          });
          it('Should assign', () => {
            deepStrictEqual(c.getServiceContext(), serviceContext);
          });
        });
      });
      describe('via runtime configuration', () => {
        before(() => {
          sterilizeConfigEnv();
        });
        describe('serviceContext', () => {
          let c: Configuration;
          const projectId = 'xyz123';
          const serviceContext = {
            service: 'evaluation',
            version: '2.x',
          };
          before(() => {
            c = new Configuration({
              projectId,
              serviceContext,
            });
          });
          it('Should assign', () => {
            deepStrictEqual(c.getServiceContext(), serviceContext);
          });
        });
        describe('api key', () => {
          let c: Configuration;
          const projectId = '987abc';
          const key = '1337-api-key';
          before(() => {
            c = new Configuration(
              {
                key,
                projectId,
              },
              logger,
            );
          });
          it('Should assign', () => {
            assert.strictEqual(c.getKey(), key);
          });
        });
        describe('reportUnhandledRejections', () => {
          let c: Configuration;
          const reportRejections = false;
          before(() => {
            c = new Configuration({
              reportUnhandledRejections: reportRejections,
            });
          });
          it('Should assign', () => {
            assert.strictEqual(
              c.getReportUnhandledRejections(),
              reportRejections,
            );
          });
        });
        describe('universeDomain', () => {
          afterEach(() => {
            sterilizeConfigEnv();
          });
          it('Should read universeDomain from GOOGLE_CLOUD_UNIVERSE_DOMAIN env var', () => {
            process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'my-universe.com';
            const c = new Configuration({}, logger);
            assert.strictEqual(c.getUniverseDomain(), 'my-universe.com');
          });
          it('Should fall back to googleapis.com when GOOGLE_CLOUD_UNIVERSE_DOMAIN is empty', () => {
            process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '';
            const c = new Configuration({}, logger);
            assert.strictEqual(c.getUniverseDomain(), 'googleapis.com');
          });
          it('Should read universeDomain from configuration option', () => {
            const c = new Configuration(
              {universeDomain: 'configured.example'},
              logger,
            );
            assert.strictEqual(c.getUniverseDomain(), 'configured.example');
          });
          it('Should prioritize universeDomain option over env var', () => {
            process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env.example';
            const c = new Configuration(
              {universeDomain: 'configured.example'},
              logger,
            );
            assert.strictEqual(c.getUniverseDomain(), 'configured.example');
          });
        });
      });
    });
  });
});
