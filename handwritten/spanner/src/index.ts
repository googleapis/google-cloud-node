/*!
 * Copyright 2016 Google Inc. All Rights Reserved.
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

/* eslint-disable import/namespace, promise/catch-or-return, promise/always-return */

import {GrpcService, GrpcServiceConfig} from './common-grpc/service';
import {PreciseDate} from '@google-cloud/precise-date';
import {
  hasProjectIdToken,
  replaceProjectIdToken,
  resolveProjectIdIfKnown,
} from './helper';
import {promisifyAll} from '@google-cloud/promisify';
import * as extend from 'extend';
import {GoogleAuth, GoogleAuthOptions} from 'google-auth-library';
import * as path from 'path';
import {common as p} from 'protobufjs';
import * as streamEvents from 'stream-events';
import {EventEmitter} from 'events';
import * as through from 'through2';
import {
  codec,
  Float32,
  Float,
  Int,
  Numeric,
  PGNumeric,
  PGJsonb,
  SpannerDate,
  Interval,
  Struct,
  ProtoMessage,
  ProtoEnum,
  IProtoMessageParams,
  IProtoEnumParams,
} from './codec';
import {context, propagation, ROOT_CONTEXT} from '@opentelemetry/api';
import {Backup} from './backup';
import {Database} from './database';
import {
  Instance,
  CreateInstanceCallback,
  CreateInstanceResponse,
} from './instance';
import {
  InstanceConfig,
  CreateInstanceConfigCallback,
  CreateInstanceConfigResponse,
} from './instance-config';
import {
  grpc,
  GrpcClientOptions,
  CallOptions,
  GoogleError,
  ClientOptions,
} from 'google-gax';
import {protos} from '@google-cloud/spanner-api';
import google = protos.google;
import instanceAdmin = protos.google;
import IsolationLevel = google.spanner.v1.TransactionOptions.IsolationLevel;
import ReadLockMode = google.spanner.v1.TransactionOptions.ReadWrite.ReadLockMode;
import {
  PagedOptions,
  PagedResponse,
  PagedCallback,
  PagedOptionsWithFilter,
  CLOUD_RESOURCE_HEADER,
  NormalCallback,
  getCommonHeaders,
  isAFEServerTimingEnabled,
  resetAFEServerTimingForTest,
} from './common';
import {Session} from './session';
import {SessionPool} from './session-pool';
import {Table} from './table';
import {
  MutationGroup,
  MutationSet,
  PartitionedDml,
  Snapshot,
  Transaction,
} from './transaction';
import grpcGcpModule = require('grpc-gcp');
const grpcGcp = grpcGcpModule(grpc);
import * as v1 from './v1';
import {
  ObservabilityOptions,
  ensureInitialContextManagerSet,
  isTracingEnabled,
} from './instrument';
import {
  attributeXGoogSpannerRequestIdToActiveSpan,
  injectRequestIDIntoError,
  nextSpannerClientId,
} from './request_id_header';
import {PeriodicExportingMetricReader} from '@opentelemetry/sdk-metrics';
import {MetricInterceptor} from './metrics/interceptor';
import {
  CloudMonitoringMetricsExporter,
  ResolvedExporterConfig,
  normalizeUniverseDomain,
  resolveExporterConfig,
} from './metrics/spanner-metrics-exporter';
import {ExporterOptions} from './metrics/external-types';
import {MetricsTracerFactory} from './metrics/metrics-tracer-factory';
import {MetricsTracer} from './metrics/metrics-tracer';
import {RequestStreamCoordinator} from './request-stream-coordinator';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const gcpApiConfig = require('./spanner_grpc_config.json');

export type IOperation = instanceAdmin.longrunning.IOperation;

export type GetInstancesOptions = PagedOptionsWithFilter;

export type GetInstancesResponse = PagedResponse<
  Instance,
  instanceAdmin.spanner.admin.instance.v1.IListInstancesResponse
>;
export type GetInstancesCallback = PagedCallback<
  Instance,
  instanceAdmin.spanner.admin.instance.v1.IListInstancesResponse
>;

export type GetInstanceConfigsOptions = PagedOptions;
export type GetInstanceConfigsResponse = PagedResponse<
  instanceAdmin.spanner.admin.instance.v1.IInstanceConfig,
  instanceAdmin.spanner.admin.instance.v1.IListInstanceConfigsResponse
>;
export type GetInstanceConfigsCallback = PagedCallback<
  instanceAdmin.spanner.admin.instance.v1.IInstanceConfig,
  instanceAdmin.spanner.admin.instance.v1.IListInstanceConfigsResponse
>;

export interface GetInstanceConfigOptions {
  gaxOptions?: CallOptions;
}
export type GetInstanceConfigResponse = [IInstanceConfig];
export type GetInstanceConfigCallback = NormalCallback<IInstanceConfig>;

export type GetInstanceConfigOperationsOptions = PagedOptionsWithFilter;
export type GetInstanceConfigOperationsResponse = PagedResponse<
  IOperation,
  instanceAdmin.spanner.admin.instance.v1.IListInstanceConfigOperationsResponse
>;
export type GetInstanceConfigOperationsCallback = PagedCallback<
  IOperation,
  instanceAdmin.spanner.admin.instance.v1.IListInstanceConfigOperationsResponse
>;

/**
 * Session pool configuration options.
 * @property {boolean} [routeToLeaderEnabled=True] If set to false leader aware routing will be disabled.
 * Disabling leader aware routing would route all requests in RW/PDML transactions to any region.
 * @property {google.spanner.v1.IDirectedReadOptions} [directedReadOptions] Sets the DirectedReadOptions for all ReadRequests and ExecuteSqlRequests for the Client.
 * Indicates which replicas or regions should be used for non-transactional reads or queries.
 * DirectedReadOptions won't be set for readWrite transactions"
 * @property {ObservabilityOptions} [observabilityOptions] Sets the observability options to be used for OpenTelemetry tracing
 * @property {boolean} [disableBuiltInMetrics=True] If set to true, built-in metrics will be disabled.
 * @property {number} ['grpc.enable_channelz'=0] Whether to enable gRPC Channelz service tracking.
 * Defaults to 0 (disabled) to eliminate per-RPC tracking and allocation overhead. Set to 1 to enable.
 */
export interface SpannerOptions extends GrpcClientOptions {
  apiEndpoint?: string;
  servicePath?: string;
  port?: number;
  sslCreds?: grpc.ChannelCredentials;
  routeToLeaderEnabled?: boolean;
  directedReadOptions?: google.spanner.v1.IDirectedReadOptions | null;
  defaultTransactionOptions?: Pick<
    RunTransactionOptions,
    'isolationLevel' | 'readLockMode'
  >;
  observabilityOptions?: ObservabilityOptions;
  disableBuiltInMetrics?: boolean;
  interceptors?: any[];
  sessionLabels?: {[key: string]: string};
  /**
   * The Trusted Cloud Domain (TPC) DNS of the service used to make requests.
   * Defaults to `googleapis.com`.
   * We support both camelCase and snake_case for the universe domain.
   * Customer may set any of these as both the options are same,
   * they both points to universe endpoint.
   * There is no preference for any of these option; however exception will be
   * thrown if both are set to different values.
   */
  universe_domain?: string;
  universeDomain?: string;
  /**
   * Whether to enable gRPC Channelz service tracking.
   * Defaults to `0` (disabled) to eliminate per-RPC allocation and tracking overhead.
   * Set to `1` if live connection introspection via gRPC Channelz (e.g. grpcdebug) is required.
   */
  'grpc.enable_channelz'?: number;
}
export interface RequestConfig {
  client: string;
  method: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  reqOpts: any;
  gaxOpts?: CallOptions;
  headers: {[k: string]: string};
  metricsTracer?: MetricsTracer;
}
export interface CreateInstanceRequest {
  config?: string;
  nodes?: number;
  processingUnits?: number;
  displayName?: string;
  labels?: {[k: string]: string} | null;
  gaxOptions?: CallOptions;
}
export interface CreateInstanceConfigRequest {
  displayName?: string;
  replicas?: google.spanner.admin.instance.v1.IReplicaInfo[];
  baseConfig?: string;
  labels?: {[k: string]: string} | null;
  etag?: string;
  validateOnly?: boolean;
  gaxOptions?: CallOptions;
}

/**
 * Translates enum values to string keys.
 *
 * @param E enum type.
 */
export type EnumKey<E extends {[index: string]: unknown}> = keyof E;

/**
 * Translates an enum property of an object from enum value to enum key, leaving
 * all other properties as-is.
 *
 * @param T type containing properties to translate.
 * @param U name of the enum property.
 * @param E enum type to translate.
 */
export type TranslateEnumKeys<
  T,
  U extends keyof T,
  E extends {[index: string]: unknown},
> = {
  [P in keyof T]: P extends U ? EnumKey<E> | null | undefined : T[P];
};

const METRICS_SCOPES = ['https://www.googleapis.com/auth/monitoring.write'];

interface JwtLikeClient {
  scopes?: string | string[];
  createScoped(scopes?: string | string[]): GoogleAuthOptions['authClient'];
}

/**
 * Checks whether `client` is a `JWT`-compatible auth client supporting
 * `createScoped()`.
 *
 * @param client Candidate auth client.
 * @returns `true` if `client` supports `createScoped()`.
 */
function isJwtLike(client: unknown): client is JwtLikeClient {
  return (
    typeof client === 'object' &&
    client !== null &&
    typeof (client as JwtLikeClient).createScoped === 'function'
  );
}

/**
 * Returns a fresh copy of a `JWT` auth client so the caller's instance is not
 * mutated. Already-scoped `JWT`s are re-scoped to `scopes` (for metrics),
 * while unscoped `JWT`s keep their existing scopes so they stay in self-signed
 * JWT mode (`jwtclient.js`). Non-JWT clients are returned as-is.
 *
 * @param client Auth client to clone if it is a `JWT`.
 * @param scopes OAuth scopes to apply when `client` already has user scopes.
 * @returns Cloned `JWT` client, or the original client if not a `JWT`.
 */
function cloneAuthClient(
  client: GoogleAuthOptions['authClient'],
  scopes: string[],
): GoogleAuthOptions['authClient'] {
  if (!isJwtLike(client)) {
    return client;
  }
  // Matches private JWT.hasUserScopes(); unscoped JWTs must stay self-signed
  // (jwtclient.js:73) rather than switching to OAuth2 token exchange.
  return client.createScoped(client.scopes?.length ? scopes : client.scopes);
}

/**
 * Checks whether `value` is a `GoogleAuth` instance (or a structurally
 * compatible `GoogleAuth` from another install or realm).
 *
 * @param value Candidate auth object.
 * @returns `true` if `value` is `GoogleAuth`-compatible.
 */
function isGoogleAuthLike(value: unknown): value is GoogleAuth {
  if (value instanceof GoogleAuth) {
    return true;
  }
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as {getClient?: unknown}).getClient === 'function' &&
    typeof (value as {getProjectId?: unknown}).getProjectId === 'function'
  );
}

/**
 * Checks whether `client` is a default GCE/Cloud Run `Compute` metadata client
 * (`serviceAccountEmail === 'default'`).
 *
 * @param client Candidate auth client.
 * @returns `true` if `client` is a default `Compute` client.
 */
function isDefaultCompute(client: unknown): boolean {
  return (
    typeof client === 'object' &&
    client !== null &&
    (client as {serviceAccountEmail?: unknown}).serviceAccountEmail ===
      'default'
  );
}

/**
 * Creates a fresh `GoogleAuth` instance with the given `scopes` using the
 * credential source and `clientOptions` from `auth`, without sharing or
 * mutating `auth`.
 *
 * @param auth Caller-provided `GoogleAuth` instance.
 * @param scopes OAuth scopes for the cloned `GoogleAuth`.
 * @returns A new `GoogleAuth` instance.
 */
function cloneGoogleAuth(auth: GoogleAuth, scopes: string[]): GoogleAuth {
  const {keyFilename, clientOptions} = auth as unknown as Pick<
    GoogleAuthOptions,
    'keyFilename' | 'clientOptions'
  >;
  const authOpts: GoogleAuthOptions = {scopes};
  if (clientOptions && Object.keys(clientOptions).length > 0) {
    const copiedClientOptions = {...clientOptions} as Record<string, unknown>;
    delete copiedClientOptions.scopes;
    if (Object.keys(copiedClientOptions).length > 0) {
      authOpts.clientOptions = copiedClientOptions;
    }
  }
  if (auth.jsonContent) {
    authOpts.credentials = auth.jsonContent;
  } else if (keyFilename) {
    authOpts.keyFilename = keyFilename;
  } else if (
    auth.cachedCredential &&
    !isDefaultCompute(auth.cachedCredential)
  ) {
    authOpts.authClient = cloneAuthClient(auth.cachedCredential, scopes);
  }
  return new GoogleAuth(authOpts);
}

/**
 * Returns a shallow copy of `options` without `universeDomain` or
 * `universe_domain` so constructing `GoogleAuth` preserves the credential's
 * own universe domain for client-vs-credential mismatch validation.
 *
 * @param options Spanner client options.
 * @returns Shallow copy safe to pass to `new GoogleAuth(...)`.
 */
function toGoogleAuthOptions(options: SpannerOptions): GoogleAuthOptions {
  const authOptions = {...options};
  delete authOptions.universeDomain;
  delete authOptions.universe_domain;
  return authOptions;
}

/**
 * Returns `true` when `value` is neither `undefined` nor `null`.
 *
 * @param value Candidate value to check.
 */
function isSet<T>(value: T | null | undefined): value is T {
  return value !== undefined && value !== null;
}

/**
 * Retrieves the universe domain.
 *
 * This function checks for a universe domain in the following order:
 * 1. The `universeDomain` property within the provided spanner options.
 * 2. The `universe_domain` property within the provided spanner options.
 * 3. The `GOOGLE_CLOUD_UNIVERSE_DOMAIN` environment variable.
 * 4. If none of the above properties will be set, it will fallback to `googleapis.com`.
 *
 * If the `universe_domain` option or the `GOOGLE_CLOUD_UNIVERSE_DOMAIN` env
 * variable is used, this function also sets `universeDomain` on the provided
 * `SpannerOptions` so the generated clients target the same service universe.
 * The value is not forwarded to `GoogleAuth` (see `toGoogleAuthOptions`), so
 * the credential's own universe domain is still validated against it.
 *
 * @param {SpannerOptions} options - The Spanner client options.
 * @returns {string} The universe domain.
 */
function getUniverseDomain(options: SpannerOptions): string {
  const snakeCaseUniverseDomain = isSet(options?.universe_domain)
    ? normalizeUniverseDomain(options.universe_domain)
    : undefined;
  const camelCaseUniverseDomain = isSet(options?.universeDomain)
    ? normalizeUniverseDomain(options.universeDomain)
    : undefined;
  if (
    snakeCaseUniverseDomain !== undefined &&
    camelCaseUniverseDomain !== undefined &&
    snakeCaseUniverseDomain !== camelCaseUniverseDomain
  ) {
    throw new Error(
      'Please set either universe_domain or universeDomain, but not both.',
    );
  }
  const rawEnvUniverse =
    typeof process === 'object' && typeof process.env === 'object'
      ? process.env['GOOGLE_CLOUD_UNIVERSE_DOMAIN']
      : undefined;
  const trimmedEnvUniverse =
    typeof rawEnvUniverse === 'string'
      ? rawEnvUniverse.trim() || undefined
      : undefined;
  const explicitOptionUniverse =
    camelCaseUniverseDomain ?? snakeCaseUniverseDomain;
  const universeDomain =
    explicitOptionUniverse ?? trimmedEnvUniverse ?? 'googleapis.com';
  // Sync the trimmed universe domain onto options only when a non-empty value
  // was configured explicitly (via universeDomain, universe_domain, or a
  // non-empty GOOGLE_CLOUD_UNIVERSE_DOMAIN). Leaving options.universeDomain
  // unset for empty/whitespace env values preserves GoogleAuth's credential
  // universe-domain mismatch check (e.g., rejecting TPC credentials against
  // the default googleapis.com endpoint).
  if (
    options &&
    (explicitOptionUniverse !== undefined || trimmedEnvUniverse !== undefined)
  ) {
    options.universeDomain = universeDomain;
  }
  if (options && snakeCaseUniverseDomain !== undefined) {
    options.universe_domain = universeDomain;
  }
  return universeDomain;
}

/**
 * Checks whether an endpoint string matches the default Spanner endpoint for
 * the resolved universe domain (`spanner.<universeDomain>` with optional `:443`).
 *
 * @param endpoint Raw `apiEndpoint` or `servicePath` option value.
 * @param universeDomain Resolved, trimmed universe domain.
 * @returns `true` if `endpoint` points to the default Spanner endpoint.
 */
function isDefaultSpannerEndpoint(
  endpoint: string,
  universeDomain: string,
): boolean {
  const normalized = endpoint.trim().toLowerCase();
  const defaultHost = `spanner.${universeDomain.toLowerCase()}`;
  return normalized === defaultHost || normalized === `${defaultHost}:443`;
}

/**
 * Returns `true` when `options` directs Spanner RPCs to a non-default endpoint
 * or port for the resolved `universeDomain`.
 *
 * @param options Spanner client options.
 * @param universeDomain Resolved, trimmed universe domain.
 * @returns `true` if `apiEndpoint`, `servicePath`, or `port` overrides the default target.
 */
function isCustomSpannerEndpoint(
  options: SpannerOptions,
  universeDomain: string,
): boolean {
  if (
    options.apiEndpoint &&
    !isDefaultSpannerEndpoint(options.apiEndpoint, universeDomain)
  ) {
    return true;
  }
  if (
    options.servicePath &&
    !isDefaultSpannerEndpoint(options.servicePath, universeDomain)
  ) {
    return true;
  }
  return (
    isSet(options.port) &&
    String(options.port).trim() !== '' &&
    Number(options.port) !== 443
  );
}

/**
 * [Cloud Spanner](https://cloud.google.com/spanner) is a highly scalable,
 * transactional, managed, NewSQL database service. Cloud Spanner solves the
 * need for a horizontally-scaling database with consistent global transaction
 * and SQL semantics. With Cloud Spanner you don't need to choose between
 * consistency and horizontal scaling — you get both.
 *
 * @class
 *
 * @see [Cloud Spanner Documentation](https://cloud.google.com/spanner/docs)
 * @see [Cloud Spanner Concepts](https://cloud.google.com/spanner/docs/concepts)
 *
 * @example Install the client library with <a
 * href="https://www.npmjs.com/">npm</a>:
 * ```
 * npm install --save @google-cloud/spanner
 * ```
 *
 * @example Create a client that uses <a
 * href="https://cloud.google.com/docs/authentication/production#providing_credentials_to_your_application">Application
 * Default Credentials (ADC)</a>:
 * ```
 * const client = new Spanner();
 * ```
 *
 * @example Create a client with <a
 * href="https://cloud.google.com/docs/authentication/production#obtaining_and_providing_service_account_credentials_manually">explicit
 * credentials</a>:
 * ```
 * const client = new Spanner({ projectId:
 * 'your-project-id', keyFilename: '/path/to/keyfile.json'
 * });
 * ```
 *
 * @example <caption>include:samples/quickstart.js</caption>
 * region_tag:spanner_quickstart
 * Full quickstart example:
 *
 * @param {ClientConfig} [options] Configuration options.
 */
class Spanner extends GrpcService {
  options: GoogleAuthOptions;
  auth: GoogleAuth;
  clients_: Map<string, {}>;
  instances_: Map<string, Instance>;
  instanceConfigs_: Map<string, InstanceConfig>;
  projectIdReplaced_: boolean;
  projectId_?: string;
  projectFormattedName_: string;
  commonHeaders_: {[k: string]: string};
  routeToLeaderEnabled = true;
  directedReadOptions: google.spanner.v1.IDirectedReadOptions | null;
  defaultTransactionOptions: RunTransactionOptions;
  _observabilityOptions: ObservabilityOptions | undefined;
  sessionLabels: {[key: string]: string} | null;
  private _universeDomain: string;
  private _metricsUniverseDomain?: string;
  private _monitoringTargetKey?: string;
  private _isInSecureCredentials: boolean;
  private _metricsEnabled = false;
  readonly _nthClientId: number;
  private _pendingProjectIdCallbacks?: Array<
    (error: Error | null, projectId?: string) => void
  >;

  /**
   * Placeholder used to auto populate a column with the commit timestamp.
   * This can only be used for timestamp columns that have set the option
   * "(allow_commit_timestamp=true)" in the schema.
   *
   * @type {string}
   */
  static COMMIT_TIMESTAMP = 'spanner.commit_timestamp()';
  static POSTGRESQL =
    google.spanner.admin.database.v1.DatabaseDialect.POSTGRESQL;
  static GOOGLE_STANDARD_SQL =
    google.spanner.admin.database.v1.DatabaseDialect.GOOGLE_STANDARD_SQL;

  /**
   * Returns whether AFE (Application Frontend Extension) server timing is enabled.
   *
   * This method checks the value of the environment variable
   * `SPANNER_DISABLE_AFE_SERVER_TIMING`. If the variable is explicitly set to
   * the string `'true'` (case-insensitive), then AFE server timing is
   * considered disabled, and this method returns `false`. For all other
   * values (including if the variable is unset), the method returns `true`.
   *
   * @returns {boolean} `true` if AFE server timing is enabled; otherwise, `false`.
   */
  public static isAFEServerTimingEnabled = isAFEServerTimingEnabled;

  /** Resets the cached value (use in tests if env changes). */
  public static _resetAFEServerTimingForTest(): void {
    resetAFEServerTimingForTest();
  }

  /**
   * Gets the configured Spanner emulator host from an environment variable.
   */
  static getSpannerEmulatorHost():
    {endpoint: string; port?: number} | undefined {
    const endpointWithPort = process.env.SPANNER_EMULATOR_HOST;
    if (endpointWithPort) {
      if (
        endpointWithPort.startsWith('http:') ||
        endpointWithPort.startsWith('https:')
      ) {
        throw new GoogleError(
          'SPANNER_EMULATOR_HOST must not start with a protocol specification (http/https)',
        );
      }
      const index = endpointWithPort.indexOf(':');
      if (index > -1) {
        const portName = endpointWithPort.substring(index + 1);
        const port = +portName;
        if (!port || port < 1 || port > 65535) {
          throw new GoogleError(`Invalid port number: ${portName}`);
        }
        return {
          endpoint: endpointWithPort.substring(0, index),
          port: +endpointWithPort.substring(index + 1),
        };
      }
      return {endpoint: endpointWithPort};
    }
    return undefined;
  }

  constructor(options?: SpannerOptions) {
    const scopes: Array<{}> = [];
    const clientClasses = [
      v1.DatabaseAdminClient,
      v1.InstanceAdminClient,
      v1.SpannerClient,
    ];
    for (const clientClass of clientClasses) {
      for (const scope of clientClass.scopes) {
        if (scopes.indexOf(scope) === -1) {
          scopes.push(scope);
        }
      }
    }

    options = Object.assign(
      {
        libName: 'gccl',
        libVersion: require('../../package.json').version,
        scopes,
        // Add grpc keep alive setting
        'grpc.keepalive_time_ms': 120000,
        // Disable Channelz by default to reduce per-RPC tracking and allocation overhead
        'grpc.enable_channelz': 0,
        // Enable grpc-gcp support
        'grpc.callInvocationTransformer': grpcGcp.gcpCallInvocationTransformer,
        'grpc.channelFactoryOverride': grpcGcp.gcpChannelFactoryOverride,
        'grpc.gcpApiConfig': grpcGcp.createGcpApiConfig(gcpApiConfig),
        grpc,
      },
      options || {},
    ) as {} as SpannerOptions;

    const directedReadOptions = options.directedReadOptions
      ? options.directedReadOptions
      : null;
    delete options.directedReadOptions;

    const defaultTransactionOptions = options.defaultTransactionOptions
      ? options.defaultTransactionOptions
      : {
          isolationLevel: IsolationLevel.ISOLATION_LEVEL_UNSPECIFIED,
          readLockMode: ReadLockMode.READ_LOCK_MODE_UNSPECIFIED,
        };
    delete options.defaultTransactionOptions;

    const emulatorHost = Spanner.getSpannerEmulatorHost();
    if (
      emulatorHost &&
      emulatorHost.endpoint &&
      emulatorHost.endpoint.length > 0
    ) {
      options.servicePath = emulatorHost.endpoint;
      options.port = emulatorHost.port;
      options.sslCreds = grpc.credentials.createInsecure();
    }

    const universeEndpoint = getUniverseDomain(options);
    const spannerUniverseEndpoint = 'spanner.' + universeEndpoint;
    const config = {
      baseUrl:
        options.apiEndpoint || options.servicePath || spannerUniverseEndpoint,
      protosDir: path.resolve(__dirname, '../protos'),
      protoServices: {
        Operations: {
          path: 'google/longrunning/operations.proto',
          service: 'longrunning',
        },
      },
      scopes: ['https://www.googleapis.com/auth/cloud-platform'],
      packageJson: require('../../package.json'),
    } as {} as GrpcServiceConfig;
    super(config, options);

    if (options.routeToLeaderEnabled === false) {
      this.routeToLeaderEnabled = false;
    }

    this._isInSecureCredentials = options.sslCreds?._isSecure() === false;
    this.options = options;
    this.auth = isGoogleAuthLike(options.auth)
      ? options.auth
      : new GoogleAuth(toGoogleAuthOptions(options));
    this.clients_ = new Map();
    this.instances_ = new Map();
    this.instanceConfigs_ = new Map();
    this.projectIdReplaced_ = false;
    this.projectFormattedName_ = 'projects/' + this.projectId;
    this.directedReadOptions = directedReadOptions;
    this.defaultTransactionOptions = defaultTransactionOptions;
    this._observabilityOptions = options.observabilityOptions;
    if (isTracingEnabled(this._observabilityOptions)) {
      ensureInitialContextManagerSet();
    }
    this.sessionLabels = options.sessionLabels || null;
    this.commonHeaders_ = getCommonHeaders(
      this.projectFormattedName_,
      this._observabilityOptions?.enableEndToEndTracing,
    );
    this._nthClientId = nextSpannerClientId();
    this._universeDomain = universeEndpoint;
    this.projectId_ = options.projectId;
    this.configureMetrics_(options.disableBuiltInMetrics);
  }

  get universeDomain() {
    return this._universeDomain;
  }

  /**
   * Gets the InstanceAdminClient object.
   * The returned InstanceAdminClient object is a shared, managed instance and should not be manually closed.
   * @returns {v1.InstanceAdminClient} The InstanceAdminClient object
   * @example
   *  ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const spanner = new Spanner({
   *    projectId: projectId,
   *  });
   * const instanceAdminClient = spanner.getInstanceAdminClient();
   * ```
   */
  getInstanceAdminClient(): v1.InstanceAdminClient {
    const clientName = 'InstanceAdminClient';
    if (!this.clients_.has(clientName)) {
      this.clients_.set(
        clientName,
        new v1.InstanceAdminClient(this.options as ClientOptions),
      );
    }
    return this.clients_.get(clientName)! as v1.InstanceAdminClient;
  }

  /**
   * Gets the DatabaseAdminClient object.
   * The returned DatabaseAdminClient object is a managed, shared instance and should not be manually closed.
   * @returns {v1.DatabaseAdminClient} The DatabaseAdminClient object.
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const spanner = new Spanner({
   *    projectId: projectId,
   * });
   * const databaseAdminClient = spanner.getDatabaseAdminClient();
   * ```
   */
  getDatabaseAdminClient(): v1.DatabaseAdminClient {
    const clientName = 'DatabaseAdminClient';
    if (!this.clients_.has(clientName)) {
      this.clients_.set(
        clientName,
        new v1.DatabaseAdminClient(this.options as ClientOptions),
      );
    }
    return this.clients_.get(clientName)! as v1.DatabaseAdminClient;
  }

  /** Closes this Spanner client and cleans up all resources used by it. */
  close(): Promise<void>;
  close(callback: (err: Error | null) => void): void;
  close(callback?: (err: Error | null) => void): void | Promise<void> {
    const performTeardown = async () => {
      const promises: Promise<void>[] = [];

      this.clients_.forEach(c => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const client = c as any;

        // Promise.resolve().then() safely converts synchronous throws into Promise rejections
        if (client.operationsClient && client.operationsClient.close) {
          promises.push(
            Promise.resolve().then(() => client.operationsClient.close()),
          );
        }
        if (client.close) {
          promises.push(Promise.resolve().then(() => client.close()));
        }
      });

      // Wait for all close attempts to settle.
      // Map success to undefined, and failure to the error.
      const results = await Promise.all(
        promises.map(p =>
          p.then(
            () => undefined,
            err => err || new Error('Unknown error during close'),
          ),
        ),
      );

      // Always execute cleanup
      try {
        await cleanup();
      } catch (err) {
        console.error('Error occured during cleanup: ', err);
      }

      // If any client failed to close, throw the first error we captured
      const firstError = results.find(r => r !== undefined);
      if (firstError) {
        throw firstError;
      }
    };

    const res = performTeardown();
    if (callback) {
      // process.nextTick prevents Unhandled Promise Rejections if callback throws
      res
        .then(() => process.nextTick(() => callback(null)))
        .catch(err => process.nextTick(() => callback(err)));
      return;
    }
    return res;
  }

  /**
   * Config for the new instance.
   *
   * @typedef {object} CreateInstanceRequest
   * @property {string} config The name of the instance's configuration.
   * @property {number} [nodes=1] The number of nodes allocated to this instance.
   *     Defaults to 1.
   * @property {Object.<string, string>} [labels] Labels are a flexible and
   *     lightweight mechanism for organizing cloud resources into groups that
   *     reflect a customer's organizational needs and deployment strategies.
   *     Cloud Labels can be used to filter collections of resources. They can
   *     be used to control how resource metrics are aggregated. And they can
   *     be used as arguments to policy management rules (e.g. route,
   *     firewall, load balancing, etc.).
   * @property {string} [displayName] The descriptive name for this instance
   *     as it appears in UIs. Must be unique per project and between 4 and 30
   *     characters in length.
   *     Defaults to the instance unique identifier '<instance>' of the full
   *     instance name of the form 'projects/<project>/instances/<instance>'.
   */
  /**
   * @typedef {array} CreateInstanceResponse
   * @property {Instance} 0 The new {@link Instance}.
   * @property {google.longrunning.Operation} 1 An operation object that can be used to check
   *     the status of the request.
   * @property {google.longrunning.IOperation} 2 The full API response.
   */
  /**
   * @callback CreateInstanceCallback
   * @param {?Error} err Request error, if any.
   * @param {Instance} instance The new {@link Instance}.
   * @param {google.longrunning.Operation} operation An operation object that can be used to
   *     check the status of the request.
   * @param {google.longrunning.IOperation} apiResponse The full API response.
   */
  /**
   * Create an instance.
   *
   * Wrapper around {@link v1.InstanceAdminClient#createInstance}.
   *
   * @see {@link v1.InstanceAdminClient#createInstance}
   * @see [CreateInstance API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.admin.instance.v1#google.spanner.admin.instance.v1.InstanceAdmin.CreateInstance)
   *
   * @throws {GoogleError} If a name is not provided.
   * @throws {GoogleError} If a configuration object is not provided.
   *
   * @param {string} name The name of the instance to be created.
   * @param {CreateInstanceRequest} config Configuration object.
   * @param {CreateInstanceCallback} [callback] Callback function.
   * @returns {Promise<CreateInstanceResponse>}
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const spanner = new Spanner();
   *
   * const config = {
   *   config: 'regional-us-central1',
   *   nodes: 1
   * };
   *
   * function callback(err, instance, operation, apiResponse) {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   *
   *   operation
   *     .on('error', function(err) {})
   *     .on('complete', function() {
   *       // Instance created successfully.
   *     });
   * }
   *
   * spanner.createInstance('new-instance-name', config, callback);
   *
   * //-
   * // If the callback is omitted, we'll return a Promise.
   * //-
   * spanner.createInstance('new-instance-name', config)
   *   .then(function(data) {
   *     const instance = data[0];
   *     const operation = data[1];
   *     return operation.promise();
   *   })
   *   .then(function() {
   *     // Instance created successfully.
   *   });
   * ```
   */
  createInstance(
    name: string,
    config: CreateInstanceRequest,
  ): Promise<CreateInstanceResponse>;
  createInstance(
    name: string,
    config: CreateInstanceRequest,
    callback: CreateInstanceCallback,
  ): void;
  createInstance(
    name: string,
    config: CreateInstanceRequest,
    callback?: CreateInstanceCallback,
  ): void | Promise<CreateInstanceResponse> {
    if (!name) {
      throw new GoogleError('A name is required to create an instance.');
    }
    if (!config) {
      throw new GoogleError(
        ['A configuration object is required to create an instance.'].join(''),
      );
    }
    const formattedName = Instance.formatName_(this.projectId, name);
    const displayName = config.displayName || formattedName.split('/').pop();
    const reqOpts = {
      parent: this.projectFormattedName_,
      instanceId: formattedName.split('/').pop(),
      instance: Object.assign(
        {
          name: formattedName,
          displayName,
          nodeCount: config.nodes,
          processingUnits: config.processingUnits,
        },
        config,
      ),
    };

    if (reqOpts.instance.nodeCount && reqOpts.instance.processingUnits) {
      throw new GoogleError(
        ['Only one of nodeCount or processingUnits can be specified.'].join(''),
      );
    }
    if (!reqOpts.instance.nodeCount && !reqOpts.instance.processingUnits) {
      // If neither nodes nor processingUnits are specified, default to a
      // nodeCount of 1.
      reqOpts.instance.nodeCount = 1;
    }

    delete reqOpts.instance.nodes;
    delete reqOpts.instance.gaxOptions;

    if (config.config!.indexOf('/') === -1) {
      reqOpts.instance.config = `projects/${this.projectId}/instanceConfigs/${config.config}`;
    }
    this.request(
      {
        client: 'InstanceAdminClient',
        method: 'createInstance',
        reqOpts,
        gaxOpts: config.gaxOptions,
        headers: this.commonHeaders_,
      },
      (err, operation, resp) => {
        if (err) {
          callback!(err, null, null, resp);
          return;
        }
        const instance = this.instance(
          resolveProjectIdIfKnown(formattedName, this.projectId),
        );
        instance._observabilityOptions = this._observabilityOptions;
        callback!(null, instance, operation, resp);
      },
    );
  }

  /**
   * Query object for listing instances.
   *
   * @typedef {object} GetInstancesOptions
   * @property {object} [gaxOptions] Request configuration options,
   *     See {@link https://googleapis.dev/nodejs/google-gax/latest/interfaces/CallOptions.html|CallOptions}
   *     for more details.
   * @property {string} [filter] An expression for filtering the results of the
   *     request. Filter rules are case insensitive. The fields eligible for
   *     filtering are:
   *     - **`name`**
   *     - **`display_name`**
   *     - **`labels.key`** where key is the name of a label
   *
   *     Some examples of using filters are:
   *     - **`name:*`** The instance has a name.
   *     - **`name:Howl`** The instance's name is howl.
   *     - **`labels.env:*`** The instance has the label env.
   *     - **`labels.env:dev`** The instance's label env has the value dev.
   *     - **`name:howl labels.env:dev`** The instance's name is howl and it has
   *       the label env with value dev.
   * @property {number} [pageSize] Maximum number of results per page.
   * @property {string} [pageToken] A previously-returned page token
   *     representing part of the larger set of results to view.
   */
  /**
   * @typedef {array} GetInstancesResponse
   * @property {Instance[]} 0 Array of {@link Instance} instances.
   * @property {object} 1 A query object to receive more results.
   * @property {object} 2 The full API response.
   */
  /**
   * @callback GetInstancesCallback
   * @param {?Error} err Request error, if any.
   * @param {Instance[]} instances Array of {@link Instance} instances.
   * @param {string} nextQuery A query object to receive more results.
   * @param {object} apiResponse The full API response.
   */
  /**
   * Get a list of instances.
   *
   * Wrapper around {@link v1.InstanceAdminClient#listInstances}.
   *
   * @see {@link v1.InstanceAdminClient#listInstances}
   * @see [ListInstances API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.admin.instance.v1#google.spanner.admin.instance.v1.InstanceAdmin.ListInstances)
   *
   * @param {GetInstancesOptions} [options] Query object for listing instances.
   * @param {GetInstancesCallback} [callback] Callback function.
   * @returns {Promise<GetInstancesResponse>}
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const spanner = new Spanner();
   *
   * spanner.getInstances(function(err, instances) {
   *   // `instances` is an array of `Instance` objects.
   * });
   *
   * //-
   * // To control how many API requests are made and page through the results
   * // manually, set `autoPaginate` to `false`.
   * //-
   * function callback(err, instances, nextQuery, apiResponse) {
   *   if (nextQuery) {
   *     // More results exist.
   *     spanner.getInstances(nextQuery, callback);
   *   }
   * }
   *
   * spanner.getInstances({
   *   gaxOptions: {
   *     autoPaginate: false,
   *   }
   * }, callback);
   *
   * //-
   * // If the callback is omitted, we'll return a Promise.
   * //-
   * spanner.getInstances().then(function(data) {
   *   const instances = data[0];
   * });
   * ```
   */
  getInstances(options?: GetInstancesOptions): Promise<GetInstancesResponse>;
  getInstances(callback: GetInstancesCallback): void;
  getInstances(
    query: GetInstancesOptions,
    callback: GetInstancesCallback,
  ): void;
  getInstances(
    optionsOrCallback?: GetInstancesOptions | GetInstancesCallback,
    cb?: GetInstancesCallback,
  ): Promise<GetInstancesResponse> | void {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this;
    const options =
      typeof optionsOrCallback === 'object'
        ? optionsOrCallback
        : ({} as GetInstancesOptions);
    const callback =
      typeof optionsOrCallback === 'function' ? optionsOrCallback : cb!;

    const gaxOpts = extend(true, {}, options.gaxOptions);

    const reqOpts = Object.assign({}, options, {
      parent: 'projects/' + this.projectId,
    });

    delete reqOpts.gaxOptions;

    // Copy over pageSize and pageToken values from gaxOptions.
    // However values set on options take precedence.
    if (gaxOpts) {
      const gax = gaxOpts as GetInstancesOptions;
      if (gax.pageSize !== undefined) {
        reqOpts.pageSize ??= gax.pageSize;
        delete gax.pageSize;
      }
      if (gax.pageToken !== undefined) {
        reqOpts.pageToken ??= gax.pageToken;
        delete gax.pageToken;
      }
    }

    this.request(
      {
        client: 'InstanceAdminClient',
        method: 'listInstances',
        reqOpts,
        gaxOpts,
        headers: this.commonHeaders_,
      },
      (err, instances, nextPageRequest, ...args) => {
        let instanceInstances: Instance[] | null = null;
        if (instances) {
          instanceInstances = instances.map(instance => {
            const instanceInstance = self.instance(instance.name);
            instanceInstance.metadata = instance;
            return instanceInstance;
          });
        }
        const nextQuery = nextPageRequest!
          ? Object.assign({}, options, nextPageRequest!)
          : null;
        callback!(err, instanceInstances, nextQuery, ...args);
      },
    );
  }

  /**
   * Get a list of {@link Instance} objects as a readable object stream.
   *
   * Wrapper around {@link v1.InstanceAdminClient#listInstances}.
   *
   * @see {@link v1.InstanceAdminClient#listInstances}
   * @see [ListInstances API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.admin.instance.v1#google.spanner.admin.instance.v1.InstanceAdmin.ListInstances)
   *
   * @method Spanner#getInstancesStream
   * @param {GetInstancesOptions} [options] Query object for listing instances.
   * @returns {ReadableStream} A readable stream that emits {@link Instance}
   *     instances.
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const spanner = new Spanner();
   *
   * spanner.getInstancesStream()
   *   .on('error', console.error)
   *   .on('data', function(instance) {
   *     // `instance` is an `Instance` object.
   *   })
   *   .on('end', function() {
   *     // All instances retrieved.
   *   });
   *
   * //-
   * // If you anticipate many results, you can end a stream early to prevent
   * // unnecessary processing and API requests.
   * //-
   * spanner.getInstancesStream()
   *   .on('data', function(instance) {
   *     this.end();
   *   });
   * ```
   */
  getInstancesStream(options: GetInstancesOptions = {}): NodeJS.ReadableStream {
    const gaxOpts = extend(true, {}, options.gaxOptions);
    const reqOpts = Object.assign({}, options, {
      parent: 'projects/' + this.projectId,
    });
    delete reqOpts.gaxOptions;

    // Copy over pageSize and pageToken values from gaxOptions.
    // However values set on options take precedence.
    if (gaxOpts) {
      const gax = gaxOpts as GetInstancesOptions;
      if (gax.pageSize !== undefined) {
        reqOpts.pageSize ??= gax.pageSize;
        delete gax.pageSize;
      }
      if (gax.pageToken !== undefined) {
        reqOpts.pageToken ??= gax.pageToken;
        delete gax.pageToken;
      }
    }

    return this.requestStream({
      client: 'InstanceAdminClient',
      method: 'listInstancesStream',
      reqOpts,
      gaxOpts,
      headers: this.commonHeaders_,
    });
  }

  /**
   * Config for the new instance config.
   *
   * @typedef {object} CreateInstanceConfigRequest
   * @property {string} [displayName] The name of this instance configuration as
   *     it appears in the user interface.
   * @property {google.spanner.admin.instance.v1.IReplicaInfo[]} [replicas] The
   *     geographic placement of nodes in this instance configuration and their
   *     replication properties.
   * @property {string} [baseConfig] Base configuration name,
   *     e.g. projects/<project_name>/instanceConfigs/nam3 based on which this
   *     configuration is created.
   * @property {Object.<string, string>} [labels] Cloud Labels are a flexible
   *     and lightweight mechanism for organizing cloud resources into groups
   *     that reflect a customer's organizational needs and deployment
   *     strategies. Cloud Labels can be used to filter collections of
   *     resources. They can be used to control how resource metrics are
   *     aggregated. And they can be used as arguments to policy management
   *     rules (e.g. route, firewall, load balancing, etc.).
   * @property {string} [etag] etag is used for optimistic concurrency control
   *     as a way to help prevent simultaneous updates of a instance config from
   *     overwriting each other.
   * @property {boolean} [validateOnly] An option to validate, but not actually
   *     execute, a request, and provide the same response.
   */
  /**
   * @typedef {array} CreateInstanceConfigResponse
   * @property {InstanceConfig} 0 The new {@link google.spanner.admin.instance.v1.InstanceConfig}.
   * @property {google.longrunning.Operation} 1 An operation object that can be
   *     used to check the status of the request.
   * @property {google.longrunning.IOperation} 2 The full API response.
   */
  /**
   * @callback CreateInstanceConfigCallback
   * @param {?Error} err Request error, if any.
   * @param {InstanceConfig} instanceConfig The new {@link google.spanner.admin.instance.v1.InstanceConfig}.
   * @param {google.longrunning.Operation} operation An operation object that
   *     can be used to check the status of the request.
   * @param {google.longrunning.IOperation} apiResponse The full API response.
   */
  /**
   * Create an instance config.
   *
   * Wrapper around {@link v1.InstanceAdminClient#createInstanceConfig}.
   *
   * @see {@link v1.InstanceAdminClient#createInstanceConfig}
   * @see [CreateInstanceConfig API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.admin.instance.v1#google.spanner.admin.instance.v1.InstanceAdmin.CreateInstanceConfig)
   *
   * @throws {GoogleError} If a name is not provided.
   * @throws {GoogleError} If a configuration object is not provided.
   * @throws {GoogleError} If a base config is not provided in the configuration
   *                       object.
   *
   * @param {string} name The name of the instance config to be created.
   * @param {CreateInstanceConfigRequest} config Configuration object.
   * @param {CreateInstanceConfigCallback} [callback] Callback function.
   * @returns {Promise<CreateInstanceConfigResponse>}
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const spanner = new Spanner();
   *
   * const [baseInstanceConfig] =
   *     await spanner.getInstanceConfig(baseInstanceConfigId);
   * const config = {
   *   baseConfig: baseInstanceConfig.name,
   *   replicas: baseInstanceConfig.replicas.concat(baseInstanceConfig.optionalReplicas[0])
   * };
   *
   * function callback(err, instance, operation, apiResponse) {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   *
   *   operation
   *     .on('error', function(err) {})
   *     .on('complete', function() {
   *       // Instance created successfully.
   *     });
   * }
   *
   * spanner.createInstanceConfig('custom-new-instance-config', config, callback);
   *
   * //-
   * // If the callback is omitted, we'll return a Promise.
   * //-
   * spanner.createInstanceConfig('custom-new-instance-config', config)
   *   .then(function(data) {
   *     const instanceConfig = data[0];
   *     const operation = data[1];
   *     return operation.promise();
   *   })
   *   .then(function() {
   *     // Instance config created successfully.
   *   });
   * ```
   */
  createInstanceConfig(
    name: string,
    config: CreateInstanceConfigRequest,
  ): Promise<CreateInstanceConfigResponse>;
  createInstanceConfig(
    name: string,
    config: CreateInstanceConfigRequest,
    callback: CreateInstanceConfigCallback,
  ): void;
  createInstanceConfig(
    name: string,
    config: CreateInstanceConfigRequest,
    callback?: CreateInstanceConfigCallback,
  ): void | Promise<CreateInstanceConfigResponse> {
    if (!name) {
      throw new GoogleError('A name is required to create an instance config.');
    }
    if (!config) {
      throw new GoogleError(
        [
          'A configuration object is required to create an instance config.',
        ].join(''),
      );
    }
    if (!config.baseConfig) {
      throw new GoogleError(
        ['Base instance config is required to create an instance config.'].join(
          '',
        ),
      );
    }
    const formattedName = InstanceConfig.formatName_(this.projectId, name);
    const displayName = config.displayName || formattedName.split('/').pop();
    const reqOpts = {
      parent: this.projectFormattedName_,
      instanceConfigId: formattedName.split('/').pop(),
      instanceConfig: Object.assign(
        {
          name: formattedName,
          displayName,
        },
        config,
      ),
      validateOnly: config.validateOnly,
    };

    if (config.baseConfig!.indexOf('/') === -1) {
      reqOpts.instanceConfig.baseConfig = `projects/${this.projectId}/instanceConfigs/${config.baseConfig}`;
    }

    // validateOnly need not be passed in if it is null.
    if (reqOpts.validateOnly === null || reqOpts.validateOnly === undefined)
      delete reqOpts.validateOnly;

    // validateOnly and gaxOptions are not fields in InstanceConfig.
    delete reqOpts.instanceConfig.validateOnly;
    delete reqOpts.instanceConfig.gaxOptions;

    this.request(
      {
        client: 'InstanceAdminClient',
        method: 'createInstanceConfig',
        reqOpts,
        gaxOpts: config.gaxOptions,
        headers: this.commonHeaders_,
      },
      (err, operation, resp) => {
        if (err) {
          callback!(err, null, null, resp);
          return;
        }
        const instanceConfig = this.instanceConfig(
          resolveProjectIdIfKnown(formattedName, this.projectId),
        );
        callback!(null, instanceConfig, operation, resp);
      },
    );
  }

  /**
   * Lists the supported instance configurations for a given project.
   *
   * @typedef {object} GetInstanceConfigsOptions
   * @property {number} [pageSize] Maximum number of results per page.
   * @property {string} [pageToken] A previously-returned page token
   *     representing part of the larger set of results to view.
   * @property {object} [gaxOptions] Request configuration options,
   *     See {@link https://googleapis.dev/nodejs/google-gax/latest/interfaces/CallOptions.html|CallOptions}
   *     for more details.
   */
  /**
   * @typedef {array} GetInstanceConfigsResponse
   * @property {object[]} 0 List of all available instance configs.
   * @property {string} 0.name The unique identifier for the instance config.
   * @property {string} 0.displayName The name of the instance config as it
   *     appears in UIs.
   * @property {google.spanner.admin.instance.v1.IReplicaInfo[]} 0.replicas The replicas used by
   *     this instance config.
   * @property {string[]} 0.leaderOptions The possible leader options for this instance config.
   * @property {object} 1 A query object to receive more results.
   * @property {object} 2 The full API response.
   */
  /**
   * @callback GetInstanceConfigsCallback
   * @param {?Error} err Request error, if any.
   * @param {object[]} instanceConfigs List of all available instance configs.
   * @param {string} instanceConfigs.name The unique identifier for the instance
   *     config.
   * @param {string} instanceConfigs.displayName The name of the instance config
   *     as it appears in UIs.
   * @param {google.spanner.admin.instance.v1.IReplicaInfo[]} instanceConfigs.replicas The replicas used by
   *     this instance config.
   * @param {string[]} instanceConfigs.leaderOptions The possible leader options for this instance config.
   * @param {object} nextQuery A query object to receive more results.
   * @param {object} apiResponse The full API response.
   */
  /**
   * Get a list of instance configs.
   *
   * Wrapper around {@link v1.InstanceAdminClient#listInstanceConfigs}.
   *
   * @see {@link v1.InstanceAdminClient#listInstanceConfigs}
   * @see [ListInstanceConfigs API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.admin.instance.v1#google.spanner.admin.instance.v1.InstanceAdmin.ListInstanceConfigs)
   *
   * @param {GetInstanceConfigsOptions} [options] Query object for listing instance
   *     configs.
   * @param {GetInstanceConfigsCallback} [callback] Callback function.
   * @returns {Promise<GetInstanceConfigsResponse>}
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const spanner = new Spanner();
   *
   * spanner.getInstanceConfigs(function(err, instanceConfigs) {
   *   // `instanceConfigs` is an array of instance configuration descriptors.
   * });
   *
   * //-
   * // To control how many API requests are made and page through the results
   * // manually, set `autoPaginate` to `false`.
   * //-
   * function callback(err, instanceConfigs, nextQuery, apiResponse) {
   *   if (nextQuery) {
   *     // More results exist.
   *     spanner.getInstanceConfigs(nextQuery, callback);
   *   }
   * }
   *
   * spanner.getInstanceConfigs({
   *   gaxOptions: {
   *     autoPaginate: false,
   *   }
   * }, callback);
   *
   * //-
   * // If the callback is omitted, we'll return a Promise.
   * //-
   * spanner.getInstanceConfigs().then(function(data) {
   *   const instanceConfigs = data[0];
   * });
   * ```
   */
  getInstanceConfigs(
    query?: GetInstanceConfigsOptions,
  ): Promise<GetInstanceConfigsResponse>;
  getInstanceConfigs(callback: GetInstanceConfigsCallback): void;
  getInstanceConfigs(
    query: GetInstanceConfigsOptions,
    callback: GetInstanceConfigsCallback,
  ): void;
  getInstanceConfigs(
    optionsOrCallback?: GetInstanceConfigsOptions | GetInstanceConfigsCallback,
    cb?: GetInstanceConfigsCallback,
  ): Promise<GetInstanceConfigsResponse> | void {
    const callback =
      typeof optionsOrCallback === 'function' ? optionsOrCallback : cb;
    const options =
      typeof optionsOrCallback === 'object'
        ? optionsOrCallback
        : ({} as GetInstanceConfigsOptions);

    const gaxOpts = extend(true, {}, options.gaxOptions);
    const reqOpts = Object.assign({}, options, {
      parent: 'projects/' + this.projectId,
    });
    delete reqOpts.gaxOptions;

    // Copy over pageSize and pageToken values from gaxOptions.
    // However values set on options take precedence.
    if (gaxOpts) {
      const gax = gaxOpts as GetInstanceConfigsOptions;
      if (gax.pageSize !== undefined) {
        reqOpts.pageSize ??= gax.pageSize;
        delete gax.pageSize;
      }
      if (gax.pageToken !== undefined) {
        reqOpts.pageToken ??= gax.pageToken;
        delete gax.pageToken;
      }
    }

    return this.request(
      {
        client: 'InstanceAdminClient',
        method: 'listInstanceConfigs',
        reqOpts,
        gaxOpts,
        headers: this.commonHeaders_,
      },
      (err, instanceConfigs, nextPageRequest, ...args) => {
        const nextQuery = nextPageRequest!
          ? Object.assign({}, options, nextPageRequest!)
          : null;
        callback!(err, instanceConfigs, nextQuery, ...args);
      },
    );
  }

  /**
   * Get a list of instance configs as a readable object stream.
   *
   * Wrapper around {@link v1.InstanceAdminClient#listInstanceConfigsStream}.
   *
   * @see {@link v1.InstanceAdminClient#listInstanceConfigsStream}
   * @see [ListInstanceConfigs API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.admin.instance.v1#google.spanner.admin.instance.v1.InstanceAdmin.ListInstanceConfigs)
   *
   * @method Spanner#getInstanceConfigsStream
   * @param {GetInstanceConfigsOptions} [options] Query object for listing instance
   *     configs.
   * @returns {ReadableStream} A readable stream that emits instance configs.
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const spanner = new Spanner();
   *
   * spanner.getInstanceConfigsStream()
   *   .on('error', console.error)
   *   .on('data', function(instanceConfig) {})
   *   .on('end', function() {
   *     // All instances retrieved.
   *   });
   *
   * //-
   * // If you anticipate many results, you can end a stream early to prevent
   * // unnecessary processing and API requests.
   * //-
   * spanner.getInstanceConfigsStream()
   *   .on('data', function(instanceConfig) {
   *     this.end();
   *   });
   * ```
   */
  getInstanceConfigsStream(
    options: GetInstanceConfigsOptions = {},
  ): NodeJS.ReadableStream {
    const gaxOpts = extend(true, {}, options.gaxOptions);

    const reqOpts = Object.assign({}, options, {
      parent: 'projects/' + this.projectId,
    });

    // Copy over pageSize and pageToken values from gaxOptions.
    // However values set on options take precedence.
    if (gaxOpts) {
      const gax = gaxOpts as GetInstancesOptions;
      if (gax.pageSize !== undefined) {
        reqOpts.pageSize ??= gax.pageSize;
        delete gax.pageSize;
      }
      if (gax.pageToken !== undefined) {
        reqOpts.pageToken ??= gax.pageToken;
        delete gax.pageToken;
      }
    }

    delete reqOpts.gaxOptions;
    return this.requestStream({
      client: 'InstanceAdminClient',
      method: 'listInstanceConfigsStream',
      reqOpts,
      gaxOpts,
      headers: this.commonHeaders_,
    });
  }

  /**
   * Gets the instance configuration with the specified name.
   */
  /**
   * @typedef {array} GetInstanceConfigResponse
   * @property {object[]} 0 The metadata of the instance config.
   * @property {string} 0.name The unique identifier for the instance config.
   * @property {string} 0.displayName The name of the instance config as it
   *     appears in UIs.
   * @property {google.spanner.admin.instance.v1.IReplicaInfo[]} 0.replicas The replicas used by
   *     this instance config.
   * @property {string[]} 0.leaderOptions The possible leader options for this instance config.
   */
  /**
   * @callback GetInstanceConfigCallback
   * @param {?Error} err Request error, if any.
   * @param {object} instanceConfig The metadata of the instance config.
   * @param {string} instanceConfig.name The unique identifier for the instance
   *     config.
   * @param {string} instanceConfig.displayName The name of the instance config
   *     as it appears in UIs.
   * @param {google.spanner.admin.instance.v1.IReplicaInfo[]} instanceConfig.replicas The replicas used by
   *     this instance config.
   * @param {string[]} 0.leaderOptions The possible leader options for this instance config.
   */
  /**
   * Get a specific instance config.
   *
   * Wrapper around {@link v1.InstanceAdminClient#getInstanceConfig}.
   *
   * @see {@link v1.InstanceAdminClient#getInstanceConfig}
   * @see [GetInstanceConfig API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.admin.instance.v1#google.spanner.admin.instance.v1.InstanceAdmin.GetInstanceConfig)
   *
   * @param {string} [name] The name of the instance config to get.
   * @param {GetInstanceConfigCallback} [callback] Callback function.
   * @returns {Promise<GetInstanceConfigResponse>}
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const spanner = new Spanner();
   *
   * spanner.getInstanceConfig('nam6', function(err, instanceConfig) {
   *   // `instanceConfig` is an instance configuration descriptor.
   * });
   *
   * //-
   * // If the callback is omitted, we'll return a Promise.
   * //-
   * spanner.getInstanceConfig().then(function(data) {
   *   const instanceConfig = data[0];
   * });
   * ```
   */
  getInstanceConfig(name: string): Promise<GetInstanceConfigResponse>;
  getInstanceConfig(
    name: string,
    options: GetInstanceConfigOptions,
  ): Promise<GetInstanceConfigResponse>;
  getInstanceConfig(name: string, callback: GetInstanceConfigCallback): void;
  getInstanceConfig(
    name: string,
    options: GetInstanceConfigOptions,
    callback: GetInstanceConfigCallback,
  ): void;
  getInstanceConfig(
    name: string,
    optionsOrCallback?: GetInstanceConfigOptions | GetInstanceConfigCallback,
    cb?: GetInstanceConfigCallback,
  ): Promise<GetInstanceConfigResponse> | void {
    const callback =
      typeof optionsOrCallback === 'function' ? optionsOrCallback : cb;
    const options =
      typeof optionsOrCallback === 'object'
        ? optionsOrCallback
        : ({} as GetInstanceConfigOptions);

    const reqOpts = Object.assign(
      {},
      {
        name: 'projects/' + this.projectId + '/instanceConfigs/' + name,
      },
    );
    const gaxOpts = Object.assign({}, options.gaxOptions);

    return this.request(
      {
        client: 'InstanceAdminClient',
        method: 'getInstanceConfig',
        reqOpts,
        gaxOpts,
        headers: this.commonHeaders_,
      },
      (err, instanceConfig) => {
        callback!(err, instanceConfig);
      },
    );
  }

  /**
   * Query object for listing instance config operations.
   *
   * @typedef {object} GetInstanceConfigOperationsOptions
   * @property {string} [filter] An expression for filtering the results of the
   *     request. Filter can be configured as outlined in
   *     {@link v1.DatabaseAdminClient#listInstanceConfigOperations}.
   * @property {number} [pageSize] Maximum number of results per page.
   * @property {string} [pageToken] A previously-returned page token
   *     representing part of the larger set of results to view.
   * @property {object} [gaxOptions] Request configuration options,
   *     See {@link https://googleapis.dev/nodejs/google-gax/latest/interfaces/CallOptions.html|CallOptions}
   *     for more details.
   */
  /**
   * @typedef {array} GetInstanceConfigOperationsResponse
   * @property {google.longrunning.IOperation[]} 0 Array of {@link IOperation} instances.
   * @property {object} 1 A query object to receive more results.
   * @property {object} 2 The full API response.
   */
  /**
   * @callback GetInstanceConfigOperationsCallback
   * @param {?Error} err Request error, if any.
   * @param {google.longrunning.IOperation[]} 0 Array of {@link IOperation} instances.
   * @param {object} nextQuery A query object to receive more results.
   * @param {object} apiResponse The full API response.
   */
  /**
   * List pending and completed instance config operations.
   *
   * @see {@link #listOperations}
   *
   * @param {GetInstanceConfigOperationsOptions} [options] The query object for
   *     listing InstanceConfig operations.
   * @param {gax.CallOptions} [options.gaxOptions] The request configuration
   *     options, See {@link https://googleapis.dev/nodejs/google-gax/latest/interfaces/CallOptions.html|CallOptions}
   *     for more details.
   * @returns {Promise<GetInstanceConfigOperationsResponse>} When resolved,
   *     contains a paged list of InstanceConfig operations.
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const spanner = new Spanner();
   * const [operations] = await spanner.getInstanceConfigOperations();
   *
   * //-
   * // To manually handle pagination, set autoPaginate:false in gaxOptions.
   * //-
   * let pageToken = undefined;
   * do {
   *   const [operations, , response] = await spanner.getInstanceConfigOperations({
   *     pageSize: 3,
   *     pageToken,
   *     gaxOptions: {autoPaginate: false},
   *   });
   *   operations.forEach(operation => {
   *     // Do something with operation
   *   });
   *   pageToken = response.nextPageToken;
   * } while (pageToken);
   * ```
   */
  getInstanceConfigOperations(
    options?: GetInstanceConfigOperationsOptions,
  ): Promise<GetInstanceConfigOperationsResponse>;
  getInstanceConfigOperations(
    callback: GetInstanceConfigOperationsCallback,
  ): void;
  getInstanceConfigOperations(
    options: GetInstanceConfigOperationsOptions,
    callback: GetInstanceConfigOperationsCallback,
  ): void;
  getInstanceConfigOperations(
    optionsOrCallback?:
      GetInstanceConfigOperationsOptions | GetInstanceConfigOperationsCallback,
    cb?: GetInstanceConfigOperationsCallback,
  ): void | Promise<GetInstanceConfigOperationsResponse> {
    const callback =
      typeof optionsOrCallback === 'function' ? optionsOrCallback : cb!;
    const options =
      typeof optionsOrCallback === 'object'
        ? optionsOrCallback
        : ({} as GetInstanceConfigOperationsOptions);
    const gaxOpts = extend(true, {}, options.gaxOptions);
    const reqOpts = Object.assign({}, options, {
      parent: this.projectFormattedName_,
    });
    delete reqOpts.gaxOptions;

    // Copy over pageSize and pageToken values from gaxOptions.
    // However, values set on options take precedence.
    if (gaxOpts) {
      const gax = gaxOpts as GetInstanceConfigOperationsOptions;
      if (gax.pageSize !== undefined) {
        reqOpts.pageSize ??= gax.pageSize;
        delete gax.pageSize;
      }
      if (gax.pageToken !== undefined) {
        reqOpts.pageToken ??= gax.pageToken;
        delete gax.pageToken;
      }
    }

    this.request(
      {
        client: 'InstanceAdminClient',
        method: 'listInstanceConfigOperations',
        reqOpts,
        gaxOpts,
        headers: this.commonHeaders_,
      },
      (err, operations, nextPageRequest, ...args) => {
        const nextQuery = nextPageRequest!
          ? Object.assign({}, options, nextPageRequest!)
          : null;

        callback!(err, operations, nextQuery, ...args);
      },
    );
  }

  /**
   * Get a reference to an Instance object.
   *
   * @throws {GoogleError} If a name is not provided.
   *
   * @param {string} name The name of the instance.
   * @returns {Instance} An Instance object.
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const spanner = new Spanner();
   * const instance = spanner.instance('my-instance');
   * ```
   */
  instance(name: string): Instance {
    if (!name) {
      throw new GoogleError('A name is required to access an Instance object.');
    }
    const key = Instance.formatName_(this.projectId, name);
    if (!this.instances_.has(key)) {
      this.instances_.set(key, new Instance(this, name));
    }
    return this.instances_.get(key)!;
  }

  /**
   * Get a reference to an InstanceConfig object.
   *
   * @throws {GoogleError} If a name is not provided.
   *
   * @param {string} name The name of the instance config.
   * @returns {InstanceConfig} An InstanceConfig object.
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const spanner = new Spanner();
   * const instanceConfig = spanner.instanceConfig('my-instance-config');
   * ```
   */
  instanceConfig(name: string): InstanceConfig {
    if (!name) {
      throw new GoogleError(
        'A name is required to access an InstanceConfig object.',
      );
    }
    const key = InstanceConfig.formatName_(this.projectId, name);
    if (!this.instanceConfigs_.has(key)) {
      this.instanceConfigs_.set(key, new InstanceConfig(this, name));
    }
    return this.instanceConfigs_.get(key)!;
  }

  /**
   * Setup the OpenTelemetry metrics capturing for service metrics to Google Cloud Monitoring.
   */
  configureMetrics_(disableBuiltInMetrics?: boolean) {
    // Only enable metrics if not explicitly disabled, using secure credentials,
    // and not confined to a custom Spanner endpoint without an explicit monitoring host.
    const metricsExplicitlyDisabled =
      process.env.SPANNER_DISABLE_BUILTIN_METRICS === 'true' ||
      !!disableBuiltInMetrics;
    const spannerOptions = this.options as SpannerOptions;
    const hasCustomEndpoint = isCustomSpannerEndpoint(
      spannerOptions,
      this._universeDomain,
    );
    const monitoringHost =
      process.env.SPANNER_MONITORING_HOST?.trim() || undefined;
    const disabledByCustomEndpoint = hasCustomEndpoint && !monitoringHost;

    this._metricsEnabled =
      !metricsExplicitlyDisabled &&
      !this._isInSecureCredentials &&
      !disabledByCustomEndpoint;

    // Only enable the process-wide flag when this client has metrics enabled;
    // never clear it from a disabled client constructor because each Spanner
    // instance checks its own `this._metricsEnabled` and clearing the global
    // flag would break sibling clients with active metrics.
    if (this._metricsEnabled) {
      MetricsTracerFactory.enabled = true;
    }

    if (!this._metricsEnabled) {
      return;
    }

    // Validate universeDomain and SPANNER_MONITORING_HOST synchronously before
    // any async getProjectId lookup so invalid configs fail closed at construction.
    const exporterConfig = this._buildMetricsExporterConfig(monitoringHost);
    this._metricsUniverseDomain = exporterConfig.universeDomain;
    this._monitoringTargetKey = exporterConfig.monitoringTargetKey;

    if (this.projectId_ && this.projectId_ !== '{{projectId}}') {
      this._initializeMetricsForProject(this.projectId_, exporterConfig);
      return;
    }

    try {
      this.auth.getProjectId((err, projectId) => {
        if (err || !projectId) {
          this._metricsEnabled = false;
          const errMsg = err
            ? ((err as Error)?.message ?? String(err))
            : 'empty project ID';
          console.error(
            'Unable to get Project Id for client side metrics, will skip exporting client' +
              ' side metrics: ' +
              errMsg,
          );
          return;
        }
        this._initializeMetricsForProject(projectId, exporterConfig);
      });
    } catch (err) {
      this._metricsEnabled = false;
      const errMsg = (err as Error)?.message ?? String(err);
      console.error(
        'Unable to configure client side metrics, will skip exporting client' +
          ' side metrics: ' +
          errMsg,
      );
    }
  }

  /**
   * Synchronously validates and builds the exporter configuration for built-in metrics.
   *
   * @param monitoringHost Optional trimmed `SPANNER_MONITORING_HOST` override.
   * @returns Validated exporter options, pre-resolved client config, and normalized target key.
   */
  private _buildMetricsExporterConfig(monitoringHost?: string): {
    exporterOptions: ExporterOptions;
    resolvedConfig: ResolvedExporterConfig;
    universeDomain: string;
    monitoringTargetKey?: string;
  } {
    const exporterOptions: ExporterOptions = {
      auth: this.auth,
      universeDomain: this._universeDomain,
      // Explicitly pass apiEndpoint (even when undefined) so delayed async
      // initialization cannot drift if SPANNER_MONITORING_HOST changes later.
      apiEndpoint: monitoringHost,
    };
    const resolvedConfig = resolveExporterConfig(exporterOptions);

    return {
      exporterOptions,
      resolvedConfig,
      universeDomain: resolvedConfig.universeDomain!,
      monitoringTargetKey: resolvedConfig.monitoringEndpoint,
    };
  }

  /**
   * Creates an isolated `GoogleAuth` scoped to `METRICS_SCOPES` for exporting
   * built-in metrics without mutating caller-provided auth instances.
   *
   * @returns A `GoogleAuth` instance for built-in metrics export.
   */
  private _createMetricsAuth(): GoogleAuth {
    const opts = this.options as SpannerOptions;

    if (isGoogleAuthLike(opts.auth)) {
      return cloneGoogleAuth(opts.auth, METRICS_SCOPES);
    }
    const authOpts = toGoogleAuthOptions(opts);
    if (isJwtLike(opts.authClient)) {
      return new GoogleAuth({
        ...authOpts,
        authClient: cloneAuthClient(opts.authClient, METRICS_SCOPES),
        scopes: METRICS_SCOPES,
      });
    }
    return new GoogleAuth({...authOpts, scopes: METRICS_SCOPES});
  }

  /**
   * Attaches the Cloud Monitoring exporter to the `MetricsTracerFactory`
   * scoped to the resolved `(universeDomain, monitoringTargetKey)`.
   *
   * @param projectId Resolved GCP project ID.
   * @param config Validated exporter configuration and target key.
   */
  private _initializeMetricsForProject(
    projectId: string,
    config: {
      exporterOptions: ExporterOptions;
      resolvedConfig: ResolvedExporterConfig;
      universeDomain: string;
      monitoringTargetKey?: string;
    },
  ): void {
    try {
      const factory = MetricsTracerFactory.getInstance(
        projectId,
        config.universeDomain,
        config.monitoringTargetKey,
      );
      if (!factory) {
        return;
      }

      if (!factory.hasMetricReaders()) {
        const metricsAuth = this._createMetricsAuth();
        const exporterOptions = {...config.exporterOptions, auth: metricsAuth};
        const resolvedConfig = {
          ...config.resolvedConfig,
          clientOptions: {
            ...config.resolvedConfig.clientOptions,
            auth: metricsAuth,
          },
        };
        context.with(ROOT_CONTEXT, () => {
          const periodicReader = new PeriodicExportingMetricReader({
            exporter: new CloudMonitoringMetricsExporter(
              exporterOptions,
              projectId,
              resolvedConfig,
            ),
            exportIntervalMillis: 60000,
          });
          factory.getMeterProvider([periodicReader]);
        });
      }
      this.projectId_ = projectId;
    } catch (err) {
      this._metricsEnabled = false;
      const errMsg = (err as Error)?.message ?? String(err);
      console.error(
        'Unable to configure client side metrics, will skip exporting client' +
          ' side metrics: ' +
          errMsg,
      );
    }
  }

  /**
   * Prepare a gapic request. This will cache the GAX client and replace
   * {{projectId}} placeholders, if necessary.
   *
   * @private
   *
   * @param {object} config Request config
   * @param {function} callback Callback function
   */
  prepareGapicRequest_(
    config: RequestConfig,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    callback: (err: Error | null, requestFn?: any) => void,
  ): void {
    if (this.projectId && this.projectIdReplaced_) {
      this._prepareGapicRequestWithProjectId(config, this.projectId, callback);
      return;
    }
    if (this._pendingProjectIdCallbacks) {
      this._pendingProjectIdCallbacks.push((error, projectId) => {
        if (error) {
          callback(error);
          return;
        }
        this._prepareGapicRequestWithProjectId(config, projectId!, callback);
      });
      return;
    }
    this._pendingProjectIdCallbacks = [];
    this.auth.getProjectId((error, projectId) => {
      const pendingCallbacks = this._pendingProjectIdCallbacks || [];
      this._pendingProjectIdCallbacks = undefined;
      if (error) {
        try {
          callback(error);
        } finally {
          for (const pendingCallback of pendingCallbacks) {
            try {
              pendingCallback(error);
            } catch {
              // Prevent one failing user callback from stranding subsequent pending callers.
            }
          }
        }
        return;
      }
      try {
        this._prepareGapicRequestWithProjectId(config, projectId!, callback);
      } finally {
        for (const pendingCallback of pendingCallbacks) {
          try {
            pendingCallback(null, projectId!);
          } catch {
            // Prevent one failing user callback from stranding subsequent pending callers.
          }
        }
      }
    });
  }

  private _prepareGapicRequestWithProjectId(
    config: RequestConfig,
    projectId: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    callback: (err: Error | null, requestFn?: any) => void,
  ): void {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let wrappedRequestFn: any;
    try {
      const clientName = config.client;
      if (!this.clients_.has(clientName)) {
        this.clients_.set(
          clientName,
          new (v1 as Record<string, any>)[clientName](this.options),
        );
      }
      const gaxClient = this.clients_.get(clientName)!;
      let reqOpts = config.reqOpts;
      if (!this.projectIdReplaced_ || hasProjectIdToken(reqOpts)) {
        reqOpts = extend(true, {}, config.reqOpts);
        reqOpts = replaceProjectIdToken(reqOpts, projectId);
      }
      if (!this.projectIdReplaced_) {
        this.projectId = replaceProjectIdToken(this.projectId, projectId);
        this.projectFormattedName_ = replaceProjectIdToken(
          this.projectFormattedName_,
          projectId,
        );
        if (
          this.commonHeaders_[CLOUD_RESOURCE_HEADER]?.includes('{{projectId}}')
        ) {
          this.commonHeaders_[CLOUD_RESOURCE_HEADER] = replaceProjectIdToken(
            this.commonHeaders_[CLOUD_RESOURCE_HEADER],
            projectId,
          );
        }
        const rekeyPlaceholder = <T>(
          map: Map<string, T>,
          key: string,
          value: T,
        ) => {
          if (key.includes('{{projectId}}')) {
            const resolvedKey = replaceProjectIdToken(key, projectId);
            map.delete(key);
            // If the caller created both a short-name resource and an explicit
            // full-path resource for the same project before projectId resolved,
            // keep the existing resolved entry and leave the placeholder object
            // open (do not close/merge it, as callers may still hold references
            // to it for in-flight RPCs).
            if (!map.has(resolvedKey)) {
              map.set(resolvedKey, value);
            }
          }
        };
        for (const [key, instance] of Array.from(this.instances_.entries())) {
          instance.formattedName_ = replaceProjectIdToken(
            instance.formattedName_,
            projectId,
          );
          if (
            instance.commonHeaders_?.[CLOUD_RESOURCE_HEADER]?.includes(
              '{{projectId}}',
            )
          ) {
            instance.commonHeaders_[CLOUD_RESOURCE_HEADER] =
              replaceProjectIdToken(
                instance.commonHeaders_[CLOUD_RESOURCE_HEADER],
                projectId,
              );
          }
          for (const [dbKey, database] of Array.from(
            instance.databases_.entries(),
          )) {
            database.formattedName_ = replaceProjectIdToken(
              database.formattedName_,
              projectId,
            );
            if (
              database.commonHeaders_?.[CLOUD_RESOURCE_HEADER]?.includes(
                '{{projectId}}',
              )
            ) {
              database.commonHeaders_[CLOUD_RESOURCE_HEADER] =
                replaceProjectIdToken(
                  database.commonHeaders_[CLOUD_RESOURCE_HEADER],
                  projectId,
                );
            }
            rekeyPlaceholder(instance.databases_, dbKey, database);
          }
          rekeyPlaceholder(this.instances_, key, instance);
        }
        for (const [key, instanceConfig] of Array.from(
          this.instanceConfigs_.entries(),
        )) {
          instanceConfig.formattedName_ = replaceProjectIdToken(
            instanceConfig.formattedName_,
            projectId,
          );
          if (
            instanceConfig.resourceHeader_?.[CLOUD_RESOURCE_HEADER]?.includes(
              '{{projectId}}',
            )
          ) {
            instanceConfig.resourceHeader_[CLOUD_RESOURCE_HEADER] =
              replaceProjectIdToken(
                instanceConfig.resourceHeader_[CLOUD_RESOURCE_HEADER],
                projectId,
              );
          }
          rekeyPlaceholder(this.instanceConfigs_, key, instanceConfig);
        }
        this.projectIdReplaced_ = true;
      }
      config.headers = extend(true, {}, config.headers);
      if (config.headers[CLOUD_RESOURCE_HEADER]?.includes('{{projectId}}')) {
        config.headers[CLOUD_RESOURCE_HEADER] = replaceProjectIdToken(
          config.headers[CLOUD_RESOURCE_HEADER],
          projectId!,
        );
      }
      if (isTracingEnabled(this._observabilityOptions)) {
        // Do context propagation
        propagation.inject(context.active(), config.headers, {
          set: (carrier, key, value) => {
            carrier[key] = value; // Set the span context (trace and span ID)
          },
        });
        // Attach the x-goog-spanner-request-id to the currently active span.
        attributeXGoogSpannerRequestIdToActiveSpan(config);
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const customInterceptors: any[] =
        config.gaxOpts?.otherArgs?.options?.interceptors ?? [];
      const shouldIntercept =
        this._metricsEnabled &&
        (config.client === 'SpannerClient' || config.metricsTracer);
      const interceptors = shouldIntercept
        ? [...customInterceptors, MetricInterceptor]
        : customInterceptors;
      const headers = Object.assign(
        {},
        config.gaxOpts?.otherArgs?.headers,
        config.headers,
      );
      const options = Object.assign({}, config.gaxOpts?.otherArgs?.options, {
        interceptors,
        metricsTracer: config.metricsTracer,
      });
      // Deep clone caller-owned properties to prevent downstream mutations
      // (e.g. gax mutating `retry.backoffSettings`), while attaching our
      // freshly merged otherArgs without redundantly deep-cloning them.
      let gaxOpts: CallOptions;
      if (config.gaxOpts) {
        const {otherArgs: callerOtherArgs, ...restGaxOpts} = config.gaxOpts;
        gaxOpts = extend(true, {}, restGaxOpts);
        gaxOpts.otherArgs = Object.assign({}, callerOtherArgs, {
          headers,
          options,
        });
      } else {
        gaxOpts = {otherArgs: {headers, options}};
      }

      const requestFn = gaxClient[config.method].bind(
        gaxClient,
        reqOpts,
        gaxOpts,
      );

      // Extract a lightweight config reference containing only headers so error
      // enrichment is decoupled from the caller's mutable config object.
      const errorConfig = {headers: config?.headers};

      // Wrap requestFn to inject the Spanner request ID (x-goog-spanner-request-id)
      // into any error returned via callback, rejected promise, stream event, or
      // synchronous exception.
      //
      // Because reqOpts and gaxOpts are already pre-bound to requestFn, wrappedRequestFn
      // receives at most one argument: an optional callback.
      wrappedRequestFn = (callback?: Function) => {
        // Callback mode: invoke requestFn with an intercepted callback to enrich
        // the error parameter before delegating to the caller's callback.
        if (typeof callback === 'function') {
          try {
            requestFn((...results: unknown[]) => {
              if (results[0]) {
                injectRequestIDIntoError(errorConfig, results[0] as Error);
              }
              callback(...results);
            });
          } catch (err) {
            injectRequestIDIntoError(errorConfig, err as Error);
            throw err;
          }
          return;
        }

        // Non-callback mode: invoke requestFn() for Promise or Stream callers.
        let res;
        try {
          res = requestFn();
        } catch (err) {
          injectRequestIDIntoError(errorConfig, err as Error);
          throw err;
        }

        // Handle Promise / Thenable return values (e.g. unary requests).
        // Attach a rejection handler to inject the request ID into rejected errors.
        // If the promise is cancellable (e.g. google-gax CancellablePromise), preserve
        // its .cancel() method so callers can cancel the underlying operation.
        if (res && typeof (res as PromiseLike<unknown>).then === 'function') {
          const chained = (res as PromiseLike<unknown>).then(null, err => {
            injectRequestIDIntoError(errorConfig, err as Error);
            throw err;
          });
          if (typeof (res as {cancel?: Function}).cancel === 'function') {
            (chained as {cancel?: Function}).cancel = (
              res as {cancel: Function}
            ).cancel.bind(res);
          }
          return chained;
        }

        // Handle Stream return values (e.g. streaming reads or queries).
        // Listen for 'error' events to enrich the emitted error with the request ID.
        const stream = res as EventEmitter;
        if (stream && typeof stream.on === 'function') {
          stream.on('error', err => {
            injectRequestIDIntoError(errorConfig, err as Error);
          });
        }

        return res;
      };
    } catch (error) {
      callback(error as Error, null);
      return;
    }

    callback(null, wrappedRequestFn);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private _getResourceName(config?: any): string {
    const reqOpts = config?.reqOpts;
    if (reqOpts) {
      if (typeof reqOpts.database === 'string') {
        return reqOpts.database;
      }
      if (typeof reqOpts.session === 'string') {
        return reqOpts.session;
      }
      if (typeof reqOpts.name === 'string') {
        return reqOpts.name;
      }
    }
    const resourceHeader = config?.headers?.[CLOUD_RESOURCE_HEADER];
    if (typeof resourceHeader === 'string') {
      return resourceHeader;
    }
    return '';
  }

  private _initMetricsTracer(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    config: any,
  ): MetricsTracer | null {
    let metricsTracer: MetricsTracer | null = null;
    if (
      this._metricsEnabled &&
      config.client === 'SpannerClient' &&
      this.projectId_ &&
      this.projectId_ !== '{{projectId}}'
    ) {
      metricsTracer =
        MetricsTracerFactory?.getInstance(
          this.projectId_,
          this._metricsUniverseDomain ?? this._universeDomain,
          this._monitoringTargetKey,
        )?.createMetricsTracer(
          config.method,
          this._getResourceName(config),
          config.headers?.['x-goog-spanner-request-id'],
        ) ?? null;
    }
    metricsTracer?.recordOperationStart();
    config.metricsTracer = metricsTracer ?? undefined;
    return metricsTracer;
  }

  /**
   * Funnel all API requests through this method to be sure we have a project
   * ID.
   *
   * @param {object} config Configuration object.
   * @param {object} config.gaxOpts GAX options.
   * @param {function} config.method The gax method to call.
   * @param {object} config.reqOpts Request options.
   * @param {function} [callback] Callback function.
   * @returns {Promise}
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  request(config: any, callback?: any): any {
    const metricsTracer = this._initMetricsTracer(config);
    if (typeof callback === 'function') {
      this.prepareGapicRequest_(config, (err, requestFn) => {
        if (err) {
          callback(err);
          metricsTracer?.recordOperationCompletion();
        } else {
          let callbackInvoked = false;
          let callbackThrew = false;
          let callbackError: unknown;
          const wrappedCallback = (...args: unknown[]) => {
            if (callbackInvoked) {
              return;
            }
            callbackInvoked = true;
            metricsTracer?.recordOperationCompletion();
            try {
              callback(...args);
            } catch (error) {
              callbackThrew = true;
              callbackError = error;
              throw error;
            }
          };
          try {
            requestFn(wrappedCallback);
          } catch (error) {
            if (callbackThrew) {
              throw callbackError;
            }
            if (callbackInvoked) {
              return;
            }
            callbackInvoked = true;
            metricsTracer?.recordOperationCompletion();
            callback(error);
          }
        }
      });
    } else {
      return new Promise((resolve, reject) => {
        this.prepareGapicRequest_(config, (err, requestFn) => {
          if (err) {
            metricsTracer?.recordOperationCompletion();
            reject(err);
          } else {
            try {
              const result = requestFn();
              if (result && typeof result.then === 'function') {
                result
                  .then(val => {
                    metricsTracer?.recordOperationCompletion();
                    resolve(val);
                    return val;
                  })
                  .catch(error => {
                    metricsTracer?.recordOperationCompletion();
                    reject(error);
                    return null;
                  });
              } else {
                metricsTracer?.recordOperationCompletion();
                resolve(result);
              }
            } catch (error) {
              metricsTracer?.recordOperationCompletion();
              reject(error);
            }
          }
        });
      });
    }
  }

  /**
   * Funnel all streaming API requests through this method to be sure we have a
   * project ID.
   *
   * @param {object} config Configuration object.
   * @param {object} config.gaxOpts GAX options.
   * @param {function} config.method The gax method to call.
   * @param {object} config.reqOpts Request options.
   * @param {function} [callback] Callback function.
   * @returns {Stream}
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  requestStream(config): any {
    const isExternalTracer =
      config !== null &&
      config !== undefined &&
      Object.prototype.hasOwnProperty.call(config, 'metricsTracer');
    const metricsTracer = isExternalTracer
      ? (config.metricsTracer ?? null)
      : this._initMetricsTracer(config);
    const stream = streamEvents(through.obj());
    const coordinator = new RequestStreamCoordinator(
      stream,
      metricsTracer,
      isExternalTracer,
    );
    coordinator.setup();

    stream.once('reading', () => {
      coordinator.startRequest();
      this.prepareGapicRequest_(config, (err, requestFn) => {
        if (err) {
          coordinator.handleRequestError(err);
          return;
        }
        coordinator.attachRequestFn(requestFn);
      });
    });

    return stream;
  }

  static date(dateString?: string);
  static date(year: number, month: number, date: number);
  /**
   * Helper function to get a Cloud Spanner Date object.
   *
   * DATE types represent a logical calendar date, independent of time zone.
   * DATE values do not represent a specific 24-hour period. Rather, a given
   * DATE value represents a different 24-hour period when interpreted in a
   * different time zone. Because of this, all values passed to
   * {@link Spanner.date} will be interpreted as local time.
   *
   * To represent an absolute point in time, use {@link Spanner.timestamp}.
   *
   * @param {string|number} [date] String representing the date or number
   *     representing the year.
   * @param {number} [month] Number representing the month.
   * @param {number} [date] Number representing the date.
   * @returns {SpannerDate}
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const date = Spanner.date('08-20-1969');
   * ```
   */
  static date(
    dateStringOrYear?: string | number,
    month?: number,
    date?: number,
  ): SpannerDate {
    if (typeof dateStringOrYear === 'number') {
      return new codec.SpannerDate(dateStringOrYear, month!, date!);
    }
    return new codec.SpannerDate(dateStringOrYear);
  }

  /**
   * Date object with nanosecond precision. Supports all standard Date arguments
   * in addition to several custom types.
   * @external PreciseDate
   * @see {@link https://github.com/googleapis/nodejs-precise-date|PreciseDate}
   */
  /**
   * Helper function to get a Cloud Spanner Timestamp object.
   *
   * String timestamps should have a canonical format of
   * `YYYY-[M]M-[D]D[( |T)[H]H:[M]M:[S]S[.DDDDDDDDD]]Z`
   *
   * **Timestamp values must be expressed in Zulu time and cannot include a UTC
   * offset.**
   *
   * @see https://cloud.google.com/spanner/docs/data-types#timestamp-type
   *
   * @param {string|number|google.protobuf.Timestamp|external:PreciseDate}
   *     [timestamp] Either a RFC 3339 timestamp formatted string or a
   *     {@link google.protobuf.Timestamp} object. If a PreciseDate is given, it
   *     will return that timestamp as is.
   * @returns {external:PreciseDate}
   *
   * @example
   * ```
   * const timestamp = Spanner.timestamp('2019-02-08T10:34:29.481145231Z');
   *
   * ```
   * @example With a `google.protobuf.Timestamp` object
   * ```
   * const [seconds, nanos] = process.hrtime();
   * const timestamp = Spanner.timestamp({seconds, nanos});
   * ```
   *
   * @example With a Date timestamp
   * ```
   * const timestamp = Spanner.timestamp(Date.now());
   * ```
   */
  static timestamp(
    value?: string | number | p.ITimestamp | PreciseDate,
  ): PreciseDate {
    value = value || Date.now();
    if (value instanceof PreciseDate) {
      return value;
    }
    return new PreciseDate(value as number);
  }

  /**
   * Helper function to get a Cloud Spanner Float32 object.
   *
   * @param {string|number} value The float as a number or string.
   * @returns {Float32}
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const float = Spanner.float32(10);
   * ```
   */
  static float32(value): Float32 {
    return new codec.Float32(value);
  }

  /**
   * Helper function to get a Cloud Spanner Float64 object.
   *
   * @param {string|number} value The float as a number or string.
   * @returns {Float}
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const float = Spanner.float(10);
   * ```
   */
  static float(value): Float {
    return new codec.Float(value);
  }

  /**
   * Helper function to get a Cloud Spanner Int64 object.
   *
   * @param {string|number} value The int as a number or string.
   * @returns {Int}
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const int = Spanner.int(10);
   * ```
   */
  static int(value): Int {
    return new codec.Int(value);
  }

  /**
   * Helper function to get a Cloud Spanner Numeric object.
   *
   * @param {string} value The numeric value as a string.
   * @returns {Numeric}
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const numeric = Spanner.numeric("3.141592653");
   * ```
   */
  static numeric(value): Numeric {
    return new codec.Numeric(value);
  }

  /**
   * Helper function to get a Cloud Spanner pgNumeric object.
   *
   * @param {string} value The pgNumeric value as a string.
   * @returns {PGNumeric}
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const pgNumeric = Spanner.pgNumeric("3.141592653");
   * ```
   */
  static pgNumeric(value): PGNumeric {
    return new codec.PGNumeric(value);
  }

  /**
   * Helper function to get a Cloud Spanner pgJsonb object.
   *
   * @param {object|string} value The pgJsonb value as a string or object.
   * @returns {PGJsonb}
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const pgJsonb1 = Spanner.pgJsonb({rating: 6});
   * const pgJsonb2 = Spanner.pgJsonb(`[
   *         {
   *           "name": null,
   *           "open": true
   *         }]`)
   * ```
   */
  static pgJsonb(value): PGJsonb {
    return new codec.PGJsonb(value);
  }

  /**
   * Helper function to get a Cloud Spanner Interval object.
   *
   * @param {number} months The months part of Interval as number.
   * @param {number} days The days part of Interval as number.
   * @param {bigint} nanoseconds The nanoseconds part of Interval as bigint.
   * @returns {Interval}
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const interval = Spanner.Interval(10, 20, BigInt(30));
   * ```
   */
  static interval(months: number, days: number, nanoseconds: bigint): Interval {
    return new codec.Interval(months, days, nanoseconds);
  }

  /**
   * @typedef IProtoMessageParams
   * @property {object} value Proto Message value as serialized-buffer or message object.
   * @property {string} fullName Fully-qualified path name of proto message.
   * @property {Function} [messageFunction] Function generated by protobufs containing
   * helper methods for deserializing and serializing messages.
   */
  /**
   * Helper function to get a Cloud Spanner proto Message object.
   *
   * @param {IProtoMessageParams} params The proto message value params
   * @returns {ProtoMessage}
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const protoMessage = Spanner.protoMessage({
   *   value: singerInfo,
   *   messageFunction: music.SingerInfo,
   *   fullName: "examples.spanner.music.SingerInfo"
   * });
   * ```
   */
  static protoMessage(params: IProtoMessageParams): ProtoMessage {
    return new codec.ProtoMessage(params);
  }

  /**
   * @typedef IProtoEnumParams
   * @property {string | number} value Proto Enum value as a string constant or
   * an integer constant.
   * @property {string} fullName Fully-qualified path name of proto enum.
   * @property {object} [enumObject] An enum object generated by protobufjs-cli.
   */
  /**
   * Helper function to get a Cloud Spanner proto enum object.
   *
   * @param {IProtoEnumParams} params The proto enum value params in the format of
   *     @code{IProtoEnumParams}
   * @returns {ProtoEnum}
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const protoEnum = Spanner.protoEnum({
   *   value: 'ROCK',
   *   enumObject: music.Genre,
   *   fullName: "examples.spanner.music.Genre"
   * });
   * ```
   */
  static protoEnum(params: IProtoEnumParams): ProtoEnum {
    return new codec.ProtoEnum(params);
  }

  /**
   * Helper function to get a Cloud Spanner Struct object.
   *
   * @param {object} value The struct as a JSON object.
   * @returns {Struct}
   *
   * @example
   * ```
   * const {Spanner} = require('@google-cloud/spanner');
   * const struct = Spanner.struct({
   *   user: 'bob',
   *   age: 32
   * });
   * ```
   */
  static struct(value?): Struct {
    if (Array.isArray(value)) {
      return codec.Struct.fromArray(value);
    }
    return codec.Struct.fromJSON(value);
  }
}

let cleanupCalled = false;
const cleanup = async () => {
  if (cleanupCalled) return;
  cleanupCalled = true;
  await MetricsTracerFactory.resetInstance();
};

// For signals (let process exit naturally)
process.on('SIGINT', async () => {
  await cleanup();
});
process.on('SIGTERM', async () => {
  await cleanup();
});

// For natural exit (Node will NOT wait for async, so we must block the event loop)
process.on('beforeExit', () => {
  const done = cleanup();
  if (done && typeof done.then === 'function') {
    // Handle promise rejection
    done.catch(err => {
      console.error('Cleanup error before exit:', err);
    });
  }
});

/*! Developer Documentation
 *
 * All async methods (except for streams) will return a Promise in the event
 * that a callback is omitted.
 */
promisifyAll(Spanner, {
  exclude: [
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
  ],
});

/**
 * The default export of the `@google-cloud/spanner` package is the
 * {@link Spanner} class.
 *
 * See {@link Spanner} and {@link ClientConfig} for client methods and
 * configuration options.
 *
 * @module {constructor} @google-cloud/spanner
 * @alias nodejs-spanner
 *
 * @example Install the client library with <a
 * href="https://www.npmjs.com/">npm</a>:
 * ```
 * npm install --save @google-cloud/spanner
 * ```
 *
 * @example Import the client library
 * ```
 * const {Spanner} = require('@google-cloud/spanner');
 * ```
 *
 * @example Create a client that uses <a
 * href="https://cloud.google.com/docs/authentication/production#providing_credentials_to_your_application">Application
 * Default Credentials (ADC)</a>:
 * ```
 * const client = new Spanner();
 * ```
 *
 * @example Create a client with <a
 * href="https://cloud.google.com/docs/authentication/production#obtaining_and_providing_service_account_credentials_manually">explicit
 * credentials</a>:
 * ```
 * const client = new Spanner({ projectId:
 * 'your-project-id', keyFilename: '/path/to/keyfile.json'
 * });
 * ```
 *
 * @example <caption>include:samples/quickstart.js</caption>
 * region_tag:spanner_quickstart
 * Full quickstart example:
 */
export {Spanner};

/**
 * {@link Instance} class.
 *
 * @name Spanner.Instance
 * @see Instance
 * @type {Constructor}
 */
export {Instance};

/**
 * {@link InstanceConfig} class.
 *
 * @name Spanner.InstanceConfig
 * @see InstanceConfig
 * @type {Constructor}
 */
export {InstanceConfig};

/**
 * {@link Database} class.
 *
 * @name Spanner.Database
 * @see Database
 * @type {Constructor}
 */
export {Database};

/**
 * {@link Backup} class.
 *
 * @name Spanner.Backup
 * @see Backup
 * @type {Constructor}
 */
export {Backup};

/**
 * {@link Session} class.
 *
 * @name Spanner.Session
 * @see Session
 * @type {Constructor}
 */
export {Session};

/**
 * {@link SessionPool} class.
 *
 * @deprecated Session pool is deprecated and will be removed in a future release.
 *     Multiplexed sessions are now used for all operations by default, eliminating
 *     the need for session pooling.
 * @name Spanner.SessionPool
 * @see SessionPool
 * @type {Constructor}
 */
export {SessionPool};

/**
 * {@link Table} class.
 *
 * @name Spanner.Table
 * @see Table
 * @type {Constructor}
 */
export {Table};

/**
 * {@link PartitionedDml} class.
 *
 * @name Spanner.PartitionedDml
 * @see PartitionedDml
 * @type {Constructor}
 */
export {PartitionedDml};

/**
 * {@link Snapshot} class.
 *
 * @name Spanner.Snapshot
 * @see Snapshot
 * @type {Constructor}
 */
export {Snapshot};

/**
 * {@link Transaction} class.
 *
 * @name Spanner.Transaction
 * @see Transaction
 * @type {Constructor}
 */
export {Transaction};

/**
 * {@link MutationGroup} class.
 *
 * @name Spanner.MutationGroup
 * @see MutationGroup
 * @type {Constructor}
 */
export {MutationGroup};

/**
 * {@link MutationSet} class.
 *
 * @name Spanner.MutationSet
 * @see MutationSet
 * @type {Constructor}
 */
export {MutationSet};

/**
 * @type {object}
 * @property {constructor} DatabaseAdminClient
 *   Reference to {@link v1.DatabaseAdminClient}
 * @property {constructor} InstanceAdminClient
 *   Reference to {@link v1.InstanceAdminClient}
 * @property {constructor} SpannerClient
 *   Reference to {@link v1.SpannerClient}
 */
import IInstanceConfig = instanceAdmin.spanner.admin.instance.v1.IInstanceConfig;
import {RunTransactionOptions} from './transaction-runner';
export {v1, protos};
export default {Spanner};
export {Float32, Float, Int, Struct, Numeric, PGNumeric, SpannerDate, Interval};
export {ObservabilityOptions};
