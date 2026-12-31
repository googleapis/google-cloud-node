/*!
 * Copyright 2018 Google LLC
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

import * as assert from 'assert';
import {describe, it} from 'mocha';
import * as crypto from 'crypto';
import {express as elb} from '../src/index';
import * as winston from 'winston';
import {REQUEST_LOG_SUFFIX} from '../src/middleware/express';

import {Logging} from '@google-cloud/logging';
import {DEFAULT_POLL_TIMEOUT_MS, pollForEntries} from './polling';

const logging = new Logging();

const TEST_TIMEOUT = DEFAULT_POLL_TIMEOUT_MS + 30 * 1000;
const TIMESTAMP_SKEW_BUFFER_MS = 5 * 60 * 1000;

function createLogName(prefix: string): string {
  return `winston-system-test-${prefix}-${crypto.randomBytes(16).toString('hex')}`;
}

function createTimestampFilter(startMs: number): string {
  return `timestamp >= "${new Date(startMs - TIMESTAMP_SKEW_BUFFER_MS).toISOString()}"`;
}

describe(__filename, () => {
  describe('global logger', () => {
    it('should properly write log entries', async function () {
      this.timeout(TEST_TIMEOUT);
      const logName = createLogName('global');
      const testStartMs = Date.now();
      const logger = winston.createLogger();
      await elb.makeMiddleware(logger, {
        logName,
        level: 'info',
      });

      const LOG_MESSAGE = `unique log message ${crypto.randomBytes(16).toString('hex')}`;
      logger.info(LOG_MESSAGE);

      const log = logging.log(logName);
      const entries = await pollForEntries(
        log,
        found => found.some(entry => entry.data?.message === LOG_MESSAGE),
        {
          query: {
            filter: createTimestampFilter(testStartMs),
          },
        },
      );
      assert.strictEqual(entries.length, 1);
      assert.strictEqual(LOG_MESSAGE, entries[0].data.message);
    });
  });

  describe('request logging middleware', () => {
    it('should write request correlated log entries', async function () {
      this.timeout(TEST_TIMEOUT);
      const logName = createLogName('request');
      const testStartMs = Date.now();
      const logger = winston.createLogger();
      const mw = await elb.makeMiddleware(logger, {
        logName,
        level: 'info',
      });

      const LOG_MESSAGE = `correlated log message ${crypto.randomBytes(16).toString('hex')}`;
      const fakeRequest = {
        headers: {
          'user-agent': 'Mocha/test-case',
        },
        statusCode: 200,
        originalUrl: 'http://google.com',
        method: 'PUSH',
      };
      const fakeResponse = {
        getHeader: (name: string) => {
          return name === 'Content-Length' ? 4104 : `header-value-for-${name}`;
        },
      };

      // Call middleware with mocks and log inside next once req.log is installed.
      await new Promise<void>((resolve, reject) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        mw(fakeRequest as any, fakeResponse as any, (err?: unknown) => {
          if (err) {
            reject(err);
            return;
          }
          try {
            // At this point fakeRequest.log should have been installed.
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (fakeRequest as any).log.info(LOG_MESSAGE);
            resolve();
          } catch (logErr) {
            reject(logErr);
          }
        });
      });

      const filter = createTimestampFilter(testStartMs);
      const appLog = logging.log(logName);
      const requestLog = logging.log(`${logName}${REQUEST_LOG_SUFFIX}`);

      const [appLogEntries, requestLogEntries] = await Promise.all([
        pollForEntries(
          appLog,
          found => found.some(entry => entry.data?.message === LOG_MESSAGE),
          {query: {filter}},
        ),
        pollForEntries(requestLog, found => found.length >= 1, {
          query: {filter},
        }),
      ]);

      assert(appLogEntries.length >= 1);
      const appLogEntry = appLogEntries.find(
        entry => entry.data?.message === LOG_MESSAGE,
      )!;
      assert(appLogEntry, 'should find correlated app log entry');
      assert.strictEqual(LOG_MESSAGE, appLogEntry.data.message);
      assert(appLogEntry.metadata.trace, 'should have a trace property');
      assert(appLogEntry.metadata.trace!.match(/projects\/.*\/traces\/.*/));
      assert(appLogEntry.metadata.spanId, 'should have a span property');
      assert(appLogEntry.metadata.spanId!.match(/^[0-9]*/));
      assert.strictEqual(appLogEntry.metadata.traceSampled, false);
      assert.strictEqual(appLogEntry.metadata.severity, 'INFO');

      assert.strictEqual(requestLogEntries.length, 1);
      const [requestLogEntry] = requestLogEntries;
      assert.strictEqual(
        requestLogEntry.metadata.trace,
        appLogEntry.metadata.trace,
      );
    });
  });
});
