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

import * as crypto from 'crypto';
import * as os from 'os';
import * as process from 'process';
import {MeterProvider, MetricReader} from '@opentelemetry/sdk-metrics';
import {Counter, Histogram} from '@opentelemetry/api';
import {
  detectResources,
  resourceFromAttributes,
} from '@opentelemetry/resources';
import {gcpDetector} from '@opentelemetry/resource-detector-gcp';
import * as Constants from './constants';
import {MetricsTracer} from './metrics-tracer';
const version = require('../../../package.json').version;

/**
 * Factory class for creating and managing MetricsTracer instances and OTEL metric instruments.
 *
 * The MetricsTracerFactory is responsible for:
 * - Creating and managing per-client instances for metrics collection.
 * - Initializing and providing OTEL MeterProvider.
 * - Generating and storing client-specific metadata (UID, hash, name, location, projectId).
 * - Creating and tracking MetricsTracer instances for individual gRPC Spanner operations.
 * - Providing utility methods for extracting resource attributes and managing tracers.
 *
 * Each `Spanner` client owns its own `MetricsTracerFactory` instance so that
 * projects, credentials, and metric lifecycles remain isolated within a
 * process. Metrics collection can be enabled or disabled globally via the
 * static `enabled` property, that is set from the SpannerClient.
 */
export class MetricsTracerFactory {
  private static _activeInstances: Set<MetricsTracerFactory> = new Set();
  private static _sharedLocation: string | null = null;
  private static _sharedLocationPromise: Promise<string> | null = null;
  private static _locationErrorLogged = false;
  private _meterProvider: MeterProvider | null = null;
  private _instrumentAttemptCounter!: Counter;
  private _instrumentAttemptLatency!: Histogram;
  private _instrumentOperationCounter!: Counter;
  private _instrumentOperationLatency!: Histogram;
  private _instrumentGfeConnectivityErrorCount!: Counter;
  private _instrumentGfeLatency!: Histogram;
  private _instrumentAfeConnectivityErrorCount!: Counter;
  private _instrumentAfeLatency!: Histogram;
  private _clientHash: string;
  private _clientName: string;
  private _clientUid: string;
  private _location = 'global';
  private _locationPromise: Promise<string> | null = null;
  private _metricReaders: MetricReader[] = [];
  private _projectId: string;
  private _attributesCache: Map<string, Map<string, Record<string, string>>> =
    new Map();
  public static enabled = true;

  /**
   * Private constructor; use {@link MetricsTracerFactory.create} to create a
   * client-scoped factory instance.
   * Initializes client metadata and detects client location if metrics are enabled.
   * Location will default to global if host machine is not a GCE or GKE instance.
   * @param projectId The GCP project ID used by the Spanner Client.
   */
  private constructor(projectId: string) {
    this._projectId = projectId;
    this._clientUid = MetricsTracerFactory._generateClientUId();
    this._clientName = `${Constants.SPANNER_METER_NAME}/${version}`;

    // Only perform async call to retrieve location if metrics are enabled.
    // Host location is identical across all clients in the same process, so
    // share the metadata lookup once and cache the resolved value.
    if (MetricsTracerFactory.enabled) {
      if (MetricsTracerFactory._sharedLocation !== null) {
        this._location = MetricsTracerFactory._sharedLocation;
      } else {
        if (!MetricsTracerFactory._sharedLocationPromise) {
          MetricsTracerFactory._sharedLocationPromise =
            MetricsTracerFactory._detectClientLocation();
        }
        const locationPromise = MetricsTracerFactory._sharedLocationPromise;
        this._locationPromise = locationPromise
          .then(location => {
            const resolved = location.length > 0 ? location : 'global';
            if (
              MetricsTracerFactory._sharedLocationPromise === locationPromise
            ) {
              MetricsTracerFactory._sharedLocation = resolved;
            }
            this._location = resolved;
            return this._location;
          })
          .catch(error => {
            if (
              MetricsTracerFactory._sharedLocationPromise === locationPromise
            ) {
              MetricsTracerFactory._sharedLocation = 'global';
              if (!MetricsTracerFactory._locationErrorLogged) {
                MetricsTracerFactory._locationErrorLogged = true;
                console.warn('Unable to detect location.', error);
              }
            }
            return this._location;
          })
          .finally(() => {
            this._locationPromise = null;
          });
      }
    }

    this._clientHash = MetricsTracerFactory._generateClientHash(
      this._clientUid,
    );
  }

  /**
   * Creates a new client-scoped MetricsTracerFactory instance and registers it
   * for process-exit cleanup. Returns null if metrics are disabled.
   *
   * @param projectId Optional GCP project ID for factory instantiation.
   * @returns A new MetricsTracerFactory instance or null if disabled.
   */
  public static create(projectId = ''): MetricsTracerFactory | null {
    if (!MetricsTracerFactory.enabled) {
      return null;
    }

    const instance = new MetricsTracerFactory(projectId);
    MetricsTracerFactory._activeInstances.add(instance);
    return instance;
  }

  /**
   * Returns the MeterProvider, creating it and metric instruments if not already initialized.
   * Client-wide attributes that are known at this time are cached to be provided to all MetricsTracers.
   *
   * If called again with readers when the existing MeterProvider has none, the provider is
   * recreated with those readers. If readers are already attached, additional readers are ignored.
   *
   * @param readers Optional array of MetricReader instances to attach to the MeterProvider.
   * @returns The OTEL MeterProvider instance.
   */
  public getMeterProvider(readers: MetricReader[] = []): MeterProvider {
    if (this._meterProvider !== null && readers.length > 0) {
      if (this._metricReaders.length === 0) {
        const staleMeterProvider = this._meterProvider;
        this._meterProvider = null;
        staleMeterProvider.shutdown().catch(error => {
          console.warn(
            'Unable to shut down the previous MeterProvider.',
            error,
          );
        });
      } else {
        console.warn(
          'MeterProvider is already initialized with metric readers. The ' +
            'additional readers passed to getMeterProvider() are ignored.',
        );
      }
    }

    if (this._meterProvider === null) {
      const resource = resourceFromAttributes({
        [Constants.MONITORED_RES_LABEL_KEY_PROJECT]: this._projectId,
        [Constants.MONITORED_RES_LABEL_KEY_CLIENT_HASH]: this._clientHash,
        [Constants.MONITORED_RES_LABEL_KEY_LOCATION]:
          this._locationPromise ?? this._location,
        [Constants.MONITORED_RES_LABEL_KEY_INSTANCE]: 'unknown',
        [Constants.MONITORED_RES_LABEL_KEY_INSTANCE_CONFIG]: 'unknown',
      });
      void resource.waitForAsyncAttributes?.();
      this._meterProvider = new MeterProvider({
        resource: resource,
        readers: readers,
        views: Constants.METRIC_VIEWS,
      });
      this._metricReaders = readers;
      this._createMetricInstruments();
    }
    return this._meterProvider;
  }

  /**
   * Shuts down all active MetricsTracerFactory instances concurrently and
   * resets the cached process-level location lookup. Each factory is removed
   * from active tracking only when its shutdown succeeds, so any factory whose
   * shutdown throws remains tracked while all other factories still shut down.
   *
   * @internal
   */
  public static async resetInstance() {
    const instances = Array.from(MetricsTracerFactory._activeInstances);
    try {
      const results = await Promise.allSettled(
        instances.map(instance => instance.shutdown()),
      );
      const firstRejected = results.find(
        (result): result is PromiseRejectedResult =>
          result.status === 'rejected',
      );
      if (firstRejected) {
        throw firstRejected.reason;
      }
    } finally {
      MetricsTracerFactory._sharedLocation = null;
      MetricsTracerFactory._sharedLocationPromise = null;
      MetricsTracerFactory._locationErrorLogged = false;
    }
  }

  /**
   * Shuts down this client-scoped factory's MeterProvider and unregisters it
   * from active process-exit tracking once shutdown completes.
   */
  public async shutdown(): Promise<void> {
    await this.resetMeterProvider();
    MetricsTracerFactory._activeInstances.delete(this);
  }

  /**
   * Resets the MeterProvider.
   */
  public async resetMeterProvider() {
    if (this._meterProvider !== null) {
      await this._meterProvider.shutdown();
    }
    this._meterProvider = null;
    this._metricReaders = [];
    this._attributesCache = new Map();
  }

  /**
   * Returns the attempt latency histogram instrument.
   */
  get instrumentAttemptLatency(): Histogram {
    return this._instrumentAttemptLatency;
  }

  /**
   * Returns the attempt counter instrument.
   */
  get instrumentAttemptCounter(): Counter {
    return this._instrumentAttemptCounter;
  }

  /**
   * Returns the operation latency histogram instrument.
   */
  get instrumentOperationLatency(): Histogram {
    return this._instrumentOperationLatency;
  }

  /**
   * Returns the operation counter instrument.
   */
  get instrumentOperationCounter(): Counter {
    return this._instrumentOperationCounter;
  }

  /**
   * Returns the GFE connectivity error count counter instrument.
   */
  get instrumentGfeConnectivityErrorCount(): Counter {
    return this._instrumentGfeConnectivityErrorCount;
  }

  /**
   * Returns the GFE latency histogram instrument.
   */
  get instrumentGfeLatency(): Histogram {
    return this._instrumentGfeLatency;
  }

  /**
   * Returns the Client UID.
   */
  get clientUid(): string {
    return this._clientUid;
  }

  /**
   * Returns the Client Name.
   */
  get clientName(): string {
    return this._clientName;
  }

  /**
   * Returns the detected client location.
   */
  get location(): string {
    return this._location;
  }

  /**
   * Returns the GCP project ID associated with this factory.
   *
   * @internal
   */
  get projectId(): string {
    return this._projectId;
  }

  /**
   * Returns true if the MeterProvider is initialized with at least one MetricReader.
   *
   * @internal
   */
  public hasMetricReaders(): boolean {
    return this._metricReaders.length > 0;
  }

  /**
   * Creates a new MetricsTracer for a given resource name and method, and stores it for later retrieval.
   * Returns null if metrics are disabled.
   * @param formattedName The formatted resource name (e.g., full database path).
   * @param method The gRPC method name.
   * @returns A new MetricsTracer instance or null if metrics are disabled.
   */
  public createMetricsTracer(
    method: string,
    formattedName: string,
    requestId?: string,
  ): MetricsTracer | null {
    if (!MetricsTracerFactory.enabled) {
      return null;
    }

    const {instance, database} = this.getInstanceAttributes(formattedName);
    const cacheKey = `${instance}/${database}/${method}`;
    let attributesCache = this._attributesCache.get(cacheKey);
    if (!attributesCache) {
      attributesCache = new Map<string, Record<string, string>>();
      this._attributesCache.set(cacheKey, attributesCache);
    }
    return new MetricsTracer(
      this._instrumentAttemptCounter,
      this._instrumentAttemptLatency,
      this._instrumentOperationCounter,
      this._instrumentOperationLatency,
      this._instrumentGfeConnectivityErrorCount,
      this._instrumentGfeLatency,
      this._instrumentAfeConnectivityErrorCount,
      this._instrumentAfeLatency,
      MetricsTracerFactory.enabled,
      database,
      instance,
      this._projectId,
      method,
      requestId,
      attributesCache,
    );
  }

  /**
   * Takes a formatted name and parses the project, instance, and database.
   * @param formattedName The formatted resource name (e.g., full database path).
   * @returns An object containing project, instance, and database strings.
   */
  public getInstanceAttributes(formattedName: string): {
    project: string;
    instance: string;
    database: string;
  } {
    if (typeof formattedName !== 'string' || formattedName === '') {
      return {
        project: Constants.UNKNOWN_ATTRIBUTE,
        instance: Constants.UNKNOWN_ATTRIBUTE,
        database: Constants.UNKNOWN_ATTRIBUTE,
      };
    }
    const parts = formattedName.split('/');
    const startIndex = parts[0] === '' ? 1 : 0;
    if (
      parts.length < startIndex + 4 ||
      parts[startIndex] !== 'projects' ||
      parts[startIndex + 2] !== 'instances' ||
      !parts[startIndex + 1] ||
      !parts[startIndex + 3]
    ) {
      return {
        project: Constants.UNKNOWN_ATTRIBUTE,
        instance: Constants.UNKNOWN_ATTRIBUTE,
        database: Constants.UNKNOWN_ATTRIBUTE,
      };
    }
    const project = parts[startIndex + 1];
    const instance = parts[startIndex + 3];
    let database = Constants.UNKNOWN_ATTRIBUTE;
    if (
      parts.length >= startIndex + 6 &&
      parts[startIndex + 4] === 'databases' &&
      parts[startIndex + 5]
    ) {
      database = parts[startIndex + 5];
    }
    return {project: project, instance: instance, database: database};
  }

  /**
   * Retrieves the current MetricsTracer for a given request id.
   * @deprecated MetricsTracer is carried directly on the call context.
   * @param requestId The request id of the gRPC call set under 'x-goog-spanner-request-id'.
   * @returns null.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public getCurrentTracer(requestId: string): MetricsTracer | null {
    return null;
  }

  /**
   * Removes the MetricsTracer associated with the given request id.
   * @deprecated MetricsTracer is carried directly on the call context.
   * @param requestId The request id of the gRPC call set under 'x-goog-spanner-request-id'.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public clearCurrentTracer(requestId: string): void {}

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private _extractOperationRequest(requestId: string): string {
    if (!requestId || typeof requestId !== 'string') {
      return '';
    }

    let dotCount = 0;
    let fifthDotIndex = -1;
    for (let index = 0; index < requestId.length; index++) {
      if (requestId.charCodeAt(index) === 46 /* '.' */) {
        dotCount++;
        if (dotCount === 5) {
          fifthDotIndex = index;
        }
      }
    }

    if (dotCount !== 5 || fifthDotIndex === requestId.length - 1) {
      return '';
    }

    for (let index = fifthDotIndex + 1; index < requestId.length; index++) {
      const code = requestId.charCodeAt(index);
      if (code < 48 || code > 57) {
        return '';
      }
    }

    return requestId.slice(0, fifthDotIndex);
  }

  /**
   * Creates and initializes all metric instruments (counters and histograms) for the MeterProvider.
   * Instruments are only created if metrics are enabled.
   */
  private _createMetricInstruments() {
    if (!MetricsTracerFactory.enabled) {
      return;
    }

    const meter = this.getMeterProvider().getMeter(
      Constants.SPANNER_METER_NAME,
      version,
    );

    this._instrumentAttemptLatency = meter.createHistogram(
      Constants.METRIC_NAME_ATTEMPT_LATENCIES,
      {unit: 'ms', description: 'Time an individual attempt took.'},
    );

    this._instrumentAttemptCounter = meter.createCounter(
      Constants.METRIC_NAME_ATTEMPT_COUNT,
      {unit: '1', description: 'Number of attempts.'},
    );

    this._instrumentOperationLatency = meter.createHistogram(
      Constants.METRIC_NAME_OPERATION_LATENCIES,
      {
        unit: 'ms',
        description:
          'Total time until final operation success or failure, including retries and backoff.',
      },
    );

    this._instrumentOperationCounter = meter.createCounter(
      Constants.METRIC_NAME_OPERATION_COUNT,
      {unit: '1', description: 'Number of operations.'},
    );

    this._instrumentGfeLatency = meter.createHistogram(
      Constants.METRIC_NAME_GFE_LATENCIES,
      {
        unit: 'ms',
        description:
          "Latency between Google's network receiving an RPC and reading back the first byte of the response",
      },
    );

    this._instrumentGfeConnectivityErrorCount = meter.createCounter(
      Constants.METRIC_NAME_GFE_CONNECTIVITY_ERROR_COUNT,
      {
        unit: '1',
        description:
          'Number of requests that failed to reach the Google network.',
      },
    );

    this._instrumentAfeLatency = meter.createHistogram(
      Constants.METRIC_NAME_AFE_LATENCIES,
      {
        unit: 'ms',
        description:
          'Latency between Spanner API Frontend receiving an RPC and starting to write back the response',
      },
    );

    this._instrumentAfeConnectivityErrorCount = meter.createCounter(
      Constants.METRIC_NAME_AFE_CONNECTIVITY_ERROR_COUNT,
      {
        unit: '1',
        description:
          'Number of requests that failed to reach the Spanner API Frontend.',
      },
    );
  }

  /**
   * Generates a unique identifier for the client_uid metric field. The identifier is composed of a
   * UUID, the process ID (PID), and the hostname.
   * @returns A unique string identifier for the client.
   */
  private static _generateClientUId(): string {
    const identifier = crypto.randomUUID();
    const pid = process.pid.toString();
    let hostname = 'localhost';

    try {
      hostname = os.hostname();
    } catch (err) {
      console.warn('Unable to get the hostname.', err);
    }

    return `${identifier}@${pid}@${hostname}`;
  }

  /**
   * Generates a 6-digit zero-padded lowercase hexadecimal hash using the 10 most significant bits
   * of a 64-bit hash value.
   *
   * The primary purpose of this function is to generate a hash value for the `client_hash`
   * resource label using `client_uid` metric field. The range of values is chosen to be small
   * enough to keep the cardinality of the Resource targets under control. Note: If at later time
   * the range needs to be increased, it can be done by increasing the value of `kPrefixLength` to
   * up to 24 bits without changing the format of the returned value.
   * @param clientUid The client UID string to hash.
   * @returns A 6-digit hexadecimal hash string.
   */
  private static _generateClientHash(clientUid: string): string {
    if (clientUid === null || clientUid === undefined) {
      return '000000';
    }

    const hash = crypto.createHash('sha256');
    hash.update(clientUid);
    const digest = hash.digest('hex');
    const hashPart = digest.substring(0, 16);
    const longHash = BigInt('0x' + hashPart);
    const kPrefixLength = 10;
    const shiftedValue = longHash >> BigInt(64 - kPrefixLength);
    return shiftedValue.toString(16).padStart(6, '0');
  }

  /**
   * Gets the location (region or zone) of the client, or defaults to "global".
   * Uses the GCP resource detector to detect the location from the environment.
   * Checks `cloud.region` first and falls back to `cloud.availability_zone`
   * for zonal GKE clusters where `cloud.region` is not set.
   * @returns The detected location string, or "global" if not found.
   */
  private static async _detectClientLocation(): Promise<string> {
    const defaultRegion = 'global';
    try {
      const resource = await detectResources({
        detectors: [gcpDetector],
      });

      await resource?.waitForAsyncAttributes?.();

      const location =
        resource.attributes[Constants.ATTR_CLOUD_REGION] ??
        resource.attributes[Constants.ATTR_CLOUD_AVAILABILITY_ZONE];
      if (typeof location === 'string' && location) {
        return location;
      }
    } catch (err) {
      console.warn('Unable to detect location.', err);
    }
    return defaultRegion;
  }
}
