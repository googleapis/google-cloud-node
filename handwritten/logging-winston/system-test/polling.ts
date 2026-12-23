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

import {Entry} from '@google-cloud/logging';
import {GetEntriesRequest} from '@google-cloud/logging/build/src/log';

export const DEFAULT_POLL_INITIAL_DELAY_MS = 2 * 1000;
export const DEFAULT_POLL_MAX_INTERVAL_MS = 15 * 1000;
export const DEFAULT_POLL_TIMEOUT_MS = 120 * 1000;
export const DEFAULT_POLL_BACKOFF_MULTIPLIER = 2;
export const DEFAULT_POLL_PAGE_SIZE = 10;

// Cloud Logging gRPC status codes that may transiently occur during
// read-after-write polling under shared CI load.
const RETRYABLE_GRPC_CODES = new Set([
  4, // DEADLINE_EXCEEDED
  8, // RESOURCE_EXHAUSTED
  14, // UNAVAILABLE
]);

export interface EntryLike {
  data?: unknown;
}

export interface LogEntryReader<TEntry extends EntryLike = Entry> {
  getEntries(options?: GetEntriesRequest): Promise<[TEntry[], ...unknown[]]>;
}

export interface PollEntriesOptions {
  query?: GetEntriesRequest;
  initialDelayMs?: number;
  maxIntervalMs?: number;
  timeoutMs?: number;
  backoffMultiplier?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function isDiagnosticEntry(entry: EntryLike): boolean {
  return (
    typeof entry.data === 'object' &&
    entry.data !== null &&
    'logging.googleapis.com/diagnostic' in entry.data
  );
}

export function isRetryableLoggingError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null || !('code' in err)) {
    return false;
  }
  const code = (err as {code?: unknown}).code;
  return typeof code === 'number' && RETRYABLE_GRPC_CODES.has(code);
}

/**
 * Polls a Cloud Logging log with bounded exponential backoff until non-diagnostic
 * entries satisfy `predicate`, or throws a descriptive timeout error when the
 * deadline expires.
 */
export async function pollForEntries<TEntry extends EntryLike = Entry>(
  log: LogEntryReader<TEntry>,
  predicate: (entries: TEntry[]) => boolean,
  options: PollEntriesOptions = {},
): Promise<TEntry[]> {
  const initialDelayMs =
    options.initialDelayMs ?? DEFAULT_POLL_INITIAL_DELAY_MS;
  const maxIntervalMs = options.maxIntervalMs ?? DEFAULT_POLL_MAX_INTERVAL_MS;
  const timeoutMs = options.timeoutMs ?? DEFAULT_POLL_TIMEOUT_MS;
  const backoffMultiplier =
    options.backoffMultiplier ?? DEFAULT_POLL_BACKOFF_MULTIPLIER;
  const sleep = options.sleep ?? defaultSleep;
  const now = options.now ?? Date.now;
  const query: GetEntriesRequest = {
    autoPaginate: false,
    pageSize: DEFAULT_POLL_PAGE_SIZE,
    ...options.query,
  };

  if (
    timeoutMs < 0 ||
    initialDelayMs < 0 ||
    maxIntervalMs <= 0 ||
    backoffMultiplier < 1
  ) {
    throw new RangeError(
      `Invalid polling configuration: timeoutMs=${timeoutMs}, initialDelayMs=${initialDelayMs}, maxIntervalMs=${maxIntervalMs}, backoffMultiplier=${backoffMultiplier}`,
    );
  }

  const startMs = now();
  const deadlineMs = startMs + timeoutMs;
  let attempts = 0;
  let lastEntries: TEntry[] = [];
  let lastError: unknown;

  if (initialDelayMs > 0) {
    const initialWaitMs = Math.min(
      initialDelayMs,
      Math.max(0, deadlineMs - now()),
    );
    if (initialWaitMs > 0) {
      await sleep(initialWaitMs);
    }
  }

  let retryDelayMs =
    initialDelayMs > 0
      ? Math.min(initialDelayMs * backoffMultiplier, maxIntervalMs)
      : Math.min(DEFAULT_POLL_INITIAL_DELAY_MS, maxIntervalMs);

  let remainingMs = deadlineMs - now();
  do {
    attempts++;
    try {
      const [rawEntries] = await log.getEntries(query);
      lastEntries = rawEntries.filter(entry => !isDiagnosticEntry(entry));
      lastError = undefined;
      if (predicate(lastEntries)) {
        return lastEntries;
      }
    } catch (err) {
      if (!isRetryableLoggingError(err)) {
        throw err;
      }
      lastError = err;
    }

    remainingMs = deadlineMs - now();
    if (remainingMs <= 0) {
      break;
    }

    const sleepMs = Math.min(retryDelayMs, remainingMs);
    if (sleepMs > 0) {
      await sleep(sleepMs);
    }
    retryDelayMs = Math.min(retryDelayMs * backoffMultiplier, maxIntervalMs);
  } while (remainingMs > 0);

  const elapsedMs = now() - startMs;
  const detail = lastError
    ? `last error: ${lastError instanceof Error ? lastError.message : String(lastError)}`
    : `last observed ${lastEntries.length} non-diagnostic entry(ies)`;
  throw new Error(
    `Timed out after ${elapsedMs}ms (${attempts} attempt(s)) waiting for expected Cloud Logging entries (${detail}).`,
  );
}
