/*!
 * Copyright 2026 Google LLC. All Rights Reserved.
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

import {grpc, GoogleError} from 'google-gax';
import {context, propagation, type TextMapSetter} from '@opentelemetry/api';
import {protos} from '@google-cloud/spanner-api';
import v1 = protos.google.spanner.v1;
import {Row, RowImpl, RowOptions, formatRow} from '../partial-result-stream';
import {codec, Float, Float32, Int, Numeric, Type, Value} from '../codec';
import {isUuid} from '../helper';
import {RETRY_INFO_BIN} from '../protos';
import type {RequestIDError} from '../request_id_header';
import type {TimestampBounds} from '../transaction';

/** @private */
export type FieldDecoder = (value: Value) => Value;

const originalDecode = codec.decode;
const hasOwn = Object.prototype.hasOwnProperty;

const DEFAULT_TIMEOUT_MS = 30000;
const MAX_TIMEOUT_MS = 2147483000;
const GRPC_STATUS_DETAILS_BIN = 'grpc-status-details-bin';
const VALID_HEADER_KEY_REGEX = /^[0-9a-z_.-]+$/;
const VALID_HEADER_VALUE_REGEX = /^[\x20-\x7e]*$/;

const PROTO_TO_OBJECT_OPTS = {
  longs: String,
  enums: String,
  bytes: Buffer,
  defaults: true,
  oneofs: true,
};

const BOOL_TYPE: v1.IType = Object.freeze({code: v1.TypeCode.BOOL});
const INT64_TYPE: v1.IType = Object.freeze({code: v1.TypeCode.INT64});
const FLOAT64_TYPE: v1.IType = Object.freeze({code: v1.TypeCode.FLOAT64});
const FLOAT32_TYPE: v1.IType = Object.freeze({code: v1.TypeCode.FLOAT32});
const STRING_TYPE: v1.IType = Object.freeze({code: v1.TypeCode.STRING});
const NUMERIC_TYPE: v1.IType = Object.freeze({code: v1.TypeCode.NUMERIC});

const SCALAR_TYPE_PROTOS = new Map<string, v1.IType>([
  ['bool', BOOL_TYPE],
  ['int64', INT64_TYPE],
  ['float64', FLOAT64_TYPE],
  ['float32', FLOAT32_TYPE],
  ['string', STRING_TYPE],
  ['numeric', NUMERIC_TYPE],
]);

const freezeReadOnlySelector = (
  ro: v1.TransactionOptions.IReadOnly,
): v1.ITransactionSelector =>
  Object.freeze({singleUse: Object.freeze({readOnly: Object.freeze(ro)})});

const DEFAULT_STRONG_TX = freezeReadOnlySelector({returnReadTimestamp: true});
const DEFAULT_STRONG_NO_RRT_TX = freezeReadOnlySelector({
  returnReadTimestamp: false,
});
const EXPLICIT_STRONG_TX = freezeReadOnlySelector({
  strong: true,
  returnReadTimestamp: true,
});
const EXPLICIT_STRONG_NO_RRT_TX = freezeReadOnlySelector({
  strong: true,
  returnReadTimestamp: false,
});

/** @private */
export interface NativeErrorBatch {
  errorCode?: number;
  errorMessage?: string;
  retryInfoBytes?: Buffer;
  statusBytes?: Buffer;
  trailersJson?: string;
  requestId?: string;
}

function resolveProtoEnum(
  enumObj: Record<string, number | string>,
  name: string,
): number {
  const val = hasOwn.call(enumObj, name) ? enumObj[name] : 0;
  return typeof val === 'number' ? val : 0;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** @private */
export function encodeFastReadOnlySelector(
  options?: TimestampBounds | Record<string, unknown>,
): v1.ITransactionSelector | null {
  if (!options) {
    return DEFAULT_STRONG_TX;
  }
  if (typeof options !== 'object') {
    return null;
  }
  const proto = Object.getPrototypeOf(options);
  if (proto !== Object.prototype && proto !== null) {
    return null;
  }
  const opts = options as Record<string, unknown>;
  for (const k in opts) {
    if (
      !hasOwn.call(opts, k) ||
      (k !== 'strong' && k !== 'exactStaleness' && k !== 'returnReadTimestamp')
    ) {
      return null;
    }
  }
  const rawRrt = opts.returnReadTimestamp;
  if (rawRrt !== undefined && typeof rawRrt !== 'boolean') {
    return null;
  }
  const rrt = rawRrt ?? true;

  const exact = opts.exactStaleness;
  if (exact !== undefined) {
    if (
      opts.strong !== undefined ||
      typeof exact !== 'number' ||
      !Number.isFinite(exact) ||
      exact < 0
    ) {
      return null;
    }
    return {
      singleUse: {
        readOnly: {
          exactStaleness: codec.convertMsToProtoTimestamp(exact),
          returnReadTimestamp: rrt,
        },
      },
    };
  }
  if (opts.strong === true) {
    return rrt ? EXPLICIT_STRONG_TX : EXPLICIT_STRONG_NO_RRT_TX;
  }
  return opts.strong === undefined
    ? rrt
      ? DEFAULT_STRONG_TX
      : DEFAULT_STRONG_NO_RRT_TX
    : null;
}

// `undefined` = no explicit type; `null` = unsupported type (force fallback).
function resolveExplicitScalarType(
  types: Record<string, unknown>,
  key: string,
): v1.IType | undefined | null {
  if (!hasOwn.call(types, key)) {
    return undefined;
  }
  const explicit = types[key];
  if (explicit === undefined) {
    return undefined;
  }
  return typeof explicit === 'string'
    ? (SCALAR_TYPE_PROTOS.get(explicit) ?? null)
    : null;
}

/**
 * Fast-path encoder for scalar query parameters matching `Snapshot.encodeParams`.
 * @private
 */
export function encodeFastScalarParams(
  query: {
    params?: Record<string, unknown>;
    types?: Type | Record<string, unknown>;
  },
  reqObj: v1.IExecuteSqlRequest,
): boolean {
  const {params, types: rawTypes} = query;
  if (rawTypes !== undefined && !isRecord(rawTypes)) {
    return false;
  }
  const explicitTypes = rawTypes as Record<string, unknown> | undefined;
  if (!params) {
    return !explicitTypes || Object.keys(explicitTypes).length === 0;
  }
  if (!isRecord(params)) {
    return false;
  }
  if (explicitTypes) {
    for (const tk in explicitTypes) {
      if (hasOwn.call(explicitTypes, tk) && !hasOwn.call(params, tk)) {
        return false;
      }
    }
  }

  let fieldsMap: Record<string, protos.google.protobuf.IValue> | undefined;
  let paramTypesProto: Record<string, v1.IType> | undefined;

  for (const k in params) {
    if (!hasOwn.call(params, k)) {
      continue;
    }
    if (k === '__proto__') {
      return false;
    }
    const v = params[k];
    const explicitType = explicitTypes
      ? resolveExplicitScalarType(explicitTypes, k)
      : undefined;
    if (explicitType === null) {
      return false;
    }

    // Allocate lazily and assign per branch to keep V8's KeyedStoreIC monomorphic.
    fieldsMap ??= {};
    paramTypesProto ??= {};
    if (typeof v === 'string') {
      // Read env directly instead of `codec.isUuidUntypedEnv()` to avoid
      // emitting a DeprecationWarning before falling back to `Snapshot.encodeParams`.
      if (
        v.length === 36 &&
        !explicitType &&
        isUuid(v) &&
        process.env.SPANNER_ENABLE_UUID_AS_UNTYPED?.toLowerCase() === 'true'
      ) {
        return false;
      }
      fieldsMap[k] = {stringValue: v};
      paramTypesProto[k] = explicitType || STRING_TYPE;
    } else if (typeof v === 'boolean') {
      fieldsMap[k] = {boolValue: v};
      paramTypesProto[k] = explicitType || BOOL_TYPE;
    } else if (typeof v === 'number') {
      const isInt = Number.isInteger(v);
      fieldsMap[k] =
        Number.isFinite(v) && !isInt
          ? {numberValue: v}
          : {stringValue: v.toString()};
      paramTypesProto[k] = explicitType || (isInt ? INT64_TYPE : FLOAT64_TYPE);
    } else if (v instanceof Int || v instanceof Numeric) {
      if (typeof v.value !== 'string') {
        return false;
      }
      fieldsMap[k] = {stringValue: v.value};
      paramTypesProto[k] =
        explicitType || (v instanceof Int ? INT64_TYPE : NUMERIC_TYPE);
    } else if (v instanceof Float || v instanceof Float32) {
      const val = v.value;
      if (typeof val === 'number' && Number.isFinite(val)) {
        fieldsMap[k] = {numberValue: val};
      } else if (typeof val === 'string') {
        fieldsMap[k] = {stringValue: val};
      } else {
        return false;
      }
      paramTypesProto[k] =
        explicitType || (v instanceof Float32 ? FLOAT32_TYPE : FLOAT64_TYPE);
    } else {
      return false;
    }
  }

  if (fieldsMap && paramTypesProto) {
    reqObj.params = {fields: fieldsMap};
    reqObj.paramTypes = paramTypesProto;
  }
  return true;
}

function normalizeTypeProto(
  t: v1.IType | null | undefined,
): v1.IType | null | undefined {
  if (!t || typeof t !== 'object') {
    return t;
  }
  let cloned: v1.IType | null = null;
  if (typeof t.code === 'string') {
    (cloned ??= {...t}).code = resolveProtoEnum(v1.TypeCode, t.code);
  }
  if (typeof t.typeAnnotation === 'string') {
    (cloned ??= {...t}).typeAnnotation = resolveProtoEnum(
      v1.TypeAnnotationCode,
      t.typeAnnotation,
    );
  }
  if (t.arrayElementType) {
    const normElem = normalizeTypeProto(t.arrayElementType);
    if (normElem !== t.arrayElementType) {
      (cloned ??= {...t}).arrayElementType = normElem;
    }
  }
  if (Array.isArray(t.structType?.fields)) {
    const fields = t.structType.fields;
    let normFields: v1.StructType.IField[] | null = null;
    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];
      if (f?.type) {
        const normFieldType = normalizeTypeProto(f.type);
        if (normFieldType !== f.type) {
          normFields ??= fields.slice();
          normFields[i] = {...f, type: normFieldType};
        }
      }
    }
    if (normFields) {
      (cloned ??= {...t}).structType = {...t.structType, fields: normFields};
    }
  }
  return cloned || t;
}

function normalizeTransactionOptions(
  opts: v1.ITransactionOptions | null | undefined,
): v1.ITransactionOptions | null | undefined {
  if (!opts) {
    return opts;
  }
  const iso = opts.isolationLevel;
  const lock = opts.readWrite?.readLockMode;
  if (typeof iso !== 'string' && typeof lock !== 'string') {
    return opts;
  }
  const norm: v1.ITransactionOptions = {...opts};
  if (typeof iso === 'string') {
    norm.isolationLevel = resolveProtoEnum(
      v1.TransactionOptions.IsolationLevel,
      iso,
    );
  }
  if (typeof lock === 'string' && opts.readWrite) {
    norm.readWrite = {
      ...opts.readWrite,
      readLockMode: resolveProtoEnum(
        v1.TransactionOptions.ReadWrite.ReadLockMode,
        lock,
      ),
    };
  }
  return norm;
}

function normalizeReplicaSelections(
  selections: v1.DirectedReadOptions.IReplicaSelection[] | null | undefined,
): v1.DirectedReadOptions.IReplicaSelection[] | null {
  if (
    !Array.isArray(selections) ||
    !selections.some(s => s && typeof s.type === 'string')
  ) {
    return null;
  }
  const replicaEnum = v1.DirectedReadOptions.ReplicaSelection.Type;
  return selections.map(s =>
    s && typeof s.type === 'string'
      ? {...s, type: resolveProtoEnum(replicaEnum, s.type)}
      : s,
  );
}

function normalizeDirectedReadOptions(
  dro: v1.IDirectedReadOptions | null | undefined,
): v1.IDirectedReadOptions | null | undefined {
  if (!dro) {
    return dro;
  }
  const {includeReplicas: inc, excludeReplicas: exc} = dro;
  const normInc = normalizeReplicaSelections(inc?.replicaSelections);
  const normExc = normalizeReplicaSelections(exc?.replicaSelections);
  if (!normInc && !normExc) {
    return dro;
  }
  const next: v1.IDirectedReadOptions = {...dro};
  if (normInc && inc) {
    next.includeReplicas = {...inc, replicaSelections: normInc};
  }
  if (normExc && exc) {
    next.excludeReplicas = {...exc, replicaSelections: normExc};
  }
  return next;
}

function normalizeParamTypes(
  paramTypes: Record<string, v1.IType>,
): Record<string, v1.IType> {
  let normMap: Record<string, v1.IType> | null = null;
  for (const k in paramTypes) {
    if (!hasOwn.call(paramTypes, k)) {
      continue;
    }
    const orig = paramTypes[k];
    const norm = normalizeTypeProto(orig);
    if (norm && norm !== orig) {
      normMap ??= {...paramTypes};
      normMap[k] = norm;
    }
  }
  return normMap || paramTypes;
}

/**
 * Encodes an `ExecuteSqlRequest` into wire bytes, normalizing string enums
 * without mutating `input` and falling back to `fromObject` if needed.
 * @private
 */
export function encodeExecuteSqlRequest(input: v1.IExecuteSqlRequest): Buffer {
  let req: v1.IExecuteSqlRequest | null = null;

  if (typeof input.queryMode === 'string') {
    (req ??= {...input}).queryMode = resolveProtoEnum(
      v1.ExecuteSqlRequest.QueryMode,
      input.queryMode,
    );
  }
  if (
    input.requestOptions &&
    typeof input.requestOptions.priority === 'string'
  ) {
    (req ??= {...input}).requestOptions = {
      ...input.requestOptions,
      priority: resolveProtoEnum(
        v1.RequestOptions.Priority,
        input.requestOptions.priority,
      ),
    };
  }
  if (input.transaction) {
    const {begin, singleUse} = input.transaction;
    const normBegin = normalizeTransactionOptions(begin);
    const normSingle = normalizeTransactionOptions(singleUse);
    if (normBegin !== begin || normSingle !== singleUse) {
      const tx: v1.ITransactionSelector = {...input.transaction};
      if (normBegin !== begin) {
        tx.begin = normBegin;
      }
      if (normSingle !== singleUse) {
        tx.singleUse = normSingle;
      }
      (req ??= {...input}).transaction = tx;
    }
  }
  const normDro = normalizeDirectedReadOptions(input.directedReadOptions);
  if (normDro !== input.directedReadOptions) {
    (req ??= {...input}).directedReadOptions = normDro;
  }
  if (input.paramTypes) {
    const normTypes = normalizeParamTypes(input.paramTypes);
    if (normTypes !== input.paramTypes) {
      (req ??= {...input}).paramTypes = normTypes;
    }
  }

  let finished: Uint8Array;
  try {
    finished = v1.ExecuteSqlRequest.encode(req || input).finish();
  } catch {
    finished = v1.ExecuteSqlRequest.encode(
      v1.ExecuteSqlRequest.fromObject(input),
    ).finish();
  }
  return Buffer.isBuffer(finished)
    ? finished
    : Buffer.from(finished.buffer, finished.byteOffset, finished.byteLength);
}

/** @private */
export function decodeResultSetMetadata(bytes: Buffer): v1.ResultSetMetadata {
  return v1.ResultSetMetadata.toObject(
    v1.ResultSetMetadata.decode(bytes),
    PROTO_TO_OBJECT_OPTS,
  ) as unknown as v1.ResultSetMetadata;
}

/** @private */
export function decodeResultSetStats(bytes: Buffer): v1.ResultSetStats {
  return v1.ResultSetStats.toObject(
    v1.ResultSetStats.decode(bytes),
    PROTO_TO_OBJECT_OPTS,
  ) as unknown as v1.ResultSetStats;
}

/** @private */
export function decodePrecommitToken(
  bytes: Buffer,
): v1.IMultiplexedSessionPrecommitToken {
  return v1.MultiplexedSessionPrecommitToken.toObject(
    v1.MultiplexedSessionPrecommitToken.decode(bytes),
    PROTO_TO_OBJECT_OPTS,
  );
}

/** @private */
export function canUseDefaultFieldDecoders(rowOptions: RowOptions): boolean {
  return (
    !rowOptions.json &&
    !rowOptions.columnsMetadata &&
    codec.decode === originalDecode
  );
}

/**
 * Decodes a flat `numRows * numCols` cell array into Spanner `Row` (or JSON) objects.
 * @private
 */
export function decodeCellsIntoRows(
  cells: Value[],
  numRows: number,
  numCols: number,
  fields: v1.StructType.Field[],
  fieldNames: string[] | undefined,
  decoders: FieldDecoder[],
  rowOptions: RowOptions,
  targetRows: Row[],
): void {
  if (!Number.isSafeInteger(numRows) || numRows < 0) {
    throw new RangeError(`Invalid native batch numRows=${numRows}`);
  }
  if (numRows === 0) {
    return;
  }
  if (
    !Number.isSafeInteger(numCols) ||
    numCols <= 0 ||
    numCols !== fields.length ||
    numCols !== decoders.length ||
    (fieldNames && fieldNames.length < numCols) ||
    cells.length < numRows * numCols
  ) {
    throw new RangeError(
      `Invalid native batch dimensions: numRows=${numRows}, numCols=${numCols}, ` +
        `cells=${cells.length}, fields=${fields.length}, decoders=${decoders.length}`,
    );
  }

  if (canUseDefaultFieldDecoders(rowOptions) && fieldNames) {
    for (let r = 0; r < numRows; r++) {
      const base = r * numCols;
      const row = new RowImpl(numCols);
      for (let c = 0; c < numCols; c++) {
        row[c] = {name: fieldNames[c], value: decoders[c](cells[base + c])};
      }
      targetRows.push(row);
    }
    return;
  }

  const scratchRow: Value[] = new Array(numCols);
  for (let r = 0; r < numRows; r++) {
    const base = r * numCols;
    for (let c = 0; c < numCols; c++) {
      scratchRow[c] = cells[base + c];
    }
    targetRows.push(formatRow(fields, decoders, scratchRow, rowOptions));
  }
}

const isValidAsciiHeaderKey = (k: string) =>
  VALID_HEADER_KEY_REGEX.test(k) && !k.endsWith('-bin');

const HEADER_MAP_SETTER: TextMapSetter<Map<string, string>> = {
  set(carrier, key, value) {
    const k = key.toLowerCase();
    if (
      k !== 'x-goog-api-client' &&
      isValidAsciiHeaderKey(k) &&
      VALID_HEADER_VALUE_REGEX.test(value)
    ) {
      carrier.set(k, value);
    }
  },
};

/**
 * Validates and serializes outgoing ASCII headers to lowercase `key:value` lines
 * (case-insensitive last-wins, dropping `x-goog-api-client`), optionally injecting
 * OpenTelemetry trace context via `propagation.inject`.
 * @private
 */
export function buildHeadersString(
  rawHeaders?: Record<string, unknown>,
  injectTraceContext = false,
): string {
  if (!rawHeaders && !injectTraceContext) {
    return '';
  }
  const out = new Map<string, string>();
  if (rawHeaders) {
    for (const rawKey in rawHeaders) {
      if (!hasOwn.call(rawHeaders, rawKey)) {
        continue;
      }
      const v = rawHeaders[rawKey];
      if (v === undefined || v === null) {
        continue;
      }
      const k = rawKey.toLowerCase();
      if (k === 'x-goog-api-client') {
        continue;
      }
      if (!isValidAsciiHeaderKey(k)) {
        throw new RangeError(`Invalid native header key: ${rawKey}`);
      }
      let val: string;
      if (typeof v === 'string') {
        val = v;
      } else if (Buffer.isBuffer(v)) {
        throw new RangeError(`Invalid native header value for key: ${k}`);
      } else {
        val = String(v);
      }
      if (!VALID_HEADER_VALUE_REGEX.test(val)) {
        throw new RangeError(`Invalid native header value for key: ${k}`);
      }
      out.set(k, val);
    }
  }

  if (injectTraceContext) {
    try {
      propagation.inject(context.active(), out, HEADER_MAP_SETTER);
    } catch {
      // Ignore OpenTelemetry context propagation errors
    }
  }

  if (out.size === 0) {
    return '';
  }
  let serialized = '';
  for (const [k, v] of out) {
    serialized = serialized ? `${serialized}\n${k}:${v}` : `${k}:${v}`;
  }
  return serialized;
}

const resolveErrorCode = (code: unknown): number =>
  typeof code === 'number' && Number.isInteger(code) && code > 0
    ? code
    : grpc.status.UNKNOWN;

function addTrailersToMetadata(metadata: grpc.Metadata, json: string): void {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return;
  }
  if (!isRecord(parsed)) {
    return;
  }
  for (const [k, v] of Object.entries(parsed)) {
    const isBin = k.toLowerCase().endsWith('-bin');
    for (const item of Array.isArray(v) ? v : [v]) {
      if (item === undefined || item === null) {
        continue;
      }
      try {
        metadata.add(
          k,
          isBin ? Buffer.from(String(item), 'base64') : String(item),
        );
      } catch {
        // Ignore malformed individual trailer entries without dropping valid ones
      }
    }
  }
}

/**
 * Converts a native error batch into a `grpc.ServiceError` with trailers,
 * status details, retry info, and `requestID`.
 * @private
 */
export function createGrpcServiceError(
  batch: NativeErrorBatch,
  fallbackReqId?: string,
): grpc.ServiceError {
  const code = resolveErrorCode(batch.errorCode);
  const rawName = grpc.status[code];
  const codeName = typeof rawName === 'string' ? rawName : 'UNKNOWN';
  const details = batch.errorMessage || 'Unknown Spanner native core error';
  const metadata = new grpc.Metadata();

  if (batch.trailersJson) {
    addTrailersToMetadata(metadata, batch.trailersJson);
  }
  if (batch.statusBytes && batch.statusBytes.length > 0) {
    metadata.set(GRPC_STATUS_DETAILS_BIN, batch.statusBytes);
  }
  if (batch.retryInfoBytes && batch.retryInfoBytes.length > 0) {
    metadata.set(RETRY_INFO_BIN, batch.retryInfoBytes);
  }

  const err = Object.assign(new Error(`${code} ${codeName}: ${details}`), {
    code,
    details,
    metadata,
  }) as grpc.ServiceError;
  if (metadata.get(GRPC_STATUS_DETAILS_BIN).length > 0) {
    GoogleError.parseGRPCStatusDetails(err as unknown as GoogleError);
  }
  const reqId = batch.requestId || fallbackReqId;
  if (reqId) {
    (err as RequestIDError).requestID = reqId;
  }
  return err;
}

function safeString(err: unknown): string {
  try {
    return String(err);
  } catch {
    return Object.prototype.toString.call(err);
  }
}

/**
 * Ensures any decode error exposes valid numeric `code`, string `details`, and
 * `grpc.Metadata` without throwing on null-prototype or frozen values.
 * @private
 */
export function normalizeNativeDecodeError(err: unknown): grpc.ServiceError {
  if (!(err instanceof Error)) {
    const message = safeString(err);
    return Object.assign(new Error(message), {
      code: grpc.status.UNKNOWN,
      details: message,
      metadata: new grpc.Metadata(),
    }) as grpc.ServiceError;
  }

  const e = err as grpc.ServiceError;
  const code = resolveErrorCode(e.code);
  const hasValidCode = e.code === code;
  const details = typeof e.details === 'string' ? e.details : e.message;
  const metadata =
    e.metadata instanceof grpc.Metadata ? e.metadata : new grpc.Metadata();
  const needCode = !hasValidCode;
  const needDetails = e.details !== details;
  const needMetadata = e.metadata !== metadata;

  if (!needCode && !needDetails && !needMetadata) {
    return e;
  }
  if (e.code === undefined || hasValidCode) {
    try {
      if (needCode) {
        e.code = code;
      }
      if (needDetails) {
        e.details = details;
      }
      if (needMetadata) {
        e.metadata = metadata;
      }
      return e;
    } catch {
      // Fall through to non-mutating wrapper for frozen/non-writable Errors.
    }
  }
  const wrapped = Object.assign(new Error(e.message), {
    name: e.name,
    stack: e.stack,
    code,
    details,
    metadata,
  }) as grpc.ServiceError;
  Object.defineProperty(wrapped, 'cause', {
    value: e,
    configurable: true,
    writable: true,
  });
  return wrapped;
}

/**
 * Normalizes a caller timeout (ms) into the native bridge sentinel contract:
 * `0`/`-0`/`null`/`NaN` -> `30000`, `< 0` -> `-1` (immediate DEADLINE_EXCEEDED),
 * `undefined`/`+Infinity` -> `0` (bridge default; `+Infinity` pairs with
 * an explicit disable-timeout flag), positive -> `[1, 2147483000]`.
 * @private
 */
export function normalizeTimeoutMs(ms: number | null | undefined): number {
  if (ms === 0 || ms === null || Number.isNaN(ms)) {
    return DEFAULT_TIMEOUT_MS;
  }
  if (typeof ms === 'number' && ms < 0) {
    return -1;
  }
  if (typeof ms !== 'number' || !Number.isFinite(ms)) {
    return 0;
  }
  return Math.min(MAX_TIMEOUT_MS, Math.max(1, Math.floor(ms)));
}
