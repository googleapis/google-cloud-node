// Copyright 2025 Google LLC
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     https://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import * as assert from 'assert';
import * as crypto from 'crypto';
import * as sinon from 'sinon';
import {
  MeterProvider,
  MetricReader,
  PeriodicExportingMetricReader,
} from '@opentelemetry/sdk-metrics';
import {GoogleAuth, JWT} from 'google-auth-library';
import {Spanner, v1} from '../../src';
import {MetricsTracerFactory} from '../../src/metrics/metrics-tracer-factory';
import {
  CloudMonitoringMetricsExporter,
  MAX_BATCH_EXPORT_SIZE,
  formatMonitoringTargetKey,
  parseMonitoringEndpoint,
  resolveExporterConfig,
} from '../../src/metrics/spanner-metrics-exporter';
import * as transform from '../../src/metrics/transform';
import {status} from '@grpc/grpc-js';
import {
  SPANNER_METER_NAME,
  METRIC_NAME_ATTEMPT_COUNT,
  METRIC_NAME_ATTEMPT_LATENCIES,
  METRIC_NAME_OPERATION_COUNT,
  METRIC_NAME_OPERATION_LATENCIES,
  METRIC_NAME_GFE_CONNECTIVITY_ERROR_COUNT,
  METRIC_NAME_GFE_LATENCIES,
} from '../../src/metrics/constants';
import {Counter, Meter, Histogram} from '@opentelemetry/api';
import {ExportResult, ExportResultCode} from '@opentelemetry/core';
import {resourceFromAttributes} from '@opentelemetry/resources';

const PROJECT_ID = 'test-project';
const INSTANCE_ID = 'test-instance';
const CLIENT_HASH = 'test-hash';
const INSTANCE_CONFIG = 'test-config';
const DATABASE_ID = 'test-db';
const LOCATION = 'test-location';
const DEFAULT_CLIENT_METADATA = {
  clientUid: 'test-uid',
  clientName: 'spanner-nodejs/test',
  location: LOCATION,
};

const getMetricsTracerFactory = (
  spanner: Spanner,
): MetricsTracerFactory | null =>
  (spanner as unknown as {_metricsTracerFactory: MetricsTracerFactory | null})
    ._metricsTracerFactory;

const auth = new GoogleAuth();

// Ensure custom exporter is valid
describe('CustomExporter', () => {
  it('should construct an exporter', () => {
    const exporter = new CloudMonitoringMetricsExporter(
      {auth},
      PROJECT_ID,
      DEFAULT_CLIENT_METADATA,
    );
    assert.ok(typeof exporter.export === 'function');
    assert.ok(typeof exporter.shutdown === 'function');
  });

  it('should reject construction without clientMetadata', () => {
    assert.throws(
      () =>
        new CloudMonitoringMetricsExporter(
          {auth},
          PROJECT_ID,
          undefined as any,
        ),
      /clientMetadata is required/,
    );
  });

  it('should construct an exporter with credentials', () => {
    const auth = new GoogleAuth({
      credentials: {
        client_email: 'fake',
        private_key: '',
      },
    });
    auth.getProjectId = sinon.stub().resolves(PROJECT_ID);
    const exporter = new CloudMonitoringMetricsExporter(
      {auth},
      PROJECT_ID,
      DEFAULT_CLIENT_METADATA,
    );

    assert(exporter);
  });

  it('should be able to shutdown', async () => {
    const exporter = new CloudMonitoringMetricsExporter(
      {auth},
      PROJECT_ID,
      DEFAULT_CLIENT_METADATA,
    );
    await assert.doesNotReject(exporter.shutdown());
  });

  it('should be able to force flush', async () => {
    const exporter = new CloudMonitoringMetricsExporter(
      {auth},
      PROJECT_ID,
      DEFAULT_CLIENT_METADATA,
    );
    await assert.doesNotReject(exporter.forceFlush());
  });

  // T1: Explicit universeDomain is forwarded to MetricServiceClient.
  it('should forward explicit universeDomain to MetricServiceClient', () => {
    const exporter = new CloudMonitoringMetricsExporter(
      {auth, universeDomain: 'my-tpc.example'},
      PROJECT_ID,
      DEFAULT_CLIENT_METADATA,
    );
    const client = (exporter as any)._client;
    assert.strictEqual(client._universeDomain, 'my-tpc.example');
    assert.strictEqual(client._servicePath, 'monitoring.my-tpc.example');
    assert.strictEqual(client._opts.servicePath, 'monitoring.my-tpc.example');
    assert.strictEqual(client._opts.port, 443);
  });

  // T2: Empty or whitespace-only universeDomain fails closed without creating a client.
  it('should reject empty or whitespace universeDomain', () => {
    assert.throws(
      () =>
        new CloudMonitoringMetricsExporter(
          {auth, universeDomain: ''},
          PROJECT_ID,
          DEFAULT_CLIENT_METADATA,
        ),
      /universeDomain cannot be empty/,
    );
    assert.throws(
      () =>
        new CloudMonitoringMetricsExporter(
          {auth, universeDomain: '   '},
          PROJECT_ID,
          DEFAULT_CLIENT_METADATA,
        ),
      /universeDomain cannot be empty/,
    );
  });

  // T3: Direct exporter callers inherit auth.clientOptions.universeDomain or fall back to env/default.
  it('should inherit universeDomain from auth.clientOptions and preserve env fallback when unset', () => {
    const tpcAuth = new GoogleAuth({universeDomain: 'auth-tpc.example'});
    const authExporter = new CloudMonitoringMetricsExporter(
      {auth: tpcAuth},
      PROJECT_ID,
      DEFAULT_CLIENT_METADATA,
    );
    const authClient = (authExporter as any)._client;
    assert.strictEqual(authClient._universeDomain, 'auth-tpc.example');
    assert.strictEqual(authClient._servicePath, 'monitoring.auth-tpc.example');

    const prevEnv = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    try {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env-tpc.example';
      const envExporter = new CloudMonitoringMetricsExporter(
        {auth: new GoogleAuth()},
        PROJECT_ID,
        DEFAULT_CLIENT_METADATA,
      );
      const envClient = (envExporter as any)._client;
      assert.strictEqual(envClient._universeDomain, 'env-tpc.example');
      assert.strictEqual(envClient._servicePath, 'monitoring.env-tpc.example');

      delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      const defaultExporter = new CloudMonitoringMetricsExporter(
        {auth: new GoogleAuth()},
        PROJECT_ID,
        DEFAULT_CLIENT_METADATA,
      );
      const defaultClient = (defaultExporter as any)._client;
      assert.strictEqual(defaultClient._universeDomain, 'googleapis.com');
      assert.strictEqual(
        defaultClient._servicePath,
        'monitoring.googleapis.com',
      );
    } finally {
      if (prevEnv === undefined) {
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      } else {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = prevEnv;
      }
    }
  });

  // T4: Endpoint parsing handles host, host:port, IPv6 brackets, and rejects malformed inputs.
  it('should parse valid monitoring endpoints and reject malformed endpoint options', () => {
    const hostOnly = new CloudMonitoringMetricsExporter(
      {auth, apiEndpoint: 'monitoring.custom-universe.example'},
      PROJECT_ID,
      DEFAULT_CLIENT_METADATA,
    );
    assert.strictEqual(
      (hostOnly as any)._client._opts.servicePath,
      'monitoring.custom-universe.example',
    );
    assert.strictEqual((hostOnly as any)._client._opts.port, 443);

    const hostWithPort = new CloudMonitoringMetricsExporter(
      {auth, apiEndpoint: 'monitoring.custom-universe.example:8443'},
      PROJECT_ID,
      DEFAULT_CLIENT_METADATA,
    );
    assert.strictEqual(
      (hostWithPort as any)._client._opts.servicePath,
      'monitoring.custom-universe.example',
    );
    assert.strictEqual((hostWithPort as any)._client._opts.port, 8443);

    const ipv6NoPort = new CloudMonitoringMetricsExporter(
      {auth, apiEndpoint: '[::1]'},
      PROJECT_ID,
      DEFAULT_CLIENT_METADATA,
    );
    assert.strictEqual((ipv6NoPort as any)._client._opts.servicePath, '[::1]');
    assert.strictEqual((ipv6NoPort as any)._client._opts.port, 443);

    const ipv6WithPort = new CloudMonitoringMetricsExporter(
      {auth, apiEndpoint: '[::1]:8443'},
      PROJECT_ID,
      DEFAULT_CLIENT_METADATA,
    );
    assert.strictEqual(
      (ipv6WithPort as any)._client._opts.servicePath,
      '[::1]',
    );
    assert.strictEqual((ipv6WithPort as any)._client._opts.port, 8443);

    const invalidEndpoints = [
      '',
      '   ',
      'http://monitoring.custom-universe.example',
      'HTTP://monitoring.custom-universe.example',
      'ftp://monitoring.custom-universe.example',
      'unix:///tmp/monitoring.sock',
      'https://',
      'https:///',
      'https://:443',
      'https://monitoring.custom-universe.example//',
      'https://monitoring.custom-universe.example/v3',
      'https://user@monitoring.custom-universe.example',
      'user@monitoring.custom-universe.example:443',
      'dns://monitoring.custom-universe.example',
      'dns:///',
      'dns:///:443',
      'dns:///monitoring.custom-universe.example/',
      'dns:///monitoring.custom-universe.example/v3',
      'dns://8.8.8.8/',
      'dns://user@8.8.8.8/monitoring.example',
      'dns://[127.0.0.1]/monitoring.example',
      'dns://dns.google/monitoring.custom-universe.example',
      'dns://8.8.8.8:0/monitoring.custom-universe.example',
      'dns://8.8.8.8:abc/monitoring.custom-universe.example',
      'dns://[::1/monitoring.custom-universe.example',
      'dns://::1/monitoring.custom-universe.example',
      ':443',
      'monitoring.custom-universe.example:',
      '::1',
      '[::1',
      '[]',
      'monitoring.custom-universe.example/v3',
      'monitoring host',
      'monitoring.custom-universe.example:0',
      'monitoring.custom-universe.example:70000',
      'monitoring.custom-universe.example:abc',
    ];
    for (const bad of invalidEndpoints) {
      assert.throws(
        () => parseMonitoringEndpoint(bad),
        Error,
        `Expected parseMonitoringEndpoint(${JSON.stringify(bad)}) to throw`,
      );
      assert.throws(
        () =>
          new CloudMonitoringMetricsExporter(
            {auth, apiEndpoint: bad},
            PROJECT_ID,
            DEFAULT_CLIENT_METADATA,
          ),
        Error,
        `Expected exporter with apiEndpoint=${JSON.stringify(bad)} to throw`,
      );
    }

    // Verify SPANNER_MONITORING_HOST fallback on direct exporter construction.
    const prevHost = process.env.SPANNER_MONITORING_HOST;
    try {
      process.env.SPANNER_MONITORING_HOST =
        'monitoring.custom-universe.example:8443';
      const envHostExporter = new CloudMonitoringMetricsExporter(
        {auth},
        PROJECT_ID,
        DEFAULT_CLIENT_METADATA,
      );
      assert.strictEqual(
        (envHostExporter as any)._client._opts.servicePath,
        'monitoring.custom-universe.example',
      );
      assert.strictEqual((envHostExporter as any)._client._opts.port, 8443);

      // Explicit apiEndpoint overrides SPANNER_MONITORING_HOST.
      const overrideExporter = new CloudMonitoringMetricsExporter(
        {auth, apiEndpoint: 'explicit.custom-universe.example:9443'},
        PROJECT_ID,
        DEFAULT_CLIENT_METADATA,
      );
      assert.strictEqual(
        (overrideExporter as any)._client._opts.servicePath,
        'explicit.custom-universe.example',
      );
      assert.strictEqual((overrideExporter as any)._client._opts.port, 9443);

      // Explicit `apiEndpoint: undefined` prevents env fallback drift.
      const explicitUndefinedExporter = new CloudMonitoringMetricsExporter(
        {auth, apiEndpoint: undefined},
        PROJECT_ID,
        DEFAULT_CLIENT_METADATA,
      );
      assert.strictEqual(
        (explicitUndefinedExporter as any)._client._opts.servicePath,
        'monitoring.googleapis.com',
      );
      assert.strictEqual(
        (explicitUndefinedExporter as any)._client._opts.port,
        443,
      );

      // Whitespace-only SPANNER_MONITORING_HOST is treated as unset.
      process.env.SPANNER_MONITORING_HOST = '   ';
      const whitespaceHostExporter = new CloudMonitoringMetricsExporter(
        {auth},
        PROJECT_ID,
        DEFAULT_CLIENT_METADATA,
      );
      assert.strictEqual(
        (whitespaceHostExporter as any)._client._opts.servicePath,
        'monitoring.googleapis.com',
      );
      assert.strictEqual(
        (whitespaceHostExporter as any)._client._opts.port,
        443,
      );
    } finally {
      if (prevHost === undefined) {
        delete process.env.SPANNER_MONITORING_HOST;
      } else {
        process.env.SPANNER_MONITORING_HOST = prevHost;
      }
    }
  });

  it('should propagate trimmed GOOGLE_CLOUD_UNIVERSE_DOMAIN and default empty env to googleapis.com in resolveExporterConfig', () => {
    const prevUniverse = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    try {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '  env-tpc.example  ';
      const trimmed = resolveExporterConfig({auth});
      assert.strictEqual(trimmed.universeDomain, 'env-tpc.example');
      assert.strictEqual(
        trimmed.clientOptions.universeDomain,
        'env-tpc.example',
      );

      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '   ';
      const empty = resolveExporterConfig({auth});
      assert.strictEqual(empty.universeDomain, 'googleapis.com');
      assert.strictEqual(empty.clientOptions.universeDomain, 'googleapis.com');

      delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      const unset = resolveExporterConfig({auth});
      assert.strictEqual(unset.universeDomain, 'googleapis.com');
      assert.strictEqual(unset.clientOptions.universeDomain, 'googleapis.com');
    } finally {
      if (prevUniverse === undefined) {
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      } else {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = prevUniverse;
      }
    }
  });

  it('should normalize whitespace-padded GOOGLE_CLOUD_UNIVERSE_DOMAIN for GAPIC clients', async () => {
    const prevUniverse = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    try {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '  env-tpc.example  ';
      const spanner = new Spanner({
        projectId: PROJECT_ID,
        disableBuiltInMetrics: true,
      });
      const instanceAdmin = spanner.getInstanceAdminClient();
      try {
        assert.strictEqual(
          (instanceAdmin as any)._universeDomain,
          'env-tpc.example',
        );
        assert.strictEqual(
          (instanceAdmin as any)._servicePath,
          'spanner.env-tpc.example',
        );
      } finally {
        await instanceAdmin.close();
      }
    } finally {
      if (prevUniverse === undefined) {
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      } else {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = prevUniverse;
      }
    }
  });

  it('should reject TPC credentials when universeDomain is omitted', async () => {
    const prevUniverse = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    const prevDisable = process.env.SPANNER_DISABLE_BUILTIN_METRICS;
    const prevEmulator = process.env.SPANNER_EMULATOR_HOST;
    const prevMonitoring = process.env.SPANNER_MONITORING_HOST;
    let spannerClient: v1.SpannerClient | undefined;
    let metricsClient: any;
    try {
      delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      process.env.SPANNER_DISABLE_BUILTIN_METRICS = 'false';
      delete process.env.SPANNER_EMULATOR_HOST;
      delete process.env.SPANNER_MONITORING_HOST;
      await MetricsTracerFactory.resetInstance();

      const tpcJwt = new JWT({
        email: 'sa@tpc.iam.gserviceaccount.com',
        key: 'fake-key',
        universeDomain: 'tpc.example',
      });
      const spanner = new Spanner({
        projectId: PROJECT_ID,
        authClient: tpcJwt,
      });

      spannerClient = new v1.SpannerClient(spanner.options as any);
      await assert.rejects(
        () => spannerClient!.initialize(),
        /does not match the universe domain found in the credentials \(tpc\.example\)/,
      );

      const factory = getMetricsTracerFactory(spanner);
      assert.ok(factory);
      metricsClient = (factory as any)._metricReaders[0]._exporter._client;
      await assert.rejects(
        () => metricsClient.initialize(),
        /does not match the universe domain found in the credentials \(tpc\.example\)/,
      );
    } finally {
      await spannerClient?.close().catch(() => {});
      await metricsClient?.close().catch(() => {});
      await MetricsTracerFactory.resetInstance();
      if (prevUniverse === undefined) {
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      } else {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = prevUniverse;
      }
      if (prevDisable === undefined) {
        delete process.env.SPANNER_DISABLE_BUILTIN_METRICS;
      } else {
        process.env.SPANNER_DISABLE_BUILTIN_METRICS = prevDisable;
      }
      if (prevEmulator === undefined) {
        delete process.env.SPANNER_EMULATOR_HOST;
      } else {
        process.env.SPANNER_EMULATOR_HOST = prevEmulator;
      }
      if (prevMonitoring === undefined) {
        delete process.env.SPANNER_MONITORING_HOST;
      } else {
        process.env.SPANNER_MONITORING_HOST = prevMonitoring;
      }
    }
  });

  it('should still reject TPC credentials when GOOGLE_CLOUD_UNIVERSE_DOMAIN is empty or whitespace', async () => {
    const prevUniverse = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    const prevDisable = process.env.SPANNER_DISABLE_BUILTIN_METRICS;
    const prevEmulator = process.env.SPANNER_EMULATOR_HOST;
    const prevMonitoring = process.env.SPANNER_MONITORING_HOST;
    let spannerClient: v1.SpannerClient | undefined;
    let metricsClient: any;
    try {
      process.env.SPANNER_DISABLE_BUILTIN_METRICS = 'false';
      delete process.env.SPANNER_EMULATOR_HOST;
      delete process.env.SPANNER_MONITORING_HOST;

      const {privateKey} = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
      });
      const pem = privateKey.export({type: 'pkcs8', format: 'pem'}) as string;
      const tpcCredentials = {
        type: 'service_account',
        client_email: 'sa@tpc.iam.gserviceaccount.com',
        private_key: pem,
        universe_domain: 'tpc.example',
      };

      for (const rawEnv of ['', '   ']) {
        await MetricsTracerFactory.resetInstance();
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = rawEnv;

        const spanner = new Spanner({
          projectId: PROJECT_ID,
          credentials: tpcCredentials,
        });

        spannerClient = new v1.SpannerClient(spanner.options as any);
        await assert.rejects(
          () => spannerClient!.initialize(),
          /does not match the universe domain found in the credentials \(tpc\.example\)/,
        );

        const factory = getMetricsTracerFactory(spanner);
        assert.ok(factory);
        metricsClient = (factory as any)._metricReaders[0]._exporter._client;
        await assert.rejects(
          () => metricsClient.initialize(),
          /does not match the universe domain found in the credentials \(tpc\.example\)/,
        );

        await spannerClient.close().catch(() => {});
        await metricsClient.close().catch(() => {});
        spannerClient = undefined;
        metricsClient = undefined;
      }
    } finally {
      await spannerClient?.close().catch(() => {});
      await metricsClient?.close().catch(() => {});
      await MetricsTracerFactory.resetInstance();
      if (prevUniverse === undefined) {
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      } else {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = prevUniverse;
      }
      if (prevDisable === undefined) {
        delete process.env.SPANNER_DISABLE_BUILTIN_METRICS;
      } else {
        process.env.SPANNER_DISABLE_BUILTIN_METRICS = prevDisable;
      }
      if (prevEmulator === undefined) {
        delete process.env.SPANNER_EMULATOR_HOST;
      } else {
        process.env.SPANNER_EMULATOR_HOST = prevEmulator;
      }
      if (prevMonitoring === undefined) {
        delete process.env.SPANNER_MONITORING_HOST;
      } else {
        process.env.SPANNER_MONITORING_HOST = prevMonitoring;
      }
    }
  });

  it('should normalize https:// monitoring endpoints for MetricServiceClient', () => {
    assert.deepStrictEqual(
      parseMonitoringEndpoint('https://monitoring.custom-universe.example'),
      {apiEndpoint: 'monitoring.custom-universe.example'},
    );
    assert.deepStrictEqual(
      parseMonitoringEndpoint(
        'https://monitoring.custom-universe.example:8443',
      ),
      {apiEndpoint: 'monitoring.custom-universe.example', port: 8443},
    );
    assert.deepStrictEqual(
      parseMonitoringEndpoint('HTTPS://monitoring.custom-universe.example/'),
      {apiEndpoint: 'monitoring.custom-universe.example'},
    );
    assert.deepStrictEqual(parseMonitoringEndpoint('https://[::1]/'), {
      apiEndpoint: '[::1]',
    });
    assert.deepStrictEqual(parseMonitoringEndpoint('https://[::1]:8443'), {
      apiEndpoint: '[::1]',
      port: 8443,
    });
    assert.deepStrictEqual(parseMonitoringEndpoint('https://[::1]:8443/'), {
      apiEndpoint: '[::1]',
      port: 8443,
    });

    const exporter = new CloudMonitoringMetricsExporter(
      {auth, apiEndpoint: 'https://monitoring.custom-universe.example:8443'},
      PROJECT_ID,
      DEFAULT_CLIENT_METADATA,
    );
    assert.strictEqual(
      (exporter as any)._client._opts.servicePath,
      'monitoring.custom-universe.example',
    );
    assert.strictEqual((exporter as any)._client._opts.port, 8443);
  });

  it('should normalize dns:/// monitoring endpoints to canonical host and port', () => {
    const bare = parseMonitoringEndpoint(
      'monitoring.custom-universe.example:8443',
    );
    const dnsNoPort = parseMonitoringEndpoint(
      'dns:///monitoring.custom-universe.example',
    );
    const dnsWithPort = parseMonitoringEndpoint(
      'dns:///monitoring.custom-universe.example:8443',
    );
    const dnsIpv6 = parseMonitoringEndpoint('DNS:///[::1]:8443');

    assert.deepStrictEqual(dnsNoPort, {
      apiEndpoint: 'monitoring.custom-universe.example',
    });
    assert.deepStrictEqual(dnsWithPort, {
      apiEndpoint: 'monitoring.custom-universe.example',
      port: 8443,
    });
    assert.deepStrictEqual(dnsIpv6, {
      apiEndpoint: '[::1]',
      port: 8443,
    });
    assert.strictEqual(
      formatMonitoringTargetKey(dnsWithPort),
      formatMonitoringTargetKey(bare),
    );

    const exporter = new CloudMonitoringMetricsExporter(
      {auth, apiEndpoint: 'dns:///monitoring.custom-universe.example:8443'},
      PROJECT_ID,
      DEFAULT_CLIENT_METADATA,
    );
    assert.strictEqual(
      (exporter as any)._client._opts.servicePath,
      'monitoring.custom-universe.example',
    );
    assert.strictEqual((exporter as any)._client._opts.port, 8443);
  });

  it('should preserve validated IP authority in dns://<authority>/ monitoring endpoints', async () => {
    assert.deepStrictEqual(
      parseMonitoringEndpoint(
        'dns://8.8.8.8/monitoring.custom-universe.example',
      ),
      {apiEndpoint: 'dns://8.8.8.8/monitoring.custom-universe.example'},
    );
    assert.deepStrictEqual(
      parseMonitoringEndpoint('DNS://8.8.8.8/monitoring.example'),
      {apiEndpoint: 'dns://8.8.8.8/monitoring.example'},
    );
    assert.deepStrictEqual(
      parseMonitoringEndpoint(
        'dns://8.8.8.8:53/monitoring.custom-universe.example:8443',
      ),
      {
        apiEndpoint: 'dns://8.8.8.8:53/monitoring.custom-universe.example',
        port: 8443,
      },
    );
    assert.deepStrictEqual(
      parseMonitoringEndpoint(
        'dns://[2001:4860:4860::8888]/monitoring.custom-universe.example',
      ),
      {
        apiEndpoint:
          'dns://[2001:4860:4860::8888]/monitoring.custom-universe.example',
      },
    );
    assert.deepStrictEqual(
      parseMonitoringEndpoint('dns://[2001:4860:4860::8888]:53/[::1]:8443'),
      {
        apiEndpoint: 'dns://[2001:4860:4860::8888]:53/[::1]',
        port: 8443,
      },
    );

    const hermeticAuth = new GoogleAuth();
    sinon.stub(hermeticAuth, 'getUniverseDomain').resolves('googleapis.com');
    sinon.stub(hermeticAuth, 'getClient').resolves({
      getRequestHeaders: async () => new Headers(),
    } as any);
    const exporter = new CloudMonitoringMetricsExporter(
      {
        auth: hermeticAuth,
        apiEndpoint: 'dns://8.8.8.8/monitoring.custom-universe.example:8443',
      },
      PROJECT_ID,
      DEFAULT_CLIENT_METADATA,
    );
    const client = (exporter as any)._client;
    try {
      const stub = await client.initialize();
      assert.strictEqual(
        stub.getChannel().getTarget(),
        'dns://8.8.8.8/monitoring.custom-universe.example:8443',
      );
    } finally {
      await client.close();
    }
  });

  it('should reject malformed bracketed IPv6 dns://<authority>/ endpoints', () => {
    assert.throws(
      () =>
        parseMonitoringEndpoint(
          'dns://[zzz]/monitoring.custom-universe.example',
        ),
      /invalid DNS authority: \[zzz\]/,
    );
    assert.throws(
      () =>
        parseMonitoringEndpoint(
          'dns://[2001:4860:4860::8888]:0/monitoring.custom-universe.example',
        ),
      /Invalid monitoring endpoint port: 0/,
    );
    assert.throws(
      () =>
        parseMonitoringEndpoint(
          'dns://[2001:4860:4860::8888]x53/monitoring.custom-universe.example',
        ),
      /unexpected characters after IPv6 bracket/,
    );
  });

  it('should reject bare http:/https: prefixes without // case-insensitively', () => {
    for (const bad of [
      'http:8080',
      'HTTPS:443',
      'Http:monitoring.custom-universe.example',
    ]) {
      assert.throws(
        () => parseMonitoringEndpoint(bad),
        /Unsupported monitoring endpoint scheme/,
        `Expected ${bad} to be rejected as an unsupported scheme`,
      );
    }
  });
});

// Verify that the export call will convert and send the requests out.
describe('Export', () => {
  class InMemoryMetricReader extends MetricReader {
    protected async onForceFlush(): Promise<void> {}
    protected async onShutdown(): Promise<void> {}
  }
  let reader: MetricReader;
  let meterProvider: MeterProvider;
  let meter: Meter;
  let attempt_counter: Counter;
  let operation_counter: Counter;
  let gfe_connectivity_error_count: Counter;
  let attempt_latency: Histogram;
  let operation_latency: Histogram;
  let gfe_latency: Histogram;
  let metricAttributes: {[key: string]: string};
  let exporter: CloudMonitoringMetricsExporter;

  beforeEach(() => {
    exporter = new CloudMonitoringMetricsExporter(
      {auth},
      PROJECT_ID,
      DEFAULT_CLIENT_METADATA,
    );
    reader = new InMemoryMetricReader();
    const resource = resourceFromAttributes({
      ['project_id']: PROJECT_ID,
      ['client_hash']: CLIENT_HASH,
      ['location']: LOCATION,
      ['instance_id']: INSTANCE_ID,
      ['instance_config']: INSTANCE_CONFIG,
    });
    meterProvider = new MeterProvider({
      resource: resource,
      readers: [reader],
    });
    meter = meterProvider.getMeter(SPANNER_METER_NAME);
    metricAttributes = {
      client_uid: 'test_uid',
      client_name: 'test_name',
      database: DATABASE_ID,
      method: 'test_method',
      status: 'test_status',
      other: 'ignored',
    };

    attempt_counter = meter.createCounter(METRIC_NAME_ATTEMPT_COUNT, {
      description: 'Count of attempts',
      unit: '1',
    });

    operation_counter = meter.createCounter(METRIC_NAME_OPERATION_COUNT, {
      description: 'Count of operations',
      unit: '1',
    });

    gfe_connectivity_error_count = meter.createCounter(
      METRIC_NAME_GFE_CONNECTIVITY_ERROR_COUNT,
      {
        description: 'Count of missing headers',
        unit: '1',
      },
    );

    attempt_latency = meter.createHistogram(METRIC_NAME_ATTEMPT_LATENCIES, {
      description: 'Test attempt latencies in ms',
      unit: 'ms',
    });

    operation_latency = meter.createHistogram(METRIC_NAME_OPERATION_LATENCIES, {
      description: 'Test operation latencies in ms',
      unit: 'ms',
    });

    gfe_latency = meter.createHistogram(METRIC_NAME_GFE_LATENCIES, {
      description: 'Test GFE latencies in ms',
      unit: 'ms',
    });
  });

  it('should export GCM metrics', async () => {
    attempt_counter.add(10, metricAttributes);
    operation_counter.add(25, metricAttributes);
    gfe_connectivity_error_count.add(12, metricAttributes);
    attempt_latency.record(30, metricAttributes);
    operation_latency.record(45, metricAttributes);
    gfe_latency.record(22, metricAttributes);

    const {errors, resourceMetrics} = await reader.collect();
    if (errors.length !== 0) {
      throw errors;
    }

    const sendTimeSeriesStub = sinon
      .stub(exporter as any, '_sendTimeSeries')
      .resolves();

    await new Promise<ExportResult>(resolve => {
      exporter.export(resourceMetrics, result => {
        if (result.error) {
          console.error(result.error);
        }
        resolve(result);
      });
    });

    assert(sendTimeSeriesStub.calledOnce);

    const [timeseries] = sendTimeSeriesStub.getCall(0).args;

    assert.strictEqual(timeseries.length, 6);
  });

  it('should exit early if resource metrics are empty', async () => {
    const {errors, resourceMetrics} = await reader.collect();

    if (errors.length !== 0) {
      throw errors;
    }
    const sendTimeSeriesStub = sinon
      .stub(exporter as any, '_sendTimeSeries')
      .resolves();

    await new Promise<ExportResult>(resolve => {
      exporter.export(resourceMetrics, result => {
        if (result.error) {
          console.error(result.error);
        }
        resolve(result);
      });
    });

    assert(sendTimeSeriesStub.notCalled);
  });

  it('should handle failed send during time series export with callback', async () => {
    const sendTimeSeriesStub = sinon
      .stub(exporter as any, '_sendTimeSeries')
      .rejects(new Error('Network error'));

    attempt_counter.add(10, metricAttributes);

    const {resourceMetrics} = await reader.collect();

    const resultCallbackSpy = sinon.spy();

    exporter.export(resourceMetrics, resultCallbackSpy);

    await new Promise(resolve => setImmediate(resolve));

    const callbackResult = resultCallbackSpy.getCall(0).args[0];
    assert.strictEqual(callbackResult.code, ExportResultCode.FAILED);
    assert.strictEqual(callbackResult.error.message, 'Network error');

    assert(sendTimeSeriesStub.calledOnce);
  });

  it('should batch exports into multiple calls', async () => {
    // Create metircs larger than the batch size
    const numberOfDistinctMetrics = MAX_BATCH_EXPORT_SIZE * 2 + 1;
    for (let i = 0; i < numberOfDistinctMetrics; i++) {
      attempt_counter.add(1, {...metricAttributes, testId: `batch-test-${i}`});
    }

    const {resourceMetrics} = await reader.collect();

    const sendTimeSeriesStub = sinon
      .stub(exporter as any, '_sendTimeSeries')
      .resolves();
    const resultCallbackSpy = sinon.spy();

    exporter.export(resourceMetrics, resultCallbackSpy);

    await new Promise(resolve => setImmediate(resolve));

    // Confirm number of metrics for each batch
    const expectedNumberOfCalls = Math.ceil(
      numberOfDistinctMetrics / MAX_BATCH_EXPORT_SIZE,
    );
    assert.strictEqual(sendTimeSeriesStub.callCount, expectedNumberOfCalls);
    assert.strictEqual(
      sendTimeSeriesStub.getCall(0).args[0].length,
      MAX_BATCH_EXPORT_SIZE,
    );
    assert.strictEqual(
      sendTimeSeriesStub.getCall(1).args[0].length,
      MAX_BATCH_EXPORT_SIZE,
    );
    assert.strictEqual(
      sendTimeSeriesStub.getCall(2).args[0].length,
      numberOfDistinctMetrics % MAX_BATCH_EXPORT_SIZE,
    );

    const callbackResult = resultCallbackSpy.getCall(0).args[0];
    assert.strictEqual(callbackResult.code, ExportResultCode.SUCCESS);
  });

  it('should invoke resultCallback with SUCCESS when throttled by MIN_EXPORT_FREQUENCY_MS', async () => {
    const {resourceMetrics} = await reader.collect();
    // Simulate an export that just occurred 1 second ago
    (exporter as any)._lastExported = new Date();

    const resultCallbackSpy = sinon.spy();
    exporter.export(resourceMetrics, resultCallbackSpy);

    // Must be called synchronously / immediately rather than hanging
    assert.strictEqual(resultCallbackSpy.calledOnce, true);
    assert.strictEqual(
      resultCallbackSpy.getCall(0).args[0].code,
      ExportResultCode.SUCCESS,
    );
  });

  // T5: Export failure warnings include sanitized error message for non-PERMISSION_DENIED errors.
  it('should include error message in warning for non-PERMISSION_DENIED failures and keep guidance for PERMISSION_DENIED', async () => {
    const warnStub = sinon.stub(console, 'warn');
    try {
      attempt_counter.add(1, metricAttributes);
      const {resourceMetrics} = await reader.collect();

      const sendStub = sinon
        .stub(exporter as any, '_sendTimeSeries')
        .rejects(new Error('universe domain mismatch'));
      await new Promise<ExportResult>(resolve => {
        exporter.export(resourceMetrics, resolve);
      });
      assert.strictEqual(warnStub.calledOnce, true);
      const firstWarn = warnStub.getCall(0).args[0] as string;
      assert.ok(firstWarn.includes('Send TimeSeries failed:'));
      assert.ok(firstWarn.includes('universe domain mismatch'));

      sendStub.restore();
      warnStub.resetHistory();

      const permExporter = new CloudMonitoringMetricsExporter(
        {auth},
        PROJECT_ID,
        DEFAULT_CLIENT_METADATA,
      );
      const permErr = Object.assign(new Error('denied'), {
        code: status.PERMISSION_DENIED,
      });
      sinon.stub(permExporter as any, '_sendTimeSeries').rejects(permErr);
      await new Promise<ExportResult>(resolve => {
        permExporter.export(resourceMetrics, resolve);
      });
      assert.strictEqual(warnStub.calledOnce, true);
      const permWarn = warnStub.getCall(0).args[0] as string;
      assert.ok(
        permWarn.includes(
          `Need monitoring metric writer permission on project ${PROJECT_ID}`,
        ),
      );
    } finally {
      warnStub.restore();
    }
  });

  it('should forward clientMetadata to transformResourceMetricToTimeSeriesArray during export', async () => {
    const clientMetadata = {
      clientUid: 'client-uid-123',
      clientName: 'spanner-nodejs/test',
      location: 'us-central1',
    };
    const scopedExporter = new CloudMonitoringMetricsExporter(
      {
        auth,
        universeDomain: 'my-tpc.example',
        apiEndpoint: 'monitoring.my-tpc.example:8443',
      },
      PROJECT_ID,
      clientMetadata,
    );
    attempt_counter.add(1, metricAttributes);
    const {resourceMetrics} = await reader.collect();

    const transformSpy = sinon.spy(
      transform,
      'transformResourceMetricToTimeSeriesArray',
    );
    const sendStub = sinon
      .stub(scopedExporter as any, '_sendTimeSeries')
      .resolves();
    try {
      const result = await new Promise<ExportResult>(resolve => {
        scopedExporter.export(resourceMetrics, resolve);
      });
      assert.strictEqual(result.code, ExportResultCode.SUCCESS);
      assert.strictEqual(transformSpy.calledOnce, true);
      assert.strictEqual(transformSpy.firstCall.args[1], clientMetadata);
      assert.strictEqual(sendStub.calledOnce, true);
    } finally {
      transformSpy.restore();
      sendStub.restore();
    }
  });

  it('should close the underlying MetricServiceClient once on shutdown and ignore close errors', async () => {
    const testExporter = new CloudMonitoringMetricsExporter(
      {auth},
      PROJECT_ID,
      DEFAULT_CLIENT_METADATA,
    );
    const closeStub = sinon
      .stub((testExporter as any)._client, 'close')
      .resolves();
    const failingExporter = new CloudMonitoringMetricsExporter(
      {auth},
      PROJECT_ID,
      DEFAULT_CLIENT_METADATA,
    );
    const failingCloseStub = sinon
      .stub((failingExporter as any)._client, 'close')
      .rejects(new Error('client init failed'));
    try {
      await testExporter.shutdown();
      await testExporter.shutdown();
      assert.strictEqual(closeStub.calledOnce, true);

      await assert.doesNotReject(() => failingExporter.shutdown());
      assert.strictEqual(failingCloseStub.calledOnce, true);
    } finally {
      closeStub.restore();
      failingCloseStub.restore();
    }
  });

  it('should return FAILED from export() after shutdown() without calling MetricServiceClient', async () => {
    const testExporter = new CloudMonitoringMetricsExporter(
      {auth},
      PROJECT_ID,
      DEFAULT_CLIENT_METADATA,
    );
    const closeStub = sinon
      .stub((testExporter as any)._client, 'close')
      .resolves();
    const sendSpy = sinon.spy(testExporter as any, '_sendTimeSeries');
    const createTimeSeriesSpy = sinon.spy(
      (testExporter as any)._client,
      'createTimeSeries',
    );
    try {
      attempt_counter.add(1, metricAttributes);
      const {resourceMetrics} = await reader.collect();

      await testExporter.shutdown();

      const result = await new Promise<ExportResult>(resolve => {
        testExporter.export(resourceMetrics, resolve);
      });
      assert.strictEqual(result.code, ExportResultCode.FAILED);
      assert.ok(result.error);
      assert.match(result.error.message, /shut down/);
      assert.strictEqual(sendSpy.called, false);
      assert.strictEqual(createTimeSeriesSpy.called, false);
    } finally {
      closeStub.restore();
      sendSpy.restore();
      createTimeSeriesSpy.restore();
    }
  });

  it('should isolate exported TimeSeries across multiple clients on the same domain', async () => {
    const sandbox = sinon.createSandbox();
    sandbox
      .stub(MetricsTracerFactory as any, '_detectClientLocation')
      .resolves('us-central1');
    MetricsTracerFactory.enabled = true;
    await MetricsTracerFactory.resetInstance();

    const factoryA = MetricsTracerFactory.create('project-a')!;
    const factoryB = MetricsTracerFactory.create('project-b')!;
    const authA = new GoogleAuth();
    const authB = new GoogleAuth();
    const exporterA = new CloudMonitoringMetricsExporter(
      {auth: authA},
      'project-a',
      factoryA,
    );
    const exporterB = new CloudMonitoringMetricsExporter(
      {auth: authB},
      'project-b',
      factoryB,
    );

    const callsA: Array<{name: string; timeSeries: any[]}> = [];
    const callsB: Array<{name: string; timeSeries: any[]}> = [];
    sandbox
      .stub((exporterA as any)._client, 'createTimeSeries')
      .callsFake(async (req: unknown) => {
        callsA.push(req as {name: string; timeSeries: any[]});
        return [{}];
      });
    sandbox
      .stub((exporterB as any)._client, 'createTimeSeries')
      .callsFake(async (req: unknown) => {
        callsB.push(req as {name: string; timeSeries: any[]});
        return [{}];
      });

    const readerA = new PeriodicExportingMetricReader({
      exporter: exporterA,
      exportIntervalMillis: 60000,
    });
    const readerB = new PeriodicExportingMetricReader({
      exporter: exporterB,
      exportIntervalMillis: 60000,
    });

    try {
      factoryA.getMeterProvider([readerA]);
      factoryB.getMeterProvider([readerB]);

      const tracerA = factoryA.createMetricsTracer(
        'executeSql',
        'projects/project-a/instances/inst-a/databases/db-a',
      )!;
      tracerA.recordOperationStart();
      tracerA.recordOperationCompletion();

      const tracerB = factoryB.createMetricsTracer(
        'executeSql',
        'projects/project-b/instances/inst-b/databases/db-b',
      )!;
      tracerB.recordOperationStart();
      tracerB.recordOperationCompletion();

      await readerA.forceFlush();
      await readerB.forceFlush();

      assert.strictEqual(callsA.length, 1);
      assert.strictEqual(callsA[0].name, 'projects/project-a');
      assert.ok(callsA[0].timeSeries.length > 0);
      for (const ts of callsA[0].timeSeries) {
        assert.strictEqual(ts.resource.labels.project_id, 'project-a');
        assert.strictEqual(ts.resource.labels.instance_id, 'inst-a');
        assert.strictEqual(ts.metric.labels.database, 'db-a');
        assert.strictEqual(ts.metric.labels.client_uid, factoryA.clientUid);
      }

      assert.strictEqual(callsB.length, 1);
      assert.strictEqual(callsB[0].name, 'projects/project-b');
      assert.ok(callsB[0].timeSeries.length > 0);
      for (const ts of callsB[0].timeSeries) {
        assert.strictEqual(ts.resource.labels.project_id, 'project-b');
        assert.strictEqual(ts.resource.labels.instance_id, 'inst-b');
        assert.strictEqual(ts.metric.labels.database, 'db-b');
        assert.strictEqual(ts.metric.labels.client_uid, factoryB.clientUid);
      }
    } finally {
      await factoryA.shutdown();
      await factoryB.shutdown();
      await MetricsTracerFactory.resetInstance();
      sandbox.restore();
    }
  });

  it('should sanitize control characters, suppress repeated export failure warnings, and re-warn after recovery', async () => {
    const warnStub = sinon.stub(console, 'warn');
    const sendStub = sinon.stub(exporter as any, '_sendTimeSeries');
    try {
      attempt_counter.add(1, metricAttributes);
      const {resourceMetrics} = await reader.collect();

      sendStub.rejects(new Error('first failure\r\nwith\tcontrol\x00chars'));
      const firstResult = await new Promise<ExportResult>(resolve => {
        exporter.export(resourceMetrics, resolve);
      });
      assert.strictEqual(firstResult.code, ExportResultCode.FAILED);
      assert.strictEqual(warnStub.calledOnce, true);
      const firstWarn = warnStub.getCall(0).args[0] as string;
      assert.strictEqual(
        firstWarn,
        'Send TimeSeries failed: first failure with control chars',
      );

      // Consecutive failure should be suppressed while already logged.
      (exporter as any)._lastExported = new Date(0);
      sendStub.rejects(new Error('second consecutive failure'));
      const secondResult = await new Promise<ExportResult>(resolve => {
        exporter.export(resourceMetrics, resolve);
      });
      assert.strictEqual(secondResult.code, ExportResultCode.FAILED);
      assert.strictEqual(warnStub.calledOnce, true);

      // Successful export resets failure warning suppression.
      (exporter as any)._lastExported = new Date(0);
      sendStub.resolves();
      const recoveryResult = await new Promise<ExportResult>(resolve => {
        exporter.export(resourceMetrics, resolve);
      });
      assert.strictEqual(recoveryResult.code, ExportResultCode.SUCCESS);
      assert.strictEqual(warnStub.calledOnce, true);

      // Failure after recovery logs again.
      (exporter as any)._lastExported = new Date(0);
      sendStub.rejects(new Error('failure after recovery'));
      const postRecoveryResult = await new Promise<ExportResult>(resolve => {
        exporter.export(resourceMetrics, resolve);
      });
      assert.strictEqual(postRecoveryResult.code, ExportResultCode.FAILED);
      assert.strictEqual(warnStub.calledTwice, true);
      assert.ok(
        (warnStub.getCall(1).args[0] as string).includes(
          'failure after recovery',
        ),
      );
    } finally {
      warnStub.restore();
      sendStub.restore();
    }
  });
});
