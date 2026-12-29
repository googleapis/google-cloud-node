// Copyright 2025 Google LLC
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

import type {Options as AsyncRetryOptions} from 'async-retry';
import {
  Gaxios,
  GaxiosError,
  GaxiosInterceptor,
  GaxiosOptions,
  GaxiosOptionsPrepared,
  GaxiosResponse,
  RetryConfig,
} from 'gaxios';
import {
  AuthClient,
  DEFAULT_UNIVERSE,
  GoogleAuth,
  GoogleAuthOptions,
} from 'google-auth-library';
import {
  assertNoDotPathSegments,
  assertUniverseDomain,
  augmentError,
  buildGoogleAuthOptions,
  DEFAULT_PROJECT_ID_TOKEN,
  encodeProjectIdPathSegment,
  isUnsetProjectId,
  normalizeUniverseDomain,
  setErrorProperty,
} from './util.js';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import {getPackageJSON} from './package-json-helper.cjs';
import {GCCL_GCS_CMD_KEY, decorateHeaders} from './nodejs-common/util.js';
import {
  EXPLICIT_IDEMPOTENCY_STRATEGY,
  IdempotencyStrategy,
  isExplicitRetryConditional,
  MAX_RETRY_DEFAULT,
  RETRYABLE_ERR_FN_DEFAULT,
  RetryOptions,
  RetryOptionsInternal,
} from './storage.js';

export interface StandardStorageQueryParams {
  alt?: 'json' | 'media';
  callback?: string;
  fields?: string;
  key?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  userProject?: string;
}

export interface StorageQueryParameters extends StandardStorageQueryParams {
  [key: string]: string | number | boolean | undefined;
}

export interface StorageRequestOptions extends GaxiosOptions {
  [GCCL_GCS_CMD_KEY]?: string;
  invocationId?: string;
  interceptors?: GaxiosInterceptor<GaxiosOptionsPrepared>[];
  autoPaginate?: boolean;
  autoPaginateVal?: boolean;
  maxRetries?: number;
  objectMode?: boolean;
  projectId?: string;
  queryParameters?: StorageQueryParameters;
  shouldReturnStream?: boolean;
  hasPrecondition?: boolean;
  explicitRetryConditional?: boolean;
}

const ENCODED_PROJECT_ID_TOKEN = encodeURIComponent(DEFAULT_PROJECT_ID_TOKEN);
const MISSING_PROJECT_ID_ERROR =
  'A projectId is required to resolve the {{projectId}} placeholder in this request.';

function hasProjectIdToken(value: unknown): boolean {
  return typeof value === 'string'
    ? value.includes(DEFAULT_PROJECT_ID_TOKEN)
    : Array.isArray(value) && value.some(hasProjectIdToken);
}

function replaceProjectIdToken(value: unknown, projectId: string): unknown {
  if (typeof value === 'string') {
    return value.includes(DEFAULT_PROJECT_ID_TOKEN)
      ? value.split(DEFAULT_PROJECT_ID_TOKEN).join(projectId)
      : value;
  }
  return Array.isArray(value)
    ? value.map(item => replaceProjectIdToken(item, projectId))
    : value;
}

function stripOrRejectParamToken(value: unknown): {
  remove: boolean;
  value?: unknown;
} {
  if (value === DEFAULT_PROJECT_ID_TOKEN) {
    return {remove: true};
  }
  if (typeof value === 'string') {
    if (value.includes(DEFAULT_PROJECT_ID_TOKEN)) {
      throw new Error(MISSING_PROJECT_ID_ERROR);
    }
    return {remove: false, value};
  }
  if (Array.isArray(value)) {
    const filtered = value.filter(item => {
      if (
        typeof item === 'string' &&
        item.includes(DEFAULT_PROJECT_ID_TOKEN) &&
        item !== DEFAULT_PROJECT_ID_TOKEN
      ) {
        throw new Error(MISSING_PROJECT_ID_ERROR);
      }
      return item !== DEFAULT_PROJECT_ID_TOKEN;
    });
    return filtered.length === 0
      ? {remove: true}
      : {remove: false, value: filtered};
  }
  return {remove: false, value};
}

interface TransportParameters extends Omit<GoogleAuthOptions, 'authClient'> {
  apiEndpoint: string;
  authClient?: GoogleAuth | AuthClient;
  baseUrl: string;
  customEndpoint?: boolean;
  email?: string;
  packageJson: PackageJson;
  projectIdRequired?: boolean;
  retryOptions: RetryOptions;
  scopes: string | string[];
  timeout?: number;
  token?: string;
  useAuthWithCustomEndpoint?: boolean;
  userAgent?: string;
  gaxiosInstance?: Gaxios;
  interceptors?: GaxiosInterceptor<GaxiosOptionsPrepared>[];
}

interface PackageJson {
  name: string;
  version: string;
}

export interface StorageTransportCallback<T> {
  (
    err: GaxiosError | null,
    data?: T | null,
    fullResponse?: GaxiosResponse,
  ): void;
}

/**
 * Builds a Gaxios `RetryConfig` from Storage `RetryOptions`.
 *
 * Converts `maxRetryDelay` and `totalTimeout` from seconds (Storage's documented
 * unit) to milliseconds (Gaxios's expected unit), and wraps `retryableErrorFn`
 * with attempt-cap, `noResponseRetries`, `totalTimeout`, and user-abort checks
 * because providing a custom `shouldRetry` replaces Gaxios's built-in checks.
 */
export function buildGaxiosRetryConfig(
  retryOptions: RetryOptions = {},
  reqMaxRetries?: number,
): RetryConfig {
  const isRetryDisabled =
    retryOptions.autoRetry === false ||
    retryOptions.idempotencyStrategy === IdempotencyStrategy.RetryNever;
  const rawMaxRetries = isRetryDisabled
    ? 0
    : (reqMaxRetries ?? retryOptions.maxRetries ?? MAX_RETRY_DEFAULT);
  const maxRetries = Math.max(0, rawMaxRetries);
  const maxRetryDelayMs =
    retryOptions.maxRetryDelay !== undefined
      ? Math.max(0, retryOptions.maxRetryDelay * 1000)
      : undefined;
  const totalTimeoutMs =
    retryOptions.totalTimeout !== undefined
      ? retryOptions.totalTimeout * 1000
      : undefined;
  const retryableErrorFn =
    retryOptions.retryableErrorFn || RETRYABLE_ERR_FN_DEFAULT;
  // Gaxios deep-clones `retryConfig` in `#prepareRequest` and mutates the copy
  // attached to `err.config.retryConfig`, so we read from `err.config.retryConfig`
  // when present and fall back to closure state (`localRetryAttempts` and
  // `retryConfig.timeOfFirstRequest`) if an error lacks it.
  let localRetryAttempts = 0;

  const retryConfig: RetryConfig = {
    retry: maxRetries,
    noResponseRetries: maxRetries,
    maxRetryDelay: maxRetryDelayMs,
    retryDelayMultiplier: retryOptions.retryDelayMultiplier,
    totalTimeout: totalTimeoutMs,
    timeOfFirstRequest: Date.now(),
    // Gaxios's getRetryConfig treats `maxRetryDelay: 0` as falsy and falls back
    // to `Number.MAX_SAFE_INTEGER`. Provide an immediate `retryBackoff` so a
    // configured 0s cap actually waits 0 ms between retries.
    ...(maxRetryDelayMs === 0 ? {retryBackoff: () => Promise.resolve()} : {}),
    shouldRetry: (err: GaxiosError): boolean => {
      if (isRetryDisabled || maxRetries <= 0) {
        return false;
      }

      const isTimeoutError =
        err?.code === 'TimeoutError' ||
        (err?.config?.signal?.reason as {name?: string} | undefined)?.name ===
          'TimeoutError';
      if (
        (err?.config?.signal?.aborted && !isTimeoutError) ||
        (err?.code === 'AbortError' && !isTimeoutError)
      ) {
        return false;
      }

      const config = err?.config?.retryConfig;
      const currentRetryAttempt = Math.max(
        config?.currentRetryAttempt ?? 0,
        localRetryAttempts,
      );
      const attemptLimit = err?.response
        ? (config?.retry ?? maxRetries)
        : (config?.noResponseRetries ?? config?.retry ?? maxRetries);
      if (currentRetryAttempt >= attemptLimit) {
        return false;
      }

      if (totalTimeoutMs !== undefined) {
        if (totalTimeoutMs <= 0) {
          return false;
        }
        const firstRequestTime =
          config?.timeOfFirstRequest ?? retryConfig.timeOfFirstRequest;
        const elapsed =
          firstRequestTime !== undefined ? Date.now() - firstRequestTime : 0;
        if (elapsed >= totalTimeoutMs) {
          return false;
        }
      }

      const willRetry = !!retryableErrorFn(err);
      if (willRetry) {
        localRetryAttempts += 1;
      }
      return willRetry;
    },
  };

  return retryConfig;
}

/**
 * Builds `async-retry` (`node-retry`) options from Storage `RetryOptions`.
 *
 * Converts `maxRetryDelay` and `totalTimeout` from seconds (Storage's
 * documented unit) to milliseconds, clamps `minTimeout <= maxTimeout` so
 * `maxRetryDelay: 0` does not throw, and sets `retries: 0` when retries are
 * disabled or `totalTimeout <= 0` (since `node-retry` treats `maxRetryTime: 0`
 * as `Infinity`).
 */
export function buildAsyncRetryOptions(
  retryOptions: RetryOptions = {},
  retriesOverride?: number,
): AsyncRetryOptions {
  const isRetryDisabled =
    retryOptions.autoRetry === false ||
    retryOptions.idempotencyStrategy === IdempotencyStrategy.RetryNever;
  const totalTimeoutMs =
    retryOptions.totalTimeout !== undefined
      ? retryOptions.totalTimeout * 1000
      : undefined;
  const isTimeoutExhausted =
    totalTimeoutMs !== undefined && totalTimeoutMs <= 0;
  const rawRetries =
    isRetryDisabled || isTimeoutExhausted
      ? 0
      : (retriesOverride ?? retryOptions.maxRetries ?? MAX_RETRY_DEFAULT);
  const retries = Math.max(0, rawRetries);
  const maxTimeoutMs =
    retryOptions.maxRetryDelay !== undefined
      ? Math.max(0, retryOptions.maxRetryDelay * 1000)
      : undefined;

  return {
    retries,
    ...(retryOptions.retryDelayMultiplier !== undefined
      ? {factor: retryOptions.retryDelayMultiplier}
      : {}),
    ...(maxTimeoutMs !== undefined
      ? {minTimeout: Math.min(1000, maxTimeoutMs), maxTimeout: maxTimeoutMs}
      : {}),
    ...(totalTimeoutMs !== undefined && totalTimeoutMs > 0
      ? {maxRetryTime: totalTimeoutMs}
      : {}),
  };
}

export class StorageTransport {
  authClient: GoogleAuth<AuthClient>;
  private providedUserAgent?: string;
  private packageJson: PackageJson;
  private retryOptions: RetryOptions;
  private baseUrl: string;
  private timeout?: number;
  private projectId?: string;
  private projectIdRequired: boolean;
  private customEndpoint: boolean;
  private useAuthWithCustomEndpoint: boolean;
  gaxiosInstance: Gaxios;
  private sharedInterceptors?: GaxiosInterceptor<GaxiosOptionsPrepared>[];
  private universeDomain: string;

  constructor(options: TransportParameters) {
    const configuredUniverse = normalizeUniverseDomain(options.universeDomain);
    this.universeDomain = configuredUniverse ?? DEFAULT_UNIVERSE;

    this.gaxiosInstance = options.gaxiosInstance || new Gaxios();
    this.sharedInterceptors = options.interceptors;
    if (options.authClient instanceof GoogleAuth) {
      this.authClient = options.authClient;
    } else {
      const authOptions = buildGoogleAuthOptions(
        {
          ...options,
          authClient: options.authClient,
        },
        configuredUniverse,
      );
      if (isUnsetProjectId(authOptions.projectId)) {
        delete authOptions.projectId;
      }
      this.authClient = new GoogleAuth(authOptions);
    }
    this.providedUserAgent = options.userAgent;
    this.packageJson = getPackageJSON();
    if (options.retryOptions) {
      if (EXPLICIT_IDEMPOTENCY_STRATEGY in options.retryOptions) {
        this.retryOptions = options.retryOptions;
      } else {
        const explicitIdempotencyStrategy =
          options.retryOptions.idempotencyStrategy !== undefined;
        if (Object.isExtensible(options.retryOptions)) {
          (options.retryOptions as RetryOptionsInternal)[
            EXPLICIT_IDEMPOTENCY_STRATEGY
          ] = explicitIdempotencyStrategy;
          this.retryOptions = options.retryOptions;
        } else {
          const retryOptions: RetryOptionsInternal = {
            ...options.retryOptions,
            [EXPLICIT_IDEMPOTENCY_STRATEGY]: explicitIdempotencyStrategy,
            retryableErrorFn:
              options.retryOptions.retryableErrorFn || RETRYABLE_ERR_FN_DEFAULT,
          };
          this.retryOptions = retryOptions;
        }
      }
    } else {
      const retryOptions: RetryOptionsInternal = {
        [EXPLICIT_IDEMPOTENCY_STRATEGY]: false,
        retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
      };
      this.retryOptions = retryOptions;
    }
    this.baseUrl = options.baseUrl;
    this.timeout = options.timeout;
    this.projectId = isUnsetProjectId(options.projectId)
      ? undefined
      : options.projectId;
    this.projectIdRequired = options.projectIdRequired !== false;
    this.customEndpoint = Boolean(options.customEndpoint);
    this.useAuthWithCustomEndpoint = Boolean(options.useAuthWithCustomEndpoint);
  }

  /**
   * Executes an authenticated HTTP request to the Cloud Storage API.
   *
   * Error contract:
   * - Without `callback` (`makeRequest<T>(reqOpts)`): resolves
   *   `Promise<GaxiosResponse<T>>` and rejects on setup or request errors.
   * - With `callback` (`makeRequest<T>(reqOpts, callback)`): invokes
   *   `callback(err, data, resp)` once and resolves `Promise<void>` on setup,
   *   request, or metadata-decoration errors (only rejecting if `callback`
   *   itself throws).
   */
  makeRequest<T>(reqOpts: StorageRequestOptions): Promise<GaxiosResponse<T>>;
  makeRequest<T>(
    reqOpts: StorageRequestOptions,
    callback: StorageTransportCallback<T>,
  ): Promise<void>;
  makeRequest<T>(
    reqOpts: StorageRequestOptions,
    callback?: StorageTransportCallback<T>,
  ): Promise<GaxiosResponse<T> | void>;
  async makeRequest<T>(
    reqOpts: StorageRequestOptions,
    callback?: StorageTransportCallback<T>,
  ): Promise<GaxiosResponse<T> | void> {
    let resp: GaxiosResponse<T>;
    let decoratedData: T | undefined;
    try {
      resp = await this.#executeRequest<T>(reqOpts);
      if (callback) {
        decoratedData = this.#decorateMetadata(resp);
      }
    } catch (e: unknown) {
      const err = this.#decorateError(e);
      if (callback) {
        callback(
          err as GaxiosError,
          null,
          (err as {response?: GaxiosResponse} | null | undefined)?.response,
        );
        return;
      }
      throw err;
    }

    if (callback) {
      callback(null, decoratedData, resp);
      return;
    }

    return resp;
  }

  async #executeRequest<T>(
    reqOpts: StorageRequestOptions,
  ): Promise<GaxiosResponse<T>> {
    // Snapshot retry configuration synchronously before any `await` so
    // concurrent mutations on `this.retryOptions` cannot race across awaits.
    let retryCount = 0;
    const retryConfig = buildGaxiosRetryConfig(
      this.retryOptions,
      reqOpts.retry === false ? 0 : reqOpts.maxRetries,
    );
    const baseShouldRetry = retryConfig.shouldRetry;
    if (baseShouldRetry) {
      retryConfig.shouldRetry = (err: GaxiosError): boolean => {
        const willRetry = Boolean(baseShouldRetry(err));
        if (willRetry) {
          retryCount++;
        }
        return willRetry;
      };
    }
    const explicitRetryConditional = isExplicitRetryConditional(
      this.retryOptions,
    );
    const isRetryAlways =
      this.retryOptions.idempotencyStrategy === IdempotencyStrategy.RetryAlways;

    const rawUrl = reqOpts.url?.toString() || '';
    const isRawAbsolute = this.#isValidUrl(rawUrl);
    const rawNormalizedUrl =
      !isRawAbsolute && !rawUrl.startsWith('/') ? `/${rawUrl}` : rawUrl;
    assertNoDotPathSegments(rawNormalizedUrl, isRawAbsolute);

    const useAuth = !this.customEndpoint || this.useAuthWithCustomEndpoint;
    if (useAuth) {
      await assertUniverseDomain(this.authClient, this.universeDomain);
    }

    const {urlString, queryParameters} = await this.#resolveProjectId(
      reqOpts,
      rawUrl,
      useAuth,
    );
    let isAbsolute = isRawAbsolute;
    let normalizedUrl = rawNormalizedUrl;
    if (urlString !== rawUrl) {
      isAbsolute = this.#isValidUrl(urlString);
      normalizedUrl =
        !isAbsolute && !urlString.startsWith('/') ? `/${urlString}` : urlString;
      assertNoDotPathSegments(normalizedUrl, isAbsolute);
    }

    if (reqOpts.multipart && Array.isArray(reqOpts.multipart)) {
      const boundary = '===============storage_multipart_boundary==';
      const chunks: Buffer[] = [];
      for (const part of reqOpts.multipart) {
        let contentType = 'application/octet-stream';
        if (part.headers) {
          if (typeof (part.headers as Headers).get === 'function') {
            contentType =
              (part.headers as Headers).get('content-type') || contentType;
          } else if (typeof part.headers === 'object') {
            const h = part.headers as unknown as Record<string, string>;
            contentType = h['Content-Type'] || h['content-type'] || contentType;
          }
        }
        chunks.push(
          Buffer.from(`--${boundary}\r\nContent-Type: ${contentType}\r\n\r\n`),
        );
        if (typeof part.content === 'string') {
          chunks.push(Buffer.from(part.content));
        } else if (Buffer.isBuffer(part.content)) {
          chunks.push(part.content);
        } else if (
          part.content &&
          typeof (part.content as {pipe?: unknown}).pipe === 'function'
        ) {
          const stream = part.content as import('stream').Readable;
          const streamChunks: Buffer[] = [];
          await new Promise<void>((resolve, reject) => {
            const onData = (chunk: Buffer | string | Uint8Array) => {
              streamChunks.push(
                Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk),
              );
            };
            const onEnd = () => {
              cleanup();
              resolve();
            };
            const onError = (err: Error) => {
              cleanup();
              reject(err);
            };
            const cleanup = () => {
              stream.removeListener('data', onData);
              stream.removeListener('end', onEnd);
              stream.removeListener('error', onError);
            };
            stream.on('data', onData);
            stream.once('end', onEnd);
            stream.once('error', onError);
            if (typeof stream.resume === 'function') {
              stream.resume();
            }
          });
          chunks.push(Buffer.concat(streamChunks));
        }
        chunks.push(Buffer.from('\r\n'));
      }
      chunks.push(Buffer.from(`--${boundary}--\r\n`));

      reqOpts.headers = reqOpts.headers || {};
      if (typeof (reqOpts.headers as Headers).set === 'function') {
        (reqOpts.headers as Headers).set(
          'Content-Type',
          `multipart/related; boundary="${boundary}"`,
        );
      } else {
        (reqOpts.headers as Record<string, string>)['Content-Type'] =
          `multipart/related; boundary="${boundary}"`;
      }
      reqOpts.body = Buffer.concat(chunks);
      delete reqOpts.multipart;
    }

    // Header Construction
    const headers = this.#prepareHeaders(reqOpts);

    // Interceptor Management
    const requestGaxiosInstance = reqOpts.interceptors
      ? new Gaxios({...this.gaxiosInstance.defaults})
      : this.gaxiosInstance;

    if (reqOpts.interceptors) {
      for (const inter of this.gaxiosInstance.interceptors.request.values()) {
        if (inter && !requestGaxiosInstance.interceptors.request.has(inter)) {
          requestGaxiosInstance.interceptors.request.add(inter);
        }
      }
      for (const inter of this.gaxiosInstance.interceptors.response.values()) {
        if (inter && !requestGaxiosInstance.interceptors.response.has(inter)) {
          requestGaxiosInstance.interceptors.response.add(inter);
        }
      }
    }

    if (this.sharedInterceptors) {
      for (const inter of this.sharedInterceptors) {
        if (!requestGaxiosInstance.interceptors.request.has(inter)) {
          requestGaxiosInstance.interceptors.request.add(inter);
        }
      }
    }

    if (reqOpts.interceptors) {
      for (const inter of reqOpts.interceptors) {
        requestGaxiosInstance.interceptors.request.add(inter);
      }
    }

    // Determine the base URL for the request
    const requestUrl = isAbsolute
      ? urlString
      : new URL(normalizedUrl, this.baseUrl).toString();

    let hasEtagInBody = !!(
      (reqOpts.body as {etag?: unknown})?.etag ||
      (reqOpts.data as {etag?: unknown})?.etag
    );
    if (
      !hasEtagInBody &&
      typeof reqOpts.body === 'string' &&
      reqOpts.body.includes('"etag"')
    ) {
      try {
        const parsed = JSON.parse(reqOpts.body);
        hasEtagInBody = Boolean(parsed && parsed.etag);
      } catch {
        hasEtagInBody = false;
      }
    }

    // Compute the final hasPrecondition flag
    const hasPrecondition = !!(
      isRetryAlways ||
      reqOpts.hasPrecondition ||
      queryParameters?.ifGenerationMatch !== undefined ||
      queryParameters?.ifMetagenerationMatch !== undefined ||
      queryParameters?.ifSourceGenerationMatch !== undefined ||
      hasEtagInBody
    );

    const isObjectDelete =
      (reqOpts.method || '').toUpperCase() === 'DELETE' &&
      /\/b\/[^/?]+\/o\/[^/?]+(?:\?|$)/.test(requestUrl);
    retryConfig.timeOfFirstRequest = Date.now();

    const hasDefinedQueryParams = Boolean(
      queryParameters &&
      Object.values(queryParameters).some(
        value =>
          value !== undefined && (!Array.isArray(value) || value.length > 0),
      ),
    );

    const baseRequestOpts = {
      retryConfig,
      ...reqOpts,
      queryParameters,
      hasPrecondition, // Pass flag to Gaxios / AuthClient options
      explicitRetryConditional,
      params: hasDefinedQueryParams ? queryParameters : undefined,
      paramsSerializer: this.#paramsSerializer,
      headers,
      url: requestUrl,
      timeout: reqOpts.timeout ?? this.timeout,
      validateStatus: (status: number): boolean => {
        const isResumable = !!(
          queryParameters?.uploadType === 'resumable' ||
          urlString.includes('uploadType=resumable')
        );
        return (
          (status >= 200 && status < 300) || (isResumable && status === 308)
        );
      },
    } as unknown as GaxiosOptions;

    const createNoContentResponse = <R>(
      resp: GaxiosResponse<R> | undefined,
      config: GaxiosOptionsPrepared,
    ): GaxiosResponse<R> => {
      const responseConfig = resp?.config || config;
      const respHeaders = resp?.headers || new Headers();
      if (typeof Response === 'function') {
        try {
          const noContent = new Response(null, {
            status: 204,
            statusText: 'No Content',
            headers: respHeaders as unknown as ConstructorParameters<
              typeof Headers
            >[0],
          });
          return Object.assign(noContent, {
            config: responseConfig,
            data: '' as unknown as R,
          }) as unknown as GaxiosResponse<R>;
        } catch {
          // Fall back if a mocked response provides non-standard headers.
        }
      }
      return {
        ...(resp || {}),
        config: responseConfig,
        headers: respHeaders,
        ok: true,
        status: 204,
        statusText: 'No Content',
        data: '' as unknown as R,
      } as GaxiosResponse<R>;
    };

    const executeWithRetryDelete404 = async <R>(
      requestOpts: GaxiosOptions,
      outerOpts?: GaxiosOptions,
      hasOuterGaxios = false,
      urlHasParams = false,
    ): Promise<GaxiosResponse<R>> => {
      try {
        const resp = await requestGaxiosInstance.request<R>(requestOpts);
        const isRetry =
          retryCount > 0 ||
          (outerOpts?.retryConfig?.currentRetryAttempt ?? 0) > 0 ||
          (resp?.config?.retryConfig?.currentRetryAttempt ?? 0) > 0;
        if (isRetry && isObjectDelete && resp.status === 404) {
          return createNoContentResponse(
            resp,
            resp.config || (requestOpts as GaxiosOptionsPrepared),
          );
        }
        return resp;
      } catch (err) {
        const gaxiosErr = err as GaxiosError<R>;
        const isRetry =
          retryCount > 0 ||
          (outerOpts?.retryConfig?.currentRetryAttempt ?? 0) > 0 ||
          (gaxiosErr?.config?.retryConfig?.currentRetryAttempt ?? 0) > 0;
        const status = gaxiosErr?.response?.status ?? gaxiosErr?.status;
        if (isRetry && isObjectDelete && status === 404) {
          return createNoContentResponse(
            gaxiosErr.response,
            gaxiosErr.config || (requestOpts as GaxiosOptionsPrepared),
          );
        }
        if (
          hasOuterGaxios &&
          outerOpts &&
          err &&
          typeof err === 'object' &&
          'config' in err &&
          gaxiosErr.config
        ) {
          gaxiosErr.config.retryConfig = outerOpts.retryConfig;
          gaxiosErr.config.retry = outerOpts.retry;
          if (urlHasParams && !gaxiosErr.config.params && outerOpts.params) {
            gaxiosErr.config.params = outerOpts.params;
          }
        }
        throw err;
      }
    };

    if (!useAuth) {
      return executeWithRetryDelete404<T>(baseRequestOpts);
    }

    return this.authClient.request<T>({
      adapter: async <R>(
        opts: GaxiosOptions,
        defaultAdapter?: (
          config: GaxiosOptionsPrepared,
        ) => Promise<GaxiosResponse>,
      ) => {
        const urlHasParams = opts.url
          ? opts.url.toString() !== requestUrl
          : false;
        // Only suppress inner Gaxios retries when an outer Gaxios instance is
        // driving this adapter (indicated by Gaxios passing `defaultAdapter`).
        // Custom authClient wrappers that invoke `opts.adapter(opts)` directly
        // rely on `requestGaxiosInstance` to perform the retry loop.
        const hasOuterGaxios = typeof defaultAdapter === 'function';
        const innerOpts = {
          ...opts,
          adapter: undefined,
          ...(hasOuterGaxios ? {retry: false, retryConfig: undefined} : {}),
          params: urlHasParams ? undefined : opts.params,
        };
        return executeWithRetryDelete404<R>(
          innerOpts,
          opts,
          hasOuterGaxios,
          urlHasParams,
        );
      },
      ...baseRequestOpts,
    });
  }

  async #resolveProjectId(
    reqOpts: StorageRequestOptions,
    rawUrl: string,
    useAuth: boolean,
  ): Promise<{urlString: string; queryParameters?: StorageQueryParameters}> {
    const queryParameters = reqOpts.queryParameters
      ? {...reqOpts.queryParameters}
      : undefined;
    let urlString = rawUrl;

    const hasProjectParamPlaceholder = Boolean(
      queryParameters &&
      'project' in queryParameters &&
      isUnsetProjectId(queryParameters.project),
    );
    const hasUrlToken =
      urlString.includes(DEFAULT_PROJECT_ID_TOKEN) ||
      urlString.includes(ENCODED_PROJECT_ID_TOKEN);
    const hasParamToken = Boolean(
      queryParameters && Object.values(queryParameters).some(hasProjectIdToken),
    );

    const explicitReqProjectId = isUnsetProjectId(reqOpts.projectId)
      ? undefined
      : reqOpts.projectId;
    // Use ?? so falsy invalid values (e.g. 0 or false from untyped JS callers)
    // are rejected instead of silently falling back to this.projectId.
    let projectId = explicitReqProjectId ?? this.projectId;
    const usesProjectIdPlaceholder =
      hasProjectParamPlaceholder || hasUrlToken || hasParamToken;
    const needsProjectId = this.projectIdRequired || usesProjectIdPlaceholder;

    let encodedProjectId: string | undefined;
    if (projectId === undefined && useAuth && needsProjectId) {
      const detected = await this.authClient.getProjectId();
      if (!isUnsetProjectId(detected)) {
        if (usesProjectIdPlaceholder) {
          encodedProjectId = encodeProjectIdPathSegment(detected);
        }
        this.projectId = detected;
        projectId = detected;
      }
    }

    if (projectId !== undefined) {
      const encoded = usesProjectIdPlaceholder
        ? (encodedProjectId ?? encodeProjectIdPathSegment(projectId))
        : undefined;
      if (hasUrlToken) {
        urlString = urlString
          .split(DEFAULT_PROJECT_ID_TOKEN)
          .join(encoded!)
          .split(ENCODED_PROJECT_ID_TOKEN)
          .join(encoded!);
      }
      if (hasProjectParamPlaceholder && queryParameters) {
        queryParameters.project = String(projectId);
      }
      if (hasParamToken && queryParameters) {
        for (const [key, value] of Object.entries(queryParameters)) {
          if (hasProjectIdToken(value)) {
            (queryParameters as Record<string, unknown>)[key] =
              replaceProjectIdToken(value, String(projectId));
          }
        }
      }
      return {urlString, queryParameters};
    }

    if (hasProjectParamPlaceholder && queryParameters) {
      delete queryParameters.project;
    }
    if (hasParamToken && queryParameters) {
      for (const [key, value] of Object.entries(queryParameters)) {
        if (!hasProjectIdToken(value)) {
          continue;
        }
        const stripped = stripOrRejectParamToken(value);
        if (stripped.remove) {
          delete queryParameters[key];
        } else {
          (queryParameters as Record<string, unknown>)[key] = stripped.value;
        }
      }
    }
    if (hasUrlToken) {
      const isAbs = this.#isValidUrl(urlString);
      const parsed = isAbs
        ? new URL(urlString)
        : new URL(
            urlString.startsWith('/') ? urlString : `/${urlString}`,
            this.baseUrl,
          );
      const entries = [...parsed.searchParams.entries()];
      const remaining = entries.filter(
        ([, value]) => value !== DEFAULT_PROJECT_ID_TOKEN,
      );
      if (remaining.length !== entries.length) {
        parsed.search = '';
        for (const [k, v] of remaining) {
          parsed.searchParams.append(k, v);
        }
        urlString = isAbs
          ? parsed.toString()
          : `${parsed.pathname}${parsed.search}${parsed.hash}`;
      }
      if (
        urlString.includes(DEFAULT_PROJECT_ID_TOKEN) ||
        urlString.includes(ENCODED_PROJECT_ID_TOKEN)
      ) {
        throw new Error(MISSING_PROJECT_ID_ERROR);
      }
    }
    return {urlString, queryParameters};
  }

  // Helper to enrich GaxiosError objects with legacy ApiError properties and troubleshooting hints
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  #decorateError(err: any) {
    try {
      let decorated = err;
      if (decorated && typeof decorated === 'object') {
        const resolvedCode =
          decorated.response?.status || decorated.status || decorated.code;
        if (resolvedCode !== undefined && decorated.code !== resolvedCode) {
          decorated = setErrorProperty(decorated, 'code', resolvedCode);
        }
        if (decorated.response?.data?.error) {
          const apiError = decorated.response.data.error;
          let message: string | undefined;
          if (typeof apiError === 'string') {
            message = apiError;
          } else if (apiError && typeof apiError === 'object') {
            if (typeof apiError.message === 'string') {
              message = apiError.message;
            } else if (
              apiError.message &&
              typeof apiError.message === 'object'
            ) {
              if (apiError.message.error?.message) {
                message = apiError.message.error.message;
              } else if (apiError.message.message) {
                message = apiError.message.message;
              } else {
                try {
                  message = JSON.stringify(apiError.message);
                } catch {
                  // Leave err.message unchanged for non-serializable objects.
                }
              }
            }
            if (apiError.errors) {
              decorated = setErrorProperty(
                decorated,
                'errors',
                apiError.errors,
              );
            }
          }
          if (message !== undefined) {
            decorated = setErrorProperty(decorated, 'message', message, false);
          }
        }
      }
      return augmentError(decorated);
    } catch {
      // Best-effort enrichment; never suppress the original failure.
    }
    return err;
  }

  // Helper to decorate plain JSON objects with metadata for backward-compatibility callbacks
  #decorateMetadata<T>(resp: GaxiosResponse<T>): T {
    const data = resp?.data;
    const isPlainObject = (obj: unknown): boolean =>
      obj !== null &&
      typeof obj === 'object' &&
      !(obj instanceof Buffer) &&
      !(typeof (obj as {on?: unknown}).on === 'function') &&
      !Array.isArray(obj);

    if (isPlainObject(data)) {
      Object.defineProperties(data, {
        headers: {
          value: resp.headers,
          writable: true,
          configurable: true,
          enumerable: false,
        },
        status: {
          value: resp.status,
          writable: true,
          configurable: true,
          enumerable: false,
        },
      });
      return data;
    }

    const isBufferOrStream =
      data instanceof Buffer ||
      (data !== null &&
        typeof data === 'object' &&
        typeof (data as {on?: unknown}).on === 'function');

    if (isBufferOrStream) {
      return data;
    }

    return resp as unknown as T;
  }

  #prepareHeaders(reqOpts: StorageRequestOptions): Record<string, string> {
    const {headers} = decorateHeaders(reqOpts.headers, {
      idempotencyToken: reqOpts.invocationId,
      gcclGcsCmd: reqOpts[GCCL_GCS_CMD_KEY],
      packageJson: this.packageJson,
      providedUserAgent: this.providedUserAgent,
    });

    const hasContentType = Object.keys(headers).some(
      k => k.toLowerCase() === 'content-type',
    );
    if (!hasContentType && reqOpts.body && typeof reqOpts.body === 'string') {
      try {
        JSON.parse(reqOpts.body);
        headers['Content-Type'] = 'application/json';
      } catch {
        // Not a JSON string, leave Content-Type unset
      }
    }

    return headers;
  }

  #isValidUrl(url: string): boolean {
    try {
      return Boolean(new URL(url));
    } catch {
      return false;
    }
  }

  /**
   * Serializes query parameters into a string.
   * Specifically handles arrays by appending each value individually
   * to satisfy GCS "repeated key" requirements (e.g., for IAM permissions).
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  #paramsSerializer = (params: Record<string, any>): string => {
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined) continue;

      if (Array.isArray(value)) {
        value.forEach(v => searchParams.append(key, String(v)));
      } else {
        searchParams.set(key, String(value));
      }
    }
    return searchParams.toString();
  };
}
