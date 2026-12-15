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
import {MeterProvider, MetricReader} from '@opentelemetry/sdk-metrics';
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

const auth = new GoogleAuth();

// Ensure custom exporter is valid
describe('CustomExporter', () => {
  it('should construct an exporter', () => {
    const exporter = new CloudMonitoringMetricsExporter({auth}, PROJECT_ID);
    assert.ok(typeof exporter.export === 'function');
    assert.ok(typeof exporter.shutdown === 'function');
  });

  it('should construct an exporter with credentials', () => {
    const auth = new GoogleAuth({
      credentials: {
        client_email: 'fake',
        private_key: '',
      },
    });
    auth.getProjectId = sinon.stub().resolves(PROJECT_ID);
    const exporter = new CloudMonitoringMetricsExporter({auth}, PROJECT_ID);

    assert(exporter);
  });

  it('should be able to shutdown', async () => {
    const exporter = new CloudMonitoringMetricsExporter({auth}, PROJECT_ID);
    await assert.doesNotReject(exporter.shutdown());
  });

  it('should be able to force flush', async () => {
    const exporter = new CloudMonitoringMetricsExporter({auth}, PROJECT_ID);
    await assert.doesNotReject(exporter.forceFlush());
  });

  // T1: Explicit universeDomain is forwarded to MetricServiceClient.
  it('should forward explicit universeDomain to MetricServiceClient', () => {
    const exporter = new CloudMonitoringMetricsExporter(
      {auth, universeDomain: 'my-tpc.example'},
      PROJECT_ID,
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
        ),
      /universeDomain cannot be empty/,
    );
    assert.throws(
      () =>
        new CloudMonitoringMetricsExporter(
          {auth, universeDomain: '   '},
          PROJECT_ID,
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
      );
      const envClient = (envExporter as any)._client;
      assert.strictEqual(envClient._universeDomain, 'env-tpc.example');
      assert.strictEqual(envClient._servicePath, 'monitoring.env-tpc.example');

      delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      const defaultExporter = new CloudMonitoringMetricsExporter(
        {auth: new GoogleAuth()},
        PROJECT_ID,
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
    );
    assert.strictEqual(
      (hostOnly as any)._client._opts.servicePath,
      'monitoring.custom-universe.example',
    );
    assert.strictEqual((hostOnly as any)._client._opts.port, 443);

    const hostWithPort = new CloudMonitoringMetricsExporter(
      {auth, apiEndpoint: 'monitoring.custom-universe.example:8443'},
      PROJECT_ID,
    );
    assert.strictEqual(
      (hostWithPort as any)._client._opts.servicePath,
      'monitoring.custom-universe.example',
    );
    assert.strictEqual((hostWithPort as any)._client._opts.port, 8443);

    const ipv6NoPort = new CloudMonitoringMetricsExporter(
      {auth, apiEndpoint: '[::1]'},
      PROJECT_ID,
    );
    assert.strictEqual((ipv6NoPort as any)._client._opts.servicePath, '[::1]');
    assert.strictEqual((ipv6NoPort as any)._client._opts.port, 443);

    const ipv6WithPort = new CloudMonitoringMetricsExporter(
      {auth, apiEndpoint: '[::1]:8443'},
      PROJECT_ID,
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

      const factory = MetricsTracerFactory.getInstance(
        PROJECT_ID,
        'googleapis.com',
      );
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

        const factory = MetricsTracerFactory.getInstance(
          PROJECT_ID,
          'googleapis.com',
        );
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

  async function withMetricsEnv<T>(fn: () => Promise<T>): Promise<T> {
    const prev = {
      GOOGLE_CLOUD_UNIVERSE_DOMAIN: process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN,
      SPANNER_DISABLE_BUILTIN_METRICS:
        process.env.SPANNER_DISABLE_BUILTIN_METRICS,
      SPANNER_EMULATOR_HOST: process.env.SPANNER_EMULATOR_HOST,
      SPANNER_MONITORING_HOST: process.env.SPANNER_MONITORING_HOST,
    };
    try {
      delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      process.env.SPANNER_DISABLE_BUILTIN_METRICS = 'false';
      delete process.env.SPANNER_EMULATOR_HOST;
      delete process.env.SPANNER_MONITORING_HOST;
      await MetricsTracerFactory.resetInstance();
      return await fn();
    } finally {
      await MetricsTracerFactory.resetInstance();
      for (const [key, value] of Object.entries(prev)) {
        if (value === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = value;
        }
      }
    }
  }

  it('should scope built-in metrics auth to monitoring.write with self-signed JWTs while keeping Spanner scopes on SpannerClient', async () => {
    await withMetricsEnv(async () => {
      const {privateKey} = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
      });
      const pem = privateKey.export({type: 'pkcs8', format: 'pem'}) as string;
      const credentials = {
        type: 'service_account',
        client_email: 'sa@proj.iam.gserviceaccount.com',
        private_key: pem,
      };

      for (const extraOpts of [
        {},
        {scopes: ['https://www.googleapis.com/auth/spanner.data']},
      ]) {
        await MetricsTracerFactory.resetInstance();
        let spannerClient: v1.SpannerClient | undefined;
        let metricsClient: any;
        try {
          const spanner = new Spanner({
            projectId: PROJECT_ID,
            credentials,
            ...extraOpts,
          });
          spannerClient = new v1.SpannerClient(spanner.options as any);
          const factory = MetricsTracerFactory.getInstance(
            PROJECT_ID,
            'googleapis.com',
          );
          assert.ok(factory);
          metricsClient = (factory as any)._metricReaders[0]._exporter._client;

          const spannerAuthClient =
            (await spannerClient.auth.getClient()) as JWT;
          const metricsAuthClient =
            (await metricsClient.auth.getClient()) as JWT;
          assert.strictEqual(
            spannerAuthClient.email,
            'sa@proj.iam.gserviceaccount.com',
          );
          assert.strictEqual(
            metricsAuthClient.email,
            'sa@proj.iam.gserviceaccount.com',
          );
          assert.deepStrictEqual(metricsAuthClient.scopes, [
            'https://www.googleapis.com/auth/monitoring.write',
          ]);
          if (extraOpts.scopes) {
            assert.deepStrictEqual(spannerAuthClient.scopes, extraOpts.scopes);
          }

          let tokenExchangeCalls = 0;
          metricsAuthClient.transporter.request = async () => {
            tokenExchangeCalls++;
            throw new Error('Unexpected OAuth2 token exchange');
          };
          const headers = await metricsAuthClient.getRequestHeaders(
            'https://monitoring.googleapis.com/google.monitoring.v3.MetricService',
          );
          const authHeader = headers.get('authorization');
          assert.ok(authHeader?.startsWith('Bearer '));
          assert.strictEqual(tokenExchangeCalls, 0);
          const payload = JSON.parse(
            Buffer.from(
              authHeader!.slice('Bearer '.length).split('.')[1],
              'base64url',
            ).toString('utf8'),
          );
          assert.strictEqual(
            payload.scope,
            'https://www.googleapis.com/auth/monitoring.write',
          );
        } finally {
          await spannerClient?.close().catch(() => {});
          await metricsClient?.close().catch(() => {});
        }
      }
    });
  });

  it('should isolate caller authClient JWT instance and keep self-signed JWT signing without calling oauth2.googleapis.com', async () => {
    await withMetricsEnv(async () => {
      const {privateKey} = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
      });
      const pem = privateKey.export({type: 'pkcs8', format: 'pem'}) as string;

      for (const extraOpts of [
        {},
        {scopes: ['https://www.googleapis.com/auth/spanner.data']},
      ]) {
        await MetricsTracerFactory.resetInstance();
        let metricsClient: any;
        try {
          const unscopedJwt = new JWT({
            email: 'sa@proj.iam.gserviceaccount.com',
            key: pem,
          });
          new Spanner({
            projectId: PROJECT_ID,
            authClient: unscopedJwt,
            ...extraOpts,
          });
          const factory = MetricsTracerFactory.getInstance(
            PROJECT_ID,
            'googleapis.com',
          );
          assert.ok(factory);
          metricsClient = (factory as any)._metricReaders[0]._exporter._client;
          const metricsAuthClient =
            (await metricsClient.auth.getClient()) as JWT;
          assert.notStrictEqual(metricsAuthClient, unscopedJwt);
          assert.strictEqual(metricsAuthClient.scopes, undefined);

          let tokenExchangeCalls = 0;
          metricsAuthClient.transporter.request = async () => {
            tokenExchangeCalls++;
            throw new Error('Unexpected OAuth2 token exchange');
          };
          const headers = await metricsAuthClient.getRequestHeaders(
            'https://monitoring.googleapis.com/google.monitoring.v3.MetricService',
          );
          assert.ok(headers.get('authorization')?.startsWith('Bearer '));
          assert.strictEqual(tokenExchangeCalls, 0);
          assert.strictEqual(unscopedJwt.defaultServicePath, undefined);
        } finally {
          await metricsClient?.close().catch(() => {});
        }
      }
    });
  });

  it('should derive isolated monitoring.write-scoped metrics auth from caller GoogleAuth across jsonContent, keyFilename, authClient, and clientOptions', async () => {
    await withMetricsEnv(async () => {
      const {privateKey} = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
      });
      const pem = privateKey.export({type: 'pkcs8', format: 'pem'}) as string;
      const saCredentials = {
        type: 'service_account',
        client_email: 'sa@proj.iam.gserviceaccount.com',
        private_key: pem,
      };

      // 1. Caller GoogleAuth with jsonContent + clientOptions (even when cachedCredential is already populated with Spanner scopes).
      await MetricsTracerFactory.resetInstance();
      let metricsClient: any;
      try {
        const callerAuth = new GoogleAuth({
          credentials: saCredentials,
          scopes: ['https://www.googleapis.com/auth/spanner.data'],
          clientOptions: {quotaProjectId: 'caller-quota-proj'},
        });
        await callerAuth.getClient();
        const spanner = new Spanner({
          projectId: PROJECT_ID,
          auth: callerAuth,
        });
        assert.strictEqual(spanner.auth, callerAuth);
        const factory = MetricsTracerFactory.getInstance(
          PROJECT_ID,
          'googleapis.com',
        );
        assert.ok(factory);
        metricsClient = (factory as any)._metricReaders[0]._exporter._client;
        assert.notStrictEqual(metricsClient.auth, callerAuth);
        assert.strictEqual(
          metricsClient.auth.clientOptions?.quotaProjectId,
          'caller-quota-proj',
        );
        const metricsAuthClient = (await metricsClient.auth.getClient()) as JWT;
        assert.ok(metricsAuthClient instanceof JWT);
        assert.strictEqual(
          metricsAuthClient.email,
          'sa@proj.iam.gserviceaccount.com',
        );
        assert.deepStrictEqual(metricsAuthClient.scopes, [
          'https://www.googleapis.com/auth/monitoring.write',
        ]);
        let tokenExchangeCalls = 0;
        metricsAuthClient.transporter.request = async () => {
          tokenExchangeCalls++;
          throw new Error('Unexpected OAuth2 token exchange');
        };
        const headers = await metricsAuthClient.getRequestHeaders(
          'https://monitoring.googleapis.com/google.monitoring.v3.MetricService',
        );
        const authHeader = headers.get('authorization');
        assert.ok(authHeader?.startsWith('Bearer '));
        assert.strictEqual(tokenExchangeCalls, 0);
        const payload = JSON.parse(
          Buffer.from(
            authHeader!.slice('Bearer '.length).split('.')[1],
            'base64url',
          ).toString('utf8'),
        );
        assert.strictEqual(
          payload.scope,
          'https://www.googleapis.com/auth/monitoring.write',
        );
        assert.notStrictEqual(
          callerAuth.defaultServicePath,
          'monitoring.googleapis.com',
        );
      } finally {
        await metricsClient?.close().catch(() => {});
        metricsClient = undefined;
      }

      // 2. Caller GoogleAuth wrapping an unscoped JWT authClient.
      await MetricsTracerFactory.resetInstance();
      try {
        const callerJwt = new JWT({
          email: 'sa@proj.iam.gserviceaccount.com',
          key: pem,
        });
        const callerAuth = new GoogleAuth({authClient: callerJwt});
        const spanner = new Spanner({
          projectId: PROJECT_ID,
          auth: callerAuth,
        });
        assert.strictEqual(spanner.auth, callerAuth);
        const factory = MetricsTracerFactory.getInstance(
          PROJECT_ID,
          'googleapis.com',
        );
        assert.ok(factory);
        metricsClient = (factory as any)._metricReaders[0]._exporter._client;
        assert.notStrictEqual(metricsClient.auth, callerAuth);
        const resolvedClient = (await metricsClient.auth.getClient()) as JWT;
        assert.ok(resolvedClient instanceof JWT);
        assert.notStrictEqual(resolvedClient, callerJwt);
        assert.strictEqual(
          resolvedClient.email,
          'sa@proj.iam.gserviceaccount.com',
        );
        assert.strictEqual(resolvedClient.scopes, undefined);
        assert.strictEqual(callerJwt.defaultServicePath, undefined);
      } finally {
        await metricsClient?.close().catch(() => {});
        metricsClient = undefined;
      }

      // 3. Caller GoogleAuth configured with keyFilename.
      await MetricsTracerFactory.resetInstance();
      try {
        const callerAuth = new GoogleAuth({
          keyFilename: '/tmp/caller-sa.json',
        });
        new Spanner({projectId: PROJECT_ID, auth: callerAuth});
        const factory = MetricsTracerFactory.getInstance(
          PROJECT_ID,
          'googleapis.com',
        );
        assert.ok(factory);
        metricsClient = (factory as any)._metricReaders[0]._exporter._client;
        assert.notStrictEqual(metricsClient.auth, callerAuth);
        assert.strictEqual(
          metricsClient.auth.keyFilename,
          '/tmp/caller-sa.json',
        );
        assert.deepStrictEqual(metricsClient.auth.scopes, [
          'https://www.googleapis.com/auth/monitoring.write',
        ]);
      } finally {
        await metricsClient?.close().catch(() => {});
        metricsClient = undefined;
      }

      // 4. Structural GoogleAuth-like object (not instanceof GoogleAuth).
      await MetricsTracerFactory.resetInstance();
      try {
        const callerJwt = new JWT({
          email: 'sa@proj.iam.gserviceaccount.com',
          key: pem,
        });
        const structuralAuth = {
          getClient: async () => callerJwt,
          getProjectId: () => Promise.resolve(PROJECT_ID),
          cachedCredential: callerJwt,
        };
        const spanner = new Spanner({
          projectId: PROJECT_ID,
          auth: structuralAuth as unknown as GoogleAuth,
        });
        assert.strictEqual(spanner.auth, structuralAuth);
        const factory = MetricsTracerFactory.getInstance(
          PROJECT_ID,
          'googleapis.com',
        );
        assert.ok(factory);
        metricsClient = (factory as any)._metricReaders[0]._exporter._client;
        assert.notStrictEqual(metricsClient.auth, structuralAuth);
        const resolvedClient = (await metricsClient.auth.getClient()) as JWT;
        assert.ok(resolvedClient instanceof JWT);
        assert.notStrictEqual(resolvedClient, callerJwt);
        assert.strictEqual(
          resolvedClient.email,
          'sa@proj.iam.gserviceaccount.com',
        );
      } finally {
        await metricsClient?.close().catch(() => {});
      }
    });
  });

  it('should isolate SpannerClient and MetricServiceClient sharing caller options.auth, preserve keyFile and scoped JWT metadata, and enforce universe validation', async () => {
    await withMetricsEnv(async () => {
      const {privateKey} = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
      });
      const pem = privateKey.export({type: 'pkcs8', format: 'pem'}) as string;
      const saCredentials = {
        type: 'service_account',
        client_email: 'sa@proj.iam.gserviceaccount.com',
        private_key: pem,
      };

      // 1. SpannerClient + MetricServiceClient side-by-side with caller options.auth:
      // SpannerClient keeps Spanner scopes & defaultServicePath; MetricServiceClient gets monitoring.write.
      await MetricsTracerFactory.resetInstance();
      let spannerClient: v1.SpannerClient | undefined;
      let metricsClient: any;
      try {
        const callerAuth = new GoogleAuth({
          credentials: saCredentials,
          scopes: ['https://www.googleapis.com/auth/spanner.data'],
        });
        const spanner = new Spanner({
          projectId: PROJECT_ID,
          auth: callerAuth,
        });
        spannerClient = new v1.SpannerClient(spanner.options as any);
        const factory = MetricsTracerFactory.getInstance(
          PROJECT_ID,
          'googleapis.com',
        );
        assert.ok(factory);
        metricsClient = (factory as any)._metricReaders[0]._exporter._client;

        const spannerJwt = (await spannerClient.auth.getClient()) as JWT;
        const metricsJwt = (await metricsClient.auth.getClient()) as JWT;
        assert.notStrictEqual(metricsJwt, spannerJwt);
        assert.deepStrictEqual(spannerJwt.scopes, [
          'https://www.googleapis.com/auth/spanner.data',
        ]);
        assert.deepStrictEqual(metricsJwt.scopes, [
          'https://www.googleapis.com/auth/monitoring.write',
        ]);
        assert.strictEqual(
          callerAuth.defaultServicePath,
          'spanner.googleapis.com',
        );

        let tokenCalls = 0;
        spannerJwt.transporter.request = async () => {
          tokenCalls++;
          throw new Error('Unexpected OAuth2 token exchange');
        };
        metricsJwt.transporter.request = async () => {
          tokenCalls++;
          throw new Error('Unexpected OAuth2 token exchange');
        };
        const spannerHeaders = await spannerJwt.getRequestHeaders(
          'https://spanner.googleapis.com/google.spanner.v1.Spanner',
        );
        const metricsHeaders = await metricsJwt.getRequestHeaders(
          'https://monitoring.googleapis.com/google.monitoring.v3.MetricService',
        );
        assert.strictEqual(tokenCalls, 0);
        const spannerPayload = JSON.parse(
          Buffer.from(
            spannerHeaders
              .get('authorization')!
              .slice('Bearer '.length)
              .split('.')[1],
            'base64url',
          ).toString('utf8'),
        );
        const metricsPayload = JSON.parse(
          Buffer.from(
            metricsHeaders
              .get('authorization')!
              .slice('Bearer '.length)
              .split('.')[1],
            'base64url',
          ).toString('utf8'),
        );
        assert.strictEqual(
          spannerPayload.scope,
          'https://www.googleapis.com/auth/spanner.data',
        );
        assert.strictEqual(
          metricsPayload.scope,
          'https://www.googleapis.com/auth/monitoring.write',
        );
      } finally {
        await spannerClient?.close().catch(() => {});
        await metricsClient?.close().catch(() => {});
        spannerClient = undefined;
        metricsClient = undefined;
      }

      // 2. Caller GoogleAuth using keyFile alias normalizes to keyFilename.
      await MetricsTracerFactory.resetInstance();
      try {
        const callerAuth = new GoogleAuth({keyFile: '/tmp/alias-sa.json'});
        new Spanner({projectId: PROJECT_ID, auth: callerAuth});
        const factory = MetricsTracerFactory.getInstance(
          PROJECT_ID,
          'googleapis.com',
        );
        assert.ok(factory);
        metricsClient = (factory as any)._metricReaders[0]._exporter._client;
        assert.strictEqual(
          metricsClient.auth.keyFilename,
          '/tmp/alias-sa.json',
        );
      } finally {
        await metricsClient?.close().catch(() => {});
        metricsClient = undefined;
      }

      const captureTokenAssertionPayload = async (
        jwt: JWT,
      ): Promise<Record<string, unknown>> => {
        let capturedAssertion: string | undefined;
        jwt.transporter.request = (async (opts: {data: URLSearchParams}) => {
          capturedAssertion = opts.data.get('assertion') ?? undefined;
          return {
            data: {
              access_token: 'synthetic-monitoring-token',
              token_type: 'Bearer',
              expires_in: 3600,
            },
          };
        }) as unknown as typeof jwt.transporter.request;
        await jwt.getRequestHeaders(
          'https://monitoring.googleapis.com/google.monitoring.v3.MetricService',
        );
        assert.ok(
          capturedAssertion,
          'Expected OAuth2 token exchange assertion JWT',
        );
        return JSON.parse(
          Buffer.from(capturedAssertion.split('.')[1], 'base64url').toString(
            'utf8',
          ),
        );
      };

      // 3. Caller GoogleAuth wrapping a scoped JWT with rich metadata clones with monitoring.write without mutating callerJwt.
      await MetricsTracerFactory.resetInstance();
      try {
        const callerJwt = new JWT({
          email: 'sa@proj.iam.gserviceaccount.com',
          key: pem,
          scopes: ['https://www.googleapis.com/auth/spanner.data'],
          subject: 'delegated@example.com',
          additionalClaims: {role: 'reader'},
          quotaProjectId: 'qp-jwt',
        });
        const callerAuth = new GoogleAuth({authClient: callerJwt});
        new Spanner({projectId: PROJECT_ID, auth: callerAuth});
        const factory = MetricsTracerFactory.getInstance(
          PROJECT_ID,
          'googleapis.com',
        );
        assert.ok(factory);
        metricsClient = (factory as any)._metricReaders[0]._exporter._client;
        const clonedJwt = (await metricsClient.auth.getClient()) as JWT;
        assert.notStrictEqual(clonedJwt, callerJwt);
        assert.deepStrictEqual(clonedJwt.scopes, [
          'https://www.googleapis.com/auth/monitoring.write',
        ]);
        assert.deepStrictEqual(callerJwt.scopes, [
          'https://www.googleapis.com/auth/spanner.data',
        ]);
        assert.strictEqual(clonedJwt.subject, 'delegated@example.com');
        assert.deepStrictEqual(clonedJwt.additionalClaims, {role: 'reader'});
        assert.strictEqual(clonedJwt.quotaProjectId, 'qp-jwt');
        assert.strictEqual(callerJwt.defaultServicePath, undefined);
        const assertionPayload = await captureTokenAssertionPayload(clonedJwt);
        assert.strictEqual(
          assertionPayload.scope,
          'https://www.googleapis.com/auth/monitoring.write',
        );
        assert.strictEqual(assertionPayload.sub, 'delegated@example.com');
      } finally {
        await metricsClient?.close().catch(() => {});
        metricsClient = undefined;
      }

      // 3b. Direct scoped JWT authClient clones with monitoring.write for metrics without mutating callerJwt.
      await MetricsTracerFactory.resetInstance();
      try {
        const callerJwt = new JWT({
          email: 'sa@proj.iam.gserviceaccount.com',
          key: pem,
          scopes: ['https://www.googleapis.com/auth/spanner.data'],
        });
        new Spanner({projectId: PROJECT_ID, authClient: callerJwt});
        const factory = MetricsTracerFactory.getInstance(
          PROJECT_ID,
          'googleapis.com',
        );
        assert.ok(factory);
        metricsClient = (factory as any)._metricReaders[0]._exporter._client;
        const clonedJwt = (await metricsClient.auth.getClient()) as JWT;
        assert.notStrictEqual(clonedJwt, callerJwt);
        assert.deepStrictEqual(clonedJwt.scopes, [
          'https://www.googleapis.com/auth/monitoring.write',
        ]);
        assert.deepStrictEqual(callerJwt.scopes, [
          'https://www.googleapis.com/auth/spanner.data',
        ]);
        assert.strictEqual(callerJwt.defaultServicePath, undefined);
        const assertionPayload = await captureTokenAssertionPayload(clonedJwt);
        assert.strictEqual(
          assertionPayload.scope,
          'https://www.googleapis.com/auth/monitoring.write',
        );
      } finally {
        await metricsClient?.close().catch(() => {});
        metricsClient = undefined;
      }

      // 4. Caller GoogleAuth with non-default universe credentials still rejects universe mismatch when Spanner omits universeDomain,
      // and matches when both configure the same universeDomain.
      const universeCredentials = {
        ...saCredentials,
        universe_domain: 'my-universe.example',
      };
      await MetricsTracerFactory.resetInstance();
      try {
        const callerAuth = new GoogleAuth({credentials: universeCredentials});
        new Spanner({projectId: PROJECT_ID, auth: callerAuth});
        const factory = MetricsTracerFactory.getInstance(
          PROJECT_ID,
          'googleapis.com',
        );
        assert.ok(factory);
        metricsClient = (factory as any)._metricReaders[0]._exporter._client;
        await assert.rejects(
          () => metricsClient.initialize(),
          /does not match the universe domain found in the credentials \(my-universe\.example\)/,
        );
      } finally {
        await metricsClient?.close().catch(() => {});
        metricsClient = undefined;
      }

      await MetricsTracerFactory.resetInstance();
      try {
        const callerAuth = new GoogleAuth({
          credentials: universeCredentials,
          universeDomain: 'my-universe.example',
        });
        new Spanner({
          projectId: PROJECT_ID,
          auth: callerAuth,
          universeDomain: 'my-universe.example',
        });
        const factory = MetricsTracerFactory.getInstance(
          PROJECT_ID,
          'my-universe.example',
        );
        assert.ok(factory);
        metricsClient = (factory as any)._metricReaders[0]._exporter._client;
        assert.strictEqual(
          await metricsClient.auth.getUniverseDomain(),
          'my-universe.example',
        );
        await assert.doesNotReject(() => metricsClient.initialize());
      } finally {
        await metricsClient?.close().catch(() => {});
      }
    });
  });

  it('should reject non-default universe credentials when universeDomain is omitted and forward explicit universeDomain', async () => {
    await withMetricsEnv(async () => {
      const universeJwt = new JWT({
        email: 'sa@proj.iam.gserviceaccount.com',
        key: 'fake-key',
        universeDomain: 'my-universe.example',
      });

      let spannerClient: v1.SpannerClient | undefined;
      let metricsClient: any;
      try {
        const spanner = new Spanner({
          projectId: PROJECT_ID,
          authClient: universeJwt,
          scopes: ['https://www.googleapis.com/auth/spanner.data'],
        });
        spannerClient = new v1.SpannerClient(spanner.options as any);
        await assert.rejects(
          () => spannerClient!.initialize(),
          /does not match the universe domain found in the credentials \(my-universe\.example\)/,
        );
        const factory = MetricsTracerFactory.getInstance(
          PROJECT_ID,
          'googleapis.com',
        );
        assert.ok(factory);
        metricsClient = (factory as any)._metricReaders[0]._exporter._client;
        await assert.rejects(
          () => metricsClient.initialize(),
          /does not match the universe domain found in the credentials \(my-universe\.example\)/,
        );
      } finally {
        await spannerClient?.close().catch(() => {});
        await metricsClient?.close().catch(() => {});
      }

      await MetricsTracerFactory.resetInstance();
      let altMetricsClient: any;
      try {
        new Spanner({
          projectId: PROJECT_ID,
          authClient: universeJwt,
          universeDomain: 'my-universe.example',
        });
        const altFactory = MetricsTracerFactory.getInstance(
          PROJECT_ID,
          'my-universe.example',
        );
        assert.ok(altFactory);
        altMetricsClient = (altFactory as any)._metricReaders[0]._exporter
          ._client;
        const resolvedJwt = (await altMetricsClient.auth.getClient()) as JWT;
        assert.notStrictEqual(resolvedJwt, universeJwt);
        assert.strictEqual(resolvedJwt.universeDomain, 'my-universe.example');
        assert.strictEqual(
          await altMetricsClient.auth.getUniverseDomain(),
          'my-universe.example',
        );
        await assert.doesNotReject(() => altMetricsClient.initialize());
      } finally {
        await altMetricsClient?.close().catch(() => {});
      }
    });
  });

  it('should not let explicit universeDomain or universe_domain override the credential universe in Spanner and metrics GoogleAuth', async () => {
    await withMetricsEnv(async () => {
      const {privateKey} = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
        privateKeyEncoding: {type: 'pkcs8', format: 'pem'},
        publicKeyEncoding: {type: 'spki', format: 'pem'},
      });
      const defaultUniverseCreds = {
        type: 'service_account',
        client_email: 'sa@default-proj.iam.gserviceaccount.com',
        private_key: privateKey,
        project_id: PROJECT_ID,
      };
      await MetricsTracerFactory.resetInstance();
      let mismatchSpannerClient: v1.SpannerClient | undefined;
      let mismatchMetricsClient: any;
      try {
        const spanner = new Spanner({
          projectId: PROJECT_ID,
          credentials: defaultUniverseCreds,
          universeDomain: 'wrong-universe.example',
        });
        assert.strictEqual(
          await spanner.auth.getUniverseDomain(),
          'googleapis.com',
        );
        mismatchSpannerClient = new v1.SpannerClient(spanner.options as any);
        await assert.rejects(
          () => mismatchSpannerClient!.initialize(),
          /does not match the universe domain found in the credentials \(googleapis\.com\)/,
        );
        const factory = MetricsTracerFactory.getInstance(
          PROJECT_ID,
          'wrong-universe.example',
        );
        assert.ok(factory);
        mismatchMetricsClient = (factory as any)._metricReaders[0]._exporter
          ._client;
        assert.strictEqual(
          await mismatchMetricsClient.auth.getUniverseDomain(),
          'googleapis.com',
        );
        await assert.rejects(
          () => mismatchMetricsClient.initialize(),
          /does not match the universe domain found in the credentials \(googleapis\.com\)/,
        );
      } finally {
        await mismatchSpannerClient?.close().catch(() => {});
        await mismatchMetricsClient?.close().catch(() => {});
      }

      // Same mismatch check for the authClient (JWT) metrics auth path.
      await MetricsTracerFactory.resetInstance();
      let jwtMismatchMetricsClient: any;
      try {
        const defaultJwt = new JWT({
          email: 'sa@default-proj.iam.gserviceaccount.com',
          key: privateKey,
        });
        new Spanner({
          projectId: PROJECT_ID,
          authClient: defaultJwt,
          universe_domain: 'wrong-universe.example',
        });
        const factory = MetricsTracerFactory.getInstance(
          PROJECT_ID,
          'wrong-universe.example',
        );
        assert.ok(factory);
        jwtMismatchMetricsClient = (factory as any)._metricReaders[0]._exporter
          ._client;
        assert.strictEqual(
          await jwtMismatchMetricsClient.auth.getUniverseDomain(),
          'googleapis.com',
        );
        await assert.rejects(
          () => jwtMismatchMetricsClient.initialize(),
          /does not match the universe domain found in the credentials \(googleapis\.com\)/,
        );
      } finally {
        await jwtMismatchMetricsClient?.close().catch(() => {});
      }
    });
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
    exporter = new CloudMonitoringMetricsExporter({auth}, PROJECT_ID);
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

  it('should forward non-default universeDomain and monitoringEndpoint to transformResourceMetricToTimeSeriesArray during export', async () => {
    const scopedExporter = new CloudMonitoringMetricsExporter(
      {
        auth,
        universeDomain: 'my-tpc.example',
        apiEndpoint: 'monitoring.my-tpc.example:8443',
      },
      PROJECT_ID,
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
      assert.strictEqual(transformSpy.firstCall.args[1], PROJECT_ID);
      assert.strictEqual(transformSpy.firstCall.args[2], 'my-tpc.example');
      assert.strictEqual(
        transformSpy.firstCall.args[3],
        'monitoring.my-tpc.example:8443',
      );
      assert.strictEqual(sendStub.calledOnce, true);
    } finally {
      transformSpy.restore();
      sendStub.restore();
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
