/**
 * Copyright 2026 Google LLC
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

import {Attributes, Span} from '@opentelemetry/api';
import * as protobuf from 'protobufjs';
import {getRawHttpResponsePayload, GoogleError} from '../googleError';
import {Status} from '../status';
/**
 * System and network error codes mapped to CLIENT_CONNECTION_ERROR.
 */
export const connectionCodes = [
  'ENOTFOUND',
  'EAI_AGAIN',
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ENETDOWN',
  'EPIPE',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_SOCKET',
  'CERT_HAS_EXPIRED',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'UNABLE_TO_GET_ISSUER_CERT',
];

/**
 * System and client request error codes mapped to CLIENT_REQUEST_ERROR.
 */
export const requestCodes = [
  'ERR_INVALID_ARG_TYPE',
  'ERR_INVALID_URL',
  'ERR_HTTP_INVALID_HEADER_VALUE',
  'ERR_INVALID_HTTP_TOKEN',
  'ERR_INVALID_PROTOCOL',
  'ERR_INVALID_ARG_VALUE',
];

/**
 * Stream and body error codes mapped to CLIENT_REQUEST_BODY_ERROR.
 */
export const requestBodyCodes = [
  'ERR_STREAM_WRITE_AFTER_END',
  'ERR_STREAM_DESTROYED',
  'ERR_STREAM_ALREADY_FINISHED',
  'ERR_STREAM_CANNOT_PIPE',
  'ERR_STREAM_NULL_VALUES',
  'ERR_STREAM_PREMATURE_CLOSE',
];

/**
 * Buffer error codes mapped to CLIENT_RESPONSE_DECODE_ERROR.
 */
export const decodeCodes = ['ERR_BUFFER_OUT_OF_BOUNDS'];

/**
 * Redirect error codes mapped to CLIENT_REDIRECT_ERROR.
 */
export const redirectCodes = [
  'ERR_TOO_MANY_REDIRECTS',
  'ERR_FR_TOO_MANY_REDIRECTS',
];

/**
 * Generic class / constructor names that should be unwrapped to find more specific error causes.
 */
export const genericClasses = [
  'Error',
  'GoogleError',
  'Object',
  'DOMException',
];

/**
 * Error codes indicating failures prior to network connection establishment.
 */
export const preConnectionCodes = [
  'ENOTFOUND',
  'EAI_AGAIN',
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ERR_INVALID_ARG_TYPE',
  'ERR_INVALID_URL',
];

/**
 * Maximum traversal depth for unwrapping nested error causes.
 */
export const DEPTH_TO_CHECK = 10;

/**
 * Decodes binary gRPC status details (`grpc-status-details-bin`) onto the error
 * object if present and not yet parsed.
 *
 * @param {unknown} e - The error to inspect and populate with parsed gRPC status details.
 */
export function ensureGrpcStatusDetailsParsed(e: unknown): void {
  if (!e || typeof e !== 'object') {
    return;
  }
  const errWithMeta = e as GoogleError & {statusDetails?: unknown};
  if (
    !errWithMeta.reason &&
    !errWithMeta.domain &&
    !errWithMeta.errorInfoMetadata &&
    !errWithMeta.statusDetails &&
    errWithMeta.metadata &&
    typeof errWithMeta.metadata.get === 'function' &&
    (errWithMeta.metadata.get('grpc-status-details-bin') as unknown[])?.length >
      0
  ) {
    try {
      const parsed = GoogleError.parseGRPCStatusDetails(errWithMeta);
      if (parsed !== errWithMeta) {
        if (parsed.statusDetails !== undefined) {
          errWithMeta.statusDetails = parsed.statusDetails;
        }
        if (parsed.reason !== undefined) {
          errWithMeta.reason = parsed.reason;
        }
        if (parsed.domain !== undefined) {
          errWithMeta.domain = parsed.domain;
        }
        if (parsed.errorInfoMetadata !== undefined) {
          errWithMeta.errorInfoMetadata = parsed.errorInfoMetadata;
        }
      }
    } catch {
      // Ignore decoding errors.
    }
  }
}

/**
 * Normalized `google.rpc.ErrorInfo` fields resolved from a single `ErrorInfo` source.
 */
export interface ResolvedErrorInfo {
  reason?: string;
  domain?: string;
  metadataAttributes: Record<`gcp.errors.metadata.${string}`, string>;
}

/**
 * Returns the value if it is a non-empty string, or undefined otherwise.
 *
 * @param {unknown} value - The value to check.
 * @returns {string | undefined} The non-empty string, or undefined.
 */
function readNonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/**
 * Returns the entries of a google.rpc.ErrorInfo metadata map that have a non-empty key
 * and a string value. A metadata object without such entries yields an empty array, so
 * the search stops at the first ErrorInfo metadata found instead of continuing into a
 * deeper cause; only a value that is not a metadata object yields undefined.
 *
 * @param {unknown} value - The metadata map to read.
 * @returns {Array<[string, string]> | undefined} The usable metadata entries, or undefined
 *   if `value` is not a metadata object.
 */
function readErrorInfoMetadataEntries(
  value: unknown,
): Array<[string, string]> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return undefined;
  }
  const entries: Array<[string, string]> = [];
  for (const [key, entryValue] of Object.entries(value)) {
    if (key.length > 0 && typeof entryValue === 'string') {
      entries.push([key, entryValue]);
    }
  }
  return entries;
}

/**
 * Reads `reason`, `domain`, and `metadataField` atomically from a single candidate object,
 * returning undefined if none of the three fields carries a valid `ErrorInfo` value.
 */
function readErrorInfoFrom(
  obj: unknown,
  metadataField: 'errorInfoMetadata' | 'metadata',
): ResolvedErrorInfo | undefined {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return undefined;
  }
  const record = obj as Record<string, unknown>;
  const reason = readNonEmptyString(record.reason);
  const domain = readNonEmptyString(record.domain);
  const metadataEntries = readErrorInfoMetadataEntries(record[metadataField]);
  if (
    reason === undefined &&
    domain === undefined &&
    metadataEntries === undefined
  ) {
    return undefined;
  }
  const metadataAttributes: Record<`gcp.errors.metadata.${string}`, string> =
    {};
  for (const [key, value] of metadataEntries ?? []) {
    metadataAttributes[`gcp.errors.metadata.${key}`] = value;
  }
  return {reason, domain, metadataAttributes};
}

/**
 * Resolves `google.rpc.ErrorInfo` (`reason`, `domain`, and `gcp.errors.metadata.*`
 * attributes) in a single walk of the error and its `.cause` chain.
 *
 * At each depth, decodes binary `grpc-status-details-bin` metadata if present, then
 * inspects the error itself, its `errorInfo` object, each `statusDetails` entry, and
 * that entry's `errorInfo`. Stops at the first `ErrorInfo` source found so optional
 * fields omitted by an outer `ErrorInfo` are never mixed with fields from a deeper
 * `.cause` or another detail entry.
 *
 * @param {unknown} e - The error to inspect.
 * @returns {ResolvedErrorInfo} The resolved `ErrorInfo` fields, or `{metadataAttributes: {}}`
 *   if no `ErrorInfo` is present.
 */
export function resolveErrorInfo(e: unknown): ResolvedErrorInfo {
  let current: unknown = e;
  const seen = new Set<unknown>();
  for (let depth = 0; depth < DEPTH_TO_CHECK; depth++) {
    if (!current || typeof current !== 'object') {
      break;
    }
    // Guard against circular cause references.
    if (seen.has(current)) {
      break;
    }
    seen.add(current);

    ensureGrpcStatusDetailsParsed(current);

    const err = current as {
      statusDetails?: unknown;
      errorInfo?: unknown;
      cause?: unknown;
    };

    // Check the error itself, then its errorInfo object.
    // GoogleError stores ErrorInfo.metadata as `errorInfoMetadata`, because `metadata`
    // already holds the gRPC response metadata.
    const info =
      readErrorInfoFrom(err, 'errorInfoMetadata') ??
      readErrorInfoFrom(err.errorInfo, 'metadata');
    if (info !== undefined) {
      return info;
    }

    // Inspect statusDetails array entries and their errorInfo objects.
    if (Array.isArray(err.statusDetails)) {
      for (const detail of err.statusDetails) {
        if (detail && typeof detail === 'object') {
          const detailInfo =
            readErrorInfoFrom(detail, 'metadata') ??
            readErrorInfoFrom(
              (detail as {errorInfo?: unknown}).errorInfo,
              'metadata',
            );
          if (detailInfo !== undefined) {
            return detailInfo;
          }
        }
      }
    }

    // Traverse error cause chain.
    current = err.cause;
  }

  return {metadataAttributes: {}};
}

/**
 * Resolves google.rpc.ErrorInfo reason if present on the error or its cause chain.
 * Corresponds to Tier 1 in the error.type hierarchy.
 *
 * @param {unknown} e - The error to inspect.
 * @returns {string | undefined} The ErrorInfo reason string if found, or undefined.
 */
export function resolveErrorInfoReason(e: unknown): string | undefined {
  return resolveErrorInfo(e).reason;
}

/**
 * Resolves google.rpc.ErrorInfo domain (e.g. 'googleapis.com') if present on the error
 * or its cause chain. Populates the `gcp.errors.domain` attribute.
 *
 * @param {unknown} e - The error to inspect.
 * @returns {string | undefined} The ErrorInfo domain string if found, or undefined.
 */
export function resolveErrorInfoDomain(e: unknown): string | undefined {
  return resolveErrorInfo(e).domain;
}

/**
 * Resolves google.rpc.ErrorInfo metadata from the error or its cause chain as
 * `gcp.errors.metadata.<key>` attributes, one per metadata entry (e.g.
 * `{service: 'translate.googleapis.com'}` becomes
 * `{'gcp.errors.metadata.service': 'translate.googleapis.com'}`).
 * Entries with an empty key or a non-string value are skipped. The first ErrorInfo
 * found is used even if it omits metadata or has no usable entries, so the attributes
 * never mix in metadata from a deeper cause.
 *
 * @param {unknown} e - The error to inspect.
 * @returns {Record<`gcp.errors.metadata.${string}`, string>} The metadata attributes,
 *   or an empty object if the error has no ErrorInfo metadata.
 */
export function resolveErrorInfoMetadataAttributes(
  e: unknown,
): Record<`gcp.errors.metadata.${string}`, string> {
  return resolveErrorInfo(e).metadataAttributes;
}

/**
 * Resolves a server error code received from the backend service:
 * - For HTTP: The HTTP status code string (e.g. '400', '403', '503').
 * - For gRPC: The canonical gRPC status code name in uppercase (e.g. 'PERMISSION_DENIED', 'UNAVAILABLE').
 * Corresponds to Tier 2 in the error.type hierarchy.
 *
 * @param {unknown} e - The error to inspect.
 * @param {'grpc' | 'http'} rpcType - The RPC transport protocol.
 * @returns {string | undefined} The server error code string if the error came from the server, or undefined.
 */
export function resolveServerErrorCode(
  e: unknown,
  rpcType: 'grpc' | 'http',
): string | undefined {
  if (rpcType === 'http') {
    const httpStatus = resolveHttpStatusCode(e);
    return httpStatus !== undefined ? httpStatus.toString() : undefined;
  }
  if (rpcType === 'grpc') {
    if (
      isPreConnectionFailure(e) ||
      resolveClientNetworkOrOperationalError(e) !== undefined
    ) {
      return undefined;
    }
    // Exclude client-side aborts across the cause chain (timeouts are already
    // matched by resolveClientNetworkOrOperationalError above).
    let current: unknown = e;
    const seen = new Set<unknown>();
    for (let depth = 0; depth < DEPTH_TO_CHECK; depth++) {
      if (!current || typeof current !== 'object' || seen.has(current)) {
        break;
      }
      seen.add(current);
      const err = current as {name?: unknown; cause?: unknown};
      if (err.name === 'AbortError') {
        return undefined;
      }
      current = err.cause;
    }
    return resolveRpcStatusName(e);
  }
  return undefined;
}

/**
 * Resolves client-side network and operational errors to standard CLIENT_* identifiers.
 * Corresponds to Tier 3 in the error.type hierarchy.
 *
 * @param {unknown} e - The error to inspect.
 * @returns {string | undefined} The standardized CLIENT_* error type if matched, or undefined.
 */
export function resolveClientNetworkOrOperationalError(
  e: unknown,
): string | undefined {
  let current: unknown = e;
  const seen = new Set<unknown>();
  for (let depth = 0; depth < DEPTH_TO_CHECK; depth++) {
    if (!current || typeof current !== 'object') {
      break;
    }
    if (seen.has(current)) {
      break;
    }
    seen.add(current);
    const err = current as {
      name?: unknown;
      code?: unknown;
      message?: unknown;
      cause?: unknown;
      constructor?: {name?: string};
    };

    const name = typeof err.name === 'string' ? err.name : undefined;
    const constructorName = err.constructor?.name;
    const code = typeof err.code === 'string' ? err.code : undefined;
    const message = typeof err.message === 'string' ? err.message : '';

    // 1. CLIENT_TIMEOUT
    if (
      name === 'TimeoutError' ||
      code === 'ETIMEDOUT' ||
      code === 'ESOCKETTIMEDOUT' ||
      /timeout.*exceeded|deadline.*exceeded|total timeout/i.test(message)
    ) {
      return 'CLIENT_TIMEOUT';
    }

    // 2. CLIENT_CONNECTION_ERROR
    if (
      (code && connectionCodes.includes(code)) ||
      (code && code.startsWith('ERR_SSL')) ||
      name === 'TLSError'
    ) {
      return 'CLIENT_CONNECTION_ERROR';
    }

    // 3. CLIENT_REQUEST_ERROR
    if (
      (code && requestCodes.includes(code)) ||
      name === 'URIError' ||
      constructorName === 'URIError'
    ) {
      return 'CLIENT_REQUEST_ERROR';
    }

    // 4. CLIENT_REQUEST_BODY_ERROR
    if (code && requestBodyCodes.includes(code)) {
      return 'CLIENT_REQUEST_BODY_ERROR';
    }

    // 5. CLIENT_RESPONSE_DECODE_ERROR
    if (
      (code && decodeCodes.includes(code)) ||
      name === 'DecodeError' ||
      constructorName === 'DecodeError' ||
      name === 'SyntaxError' ||
      constructorName === 'SyntaxError'
    ) {
      return 'CLIENT_RESPONSE_DECODE_ERROR';
    }

    // 6. CLIENT_REDIRECT_ERROR
    if (code && redirectCodes.includes(code)) {
      return 'CLIENT_REDIRECT_ERROR';
    }

    // 7. CLIENT_AUTHENTICATION_ERROR
    if (
      name === 'GoogleAuthError' ||
      constructorName === 'GoogleAuthError' ||
      code === 'ERR_NO_CREDENTIALS' ||
      code === 'MISSING_CREDENTIALS'
    ) {
      return 'CLIENT_AUTHENTICATION_ERROR';
    }

    current = err.cause;
  }

  return undefined;
}

/**
 * Resolves a language-specific error type name (e.g. AbortError, TypeError, RangeError, CustomRpcError).
 * Generic wrapper types (Error, GoogleError, Object, DOMException) are excluded and unwrap e.cause.
 * Corresponds to Tier 4 in the error.type hierarchy.
 *
 * @param {unknown} e - The error to inspect.
 * @returns {string | undefined} The language-specific error class or name if found, or undefined.
 */
export function resolveLanguageSpecificErrorType(
  e: unknown,
): string | undefined {
  let current: unknown = e;
  const seen = new Set<unknown>();
  for (let depth = 0; depth < DEPTH_TO_CHECK; depth++) {
    if (!current || typeof current !== 'object') {
      break;
    }
    // Guard against circular cause references.
    if (seen.has(current)) {
      break;
    }
    seen.add(current);
    const err = current as {
      name?: unknown;
      constructor?: {name?: string};
      cause?: unknown;
    };

    // Prioritize AbortError regardless of class hierarchy.
    if (err.name === 'AbortError') {
      return 'AbortError';
    }

    // Prefer specific constructor class name over generic base wrappers.
    const className = err.constructor?.name;
    if (className && !genericClasses.includes(className)) {
      return className;
    }

    // Fall back to non-generic error name if available.
    if (
      typeof err.name === 'string' &&
      err.name.length > 0 &&
      !genericClasses.includes(err.name)
    ) {
      return err.name;
    }

    // Unwrap cause chain when encountering generic wrapper classes.
    current = err.cause;
  }

  return undefined;
}

/**
 * Resolves the OpenTelemetry `error.type` attribute according to the 5-tier hierarchy:
 * 1. google.rpc.ErrorInfo.reason
 * 2. Specific Server Error Code (HTTP status code or gRPC status name)
 * 3. Client-Side Network/Operational Errors (CLIENT_* standardized strings)
 * 4. Language-specific error type (e.g. AbortError, RangeError, TypeError, CustomRpcError)
 * 5. Internal Fallback ("INTERNAL")
 *
 * @param {unknown} e - The error to classify.
 * @param {'grpc' | 'http'} rpcType - The RPC transport protocol.
 * @param {ResolvedErrorInfo} [errorInfo] - Pre-resolved `ErrorInfo` from {@link resolveErrorInfo},
 *   when the caller also reads `domain` or `metadataAttributes`, to avoid walking `.cause` again.
 * @returns {string} The resolved `error.type` value.
 */
export function resolveErrorType(
  e: unknown,
  rpcType: 'grpc' | 'http',
  errorInfo: ResolvedErrorInfo = resolveErrorInfo(e),
): string {
  // Tier 1: google.rpc.ErrorInfo.reason
  if (errorInfo.reason) {
    return errorInfo.reason;
  }

  // Tier 2: Specific Server Error Code
  const serverErrorCode = resolveServerErrorCode(e, rpcType);
  if (serverErrorCode) {
    return serverErrorCode;
  }

  // Tier 3: Client-Side Network/Operational Errors
  const clientError = resolveClientNetworkOrOperationalError(e);
  if (clientError) {
    return clientError;
  }

  // Tier 4: Language-specific error type
  const languageError = resolveLanguageSpecificErrorType(e);
  if (languageError) {
    return languageError;
  }

  // Tier 5: Internal Fallback
  return 'INTERNAL';
}

/**
 * Resolves the exception type name for a failed call. Prefers specific
 * exception names (e.g. `AbortError`, `TimeoutError`, `TypeError`) and
 * constructor names over generic `Error`, falling back to `e.name` when
 * the constructor is generic or `DOMException`.
 *
 * @param {unknown} e - The error or other value thrown or reported.
 * @returns {string} The resolved `exception.type` string.
 */
export function resolveExceptionType(e: unknown): string {
  if (!e || typeof e !== 'object') {
    return 'Error';
  }
  const errObj = e as {
    name?: unknown;
    constructor?: {name?: unknown};
  };
  const name =
    typeof errObj.name === 'string' && errObj.name.length > 0
      ? errObj.name
      : undefined;
  if (name === 'AbortError' || name === 'TimeoutError') {
    return name;
  }
  const className = errObj.constructor?.name;
  if (
    typeof className === 'string' &&
    className.length > 0 &&
    className !== 'Error' &&
    className !== 'Object' &&
    className !== 'DOMException'
  ) {
    return className;
  }
  return name ?? 'Error';
}

/**
 * Resolves a Node system error code (e.g. `ECONNREFUSED`), checking the error
 * itself and any underlying cause attached by fallback wrapping.
 *
 * @param {unknown} e - The error to inspect.
 * @returns {string | undefined} The system error code string if present, or undefined.
 */
export function resolveSystemErrorCode(e: unknown): string | undefined {
  let current: unknown = e;
  const seen = new Set<unknown>();
  for (let depth = 0; depth < DEPTH_TO_CHECK; depth++) {
    if (!current || typeof current !== 'object') {
      break;
    }
    if (seen.has(current)) {
      break;
    }
    seen.add(current);
    const code = (current as {code?: unknown}).code;
    if (typeof code === 'string' && code.length > 0) {
      return code;
    }
    current = (current as {cause?: unknown}).cause;
  }
  return undefined;
}

/**
 * Resolves the canonical gRPC status name for a failed call. Status 0 (OK)
 * and codes outside the `Status` enum are treated as absent for failed calls.
 *
 * @param {unknown} e - The error to inspect.
 * @returns {string | undefined} The canonical gRPC status name if present, or undefined.
 */
export function resolveRpcStatusName(e: unknown): string | undefined {
  let current: unknown = e;
  const seen = new Set<unknown>();
  for (let depth = 0; depth < DEPTH_TO_CHECK; depth++) {
    if (!current || typeof current !== 'object') {
      break;
    }
    if (seen.has(current)) {
      break;
    }
    seen.add(current);
    const code = (current as {code?: unknown}).code;
    if (
      typeof code === 'number' &&
      code !== Status.OK &&
      Status[code] !== undefined
    ) {
      return Status[code];
    }
    current = (current as {cause?: unknown}).cause;
  }
  return undefined;
}

/**
 * Reads the HTTP response status recorded on a fallback error.
 *
 * @param {unknown} e - The error to inspect.
 * @returns {number | undefined} The numeric HTTP status code if present, or undefined.
 */
export function resolveHttpStatusCode(e: unknown): number | undefined {
  let current: unknown = e;
  const seen = new Set<unknown>();
  for (let depth = 0; depth < DEPTH_TO_CHECK; depth++) {
    if (!current || typeof current !== 'object') {
      break;
    }
    if (seen.has(current)) {
      break;
    }
    seen.add(current);
    const code = (current as {httpStatusCode?: unknown}).httpStatusCode;
    if (typeof code === 'number') {
      return code;
    }
    current = (current as {cause?: unknown}).cause;
  }
  return undefined;
}

/**
 * Resolves the transport response status code for a completed call or attempt,
 * recorded as `rpc.response.status_code` (gRPC) or `http.response.status_code` (HTTP).
 * Successful calls resolve to `OK` (gRPC) or `200` (HTTP). Failed calls resolve the
 * status from the error, which is undefined when the error carries no status.
 *
 * @param {'grpc' | 'http'} rpcType - The RPC transport protocol.
 * @param {boolean} failed - Whether the call or attempt failed.
 * @param {unknown} [e] - The error the call or attempt failed with, if it failed.
 * @returns {{rpcStatusName?: string; httpStatusCode?: number}} The gRPC status name
 *   (gRPC) or HTTP status code (HTTP) for the transport.
 */
export function resolveResponseStatusCode(
  rpcType: 'grpc' | 'http',
  failed: boolean,
  e?: unknown,
): {rpcStatusName?: string; httpStatusCode?: number} {
  if (rpcType === 'grpc') {
    return {
      rpcStatusName: failed ? resolveRpcStatusName(e) : Status[Status.OK],
    };
  }
  if (rpcType === 'http') {
    return {httpStatusCode: failed ? resolveHttpStatusCode(e) : 200};
  }
  return {};
}

/**
 * Determines if a failure occurred on the client side before DNS resolution
 * or connection establishment.
 *
 * @param {unknown} e - The error to inspect.
 * @returns {boolean} True if the error occurred before connection establishment.
 */
export function isPreConnectionFailure(e: unknown): boolean {
  let current: unknown = e;
  const seen = new Set<unknown>();

  for (let depth = 0; depth < DEPTH_TO_CHECK; depth++) {
    // Server status code indicates a response was received.
    if (
      resolveHttpStatusCode(current) !== undefined ||
      resolveRpcStatusName(current) !== undefined
    ) {
      return false;
    }

    // Non-Error throws or objects without stack are client failures.
    if (
      !current ||
      !(
        current instanceof Error ||
        (typeof current === 'object' && 'stack' in current)
      )
    ) {
      return true;
    }

    // Guard against circular cause references.
    if (seen.has(current)) {
      return false;
    }
    seen.add(current);

    // Client-side validation errors happen before connection.
    const err = current as {name?: unknown; cause?: unknown};
    if (
      current instanceof TypeError ||
      current instanceof RangeError ||
      current instanceof URIError ||
      err.name === 'TypeError' ||
      err.name === 'RangeError' ||
      err.name === 'URIError'
    ) {
      return true;
    }

    // Check for network error codes occurring before connection establishment.
    const systemCode = resolveSystemErrorCode(current);
    if (systemCode && preConnectionCodes.includes(systemCode)) {
      return true;
    }

    // Unwrap GoogleError wrappers to inspect underlying cause.
    if (
      (current instanceof GoogleError ||
        (current as {constructor?: {name?: string}}).constructor?.name ===
          'GoogleError') &&
      err.cause
    ) {
      current = err.cause;
    } else {
      return false;
    }
  }

  return false;
}

/**
 * Resolves a human-readable description for non-Error throws, extracting
 * `message` if present or falling back to `String(e)`.
 *
 * @param {unknown} e - The non-Error value thrown or reported.
 * @returns {string} The resolved error message string.
 */
export function resolveErrorMessage(e: unknown): string {
  const message = (e as {message?: unknown} | null)?.message;
  return typeof message === 'string' ? message : String(e);
}

/**
 * Determines whether a failure is a server-side error (i.e. a server response arrived),
 * excluding pre-connection failures, client network/operational errors, and aborts/timeouts.
 *
 * @param {unknown} e - The error to inspect.
 * @param {'grpc' | 'http'} rpcType - The RPC transport protocol.
 * @returns {boolean} True if a server error code was resolved for the transport.
 */
export function isServerSideError(
  e: unknown,
  rpcType: 'grpc' | 'http',
): boolean {
  return resolveServerErrorCode(e, rpcType) !== undefined;
}

/**
 * Returns the bytes of binary data: an ArrayBuffer, or a view of one such as a Buffer
 * or Uint8Array.
 *
 * @param {unknown} value - The value to check.
 * @returns {Uint8Array | undefined} The bytes of `value`, or undefined if it is not binary data.
 */
function toBytes(value: unknown): Uint8Array | undefined {
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  if (value instanceof ArrayBuffer) {
    return new Uint8Array(value);
  }
  return undefined;
}

/**
 * Encodes bytes as base64, using Buffer when it is available and a pure JavaScript
 * encoder otherwise (e.g. in browsers).
 *
 * @param {Uint8Array} bytes - The bytes to encode.
 * @returns {string} The base64 encoding of `bytes`.
 */
function encodeBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(
      bytes.buffer,
      bytes.byteOffset,
      bytes.byteLength,
    ).toString('base64');
  }
  return protobuf.util.base64.encode(bytes, 0, bytes.length);
}

/**
 * Safely converts a value to a JSON string without throwing exceptions on
 * circular references, BigInt values, or non-serializable properties. Binary data
 * (e.g. a Buffer or Uint8Array) is serialized as a base64 string rather than one
 * JSON entry per byte.
 *
 * @param {unknown} value - The value to serialize.
 * @returns {string | undefined} The serialized JSON string, or undefined if `value` is undefined or unserializable.
 */
export function safeJsonStringify(value: unknown): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  try {
    const ancestors: unknown[] = [];
    return JSON.stringify(
      value,
      function (this: unknown, key: string, val: unknown) {
        if (typeof val === 'bigint') {
          return val.toString();
        }
        if (typeof val !== 'object' || val === null) {
          return val;
        }
        // Encode binary data as base64. Buffer#toJSON runs before this replacer and
        // turns a Buffer into {type: 'Buffer', data: [...]}, so in that case the
        // original Buffer is read back from the holder.
        const bytes = toBytes(
          (val as {type?: unknown}).type === 'Buffer'
            ? (this as Record<string, unknown>)[key]
            : val,
        );
        if (bytes) {
          return encodeBase64(bytes);
        }
        // Track object ancestry to replace circular references.
        if (ancestors.includes(this)) {
          while (
            ancestors.length > 0 &&
            ancestors[ancestors.length - 1] !== this
          ) {
            ancestors.pop();
          }
        }
        if (ancestors.includes(val)) {
          return '[Circular]';
        }
        ancestors.push(val);
        return val;
      },
    );
  } catch {
    try {
      return String(value);
    } catch {
      return undefined;
    }
  }
}

/**
 * Resolves the `response.payload` attribute: the full response payload of a call,
 * serialized as JSON without truncation or redaction. String payloads are returned
 * as-is and binary payloads (e.g. a Buffer or Uint8Array) as base64, as are binary
 * values nested in the response (e.g. `bytes` fields). Prefers `rawResponse`, the
 * unprocessed response gax provides for paginated and long-running calls (the full
 * page response or the raw Operation), over the processed `response`.
 *
 * @param {unknown} response - The response passed to the callback or resolved by the promise.
 * @param {unknown} [rawResponse] - The raw (unprocessed) response, when gax provides one.
 * @returns {string | undefined} The serialized payload, or undefined if there is no response.
 */
export function resolveResponsePayload(
  response: unknown,
  rawResponse?: unknown,
): string | undefined {
  const payload = rawResponse ?? response;
  if (payload === undefined || payload === null) {
    return undefined;
  }
  // TODO(security): The payload is returned in full because `response.payload` is defined
  // as the raw response, so it can contain sensitive data (e.g. secret values or access
  // tokens). Only emit it when logging is explicitly enabled (see `checkLoggingEnabled`),
  // and consider redacting known sensitive fields.
  if (typeof payload === 'string') {
    return payload;
  }
  // Binary payloads are base64 encoded and, like strings, not wrapped in JSON quotes.
  const bytes = toBytes(payload);
  return bytes ? encodeBase64(bytes) : safeJsonStringify(payload);
}

const GAXIOS_REDACTED_BODY =
  '<<REDACTED> - See `errorRedactor` option in `gaxios` for configuration>.';

function isStreamLike(value: unknown): boolean {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const stream = value as {pipe?: unknown; getReader?: unknown};
  return (
    typeof stream.pipe === 'function' || typeof stream.getReader === 'function'
  );
}

/**
 * Resolves the `response.payload` attribute from a failed RPC attempt error:
 * - For HTTP REST errors translated by GAX fallback, extracts the full raw HTTP
 *   response payload attached to the {@link GoogleError} (or a direct `response.data`
 *   payload when usable).
 * - For gRPC errors, unwraps `Metadata#getMap()` so header values are serialized
 *   as scalar strings / base64 rather than single-element arrays from `Metadata#toJSON()`,
 *   and omits empty `Metadata` instances (such as the empty `new grpc.Metadata()`
 *   attached by `@grpc/grpc-js` on pre-connection failures like `ECONNREFUSED`).
 *
 * @param {unknown} e - The error thrown or returned by a failed attempt.
 * @returns {string | undefined} The serialized response payload, or undefined if none arrived.
 */
export function resolveErrorResponsePayload(e: unknown): string | undefined {
  let current: unknown = e;
  const seen = new Set<unknown>();
  for (let depth = 0; depth < DEPTH_TO_CHECK; depth++) {
    if (!current || typeof current !== 'object' || seen.has(current)) {
      break;
    }
    seen.add(current);

    const rawHttpPayload = getRawHttpResponsePayload(current);
    if (rawHttpPayload !== undefined) {
      return resolveResponsePayload(rawHttpPayload);
    }

    const errObj = current as {
      response?: {data?: unknown} | null;
      metadata?: unknown;
      cause?: unknown;
    };

    const responseData =
      errObj.response && typeof errObj.response === 'object'
        ? errObj.response.data
        : undefined;
    if (
      responseData !== undefined &&
      responseData !== null &&
      responseData !== '' &&
      responseData !== GAXIOS_REDACTED_BODY &&
      !isStreamLike(responseData)
    ) {
      return resolveResponsePayload(responseData);
    }

    if (errObj.metadata !== undefined && errObj.metadata !== null) {
      if (typeof errObj.metadata === 'string') {
        if (errObj.metadata.length > 0) {
          return errObj.metadata;
        }
      } else {
        const bytes = toBytes(errObj.metadata);
        if (bytes) {
          if (bytes.byteLength > 0) {
            return encodeBase64(bytes);
          }
        } else if (typeof errObj.metadata === 'object') {
          let map: unknown = errObj.metadata;
          if (
            typeof (errObj.metadata as {getMap?: unknown}).getMap === 'function'
          ) {
            try {
              map = (
                errObj.metadata as {getMap: () => Record<string, unknown>}
              ).getMap();
            } catch {
              map = errObj.metadata;
            }
          }
          if (
            map &&
            typeof map === 'object' &&
            Object.keys(map as Record<string, unknown>).length > 0
          ) {
            return resolveResponsePayload(map);
          }
        }
      }
    }

    current = errObj.cause;
  }
  return undefined;
}

/**
 * Extracts the server-side error details message attached by GFE/backend on
 * server-side errors, checking the error and its `.cause` chain and falling
 * back to `e.message` when no non-empty `details` string is present.
 *
 * @param {Error} e - The server Error instance.
 * @returns {{message: string}} The resolved server error message.
 */
export function resolveServerExceptionDetails(e: Error): {
  message: string;
} {
  let current: unknown = e;
  const seen = new Set<unknown>();
  for (let depth = 0; depth < DEPTH_TO_CHECK; depth++) {
    if (!current || typeof current !== 'object') {
      break;
    }
    if (seen.has(current)) {
      break;
    }
    seen.add(current);

    const errObj = current as {
      details?: unknown;
      cause?: unknown;
    };

    if (typeof errObj.details === 'string' && errObj.details.length > 0) {
      return {message: errObj.details};
    }

    current = errObj.cause;
  }

  // Prefer server error details over generic error message.
  return {message: e.message};
}

/**
 * Resolves the `exception.message` for a failed call or attempt. Server-side Error
 * instances prefer the server-provided error details over the generic error message
 * (see `resolveServerExceptionDetails`). All other values use their `message`, or the
 * stringified value for non-Error throws (see `resolveErrorMessage`).
 *
 * @param {unknown} e - The error or other value thrown or reported for the call.
 * @param {'grpc' | 'http'} rpcType - The RPC transport protocol.
 * @returns {string} The resolved `exception.message` string.
 */
export function resolveExceptionMessage(
  e: unknown,
  rpcType: 'grpc' | 'http',
): string {
  return e instanceof Error && isServerSideError(e, rpcType)
    ? resolveServerExceptionDetails(e).message
    : resolveErrorMessage(e);
}

/**
 * Resolves the `exception.stacktrace` attribute as the natural JavaScript call stack
 * (`stack`) from the error (or the first non-empty `stack` along its `.cause` chain).
 * Raw server status details and metadata belong in L4 `response.payload`, not
 * `exception.stacktrace`.
 *
 * @param {unknown} e - The error or other value thrown or reported for the call.
 * @returns {string | undefined} The resolved `exception.stacktrace` string, if any.
 */
export function resolveExceptionStacktrace(e: unknown): string | undefined {
  let current: unknown = e;
  const seen = new Set<unknown>();
  for (let depth = 0; depth < DEPTH_TO_CHECK; depth++) {
    if (!current || typeof current !== 'object') {
      break;
    }
    if (seen.has(current)) {
      break;
    }
    seen.add(current);
    const stack = (current as {stack?: unknown}).stack;
    if (typeof stack === 'string' && stack.length > 0) {
      return stack;
    }
    current = (current as {cause?: unknown}).cause;
  }
  return undefined;
}

/**
 * Records an `exception` span event with `exception.type` (and `exception.message`
 * when `includeMessage` is true, such as on low level network attempt spans).
 *
 * @param {Span} span - The span on which to record the exception event.
 * @param {Error} e - The error instance.
 * @param {'grpc' | 'http'} rpcType - The RPC transport protocol.
 * @param {boolean} [includeMessage=false] - Whether to include `exception.message` on the event
 *   (true for low level network attempt spans, false for client request spans).
 */
export function recordExceptionEvent(
  span: Span,
  e: Error,
  rpcType: 'grpc' | 'http',
  includeMessage = false,
): void {
  const attributes: Attributes = {
    'exception.type': resolveExceptionType(e),
  };
  if (includeMessage) {
    attributes['exception.message'] = resolveExceptionMessage(e, rpcType);
  }
  span.addEvent('exception', attributes);
}
