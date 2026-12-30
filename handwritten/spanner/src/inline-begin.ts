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

import {grpc} from 'google-gax';
import {PassThrough} from 'stream';
import {protos} from '@google-cloud/spanner-api';
import spannerClient = protos.google;

/**
 * Sets `error.cause` as a non-enumerable property (our TypeScript target is
 * ES2018, which does not include `ErrorOptions.cause`).
 *
 * @private
 */
export function attachErrorCause(error: Error, cause: unknown): void {
  Object.defineProperty(error, 'cause', {
    value: cause,
    enumerable: false,
    writable: true,
    configurable: true,
  });
}

/**
 * Error returned to fail follow-up calls after the first statement in a
 * read/write transaction fails without starting a transaction.
 *
 * Its status code is `ABORTED` so the transaction runner immediately retries
 * the transaction from the start using an explicit `BeginTransaction` call,
 * with no backoff delay.
 *
 * @private
 * @class
 */
export class FirstStatementFailedError
  extends Error
  implements grpc.ServiceError
{
  code: grpc.status;
  details: string;
  metadata: grpc.Metadata;

  constructor(cause?: Error) {
    const details = 'Transaction aborted because its first statement failed.';
    super(`${grpc.status.ABORTED} ABORTED: ${details}`);
    this.code = grpc.status.ABORTED;
    this.details = details;
    this.metadata = new grpc.Metadata();
    if (cause !== undefined) {
      attachErrorCause(this, cause);
    }
  }
}

/**
 * Creates a {@link FirstStatementFailedError}, optionally attaching the
 * original error as `cause`.
 *
 * @private
 */
export function createFirstStatementFailedError(
  cause?: Error,
): grpc.ServiceError {
  return new FirstStatementFailedError(cause);
}

/**
 * Returns whether `err` is a {@link FirstStatementFailedError}.
 *
 * @private
 */
export function isFirstStatementFailedError(err: unknown): boolean {
  return err instanceof FirstStatementFailedError;
}

/**
 * Creates the `FAILED_PRECONDITION` error returned on manual transactions
 * (`database.getTransaction()`) when the caller keeps using the transaction
 * after its first statement failed.
 *
 * @private
 */
export function createManualFirstStatementFailedError(
  cause?: Error,
): grpc.ServiceError {
  const details =
    'Transaction was not started because the first statement failed. ' +
    'Call transaction.begin() before executing the first statement if you ' +
    'need to continue after an initial statement error.';
  const error = new Error(
    `${grpc.status.FAILED_PRECONDITION} FAILED_PRECONDITION: ${details}`,
  ) as grpc.ServiceError;
  error.code = grpc.status.FAILED_PRECONDITION;
  error.details = details;
  error.metadata = new grpc.Metadata();
  if (cause !== undefined) {
    attachErrorCause(error, cause);
  }
  return error;
}

/**
 * Creates an `INTERNAL` error when `BeginTransaction` succeeds without
 * returning a transaction ID.
 *
 * @private
 */
export function createMissingTransactionIdError(): grpc.ServiceError {
  const details = 'Transaction ID was not returned by Spanner.';
  const error = new Error(
    `${grpc.status.INTERNAL} INTERNAL: ${details}`,
  ) as grpc.ServiceError;
  error.code = grpc.status.INTERNAL;
  error.details = details;
  error.metadata = new grpc.Metadata();
  return error;
}

/**
 * Copies an error so callers (such as `batchUpdate`, which attaches
 * `rowCounts`) can add fields without mutating the error seen by other waiting
 * calls.
 *
 * @private
 */
export function cloneError<T extends Error>(err: T): T {
  const cloned = new Error(err.message) as T;
  const prototype = Object.getPrototypeOf(err);
  if (prototype && prototype !== Error.prototype) {
    Object.setPrototypeOf(cloned, prototype);
  }
  Object.assign(cloned, err);
  if (err.name && err.name !== cloned.name) {
    cloned.name = err.name;
  }
  if ('cause' in err) {
    attachErrorCause(cloned, (err as Error & {cause?: unknown}).cause);
  }
  if (err.stack) {
    cloned.stack = err.stack;
  }
  return cloned;
}

/**
 * Returns whether a Spanner transaction response includes a non-empty ID.
 *
 * @private
 */
export function hasTransactionId(
  transaction?: spannerClient.spanner.v1.ITransaction | null,
): transaction is spannerClient.spanner.v1.ITransaction & {
  id: Uint8Array | string;
} {
  return Boolean(transaction?.id && transaction.id.length > 0);
}

/**
 * Clones an error and attaches `rowCounts` for a `batchUpdate()` callback.
 *
 * @private
 */
export function toBatchUpdateError(
  err: Error,
  rowCounts: number[],
): grpc.ServiceError & {rowCounts: number[]} {
  return Object.assign(cloneError(err), {rowCounts}) as grpc.ServiceError & {
    rowCounts: number[];
  };
}

/**
 * Returns an already-destroyed stream that ignores errors, used to silence
 * stale streams when callback-mode `runTransaction` retries.
 *
 * @private
 */
export function createSilentDestroyedStream(): PassThrough {
  const silentStream = new PassThrough({objectMode: true});
  silentStream.on('error', () => {});
  silentStream.destroy();
  return silentStream;
}
