/*!
 * Copyright 2017 Google Inc. All Rights Reserved.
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

/* eslint-disable prefer-rest-params */

import * as assert from 'assert';
import {before, beforeEach, afterEach, describe, it} from 'mocha';
import * as extend from 'extend';
import * as path from 'path';
import {proxyquire} from 'google-test-utils';
import * as through from 'through2';
import {util} from '@google-cloud/common';
import {PreciseDate} from '@google-cloud/precise-date';
import {hasProjectIdToken, replaceProjectIdToken} from '../src/helper';
import * as pfy from '@google-cloud/promisify';
import {grpc} from 'google-gax';
import {JWT, OAuth2Client} from 'google-auth-library';
import * as sinon from 'sinon';
import * as spnr from '../src';
import {
  protos,
  CreateInstanceRequest,
  CreateInstanceConfigRequest,
  GetInstanceConfigOptions,
  GetInstanceConfigsOptions,
  GetInstancesOptions,
} from '../src';
import {Duplex} from 'stream';
import {EventEmitter} from 'events';
import {CLOUD_RESOURCE_HEADER, AFE_SERVER_TIMING_HEADER} from '../src/common';
import {MetricsTracerFactory} from '../src/metrics/metrics-tracer-factory';
import {ExporterOptions} from '../src/metrics/external-types';
import {resolveExporterConfig} from '../src/metrics/spanner-metrics-exporter';
import IsolationLevel = protos.google.spanner.v1.TransactionOptions.IsolationLevel;
import ReadLockMode = protos.google.spanner.v1.TransactionOptions.ReadWrite.ReadLockMode;
const singer = require('./data/singer');
const music = singer.examples.spanner.music;

// Verify that CLOUD_RESOURCE_HEADER is set to a correct value.
assert.strictEqual(CLOUD_RESOURCE_HEADER, 'google-cloud-resource-prefix');

// eslint-disable-next-line @typescript-eslint/no-var-requires
const apiConfig = require('../src/spanner_grpc_config.json');

if (!('SPANNER_DISABLE_BUILTIN_METRICS' in process.env)) {
  process.env.SPANNER_DISABLE_BUILTIN_METRICS = 'false';
}

async function disableMetrics(sandbox: sinon.SinonSandbox) {
  process.env['SPANNER_DISABLE_BUILTIN_METRICS'] =
    process.env['SPANNER_DISABLE_BUILTIN_METRICS'] ?? 'false';
  sandbox.stub(process.env, 'SPANNER_DISABLE_BUILTIN_METRICS').value('true');
  await MetricsTracerFactory.resetInstance();
  MetricsTracerFactory.enabled = false;
}

async function enableMetrics(sandbox: sinon.SinonSandbox) {
  process.env['SPANNER_DISABLE_BUILTIN_METRICS'] =
    process.env['SPANNER_DISABLE_BUILTIN_METRICS'] ?? 'false';
  sandbox.stub(process.env, 'SPANNER_DISABLE_BUILTIN_METRICS').value('false');
  await MetricsTracerFactory.resetInstance();
}

function getFake(obj: {}) {
  return obj as {
    calledWith_: IArguments;
  };
}

function asAny(obj) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return obj as any;
}

let replaceProjectIdTokenOverride;
function fakeReplaceProjectIdToken(...args) {
  return (replaceProjectIdTokenOverride || replaceProjectIdToken)(...args);
}

const fakeGrpcGcp = () => {
  return {
    gcpChannelFactoryOverride: {},
    gcpCallInvocationTransformer: {},
    createGcpApiConfig: apiConfig => {
      return {
        calledWith_: apiConfig,
      };
    },
  };
};

let promisified = false;
const fakePfy = Object.assign({}, pfy, {
  promisifyAll(klass, options) {
    if (klass.name !== 'Spanner') {
      return;
    }
    promisified = true;
    assert.deepStrictEqual(options.exclude, [
      'date',
      'float32',
      'float',
      'instance',
      'instanceConfig',
      'int',
      'numeric',
      'pgNumeric',
      'pgJsonb',
      'operation',
      'timestamp',
      'interval',
      'getInstanceAdminClient',
      'getDatabaseAdminClient',
    ]);
  },
});

let fakeGapicClient = util.noop;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(fakeGapicClient as any).scopes = [];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fakeV1: any = {
  DatabaseAdminClient: fakeGapicClient,
  InstanceAdminClient: fakeGapicClient,
  SpannerClient: fakeGapicClient,
};

let getProjectIdOverride:
  | ((
      callback?: (err: Error | null, projectId?: string) => void,
    ) => void | Promise<string>)
  | null = null;

function fakeGoogleAuth() {
  return {
    calledWith_: arguments,
    getProjectId: function (callback) {
      if (getProjectIdOverride) {
        return getProjectIdOverride(callback);
      }
      if (callback) {
        callback(null, 'project-id');
        return;
      } else {
        return Promise.resolve('project-id');
      }
    },
  };
}

let recordedExporterCalls: Array<{
  options: ExporterOptions;
  projectId: string;
}> = [];
let exporterConstructorOverride:
  ((options: ExporterOptions, projectId: string) => void) | null = null;

class RecordingCloudMonitoringMetricsExporter {
  constructor(options: ExporterOptions, projectId: string) {
    if (exporterConstructorOverride) {
      exporterConstructorOverride(options, projectId);
    }
    recordedExporterCalls.push({options, projectId});
  }
  export(_metrics, resultCallback: (result: {code: number}) => void) {
    resultCallback({code: 0});
  }
  async shutdown() {}
  async forceFlush() {}
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fakeCodec: any = {
  SpannerDate: util.noop,
};

class FakeGrpcService {
  calledWith_: IArguments;
  projectId: string;
  constructor() {
    this.calledWith_ = arguments;
    this.projectId = arguments[1].projectId;
  }
}

class FakeInstance {
  calledWith_: IArguments;
  constructor() {
    this.calledWith_ = arguments;
  }
  static formatName_(projectId: string, name: string) {
    return name;
  }
}

class FakeInstanceConfig {
  calledWith_: IArguments;
  constructor() {
    this.calledWith_ = arguments;
  }
  static formatName_(projectId: string, name: string) {
    return name;
  }
}

describe('Spanner', () => {
  // tslint:disable-next-line variable-name
  let Spanner: typeof spnr.Spanner;
  let spanner: spnr.Spanner;
  let sandbox: sinon.SinonSandbox;

  const OPTIONS = {
    projectId: 'project-id',
  };

  before(() => {
    Spanner = proxyquire('../src', {
      './common-grpc/service': {
        GrpcService: FakeGrpcService,
      },
      '@google-cloud/promisify': fakePfy,
      './helper.js': {
        replaceProjectIdToken: fakeReplaceProjectIdToken,
        hasProjectIdToken,
      },
      'google-auth-library': {
        GoogleAuth: fakeGoogleAuth,
      },
      'grpc-gcp': fakeGrpcGcp,
      './codec.js': {codec: fakeCodec},
      './instance.js': {Instance: FakeInstance},
      './instance-config.js': {InstanceConfig: FakeInstanceConfig},
      './metrics/spanner-metrics-exporter': {
        CloudMonitoringMetricsExporter: RecordingCloudMonitoringMetricsExporter,
        resolveExporterConfig,
      },
      './v1': fakeV1,
    }).Spanner;
  });

  beforeEach(async () => {
    sandbox = sinon.createSandbox();
    fakeGapicClient = util.noop;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (fakeGapicClient as any).scopes = [];
    fakeV1.DatabaseAdminClient = fakeGapicClient;
    fakeV1.InstanceAdminClient = fakeGapicClient;
    fakeV1.SpannerClient = fakeGapicClient;
    fakeCodec.SpannerDate = util.noop;
    fakeCodec.Int = util.noop;
    await disableMetrics(sandbox);
    spanner = new Spanner(OPTIONS);
    spanner.projectId = OPTIONS.projectId;
    replaceProjectIdTokenOverride = null;
    getProjectIdOverride = null;
    recordedExporterCalls = [];
    exporterConstructorOverride = null;
  });

  afterEach(() => sandbox.restore());

  describe('instantiation', () => {
    const EXPECTED_OPTIONS = Object.assign({}, OPTIONS, {
      libName: 'gccl',
      libVersion: require('../../package.json').version,
      scopes: [],
      grpc,
      'grpc.keepalive_time_ms': 120000,
      'grpc.enable_channelz': 0,
      'grpc.callInvocationTransformer':
        fakeGrpcGcp().gcpCallInvocationTransformer,
      'grpc.channelFactoryOverride': fakeGrpcGcp().gcpChannelFactoryOverride,
      'grpc.gcpApiConfig': {
        calledWith_: apiConfig,
      },
    });

    it('should localize a cached gapic client map', () => {
      assert(spanner.clients_ instanceof Map);
      assert.strictEqual(spanner.clients_.size, 0);
    });

    it('should localize an instance map', () => {
      assert(spanner.instances_ instanceof Map);
      assert.strictEqual(spanner.instances_.size, 0);
    });

    it('should promisify all the things', () => {
      assert(promisified);
    });

    it('should create an auth instance from google-auth-library', () => {
      assert.deepStrictEqual(
        getFake(spanner.auth).calledWith_[0],
        EXPECTED_OPTIONS,
      );
    });

    it('should combine and uniquify all gapic client scopes', () => {
      const expectedScopes = ['a', 'b', 'c'];
      fakeV1.DatabaseAdminClient.scopes = ['a', 'c'];
      fakeV1.InstanceAdminClient.scopes = ['a', 'b'];
      fakeV1.SpannerClient.scopes = ['a', 'b', 'c'];

      const spanner = new Spanner(OPTIONS);

      const expectedOptions = Object.assign({}, EXPECTED_OPTIONS, {
        scopes: expectedScopes,
      });

      assert.deepStrictEqual(
        getFake(spanner.auth).calledWith_[0],
        expectedOptions,
      );
    });

    it('should override grpc settings', () => {
      const keepaliveOptions = {
        'grpc.keepalive_time_ms': 300,
        'grpc.keepalive_timeout_ms': 100,
      };
      const options = Object.assign({}, OPTIONS, keepaliveOptions);
      const spanner = new Spanner(options);
      const expectedOptions = Object.assign(
        {},
        EXPECTED_OPTIONS,
        keepaliveOptions,
      );
      assert.deepStrictEqual(
        getFake(spanner.auth).calledWith_[0],
        expectedOptions,
      );
    });

    it('should disable channelz by default and allow overriding it', () => {
      const spannerDefault = new Spanner(OPTIONS);
      assert.strictEqual(
        (spannerDefault.options as any)['grpc.enable_channelz'],
        0,
      );

      const spannerEnabled = new Spanner(
        Object.assign({}, OPTIONS, {'grpc.enable_channelz': 1}),
      );
      assert.strictEqual(
        (spannerEnabled.options as any)['grpc.enable_channelz'],
        1,
      );
    });

    it('should inherit from GrpcService', () => {
      assert(spanner instanceof FakeGrpcService);

      const config = getFake(spanner).calledWith_[0];
      const options = getFake(spanner).calledWith_[1];

      assert.deepStrictEqual(config, {
        baseUrl: 'spanner.googleapis.com',
        protosDir: path.resolve(__dirname, '../protos'),
        protoServices: {
          Operations: {
            path: 'google/longrunning/operations.proto',
            service: 'longrunning',
          },
        },
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
        packageJson: require('../../package.json'),
      });

      assert.deepStrictEqual(options, EXPECTED_OPTIONS);
    });

    it('should optionally accept a servicePath', () => {
      const SERVICE_PATH = 'abc.def.ghi';
      const spanner = new Spanner({servicePath: SERVICE_PATH});

      const config = getFake(spanner).calledWith_[0];

      assert.strictEqual(config.baseUrl, SERVICE_PATH);
    });

    it('should optionally accept routeToLeaderEnabled', () => {
      const spanner = new Spanner({routeToLeaderEnabled: false});
      assert.strictEqual(spanner.routeToLeaderEnabled, false);
    });

    it('should configure metrics if project Id is not passed', async () => {
      await enableMetrics(sandbox);
      const spanner = new Spanner();
      assert.strictEqual(MetricsTracerFactory.enabled, true);
      await disableMetrics(sandbox);
    });

    it('should optionally accept disableBuiltInMetrics', () => {
      const spanner = new Spanner({disableBuiltInMetrics: true});
      assert.strictEqual(asAny(spanner)._metricsEnabled, false);
    });

    it('should optionally accept directedReadOptions', () => {
      const fakeDirectedReadOptions = {
        includeReplicas: {
          replicaSelections: [
            {
              location: 'us-west1',
              type: protos.google.spanner.v1.DirectedReadOptions
                .ReplicaSelection.Type.READ_ONLY,
            },
          ],
          autoFailoverDisabled: true,
        },
      };

      const spanner = new Spanner({
        directedReadOptions: fakeDirectedReadOptions,
      });
      assert.strictEqual(spanner.directedReadOptions, fakeDirectedReadOptions);
    });

    it('should optionally accept defaultTransactionOptions', () => {
      const fakeDefaultTxnOptions = {
        defaultTransactionOptions: {
          isolationLevel: IsolationLevel.REPEATABLE_READ,
          readLockMode: ReadLockMode.PESSIMISTIC,
        },
      };

      const spanner = new Spanner(fakeDefaultTxnOptions);
      assert.strictEqual(
        spanner.defaultTransactionOptions,
        fakeDefaultTxnOptions.defaultTransactionOptions,
      );
    });

    it('should set projectFormattedName_', () => {
      assert.strictEqual(
        spanner.projectFormattedName_,
        `projects/${spanner.projectId}`,
      );
    });

    it('should set the commonHeaders_', () => {
      assert.deepStrictEqual(spanner.commonHeaders_, {
        [CLOUD_RESOURCE_HEADER]: spanner.projectFormattedName_,
        [AFE_SERVER_TIMING_HEADER]: 'true',
      });
    });

    describe('SPANNER_EMULATOR_HOST', () => {
      let currentEmulator: string | undefined;

      beforeEach(() => (currentEmulator = process.env.SPANNER_EMULATOR_HOST));

      afterEach(() => {
        if (currentEmulator) {
          process.env.SPANNER_EMULATOR_HOST = currentEmulator;
        } else {
          delete process.env.SPANNER_EMULATOR_HOST;
        }
      });

      it('should parse emulator host without port correctly', () => {
        const EMULATOR_HOST = 'somehost.local';
        process.env.SPANNER_EMULATOR_HOST = `${EMULATOR_HOST}`;

        const emulator = Spanner.getSpannerEmulatorHost();

        assert.deepStrictEqual(emulator, {endpoint: EMULATOR_HOST});
      });

      it('should parse emulator host with port correctly', () => {
        const EMULATOR_HOST = 'somehost.local';
        const EMULATOR_PORT = 1610;
        process.env.SPANNER_EMULATOR_HOST = `${EMULATOR_HOST}:${EMULATOR_PORT}`;

        const emulator = Spanner.getSpannerEmulatorHost();

        assert.deepStrictEqual(emulator, {
          endpoint: EMULATOR_HOST,
          port: EMULATOR_PORT,
        });
      });

      it('should reject emulator host with protocol', () => {
        try {
          const EMULATOR_HOST = 'https://somehost.local:1234';
          process.env.SPANNER_EMULATOR_HOST = `${EMULATOR_HOST}`;
          Spanner.getSpannerEmulatorHost();
          assert.fail('Missing expected error');
        } catch (e) {
          assert.strictEqual(
            (e as Error).message,
            'SPANNER_EMULATOR_HOST must not start with a protocol specification (http/https)',
          );
        }
      });

      it('should reject emulator host with invalid port number', () => {
        try {
          const EMULATOR_HOST = 'somehost.local:not_a_port';
          process.env.SPANNER_EMULATOR_HOST = `${EMULATOR_HOST}`;
          Spanner.getSpannerEmulatorHost();
          assert.fail('Missing expected error');
        } catch (e) {
          assert.strictEqual(
            (e as Error).message,
            'Invalid port number: not_a_port',
          );
        }
      });

      it('should use SPANNER_EMULATOR_HOST', () => {
        const EMULATOR_HOST = 'somehost.local';
        const EMULATOR_PORT = 1610;
        process.env.SPANNER_EMULATOR_HOST = `${EMULATOR_HOST}:${EMULATOR_PORT}`;
        const spanner = new Spanner();

        const config = getFake(spanner).calledWith_[0];
        const options = getFake(spanner).calledWith_[1];

        assert.strictEqual(config.baseUrl, EMULATOR_HOST);
        assert.strictEqual(options.port, EMULATOR_PORT);
      });
    });
  });

  describe('TPC tests', () => {
    const UNIVERSE_DOMAIN_CONSTANT = 'fake-universe-domain';

    it('should have default universe domain set to `googleapis.com`', () => {
      try {
        const spanner = new Spanner();
        // get default universe domain from spanner object when
        // neither of univserDomain and universe_domain are set
        // nor env GOOGLE_CLOUD_UNIVERSE_DOMAIN is set
        assert.strictEqual(spanner.universeDomain, 'googleapis.com');
        // GoogleAuthOption's univserseDomain property must be undefined here
        // as it will get configure to default value in the gax library
        // please see: https://github.com/googleapis/gax-nodejs/blob/de43edd3524b7f995bd3cf5c34ddead03828b546/gax/src/grpc.ts#L431
        assert.strictEqual(spanner.options.universeDomain, undefined);
      } catch (err) {
        assert.ifError(err);
      }
    });

    it('should optionally accept universeDomain', () => {
      const fakeOption = {
        universeDomain: UNIVERSE_DOMAIN_CONSTANT,
      };

      try {
        const spanner = new Spanner(fakeOption);
        // get universe domain from spanner object
        assert.strictEqual(spanner.universeDomain, fakeOption.universeDomain);
        // GoogleAuthOption's univserseDomain property must be set
        // to match it with the universe from Auth Client
        assert.strictEqual(
          spanner.options.universeDomain,
          fakeOption.universeDomain,
        );
      } catch (err) {
        assert.ifError(err);
      }
    });

    it('should optionally accept universe_domain', () => {
      const fakeOption = {
        universe_domain: UNIVERSE_DOMAIN_CONSTANT,
      };

      try {
        const spanner = new Spanner(fakeOption);
        // get universe domain from spanner object
        assert.strictEqual(spanner.universeDomain, fakeOption.universe_domain);
        // GoogleAuthOption's univserseDomain property must be set
        // to match it with the universe from Auth Client
        assert.strictEqual(
          spanner.options.universeDomain,
          fakeOption.universe_domain,
        );
      } catch (err) {
        assert.ifError(err);
      }
    });

    it('should set universe domain upon setting env GOOGLE_CLOUD_UNIVERSE_DOMAIN', () => {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = UNIVERSE_DOMAIN_CONSTANT;

      try {
        const spanner = new Spanner();
        // get universe domain from spanner object
        assert.strictEqual(spanner.universeDomain, UNIVERSE_DOMAIN_CONSTANT);
        // GoogleAuthOption's univserseDomain property must be set
        // to match it with the universe from Auth Client
        assert.strictEqual(
          spanner.options.universeDomain,
          UNIVERSE_DOMAIN_CONSTANT,
        );
      } catch (err) {
        assert.ifError(err);
      }
      delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    });

    it('should throw an error if universe_domain and universeDomain both are set to different values', () => {
      const fakeOption = {
        universeDomain: 'fake-universe-domain-1',
        universe_domain: 'fake-universe-domain-2',
      };
      const fakeError = new Error(
        'Please set either universe_domain or universeDomain, but not both.',
      );

      try {
        const spanner = new Spanner(fakeOption);
        // this line should never reach client must throw an error.
        throw new Error('should never reach this line');
      } catch (err) {
        assert.deepStrictEqual(err, fakeError);
      }
      delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    });
  });

  describe('built-in metrics endpoint and universe domain configuration', () => {
    let savedUniverseDomain: string | undefined;
    let savedMonitoringHost: string | undefined;
    let savedEmulatorHost: string | undefined;
    let savedDisableMetrics: string | undefined;

    beforeEach(async () => {
      savedUniverseDomain = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      savedMonitoringHost = process.env.SPANNER_MONITORING_HOST;
      savedEmulatorHost = process.env.SPANNER_EMULATOR_HOST;
      savedDisableMetrics = process.env.SPANNER_DISABLE_BUILTIN_METRICS;
      delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      delete process.env.SPANNER_MONITORING_HOST;
      delete process.env.SPANNER_EMULATOR_HOST;
      recordedExporterCalls = [];
      exporterConstructorOverride = null;
      getProjectIdOverride = null;
      await enableMetrics(sandbox);
    });

    afterEach(async () => {
      await MetricsTracerFactory.resetInstance();
      if (savedUniverseDomain === undefined) {
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      } else {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = savedUniverseDomain;
      }
      if (savedMonitoringHost === undefined) {
        delete process.env.SPANNER_MONITORING_HOST;
      } else {
        process.env.SPANNER_MONITORING_HOST = savedMonitoringHost;
      }
      if (savedEmulatorHost === undefined) {
        delete process.env.SPANNER_EMULATOR_HOST;
      } else {
        process.env.SPANNER_EMULATOR_HOST = savedEmulatorHost;
      }
      if (savedDisableMetrics === undefined) {
        delete process.env.SPANNER_DISABLE_BUILTIN_METRICS;
      } else {
        process.env.SPANNER_DISABLE_BUILTIN_METRICS = savedDisableMetrics;
      }
    });

    it('should reuse a caller-provided GoogleAuth instance', () => {
      const callerAuth = Object.create(fakeGoogleAuth.prototype);
      callerAuth.getProjectId = cb => cb && cb(null, 'caller-project');
      const clientWithCallerAuth = new Spanner(asAny({auth: callerAuth}));
      assert.strictEqual(clientWithCallerAuth.auth, callerAuth);
      assert.notStrictEqual(new Spanner().auth, callerAuth);
    });

    // T6: universeDomain, universe_domain, and GOOGLE_CLOUD_UNIVERSE_DOMAIN are forwarded to exporter.
    it('should forward universeDomain from option, universe_domain alias, and env var to exporter', async () => {
      new Spanner({
        projectId: 'tpc-project',
        universeDomain: 'my-tpc.example',
      });
      assert.strictEqual(recordedExporterCalls.length, 1);
      assert.strictEqual(
        recordedExporterCalls[0].options.universeDomain,
        'my-tpc.example',
      );
      assert.strictEqual(
        recordedExporterCalls[0].options.apiEndpoint,
        undefined,
      );

      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];

      new Spanner({
        projectId: 'tpc-project',
        universe_domain: 'my-tpc-snake.example',
      });
      assert.strictEqual(recordedExporterCalls.length, 1);
      assert.strictEqual(
        recordedExporterCalls[0].options.universeDomain,
        'my-tpc-snake.example',
      );

      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];

      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env-tpc.example';
      new Spanner({projectId: 'tpc-project'});
      assert.strictEqual(recordedExporterCalls.length, 1);
      assert.strictEqual(
        recordedExporterCalls[0].options.universeDomain,
        'env-tpc.example',
      );
    });

    // T7: Custom apiEndpoint or servicePath disables built-in metrics without affecting sibling clients.
    it('should disable built-in metrics for custom apiEndpoint or servicePath without clearing global flag for siblings', async () => {
      const apiEndpointClient = new Spanner({
        projectId: 'tpc-project',
        apiEndpoint: 'spanner.custom-universe.example',
      });
      assert.strictEqual(asAny(apiEndpointClient)._metricsEnabled, false);
      assert.strictEqual(recordedExporterCalls.length, 0);

      const servicePathClient = new Spanner({
        projectId: 'tpc-project',
        servicePath: 'spanner.custom-universe.example',
      });
      assert.strictEqual(asAny(servicePathClient)._metricsEnabled, false);
      assert.strictEqual(recordedExporterCalls.length, 0);

      // Verify a custom-endpoint client does not disable a pending default-universe sibling.
      const pendingCallbacks: Array<
        (err: Error | null, projectId?: string) => void
      > = [];
      getProjectIdOverride = cb => {
        if (cb) {
          pendingCallbacks.push(cb);
        }
      };
      const defaultClient = new Spanner();
      const siblingCustomClient = new Spanner({
        projectId: 'tpc-project',
        apiEndpoint: 'spanner.custom-universe.example',
      });
      assert.strictEqual(asAny(siblingCustomClient)._metricsEnabled, false);
      assert.strictEqual(MetricsTracerFactory.enabled, true);

      assert.strictEqual(pendingCallbacks.length, 1);
      pendingCallbacks[0](null, 'default-project');
      assert.strictEqual(asAny(defaultClient)._metricsEnabled, true);
      assert.strictEqual(recordedExporterCalls.length, 1);
      assert.strictEqual(
        recordedExporterCalls[0].options.universeDomain,
        'googleapis.com',
      );
    });

    // T8: SPANNER_MONITORING_HOST enables metrics on custom endpoint, ignores whitespace, and rejects malformed values.
    it('should honor SPANNER_MONITORING_HOST on custom endpoints and fail closed on malformed values', async () => {
      process.env.SPANNER_MONITORING_HOST =
        'monitoring.custom-universe.example:8443';
      const enabledClient = new Spanner({
        projectId: 'tpc-project',
        apiEndpoint: 'spanner.custom-universe.example',
      });
      assert.strictEqual(asAny(enabledClient)._metricsEnabled, true);
      assert.strictEqual(recordedExporterCalls.length, 1);
      assert.strictEqual(
        recordedExporterCalls[0].options.apiEndpoint,
        'monitoring.custom-universe.example:8443',
      );
      assert.strictEqual(
        recordedExporterCalls[0].options.universeDomain,
        'googleapis.com',
      );

      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];

      process.env.SPANNER_MONITORING_HOST = '   ';
      const whitespaceClient = new Spanner({
        projectId: 'tpc-project',
        apiEndpoint: 'spanner.custom-universe.example',
      });
      assert.strictEqual(asAny(whitespaceClient)._metricsEnabled, false);
      assert.strictEqual(recordedExporterCalls.length, 0);

      process.env.SPANNER_MONITORING_HOST = 'http://bad-host';
      assert.throws(() => new Spanner({projectId: 'tpc-project'}), Error);
      assert.throws(() => new Spanner(), Error);
    });

    // T9: Emulator, insecure creds, and explicit disable flags take precedence over SPANNER_MONITORING_HOST.
    it('should keep metrics disabled for emulator, insecure creds, or explicit disable flags even with SPANNER_MONITORING_HOST', async () => {
      process.env.SPANNER_MONITORING_HOST =
        'monitoring.custom-universe.example:8443';

      process.env.SPANNER_EMULATOR_HOST = 'localhost:9010';
      const emulatorClient = new Spanner({projectId: 'emulator-project'});
      assert.strictEqual(asAny(emulatorClient)._metricsEnabled, false);
      assert.strictEqual(recordedExporterCalls.length, 0);
      delete process.env.SPANNER_EMULATOR_HOST;

      const insecureClient = new Spanner({
        projectId: 'insecure-project',
        sslCreds: grpc.credentials.createInsecure(),
      });
      assert.strictEqual(asAny(insecureClient)._metricsEnabled, false);
      assert.strictEqual(recordedExporterCalls.length, 0);

      const optionDisabledClient = new Spanner({
        projectId: 'disabled-project',
        disableBuiltInMetrics: true,
      });
      assert.strictEqual(asAny(optionDisabledClient)._metricsEnabled, false);
      assert.strictEqual(recordedExporterCalls.length, 0);

      sandbox
        .stub(process.env, 'SPANNER_DISABLE_BUILTIN_METRICS')
        .value('true');
      const envDisabledClient = new Spanner({projectId: 'env-disabled'});
      assert.strictEqual(asAny(envDisabledClient)._metricsEnabled, false);
      assert.strictEqual(recordedExporterCalls.length, 0);
    });

    // T10: Synchronous universeDomain validation and async getProjectId callback error containment.
    it('should validate empty universeDomain synchronously when enabled and catch exporter throws in async getProjectId', () => {
      assert.throws(
        () => new Spanner({projectId: 'p', universeDomain: '   '}),
        /universeDomain cannot be empty/,
      );
      assert.throws(
        () => new Spanner({universeDomain: '   '}),
        /universeDomain cannot be empty/,
      );
      assert.throws(
        () => new Spanner({universeDomain: '   ', disableBuiltInMetrics: true}),
        /universeDomain cannot be empty/,
      );

      let capturedCallback:
        ((err: Error | null, projectId?: string) => void) | undefined;
      getProjectIdOverride = cb => {
        capturedCallback = cb;
      };
      exporterConstructorOverride = () => {
        throw new Error('exporter init failure');
      };
      const errorStub = sandbox.stub(console, 'error');
      const client = new Spanner();
      assert.ok(capturedCallback);
      assert.doesNotThrow(() => capturedCallback!(null, 'async-project'));
      assert.strictEqual(asAny(client)._metricsEnabled, false);
      assert.strictEqual(errorStub.calledOnce, true);
      assert.ok(
        (errorStub.getCall(0).args[0] as string).includes(
          'side metrics: exporter init failure',
        ),
      );
    });

    // T11: Sync mixed-universe clients each get an isolated MetricsTracerFactory and exporter.
    it('should isolate MetricsTracerFactory and exporter per universeDomain in the same process', () => {
      const clientA = new Spanner({projectId: 'project-a'});
      const clientB = new Spanner({
        projectId: 'project-b',
        universeDomain: 'custom-universe.example',
      });
      assert.strictEqual(asAny(clientA)._metricsEnabled, true);
      assert.strictEqual(asAny(clientB)._metricsEnabled, true);
      assert.strictEqual(MetricsTracerFactory.enabled, true);
      assert.strictEqual(recordedExporterCalls.length, 2);
      assert.strictEqual(
        recordedExporterCalls[0].options.universeDomain,
        'googleapis.com',
      );
      assert.strictEqual(
        recordedExporterCalls[1].options.universeDomain,
        'custom-universe.example',
      );
      assert.notStrictEqual(
        MetricsTracerFactory.getInstance('project-a', 'googleapis.com'),
        MetricsTracerFactory.getInstance(
          'project-b',
          'custom-universe.example',
        ),
      );
    });

    // T11b: Async mixed-universe clients (no projectId) each attach an isolated exporter in both callback orders.
    it('should isolate mixed-universe clients resolving getProjectId asynchronously in both orders', async () => {
      const runAsyncOrder = async (resolveFirstIndex: 0 | 1) => {
        await MetricsTracerFactory.resetInstance();
        MetricsTracerFactory.enabled = true;
        recordedExporterCalls = [];
        const callbacks: Array<
          (err: Error | null, projectId?: string) => void
        > = [];
        getProjectIdOverride = cb => {
          if (cb) {
            callbacks.push(cb);
          }
        };
        const clientA = new Spanner();
        const clientB = new Spanner({
          universeDomain: 'custom-universe.example',
        });
        assert.strictEqual(callbacks.length, 2);

        const secondIndex = resolveFirstIndex === 0 ? 1 : 0;
        callbacks[resolveFirstIndex](null, `project-${resolveFirstIndex}`);
        callbacks[secondIndex](null, `project-${secondIndex}`);

        const expectedFirstUniverse =
          resolveFirstIndex === 0
            ? 'googleapis.com'
            : 'custom-universe.example';
        const expectedSecondUniverse =
          resolveFirstIndex === 0
            ? 'custom-universe.example'
            : 'googleapis.com';

        assert.strictEqual(recordedExporterCalls.length, 2);
        assert.strictEqual(
          recordedExporterCalls[0].options.universeDomain,
          expectedFirstUniverse,
        );
        assert.strictEqual(
          recordedExporterCalls[1].options.universeDomain,
          expectedSecondUniverse,
        );
        assert.strictEqual(asAny(clientA)._metricsEnabled, true);
        assert.strictEqual(asAny(clientB)._metricsEnabled, true);
        assert.strictEqual(MetricsTracerFactory.enabled, true);
      };

      await runAsyncOrder(0);
      await runAsyncOrder(1);
    });

    // T12: Same-universe clients share the active exporter and keep metrics enabled (sync and async).
    it('should keep metrics enabled for same-universe clients sharing the exporter (sync and async)', () => {
      const warnStub = sandbox.stub(console, 'warn');
      const clientA = new Spanner({projectId: 'project-a'});
      const clientB = new Spanner({projectId: 'project-b'});
      assert.strictEqual(asAny(clientA)._metricsEnabled, true);
      assert.strictEqual(asAny(clientB)._metricsEnabled, true);
      assert.strictEqual(asAny(clientB).projectId_, 'project-b');
      assert.strictEqual(recordedExporterCalls.length, 1);

      const callbacks: Array<(err: Error | null, projectId?: string) => void> =
        [];
      getProjectIdOverride = cb => {
        if (cb) {
          callbacks.push(cb);
        }
      };
      const clientC = new Spanner();
      assert.strictEqual(callbacks.length, 1);
      callbacks[0](null, 'project-c');
      assert.strictEqual(asAny(clientC)._metricsEnabled, true);
      assert.strictEqual(asAny(clientC).projectId_, 'project-c');
      assert.strictEqual(recordedExporterCalls.length, 1);
      assert.strictEqual(warnStub.called, false);
    });

    // F3: Pin exact error message regex for malformed SPANNER_MONITORING_HOST.
    it('should reject malformed SPANNER_MONITORING_HOST with unsupported scheme error message', () => {
      process.env.SPANNER_MONITORING_HOST = 'http://bad-host';
      assert.throws(
        () => new Spanner({projectId: 'tpc-project'}),
        /Unsupported monitoring endpoint scheme/,
      );
      assert.throws(
        () => new Spanner(),
        /Unsupported monitoring endpoint scheme/,
      );
    });

    it('should accept https://, dns:///, and dns://<authority>/ SPANNER_MONITORING_HOST', () => {
      process.env.SPANNER_MONITORING_HOST =
        'https://monitoring.custom-universe.example:8443';
      const httpsClient = new Spanner({
        projectId: 'tpc-project',
        apiEndpoint: 'spanner.custom-universe.example',
      });
      assert.strictEqual(asAny(httpsClient)._metricsEnabled, true);
      assert.strictEqual(
        asAny(httpsClient)._monitoringTargetKey,
        'monitoring.custom-universe.example:8443',
      );
      assert.strictEqual(recordedExporterCalls.length, 1);

      process.env.SPANNER_MONITORING_HOST =
        'dns:///monitoring.custom-universe.example:8443';
      const dnsClient = new Spanner({
        projectId: 'tpc-project',
        apiEndpoint: 'spanner.custom-universe.example',
      });
      assert.strictEqual(asAny(dnsClient)._metricsEnabled, true);
      assert.strictEqual(
        asAny(dnsClient)._monitoringTargetKey,
        'monitoring.custom-universe.example:8443',
      );
      // Same normalized target key reuses the existing MetricsTracerFactory reader.
      assert.strictEqual(recordedExporterCalls.length, 1);

      process.env.SPANNER_MONITORING_HOST =
        'dns://8.8.8.8/monitoring.custom-universe.example:8443';
      const dnsAuthorityClient = new Spanner({
        projectId: 'tpc-project',
        apiEndpoint: 'spanner.custom-universe.example',
      });
      assert.strictEqual(asAny(dnsAuthorityClient)._metricsEnabled, true);
      assert.strictEqual(
        asAny(dnsAuthorityClient)._monitoringTargetKey,
        'dns://8.8.8.8/monitoring.custom-universe.example:8443',
      );
      assert.strictEqual(recordedExporterCalls.length, 2);
      assert.strictEqual(
        recordedExporterCalls[1].options.apiEndpoint,
        'dns://8.8.8.8/monitoring.custom-universe.example:8443',
      );
    });

    it('should keep built-in metrics active for an enabled client when a sibling disables metrics', async () => {
      const defaultClient = new Spanner({projectId: 'default-project'});
      const disabledSibling = new Spanner({
        projectId: 'disabled-project',
        disableBuiltInMetrics: true,
      });

      assert.strictEqual(asAny(defaultClient)._metricsEnabled, true);
      assert.strictEqual(asAny(disabledSibling)._metricsEnabled, false);

      const getInstanceSpy = sandbox.spy(MetricsTracerFactory, 'getInstance');
      sandbox
        .stub(defaultClient, 'prepareGapicRequest_')
        .callsFake((_cfg, cb) => cb(null, () => Promise.resolve('ok')));

      await defaultClient.request({
        client: 'SpannerClient',
        method: 'executeSql',
        reqOpts: {database: 'projects/default-project/instances/i/databases/d'},
        headers: {},
      });

      assert.ok(getInstanceSpy.calledOnce);
      assert.notStrictEqual(getInstanceSpy.firstCall.returnValue, null);
    });

    it('should set _metricsEnabled to false when async auth.getProjectId fails', () => {
      const errorStub = sandbox.stub(console, 'error');
      getProjectIdOverride = cb => {
        cb?.(new Error('project lookup failed'));
      };

      const client = new Spanner();
      assert.strictEqual(asAny(client)._metricsEnabled, false);
      assert.strictEqual(errorStub.calledOnce, true);
      assert.ok(
        (errorStub.getCall(0).args[0] as string).includes(
          'side metrics: project lookup failed',
        ),
      );

      errorStub.resetHistory();
      getProjectIdOverride = cb => {
        cb?.(null, '');
      };

      const emptyProjectClient = new Spanner();
      assert.strictEqual(asAny(emptyProjectClient)._metricsEnabled, false);
      assert.strictEqual(errorStub.calledOnce, true);
      assert.ok(
        !(errorStub.getCall(0).args[0] as string).includes('undefined'),
      );
    });

    it('should disable built-in metrics when custom port is configured without SPANNER_MONITORING_HOST', () => {
      const portClient = new Spanner({
        projectId: 'custom-port-project',
        port: 9010,
      });
      assert.strictEqual(asAny(portClient)._metricsEnabled, false);
      assert.strictEqual(recordedExporterCalls.length, 0);
    });

    it('should keep built-in metrics enabled when apiEndpoint, servicePath, or port match the default Spanner endpoint', () => {
      const defaultConfigs = [
        {apiEndpoint: 'spanner.googleapis.com'},
        {apiEndpoint: 'spanner.googleapis.com:443'},
        {apiEndpoint: '  SPANNER.GOOGLEAPIS.COM:443  '},
        {servicePath: 'spanner.googleapis.com'},
        {servicePath: 'spanner.googleapis.com:443'},
        {port: 443},
        {
          apiEndpoint: 'spanner.googleapis.com',
          port: 443,
        },
        {
          universeDomain: 'my-tpc.example',
          apiEndpoint: 'spanner.my-tpc.example',
          port: 443,
        },
        {
          universeDomain: 'my-tpc.example',
          servicePath: 'spanner.my-tpc.example:443',
        },
      ];
      for (const config of defaultConfigs) {
        const client = new Spanner({
          projectId: 'default-ep-project',
          ...config,
        });
        assert.strictEqual(
          asAny(client)._metricsEnabled,
          true,
          `Expected metrics enabled for ${JSON.stringify(config)}`,
        );
      }

      const customConfigs = [
        {apiEndpoint: 'spanner.googleapis.com:8443'},
        {apiEndpoint: 'regional-spanner.googleapis.com'},
        {servicePath: 'spanner.my-tpc.example'},
        {
          universeDomain: 'my-tpc.example',
          apiEndpoint: 'spanner.googleapis.com',
        },
        {apiEndpoint: 'spanner.googleapis.com', port: 9010},
      ];
      for (const config of customConfigs) {
        const client = new Spanner({projectId: 'custom-ep-project', ...config});
        assert.strictEqual(
          asAny(client)._metricsEnabled,
          false,
          `Expected metrics disabled for ${JSON.stringify(config)}`,
        );
      }
    });

    it('should treat null or empty port as unset and keep built-in metrics enabled, while non-443 ports disable them', () => {
      for (const port of [null, '', '   ', '443']) {
        const client = new Spanner(
          asAny({projectId: 'port-edge-project', port}),
        );
        assert.strictEqual(
          asAny(client)._metricsEnabled,
          true,
          `Expected metrics enabled for port ${JSON.stringify(port)}`,
        );
      }
      for (const port of [0, 'abc', 9010]) {
        const client = new Spanner(
          asAny({projectId: 'port-edge-project', port}),
        );
        assert.strictEqual(
          asAny(client)._metricsEnabled,
          false,
          `Expected metrics disabled for port ${JSON.stringify(port)}`,
        );
      }
    });

    it('should reject empty/whitespace or conflicting universeDomain and universe_domain options', () => {
      assert.throws(
        () =>
          new Spanner({
            projectId: 'p',
            universeDomain: '',
            universe_domain: 'my-tpc.example',
          }),
        /universeDomain cannot be empty/,
      );
      assert.throws(
        () =>
          new Spanner({
            projectId: 'p',
            universeDomain: '   ',
            universe_domain: 'my-tpc.example',
          }),
        /universeDomain cannot be empty/,
      );
      assert.throws(
        () =>
          new Spanner({
            projectId: 'p',
            universeDomain: 'my-tpc.example',
            universe_domain: '   ',
          }),
        /universeDomain cannot be empty/,
      );
      assert.throws(
        () =>
          new Spanner({
            projectId: 'p',
            universeDomain: 'my-tpc-a.example',
            universe_domain: 'my-tpc-b.example',
          }),
        /Please set either universe_domain or universeDomain, but not both/,
      );

      // A null counterpart is treated as unset and does not conflict in either order.
      const nullCamelClient = new Spanner({
        projectId: 'p',
        universeDomain: null as unknown as string,
        universe_domain: 'my-tpc.example',
      });
      assert.strictEqual(nullCamelClient.universeDomain, 'my-tpc.example');
      assert.strictEqual(
        asAny(nullCamelClient).options.universeDomain,
        'my-tpc.example',
      );
      const nullSnakeClient = new Spanner({
        projectId: 'p',
        universeDomain: 'my-tpc.example',
        universe_domain: null as unknown as string,
      });
      assert.strictEqual(nullSnakeClient.universeDomain, 'my-tpc.example');
      assert.strictEqual(
        asAny(nullSnakeClient).options.universeDomain,
        'my-tpc.example',
      );
    });

    it('should fall back to googleapis.com for empty GOOGLE_CLOUD_UNIVERSE_DOMAIN and reject explicit empty options', () => {
      const prevUniverse = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      try {
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
        const defaultClient = new Spanner({projectId: 'p'});
        assert.strictEqual(defaultClient.universeDomain, 'googleapis.com');
        assert.strictEqual(
          asAny(defaultClient).options.universeDomain,
          undefined,
        );

        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '   ';
        const envClient = new Spanner({projectId: 'p'});
        assert.strictEqual(envClient.universeDomain, 'googleapis.com');
        assert.strictEqual(asAny(envClient)._metricsEnabled, true);
        assert.strictEqual(asAny(envClient).options.universeDomain, undefined);

        assert.throws(
          () =>
            new Spanner({
              projectId: 'p',
              universeDomain: '',
              disableBuiltInMetrics: true,
            }),
          /universeDomain cannot be empty/,
        );
        assert.throws(
          () =>
            new Spanner({
              projectId: 'p',
              universe_domain: '   ',
              disableBuiltInMetrics: true,
            }),
          /universeDomain cannot be empty/,
        );

        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '  env-tpc.example  ';
        const nullOptionClient = new Spanner({
          projectId: 'p',
          universeDomain: null as unknown as string,
        });
        assert.strictEqual(nullOptionClient.universeDomain, 'env-tpc.example');
        assert.strictEqual(
          asAny(nullOptionClient).options.universeDomain,
          'env-tpc.example',
        );
      } finally {
        if (prevUniverse === undefined) {
          delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
        } else {
          process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = prevUniverse;
        }
      }
    });

    it('should always scope metrics auth strictly to monitoring.write without forcing universeDomain, and allocate lazily', async () => {
      for (const scopes of [
        undefined,
        ['https://www.googleapis.com/auth/cloud-platform'],
        ['https://www.googleapis.com/auth/spanner.data'],
        'https://www.googleapis.com/auth/spanner.data',
        [],
      ]) {
        await MetricsTracerFactory.resetInstance();
        recordedExporterCalls = [];
        const spanner = new Spanner(
          asAny({projectId: 'metrics-scopes', scopes}),
        );
        assert.strictEqual(recordedExporterCalls.length, 1);
        const metricsAuth = recordedExporterCalls[0].options.auth;
        assert.notStrictEqual(metricsAuth, spanner.auth);
        const metricsAuthOpts = getFake(metricsAuth).calledWith_[0];
        assert.deepStrictEqual(metricsAuthOpts.scopes, [
          'https://www.googleapis.com/auth/monitoring.write',
        ]);
        assert.strictEqual(metricsAuthOpts.universeDomain, undefined);
      }

      // Second client sharing the same factory reuses the existing reader.
      const secondClient = new Spanner({projectId: 'metrics-scopes'});
      assert.strictEqual(asAny(secondClient)._metricsEnabled, true);
      assert.strictEqual(recordedExporterCalls.length, 1);
    });

    it('should clone JWT authClient with metrics scopes when scoped, keep unscoped JWTs self-signed, and pass through non-JWT authClient unchanged', async () => {
      for (const jwtScopes of [
        ['https://www.googleapis.com/auth/spanner.data'],
        ['https://www.googleapis.com/auth/cloud-platform'],
        'https://www.googleapis.com/auth/spanner.data',
      ]) {
        await MetricsTracerFactory.resetInstance();
        recordedExporterCalls = [];
        const scopedJwt = new JWT({
          email: 'sa@proj.iam.gserviceaccount.com',
          key: 'fake-key',
          scopes: jwtScopes,
        });
        new Spanner(asAny({projectId: 'scoped-jwt', authClient: scopedJwt}));
        const cloned = getFake(recordedExporterCalls[0].options.auth)
          .calledWith_[0].authClient as JWT;
        assert.ok(cloned instanceof JWT);
        assert.notStrictEqual(cloned, scopedJwt);
        assert.deepStrictEqual(cloned.scopes, [
          'https://www.googleapis.com/auth/monitoring.write',
        ]);
        assert.deepStrictEqual(scopedJwt.scopes, jwtScopes);

        await MetricsTracerFactory.resetInstance();
        recordedExporterCalls = [];
        const cachedAuth = {
          getClient: async () => scopedJwt,
          getProjectId: async () => 'scoped-jwt-auth',
          cachedCredential: scopedJwt,
        };
        new Spanner(asAny({projectId: 'scoped-jwt-auth', auth: cachedAuth}));
        const clonedFromAuth = getFake(recordedExporterCalls[0].options.auth)
          .calledWith_[0].authClient as JWT;
        assert.ok(clonedFromAuth instanceof JWT);
        assert.notStrictEqual(clonedFromAuth, scopedJwt);
        assert.deepStrictEqual(clonedFromAuth.scopes, [
          'https://www.googleapis.com/auth/monitoring.write',
        ]);
        assert.deepStrictEqual(scopedJwt.scopes, jwtScopes);
      }

      for (const unscopedScopes of [undefined, [] as string[], '']) {
        await MetricsTracerFactory.resetInstance();
        recordedExporterCalls = [];
        const unscopedJwt = new JWT({
          email: 'sa@proj.iam.gserviceaccount.com',
          key: 'fake-key',
          scopes: unscopedScopes,
        });
        new Spanner(
          asAny({projectId: 'unscoped-jwt', authClient: unscopedJwt}),
        );
        const clonedUnscoped = getFake(recordedExporterCalls[0].options.auth)
          .calledWith_[0].authClient as JWT;
        assert.ok(clonedUnscoped instanceof JWT);
        assert.notStrictEqual(clonedUnscoped, unscopedJwt);
        assert.deepStrictEqual(clonedUnscoped.scopes, unscopedScopes);
      }

      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];
      const keyFileJwt = new JWT({keyFile: '/tmp/sa.json'});
      new Spanner(asAny({projectId: 'jwt-keyfile', authClient: keyFileJwt}));
      const clonedKeyFile = getFake(recordedExporterCalls[0].options.auth)
        .calledWith_[0].authClient as JWT;
      assert.notStrictEqual(clonedKeyFile, keyFileJwt);
      assert.strictEqual(clonedKeyFile.keyFile, '/tmp/sa.json');
      assert.strictEqual(clonedKeyFile.scopes, undefined);

      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];
      const richJwt = new JWT({
        email: 'sa@proj.iam.gserviceaccount.com',
        key: 'fake-key',
        subject: 'delegated@example.com',
        additionalClaims: {custom: 'claim'},
        quotaProjectId: 'billing-proj',
      });
      new Spanner(asAny({projectId: 'jwt-rich', authClient: richJwt}));
      const clonedRich = getFake(recordedExporterCalls[0].options.auth)
        .calledWith_[0].authClient as JWT;
      assert.notStrictEqual(clonedRich, richJwt);
      assert.strictEqual(clonedRich.scopes, undefined);
      assert.strictEqual(clonedRich.subject, 'delegated@example.com');
      assert.deepStrictEqual(clonedRich.additionalClaims, {custom: 'claim'});
      assert.strictEqual(clonedRich.quotaProjectId, 'billing-proj');

      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];
      const oauthClient = new OAuth2Client();
      new Spanner(asAny({projectId: 'non-jwt', authClient: oauthClient}));
      assert.strictEqual(
        getFake(recordedExporterCalls[0].options.auth).calledWith_[0]
          .authClient,
        oauthClient,
      );

      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];
      new Spanner(asAny({projectId: 'null-auth-client', authClient: null}));
      assert.strictEqual(
        getFake(recordedExporterCalls[0].options.auth).calledWith_[0]
          .authClient,
        null,
      );
    });

    it('should accept structural GoogleAuth on options.auth and derive isolated metrics auth from its credential source', async () => {
      // Non-auth object falls back to a Spanner-built GoogleAuth.
      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];
      const badAuth = {notAnAuth: true};
      const fallbackSpanner = new Spanner(
        asAny({projectId: 'bad-auth', auth: badAuth}),
      );
      assert.notStrictEqual(fallbackSpanner.auth, badAuth);

      // Structural GoogleAuth-like with jsonContent and clientOptions.
      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];
      const jsonCreds = {client_email: 'sa@p.iam', private_key: 'k'};
      const structuralJsonAuth = {
        getClient: async () => ({}),
        getProjectId: (cb?: (err: Error | null, id?: string) => void) =>
          cb ? cb(null, 'struct-json') : Promise.resolve('struct-json'),
        jsonContent: jsonCreds,
        clientOptions: {quotaProjectId: 'qp-1'},
      };
      const jsonSpanner = new Spanner(
        asAny({
          projectId: 'struct-json',
          auth: structuralJsonAuth,
          keyFilename: '/ignored.json',
        }),
      );
      assert.strictEqual(jsonSpanner.auth, structuralJsonAuth);
      const jsonMetricsOpts = getFake(recordedExporterCalls[0].options.auth)
        .calledWith_[0];
      assert.strictEqual(jsonMetricsOpts.auth, undefined);
      assert.strictEqual(jsonMetricsOpts.credentials, jsonCreds);
      assert.strictEqual(jsonMetricsOpts.keyFilename, undefined);
      assert.deepStrictEqual(jsonMetricsOpts.clientOptions, {
        quotaProjectId: 'qp-1',
      });
      assert.deepStrictEqual(jsonMetricsOpts.scopes, [
        'https://www.googleapis.com/auth/monitoring.write',
      ]);

      // Structural GoogleAuth-like with keyFilename.
      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];
      const structuralKeyFileAuth = {
        getClient: async () => ({}),
        getProjectId: () => Promise.resolve('struct-kf'),
        keyFilename: '/tmp/from-auth.json',
      };
      new Spanner(
        asAny({
          projectId: 'struct-kf',
          auth: structuralKeyFileAuth,
          credentials: jsonCreds,
        }),
      );
      const kfMetricsOpts = getFake(recordedExporterCalls[0].options.auth)
        .calledWith_[0];
      assert.strictEqual(kfMetricsOpts.keyFilename, '/tmp/from-auth.json');
      assert.strictEqual(kfMetricsOpts.credentials, undefined);

      // Structural GoogleAuth-like with non-JWT cachedCredential.
      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];
      const oauthClient = new OAuth2Client();
      const structuralOAuth = {
        getClient: async () => oauthClient,
        getProjectId: () => Promise.resolve('struct-oauth'),
        cachedCredential: oauthClient,
      };
      new Spanner(asAny({projectId: 'struct-oauth', auth: structuralOAuth}));
      const oauthMetricsOpts = getFake(recordedExporterCalls[0].options.auth)
        .calledWith_[0];
      assert.strictEqual(oauthMetricsOpts.authClient, oauthClient);

      // Structural GoogleAuth-like with no explicit credential source (ADC).
      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];
      const structuralAdcAuth = {
        getClient: async () => ({}),
        getProjectId: () => Promise.resolve('struct-adc'),
        clientOptions: {},
      };
      new Spanner(asAny({projectId: 'struct-adc', auth: structuralAdcAuth}));
      const adcMetricsOpts = getFake(recordedExporterCalls[0].options.auth)
        .calledWith_[0];
      assert.strictEqual(adcMetricsOpts.auth, undefined);
      assert.strictEqual(adcMetricsOpts.credentials, undefined);
      assert.strictEqual(adcMetricsOpts.keyFilename, undefined);
      assert.strictEqual(adcMetricsOpts.authClient, undefined);
      assert.strictEqual(adcMetricsOpts.clientOptions, undefined);
    });

    it('should not mix top-level Spanner credential options into metrics auth derived from an ADC-only caller GoogleAuth', () => {
      const callerAuth = Object.create(fakeGoogleAuth.prototype);
      callerAuth.getProjectId = cb => cb && cb(null, 'caller-project');
      const topLevelJwt = new JWT({
        email: 'other@proj.iam.gserviceaccount.com',
        key: 'fake-key',
      });
      new Spanner(
        asAny({
          projectId: 'caller-project',
          auth: callerAuth,
          keyFilename: '/tmp/spanner-level-option.json',
          authClient: topLevelJwt,
          apiKey: 'top-level-key',
        }),
      );
      assert.strictEqual(recordedExporterCalls.length, 1);
      const metricsOpts = getFake(recordedExporterCalls[0].options.auth)
        .calledWith_[0];
      assert.strictEqual(metricsOpts.auth, undefined);
      assert.strictEqual(metricsOpts.keyFilename, undefined);
      assert.strictEqual(metricsOpts.credentials, undefined);
      assert.strictEqual(metricsOpts.authClient, undefined);
      assert.strictEqual(metricsOpts.apiKey, undefined);
      assert.deepStrictEqual(metricsOpts.scopes, [
        'https://www.googleapis.com/auth/monitoring.write',
      ]);
    });

    it('should reject partial structural auth objects and primitives on options.auth and isolate caller clientOptions from mutation', async () => {
      for (const invalidAuth of [
        null,
        'not-auth',
        42,
        {getClient: async () => ({})},
        {getProjectId: () => Promise.resolve('p')},
      ]) {
        await MetricsTracerFactory.resetInstance();
        recordedExporterCalls = [];
        const spanner = new Spanner(
          asAny({projectId: 'invalid-auth-edge', auth: invalidAuth}),
        );
        assert.notStrictEqual(spanner.auth, invalidAuth);
        assert.strictEqual(recordedExporterCalls.length, 1);
      }

      // Shallow-copied clientOptions prevents downstream mutation of callerAuth.clientOptions.
      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];
      const callerClientOptions: Record<string, unknown> = {
        quotaProjectId: 'qp-orig',
      };
      const structuralAuth = {
        getClient: async () => ({}),
        getProjectId: () => Promise.resolve('client-opts-isolation'),
        clientOptions: callerClientOptions,
      };
      new Spanner(
        asAny({projectId: 'client-opts-isolation', auth: structuralAuth}),
      );
      const metricsClientOpts = getFake(recordedExporterCalls[0].options.auth)
        .calledWith_[0].clientOptions as Record<string, unknown>;
      assert.notStrictEqual(metricsClientOpts, callerClientOptions);
      metricsClientOpts.quotaProjectId = 'mutated';
      assert.strictEqual(callerClientOptions.quotaProjectId, 'qp-orig');

      // Async getProjectId via options.auth initializes metrics lazily with cloned auth.
      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];
      const asyncCallerAuth = {
        getClient: async () => ({}),
        getProjectId: (cb?: (err: Error | null, id?: string) => void) => {
          if (cb) {
            cb(null, 'async-caller-project');
            return;
          }
          return Promise.resolve('async-caller-project');
        },
        keyFilename: '/tmp/async-caller.json',
      };
      const asyncSpanner = new Spanner(asAny({auth: asyncCallerAuth}));
      assert.strictEqual(asyncSpanner.auth, asyncCallerAuth);
      assert.strictEqual(recordedExporterCalls.length, 1);
      assert.notStrictEqual(
        recordedExporterCalls[0].options.auth,
        asyncCallerAuth,
      );
      assert.strictEqual(
        getFake(recordedExporterCalls[0].options.auth).calledWith_[0]
          .keyFilename,
        '/tmp/async-caller.json',
      );

      // Pre-warmed GCE/Cloud Run Compute cachedCredential and stale clientOptions.scopes
      // are not carried into metrics auth so metrics resolve a fresh Compute with monitoring.write.
      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];
      const computeCallerAuth = {
        getClient: async () => ({serviceAccountEmail: 'default'}),
        getProjectId: () => Promise.resolve('compute-caller-proj'),
        cachedCredential: {
          serviceAccountEmail: 'default',
          scopes: ['https://www.googleapis.com/auth/spanner.data'],
        },
        clientOptions: {
          scopes: ['https://www.googleapis.com/auth/spanner.data'],
          quotaProjectId: 'qp-compute',
        },
      };
      new Spanner(
        asAny({projectId: 'compute-caller-proj', auth: computeCallerAuth}),
      );
      const computeMetricsOpts = getFake(recordedExporterCalls[0].options.auth)
        .calledWith_[0];
      assert.strictEqual(computeMetricsOpts.authClient, undefined);
      assert.deepStrictEqual(computeMetricsOpts.clientOptions, {
        quotaProjectId: 'qp-compute',
      });
      assert.deepStrictEqual(computeMetricsOpts.scopes, [
        'https://www.googleapis.com/auth/monitoring.write',
      ]);

      // clientOptions containing only stale scopes is omitted entirely.
      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];
      const scopesOnlyClientOptsAuth = {
        getClient: async () => ({}),
        getProjectId: () => Promise.resolve('scopes-only-opts'),
        clientOptions: {
          scopes: ['https://www.googleapis.com/auth/spanner.data'],
        },
      };
      new Spanner(
        asAny({
          projectId: 'scopes-only-opts',
          auth: scopesOnlyClientOptsAuth,
        }),
      );
      assert.strictEqual(
        getFake(recordedExporterCalls[0].options.auth).calledWith_[0]
          .clientOptions,
        undefined,
      );
    });

    it('should keep an explicitly chosen non-default Compute service account when deriving metrics auth from caller GoogleAuth', () => {
      const callerAuth = {
        getClient: async () => ({}),
        getProjectId: () => Promise.resolve('compute-sa-proj'),
        cachedCredential: {
          serviceAccountEmail: 'metrics-sa@proj.iam.gserviceaccount.com',
          scopes: ['https://www.googleapis.com/auth/spanner.data'],
        },
      };
      new Spanner(asAny({projectId: 'compute-sa-proj', auth: callerAuth}));
      assert.strictEqual(recordedExporterCalls.length, 1);
      const metricsOpts = getFake(recordedExporterCalls[0].options.auth)
        .calledWith_[0];
      assert.ok(metricsOpts.authClient);
      assert.strictEqual(
        metricsOpts.authClient.serviceAccountEmail,
        'metrics-sa@proj.iam.gserviceaccount.com',
      );
    });

    function assertUniverseDomainStripped(auth: {}) {
      const authOpts = getFake(auth).calledWith_[0];
      assert.strictEqual(authOpts.universeDomain, undefined);
      assert.strictEqual(authOpts.universe_domain, undefined);
    }

    it('should strip universeDomain and universe_domain before constructing GoogleAuth while keeping them on spanner.options', async () => {
      const camelSpanner = new Spanner({
        projectId: 'ud-strip-camel',
        universeDomain: 'my-tpc.example',
      });
      assert.strictEqual(camelSpanner.universeDomain, 'my-tpc.example');
      assert.strictEqual(
        asAny(camelSpanner.options).universeDomain,
        'my-tpc.example',
      );
      assertUniverseDomainStripped(camelSpanner.auth);
      assertUniverseDomainStripped(recordedExporterCalls[0].options.auth);

      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];
      const snakeSpanner = new Spanner({
        projectId: 'ud-strip-snake',
        universe_domain: 'my-tpc.example',
      });
      assert.strictEqual(snakeSpanner.universeDomain, 'my-tpc.example');
      assert.strictEqual(
        asAny(snakeSpanner.options).universeDomain,
        'my-tpc.example',
      );
      assert.strictEqual(
        asAny(snakeSpanner.options).universe_domain,
        'my-tpc.example',
      );
      assertUniverseDomainStripped(snakeSpanner.auth);
      assertUniverseDomainStripped(recordedExporterCalls[0].options.auth);

      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];
      const jwt = new JWT({
        email: 'sa@proj.iam.gserviceaccount.com',
        key: 'fake-key',
      });
      new Spanner({
        projectId: 'ud-strip-jwt',
        universeDomain: 'my-tpc.example',
        authClient: jwt,
      });
      assertUniverseDomainStripped(recordedExporterCalls[0].options.auth);

      await MetricsTracerFactory.resetInstance();
      recordedExporterCalls = [];
      const clientOptsSpanner = new Spanner({
        projectId: 'ud-strip-client-opts',
        universeDomain: 'my-tpc.example',
        clientOptions: {universeDomain: 'override.example'},
      });
      assertUniverseDomainStripped(clientOptsSpanner.auth);
      assert.strictEqual(
        getFake(clientOptsSpanner.auth).calledWith_[0].clientOptions
          .universeDomain,
        'override.example',
      );
      assertUniverseDomainStripped(recordedExporterCalls[0].options.auth);
      assert.strictEqual(
        getFake(recordedExporterCalls[0].options.auth).calledWith_[0]
          .clientOptions.universeDomain,
        'override.example',
      );
    });

    it('should strip GOOGLE_CLOUD_UNIVERSE_DOMAIN-derived universeDomain before constructing GoogleAuth', () => {
      const prevUniverse = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env-tpc.example';
      try {
        const spanner = new Spanner({projectId: 'ud-strip-env'});
        assert.strictEqual(spanner.universeDomain, 'env-tpc.example');
        assert.strictEqual(
          asAny(spanner.options).universeDomain,
          'env-tpc.example',
        );
        assertUniverseDomainStripped(spanner.auth);
        assertUniverseDomainStripped(recordedExporterCalls[0].options.auth);
      } finally {
        if (prevUniverse === undefined) {
          delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
        } else {
          process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = prevUniverse;
        }
      }
    });

    it('should trim universeDomain consistently on Spanner and exporter options', () => {
      const client = new Spanner({
        projectId: 'tpc-project',
        universeDomain: '  my-tpc.example  ',
      });
      assert.strictEqual(client.universeDomain, 'my-tpc.example');
      assert.strictEqual(client.options.universeDomain, 'my-tpc.example');
      assert.strictEqual(
        getFake(client).calledWith_[0].baseUrl,
        'spanner.my-tpc.example',
      );
      assert.strictEqual(
        recordedExporterCalls[0].options.universeDomain,
        'my-tpc.example',
      );
    });

    it('should resolve the universe- and monitoring-host-scoped factory during Spanner.request()', async () => {
      process.env.SPANNER_MONITORING_HOST = 'monitoring.my-tpc.example:8443';
      const client = new Spanner({
        projectId: 'tpc-project',
        universeDomain: 'my-tpc.example',
      });
      const getInstanceSpy = sandbox.spy(MetricsTracerFactory, 'getInstance');
      sandbox
        .stub(client, 'prepareGapicRequest_')
        .callsFake((_cfg, cb) => cb(null, () => Promise.resolve('ok')));

      await client.request({
        client: 'SpannerClient',
        method: 'executeSql',
        reqOpts: {database: 'projects/tpc-project/instances/i/databases/d'},
        headers: {},
      });

      assert.deepStrictEqual(getInstanceSpy.firstCall.args, [
        'tpc-project',
        'my-tpc.example',
        'monitoring.my-tpc.example:8443',
      ]);
    });
  });

  describe('date', () => {
    it('should create a default SpannerDate instance', () => {
      const customValue = {};

      fakeCodec.SpannerDate = class {
        constructor() {
          return customValue;
        }
      };

      const date = Spanner.date();
      assert.strictEqual(date, customValue);
    });

    it('should create a SpannerDate instance', () => {
      const value = '1999-1-1';
      const customValue = {};

      fakeCodec.SpannerDate = class {
        constructor(value_) {
          assert.strictEqual(value_, value);
          return customValue;
        }
      };

      const date = Spanner.date(value);
      assert.strictEqual(date, customValue);
    });

    it('should create a SpannerDate instance from year/month/day', () => {
      const year = 1999;
      const month = 1;
      const day = 1;
      const customValue = {};

      fakeCodec.SpannerDate = class {
        constructor(year_, month_, day_) {
          assert.strictEqual(year_, year);
          assert.strictEqual(month_, month);
          assert.strictEqual(day_, day);
          return customValue;
        }
      };

      const date = Spanner.date(year, month, day);
      assert.strictEqual(date, customValue);
    });

    it('should create a SpannerDate instance in year 0', () => {
      const year = 0;
      const month = 1;
      const day = 1;
      const customValue = {};

      fakeCodec.SpannerDate = class {
        constructor(year_, month_, day_) {
          assert.strictEqual(year_, year);
          assert.strictEqual(month_, month);
          assert.strictEqual(day_, day);
          return customValue;
        }
      };

      const date = Spanner.date(year, month, day);
      assert.strictEqual(date, customValue);
    });
  });

  describe('timestamp', () => {
    it('should create a PreciseDate instance', () => {
      const date = Spanner.timestamp();
      assert(date instanceof PreciseDate);
    });

    it('should return same instance if a PreciseData was given', () => {
      const timestamp = new PreciseDate('2019-02-08T10:34:29.481145231Z');
      const converted_timestamp = Spanner.timestamp(timestamp);
      assert(timestamp instanceof PreciseDate);
      assert.deepStrictEqual(converted_timestamp, timestamp);
    });
  });

  describe('float', () => {
    it('should create a Float instance', () => {
      const value = {};
      const customValue = {};

      fakeCodec.Float = class {
        constructor(value_) {
          assert.strictEqual(value_, value);
          return customValue;
        }
      };

      const float = Spanner.float(value);
      assert.strictEqual(float, customValue);
    });
  });

  describe('float32', () => {
    it('should create a Float32 instance', () => {
      const value = {};
      const customValue = {};

      fakeCodec.Float32 = class {
        constructor(value_) {
          assert.strictEqual(value_, value);
          return customValue;
        }
      };

      const float32 = Spanner.float32(value);
      assert.strictEqual(float32, customValue);
    });
  });

  describe('int', () => {
    it('should create an Int instance', () => {
      const value = {};
      const customValue = {};

      fakeCodec.Int = class {
        constructor(value_) {
          assert.strictEqual(value_, value);
          return customValue;
        }
      };

      const int = Spanner.int(value);
      assert.strictEqual(int, customValue);
    });
  });

  describe('struct', () => {
    it('should create a struct from JSON', () => {
      const json = {};
      const fakeStruct = [];
      fakeCodec.Struct = {
        fromJSON(value) {
          assert.strictEqual(value, json);
          return fakeStruct;
        },
      };
      const struct = Spanner.struct(json);
      assert.strictEqual(struct, fakeStruct);
    });

    it('should create a struct from an Array', () => {
      const arr = [];
      const fakeStruct = [];

      fakeCodec.Struct = {
        fromArray(value) {
          assert.strictEqual(value, arr);
          return fakeStruct;
        },
      };

      const struct = Spanner.struct(arr);

      assert.strictEqual(struct, fakeStruct);
    });
  });

  describe('numeric', () => {
    it('should create a Numeric instance', () => {
      const value = '3.145';
      const customValue = {value: '3.145'};

      fakeCodec.Numeric = class {
        constructor(value_) {
          assert.strictEqual(value_, value);
          return customValue;
        }
      };

      const numeric = Spanner.numeric(value);
      assert.strictEqual(numeric, customValue);
    });
  });

  describe('pgNumeric', () => {
    it('should create a PGNumeric instance', () => {
      const value = '3.145';
      const customValue = {value: '3.145'};

      fakeCodec.PGNumeric = class {
        constructor(value_) {
          assert.strictEqual(value_, value);
          return customValue;
        }
      };

      const pgNumeric = Spanner.pgNumeric(value);
      assert.strictEqual(pgNumeric, customValue);
    });
  });

  describe('jsonb', () => {
    it('should create a PGJsonb instance', () => {
      const value = {
        key1: 'value1',
        key2: 'value2',
      };
      const customValue = {
        value: {
          key1: 'value1',
          key2: 'value2',
        },
      };

      fakeCodec.PGJsonb = class {
        constructor(value_) {
          assert.strictEqual(value_, value);
          return customValue;
        }
      };

      const pgJsonb = Spanner.pgJsonb(value);
      assert.strictEqual(pgJsonb, customValue);
    });
  });

  describe('interval', () => {
    it('should create an Interval instance', () => {
      const months = 18;
      const days = -25;
      const nanos = BigInt('1234567891234');
      const customValue = {};

      fakeCodec.Interval = class {
        constructor(months_, days_, nanoseconds_) {
          assert.strictEqual(months_, months);
          assert.strictEqual(days_, days);
          assert.strictEqual(nanoseconds_, nanos);
          return customValue;
        }
      };

      const interval = Spanner.interval(months, days, nanos);
      assert.strictEqual(interval, customValue);
    });
  });

  describe('protoMessage', () => {
    it('should create a ProtoMessage instance', () => {
      const protoMessageParams = {
        value: music.SingerInfo.create({
          singerId: 2,
          genre: music.Genre.POP,
          birthDate: 'January',
        }),
        messageFunction: music.SingerInfo,
        fullName: 'examples.spanner.music.SingerInfo',
      };

      const customValue = {
        value: {
          singerId: 2,
          genre: music.Genre.POP,
          birthDate: 'January',
        },
        messageFunction: music.SingerInfo,
        fullName: 'examples.spanner.music.SingerInfo',
      };

      fakeCodec.ProtoMessage = class {
        constructor(value_) {
          assert.strictEqual(value_, protoMessageParams);
          return customValue;
        }
      };

      const protoMessage = Spanner.protoMessage(protoMessageParams);
      assert.strictEqual(protoMessage, customValue);
    });
  });

  describe('protoEnum', () => {
    it('should create a ProtoEnum instance', () => {
      const enumParams = {
        value: music.Genre.JAZZ,
        enumObject: music.Genre,
        fullName: 'examples.spanner.music.Genre',
      };

      const customValue = {
        value: music.Genre.JAZZ,
        enumObject: music.Genre,
        fullName: 'examples.spanner.music.Genre',
      };

      fakeCodec.ProtoEnum = class {
        constructor(value_) {
          assert.strictEqual(value_, enumParams);
          return customValue;
        }
      };

      const protoEnum = Spanner.protoEnum(enumParams);
      assert.strictEqual(protoEnum, customValue);
    });
  });

  describe('createInstance', () => {
    const NAME = 'instance-name';
    let PATH;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const CONFIG: any = {
      config: 'b',
    };
    const ORIGINAL_CONFIG = Object.assign({}, CONFIG);

    beforeEach(() => {
      PATH = 'projects/' + spanner.projectId + '/instances/' + NAME;
      spanner.request = util.noop;
    });

    it('should throw if a name is not provided', () => {
      assert.throws(() => {
        void spanner.createInstance(null!, {} as CreateInstanceRequest);
      }, /A name is required to create an instance\./);
    });

    it('should throw if a config object is not provided', () => {
      assert.throws(() => {
        void spanner.createInstance(NAME, null!);
      }, /A configuration object is required to create an instance\./);
    });

    it('should set the correct defaults on the request', done => {
      const stub = sandbox.stub(FakeInstance, 'formatName_').returns(PATH);

      spanner.request = config => {
        const [projectId, name] = stub.lastCall.args;
        assert.strictEqual(projectId, spanner.projectId);
        assert.strictEqual(name, NAME);

        assert.deepStrictEqual(CONFIG, ORIGINAL_CONFIG);
        assert.strictEqual(config.client, 'InstanceAdminClient');
        assert.strictEqual(config.method, 'createInstance');

        const reqOpts = config.reqOpts;
        assert.deepStrictEqual(reqOpts, {
          parent: 'projects/' + spanner.projectId,
          instanceId: NAME,
          instance: {
            name: PATH,
            displayName: NAME,
            nodeCount: 1,
            processingUnits: undefined,
            config: `projects/project-id/instanceConfigs/${CONFIG.config}`,
          },
        });
        assert.strictEqual(config.gaxOpts, undefined);
        assert.deepStrictEqual(config.headers, spanner.commonHeaders_);
        done();
      };
      spanner.createInstance(NAME, CONFIG, assert.ifError);
    });

    it('should accept a path', () => {
      const stub = sandbox.stub(FakeInstance, 'formatName_').callThrough();
      spanner.createInstance(PATH, CONFIG, assert.ifError);

      const [, name] = stub.lastCall.args;
      assert.strictEqual(name, PATH);
    });

    it('should accept the displayName', done => {
      const displayName = 'my-instance';
      const config = Object.assign({}, CONFIG, {displayName});

      spanner.request = config => {
        assert.strictEqual(config.reqOpts.instance.displayName, displayName);
        done();
      };

      spanner.createInstance(NAME, config, assert.ifError);
    });

    it('should accept the edition', done => {
      const edition =
        protos.google.spanner.admin.instance.v1.Instance.Edition.STANDARD;
      const config = Object.assign({}, CONFIG, {edition});

      spanner.request = config => {
        assert.strictEqual(config.reqOpts.instance.edition, edition);
        done();
      };

      spanner.createInstance(NAME, config, assert.ifError);
    });

    it('should create an instance with processing units', done => {
      const processingUnits = 500;
      const config = Object.assign({}, CONFIG, {processingUnits});

      spanner.request = config => {
        assert.strictEqual(
          config.reqOpts.instance.processingUnits,
          processingUnits,
        );
        assert.strictEqual(config.reqOpts.instance.nodeCount, undefined);
        done();
      };

      spanner.createInstance(NAME, config, assert.ifError);
    });

    it('should throw if both nodes and processingUnits are given', () => {
      const nodeCount = 1;
      const processingUnits = 500;
      const config = Object.assign({}, CONFIG, {nodeCount, processingUnits});

      assert.throws(() => {
        void spanner.createInstance(NAME, config);
      }, /Only one of nodeCount or processingUnits can be specified\./);
    });

    it('should accept gaxOptions', done => {
      const cfg = Object.assign({}, CONFIG, {gaxOptions: {}});
      spanner.request = config => {
        assert.strictEqual(config.gaxOpts, cfg.gaxOptions);
        done();
      };
      spanner.createInstance(NAME, cfg, assert.ifError);
    });

    describe('config.nodes', () => {
      it('should rename to nodeCount', () => {
        const config = Object.assign({}, CONFIG, {nodes: 10});
        const stub = sandbox.stub(spanner, 'request');
        spanner.createInstance(NAME, config, assert.ifError);

        const [config_] = stub.lastCall.args;
        const reqOpts = config_.reqOpts;
        assert.strictEqual(reqOpts.instance.nodeCount, config.nodes);
        assert.strictEqual(reqOpts.instance.nodes, undefined);
      });
    });

    describe('config.config', () => {
      it('should format a name', done => {
        const name = 'config-name';
        const config = Object.assign({}, CONFIG, {config: name});
        const originalConfig = Object.assign({}, config);
        spanner.request = config_ => {
          assert.deepStrictEqual(config, originalConfig);
          const reqOpts = config_.reqOpts;
          assert.strictEqual(
            reqOpts.instance.config,
            'projects/' + spanner.projectId + '/instanceConfigs/' + name,
          );
          done();
        };
        spanner.createInstance(NAME, config, assert.ifError);
      });
    });

    describe('error', () => {
      const ERROR = new Error('Error.');
      const API_RESPONSE = {};

      beforeEach(() => {
        spanner.request = (config, callback) => {
          callback(ERROR, null, API_RESPONSE);
        };
      });

      it('should execute callback with error & API response', done => {
        spanner.createInstance(NAME, CONFIG, (err, instance, op, resp) => {
          assert.strictEqual(err, ERROR);
          assert.strictEqual(instance, null);
          assert.strictEqual(op, null);
          assert.strictEqual(resp, API_RESPONSE);
          done();
        });
      });
    });

    describe('success', () => {
      const OPERATION = {};
      const API_RESPONSE = {};

      beforeEach(() => {
        spanner.request = (config, callback) => {
          callback(null, OPERATION, API_RESPONSE);
        };
      });

      it('should create an Instance and return an Operation', done => {
        const formattedName = 'formatted-name';
        sandbox.stub(FakeInstance, 'formatName_').returns(formattedName);
        const fakeInstanceInstance = {} as spnr.Instance;
        const instanceStub = sandbox
          .stub(spanner, 'instance')
          .returns(fakeInstanceInstance);

        spanner.createInstance(NAME, CONFIG, (err, instance, op, resp) => {
          assert.ifError(err);
          const [instanceName] = instanceStub.lastCall.args;
          assert.strictEqual(instanceName, formattedName);
          assert.strictEqual(instance, fakeInstanceInstance);
          assert.strictEqual(op, OPERATION);
          assert.strictEqual(resp, API_RESPONSE);
          done();
        });
      });
    });
  });

  describe('getInstances', () => {
    const OPTIONS: GetInstancesOptions = {
      filter: 'b',
    };
    const ORIGINAL_OPTIONS = Object.assign({}, OPTIONS);

    beforeEach(() => {
      spanner.request = util.noop;
    });

    it('should make the correct request', done => {
      const expectedReqOpts = Object.assign({}, OPTIONS, {
        parent: 'projects/' + spanner.projectId,
      });

      spanner.request = config => {
        assert.strictEqual(config.client, 'InstanceAdminClient');
        assert.strictEqual(config.method, 'listInstances');

        assert.deepStrictEqual(config.reqOpts, expectedReqOpts);
        assert.notStrictEqual(config.reqOpts, OPTIONS);
        assert.deepStrictEqual(OPTIONS, ORIGINAL_OPTIONS);

        assert.deepStrictEqual(config.gaxOpts, {});
        assert.deepStrictEqual(config.headers, spanner.commonHeaders_);

        done();
      };

      spanner.getInstances(OPTIONS as GetInstancesOptions, assert.ifError);
    });

    it('should pass pageSize and pageToken from gaxOptions into reqOpts', done => {
      const pageSize = 3;
      const pageToken = 'token';
      const gaxOptions = {pageSize, pageToken, timeout: 1000};
      const options = Object.assign({}, OPTIONS, {gaxOptions});
      const expectedReqOpts = Object.assign(
        {},
        OPTIONS,
        {
          parent: 'projects/' + spanner.projectId,
        },
        {pageSize: gaxOptions.pageSize, pageToken: gaxOptions.pageToken},
      );
      const expectedGaxOpts = {timeout: 1000};

      spanner.request = config => {
        assert.deepStrictEqual(config.reqOpts, expectedReqOpts);
        assert.notStrictEqual(config.gaxOpts, gaxOptions);
        assert.notDeepStrictEqual(config.gaxOpts, gaxOptions);
        assert.deepStrictEqual(config.gaxOpts, expectedGaxOpts);
        assert.deepStrictEqual(config.headers, spanner.commonHeaders_);

        done();
      };

      spanner.getInstances(options, assert.ifError);
    });

    it('pageSize and pageToken in options should take precedence over gaxOptions', done => {
      const pageSize = 3;
      const pageToken = 'token';
      const gaxOptions = {pageSize, pageToken, timeout: 1000};

      const optionsPageSize = 5;
      const optionsPageToken = 'optionsToken';
      const options = Object.assign({}, OPTIONS, {
        pageSize: optionsPageSize,
        pageToken: optionsPageToken,
        gaxOptions,
      });
      const expectedReqOpts = Object.assign(
        {},
        OPTIONS,
        {
          parent: 'projects/' + spanner.projectId,
        },
        {pageSize: optionsPageSize, pageToken: optionsPageToken},
      );

      const expectedGaxOpts = {timeout: 1000};

      spanner.request = config => {
        assert.deepStrictEqual(config.reqOpts, expectedReqOpts);
        assert.notStrictEqual(config.gaxOpts, gaxOptions);
        assert.notDeepStrictEqual(config.gaxOpts, gaxOptions);
        assert.deepStrictEqual(config.gaxOpts, expectedGaxOpts);
        assert.deepStrictEqual(config.headers, spanner.commonHeaders_);

        done();
      };

      spanner.getInstances(options, assert.ifError);
    });

    it('should not require options', done => {
      spanner.request = config => {
        assert.deepStrictEqual(config.reqOpts, {
          parent: 'projects/' + spanner.projectId,
        });

        assert.deepStrictEqual(config.gaxOpts, {});

        done();
      };

      spanner.getInstances(assert.ifError);
    });

    describe('error', () => {
      const GAX_RESPONSE_ARGS = [new Error('Error.'), null, null, {}];

      beforeEach(() => {
        spanner.request = (config, callback) => {
          callback(...GAX_RESPONSE_ARGS);
        };
      });

      it('should execute callback with original arguments', done => {
        spanner.getInstances(OPTIONS as GetInstancesOptions, (...args) => {
          assert.deepStrictEqual(args, GAX_RESPONSE_ARGS);
          done();
        });
      });
    });

    describe('success', () => {
      const INSTANCES = [
        {
          name: 'instance-name',
        },
      ];

      const GAX_RESPONSE_ARGS = [null, INSTANCES, null, {}];

      beforeEach(() => {
        spanner.request = (config, callback) => {
          callback(...GAX_RESPONSE_ARGS);
        };
      });

      it('should create and return Instance objects', done => {
        const fakeInstanceInstance = {} as spnr.Instance;

        spanner.instance = name => {
          assert.strictEqual(name, INSTANCES[0].name);
          return fakeInstanceInstance;
        };

        spanner.getInstances(OPTIONS as GetInstancesOptions, (...args) => {
          assert.ifError(args[0]);
          assert.strictEqual(args[0], GAX_RESPONSE_ARGS[0]);
          const instance = args[1]!.pop();
          assert.strictEqual(instance, fakeInstanceInstance);
          assert.strictEqual(instance!.metadata, GAX_RESPONSE_ARGS[1]![0]);
          assert.strictEqual(args[2], GAX_RESPONSE_ARGS[2]);
          assert.strictEqual(args[3], GAX_RESPONSE_ARGS[3]);
          done();
        });
      });

      it('should return a complete nextQuery object', done => {
        const pageSize = 1;
        const filter = 'filter';
        const NEXTPAGEREQUEST = {
          parent: 'projects/' + spanner.projectId,
          pageSize,
          filter,
          pageToken: 'pageToken',
        };
        const GAX_RESPONSE_ARGS = [null, [], NEXTPAGEREQUEST, {}];

        const GETINSTANCESOPTIONS = {
          pageSize,
          filter,
          gaxOptions: {timeout: 1000, autoPaginate: false},
        };
        const EXPECTEDNEXTQUERY = Object.assign(
          {},
          GETINSTANCESOPTIONS,
          NEXTPAGEREQUEST,
        );
        spanner.request = (config, callback) => {
          callback(...GAX_RESPONSE_ARGS);
        };
        function callback(err, instances, nextQuery) {
          assert.deepStrictEqual(nextQuery, EXPECTEDNEXTQUERY);
          done();
        }
        spanner.getInstances(GETINSTANCESOPTIONS, callback);
      });
    });
  });

  describe('getInstancesStream', () => {
    const OPTIONS: GetInstancesOptions = {
      filter: 'b',
    };
    const ORIGINAL_OPTIONS = Object.assign({}, OPTIONS);
    const returnValue = {};

    it('should make and return the correct gax API call', () => {
      const expectedReqOpts = Object.assign({}, OPTIONS, {
        parent: 'projects/' + spanner.projectId,
      });

      spanner.requestStream = config => {
        assert.strictEqual(config.client, 'InstanceAdminClient');
        assert.strictEqual(config.method, 'listInstancesStream');

        assert.deepStrictEqual(config.reqOpts, expectedReqOpts);
        assert.notStrictEqual(config.reqOpts, OPTIONS);
        assert.deepStrictEqual(OPTIONS, ORIGINAL_OPTIONS);

        assert.deepStrictEqual(config.gaxOpts, {});
        assert.deepStrictEqual(config.headers, spanner.commonHeaders_);
        return returnValue as Duplex;
      };

      const returnedValue = spanner.getInstancesStream(OPTIONS);
      assert.strictEqual(returnedValue, returnValue);
    });

    it('should pass pageSize and pageToken from gaxOptions into reqOpts', () => {
      const pageSize = 3;
      const pageToken = 'token';
      const gaxOptions = {pageSize, pageToken, timeout: 1000};
      const options = {gaxOptions};
      const expectedReqOpts = Object.assign(
        {},
        {
          parent: 'projects/' + spanner.projectId,
        },
        {pageSize: gaxOptions.pageSize, pageToken: gaxOptions.pageToken},
      );
      const expectedGaxOpts = {timeout: 1000};

      spanner.requestStream = config => {
        assert.deepStrictEqual(config.reqOpts, expectedReqOpts);
        assert.notStrictEqual(config.gaxOpts, gaxOptions);
        assert.notDeepStrictEqual(config.gaxOpts, gaxOptions);
        assert.deepStrictEqual(config.gaxOpts, expectedGaxOpts);
        assert.deepStrictEqual(config.headers, spanner.commonHeaders_);

        return returnValue;
      };

      const returnedValue = spanner.getInstancesStream(options);
      assert.strictEqual(returnedValue, returnValue);
    });

    it('pageSize and pageToken in options should take precedence over gaxOptions', () => {
      const pageSize = 3;
      const pageToken = 'token';
      const gaxOptions = {pageSize, pageToken, timeout: 1000};

      const optionsPageSize = 5;
      const optionsPageToken = 'optionsToken';
      const options = {
        pageSize: optionsPageSize,
        pageToken: optionsPageToken,
        gaxOptions,
      };
      const expectedReqOpts = Object.assign(
        {},
        {
          parent: 'projects/' + spanner.projectId,
        },
        {pageSize: optionsPageSize, pageToken: optionsPageToken},
      );
      const expectedGaxOpts = {timeout: 1000};

      spanner.requestStream = config => {
        assert.deepStrictEqual(config.reqOpts, expectedReqOpts);
        assert.notStrictEqual(config.gaxOpts, gaxOptions);
        assert.notDeepStrictEqual(config.gaxOpts, gaxOptions);
        assert.deepStrictEqual(config.gaxOpts, expectedGaxOpts);
        assert.deepStrictEqual(config.headers, spanner.commonHeaders_);

        return returnValue;
      };

      const returnedValue = spanner.getInstancesStream(options);
      assert.strictEqual(returnedValue, returnValue);
    });

    it('should not require options', () => {
      spanner.requestStream = config => {
        assert.deepStrictEqual(config.reqOpts, {
          parent: 'projects/' + spanner.projectId,
        });

        assert.deepStrictEqual(config.gaxOpts, {});

        return returnValue;
      };

      const returnedValue = spanner.getInstancesStream();
      assert.strictEqual(returnedValue, returnValue);
    });
  });

  describe('createInstanceConfig', () => {
    const NAME = 'instance-config-name';
    let PATH;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const CONFIG: any = {
      baseConfig: 'x',
    };
    const ORIGINAL_CONFIG = Object.assign({}, CONFIG);

    beforeEach(() => {
      PATH = 'projects/' + spanner.projectId + '/instanceConfigs/' + NAME;
      spanner.request = util.noop;
    });

    it('should throw if a name is not provided', () => {
      assert.throws(() => {
        void spanner.createInstanceConfig(
          null!,
          {} as CreateInstanceConfigRequest,
        );
      }, /A name is required to create an instance config\./);
    });

    it('should throw if a config object is not provided', () => {
      assert.throws(() => {
        void spanner.createInstanceConfig(NAME, null!);
      }, /A configuration object is required to create an instance config\./);
    });

    it('should throw if the provided config object does not have baseConfig', () => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const {baseConfig, ...CONFIG_WITHOUT_BASE_CONFIG} = ORIGINAL_CONFIG;
      assert.throws(() => {
        void spanner.createInstanceConfig(NAME, CONFIG_WITHOUT_BASE_CONFIG!);
      }, /Base instance config is required to create an instance config\./);
    });

    it('should set the correct defaults on the request', done => {
      const stub = sandbox
        .stub(FakeInstanceConfig, 'formatName_')
        .returns(PATH);

      spanner.request = config => {
        const [projectId, name] = stub.lastCall.args;
        assert.strictEqual(projectId, spanner.projectId);
        assert.strictEqual(name, NAME);

        assert.deepStrictEqual(CONFIG, ORIGINAL_CONFIG);
        assert.strictEqual(config.client, 'InstanceAdminClient');
        assert.strictEqual(config.method, 'createInstanceConfig');

        const reqOpts = config.reqOpts;
        assert.deepStrictEqual(reqOpts, {
          parent: 'projects/' + spanner.projectId,
          instanceConfigId: NAME,
          instanceConfig: {
            name: PATH,
            displayName: NAME,
            baseConfig: `projects/project-id/instanceConfigs/${CONFIG.baseConfig}`,
          },
        });
        assert.strictEqual(config.gaxOpts, undefined);
        assert.deepStrictEqual(config.headers, spanner.commonHeaders_);
        done();
      };
      spanner.createInstanceConfig(NAME, CONFIG, assert.ifError);
    });

    it('should accept a path', () => {
      const stub = sandbox
        .stub(FakeInstanceConfig, 'formatName_')
        .callThrough();
      spanner.createInstanceConfig(PATH, CONFIG, assert.ifError);

      const [, name] = stub.lastCall.args;
      assert.strictEqual(name, PATH);
    });

    it('should accept the displayName', done => {
      const displayName = 'my-instance-config-display-name';
      const config = Object.assign({}, CONFIG, {displayName});

      spanner.request = config => {
        assert.strictEqual(
          config.reqOpts.instanceConfig.displayName,
          displayName,
        );
        done();
      };

      spanner.createInstanceConfig(NAME, config, assert.ifError);
    });

    it('should accept gaxOptions', done => {
      const cfg = Object.assign({}, CONFIG, {gaxOptions: {}});
      spanner.request = config => {
        assert.strictEqual(config.gaxOpts, cfg.gaxOptions);
        done();
      };
      spanner.createInstanceConfig(NAME, cfg, assert.ifError);
    });

    describe('error', () => {
      const ERROR = new Error('Error.');
      const API_RESPONSE = {};

      beforeEach(() => {
        spanner.request = (config, callback) => {
          callback(ERROR, null, API_RESPONSE);
        };
      });

      it('should execute callback with error & API response', done => {
        spanner.createInstanceConfig(
          NAME,
          CONFIG,
          (err, instance, op, resp) => {
            assert.strictEqual(err, ERROR);
            assert.strictEqual(instance, null);
            assert.strictEqual(op, null);
            assert.strictEqual(resp, API_RESPONSE);
            done();
          },
        );
      });
    });

    describe('success', () => {
      const OPERATION = {};
      const API_RESPONSE = {};

      beforeEach(() => {
        spanner.request = (config, callback) => {
          callback(null, OPERATION, API_RESPONSE);
        };
      });

      it('should create an Instance and return an Operation', done => {
        const formattedName = 'formatted-name';
        sandbox.stub(FakeInstanceConfig, 'formatName_').returns(formattedName);
        const fakeInstanceConfigInstanceConfig = {} as spnr.InstanceConfig;
        const instanceStub = sandbox
          .stub(spanner, 'instanceConfig')
          .returns(fakeInstanceConfigInstanceConfig);

        spanner.createInstanceConfig(
          NAME,
          CONFIG,
          (err, instance, op, resp) => {
            assert.ifError(err);
            const [instanceConfigName] = instanceStub.lastCall.args;
            assert.strictEqual(instanceConfigName, formattedName);
            assert.strictEqual(instance, fakeInstanceConfigInstanceConfig);
            assert.strictEqual(op, OPERATION);
            assert.strictEqual(resp, API_RESPONSE);
            done();
          },
        );
      });
    });
  });

  describe('getInstanceConfigs', () => {
    beforeEach(() => {
      spanner.request = util.noop;
    });

    it('should make and return the correct request', () => {
      const options: GetInstanceConfigsOptions = {
        pageSize: 5,
        gaxOptions: {autoPaginate: false},
      };
      const expectedQuery = Object.assign({}, options, {
        parent: 'projects/' + spanner.projectId,
      });
      delete expectedQuery.gaxOptions;

      function callback() {}

      const returnValue = {};

      spanner.request = config => {
        assert.strictEqual(config.client, 'InstanceAdminClient');
        assert.strictEqual(config.method, 'listInstanceConfigs');

        const reqOpts = config.reqOpts;
        assert.deepStrictEqual(reqOpts, expectedQuery);
        assert.notStrictEqual(reqOpts, options);

        const gaxOpts = config.gaxOpts;
        assert.deepStrictEqual(gaxOpts, options.gaxOptions);
        assert.deepStrictEqual(config.headers, spanner.commonHeaders_);

        return returnValue;
      };

      const returnedValue = spanner.getInstanceConfigs(options, callback);
      assert.strictEqual(returnedValue, returnValue);
    });

    it('should pass pageSize and pageToken from gaxOptions into reqOpts', done => {
      const pageSize = 3;
      const pageToken = 'token';
      const gaxOptions = {pageSize, pageToken, timeout: 1000};
      const options = Object.assign({}, OPTIONS, {gaxOptions});
      const expectedReqOpts = Object.assign(
        {},
        OPTIONS,
        {
          parent: 'projects/' + spanner.projectId,
        },
        {pageSize: gaxOptions.pageSize, pageToken: gaxOptions.pageToken},
      );
      const expectedGaxOpts = {timeout: 1000};

      spanner.request = config => {
        assert.deepStrictEqual(config.reqOpts, expectedReqOpts);
        assert.notStrictEqual(config.gaxOpts, gaxOptions);
        assert.notDeepStrictEqual(config.gaxOpts, gaxOptions);
        assert.deepStrictEqual(config.gaxOpts, expectedGaxOpts);
        assert.deepStrictEqual(config.headers, spanner.commonHeaders_);

        done();
      };

      spanner.getInstanceConfigs(options, assert.ifError);
    });

    it('pageSize and pageToken in options should take precedence over gaxOptions', done => {
      const pageSize = 3;
      const pageToken = 'token';
      const gaxOptions = {pageSize, pageToken, timeout: 1000};

      const optionsPageSize = 5;
      const optionsPageToken = 'optionsToken';
      const options = Object.assign({}, OPTIONS, {
        pageSize: optionsPageSize,
        pageToken: optionsPageToken,
        gaxOptions,
      });
      const expectedReqOpts = Object.assign(
        {},
        OPTIONS,
        {
          parent: 'projects/' + spanner.projectId,
        },
        {pageSize: optionsPageSize, pageToken: optionsPageToken},
      );
      const expectedGaxOpts = {timeout: 1000};

      spanner.request = config => {
        assert.deepStrictEqual(config.reqOpts, expectedReqOpts);
        assert.notStrictEqual(config.gaxOpts, gaxOptions);
        assert.notDeepStrictEqual(config.gaxOpts, gaxOptions);
        assert.deepStrictEqual(config.gaxOpts, expectedGaxOpts);
        assert.deepStrictEqual(config.headers, spanner.commonHeaders_);

        done();
      };

      spanner.getInstanceConfigs(options, assert.ifError);
    });

    it('should not require options', done => {
      spanner.request = config => {
        const reqOpts = config.reqOpts;
        assert.deepStrictEqual(reqOpts, {
          parent: 'projects/' + spanner.projectId,
        });
        assert.deepStrictEqual(config.gaxOpts, {});

        done();
      };

      spanner.getInstanceConfigs(assert.ifError);
    });

    it('should return a complete nextQuery object', done => {
      const pageSize = 1;
      const filter = 'filter';
      const NEXTPAGEREQUEST = {
        parent: 'projects/' + spanner.projectId,
        pageSize,
        filter,
        pageToken: 'pageToken',
      };
      const RESPONSE = [null, [], NEXTPAGEREQUEST, {}];

      const GETINSTANCECONFIGSOPTIONS = {
        pageSize,
        filter,
        gaxOptions: {timeout: 1000, autoPaginate: false},
      };
      const EXPECTEDNEXTQUERY = Object.assign(
        {},
        GETINSTANCECONFIGSOPTIONS,
        NEXTPAGEREQUEST,
      );
      spanner.request = (config, callback) => {
        callback(...RESPONSE);
      };
      function callback(err, instanceConfigs, nextQuery) {
        assert.deepStrictEqual(nextQuery, EXPECTEDNEXTQUERY);
        done();
      }
      spanner.getInstanceConfigs(GETINSTANCECONFIGSOPTIONS, callback);
    });
  });

  describe('getInstanceConfigOperations', () => {
    const OPTIONS = {
      a: 'b',
    } as spnr.GetInstanceConfigOperationsOptions;
    const ORIGINAL_OPTIONS = Object.assign({}, OPTIONS);

    it('should make the correct request', done => {
      const gaxOpts = {
        timeout: 1000,
      };
      const options = {a: 'b', gaxOptions: gaxOpts};

      const expectedReqOpts = Object.assign({}, OPTIONS, {
        parent: spanner.projectFormattedName_,
      });

      spanner.request = config => {
        assert.strictEqual(config.client, 'InstanceAdminClient');
        assert.strictEqual(config.method, 'listInstanceConfigOperations');
        assert.deepStrictEqual(config.reqOpts, expectedReqOpts);

        assert.notStrictEqual(config.reqOpts, OPTIONS);
        assert.deepStrictEqual(OPTIONS, ORIGINAL_OPTIONS);

        assert.deepStrictEqual(config.gaxOpts, options.gaxOptions);
        done();
      };

      spanner.getInstanceConfigOperations(options, assert.ifError);
    });

    it('should pass pageSize and pageToken from gaxOptions into reqOpts', done => {
      const pageSize = 3;
      const pageToken = 'token';
      const gaxOptions = {pageSize, pageToken, timeout: 1000};
      const expectedGaxOpts = {timeout: 1000};
      const options = Object.assign({}, OPTIONS, {gaxOptions});
      const expectedReqOpts = Object.assign(
        {},
        OPTIONS,
        {
          parent: spanner.projectFormattedName_,
        },
        {pageSize: gaxOptions.pageSize, pageToken: gaxOptions.pageToken},
      );

      spanner.request = config => {
        assert.deepStrictEqual(config.reqOpts, expectedReqOpts);
        assert.notStrictEqual(config.gaxOpts, gaxOptions);
        assert.notDeepStrictEqual(config.gaxOpts, gaxOptions);
        assert.deepStrictEqual(config.gaxOpts, expectedGaxOpts);

        done();
      };

      spanner.getInstanceConfigOperations(options, assert.ifError);
    });

    it('pageSize and pageToken in options should take precedence over gaxOptions', done => {
      const pageSize = 3;
      const pageToken = 'token';
      const gaxOptions = {pageSize, pageToken, timeout: 1000};
      const expectedGaxOpts = {timeout: 1000};

      const optionsPageSize = 5;
      const optionsPageToken = 'optionsToken';
      const options = Object.assign({}, OPTIONS, {
        pageSize: optionsPageSize,
        pageToken: optionsPageToken,
        gaxOptions,
      });
      const expectedReqOpts = Object.assign(
        {},
        OPTIONS,
        {
          parent: spanner.projectFormattedName_,
        },
        {pageSize: optionsPageSize, pageToken: optionsPageToken},
      );

      spanner.request = config => {
        assert.deepStrictEqual(config.reqOpts, expectedReqOpts);
        assert.notStrictEqual(config.gaxOpts, gaxOptions);
        assert.notDeepStrictEqual(config.gaxOpts, gaxOptions);
        assert.deepStrictEqual(config.gaxOpts, expectedGaxOpts);

        done();
      };

      spanner.getInstanceConfigOperations(options, assert.ifError);
    });

    it('should not require options', done => {
      spanner.request = config => {
        assert.deepStrictEqual(config.reqOpts, {
          parent: spanner.projectFormattedName_,
        });

        assert.deepStrictEqual(config.gaxOpts, {});
        done();
      };

      spanner.getInstanceConfigOperations(assert.ifError);
    });

    it('should return a complete nextQuery object', done => {
      const pageSize = 1;
      const filter = 'filter';
      const NEXT_PAGE_REQUEST = {
        parent: spanner.projectFormattedName_,
        pageSize,
        filter,
        pageToken: 'pageToken',
      };
      const RESPONSE = [null, [], NEXT_PAGE_REQUEST, {}];

      const GET_INSTANCE_CONFIGS_OPERATIONS_OPTIONS = {
        pageSize,
        filter,
        gaxOptions: {timeout: 1000, autoPaginate: false},
      };
      const EXPECTED_NEXT_QUERY = Object.assign(
        {},
        GET_INSTANCE_CONFIGS_OPERATIONS_OPTIONS,
        NEXT_PAGE_REQUEST,
      );
      spanner.request = (config, callback) => {
        callback(...RESPONSE);
      };
      function callback(err, instanceConfigOps, nextQuery) {
        assert.deepStrictEqual(nextQuery, EXPECTED_NEXT_QUERY);
        done();
      }
      spanner.getInstanceConfigOperations(
        GET_INSTANCE_CONFIGS_OPERATIONS_OPTIONS,
        callback,
      );
    });
  });

  describe('getInstanceConfigsStream', () => {
    beforeEach(() => {
      spanner.requestStream = util.noop;
    });

    const OPTIONS = {
      gaxOptions: {autoPaginate: false},
    };
    const returnValue = {};

    it('should make and return the correct gax API call', () => {
      const expectedOptions: {gaxOptions?: {}} = Object.assign({}, OPTIONS, {
        parent: 'projects/' + spanner.projectId,
      });
      delete expectedOptions.gaxOptions;
      const returnValue = {};

      spanner.requestStream = config => {
        assert.strictEqual(config.client, 'InstanceAdminClient');
        assert.strictEqual(config.method, 'listInstanceConfigsStream');

        const reqOpts = config.reqOpts;
        assert.deepStrictEqual(reqOpts, expectedOptions);
        assert.notStrictEqual(reqOpts, OPTIONS);

        assert.deepStrictEqual(config.gaxOpts, OPTIONS.gaxOptions);
        assert.deepStrictEqual(config.headers, spanner.commonHeaders_);

        return returnValue;
      };

      const returnedValue = spanner.getInstanceConfigsStream(
        OPTIONS as GetInstanceConfigsOptions,
      );
      assert.strictEqual(returnedValue, returnValue);
    });

    it('should not require options', () => {
      const expectedOptions = {
        parent: 'projects/' + spanner.projectId,
      };
      const returnValue = {};

      spanner.requestStream = config => {
        assert.strictEqual(config.client, 'InstanceAdminClient');
        assert.strictEqual(config.method, 'listInstanceConfigsStream');

        const reqOpts = config.reqOpts;
        assert.deepStrictEqual(reqOpts, expectedOptions);

        assert.deepStrictEqual(config.gaxOpts, {});

        return returnValue;
      };
      const returnedValue = spanner.getInstanceConfigsStream();
      assert.strictEqual(returnedValue, returnValue);
    });

    it('should pass pageSize and pageToken from gaxOptions into reqOpts', () => {
      const pageSize = 3;
      const pageToken = 'token';
      const gaxOptions = {pageSize, pageToken, timeout: 1000};
      const options: {gaxOptions?: {}} = {gaxOptions};
      const expectedReqOpts = extend(
        true,
        {},
        options,
        {
          parent: 'projects/' + spanner.projectId,
        },
        {pageSize: gaxOptions.pageSize, pageToken: gaxOptions.pageToken},
      );
      delete expectedReqOpts.gaxOptions;
      const expectedGaxOpts = {timeout: 1000};

      spanner.requestStream = config => {
        assert.deepStrictEqual(config.reqOpts, expectedReqOpts);
        assert.notStrictEqual(config.gaxOpts, gaxOptions);
        assert.notDeepStrictEqual(config.gaxOpts, gaxOptions);
        assert.deepStrictEqual(config.gaxOpts, expectedGaxOpts);
        assert.deepStrictEqual(config.headers, spanner.commonHeaders_);

        return returnValue;
      };

      const returnedValue = spanner.getInstanceConfigsStream(options);
      assert.strictEqual(returnedValue, returnValue);
    });

    it('pageSize and pageToken in options should take precedence over gaxOptions', () => {
      const pageSize = 3;
      const pageToken = 'token';
      const gaxOptions = {pageSize, pageToken, timeout: 1000};

      const optionsPageSize = 5;
      const optionsPageToken = 'optionsToken';
      const options = Object.assign(
        {},
        {
          pageSize: optionsPageSize,
          pageToken: optionsPageToken,
          gaxOptions,
        },
      );
      const expectedReqOpts: {gaxOptions?: {}} = Object.assign(
        {},
        OPTIONS,
        {
          parent: 'projects/' + spanner.projectId,
        },
        {pageSize: optionsPageSize, pageToken: optionsPageToken},
      );
      delete expectedReqOpts.gaxOptions;
      const expectedGaxOpts = {timeout: 1000};

      spanner.request = config => {
        assert.deepStrictEqual(config.reqOpts, expectedReqOpts);
        assert.notStrictEqual(config.gaxOpts, gaxOptions);
        assert.notDeepStrictEqual(config.gaxOpts, gaxOptions);
        assert.deepStrictEqual(config.gaxOpts, expectedGaxOpts);
        assert.deepStrictEqual(config.headers, spanner.commonHeaders_);

        return returnValue;
      };

      const returnedValue = spanner.getInstanceConfigs(options, assert.ifError);
      assert.strictEqual(returnedValue, returnValue);
    });
  });

  describe('getInstanceConfig', () => {
    beforeEach(() => {
      spanner.request = util.noop;
    });

    it('should make and return the correct request', () => {
      const options: GetInstanceConfigOptions = {
        gaxOptions: {timeout: 5},
      };
      const expectedReqOpts = {
        name: `projects/${spanner.projectId}/instanceConfigs/nam1`,
      };

      function callback() {}

      const returnValue = {};

      spanner.request = config => {
        assert.strictEqual(config.client, 'InstanceAdminClient');
        assert.strictEqual(config.method, 'getInstanceConfig');

        const reqOpts = config.reqOpts;
        assert.deepStrictEqual(reqOpts, expectedReqOpts);
        assert.notStrictEqual(reqOpts, options);

        const gaxOpts = config.gaxOpts;
        assert.deepStrictEqual(gaxOpts, options.gaxOptions);
        assert.deepStrictEqual(config.headers, spanner.commonHeaders_);

        return returnValue;
      };

      const returnedValue = spanner.getInstanceConfig(
        'nam1',
        options,
        callback,
      );
      assert.strictEqual(returnedValue, returnValue);
    });

    it('should not require options', done => {
      spanner.request = config => {
        const reqOpts = config.reqOpts;
        assert.deepStrictEqual(reqOpts, {
          name: `projects/${spanner.projectId}/instanceConfigs/nam1`,
        });
        assert.deepStrictEqual(config.gaxOpts, {});

        done();
      };

      spanner.getInstanceConfig('nam1', assert.ifError);
    });
  });

  describe('instance', () => {
    const NAME = 'instance-name';

    it('should throw if a name is not provided', () => {
      assert.throws(() => {
        spanner.instance(null!);
      }, /A name is required to access an Instance object\./);
    });

    it('should create and cache an Instance', () => {
      const cache = spanner.instances_;
      assert.strictEqual(cache.has(NAME), false);

      const instance = spanner.instance(NAME)!;
      assert(instance instanceof FakeInstance);
      assert.strictEqual(getFake(instance).calledWith_[0], spanner);
      assert.strictEqual(getFake(instance).calledWith_[1], NAME);
      assert.strictEqual(instance, cache.get(NAME));
    });

    it('should re-use cached objects', () => {
      const cache = spanner.instances_;
      const fakeInstance = {} as spnr.Instance;
      cache.set(NAME, fakeInstance);

      const instance = spanner.instance(NAME);
      assert.strictEqual(instance, fakeInstance);
    });

    it('should not collide when full paths in different projects share the same instance ID', () => {
      sandbox
        .stub(FakeInstance, 'formatName_')
        .callsFake((projectId: string, name: string) =>
          name.includes('/') ? name : `projects/${projectId}/instances/${name}`,
        );

      const instA = spanner.instance('projects/proj-a/instances/shared');
      const instB = spanner.instance('projects/proj-b/instances/shared');

      assert.notStrictEqual(instA, instB);
      assert.strictEqual(spanner.instances_.size, 2);
      assert.strictEqual(
        spanner.instances_.get('projects/proj-a/instances/shared'),
        instA,
      );
      assert.strictEqual(
        spanner.instances_.get('projects/proj-b/instances/shared'),
        instB,
      );
    });

    it('should re-use the same cached Instance for short name and matching full path', () => {
      sandbox
        .stub(FakeInstance, 'formatName_')
        .callsFake((projectId: string, name: string) =>
          name.includes('/') ? name : `projects/${projectId}/instances/${name}`,
        );
      spanner.projectId = 'proj-a';

      const instShort = spanner.instance('shared');
      const instFull = spanner.instance('projects/proj-a/instances/shared');
      const instOther = spanner.instance('projects/proj-b/instances/shared');

      assert.strictEqual(instShort, instFull);
      assert.notStrictEqual(instShort, instOther);
      assert.strictEqual(spanner.instances_.size, 2);
    });
  });

  describe('instanceConfig', () => {
    const NAME = 'instance-config-name';

    it('should throw if a name is not provided', () => {
      assert.throws(() => {
        spanner.instanceConfig(null!);
      }, /A name is required to access an InstanceConfig object\./);
    });

    it('should create and cache an InstanceConfig', () => {
      const cache = spanner.instanceConfigs_;
      assert.strictEqual(cache.has(NAME), false);

      const instanceConfig = spanner.instanceConfig(NAME)!;
      assert(instanceConfig instanceof FakeInstanceConfig);
      assert.strictEqual(getFake(instanceConfig).calledWith_[0], spanner);
      assert.strictEqual(getFake(instanceConfig).calledWith_[1], NAME);
      assert.strictEqual(instanceConfig, cache.get(NAME));
    });

    it('should re-use cached objects', () => {
      const cache = spanner.instanceConfigs_;
      const fakeInstanceConfig = {} as spnr.InstanceConfig;
      cache.set(NAME, fakeInstanceConfig);

      const instanceConfig = spanner.instanceConfig(NAME);
      assert.strictEqual(instanceConfig, fakeInstanceConfig);
    });

    it('should not collide when full paths in different projects share the same instanceConfig ID', () => {
      sandbox
        .stub(FakeInstanceConfig, 'formatName_')
        .callsFake((projectId: string, name: string) =>
          name.includes('/')
            ? name
            : `projects/${projectId}/instanceConfigs/${name}`,
        );

      const cfgA = spanner.instanceConfig(
        'projects/proj-a/instanceConfigs/shared',
      );
      const cfgB = spanner.instanceConfig(
        'projects/proj-b/instanceConfigs/shared',
      );

      assert.notStrictEqual(cfgA, cfgB);
      assert.strictEqual(spanner.instanceConfigs_.size, 2);
      assert.strictEqual(
        spanner.instanceConfigs_.get('projects/proj-a/instanceConfigs/shared'),
        cfgA,
      );
      assert.strictEqual(
        spanner.instanceConfigs_.get('projects/proj-b/instanceConfigs/shared'),
        cfgB,
      );
    });

    it('should re-use the same cached InstanceConfig for short name and matching full path', () => {
      sandbox
        .stub(FakeInstanceConfig, 'formatName_')
        .callsFake((projectId: string, name: string) =>
          name.includes('/')
            ? name
            : `projects/${projectId}/instanceConfigs/${name}`,
        );
      spanner.projectId = 'proj-a';

      const cfgShort = spanner.instanceConfig('shared');
      const cfgFull = spanner.instanceConfig(
        'projects/proj-a/instanceConfigs/shared',
      );
      const cfgOther = spanner.instanceConfig(
        'projects/proj-b/instanceConfigs/shared',
      );

      assert.strictEqual(cfgShort, cfgFull);
      assert.notStrictEqual(cfgShort, cfgOther);
      assert.strictEqual(spanner.instanceConfigs_.size, 2);
    });
  });

  describe('prepareGapicRequest_', () => {
    const PROJECT_ID = 'project-id';
    const CONFIG = {
      client: 'SpannerClient',
      method: 'methodName',
      reqOpts: {
        a: 'b',
        c: 'd',
      },
      gaxOpts: {},
      headers: {
        [CLOUD_RESOURCE_HEADER]: 'header',
      },
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const FAKE_GAPIC_CLIENT: any = {
      [CONFIG.method]: util.noop,
    };

    beforeEach(() => {
      FAKE_GAPIC_CLIENT[CONFIG.method] = util.noop;

      asAny(spanner).auth.getProjectId = callback => {
        callback(null, PROJECT_ID);
      };

      fakeV1[CONFIG.client] = class {
        constructor() {
          return FAKE_GAPIC_CLIENT;
        }
      };
    });

    it('should get the project ID from google-auth-library', done => {
      asAny(spanner).auth.getProjectId = () => {
        done();
      };

      spanner.prepareGapicRequest_(CONFIG, assert.ifError);
    });

    it('should return an error from google-auth-library', done => {
      const error = new Error('Error.');

      asAny(spanner).auth.getProjectId = callback => {
        callback(error);
      };

      spanner.prepareGapicRequest_(CONFIG, err => {
        assert.strictEqual(err, error);
        done();
      });
    });

    it('should be able to catch any error from google-gax-library', done => {
      const error = new Error('Error.');

      fakeV1[CONFIG.client] = class {
        constructor(options) {
          assert.strictEqual(options, spanner.options);
          throw error;
        }
      };

      spanner.prepareGapicRequest_(CONFIG, err => {
        assert.strictEqual(err, error);
        done();
      });
    });

    it('should create and cache a gapic client', done => {
      fakeV1[CONFIG.client] = class {
        constructor(options) {
          assert.strictEqual(options, spanner.options);

          setImmediate(() => {
            const cachedClient = spanner.clients_.get(CONFIG.client);
            assert.strictEqual(cachedClient, FAKE_GAPIC_CLIENT);
            done();
          });

          return FAKE_GAPIC_CLIENT;
        }
      };
      spanner.prepareGapicRequest_(CONFIG, assert.ifError);
    });

    it('should re-use a cached gapic client', () => {
      fakeV1[CONFIG.client] = () => {
        throw new Error('Should not have re-created client!');
      };
      spanner.clients_.set(CONFIG.client, FAKE_GAPIC_CLIENT);
      spanner.prepareGapicRequest_(CONFIG, assert.ifError);
    });

    it('should replace project ID tokens within the reqOpts', done => {
      const replacedReqOpts = {};

      replaceProjectIdTokenOverride = (reqOpts, projectId) => {
        if (typeof reqOpts === 'object') {
          assert.deepStrictEqual(reqOpts, CONFIG.reqOpts);
          assert.notStrictEqual(reqOpts, CONFIG.reqOpts);
        }
        assert.strictEqual(projectId, PROJECT_ID);
        return replacedReqOpts;
      };

      FAKE_GAPIC_CLIENT[CONFIG.method] = reqOpts => {
        assert.strictEqual(reqOpts, replacedReqOpts);
        done();
      };

      spanner.prepareGapicRequest_(CONFIG, (err, requestFn) => {
        requestFn(); // (FAKE_GAPIC_CLIENT[CONFIG.method])
      });
    });

    it('should return the gax client method with correct args', done => {
      replaceProjectIdTokenOverride = reqOpts => {
        return reqOpts;
      };

      FAKE_GAPIC_CLIENT[CONFIG.method] = function (reqOpts, gaxOpts, arg) {
        assert.strictEqual(this, FAKE_GAPIC_CLIENT);
        assert.deepStrictEqual(reqOpts, CONFIG.reqOpts);
        assert.notStrictEqual(reqOpts, CONFIG.reqOpts);

        // Check that gaxOpts has the expected structure
        assert.ok(gaxOpts.otherArgs);
        assert.deepStrictEqual(gaxOpts.otherArgs.headers, CONFIG.headers);

        arg(); // done()
      };

      spanner.prepareGapicRequest_(CONFIG, (err, requestFn) => {
        requestFn(done); // (FAKE_GAPIC_CLIENT[CONFIG.method])
      });
    });

    it('should not mutate caller-provided headers object', done => {
      const originalHeaders = {
        [CLOUD_RESOURCE_HEADER]: 'original-header',
        'custom-header': 'custom-value',
      };
      const config = {
        client: CONFIG.client,
        method: CONFIG.method,
        reqOpts: CONFIG.reqOpts,
        gaxOpts: CONFIG.gaxOpts,
        headers: originalHeaders,
      };

      spanner.prepareGapicRequest_(config, err => {
        assert.ifError(err);
        assert.notStrictEqual(config.headers, originalHeaders);
        assert.deepStrictEqual(originalHeaders, {
          [CLOUD_RESOURCE_HEADER]: 'original-header',
          'custom-header': 'custom-value',
        });
        done();
      });
    });
    it('should synchronously return requestFn when project ID is already cached and replaced', done => {
      spanner.projectId = PROJECT_ID;
      spanner.projectIdReplaced_ = true;
      asAny(spanner).auth.getProjectId = sinon.stub().callsFake(() => {
        done(
          new Error(
            'auth.getProjectId should not be called when project ID is replaced',
          ),
        );
      });

      let called = false;
      spanner.prepareGapicRequest_(CONFIG, (err, requestFn) => {
        assert.ifError(err);
        assert.strictEqual(typeof requestFn, 'function');
        called = true;
      });

      assert.strictEqual(called, true);
      assert.strictEqual(asAny(spanner).auth.getProjectId.called, false);
      done();
    });

    it('should not clone reqOpts when projectIdReplaced_ is already true', done => {
      spanner.projectId = PROJECT_ID;
      spanner.projectIdReplaced_ = true;

      FAKE_GAPIC_CLIENT[CONFIG.method] = function (reqOpts) {
        assert.strictEqual(reqOpts, CONFIG.reqOpts);
        done();
      };

      spanner.prepareGapicRequest_(CONFIG, (err, requestFn) => {
        assert.ifError(err);
        requestFn();
      });
    });

    it('should not call requestFn twice in promise mode', async () => {
      let callCount = 0;
      FAKE_GAPIC_CLIENT[CONFIG.method] = sinon.spy(async () => {
        callCount++;
        return 'response-data';
      });

      return new Promise<void>((resolve, reject) => {
        spanner.prepareGapicRequest_(CONFIG, async (err, requestFn) => {
          if (err) {
            reject(err);
            return;
          }
          try {
            const result = await requestFn();
            assert.strictEqual(result, 'response-data');
            assert.strictEqual(callCount, 1);
            assert.strictEqual(FAKE_GAPIC_CLIENT[CONFIG.method].callCount, 1);
            resolve();
          } catch (error) {
            reject(error);
          }
        });
      });
    });

    it('should inject request ID and re-throw on promise rejection', async () => {
      const apiError = new Error('API failure');
      FAKE_GAPIC_CLIENT[CONFIG.method] = sinon.spy(async () => {
        throw apiError;
      });

      return new Promise<void>((resolve, reject) => {
        spanner.prepareGapicRequest_(CONFIG, async (err, requestFn) => {
          if (err) {
            reject(err);
            return;
          }
          try {
            await requestFn();
            reject(new Error('Expected requestFn to reject'));
          } catch (caughtError) {
            assert.strictEqual(caughtError, apiError);
            assert.strictEqual(FAKE_GAPIC_CLIENT[CONFIG.method].callCount, 1);
            resolve();
          }
        });
      });
    });

    it('should inject request ID and re-throw on synchronous exception in requestFn', done => {
      const syncError = new Error('Synchronous failure');
      FAKE_GAPIC_CLIENT[CONFIG.method] = sinon.spy(() => {
        throw syncError;
      });

      spanner.prepareGapicRequest_(CONFIG, (err, requestFn) => {
        assert.ifError(err);
        assert.throws(
          () => {
            requestFn();
          },
          caughtError => caughtError === syncError,
        );
        done();
      });
    });

    it('should preserve existing headers and options in gaxOpts without deep cloning', done => {
      const customConfig = {
        ...CONFIG,
        gaxOpts: {
          timeout: 5000,
          otherArgs: {
            headers: {
              'x-custom-header': 'custom-val',
            },
            options: {
              customOption: true,
            },
          },
        },
      };

      FAKE_GAPIC_CLIENT[CONFIG.method] = function (reqOpts, gaxOpts) {
        assert.strictEqual(gaxOpts.timeout, 5000);
        assert.strictEqual(
          gaxOpts.otherArgs.headers['x-custom-header'],
          'custom-val',
        );
        assert.strictEqual(
          gaxOpts.otherArgs.headers[CLOUD_RESOURCE_HEADER],
          'header',
        );
        assert.strictEqual(gaxOpts.otherArgs.options.customOption, true);
        assert.ok(Array.isArray(gaxOpts.otherArgs.options.interceptors));
        done();
      };

      spanner.prepareGapicRequest_(customConfig, (err, requestFn) => {
        assert.ifError(err);
        requestFn();
      });
    });

    it('should not modify the gax options supplied by the caller', done => {
      const callerGaxOpts = {
        timeout: 5000,
        retry: {
          retryCodes: [14, 4],
          backoffSettings: {
            initialRetryDelayMillis: 250,
            retryDelayMultiplier: 1.3,
            maxRetryDelayMillis: 32000,
            initialRpcTimeoutMillis: 60000,
            rpcTimeoutMultiplier: 1,
            maxRpcTimeoutMillis: 60000,
            totalTimeoutMillis: 600000,
          },
        },
        otherArgs: {
          headers: {'x-custom-header': 'custom-val'},
          options: {customOption: true},
        },
      };
      const customConfig = {...CONFIG, gaxOpts: callerGaxOpts};

      FAKE_GAPIC_CLIENT[CONFIG.method] = function (reqOpts, gaxOpts) {
        assert.notStrictEqual(gaxOpts, callerGaxOpts);
        assert.notStrictEqual(gaxOpts.otherArgs, callerGaxOpts.otherArgs);
        assert.notStrictEqual(gaxOpts.retry, callerGaxOpts.retry);
        assert.notStrictEqual(
          gaxOpts.retry.backoffSettings,
          callerGaxOpts.retry.backoffSettings,
        );
        assert.deepStrictEqual(callerGaxOpts, {
          timeout: 5000,
          retry: {
            retryCodes: [14, 4],
            backoffSettings: {
              initialRetryDelayMillis: 250,
              retryDelayMultiplier: 1.3,
              maxRetryDelayMillis: 32000,
              initialRpcTimeoutMillis: 60000,
              rpcTimeoutMultiplier: 1,
              maxRpcTimeoutMillis: 60000,
              totalTimeoutMillis: 600000,
            },
          },
          otherArgs: {
            headers: {'x-custom-header': 'custom-val'},
            options: {customOption: true},
          },
        });
        done();
      };

      spanner.prepareGapicRequest_(customConfig, (err, requestFn) => {
        assert.ifError(err);
        requestFn();
      });
    });

    it('should coalesce concurrent auth.getProjectId calls and replace tokens for both requests', done => {
      let getProjectIdCalls = 0;
      let authCallback: Function;
      asAny(spanner).auth.getProjectId = (callback: Function) => {
        getProjectIdCalls++;
        authCallback = callback;
      };

      const requestConfig1 = {
        client: 'SpannerClient',
        method: 'methodName',
        reqOpts: {
          database: 'projects/{{projectId}}/instances/inst/databases/db1',
        },
      };

      const requestConfig2 = {
        client: 'SpannerClient',
        method: 'methodName',
        reqOpts: {
          database: 'projects/{{projectId}}/instances/inst/databases/db2',
        },
      };

      let completed = 0;
      const onComplete = () => {
        completed++;
        if (completed === 2) {
          assert.strictEqual(getProjectIdCalls, 1);
          done();
        }
      };

      FAKE_GAPIC_CLIENT[CONFIG.method] = function (reqOpts: {
        database: string;
      }) {
        assert.ok(!reqOpts.database.includes('{{projectId}}'));
        assert.ok(reqOpts.database.includes(PROJECT_ID));
      };

      spanner.prepareGapicRequest_(
        requestConfig1 as unknown as spnr.RequestConfig,
        (err, requestFn) => {
          assert.ifError(err);
          requestFn();
          onComplete();
        },
      );

      spanner.prepareGapicRequest_(
        requestConfig2 as unknown as spnr.RequestConfig,
        (err, requestFn) => {
          assert.ifError(err);
          requestFn();
          onComplete();
        },
      );

      assert.strictEqual(getProjectIdCalls, 1);
      authCallback!(null, PROJECT_ID);
    });

    it('should propagate auth error to both initial and coalesced requests', done => {
      const authError = new Error('Auth failed');
      let authCallback: Function;
      asAny(spanner).auth.getProjectId = (callback: Function) => {
        authCallback = callback;
      };

      let errorCount = 0;
      const onError = (error: Error | null) => {
        assert.strictEqual(error, authError);
        errorCount++;
        if (errorCount === 2) {
          done();
        }
      };

      spanner.prepareGapicRequest_(CONFIG, onError);
      spanner.prepareGapicRequest_(CONFIG, onError);

      authCallback!(authError);
    });

    it('should not call callback a second time if the callback throws synchronously', done => {
      spanner.projectId = PROJECT_ID;
      spanner.projectIdReplaced_ = true;

      let callCount = 0;
      const throwingCallback = () => {
        callCount++;
        throw new Error('Callback throws synchronously');
      };

      assert.throws(() => {
        spanner.prepareGapicRequest_(CONFIG, throwingCallback);
      }, /Callback throws synchronously/);

      assert.strictEqual(callCount, 1);
      done();
    });

    it('should isolate exceptions in pending callbacks so all pending callbacks are called on success', done => {
      let authCallback: Function;
      asAny(spanner).auth.getProjectId = (callback: Function) => {
        authCallback = callback;
      };

      let secondCallbackCalled = false;
      let thirdCallbackCalled = false;

      // First callback (initiator)
      spanner.prepareGapicRequest_(CONFIG, () => {
        // Initiator succeeds
      });

      // Second callback (throws synchronously)
      spanner.prepareGapicRequest_(CONFIG, () => {
        secondCallbackCalled = true;
        throw new Error('Explosion in user callback');
      });

      // Third callback (must still be called!)
      spanner.prepareGapicRequest_(CONFIG, (err, requestFn) => {
        assert.ifError(err);
        assert.strictEqual(typeof requestFn, 'function');
        thirdCallbackCalled = true;
        assert.ok(secondCallbackCalled);
        assert.ok(thirdCallbackCalled);
        done();
      });

      authCallback!(null, PROJECT_ID);
    });

    it('should isolate exceptions in pending callbacks so all pending callbacks are called on auth error', done => {
      const authError = new Error('Auth failure');
      let authCallback: Function;
      asAny(spanner).auth.getProjectId = (callback: Function) => {
        authCallback = callback;
      };

      let firstCallbackCalled = false;
      let secondCallbackCalled = false;
      let thirdCallbackCalled = false;

      // First callback (throws synchronously)
      spanner.prepareGapicRequest_(CONFIG, () => {
        firstCallbackCalled = true;
        throw new Error('First callback throws');
      });

      // Second callback (throws synchronously)
      spanner.prepareGapicRequest_(CONFIG, () => {
        secondCallbackCalled = true;
        throw new Error('Second callback throws');
      });

      // Third callback (must still be called with authError!)
      spanner.prepareGapicRequest_(CONFIG, error => {
        assert.strictEqual(error, authError);
        thirdCallbackCalled = true;
        assert.ok(firstCallbackCalled);
        assert.ok(secondCallbackCalled);
        assert.ok(thirdCallbackCalled);
        done();
      });

      authCallback!(authError);
    });

    it('should replace tokens if reqOpts contains placeholder even when projectIdReplaced_ is true', done => {
      spanner.projectId = PROJECT_ID;
      spanner.projectIdReplaced_ = true;

      const configWithLateToken = {
        client: 'SpannerClient',
        method: 'methodName',
        reqOpts: {
          database: 'projects/{{projectId}}/instances/inst/databases/db-late',
        },
      };

      FAKE_GAPIC_CLIENT[CONFIG.method] = function (reqOpts: {
        database: string;
      }) {
        assert.strictEqual(
          reqOpts.database,
          `projects/${PROJECT_ID}/instances/inst/databases/db-late`,
        );
        done();
      };

      spanner.prepareGapicRequest_(
        configWithLateToken as unknown as spnr.RequestConfig,
        (err, requestFn) => {
          assert.ifError(err);
          requestFn();
        },
      );
    });

    it('should preserve custom interceptors in gaxOpts options', done => {
      const customInterceptor = () => {};
      const configWithInterceptors = {
        ...CONFIG,
        gaxOpts: {
          otherArgs: {
            options: {
              interceptors: [customInterceptor],
            },
          },
        },
      };

      FAKE_GAPIC_CLIENT[CONFIG.method] = function (
        reqOpts: unknown,
        gaxOpts: {otherArgs: {options: {interceptors: Function[]}}},
      ) {
        assert.ok(
          gaxOpts.otherArgs.options.interceptors.includes(customInterceptor),
        );
        done();
      };

      spanner.prepareGapicRequest_(
        configWithInterceptors as unknown as spnr.RequestConfig,
        (err, requestFn) => {
          assert.ifError(err);
          requestFn();
        },
      );
    });

    it('should handle config without headers without error', done => {
      const configWithoutHeaders = {
        client: 'SpannerClient',
        method: 'methodName',
        reqOpts: {a: 'b'},
      };

      spanner.prepareGapicRequest_(
        configWithoutHeaders as unknown as spnr.RequestConfig,
        (err, requestFn) => {
          assert.ifError(err);
          assert.strictEqual(typeof requestFn, 'function');
          done();
        },
      );
    });

    it('should replace {{projectId}} in CLOUD_RESOURCE_HEADER', done => {
      const configWithHeaderToken = {
        client: 'SpannerClient',
        method: 'methodName',
        reqOpts: {},
        headers: {
          [CLOUD_RESOURCE_HEADER]:
            'projects/{{projectId}}/instances/inst/databases/db',
        },
      };

      FAKE_GAPIC_CLIENT[CONFIG.method] = function (
        reqOpts: unknown,
        gaxOpts: {otherArgs: {headers: {[k: string]: string}}},
      ) {
        assert.strictEqual(
          gaxOpts.otherArgs.headers[CLOUD_RESOURCE_HEADER],
          `projects/${PROJECT_ID}/instances/inst/databases/db`,
        );
        done();
      };

      spanner.prepareGapicRequest_(configWithHeaderToken, (err, requestFn) => {
        assert.ifError(err);
        requestFn();
      });
    });

    it('should shallow copy headers so modifying gaxOpts headers does not mutate commonHeaders_ or config.headers', done => {
      const initialCommonHeaders = {
        'x-goog-spanner-route-to-leader': 'true',
      };
      const config = {
        ...CONFIG,
        headers: initialCommonHeaders,
      };

      FAKE_GAPIC_CLIENT[CONFIG.method] = function (
        reqOpts: unknown,
        gaxOpts: {otherArgs: {headers: {[k: string]: string}}},
      ) {
        // Mutate the headers passed to GAPIC
        gaxOpts.otherArgs.headers['x-goog-api-client'] = 'gax/1.0.0';
        gaxOpts.otherArgs.headers['x-goog-spanner-route-to-leader'] = 'false';

        // Verify initialCommonHeaders was not mutated
        assert.strictEqual(
          initialCommonHeaders['x-goog-spanner-route-to-leader'],
          'true',
        );
        assert.strictEqual(
          (initialCommonHeaders as Record<string, string>)['x-goog-api-client'],
          undefined,
        );
        done();
      };

      spanner.prepareGapicRequest_(config, (err, requestFn) => {
        assert.ifError(err);
        requestFn();
      });
    });

    it('should attach request ID to stream errors', done => {
      const fakeStream = new EventEmitter();
      FAKE_GAPIC_CLIENT[CONFIG.method] = () => fakeStream;

      const config = {
        ...CONFIG,
        headers: {
          'x-goog-spanner-request-id': 'req-12345',
        },
      };

      spanner.prepareGapicRequest_(config, (err, requestFn) => {
        assert.ifError(err);
        const stream = requestFn();
        stream.on('error', (error: Error & {requestID?: string}) => {
          assert.strictEqual(error.message, 'Stream failed');
          assert.strictEqual(error.requestID, 'req-12345');
          done();
        });
        fakeStream.emit('error', new Error('Stream failed'));
      });
    });

    it('should attach request ID to callback errors', done => {
      const apiError = new Error('Callback failed');
      FAKE_GAPIC_CLIENT[CONFIG.method] = (
        reqOpts: unknown,
        gaxOpts: unknown,
        callback: Function,
      ) => {
        callback(apiError);
      };

      const config = {
        ...CONFIG,
        headers: {
          'x-goog-spanner-request-id': 'req-67890',
        },
      };

      spanner.prepareGapicRequest_(config, (err, requestFn) => {
        assert.ifError(err);
        requestFn((error: Error & {requestID?: string}) => {
          assert.strictEqual(error, apiError);
          assert.strictEqual(error.requestID, 'req-67890');
          done();
        });
      });
    });

    it('should update formattedName_ and commonHeaders_ on cached instances and databases', done => {
      const fakeDatabase = {
        formattedName_: 'projects/{{projectId}}/instances/inst/databases/db',
        commonHeaders_: {
          [CLOUD_RESOURCE_HEADER]:
            'projects/{{projectId}}/instances/inst/databases/db',
        },
      };
      const fakeInstance = {
        formattedName_: 'projects/{{projectId}}/instances/inst',
        commonHeaders_: {
          [CLOUD_RESOURCE_HEADER]: 'projects/{{projectId}}/instances/inst',
        },
        databases_: new Map([['db', fakeDatabase]]),
      };
      spanner.instances_.set('inst', fakeInstance as unknown as spnr.Instance);
      spanner.commonHeaders_ = {
        [CLOUD_RESOURCE_HEADER]: 'projects/{{projectId}}',
      };

      spanner.prepareGapicRequest_(CONFIG, err => {
        assert.ifError(err);
        assert.strictEqual(
          spanner.commonHeaders_[CLOUD_RESOURCE_HEADER],
          `projects/${PROJECT_ID}`,
        );
        assert.strictEqual(
          fakeInstance.formattedName_,
          `projects/${PROJECT_ID}/instances/inst`,
        );
        assert.strictEqual(
          fakeInstance.commonHeaders_[CLOUD_RESOURCE_HEADER],
          `projects/${PROJECT_ID}/instances/inst`,
        );
        assert.strictEqual(
          fakeDatabase.formattedName_,
          `projects/${PROJECT_ID}/instances/inst/databases/db`,
        );
        assert.strictEqual(
          fakeDatabase.commonHeaders_[CLOUD_RESOURCE_HEADER],
          `projects/${PROJECT_ID}/instances/inst/databases/db`,
        );
        done();
      });
    });

    it('should re-key placeholder cache entries and update cached instanceConfigs when projectId is resolved', done => {
      const fakeDatabase = {
        formattedName_:
          'projects/{{projectId}}/instances/shared/databases/shared-db',
        commonHeaders_: {
          [CLOUD_RESOURCE_HEADER]:
            'projects/{{projectId}}/instances/shared/databases/shared-db',
        },
      };
      const otherProjectDatabase = {
        formattedName_:
          'projects/other-project/instances/i2/databases/shared-db',
        commonHeaders_: {
          [CLOUD_RESOURCE_HEADER]:
            'projects/other-project/instances/i2/databases/shared-db',
        },
      };
      const fakeInstance = {
        formattedName_: 'projects/{{projectId}}/instances/shared',
        commonHeaders_: {
          [CLOUD_RESOURCE_HEADER]: 'projects/{{projectId}}/instances/shared',
        },
        databases_: new Map([
          [
            'projects/{{projectId}}/instances/shared/databases/shared-db',
            fakeDatabase,
          ],
          [
            'projects/other-project/instances/i2/databases/shared-db',
            otherProjectDatabase,
          ],
        ]),
      };
      const otherProjectInstance = {
        formattedName_: 'projects/other-project/instances/shared',
        commonHeaders_: {
          [CLOUD_RESOURCE_HEADER]: 'projects/other-project/instances/shared',
        },
        databases_: new Map(),
      };
      const fakeInstanceConfig = {
        formattedName_: 'projects/{{projectId}}/instanceConfigs/shared-cfg',
        resourceHeader_: {
          [CLOUD_RESOURCE_HEADER]:
            'projects/{{projectId}}/instanceConfigs/shared-cfg',
        },
      };
      const otherProjectInstanceConfig = {
        formattedName_: 'projects/other-project/instanceConfigs/shared-cfg',
        resourceHeader_: {
          [CLOUD_RESOURCE_HEADER]:
            'projects/other-project/instanceConfigs/shared-cfg',
        },
      };

      spanner.instances_.set(
        'projects/{{projectId}}/instances/shared',
        fakeInstance as unknown as spnr.Instance,
      );
      spanner.instances_.set(
        'projects/other-project/instances/shared',
        otherProjectInstance as unknown as spnr.Instance,
      );
      spanner.instanceConfigs_.set(
        'projects/{{projectId}}/instanceConfigs/shared-cfg',
        fakeInstanceConfig as unknown as spnr.InstanceConfig,
      );
      spanner.instanceConfigs_.set(
        'projects/other-project/instanceConfigs/shared-cfg',
        otherProjectInstanceConfig as unknown as spnr.InstanceConfig,
      );

      spanner.prepareGapicRequest_(CONFIG, err => {
        assert.ifError(err);

        assert.strictEqual(
          spanner.instances_.has('projects/{{projectId}}/instances/shared'),
          false,
        );
        assert.strictEqual(
          spanner.instances_.get(`projects/${PROJECT_ID}/instances/shared`),
          fakeInstance,
        );
        assert.strictEqual(
          spanner.instances_.get('projects/other-project/instances/shared'),
          otherProjectInstance,
        );

        assert.strictEqual(
          fakeInstance.databases_.has(
            'projects/{{projectId}}/instances/shared/databases/shared-db',
          ),
          false,
        );
        assert.strictEqual(
          fakeInstance.databases_.get(
            `projects/${PROJECT_ID}/instances/shared/databases/shared-db`,
          ),
          fakeDatabase,
        );
        assert.strictEqual(
          fakeInstance.databases_.get(
            'projects/other-project/instances/i2/databases/shared-db',
          ),
          otherProjectDatabase,
        );

        assert.strictEqual(
          spanner.instanceConfigs_.has(
            'projects/{{projectId}}/instanceConfigs/shared-cfg',
          ),
          false,
        );
        assert.strictEqual(
          spanner.instanceConfigs_.get(
            `projects/${PROJECT_ID}/instanceConfigs/shared-cfg`,
          ),
          fakeInstanceConfig,
        );
        assert.strictEqual(
          fakeInstanceConfig.formattedName_,
          `projects/${PROJECT_ID}/instanceConfigs/shared-cfg`,
        );
        assert.strictEqual(
          fakeInstanceConfig.resourceHeader_[CLOUD_RESOURCE_HEADER],
          `projects/${PROJECT_ID}/instanceConfigs/shared-cfg`,
        );
        assert.strictEqual(
          spanner.instanceConfigs_.get(
            'projects/other-project/instanceConfigs/shared-cfg',
          ),
          otherProjectInstanceConfig,
        );
        done();
      });
    });

    it('should invoke gapic method with exact arguments and attach requestID on callback error', done => {
      replaceProjectIdTokenOverride = reqOpts => reqOpts;
      const apiError = new Error('Callback failure') as Error & {
        requestID?: string;
      };
      const expectedResponse = {result: 'ok'};
      const expectedApiResponse = {metadata: 'meta'};

      const configWithRequestId = Object.assign({}, CONFIG, {
        headers: Object.assign({}, CONFIG.headers, {
          'x-goog-spanner-request-id': 'req-callback-123',
        }),
      });

      FAKE_GAPIC_CLIENT[CONFIG.method] = function (
        reqOpts: unknown,
        gaxOpts: unknown,
        callback: Function,
      ) {
        assert.strictEqual(arguments.length, 3);
        assert.strictEqual(typeof callback, 'function');
        callback(apiError, expectedResponse, expectedApiResponse);
      };

      spanner.prepareGapicRequest_(configWithRequestId, (err, requestFn) => {
        assert.ifError(err);
        requestFn(
          (
            error: Error & {requestID?: string},
            response: unknown,
            apiResponse: unknown,
          ) => {
            assert.strictEqual(error, apiError);
            assert.strictEqual(error.requestID, 'req-callback-123');
            assert.strictEqual(response, expectedResponse);
            assert.strictEqual(apiResponse, expectedApiResponse);
            done();
          },
        );
      });
    });

    it('should invoke gapic method once with exact arguments and attach requestID on rejected promise', async () => {
      replaceProjectIdTokenOverride = reqOpts => reqOpts;
      const promiseError = new Error('Promise failure') as Error & {
        requestID?: string;
      };
      let invocationCount = 0;

      const configWithRequestId = Object.assign({}, CONFIG, {
        headers: Object.assign({}, CONFIG.headers, {
          'x-goog-spanner-request-id': 'req-promise-456',
        }),
      });

      FAKE_GAPIC_CLIENT[CONFIG.method] = function () {
        invocationCount++;
        assert.strictEqual(arguments.length, 2);
        return Promise.reject(promiseError);
      };

      const requestFn = await new Promise<Function>((resolve, reject) => {
        spanner.prepareGapicRequest_(configWithRequestId, (err, fn) => {
          if (err) {
            reject(err);
          } else {
            resolve(fn);
          }
        });
      });

      await assert.rejects(
        async () => {
          await requestFn();
        },
        (error: Error & {requestID?: string}) => {
          assert.strictEqual(invocationCount, 1);
          assert.strictEqual(error, promiseError);
          assert.strictEqual(error.requestID, 'req-promise-456');
          return true;
        },
      );
    });

    it('should attach requestID to error when gapic method throws synchronously', done => {
      replaceProjectIdTokenOverride = reqOpts => reqOpts;
      const syncError = new Error('Sync failure') as Error & {
        requestID?: string;
      };

      const configWithRequestId = Object.assign({}, CONFIG, {
        headers: Object.assign({}, CONFIG.headers, {
          'x-goog-spanner-request-id': 'req-sync-789',
        }),
      });

      FAKE_GAPIC_CLIENT[CONFIG.method] = function () {
        assert.strictEqual(arguments.length, 2);
        throw syncError;
      };

      spanner.prepareGapicRequest_(configWithRequestId, (err, requestFn) => {
        assert.ifError(err);
        assert.throws(
          () => {
            requestFn();
          },
          (error: Error & {requestID?: string}) => {
            assert.strictEqual(error, syncError);
            assert.strictEqual(error.requestID, 'req-sync-789');
            return true;
          },
        );
        done();
      });
    });

    it('should attach requestID to stream error events', done => {
      replaceProjectIdTokenOverride = reqOpts => reqOpts;
      const streamError = new Error('Stream failure') as Error & {
        requestID?: string;
      };
      const fakeStream = new EventEmitter();

      const configWithRequestId = Object.assign({}, CONFIG, {
        headers: Object.assign({}, CONFIG.headers, {
          'x-goog-spanner-request-id': 'req-stream-012',
        }),
      });

      FAKE_GAPIC_CLIENT[CONFIG.method] = function () {
        assert.strictEqual(arguments.length, 2);
        return fakeStream;
      };

      spanner.prepareGapicRequest_(configWithRequestId, (err, requestFn) => {
        assert.ifError(err);
        const stream = requestFn();
        stream.on('error', (error: Error & {requestID?: string}) => {
          assert.strictEqual(error, streamError);
          assert.strictEqual(error.requestID, 'req-stream-012');
          done();
        });
        fakeStream.emit('error', streamError);
      });
    });

    it('should attach requestID to error when gapic method throws synchronously in callback mode', done => {
      replaceProjectIdTokenOverride = reqOpts => reqOpts;
      const syncError = new Error('Sync callback failure') as Error & {
        requestID?: string;
      };

      const configWithRequestId = Object.assign({}, CONFIG, {
        headers: Object.assign({}, CONFIG.headers, {
          'x-goog-spanner-request-id': 'req-sync-callback-123',
        }),
      });

      FAKE_GAPIC_CLIENT[CONFIG.method] = function () {
        assert.strictEqual(arguments.length, 3);
        throw syncError;
      };

      spanner.prepareGapicRequest_(configWithRequestId, (err, requestFn) => {
        assert.ifError(err);
        assert.throws(
          () => {
            requestFn(assert.ifError);
          },
          (error: Error & {requestID?: string}) => {
            assert.strictEqual(error, syncError);
            assert.strictEqual(error.requestID, 'req-sync-callback-123');
            return true;
          },
        );
        done();
      });
    });

    it('should preserve and forward cancel method on cancellable promises', done => {
      replaceProjectIdTokenOverride = reqOpts => reqOpts;
      let cancelInvoked = false;
      const cancellablePromise = Promise.resolve('ok') as Promise<string> & {
        cancel: () => void;
      };
      cancellablePromise.cancel = () => {
        cancelInvoked = true;
      };

      FAKE_GAPIC_CLIENT[CONFIG.method] = function () {
        return cancellablePromise;
      };

      spanner.prepareGapicRequest_(CONFIG, (err, requestFn) => {
        assert.ifError(err);
        const result = requestFn();
        assert.strictEqual(typeof result.cancel, 'function');
        result.cancel();
        assert.strictEqual(cancelInvoked, true);
        done();
      });
    });

    it('should recognize duck-typed thenable and attach requestID on rejection', async () => {
      replaceProjectIdTokenOverride = reqOpts => reqOpts;
      const thenableError = new Error('Thenable error') as Error & {
        requestID?: string;
      };
      const customThenable = {
        then: (
          _onFulfilled?: Function | null,
          onRejected?: (error: unknown) => unknown,
        ) => {
          return Promise.reject(thenableError).then(null, onRejected);
        },
      };

      const configWithRequestId = Object.assign({}, CONFIG, {
        headers: Object.assign({}, CONFIG.headers, {
          'x-goog-spanner-request-id': 'req-thenable-789',
        }),
      });

      FAKE_GAPIC_CLIENT[CONFIG.method] = function () {
        return customThenable;
      };

      const requestFn = await new Promise<Function>((resolve, reject) => {
        spanner.prepareGapicRequest_(configWithRequestId, (err, fn) => {
          if (err) {
            reject(err);
          } else {
            resolve(fn);
          }
        });
      });

      await assert.rejects(
        async () => {
          await requestFn();
        },
        (error: Error & {requestID?: string}) => {
          assert.strictEqual(error, thenableError);
          assert.strictEqual(error.requestID, 'req-thenable-789');
          return true;
        },
      );
    });
  });

  describe('request', () => {
    const CONFIG = {};

    beforeEach(() => {
      spanner.prepareGapicRequest_ = util.noop;
    });

    describe('callback mode', () => {
      it('should not return a promise', () => {
        const returnedValue = spanner.request(CONFIG, assert.ifError);
        assert.strictEqual(returnedValue, undefined);
      });

      it('should prepare the gapic request', done => {
        spanner.prepareGapicRequest_ = config => {
          assert.strictEqual(config, CONFIG);
          done();
        };

        spanner.request(CONFIG, assert.ifError);
      });

      it('should execute callback with error', done => {
        const error = new Error('Error.');

        spanner.prepareGapicRequest_ = (config, callback) => {
          callback(error);
        };

        spanner.request(CONFIG, err => {
          assert.strictEqual(err, error);
          done();
        });
      });

      it('should pass callback to request function', done => {
        function gapicRequestFn(callback) {
          callback(); // done()
        }

        spanner.prepareGapicRequest_ = (config, callback) => {
          callback(null, gapicRequestFn);
        };

        spanner.request(CONFIG, done);
      });

      it('should not execute callback twice if requestFn calls callback and then throws', done => {
        let callbackCallCount = 0;
        const error = new Error('Synchronous error after callback.');

        spanner.prepareGapicRequest_ = (config, callback) => {
          callback(null, (wrappedCallback: (...args: unknown[]) => void) => {
            wrappedCallback(null, 'result');
            throw error;
          });
        };

        spanner.request(CONFIG, (err: Error | null, result?: unknown) => {
          callbackCallCount++;
          assert.strictEqual(err, null);
          assert.strictEqual(result, 'result');
          setImmediate(() => {
            assert.strictEqual(callbackCallCount, 1);
            done();
          });
        });
      });

      it('should call callback with error if requestFn throws synchronously before callback is invoked', done => {
        const error = new Error('Synchronous error before callback.');

        spanner.prepareGapicRequest_ = (config, callback) => {
          callback(null, () => {
            throw error;
          });
        };

        spanner.request(CONFIG, (err: Error | null) => {
          assert.strictEqual(err, error);
          done();
        });
      });

      it('should rethrow error if user callback throws synchronously', done => {
        const error = new Error('User callback threw error.');

        spanner.prepareGapicRequest_ = (config, callback) => {
          callback(null, (wrappedCallback: (...args: unknown[]) => void) => {
            wrappedCallback(null, 'result');
          });
        };

        assert.throws(() => {
          spanner.request(CONFIG, () => {
            throw error;
          });
        }, error);
        done();
      });

      it('should overwrite stale metricsTracer with undefined when metrics are not enabled for the call', done => {
        const config = {
          client: 'DatabaseAdminClient',
          metricsTracer: {stale: true},
        };

        spanner.prepareGapicRequest_ = (cfg, callback) => {
          assert.strictEqual(cfg.metricsTracer, undefined);
          callback(null, util.noop);
          done();
        };

        spanner.request(config, util.noop);
      });
    });

    describe('promise mode', () => {
      it('should return a promise', () => {
        const returnedValue = spanner.request(CONFIG);
        assert(returnedValue instanceof Promise);
      });

      it('should prepare the gapic request', done => {
        spanner.prepareGapicRequest_ = config => {
          assert.strictEqual(config, CONFIG);
          done();
        };

        spanner.request(CONFIG);
      });

      it('should reject the promise', async () => {
        const error = new Error('Error.');

        spanner.prepareGapicRequest_ = (config, callback) => {
          callback(error);
        };

        await assert.rejects(spanner.request(CONFIG), error);
      });

      it('should reject the promise if requestFn throws synchronously', async () => {
        const error = new Error('Synchronous requestFn error.');

        spanner.prepareGapicRequest_ = (config, callback) => {
          callback(null, () => {
            throw error;
          });
        };

        await assert.rejects(spanner.request(CONFIG), error);
      });

      it('should reject the promise if requestFn returns a rejecting promise', async () => {
        const error = new Error('Async requestFn rejection.');

        spanner.prepareGapicRequest_ = (config, callback) => {
          callback(null, () => Promise.reject(error));
        };

        await assert.rejects(spanner.request(CONFIG), error);
      });
      it('should resolve the promise with the request fn', async () => {
        const gapicRequestFnResult = {};

        function gapicRequestFn() {
          return gapicRequestFnResult;
        }

        spanner.prepareGapicRequest_ = (config, callback) => {
          callback(null, gapicRequestFn);
        };

        const result = await spanner.request(CONFIG);
        assert.strictEqual(result, gapicRequestFnResult);
      });

      it('should handle config without headers when metrics are enabled', async () => {
        asAny(spanner)._metricsEnabled = true;
        asAny(spanner).projectId_ = 'project-id';
        const configWithoutHeaders = {
          client: 'SpannerClient',
          method: 'executeSql',
          reqOpts: {database: 'db'},
        };
        spanner.prepareGapicRequest_ = (config, callback) => {
          callback(null, () => 'ok');
        };

        const result = await spanner.request(configWithoutHeaders);
        assert.strictEqual(result, 'ok');
      });
    });
  });

  describe('requestStream', () => {
    const CONFIG = {};

    beforeEach(() => {
      spanner.prepareGapicRequest_ = util.noop;
    });

    it('should prepare the gapic request', done => {
      spanner.prepareGapicRequest_ = config => {
        assert.strictEqual(config, CONFIG);
        done();
      };

      spanner.requestStream(CONFIG).emit('reading');
    });

    it('should destroy the stream with an error', done => {
      const error = new Error('Error.');

      spanner.prepareGapicRequest_ = (config, callback) => {
        callback(error);
      };

      spanner
        .requestStream(CONFIG)
        .on('error', err => {
          assert.strictEqual(err, error);
          done();
        })
        .emit('reading');
    });

    it('should pipe the request stream to the user stream', done => {
      const requestStream = through.obj();
      const data = {};

      spanner.prepareGapicRequest_ = (config, callback) => {
        callback(null, () => {
          setImmediate(() => {
            requestStream.end(data);
          });

          return requestStream;
        });
      };

      spanner
        .requestStream(CONFIG)
        .on('data', data_ => {
          assert.strictEqual(data_, data);
          done();
        })
        .emit('reading');
    });

    it('should pass errors from the request stream', done => {
      const requestStream = through.obj();
      const error = new Error('Error.');

      spanner.prepareGapicRequest_ = (config, callback) => {
        callback(null, () => {
          setImmediate(() => {
            requestStream.destroy(error);
          });

          return requestStream;
        });
      };

      spanner
        .requestStream(CONFIG)
        .on('error', err => {
          assert.strictEqual(err, error);
          done();
        })
        .emit('reading');
    });

    it('should handle config without headers when metrics are enabled', done => {
      asAny(spanner)._metricsEnabled = true;
      asAny(spanner).projectId_ = 'project-id';
      const configWithoutHeaders = {
        client: 'SpannerClient',
        method: 'executeStreamingSql',
        reqOpts: {session: 'session-name'},
      };
      spanner.prepareGapicRequest_ = (config, callback) => {
        callback(null, () => through.obj());
      };

      spanner
        .requestStream(configWithoutHeaders)
        .on('pipe', () => {
          done();
        })
        .emit('reading');
    });

    it('should destroy the stream if requestFn returns nullish', done => {
      spanner.prepareGapicRequest_ = (config, callback) => {
        callback(null, () => null);
      };

      spanner
        .requestStream(CONFIG)
        .on('error', err => {
          assert.strictEqual(
            err.message,
            'Failed to initialize request stream.',
          );
          done();
        })
        .emit('reading');
    });

    it('should destroy the stream if requestFn throws an error', done => {
      const error = new Error('Synchronous initialization failure.');

      spanner.prepareGapicRequest_ = (config, callback) => {
        callback(null, () => {
          throw error;
        });
      };

      spanner
        .requestStream(CONFIG)
        .on('error', err => {
          assert.strictEqual(err, error);
          done();
        })
        .emit('reading');
    });

    it('should destroy callStream when requestStream is destroyed', done => {
      const fakeCallStream = Object.assign(new EventEmitter(), {
        destroy: sinon.spy(),
        pipe: sinon.spy(),
      });

      spanner.prepareGapicRequest_ = (config, callback) => {
        callback(null, () => fakeCallStream);
      };

      const stream = spanner.requestStream(CONFIG);
      stream.emit('reading');
      stream.destroy();

      setImmediate(() => {
        assert.strictEqual(fakeCallStream.destroy.calledOnce, true);
        done();
      });
    });

    it('should not call requestFn if stream is destroyed before prepareGapicRequest_ finishes', done => {
      const requestFn = sinon.spy();

      spanner.prepareGapicRequest_ = (config, callback) => {
        setImmediate(() => {
          callback(null, requestFn);
          assert.strictEqual(requestFn.called, false);
          done();
        });
      };

      const stream = spanner.requestStream(CONFIG);
      stream.emit('reading');
      stream.destroy();
    });

    it('should destroy callStream when stream is destroyed even if removeAllListeners was called', done => {
      const fakeCallStream = Object.assign(new EventEmitter(), {
        destroy: sinon.spy(),
        pipe: sinon.spy(),
      });

      spanner.prepareGapicRequest_ = (config, callback) => {
        callback(null, () => fakeCallStream);
      };

      const stream = spanner.requestStream(CONFIG);
      stream.emit('reading');
      stream.removeAllListeners();
      stream.destroy();

      setImmediate(() => {
        assert.strictEqual(fakeCallStream.destroy.calledOnce, true);
        done();
      });
    });
  });

  describe('close', () => {
    it('should close all cached clients', async () => {
      const fakeClient = {
        close: sandbox.stub().resolves(),
      };
      spanner.clients_.set('fake-client', fakeClient);

      await spanner.close();

      assert.strictEqual(fakeClient.close.callCount, 1);
    });

    it('should close operations client if exists', async () => {
      const fakeOperationsClient = {
        close: sandbox.stub().resolves(),
      };
      const fakeClient = {
        close: sandbox.stub().resolves(),
        operationsClient: fakeOperationsClient,
      };
      spanner.clients_.set('fake-client', fakeClient);

      await spanner.close();

      assert.strictEqual(fakeOperationsClient.close.callCount, 1);
      assert.strictEqual(fakeClient.close.callCount, 1);
    });

    it('should not throw if callback is omitted', async () => {
      await spanner.close();
    });

    it('should pass error to callback if closing a client fails', async () => {
      const error = new Error('err');
      const fakeClient = {
        close: sandbox.stub().rejects(error),
      };
      spanner.clients_.set('fake-client', fakeClient);

      await new Promise<void>((resolve, reject) => {
        spanner.close(err => {
          try {
            assert.strictEqual(err, error);
            resolve();
          } catch (e) {
            reject(e);
          }
        });
      });
    });

    it('should return a rejected promise if closing a client fails and callback is omitted', async () => {
      const error = new Error('err');
      const fakeClient = {
        close: sandbox.stub().rejects(error),
      };
      spanner.clients_.set('fake-client', fakeClient);

      try {
        await spanner.close();
        assert.fail('Expected promise to be rejected');
      } catch (err) {
        assert.strictEqual(err, error);
      }
    });

    it('should return a rejected promise if closing a client throws synchronously', async () => {
      const error = new Error('sync err');
      const fakeClient = {
        close: sandbox.stub().throws(error),
      };
      spanner.clients_.set('fake-client', fakeClient);

      try {
        await spanner.close();
        assert.fail('Expected promise to be rejected');
      } catch (err) {
        assert.strictEqual(err, error);
      }
    });

    it('should wait for all clients to close and return the first error', async () => {
      const error1 = new Error('err1');
      const error2 = new Error('err2');
      const fakeOperationsClient = {
        close: sandbox.stub().rejects(error1),
      };
      const fakeClient = {
        close: sandbox.stub().rejects(error2),
        operationsClient: fakeOperationsClient,
      };
      spanner.clients_.set('fake-client', fakeClient);

      try {
        await spanner.close();
        assert.fail('Expected promise to be rejected');
      } catch (err) {
        assert.strictEqual(err, error1);
        assert.strictEqual(fakeOperationsClient.close.callCount, 1);
        assert.strictEqual(fakeClient.close.callCount, 1);
      }
    });
  });
});
