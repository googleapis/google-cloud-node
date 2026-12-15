/*!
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

import * as proto from '../protos/firestore_v1_proto_api';
import {Firestore} from './index';
import {Serializer} from './serializer';
import {materializeWrite, PreparedWriteData} from './write-batch';

import api = proto.google.firestore.v1;

// Conservative 64-char ASCII placeholder used only when sizing writes before
// `Firestore.initializeIfNeeded()` auto-detects `projectId`.
const UNINITIALIZED_PROJECT_ID_PLACEHOLDER = 'x'.repeat(64);

// Base REST JSON envelope for BatchWriteRequest after HTTP transcoding strips
// `database` into the URL path: `{"writes":[],"labels":{}}` (25 ASCII bytes).
const REST_BATCH_WRITE_BASE_BYTES = 25;

// `protobufjs` BufferWriter accumulates `.len` without copying buffers or
// strings unless `.finish()` is invoked.
const WriteEncoder = proto.google.firestore.v1.Write as unknown as {
  encode(message: api.IWrite): {readonly len: number};
};

/**
 * Estimates the base wire-format byte overhead of an empty `BatchWriteRequest`
 * for the active transport (gRPC Protobuf vs. REST UTF-8 JSON).
 *
 * Safe to call before `Firestore.initializeIfNeeded()`.
 *
 * @private
 * @internal
 */
export function estimateBatchRequestBaseByteSize(firestore: Firestore): number {
  if (firestore._settings.preferRest) {
    return REST_BATCH_WRITE_BASE_BYTES;
  }
  const projectId =
    firestore._initializedProjectId ?? UNINITIALIZED_PROJECT_ID_PLACEHOLDER;
  const dbBytes = Buffer.byteLength(
    `projects/${projectId}/databases/${firestore.databaseId}`,
    'utf8',
  );
  // BatchWriteRequest.database is field 1 (string, 1-byte tag).
  return 1 + varintSize(dbBytes) + dbBytes;
}

/**
 * Estimates the wire-format byte contribution of a materialized `api.IWrite`
 * (including its repeated-field envelope in `BatchWriteRequest.writes`) for
 * the active transport without allocating or copying large payloads.
 *
 * @private
 * @internal
 */
export function estimateWriteByteSize(
  write: api.IWrite,
  firestore: Firestore,
): number {
  if (firestore._settings.preferRest) {
    // Include 1 byte for the JSON array comma separator.
    return jsonWriteSize(write) + 1;
  }
  const writeBytes = WriteEncoder.encode(write).len;
  // BatchWriteRequest.writes is repeated field 2 (Write, 1-byte tag).
  return 1 + varintSize(writeBytes) + writeBytes;
}

/**
 * Estimates the wire-format byte contribution of a `PreparedWriteData`, using
 * a temporary conservative placeholder project ID if `projectId` has not yet
 * been initialized.
 *
 * @private
 * @internal
 */
export function estimatePreparedWriteByteSize(
  prepared: PreparedWriteData,
  firestore: Firestore,
  serializer: Serializer = firestore._serializer ?? new Serializer(firestore),
): number {
  return firestore._withPlaceholderProjectId(
    UNINITIALIZED_PROJECT_ID_PLACEHOLDER,
    () => {
      const write = materializeWrite(prepared, serializer);
      return estimateWriteByteSize(write, firestore);
    },
  );
}

function varintSize(value: number): number {
  if (value < 0x80) return 1;
  if (value < 0x4000) return 2;
  if (value < 0x200000) return 3;
  if (value < 0x10000000) return 4;
  return 5;
}

function jsonStringContentByteLength(str: string): number {
  let bytes = 0;
  const len = str.length;
  for (let i = 0; i < len; ++i) {
    const code = str.charCodeAt(i);
    if (code < 0x80) {
      if (code === 0x22 || code === 0x5c) {
        bytes += 2;
      } else if (code >= 0x20) {
        bytes += 1;
      } else if (
        code === 0x08 ||
        code === 0x09 ||
        code === 0x0a ||
        code === 0x0c ||
        code === 0x0d
      ) {
        bytes += 2;
      } else {
        bytes += 6;
      }
    } else if (code < 0x800) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff) {
      if (i + 1 < len) {
        const next = str.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          bytes += 4;
          ++i;
          continue;
        }
      }
      // Well-formed JSON.stringify escapes lone surrogates as \udxxx (6 bytes).
      bytes += 6;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      bytes += 6;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

function jsonStringByteLength(str: string): number {
  return 2 + jsonStringContentByteLength(str);
}

function jsonTimestampLength(nanos: number): number {
  if (nanos % 1000000 === 0) return 24;
  if (nanos % 1000 === 0) return 27;
  return 30;
}

function jsonDoubleValueSize(val: number): number {
  if (Number.isFinite(val)) return 16 + String(val).length;
  if (Number.isNaN(val)) return 21; // {"doubleValue":"NaN"}
  return val > 0 ? 26 : 27; // "Infinity" / "-Infinity"
}

function jsonArrayValueContentSize(arr: api.IArrayValue): number {
  const values = arr.values;
  if (!values || values.length === 0) {
    return 2; // {}
  }
  let sum = 0;
  for (let i = 0; i < values.length; ++i) {
    sum += jsonValueSize(values[i]);
  }
  // `{"values":[]}` is 13 bytes, plus `values.length - 1` commas.
  return 13 + sum + (values.length - 1);
}

function jsonFieldsContentSize(
  fields?: {[k: string]: api.IValue} | null,
): number {
  if (!fields) return 0;
  const keys = Object.keys(fields);
  if (keys.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < keys.length; ++i) {
    const key = keys[i];
    sum += jsonStringByteLength(key) + 1 + jsonValueSize(fields[key]);
  }
  return sum + (keys.length - 1);
}

function jsonInvocationSize(inv: {
  name?: string | null;
  args?: api.IValue[] | null;
  options?: {[k: string]: api.IValue} | null;
}): number {
  // `{"options":{},"name":}` is 22 bytes.
  let total =
    22 +
    jsonFieldsContentSize(inv.options) +
    jsonStringByteLength(inv.name || '');
  if (inv.args && inv.args.length > 0) {
    let argsSum = 0;
    for (let i = 0; i < inv.args.length; ++i) {
      argsSum += jsonValueSize(inv.args[i]);
    }
    // `,"args":[]` is 10 bytes.
    total += 10 + argsSum + (inv.args.length - 1);
  }
  return total;
}

function jsonValueSize(val: api.IValue): number {
  if (val.nullValue !== undefined && val.nullValue !== null) {
    return 18; // {"nullValue":null}
  }
  if (val.booleanValue !== undefined && val.booleanValue !== null) {
    return val.booleanValue ? 21 : 22;
  }
  if (val.integerValue !== undefined && val.integerValue !== null) {
    return 19 + String(val.integerValue).length; // {"integerValue":"..."}
  }
  if (val.doubleValue !== undefined && val.doubleValue !== null) {
    return jsonDoubleValueSize(val.doubleValue);
  }
  if (val.timestampValue !== undefined && val.timestampValue !== null) {
    return 21 + jsonTimestampLength(val.timestampValue.nanos || 0);
  }
  if (val.stringValue !== undefined && val.stringValue !== null) {
    return 16 + jsonStringByteLength(val.stringValue);
  }
  if (val.bytesValue !== undefined && val.bytesValue !== null) {
    if (typeof val.bytesValue === 'string') {
      return 17 + jsonStringContentByteLength(val.bytesValue);
    }
    const len = val.bytesValue.byteLength;
    return 17 + (len === 0 ? 0 : 4 * Math.ceil(len / 3));
  }
  if (val.referenceValue !== undefined && val.referenceValue !== null) {
    return 19 + jsonStringByteLength(val.referenceValue);
  }
  if (val.geoPointValue !== undefined && val.geoPointValue !== null) {
    const lat = val.geoPointValue.latitude ?? 0;
    const lng = val.geoPointValue.longitude ?? 0;
    return 44 + String(lat).length + String(lng).length;
  }
  if (val.arrayValue !== undefined && val.arrayValue !== null) {
    return 15 + jsonArrayValueContentSize(val.arrayValue);
  }
  if (val.mapValue !== undefined && val.mapValue !== null) {
    return 26 + jsonFieldsContentSize(val.mapValue.fields);
  }
  if (
    val.fieldReferenceValue !== undefined &&
    val.fieldReferenceValue !== null
  ) {
    return 24 + jsonStringByteLength(val.fieldReferenceValue);
  }
  if (
    val.variableReferenceValue !== undefined &&
    val.variableReferenceValue !== null
  ) {
    return 27 + jsonStringByteLength(val.variableReferenceValue);
  }
  if (val.functionValue !== undefined && val.functionValue !== null) {
    return 18 + jsonInvocationSize(val.functionValue);
  }
  if (val.pipelineValue !== undefined && val.pipelineValue !== null) {
    const stages = val.pipelineValue.stages;
    if (!stages || stages.length === 0) {
      return 20; // {"pipelineValue":{}}
    }
    let stagesSum = 0;
    for (let i = 0; i < stages.length; ++i) {
      stagesSum += jsonInvocationSize(stages[i]);
    }
    // `{"pipelineValue":{"stages":[]}}` is 31 bytes.
    return 31 + stagesSum + (stages.length - 1);
  }
  return 2; // {}
}

function jsonFieldTransformSize(
  ft: api.DocumentTransform.IFieldTransform,
): number {
  const fpLen = jsonStringByteLength(ft.fieldPath || '');
  if (ft.setToServerValue !== undefined && ft.setToServerValue !== null) {
    return 48 + fpLen; // {"fieldPath":...,"setToServerValue":"REQUEST_TIME"}
  }
  if (ft.increment) {
    return 27 + fpLen + jsonValueSize(ft.increment);
  }
  if (ft.minimum) {
    return 25 + fpLen + jsonValueSize(ft.minimum);
  }
  if (ft.maximum) {
    return 25 + fpLen + jsonValueSize(ft.maximum);
  }
  if (ft.appendMissingElements) {
    return 39 + fpLen + jsonArrayValueContentSize(ft.appendMissingElements);
  }
  if (ft.removeAllFromArray) {
    return 36 + fpLen + jsonArrayValueContentSize(ft.removeAllFromArray);
  }
  return 14 + fpLen; // {"fieldPath":...}
}

function jsonWriteSize(write: api.IWrite): number {
  let total: number;
  if (write.delete !== undefined && write.delete !== null) {
    // `{"delete":}` is 11 bytes.
    total = 11 + jsonStringByteLength(write.delete);
  } else if (write.update) {
    // `{"update":{"fields":{},"name":}}` is 32 bytes.
    total =
      32 +
      jsonStringByteLength(write.update.name || '') +
      jsonFieldsContentSize(write.update.fields);
  } else {
    total = 2; // {}
  }

  if (write.updateMask !== undefined && write.updateMask !== null) {
    const paths = write.updateMask.fieldPaths;
    if (!paths || paths.length === 0) {
      total += 16; // ,"updateMask":{}
    } else {
      let pathsSum = 0;
      for (let i = 0; i < paths.length; ++i) {
        pathsSum += jsonStringByteLength(paths[i]);
      }
      // `,"updateMask":{"fieldPaths":[]}` is 31 bytes.
      total += 31 + pathsSum + (paths.length - 1);
    }
  }

  if (write.updateTransforms && write.updateTransforms.length > 0) {
    let transformsSum = 0;
    for (let i = 0; i < write.updateTransforms.length; ++i) {
      transformsSum += jsonFieldTransformSize(write.updateTransforms[i]);
    }
    // `,"updateTransforms":[]` is 22 bytes.
    total += 22 + transformsSum + (write.updateTransforms.length - 1);
  }

  if (write.currentDocument) {
    if (write.currentDocument.updateTime) {
      // `,"currentDocument":{"updateTime":""}` is 36 bytes.
      total +=
        36 + jsonTimestampLength(write.currentDocument.updateTime.nanos || 0);
    } else if (
      write.currentDocument.exists !== undefined &&
      write.currentDocument.exists !== null
    ) {
      // `,"currentDocument":` (19) + `{"exists":true}` (15) / `{"exists":false}` (16).
      total += 19 + (write.currentDocument.exists ? 15 : 16);
    }
  }

  return total;
}
