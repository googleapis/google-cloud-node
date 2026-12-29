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

import * as path from 'path';
import * as querystring from 'querystring';
import {PassThrough} from 'stream';
import * as url from 'url';
import {
  Compute,
  DEFAULT_UNIVERSE,
  GoogleAuth,
  GoogleAuthOptions,
  PassThroughClient,
} from 'google-auth-library';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import {getPackageJSON} from './package-json-helper.cjs';
import {Contexts} from './file.js';

// Done to avoid a problem with mangling of identifiers when using esModuleInterop
const fileURLToPath = url.fileURLToPath;
const isEsm = true;

export function normalize<T = {}, U = Function>(
  optionsOrCallback?: T | U,
  cb?: U,
) {
  const options = (
    typeof optionsOrCallback === 'object' ? optionsOrCallback : {}
  ) as T;
  const callback = (
    typeof optionsOrCallback === 'function' ? optionsOrCallback : cb
  )! as U;
  return {options, callback};
}

/**
 * Flatten an object into an Array of arrays, [[key, value], ..].
 * Implements Object.entries() for Node.js <8
 * @internal
 */
export function objectEntries<T>(obj: {[key: string]: T}): Array<[string, T]> {
  return Object.keys(obj).map(key => [key, obj[key]] as [string, T]);
}

/**
 * Encode `str` with encodeURIComponent, plus these
 * reserved characters: `! * ' ( )`.
 *
 * See {@link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/encodeURIComponent| MDN: fixedEncodeURIComponent}
 *
 * @param {string} str The URI component to encode.
 * @return {string} The encoded string.
 */
export function fixedEncodeURIComponent(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    c => '%' + c.charCodeAt(0).toString(16).toUpperCase(),
  );
}

/**
 * URI encode `uri` for generating signed URLs, using fixedEncodeURIComponent.
 *
 * Encode every byte except `A-Z a-Z 0-9 ~ - . _`.
 *
 * @param {string} uri The URI to encode.
 * @param [boolean=false] encodeSlash If `true`, the "/" character is not encoded.
 * @return {string} The encoded string.
 */
export function encodeURI(uri: string, encodeSlash: boolean): string {
  // Split the string by `/`, and conditionally rejoin them with either
  // %2F if encodeSlash is `true`, or '/' if `false`.
  return uri
    .split('/')
    .map(fixedEncodeURIComponent)
    .join(encodeSlash ? '%2F' : '/');
}

const DOT_PATH_SEGMENTS = new Set(['.', '..', '%2e', '%2e%2e', '.%2e', '%2e.']);
/**
 * Placeholder substituted with the detected project ID by `StorageTransport`.
 *
 * @private
 * @internal
 */
export const DEFAULT_PROJECT_ID_TOKEN = '{{projectId}}';
const INVALID_PROJECT_ID_SEGMENT_ERROR =
  'Invalid project ID: value must be a single URI path segment.';

/**
 * Returns whether a project ID value should be treated as unset so callers
 * fall back to the client default or auto-detection placeholder.
 *
 * @param projectId Candidate project ID value.
 * @private
 * @internal
 */
export function isUnsetProjectId(projectId: unknown): boolean {
  return (
    projectId === undefined ||
    projectId === null ||
    projectId === '' ||
    projectId === DEFAULT_PROJECT_ID_TOKEN
  );
}

/**
 * Validates and percent-encodes a project ID as a single URI path segment.
 *
 * @param projectId The raw project ID to validate and encode.
 * @private
 * @internal
 */
export function encodeProjectIdPathSegment(projectId: unknown): string {
  // Untyped callers may pass a project number; it was accepted before validation.
  if (Number.isSafeInteger(projectId) && (projectId as number) > 0) {
    return String(projectId);
  }
  if (typeof projectId !== 'string' || projectId.trim().length === 0) {
    throw new Error('Invalid project ID: value must be a non-empty string.');
  }
  let hasControlChar = false;
  for (let i = 0; i < projectId.length; i++) {
    const code = projectId.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      hasControlChar = true;
      break;
    }
  }
  if (
    hasControlChar ||
    projectId !== projectId.trim() ||
    /[/\\?#%]/.test(projectId) ||
    projectId.includes(DEFAULT_PROJECT_ID_TOKEN) ||
    projectId === '.' ||
    projectId === '..'
  ) {
    throw new Error(INVALID_PROJECT_ID_SEGMENT_ERROR);
  }
  try {
    // ':' is legal in a path segment; keep it literal for domain-scoped projects.
    return projectId.split(':').map(encodeURIComponent).join(':');
  } catch {
    // encodeURIComponent throws URIError on lone surrogates.
    throw new Error(INVALID_PROJECT_ID_SEGMENT_ERROR);
  }
}

/**
 * Resolves a project ID to an encoded path segment or the `{{projectId}}`
 * placeholder when unset.
 *
 * @param projectId Candidate project ID value.
 * @private
 * @internal
 */
export function resolveProjectIdPathSegment(projectId: unknown): string {
  return isUnsetProjectId(projectId)
    ? DEFAULT_PROJECT_ID_TOKEN
    : encodeProjectIdPathSegment(projectId);
}

/**
 * Validates and percent-encodes a single URI path segment, rejecting `.` and
 * `..` so WHATWG URL resolution cannot collapse the segment into a parent path.
 *
 * @param segment The raw path segment to encode.
 * @param segmentName Human-readable name used in the error message.
 * @private
 * @internal
 */
export function encodePathSegment(
  segment: string,
  segmentName = 'path segment',
): string {
  const normalized = typeof segment === 'string' ? segment : String(segment);
  if (normalized === '.' || normalized === '..') {
    throw new Error(`Invalid ${segmentName}: value cannot be '.' or '..'.`);
  }
  return encodeURIComponent(normalized);
}

/**
 * Validates and normalizes a Cloud Storage object name into a primitive string.
 * Rejects empty names as well as `.` and `..`, which are prohibited by Cloud
 * Storage and collapsed by WHATWG URL resolution.
 *
 * Keep error messages synchronized with `BucketExceptionMessages.SPECIFY_FILE_NAME`
 * and `FileExceptionMessages.INVALID_FILE_NAME` (avoids circular runtime imports).
 *
 * @param name The Cloud Storage object name to validate.
 * @private
 * @internal
 */
export function normalizeObjectName(name: string): string {
  if (name === null || name === undefined) {
    throw new Error('A file name must be specified.');
  }
  const normalized = typeof name === 'string' ? name : String(name);
  if (!normalized) {
    throw new Error('A file name must be specified.');
  }
  if (normalized === '.' || normalized === '..') {
    throw new Error("Invalid file name: object names cannot be '.' or '..'.");
  }
  return normalized;
}

/**
 * Validates and percent-encodes a Cloud Storage object name for use as a single
 * `/o/<object>` URI path segment. Rejects empty names as well as `.` and `..`,
 * which are prohibited by Cloud Storage and collapsed by WHATWG URL resolution.
 *
 * @param name The Cloud Storage object name to validate and encode.
 * @private
 * @internal
 */
export function encodeObjectName(name: string): string {
  return encodeURIComponent(normalizeObjectName(name));
}

/**
 * Rejects request URLs whose raw path contains single- or double-dot path
 * segments (`.`, `..`, or their WHATWG percent-encoded equivalents such as
 * `%2e` and `%2e%2e`) before WHATWG `new URL(...)` can collapse them.
 *
 * @param rawUrl The raw relative or absolute request URL string.
 * @param allowSchemeAndAuthority Whether to strip a leading `scheme://host` or
 *     `//host` prefix before inspecting path segments. Pass `false` for
 *     relative request paths so leading slashes/backslashes cannot disguise a
 *     dot segment as an authority.
 * @private
 * @internal
 */
export function assertNoDotPathSegments(
  rawUrl: string,
  allowSchemeAndAuthority = true,
): void {
  // Mirror WHATWG URL preprocessing: strip ASCII tab/newline and trim C0/space.
  const withoutTabsOrNewlines = rawUrl.replace(/[\t\n\r]/g, '');
  let start = 0;
  let end = withoutTabsOrNewlines.length;
  while (start < end && withoutTabsOrNewlines.charCodeAt(start) <= 0x20) {
    start++;
  }
  while (end > start && withoutTabsOrNewlines.charCodeAt(end - 1) <= 0x20) {
    end--;
  }
  const cleaned = withoutTabsOrNewlines.slice(start, end);
  const withoutQueryOrHash = cleaned.split(/[?#]/, 1)[0];
  const rawPath = allowSchemeAndAuthority
    ? withoutQueryOrHash.replace(
        /^(?:[a-zA-Z][a-zA-Z0-9+.-]*:(?:[/\\]{2}[^/\\]*)?|[/\\]{2}[^/\\]*)/,
        '',
      )
    : withoutQueryOrHash;
  const segments = rawPath.split(/[/\\]/);
  if (segments.some(segment => DOT_PATH_SEGMENTS.has(segment.toLowerCase()))) {
    throw new Error(
      "Invalid request URL: path cannot contain '.' or '..' segments.",
    );
  }
}

/**
 * Serialize an object to a URL query string using util.encodeURI(uri, true).
 * @param {string} url The object to serialize.
 * @return {string} Serialized string.
 */
export function qsStringify(qs: querystring.ParsedUrlQueryInput): string {
  return querystring.stringify(qs, '&', '=', {
    encodeURIComponent: (component: string) => encodeURI(component, true),
  });
}

export function objectKeyToLowercase<T>(object: {[key: string]: T}) {
  const newObj: {[key: string]: T} = {};
  for (let key of Object.keys(object)) {
    const value = object[key];
    key = key.toLowerCase();
    newObj[key] = value;
  }
  return newObj;
}

/**
 * JSON encode str, with unicode \u+ representation.
 * @param {object} obj The object to encode.
 * @return {string} Serialized string.
 */
export function unicodeJSONStringify(obj: object) {
  return JSON.stringify(obj).replace(
    /[\u0080-\uFFFF]/g,
    (char: string) =>
      '\\u' + ('0000' + char.charCodeAt(0).toString(16)).slice(-4),
  );
}

/**
 * Converts the given objects keys to snake_case
 * @param {object} obj object to convert keys to snake case.
 * @returns {object} object with keys converted to snake case.
 */
export function convertObjKeysToSnakeCase(obj: object): object {
  if (obj instanceof Date || obj instanceof RegExp) {
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map(convertObjKeysToSnakeCase);
  }
  if (obj instanceof Object) {
    return Object.keys(obj).reduce((acc, cur) => {
      const s =
        cur[0].toLocaleLowerCase() +
        cur.slice(1).replace(/([A-Z]+)/g, (match, p1) => {
          return `_${p1.toLowerCase()}`;
        });

      acc[s] = convertObjKeysToSnakeCase(obj[cur as keyof Object]);
      return acc;
    }, Object());
  }

  return obj;
}

/**
 * Formats the provided date object as a UTC ISO string.
 * @param {Date} dateTimeToFormat date object to be formatted.
 * @param {boolean} includeTime flag to include hours, minutes, seconds in output.
 * @param {string} dateDelimiter delimiter between date components.
 * @param {string} timeDelimiter delimiter between time components.
 * @returns {string} UTC ISO format of provided date object.
 */
export function formatAsUTCISO(
  dateTimeToFormat: Date,
  includeTime = false,
  dateDelimiter = '',
  timeDelimiter = '',
): string {
  const year = dateTimeToFormat.getUTCFullYear();
  const month = dateTimeToFormat.getUTCMonth() + 1;
  const day = dateTimeToFormat.getUTCDate();
  const hour = dateTimeToFormat.getUTCHours();
  const minute = dateTimeToFormat.getUTCMinutes();
  const second = dateTimeToFormat.getUTCSeconds();

  let resultString = `${year.toString().padStart(4, '0')}${dateDelimiter}${month
    .toString()
    .padStart(2, '0')}${dateDelimiter}${day.toString().padStart(2, '0')}`;
  if (includeTime) {
    resultString = `${resultString}T${hour
      .toString()
      .padStart(2, '0')}${timeDelimiter}${minute
      .toString()
      .padStart(2, '0')}${timeDelimiter}${second.toString().padStart(2, '0')}Z`;
  }

  return resultString;
}

/**
 * Examines the runtime environment and returns the appropriate tracking string.
 * @returns {string} metrics tracking string based on the current runtime environment.
 */
export function getRuntimeTrackingString(): string {
  if (
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    globalThis.Deno &&
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    globalThis.Deno.version &&
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    globalThis.Deno.version.deno
  ) {
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    return `gl-deno/${globalThis.Deno.version.deno}`;
  } else {
    return `gl-node/${process.versions.node}`;
  }
}

/**
 * Looks at package.json and creates the user-agent string to be applied to request headers.
 * @returns {string} user agent string.
 */
export function getUserAgentString(): string {
  const pkg = getPackageJSON();
  const hyphenatedPackageName = pkg.name
    .replace('@google-cloud', 'gcloud-node') // For legacy purposes.
    .replace('/', '-'); // For UA spec-compliance purposes.

  return hyphenatedPackageName + '/' + pkg.version;
}

export function getDirName() {
  let dirToUse = '';
  try {
    dirToUse = __dirname;
  } catch (e) {
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    dirToUse = path.dirname(fileURLToPath(import.meta.url));
  }

  return dirToUse;
}

export function getModuleFormat() {
  return isEsm ? 'ESM' : 'CJS';
}

export class PassThroughShim extends PassThrough {
  private shouldEmitReading = true;
  private shouldEmitWriting = true;

  _read(size: number): void {
    if (this.shouldEmitReading) {
      this.emit('reading');
      this.shouldEmitReading = false;
    }
    super._read(size);
  }

  _write(
    chunk: never,
    encoding: BufferEncoding,
    callback: (error?: Error | null | undefined) => void,
  ): void {
    if (this.shouldEmitWriting) {
      this.emit('writing');
      this.shouldEmitWriting = false;
    }
    // Per the nodejs documentation, callback must be invoked on the next tick
    process.nextTick(() => {
      super._write(chunk, encoding, callback);
    });
  }

  _final(callback: (error?: Error | null | undefined) => void): void {
    // If the stream is empty (i.e. empty file) final will be invoked before _read / _write
    // and we should still emit the proper events.
    if (this.shouldEmitReading) {
      this.emit('reading');
      this.shouldEmitReading = false;
    }
    if (this.shouldEmitWriting) {
      this.emit('writing');
      this.shouldEmitWriting = false;
    }
    callback(null);
  }
}

/**
 * Validates Object Contexts for forbidden characters.
 * Double quotes (") are forbidden in context keys and values as they
 * interfere with GCS filter string syntax.
 *
 * @param {Contexts} [contexts] The contexts object to validate.
 * @returns {void} Throws an error if validation fails.
 */
export function validateContexts(contexts?: Contexts): void {
  const custom = contexts?.custom;
  if (!custom) return;
  for (const [key, context] of Object.entries(custom)) {
    if (key.includes('"')) {
      throw new Error(
        `Invalid context key "${key}": Forbidden character (") detected.`,
      );
    }
    if (context?.value && context.value.includes('"')) {
      throw new Error(
        `Invalid context value for key "${key}": Forbidden character (") detected.`,
      );
    }
  }
}

/**
 * Helper to validate contexts and route errors to either a callback or a Promise.
 * @param {Contexts} [contexts] The contexts to validate.
 * @param {Function} [callback] The optional user-provided callback.
 */
export function handleContextValidation(
  contexts?: Contexts,
  callback?: Function,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<any> | void {
  try {
    validateContexts(contexts);
  } catch (err) {
    if (callback) {
      return callback(err as Error);
    }
    return Promise.reject(err);
  }
}

export interface Mime {
  getType(path: string): string | null;
  getExtension?(mime: string): string | null;
  define?(typeMap: {[key: string]: string[]}, force?: boolean): void;
}

export type Limit = import('p-limit').Limit;
export type PLimit = (concurrency: number) => Limit;

let mimePromise: Promise<Mime> | undefined;

/**
 * Lazily loads and returns the `mime` module instance.
 * Caches the resolved module so dynamic import is evaluated only once.
 *
 * @internal
 */
export function getMime(): Promise<Mime> {
  if (!mimePromise) {
    mimePromise = import('mime')
      .then(mod => {
        const modObj = mod as unknown as {default?: Mime} & Partial<Mime>;
        const mime: Mime =
          modObj.default && typeof modObj.default.getType === 'function'
            ? modObj.default
            : (modObj as Mime);
        return mime;
      })
      .catch(err => {
        mimePromise = undefined;
        throw err;
      });
  }
  return mimePromise;
}

let pLimitPromise: Promise<PLimit> | undefined;

/**
 * Lazily loads and returns the `p-limit` limiter function.
 * Caches the resolved module so dynamic import is evaluated only once.
 *
 * @internal
 */
export function getPLimit(): Promise<PLimit> {
  if (!pLimitPromise) {
    pLimitPromise = import('p-limit')
      .then(mod => {
        const modObj = mod as unknown as {default?: PLimit};
        const pLimit: PLimit =
          typeof mod === 'function'
            ? (mod as PLimit)
            : modObj.default || (modObj as PLimit);
        return pLimit;
      })
      .catch(err => {
        pLimitPromise = undefined;
        throw err;
      });
  }
  return pLimitPromise;
}

const FETCH_TIMEOUT_HINT =
  ' (Hint: This may be caused by severe CPU starvation or network throttling in constrained environments like Kubernetes.)';
const INVALID_CREDENTIALS_HINT =
  ' (Hint: If this occurs intermittently under heavy load, check your container for CPU starvation which can cause tokens to expire in flight.)';
const TLS_TOKEN_REGEX = /\bTLS\b/i;
const TLS_DISCONNECT_OR_TIMEOUT_REGEX =
  /\b(disconnect\w*|time(?:d)?[\s-]*out)\b/i;

function isTlsDisconnectOrTimeoutMessage(message: string): boolean {
  return (
    TLS_TOKEN_REGEX.test(message) &&
    TLS_DISCONNECT_OR_TIMEOUT_REGEX.test(message)
  );
}

function isUnauthorizedStatus(value: unknown): boolean {
  return value === 401 || value === '401';
}

function getInheritedPropertyDescriptor(
  obj: object,
  prop: PropertyKey,
): PropertyDescriptor | undefined {
  let proto = Object.getPrototypeOf(obj);
  while (proto !== null) {
    const desc = Object.getOwnPropertyDescriptor(proto, prop);
    if (desc) {
      return desc;
    }
    proto = Object.getPrototypeOf(proto);
  }
  return undefined;
}

/**
 * Safely assigns a property on an error object in place when writable/configurable,
 * or reconstructs a descriptor-preserving clone (retaining prototype, stack, and cause)
 * if the error object is frozen or non-configurable.
 *
 * @private
 * @internal
 */
export function setErrorProperty<T extends object>(
  err: T,
  key: string,
  value: unknown,
  defaultEnumerable = true,
): T {
  const record = err as Record<string, unknown>;
  try {
    record[key] = value;
    if (Object.is(record[key], value)) {
      return err;
    }
  } catch {
    // Property may be read-only or object may be frozen; fall through.
  }

  try {
    const desc = Object.getOwnPropertyDescriptor(err, key);
    Object.defineProperty(err, key, {
      value,
      writable: true,
      enumerable: desc?.enumerable ?? defaultEnumerable,
      configurable: true,
    });
    return err;
  } catch {
    // Object may be frozen or property may be non-configurable; reconstruct below.
  }

  const originalStack = (err as {stack?: string}).stack;
  const rawDescriptors = Object.getOwnPropertyDescriptors(err);
  const descriptors: PropertyDescriptorMap = {};
  for (const propKey of Reflect.ownKeys(rawDescriptors)) {
    const desc = (rawDescriptors as Record<PropertyKey, PropertyDescriptor>)[
      propKey
    ];
    (descriptors as Record<PropertyKey, PropertyDescriptor>)[propKey] =
      'value' in desc
        ? {...desc, writable: true, configurable: true}
        : {...desc, configurable: true};
  }
  for (const prop of ['name', 'message', 'code'] as const) {
    if (
      prop === key ||
      Object.prototype.hasOwnProperty.call(rawDescriptors, prop)
    ) {
      continue;
    }
    const inheritedDesc = getInheritedPropertyDescriptor(err, prop);
    if (inheritedDesc?.get) {
      try {
        descriptors[prop] = {
          value: (err as Record<string, unknown>)[prop],
          writable: true,
          enumerable: inheritedDesc.enumerable ?? false,
          configurable: true,
        };
      } catch {
        // Ignore inherited getters that throw on read.
      }
    }
  }
  descriptors[key] = {
    value,
    writable: true,
    enumerable: rawDescriptors[key]?.enumerable ?? defaultEnumerable,
    configurable: true,
  };
  if (originalStack !== undefined) {
    descriptors.stack = {
      value: originalStack,
      writable: true,
      enumerable: false,
      configurable: true,
    };
  }
  if (
    !Object.prototype.hasOwnProperty.call(descriptors, 'cause') &&
    'cause' in err
  ) {
    descriptors.cause = {
      value: (err as {cause?: unknown}).cause,
      writable: true,
      enumerable: false,
      configurable: true,
    };
  }
  return Object.create(Object.getPrototypeOf(err), descriptors) as T;
}

function appendErrorHint<T extends Error>(err: T, hint: string): T {
  const currentMessage = typeof err.message === 'string' ? err.message : '';
  if (currentMessage.includes(hint)) {
    return err;
  }
  return setErrorProperty(err, 'message', `${currentMessage}${hint}`, false);
}

/**
 * Appends troubleshooting hints to native fetch/TLS timeout errors and 401
 * Invalid Credentials errors without rewrapping or losing prototype, stack, or cause.
 *
 * @private
 * @internal
 */
export function augmentError<T>(err: T): T {
  if (!err || typeof err !== 'object') {
    return err;
  }

  const errObj = err as unknown as Error & {
    code?: unknown;
    status?: unknown;
    response?: {status?: unknown};
    cause?: unknown;
  };

  // Check if the error is a native fetch/undici timeout (either directly a TypeError
  // or a GaxiosError wrapping the native fetch TypeError as its cause).
  const wrappedFetchErr =
    errObj instanceof Error &&
    errObj.cause instanceof TypeError &&
    errObj.cause.message === 'fetch failed'
      ? (errObj.cause as TypeError & {cause?: unknown})
      : undefined;

  const fetchErr: (TypeError & {cause?: unknown}) | undefined =
    errObj instanceof TypeError &&
    errObj.message === 'fetch failed' &&
    errObj.cause
      ? errObj
      : wrappedFetchErr?.cause
        ? wrappedFetchErr
        : undefined;

  if (fetchErr) {
    const cause = fetchErr.cause as {code?: unknown; message?: unknown};
    if (
      cause &&
      typeof cause === 'object' &&
      (cause.code === 'UND_ERR_CONNECT_TIMEOUT' ||
        (typeof cause.message === 'string' &&
          isTlsDisconnectOrTimeoutMessage(cause.message)))
    ) {
      return appendErrorHint(errObj, FETCH_TIMEOUT_HINT) as unknown as T;
    }
  }

  // Check if the error is a 401 Invalid Credentials.
  if (
    isUnauthorizedStatus(errObj.code) ||
    isUnauthorizedStatus(errObj.status) ||
    isUnauthorizedStatus(errObj.response?.status)
  ) {
    return appendErrorHint(errObj, INVALID_CREDENTIALS_HINT) as unknown as T;
  }

  return err;
}
interface CredentialFile {
  type?: string;
  universe_domain?: string;
  universeDomain?: string;
  source_credentials?: CredentialFile;
}

export const PROTOCOL_REGEX = /^(\w*):\/\//;

/**
 * Ensures an API endpoint URL has a protocol (defaulting to `https://`) and no
 * trailing slashes.
 *
 * @param url The endpoint URL to sanitize.
 * @private
 * @internal
 */
export function sanitizeEndpoint(url: string): string {
  if (!PROTOCOL_REGEX.test(url)) {
    url = `https://${url}`;
  }
  return url.replace(/\/+$/, '');
}

/**
 * Returns whether `apiEndpoint` (after sanitizing) differs from the default
 * storage endpoint for `universeDomain`.
 *
 * @param apiEndpoint The candidate endpoint URL.
 * @param universeDomain The universe domain the client is configured for.
 * @private
 * @internal
 */
export function isCustomEndpoint(
  apiEndpoint: string | undefined,
  universeDomain: string,
): boolean {
  if (!apiEndpoint) {
    return false;
  }
  const normalizedUniverse = (
    normalizeUniverseDomain(universeDomain) ?? DEFAULT_UNIVERSE
  ).toLowerCase();
  const sanitized = sanitizeEndpoint(apiEndpoint);
  const defaultEndpoint = `https://storage.${normalizedUniverse}`;
  if (sanitized.toLowerCase() === defaultEndpoint) {
    return false;
  }
  if (normalizedUniverse.trim().length === 0) {
    return true;
  }
  try {
    const parsed = new URL(sanitized);
    return !(
      parsed.protocol === 'https:' &&
      parsed.username === '' &&
      parsed.password === '' &&
      parsed.hostname === `storage.${normalizedUniverse}` &&
      parsed.port === '' &&
      parsed.pathname === '/' &&
      parsed.search === '' &&
      parsed.hash === ''
    );
  } catch {
    return true;
  }
}

/**
 * Trims leading and trailing whitespace from non-whitespace-only universe
 * domain strings, while preserving empty or whitespace-only strings as-is and
 * returning `undefined` for non-string values.
 *
 * @param value The candidate universe domain value.
 * @private
 * @internal
 */
export function normalizeUniverseDomain(value: string): string;
export function normalizeUniverseDomain(value: unknown): string | undefined;
export function normalizeUniverseDomain(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : value;
}

/**
 * Resolves the configured universe domain without falling back to
 * `DEFAULT_UNIVERSE`.
 *
 * Precedence:
 * `universeDomain` -> non-empty `process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN`.
 *
 * An empty `GOOGLE_CLOUD_UNIVERSE_DOMAIN` environment variable is treated as
 * unset (`undefined`), while an explicit `universeDomain` option (including
 * `""`) and whitespace-only values from either source are preserved so
 * validation catches them instead of silently falling back to
 * `DEFAULT_UNIVERSE`.
 *
 * @param universeDomain Explicit `universeDomain` option, if provided.
 * @private
 * @internal
 */
export function resolveConfiguredUniverseDomain(
  universeDomain?: string,
): string | undefined {
  const explicitUniverse = normalizeUniverseDomain(universeDomain);
  if (explicitUniverse !== undefined) {
    return explicitUniverse;
  }
  const envUniverse =
    typeof process === 'object' && typeof process.env === 'object'
      ? normalizeUniverseDomain(process.env['GOOGLE_CLOUD_UNIVERSE_DOMAIN'])
      : undefined;
  return envUniverse || undefined;
}

/**
 * Builds options for `new GoogleAuth(...)` with shallow-cloned top-level
 * options and `clientOptions` (so `GoogleAuth` never mutates frozen or shared
 * caller objects) and strips top-level `universeDomain` (and any forwarded
 * `universe_domain`) so `GoogleAuth` does not overwrite credential-derived
 * `client.universeDomain` values (such as `.pem`/`.p12` clients where
 * `jsonContent` is `null`), except when a direct string `apiKey` (top-level or
 * via `clientOptions.apiKey`) is the sole auth option (with none of
 * `authClient`, `credentials`, `clientOptions.credentials`, `keyFilename`,
 * `keyFile`, `auth`, `clientOptions.universeDomain`, or
 * `clientOptions.universe_domain` set). In that API-key-only case, a non-blank
 * resolved `universeDomain` is preserved because API keys have no embedded
 * universe domain.
 *
 * When `options.authClient` is provided, universe keys are stripped from the
 * cloned `clientOptions` so they cannot override the provided client.
 * Otherwise, string `clientOptions.universeDomain` and
 * `clientOptions.universe_domain` values (including empty or whitespace-only
 * strings, with surrounding whitespace trimmed on non-empty values) are
 * forwarded to `GoogleAuth` so any conflict or blank value fails closed at
 * request time in `assertUniverseDomain`. Non-string universe keys are removed
 * from the cloned `clientOptions`.
 *
 * @param options Base `GoogleAuthOptions`.
 * @param configuredUniverse Explicitly configured universe domain, if any.
 * @private
 * @internal
 */
export function buildGoogleAuthOptions(
  options: GoogleAuthOptions,
  configuredUniverse?: string,
): GoogleAuthOptions {
  const clientOptions = options.clientOptions
    ? {...options.clientOptions}
    : undefined;
  const resolvedUniverse =
    normalizeUniverseDomain(configuredUniverse) ?? DEFAULT_UNIVERSE;
  const clientOptionsRecord = clientOptions as
    | {
        apiKey?: unknown;
        credentials?: unknown;
        universeDomain?: unknown;
        universe_domain?: unknown;
      }
    | undefined;
  let hasClientOptionsUniverse = false;
  if (clientOptionsRecord) {
    if (options.authClient) {
      delete clientOptionsRecord.universeDomain;
      delete clientOptionsRecord.universe_domain;
    } else {
      const clientUniverseDomain = normalizeUniverseDomain(
        clientOptionsRecord.universeDomain,
      );
      const clientUniverseDomainSnake = normalizeUniverseDomain(
        clientOptionsRecord.universe_domain,
      );
      if (clientUniverseDomain !== undefined) {
        clientOptionsRecord.universeDomain = clientUniverseDomain;
        hasClientOptionsUniverse = true;
      } else {
        delete clientOptionsRecord.universeDomain;
      }
      if (clientUniverseDomainSnake !== undefined) {
        clientOptionsRecord.universe_domain = clientUniverseDomainSnake;
        hasClientOptionsUniverse = true;
      } else {
        delete clientOptionsRecord.universe_domain;
      }
    }
  }

  const apiKey = options.apiKey || clientOptionsRecord?.apiKey;
  const isApiKeyOnly = Boolean(
    typeof apiKey === 'string' &&
    apiKey.trim().length > 0 &&
    !options.authClient &&
    !options.credentials &&
    !clientOptionsRecord?.credentials &&
    !options.keyFilename &&
    !options.keyFile &&
    !(options as {auth?: unknown}).auth &&
    !hasClientOptionsUniverse,
  );

  const authOptions: GoogleAuthOptions & {universe_domain?: unknown} = {
    ...options,
    clientOptions,
  };
  delete authOptions.universe_domain;
  if (isApiKeyOnly && resolvedUniverse.trim().length > 0) {
    authOptions.universeDomain = resolvedUniverse;
  } else {
    delete authOptions.universeDomain;
  }
  return authOptions;
}

/**
 * Returns the universe domain a credential file belongs to. A file that does
 * not name one belongs to the default universe domain. Credentials given in
 * code may name it in camel case.
 *
 * @param file The parsed credential file, if one was loaded.
 */
function universeDomainOfFile(
  file?: CredentialFile | null,
): string | undefined {
  if (!file) return undefined;
  const universeDomain = file.universe_domain || file.universeDomain;
  if (universeDomain) return universeDomain;
  return file.type === 'impersonated_service_account'
    ? universeDomainOfFile(file.source_credentials)
    : DEFAULT_UNIVERSE;
}

// `GoogleAuth` declares `clientOptions` as TypeScript-`private`; reading it
// directly lets `assertUniverseDomain` inspect explicit `Compute` overrides
// and detect conflicting `universeDomain`/`universe_domain` configurations.
interface GoogleAuthWithClientOptions extends Omit<
  Partial<GoogleAuth>,
  'clientOptions'
> {
  clientOptions?: {
    universeDomain?: unknown;
    universe_domain?: unknown;
  };
}

/**
 * Extracts string `universeDomain` and `universe_domain` values configured on
 * `googleAuth.clientOptions`.
 *
 * @param googleAuth The auth object holding optional `clientOptions`.
 */
function clientOptionUniverseDomains(
  googleAuth: GoogleAuthWithClientOptions | undefined,
): [string | undefined, string | undefined] {
  const clientOptions = googleAuth?.clientOptions;
  return [
    typeof clientOptions?.universeDomain === 'string'
      ? clientOptions.universeDomain
      : undefined,
    typeof clientOptions?.universe_domain === 'string'
      ? clientOptions.universe_domain
      : undefined,
  ];
}

/**
 * Returns a non-default `client.universeDomain` configured on a `Compute`
 * client. Default `Compute` credentials report `DEFAULT_UNIVERSE` without
 * querying the metadata server, so `DEFAULT_UNIVERSE` is skipped.
 *
 * @param client The `Compute` auth client.
 */
function universeDomainOfCompute(
  client: {universeDomain?: unknown} | undefined,
): string | undefined {
  return typeof client?.universeDomain === 'string' &&
    client.universeDomain !== DEFAULT_UNIVERSE
    ? client.universeDomain
    : undefined;
}

/**
 * Whether `client` is an instance of `type`. An instance created by another
 * copy of the auth library is recognized by the name of its class.
 *
 * @param client The client to look at.
 * @param type The class of the auth library.
 */
function isA(
  client: object | undefined,
  type: typeof Compute | typeof PassThroughClient,
) {
  return client instanceof type || client?.constructor?.name === type.name;
}

/** The credentials of a client belong to another universe domain. */
class UniverseDomainMismatchError extends Error {}

/**
 * Verifies that the credentials of `auth` belong to `universeDomain`. An
 * absent auth object has no credentials to verify.
 *
 * @param auth The auth object used for the request.
 * @param universeDomain The universe domain the client is configured for.
 * @returns The normalized target universe domain.
 * @private
 * @internal
 */
export async function assertUniverseDomain(
  auth: object | undefined,
  universeDomain: string,
): Promise<string> {
  const normalizedTarget = normalizeUniverseDomain(universeDomain);
  let googleAuth = auth as GoogleAuthWithClientOptions | undefined;
  // An object that does not create a client is the client itself.
  let client: {universeDomain?: string} | undefined =
    (await googleAuth?.getClient?.()) ??
    (auth as {universeDomain?: string} | undefined);
  // An auth object created by another copy of the auth library is held as the
  // client of a new auth object. Its own credentials are the ones to verify.
  const nested = client as GoogleAuthWithClientOptions | undefined;
  if (typeof nested?.getClient === 'function' && nested !== googleAuth) {
    googleAuth = nested;
    client = await nested.getClient();
  }
  // A pass-through client sends no credentials.
  if (isA(client, PassThroughClient)) return normalizedTarget;
  const isVm = isA(client, Compute);
  const reported = [
    universeDomainOfFile(googleAuth?.jsonContent as CredentialFile | null),
    ...clientOptionUniverseDomains(googleAuth),
    isVm ? universeDomainOfCompute(client) : client?.universeDomain,
  ];
  const found = reported.find(
    domain => domain !== undefined && domain !== normalizedTarget,
  );
  if (found !== undefined) {
    throw new UniverseDomainMismatchError(
      `The configured universe domain (${normalizedTarget}) does not match the universe domain found in the credentials (${found}). ` +
        "If you haven't configured the universe domain explicitly, googleapis.com is the default.",
    );
  }
  if (
    normalizedTarget.trim().length === 0 &&
    (isVm || reported.some(domain => domain !== undefined))
  ) {
    throw new UniverseDomainMismatchError(
      'The configured universe domain cannot be empty or whitespace-only.',
    );
  }
  return normalizedTarget;
}

/**
 * Verifies the credentials of `auth` for a request that is sent without them.
 * Credentials found to belong to another universe domain are rejected like in
 * {@link assertUniverseDomain}. The request needs no credentials, so it is not
 * held back when none are found or their universe domain cannot be read.
 *
 * @param auth The auth object of the client.
 * @param universeDomain The universe domain the client is configured for.
 * @private
 * @internal
 */
export async function assertUniverseDomainIfKnown(
  auth: object | undefined,
  universeDomain: string,
): Promise<void> {
  try {
    await assertUniverseDomain(auth, universeDomain);
  } catch (e) {
    if (e instanceof UniverseDomainMismatchError) throw e;
    // Intentionally ignored: any other error means the universe domain of the
    // credentials is not known, and the request is sent without them.
  }
}

/**
 * Signs `data` with the credentials of `auth`, using the IAM endpoint of
 * `universeDomain` unless an `endpoint` is given.
 *
 * @param auth The auth object used to sign.
 * @param universeDomain The universe domain the client is configured for.
 * @param data The data to sign.
 * @param endpoint A custom signing endpoint.
 * @returns The signature returned by `auth.sign`.
 * @private
 * @internal
 */
export async function signBlob(
  auth: {sign(data: string, endpoint?: string): Promise<string>},
  universeDomain: string,
  data: string,
  endpoint?: string,
): Promise<string> {
  const normalizedUniverse = await assertUniverseDomain(auth, universeDomain);
  if (!endpoint && normalizedUniverse.trim().length === 0) {
    throw new Error(
      'The configured universe domain cannot be empty or whitespace-only.',
    );
  }
  return auth.sign(
    data,
    endpoint ||
      `https://iamcredentials.${normalizedUniverse}/v1/projects/-/serviceAccounts/`,
  );
}
