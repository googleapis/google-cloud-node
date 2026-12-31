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

import {
  MeterProvider,
  MetricReader,
  PeriodicExportingMetricReader,
  ResourceMetrics,
} from '@opentelemetry/sdk-metrics';
import * as assert from 'assert';
import * as sinon from 'sinon';
import {status as Status} from '@grpc/grpc-js';
import {gcpDetector} from '@opentelemetry/resource-detector-gcp';
import * as Constants from '../../src/metrics/constants';
import {MetricsTracerFactory} from '../../src/metrics/metrics-tracer-factory';
import {transformResourceMetricToTimeSeriesArray} from '../../src/metrics/transform';
import {CloudMonitoringMetricsExporter} from '../../src/metrics/spanner-metrics-exporter';
import {Spanner} from '../../src';

const getMetricsTracerFactory = (
  spanner: Spanner,
): MetricsTracerFactory | null =>
  (spanner as unknown as {_metricsTracerFactory: MetricsTracerFactory | null})
    ._metricsTracerFactory;

describe('MetricsTracerFactory', () => {
  let sandbox: sinon.SinonSandbox;
  let factory: MetricsTracerFactory;
  let mockExporter: CloudMonitoringMetricsExporter;
  let recordAttemptLatencyStub: sinon.SinonStub;
  let addAttemptCounterStub: sinon.SinonStub;
  let recordOperationLatencyStub: sinon.SinonStub;
  let addOperationCounterStub: sinon.SinonStub;
  let recordGfeLatencyStub: sinon.SinonStub;
  let addGfeConnectivityErrorCountStub: sinon.SinonStub;

  before(() => {
    sandbox = sinon.createSandbox();

    recordAttemptLatencyStub = sandbox.stub();
    addAttemptCounterStub = sandbox.stub();
    recordOperationLatencyStub = sandbox.stub();
    addOperationCounterStub = sandbox.stub();
    recordGfeLatencyStub = sandbox.stub();
    addGfeConnectivityErrorCountStub = sandbox.stub();

    const meterStub = {
      createHistogram: sandbox.stub(),
      createCounter: sandbox.stub(),
    };

    // Stub the methods called by _createMetricInstruments
    meterStub.createHistogram
      .onFirstCall()
      .returns({record: recordAttemptLatencyStub})
      .onSecondCall()
      .returns({record: recordOperationLatencyStub})
      .onThirdCall()
      .returns({record: recordGfeLatencyStub});

    meterStub.createCounter
      .onFirstCall()
      .returns({add: addAttemptCounterStub})
      .onSecondCall()
      .returns({add: addOperationCounterStub})
      .onThirdCall()
      .returns({add: addGfeConnectivityErrorCountStub});

    sandbox.stub(MeterProvider.prototype, 'getMeter').returns(meterStub as any);
    sandbox
      .stub(MetricsTracerFactory as any, '_detectClientLocation')
      .resolves('global');

    // metrics provider and related objects
    mockExporter = sandbox.createStubInstance(CloudMonitoringMetricsExporter);
  });

  after(async () => {
    sandbox.restore();
    await MetricsTracerFactory.resetInstance();
  });

  beforeEach(async () => {
    MetricsTracerFactory.enabled = true;
    sandbox.resetHistory();
    await MetricsTracerFactory.resetInstance();
    const reader = new PeriodicExportingMetricReader({
      exporter: mockExporter,
      exportIntervalMillis: 60000,
    });
    factory = MetricsTracerFactory.create('project-id')!;
    factory.getMeterProvider([reader]);
  });

  afterEach(async () => {
    await MetricsTracerFactory.resetInstance();
  });

  it('should use the set meter provider', async () => {
    const tracer = factory.createMetricsTracer(
      'some-method',
      'projects/project/instances/instance/databases/database',
      '1.1a2bc3d4.1.1.1.1',
    );

    const operations = 3;
    const attempts = 5;
    for (let i = 0; i < operations; i++) {
      tracer!.recordOperationStart();
      for (let j = 0; j < attempts; j++) {
        tracer!.recordAttemptStart();
        // Simulate processing time during attempt
        await new Promise(resolve => {
          setTimeout(resolve, 50);
        });
        tracer!.recordAttemptCompletion();
      }
      tracer!.recordOperationCompletion();
    }

    assert.ok(recordOperationLatencyStub.calledWith(sinon.match.number));
    assert.strictEqual(recordOperationLatencyStub.callCount, operations);

    assert.ok(recordAttemptLatencyStub.calledWith(sinon.match.number));
    assert.strictEqual(
      recordAttemptLatencyStub.callCount,
      operations * attempts,
    );
  });

  it('should initialize metric instruments when enabled', () => {
    assert.deepStrictEqual(factory.instrumentAttemptLatency, {
      record: recordAttemptLatencyStub,
    });
    assert.deepStrictEqual(factory.instrumentAttemptCounter, {
      add: addAttemptCounterStub,
    });
    assert.deepStrictEqual(factory.instrumentOperationLatency, {
      record: recordOperationLatencyStub,
    });
    assert.deepStrictEqual(factory.instrumentOperationCounter, {
      add: addOperationCounterStub,
    });
    assert.deepStrictEqual(factory.instrumentGfeLatency, {
      record: recordGfeLatencyStub,
    });
    assert.deepStrictEqual(factory.instrumentGfeConnectivityErrorCount, {
      add: addGfeConnectivityErrorCountStub,
    });
  });

  it('should create a MetricsTracer instance', () => {
    const tracer = factory.createMetricsTracer(
      'some-method',
      'method-name',
      '1.1a2bc3d4.1.1.1.1',
    );
    assert.ok(tracer);
  });

  it('should create independent MetricsTracer instances directly', () => {
    const tracer1 = factory.createMetricsTracer(
      'some-method',
      'method-name',
      '1.1a2bc3d4.1.1.1.1',
    );
    const tracer2 = factory.createMetricsTracer(
      'some-method',
      'method-name',
      '1.1a2bc3d4.1.1.1.1',
    );

    assert.ok(tracer1);
    assert.ok(tracer2);
    assert.notStrictEqual(tracer1, tracer2);
    assert.strictEqual(factory.getCurrentTracer('1.1a2bc3d4.1.1.1.1'), null);
    assert.doesNotThrow(() => {
      factory.clearCurrentTracer('1.1a2bc3d4.1.1.1.1');
    });
  });

  it('should not schedule background cleanup interval', () => {
    const setIntervalSpy = sandbox.spy(global, 'setInterval');
    MetricsTracerFactory.create('project-id');
    assert.strictEqual(setIntervalSpy.called, false);
  });

  it('should correctly set default attributes', () => {
    const tracer = factory.createMetricsTracer(
      'test-method',
      'projects/project/instances/instance/databases/database',
      '1.1a2bc3d4.1.1.1.1',
    );
    assert.strictEqual(
      tracer!.clientAttributes[Constants.METRIC_LABEL_KEY_DATABASE],
      'database',
    );
    assert.strictEqual(
      tracer!.clientAttributes[Constants.METRIC_LABEL_KEY_METHOD],
      'test-method',
    );
    assert.strictEqual(
      tracer!.clientAttributes[Constants.MONITORED_RES_LABEL_KEY_INSTANCE],
      'instance',
    );
  });

  it('should return null when createMetricsTracer is called and factory is disabled', () => {
    MetricsTracerFactory.enabled = false;
    assert.strictEqual(MetricsTracerFactory.create('project-id'), null);
    const tracer = factory.createMetricsTracer(
      'some-method',
      'projects/project/instances/instance/databases/database',
      '1.1a2bc3d4.1.1.1.1',
    );
    assert.strictEqual(tracer, null);
    MetricsTracerFactory.enabled = true;
  });

  it('should create tracer successfully when requestId is omitted', () => {
    const tracer = factory.createMetricsTracer(
      'some-method',
      'projects/project/instances/instance/databases/database',
    );
    assert.ok(tracer);
  });

  it('should create tracer with fallback attributes when formattedName is malformed', () => {
    const tracer = factory.createMetricsTracer('some-method', '');
    assert.ok(tracer);
    assert.strictEqual(
      tracer!.clientAttributes[Constants.METRIC_LABEL_KEY_DATABASE],
      'unknown',
    );
    assert.strictEqual(
      tracer!.clientAttributes[Constants.MONITORED_RES_LABEL_KEY_INSTANCE],
      'unknown',
    );
  });

  it('should create distinct isolated instances per create() call', () => {
    const factoryA = MetricsTracerFactory.create('project-a');
    const factoryB = MetricsTracerFactory.create('project-b');
    const factoryA2 = MetricsTracerFactory.create('project-a');

    assert.ok(factoryA);
    assert.ok(factoryB);
    assert.ok(factoryA2);
    assert.notStrictEqual(factoryA, factoryB);
    assert.notStrictEqual(factoryA, factoryA2);
    assert.strictEqual(factoryA.projectId, 'project-a');
    assert.strictEqual(factoryB.projectId, 'project-b');
    assert.notStrictEqual(factoryA.clientUid, factoryB.clientUid);
  });

  it('should share attributes cache across tracers for the same method and resource', () => {
    const tracer1 = factory.createMetricsTracer(
      'ExecuteSql',
      'projects/project/instances/instance/databases/database',
      '1.1a2bc3d4.1.1.1.1',
    );
    const tracer2 = factory.createMetricsTracer(
      'ExecuteSql',
      'projects/project/instances/instance/databases/database',
      '1.1a2bc3d4.1.1.2.1',
    );

    const attributes1 = (tracer1 as any)._getAttributesForStatus(Status.OK);
    const attributes2 = (tracer2 as any)._getAttributesForStatus(Status.OK);

    assert.strictEqual(attributes1, attributes2);
    assert.deepStrictEqual(attributes1, {
      [Constants.METRIC_LABEL_KEY_DATABASE]: 'database',
      [Constants.METRIC_LABEL_KEY_METHOD]: 'ExecuteSql',
      [Constants.MONITORED_RES_LABEL_KEY_INSTANCE]: 'instance',
      [Constants.METRIC_LABEL_KEY_STATUS]: 'OK',
    });
  });

  it('should use distinct attributes caches for different methods or resources', () => {
    const sqlTracer = factory.createMetricsTracer(
      'ExecuteSql',
      'projects/project/instances/instance/databases/database',
      '1.1a2bc3d4.1.1.1.1',
    );
    const commitTracer = factory.createMetricsTracer(
      'Commit',
      'projects/project/instances/instance/databases/database',
      '1.1a2bc3d4.1.1.2.1',
    );

    const sqlAttributes = (sqlTracer as any)._getAttributesForStatus(Status.OK);
    const commitAttributes = (commitTracer as any)._getAttributesForStatus(
      Status.OK,
    );

    assert.notStrictEqual(sqlAttributes, commitAttributes);
    assert.strictEqual(
      sqlAttributes[Constants.METRIC_LABEL_KEY_METHOD],
      'ExecuteSql',
    );
    assert.strictEqual(
      commitAttributes[Constants.METRIC_LABEL_KEY_METHOD],
      'Commit',
    );
  });

  it('should use distinct attributes caches for different databases', () => {
    const databaseOneTracer = factory.createMetricsTracer(
      'ExecuteSql',
      'projects/project/instances/instance/databases/database-1',
      '1.1a2bc3d4.1.1.1.1',
    );
    const databaseTwoTracer = factory.createMetricsTracer(
      'ExecuteSql',
      'projects/project/instances/instance/databases/database-2',
      '1.1a2bc3d4.1.1.2.1',
    );

    const databaseOneAttributes = (
      databaseOneTracer as any
    )._getAttributesForStatus(Status.OK);
    const databaseTwoAttributes = (
      databaseTwoTracer as any
    )._getAttributesForStatus(Status.OK);

    assert.notStrictEqual(databaseOneAttributes, databaseTwoAttributes);
    assert.strictEqual(
      databaseOneAttributes[Constants.METRIC_LABEL_KEY_DATABASE],
      'database-1',
    );
    assert.strictEqual(
      databaseTwoAttributes[Constants.METRIC_LABEL_KEY_DATABASE],
      'database-2',
    );
  });

  it('should reset attributes cache when resetMeterProvider is called', async () => {
    factory.createMetricsTracer(
      'ExecuteSql',
      'projects/project/instances/instance/databases/database',
      '1.1a2bc3d4.1.1.1.1',
    );
    assert.strictEqual(factory['_attributesCache'].size, 1);

    await factory.resetMeterProvider();
    assert.strictEqual(factory['_attributesCache'].size, 0);
  });

  it('should reset attributes cache when resetInstance is called', async () => {
    factory.createMetricsTracer(
      'ExecuteSql',
      'projects/project/instances/instance/databases/database',
      '1.1a2bc3d4.1.1.1.1',
    );
    assert.strictEqual(factory['_attributesCache'].size, 1);

    await MetricsTracerFactory.resetInstance();
    const newFactory = MetricsTracerFactory.create('project-id')!;
    assert.strictEqual(newFactory['_attributesCache'].size, 0);
  });
});

describe('getInstanceAttributes', () => {
  let factory: MetricsTracerFactory;
  let sandbox: sinon.SinonSandbox;

  beforeEach(() => {
    sandbox = sinon.createSandbox();
    sandbox
      .stub(MetricsTracerFactory as any, '_detectClientLocation')
      .resolves('global');
    factory = new (MetricsTracerFactory as any)();
  });

  afterEach(async () => {
    await factory.resetMeterProvider();
    sandbox.restore();
  });

  it('should extract project, instance, and database from full resource path', () => {
    const formattedName = 'projects/proj1/instances/inst1/databases/db1';
    const attributes = factory.getInstanceAttributes(formattedName);
    assert.deepStrictEqual(attributes, {
      project: 'proj1',
      instance: 'inst1',
      database: 'db1',
    });
  });

  it('should extract project and instance, and unknown database if database is missing', () => {
    const formattedName = 'projects/proj2/instances/inst2';
    const attributes = factory.getInstanceAttributes(formattedName);
    assert.deepStrictEqual(attributes, {
      project: 'proj2',
      instance: 'inst2',
      database: 'unknown',
    });
  });

  it('should return unknown strings for all if input is empty', () => {
    const attributes = factory.getInstanceAttributes('');
    assert.deepStrictEqual(attributes, {
      project: 'unknown',
      instance: 'unknown',
      database: 'unknown',
    });
  });

  it('should return unknown strings for all if input is malformed', () => {
    const attributes = factory.getInstanceAttributes('foo/bar/baz');
    assert.deepStrictEqual(attributes, {
      project: 'unknown',
      instance: 'unknown',
      database: 'unknown',
    });
  });

  it('should extract attributes from path with leading slash', () => {
    const attributes = factory.getInstanceAttributes(
      '/projects/proj1/instances/inst1/databases/db1',
    );
    assert.deepStrictEqual(attributes, {
      project: 'proj1',
      instance: 'inst1',
      database: 'db1',
    });
  });

  it('should extract attributes from path with extra sub-resources', () => {
    const attributes = factory.getInstanceAttributes(
      'projects/proj1/instances/inst1/databases/db1/sessions/session-xyz',
    );
    assert.deepStrictEqual(attributes, {
      project: 'proj1',
      instance: 'inst1',
      database: 'db1',
    });
  });

  it('should return unknown strings for non-string input', () => {
    assert.deepStrictEqual(factory.getInstanceAttributes(null as any), {
      project: 'unknown',
      instance: 'unknown',
      database: 'unknown',
    });
    assert.deepStrictEqual(factory.getInstanceAttributes(undefined as any), {
      project: 'unknown',
      instance: 'unknown',
      database: 'unknown',
    });
    assert.deepStrictEqual(factory.getInstanceAttributes(123 as any), {
      project: 'unknown',
      instance: 'unknown',
      database: 'unknown',
    });
  });

  it('should return unknown strings if second segment is not instances', () => {
    const attributes = factory.getInstanceAttributes(
      'projects/proj1/locations/us-central1',
    );
    assert.deepStrictEqual(attributes, {
      project: 'unknown',
      instance: 'unknown',
      database: 'unknown',
    });
  });

  it('should return unknown strings if project or instance segment is empty', () => {
    assert.deepStrictEqual(
      factory.getInstanceAttributes('projects//instances/inst1'),
      {
        project: 'unknown',
        instance: 'unknown',
        database: 'unknown',
      },
    );
    assert.deepStrictEqual(
      factory.getInstanceAttributes('projects/proj1/instances/'),
      {
        project: 'unknown',
        instance: 'unknown',
        database: 'unknown',
      },
    );
  });

  it('should return unknown database if segment after instance is not databases or database ID is empty', () => {
    assert.deepStrictEqual(
      factory.getInstanceAttributes(
        'projects/proj1/instances/inst1/operations/op1',
      ),
      {
        project: 'proj1',
        instance: 'inst1',
        database: 'unknown',
      },
    );
    assert.deepStrictEqual(
      factory.getInstanceAttributes(
        'projects/proj1/instances/inst1/databases/',
      ),
      {
        project: 'proj1',
        instance: 'inst1',
        database: 'unknown',
      },
    );
  });
});

describe('_extractOperationRequest', () => {
  let factory: MetricsTracerFactory;
  beforeEach(() => {
    factory = new (MetricsTracerFactory as any)();
  });

  it('should extract the operation prefix from a valid request ID', () => {
    const operationRequest =
      factory['_extractOperationRequest']('1.1a2bc3d4.1.1.1.1');
    assert.strictEqual(operationRequest, '1.1a2bc3d4.1.1.1');
  });

  it('should handle multi-digit attempt numbers', () => {
    const operationRequest = factory['_extractOperationRequest'](
      '1.1a2bc3d4.1.1.1.42',
    );
    assert.strictEqual(operationRequest, '1.1a2bc3d4.1.1.1');
  });

  it('should return empty string when attempt is not numeric', () => {
    assert.strictEqual(
      factory['_extractOperationRequest']('1.1a2bc3d4.1.1.1.attempt'),
      '',
    );
  });

  it('should return empty string when input has fewer than 5 dots', () => {
    assert.strictEqual(
      factory['_extractOperationRequest']('1.1a2bc3d4.1.1.1'),
      '',
    );
    assert.strictEqual(factory['_extractOperationRequest']('foo.bar'), '');
  });

  it('should return empty string when input has more than 5 dots', () => {
    assert.strictEqual(
      factory['_extractOperationRequest']('1.1.1.1.1.1.1'),
      '',
    );
  });

  it('should return empty string for trailing dot or invalid input', () => {
    assert.strictEqual(
      factory['_extractOperationRequest']('1.1a2bc3d4.1.1.1.'),
      '',
    );
    assert.strictEqual(factory['_extractOperationRequest'](''), '');
    assert.strictEqual(
      factory['_extractOperationRequest'](undefined as any),
      '',
    );
    assert.strictEqual(factory['_extractOperationRequest'](123 as any), '');
  });
});

describe('MetricsTracerFactory location detection failures', () => {
  let sandbox: sinon.SinonSandbox;
  let warnStub: sinon.SinonStub;

  beforeEach(async () => {
    sandbox = sinon.createSandbox();
    warnStub = sandbox.stub(console, 'warn');
    MetricsTracerFactory.enabled = true;
    await MetricsTracerFactory.resetInstance();
  });

  afterEach(async () => {
    sandbox.restore();
    await MetricsTracerFactory.resetInstance();
  });

  it('should not trigger an UnhandledPromiseRejection if _detectClientLocation rejects', async () => {
    let rejectLocation!: (err: Error) => void;
    const locationPromise = new Promise<string>((_resolve, reject) => {
      rejectLocation = reject;
    });

    let unhandledError: Error | null = null;
    const onUnhandledRejection = (err: Error) => {
      unhandledError = err;
    };
    process.once('unhandledRejection', onUnhandledRejection);

    try {
      sandbox
        .stub(MetricsTracerFactory as any, '_detectClientLocation')
        .returns(locationPromise);

      const factory = MetricsTracerFactory.create('test-project');

      rejectLocation(new Error('Unexpected detector failure'));
      await locationPromise.catch(() => {});
      await new Promise<void>(resolve => setImmediate(resolve));

      assert.strictEqual(unhandledError, null);
      assert.ok(warnStub.calledWith('Unable to detect location.'));
      assert.strictEqual(factory!['_location'], 'global');
    } finally {
      process.removeListener('unhandledRejection', onUnhandledRejection);
    }
  });
});

describe('MetricsTracerFactory._detectClientLocation', () => {
  let sandbox: sinon.SinonSandbox;

  beforeEach(() => {
    sandbox = sinon.createSandbox();
  });

  afterEach(() => {
    sandbox.restore();
  });

  const stubDetectedAttributes = (attributes: Record<string, string>) => {
    sandbox.stub(gcpDetector, 'detect').returns({
      attributes: Object.fromEntries(
        Object.entries(attributes).map(([key, value]) => [
          key,
          Promise.resolve(value),
        ]),
      ),
    } as any);
  };

  it('should detect client location on a zonal GKE cluster where cloud.availability_zone is set', async () => {
    stubDetectedAttributes({
      'cloud.platform': 'gcp_kubernetes_engine',
      'cloud.availability_zone': 'us-central1-a',
    });

    const detectedLocation = await (
      MetricsTracerFactory as any
    )._detectClientLocation();

    assert.strictEqual(detectedLocation, 'us-central1-a');
  });

  it('should detect client location on a regional GKE cluster where cloud.region is set', async () => {
    stubDetectedAttributes({
      'cloud.platform': 'gcp_kubernetes_engine',
      'cloud.region': 'us-central1',
    });

    const detectedLocation = await (
      MetricsTracerFactory as any
    )._detectClientLocation();

    assert.strictEqual(detectedLocation, 'us-central1');
  });

  it('should prefer cloud.region over cloud.availability_zone when both are set', async () => {
    stubDetectedAttributes({
      'cloud.platform': 'gcp_compute_engine',
      'cloud.availability_zone': 'us-central1-a',
      'cloud.region': 'us-central1',
    });

    const detectedLocation = await (
      MetricsTracerFactory as any
    )._detectClientLocation();

    assert.strictEqual(detectedLocation, 'us-central1');
  });

  it('should fall back to global when neither attribute is set', async () => {
    stubDetectedAttributes({});

    const detectedLocation = await (
      MetricsTracerFactory as any
    )._detectClientLocation();

    assert.strictEqual(detectedLocation, 'global');
  });
});

describe('MetricsTracerFactory exported location', () => {
  let sandbox: sinon.SinonSandbox;

  beforeEach(async () => {
    sandbox = sinon.createSandbox();
    MetricsTracerFactory.enabled = true;
    await MetricsTracerFactory.resetInstance();
  });

  afterEach(async () => {
    sandbox.restore();
    await MetricsTracerFactory.resetInstance();
  });

  it('should export the detected GCP location rather than global when _detectClientLocation resolves asynchronously', async () => {
    let resolveLocation!: (location: string) => void;
    const locationPromise = new Promise<string>(resolve => {
      resolveLocation = resolve;
    });
    sandbox
      .stub(MetricsTracerFactory as any, '_detectClientLocation')
      .returns(locationPromise);

    const exported: ResourceMetrics[] = [];
    const capturingExporter = {
      export: (
        resourceMetrics: ResourceMetrics,
        resultCallback: (result: {code: number}) => void,
      ) => {
        exported.push(resourceMetrics);
        resultCallback({code: 0});
      },
      forceFlush: async () => {},
      shutdown: async () => {},
    };
    const reader = new PeriodicExportingMetricReader({
      exporter: capturingExporter as any,
      exportIntervalMillis: 60000,
    });

    const factory = MetricsTracerFactory.create('test-project')!;
    factory.getMeterProvider([reader]);
    assert.strictEqual(factory['_location'], 'global');

    const tracer = factory.createMetricsTracer(
      'some-method',
      'projects/test-project/instances/inst/databases/db',
      '1.1a2bc3d4.1.1.1.1',
    );
    tracer!.recordOperationStart();
    tracer!.recordOperationCompletion();

    resolveLocation('us-central1');
    await locationPromise;

    await reader.forceFlush();

    assert.strictEqual(exported.length, 1);
    const timeSeries = transformResourceMetricToTimeSeriesArray(
      exported[0],
      factory,
    );
    assert.ok(timeSeries.length > 0);
    assert.strictEqual(timeSeries[0].resource!.labels!.location, 'us-central1');

    await reader.shutdown();
  });

  it('should export the detected GCP location via reader.collect() without requiring waitForAsyncAttributes', async () => {
    let resolveLocation!: (location: string) => void;
    const locationPromise = new Promise<string>(resolve => {
      resolveLocation = resolve;
    });
    sandbox
      .stub(MetricsTracerFactory as any, '_detectClientLocation')
      .returns(locationPromise);

    class DirectCollectReader extends MetricReader {
      protected async onForceFlush(): Promise<void> {}
      protected async onShutdown(): Promise<void> {}
    }

    const reader = new DirectCollectReader();
    const factory = MetricsTracerFactory.create('test-project')!;
    factory.getMeterProvider([reader]);
    assert.strictEqual(factory.location, 'global');

    const tracer = factory.createMetricsTracer(
      'some-method',
      'projects/test-project/instances/inst/databases/db',
      '1.1a2bc3d4.1.1.1.1',
    );
    tracer!.recordOperationStart();
    tracer!.recordOperationCompletion();

    resolveLocation('us-central1');
    await locationPromise;
    await Promise.resolve();
    await Promise.resolve();
    assert.strictEqual(factory.location, 'us-central1');
    assert.strictEqual(factory['_locationPromise'], null);

    // Collect directly via MetricReader.collect() (which does NOT invoke waitForAsyncAttributes)
    const {resourceMetrics} = await reader.collect();
    assert.strictEqual(resourceMetrics.resource.asyncAttributesPending, false);
    assert.strictEqual(
      resourceMetrics.resource.attributes[
        Constants.MONITORED_RES_LABEL_KEY_LOCATION
      ],
      'us-central1',
    );
    const timeSeries = transformResourceMetricToTimeSeriesArray(
      resourceMetrics,
      factory,
    );
    assert.ok(timeSeries.length > 0);
    assert.strictEqual(timeSeries[0].resource!.labels!.location, 'us-central1');

    await reader.shutdown();
  });

  it('should cache host location detection across multiple client factories', async () => {
    const detectStub = sandbox
      .stub(MetricsTracerFactory as any, '_detectClientLocation')
      .resolves('us-east1');

    const factoryA = MetricsTracerFactory.create('project-a')!;
    const factoryB = MetricsTracerFactory.create('project-b')!;
    assert.strictEqual(detectStub.callCount, 1);

    await Promise.all([
      factoryA['_locationPromise'],
      factoryB['_locationPromise'],
    ]);

    assert.strictEqual(factoryA.location, 'us-east1');
    assert.strictEqual(factoryB.location, 'us-east1');

    // Subsequent factories pick up the cached host location synchronously.
    const factoryC = MetricsTracerFactory.create('project-c')!;
    assert.strictEqual(detectStub.callCount, 1);
    assert.strictEqual(factoryC.location, 'us-east1');
    assert.strictEqual(factoryC['_locationPromise'], null);
  });

  it('should not pollute the cached location if an in-flight lookup resolves after resetInstance()', async () => {
    let resolveStale!: (location: string) => void;
    const stalePromise = new Promise<string>(resolve => {
      resolveStale = resolve;
    });
    const detectStub = sandbox
      .stub(MetricsTracerFactory as any, '_detectClientLocation')
      .onFirstCall()
      .returns(stalePromise)
      .onSecondCall()
      .resolves('us-west1');

    const factoryBeforeReset = MetricsTracerFactory.create('project-old')!;
    assert.strictEqual(detectStub.callCount, 1);

    await MetricsTracerFactory.resetInstance();

    // Resolve the stale lookup after reset; it must not populate the fresh cache.
    resolveStale('us-east1');
    await factoryBeforeReset['_locationPromise'];

    const factoryAfterReset = MetricsTracerFactory.create('project-new')!;
    assert.strictEqual(detectStub.callCount, 2);
    await factoryAfterReset['_locationPromise'];
    assert.strictEqual(factoryAfterReset.location, 'us-west1');
  });
});

describe('MetricsTracerFactory getMeterProvider readers', () => {
  let sandbox: sinon.SinonSandbox;
  let warnStub: sinon.SinonStub;

  class InMemoryMetricReader extends MetricReader {
    protected async onForceFlush(): Promise<void> {}
    protected async onShutdown(): Promise<void> {}
  }

  const recordOperation = (factory: MetricsTracerFactory) => {
    const tracer = factory.createMetricsTracer(
      'some-method',
      'projects/test-project/instances/inst/databases/db',
      '1.1a2bc3d4.1.1.1.1',
    );
    tracer!.recordOperationStart();
    tracer!.recordOperationCompletion();
  };

  beforeEach(async () => {
    sandbox = sinon.createSandbox();
    warnStub = sandbox.stub(console, 'warn');
    MetricsTracerFactory.enabled = true;
    if (
      Object.prototype.hasOwnProperty.call(
        process.env,
        'SPANNER_DISABLE_BUILTIN_METRICS',
      )
    ) {
      sandbox.replace(process.env, 'SPANNER_DISABLE_BUILTIN_METRICS', 'false');
    } else {
      sandbox.define(process.env, 'SPANNER_DISABLE_BUILTIN_METRICS', 'false');
    }
    await MetricsTracerFactory.resetInstance();
    sandbox
      .stub(MetricsTracerFactory as any, '_detectClientLocation')
      .resolves('us-central1');
  });

  afterEach(async () => {
    sandbox.restore();
    await MetricsTracerFactory.resetInstance();
  });

  it('should bind MetricReader passed to getMeterProvider([reader]) even if getMeterProvider() was called earlier', async () => {
    const factory = MetricsTracerFactory.create('test-project')!;

    assert.strictEqual(factory.hasMetricReaders(), false);
    const initialMeterProvider = factory.getMeterProvider();
    assert.strictEqual(factory.hasMetricReaders(), false);

    const reader = new InMemoryMetricReader();
    const rebuiltMeterProvider = factory.getMeterProvider([reader]);
    assert.strictEqual(factory.hasMetricReaders(), true);

    assert.notStrictEqual(rebuiltMeterProvider, initialMeterProvider);

    recordOperation(factory);

    const {resourceMetrics} = await reader.collect();
    assert.ok(resourceMetrics.scopeMetrics.length > 0);

    await reader.shutdown();
  });

  it('should keep returning the same MeterProvider for calls without readers', () => {
    const factory = MetricsTracerFactory.create('test-project')!;
    const reader = new InMemoryMetricReader();

    const meterProvider = factory.getMeterProvider([reader]);

    assert.strictEqual(factory.getMeterProvider(), meterProvider);
    assert.ok(warnStub.notCalled);
  });

  it('should warn instead of silently ignoring readers once readers are bound', async () => {
    const factory = MetricsTracerFactory.create('test-project')!;
    const boundReader = new InMemoryMetricReader();
    const meterProvider = factory.getMeterProvider([boundReader]);

    const ignoredReader = new InMemoryMetricReader();
    const sameMeterProvider = factory.getMeterProvider([ignoredReader]);

    assert.strictEqual(sameMeterProvider, meterProvider);
    assert.ok(
      warnStub.calledWithMatch(
        'MeterProvider is already initialized with metric readers.',
      ),
    );

    recordOperation(factory);
    const {resourceMetrics} = await boundReader.collect();
    assert.ok(resourceMetrics.scopeMetrics.length > 0);

    await boundReader.shutdown();
  });

  it('should initialize distinct factories synchronously when projectId is known without duplicate warnings', async () => {
    const spanner1 = new Spanner({
      projectId: 'test-project',
    });
    assert.ok(spanner1);

    const factory1 = getMetricsTracerFactory(spanner1);
    assert.ok(factory1);
    assert.strictEqual(factory1.hasMetricReaders(), true);

    const spanner2 = new Spanner({
      projectId: 'test-project',
    });
    assert.ok(spanner2);

    const factory2 = getMetricsTracerFactory(spanner2);
    assert.ok(factory2);
    assert.strictEqual(factory2.hasMetricReaders(), true);
    assert.notStrictEqual(factory1, factory2);
    assert.ok(warnStub.notCalled);

    await spanner1.close();
    await spanner2.close();
  });

  it('should shut down a single factory independently and reset all remaining factories on resetInstance', async () => {
    const factoryA = MetricsTracerFactory.create('project-a')!;
    const factoryB = MetricsTracerFactory.create('project-b')!;
    const readerA = new InMemoryMetricReader();
    const readerB = new InMemoryMetricReader();
    factoryA.getMeterProvider([readerA]);
    factoryB.getMeterProvider([readerB]);

    assert.notStrictEqual(factoryA, factoryB);

    const resetSpyA = sandbox.spy(factoryA, 'resetMeterProvider');
    const resetSpyB = sandbox.spy(factoryB, 'resetMeterProvider');

    // Shutting down factoryA must not shut down factoryB.
    await factoryA.shutdown();
    assert.strictEqual(resetSpyA.calledOnce, true);
    assert.strictEqual(resetSpyB.called, false);
    assert.strictEqual(factoryA.hasMetricReaders(), false);
    assert.strictEqual(factoryB.hasMetricReaders(), true);

    // resetInstance shuts down remaining active factories without re-shutting down factoryA.
    await MetricsTracerFactory.resetInstance();
    assert.strictEqual(resetSpyA.calledOnce, true);
    assert.strictEqual(resetSpyB.calledOnce, true);
    assert.strictEqual(factoryB.hasMetricReaders(), false);
  });

  it('should shut down all factories concurrently and keep failed factories tracked when one shutdown throws', async () => {
    const factoryA = MetricsTracerFactory.create('project-a')!;
    const factoryB = MetricsTracerFactory.create('project-b')!;
    const factoryC = MetricsTracerFactory.create('project-c')!;

    let releaseB!: () => void;
    const bWait = new Promise<void>(resolve => {
      releaseB = resolve;
    });
    const bStarted = new Promise<void>(resolve => {
      sandbox.stub(factoryB, 'resetMeterProvider').callsFake(async () => {
        resolve();
        await bWait;
      });
    });

    const resetStubA = sandbox
      .stub(factoryA, 'resetMeterProvider')
      .rejects(new Error('shutdown-a-failed'));
    const resetStubC = sandbox.stub(factoryC, 'resetMeterProvider').resolves();

    const resetPromise = MetricsTracerFactory.resetInstance();

    // Both B and C must start concurrently without waiting for each other or aborting on A's failure.
    await bStarted;
    assert.strictEqual(resetStubA.calledOnce, true);
    assert.strictEqual(resetStubC.calledOnce, true);

    releaseB();

    await assert.rejects(() => resetPromise, /shutdown-a-failed/);

    // B and C succeeded and were removed; A failed and remains tracked for retry.
    const activeInstances = (
      MetricsTracerFactory as unknown as {
        _activeInstances: Set<MetricsTracerFactory>;
      }
    )._activeInstances;
    assert.strictEqual(activeInstances.has(factoryA), true);
    assert.strictEqual(activeInstances.has(factoryB), false);
    assert.strictEqual(activeInstances.has(factoryC), false);

    // Retrying resetInstance after A recovers shuts down and removes A cleanly.
    resetStubA.resolves();
    await MetricsTracerFactory.resetInstance();
    assert.strictEqual(resetStubA.calledTwice, true);
    assert.strictEqual(activeInstances.size, 0);
  });
});
