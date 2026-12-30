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

import {grpc, CallOptions, Operation as GaxOperation} from 'google-gax';
import {protos} from '@google-cloud/spanner-api';
import {getRetryInfo, RETRY_INFO_BIN} from './protos';

export {RETRY_INFO_BIN};
const RetryInfo = getRetryInfo();
import instanceAdmin = protos.google;
import databaseAdmin = protos.google;

export type IOperation = instanceAdmin.longrunning.IOperation;

export type Schema =
  | string
  | string[]
  | databaseAdmin.spanner.admin.database.v1.IUpdateDatabaseDdlRequest;

export interface ResourceCallback<Resource, Response> {
  (
    err: grpc.ServiceError | null,
    resource?: Resource | null,
    response?: Response,
  ): void;
}
export type PagedResponse<Item, Response> = [Item[], {} | null, Response];

export type RequestCallback<T, R = void> = R extends void
  ? NormalCallback<T>
  : PagedCallback<T, R>;

export interface NormalCallback<TResponse> {
  (err: grpc.ServiceError | null, res?: TResponse | null): void;
}

export interface PagedCallback<Item, Response> {
  (
    err: grpc.ServiceError | null,
    results?: Item[] | null,
    nextQuery?: {} | null,
    response?: Response | null,
  ): void;
}

export interface LongRunningCallback<Resource> {
  (
    err: grpc.ServiceError | null,
    resource?: Resource | null,
    operation?: GaxOperation | null,
    apiResponse?: IOperation,
  ): void;
}

export interface PagedOptions {
  pageSize?: number;
  pageToken?: string;
  gaxOptions?: CallOptions;
}

export interface PagedOptionsWithFilter extends PagedOptions {
  filter?: string;
}

/*!
 * HTTP header for the resource prefix to improve routing
 * by the backend.
 */
export const CLOUD_RESOURCE_HEADER = 'google-cloud-resource-prefix';

/*!
 * HTTP header to route the requests at Leader
 */
export const LEADER_AWARE_ROUTING_HEADER = 'x-goog-spanner-route-to-leader';

/*
 * END TO END TRACING  header.
 */
export const END_TO_END_TRACING_HEADER = 'x-goog-spanner-end-to-end-tracing';

/*
 * AFE SERVER TIMING header.
 */
export const AFE_SERVER_TIMING_HEADER =
  'x-goog-spanner-enable-afe-server-timing';

/**
 * Add Leader aware routing header to existing header list.
 * @param headers Existing header list.
 */
export function addLeaderAwareRoutingHeader(headers: {[k: string]: string}) {
  headers[LEADER_AWARE_ROUTING_HEADER] = 'true';
}

let isAFEServerTimingEnabledCached: boolean | undefined;

/**
 * Returns whether AFE (Application Frontend Extension) server timing is enabled.
 *
 * This function checks the value of the environment variable
 * `SPANNER_DISABLE_AFE_SERVER_TIMING`. If the variable is set to the
 * string `'true'` (case-insensitive), then AFE server timing is considered disabled,
 * and this function returns `false`. For all other values (including if the variable is unset),
 * the function returns `true`.
 *
 * @returns {boolean} `true` if AFE server timing is enabled; otherwise, `false`.
 */
export function isAFEServerTimingEnabled(): boolean {
  if (isAFEServerTimingEnabledCached === undefined) {
    isAFEServerTimingEnabledCached =
      process.env['SPANNER_DISABLE_AFE_SERVER_TIMING']?.toLowerCase() !==
      'true';
  }
  return isAFEServerTimingEnabledCached;
}

/** Resets the cached value (use in tests if env changes). */
export function resetAFEServerTimingForTest(): void {
  isAFEServerTimingEnabledCached = undefined;
}

/**
 * Returns common headers to add.
 * @param headers Common header list.
 */
export function getCommonHeaders(
  resourceName: string,
  enableTracing?: boolean,
) {
  const headers: {[k: string]: string} = {};

  if (
    process.env.SPANNER_ENABLE_END_TO_END_TRACING?.toLowerCase() === 'true' ||
    enableTracing
  ) {
    headers[END_TO_END_TRACING_HEADER] = 'true';
  }

  if (isAFEServerTimingEnabled()) {
    headers[AFE_SERVER_TIMING_HEADER] = 'true';
  }

  headers[CLOUD_RESOURCE_HEADER] = resourceName;

  return headers;
}

// Default retry/backoff parameters from spanner_client_config.json
const DEFAULT_INITIAL_RETRY_DELAY_MS = 100;
const DEFAULT_MAX_RETRY_DELAY_MS = 60000;
const DEFAULT_RETRY_DELAY_MULTIPLIER = 1.3;
const MIN_RETRY_DELAY_MS = 1;
const MAX_SET_TIMEOUT_MS = 2147483647; // 2^31 - 1 (Node.js setTimeout limit)

function positiveFiniteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : undefined;
}

function validTimeoutMs(value: unknown): number | undefined {
  return typeof value === 'number' && !Number.isNaN(value) ? value : undefined;
}

/**
 * Resolves the total retry timeout (in ms) from `gaxOptions.timeout` or
 * `gaxOptions.retry.backoffSettings.totalTimeoutMillis`, ignoring invalid
 * (`NaN` or `null`) values and defaulting to `Infinity`.
 */
export function resolveRetryTimeoutMs(gaxOptions?: CallOptions): number {
  return (
    validTimeoutMs(gaxOptions?.timeout) ??
    validTimeoutMs(gaxOptions?.retry?.backoffSettings?.totalTimeoutMillis) ??
    Infinity
  );
}

/**
 * Extracts and validates a server-supplied retry delay (in ms) from
 * `google.rpc.retryinfo-bin` trailing metadata. Valid positive delays are
 * clamped to `[MIN_RETRY_DELAY_MS, maxDelayMs]`; absent, malformed, or
 * non-positive delays return `null`.
 */
// TODO(https://github.com/googleapis/google-cloud-node/issues/10087): Unify
// this helper with Runner#getNextDelay in src/transaction-runner.ts so
// streaming and transaction retries share one validated RetryInfo decoder.
function extractServerRetryDelayMs(
  err: grpc.ServiceError,
  maxDelayMs: number,
): number | null {
  try {
    const retryInfoValues = err?.metadata?.get?.(RETRY_INFO_BIN);
    if (retryInfoValues && retryInfoValues.length > 0) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const {retryDelay} = (RetryInfo as any).decode(retryInfoValues[0]);
      if (retryDelay) {
        let rawSeconds = retryDelay.seconds;
        if (
          rawSeconds &&
          typeof rawSeconds !== 'number' &&
          typeof rawSeconds.toNumber === 'function'
        ) {
          rawSeconds = rawSeconds.toNumber();
        }
        const seconds = Number(rawSeconds || 0);
        const nanos = Number(retryDelay.nanos || 0);
        if (
          !Number.isFinite(seconds) ||
          !Number.isFinite(nanos) ||
          Math.abs(nanos) >= 1e9 ||
          (seconds > 0 && nanos < 0) ||
          (seconds < 0 && nanos > 0)
        ) {
          return null;
        }
        const delayMs = Math.floor(seconds) * 1000 + Math.floor(nanos) / 1e6;
        if (Number.isFinite(delayMs) && delayMs > 0) {
          return Math.min(maxDelayMs, Math.max(MIN_RETRY_DELAY_MS, delayMs));
        }
      }
    }
  } catch {
    // Fall back to exponential backoff if RetryInfo extraction or decoding fails.
  }
  return null;
}

/**
 * Extracts server-supplied retry delay (in ms) from `google.rpc.retryinfo-bin`
 * trailing metadata if present and valid (capped to `maxRetryDelayMillis`),
 * otherwise computes jittered exponential backoff capped to
 * `maxRetryDelayMillis` and Node's `setTimeout` limit.
 *
 * When no explicit `initialRetryDelayMillis` is configured and `totalTimeoutMs`
 * is a tight finite deadline, the default initial delay scales down to
 * `Math.floor(totalTimeoutMs / 4)` so transient failures still get an attempt
 * within the caller's timeout.
 */
export function getNextRetryDelayMs(
  err: grpc.ServiceError,
  retryAttempt: number,
  backoffSettings?: Partial<
    NonNullable<NonNullable<CallOptions['retry']>['backoffSettings']>
  >,
  totalTimeoutMs?: number,
): number {
  const maxDelay = Math.min(
    positiveFiniteNumber(backoffSettings?.maxRetryDelayMillis) ??
      DEFAULT_MAX_RETRY_DELAY_MS,
    MAX_SET_TIMEOUT_MS,
  );

  const serverDelayMs = extractServerRetryDelayMs(err, maxDelay);
  if (serverDelayMs !== null) {
    return serverDelayMs;
  }

  const configuredInitialDelay = positiveFiniteNumber(
    backoffSettings?.initialRetryDelayMillis,
  );
  let initialDelay = configuredInitialDelay ?? DEFAULT_INITIAL_RETRY_DELAY_MS;
  if (
    configuredInitialDelay === undefined &&
    typeof totalTimeoutMs === 'number' &&
    Number.isFinite(totalTimeoutMs) &&
    totalTimeoutMs > 0
  ) {
    initialDelay = Math.min(
      initialDelay,
      Math.max(MIN_RETRY_DELAY_MS, Math.floor(totalTimeoutMs / 4)),
    );
  }
  const multiplier =
    positiveFiniteNumber(backoffSettings?.retryDelayMultiplier) ??
    DEFAULT_RETRY_DELAY_MULTIPLIER;

  const unclampedDelay =
    initialDelay * Math.pow(multiplier, Math.max(0, retryAttempt - 1));
  const cappedDelay = Math.min(maxDelay, unclampedDelay);

  // Jitter in [0.8 * cappedDelay, min(maxDelay, 1.2 * cappedDelay)]
  const jitterFactor = 0.8 + Math.random() * 0.4;
  return Math.min(
    maxDelay,
    Math.max(MIN_RETRY_DELAY_MS, Math.floor(cappedDelay * jitterFactor)),
  );
}

/**
 * Coordinates a single cancellable retry backoff timer that can also be
 * cancelled externally (for example when a parent snapshot or transaction ends).
 *
 * @private
 */
export class RetryTimer {
  private timer: NodeJS.Timeout | null = null;
  private unregisterExternalCanceller: (() => void) | null = null;

  /**
   * Schedules `onFire` after `delayMs`. If `registerCanceller` is provided,
   * external cancellation clears the timer synchronously and invokes
   * `onExternalCancel` asynchronously on `process.nextTick`.
   */
  schedule(
    delayMs: number,
    onFire: () => void,
    registerCanceller?: (cancel: () => void) => () => void,
    onExternalCancel?: () => void,
  ): void {
    this.clear();
    if (registerCanceller) {
      this.unregisterExternalCanceller = registerCanceller(() => {
        this.clear();
        if (onExternalCancel) {
          process.nextTick(onExternalCancel);
        }
      });
    }
    this.timer = setTimeout(() => {
      this.clear();
      onFire();
    }, delayMs);
  }

  /** Clears any pending timer and unregisters any external canceller. */
  clear(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.unregisterExternalCanceller) {
      this.unregisterExternalCanceller();
      this.unregisterExternalCanceller = null;
    }
  }
}

/**
 * Disables transport-level streaming retries for RPCs whose retry, backoff,
 * and resumption semantics are managed directly by the Spanner client. Without
 * this, cancelling a stream before response headers arrive causes the transport
 * layer to schedule delayed phantom re-executions, and non-retryable headerless
 * errors are needlessly retried.
 *
 * Strips `maxRetries` on both paths so `google-gax` does not mutate shared
 * client defaults or throw when `retry: null` is combined with `maxRetries`.
 * When `useGaxStreamingRetries` is true, sets `retry: null` and omits
 * `retryRequestOptions` so `google-gax` does not throw or warn when converting
 * options. On the default `retry-request` path, omits `retry` and overrides
 * `retryRequestOptions.noResponseRetries` and `retries` to `0`.
 */
export function disableTransportRetries(
  gaxOptions?: CallOptions,
  useGaxStreamingRetries = false,
): CallOptions {
  const result: CallOptions = {...gaxOptions};
  delete result.maxRetries;
  if (useGaxStreamingRetries) {
    delete result.retryRequestOptions;
    result.retry = null;
    return result;
  }
  delete result.retry;
  result.retryRequestOptions = {
    ...gaxOptions?.retryRequestOptions,
    noResponseRetries: 0,
    retries: 0,
  };
  return result;
}
