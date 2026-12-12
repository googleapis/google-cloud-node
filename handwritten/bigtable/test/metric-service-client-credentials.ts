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

import {proxyquire} from 'google-test-utils';
import {ClientOptions, grpc} from 'google-gax';
import * as assert from 'assert';
import {MetricServiceClient} from '@google-cloud/monitoring';

describe('Bigtable/MetricServiceClientCredentials', () => {
  it('should pass the credentials and universe domain to the exporter', done => {
    const clientOptions = {
      metricsEnabled: true,
      sslCreds: grpc.credentials.createInsecure(),
      universeDomain: 'some-universe-domain.com',
    };
    class FakeExporter {
      constructor(options: ClientOptions) {
        try {
          assert.deepStrictEqual(options, clientOptions);
          done();
        } catch (e) {
          done(e);
        }
      }
    }
    const FakeCGPMetricsHandler = proxyquire(
      '../src/client-side-metrics/gcp-metrics-handler.js',
      {
        './exporter': {
          CloudMonitoringExporter: FakeExporter,
        },
      },
    ).GCPMetricsHandler;
    const FakeBigtable = proxyquire('../src/index.js', {
      './client-side-metrics/gcp-metrics-handler': {
        GCPMetricsHandler: FakeCGPMetricsHandler,
      },
    }).Bigtable;
    new FakeBigtable(clientOptions);
  });
  it('should use second project for the metric service client', async () => {
    const SECOND_PROJECT_ID = 'second-project-id';
    const clientOptions = {metricsEnabled: true, projectId: SECOND_PROJECT_ID};
    let savedOptions: ClientOptions = {};
    class FakeExporter {
      constructor(options: ClientOptions) {
        savedOptions = options;
      }
    }
    const FakeCGPMetricsHandler = proxyquire(
      '../src/client-side-metrics/gcp-metrics-handler.js',
      {
        './exporter': {
          CloudMonitoringExporter: FakeExporter,
        },
      },
    ).GCPMetricsHandler;
    const FakeBigtable = proxyquire('../src/index.js', {
      './client-side-metrics/gcp-metrics-handler': {
        GCPMetricsHandler: FakeCGPMetricsHandler,
      },
    }).Bigtable;
    new FakeBigtable(clientOptions);
    // savedOptions are the options passed down to the exporter
    // we want to ensure that when the second project id is provided to the
    // fake client that this sends savedOptions to the exporter that then
    // fetches the right projectId when the saved options are provided to the
    // MetricsServiceClient as this is required to save the metrics to the right
    // project.
    const client = new MetricServiceClient(savedOptions);
    const projectIdUsed = await client.getProjectId();
    assert.strictEqual(projectIdUsed, SECOND_PROJECT_ID);
  });
  it('should pass the credentials and universe domain to the metric service client', done => {
    const clientOptions = {
      metricsEnabled: true,
      sslCreds: grpc.credentials.createInsecure(),
      universeDomain: 'some-universe-domain.com',
    };
    class FakeMetricServiceClient {
      constructor(options: ClientOptions) {
        try {
          assert.deepStrictEqual(options, clientOptions);
          done();
        } catch (e) {
          done(e);
        }
      }
    }
    const FakeExporter = proxyquire('../src/client-side-metrics/exporter.js', {
      '@google-cloud/monitoring': {
        MetricServiceClient: FakeMetricServiceClient,
      },
    }).CloudMonitoringExporter;
    const FakeCGPMetricsHandler = proxyquire(
      '../src/client-side-metrics/gcp-metrics-handler.js',
      {
        './exporter': {
          CloudMonitoringExporter: FakeExporter,
        },
      },
    ).GCPMetricsHandler;
    const FakeBigtable = proxyquire('../src/index.js', {
      './client-side-metrics/gcp-metrics-handler': {
        GCPMetricsHandler: FakeCGPMetricsHandler,
      },
    }).Bigtable;
    new FakeBigtable(clientOptions);
  });

  it('should propagate consistent nested client and env universe domain to all clients and exporter', () => {
    const capturedOptions: ClientOptions[] = [];
    class FakeExporter {
      constructor(options: ClientOptions) {
        capturedOptions.push(options);
      }
    }
    const FakeGCPMetricsHandler = proxyquire(
      '../src/client-side-metrics/gcp-metrics-handler.js',
      {
        './exporter': {
          CloudMonitoringExporter: FakeExporter,
        },
      },
    ).GCPMetricsHandler;
    const FakeBigtable = proxyquire('../src/index.js', {
      './client-side-metrics/gcp-metrics-handler': {
        GCPMetricsHandler: FakeGCPMetricsHandler,
      },
    }).Bigtable;

    const savedEnv = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    try {
      delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;

      // Single nested BigtableClient override propagates everywhere.
      const btDataOnly = new FakeBigtable({
        metricsEnabled: true,
        BigtableClient: {universeDomain: 'nested-universe.example.com'},
      });
      assert.strictEqual(
        capturedOptions[0]?.universeDomain,
        'nested-universe.example.com',
      );
      assert.strictEqual(
        btDataOnly.options.BigtableClient.universeDomain,
        'nested-universe.example.com',
      );
      assert.strictEqual(
        btDataOnly.options.BigtableInstanceAdminClient.universeDomain,
        'nested-universe.example.com',
      );
      assert.strictEqual(
        btDataOnly.options.BigtableTableAdminClient.universeDomain,
        'nested-universe.example.com',
      );

      // Admin-only nested universeDomain works even when BigtableClient has other
      // options and GOOGLE_CLOUD_UNIVERSE_DOMAIN is set to another value.
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env-universe.example.com';
      const btAdminOnly = new FakeBigtable({
        metricsEnabled: true,
        BigtableClient: {projectId: 'p'},
        BigtableInstanceAdminClient: {
          universeDomain: 'admin-universe.example.com',
        },
      });
      assert.strictEqual(
        capturedOptions[1]?.universeDomain,
        'admin-universe.example.com',
      );
      assert.strictEqual(
        btAdminOnly.options.BigtableClient.servicePath,
        'bigtable.admin-universe.example.com',
      );
      assert.strictEqual(
        btAdminOnly.options.BigtableTableAdminClient.servicePath,
        'bigtableadmin.admin-universe.example.com',
      );

      // Matching universe domains across top-level and nested clients succeed.
      const btMatching = new FakeBigtable({
        metricsEnabled: true,
        universeDomain: 'shared-universe.example.com',
        BigtableClient: {universeDomain: 'shared-universe.example.com'},
        BigtableTableAdminClient: {
          universe_domain: 'shared-universe.example.com',
        },
      });
      assert.strictEqual(
        capturedOptions[2]?.universeDomain,
        'shared-universe.example.com',
      );
      assert.strictEqual(
        btMatching.options.BigtableInstanceAdminClient.universeDomain,
        'shared-universe.example.com',
      );

      // Environment variable propagates when no explicit universeDomain is set.
      const btEnv = new FakeBigtable({metricsEnabled: true});
      assert.strictEqual(
        capturedOptions[3]?.universeDomain,
        'env-universe.example.com',
      );
      assert.strictEqual(
        btEnv.options.BigtableClient.servicePath,
        'bigtable.env-universe.example.com',
      );

      // Empty GOOGLE_CLOUD_UNIVERSE_DOMAIN falls back to default without throwing.
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '';
      const btEmptyEnv = new FakeBigtable({metricsEnabled: true});
      assert.strictEqual(capturedOptions[4]?.universeDomain, undefined);
      assert.strictEqual(
        btEmptyEnv.options.BigtableClient.servicePath,
        'bigtable.googleapis.com',
      );
    } finally {
      if (savedEnv !== undefined) {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = savedEnv;
      } else {
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      }
    }
  });

  it('should throw on conflicting or empty explicit universe domains', () => {
    class FakeExporter {
      constructor() {}
    }
    const FakeGCPMetricsHandler = proxyquire(
      '../src/client-side-metrics/gcp-metrics-handler.js',
      {
        './exporter': {
          CloudMonitoringExporter: FakeExporter,
        },
      },
    ).GCPMetricsHandler;
    const FakeBigtable = proxyquire('../src/index.js', {
      './client-side-metrics/gcp-metrics-handler': {
        GCPMetricsHandler: FakeGCPMetricsHandler,
      },
    }).Bigtable;

    assert.throws(
      () =>
        new FakeBigtable({
          universeDomain: 'universe-a.example.com',
          BigtableClient: {universeDomain: 'universe-b.example.com'},
        }),
      /Conflicting universe domains/,
    );

    assert.throws(
      () =>
        new FakeBigtable({
          BigtableClient: {universeDomain: 'universe-a.example.com'},
          BigtableInstanceAdminClient: {
            universeDomain: 'universe-b.example.com',
          },
        }),
      /Conflicting universe domains/,
    );

    assert.throws(
      () =>
        new FakeBigtable({
          BigtableTableAdminClient: {
            universeDomain: 'universe-a.example.com',
            universe_domain: 'universe-b.example.com',
          },
        }),
      /Conflicting universe domains/,
    );

    assert.throws(
      () => new FakeBigtable({universeDomain: ''}),
      /universe domain cannot be empty/,
    );

    assert.throws(
      () => new FakeBigtable({BigtableClient: {universeDomain: ''}}),
      /universe domain cannot be empty/,
    );
  });

  it('should disable default metrics for custom endpoints, emulators, and insecure channels unless metricsEnabled is true', () => {
    const capturedOptions: ClientOptions[] = [];
    class FakeExporter {
      constructor(options: ClientOptions) {
        capturedOptions.push(options);
      }
    }
    const FakeGCPMetricsHandler = proxyquire(
      '../src/client-side-metrics/gcp-metrics-handler.js',
      {
        './exporter': {
          CloudMonitoringExporter: FakeExporter,
        },
      },
    ).GCPMetricsHandler;
    const FakeBigtable = proxyquire('../src/index.js', {
      './client-side-metrics/gcp-metrics-handler': {
        GCPMetricsHandler: FakeGCPMetricsHandler,
      },
    }).Bigtable;

    const savedEmulator = process.env.BIGTABLE_EMULATOR_HOST;
    try {
      delete process.env.BIGTABLE_EMULATOR_HOST;

      const apiEndpointBt = new FakeBigtable({apiEndpoint: 'localhost:8086'});
      assert.strictEqual(
        apiEndpointBt._metricsConfigManager.metricsHandlers.length,
        0,
      );

      const servicePathBt = new FakeBigtable({servicePath: 'localhost'});
      assert.strictEqual(
        servicePathBt._metricsConfigManager.metricsHandlers.length,
        0,
      );

      const portBt = new FakeBigtable({port: 8086});
      assert.strictEqual(
        portBt._metricsConfigManager.metricsHandlers.length,
        0,
      );

      const insecureBt = new FakeBigtable({
        sslCreds: grpc.credentials.createInsecure(),
      });
      assert.strictEqual(
        insecureBt._metricsConfigManager.metricsHandlers.length,
        0,
      );

      assert.strictEqual(capturedOptions.length, 0);

      // Secure custom TLS credentials keep default metrics enabled.
      const secureBt = new FakeBigtable({
        sslCreds: grpc.credentials.createSsl(),
      });
      assert.strictEqual(
        secureBt._metricsConfigManager.metricsHandlers.length,
        1,
      );
      assert.strictEqual(capturedOptions.length, 1);

      // Emulator env var disables default metrics unless explicitly opted in.
      process.env.BIGTABLE_EMULATOR_HOST = 'localhost:8086';
      const emulatorBt = new FakeBigtable({});
      assert.strictEqual(
        emulatorBt._metricsConfigManager.metricsHandlers.length,
        0,
      );
      assert.strictEqual(capturedOptions.length, 1);

      const optInBt = new FakeBigtable({
        metricsEnabled: true,
        universeDomain: 'my-universe.example.com',
      });
      assert.strictEqual(
        optInBt._metricsConfigManager.metricsHandlers.length,
        1,
      );
      assert.strictEqual(
        capturedOptions[capturedOptions.length - 1]?.universeDomain,
        'my-universe.example.com',
      );
    } finally {
      if (savedEmulator !== undefined) {
        process.env.BIGTABLE_EMULATOR_HOST = savedEmulator;
      } else {
        delete process.env.BIGTABLE_EMULATOR_HOST;
      }
    }
  });

  it('should implement PushMetricExporter without legacy MetricExporter and without mutating caller options', async () => {
    const capturedClientOptions: ClientOptions[] = [];
    let closedCount = 0;

    class FakeMetricServiceClient {
      constructor(options: ClientOptions) {
        capturedClientOptions.push(options);
      }
      async close() {
        closedCount++;
      }
    }

    class FailingLegacyMetricExporter {
      constructor() {
        throw new Error('Legacy MetricExporter should not be constructed');
      }
    }

    const Exporter = proxyquire('../src/client-side-metrics/exporter.js', {
      '@google-cloud/monitoring': {
        MetricServiceClient: FakeMetricServiceClient,
      },
      '@google-cloud/opentelemetry-cloud-monitoring-exporter': {
        MetricExporter: FailingLegacyMetricExporter,
      },
    }).CloudMonitoringExporter;

    const callerOptions: ClientOptions = {
      projectId: 'my-project',
      universeDomain: 'my-universe.example.com',
      apiEndpoint: 'localhost:8086',
      servicePath: 'localhost',
    };
    const exporter = new Exporter(callerOptions);

    // Caller's options object must not be mutated.
    assert.strictEqual(callerOptions.apiEndpoint, 'localhost:8086');
    assert.strictEqual(callerOptions.servicePath, 'localhost');

    // MetricServiceClient receives cloned options without apiEndpoint/servicePath.
    assert.deepStrictEqual(capturedClientOptions[0], {
      projectId: 'my-project',
      universeDomain: 'my-universe.example.com',
    });

    await exporter.forceFlush();
    await exporter.shutdown();
    assert.strictEqual(closedCount, 1);

    // No-arg constructor works cleanly.
    const defaultExporter = new Exporter();
    assert.deepStrictEqual(capturedClientOptions[1], {});
    await defaultExporter.shutdown();
    assert.strictEqual(closedCount, 2);
  });
});
