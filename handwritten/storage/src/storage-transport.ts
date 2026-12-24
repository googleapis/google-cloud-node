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
  buildGoogleAuthOptions,
  normalizeUniverseDomain,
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

interface TransportParameters extends Omit<GoogleAuthOptions, 'authClient'> {
  apiEndpoint: string;
  authClient?: GoogleAuth | AuthClient;
  baseUrl: string;
  email?: string;
  packageJson: PackageJson;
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
  private useAuthWithCustomEndpoint?: boolean;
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
      this.authClient = new GoogleAuth(
        buildGoogleAuthOptions(
          {
            ...options,
            authClient: options.authClient,
          },
          configuredUniverse,
        ),
      );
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
    this.projectId = options.projectId;
    this.useAuthWithCustomEndpoint = options.useAuthWithCustomEndpoint;
  }

  /**
   * @private
   * @internal
   */
  getRetryOptions_(): RetryOptions {
    return this.retryOptions;
  }

  /**
   * @private
   * @internal
   */
  updateRetryOptions_(retryOptions: Partial<RetryOptionsInternal>): void {
    Object.assign(this.retryOptions, retryOptions);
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
      reqOpts.maxRetries,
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

    const urlString = reqOpts.url?.toString() || '';
    const isAbsolute = this.#isValidUrl(urlString);
    const normalizedUrl =
      !isAbsolute && !urlString.startsWith('/') ? `/${urlString}` : urlString;
    assertNoDotPathSegments(normalizedUrl, isAbsolute);

    await assertUniverseDomain(this.authClient, this.universeDomain);

    // Project ID Resolution
    if (!this.projectId) {
      this.projectId =
        reqOpts.projectId || (await this.authClient.getProjectId());
    }

    if (reqOpts.queryParameters && 'project' in reqOpts.queryParameters) {
      reqOpts.queryParameters.project = this.projectId;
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
      ? new Gaxios()
      : this.gaxiosInstance;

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
      reqOpts.queryParameters?.ifGenerationMatch !== undefined ||
      reqOpts.queryParameters?.ifMetagenerationMatch !== undefined ||
      reqOpts.queryParameters?.ifSourceGenerationMatch !== undefined ||
      hasEtagInBody
    );

    const isObjectDelete =
      (reqOpts.method || '').toUpperCase() === 'DELETE' &&
      /\/b\/[^/?]+\/o\/[^/?]+(?:\?|$)/.test(requestUrl);
    retryConfig.timeOfFirstRequest = Date.now();

    const createNoContentResponse = (
      resp: GaxiosResponse<T> | undefined,
      config: GaxiosOptionsPrepared,
    ): GaxiosResponse<T> => {
      const responseConfig = resp?.config || config;
      const headers = resp?.headers || new Headers();
      if (typeof Response === 'function') {
        try {
          const noContent = new Response(null, {
            status: 204,
            statusText: 'No Content',
            headers: headers as unknown as ConstructorParameters<
              typeof Headers
            >[0],
          });
          return Object.assign(noContent, {
            config: responseConfig,
            data: '' as unknown as T,
          }) as unknown as GaxiosResponse<T>;
        } catch {
          // Fall back if a mocked response provides non-standard headers.
        }
      }
      return {
        ...(resp || {}),
        config: responseConfig,
        headers,
        ok: true,
        status: 204,
        statusText: 'No Content',
        data: '' as unknown as T,
      } as GaxiosResponse<T>;
    };

    return this.authClient.request<T>({
      adapter: async (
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
        try {
          const resp = await requestGaxiosInstance.request<T>(innerOpts);
          const isRetry =
            retryCount > 0 || (opts.retryConfig?.currentRetryAttempt ?? 0) > 0;
          if (isRetry && isObjectDelete && resp.status === 404) {
            return createNoContentResponse(
              resp,
              innerOpts as GaxiosOptionsPrepared,
            );
          }
          return resp;
        } catch (err) {
          const gaxiosErr = err as GaxiosError<T>;
          const isRetry =
            retryCount > 0 ||
            (opts.retryConfig?.currentRetryAttempt ?? 0) > 0 ||
            (gaxiosErr?.config?.retryConfig?.currentRetryAttempt ?? 0) > 0;
          const status = gaxiosErr?.response?.status ?? gaxiosErr?.status;
          if (isRetry && isObjectDelete && status === 404) {
            return createNoContentResponse(
              gaxiosErr.response,
              gaxiosErr.config || (innerOpts as GaxiosOptionsPrepared),
            );
          }
          if (
            hasOuterGaxios &&
            err &&
            typeof err === 'object' &&
            'config' in err &&
            gaxiosErr.config
          ) {
            gaxiosErr.config.retryConfig = opts.retryConfig;
            gaxiosErr.config.retry = opts.retry;
            if (urlHasParams && !gaxiosErr.config.params && opts.params) {
              gaxiosErr.config.params = opts.params;
            }
          }
          throw err;
        }
      },
      retryConfig,
      ...reqOpts,
      hasPrecondition, // Pass flag to Gaxios / AuthClient options
      explicitRetryConditional,
      params: reqOpts.queryParameters,
      paramsSerializer: this.#paramsSerializer,
      headers,
      url: requestUrl,
      timeout: this.timeout,
      validateStatus: (status: number): boolean => {
        const isResumable = !!(
          reqOpts.queryParameters?.uploadType === 'resumable' ||
          reqOpts.url?.toString().includes('uploadType=resumable')
        );
        return (
          (status >= 200 && status < 300) || (isResumable && status === 308)
        );
      },
    } as unknown as GaxiosOptions);
  }

  // Helper to enrich GaxiosError objects with legacy ApiError properties
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  #decorateError(err: any) {
    try {
      if (err && typeof err === 'object') {
        const code = err.response?.status || err.status || err.code;
        if (code !== undefined && err.code !== code) {
          try {
            err.code = code;
          } catch {
            // Best-effort enrichment for read-only/frozen error objects.
          }
        }
        if (err.response?.data?.error) {
          const apiError = err.response.data.error;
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
              try {
                err.errors = apiError.errors;
              } catch {
                // Best-effort enrichment for read-only/frozen error objects.
              }
            }
          }
          if (message !== undefined) {
            try {
              err.message = message;
            } catch {
              // Best-effort enrichment for read-only/frozen error objects.
            }
          }
        }
      }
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
