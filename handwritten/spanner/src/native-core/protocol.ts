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
import {context, isSpanContextValid, trace} from '@opentelemetry/api';
import {protos} from '@google-cloud/spanner-api';
import v1 = protos.google.spanner.v1;
import {
  Row,
  RowImpl,
  RowOptions,
  createFieldDecoders,
  formatRow,
} from '../partial-result-stream';
import {codec, Float, Float32, Int, Numeric, Value} from '../codec';
import {isUuid} from '../helper';

type FieldDecoder = (value: Value) => Value;

const originalDecode = codec.decode;

const DEFAULT_MAX_SCHEMA_CACHE_ENTRIES = 1024;
const EXACT_STALENESS_CACHE_LIMIT = 64;
const DEFAULT_TIMEOUT_MS = 30000;
const MAX_TIMEOUT_MS = 2147483000;
const TRACEPARENT_HEADER_REGEX = /(?:^|\n)traceparent:/i;

const PROTO_TO_OBJECT_OPTS = {
  longs: String,
  enums: String,
  bytes: Buffer,
  defaults: true,
  arrays: true,
  objects: true,
  oneofs: true,
};

const SCALAR_TYPE_PROTOS = new Map<string, v1.IType>([
  ['bool', {code: v1.TypeCode.BOOL}],
  ['int64', {code: v1.TypeCode.INT64}],
  ['float64', {code: v1.TypeCode.FLOAT64}],
  ['float32', {code: v1.TypeCode.FLOAT32}],
  ['string', {code: v1.TypeCode.STRING}],
  ['numeric', {code: v1.TypeCode.NUMERIC}],
]);

const BOOL_TYPE = SCALAR_TYPE_PROTOS.get('bool')!;
const INT64_TYPE = SCALAR_TYPE_PROTOS.get('int64')!;
const FLOAT64_TYPE = SCALAR_TYPE_PROTOS.get('float64')!;
const FLOAT32_TYPE = SCALAR_TYPE_PROTOS.get('float32')!;
const STRING_TYPE = SCALAR_TYPE_PROTOS.get('string')!;
const NUMERIC_TYPE = SCALAR_TYPE_PROTOS.get('numeric')!;

const DEFAULT_STRONG_TX_SELECTOR: v1.ITransactionSelector = {
  singleUse: {readOnly: {returnReadTimestamp: true}},
};
const DEFAULT_STRONG_NO_RRT_SELECTOR: v1.ITransactionSelector = {
  singleUse: {readOnly: {returnReadTimestamp: false}},
};
const EXPLICIT_STRONG_TX_SELECTOR: v1.ITransactionSelector = {
  singleUse: {readOnly: {strong: true, returnReadTimestamp: true}},
};
const EXPLICIT_STRONG_NO_RRT_SELECTOR: v1.ITransactionSelector = {
  singleUse: {readOnly: {strong: true, returnReadTimestamp: false}},
};

const exactStalenessSelectorCache = new Map<number, v1.ITransactionSelector>();

/** @private */
export interface CachedSchemaEntry {
  rowType: v1.IStructType;
  fields: v1.StructType.Field[];
  fieldNames: string[];
  defaultDecoders: FieldDecoder[];
  schemaHash?: number;
}

/**
 * Error metadata fields produced by a failed native bridge batch.
 * @private
 */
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
  const val = Object.prototype.hasOwnProperty.call(enumObj, name)
    ? enumObj[name]
    : 0;
  return typeof val === 'number' ? val : 0;
}

/**
 * Bounded FIFO cache for decoded query row schemas keyed by database + SQL.
 * @private
 */
export class SchemaCache {
  private readonly entries = new Map<string, CachedSchemaEntry>();
  private readonly maxEntries: number;

  constructor(maxEntries = DEFAULT_MAX_SCHEMA_CACHE_ENTRIES) {
    this.maxEntries = Number.isFinite(maxEntries)
      ? Math.max(0, Math.floor(maxEntries))
      : DEFAULT_MAX_SCHEMA_CACHE_ENTRIES;
  }

  get size(): number {
    return this.entries.size;
  }

  get(key: string): CachedSchemaEntry | undefined {
    return this.entries.get(key);
  }

  set(key: string, entry: CachedSchemaEntry): void {
    if (this.maxEntries <= 0) {
      return;
    }
    if (!this.entries.has(key) && this.entries.size >= this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey !== undefined) {
        this.entries.delete(oldestKey);
      }
    }
    this.entries.set(key, entry);
  }

  clear(): void {
    this.entries.clear();
  }
}

function buildExactStalenessSelector(
  exactMs: number,
  returnReadTimestamp: boolean,
): v1.ITransactionSelector {
  return {
    singleUse: {
      readOnly: {
        exactStaleness: codec.convertMsToProtoTimestamp(exactMs),
        returnReadTimestamp,
      },
    },
  };
}

/** @private */
export function encodeFastReadOnlySelector(
  options?: Record<string, unknown>,
): v1.ITransactionSelector | null {
  if (!options) {
    return DEFAULT_STRONG_TX_SELECTOR;
  }
  for (const k of Object.keys(options)) {
    if (
      k !== 'strong' &&
      k !== 'exactStaleness' &&
      k !== 'returnReadTimestamp'
    ) {
      return null;
    }
  }
  const rawRrt = options.returnReadTimestamp;
  if (rawRrt !== undefined && typeof rawRrt !== 'boolean') {
    return null;
  }
  const rrt = rawRrt ?? true;

  const exact = options.exactStaleness;
  if (exact !== undefined) {
    if (
      options.strong !== undefined ||
      typeof exact !== 'number' ||
      !Number.isFinite(exact) ||
      exact < 0 ||
      Object.is(exact, -0)
    ) {
      return null;
    }
    if (!rrt) {
      return buildExactStalenessSelector(exact, false);
    }
    let cached = exactStalenessSelectorCache.get(exact);
    if (!cached) {
      cached = buildExactStalenessSelector(exact, true);
      if (exactStalenessSelectorCache.size < EXACT_STALENESS_CACHE_LIMIT) {
        exactStalenessSelectorCache.set(exact, cached);
      }
    }
    return cached;
  }

  if (options.strong === true) {
    return rrt ? EXPLICIT_STRONG_TX_SELECTOR : EXPLICIT_STRONG_NO_RRT_SELECTOR;
  }
  return options.strong === undefined
    ? rrt
      ? DEFAULT_STRONG_TX_SELECTOR
      : DEFAULT_STRONG_NO_RRT_SELECTOR
    : null;
}

// Returns `undefined` when no explicit type is supplied, `null` when the caller
// passed a non-scalar/unsupported type descriptor (forcing fallback).
function resolveExplicitScalarType(
  explicitTypes: Record<string, unknown> | undefined,
  key: string,
): v1.IType | undefined | null {
  if (
    !explicitTypes ||
    !Object.prototype.hasOwnProperty.call(explicitTypes, key)
  ) {
    return undefined;
  }
  const explicit = explicitTypes[key];
  if (explicit === undefined) {
    return undefined;
  }
  if (typeof explicit !== 'string') {
    return null;
  }
  // Case-sensitive lookup matches `codec.createTypeObject`.
  return SCALAR_TYPE_PROTOS.get(explicit) ?? null;
}

/**
 * Fast-path encoder for scalar query parameters matching `Snapshot.encodeParams`.
 * Returns `false` for complex types or unsupported wrappers so callers fall back.
 * @private
 */
export function encodeFastScalarParams(
  query: {
    params?: Record<string, unknown>;
    types?: Record<string, unknown>;
  },
  reqObj: v1.IExecuteSqlRequest,
): boolean {
  const params = query.params;
  if (!params) {
    return !query.types || Object.keys(query.types).length === 0;
  }
  const paramKeys = Object.keys(params);
  const explicitTypes = query.types;
  if (explicitTypes) {
    for (const tk of Object.keys(explicitTypes)) {
      if (!Object.prototype.hasOwnProperty.call(params, tk)) {
        return false;
      }
    }
  }
  if (paramKeys.length === 0) {
    return true;
  }

  const fieldsMap: Record<string, protos.google.protobuf.IValue> = {};
  const paramTypesProto: Record<string, v1.IType> = {};

  for (let i = 0; i < paramKeys.length; i++) {
    const k = paramKeys[i];
    const v = params[k];
    const explicitTypeProto = resolveExplicitScalarType(explicitTypes, k);
    if (explicitTypeProto === null) {
      return false;
    }

    if (typeof v === 'string') {
      if (
        v.length === 36 &&
        !explicitTypeProto &&
        isUuid(v) &&
        process.env.SPANNER_ENABLE_UUID_AS_UNTYPED?.toLowerCase() === 'true'
      ) {
        return false;
      }
      fieldsMap[k] = {stringValue: v};
      paramTypesProto[k] = explicitTypeProto || STRING_TYPE;
    } else if (typeof v === 'boolean') {
      fieldsMap[k] = {boolValue: v};
      paramTypesProto[k] = explicitTypeProto || BOOL_TYPE;
    } else if (typeof v === 'number') {
      const isInt = Number.isInteger(v);
      if (
        !isInt &&
        explicitTypeProto &&
        explicitTypeProto !== FLOAT64_TYPE &&
        explicitTypeProto !== FLOAT32_TYPE
      ) {
        return false;
      }
      fieldsMap[k] =
        Number.isFinite(v) && !isInt
          ? {numberValue: v}
          : {stringValue: v.toString()};
      paramTypesProto[k] =
        explicitTypeProto || (isInt ? INT64_TYPE : FLOAT64_TYPE);
    } else if (v instanceof Int) {
      if (typeof v.value !== 'string') {
        return false;
      }
      fieldsMap[k] = {stringValue: v.value};
      paramTypesProto[k] = explicitTypeProto || INT64_TYPE;
    } else if (v instanceof Float || v instanceof Float32) {
      if (typeof v.value === 'number') {
        if (!Number.isFinite(v.value)) {
          return false;
        }
        fieldsMap[k] = {numberValue: v.value};
      } else if (typeof v.value === 'string') {
        fieldsMap[k] = {stringValue: v.value};
      } else {
        return false;
      }
      paramTypesProto[k] =
        explicitTypeProto ||
        (v instanceof Float32 ? FLOAT32_TYPE : FLOAT64_TYPE);
    } else if (v instanceof Numeric) {
      if (typeof v.value !== 'string') {
        return false;
      }
      fieldsMap[k] = {stringValue: v.value};
      paramTypesProto[k] = explicitTypeProto || NUMERIC_TYPE;
    } else {
      return false;
    }
  }

  reqObj.params = {fields: fieldsMap};
  reqObj.paramTypes = paramTypesProto;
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
    cloned = {...t, code: resolveProtoEnum(v1.TypeCode, t.code)};
  }
  if (typeof t.typeAnnotation === 'string') {
    cloned = {
      ...(cloned || t),
      typeAnnotation: resolveProtoEnum(v1.TypeAnnotationCode, t.typeAnnotation),
    };
  }
  if (t.arrayElementType) {
    const normElem = normalizeTypeProto(t.arrayElementType);
    if (normElem !== t.arrayElementType) {
      cloned = {...(cloned || t), arrayElementType: normElem};
    }
  }
  if (t.structType?.fields) {
    const fields = t.structType.fields;
    let normFields: v1.StructType.IField[] | null = null;
    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];
      if (f?.type) {
        const normFieldType = normalizeTypeProto(f.type);
        if (normFieldType !== f.type) {
          if (!normFields) {
            normFields = fields.slice();
          }
          normFields[i] = {...f, type: normFieldType};
        }
      }
    }
    if (normFields) {
      cloned = {
        ...(cloned || t),
        structType: {...t.structType, fields: normFields},
      };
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
  const normInclude = normalizeReplicaSelections(
    dro.includeReplicas?.replicaSelections,
  );
  const normExclude = normalizeReplicaSelections(
    dro.excludeReplicas?.replicaSelections,
  );
  if (!normInclude && !normExclude) {
    return dro;
  }
  const next: v1.IDirectedReadOptions = {...dro};
  if (normInclude && dro.includeReplicas) {
    next.includeReplicas = {
      ...dro.includeReplicas,
      replicaSelections: normInclude,
    };
  }
  if (normExclude && dro.excludeReplicas) {
    next.excludeReplicas = {
      ...dro.excludeReplicas,
      replicaSelections: normExclude,
    };
  }
  return next;
}

function normalizeParamTypes(
  paramTypes: Record<string, v1.IType> | null | undefined,
): Record<string, v1.IType> | null | undefined {
  if (!paramTypes) {
    return paramTypes;
  }
  let normMap: Record<string, v1.IType> | null = null;
  for (const k of Object.keys(paramTypes)) {
    const orig = paramTypes[k];
    const norm = normalizeTypeProto(orig);
    if (norm && norm !== orig) {
      if (!normMap) {
        normMap = {...paramTypes};
      }
      normMap[k] = norm;
    }
  }
  return normMap || paramTypes;
}

/**
 * Encodes an `ExecuteSqlRequest` into protobuf wire bytes in a single pass,
 * normalizing string enum values without mutating the caller's object graph.
 * Falls back to `ExecuteSqlRequest.fromObject` if direct encoding throws on
 * non-canonical caller values (e.g. non-string `Numeric.value`).
 * @private
 */
export function encodeExecuteSqlRequest(
  formattedRequest: v1.IExecuteSqlRequest,
  typesAlreadyNormalized = false,
): Buffer {
  let req = formattedRequest;
  if (typeof req.queryMode === 'string') {
    req = {
      ...req,
      queryMode: resolveProtoEnum(
        v1.ExecuteSqlRequest.QueryMode,
        req.queryMode,
      ),
    };
  }
  if (req.requestOptions && typeof req.requestOptions.priority === 'string') {
    req = {
      ...req,
      requestOptions: {
        ...req.requestOptions,
        priority: resolveProtoEnum(
          v1.RequestOptions.Priority,
          req.requestOptions.priority,
        ),
      },
    };
  }
  if (req.transaction) {
    const {begin, singleUse} = req.transaction;
    const normBegin = normalizeTransactionOptions(begin);
    const normSingle = normalizeTransactionOptions(singleUse);
    if (normBegin !== begin || normSingle !== singleUse) {
      const tx: v1.ITransactionSelector = {...req.transaction};
      if (normBegin !== begin) {
        tx.begin = normBegin;
      }
      if (normSingle !== singleUse) {
        tx.singleUse = normSingle;
      }
      req = {...req, transaction: tx};
    }
  }
  const normDro = normalizeDirectedReadOptions(req.directedReadOptions);
  if (normDro !== req.directedReadOptions) {
    req = {...req, directedReadOptions: normDro};
  }
  if (!typesAlreadyNormalized && req.paramTypes) {
    const normTypes = normalizeParamTypes(req.paramTypes);
    if (normTypes !== req.paramTypes) {
      req = {...req, paramTypes: normTypes};
    }
  }

  let finished: Uint8Array;
  try {
    finished = v1.ExecuteSqlRequest.encode(req).finish();
  } catch {
    const msg = v1.ExecuteSqlRequest.fromObject(formattedRequest);
    finished = v1.ExecuteSqlRequest.encode(msg).finish();
  }
  return Buffer.isBuffer(finished)
    ? finished
    : Buffer.from(finished.buffer, finished.byteOffset, finished.byteLength);
}

/** @private */
export function decodeResultSetMetadata(
  metadataBytes: Buffer,
): v1.ResultSetMetadata {
  return v1.ResultSetMetadata.toObject(
    v1.ResultSetMetadata.decode(metadataBytes),
    PROTO_TO_OBJECT_OPTS,
  ) as unknown as v1.ResultSetMetadata;
}

/** @private */
export function decodeResultSetStats(statsBytes: Buffer): v1.ResultSetStats {
  return v1.ResultSetStats.toObject(
    v1.ResultSetStats.decode(statsBytes),
    PROTO_TO_OBJECT_OPTS,
  ) as unknown as v1.ResultSetStats;
}

/** @private */
export function decodePrecommitToken(
  precommitBytes: Buffer,
): v1.IMultiplexedSessionPrecommitToken {
  return v1.MultiplexedSessionPrecommitToken.toObject(
    v1.MultiplexedSessionPrecommitToken.decode(precommitBytes),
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
 * Extracts column metadata and decoders from a decoded `ResultSetMetadata`
 * `rowType`, storing reusable default decoders in `cache` when `codec.decode`
 * is unstubbed.
 * @private
 */
export function populateAndCacheSchemaFromMetadata(
  cache: SchemaCache,
  sqlKey: string,
  rowType: v1.IStructType,
  schemaHash: number | undefined,
  rowOptions: RowOptions,
): {
  fields: v1.StructType.Field[];
  fieldNames: string[];
  decoders: FieldDecoder[];
} {
  const fields = (rowType.fields || []) as v1.StructType.Field[];
  const fieldNames = fields.map(f => f.name);
  if (codec.decode !== originalDecode) {
    return {
      fields,
      fieldNames,
      decoders: createFieldDecoders(fields, rowOptions) as FieldDecoder[],
    };
  }
  const defaultDecoders = createFieldDecoders(fields, {}) as FieldDecoder[];
  if (sqlKey && fields.length > 0) {
    cache.set(sqlKey, {
      rowType,
      fields,
      fieldNames,
      defaultDecoders,
      schemaHash,
    });
  }
  const decoders = canUseDefaultFieldDecoders(rowOptions)
    ? defaultDecoders
    : (createFieldDecoders(fields, rowOptions) as FieldDecoder[]);
  return {fields, fieldNames, decoders};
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
  if (numRows === 0) {
    return;
  }
  if (
    numRows < 0 ||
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
      const baseOffset = r * numCols;
      const row = new RowImpl(numCols);
      for (let c = 0; c < numCols; c++) {
        row[c] = {
          name: fieldNames[c],
          value: decoders[c](cells[baseOffset + c]),
        };
      }
      targetRows.push(row);
    }
    return;
  }

  const scratchRow: Value[] = new Array(numCols);
  for (let r = 0; r < numRows; r++) {
    const baseOffset = r * numCols;
    for (let c = 0; c < numCols; c++) {
      scratchRow[c] = cells[baseOffset + c];
    }
    targetRows.push(formatRow(fields, decoders, scratchRow, rowOptions));
  }
}

/**
 * Serializes outgoing headers to lowercase `key:value` lines and injects W3C
 * `traceparent` from the active OpenTelemetry span when absent.
 * @private
 */
export function buildHeadersString(
  rawHeaders?: Record<string, string>,
  cachedBase?: string,
  checkActiveSpan = true,
): string {
  let base = cachedBase ?? '';
  if (cachedBase === undefined && rawHeaders) {
    for (const rawKey of Object.keys(rawHeaders)) {
      const v = rawHeaders[rawKey];
      if (v !== undefined && v !== null) {
        const k = rawKey.replace(/[\r\n]+/g, '').toLowerCase();
        if (!k) {
          continue;
        }
        const cleanVal = String(v).replace(/[\r\n]+/g, ' ');
        base = base ? `${base}\n${k}:${cleanVal}` : `${k}:${cleanVal}`;
      }
    }
  }

  if (!checkActiveSpan || TRACEPARENT_HEADER_REGEX.test(base)) {
    return base;
  }

  try {
    const spanCtx = trace.getSpanContext(context.active());
    if (spanCtx && isSpanContextValid(spanCtx)) {
      const flags = ((spanCtx.traceFlags || 0) & 0xff)
        .toString(16)
        .padStart(2, '0');
      const tp = `traceparent:00-${spanCtx.traceId}-${spanCtx.spanId}-${flags}`;
      return base ? `${base}\n${tp}` : tp;
    }
  } catch {
    // Ignore OpenTelemetry context extraction errors
  }
  return base;
}

function addTrailersToMetadata(
  metadata: grpc.Metadata,
  trailersJson: string,
): void {
  let parsed: unknown;
  try {
    parsed = JSON.parse(trailersJson);
  } catch {
    return;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return;
  }
  for (const [k, v] of Object.entries(
    parsed as Record<string, string[] | string>,
  )) {
    const isBin = k.toLowerCase().endsWith('-bin');
    const values = Array.isArray(v) ? v : [v];
    for (const item of values) {
      if (item !== undefined && item !== null) {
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
}

/**
 * Converts a native error batch into a `grpc.ServiceError` with decoded
 * trailers, status details, retry info, and `requestID`.
 * @private
 */
export function createGrpcServiceError(
  batch: NativeErrorBatch,
  fallbackReqId?: string,
): grpc.ServiceError {
  const code = batch.errorCode || grpc.status.UNKNOWN;
  const rawCodeName = grpc.status[code];
  const codeName = typeof rawCodeName === 'string' ? rawCodeName : 'UNKNOWN';
  const details = batch.errorMessage || 'Unknown Spanner native core error';
  const metadata = new grpc.Metadata();

  if (batch.trailersJson) {
    addTrailersToMetadata(metadata, batch.trailersJson);
  }
  if (batch.statusBytes && batch.statusBytes.length > 0) {
    metadata.set('grpc-status-details-bin', batch.statusBytes);
  }
  if (batch.retryInfoBytes && batch.retryInfoBytes.length > 0) {
    metadata.set('google.rpc.retryinfo-bin', batch.retryInfoBytes);
  }

  const err = new Error(`${code} ${codeName}: ${details}`) as grpc.ServiceError;
  err.code = code;
  err.details = details;
  err.metadata = metadata;
  if (metadata.get('grpc-status-details-bin').length > 0) {
    try {
      GoogleError.parseGRPCStatusDetails(err as unknown as GoogleError);
    } catch {
      // Ignore status details parse errors
    }
  }

  const reqId = batch.requestId || fallbackReqId;
  if (reqId) {
    (err as grpc.ServiceError & {requestID?: string}).requestID = reqId;
  }
  return err;
}

/**
 * Ensures any decode error exposes `code`, `details`, and `metadata` without
 * throwing on frozen or non-writable `Error` instances.
 * @private
 */
export function normalizeNativeDecodeError(err: unknown): grpc.ServiceError {
  const e = (
    err instanceof Error ? err : new Error(String(err))
  ) as grpc.ServiceError;
  try {
    e.code ??= grpc.status.UNKNOWN;
    e.details ??= e.message;
    e.metadata ??= new grpc.Metadata();
    return e;
  } catch {
    const wrapped = new Error(e.message) as grpc.ServiceError;
    wrapped.stack = e.stack;
    wrapped.code = e.code ?? grpc.status.UNKNOWN;
    wrapped.details = e.details ?? e.message;
    wrapped.metadata = e.metadata ?? new grpc.Metadata();
    return wrapped;
  }
}

/**
 * Normalizes a caller timeout (ms) into the native bridge sentinel contract:
 * `0`/`-0`/`null`/`NaN` -> `30000`, `< 0` -> `-1`, `undefined`/`+Infinity` -> `0`,
 * positive -> `[1, 2147483000]`.
 * @private
 */
export function normalizeTimeoutMs(
  rawTimeout: number | null | undefined,
): number {
  if (rawTimeout === 0 || rawTimeout === null || Number.isNaN(rawTimeout)) {
    return DEFAULT_TIMEOUT_MS;
  }
  if (typeof rawTimeout === 'number' && rawTimeout < 0) {
    return -1;
  }
  if (typeof rawTimeout !== 'number' || !Number.isFinite(rawTimeout)) {
    return 0;
  }
  return Math.min(MAX_TIMEOUT_MS, Math.max(1, Math.floor(rawTimeout)));
}
