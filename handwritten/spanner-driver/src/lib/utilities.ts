// Copyright 2026 Google LLC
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

import {Query, QueryCallback} from './query.js';
import {QueryConfig, QueryResult} from './types.js';

/**
 * Normalizes query arguments for `Client.query` and `Pool.query`, resolving
 * `Query` instance vs `QueryConfig` and extracting the actual callback function.
 *
 * @template R - Row result shape type (defaults to `Record<string, unknown>`).
 * @param queryText - SQL query string, `QueryConfig` object, or `Query` instance.
 * @param values - Positional query parameter array or callback function.
 * @param callback - Optional Node callback function.
 * @returns Object containing normalized `query` instance and `actualCallback`.
 */
export function normalizeQueryArgs<R = Record<string, unknown>>(
  queryText: string | QueryConfig | Query<QueryResult<R>>,
  values?: unknown[] | QueryCallback<QueryResult<R>>,
  callback?: QueryCallback<QueryResult<R>>,
): {
  query: Query<QueryResult<R>>;
  actualCallback: QueryCallback<QueryResult<R>> | undefined;
} {
  let query: Query<QueryResult<R>>;
  if (queryText instanceof Query) {
    query = queryText;
    if (Array.isArray(values)) {
      query.values = values;
    }
    if (typeof values === 'function') {
      query.callback = values;
    } else if (typeof callback === 'function') {
      query.callback = callback;
    }
  } else {
    query = new Query<QueryResult<R>>(queryText, values as unknown[], callback);
  }

  return {query, actualCallback: query.callback};
}

/**
 * Dispatches query errors to a callback function if provided, or emits an `'error'` event
 * on the `Query` instance if an error listener is attached (mutually exclusive).
 *
 * @template T - Query result return shape type.
 * @param err - Error instance to dispatch.
 * @param query - `Query` instance.
 * @param callback - Optional Node callback function.
 */
export function dispatchQueryError<T>(
  err: Error,
  query: Query<T>,
  callback?: QueryCallback<T>,
): void {
  if (callback) {
    process.nextTick(() => callback(err));
  } else {
    process.nextTick(() => {
      if (query.listenerCount('error') > 0) {
        query.emit('error', err);
      }
    });
  }
}

/**
 * Internal symbol used by `Pool` to inspect whether a `Client` carries leftover
 * borrower state (open/aborted transaction, pending queries, closed native handle,
 * or mutated session state). Not exported from the public package entrypoint.
 *
 * @internal
 */
export const IS_CLIENT_DIRTY = Symbol('spanner.isClientDirty');

/**
 * Internal symbol used by `Pool` to clear baseline session-dirty state after
 * `onConnect` initialization finishes. Not exported from the public package entrypoint.
 *
 * @internal
 */
export const RESET_SESSION_DIRTY = Symbol('spanner.resetSessionDirty');

const SESSION_STATE_KEYWORDS = new Set([
  'SET',
  'RESET',
  'DISCARD',
  'PREPARE',
  'DEALLOCATE',
  'LISTEN',
  'UNLISTEN',
]);

function isIdentStart(ch: string): boolean {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
}

function isIdentPart(ch: string): boolean {
  return isIdentStart(ch) || (ch >= '0' && ch <= '9');
}

function skipTrivia(sql: string, start: number): number {
  let i = start;
  const len = sql.length;

  while (i < len) {
    const ch = sql[i];

    // Skip whitespace
    if (
      ch === ' ' ||
      ch === '\t' ||
      ch === '\n' ||
      ch === '\r' ||
      ch === '\f'
    ) {
      i++;
      continue;
    }

    // Skip single-line comments (-- ...)
    if (ch === '-' && i + 1 < len && sql[i + 1] === '-') {
      i += 2;
      while (i < len && sql[i] !== '\n') {
        i++;
      }
      continue;
    }

    // Skip block comments (/* ... */), supporting PostgreSQL nesting
    if (ch === '/' && i + 1 < len && sql[i + 1] === '*') {
      i += 2;
      let depth = 1;
      while (i < len && depth > 0) {
        if (sql[i] === '/' && i + 1 < len && sql[i + 1] === '*') {
          depth++;
          i += 2;
        } else if (sql[i] === '*' && i + 1 < len && sql[i + 1] === '/') {
          depth--;
          i += 2;
        } else {
          i++;
        }
      }
      continue;
    }

    break;
  }

  return i;
}

function skipQuoted(
  sql: string,
  start: number,
  quote: string,
  allowBackslash: boolean,
): number {
  let i = start;
  const len = sql.length;

  while (i < len) {
    if (allowBackslash && sql[i] === '\\' && i + 1 < len) {
      i += 2;
      continue;
    }
    if (sql[i] === quote) {
      i++;
      if (i < len && sql[i] === quote) {
        i++;
        continue;
      }
      return i;
    }
    i++;
  }

  return len;
}

/**
 * Checks in O(N) time whether a SQL string contains a session-state-mutating statement
 * (top-level `SET`, `RESET`, `DISCARD`, `PREPARE`, `DEALLOCATE`, `LISTEN`, `UNLISTEN`,
 * or a `set_config(...)` call), including across multi-statement SQL separated by `;`,
 * while ignoring comments and string/identifier literals.
 *
 * Used by `Client` / `Pool` to avoid returning connections with mutated session settings
 * to other borrowers.
 *
 * @param sql - SQL statement text to inspect.
 * @returns True if the SQL may mutate session-level state.
 */
export function hasSessionStateStatement(sql: string): boolean {
  let atStatementStart = true;
  let i = 0;
  const len = sql.length;

  while (i < len) {
    i = skipTrivia(sql, i);
    if (i >= len) {
      break;
    }

    const ch = sql[i];

    // Skip PostgreSQL escape string literals (E'...' / e'...')
    if ((ch === 'E' || ch === 'e') && i + 1 < len && sql[i + 1] === "'") {
      atStatementStart = false;
      i = skipQuoted(sql, i + 2, "'", true);
      continue;
    }

    // Skip single-quoted strings ('...') and double-quoted identifiers ("...")
    if (ch === "'" || ch === '"') {
      atStatementStart = false;
      i = skipQuoted(sql, i + 1, ch, false);
      continue;
    }

    // Skip PostgreSQL dollar-quoted strings ($tag$...$tag$) without slicing on positional params ($1)
    if (ch === '$') {
      let j = i + 1;
      if (j < len && isIdentStart(sql[j])) {
        j++;
        while (j < len && isIdentPart(sql[j])) {
          j++;
        }
      }
      if (j < len && sql[j] === '$') {
        atStatementStart = false;
        const tag = sql.slice(i, j + 1);
        const closeIdx = sql.indexOf(tag, j + 1);
        i = closeIdx === -1 ? len : closeIdx + tag.length;
        continue;
      }
    }

    // Statement boundary
    if (ch === ';') {
      atStatementStart = true;
      i++;
      continue;
    }

    // Read identifier / keyword token
    if (isIdentStart(ch)) {
      const start = i;
      i++;
      while (i < len && isIdentPart(sql[i])) {
        i++;
      }
      const keyword = sql.slice(start, i).toUpperCase();
      if (atStatementStart) {
        if (SESSION_STATE_KEYWORDS.has(keyword)) {
          return true;
        }
        atStatementStart = false;
      } else if (keyword === 'SET_CONFIG') {
        const next = skipTrivia(sql, i);
        if (next < len && sql[next] === '(') {
          return true;
        }
      }
      continue;
    }

    atStatementStart = false;
    i++;
  }

  return false;
}
