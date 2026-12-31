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

import * as assert from 'assert';
import {describe, it} from 'mocha';
import {GetEntriesRequest} from '@google-cloud/logging/build/src/log';
import {
  DEFAULT_POLL_INITIAL_DELAY_MS,
  DEFAULT_POLL_MAX_INTERVAL_MS,
  DEFAULT_POLL_PAGE_SIZE,
  DEFAULT_POLL_TIMEOUT_MS,
  EntryLike,
  isDiagnosticEntry,
  isRetryableLoggingError,
  pollForEntries,
} from '../system-test/polling';

interface FakeEntry extends EntryLike {
  data?:
    | string
    | {
        message?: string;
        'logging.googleapis.com/diagnostic'?: {
          instrumentation_source: unknown[];
        };
      };
}

function createFakeClock() {
  let currentMs = 0;
  const sleeps: number[] = [];
  return {
    sleeps,
    now: () => currentMs,
    sleep: async (ms: number) => {
      sleeps.push(ms);
      currentMs += ms;
    },
  };
}

describe('system-test/polling', () => {
  describe('isDiagnosticEntry', () => {
    it('identifies Cloud Logging diagnostic entries', () => {
      assert.strictEqual(
        isDiagnosticEntry({
          data: {
            'logging.googleapis.com/diagnostic': {instrumentation_source: []},
          },
        }),
        true,
      );
    });

    it('returns false for regular object, string, and undefined payloads', () => {
      assert.strictEqual(isDiagnosticEntry({data: {message: 'hello'}}), false);
      assert.strictEqual(isDiagnosticEntry({data: 'plain text'}), false);
      assert.strictEqual(isDiagnosticEntry({data: null}), false);
      assert.strictEqual(isDiagnosticEntry({}), false);
    });
  });

  describe('isRetryableLoggingError', () => {
    it('returns true for DEADLINE_EXCEEDED, RESOURCE_EXHAUSTED, and UNAVAILABLE', () => {
      assert.strictEqual(isRetryableLoggingError({code: 4}), true);
      assert.strictEqual(isRetryableLoggingError({code: 8}), true);
      assert.strictEqual(isRetryableLoggingError({code: 14}), true);
    });

    it('returns false for permanent gRPC errors and generic errors', () => {
      assert.strictEqual(isRetryableLoggingError({code: 3}), false);
      assert.strictEqual(isRetryableLoggingError({code: 7}), false);
      assert.strictEqual(isRetryableLoggingError({code: 16}), false);
      assert.strictEqual(isRetryableLoggingError(new Error('boom')), false);
      assert.strictEqual(isRetryableLoggingError(null), false);
    });
  });

  describe('pollForEntries', () => {
    it('returns non-diagnostic entries on first matching poll and passes default query options', async () => {
      const clock = createFakeClock();
      const observedQueries: Array<GetEntriesRequest | undefined> = [];
      const expected: FakeEntry = {data: {message: 'target'}};
      const diagnostic: FakeEntry = {
        data: {
          'logging.googleapis.com/diagnostic': {instrumentation_source: []},
        },
      };

      const entries = await pollForEntries(
        {
          getEntries: async opts => {
            observedQueries.push(opts);
            return [[diagnostic, expected]];
          },
        },
        found =>
          found.some(
            entry =>
              typeof entry.data === 'object' &&
              entry.data !== null &&
              entry.data.message === 'target',
          ),
        {
          query: {filter: 'timestamp >= "2026-01-01T00:00:00.000Z"'},
          now: clock.now,
          sleep: clock.sleep,
        },
      );

      assert.deepStrictEqual(entries, [expected]);
      assert.deepStrictEqual(clock.sleeps, [DEFAULT_POLL_INITIAL_DELAY_MS]);
      assert.deepStrictEqual(observedQueries, [
        {
          autoPaginate: false,
          pageSize: DEFAULT_POLL_PAGE_SIZE,
          filter: 'timestamp >= "2026-01-01T00:00:00.000Z"',
        },
      ]);
    });

    it('uses exponential backoff capped at maxIntervalMs until entries appear', async () => {
      const clock = createFakeClock();
      let calls = 0;
      const expected: FakeEntry = {data: {message: 'ready'}};

      const entries = await pollForEntries(
        {
          getEntries: async () => {
            calls++;
            if (calls < 5) {
              return [
                [
                  {
                    data: {
                      'logging.googleapis.com/diagnostic': {
                        instrumentation_source: [],
                      },
                    },
                  },
                ],
              ];
            }
            return [[expected]];
          },
        },
        found => found.length === 1,
        {
          now: clock.now,
          sleep: clock.sleep,
        },
      );

      assert.strictEqual(calls, 5);
      assert.deepStrictEqual(entries, [expected]);
      assert.deepStrictEqual(clock.sleeps, [
        DEFAULT_POLL_INITIAL_DELAY_MS,
        4000,
        8000,
        DEFAULT_POLL_MAX_INTERVAL_MS,
        DEFAULT_POLL_MAX_INTERVAL_MS,
      ]);
    });

    it('retries transient gRPC errors until matching entries appear', async () => {
      const clock = createFakeClock();
      let calls = 0;
      const expected: FakeEntry = {data: {message: 'recovered'}};

      const entries = await pollForEntries(
        {
          getEntries: async () => {
            calls++;
            if (calls === 1) {
              throw Object.assign(new Error('quota exceeded'), {code: 8});
            }
            if (calls === 2) {
              throw Object.assign(new Error('unavailable'), {code: 14});
            }
            return [[expected]];
          },
        },
        found => found.length === 1,
        {
          now: clock.now,
          sleep: clock.sleep,
        },
      );

      assert.strictEqual(calls, 3);
      assert.deepStrictEqual(entries, [expected]);
      assert.deepStrictEqual(clock.sleeps, [2000, 4000, 8000]);
    });

    it('fails closed immediately on non-retryable errors', async () => {
      const clock = createFakeClock();
      let calls = 0;
      const permissionErr = Object.assign(new Error('permission denied'), {
        code: 7,
      });

      await assert.rejects(
        () =>
          pollForEntries(
            {
              getEntries: async () => {
                calls++;
                throw permissionErr;
              },
            },
            found => found.length === 1,
            {
              now: clock.now,
              sleep: clock.sleep,
            },
          ),
        err => err === permissionErr,
      );

      assert.strictEqual(calls, 1);
      assert.deepStrictEqual(clock.sleeps, [DEFAULT_POLL_INITIAL_DELAY_MS]);
    });

    it('throws a descriptive timeout error without oversleeping past timeoutMs', async () => {
      const clock = createFakeClock();
      let calls = 0;

      await assert.rejects(
        () =>
          pollForEntries(
            {
              getEntries: async () => {
                calls++;
                return [[]];
              },
            },
            found => found.length === 1,
            {
              now: clock.now,
              sleep: clock.sleep,
            },
          ),
        /Timed out after 120000ms \(11 attempt\(s\)\) waiting for expected Cloud Logging entries \(last observed 0 non-diagnostic entry\(ies\)\)\./,
      );

      assert.strictEqual(calls, 11);
      assert.strictEqual(
        clock.sleeps.reduce((sum, ms) => sum + ms, 0),
        DEFAULT_POLL_TIMEOUT_MS,
      );
      assert.deepStrictEqual(
        clock.sleeps,
        [
          2000, 4000, 8000, 15000, 15000, 15000, 15000, 15000, 15000, 15000,
          1000,
        ],
      );
    });

    it('includes the last transient error message when timing out after retries', async () => {
      const clock = createFakeClock();

      await assert.rejects(
        () =>
          pollForEntries(
            {
              getEntries: async () => {
                throw Object.assign(new Error('rate limited'), {code: 8});
              },
            },
            found => found.length === 1,
            {
              initialDelayMs: 0,
              maxIntervalMs: 100,
              timeoutMs: 150,
              now: clock.now,
              sleep: clock.sleep,
            },
          ),
        /Timed out after 150ms \(3 attempt\(s\)\) waiting for expected Cloud Logging entries \(last error: rate limited\)\./,
      );

      assert.deepStrictEqual(clock.sleeps, [100, 50]);
    });

    it('rejects invalid polling configurations', async () => {
      await assert.rejects(
        () =>
          pollForEntries({getEntries: async () => [[]]}, () => true, {
            timeoutMs: -1,
          }),
        RangeError,
      );
      await assert.rejects(
        () =>
          pollForEntries({getEntries: async () => [[]]}, () => true, {
            maxIntervalMs: 0,
          }),
        RangeError,
      );
      await assert.rejects(
        () =>
          pollForEntries({getEntries: async () => [[]]}, () => true, {
            backoffMultiplier: 0.5,
          }),
        RangeError,
      );
    });
  });
});
