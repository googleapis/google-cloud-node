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

import {
  Gaxios,
  GaxiosError,
  GaxiosInterceptor,
  GaxiosOptions,
  GaxiosOptionsPrepared,
  GaxiosResponse,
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
  IdempotencyStrategy,
  RETRYABLE_ERR_FN_DEFAULT,
  RetryOptions,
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
}

const DEFAULT_PROJECT_ID_TOKEN = '{{projectId}}';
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
      if (authOptions.projectId === DEFAULT_PROJECT_ID_TOKEN) {
        delete authOptions.projectId;
      }
      this.authClient = new GoogleAuth(authOptions);
    }
    this.providedUserAgent = options.userAgent;
    this.packageJson = getPackageJSON();
    this.retryOptions = {
      ...options.retryOptions,
      retryableErrorFn:
        options.retryOptions?.retryableErrorFn || RETRYABLE_ERR_FN_DEFAULT,
    };
    this.baseUrl = options.baseUrl;
    this.timeout = options.timeout;
    this.projectId =
      options.projectId === DEFAULT_PROJECT_ID_TOKEN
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
      this.retryOptions.idempotencyStrategy ===
        IdempotencyStrategy.RetryAlways ||
      reqOpts.hasPrecondition ||
      queryParameters?.ifGenerationMatch !== undefined ||
      queryParameters?.ifMetagenerationMatch !== undefined ||
      queryParameters?.ifSourceGenerationMatch !== undefined ||
      hasEtagInBody
    );

    const isRetryDisabled =
      this.retryOptions.autoRetry === false ||
      this.retryOptions.idempotencyStrategy ===
        IdempotencyStrategy.RetryNever ||
      reqOpts.retry === false;
    const maxRetries = isRetryDisabled
      ? 0
      : (reqOpts.maxRetries ?? this.retryOptions.maxRetries ?? 3);

    const hasDefinedQueryParams = Boolean(
      queryParameters &&
      Object.values(queryParameters).some(
        value =>
          value !== undefined && (!Array.isArray(value) || value.length > 0),
      ),
    );

    const baseRequestOpts = {
      retryConfig: {
        retry: maxRetries,
        noResponseRetries: maxRetries,
        maxRetryDelay: this.retryOptions.maxRetryDelay,
        retryDelayMultiplier: this.retryOptions.retryDelayMultiplier,
        totalTimeout: this.retryOptions.totalTimeout,
        shouldRetry: (err: GaxiosError) =>
          !isRetryDisabled &&
          (err?.config?.retryConfig?.currentRetryAttempt ?? 0) < maxRetries &&
          !!this.retryOptions.retryableErrorFn?.(err),
      },
      ...reqOpts,
      queryParameters,
      hasPrecondition, // Pass flag to Gaxios / AuthClient options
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

    if (!useAuth) {
      return requestGaxiosInstance.request<T>(baseRequestOpts);
    }

    return this.authClient.request<T>({
      adapter: async (opts: GaxiosOptions) => {
        const urlHasParams = opts.url
          ? opts.url.toString() !== requestUrl
          : false;
        const innerOpts = {
          ...opts,
          adapter: undefined,
          params: urlHasParams ? undefined : opts.params,
        };
        return requestGaxiosInstance.request(innerOpts);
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
      (queryParameters.project === undefined ||
        queryParameters.project === null ||
        queryParameters.project === '' ||
        queryParameters.project === DEFAULT_PROJECT_ID_TOKEN),
    );
    const hasUrlToken =
      urlString.includes(DEFAULT_PROJECT_ID_TOKEN) ||
      urlString.includes(ENCODED_PROJECT_ID_TOKEN);
    const hasParamToken = Boolean(
      queryParameters && Object.values(queryParameters).some(hasProjectIdToken),
    );

    const explicitReqProjectId =
      reqOpts.projectId && reqOpts.projectId !== DEFAULT_PROJECT_ID_TOKEN
        ? reqOpts.projectId
        : undefined;
    let projectId = explicitReqProjectId || this.projectId;
    const needsProjectId =
      this.projectIdRequired ||
      hasProjectParamPlaceholder ||
      hasUrlToken ||
      hasParamToken;

    if (!projectId && useAuth && needsProjectId) {
      const detected = await this.authClient.getProjectId();
      if (detected) {
        this.projectId = detected;
        projectId = detected;
      }
    }

    if (projectId) {
      if (hasProjectParamPlaceholder && queryParameters) {
        queryParameters.project = projectId;
      }
      if (hasUrlToken) {
        const encoded = projectId.split(':').map(encodeURIComponent).join(':');
        urlString = urlString
          .split(DEFAULT_PROJECT_ID_TOKEN)
          .join(encoded)
          .split(ENCODED_PROJECT_ID_TOKEN)
          .join(encoded);
      }
      if (hasParamToken && queryParameters) {
        for (const [key, value] of Object.entries(queryParameters)) {
          if (hasProjectIdToken(value)) {
            (queryParameters as Record<string, unknown>)[key] =
              replaceProjectIdToken(value, projectId);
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
