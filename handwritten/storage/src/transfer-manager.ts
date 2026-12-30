/*!
 * Copyright 2022 Google LLC. All Rights Reserved.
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

import {Bucket, UploadOptions, UploadResponse} from './bucket.js';
import {
  DownloadOptions,
  DownloadResponse,
  DownloadResponseWithStatus,
  File,
  FileExceptionMessages,
  RequestError,
  SkipReason,
} from './file.js';
import * as path from 'path';
import {createReadStream, existsSync, promises as fsp} from 'fs';
import {CRC32C} from './crc32c.js';
import {DEFAULT_UNIVERSE, GoogleAuth} from 'google-auth-library';
import {XMLParser, XMLBuilder} from 'fast-xml-parser';
import AsyncRetry from 'async-retry';
import {Gaxios, GaxiosError, GaxiosOptions, GaxiosResponse} from 'gaxios';
import {createHash} from 'crypto';
import {isIPv4} from 'net';
import {GCCL_GCS_CMD_KEY} from './nodejs-common/util.js';
import {buildAsyncRetryOptions} from './storage-transport.js';
import {
  augmentError,
  assertUniverseDomain,
  encodeURI as encodeUriPath,
  fixedEncodeURIComponent,
  getRuntimeTrackingString,
  getUserAgentString,
  getPLimit,
  isCustomEndpoint,
  sanitizeEndpoint,
} from './util.js';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import {getPackageJSON} from './package-json-helper.cjs';

const packageJson = getPackageJSON();

/**
 * Default number of concurrently executing promises to use when calling uploadManyFiles.
 *
 */
const DEFAULT_PARALLEL_UPLOAD_LIMIT = 5;
/**
 * Default number of concurrently executing promises to use when calling downloadManyFiles.
 *
 */
const DEFAULT_PARALLEL_DOWNLOAD_LIMIT = 5;
/**
 * Default number of concurrently executing promises to use when calling downloadFileInChunks.
 *
 */
const DEFAULT_PARALLEL_CHUNKED_DOWNLOAD_LIMIT = 5;
/**
 * The minimum size threshold in bytes at which to apply a chunked download strategy when calling downloadFileInChunks.
 *
 */
const DOWNLOAD_IN_CHUNKS_FILE_SIZE_THRESHOLD = 32 * 1024 * 1024;
/**
 * The chunk size in bytes to use when calling downloadFileInChunks.
 *
 */
const DOWNLOAD_IN_CHUNKS_DEFAULT_CHUNK_SIZE = 32 * 1024 * 1024;
/**
 * The chunk size in bytes to use when calling uploadFileInChunks.
 *
 */
const UPLOAD_IN_CHUNKS_DEFAULT_CHUNK_SIZE = 32 * 1024 * 1024;
/**
 * Default number of concurrently executing promises to use when calling uploadFileInChunks.
 *
 */
const DEFAULT_PARALLEL_CHUNKED_UPLOAD_LIMIT = 5;

const EMPTY_REGEX = '(?:)';
const MAX_SYMLINK_HOPS = 40;

function getErrorCode(err: unknown): string | undefined {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const {code} = err as {code?: unknown};
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

function isPathWithinBase(base: string, target: string): boolean {
  const relativeFromBase = path.relative(base, target);
  return !(
    path.isAbsolute(relativeFromBase) ||
    relativeFromBase.split(/[\\/]/).includes('..')
  );
}

/**
 * Resolves symbolic links in each segment of targetPath, keeping non-existent
 * trailing segments as-is. Throws an ELOOP error after maxSymlinkHops links.
 */
async function resolveCanonicalPath(
  targetPath: string,
  maxSymlinkHops = MAX_SYMLINK_HOPS,
): Promise<string> {
  const resolved = path.resolve(targetPath);
  const separatorRegex = process.platform === 'win32' ? /[\\/]+/ : /\/+/;
  const parsedRoot = path.parse(resolved).root;
  let current = parsedRoot;
  const pending = resolved
    .slice(parsedRoot.length)
    .split(separatorRegex)
    .filter(Boolean)
    .reverse();

  let hops = 0;
  let nonExistentDepth = 0;

  while (pending.length > 0) {
    const segment = pending.pop();
    if (segment === undefined || segment === '.') {
      continue;
    }
    if (segment === '..') {
      if (nonExistentDepth > 0) {
        nonExistentDepth--;
      }
      current = path.dirname(current);
      continue;
    }

    const candidate = path.join(current, segment);
    if (nonExistentDepth > 0) {
      nonExistentDepth++;
      current = candidate;
      continue;
    }

    try {
      const stat = await fsp.lstat(candidate);
      if (stat.isSymbolicLink()) {
        hops++;
        if (hops > maxSymlinkHops) {
          const loopError: NodeJS.ErrnoException = new Error(
            `Too many symbolic links encountered while resolving ${targetPath}`,
          );
          loopError.code = 'ELOOP';
          throw loopError;
        }
        let linkTarget = await fsp.readlink(candidate);
        if (process.platform === 'win32') {
          if (linkTarget.startsWith('\\\\?\\UNC\\')) {
            linkTarget = '\\\\' + linkTarget.slice('\\\\?\\UNC\\'.length);
          } else if (/^\\\\\?\\[a-zA-Z]:[\\/]/.test(linkTarget)) {
            linkTarget = linkTarget.slice('\\\\?\\'.length);
          }
        }
        let targetRemainder: string;
        if (path.isAbsolute(linkTarget)) {
          const linkRoot = path.parse(linkTarget).root;
          const currentRoot = path.parse(current).root;
          if (
            process.platform === 'win32' &&
            (linkRoot === '\\' || linkRoot === '/') &&
            /^[a-zA-Z]:/.test(currentRoot)
          ) {
            current = currentRoot.slice(0, 2) + path.sep;
          } else {
            current = linkRoot;
          }
          targetRemainder = linkTarget.slice(linkRoot.length);
        } else {
          targetRemainder = linkTarget;
        }
        const targetSegments = targetRemainder
          .split(separatorRegex)
          .filter(Boolean);
        for (let i = targetSegments.length - 1; i >= 0; i--) {
          pending.push(targetSegments[i]);
        }
        continue;
      }
      current = candidate;
    } catch (err) {
      const code = getErrorCode(err);
      if (code === 'ENOENT' || code === 'ENOTDIR') {
        nonExistentDepth = 1;
        current = candidate;
        continue;
      }
      throw err;
    }
  }

  return current;
}

async function isCanonicalDestinationWithinBase(
  canonicalBase: string,
  destinationPath: string,
): Promise<boolean> {
  try {
    const canonicalDestination = await resolveCanonicalPath(destinationPath);
    return isPathWithinBase(canonicalBase, canonicalDestination);
  } catch (err) {
    if (getErrorCode(err) === 'ELOOP') {
      return false;
    }
    throw err;
  }
}

function createSkippedDownloadResult(
  fileName: string,
  reason: SkipReason,
  localPath?: string,
  error?: Error,
): DownloadResponseWithStatus {
  const skippedResult = [Buffer.alloc(0)] as DownloadResponseWithStatus;
  skippedResult.skipped = true;
  skippedResult.reason = reason;
  skippedResult.fileName = fileName;
  if (localPath !== undefined) {
    skippedResult.localPath = localPath;
  }
  if (error !== undefined) {
    skippedResult.error = error;
  }
  return skippedResult;
}

/**
 * The `gccl-gcs-cmd` value for the `X-Goog-API-Client` header.
 * Example: `gccl-gcs-cmd/tm.upload_many`
 *
 * @see {@link GCCL_GCS_CMD}.
 * @see {@link GCCL_GCS_CMD_KEY}.
 */
const GCCL_GCS_CMD_FEATURE = {
  UPLOAD_MANY: 'tm.upload_many',
  DOWNLOAD_MANY: 'tm.download_many',
  UPLOAD_SHARDED: 'tm.upload_sharded',
  DOWNLOAD_SHARDED: 'tm.download_sharded',
};

export interface UploadManyFilesOptions {
  concurrencyLimit?: number;
  customDestinationBuilder?(
    path: string,
    options: UploadManyFilesOptions,
  ): string;
  skipIfExists?: boolean;
  prefix?: string;
  passthroughOptions?: Omit<UploadOptions, 'destination'>;
}

export interface DownloadManyFilesOptions {
  concurrencyLimit?: number;
  prefix?: string;
  stripPrefix?: string;
  passthroughOptions?: DownloadOptions;
  skipIfExists?: boolean;
}

export interface DownloadFileInChunksOptions {
  concurrencyLimit?: number;
  chunkSizeBytes?: number;
  destination?: string;
  validation?: 'crc32c' | boolean;
  noReturnData?: boolean;
}

export interface UploadFileInChunksOptions {
  concurrencyLimit?: number;
  chunkSizeBytes?: number;
  uploadName?: string;
  maxQueueSize?: number;
  uploadId?: string;
  autoAbortFailure?: boolean;
  partsMap?: Map<number, string>;
  validation?: 'md5' | 'crc32c' | false;
  headers?: {[key: string]: string};
}

interface MultiPartUploadErrorResponse {
  error?: object;
}

export interface MultiPartUploadHelper {
  bucket: Bucket;
  fileName: string;
  uploadId?: string;
  partsMap?: Map<number, string>;
  initiateUpload(headers?: {[key: string]: string}): Promise<void>;
  uploadPart(
    partNumber: number,
    chunk: Buffer,
    validation?: 'md5' | 'crc32c' | false,
  ): Promise<void>;
  completeUpload(): Promise<GaxiosResponse | undefined>;
  abortUpload(): Promise<void>;
}

export type MultiPartHelperGenerator = (
  bucket: Bucket,
  fileName: string,
  uploadId?: string,
  partsMap?: Map<number, string>,
) => MultiPartUploadHelper;

const defaultMultiPartGenerator: MultiPartHelperGenerator = (
  bucket,
  fileName,
  uploadId,
  partsMap,
) => {
  return new XMLMultiPartUploadHelper(bucket, fileName, uploadId, partsMap);
};

export class MultiPartUploadError extends Error {
  private uploadId: string;
  private partsMap: Map<number, string>;

  constructor(
    message: string,
    uploadId: string,
    partsMap: Map<number, string>,
  ) {
    super(message);
    this.uploadId = uploadId;
    this.partsMap = partsMap;
  }
}
/**
 * Validates a Cloud Storage bucket name before constructing XML API URLs.
 *
 * @param {string} bucketName The bucket name to validate.
 * @param {boolean} usePathStyle Whether the target endpoint uses path-style URLs.
 */
function validateBucketName(bucketName: string, usePathStyle: boolean): void {
  if (typeof bucketName !== 'string' || bucketName.length === 0) {
    throw new Error(
      'Invalid bucket name: bucket name must be a non-empty string.',
    );
  }
  const safeName = JSON.stringify(bucketName);
  if (/[^\x20-\x7e]/.test(bucketName)) {
    throw new Error(
      `Invalid bucket name ${safeName}: bucket name must contain only printable ASCII characters.`,
    );
  }
  if (usePathStyle) {
    if (
      bucketName.includes('/') ||
      bucketName.includes('\\') ||
      bucketName === '.' ||
      bucketName === '..'
    ) {
      throw new Error(
        `Invalid bucket name ${safeName}: bucket name must not contain "/" or "\\" or be "." or "..".`,
      );
    }
    return;
  }

  const maxLength = bucketName.includes('.') ? 222 : 63;
  if (bucketName.length < 3 || bucketName.length > maxLength) {
    throw new Error(
      `Invalid bucket name ${safeName}: bucket name length must be between 3 and ${maxLength} characters.`,
    );
  }
  if (bucketName.includes('..')) {
    throw new Error(
      `Invalid bucket name ${safeName}: bucket name must not contain consecutive dots ("..").`,
    );
  }
  if (isIPv4(bucketName)) {
    throw new Error(
      `Invalid bucket name ${safeName}: bucket name must not be formatted as an IPv4 address.`,
    );
  }
  if (!/^[a-z0-9][a-z0-9._-]*[a-z0-9]$/.test(bucketName)) {
    throw new Error(
      `Invalid bucket name ${safeName}: Cloud Storage bucket names must contain only lowercase ASCII letters, numbers, hyphens, underscores, and dots, and must start and end with a letter or number.`,
    );
  }
  if (bucketName.split('.').some(label => label.length > 63)) {
    throw new Error(
      `Invalid bucket name ${safeName}: each dot-separated component must be at most 63 characters.`,
    );
  }
}

/**
 * Encodes an object name for use as a URL pathname while preserving `/` path
 * separators and preventing dot-segment traversal or query/fragment injection.
 *
 * @param {string} fileName The object name to encode.
 * @returns {string} The encoded pathname segment(s).
 */
function encodeObjectName(fileName: string): string {
  if (typeof fileName !== 'string' || fileName.length === 0) {
    throw new Error('Invalid file name: file name must be a non-empty string.');
  }
  if (
    fileName.split('/').some(segment => segment === '.' || segment === '..')
  ) {
    throw new Error(
      `Invalid file name ${JSON.stringify(
        fileName,
      )}: XML multipart upload does not support "." or ".." path segments; use bucket.upload() instead.`,
    );
  }
  try {
    return encodeUriPath(fileName, false);
  } catch (err) {
    if (err instanceof URIError) {
      throw new Error(
        `Invalid file name ${JSON.stringify(fileName)}: ${err.message}`,
      );
    }
    throw err;
  }
}

/**
 * Class representing an implementation of MPU in the XML API. This class is not meant for public usage.
 *
 * @private
 * @internal
 *
 */
export class XMLMultiPartUploadHelper implements MultiPartUploadHelper {
  public partsMap;
  public uploadId;
  public bucket;
  public fileName;

  private authClient?: GoogleAuth;
  private requester: GoogleAuth | Gaxios;
  private universeDomain;
  private xmlParser;
  private xmlBuilder;
  private baseUrl: URL;
  private retryOptions;

  /**
   * @throws {Error} If `bucket.name`, `fileName`, `apiEndpoint`, or a supplied `uploadId` is invalid.
   */
  constructor(
    bucket: Bucket,
    fileName: string,
    uploadId?: string,
    partsMap?: Map<number, string>,
  ) {
    if (uploadId !== undefined) {
      if (typeof uploadId !== 'string' || uploadId.length === 0) {
        throw new Error(
          'Invalid uploadId: uploadId must be a non-empty string.',
        );
      }
    }

    const useAuth =
      !bucket.storage.customEndpoint ||
      Boolean(bucket.storage.useAuthWithCustomEndpoint);
    if (useAuth) {
      this.authClient =
        bucket.storage.storageTransport?.authClient || new GoogleAuth();
      this.requester = this.authClient;
    } else {
      const transport = bucket.storage.storageTransport;
      const gaxiosDefaults = transport?.gaxiosInstance?.defaults
        ? {...transport.gaxiosInstance.defaults}
        : undefined;
      if (gaxiosDefaults) {
        delete gaxiosDefaults.adapter;
      }
      const requester = new Gaxios(gaxiosDefaults);
      const reqInterceptors = [
        ...(transport?.gaxiosInstance?.interceptors?.request?.values() ?? []),
        ...(bucket.storage.interceptors ?? []),
      ];
      for (const inter of reqInterceptors) {
        if (inter && !requester.interceptors.request.has(inter)) {
          requester.interceptors.request.add(inter);
        }
      }
      for (const inter of transport?.gaxiosInstance?.interceptors?.response?.values() ??
        []) {
        if (inter) {
          requester.interceptors.response.add(inter);
        }
      }
      this.requester = requester;
    }
    this.universeDomain = bucket.storage.universeDomain ?? DEFAULT_UNIVERSE;
    this.uploadId = uploadId ?? '';
    this.bucket = bucket;
    this.fileName = fileName;

    const sanitizedEndpoint = sanitizeEndpoint(this.bucket.storage.apiEndpoint);
    const apiUrl = new URL(sanitizedEndpoint);
    if (apiUrl.protocol !== 'http:' && apiUrl.protocol !== 'https:') {
      throw new Error(
        `Invalid API endpoint protocol "${apiUrl.protocol}": expected "http:" or "https:".`,
      );
    }
    if (apiUrl.username !== '' || apiUrl.password !== '') {
      throw new Error(
        'Invalid API endpoint: URL must not contain embedded credentials.',
      );
    }

    const usePathStyle = isCustomEndpoint(
      sanitizedEndpoint,
      this.universeDomain,
    );
    validateBucketName(bucket.name, usePathStyle);

    const apiBasePath = apiUrl.pathname.replace(/\/+$/, '');
    const baseUrl = new URL(apiUrl.origin);
    const encodedFileName = encodeObjectName(fileName);
    if (usePathStyle) {
      baseUrl.pathname = `${apiBasePath}/${fixedEncodeURIComponent(
        bucket.name,
      )}/${encodedFileName}`;
    } else {
      const expectedHostname = `${bucket.name}.${apiUrl.hostname}`;
      baseUrl.hostname = expectedHostname;
      baseUrl.pathname = `/${encodedFileName}`;
      if (baseUrl.hostname !== expectedHostname) {
        throw new Error(
          `Constructed URL hostname "${baseUrl.hostname}" does not match expected bucket host "${expectedHostname}".`,
        );
      }
    }

    this.baseUrl = baseUrl;
    this.xmlBuilder = new XMLBuilder({arrayNodeName: 'Part'});
    this.xmlParser = new XMLParser({parseTagValue: false});
    this.partsMap = partsMap || new Map<number, string>();
    this.retryOptions = buildAsyncRetryOptions(
      this.bucket.storage.retryOptions,
    );
  }

  #assertValidUploadId(): void {
    if (typeof this.uploadId !== 'string' || this.uploadId.length === 0) {
      throw new Error('Invalid uploadId: uploadId must be a non-empty string.');
    }
  }

  #buildRequestUrl(queryParams: Record<string, string>): string {
    const url = new URL(this.baseUrl.toString());
    url.search = new URLSearchParams(queryParams).toString();
    return url.toString();
  }

  async #assertAuth(): Promise<void> {
    if (this.authClient) {
      await assertUniverseDomain(this.authClient, this.universeDomain);
    }
  }

  async #request<T>(opts: GaxiosOptions): Promise<GaxiosResponse<T>> {
    return this.requester.request<T>(opts);
  }

  #setGoogApiClientHeaders(headers = new Headers()): Headers {
    const existingGoogApiClient = headers.get('x-goog-api-client');
    if (existingGoogApiClient) {
      if (
        !existingGoogApiClient.includes(GCCL_GCS_CMD_FEATURE.UPLOAD_SHARDED)
      ) {
        headers.set(
          'x-goog-api-client',
          `${existingGoogApiClient} gccl-gcs-cmd/${GCCL_GCS_CMD_FEATURE.UPLOAD_SHARDED}`,
        );
      }
    } else {
      headers.set(
        'x-goog-api-client',
        `${getRuntimeTrackingString()} gccl/${
          packageJson.version
        } gccl-gcs-cmd/${GCCL_GCS_CMD_FEATURE.UPLOAD_SHARDED}`,
      );
    }

    if (!headers.has('user-agent')) {
      headers.set('User-Agent', getUserAgentString());
    }

    return headers;
  }

  /**
   * Initiates a multipart upload (MPU) to the XML API and stores the resultant upload id.
   *
   * @returns {Promise<void>}
   */
  async initiateUpload(headers?: {[key: string]: string}): Promise<void> {
    const headersObject = new Headers(headers);
    const initiateUrl = new URL(this.baseUrl.toString());
    initiateUrl.search = 'uploads';
    const url = initiateUrl.toString();
    await this.#assertAuth();
    return AsyncRetry(async bail => {
      try {
        const res = await this.#request<
          string | Buffer | MultiPartUploadErrorResponse
        >({
          headers: this.#setGoogApiClientHeaders(headersObject),
          method: 'POST',
          url,
        });

        if ((res?.data as MultiPartUploadErrorResponse)?.error) {
          throw (res.data as MultiPartUploadErrorResponse).error;
        }
        let parsedUploadId: unknown;
        if (typeof res.data === 'string' || Buffer.isBuffer(res.data)) {
          const parsedXML = this.xmlParser.parse(res.data);
          parsedUploadId = parsedXML?.InitiateMultipartUploadResult?.UploadId;
        }
        if (typeof parsedUploadId !== 'string' || parsedUploadId.length === 0) {
          throw new Error('Failed to parse UploadId from response');
        }
        this.uploadId = parsedUploadId;
      } catch (e) {
        this.#handleErrorResponse(e as Error, bail);
      }
    }, this.retryOptions);
  }

  /**
   * Uploads the provided chunk of data to the XML API using the previously created upload id.
   *
   * @param {number} partNumber the sequence number of this chunk.
   * @param {Buffer} chunk the chunk of data to be uploaded.
   * @param {string | false} validation whether or not to include the md5 hash in the headers to cause the server
   * to validate the chunk was not corrupted.
   * @returns {Promise<void>}
   * @throws {Error} If `uploadId` is empty or `partNumber` is not a positive integer.
   */
  async uploadPart(
    partNumber: number,
    chunk: Buffer,
    validation?: 'md5' | 'crc32c' | false,
  ): Promise<void> {
    this.#assertValidUploadId();
    if (!Number.isInteger(partNumber) || partNumber < 1) {
      throw new Error(
        `Invalid partNumber "${partNumber}": partNumber must be a positive integer.`,
      );
    }
    const url = this.#buildRequestUrl({
      partNumber: String(partNumber),
      uploadId: this.uploadId,
    });
    const headers: Headers = this.#setGoogApiClientHeaders();

    if (validation === 'md5') {
      const hash = createHash('md5').update(chunk).digest('base64');
      headers.set('Content-MD5', hash);
    } else if (validation === 'crc32c') {
      const crc = new CRC32C();
      crc.update(chunk);
      headers.set('x-goog-hash', `crc32c=${crc.toString()}`);
    }

    await this.#assertAuth();
    return AsyncRetry(async bail => {
      try {
        const res = await this.#request<MultiPartUploadErrorResponse>({
          url,
          method: 'PUT',
          body: chunk,
          headers,
        });
        if (res.data && res.data.error) {
          throw res.data.error;
        }
        const resHeaders = new Headers(res.headers);
        this.partsMap.set(partNumber, resHeaders.get('etag')!);
      } catch (e) {
        this.#handleErrorResponse(e as Error, bail);
      }
    }, this.retryOptions);
  }

  /**
   * Sends the final request of the MPU to tell GCS the upload is now complete.
   *
   * @returns {Promise<void>}
   * @throws {Error} If `uploadId` is empty.
   */
  async completeUpload(): Promise<GaxiosResponse | undefined> {
    this.#assertValidUploadId();
    const url = this.#buildRequestUrl({uploadId: this.uploadId});
    const sortedMap = new Map(
      [...this.partsMap.entries()].sort((a, b) => a[0] - b[0]),
    );
    const parts: {}[] = [];
    for (const entry of sortedMap.entries()) {
      parts.push({PartNumber: entry[0], ETag: entry[1]});
    }
    const body = `<CompleteMultipartUpload>${this.xmlBuilder.build(
      parts,
    )}</CompleteMultipartUpload>`;
    await this.#assertAuth();
    return AsyncRetry(async bail => {
      try {
        const res = await this.#request<MultiPartUploadErrorResponse>({
          headers: this.#setGoogApiClientHeaders(),
          url,
          method: 'POST',
          body,
        });
        if (res.data && res.data.error) {
          throw res.data.error;
        }
        return res as unknown as GaxiosResponse;
      } catch (e) {
        this.#handleErrorResponse(e as Error, bail);
        return;
      }
    }, this.retryOptions);
  }

  /**
   * Aborts an multipart upload that is in progress. Once aborted, any parts in the process of being uploaded fail,
   * and future requests using the upload ID fail.
   *
   * @returns {Promise<void>}
   * @throws {Error} If `uploadId` is empty.
   */
  async abortUpload(): Promise<void> {
    this.#assertValidUploadId();
    const url = this.#buildRequestUrl({uploadId: this.uploadId});
    await this.#assertAuth();
    return AsyncRetry(async bail => {
      try {
        const res = await this.#request<MultiPartUploadErrorResponse>({
          url,
          method: 'DELETE',
        });
        if (res.data && res.data.error) {
          throw res.data.error;
        }
      } catch (e) {
        this.#handleErrorResponse(e as GaxiosError, bail);
        return;
      }
    }, this.retryOptions);
  }

  /**
   * Handles error responses and calls the bail function if the error should not be retried.
   *
   * @param {Error} err the thrown error
   * @param {Function} bail if the error can not be retried, the function to be called.
   */
  #handleErrorResponse(err: Error, bail: Function) {
    if (
      this.retryOptions.retries !== 0 &&
      this.bucket.storage.retryOptions.autoRetry &&
      this.bucket.storage.retryOptions.retryableErrorFn!(err as GaxiosError)
    ) {
      throw augmentError(err);
    } else {
      bail(augmentError(err));
    }
  }
}

/**
 * Create a TransferManager object to perform parallel transfer operations on a Cloud Storage bucket.
 *
 * @class
 * @hideconstructor
 *
 * @param {Bucket} bucket A {@link Bucket} instance
 *
 */
export class TransferManager {
  bucket: Bucket;
  constructor(bucket: Bucket) {
    this.bucket = bucket;
  }

  /**
   * @typedef {object} UploadManyFilesOptions
   * @property {number} [concurrencyLimit] The number of concurrently executing promises
   * to use when uploading the files.
   * @property {Function} [customDestinationBuilder] A function that will take the current path of a local file
   * and return a string representing a custom path to be used to upload the file to GCS.
   * @property {boolean} [skipIfExists] Do not upload the file if it already exists in
   * the bucket. This will set the precondition ifGenerationMatch = 0.
   * @property {string} [prefix] A prefix to append to all of the uploaded files.
   * @property {object} [passthroughOptions] {@link UploadOptions} Options to be passed through
   * to each individual upload operation.
   *
   */
  /**
   * Upload multiple files in parallel to the bucket. This is a convenience method
   * that utilizes {@link Bucket#upload} to perform the upload.
   *
   * Symbolic links (including top-level directory symbolic links, nested
   * symbolic links encountered during directory traversal, and symbolic links
   * provided in a file path array) are skipped and omitted from the returned
   * {@link UploadResponse} array.
   *
   * @param {array | string} [filePathsOrDirectory] An array of fully qualified paths to the files or a directory name.
   * If a directory name is provided, the directory will be recursively walked and all files will be added to the upload list
   * to be uploaded to the bucket.
   * @param {UploadManyFilesOptions} [options] Configuration options.
   * @returns {Promise<UploadResponse[]>}
   *
   * @example
   * ```
   * const {Storage} = require('@google-cloud/storage');
   * const storage = new Storage();
   * const bucket = storage.bucket('my-bucket');
   * const transferManager = new TransferManager(bucket);
   *
   * //-
   * // Upload multiple files in parallel.
   * //-
   * const response = await transferManager.uploadManyFiles(['/local/path/file1.txt, 'local/path/file2.txt']);
   * // Your bucket now contains:
   * // - "local/path/file1.txt" (with the contents of '/local/path/file1.txt')
   * // - "local/path/file2.txt" (with the contents of '/local/path/file2.txt')
   * const response = await transferManager.uploadManyFiles('/local/directory');
   * // Your bucket will now contain all files contained in '/local/directory' maintaining the subdirectory structure.
   * ```
   *
   */
  async uploadManyFiles(
    filePathsOrDirectory: string[] | string,
    options: UploadManyFilesOptions = {},
  ): Promise<UploadResponse[]> {
    if (options.skipIfExists && options.passthroughOptions?.preconditionOpts) {
      options.passthroughOptions.preconditionOpts.ifGenerationMatch = 0;
    } else if (
      options.skipIfExists &&
      options.passthroughOptions === undefined
    ) {
      options.passthroughOptions = {
        preconditionOpts: {
          ifGenerationMatch: 0,
        },
      };
    }

    const pLimit = await getPLimit();
    const limit = pLimit(
      options.concurrencyLimit || DEFAULT_PARALLEL_UPLOAD_LIMIT,
    );
    const promises: Promise<UploadResponse>[] = [];
    let allPaths: string[] = [];
    if (!Array.isArray(filePathsOrDirectory)) {
      const parsedRoot = path.parse(filePathsOrDirectory).root;
      const trailingSepPattern =
        process.platform === 'win32' ? /[\\/]+$/ : /\/+$/;
      const trimmedPath = filePathsOrDirectory.replace(trailingSepPattern, '');
      const rootPath =
        trimmedPath.length > parsedRoot.length
          ? trimmedPath
          : parsedRoot || filePathsOrDirectory;
      const rootStat = await fsp.lstat(rootPath);
      if (!rootStat.isSymbolicLink()) {
        for await (const curPath of this.getPathsFromDirectory(
          filePathsOrDirectory,
        )) {
          allPaths.push(curPath);
        }
      }
    } else {
      allPaths = filePathsOrDirectory;
    }

    for (const filePath of allPaths) {
      const stat = await fsp.lstat(filePath);
      if (stat.isDirectory() || stat.isSymbolicLink()) {
        continue;
      }

      const passThroughOptionsCopy: UploadOptions = {
        ...options.passthroughOptions,
        [GCCL_GCS_CMD_KEY]: GCCL_GCS_CMD_FEATURE.UPLOAD_MANY,
      };

      passThroughOptionsCopy.destination = options.customDestinationBuilder
        ? options.customDestinationBuilder(filePath, options)
        : filePath.split(path.sep).join(path.posix.sep);
      if (options.prefix) {
        passThroughOptionsCopy.destination = path.posix.join(
          ...options.prefix.split(path.sep),
          passThroughOptionsCopy.destination,
        );
      }

      promises.push(
        limit(() =>
          this.bucket.upload(filePath, passThroughOptionsCopy as UploadOptions),
        ),
      );
    }

    return Promise.all(promises);
  }

  /**
   * @typedef {object} DownloadManyFilesOptions
   * @property {number} [concurrencyLimit] The number of concurrently executing promises
   * to use when downloading the files.
   * @property {string} [prefix] A prefix to append to all of the downloaded files.
   * @property {string} [stripPrefix] A prefix to remove from all of the downloaded files.
   * @property {object} [passthroughOptions] {@link DownloadOptions} Options to be passed through
   * to each individual download operation.
   * @property {boolean} [skipIfExists] Do not download the file if it already exists in
   * the destination.
   *
   */
  /**
   * Download multiple files in parallel to the local filesystem. This is a convenience method
   * that utilizes {@link File#download} to perform the download.
   *
   * @param {array | string} [filesOrFolder] An array of file name strings or file objects to be downloaded. If
   * a string is provided this will be treated as a GCS prefix and all files with that prefix will be downloaded.
   * @param {DownloadManyFilesOptions} [options] Configuration options. Setting options.prefix or options.stripPrefix
   * or options.passthroughOptions.destination will cause the downloaded files to be written to the file system
   * instead of being returned as a buffer.
   * @returns {Promise<DownloadResponse[]>}
   *
   * @behavior
   * **Return shape change (breaking/observable behavior):**
   * - Previously, the returned array only contained entries for files that were successfully downloaded.
   * - This meant the response length could be smaller than the number of requested input files.
   * - Now, the returned array always has the same length and ordering as the input file list.
   * - Each index in the response corresponds directly to the same index in the input.
   * - Files that are skipped or fail will still have an entry in the result with:
   *   - `skipped = true`
   *   - `reason` populated with a {@link SkipReason}
   *
   * **New guarantees:**
   * - Response length === number of requested files
   * - Stable positional mapping between input and output
   * - All outcomes (success, skipped, error) are explicitly represented
   *
   * @security
   * **Path traversal protection (new):**
   * - File paths are resolved relative to the configured destination directory.
   * - Any file whose resolved path escapes the base destination directory is rejected.
   * - This prevents directory traversal attacks (e.g. `../../etc/passwd`).
   * - Such files are not downloaded and instead return:
   *   - `skipped = true`
   *   - `reason = SkipReason.PATH_TRAVERSAL`
   *
   * **Additional validation:**
   * - File names containing illegal drive prefixes (e.g. `C:\`) are skipped
   * to prevent unintended writes on host systems.
   *
   * @example
   * ```
   * const {Storage} = require('@google-cloud/storage');
   * const storage = new Storage();
   * const bucket = storage.bucket('my-bucket');
   * const transferManager = new TransferManager(bucket);
   *
   * //-
   * // Download multiple files in parallel.
   * //-
   * const response = await transferManager.downloadManyFiles(['file1.txt', 'file2.txt']);
   * // The following files have been downloaded:
   * // - "file1.txt" (with the contents from my-bucket.file1.txt)
   * // - "file2.txt" (with the contents from my-bucket.file2.txt)
   * // response.length === 2 (always matches input length)
   * // Each entry corresponds to the respective input file
   * const response = await transferManager.downloadManyFiles([bucket.File('file1.txt'), bucket.File('file2.txt')]);
   * // The following files have been downloaded:
   * // - "file1.txt" (with the contents from my-bucket.file1.txt)
   * // - "file2.txt" (with the contents from my-bucket.file2.txt)
   * const response = await transferManager.downloadManyFiles('test-folder');
   * // All files with GCS prefix of 'test-folder' have been processed.
   * // Skipped or failed files are still included in the response.
   * ```
   *
   */
  async downloadManyFiles(
    filesOrFolder: File[] | string[] | string,
    options: DownloadManyFilesOptions = {},
  ): Promise<void | DownloadResponse[]> {
    const pLimit = await getPLimit();
    const limit = pLimit(
      options.concurrencyLimit || DEFAULT_PARALLEL_DOWNLOAD_LIMIT,
    );
    const promises: Promise<void>[] = [];
    let files: File[] = [];

    // `prefix` is documented as being prepended to every downloaded file, and
    // may be combined with `passthroughOptions.destination`.
    const baseDestination = path.resolve(
      path.join(
        options.prefix || '',
        options.passthroughOptions?.destination || '',
      ),
    );
    const canonicalBase = await resolveCanonicalPath(baseDestination);

    if (!Array.isArray(filesOrFolder)) {
      const directoryFiles = await this.bucket.getFiles({
        prefix: filesOrFolder,
      });
      files = directoryFiles[0];
    } else {
      files = filesOrFolder.map(curFile => {
        if (typeof curFile === 'string') {
          return this.bucket.file(curFile);
        }
        return curFile;
      });
    }

    const stripRegexString = options.stripPrefix
      ? `^${options.stripPrefix}`
      : EMPTY_REGEX;
    const regex = new RegExp(stripRegexString, 'g');

    const finalResults: DownloadResponseWithStatus[] = new Array(files.length);

    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      const hasIllegalDrive = /^[a-zA-Z]:/.test(file.name);
      if (hasIllegalDrive) {
        finalResults[i] = createSkippedDownloadResult(
          file.name,
          SkipReason.ILLEGAL_CHARACTER,
        );
        continue;
      }

      const fileName = options.stripPrefix
        ? file.name.replace(regex, '')
        : file.name;

      const dest = fileName.replace(/^[\\/]+/, '');

      const resolvedPath = path.resolve(baseDestination, dest);
      if (!isPathWithinBase(baseDestination, resolvedPath)) {
        finalResults[i] = createSkippedDownloadResult(
          file.name,
          SkipReason.PATH_TRAVERSAL,
          resolvedPath,
        );
        continue;
      }

      const isDirectory =
        file.name.endsWith(path.sep) || file.name.endsWith('/');

      promises.push(
        limit(async () => {
          const passThroughOptionsCopy = {
            ...options.passthroughOptions,
            destination: resolvedPath,
            [GCCL_GCS_CMD_KEY]: GCCL_GCS_CMD_FEATURE.DOWNLOAD_MANY,
          };

          try {
            const ensureDestinationWithinBase = async (): Promise<boolean> => {
              if (
                await isCanonicalDestinationWithinBase(
                  canonicalBase,
                  resolvedPath,
                )
              ) {
                return true;
              }
              finalResults[i] = createSkippedDownloadResult(
                file.name,
                SkipReason.PATH_TRAVERSAL,
                resolvedPath,
              );
              return false;
            };

            if (!(await ensureDestinationWithinBase())) {
              return;
            }

            if (options.skipIfExists && existsSync(resolvedPath)) {
              finalResults[i] = createSkippedDownloadResult(
                file.name,
                SkipReason.ALREADY_EXISTS,
                resolvedPath,
              );
              return;
            }

            if (isDirectory) {
              await fsp.mkdir(resolvedPath, {recursive: true});
              const dirResp = [Buffer.alloc(0)] as DownloadResponseWithStatus;
              dirResp.skipped = false;
              dirResp.fileName = file.name;
              dirResp.localPath = resolvedPath;
              finalResults[i] = dirResp;
              return;
            }

            await fsp.mkdir(path.dirname(resolvedPath), {recursive: true});

            if (!(await ensureDestinationWithinBase())) {
              return;
            }

            const resp = (await file.download(
              passThroughOptionsCopy,
            )) as DownloadResponseWithStatus;

            finalResults[i] = {
              ...resp,
              skipped: false,
              fileName: file.name,
              localPath: resolvedPath,
            } as DownloadResponse;
          } catch (err) {
            finalResults[i] = createSkippedDownloadResult(
              file.name,
              SkipReason.DOWNLOAD_ERROR,
              resolvedPath,
              err instanceof Error ? err : new Error(String(err)),
            );
          }
        }),
      );
    }

    await Promise.all(promises);
    return finalResults;
  }

  /**
   * @typedef {object} DownloadFileInChunksOptions
   * @property {number} [concurrencyLimit] The number of concurrently executing promises
   * to use when downloading the file.
   * @property {number} [chunkSizeBytes] The size in bytes of each chunk to be downloaded.
   * @property {'crc32c' | boolean} [validation] Whether or not to perform a CRC32C validation check when download is complete. Defaults to 'crc32c'.
   * @property {boolean} [noReturnData] Whether or not to return the downloaded data. A `true` value here would be useful for files with a size that will not fit into memory.
   *
   */
  /**
   * Download a large file in chunks utilizing parallel download operations. This is a convenience method
   * that utilizes {@link File#download} to perform the download.
   *
   * @param {File | string} fileOrName {@link File} to download.
   * @param {DownloadFileInChunksOptions} [options] Configuration options.
   * @returns {Promise<void | DownloadResponse>}
   *
   * @example
   * ```
   * const {Storage} = require('@google-cloud/storage');
   * const storage = new Storage();
   * const bucket = storage.bucket('my-bucket');
   * const transferManager = new TransferManager(bucket);
   *
   * //-
   * // Download a large file in chunks utilizing parallel operations.
   * // CRC32C validation is performed by default.
   * //-
   * const response = await transferManager.downloadFileInChunks(bucket.file('large-file.txt');
   * // Your local directory now contains:
   * // - "large-file.txt" (with the contents from my-bucket.large-file.txt)
   *
   * //-
   * // To disable validation:
   * //-
   * const responseWithoutValidation = await transferManager.downloadFileInChunks(
   *   bucket.file('large-file.txt'),
   *   { validation: false }
   * );
   * ```
   *
   */
  async downloadFileInChunks(
    fileOrName: File | string,
    options: DownloadFileInChunksOptions = {},
  ): Promise<void | DownloadResponse> {
    const pLimit = await getPLimit();
    let chunkSize =
      options.chunkSizeBytes || DOWNLOAD_IN_CHUNKS_DEFAULT_CHUNK_SIZE;
    let limit = pLimit(
      options.concurrencyLimit || DEFAULT_PARALLEL_CHUNKED_DOWNLOAD_LIMIT,
    );
    const noReturnData = Boolean(options.noReturnData);
    const promises: Promise<Buffer | void>[] = [];
    const file: File =
      typeof fileOrName === 'string'
        ? this.bucket.file(fileOrName)
        : fileOrName;

    // Default validation to 'crc32c' if undefined or true, otherwise respect user's value
    const validation =
      options.validation === undefined || options.validation === true
        ? 'crc32c'
        : options.validation;

    const fileInfo = await file.get();
    const size = parseInt(fileInfo[0].metadata.size!.toString());
    // If the file size does not meet the threshold download it as a single chunk.
    if (size < DOWNLOAD_IN_CHUNKS_FILE_SIZE_THRESHOLD) {
      limit = pLimit(1);
      chunkSize = size;
    }

    let start = 0;
    const filePath = options.destination || path.basename(file.name);
    const fileToWrite = await fsp.open(filePath, 'w');
    while (start < size) {
      const chunkStart = start;
      let chunkEnd = start + chunkSize - 1;
      chunkEnd = chunkEnd > size ? size : chunkEnd;
      promises.push(
        limit(async () => {
          const resp = await file.download({
            start: chunkStart,
            end: chunkEnd,
            [GCCL_GCS_CMD_KEY]: GCCL_GCS_CMD_FEATURE.DOWNLOAD_SHARDED,
            validation: false, // Disable validation on individual chunks
          });
          const result = await fileToWrite.write(
            resp[0],
            0,
            resp[0].length,
            chunkStart,
          );
          if (noReturnData) return;
          return result.buffer;
        }),
      );

      start += chunkSize;
    }

    let chunks: Array<Buffer | void>;
    try {
      chunks = await Promise.all(promises);
    } finally {
      await fileToWrite.close();
    }

    // Check against the defaulted validation option
    if (validation === 'crc32c' && fileInfo[0].metadata.crc32c) {
      const downloadedCrc32C = await CRC32C.fromFile(filePath);
      if (!downloadedCrc32C.validate(fileInfo[0].metadata.crc32c)) {
        const mismatchError = new RequestError(
          FileExceptionMessages.DOWNLOAD_MISMATCH,
        );
        mismatchError.code = 'CONTENT_DOWNLOAD_MISMATCH';
        throw mismatchError;
      }
    }

    if (noReturnData) return;
    return [Buffer.concat(chunks as Buffer[], size)];
  }

  /**
   * @typedef {object} UploadFileInChunksOptions
   * @property {number} [concurrencyLimit] The number of concurrently executing promises
   * to use when uploading the file.
   * @property {number} [chunkSizeBytes] The size in bytes of each chunk to be uploaded.
   * @property {string} [uploadName] Name of the file when saving to GCS. If omitted the name is taken from the file path.
   * @property {number} [maxQueueSize] The number of chunks to be uploaded to hold in memory concurrently. If not specified
   * defaults to the specified concurrency limit.
   * @property {string} [uploadId] If specified attempts to resume a previous upload.
   * @property {Map} [partsMap] If specified alongside uploadId, attempts to resume a previous upload from the last chunk
   * specified in partsMap
   * @property {object} [headers] headers to be sent when initiating the multipart upload.
   * See {@link https://cloud.google.com/storage/docs/xml-api/post-object-multipart#request_headers| Request Headers: Initiate a Multipart Upload}
   * @property {boolean} [autoAbortFailure] boolean to indicate if an in progress upload session will be automatically aborted upon failure. If not set,
   * failures will be automatically aborted.
   *
   */
  /**
   * Upload a large file in chunks utilizing parallel upload operations. If the upload fails, an uploadId and
   * map containing all the successfully uploaded parts will be returned to the caller. These arguments can be used to
   * resume the upload.
   *
   * @param {string} [filePath] The path of the file to be uploaded
   * @param {UploadFileInChunksOptions} [options] Configuration options.
   * @param {MultiPartHelperGenerator} [generator] A function that will return a type that implements the MPU interface. Most users will not need to use this.
   * @returns {Promise<void>} If successful a promise resolving to void, otherwise a error containing the message, uploadId, and parts map.
   * @throws {Error} If `bucket.name`, `uploadName`, `apiEndpoint`, or a supplied `uploadId` fails upfront validation before reading chunks.
   * @throws {MultiPartUploadError} If initiating, uploading parts, completing, or aborting the multipart upload fails.
   *
   * @example
   * ```
   * const {Storage} = require('@google-cloud/storage');
   * const storage = new Storage();
   * const bucket = storage.bucket('my-bucket');
   * const transferManager = new TransferManager(bucket);
   *
   * //-
   * // Upload a large file in chunks utilizing parallel operations.
   * //-
   * const response = await transferManager.uploadFileInChunks('large-file.txt');
   * // Your bucket now contains:
   * // - "large-file.txt"
   * ```
   *
   *
   */
  async uploadFileInChunks(
    filePath: string,
    options: UploadFileInChunksOptions = {},
    generator: MultiPartHelperGenerator = defaultMultiPartGenerator,
  ): Promise<GaxiosResponse | undefined> {
    const pLimit = await getPLimit();
    const chunkSize =
      options.chunkSizeBytes || UPLOAD_IN_CHUNKS_DEFAULT_CHUNK_SIZE;
    const limit = pLimit(
      options.concurrencyLimit || DEFAULT_PARALLEL_CHUNKED_UPLOAD_LIMIT,
    );
    const maxQueueSize =
      options.maxQueueSize ||
      options.concurrencyLimit ||
      DEFAULT_PARALLEL_CHUNKED_UPLOAD_LIMIT;
    const fileName = options.uploadName || path.basename(filePath);
    const mpuHelper = generator(
      this.bucket,
      fileName,
      options.uploadId,
      options.partsMap,
    );
    let partNumber = 1;
    let promises: Promise<void>[] = [];
    const validation = options.validation ?? 'crc32c';
    try {
      if (options.uploadId === undefined) {
        await mpuHelper.initiateUpload(options.headers);
      }
      const startOrResumptionByte = mpuHelper.partsMap!.size * chunkSize;
      const readStream = createReadStream(filePath, {
        highWaterMark: chunkSize,
        start: startOrResumptionByte,
      });
      // p-limit only limits the number of running promises. We do not want to hold an entire
      // large file in memory at once so promises acts a queue that will hold only maxQueueSize in memory.
      for await (const curChunk of readStream) {
        if (promises.length >= maxQueueSize) {
          await Promise.all(promises);
          promises = [];
        }
        promises.push(
          limit(() => mpuHelper.uploadPart(partNumber++, curChunk, validation)),
        );
      }
      await Promise.all(promises);
      return await mpuHelper.completeUpload();
    } catch (e) {
      let uploadMsg = (e as Error)?.message ?? String(e);
      if (
        (options.autoAbortFailure === undefined || options.autoAbortFailure) &&
        mpuHelper.uploadId
      ) {
        try {
          await mpuHelper.abortUpload();
        } catch (abortErr) {
          const abortMsg = (abortErr as Error)?.message ?? String(abortErr);
          uploadMsg += `\n${abortMsg}`;
        }
      }
      throw new MultiPartUploadError(
        uploadMsg,
        mpuHelper.uploadId!,
        mpuHelper.partsMap!,
      );
    }
  }

  private async *getPathsFromDirectory(
    directory: string,
  ): AsyncGenerator<string> {
    const filesAndSubdirectories = await fsp.readdir(directory, {
      withFileTypes: true,
    });
    for (const curFileOrDirectory of filesAndSubdirectories) {
      if (curFileOrDirectory.isSymbolicLink()) {
        continue;
      }
      const fullPath = path.join(directory, curFileOrDirectory.name);
      if (curFileOrDirectory.isDirectory()) {
        yield* this.getPathsFromDirectory(fullPath);
      } else {
        yield fullPath;
      }
    }
  }
}
