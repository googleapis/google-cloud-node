// Copyright 2025 Google LLC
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

import {randomUUID} from 'crypto';
import {Readable, getDefaultHighWaterMark} from 'stream';
import type {Options as AsyncRetryOptions} from 'async-retry';
import {
  Gaxios,
  GaxiosError,
  GaxiosInterceptor,
  GaxiosOptions,
  GaxiosOptionsPrepared,
  GaxiosResponse,
  RetryConfig,
} from 'gaxios';
import {
  AuthClient,
  DEFAULT_UNIVERSE,
  GoogleAuth,
  GoogleAuthOptions,
} from 'google-auth-library';
import {
  assertNoDotPathSegments,
  assertUniverseDomain,
  augmentError,
  buildGoogleAuthOptions,
  DEFAULT_PROJECT_ID_TOKEN,
  encodeProjectIdPathSegment,
  isUnsetProjectId,
  normalizeUniverseDomain,
  setErrorProperty,
} from './util.js';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import {getPackageJSON} from './package-json-helper.cjs';
import {GCCL_GCS_CMD_KEY, decorateHeaders} from './nodejs-common/util.js';
import {
  EXPLICIT_IDEMPOTENCY_STRATEGY,
  IdempotencyStrategy,
  isExplicitRetryConditional,
  MAX_RETRY_DEFAULT,
  RETRYABLE_ERR_FN_DEFAULT,
  RetryOptions,
  RetryOptionsInternal,
} from './storage.js';

const REDACTED_VALUE =
  '<<REDACTED> - See `errorRedactor` option in `gaxios` for configuration>.';

interface MultipartPartLike {
  headers?: Headers | Record<string, string>;
  content: unknown;
}

interface EventEmitterStreamLike {
  closed?: boolean;
  destroyed?: boolean;
  errored?: Error | null;
  readableEnded?: boolean;
  pause?: () => unknown;
  resume?: () => unknown;
  on(event: string, listener: (...args: unknown[]) => void): unknown;
  once(event: string, listener: (...args: unknown[]) => void): unknown;
  removeListener(
    event: string,
    listener: (...args: unknown[]) => void,
  ): unknown;
}

function createPrematureCloseError(): NodeJS.ErrnoException {
  const err = new Error('Premature close') as NodeJS.ErrnoException;
  err.code = 'ERR_STREAM_PREMATURE_CLOSE';
  return err;
}

/**
 * Detaches a stream `'error'` listener without exposing an unhandled `'error'`
 * event when destruction finishes asynchronously (async `_destroy(err, cb)`,
 * where `stream.destroyed` is true and `stream.closed === false`) or on the
 * next tick (sync `stream.destroy(err)`, where `stream.errored` is already set).
 */
function detachErrorListener(
  stream: EventEmitterStreamLike,
  onError: (...args: unknown[]) => void,
  errorFired: boolean,
): void {
  if (errorFired) {
    stream.removeListener('error', onError);
    return;
  }
  if (stream.destroyed && stream.closed === false) {
    stream.removeListener('error', onError);
    const onSettled = () => {
      stream.removeListener('error', onSettled);
      stream.removeListener('close', onSettled);
    };
    stream.once('error', onSettled);
    stream.once('close', onSettled);
    return;
  }
  if (stream.errored) {
    process.nextTick(() => {
      stream.removeListener('error', onError);
    });
    return;
  }
  stream.removeListener('error', onError);
}

function isBinaryValue(value: unknown): boolean {
  if (!value || typeof value !== 'object') {
    return false;
  }
  return (
    ArrayBuffer.isView(value) ||
    value instanceof ArrayBuffer ||
    (typeof Blob !== 'undefined' && value instanceof Blob)
  );
}

function isStreamLike(value: unknown): boolean {
  if (!value || typeof value !== 'object' || isBinaryValue(value)) {
    return false;
  }
  if (value instanceof Readable) {
    return true;
  }
  if (
    typeof ReadableStream !== 'undefined' &&
    value instanceof ReadableStream
  ) {
    return true;
  }
  const obj = value as {
    pipe?: unknown;
    on?: unknown;
    once?: unknown;
    removeListener?: unknown;
    [Symbol.asyncIterator]?: unknown;
  };
  if (typeof obj[Symbol.asyncIterator] === 'function') {
    return true;
  }
  return (
    typeof obj.pipe === 'function' &&
    typeof obj.on === 'function' &&
    typeof obj.once === 'function' &&
    typeof obj.removeListener === 'function'
  );
}

function isSupportedMultipartContent(content: unknown): boolean {
  return (
    typeof content === 'string' ||
    isBinaryValue(content) ||
    isStreamLike(content)
  );
}

function isEventEmitterStream(value: unknown): value is EventEmitterStreamLike {
  if (!isStreamLike(value)) {
    return false;
  }
  const obj = value as Partial<EventEmitterStreamLike>;
  return (
    typeof obj.on === 'function' &&
    typeof obj.once === 'function' &&
    typeof obj.removeListener === 'function'
  );
}

function extractPartContentType(
  headers?: Headers | Record<string, string>,
): string {
  const defaultType = 'application/octet-stream';
  let contentType: string | null | undefined;
  if (headers) {
    if (typeof (headers as Headers).get === 'function') {
      contentType = (headers as Headers).get('content-type');
    } else if (typeof headers === 'object') {
      for (const [key, value] of Object.entries(headers)) {
        if (key.toLowerCase() === 'content-type' && value) {
          contentType = String(value);
          break;
        }
      }
    }
  }
  if (!contentType) {
    return defaultType;
  }
  if (/[\r\n]/.test(contentType)) {
    throw new TypeError(
      'Multipart part Content-Type must not contain CR or LF characters.',
    );
  }
  return contentType;
}

function normalizeChunk(chunk: unknown): Buffer {
  if (Buffer.isBuffer(chunk)) {
    return chunk;
  }
  if (typeof chunk === 'string') {
    return Buffer.from(chunk);
  }
  if (ArrayBuffer.isView(chunk)) {
    return Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength);
  }
  if (chunk instanceof ArrayBuffer) {
    return Buffer.from(chunk);
  }
  return Buffer.from(String(chunk));
}

function createMultipartStream(
  parts: MultipartPartLike[],
  boundary: string,
  earlyErrors: Map<object, Error>,
  endedStreams: Set<object>,
  onPartError?: (err: Error) => void,
): Readable {
  const partContentTypes = parts.map(part => {
    if (!isSupportedMultipartContent(part.content)) {
      throw new TypeError('Unsupported multipart part content.');
    }
    return extractPartContentType(part.headers);
  });

  let destroyed = false;
  let detachActivePart: (() => void) | undefined;

  const detach = () => {
    destroyed = true;
    const fn = detachActivePart;
    detachActivePart = undefined;
    fn?.();
  };

  const checkStreamErrors = (stream: EventEmitterStreamLike) => {
    const err = earlyErrors.get(stream) ?? stream.errored;
    if (err) {
      throw err;
    }
  };

  const checkPartState = (stream: EventEmitterStreamLike): 'ok' | 'ended' => {
    checkStreamErrors(stream);
    if (stream.readableEnded || endedStreams.has(stream)) {
      return 'ended';
    }
    if (stream.destroyed) {
      throw createPrematureCloseError();
    }
    return 'ok';
  };

  // Pull from Node.js Readable parts without destroying the upstream stream on
  // detach (so early HTTP 4xx/5xx errors propagate to duplexify instead of
  // ABORT_ERR), while synchronously removing listeners when destroyed so
  // subsequent writes are not dropped.
  async function* readReadablePart(stream: Readable): AsyncGenerator<Buffer> {
    while (!destroyed) {
      checkStreamErrors(stream);

      let chunk: unknown = stream.read();
      while (chunk !== null) {
        const buf = normalizeChunk(chunk);
        if (buf.length > 0) {
          yield buf;
        }
        if (destroyed) {
          return;
        }
        checkStreamErrors(stream);
        chunk = stream.read();
      }

      if (destroyed || checkPartState(stream) === 'ended') {
        return;
      }

      const signal = await new Promise<'readable' | 'end' | 'detached'>(
        (resolve, reject) => {
          let cleanedUp = false;
          let errorFired = false;
          const cleanup = () => {
            if (cleanedUp) {
              return;
            }
            cleanedUp = true;
            stream.removeListener('readable', onReadable);
            stream.removeListener('end', onEnd);
            stream.removeListener('close', onClose);
            detachErrorListener(stream, onError, errorFired);
            if (detachActivePart === onDetach) {
              detachActivePart = undefined;
            }
          };
          const finish = (value: 'readable' | 'end' | 'detached') => {
            cleanup();
            resolve(value);
          };
          const fail = (err: Error) => {
            cleanup();
            reject(err);
          };
          const onReadable = () => finish('readable');
          const onEnd = () => finish('end');
          const onError = (err: unknown) => {
            errorFired = true;
            fail(err instanceof Error ? err : new Error(String(err)));
          };
          const onDetach = () => finish('detached');
          const onClose = () => {
            if (stream.errored) {
              fail(stream.errored);
            } else if (stream.readableEnded || endedStreams.has(stream)) {
              finish('end');
            } else {
              fail(earlyErrors.get(stream) ?? createPrematureCloseError());
            }
          };

          detachActivePart = onDetach;
          stream.once('readable', onReadable);
          stream.once('end', onEnd);
          stream.once('error', onError);
          stream.once('close', onClose);
        },
      );

      if (signal !== 'readable') {
        return;
      }
    }
  }

  async function* readAsyncIterablePart(
    iterable: AsyncIterable<unknown>,
  ): AsyncGenerator<Buffer> {
    if (destroyed) {
      return;
    }
    const iterator = iterable[Symbol.asyncIterator]();
    const DETACHED = Symbol('detached');
    let iteratorDone = false;
    let iteratorClosed = false;
    let resolvePendingDetach: ((value: typeof DETACHED) => void) | undefined;

    const closeIterator = () => {
      if (iteratorDone || iteratorClosed) {
        return;
      }
      iteratorClosed = true;
      if (typeof iterator.return === 'function') {
        try {
          void Promise.resolve(iterator.return()).catch(() => {});
        } catch {
          // Best-effort iterator cleanup; never block stream destruction.
        }
      }
    };

    const onDetach = () => {
      if (detachActivePart === onDetach) {
        detachActivePart = undefined;
      }
      const resolve = resolvePendingDetach;
      resolvePendingDetach = undefined;
      resolve?.(DETACHED);
      closeIterator();
    };
    detachActivePart = onDetach;

    try {
      while (!destroyed) {
        const nextPromise = iterator.next();
        const result = await new Promise<
          IteratorResult<unknown> | typeof DETACHED
        >((resolve, reject) => {
          if (destroyed) {
            void Promise.resolve(nextPromise).catch(() => {});
            resolve(DETACHED);
            return;
          }
          resolvePendingDetach = resolve;
          void (async () => {
            try {
              const res = await nextPromise;
              if (resolvePendingDetach === resolve) {
                resolvePendingDetach = undefined;
              }
              resolve(res);
            } catch (err) {
              if (resolvePendingDetach === resolve) {
                resolvePendingDetach = undefined;
              }
              reject(err);
            }
          })();
        });
        if (result === DETACHED || destroyed) {
          return;
        }
        if (result.done) {
          iteratorDone = true;
          return;
        }
        const buf = normalizeChunk(result.value);
        if (buf.length > 0) {
          yield buf;
        }
      }
    } finally {
      resolvePendingDetach = undefined;
      if (detachActivePart === onDetach) {
        detachActivePart = undefined;
      }
      closeIterator();
    }
  }

  async function* readLegacyStreamPart(
    stream: EventEmitterStreamLike,
  ): AsyncGenerator<Buffer> {
    if (destroyed || checkPartState(stream) === 'ended') {
      return;
    }

    const queue: Buffer[] = [];
    let ended = false;
    let cleanedUp = false;
    let errorFired = false;
    let streamError: Error | undefined;
    let notifyWaiter: (() => void) | undefined;

    const wake = () => {
      const fn = notifyWaiter;
      notifyWaiter = undefined;
      fn?.();
    };
    const cleanup = () => {
      if (cleanedUp) {
        return;
      }
      cleanedUp = true;
      stream.removeListener('data', onData);
      stream.removeListener('end', onEnd);
      stream.removeListener('close', onClose);
      detachErrorListener(stream, onError, errorFired);
      if (detachActivePart === onDetach) {
        detachActivePart = undefined;
      }
    };
    const pauseSafely = () => {
      try {
        stream.pause?.();
      } catch {
        // Best-effort pause; never block wake, destruction, or cleanup.
      }
    };
    const onData = (chunk: unknown) => {
      const buf = normalizeChunk(chunk);
      if (buf.length > 0) {
        queue.push(buf);
        pauseSafely();
        wake();
      }
    };
    const onEnd = () => {
      ended = true;
      cleanup();
      wake();
    };
    const onError = (err: unknown) => {
      errorFired = true;
      streamError = err instanceof Error ? err : new Error(String(err));
      cleanup();
      wake();
    };
    const onClose = () => {
      if (!ended && !stream.readableEnded && !endedStreams.has(stream)) {
        streamError ??=
          stream.errored ??
          earlyErrors.get(stream) ??
          createPrematureCloseError();
      } else {
        ended = true;
      }
      cleanup();
      wake();
    };
    const onDetach = () => {
      cleanup();
      wake();
      pauseSafely();
    };

    detachActivePart = onDetach;
    stream.once('end', onEnd);
    stream.once('error', onError);
    stream.once('close', onClose);
    stream.on('data', onData);

    try {
      while (!destroyed) {
        checkStreamErrors(stream);
        if (streamError) {
          throw streamError;
        }
        while (queue.length > 0) {
          yield queue.shift()!;
          if (destroyed) {
            return;
          }
          checkStreamErrors(stream);
          if (streamError) {
            throw streamError;
          }
        }
        if (ended || checkPartState(stream) === 'ended') {
          return;
        }
        stream.resume?.();
        if (
          queue.length > 0 ||
          ended ||
          streamError ||
          earlyErrors.has(stream) ||
          Boolean(stream.errored) ||
          endedStreams.has(stream) ||
          stream.readableEnded ||
          stream.destroyed ||
          destroyed
        ) {
          continue;
        }
        await new Promise<void>(resolve => {
          notifyWaiter = resolve;
        });
      }
    } finally {
      cleanup();
    }
  }

  async function* readWebReadableStreamPart(
    stream: ReadableStream<unknown>,
  ): AsyncGenerator<Buffer> {
    if (destroyed) {
      return;
    }
    const reader = stream.getReader();
    const DETACHED = Symbol('detached');
    let readerDone = false;
    let readerClosed = false;
    let resolvePendingDetach: ((value: typeof DETACHED) => void) | undefined;

    const closeReader = () => {
      if (readerClosed) {
        return;
      }
      readerClosed = true;
      let cancelPromise: Promise<unknown> | undefined;
      if (!readerDone) {
        try {
          cancelPromise = Promise.resolve(reader.cancel()).catch(() => {});
        } catch {
          // Best-effort cancel; never block stream destruction.
        }
      }
      try {
        reader.releaseLock();
      } catch {
        void cancelPromise?.finally(() => {
          try {
            reader.releaseLock();
          } catch {
            // Ignore secondary release errors.
          }
        });
      }
    };

    const onDetach = () => {
      if (detachActivePart === onDetach) {
        detachActivePart = undefined;
      }
      const resolve = resolvePendingDetach;
      resolvePendingDetach = undefined;
      resolve?.(DETACHED);
      closeReader();
    };
    detachActivePart = onDetach;

    try {
      while (!destroyed) {
        const readPromise = reader.read();
        const result = await new Promise<
          Awaited<ReturnType<typeof reader.read>> | typeof DETACHED
        >((resolve, reject) => {
          if (destroyed) {
            void Promise.resolve(readPromise).catch(() => {});
            resolve(DETACHED);
            return;
          }
          resolvePendingDetach = resolve;
          void (async () => {
            try {
              const res = await readPromise;
              if (resolvePendingDetach === resolve) {
                resolvePendingDetach = undefined;
              }
              resolve(res);
            } catch (err) {
              if (resolvePendingDetach === resolve) {
                resolvePendingDetach = undefined;
              }
              reject(err);
            }
          })();
        });
        if (result === DETACHED || destroyed) {
          return;
        }
        if (result.done) {
          readerDone = true;
          return;
        }
        const buf = normalizeChunk(result.value);
        if (buf.length > 0) {
          yield buf;
        }
      }
    } finally {
      resolvePendingDetach = undefined;
      if (detachActivePart === onDetach) {
        detachActivePart = undefined;
      }
      closeReader();
    }
  }

  async function* generateMultipartChunks(): AsyncGenerator<Buffer> {
    for (let i = 0; i < parts.length; i++) {
      if (destroyed) {
        return;
      }
      const part = parts[i];
      yield Buffer.from(
        `--${boundary}\r\nContent-Type: ${partContentTypes[i]}\r\n\r\n`,
      );

      const content = part.content;
      if (
        typeof content === 'string' ||
        Buffer.isBuffer(content) ||
        ArrayBuffer.isView(content) ||
        content instanceof ArrayBuffer
      ) {
        const buf = normalizeChunk(content);
        if (buf.length > 0) {
          yield buf;
        }
      } else if (typeof Blob !== 'undefined' && content instanceof Blob) {
        if (content.size > 0) {
          try {
            yield* readWebReadableStreamPart(
              content.stream() as unknown as ReadableStream<unknown>,
            );
          } catch (err) {
            onPartError?.(err instanceof Error ? err : new Error(String(err)));
            throw err;
          }
        }
      } else if (isStreamLike(content)) {
        try {
          const earlyErr = earlyErrors.get(content as object);
          if (earlyErr) {
            throw earlyErr;
          }
          if (content instanceof Readable) {
            yield* readReadablePart(content);
          } else if (
            typeof ReadableStream !== 'undefined' &&
            content instanceof ReadableStream
          ) {
            yield* readWebReadableStreamPart(content);
          } else if (
            typeof (content as {[Symbol.asyncIterator]?: unknown})[
              Symbol.asyncIterator
            ] === 'function'
          ) {
            yield* readAsyncIterablePart(content as AsyncIterable<unknown>);
          } else if (isEventEmitterStream(content)) {
            yield* readLegacyStreamPart(content);
          } else {
            throw new TypeError('Unsupported multipart part content.');
          }
        } catch (err) {
          onPartError?.(err instanceof Error ? err : new Error(String(err)));
          throw err;
        }
      } else {
        throw new TypeError('Unsupported multipart part content.');
      }

      if (destroyed) {
        return;
      }
      yield Buffer.from('\r\n');
    }
    if (!destroyed) {
      yield Buffer.from(`--${boundary}--\r\n`);
    }
  }

  const multipartStream = Readable.from(generateMultipartChunks(), {
    objectMode: false,
    highWaterMark: getDefaultHighWaterMark(false),
  });
  const origDestroy = multipartStream._destroy.bind(multipartStream);
  multipartStream._destroy = (err, cb) => {
    detach();
    origDestroy(err, cb);
  };
  return multipartStream;
}

function attachEarlyMultipartListeners(multipart: unknown): {
  earlyErrors: Map<object, Error>;
  endedStreams: Set<object>;
  abortController?: AbortController;
  getFirstEarlyError: () => Error | undefined;
  cleanup: () => void;
} {
  const earlyErrors = new Map<object, Error>();
  const endedStreams = new Set<object>();
  const cleanupFns: Array<() => void> = [];
  let abortController: AbortController | undefined;
  let firstEarlyError: Error | undefined;

  if (Array.isArray(multipart)) {
    for (const part of multipart as MultipartPartLike[]) {
      const isBlob =
        typeof Blob !== 'undefined' && part.content instanceof Blob;
      if (!isStreamLike(part.content) && !isBlob) {
        continue;
      }
      abortController ??= new AbortController();
      if (!isEventEmitterStream(part.content)) {
        continue;
      }
      const stream = part.content;
      const recordPartError = (err: Error) => {
        if (!earlyErrors.has(stream)) {
          earlyErrors.set(stream, err);
        }
        firstEarlyError ??= err;
        if (!abortController!.signal.aborted) {
          abortController!.abort(err);
        }
      };

      let errorFired = false;
      const onEnd = () => {
        endedStreams.add(stream);
      };
      const onError = (err: unknown) => {
        errorFired = true;
        recordPartError(err instanceof Error ? err : new Error(String(err)));
      };
      const onClose = () => {
        if (!endedStreams.has(stream) && !stream.readableEnded) {
          recordPartError(stream.errored ?? createPrematureCloseError());
        }
      };

      if (stream.errored) {
        recordPartError(stream.errored);
        // A same-tick `stream.destroy(err)` sets `stream.errored` synchronously
        // and emits `'error'` on `nextTick`, while an async `_destroy(err, cb)`
        // keeps `stream.closed === false` until a later I/O or timer tick.
        stream.once('error', onError);
        cleanupFns.push(() => {
          detachErrorListener(stream, onError, errorFired);
        });
        continue;
      }
      if (stream.readableEnded) {
        endedStreams.add(stream);
      }
      if (
        stream.destroyed &&
        !stream.readableEnded &&
        !endedStreams.has(stream)
      ) {
        recordPartError(createPrematureCloseError());
        if (stream.closed === false) {
          stream.once('error', onError);
          cleanupFns.push(() => {
            detachErrorListener(stream, onError, errorFired);
          });
        }
        continue;
      }

      stream.once('end', onEnd);
      stream.on('error', onError);
      stream.once('close', onClose);
      cleanupFns.push(() => {
        stream.removeListener('end', onEnd);
        stream.removeListener('close', onClose);
        detachErrorListener(stream, onError, errorFired);
      });
    }
  }

  let cleanedUp = false;
  return {
    earlyErrors,
    endedStreams,
    abortController,
    getFirstEarlyError: () => firstEarlyError,
    cleanup: () => {
      if (cleanedUp) return;
      cleanedUp = true;
      for (const fn of cleanupFns) {
        fn();
      }
    },
  };
}

/**
 * O(1) error redactor mirroring gaxios's default redaction for headers, URL
 * query params, and JSON/text error responses while skipping binary views
 * (Buffer/Uint8Array) and streams so large request bodies cannot stall the
 * event loop.
 */
function redactStorageError<
  O extends GaxiosOptionsPrepared,
  R extends GaxiosResponse,
>(data: {config?: O; response?: R}): {config?: O; response?: R} {
  const isSecretHeader = (key: string) =>
    /^(authentication|authorization)$/i.test(key) || /secret/i.test(key);
  const redactHeaders = (headers?: Headers | Record<string, string>) => {
    if (!headers || typeof headers !== 'object') return;
    if (
      typeof (headers as Headers).forEach === 'function' &&
      typeof (headers as Headers).set === 'function'
    ) {
      (headers as Headers).forEach((_, key) => {
        if (isSecretHeader(key)) (headers as Headers).set(key, REDACTED_VALUE);
      });
    } else {
      const record = headers as Record<string, string>;
      for (const key of Object.keys(record)) {
        if (isSecretHeader(key)) record[key] = REDACTED_VALUE;
      }
    }
  };

  const redactField = (container: Record<string, unknown>, key: string) => {
    const val = container[key];
    if (typeof val === 'string') {
      if (/(grant_type=|assertion=|secret)/i.test(val)) {
        container[key] = REDACTED_VALUE;
      }
      return;
    }
    if (
      !val ||
      typeof val !== 'object' ||
      isBinaryValue(val) ||
      isStreamLike(val)
    ) {
      return;
    }
    if (
      val instanceof FormData ||
      val instanceof URLSearchParams ||
      (typeof (val as {forEach?: unknown}).forEach === 'function' &&
        typeof (val as {set?: unknown}).set === 'function')
    ) {
      (val as FormData | URLSearchParams).forEach((_, k) => {
        if (k === 'grant_type' || k === 'assertion' || /secret/.test(k)) {
          (val as FormData | URLSearchParams).set(k, REDACTED_VALUE);
        }
      });
    } else {
      const record = val as Record<string, unknown>;
      for (const secretKey of ['grant_type', 'assertion', 'client_secret']) {
        if (secretKey in record) record[secretKey] = REDACTED_VALUE;
      }
    }
  };

  if (data.config) {
    redactHeaders(data.config.headers);
    const cfgRecord = data.config as unknown as Record<string, unknown>;
    redactField(cfgRecord, 'data');
    redactField(cfgRecord, 'body');
    for (const param of ['token', 'client_secret']) {
      if (data.config.url?.searchParams?.has(param)) {
        data.config.url.searchParams.set(param, REDACTED_VALUE);
      }
    }
  }

  if (data.response) {
    redactStorageError({config: data.response.config});
    redactHeaders(data.response.headers);
    if ((data.response as unknown as Response).bodyUsed) {
      redactField(data.response as unknown as Record<string, unknown>, 'data');
    }
  }

  return data;
}

export interface StandardStorageQueryParams {
  alt?: 'json' | 'media';
  callback?: string;
  fields?: string;
  key?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  userProject?: string;
}

export interface StorageQueryParameters extends StandardStorageQueryParams {
  [key: string]: string | number | boolean | undefined;
}

export interface StorageRequestOptions extends GaxiosOptions {
  [GCCL_GCS_CMD_KEY]?: string;
  invocationId?: string;
  interceptors?: GaxiosInterceptor<GaxiosOptionsPrepared>[];
  autoPaginate?: boolean;
  autoPaginateVal?: boolean;
  maxRetries?: number;
  objectMode?: boolean;
  projectId?: string;
  queryParameters?: StorageQueryParameters;
  shouldReturnStream?: boolean;
  hasPrecondition?: boolean;
  explicitRetryConditional?: boolean;
}

const ENCODED_PROJECT_ID_TOKEN = encodeURIComponent(DEFAULT_PROJECT_ID_TOKEN);
const MISSING_PROJECT_ID_ERROR =
  'A projectId is required to resolve the {{projectId}} placeholder in this request.';

function hasProjectIdToken(value: unknown): boolean {
  return typeof value === 'string'
    ? value.includes(DEFAULT_PROJECT_ID_TOKEN)
    : Array.isArray(value) && value.some(hasProjectIdToken);
}

function replaceProjectIdToken(value: unknown, projectId: string): unknown {
  if (typeof value === 'string') {
    return value.includes(DEFAULT_PROJECT_ID_TOKEN)
      ? value.split(DEFAULT_PROJECT_ID_TOKEN).join(projectId)
      : value;
  }
  return Array.isArray(value)
    ? value.map(item => replaceProjectIdToken(item, projectId))
    : value;
}

function stripOrRejectParamToken(value: unknown): {
  remove: boolean;
  value?: unknown;
} {
  if (value === DEFAULT_PROJECT_ID_TOKEN) {
    return {remove: true};
  }
  if (typeof value === 'string') {
    if (value.includes(DEFAULT_PROJECT_ID_TOKEN)) {
      throw new Error(MISSING_PROJECT_ID_ERROR);
    }
    return {remove: false, value};
  }
  if (Array.isArray(value)) {
    const filtered = value.filter(item => {
      if (
        typeof item === 'string' &&
        item.includes(DEFAULT_PROJECT_ID_TOKEN) &&
        item !== DEFAULT_PROJECT_ID_TOKEN
      ) {
        throw new Error(MISSING_PROJECT_ID_ERROR);
      }
      return item !== DEFAULT_PROJECT_ID_TOKEN;
    });
    return filtered.length === 0
      ? {remove: true}
      : {remove: false, value: filtered};
  }
  return {remove: false, value};
}

interface TransportParameters extends Omit<GoogleAuthOptions, 'authClient'> {
  apiEndpoint: string;
  authClient?: GoogleAuth | AuthClient;
  baseUrl: string;
  customEndpoint?: boolean;
  email?: string;
  packageJson: PackageJson;
  projectIdRequired?: boolean;
  retryOptions: RetryOptions;
  scopes: string | string[];
  timeout?: number;
  token?: string;
  useAuthWithCustomEndpoint?: boolean;
  userAgent?: string;
  gaxiosInstance?: Gaxios;
  interceptors?: GaxiosInterceptor<GaxiosOptionsPrepared>[];
}

interface PackageJson {
  name: string;
  version: string;
}

export interface StorageTransportCallback<T> {
  (
    err: GaxiosError | null,
    data?: T | null,
    fullResponse?: GaxiosResponse,
  ): void;
}

/**
 * Builds a Gaxios `RetryConfig` from Storage `RetryOptions`.
 *
 * Converts `maxRetryDelay` and `totalTimeout` from seconds (Storage's documented
 * unit) to milliseconds (Gaxios's expected unit), and wraps `retryableErrorFn`
 * with attempt-cap, `noResponseRetries`, `totalTimeout`, and user-abort checks
 * because providing a custom `shouldRetry` replaces Gaxios's built-in checks.
 */
export function buildGaxiosRetryConfig(
  retryOptions: RetryOptions = {},
  reqMaxRetries?: number,
): RetryConfig {
  const isRetryDisabled =
    retryOptions.autoRetry === false ||
    retryOptions.idempotencyStrategy === IdempotencyStrategy.RetryNever;
  const rawMaxRetries = isRetryDisabled
    ? 0
    : (reqMaxRetries ?? retryOptions.maxRetries ?? MAX_RETRY_DEFAULT);
  const maxRetries = Math.max(0, rawMaxRetries);
  const maxRetryDelayMs =
    retryOptions.maxRetryDelay !== undefined
      ? Math.max(0, retryOptions.maxRetryDelay * 1000)
      : undefined;
  const totalTimeoutMs =
    retryOptions.totalTimeout !== undefined
      ? retryOptions.totalTimeout * 1000
      : undefined;
  const retryableErrorFn =
    retryOptions.retryableErrorFn || RETRYABLE_ERR_FN_DEFAULT;
  // Gaxios deep-clones `retryConfig` in `#prepareRequest` and mutates the copy
  // attached to `err.config.retryConfig`, so we read from `err.config.retryConfig`
  // when present and fall back to closure state (`localRetryAttempts` and
  // `retryConfig.timeOfFirstRequest`) if an error lacks it.
  let localRetryAttempts = 0;

  const retryConfig: RetryConfig = {
    retry: maxRetries,
    noResponseRetries: maxRetries,
    maxRetryDelay: maxRetryDelayMs,
    retryDelayMultiplier: retryOptions.retryDelayMultiplier,
    totalTimeout: totalTimeoutMs,
    timeOfFirstRequest: Date.now(),
    // Gaxios's getRetryConfig treats `maxRetryDelay: 0` as falsy and falls back
    // to `Number.MAX_SAFE_INTEGER`. Provide an immediate `retryBackoff` so a
    // configured 0s cap actually waits 0 ms between retries.
    ...(maxRetryDelayMs === 0 ? {retryBackoff: () => Promise.resolve()} : {}),
    shouldRetry: (err: GaxiosError): boolean => {
      if (isRetryDisabled || maxRetries <= 0) {
        return false;
      }

      const isTimeoutError =
        err?.code === 'TimeoutError' ||
        (err?.config?.signal?.reason as {name?: string} | undefined)?.name ===
          'TimeoutError';
      if (
        (err?.config?.signal?.aborted && !isTimeoutError) ||
        (err?.code === 'AbortError' && !isTimeoutError)
      ) {
        return false;
      }

      const config = err?.config?.retryConfig;
      const currentRetryAttempt = Math.max(
        config?.currentRetryAttempt ?? 0,
        localRetryAttempts,
      );
      const attemptLimit = err?.response
        ? (config?.retry ?? maxRetries)
        : (config?.noResponseRetries ?? config?.retry ?? maxRetries);
      if (currentRetryAttempt >= attemptLimit) {
        return false;
      }

      if (totalTimeoutMs !== undefined) {
        if (totalTimeoutMs <= 0) {
          return false;
        }
        const firstRequestTime =
          config?.timeOfFirstRequest ?? retryConfig.timeOfFirstRequest;
        const elapsed =
          firstRequestTime !== undefined ? Date.now() - firstRequestTime : 0;
        if (elapsed >= totalTimeoutMs) {
          return false;
        }
      }

      const willRetry = !!retryableErrorFn(err);
      if (willRetry) {
        localRetryAttempts += 1;
      }
      return willRetry;
    },
  };

  return retryConfig;
}

/**
 * Builds `async-retry` (`node-retry`) options from Storage `RetryOptions`.
 *
 * Converts `maxRetryDelay` and `totalTimeout` from seconds (Storage's
 * documented unit) to milliseconds, clamps `minTimeout <= maxTimeout` so
 * `maxRetryDelay: 0` does not throw, and sets `retries: 0` when retries are
 * disabled or `totalTimeout <= 0` (since `node-retry` treats `maxRetryTime: 0`
 * as `Infinity`).
 */
export function buildAsyncRetryOptions(
  retryOptions: RetryOptions = {},
  retriesOverride?: number,
): AsyncRetryOptions {
  const isRetryDisabled =
    retryOptions.autoRetry === false ||
    retryOptions.idempotencyStrategy === IdempotencyStrategy.RetryNever;
  const totalTimeoutMs =
    retryOptions.totalTimeout !== undefined
      ? retryOptions.totalTimeout * 1000
      : undefined;
  const isTimeoutExhausted =
    totalTimeoutMs !== undefined && totalTimeoutMs <= 0;
  const rawRetries =
    isRetryDisabled || isTimeoutExhausted
      ? 0
      : (retriesOverride ?? retryOptions.maxRetries ?? MAX_RETRY_DEFAULT);
  const retries = Math.max(0, rawRetries);
  const maxTimeoutMs =
    retryOptions.maxRetryDelay !== undefined
      ? Math.max(0, retryOptions.maxRetryDelay * 1000)
      : undefined;

  return {
    retries,
    ...(retryOptions.retryDelayMultiplier !== undefined
      ? {factor: retryOptions.retryDelayMultiplier}
      : {}),
    ...(maxTimeoutMs !== undefined
      ? {minTimeout: Math.min(1000, maxTimeoutMs), maxTimeout: maxTimeoutMs}
      : {}),
    ...(totalTimeoutMs !== undefined && totalTimeoutMs > 0
      ? {maxRetryTime: totalTimeoutMs}
      : {}),
  };
}

export class StorageTransport {
  authClient: GoogleAuth<AuthClient>;
  private providedUserAgent?: string;
  private packageJson: PackageJson;
  private retryOptions: RetryOptions;
  private baseUrl: string;
  private timeout?: number;
  private projectId?: string;
  private projectIdRequired: boolean;
  private customEndpoint: boolean;
  private useAuthWithCustomEndpoint: boolean;
  gaxiosInstance: Gaxios;
  private sharedInterceptors?: GaxiosInterceptor<GaxiosOptionsPrepared>[];
  private universeDomain: string;

  constructor(options: TransportParameters) {
    const configuredUniverse = normalizeUniverseDomain(options.universeDomain);
    this.universeDomain = configuredUniverse ?? DEFAULT_UNIVERSE;

    this.gaxiosInstance = options.gaxiosInstance || new Gaxios();
    this.sharedInterceptors = options.interceptors;
    if (options.authClient instanceof GoogleAuth) {
      this.authClient = options.authClient;
    } else {
      const authOptions = buildGoogleAuthOptions(
        {
          ...options,
          authClient: options.authClient,
        },
        configuredUniverse,
      );
      if (isUnsetProjectId(authOptions.projectId)) {
        delete authOptions.projectId;
      }
      this.authClient = new GoogleAuth(authOptions);
    }
    this.providedUserAgent = options.userAgent;
    this.packageJson = getPackageJSON();
    if (options.retryOptions) {
      if (EXPLICIT_IDEMPOTENCY_STRATEGY in options.retryOptions) {
        this.retryOptions = options.retryOptions;
      } else {
        const explicitIdempotencyStrategy =
          options.retryOptions.idempotencyStrategy !== undefined;
        if (Object.isExtensible(options.retryOptions)) {
          (options.retryOptions as RetryOptionsInternal)[
            EXPLICIT_IDEMPOTENCY_STRATEGY
          ] = explicitIdempotencyStrategy;
          this.retryOptions = options.retryOptions;
        } else {
          const retryOptions: RetryOptionsInternal = {
            ...options.retryOptions,
            [EXPLICIT_IDEMPOTENCY_STRATEGY]: explicitIdempotencyStrategy,
            retryableErrorFn:
              options.retryOptions.retryableErrorFn || RETRYABLE_ERR_FN_DEFAULT,
          };
          this.retryOptions = retryOptions;
        }
      }
    } else {
      const retryOptions: RetryOptionsInternal = {
        [EXPLICIT_IDEMPOTENCY_STRATEGY]: false,
        retryableErrorFn: RETRYABLE_ERR_FN_DEFAULT,
      };
      this.retryOptions = retryOptions;
    }
    this.baseUrl = options.baseUrl;
    this.timeout = options.timeout;
    this.projectId = isUnsetProjectId(options.projectId)
      ? undefined
      : options.projectId;
    this.projectIdRequired = options.projectIdRequired !== false;
    this.customEndpoint = Boolean(options.customEndpoint);
    this.useAuthWithCustomEndpoint = Boolean(options.useAuthWithCustomEndpoint);
  }

  /**
   * Executes an authenticated HTTP request to the Cloud Storage API.
   *
   * Error contract:
   * - Without `callback` (`makeRequest<T>(reqOpts)`): resolves
   *   `Promise<GaxiosResponse<T>>` and rejects on setup or request errors.
   * - With `callback` (`makeRequest<T>(reqOpts, callback)`): invokes
   *   `callback(err, data, resp)` once and resolves `Promise<void>` on setup,
   *   request, or metadata-decoration errors (only rejecting if `callback`
   *   itself throws).
   */
  makeRequest<T>(reqOpts: StorageRequestOptions): Promise<GaxiosResponse<T>>;
  makeRequest<T>(
    reqOpts: StorageRequestOptions,
    callback: StorageTransportCallback<T>,
  ): Promise<void>;
  makeRequest<T>(
    reqOpts: StorageRequestOptions,
    callback?: StorageTransportCallback<T>,
  ): Promise<GaxiosResponse<T> | void>;
  async makeRequest<T>(
    reqOpts: StorageRequestOptions,
    callback?: StorageTransportCallback<T>,
  ): Promise<GaxiosResponse<T> | void> {
    let resp: GaxiosResponse<T>;
    let decoratedData: T | undefined;
    try {
      resp = await this.#executeRequest<T>(reqOpts);
      if (callback) {
        decoratedData = this.#decorateMetadata(resp);
      }
    } catch (e: unknown) {
      const err = this.#decorateError(e);
      if (callback) {
        callback(
          err as GaxiosError,
          null,
          (err as {response?: GaxiosResponse} | null | undefined)?.response,
        );
        return;
      }
      throw err;
    }

    if (callback) {
      callback(null, decoratedData, resp);
      return;
    }

    return resp;
  }

  async #executeRequest<T>(
    reqOpts: StorageRequestOptions,
  ): Promise<GaxiosResponse<T>> {
    // Attach early error and premature-close listeners to any multipart stream
    // parts synchronously before awaiting auth/project resolution so stream
    // failures cannot trigger unhandled 'error' events or hang the request.
    const {
      earlyErrors,
      endedStreams,
      abortController: multipartAbortController,
      getFirstEarlyError,
      cleanup: cleanupPartListeners,
    } = attachEarlyMultipartListeners(reqOpts.multipart);
    let multipartStream: Readable | undefined;

    try {
      const isStreamBody =
        Boolean(reqOpts.multipart && Array.isArray(reqOpts.multipart)) ||
        isStreamLike(reqOpts.body) ||
        isStreamLike(reqOpts.data);
      const isBinaryBody =
        isBinaryValue(reqOpts.body) || isBinaryValue(reqOpts.data);

      // Snapshot retry configuration synchronously before any `await` so
      // concurrent mutations on `this.retryOptions` cannot race across awaits.
      // Force 0 retries for stream bodies since streams cannot be replayed.
      let retryCount = 0;
      const retryConfig = buildGaxiosRetryConfig(
        this.retryOptions,
        isStreamBody || reqOpts.retry === false ? 0 : reqOpts.maxRetries,
      );
      const baseShouldRetry = retryConfig.shouldRetry;
      if (baseShouldRetry) {
        retryConfig.shouldRetry = (err: GaxiosError): boolean => {
          const willRetry = Boolean(baseShouldRetry(err));
          if (willRetry) {
            retryCount++;
          }
          return willRetry;
        };
      }
      const explicitRetryConditional = isExplicitRetryConditional(
        this.retryOptions,
      );
      const isRetryAlways =
        this.retryOptions.idempotencyStrategy ===
        IdempotencyStrategy.RetryAlways;

      const rawUrl = reqOpts.url?.toString() || '';
      const isRawAbsolute = this.#isValidUrl(rawUrl);
      const rawNormalizedUrl =
        !isRawAbsolute && !rawUrl.startsWith('/') ? `/${rawUrl}` : rawUrl;
      assertNoDotPathSegments(rawNormalizedUrl, isRawAbsolute);

      const useAuth = !this.customEndpoint || this.useAuthWithCustomEndpoint;
      if (useAuth) {
        await assertUniverseDomain(this.authClient, this.universeDomain);
      }

      const {urlString, queryParameters} = await this.#resolveProjectId(
        reqOpts,
        rawUrl,
        useAuth,
      );
      let isAbsolute = isRawAbsolute;
      let normalizedUrl = rawNormalizedUrl;
      if (urlString !== rawUrl) {
        isAbsolute = this.#isValidUrl(urlString);
        normalizedUrl =
          !isAbsolute && !urlString.startsWith('/')
            ? `/${urlString}`
            : urlString;
        assertNoDotPathSegments(normalizedUrl, isAbsolute);
      }

      const requestOpts: StorageRequestOptions = {...reqOpts};
      let multipartBoundary: string | undefined;

      if (requestOpts.multipart && Array.isArray(requestOpts.multipart)) {
        multipartBoundary = randomUUID();
        multipartStream = createMultipartStream(
          requestOpts.multipart as MultipartPartLike[],
          multipartBoundary,
          earlyErrors,
          endedStreams,
          err => {
            if (
              multipartAbortController &&
              !multipartAbortController.signal.aborted
            ) {
              multipartAbortController.abort(err);
            }
          },
        );
        requestOpts.body = multipartStream as unknown as GaxiosOptions['body'];
        requestOpts.data = multipartStream;
        delete requestOpts.multipart;
      }

      // Header Construction
      const headers = this.#prepareHeaders(requestOpts);
      if (multipartBoundary) {
        for (const key of Object.keys(headers)) {
          const lower = key.toLowerCase();
          if (lower === 'content-type' || lower === 'content-length') {
            delete headers[key];
          }
        }
        headers['Content-Type'] =
          `multipart/related; boundary="${multipartBoundary}"`;
      }

      // Interceptor Management
      const requestGaxiosInstance = requestOpts.interceptors
        ? new Gaxios({...this.gaxiosInstance.defaults})
        : this.gaxiosInstance;

      if (requestOpts.interceptors) {
        for (const inter of this.gaxiosInstance.interceptors.request.values()) {
          if (inter && !requestGaxiosInstance.interceptors.request.has(inter)) {
            requestGaxiosInstance.interceptors.request.add(inter);
          }
        }
        for (const inter of this.gaxiosInstance.interceptors.response.values()) {
          if (
            inter &&
            !requestGaxiosInstance.interceptors.response.has(inter)
          ) {
            requestGaxiosInstance.interceptors.response.add(inter);
          }
        }
      }

      if (this.sharedInterceptors) {
        for (const inter of this.sharedInterceptors) {
          if (!requestGaxiosInstance.interceptors.request.has(inter)) {
            requestGaxiosInstance.interceptors.request.add(inter);
          }
        }
      }

      if (requestOpts.interceptors) {
        for (const inter of requestOpts.interceptors) {
          requestGaxiosInstance.interceptors.request.add(inter);
        }
      }

      // Determine the base URL for the request
      const requestUrl = isAbsolute
        ? urlString
        : new URL(normalizedUrl, this.baseUrl).toString();

      let hasEtagInBody = !!(
        (requestOpts.body as {etag?: unknown})?.etag ||
        (requestOpts.data as {etag?: unknown})?.etag
      );
      if (
        !hasEtagInBody &&
        typeof requestOpts.body === 'string' &&
        requestOpts.body.includes('"etag"')
      ) {
        try {
          const parsed = JSON.parse(requestOpts.body);
          hasEtagInBody = Boolean(parsed && parsed.etag);
        } catch {
          hasEtagInBody = false;
        }
      }

      // Compute the final hasPrecondition flag
      const hasPrecondition = !!(
        isRetryAlways ||
        requestOpts.hasPrecondition ||
        queryParameters?.ifGenerationMatch !== undefined ||
        queryParameters?.ifMetagenerationMatch !== undefined ||
        queryParameters?.ifSourceGenerationMatch !== undefined ||
        hasEtagInBody
      );

      let signal = requestOpts.signal ?? undefined;
      if (multipartAbortController) {
        signal = signal
          ? AbortSignal.any([signal, multipartAbortController.signal])
          : multipartAbortController.signal;
      }

      const errorRedactor =
        requestOpts.errorRedactor !== undefined
          ? requestOpts.errorRedactor
          : isStreamBody || isBinaryBody
            ? redactStorageError
            : undefined;

      const firstEarlyError = getFirstEarlyError();
      if (firstEarlyError) {
        throw firstEarlyError;
      }

      const isObjectDelete =
        (requestOpts.method || '').toUpperCase() === 'DELETE' &&
        /\/b\/[^/?]+\/o\/[^/?]+(?:\?|$)/.test(requestUrl);
      retryConfig.timeOfFirstRequest = Date.now();

      const hasDefinedQueryParams = Boolean(
        queryParameters &&
        Object.values(queryParameters).some(
          value =>
            value !== undefined && (!Array.isArray(value) || value.length > 0),
        ),
      );

      const baseRequestOpts = {
        retryConfig,
        ...requestOpts,
        ...(errorRedactor !== undefined ? {errorRedactor} : {}),
        ...(signal ? {signal} : {}),
        queryParameters,
        hasPrecondition, // Pass flag to Gaxios / AuthClient options
        explicitRetryConditional,
        params: hasDefinedQueryParams ? queryParameters : undefined,
        paramsSerializer: this.#paramsSerializer,
        headers,
        url: requestUrl,
        timeout: requestOpts.timeout ?? this.timeout,
        validateStatus: (status: number): boolean => {
          const isResumable = !!(
            queryParameters?.uploadType === 'resumable' ||
            urlString.includes('uploadType=resumable')
          );
          return (
            (status >= 200 && status < 300) || (isResumable && status === 308)
          );
        },
      } as unknown as GaxiosOptions;

      const createNoContentResponse = <R>(
        resp: GaxiosResponse<R> | undefined,
        config: GaxiosOptionsPrepared,
      ): GaxiosResponse<R> => {
        const responseConfig = resp?.config || config;
        const respHeaders = resp?.headers || new Headers();
        if (typeof Response === 'function') {
          try {
            const noContent = new Response(null, {
              status: 204,
              statusText: 'No Content',
              headers: respHeaders as unknown as ConstructorParameters<
                typeof Headers
              >[0],
            });
            return Object.assign(noContent, {
              config: responseConfig,
              data: '' as unknown as R,
            }) as unknown as GaxiosResponse<R>;
          } catch {
            // Fall back if a mocked response provides non-standard headers.
          }
        }
        return {
          ...(resp || {}),
          config: responseConfig,
          headers: respHeaders,
          ok: true,
          status: 204,
          statusText: 'No Content',
          data: '' as unknown as R,
        } as GaxiosResponse<R>;
      };

      const executeWithRetryDelete404 = async <R>(
        innerReqOpts: GaxiosOptions,
        outerOpts?: GaxiosOptions,
        hasOuterGaxios = false,
        urlHasParams = false,
      ): Promise<GaxiosResponse<R>> => {
        try {
          const resp = await requestGaxiosInstance.request<R>(innerReqOpts);
          const isRetry =
            retryCount > 0 ||
            (outerOpts?.retryConfig?.currentRetryAttempt ?? 0) > 0 ||
            (resp?.config?.retryConfig?.currentRetryAttempt ?? 0) > 0;
          if (isRetry && isObjectDelete && resp.status === 404) {
            return createNoContentResponse(
              resp,
              resp.config || (innerReqOpts as GaxiosOptionsPrepared),
            );
          }
          return resp;
        } catch (err) {
          const gaxiosErr = err as GaxiosError<R>;
          const isRetry =
            retryCount > 0 ||
            (outerOpts?.retryConfig?.currentRetryAttempt ?? 0) > 0 ||
            (gaxiosErr?.config?.retryConfig?.currentRetryAttempt ?? 0) > 0;
          const status = gaxiosErr?.response?.status ?? gaxiosErr?.status;
          if (isRetry && isObjectDelete && status === 404) {
            return createNoContentResponse(
              gaxiosErr.response,
              gaxiosErr.config || (innerReqOpts as GaxiosOptionsPrepared),
            );
          }
          if (
            hasOuterGaxios &&
            outerOpts &&
            err &&
            typeof err === 'object' &&
            'config' in err &&
            gaxiosErr.config
          ) {
            gaxiosErr.config.retryConfig = outerOpts.retryConfig;
            gaxiosErr.config.retry = outerOpts.retry;
            if (urlHasParams && !gaxiosErr.config.params && outerOpts.params) {
              gaxiosErr.config.params = outerOpts.params;
            }
          }
          throw err;
        }
      };

      if (!useAuth) {
        return await executeWithRetryDelete404<T>(baseRequestOpts);
      }

      return await this.authClient.request<T>({
        adapter: async <R>(
          opts: GaxiosOptions,
          defaultAdapter?: (
            config: GaxiosOptionsPrepared,
          ) => Promise<GaxiosResponse>,
        ) => {
          const urlHasParams = opts.url
            ? opts.url.toString() !== requestUrl
            : false;
          // Only suppress inner Gaxios retries when an outer Gaxios instance is
          // driving this adapter (indicated by Gaxios passing `defaultAdapter`).
          // Custom authClient wrappers that invoke `opts.adapter(opts)` directly
          // rely on `requestGaxiosInstance` to perform the retry loop.
          const hasOuterGaxios = typeof defaultAdapter === 'function';
          const innerOpts = {
            ...opts,
            adapter: undefined,
            ...(hasOuterGaxios ? {retry: false, retryConfig: undefined} : {}),
            params: urlHasParams ? undefined : opts.params,
          };
          return executeWithRetryDelete404<R>(
            innerOpts,
            opts,
            hasOuterGaxios,
            urlHasParams,
          );
        },
        ...baseRequestOpts,
      });
    } catch (e) {
      if (multipartStream && !multipartStream.destroyed) {
        multipartStream.destroy();
      }
      throw e;
    } finally {
      if (
        multipartStream &&
        !multipartStream.destroyed &&
        !multipartStream.readableEnded
      ) {
        multipartStream.destroy();
      }
      cleanupPartListeners();
    }
  }

  async #resolveProjectId(
    reqOpts: StorageRequestOptions,
    rawUrl: string,
    useAuth: boolean,
  ): Promise<{urlString: string; queryParameters?: StorageQueryParameters}> {
    const queryParameters = reqOpts.queryParameters
      ? {...reqOpts.queryParameters}
      : undefined;
    let urlString = rawUrl;

    const hasProjectParamPlaceholder = Boolean(
      queryParameters &&
      'project' in queryParameters &&
      isUnsetProjectId(queryParameters.project),
    );
    const hasUrlToken =
      urlString.includes(DEFAULT_PROJECT_ID_TOKEN) ||
      urlString.includes(ENCODED_PROJECT_ID_TOKEN);
    const hasParamToken = Boolean(
      queryParameters && Object.values(queryParameters).some(hasProjectIdToken),
    );

    const explicitReqProjectId = isUnsetProjectId(reqOpts.projectId)
      ? undefined
      : reqOpts.projectId;
    // Use ?? so falsy invalid values (e.g. 0 or false from untyped JS callers)
    // are rejected instead of silently falling back to this.projectId.
    let projectId = explicitReqProjectId ?? this.projectId;
    const usesProjectIdPlaceholder =
      hasProjectParamPlaceholder || hasUrlToken || hasParamToken;
    const needsProjectId = this.projectIdRequired || usesProjectIdPlaceholder;

    let encodedProjectId: string | undefined;
    if (projectId === undefined && useAuth && needsProjectId) {
      const detected = await this.authClient.getProjectId();
      if (!isUnsetProjectId(detected)) {
        if (usesProjectIdPlaceholder) {
          encodedProjectId = encodeProjectIdPathSegment(detected);
        }
        this.projectId = detected;
        projectId = detected;
      }
    }

    if (projectId !== undefined) {
      const encoded = usesProjectIdPlaceholder
        ? (encodedProjectId ?? encodeProjectIdPathSegment(projectId))
        : undefined;
      if (hasUrlToken) {
        urlString = urlString
          .split(DEFAULT_PROJECT_ID_TOKEN)
          .join(encoded!)
          .split(ENCODED_PROJECT_ID_TOKEN)
          .join(encoded!);
      }
      if (hasProjectParamPlaceholder && queryParameters) {
        queryParameters.project = String(projectId);
      }
      if (hasParamToken && queryParameters) {
        for (const [key, value] of Object.entries(queryParameters)) {
          if (hasProjectIdToken(value)) {
            (queryParameters as Record<string, unknown>)[key] =
              replaceProjectIdToken(value, String(projectId));
          }
        }
      }
      return {urlString, queryParameters};
    }

    if (hasProjectParamPlaceholder && queryParameters) {
      delete queryParameters.project;
    }
    if (hasParamToken && queryParameters) {
      for (const [key, value] of Object.entries(queryParameters)) {
        if (!hasProjectIdToken(value)) {
          continue;
        }
        const stripped = stripOrRejectParamToken(value);
        if (stripped.remove) {
          delete queryParameters[key];
        } else {
          (queryParameters as Record<string, unknown>)[key] = stripped.value;
        }
      }
    }
    if (hasUrlToken) {
      const isAbs = this.#isValidUrl(urlString);
      const parsed = isAbs
        ? new URL(urlString)
        : new URL(
            urlString.startsWith('/') ? urlString : `/${urlString}`,
            this.baseUrl,
          );
      const entries = [...parsed.searchParams.entries()];
      const remaining = entries.filter(
        ([, value]) => value !== DEFAULT_PROJECT_ID_TOKEN,
      );
      if (remaining.length !== entries.length) {
        parsed.search = '';
        for (const [k, v] of remaining) {
          parsed.searchParams.append(k, v);
        }
        urlString = isAbs
          ? parsed.toString()
          : `${parsed.pathname}${parsed.search}${parsed.hash}`;
      }
      if (
        urlString.includes(DEFAULT_PROJECT_ID_TOKEN) ||
        urlString.includes(ENCODED_PROJECT_ID_TOKEN)
      ) {
        throw new Error(MISSING_PROJECT_ID_ERROR);
      }
    }
    return {urlString, queryParameters};
  }

  // Helper to enrich GaxiosError objects with legacy ApiError properties and troubleshooting hints
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  #decorateError(err: any) {
    try {
      let decorated = err;
      if (decorated && typeof decorated === 'object') {
        const resolvedCode =
          decorated.response?.status || decorated.status || decorated.code;
        if (resolvedCode !== undefined && decorated.code !== resolvedCode) {
          decorated = setErrorProperty(decorated, 'code', resolvedCode);
        }
        if (decorated.response?.data?.error) {
          const apiError = decorated.response.data.error;
          let message: string | undefined;
          if (typeof apiError === 'string') {
            message = apiError;
          } else if (apiError && typeof apiError === 'object') {
            if (typeof apiError.message === 'string') {
              message = apiError.message;
            } else if (
              apiError.message &&
              typeof apiError.message === 'object'
            ) {
              if (apiError.message.error?.message) {
                message = apiError.message.error.message;
              } else if (apiError.message.message) {
                message = apiError.message.message;
              } else {
                try {
                  message = JSON.stringify(apiError.message);
                } catch {
                  // Leave err.message unchanged for non-serializable objects.
                }
              }
            }
            if (apiError.errors) {
              decorated = setErrorProperty(
                decorated,
                'errors',
                apiError.errors,
              );
            }
          }
          if (message !== undefined) {
            decorated = setErrorProperty(decorated, 'message', message, false);
          }
        }
      }
      return augmentError(decorated);
    } catch {
      // Best-effort enrichment; never suppress the original failure.
    }
    return err;
  }

  // Helper to decorate plain JSON objects with metadata for backward-compatibility callbacks
  #decorateMetadata<T>(resp: GaxiosResponse<T>): T {
    const data = resp?.data;
    const isPlainObject = (obj: unknown): boolean =>
      obj !== null &&
      typeof obj === 'object' &&
      !(obj instanceof Buffer) &&
      !(typeof (obj as {on?: unknown}).on === 'function') &&
      !Array.isArray(obj);

    if (isPlainObject(data)) {
      Object.defineProperties(data, {
        headers: {
          value: resp.headers,
          writable: true,
          configurable: true,
          enumerable: false,
        },
        status: {
          value: resp.status,
          writable: true,
          configurable: true,
          enumerable: false,
        },
      });
      return data;
    }

    const isBufferOrStream =
      data instanceof Buffer ||
      (data !== null &&
        typeof data === 'object' &&
        typeof (data as {on?: unknown}).on === 'function');

    if (isBufferOrStream) {
      return data;
    }

    return resp as unknown as T;
  }

  #prepareHeaders(reqOpts: StorageRequestOptions): Record<string, string> {
    const {headers} = decorateHeaders(reqOpts.headers, {
      idempotencyToken: reqOpts.invocationId,
      gcclGcsCmd: reqOpts[GCCL_GCS_CMD_KEY],
      packageJson: this.packageJson,
      providedUserAgent: this.providedUserAgent,
    });

    const hasContentType = Object.keys(headers).some(
      k => k.toLowerCase() === 'content-type',
    );
    if (!hasContentType && reqOpts.body && typeof reqOpts.body === 'string') {
      try {
        JSON.parse(reqOpts.body);
        headers['Content-Type'] = 'application/json';
      } catch {
        // Not a JSON string, leave Content-Type unset
      }
    }

    return headers;
  }

  #isValidUrl(url: string): boolean {
    try {
      return Boolean(new URL(url));
    } catch {
      return false;
    }
  }

  /**
   * Serializes query parameters into a string.
   * Specifically handles arrays by appending each value individually
   * to satisfy GCS "repeated key" requirements (e.g., for IAM permissions).
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  #paramsSerializer = (params: Record<string, any>): string => {
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined) continue;

      if (Array.isArray(value)) {
        value.forEach(v => searchParams.append(key, String(v)));
      } else {
        searchParams.set(key, String(value));
      }
    }
    return searchParams.toString();
  };
}
