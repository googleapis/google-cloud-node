/**
 * Copyright 2024 Google LLC
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *    http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import {GoogleError, grpc} from 'google-gax';
import {protos} from '@google-cloud/spanner-api';
import {Stream} from 'stream';

import DatabaseDialect = protos.google.spanner.admin.database.v1.DatabaseDialect;

/**
 * Checks whether the given error is a 'Database not found' error.
 * @deprecated Session pool is deprecated and will be removed in a future release.
 * @param {Error} error The error to check.
 * @return {boolean} True if the error is a 'Database not found' error, and otherwise false.
 */
export function isDatabaseNotFoundError(
  error: grpc.ServiceError | undefined,
): boolean {
  return (
    error !== undefined &&
    error.code === grpc.status.NOT_FOUND &&
    error.message.includes('Database not found')
  );
}

/**
 * Checks whether the given error is an 'Instance not found' error.
 * @deprecated Session pool is deprecated and will be removed in a future release.
 * @param {Error} error The error to check.
 * @return {boolean} True if the error is an 'Instance not found' error, and otherwise false.
 */
export function isInstanceNotFoundError(
  error: grpc.ServiceError | undefined,
): boolean {
  return (
    error !== undefined &&
    error.code === grpc.status.NOT_FOUND &&
    error.message.includes('Instance not found')
  );
}

/**
 * Checks whether the given error is a 'Could not load the default credentials' error.
 * @deprecated Session pool is deprecated and will be removed in a future release.
 * @param {Error} error The error to check.
 * @return {boolean} True if the error is a 'Could not load the default credentials' error, and otherwise false.
 */
export function isDefaultCredentialsNotSetError(
  error: grpc.ServiceError | undefined,
): boolean {
  return (
    error !== undefined &&
    error.message.includes('Could not load the default credentials')
  );
}

/**
 * Checks whether the given error is an 'Unable to detect a Project Id in the current environment' error.
 * @deprecated Session pool is deprecated and will be removed in a future release.
 * @param {Error} error The error to check.
 * @return {boolean} True if the error is an 'Unable to detect a Project Id in the current environment' error, and otherwise false.
 */
export function isProjectIdNotSetInEnvironmentError(
  error: grpc.ServiceError | undefined,
): boolean {
  return (
    error !== undefined &&
    error.message.includes(
      'Unable to detect a Project Id in the current environment',
    )
  );
}

/**
 * Checks whether the given error is a 'Create session permission' error.
 * @deprecated Session pool is deprecated and will be removed in a future release.
 * @param {Error} error The error to check.
 * @return {boolean} True if the error is a 'Create session permission' error, and otherwise false.
 */
export function isCreateSessionPermissionError(
  error: grpc.ServiceError | undefined,
): boolean {
  return (
    error !== undefined &&
    error.code === grpc.status.PERMISSION_DENIED &&
    error.message.includes('spanner.sessions.create')
  );
}

/**
 * Converts any value into an array. Acts as a replacement for `arrify`.
 * If the value is null or undefined, returns an empty array.
 * If the value is already an array, returns is unchanges.
 * Otherwise, wraps the value in a new array.
 * @param value The value to convert into an array.
 * @returns An array containing the value, or an empty array.
 */
export function toArray(value: any) {
  if (value === null || value === undefined) {
    return [];
  }

  if (Array.isArray(value)) {
    return value;
  }

  if (typeof value === 'string') {
    return [value];
  }

  if (typeof value[Symbol.iterator] === 'function') {
    return [...value];
  }

  return [value];
}

/**
 * Checks if a value is defined.
 * @param {*} value The value to check.
 * @returns {Boolean} `true` if the value is NOT `undefined`, otherwise `false`.
 */
export function isDefined(value: any): boolean {
  return typeof value !== 'undefined';
}

/**
 * Checks if a value is null.
 * @param {*} value The value to check.
 * @returns {Boolean} `true` if the value is null, otherwise `false`.
 */
export function isNull(value: any): boolean {
  return value === null;
}

/**
 * Checks if a value is undefined.
 * @param {*} value The value to check.
 * @returns {Boolean} `true` if the value is `undefined`, otherwise `false`.
 */
export function isUndefined(value: any): boolean {
  return typeof value === 'undefined';
}

/**
 * Checks if a value is empty.
 * @param {*} value The value to check.
 * @returns {Boolean} `true` if the value is empty, otherwise `false`.
 */
export function isEmpty(value: any): boolean {
  const type = Object.prototype.toString.call(value);
  if (
    type === '[object Array]' ||
    type === '[object Arguments]' ||
    type === '[object String]'
  ) {
    return value.length === 0;
  }
  if (type === '[object Object]') {
    for (const key in value) {
      if (Object.prototype.hasOwnProperty.call(value, key)) {
        return false;
      }
    }
    return true;
  }
  return !value;
}

/**
 * Checks if a value is a plain javascript object.
 * @param {*} value The value to check.
 * @returns {Boolean} `true` if the value is an object, otherwise `false`.
 */
export function isObject(value: any): boolean {
  return Object.prototype.toString.call(value) === '[object Object]';
}

/**
 * Checks if a value is a string.
 * @param {*} value The value to check.
 * @returns {Boolean} `true` if the value is string, otherwise `false`.
 */
export function isString(value: any): boolean {
  return Object.prototype.toString.call(value) === '[object String]';
}

/**
 * Checks if a value is an array.
 * @param {*} value The value to check.
 * @returns {Boolean} `true` if the value is an array, otherwise `false`.
 */
export function isArray(value: any): boolean {
  return Array.isArray(value);
}

/**
 * Checks if a value is a Date object.
 * @param {*} value The value to check.
 * @returns {Boolean} `true` if the value is a `Date` object, otherwise `false`.
 */
export function isDate(value: any): boolean {
  return Object.prototype.toString.call(value) === '[object Date]';
}

/**
 * Checks if a value is a boolean.
 * @param {*} value The value to check.
 * @returns {Boolean} `true` if the value is boolean, otherwise `false`.
 */
export function isBoolean(value: any): boolean {
  return Object.prototype.toString.call(value) === '[object Boolean]';
}

/**
 * Checks if a value is a number.
 * @param {*} value The value to check.
 * @returns {Boolean} `true` if the value is a number, otherwise `false`.
 */
export function isNumber(value: any): boolean {
  return Object.prototype.toString.call(value) === '[object Number]';
}

/**
 * Checks if a value is an integer.
 * @param {*} value The value to check.
 * @returns {Boolean} `true` if the value is an integer, otherwise `false`.
 */
export function isInteger(value: any): boolean {
  return Number.isInteger(value);
}

/**
 * Checks if a value is `NaN`.
 * @param {*} value The value to check.
 * @returns {Boolean} `true` if the value is `NaN`, otherwise `false`.
 */
export function isActualNaN(value: any): boolean {
  return value !== value;
}

/**
 * Checks if a value is a non-integer (decimal) number.
 * @param {*} value The value to check.
 * @returns {Boolean} `true` if the value is a decimal number, otherwise `false`.
 */
export function isDecimal(value: any): boolean {
  // A number is a decimal if it's a number but not an integer.
  return (
    isNumber(value) &&
    !isInfinite(value) &&
    !isActualNaN(value) &&
    value % 1 !== 0
  );
}

/**
 * Checks if a value is `Infinity` or `-Infinity`.
 * @param {*} value The value to check.
 * @returns {Boolean} `true` if the value is infinite, otherwise `false`.
 */
export function isInfinite(value: any): boolean {
  return value === Infinity || value === -Infinity;
}

/**
 * Checks if a value is an `Error` object.
 * @param {*} value The value to check.
 * @returns {Boolean} `true` if the value is an `Error` object, otherwise `false`.
 */
export function isError(value: unknown): value is Error {
  return (
    value instanceof Error ||
    Object.prototype.toString.call(value) === '[object Error]'
  );
}

const UUID_REGEX =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/i;

/**
 * Checks if a value is a UUID.
 * @param {*} value The value to check.
 * @returns {Boolean} `true` if the value is a UUID, otherwise `false`.
 */
export function isUuid(value: unknown): boolean {
  return (
    typeof value === 'string' && value.length === 36 && UUID_REGEX.test(value)
  );
}

const PROJECT_ID_TOKEN = '{{projectId}}';
const PROJECT_ID_TOKEN_REGEX = /{{projectId}}/g;

// Whitelisted request properties that contain, or lead to, resource name strings with project ID placeholders.
const KEYS_TO_SCAN = new Set([
  'database',
  'session',
  'name',
  'parent',
  'instance',
  'resource',
  'backup',
  'instanceConfig',
  'baseConfig',
  'kmsKeyName',
  // Intermediate object keys that must be traversed to reach the above leaves
  'config',
  'encryptionConfig',
]);

/**
 * Populate the `{{projectId}}` placeholder.
 *
 * @throws {Error} If a projectId is required, but one is not provided.
 *
 * @param {*} - Any input value that may contain a placeholder. Arrays and objects will be looped.
 * @param {string} projectId - A projectId. If not provided
 * @return {*} - The original argument with all placeholders populated.
 */
export function replaceProjectIdToken(value: any, projectId: string): any {
  if (typeof value === 'string') {
    if (value.includes(PROJECT_ID_TOKEN)) {
      if (!projectId || projectId === PROJECT_ID_TOKEN) {
        throw new MissingProjectIdError();
      }
      return value.replace(PROJECT_ID_TOKEN_REGEX, projectId);
    }
    return value;
  }

  if (value === null || typeof value !== 'object') {
    return value;
  }

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const original = value[i];
      const processed = replaceProjectIdToken(original, projectId);
      if (processed !== original) {
        value[i] = processed;
      }
    }
    return value;
  }

  if (value instanceof Buffer || value instanceof Stream || isDate(value)) {
    return value;
  }

  for (const key in value) {
    if (Object.prototype.hasOwnProperty.call(value, key)) {
      if (!KEYS_TO_SCAN.has(key)) {
        continue;
      }
      const original = value[key];
      const processed = replaceProjectIdToken(original, projectId);
      if (processed !== original) {
        value[key] = processed;
      }
    }
  }

  return value;
}

/**
 * Checks whether an input value contains the `{{projectId}}` placeholder.
 *
 * @param {*} value - The value to inspect.
 * @return {boolean} - `true` if any placeholder is found, otherwise `false`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function hasProjectIdToken(value: any): boolean {
  if (typeof value === 'string') {
    return value.includes(PROJECT_ID_TOKEN);
  }

  if (
    value === null ||
    typeof value !== 'object' ||
    value instanceof Buffer ||
    value instanceof Stream ||
    isDate(value)
  ) {
    return false;
  }

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      if (hasProjectIdToken(value[i])) {
        return true;
      }
    }
    return false;
  }

  for (const key in value) {
    if (Object.prototype.hasOwnProperty.call(value, key)) {
      if (!KEYS_TO_SCAN.has(key)) {
        continue;
      }
      if (hasProjectIdToken(value[key])) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Replaces the {{projectId}} placeholder in `name` when `projectId` has
 * already been resolved.
 */
export function resolveProjectIdIfKnown(
  name: string,
  projectId?: string,
): string {
  // replaceProjectIdToken throws MissingProjectIdError if projectId is still
  // the unresolved placeholder token.
  if (
    projectId &&
    projectId !== PROJECT_ID_TOKEN &&
    name.includes(PROJECT_ID_TOKEN)
  ) {
    return replaceProjectIdToken(name, projectId);
  }
  return name;
}

/**
 * Custom error type for missing project ID errors.
 */
class MissingProjectIdError extends Error {
  constructor() {
    super(
      `Sorry, we cannot connect to Cloud Services without a project
    ID. You may specify one with an environment variable named
    "GOOGLE_CLOUD_PROJECT".`.replace(/ +/g, ' '),
    );
  }
}

function hasControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

const POSTGRESQL_DIALECT_NAME = 'POSTGRESQL';

export type DatabaseDialectInput =
  DatabaseDialect | keyof typeof DatabaseDialect | null | undefined;

function createInvalidArgumentError(message: string): GoogleError {
  const err = new GoogleError(message);
  err.code = grpc.status.INVALID_ARGUMENT;
  return err;
}

/**
 * Checks whether the given database dialect represents PostgreSQL.
 */
export function isPostgresDialect(dialect?: DatabaseDialectInput): boolean {
  return (
    dialect === DatabaseDialect.POSTGRESQL ||
    dialect === POSTGRESQL_DIALECT_NAME
  );
}

function quoteDdlIdentifier(identifier: string, isPostgres: boolean): string {
  if (
    typeof identifier !== 'string' ||
    !identifier ||
    hasControlCharacter(identifier)
  ) {
    throw createInvalidArgumentError(
      `Invalid identifier: ${JSON.stringify(identifier)}`,
    );
  }
  if (isPostgres) {
    return `"${identifier.replace(/"/g, '""')}"`;
  }
  // Cloud Spanner's DDL parser does not treat backslashes as escapes inside
  // backtick-quoted identifiers, while GoogleSQL does. Rejecting both
  // backticks and backslashes ensures backtick-quoted identifiers are
  // well-formed across parsers without enforcing server-side naming rules.
  if (identifier.includes('`') || identifier.includes('\\')) {
    throw createInvalidArgumentError(
      `Invalid GoogleSQL identifier: ${JSON.stringify(identifier)}`,
    );
  }
  return '`' + identifier + '`';
}

/**
 * Parses and validates a table name (`table` or `schema.table`).
 */
export function parseTableName(name: string): {
  schema: string | null;
  table: string;
} {
  if (typeof name !== 'string' || !name || hasControlCharacter(name)) {
    throw createInvalidArgumentError(
      `Invalid table name: ${JSON.stringify(name)}`,
    );
  }
  const parts = name.split('.');
  if (parts.length > 2 || parts.some(part => !part)) {
    throw createInvalidArgumentError(
      `Invalid table name: ${JSON.stringify(name)}`,
    );
  }
  return parts.length === 2
    ? {schema: parts[0], table: parts[1]}
    : {schema: null, table: parts[0]};
}

/**
 * Builds a safely quoted `DROP TABLE` DDL statement for the given dialect.
 */
export function buildDropTableStatement(
  schema: string | null,
  table: string,
  dialect?: DatabaseDialectInput,
): string {
  const isPostgres = isPostgresDialect(dialect);
  const quotedTable = quoteDdlIdentifier(table, isPostgres);
  if (schema !== null && (isPostgres || schema !== '')) {
    const quotedSchema = quoteDdlIdentifier(schema, isPostgres);
    return `DROP TABLE ${quotedSchema}.${quotedTable}`;
  }
  return `DROP TABLE ${quotedTable}`;
}

function extractDatabaseId(name: string, parent?: string): string {
  if (typeof name !== 'string' || !name || hasControlCharacter(name)) {
    throw createInvalidArgumentError(
      `Invalid database name: ${JSON.stringify(name)}`,
    );
  }
  if (!name.includes('/')) {
    return name;
  }

  const segments = name.split('/');
  if (segments.some(segment => !segment)) {
    throw createInvalidArgumentError(
      `Invalid database name: ${JSON.stringify(name)}`,
    );
  }

  const prefix = segments.slice(0, -1).join('/');
  const databaseId = segments[segments.length - 1];

  const isFullPath =
    segments.length === 6 &&
    segments[0] === 'projects' &&
    segments[2] === 'instances' &&
    segments[4] === 'databases';
  const isLegacyShortPath =
    segments.length === 4 &&
    segments[0] === 'projects' &&
    segments[2] === 'databases';

  if (parent) {
    if (prefix === `${parent}/databases`) {
      return databaseId;
    }
    const parentSegments = parent.split('/');
    const parentIsFullInstance =
      parentSegments.length === 4 &&
      parentSegments[0] === 'projects' &&
      parentSegments[2] === 'instances';
    if (parentIsFullInstance) {
      const parentProject = parentSegments[1];
      const parentInstance = parentSegments[3];
      const projectMatches =
        segments[1] === parentProject || parentProject === PROJECT_ID_TOKEN;
      if (isFullPath && projectMatches && segments[3] === parentInstance) {
        return databaseId;
      }
      if (isLegacyShortPath && projectMatches) {
        return databaseId;
      }
    }
    throw createInvalidArgumentError(
      `Invalid database name: ${JSON.stringify(name)}`,
    );
  }

  if (isFullPath || isLegacyShortPath) {
    return databaseId;
  }
  throw createInvalidArgumentError(
    `Invalid database name: ${JSON.stringify(name)}`,
  );
}

/**
 * Validates the database resource path (if present) and builds a safely
 * quoted `CREATE DATABASE` DDL statement for the given dialect.
 */
export function buildCreateDatabaseStatement(
  name: string,
  dialect?: DatabaseDialectInput,
  parent?: string,
): string {
  const databaseId = extractDatabaseId(name, parent);
  return `CREATE DATABASE ${quoteDdlIdentifier(
    databaseId,
    isPostgresDialect(dialect),
  )}`;
}
