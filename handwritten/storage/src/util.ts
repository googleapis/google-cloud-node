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
  JWT,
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
    normalizeUniverseDomain(universeDomain) || DEFAULT_UNIVERSE
  ).toLowerCase();
  const sanitized = sanitizeEndpoint(apiEndpoint);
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
    return sanitized !== `https://storage.${normalizedUniverse}`;
  }
}

/**
 * Trims user-provided universe domain input, returning `undefined` for
 * non-string or empty/whitespace-only values.
 *
 * @param value The candidate universe domain value.
 * @private
 * @internal
 */
export function normalizeUniverseDomain(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function trimUniverseDomain(universeDomain: string): string {
  return normalizeUniverseDomain(universeDomain) || universeDomain;
}

/**
 * Resolves the configured universe domain without falling back to
 * `DEFAULT_UNIVERSE`.
 *
 * Precedence:
 * `universeDomain` -> `process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN`.
 *
 * @param universeDomain Explicit `universeDomain` option, if provided.
 * @private
 * @internal
 */
export function resolveConfiguredUniverseDomain(
  universeDomain?: string,
): string | undefined {
  const explicitUniverse = normalizeUniverseDomain(universeDomain);
  if (explicitUniverse) {
    return explicitUniverse;
  }
  return typeof process === 'object' && typeof process.env === 'object'
    ? normalizeUniverseDomain(process.env['GOOGLE_CLOUD_UNIVERSE_DOMAIN'])
    : undefined;
}

/**
 * Builds options for `new GoogleAuth(...)` with shallow-cloned top-level
 * options and `clientOptions` (so `GoogleAuth` never mutates frozen or shared
 * caller objects). Strips top-level `universeDomain` (and any forwarded
 * `universe_domain`) so `GoogleAuth` does not copy the client's configured
 * universe into `this.clientOptions.universeDomain` and overwrite
 * credential-derived `client.universeDomain` values (such as `.pem`/`.p12`
 * clients where `jsonContent` is `null`), except when a direct non-empty,
 * non-whitespace string `apiKey` is the sole auth option (with none of
 * `authClient`, `credentials`, `keyFilename`, `keyFile`, `auth`,
 * credential/OAuth options in `clientOptions`, or a non-empty
 * `clientOptions.universeDomain` / `clientOptions.universe_domain` set). In
 * that API-key-only case, the resolved `universeDomain` is preserved because
 * API keys have no embedded universe domain.
 *
 * When `options.authClient` is not provided, throws if
 * `clientOptions.universeDomain` or `clientOptions.universe_domain` conflicts
 * with the resolved universe domain. When `options.authClient` is provided,
 * universe keys are stripped from the cloned `clientOptions` so they cannot
 * override the provided client. Empty or whitespace-only universe keys are
 * also removed from the cloned `clientOptions`.
 *
 * @param options Base `GoogleAuthOptions`.
 * @param configuredUniverse Explicitly configured universe domain, if any.
 *     Resolution precedence: `configuredUniverse` -> `options.universeDomain`
 *     -> `DEFAULT_UNIVERSE`.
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
  const normalizedConfigured =
    normalizeUniverseDomain(configuredUniverse) ??
    normalizeUniverseDomain(options.universeDomain);
  const resolvedUniverse = normalizedConfigured || DEFAULT_UNIVERSE;
  const clientOptionsRecord = clientOptions as
    | {
        credentials?: unknown;
        key?: unknown;
        keyFile?: unknown;
        keyFilename?: unknown;
        email?: unknown;
        subject?: unknown;
        keyId?: unknown;
        clientId?: unknown;
        client_id?: unknown;
        clientSecret?: unknown;
        client_secret?: unknown;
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
      const conflictingClientUniverse = [
        clientUniverseDomain,
        clientUniverseDomainSnake,
      ].find(domain => domain && domain !== resolvedUniverse);
      if (conflictingClientUniverse) {
        const defaultUniverseNote = normalizedConfigured
          ? ''
          : " If you haven't configured the universe domain explicitly, googleapis.com is the default.";
        throw new Error(
          `The configured universe domain (${resolvedUniverse}) does not match the universe domain in clientOptions (${conflictingClientUniverse}).` +
            `${defaultUniverseNote} Set universeDomain or GOOGLE_CLOUD_UNIVERSE_DOMAIN instead of clientOptions.`,
        );
      }
      if (clientUniverseDomain) {
        clientOptionsRecord.universeDomain = clientUniverseDomain;
        hasClientOptionsUniverse = true;
      } else {
        delete clientOptionsRecord.universeDomain;
      }
      if (clientUniverseDomainSnake) {
        clientOptionsRecord.universe_domain = clientUniverseDomainSnake;
        hasClientOptionsUniverse = true;
      } else {
        delete clientOptionsRecord.universe_domain;
      }
    }
  }

  const optionsRecord = options as GoogleAuthOptions & {
    auth?: unknown;
  };
  const hasDirectApiKey =
    typeof options.apiKey === 'string' && options.apiKey.trim().length > 0;
  const hasClientOptionsAuth = Boolean(
    clientOptionsRecord?.credentials ||
    clientOptionsRecord?.key ||
    clientOptionsRecord?.keyFile ||
    clientOptionsRecord?.keyFilename ||
    clientOptionsRecord?.email ||
    clientOptionsRecord?.subject ||
    clientOptionsRecord?.keyId ||
    clientOptionsRecord?.clientId ||
    clientOptionsRecord?.client_id ||
    clientOptionsRecord?.clientSecret ||
    clientOptionsRecord?.client_secret,
  );
  const isApiKeyOnly = Boolean(
    hasDirectApiKey &&
    !options.authClient &&
    !options.credentials &&
    !options.keyFilename &&
    !options.keyFile &&
    !optionsRecord.auth &&
    !hasClientOptionsAuth &&
    !hasClientOptionsUniverse,
  );

  const authOptions: GoogleAuthOptions & {universe_domain?: unknown} = {
    ...options,
    clientOptions,
  };
  delete authOptions.universe_domain;
  if (isApiKeyOnly) {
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

const vmUniverseDomains = new WeakMap<object, Promise<string>>();

/**
 * Returns the universe domain a VM belongs to, as reported by its metadata
 * server. Credentials of a VM do not carry one themselves. Concurrent calls
 * share one read, and a failed read is not remembered.
 *
 * @param client The credentials of the VM.
 */
function universeDomainOfVm(client: object) {
  let universeDomain = vmUniverseDomains.get(client);
  if (!universeDomain) {
    universeDomain = new GoogleAuth()
      .getUniverseDomainFromMetadataServer()
      .then(trimUniverseDomain)
      .catch(e => {
        vmUniverseDomains.delete(client);
        throw new Error(
          `Unable to read the universe domain from the metadata server: ${(e as Error).message}`,
        );
      });
    vmUniverseDomains.set(client, universeDomain);
  }
  return universeDomain;
}

/**
 * Whether `client` is an instance of `type`. An instance created by another
 * copy of the auth library is recognised by the name of its class.
 *
 * @param client The client to look at.
 * @param type The class of the auth library.
 */
function isA(
  client: object | undefined,
  type: typeof Compute | typeof PassThroughClient | typeof JWT,
) {
  return client instanceof type || client?.constructor?.name === type.name;
}

/** The credentials of a client belong to another universe domain. */
class UniverseDomainMismatchError extends Error {}

/**
 * @private
 * @internal
 */
export interface AssertUniverseDomainOptions {
  showCustomEndpointHint?: boolean;
  /**
   * When true, validate fallback credential sources (`googleAuth.jsonContent`
   * and, when absent, the GCE metadata server universe) even when the active
   * client is an API-key-only `JWT` (used by `signBlob`, because
   * `GoogleAuth.sign()` falls back to `getCredentials()`).
   */
  validateApiKeyFallbackCredentials?: boolean;
}

/**
 * Verifies that the credentials of `auth` belong to `universeDomain`. An
 * absent auth object has no credentials to verify. For API-key-only `JWT`
 * clients, `googleAuth.jsonContent` is skipped unless
 * `options.validateApiKeyFallbackCredentials` is `true` (which also checks the
 * GCE metadata server when `jsonContent` is absent), while
 * `client.universeDomain` is always validated.
 *
 * @param auth The auth object used for the request.
 * @param universeDomain The universe domain the client is configured for.
 * @param options Additional validation and error-reporting options.
 * @returns The normalized target universe domain.
 * @private
 * @internal
 */
export async function assertUniverseDomain(
  auth: object | undefined,
  universeDomain: string,
  options?: AssertUniverseDomainOptions,
): Promise<string> {
  const normalizedTarget = trimUniverseDomain(universeDomain);
  let googleAuth = auth as Partial<GoogleAuth> | undefined;
  // An object that does not create a client is the client itself.
  let client: {universeDomain?: string} | undefined =
    (await googleAuth?.getClient?.()) ??
    (auth as {universeDomain?: string} | undefined);
  // An auth object created by another copy of the auth library is held as the
  // client of a new auth object. Its own credentials are the ones to verify.
  const nested = client as Partial<GoogleAuth> | undefined;
  if (typeof nested?.getClient === 'function' && nested !== googleAuth) {
    googleAuth = nested;
    client = await nested.getClient();
  }
  // A pass-through client sends no credentials.
  if (isA(client, PassThroughClient)) return normalizedTarget;
  const isVm = isA(client, Compute);
  const jwtLike = client as
    | {
        apiKey?: unknown;
        email?: unknown;
        key?: unknown;
        keyFile?: unknown;
        subject?: unknown;
        keyId?: unknown;
        _clientId?: unknown;
        _clientSecret?: unknown;
        refreshHandler?: unknown;
        credentials?: {
          access_token?: unknown;
          id_token?: unknown;
          refresh_token?: unknown;
        };
      }
    | undefined;
  // When projectId is omitted, GoogleAuth.getClient() may read
  // GOOGLE_APPLICATION_CREDENTIALS to discover projectId and populate
  // googleAuth.jsonContent even though the active client is an API-key-only
  // JWT. Skip jsonContent for request auth in that case (unless
  // validateApiKeyFallbackCredentials is set, e.g. for signBlob) and still
  // validate client.universeDomain.
  const isApiKeyOnlyJwt =
    isA(client, JWT) &&
    typeof jwtLike?.apiKey === 'string' &&
    jwtLike.apiKey.trim().length > 0 &&
    !jwtLike.email &&
    !jwtLike.key &&
    !jwtLike.keyFile &&
    !jwtLike.subject &&
    !jwtLike.keyId &&
    !jwtLike._clientId &&
    !jwtLike._clientSecret &&
    !jwtLike.refreshHandler &&
    !jwtLike.credentials?.access_token &&
    !jwtLike.credentials?.id_token &&
    (!jwtLike.credentials?.refresh_token ||
      jwtLike.credentials.refresh_token === 'jwt-placeholder');
  let found = [
    isApiKeyOnlyJwt && !options?.validateApiKeyFallbackCredentials
      ? undefined
      : universeDomainOfFile(googleAuth?.jsonContent as CredentialFile | null),
    // Credentials of a VM report the default universe domain wherever the VM
    // is, so the metadata server of the VM is asked instead. Any other client
    // reports its own, and an object that reports none has none to verify.
    isVm ? await universeDomainOfVm(client!) : client?.universeDomain,
  ].find(domain => domain !== undefined && domain !== normalizedTarget);
  if (
    found === undefined &&
    isApiKeyOnlyJwt &&
    options?.validateApiKeyFallbackCredentials &&
    !googleAuth?.jsonContent
  ) {
    const gceAuth = googleAuth as
      {_checkIsGCE?: () => Promise<boolean>} | undefined;
    if (
      typeof gceAuth?._checkIsGCE === 'function' &&
      (await gceAuth._checkIsGCE())
    ) {
      const vmUniverse = await universeDomainOfVm(client!);
      if (vmUniverse !== normalizedTarget) {
        found = vmUniverse;
      }
    }
  }
  if (found !== undefined) {
    const customEndpointHint = options?.showCustomEndpointHint
      ? ' Setting apiEndpoint does not configure the universe domain; also set universeDomain or GOOGLE_CLOUD_UNIVERSE_DOMAIN alongside apiEndpoint.'
      : '';
    throw new UniverseDomainMismatchError(
      `The configured universe domain (${normalizedTarget}) does not match the universe domain found in the credentials (${found}). ` +
        "If you haven't configured the universe domain explicitly, googleapis.com is the default." +
        customEndpointHint,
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
 * @param options Additional validation and error-reporting options.
 * @private
 * @internal
 */
export async function assertUniverseDomainIfKnown(
  auth: object | undefined,
  universeDomain: string,
  options?: AssertUniverseDomainOptions,
) {
  try {
    await assertUniverseDomain(auth, universeDomain, options);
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
 * @param options Additional context for universe domain error reporting.
 * @private
 * @internal
 */
export async function signBlob(
  auth: {sign(data: string, endpoint?: string): Promise<string>},
  universeDomain: string,
  data: string,
  endpoint?: string,
  options?: Omit<
    AssertUniverseDomainOptions,
    'validateApiKeyFallbackCredentials'
  >,
) {
  const normalizedUniverse = await assertUniverseDomain(auth, universeDomain, {
    ...options,
    validateApiKeyFallbackCredentials: true,
  });
  return auth.sign(
    data,
    endpoint ||
      `https://iamcredentials.${normalizedUniverse}/v1/projects/-/serviceAccounts/`,
  );
}
