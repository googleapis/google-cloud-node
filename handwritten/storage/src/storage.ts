// Copyright 2019 Google LLC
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

import {paginator} from '@google-cloud/paginator';
import {promisifyAll} from '@google-cloud/promisify';
import {Readable} from 'stream';

import {Bucket, BucketMetadata} from './bucket.js';
import {Channel} from './channel.js';
import {File} from './file.js';
import {
  encodeProjectIdPathSegment,
  isUnsetProjectId,
  normalize,
  PROTOCOL_REGEX,
  resolveConfiguredUniverseDomain,
  resolveProjectIdPathSegment,
  sanitizeEndpoint,
} from './util.js';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import {getPackageJSON} from './package-json-helper.cjs';
import {HmacKey, HmacKeyMetadata, HmacKeyOptions} from './hmacKey.js';
import {
  CRC32CValidatorGenerator,
  CRC32C_DEFAULT_VALIDATOR_GENERATOR,
} from './crc32c.js';
import {
  AuthClient,
  DEFAULT_UNIVERSE,
  GoogleAuth,
  GoogleAuthOptions,
} from 'google-auth-library';
import {
  StorageQueryParameters,
  StorageRequestOptions,
  StorageTransport,
} from './storage-transport.js';
import {
  GaxiosError,
  GaxiosInterceptor,
  GaxiosOptions,
  GaxiosOptionsPrepared,
} from 'gaxios';

export interface GetServiceAccountOptions {
  userProject?: string;
  projectIdentifier?: string;
}
export interface ServiceAccount {
  emailAddress?: string;
  kind?: string;
  [key: string]: string | undefined;
}
export type GetServiceAccountResponse = [ServiceAccount, unknown];
export interface GetServiceAccountCallback {
  (
    err: Error | null,
    serviceAccount?: ServiceAccount,
    apiResponse?: unknown,
  ): void;
}

export interface CreateBucketQuery {
  enableObjectRetention: boolean;
  predefinedAcl?:
    | 'authenticatedRead'
    | 'private'
    | 'projectPrivate'
    | 'publicRead'
    | 'publicReadWrite';
  predefinedDefaultObjectAcl?:
    | 'authenticatedRead'
    | 'bucketOwnerFullControl'
    | 'bucketOwnerRead'
    | 'private'
    | 'projectPrivate'
    | 'publicRead';
  project: string;
  projection?: 'full' | 'noAcl';
  userProject: string;
}

export enum IdempotencyStrategy {
  RetryAlways,
  RetryConditional,
  RetryNever,
}

/**
 * @private
 * @internal
 */
export const EXPLICIT_IDEMPOTENCY_STRATEGY = Symbol.for(
  'explicitIdempotencyStrategy',
);

export interface RetryOptions {
  retryDelayMultiplier?: number;
  totalTimeout?: number;
  maxRetryDelay?: number;
  autoRetry?: boolean;
  maxRetries?: number;
  retryableErrorFn?: (err: GaxiosError) => boolean;
  idempotencyStrategy?: IdempotencyStrategy;
}

/**
 * @private
 * @internal
 */
export interface RetryOptionsInternal extends RetryOptions {
  [EXPLICIT_IDEMPOTENCY_STRATEGY]?: boolean;
}

/**
 * @private
 * @internal
 */
export function isExplicitIdempotencyStrategy(
  retryOptions?: RetryOptions,
): boolean {
  return Boolean(
    (retryOptions as RetryOptionsInternal | undefined)?.[
      EXPLICIT_IDEMPOTENCY_STRATEGY
    ],
  );
}

/**
 * @private
 * @internal
 */
export function isExplicitRetryConditional(
  retryOptions?: RetryOptions,
): boolean {
  return (
    retryOptions?.idempotencyStrategy ===
      IdempotencyStrategy.RetryConditional &&
    isExplicitIdempotencyStrategy(retryOptions)
  );
}

export interface PreconditionOptions {
  ifGenerationMatch?: number | string;
  ifGenerationNotMatch?: number | string;
  ifMetagenerationMatch?: number | string;
  ifMetagenerationNotMatch?: number | string;
}

export interface StorageOptions extends Omit<GoogleAuthOptions, 'authClient'> {
  /**
   * The API endpoint of the service used to make requests.
   * Defaults to `storage.googleapis.com` (or `storage.<universeDomain>` when
   * a non-default universe domain is configured).
   *
   * This option overrides only the Storage API request endpoint and does not
   * configure `universeDomain` (nor update IAM signing endpoints,
   * virtual-hosted signed URL hosts, or Pub/Sub notification topic prefixes
   * for non-default universes). To target a non-default universe, set
   * `universeDomain` or the `GOOGLE_CLOUD_UNIVERSE_DOMAIN` environment
   * variable.
   */
  apiEndpoint?: string;
  /**
   * An API key to use, optional. Cannot be used with `credentials`.
   * Specifying `universeDomain` explicitly is recommended; if omitted, it
   * defaults to `GOOGLE_CLOUD_UNIVERSE_DOMAIN` if set, or `'googleapis.com'`.
   */
  apiKey?: string;
  crc32cGenerator?: CRC32CValidatorGenerator;
  retryOptions?: RetryOptions;
  authClient?: AuthClient | GoogleAuth;
  interceptors_?: GaxiosInterceptor<GaxiosOptionsPrepared>[];
  email?: string;
  token?: string;
  timeout?: number; // http.request.options.timeout
  userAgent?: string;
  useAuthWithCustomEndpoint?: boolean;
  /**
   * The default service domain for a given Cloud universe.
   * Defaults to the `GOOGLE_CLOUD_UNIVERSE_DOMAIN` environment variable if set
   * to a non-empty value, or `'googleapis.com'`.
   */
  universeDomain?: string;
}

export interface BucketOptions {
  crc32cGenerator?: CRC32CValidatorGenerator;
  kmsKeyName?: string;
  preconditionOpts?: PreconditionOptions;
  userProject?: string;
  generation?: number;
  softDeleted?: boolean;
}

export interface Cors {
  maxAgeSeconds?: number;
  method?: string[];
  origin?: string[];
  responseHeader?: string[];
}

interface Versioning {
  enabled: boolean;
}

/**
 * Custom placement configuration.
 * Initially used for dual-region buckets.
 **/
export interface CustomPlacementConfig {
  dataLocations?: string[];
}

export interface AutoclassConfig {
  enabled?: boolean;
  terminalStorageClass?: 'NEARLINE' | 'ARCHIVE';
}

export interface CreateBucketRequest extends BucketMetadata {
  archive?: boolean;
  coldline?: boolean;
  dataLocations?: string[];
  dra?: boolean;
  enableObjectRetention?: boolean;
  multiRegional?: boolean;
  nearline?: boolean;
  predefinedAcl?:
    | 'authenticatedRead'
    | 'private'
    | 'projectPrivate'
    | 'publicRead'
    | 'publicReadWrite';
  predefinedDefaultObjectAcl?:
    | 'authenticatedRead'
    | 'bucketOwnerFullControl'
    | 'bucketOwnerRead'
    | 'private'
    | 'projectPrivate'
    | 'publicRead';
  projection?: 'full' | 'noAcl';
  regional?: boolean;
  requesterPays?: boolean;
  rpo?: string;
  standard?: boolean;
  storageClass?: string;
  userProject?: string;
  versioning?: Versioning;
}

export type CreateBucketResponse = [Bucket, unknown];

export interface BucketCallback {
  (err: Error | null, bucket?: Bucket | null, apiResponse?: unknown): void;
}

export type GetBucketsResponse = [Bucket[], unknown];
export interface GetBucketsCallback {
  (
    err: Error | null,
    buckets: Bucket[],
    nextQuery?: {},
    apiResponse?: unknown,
  ): void;
}
export interface GetBucketsRequest {
  prefix?: string;
  project?: string;
  autoPaginate?: boolean;
  maxApiCalls?: number;
  maxResults?: number;
  pageToken?: string;
  userProject?: string;
  softDeleted?: boolean;
  generation?: number;
  returnPartialSuccess?: boolean;
}

export interface HmacKeyResourceResponse {
  metadata: HmacKeyMetadata;
  secret: string;
  kind: string;
}

export type CreateHmacKeyResponse = [HmacKey, string, HmacKeyResourceResponse];

export interface CreateHmacKeyOptions {
  projectId?: string;
  userProject?: string;
}

export interface CreateHmacKeyCallback {
  (
    err: Error | null,
    hmacKey?: HmacKey | null,
    secret?: string | null,
    apiResponse?: HmacKeyResourceResponse,
  ): void;
}

export interface GetHmacKeysOptions {
  projectId?: string;
  serviceAccountEmail?: string;
  showDeletedKeys?: boolean;
  autoPaginate?: boolean;
  maxApiCalls?: number;
  maxResults?: number;
  pageToken?: string;
  userProject?: string;
}

export interface GetHmacKeysCallback {
  (
    err: Error | null,
    hmacKeys: HmacKey[] | null,
    nextQuery?: {},
    apiResponse?: unknown,
  ): void;
}

export enum ExceptionMessages {
  EXPIRATION_DATE_INVALID = 'The expiration date provided was invalid.',
  EXPIRATION_DATE_PAST = 'An expiration date cannot be in the past.',
}

export enum StorageExceptionMessages {
  BUCKET_NAME_REQUIRED = 'A bucket name is needed to use Cloud Storage.',
  BUCKET_NAME_REQUIRED_CREATE = 'A name is required to create a bucket.',
  HMAC_SERVICE_ACCOUNT = 'The first argument must be a service account email to create an HMAC key.',
  HMAC_ACCESS_ID = 'An access ID is needed to create an HmacKey object.',
}

export type GetHmacKeysResponse = [HmacKey[]];

export {PROTOCOL_REGEX};

/**
 * Default behavior: Automatically retry retriable server errors.
 *
 * @const {boolean}
 */
export const AUTO_RETRY_DEFAULT = true;

/**
 * Default behavior: Only attempt to retry retriable errors 3 times.
 *
 * @const {number}
 */
export const MAX_RETRY_DEFAULT = 3;

/**
 * Default behavior: Wait twice as long as previous retry before retrying.
 *
 * @const {number}
 */
export const RETRY_DELAY_MULTIPLIER_DEFAULT = 2;

/**
 * Default behavior: If the operation doesn't succeed after 600 seconds,
 *  stop retrying.
 *
 * @const {number}
 */
export const TOTAL_TIMEOUT_DEFAULT = 600;

/**
 * Default behavior: Wait no more than 64 seconds between retries.
 *
 * @const {number}
 */
export const MAX_RETRY_DELAY_DEFAULT = 64;

/**
 * Default behavior: Retry common object operations (insert, delete, and
 * metadata patch) without preconditions, and retry other conditionally
 * idempotent operations only when preconditions are set. Explicitly setting
 * `IdempotencyStrategy.RetryConditional` restores precondition-only retries
 * for all conditionally idempotent operations.
 *
 * @const {enum}
 * @private
 */
const IDEMPOTENCY_STRATEGY_DEFAULT = IdempotencyStrategy.RetryConditional;

/**
 * Returns true if the API request should be retried, given the error that was
 * given the first time the request was attempted.
 * @const
 * @param {error} err - The API error to check if it is appropriate to retry.
 * @return {boolean} True if the API request should be retried, false otherwise.
 */
/**
 * Checks if the error represents a transient network, status code, or stream closure error.
 * @private
 */
export function isTransientError(err: GaxiosError): boolean {
  const status = err.response?.status;
  const errCode = err.code?.toString().toUpperCase() || '';
  const rawMessage =
    typeof err.message === 'string'
      ? err.message
      : typeof err.message === 'object' && err.message !== null
        ? (err.message as {error?: {message?: string}; message?: string}).error
            ?.message ||
          (err.message as {error?: {message?: string}; message?: string})
            .message ||
          JSON.stringify(err.message)
        : String(err.message || '');
  const message = rawMessage.toLowerCase();

  // Immediate exit for non-retryable status codes
  if (status && [401, 405, 412].includes(status)) return false;

  const gcsErrors =
    (
      err.response?.data as {
        error?: {errors?: Array<{reason?: string}>};
      }
    )?.error?.errors || [];
  const hasRateLimitReason = gcsErrors.some(
    e =>
      e?.reason &&
      ['rateLimitExceeded', 'userRateLimitExceeded'].includes(e.reason),
  );
  if (hasRateLimitReason) return true;

  // Unified HTTP Status Codes
  const retryableCodes = [408, 429, 500, 502, 503, 504];
  if (status && retryableCodes.includes(status)) return true;
  if (retryableCodes.includes(Number(errCode))) return true;

  // Standard Node.js Connection / DNS Errors
  const connectionErrors = [
    'ECONNRESET',
    'EPIPE',
    'ETIMEDOUT',
    'EADDRINUSE',
    'ECONNREFUSED',
    'ENOTFOUND',
    'ENETUNREACH',
    'EAI_AGAIN',
  ];
  if (
    connectionErrors.includes(errCode) ||
    message.includes('socket hang up')
  ) {
    return true;
  }

  // Handle malformed responses, stream closures, or cancellations
  if (
    message.includes('unexpected end of json input') ||
    message.includes('unexpected token') ||
    message.includes('operation was aborted') ||
    message.includes('unexpected connection closure')
  ) {
    return true;
  }

  return false;
}

/**
 * Evaluates request configurations to determine if the request is idempotent and safe to retry.
 * @private
 */
export function isRequestIdempotent(
  config: GaxiosOptions | StorageRequestOptions | Record<string, unknown>,
): boolean {
  const method = ((config.method as string) || 'GET').toUpperCase();
  const url = config.url ? config.url.toString() : '';
  const params = (config.params || {}) as Record<string, unknown>;

  const data =
    (config as {data?: unknown; body?: unknown}).data ||
    (config as {body?: unknown}).body;
  let hasEtag = false;
  if (typeof data === 'string') {
    try {
      hasEtag = !!JSON.parse(data).etag;
    } catch {
      // ignore
    }
  } else if (typeof data === 'object' && data !== null) {
    hasEtag = !!(data as {etag?: unknown}).etag;
  }

  // Optimized Precondition Check
  const hasPrecondition = !!(
    params.ifGenerationMatch !== undefined ||
    params.ifMetagenerationMatch !== undefined ||
    params.ifSourceGenerationMatch !== undefined ||
    hasEtag ||
    (config as {hasPrecondition?: boolean}).hasPrecondition
  );

  if (['GET', 'HEAD'].includes(method) || hasPrecondition) {
    return true;
  }

  const explicitRetryConditional = Boolean(
    (config as {explicitRetryConditional?: boolean}).explicitRetryConditional,
  );

  if (method === 'PUT') {
    const isResumable = url.includes('upload_id=');
    const isSpecialMutation =
      /\/iam($|\?)/.test(url) || /\/hmacKeys\//.test(url);
    return isResumable || !isSpecialMutation;
  }

  if (method === 'DELETE') {
    const pathname = url.split(/[?#]/, 1)[0];
    const isAclEndpoint =
      /\/b\/[^/]+\/(?:(?:defaultObjectAcl|acl)|o\/[^/]+\/acl)(?:\/|$)/.test(
        pathname,
      );
    if (explicitRetryConditional) {
      return !/\/b\/[^/]+\/o\//.test(pathname) && !isAclEndpoint;
    }
    return !isAclEndpoint;
  }

  if (method === 'POST') {
    if (explicitRetryConditional) {
      return /\/v1\/b(\?|$)/.test(url);
    }
    return /\/v1\/b(\?|$)/.test(url) || /\/b\/[^/?]+\/o(\?|$)/.test(url);
  }

  if (method === 'PATCH') {
    if (explicitRetryConditional) {
      return false;
    }
    return /\/b\/[^/?]+\/o\/[^/?]+(\?|$)/.test(url);
  }

  return false;
}

export const RETRYABLE_ERR_FN_DEFAULT = function (err?: GaxiosError) {
  if (!err || !err.config) return false;
  return isRequestIdempotent(err.config) && isTransientError(err);
};

function isValidProjectId(projectId: unknown): boolean {
  try {
    encodeProjectIdPathSegment(projectId);
    return true;
  } catch {
    return false;
  }
}

function resolveProjectIdOrReport(
  projectId: unknown,
  callback: (err: Error) => void,
): string | undefined {
  try {
    return resolveProjectIdPathSegment(projectId);
  } catch (err) {
    queueMicrotask(() => callback(err as Error));
    return undefined;
  }
}

/*! Developer Documentation
 *
 * Invoke this method to create a new Storage object bound with pre-determined
 * configuration options. For each object that can be created (e.g., a bucket),
 * there is an equivalent static and instance method. While they are classes,
 * they can be instantiated without use of the `new` keyword.
 */
/**
 * Cloud Storage uses access control lists (ACLs) to manage object and
 * bucket access. ACLs are the mechanism you use to share objects with other
 * users and allow other users to access your buckets and objects.
 *
 * This object provides constants to refer to the three permission levels that
 * can be granted to an entity:
 *
 *   - `gcs.acl.OWNER_ROLE` - ("OWNER")
 *   - `gcs.acl.READER_ROLE` - ("READER")
 *   - `gcs.acl.WRITER_ROLE` - ("WRITER")
 *
 * See {@link https://cloud.google.com/storage/docs/access-control/lists| About Access Control Lists}
 *
 * @name Storage#acl
 * @type {object}
 * @property {string} OWNER_ROLE
 * @property {string} READER_ROLE
 * @property {string} WRITER_ROLE
 *
 * @example
 * ```
 * const {Storage} = require('@google-cloud/storage');
 * const storage = new Storage();
 * const albums = storage.bucket('albums');
 *
 * //-
 * // Make all of the files currently in a bucket publicly readable.
 * //-
 * const options = {
 *   entity: 'allUsers',
 *   role: storage.acl.READER_ROLE
 * };
 *
 * albums.acl.add(options, function(err, aclObject) {});
 *
 * //-
 * // Make any new objects added to a bucket publicly readable.
 * //-
 * albums.acl.default.add(options, function(err, aclObject) {});
 *
 * //-
 * // Grant a user ownership permissions to a bucket.
 * //-
 * albums.acl.add({
 *   entity: 'user-useremail@example.com',
 *   role: storage.acl.OWNER_ROLE
 * }, function(err, aclObject) {});
 *
 * //-
 * // If the callback is omitted, we'll return a Promise.
 * //-
 * albums.acl.add(options).then(function(data) {
 *   const aclObject = data[0];
 *   const apiResponse = data[1];
 * });
 * ```
 */
/**
 * Get {@link Bucket} objects for all of the buckets in your project as
 * a readable object stream.
 *
 * @method Storage#getBucketsStream
 * @param {GetBucketsRequest} [query] Query object for listing buckets.
 * @returns {ReadableStream} A readable stream that emits {@link Bucket}
 *     instances.
 *
 * @example
 * ```
 * storage.getBucketsStream()
 *   .on('error', console.error)
 *   .on('data', function(bucket) {
 *     // bucket is a Bucket object.
 *   })
 *   .on('end', function() {
 *     // All buckets retrieved.
 *   });
 *
 * //-
 * // If you anticipate many results, you can end a stream early to prevent
 * // unnecessary processing and API requests.
 * //-
 * storage.getBucketsStream()
 *   .on('data', function(bucket) {
 *     this.end();
 *   });
 * ```
 */
/**
 * Get {@link HmacKey} objects for all of the HMAC keys in the project in a
 * readable object stream.
 *
 * @method Storage#getHmacKeysStream
 * @param {GetHmacKeysOptions} [options] Configuration options.
 * @returns {ReadableStream} A readable stream that emits {@link HmacKey}
 *     instances.
 *
 * @example
 * ```
 * storage.getHmacKeysStream()
 *   .on('error', console.error)
 *   .on('data', function(hmacKey) {
 *     // hmacKey is an HmacKey object.
 *   })
 *   .on('end', function() {
 *     // All HmacKey retrieved.
 *   });
 *
 * //-
 * // If you anticipate many results, you can end a stream early to prevent
 * // unnecessary processing and API requests.
 * //-
 * storage.getHmacKeysStream()
 *   .on('data', function(bucket) {
 *     this.end();
 *   });
 * ```
 */
/**
 * <h4>ACLs</h4>
 * Cloud Storage uses access control lists (ACLs) to manage object and
 * bucket access. ACLs are the mechanism you use to share files with other users
 * and allow other users to access your buckets and files.
 *
 * To learn more about ACLs, read this overview on
 * {@link https://cloud.google.com/storage/docs/access-control| Access Control}.
 *
 * See {@link https://cloud.google.com/storage/docs/overview| Cloud Storage overview}
 * See {@link https://cloud.google.com/storage/docs/access-control| Access Control}
 *
 * @class
 */
export class Storage {
  /**
   * {@link Bucket} class.
   *
   * @name Storage.Bucket
   * @see Bucket
   * @type {Constructor}
   */
  static Bucket: typeof Bucket = Bucket;

  /**
   * {@link Channel} class.
   *
   * @name Storage.Channel
   * @see Channel
   * @type {Constructor}
   */
  static Channel: typeof Channel = Channel;

  /**
   * {@link File} class.
   *
   * @name Storage.File
   * @see File
   * @type {Constructor}
   */
  static File: typeof File = File;

  /**
   * {@link HmacKey} class.
   *
   * @name Storage.HmacKey
   * @see HmacKey
   * @type {Constructor}
   */
  static HmacKey: typeof HmacKey = HmacKey;

  static acl = {
    OWNER_ROLE: 'OWNER',
    READER_ROLE: 'READER',
    WRITER_ROLE: 'WRITER',
  };

  /**
   * Reference to {@link Storage.acl}.
   *
   * @name Storage#acl
   * @see Storage.acl
   */
  acl: typeof Storage.acl;

  crc32cGenerator: CRC32CValidatorGenerator;

  projectId?: string;
  apiEndpoint: string;
  storageTransport: StorageTransport;
  interceptors: GaxiosInterceptor<GaxiosOptionsPrepared>[];
  universeDomain: string;
  customEndpoint = false;
  useAuthWithCustomEndpoint?: boolean;
  name = '';
  baseUrl = '';

  getBucketsStream(): Readable {
    // placeholder body, overwritten in constructor
    return new Readable();
  }

  getHmacKeysStream(): Readable {
    // placeholder body, overwritten in constructor
    return new Readable();
  }

  retryOptions: RetryOptions;

  /**
   * @callback Crc32cGeneratorToStringCallback
   * A method returning the CRC32C as a base64-encoded string.
   *
   * @returns {string}
   *
   * @example
   * Hashing the string 'data' should return 'rth90Q=='
   *
   * ```js
   * const buffer = Buffer.from('data');
   * crc32c.update(buffer);
   * crc32c.toString(); // 'rth90Q=='
   * ```
   **/
  /**
   * @callback Crc32cGeneratorValidateCallback
   * A method validating a base64-encoded CRC32C string.
   *
   * @param {string} [value] base64-encoded CRC32C string to validate
   * @returns {boolean}
   *
   * @example
   * Should return `true` if the value matches, `false` otherwise
   *
   * ```js
   * const buffer = Buffer.from('data');
   * crc32c.update(buffer);
   * crc32c.validate('DkjKuA=='); // false
   * crc32c.validate('rth90Q=='); // true
   * ```
   **/
  /**
   * @callback Crc32cGeneratorUpdateCallback
   * A method for passing `Buffer`s for CRC32C generation.
   *
   * @param {Buffer} [data] data to update CRC32C value with
   * @returns {undefined}
   *
   * @example
   * Hashing buffers from 'some ' and 'text\n'
   *
   * ```js
   * const buffer1 = Buffer.from('some ');
   * crc32c.update(buffer1);
   *
   * const buffer2 = Buffer.from('text\n');
   * crc32c.update(buffer2);
   *
   * crc32c.toString(); // 'DkjKuA=='
   * ```
   **/
  /**
   * @typedef {object} CRC32CValidator
   * @property {Crc32cGeneratorToStringCallback}
   * @property {Crc32cGeneratorValidateCallback}
   * @property {Crc32cGeneratorUpdateCallback}
   */
  /**
   * @callback Crc32cGeneratorCallback
   * @returns {CRC32CValidator}
   */
  /**
   * @typedef {object} StorageOptions
   * @property {string} [projectId] The project ID from the Google Developer's
   *     Console, e.g. 'grape-spaceship-123'. We will also check the environment
   *     variable `GCLOUD_PROJECT` for your project ID. If your app is running
   * in an environment which supports {@link
   * https://cloud.google.com/docs/authentication/production#providing_credentials_to_your_application
   * Application Default Credentials}, your project ID will be detected
   * automatically.
   * @property {string} [keyFilename] Full path to the a .json, .pem, or .p12 key
   *     downloaded from the Google Developers Console. If you provide a path to
   * a JSON file, the `projectId` option above is not necessary. NOTE: .pem and
   *     .p12 require you to specify the `email` option as well.
   * @property {string} [email] Account email address. Required when using a .pem
   *     or .p12 keyFilename.
   * @property {object} [credentials] Credentials object.
   * @property {string} [credentials.client_email]
   * @property {string} [credentials.private_key]
   * @property {string} [apiKey] An API key to use, optional. Cannot be used with `credentials`.
   *     Specifying `universeDomain` explicitly is recommended; if omitted, it defaults to
   *     the `GOOGLE_CLOUD_UNIVERSE_DOMAIN` environment variable if set, or `'googleapis.com'`.
   * @property {object} [retryOptions] Options for customizing retries. Retriable server errors
   *     will be retried with exponential delay between them dictated by the formula
   *     max(maxRetryDelay, retryDelayMultiplier*retryNumber) until maxRetries or totalTimeout
   *     has been reached. Retries will only happen if autoRetry is set to true.
   * @property {boolean} [retryOptions.autoRetry=true] Automatically retry requests if the
   *     response is related to rate limits or certain intermittent server
   * errors. We will exponentially backoff subsequent requests by default.
   * @property {number} [retryOptions.retryDelayMultiplier = 2] the multiplier by which to
   *   increase the delay time between the completion of failed requests, and the
   *   initiation of the subsequent retrying request.
   * @property {number} [retryOptions.totalTimeout = 600] The total time, starting from
   *  when the initial request is sent, after which an error will
   *   be returned, regardless of the retrying attempts made meanwhile.
   * @property {number} [retryOptions.maxRetryDelay = 64] The maximum delay time between requests.
   *   When this value is reached, ``retryDelayMultiplier`` will no longer be used to
   *   increase delay time.
   * @property {number} [retryOptions.maxRetries=3] Maximum number of automatic retries
   *     attempted before returning the error.
   * @property {function} [retryOptions.retryableErrorFn] Function that returns true if a given
   *     error should be retried and false otherwise.
   * @property {enum} [retryOptions.idempotencyStrategy=IdempotencyStrategy.RetryConditional] Enumeration
   *     controls how conditionally idempotent operations are retried. By default (when omitted),
   *     common object operations (insert, delete, and metadata patch) are retried even without
   *     preconditions, while other conditionally idempotent operations require preconditions.
   *     Possible values are: RetryAlways - will respect other retry settings and attempt to retry
   *     conditionally idempotent operations. RetryConditional - when set explicitly, opts out of
   *     default unpreconditioned object retries and retries conditionally idempotent operations
   *     only if the correct preconditions are set. RetryNever - never retry a conditionally
   *     idempotent operation.
   * @property {string} [userAgent] The value to be prepended to the User-Agent
   *     header in API requests.
   * @property {object} [authClient] `AuthClient` or `GoogleAuth` client to reuse instead of creating a new one.
   * @property {number} [timeout] The amount of time in milliseconds to wait per http request before timing out.
   * @property {object[]} [interceptors_] Array of custom request interceptors to be returned in the order they were assigned.
   * @property {string} [apiEndpoint = storage.googleapis.com] The API endpoint of the service used to make requests.
   *     Overrides only the Storage API request endpoint and does not configure `universeDomain`
   *     (nor update IAM signing endpoints, virtual-hosted signed URL hosts, or Pub/Sub notification
   *     topic prefixes for non-default universes; configure `universeDomain` or
   *     `GOOGLE_CLOUD_UNIVERSE_DOMAIN` instead).
   * @property {string} [universeDomain = googleapis.com] The default service domain for a given Cloud universe.
   *     If omitted, falls back to the `GOOGLE_CLOUD_UNIVERSE_DOMAIN` environment variable
   *     (if set to a non-empty value), and then `'googleapis.com'`.
   * @property {boolean} [useAuthWithCustomEndpoint = false] Controls whether or not to use authentication when using a custom endpoint.
   * @property {Crc32cGeneratorCallback} [callback] A function that generates a CRC32C Validator. Defaults to {@link CRC32C}
   */
  /**
   * Constructs the Storage client.
   *
   * @example
   * Create a client that uses Application Default Credentials
   * (ADC)
   * ```
   * const {Storage} = require('@google-cloud/storage');
   * const storage = new Storage();
   * ```
   *
   * @example
   * Create a client with explicit credentials
   * ```
   * const storage = new Storage({
   *   projectId: 'your-project-id',
   *   keyFilename: '/path/to/keyfile.json'
   * });
   * ```
   *
   * @example
   * Create a client with credentials passed
   * by value as a JavaScript object
   * ```
   * const storage = new Storage({
   *   projectId: 'your-project-id',
   *   credentials: {
   *     type: 'service_account',
   *     project_id: 'xxxxxxx',
   *     private_key_id: 'xxxx',
   *     private_key:'-----BEGIN PRIVATE KEY-----xxxxxxx\n-----END PRIVATE KEY-----\n',
   *     client_email: 'xxxx',
   *     client_id: 'xxx',
   *     auth_uri: 'https://accounts.google.com/o/oauth2/auth',
   *     token_uri: 'https://oauth2.googleapis.com/token',
   *     auth_provider_x509_cert_url: 'https://www.googleapis.com/oauth2/v1/certs',
   *     client_x509_cert_url: 'xxx',
   *     }
   * });
   * ```
   *
   * @example
   * Create a client with credentials passed
   * by loading a JSON file directly from disk
   * ```
   * const storage = new Storage({
   *   projectId: 'your-project-id',
   *   credentials: require('/path/to-keyfile.json')
   * });
   * ```
   *
   * @example
   * Create a client with an `AuthClient` (e.g. `DownscopedClient`)
   * ```
   * const {DownscopedClient} = require('google-auth-library');
   * const authClient = new DownscopedClient({...});
   *
   * const storage = new Storage({authClient});
   * ```
   *
   * Additional samples:
   * - https://github.com/googleapis/google-auth-library-nodejs#sample-usage-1
   * - https://github.com/googleapis/google-auth-library-nodejs/blob/main/samples/downscopedclient.js
   *
   * @param {StorageOptions} [options] Configuration options.
   */
  constructor(options: StorageOptions = {}) {
    const configuredUniverse = resolveConfiguredUniverseDomain(
      options.universeDomain,
    );
    const universe = configuredUniverse ?? DEFAULT_UNIVERSE;

    let apiEndpoint = `https://storage.${universe}`;
    this.projectId = options.projectId;

    // Note: EMULATOR_HOST is an experimental configuration variable. Use apiEndpoint instead.
    const EMULATOR_HOST = process.env.STORAGE_EMULATOR_HOST;
    if (typeof EMULATOR_HOST === 'string') {
      apiEndpoint = sanitizeEndpoint(EMULATOR_HOST);
      this.customEndpoint = true;
    }

    if (options.apiEndpoint && options.apiEndpoint !== apiEndpoint) {
      apiEndpoint = sanitizeEndpoint(options.apiEndpoint);
      this.customEndpoint = true;
    }

    options = Object.assign({}, options, {apiEndpoint});

    // Note: EMULATOR_HOST is an experimental configuration variable. Use apiEndpoint instead.
    this.baseUrl = EMULATOR_HOST || `${options.apiEndpoint}/storage/v1`;

    let idempotencyStrategy =
      options.retryOptions?.idempotencyStrategy !== undefined
        ? options.retryOptions?.idempotencyStrategy
        : IDEMPOTENCY_STRATEGY_DEFAULT;
    let explicitIdempotencyStrategy =
      options.retryOptions !== undefined &&
      EXPLICIT_IDEMPOTENCY_STRATEGY in options.retryOptions
        ? isExplicitIdempotencyStrategy(options.retryOptions)
        : options.retryOptions?.idempotencyStrategy !== undefined;

    const retryOptions: RetryOptions = {
      autoRetry:
        options.retryOptions?.autoRetry !== undefined
          ? options.retryOptions?.autoRetry
          : AUTO_RETRY_DEFAULT,
      maxRetries: options.retryOptions?.maxRetries ?? MAX_RETRY_DEFAULT,
      retryDelayMultiplier:
        options.retryOptions?.retryDelayMultiplier ??
        RETRY_DELAY_MULTIPLIER_DEFAULT,
      totalTimeout: options.retryOptions?.totalTimeout ?? TOTAL_TIMEOUT_DEFAULT,
      maxRetryDelay:
        options.retryOptions?.maxRetryDelay ?? MAX_RETRY_DELAY_DEFAULT,
      retryableErrorFn:
        options.retryOptions?.retryableErrorFn ?? RETRYABLE_ERR_FN_DEFAULT,
      idempotencyStrategy,
    };

    Object.defineProperty(retryOptions, EXPLICIT_IDEMPOTENCY_STRATEGY, {
      get() {
        return explicitIdempotencyStrategy;
      },
      set(val: boolean) {
        explicitIdempotencyStrategy = Boolean(val);
      },
      enumerable: true,
      configurable: true,
    });

    Object.defineProperty(retryOptions, 'idempotencyStrategy', {
      get() {
        return idempotencyStrategy;
      },
      set(val: IdempotencyStrategy | undefined) {
        idempotencyStrategy = val ?? IDEMPOTENCY_STRATEGY_DEFAULT;
        explicitIdempotencyStrategy = val !== undefined;
      },
      enumerable: true,
      configurable: true,
    });

    const config = {
      apiEndpoint: options.apiEndpoint!,
      retryOptions,
      baseUrl: this.baseUrl,
      customEndpoint: this.customEndpoint,
      useAuthWithCustomEndpoint: options?.useAuthWithCustomEndpoint,
      projectIdRequired: false,
      scopes: [
        'https://www.googleapis.com/auth/iam',
        'https://www.googleapis.com/auth/cloud-platform',
        'https://www.googleapis.com/auth/devstorage.full_control',
      ],
      packageJson: getPackageJSON(),
    };

    this.apiEndpoint = options.apiEndpoint!;
    this.useAuthWithCustomEndpoint = options.useAuthWithCustomEndpoint;

    /**
     * Reference to {@link Storage.acl}.
     *
     * @name Storage#acl
     * @see Storage.acl
     */
    this.acl = Storage.acl;
    this.crc32cGenerator =
      options.crc32cGenerator || CRC32C_DEFAULT_VALIDATOR_GENERATOR;

    this.retryOptions = config.retryOptions;

    this.interceptors = options.interceptors_ || [];
    this.universeDomain = universe;
    this.storageTransport = new StorageTransport({
      ...config,
      ...options,
      customEndpoint: this.customEndpoint,
      useAuthWithCustomEndpoint: this.useAuthWithCustomEndpoint,
      projectIdRequired: config.projectIdRequired,
      retryOptions: this.retryOptions,
      universeDomain: configuredUniverse,
      interceptors: this.interceptors,
    });

    this.getBucketsStream = paginator.streamify('getBuckets');
    this.getHmacKeysStream = paginator.streamify('getHmacKeys');
  }

  /**
   * Get a reference to a Cloud Storage bucket.
   *
   * @param {string} name Name of the bucket.
   * @param {object} [options] Configuration object.
   * @param {string} [options.kmsKeyName] A Cloud KMS key that will be used to
   *     encrypt objects inserted into this bucket, if no encryption method is
   *     specified.
   * @param {string} [options.userProject] User project to be billed for all
   *     requests made from this Bucket object.
   * @returns {Bucket}
   * @see Bucket
   *
   * @example
   * ```
   * const {Storage} = require('@google-cloud/storage');
   * const storage = new Storage();
   * const albums = storage.bucket('albums');
   * const photos = storage.bucket('photos');
   * ```
   */
  bucket(name: string, options?: BucketOptions) {
    if (!name) {
      throw new Error(StorageExceptionMessages.BUCKET_NAME_REQUIRED);
    }
    return new Bucket(this, name, options);
  }

  /**
   * Reference a channel to receive notifications about changes to your bucket.
   *
   * @param {string} id The ID of the channel.
   * @param {string} resourceId The resource ID of the channel.
   * @returns {Channel}
   * @see Channel
   *
   * @example
   * ```
   * const {Storage} = require('@google-cloud/storage');
   * const storage = new Storage();
   * const channel = storage.channel('id', 'resource-id');
   * ```
   */
  channel(id: string, resourceId: string) {
    return new Channel(this, id, resourceId);
  }

  createBucket(
    name: string,
    metadata?: CreateBucketRequest,
  ): Promise<CreateBucketResponse>;
  createBucket(name: string, callback: BucketCallback): void;
  createBucket(
    name: string,
    metadata: CreateBucketRequest,
    callback: BucketCallback,
  ): void;
  createBucket(
    name: string,
    metadata: CreateBucketRequest,
    callback: BucketCallback,
  ): void;
  /**
   * @typedef {array} CreateBucketResponse
   * @property {Bucket} 0 The new {@link Bucket}.
   * @property {object} 1 The full API response.
   */
  /**
   * @callback CreateBucketCallback
   * @param {?Error} err Request error, if any.
   * @param {Bucket} bucket The new {@link Bucket}.
   * @param {object} apiResponse The full API response.
   */
  /**
   * Metadata to set for the bucket.
   *
   * @typedef {object} CreateBucketRequest
   * @property {boolean} [archive=false] Specify the storage class as Archive.
   * @property {object} [autoclass.enabled=false] Specify whether Autoclass is
   *     enabled for the bucket.
   * @property {object} [autoclass.terminalStorageClass='NEARLINE'] The storage class that objects in an Autoclass bucket eventually transition to if
   *     they are not read for a certain length of time. Valid values are NEARLINE and ARCHIVE.
   * @property {boolean} [coldline=false] Specify the storage class as Coldline.
   * @property {Cors[]} [cors=[]] Specify the CORS configuration to use.
   * @property {CustomPlacementConfig} [customPlacementConfig={}] Specify the bucket's regions for dual-region buckets.
   *     For more information, see {@link https://cloud.google.com/storage/docs/locations| Bucket Locations}.
   * @property {boolean} [dra=false] Specify the storage class as Durable Reduced
   *     Availability.
   * @property {boolean} [enableObjectRetention=false] Specify whether or not object retention should be enabled on this bucket.
   * @property {object} [hierarchicalNamespace.enabled=false] Specify whether or not to enable hierarchical namespace on this bucket.
   * @property {string} [location] Specify the bucket's location. If specifying
   *     a dual-region, the `customPlacementConfig` property should be set in conjunction.
   *     For more information, see {@link https://cloud.google.com/storage/docs/locations| Bucket Locations}.
   * @property {boolean} [multiRegional=false] Specify the storage class as
   *     Multi-Regional.
   * @property {boolean} [nearline=false] Specify the storage class as Nearline.
   * @property {boolean} [regional=false] Specify the storage class as Regional.
   * @property {boolean} [requesterPays=false] Force the use of the User Project metadata field to assign operational
   *     costs when an operation is made on a Bucket and its objects.
   * @property {string} [rpo] For dual-region buckets, controls whether turbo
   *      replication is enabled (`ASYNC_TURBO`) or disabled (`DEFAULT`).
   * @property {boolean} [standard=true] Specify the storage class as Standard.
   * @property {string} [storageClass] The new storage class. (`standard`,
   *     `nearline`, `coldline`, or `archive`).
   *     **Note:** The storage classes `multi_regional`, `regional`, and
   *     `durable_reduced_availability` are now legacy and will be deprecated in
   *     the future.
   * @property {Versioning} [versioning=undefined] Specify the versioning status.
   * @property {string} [userProject] The ID of the project which will be billed
   *     for the request.
   */
  /**
   * Create a bucket.
   *
   * Cloud Storage uses a flat namespace, so you can't create a bucket with
   * a name that is already in use. For more information, see
   * {@link https://cloud.google.com/storage/docs/bucketnaming.html#requirements| Bucket Naming Guidelines}.
   *
   * See {@link https://cloud.google.com/storage/docs/json_api/v1/buckets/insert| Buckets: insert API Documentation}
   * See {@link https://cloud.google.com/storage/docs/storage-classes| Storage Classes}
   *
   * @param {string} name Name of the bucket to create.
   * @param {CreateBucketRequest} [metadata] Metadata to set for the bucket.
   * @param {CreateBucketCallback} [callback] Callback function.
   * @returns {Promise<CreateBucketResponse>}
   * @throws {Error} If a name is not provided.
   * @see Bucket#create
   *
   * @example
   * ```
   * const {Storage} = require('@google-cloud/storage');
   * const storage = new Storage();
   * const callback = function(err, bucket, apiResponse) {
   *   // `bucket` is a Bucket object.
   * };
   *
   * storage.createBucket('new-bucket', callback);
   *
   * //-
   * // Create a bucket in a specific location and region. <em>See the <a
   * // href="https://cloud.google.com/storage/docs/json_api/v1/buckets/insert">
   * // Official JSON API docs</a> for complete details on the `location`
   * option.
   * // </em>
   * //-
   * const metadata = {
   *   location: 'US-CENTRAL1',
   *   regional: true
   * };
   *
   * storage.createBucket('new-bucket', metadata, callback);
   *
   * //-
   * // Create a bucket with a retention policy of 6 months.
   * //-
   * const metadata = {
   *   retentionPolicy: {
   *     retentionPeriod: 15780000 // 6 months in seconds.
   *   }
   * };
   *
   * storage.createBucket('new-bucket', metadata, callback);
   *
   * //-
   * // Enable versioning on a new bucket.
   * //-
   * const metadata = {
   *   versioning: {
   *     enabled: true
   *   }
   * };
   *
   * storage.createBucket('new-bucket', metadata, callback);
   *
   * //-
   * // If the callback is omitted, we'll return a Promise.
   * //-
   * storage.createBucket('new-bucket').then(function(data) {
   *   const bucket = data[0];
   *   const apiResponse = data[1];
   * });
   *
   * ```
   * @example <caption>include:samples/buckets.js</caption>
   * region_tag:storage_create_bucket
   * Another example:
   */
  createBucket(
    name: string,
    metadataOrCallback?: BucketCallback | CreateBucketRequest,
    callback?: BucketCallback,
  ): Promise<CreateBucketResponse> | void {
    if (!name) {
      throw new Error(StorageExceptionMessages.BUCKET_NAME_REQUIRED_CREATE);
    }

    let metadata: CreateBucketRequest;
    if (!callback) {
      callback = metadataOrCallback as BucketCallback;
      metadata = {};
    } else {
      metadata = metadataOrCallback as CreateBucketRequest;
    }

    const body: CreateBucketRequest & {[index: string]: string | {} | null} = {
      ...metadata,
      name,
    };

    const storageClasses = {
      archive: 'ARCHIVE',
      coldline: 'COLDLINE',
      dra: 'DURABLE_REDUCED_AVAILABILITY',
      multiRegional: 'MULTI_REGIONAL',
      nearline: 'NEARLINE',
      regional: 'REGIONAL',
      standard: 'STANDARD',
    } as const;
    const storageClassKeys = Object.keys(
      storageClasses,
    ) as (keyof typeof storageClasses)[];

    for (const storageClass of storageClassKeys) {
      if (body[storageClass]) {
        if (metadata.storageClass && metadata.storageClass !== storageClass) {
          throw new Error(
            `Both \`${storageClass}\` and \`storageClass\` were provided.`,
          );
        }
        body.storageClass = storageClasses[storageClass];
        delete body[storageClass];
      }
    }

    if (body.requesterPays) {
      body.billing = {
        requesterPays: body.requesterPays,
      };
      delete body.requesterPays;
    }

    const query: StorageQueryParameters = {
      project: this.projectId,
    };

    if (body.userProject) {
      query.userProject = body.userProject as string;
      delete body.userProject;
    }

    if (body.enableObjectRetention) {
      query.enableObjectRetention = body.enableObjectRetention;
      delete body.enableObjectRetention;
    }

    if (body.predefinedAcl) {
      query.predefinedAcl = body.predefinedAcl;
      delete body.predefinedAcl;
    }

    if (body.predefinedDefaultObjectAcl) {
      query.predefinedDefaultObjectAcl = body.predefinedDefaultObjectAcl;
      delete body.predefinedDefaultObjectAcl;
    }

    if (body.projection) {
      query.projection = body.projection;
      delete body.projection;
    }

    void this.storageTransport.makeRequest<BucketMetadata>(
      {
        method: 'POST',
        queryParameters: query,
        body: JSON.stringify(body),
        url: '/storage/v1/b',
        responseType: 'json',
        headers: {
          'Content-Type': 'application/json',
        },
      },
      (err, data) => {
        if (err) {
          callback(err);
          return;
        }
        const bucket = this.bucket(name);
        bucket.metadata = data!;

        callback(null, bucket, data);
      },
    );
  }

  createHmacKey(
    serviceAccountEmail: string,
    options?: CreateHmacKeyOptions,
  ): Promise<CreateHmacKeyResponse>;
  createHmacKey(
    serviceAccountEmail: string,
    callback: CreateHmacKeyCallback,
  ): void;
  createHmacKey(
    serviceAccountEmail: string,
    options: CreateHmacKeyOptions,
    callback: CreateHmacKeyCallback,
  ): void;
  /**
   * @typedef {object} CreateHmacKeyOptions
   * @property {string} [projectId] The project ID of the project that owns
   *     the service account of the requested HMAC key. If not provided,
   *     the project ID used to instantiate the Storage client will be used.
   * @property {string} [userProject] This parameter is currently ignored.
   */
  /**
   * @typedef {object} HmacKeyMetadata
   * @property {string} accessId The access id identifies which HMAC key was
   *     used to sign a request when authenticating with HMAC.
   * @property {string} etag Used to perform a read-modify-write of the key.
   * @property {string} id The resource name of the HMAC key.
   * @property {string} projectId The project ID.
   * @property {string} serviceAccountEmail The service account's email this
   *     HMAC key is created for.
   * @property {string} state The state of this HMAC key. One of "ACTIVE",
   *     "INACTIVE" or "DELETED".
   * @property {string} timeCreated The creation time of the HMAC key in
   *     RFC 3339 format.
   * @property {string} [updated] The time this HMAC key was last updated in
   *     RFC 3339 format.
   */
  /**
   * @typedef {array} CreateHmacKeyResponse
   * @property {HmacKey} 0 The HmacKey instance created from API response.
   * @property {string} 1 The HMAC key's secret used to access the XML API.
   * @property {object} 3 The raw API response.
   */
  /**
   * @callback CreateHmacKeyCallback Callback function.
   * @param {?Error} err Request error, if any.
   * @param {HmacKey} hmacKey The HmacKey instance created from API response.
   * @param {string} secret The HMAC key's secret used to access the XML API.
   *     May still be present alongside `err` if constructing the `HmacKey`
   *     wrapper fails after the key has already been created on the server.
   * @param {object} apiResponse The raw API response.
   */
  /**
   * Create an HMAC key associated with an service account to authenticate
   * requests to the Cloud Storage XML API.
   *
   * See {@link https://cloud.google.com/storage/docs/authentication/hmackeys| HMAC keys documentation}
   *
   * @param {string} serviceAccountEmail The service account's email address
   *     with which the HMAC key is created for.
   * @param {CreateHmacKeyCallback} [callback] Callback function.
   * @return {Promise<CreateHmacKeyResponse>}
   *
   * @example
   * ```
   * const {Storage} = require('google-cloud/storage');
   * const storage = new Storage();
   *
   * // Replace with your service account's email address
   * const serviceAccountEmail =
   *   'my-service-account@appspot.gserviceaccount.com';
   *
   * storage.createHmacKey(serviceAccountEmail, function(err, hmacKey, secret) {
   *   if (!err) {
   *     // Securely store the secret for use with the XML API.
   *   }
   * });
   *
   * //-
   * // If the callback is omitted, we'll return a Promise.
   * //-
   * storage.createHmacKey(serviceAccountEmail)
   *   .then((response) => {
   *     const hmacKey = response[0];
   *     const secret = response[1];
   *     // Securely store the secret for use with the XML API.
   *   });
   * ```
   */
  createHmacKey(
    serviceAccountEmail: string,
    optionsOrCb?: CreateHmacKeyOptions | CreateHmacKeyCallback,
    cb?: CreateHmacKeyCallback,
  ): Promise<CreateHmacKeyResponse> | void {
    if (typeof serviceAccountEmail !== 'string') {
      throw new Error(StorageExceptionMessages.HMAC_SERVICE_ACCOUNT);
    }

    const {options, callback} = normalize<
      CreateHmacKeyOptions,
      CreateHmacKeyCallback
    >(optionsOrCb, cb);
    const query = Object.assign({}, options, {serviceAccountEmail});
    const requestProjectId = isUnsetProjectId(query.projectId)
      ? this.projectId
      : query.projectId;
    const projectId = resolveProjectIdOrReport(requestProjectId, callback);
    delete query.projectId;
    if (projectId === undefined) {
      return;
    }

    void this.storageTransport.makeRequest<HmacKeyResourceResponse>(
      {
        method: 'POST',
        url: `/storage/v1/projects/${projectId}/hmacKeys`,
        queryParameters: query as unknown as StorageQueryParameters,
        retry: false,
        responseType: 'json',
      },
      (err, data) => {
        if (err) {
          callback(err);
          return;
        }
        let hmacKey: HmacKey;
        try {
          const hmacMetadata = data!.metadata;
          // Unlike getHmacKeys (which fails the call on an invalid item
          // projectId), fall back to requestProjectId here so the caller still
          // receives the one-time secret that cannot be retrieved again.
          hmacKey = this.hmacKey(hmacMetadata.accessId!, {
            projectId: isValidProjectId(hmacMetadata.projectId)
              ? hmacMetadata.projectId
              : requestProjectId,
          });
          hmacKey.metadata = hmacMetadata;
          hmacKey.secret = data?.secret;
        } catch (e) {
          // The key already exists; hand back the secret and response.
          callback(
            e as Error,
            null,
            data?.secret ?? null,
            data as HmacKeyResourceResponse,
          );
          return;
        }

        callback(
          null,
          hmacKey,
          hmacKey.secret,
          data as HmacKeyResourceResponse,
        );
      },
    );
  }

  getBuckets(options?: GetBucketsRequest): Promise<GetBucketsResponse>;
  getBuckets(options: GetBucketsRequest, callback: GetBucketsCallback): void;
  getBuckets(callback: GetBucketsCallback): void;
  /**
   * Query object for listing buckets.
   *
   * @typedef {object} GetBucketsRequest
   * @property {boolean} [autoPaginate=true] Have pagination handled
   *     automatically.
   * @property {number} [maxApiCalls] Maximum number of API calls to make.
   * @property {number} [maxResults] Maximum number of items plus prefixes to
   *     return per call.
   *     Note: By default will handle pagination automatically
   *     if more than 1 page worth of results are requested per call.
   *     When `autoPaginate` is set to `false` the smaller of `maxResults`
   *     or 1 page of results will be returned per call.
   * @property {string} [pageToken] A previously-returned page token
   *     representing part of the larger set of results to view.
   * @property {string} [userProject] The ID of the project which will be billed
   *     for the request.
   *  @param {boolean} [softDeleted] If true, returns the soft-deleted object.
   *     Object `generation` is required if `softDeleted` is set to True.
   */
  /**
   * @typedef {array} GetBucketsResponse
   * @property {Bucket[]} 0 Array of {@link Bucket} instances.
   * @property {object} 1 nextQuery A query object to receive more results.
   * @property {object} 2 The full HTTP API response, with payload properties
   *     nested under `apiResponse.data`.
   */
  /**
   * @callback GetBucketsCallback
   * @param {?Error} err Request error, if any.
   * @param {Bucket[]} buckets Array of {@link Bucket} instances.
   * @param {object} nextQuery A query object to receive more results.
   * @param {object} apiResponse The full HTTP API response, with payload
   *     properties nested under `apiResponse.data`.
   */
  /**
   * Get Bucket objects for all of the buckets in your project.
   *
   * See {@link https://cloud.google.com/storage/docs/json_api/v1/buckets/list| Buckets: list API Documentation}
   *
   * @param {GetBucketsRequest} [query] Query object for listing buckets.
   * @param {GetBucketsCallback} [callback] Callback function.
   * @returns {Promise<GetBucketsResponse>} Resolves with `[buckets, nextQuery, apiResponse]`,
   *     where payload properties (such as `items` and `nextPageToken`) are nested under `apiResponse.data`.
   *
   * @example
   * ```
   * const {Storage} = require('@google-cloud/storage');
   * const storage = new Storage();
   * storage.getBuckets(function(err, buckets) {
   *   if (!err) {
   *     // buckets is an array of Bucket objects.
   *   }
   * });
   *
   * //-
   * // To control how many API requests are made and page through the results
   * // manually, set `autoPaginate` to `false`.
   * //-
   * const callback = function(err, buckets, nextQuery, apiResponse) {
   *   if (nextQuery) {
   *     // More results exist.
   *     storage.getBuckets(nextQuery, callback);
   *   }
   *
   *   // Response payload properties (e.g., `items`, `nextPageToken`) are nested
   *   // under `apiResponse.data`.
   *
   *   // The `metadata` property is populated for you with the metadata at the
   *   // time of fetching.
   *   buckets[0].metadata;
   *
   *   // However, in cases where you are concerned the metadata could have
   *   // changed, use the `getMetadata` method.
   *   buckets[0].getMetadata(function(err, metadata, apiResponse) {});
   * };
   *
   * storage.getBuckets({
   *   autoPaginate: false
   * }, callback);
   *
   * //-
   * // If the callback is omitted, we'll return a Promise.
   * //-
   * storage.getBuckets().then(function(data) {
   *   const buckets = data[0];
   * });
   *
   * ```
   * @example <caption>include:samples/buckets.js</caption>
   * region_tag:storage_list_buckets
   * Another example:
   */
  getBuckets(
    optionsOrCallback?: GetBucketsRequest | GetBucketsCallback,
    cb?: GetBucketsCallback,
  ): void | Promise<GetBucketsResponse> {
    const {options, callback} = normalize<GetBucketsRequest>(
      optionsOrCallback,
      cb,
    );
    options.project = options.project || this.projectId;

    void this.storageTransport.makeRequest<{
      kind: string;
      nextPageToken?: string;
      items: BucketMetadata[];
      unreachable?: [];
    }>(
      {
        url: '/storage/v1/b',
        method: 'GET',
        queryParameters: options as unknown as StorageQueryParameters,
        responseType: 'json',
      },
      (err, data, resp) => {
        if (err) {
          callback(err, null, null, resp);
          return;
        }
        const itemsArray = data?.items ? data?.items : [];
        const unreachableArray = data?.unreachable ? data.unreachable : [];

        const buckets = itemsArray.map((bucket: BucketMetadata) => {
          const bucketInstance = this.bucket(bucket.id!);
          bucketInstance.metadata = bucket;
          return bucketInstance;
        });
        if (unreachableArray.length > 0) {
          unreachableArray.forEach((fullPath: string) => {
            const name = fullPath.split('/').pop();
            if (name) {
              const placeholder = this.bucket(name);
              placeholder.unreachable = true;
              placeholder.metadata = {};
              buckets.push(placeholder);
            }
          });
        }
        const nextQuery = data?.nextPageToken
          ? Object.assign({}, options, {pageToken: data.nextPageToken})
          : null;

        callback(null, buckets, nextQuery, resp);
      },
    );
  }

  /**
   * Query object for listing HMAC keys.
   *
   * @typedef {object} GetHmacKeysOptions
   * @property {string} [projectId] The project ID of the project that owns
   *     the service account of the requested HMAC key. If not provided,
   *     the project ID used to instantiate the Storage client will be used.
   * @property {string} [serviceAccountEmail] If present, only HMAC keys for the
   *     given service account are returned.
   * @property {boolean} [showDeletedKeys=false] If true, include keys in the DELETE
   *     state. Default is false.
   * @property {boolean} [autoPaginate=true] Have pagination handled
   *     automatically.
   * @property {number} [maxApiCalls] Maximum number of API calls to make.
   * @property {number} [maxResults] Maximum number of items plus prefixes to
   *     return per call.
   *     Note: By default will handle pagination automatically
   *     if more than 1 page worth of results are requested per call.
   *     When `autoPaginate` is set to `false` the smaller of `maxResults`
   *     or 1 page of results will be returned per call.
   * @property {string} [pageToken] A previously-returned page token
   *     representing part of the larger set of results to view.
   * @property {string} [userProject] This parameter is currently ignored.
   */
  /**
   * @typedef {array} GetHmacKeysResponse
   * @property {HmacKey[]} 0 Array of {@link HmacKey} instances.
   * @property {object} 1 nextQuery A query object to receive more results.
   * @property {object} 2 The full HTTP API response, with payload properties
   *     nested under `apiResponse.data`.
   */
  /**
   * @callback GetHmacKeysCallback
   * @param {?Error} err Request error, if any.
   * @param {HmacKey[]} hmacKeys Array of {@link HmacKey} instances.
   * @param {object} nextQuery A query object to receive more results.
   * @param {object} apiResponse The full HTTP API response, with payload
   *     properties nested under `apiResponse.data`.
   */
  /**
   * Retrieves a list of HMAC keys matching the criteria.
   *
   * The authenticated user must have storage.hmacKeys.list permission for the project in which the key exists.
   *
   * @param {GetHmacKeysOption} options Configuration options.
   * @param {GetHmacKeysCallback} callback Callback function.
   * @returns {Promise<GetHmacKeysResponse>} Resolves with `[hmacKeys, nextQuery, apiResponse]`,
   *     where payload properties (such as `items` and `nextPageToken`) are nested under `apiResponse.data`.
   *
   * @example
   * ```
   * const {Storage} = require('@google-cloud/storage');
   * const storage = new Storage();
   * storage.getHmacKeys(function(err, hmacKeys) {
   *   if (!err) {
   *     // hmacKeys is an array of HmacKey objects.
   *   }
   * });
   *
   * //-
   * // To control how many API requests are made and page through the results
   * // manually, set `autoPaginate` to `false`.
   * //-
   * const callback = function(err, hmacKeys, nextQuery, apiResponse) {
   *   if (nextQuery) {
   *     // More results exist.
   *     storage.getHmacKeys(nextQuery, callback);
   *   }
   *
   *   // Response payload properties (e.g., `items`, `nextPageToken`) are nested
   *   // under `apiResponse.data`.
   *
   *   // The `metadata` property is populated for you with the metadata at the
   *   // time of fetching.
   *   hmacKeys[0].metadata;
   * };
   *
   * storage.getHmacKeys({
   *   autoPaginate: false
   * }, callback);
   *
   * //-
   * // If the callback is omitted, we'll return a Promise.
   * //-
   * storage.getHmacKeys().then(function(data) {
   *   const hmacKeys = data[0];
   * });
   * ```
   */
  getHmacKeys(options?: GetHmacKeysOptions): Promise<GetHmacKeysResponse>;
  getHmacKeys(callback: GetHmacKeysCallback): void;
  getHmacKeys(options: GetHmacKeysOptions, callback: GetHmacKeysCallback): void;
  getHmacKeys(
    optionsOrCb?: GetHmacKeysOptions | GetHmacKeysCallback,
    cb?: GetHmacKeysCallback,
  ): Promise<GetHmacKeysResponse> | void {
    const {options, callback} = normalize<GetHmacKeysOptions>(optionsOrCb, cb);
    const query = Object.assign({}, options);
    const requestProjectId = isUnsetProjectId(query.projectId)
      ? this.projectId
      : query.projectId;
    const projectId = resolveProjectIdOrReport(requestProjectId, err =>
      callback(err, null, null),
    );
    delete query.projectId;
    if (projectId === undefined) {
      return;
    }

    void this.storageTransport.makeRequest<{
      kind: string;
      nextPageToken?: string;
      items: HmacKeyMetadata[];
    }>(
      {
        url: `/storage/v1/projects/${projectId}/hmacKeys`,
        responseType: 'json',
        queryParameters: query as unknown as StorageQueryParameters,
        method: 'GET',
      },
      (err, data, resp) => {
        if (err) {
          callback(err, null, null, resp);
          return;
        }
        const itemsArray = data?.items ? data.items : [];
        let hmacKeys: HmacKey[];
        try {
          hmacKeys = itemsArray.map((hmacKey: HmacKeyMetadata) => {
            const hmacKeyInstance = this.hmacKey(hmacKey.accessId!, {
              projectId: isUnsetProjectId(hmacKey.projectId)
                ? requestProjectId
                : encodeProjectIdPathSegment(hmacKey.projectId),
            });
            hmacKeyInstance.metadata = hmacKey;
            return hmacKeyInstance;
          });
        } catch (e) {
          callback(e as Error, null, null, resp);
          return;
        }

        const nextQuery = data?.nextPageToken
          ? Object.assign({}, options, {pageToken: data.nextPageToken})
          : null;

        callback(null, hmacKeys, nextQuery, resp);
      },
    );
  }

  getServiceAccount(
    options?: GetServiceAccountOptions,
  ): Promise<GetServiceAccountResponse>;
  getServiceAccount(
    options?: GetServiceAccountOptions,
  ): Promise<GetServiceAccountResponse>;
  getServiceAccount(
    options: GetServiceAccountOptions,
    callback: GetServiceAccountCallback,
  ): void;
  getServiceAccount(callback: GetServiceAccountCallback): void;
  /**
   * @typedef {array} GetServiceAccountResponse
   * @property {object} 0 The service account resource.
   * @property {object} 1 The full HTTP API response, with the
   * {@link https://cloud.google.com/storage/docs/json_api/v1/projects/serviceAccount#resource| serviceAccount resource}
   * nested under `apiResponse.data`.
   */
  /**
   * @callback GetServiceAccountCallback
   * @param {?Error} err Request error, if any.
   * @param {object} serviceAccount The serviceAccount resource.
   * @param {string} serviceAccount.emailAddress The service account email
   *     address.
   * @param {object} apiResponse The full HTTP API response, with the
   * {@link https://cloud.google.com/storage/docs/json_api/v1/projects/serviceAccount#resource| serviceAccount resource}
   * nested under `apiResponse.data`.
   */
  /**
   * Get the email address of this project's Google Cloud Storage service
   * account.
   *
   * See {@link https://cloud.google.com/storage/docs/json_api/v1/projects/serviceAccount/get| Projects.serviceAccount: get API Documentation}
   * See {@link https://cloud.google.com/storage/docs/json_api/v1/projects/serviceAccount#resource| Projects.serviceAccount Resource}
   *
   * @param {object} [options] Configuration object.
   * @param {string} [options.userProject] User project to be billed for this
   *     request.
   * @param {GetServiceAccountCallback} [callback] Callback function.
   * @returns {Promise<GetServiceAccountResponse>} Resolves with `[serviceAccount, apiResponse]`,
   *     where payload properties are nested under `apiResponse.data`.
   *
   * @example
   * ```
   * const {Storage} = require('@google-cloud/storage');
   * const storage = new Storage();
   *
   * storage.getServiceAccount(function(err, serviceAccount, apiResponse) {
   *   if (!err) {
   *     const serviceAccountEmail = serviceAccount.emailAddress;
   *   }
   * });
   *
   * //-
   * // If the callback is omitted, we'll return a Promise.
   * //-
   * storage.getServiceAccount().then(function(data) {
   *   const serviceAccountEmail = data[0].emailAddress;
   *   const apiResponse = data[1];
   * });
   * ```
   */
  getServiceAccount(
    optionsOrCallback?: GetServiceAccountOptions | GetServiceAccountCallback,
    cb?: GetServiceAccountCallback,
  ): void | Promise<GetServiceAccountResponse> {
    const {options, callback} = normalize<GetServiceAccountOptions>(
      optionsOrCallback,
      cb,
    );

    const projectId = resolveProjectIdOrReport(this.projectId, err =>
      callback(err, null),
    );
    if (projectId === undefined) {
      return;
    }

    void this.storageTransport.makeRequest<ServiceAccount>(
      {
        method: 'GET',
        url: `/storage/v1/projects/${projectId}/serviceAccount`,
        queryParameters: (options || {}) as StorageQueryParameters,
        responseType: 'json',
      },
      (err, data, resp) => {
        if (err) {
          callback(err, null, resp);
          return;
        }
        const camelCaseResponse = {} as {[index: string]: string};

        for (const prop in data) {
          // eslint-disable-next-line no-prototype-builtins
          if (data.hasOwnProperty(prop)) {
            const camelCaseProp = prop.replace(/_(\w)/g, (_, match) =>
              match.toUpperCase(),
            );
            camelCaseResponse[camelCaseProp] = data![prop]!;
          }
        }

        callback(null, camelCaseResponse, resp);
      },
    );
  }

  /**
   * Get a reference to an HmacKey object.
   * Note: this does not fetch the HMAC key's metadata. Use HmacKey#get() to
   * retrieve and populate the metadata.
   *
   * To get a reference to an HMAC key that's not created for a service
   * account in the same project used to instantiate the Storage client,
   * supply the project's ID as `projectId` in the `options` argument.
   *
   * @param {string} accessId The HMAC key's access ID.
   * @param {HmacKeyOptions} options HmacKey constructor options.
   * @returns {HmacKey}
   * @see HmacKey
   *
   * @example
   * ```
   * const {Storage} = require('@google-cloud/storage');
   * const storage = new Storage();
   * const hmacKey = storage.hmacKey('ACCESS_ID');
   * ```
   */
  hmacKey(accessId: string, options?: HmacKeyOptions) {
    if (!accessId) {
      throw new Error(StorageExceptionMessages.HMAC_ACCESS_ID);
    }

    return new HmacKey(this, accessId, options);
  }
}

/*! Developer Documentation
 *
 * These methods can be auto-paginated.
 */
paginator.extend(Storage, ['getBuckets', 'getHmacKeys']);

/*! Developer Documentation
 *
 * All async methods (except for streams) will return a Promise in the event
 * that a callback is omitted.
 */
promisifyAll(Storage, {
  exclude: ['bucket', 'channel', 'hmacKey'],
});
