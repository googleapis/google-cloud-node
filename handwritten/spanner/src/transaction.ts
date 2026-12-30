/*!
 * Copyright 2016 Google Inc. All Rights Reserved.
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

import {DateStruct, PreciseDate} from '@google-cloud/precise-date';
import {promisifyAll} from '@google-cloud/promisify';
import {isEmpty, toArray} from './helper';
import Long = require('long');
import {EventEmitter} from 'events';
import {grpc, CallOptions, ServiceError, Status, GoogleError} from 'google-gax';
import {common as p} from 'protobufjs';
import {finished, Readable, PassThrough, Stream} from 'stream';

import {codec, Json, JSONOptions, Type, Value} from './codec';
import {
  PartialResultStream,
  partialResultStream,
  ResumeToken,
  Row,
  RowOptions,
  decodeRowsDirect,
  isNonRetryableRequestStream,
  markNonRetryableRequestStream,
} from './partial-result-stream';
import {Session} from './session';
import {Key} from './table';
import {
  Span,
  ObservabilityOptions,
  startTrace,
  setSpanError,
  setSpanErrorAndException,
  traceConfig,
  getQueryTraceConfig,
} from './instrument';
import {NormalCallback, addLeaderAwareRoutingHeader} from './common';
import {protos} from '@google-cloud/spanner-api';
import spannerClient = protos.google;
import google = protos.google;
import IsolationLevel = google.spanner.v1.TransactionOptions.IsolationLevel;
import IAny = google.protobuf.IAny;
import IQueryOptions = google.spanner.v1.ExecuteSqlRequest.IQueryOptions;
import IRequestOptions = google.spanner.v1.IRequestOptions;
import IResultSetStats = google.spanner.v1.IResultSetStats;
import ResultSetStats = google.spanner.v1.ResultSetStats;
import IResultSetMetadata = google.spanner.v1.IResultSetMetadata;
import ResultSetMetadata = google.spanner.v1.ResultSetMetadata;
import {Database, Spanner} from '.';
import ReadLockMode = google.spanner.v1.TransactionOptions.ReadWrite.ReadLockMode;
import {
  DeadlineError,
  RunTransactionOptions,
  isRetryableInternalError,
  isRetryableTransactionError,
} from './transaction-runner';
import {
  cloneError,
  createFirstStatementFailedError,
  createManualFirstStatementFailedError,
  createMissingTransactionIdError,
  createSilentDestroyedStream,
  hasTransactionId,
  toBatchUpdateError,
} from './inline-begin';
import {
  injectRequestIDIntoHeaders,
  nextNthRequest,
  X_GOOG_SPANNER_REQUEST_ID_HEADER,
  X_GOOG_SPANNER_REQUEST_ID_SPAN_ATTR,
} from './request_id_header';
import {RETRY_INFO_BIN} from './protos';

export type Rows = Array<Row | Json>;
type ResultStats = ResultSetStats | IResultSetStats;
type ResultMetadata = ResultSetMetadata | IResultSetMetadata;
const RETRY_INFO_TYPE = 'type.googleapis.com/google.rpc.retryinfo';
const NOOP_RELEASE_INLINE_BEGIN = (): boolean => false;
const PRECONDITION_OK = {kind: 'ok'} as const;

let nextAffinityId = 0;

/**
 * Injects a key-value pair into the gaxOpts.otherArgs.options object
 * without mutating the original.
 */
function injectGaxOpt(existingOpts: any, key: string, value: any): any {
  return Object.assign({}, existingOpts, {
    otherArgs: Object.assign({}, existingOpts?.otherArgs, {
      options: Object.assign({}, existingOpts?.otherArgs?.options, {
        [key]: value,
      }),
    }),
  });
}

function normalizeError(err: Error): ServiceError {
  const errorWithCode = err as Partial<ServiceError>;
  if (errorWithCode.code === undefined) {
    Object.assign(errorWithCode, {
      code: grpc.status.UNKNOWN,
      details: err.message,
      metadata: new grpc.Metadata(),
    });
  }
  return errorWithCode as ServiceError;
}

export interface TimestampBounds {
  strong?: boolean;
  minReadTimestamp?: PreciseDate | spannerClient.protobuf.ITimestamp;
  maxStaleness?: number | spannerClient.protobuf.IDuration;
  readTimestamp?: PreciseDate | spannerClient.protobuf.ITimestamp;
  exactStaleness?: number | spannerClient.protobuf.IDuration;
  returnReadTimestamp?: boolean;
}

export interface BatchWriteOptions {
  requestOptions?: Pick<IRequestOptions, 'priority' | 'transactionTag'>;
  gaxOptions?: CallOptions;
  excludeTxnFromChangeStreams?: boolean;
}

export interface QueueSendOptions {
  payload?: Value;
  deliverTime?: Date | spannerClient.protobuf.ITimestamp;
}

export interface QueueAckOptions {
  ignoreNotFound?: boolean;
}

export interface RequestOptions {
  json?: boolean;
  jsonOptions?: JSONOptions;
  gaxOptions?: CallOptions;
  maxResumeRetries?: number;
  /**
   * An object where column names as keys and custom objects as corresponding
   * values for deserialization. This is only needed for proto columns
   * where deserialization logic is on user-specific code. When provided,
   * the custom object enables deserialization of backend-received column data.
   * If not provided, data remains serialized as buffer for Proto Messages and
   * integer for Proto Enums.
   *
   * @example
   * To obtain Proto Messages and Proto Enums as JSON objects, you must supply
   * additional metadata. This metadata should include the protobufjs-cli
   * generated proto message function and enum object. It encompasses the essential
   * logic for proper data deserialization.
   *
   * Eg: To read data from Proto Columns in json format using DQL, you should pass
   * columnsMetadata where key is the name of the column and value is the protobufjs-cli
   * generated proto message function and enum object.
   *
   *     const query = {
   *       sql: `SELECT SingerId,
   *                    FirstName,
   *                    LastName,
   *                    SingerInfo,
   *                    SingerGenre,
   *                    SingerInfoArray,
   *                    SingerGenreArray
   *             FROM Singers
   *             WHERE SingerId = 6`,
   *       columnsMetadata: {
   *         SingerInfo: music.SingerInfo,
   *         SingerInfoArray: music.SingerInfo,
   *         SingerGenre: music.Genre,
   *         SingerGenreArray: music.Genre,
   *       },
   *     };
   */
  columnsMetadata?: object;
}

export interface CommitOptions {
  requestOptions?: Pick<IRequestOptions, 'priority'>;
  returnCommitStats?: boolean;
  maxCommitDelay?: spannerClient.protobuf.IDuration;
  gaxOptions?: CallOptions;
}

export interface Statement {
  sql: string;
  params?: {[param: string]: Value};
  types?: Type | {[param: string]: Value};
  // This property is used internally as a mapping for types. Do not set it manually
  paramTypes?: {[k: string]: google.spanner.v1.Type} | null;
}

export interface ExecuteSqlRequest extends Statement, RequestOptions {
  resumeToken?: ResumeToken;
  queryMode?: spannerClient.spanner.v1.ExecuteSqlRequest.QueryMode;
  partitionToken?: Uint8Array | string;
  seqno?: number;
  queryOptions?: IQueryOptions;
  requestOptions?: Omit<IRequestOptions, 'transactionTag'>;
  dataBoostEnabled?: boolean | null;
  directedReadOptions?: google.spanner.v1.IDirectedReadOptions;
}

export interface KeyRange {
  startClosed?: Value[];
  startOpen?: Value[];
  endClosed?: Value[];
  endOpen?: Value[];
}

export interface ReadRequest extends RequestOptions {
  table?: string;
  index?: string;
  columns?: string[] | null;
  keys?: string[] | string[][];
  ranges?: KeyRange[];
  keySet?: spannerClient.spanner.v1.IKeySet | null;
  limit?: number | Long | string | null;
  resumeToken?: Uint8Array | null;
  partitionToken?: Uint8Array | null;
  requestOptions?: Omit<IRequestOptions, 'transactionTag'>;
  dataBoostEnabled?: boolean | null;
  directedReadOptions?: google.spanner.v1.IDirectedReadOptions;
}

export interface BatchUpdateError extends grpc.ServiceError {
  rowCounts: number[];
}

export type CommitRequest = spannerClient.spanner.v1.ICommitRequest;

export type BatchUpdateResponse = [
  number[],
  spannerClient.spanner.v1.ExecuteBatchDmlResponse,
];
export type BeginResponse = [spannerClient.spanner.v1.ITransaction];

export type BeginTransactionCallback =
  NormalCallback<spannerClient.spanner.v1.ITransaction>;
export type CommitResponse = [spannerClient.spanner.v1.ICommitResponse];

export type ReadResponse = [Rows];
export type RunResponse = [
  Rows,
  spannerClient.spanner.v1.ResultSetStats,
  spannerClient.spanner.v1.ResultSetMetadata,
];
export type RunUpdateResponse = [number];

export interface BatchUpdateOptions {
  requestOptions?: Omit<IRequestOptions, 'transactionTag'>;
  gaxOptions?: CallOptions;
}
export interface BatchUpdateCallback {
  (
    err: null | BatchUpdateError,
    rowCounts: number[],
    response?: spannerClient.spanner.v1.ExecuteBatchDmlResponse,
  ): void;
}

export type ReadCallback = NormalCallback<Rows>;

export interface RunCallback {
  (
    err: null | grpc.ServiceError,
    rows: Rows,
    stats: spannerClient.spanner.v1.ResultSetStats,
    metadata?: spannerClient.spanner.v1.ResultSetMetadata,
  ): void;
}

export interface RunUpdateCallback {
  (err: null | grpc.ServiceError, rowCount: number): void;
}

export type CommitCallback =
  NormalCallback<spannerClient.spanner.v1.ICommitResponse>;

type PrecommitTokenProvider =
  | spannerClient.spanner.v1.ITransaction
  | spannerClient.spanner.v1.IPartialResultSet
  | spannerClient.spanner.v1.IExecuteBatchDmlResponse
  | spannerClient.spanner.v1.ICommitResponse;

/**
 * @typedef {object} TimestampBounds
 * @property {boolean} [strong=true] Read at a timestamp where all previously
 *     committed transactions are visible.
 * @property {external:PreciseDate|google.protobuf.Timestamp} [minReadTimestamp]
 *     Executes all reads at a `timestamp >= minReadTimestamp`.
 * @property {number|google.protobuf.Timestamp} [maxStaleness] Read data at a
 *     `timestamp >= NOW - maxStaleness` (milliseconds).
 * @property {external:PreciseDate|google.protobuf.Timestamp} [readTimestamp]
 *     Executes all reads at the given timestamp.
 * @property {number|google.protobuf.Timestamp} [exactStaleness] Executes all
 *     reads at a timestamp that is `exactStaleness` (milliseconds) old.
 * @property {boolean} [returnReadTimestamp=true] When true,
 *     {@link Snapshot#readTimestamp} will be populated after
 *     {@link Snapshot#begin} is called.
 */
/**
 * This transaction type provides guaranteed consistency across several reads,
 * but does not allow writes. Snapshot read-only transactions can be configured
 * to read at timestamps in the past.
 *
 * When finished with the Snapshot, call {@link Snapshot#end} to
 * release the underlying {@link Session}. Failure to do so can result in a
 * Session leak.
 *
 * **This object is created and returned from {@link Database#getSnapshot}.**
 *
 * @class
 * @hideconstructor
 *
 * @see [Timestamp Bounds API Documentation](https://cloud.google.com/spanner/docs/timestamp-bounds)
 *
 * @example
 * ```
 * const {Spanner} = require('@google-cloud/spanner');
 * const spanner = new Spanner();
 *
 * const instance = spanner.instance('my-instance');
 * const database = instance.database('my-database');
 *
 * const timestampBounds = {
 *   strong: true
 * };
 *
 * database.getSnapshot(timestampBounds, (err, transaction) => {
 *   if (err) {
 *     // Error handling omitted.
 *   }
 *
 *   // It should be called when the snapshot finishes.
 *   transaction.end();
 * });
 * ```
 */
export class Snapshot extends EventEmitter {
  protected _options!: spannerClient.spanner.v1.ITransactionOptions;
  protected _seqno = 1;
  protected _waitingRequests: Array<(err?: Error) => void>;
  protected _inlineBeginStarted: boolean;
  protected _firstStatementFailed = false;
  protected _firstStatementError: Error | null = null;
  protected _inlineBeginAbortedError: ServiceError | null = null;
  protected _useInRunner = false;
  protected _abortInterceptor?: (err: grpc.ServiceError) => void;
  protected _latestPreCommitToken:
    | spannerClient.spanner.v1.IMultiplexedSessionPrecommitToken
    | undefined
    | null;
  id?: Uint8Array | string;
  protected _affinityKey?: string;
  protected _bindGaxOpts?: CallOptions;
  protected _unbindGaxOpts?: CallOptions;
  multiplexedSessionPreviousTransactionId?: Uint8Array | string;
  ended: boolean;
  metadata?: spannerClient.spanner.v1.ITransaction;
  readTimestamp?: PreciseDate;
  readTimestampProto?: spannerClient.protobuf.ITimestamp;
  request: (config: {}, callback: Function) => void;
  requestStream: (config: {}) => Readable;
  session: Session;
  queryOptions?: IQueryOptions;
  commonHeaders_: {[k: string]: string};
  requestOptions?: Pick<IRequestOptions, 'transactionTag'>;
  _observabilityOptions?: ObservabilityOptions;
  _traceConfig: traceConfig;
  protected _dbName?: string;
  protected _mutationKey: spannerClient.spanner.v1.Mutation | null;

  /**
   * The transaction ID.
   *
   * @name Snapshot#id
   * @type {?(string|Buffer)}
   */
  /**
   * Whether or not the transaction has ended. If true, make no further
   * requests, and discard the transaction.
   *
   * @name Snapshot#ended
   * @type {boolean}
   */
  /**
   * The raw transaction response object. It is populated after
   * {@link Snapshot#begin} is called.
   *
   * @name Snapshot#metadata
   * @type {?TransactionResponse}
   */
  /**
   * **Snapshot only**
   * The timestamp at which all reads are performed.
   *
   * @name Snapshot#readTimestamp
   * @type {?external:PreciseDate}
   */
  /**
   * **Snapshot only**
   * The protobuf version of {@link Snapshot#readTimestamp}. This is useful if
   * you require microsecond precision.
   *
   * @name Snapshot#readTimestampProto
   * @type {?google.protobuf.Timestamp}
   */
  /**
   * @constructor
   *
   * @param {Session} session The parent Session object.
   * @param {TimestampBounds} [options] Snapshot timestamp bounds.
   * @param {QueryOptions} [queryOptions] Default query options to use when none
   *        are specified for a query.
   */
  constructor(
    session: Session,
    options?: TimestampBounds,
    queryOptions?: IQueryOptions,
  ) {
    super();

    this.ended = false;
    this.session = session;
    this.queryOptions = Object.assign({}, queryOptions);
    // If the session is multiplexed, generate a unique affinity key for this
    // specific transaction/snapshot. This allows requests using the same shared
    // multiplexed session to be distributed across different gRPC channels.
    if (session.metadata && session.metadata.multiplexed) {
      this._affinityKey = `mux-affinity-${process.pid}-${nextAffinityId++}`;
      // Pre-construct and cache the bind gax options to avoid creating
      // a new object on every request, which improves performance.
      this._bindGaxOpts = {
        otherArgs: {
          options: {
            affinityKey: this._affinityKey,
          },
        },
      };
      // Pre-construct and cache the unbind gax options. This explicitly signals
      // the channel factory to release the affinity mapping when the transaction ends.
      this._unbindGaxOpts = {
        otherArgs: {
          options: {
            affinityKey: this._affinityKey,
            unbind: true,
          },
        },
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      this.request = (config: any, callback?: Function) =>
        session.request(this._applyAffinityGaxOpts(config), callback);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      this.requestStream = (config: any) =>
        session.requestStream(this._applyAffinityGaxOpts(config));
    } else {
      this.request = session.request.bind(session);
      this.requestStream = session.requestStream.bind(session);
    }

    const readOnly = Snapshot.encodeTimestampBounds(options || {});
    this._options = {readOnly};
    this._dbName = (this.session.parent as Database).formattedName_;
    this._waitingRequests = [];
    this._inlineBeginStarted = false;
    this._observabilityOptions = session._observabilityOptions;
    this.commonHeaders_ = {...session.commonHeaders_};
    this._traceConfig = {
      opts: this._observabilityOptions,
      dbName: this._dbName,
    };
    this._latestPreCommitToken = null;
    this._mutationKey = null;
  }

  /**
   * Binds the multiplexed session affinity key to the gax options of an
   * outgoing request, so that all requests of this transaction are routed to
   * the same gRPC channel.
   *
   * `config` is always a request descriptor that was freshly constructed by the
   * caller for this one RPC (and {@link Spanner#prepareGapicRequest_} already
   * modifies `config.headers` in place), so the affinity key is assigned
   * directly instead of allocating a copy of the descriptor per request.
   *
   * @private
   *
   * @param {object} config The request configuration.
   * @returns {object} The same request configuration.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private _applyAffinityGaxOpts(config: any): any {
    if (!config) {
      return config;
    }
    if (!config.gaxOpts || Object.keys(config.gaxOpts).length === 0) {
      config.gaxOpts = this._bindGaxOpts;
    } else {
      config.gaxOpts = injectGaxOpt(
        config.gaxOpts,
        'affinityKey',
        this._affinityKey,
      );
    }
    return config;
  }

  protected _updatePrecommitToken(resp: PrecommitTokenProvider): void {
    if (
      this._latestPreCommitToken === null ||
      this._latestPreCommitToken === undefined ||
      (resp.precommitToken &&
        this._latestPreCommitToken!.seqNum! < resp.precommitToken!.seqNum!)
    ) {
      this._latestPreCommitToken = resp.precommitToken;
    }
  }

  /**
   * Selects a single representative mutation from a list to be used as the
   * transaction's `mutationKey`.
   *
   * This key is required by Spanner and is sent in the `BeginTransactionRequest`
   * for read-write transactions that only contain mutations. The selection follows
   * a two-tiered heuristic to choose the most significant mutation.
   *
   * The selection heuristic is as follows:
   *
   * 1. Priority of Operation Type: High-priority mutations (`delete`, `update`,
   * `replace`, `insertOrUpdate`) are always chosen over low-priority
   * (`insert`) mutations.
   *
   * 2. Selection Strategy:
   * - If any high-priority mutations exist, one is chosen randomly from
   * that group, ignoring the number of rows.
   * - If only `insert` mutations exist, the one(s) with the largest number
   * of rows are identified, and one is chosen randomly from that subset.
   *
   * @protected
   * @param mutations The list of mutations from which to select the key.
   */
  protected _setMutationKey(mutations: spannerClient.spanner.v1.Mutation[]) {
    // return if the list is empty
    if (mutations.length === 0) {
      return;
    }

    // maintain a set of high priority keys
    const HIGH_PRIORITY_KEYS = new Set([
      'delete',
      'update',
      'replace',
      'insertOrUpdate',
    ]);

    // maintain a variable for low priority key
    const LOW_PRIORITY_KEY = 'insert';

    // Partition mutations into high and low priority groups.
    const [highPriority, lowPriority] = mutations.reduce(
      (acc, mutation) => {
        const key = Object.keys(mutation)[0] as keyof typeof mutation;
        if (HIGH_PRIORITY_KEYS.has(key)) {
          acc[0].push(mutation);
        } else if (key === LOW_PRIORITY_KEY) {
          acc[1].push(mutation);
        }
        // return accumulated mutations list
        return acc;
      },
      [[], []] as [
        spannerClient.spanner.v1.Mutation[],
        spannerClient.spanner.v1.Mutation[],
      ],
    );

    // Apply the selection logic based on the rules.
    if (highPriority.length > 0) {
      // RULE 1: If high-priority keys exist, pick one randomly.
      const randomIndex = Math.floor(Math.random() * highPriority.length);
      this._mutationKey = highPriority[randomIndex];
    } else if (lowPriority.length > 0) {
      // RULE 2: If only 'insert' key(s) exist, find the one with
      // highest number of values
      const {bestCandidates} = lowPriority.reduce(
        (acc, mutation) => {
          const size = mutation.insert?.values?.length || 0;

          if (size > acc.maxSize) {
            // New largest size found, start a new list
            return {maxSize: size, bestCandidates: [mutation]};
          }
          if (size === acc.maxSize) {
            // Same size as current max, add to list
            acc.bestCandidates.push(mutation);
          }
          // return accumulated mutations list
          return acc;
        },
        {
          maxSize: -1,
          bestCandidates: [] as spannerClient.spanner.v1.Mutation[],
        },
      );

      // Pick randomly from the largest 'insert' mutation(s).
      const randomIndex = Math.floor(Math.random() * bestCandidates.length);
      this._mutationKey = bestCandidates[randomIndex];
    } else {
      // No mutations to select from.
      this._mutationKey = null;
    }
  }

  /**
   * Modifies transaction selector to include the multiplexed session previous
   * transaction id.
   * This is essential for operations that use an `inline begin`.
   * @protected
   * @param transaction The transaction selector object that will be mutated
   * to include the multiplexed session previous transaction id.
   */
  protected _setPreviousTransactionId(
    transaction: spannerClient.spanner.v1.ITransactionSelector,
  ): void {
    transaction.begin!.readWrite! = Object.assign(
      {},
      transaction.begin!.readWrite! || {},
      {
        multiplexedSessionPreviousTransactionId:
          this.multiplexedSessionPreviousTransactionId,
      },
    );
  }

  /**
   * @typedef {object} TransactionResponse
   * @property {string|Buffer} id The transaction ID.
   * @property {?google.protobuf.Timestamp} readTimestamp For snapshot read-only
   *     transactions, the read timestamp chosen for the transaction.
   */
  /**
   * @typedef {array} TransactionBeginResponse
   * @property {TransactionResponse} 0 The raw transaction object.
   */
  /**
   * @callback TransactionBeginCallback
   * @param {?Error} err Request error, if any.
   * @param {TransactionResponse} apiResponse The raw transaction object.
   */
  /**
   * Begin a new transaction. Typically, you need not call this unless
   * manually creating transactions via {@link Session} objects.
   *
   * @see [BeginTransaction API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.Spanner.BeginTransaction)
   *
   * @param {object} [gaxOptions] Request configuration options,
   *     See {@link https://googleapis.dev/nodejs/google-gax/latest/interfaces/CallOptions.html|CallOptions}
   *     for more details.
   * @param {TransactionBeginCallback} [callback] Callback function.
   * @returns {Promise<TransactionBeginResponse>}
   *
   * @example
   * ```
   * transaction.begin(function(err) {
   *   if (!err) {
   *     // transaction began successfully.
   *   }
   * });
   *
   * ```
   * @example If the callback is omitted, the function returns a Promise
   * ```
   * transaction.begin()
   *   .then(function(data) {
   *     const apiResponse = data[0];
   *   });
   * ```
   */
  begin(gaxOptions?: CallOptions): Promise<BeginResponse>;
  begin(callback: BeginTransactionCallback): void;
  begin(gaxOptions: CallOptions, callback: BeginTransactionCallback): void;
  begin(
    gaxOptionsOrCallback?: CallOptions | BeginTransactionCallback,
    cb?: BeginTransactionCallback,
  ): void | Promise<BeginResponse> {
    const gaxOpts =
      typeof gaxOptionsOrCallback === 'object' ? gaxOptionsOrCallback : {};
    const callback =
      typeof gaxOptionsOrCallback === 'function' ? gaxOptionsOrCallback : cb!;

    const session = this.session.formattedName_!;
    const options = this._options;
    if (this.multiplexedSessionPreviousTransactionId) {
      options.readWrite!.multiplexedSessionPreviousTransactionId =
        this.multiplexedSessionPreviousTransactionId;
    }
    const reqOpts: spannerClient.spanner.v1.IBeginTransactionRequest = {
      session,
      options,
    };

    if (this._mutationKey) {
      reqOpts.mutationKey = this._mutationKey;
    }

    // Only hand crafted read-write transactions will be able to set a
    // transaction tag for the BeginTransaction RPC. Also, this.requestOptions
    // is only set in the constructor of Transaction, which is the constructor
    // for read/write transactions.
    if (this.requestOptions) {
      reqOpts.requestOptions = this.requestOptions;
    }

    return startTrace(
      'Snapshot.begin',
      {
        transactionTag: this.requestOptions?.transactionTag,
        ...this._traceConfig,
      },
      span => {
        if (!this._tryStartExplicitBegin(span, callback!)) {
          return;
        }
        span.addEvent('Begin Transaction');

        this.request(
          {
            client: 'SpannerClient',
            method: 'beginTransaction',
            reqOpts,
            gaxOpts,
            headers: injectRequestIDIntoHeaders(
              this.commonHeaders_,
              this.session,
            ),
          },
          (
            err: null | grpc.ServiceError,
            resp: spannerClient.spanner.v1.ITransaction,
          ) => {
            if (err) {
              if (!this.ended) {
                this._inlineBeginStarted = false;
                this._releaseWaitingRequests(err);
              }
              setSpanError(span, err);
            } else if (this.ended) {
              const endedError = new Error(
                'Transaction has ended.',
              ) as grpc.ServiceError;
              setSpanError(span, endedError);
              span.end();
              callback!(endedError, resp);
              return;
            } else {
              if (!hasTransactionId(resp)) {
                const missingIdError = createMissingTransactionIdError();
                this._inlineBeginStarted = false;
                this._releaseWaitingRequests(missingIdError);
                setSpanError(span, missingIdError);
                span.end();
                callback!(missingIdError, resp);
                return;
              }
              this._updatePrecommitToken(resp);
              this._update(resp, span);
            }
            span.end();
            callback!(err, resp);
          },
        );
      },
    );
  }

  /**
   * A KeyRange represents a range of rows in a table or index.
   *
   * A range has a start key and an end key. These keys can be open or closed,
   * indicating if the range includes rows with that key.
   *
   * Keys are represented by an array of strings where the nth value in the list
   * corresponds to the nth component of the table or index primary key.
   *
   * @typedef {object} KeyRange
   * @property {string[]} [startClosed] If the start is closed, then the range
   *     includes all rows whose first key columns exactly match.
   * @property {string[]} [startOpen] If the start is open, then the range
   *     excludes rows whose first key columns exactly match.
   * @property {string[]} [endClosed] If the end is closed, then the range
   *     includes all rows whose first key columns exactly match.
   * @property {string[]} [endOpen] If the end is open, then the range excludes
   *     rows whose first key columns exactly match.
   */
  /**
   * Read request options. This includes all standard ReadRequest options as
   * well as several convenience properties.
   *
   * @see [StreamingRead API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.Spanner.StreamingRead)
   * @see [ReadRequest API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.ReadRequest)
   *
   * @typedef {object} ReadRequest
   * @property {string} table The name of the table in the database to be read.
   * @property {string[]} columns The columns of the table to be returned for each
   *     row matching this query.
   * @property {string[]|string[][]} keys The primary or index keys of the rows in this table to be
   *     yielded. If using a composite key, provide an array within this array.
   *     See the example below.
   * @property {KeyRange[]} [ranges] An alternative to the keys property; this can
   *     be used to define a range of keys to be yielded.
   * @property {string} [index] The name of an index on the table if a
   *     different index than the primary key should be used to determine which rows to return.
   * @property {boolean} [json=false] Receive the rows as serialized objects. This
   *     is the equivalent of calling `toJSON()` on each row.
   * @property {JSONOptions} [jsonOptions] Configuration options for the serialized
   *     objects.
   * @property {object} [keySet] Defines a collection of keys and/or key ranges to
   *     read.
   * @property {number} [limit] The number of rows to yield.
   * @property {Buffer} [partitionToken]
   *     If present, results will be restricted to the specified partition
   *     previously created using PartitionRead(). There must be an exact
   *     match for the values of fields common to this message and the
   *     PartitionReadRequest message used to create this partition_token.
   * @property {google.spanner.v1.RequestOptions} [requestOptions]
   *     Common options for this request.
   * @property {google.spanner.v1.IDirectedReadOptions} [directedReadOptions]
   *     Indicates which replicas or regions should be used for non-transactional reads or queries.
   * @property {object} [gaxOptions]
   *     Call options. See {@link https://googleapis.dev/nodejs/google-gax/latest/interfaces/CallOptions.html|CallOptions}
   *     for more details.
   */
  /**
   * Create a readable object stream to receive rows from the database using key
   * lookups and scans.
   *
   * Wrapper around {@link v1.SpannerClient#streamingRead}.
   *
   * @see {@link v1.SpannerClient#streamingRead}
   * @see [StreamingRead API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.Spanner.StreamingRead)
   * @see [ReadRequest API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.ReadRequest)
   *
   * @fires PartialResultStream#response
   * @fires PartialResultStream#stats
   *
   * @param {string} table The table to read from.
   * @param {ReadRequest} query Configuration object. See official
   *     [`ReadRequest`](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.ReadRequest).
   *     API documentation.
   * @returns {ReadableStream} A readable stream that emits rows.
   *
   * @example
   * ```
   * transaction.createReadStream('Singers', {
   *     keys: ['1'],
   *     columns: ['SingerId', 'name']
   *   })
   *   .on('error', function(err) {})
   *   .on('data', function(row) {
   *     // row = [
   *     //   {
   *     //     name: 'SingerId',
   *     //     value: '1'
   *     //   },
   *     //   {
   *     //     name: 'Name',
   *     //     value: 'Eddie Wilson'
   *     //   }
   *     // ]
   *   })
   *   .on('end', function() {
   *     // All results retrieved.
   *   });
   *
   * ```
   * @example Provide an array for `query.keys` to read with a
   * composite key.
   * ```
   * const query = {
   *   keys: [
   *     [
   *       'Id1',
   *       'Name1'
   *     ],
   *     [
   *       'Id2',
   *       'Name2'
   *     ]
   *   ],
   *   // ...
   * };
   * ```
   *
   * @example Rows are returned as an array of object arrays. Each
   * object has a `name` and `value` property. To get a serialized object, call
   * `toJSON()`.
   * ```
   * transaction.createReadStream('Singers', {
   *     keys: ['1'],
   *     columns: ['SingerId', 'name']
   *   })
   *   .on('error', function(err) {})
   *   .on('data', function(row) {
   *     // row.toJSON() = {
   *     //   SingerId: '1',
   *     //   Name: 'Eddie Wilson'
   *     // }
   *   })
   *   .on('end', function() {
   *     // All results retrieved.
   *   });
   * ```
   *
   * @example Alternatively, set `query.json` to `true`, and this step
   * will perform automatically.
   * ```
   * transaction.createReadStream('Singers', {
   *     keys: ['1'],
   *     columns: ['SingerId', 'name'],
   *     json: true,
   *   })
   *   .on('error', function(err) {})
   *   .on('data', function(row) {
   *     // row = {
   *     //   SingerId: '1',
   *     //   Name: 'Eddie Wilson'
   *     // }
   *   })
   *   .on('end', function() {
   *     // All results retrieved.
   *   });
   * ```
   *
   * @example If you anticipate many results, you can end a stream
   * early to prevent unnecessary processing and API requests.
   * ```
   * transaction.createReadStream('Singers', {
   *     keys: ['1'],
   *     columns: ['SingerId', 'name']
   *   })
   *   .on('data', function(row) {
   *     this.end();
   *   });
   * ```
   */
  createReadStream(
    table: string,
    request = {} as ReadRequest,
  ): PartialResultStream {
    const {
      gaxOptions,
      json,
      jsonOptions,
      maxResumeRetries,
      requestOptions,
      columnsMetadata,
      keys: _omittedKeys,
      ranges: _omittedRanges,
      directedReadOptions: rawDirectedReadOptions,
      ...cleanRequest
    } = request;
    void _omittedKeys;
    void _omittedRanges;
    const keySet = Snapshot.encodeKeySet(request);
    const transaction: spannerClient.spanner.v1.ITransactionSelector = {};

    if (this.id) {
      transaction.id = this.id as Uint8Array;
    } else if (this._options.readWrite) {
      transaction.begin = this._options;
    } else {
      transaction.singleUse = this._options;
    }

    if (!this.id && this._options.readWrite) {
      this._setPreviousTransactionId(transaction);
    }

    const directedReadOptions = this._getDirectedReadOptions(
      rawDirectedReadOptions,
    );

    const reqOpts: spannerClient.spanner.v1.IReadRequest = Object.assign(
      {},
      cleanRequest,
      {
        session: this.session.formattedName_!,
        requestOptions: this.configureTagOptions(
          typeof transaction.singleUse !== 'undefined',
          this.requestOptions?.transactionTag ?? undefined,
          requestOptions,
        ),
        directedReadOptions: directedReadOptions,
        transaction,
        table,
        keySet,
      },
    );

    const traceConfig: traceConfig = {
      ...this._traceConfig,
      tableName: table,
      transactionTag: this.requestOptions?.transactionTag,
      requestTag: requestOptions?.requestTag,
    };

    return startTrace('Snapshot.createReadStream', traceConfig, span => {
      let attempt = 0;
      const database = this.session.parent as Database;
      const nthRequest = nextNthRequest(database);
      const makeRequest = (resumeToken?: ResumeToken): Readable => {
        if (this.id && transaction.begin) {
          delete transaction.begin;
          transaction.id = this.id;
        }

        attempt++;

        if (!resumeToken) {
          if (attempt === 1) {
            span.addEvent('Starting stream');
          } else {
            span.addEvent('Re-attempting start stream', {attempt: attempt});
          }
        } else {
          span.addEvent('Resuming stream', {
            resume_token: resumeToken!.toString(),
            attempt: attempt,
          });
        }

        return this.requestStream({
          client: 'SpannerClient',
          method: 'streamingRead',
          reqOpts: Object.assign({}, reqOpts, {resumeToken}),
          gaxOpts: gaxOptions,
          headers: injectRequestIDIntoHeaders(
            this.commonHeaders_,
            this.session,
            nthRequest,
            attempt,
          ),
        });
      };

      return this._createManagedResultStream(
        makeRequest,
        {
          json,
          jsonOptions,
          maxResumeRetries,
          columnsMetadata,
          gaxOptions,
        },
        span,
      );
    });
  }

  /**
   * Creates a partial-result stream for a read or query, wiring up
   * inline-begin tracking, transaction ID extraction from the first chunk, and
   * error/end cleanup.
   *
   * @private
   */
  protected _createManagedResultStream(
    makeRequest: (resumeToken?: ResumeToken) => Readable,
    rowOptions: RowOptions,
    span: Span,
    bindReleaseOwnership?: (release: () => boolean) => void,
  ): PartialResultStream {
    let wrappedMakeRequest = makeRequest;
    let releaseInlineBeginOwnership = NOOP_RELEASE_INLINE_BEGIN;
    if (!this.id && this._options.readWrite) {
      const wrapped = this._wrapWithIdWaiter(makeRequest, err => {
        setSpanError(span, err);
        span.end();
      });
      wrappedMakeRequest = wrapped.makeRequest;
      releaseInlineBeginOwnership = wrapped.releaseInlineBeginOwnership;
    }
    bindReleaseOwnership?.(releaseInlineBeginOwnership);

    const resultStream = partialResultStream(
      wrappedMakeRequest,
      rowOptions,
      this._createRawChunkHandler(span),
    )
      ?.on('response', response => {
        this._updatePrecommitToken(response);
        if (!this.id && hasTransactionId(response.metadata?.transaction)) {
          this._update(response.metadata.transaction, span);
        }
      })
      .on('error', err => {
        setSpanError(span, err as Error);
        this._handleStatementError(err as Error, releaseInlineBeginOwnership());
        span.end();
      })
      .on('end', err => {
        if (err) {
          setSpanError(span, err as Error);
        }
        this._recoverInlineBegin(releaseInlineBeginOwnership());
        span.end();
      });

    if (resultStream instanceof Stream) {
      finished(resultStream, err => {
        const ownsInlineBegin = releaseInlineBeginOwnership();
        if (err) {
          setSpanError(span, err);
          if (ownsInlineBegin) {
            this._handleStatementError(err, true);
          }
        } else {
          this._recoverInlineBegin(ownsInlineBegin);
        }
        span.end();
      });
    }

    return resultStream;
  }

  /**
   * Handles parameter-encoding errors that fail before any RPC is sent.
   * Releases inline-begin ownership so the transaction can still be used, and
   * returns a destroyed stream with the error.
   *
   * @private
   */
  protected _createEncodingErrorStream(
    err: Error,
    releaseInlineBeginOwnership: () => boolean,
    span?: Span,
  ): Readable {
    if (releaseInlineBeginOwnership()) {
      this._inlineBeginStarted = false;
    }
    const errorStream = new PassThrough();
    markNonRetryableRequestStream(errorStream);
    if (span) {
      setSpanErrorAndException(span, err);
      span.end();
    }
    setImmediate(() => errorStream.destroy(err));
    return errorStream;
  }

  /**
   * Checks whether a call can start before a transaction ID exists.
   *
   * If the transaction has already ended or failed to start, or if the first
   * statement is still running, this either fails right away, triggers a runner
   * retry, or queues `onInlineBeginReady` to run once the first statement
   * finishes, and returns `true`. Returns `false` if the caller can proceed
   * immediately.
   *
   * @private
   */
  protected _coordinatePendingInlineBegin(
    span: Span,
    onError: (err: grpc.ServiceError) => void,
    onInlineBeginReady: () => void,
    options?: {
      waitIfInFlight?: boolean;
      transformError?: (err: grpc.ServiceError) => grpc.ServiceError;
    },
  ): boolean {
    const formatError = (err: Error): grpc.ServiceError =>
      options?.transformError
        ? options.transformError(err as grpc.ServiceError)
        : (err as grpc.ServiceError);

    const precondition = this._checkInlineBeginPreconditions();
    if (precondition.kind === 'intercepted') {
      const formattedError = formatError(precondition.error);
      setSpanError(span, formattedError);
      span.end();
      precondition.interceptor(formattedError);
      return true;
    }
    if (precondition.kind === 'failed') {
      const formattedError = formatError(precondition.error);
      setSpanError(span, formattedError);
      span.end();
      onError(formattedError);
      return true;
    }

    const shouldWait = options?.waitIfInFlight ?? true;
    if (shouldWait && this._inlineBeginStarted) {
      this._waitingRequests.push(err => {
        if (err) {
          const formattedError = formatError(err);
          setSpanError(span, formattedError);
          span.end();
          if (this._abortInterceptor && isRetryableTransactionError(err)) {
            this._abortInterceptor(formattedError);
            return;
          }
          onError(formattedError);
          return;
        }
        onInlineBeginReady();
      });
      return true;
    }

    return false;
  }

  /**
   * Checks whether `begin()` should send a `BeginTransaction` RPC or wait on /
   * fail from an existing inline-begin state. Returns `true` if `begin()`
   * should send the RPC, or `false` if it was already handled or queued.
   *
   * @private
   */
  protected _tryStartExplicitBegin(
    span: Span,
    callback: BeginTransactionCallback,
  ): boolean {
    if (
      !this.id &&
      this._coordinatePendingInlineBegin(
        span,
        err => callback(err),
        () => {
          span.end();
          callback(null, this.metadata!);
        },
        {waitIfInFlight: Boolean(this._options.readWrite)},
      )
    ) {
      return false;
    }
    if (this._options.readWrite) {
      this._inlineBeginStarted = true;
    }
    return true;
  }

  /**
   * Registers a callback used by callback-mode `runTransaction` to retry
   * immediately when a call fails locally with a retryable error (without
   * sending an RPC).
   *
   * @private
   */
  _setAbortInterceptor(interceptor: (err: grpc.ServiceError) => void): void {
    this._abortInterceptor = interceptor;
  }

  /**
   * Returns a callback that records the transaction ID and precommit token as
   * soon as the first chunk arrives, before the stream buffers chunks waiting
   * for a resume token.
   *
   * @private
   */
  protected _createRawChunkHandler(
    span: Span,
  ): ((chunk: google.spanner.v1.PartialResultSet) => void) | undefined {
    if (this.id || !this._options.readWrite) {
      return undefined;
    }
    return (chunk: google.spanner.v1.PartialResultSet) => {
      if (this.id) {
        return;
      }
      this._updatePrecommitToken(chunk);
      if (hasTransactionId(chunk.metadata?.transaction)) {
        this._update(chunk.metadata.transaction, span);
      }
    };
  }

  /**
   * Builds the error returned when a caller keeps using a transaction whose
   * first statement failed. Returns a retryable `ABORTED` error inside
   * `runTransaction` / `runTransactionAsync`, or `FAILED_PRECONDITION` on a
   * manual transaction.
   *
   * @private
   */
  protected _createFirstStatementFailedError(): grpc.ServiceError {
    const cause = this._firstStatementError ?? undefined;
    return this._useInRunner
      ? createFirstStatementFailedError(cause)
      : createManualFirstStatementFailedError(cause);
  }

  /**
   * Returns a new error if the first statement failed without starting a
   * transaction, or `null` otherwise.
   *
   * @private
   */
  protected _getInlineBeginFailureError(): grpc.ServiceError | null {
    if (this._firstStatementFailed) {
      return this._createFirstStatementFailedError();
    }
    if (this._inlineBeginAbortedError) {
      return cloneError(this._inlineBeginAbortedError);
    }
    return null;
  }

  /**
   * Checks whether the transaction has already ended or failed to start before
   * allowing a new call to run.
   *
   * @private
   */
  protected _checkInlineBeginPreconditions():
    | typeof PRECONDITION_OK
    | {
        kind: 'intercepted';
        error: grpc.ServiceError;
        interceptor: (err: grpc.ServiceError) => void;
      }
    | {kind: 'failed'; error: grpc.ServiceError} {
    if (this.ended) {
      if (
        this._abortInterceptor &&
        this._inlineBeginAbortedError &&
        isRetryableTransactionError(this._inlineBeginAbortedError)
      ) {
        return {
          kind: 'intercepted',
          error: cloneError(this._inlineBeginAbortedError),
          interceptor: this._abortInterceptor,
        };
      }
      return {
        kind: 'failed',
        error: new Error('Transaction has ended.') as grpc.ServiceError,
      };
    }
    const inlineBeginFailure = this._getInlineBeginFailureError();
    if (inlineBeginFailure) {
      if (
        this._abortInterceptor &&
        isRetryableTransactionError(inlineBeginFailure)
      ) {
        return {
          kind: 'intercepted',
          error: inlineBeginFailure,
          interceptor: this._abortInterceptor,
        };
      }
      return {kind: 'failed', error: inlineBeginFailure};
    }
    return PRECONDITION_OK;
  }

  /**
   * Marks the transaction as failed to start if the first statement finishes
   * without returning a transaction ID, and wakes any waiting calls with an
   * error so later calls do not start a separate transaction.
   *
   * @private
   */
  protected _recoverInlineBegin(ownsInlineBegin: boolean): void {
    if (!ownsInlineBegin || this.id || this.ended) {
      return;
    }
    this._inlineBeginStarted = false;
    this._firstStatementFailed = true;
    this._firstStatementError = new Error(
      'Statement did not return a transaction ID.',
    );
    this._releaseWaitingRequests(this._createFirstStatementFailedError());
  }

  /**
   * Updates inline-begin state when a statement fails.
   *
   * If the first statement failed before returning a transaction ID, Spanner
   * did not start a transaction. We mark the transaction as failed so any
   * waiting or follow-up calls fail right away instead of starting a new
   * transaction without the first statement.
   *
   * @private
   */
  protected _handleStatementError(
    error: Error,
    ownsInlineBegin: boolean,
  ): void {
    const wasAborted = isErrorAborted(error);
    if (!this.id && !this.ended && this._options.readWrite && ownsInlineBegin) {
      this._inlineBeginStarted = false;
      let waiterError: grpc.ServiceError;
      if (wasAborted) {
        this._inlineBeginAbortedError = normalizeError(error);
        waiterError = this._inlineBeginAbortedError;
      } else {
        this._firstStatementFailed = true;
        this._firstStatementError = error;
        waiterError = this._createFirstStatementFailedError();
      }
      // Wake waiting calls on the next tick so the first statement settles
      // with its original error before waiting calls (like batchUpdate or
      // commit) fail.
      setImmediate(() => {
        if (!this.ended && !this.id) {
          this._releaseWaitingRequests(waiterError);
        }
      });
      return;
    }

    if (!wasAborted) {
      this._recoverInlineBegin(ownsInlineBegin);
    }
  }

  /**
   * Let the client know you're done with a particular transaction. This should
   * mainly be called for {@link Snapshot} objects, however in certain cases
   * you may want to call them for {@link Transaction} objects as well.
   *
   * @example Calling `end` on a read only snapshot
   * ```
   * database.getSnapshot((err, transaction) => {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   *
   *   transaction.run('SELECT * FROM Singers', (err, rows) => {
   *     if (err) {
   *       // Error handling omitted.
   *     }
   *
   *     // End the snapshot.
   *     transaction.end();
   *   });
   * });
   * ```
   *
   * @example Calling `end` on a read/write transaction
   * ```
   * database.runTransaction((err, transaction) => {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   *
   *   const query = 'UPDATE Account SET Balance = 1000 WHERE Key = 1';
   *
   *   transaction.runUpdate(query, err => {
   *     if (err) {
   *       // In the event of an error, there would be nothing to rollback,
   * so
   *       // instead of continuing, discard the
   * transaction. transaction.end(); return;
   *     }
   *
   *     transaction.commit(err => {});
   *   });
   * });
   * ```
   */
  end(): void {
    if (this.ended) {
      return;
    }

    this.ended = true;
    this._releaseWaitingRequests(new Error('Transaction has ended.'));
    process.nextTick(() => this.emit('end'));
    this._unbindAffinity();
  }

  /**
   * Discards a failed transaction attempt before the runner retries. Marks the
   * transaction as ended, unbinds channel affinity without emitting `'end'`,
   * and releases queued waiters with the retryable error.
   *
   * In callback mode, `TransactionRunner#_interceptErrors` intercepts
   * retryable errors before they reach `_handleStatementError`, so `_discard()`
   * is what drains any queued waiters and lets the abort interceptor silence
   * their callbacks.
   *
   * @private
   */
  _discard(err: grpc.ServiceError): void {
    if (this.ended) {
      return;
    }

    this.ended = true;
    this._inlineBeginStarted = false;
    const normalizedError = normalizeError(err);
    if (!this._inlineBeginAbortedError) {
      this._inlineBeginAbortedError = normalizedError;
    }
    this._releaseWaitingRequests(normalizedError);
    this._unbindAffinity();
  }

  private _unbindAffinity(): void {
    if (this._affinityKey) {
      const database = this.session?.parent as Database;
      const spanner = database?.parent?.parent as Spanner;
      const client = spanner?.clients_?.get('SpannerClient') as any;

      if (client?.spannerStub) {
        Promise.resolve(client.spannerStub)
          .then((stub: any) => {
            return stub?.getChannel?.()?.unbind?.(this._affinityKey);
          })
          .catch(() => {});
      }
    }
  }

  /**
   * @typedef {array} ReadResponse
   * @property {array[]} 0 Rows are returned as an array of object arrays. Each
   *     object has a `name` and `value` property. To get a serialized object,
   *     call `toJSON()`. Optionally, provide an options object to `toJSON()`
   *     specifying `wrapNumbers: true` to protect large integer values outside
   * of the range of JavaScript Number. If set, FLOAT64 values are returned
   *     as {@link Spanner.Float} objects and INT64 values as {@link
   * Spanner.Int}.
   */
  /**
   * @callback ReadCallback
   * @param {?Error} err Request error, if any.
   * @param {array[]} rows Rows are returned as an array of object arrays. Each
   *     object has a `name` and `value` property. To get a serialized object,
   *     call `toJSON()`. Optionally, provide an options object to `toJSON()`
   *     specifying `wrapNumbers: true` to protect large integer values outside
   * of the range of JavaScript Number. If set, FLOAT64 values are returned
   *     as {@link Spanner.Float} objects and INT64 values as {@link
   * Spanner.Int}.
   */
  /**
   * Performs a read request against the specified Table.
   *
   * Wrapper around {@link v1.SpannerClient#read}.
   *
   * @see {@link v1.SpannerClient#read}
   *
   * @param {string} table The table to read from.
   * @param {ReadRequest} query Configuration object. See official
   *     [`ReadRequest`](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.ReadRequest).
   *     API documentation.
   * @param {ReadCallback} [callback] Callback function.
   * @returns {Promise<ReadResponse>}
   *
   * @example
   * ```
   * const query = {
   *   keys: ['1'],
   *   columns: ['SingerId', 'name']
   * };
   *
   * transaction.read('Singers', query, function(err, rows) {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   *
   *   const firstRow = rows[0];
   *
   *   // firstRow = [
   *   //   {
   *   //     name: 'SingerId',
   *   //     value: '1'
   *   //   },
   *   //   {
   *   //     name: 'Name',
   *   //     value: 'Eddie Wilson'
   *   //   }
   *   // ]
   * });
   *
   * ```
   * @example Provide an array for `query.keys` to read with a
   * composite key.
   * ```
   * const query = {
   *   keys: [
   *     [
   *       'Id1',
   *       'Name1'
   *     ],
   *     [
   *       'Id2',
   *       'Name2'
   *     ]
   *   ],
   *   // ...
   * };
   * ```
   *
   * @example Rows are returned as an array of object arrays. Each
   * object has a `name` and `value` property. To get a serialized object, call
   * `toJSON()`.
   * ```
   * transaction.read('Singers', query, function(err, rows) {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   *
   *   const firstRow = rows[0];
   *
   *   // firstRow.toJSON() = {
   *   //   SingerId: '1',
   *   //   Name: 'Eddie Wilson'
   *   // }
   * });
   * ```
   *
   * @example Alternatively, set `query.json` to `true`, and this step
   * will perform automatically.
   * ```
   * query.json = true;
   *
   * transaction.read('Singers', query, function(err, rows) {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   *
   *   const firstRow = rows[0];
   *
   *   // firstRow = {
   *   //   SingerId: '1',
   *   //   Name: 'Eddie Wilson'
   *   // }
   * });
   * ```
   */
  read(table: string, request: ReadRequest): Promise<ReadResponse>;
  read(table: string, callback: ReadCallback): void;
  read(table: string, request: ReadRequest, callback: ReadCallback): void;
  read(
    table: string,
    requestOrCallback: ReadRequest | ReadCallback,
    cb?: ReadCallback,
  ): void | Promise<ReadResponse> {
    const rows: Rows = [];

    let request: ReadRequest;
    let callback: ReadCallback;

    if (typeof requestOrCallback === 'function') {
      request = {} as RequestOptions;
      callback = requestOrCallback as ReadCallback;
    } else {
      request = requestOrCallback as RequestOptions;
      callback = cb as ReadCallback;
    }

    return startTrace(
      'Snapshot.read',
      {
        tableName: table,
        ...this._traceConfig,
        transactionTag: this.requestOptions?.transactionTag,
        requestTag: request?.requestOptions?.requestTag,
      },
      span => {
        this.createReadStream(table, request)
          .on('error', err => {
            const e = err as grpc.ServiceError;
            setSpanError(span, e);
            span.end();
            callback!(e, null);
          })
          .on('data', row => rows.push(row))
          .on('end', () => {
            span.end();
            callback!(null, rows);
          });
      },
    );
  }

  /**
   * Execute a SQL statement on this database inside of a transaction.
   *
   * **Performance Considerations:**
   *
   * This method wraps the streaming method,
   * {@link Snapshot#run} for your convenience. All rows are stored in memory
   * before releasing to your callback. If you intend to receive a lot of
   * results from your query, consider using the streaming method,
   * so you can free each result from memory after consuming it.
   *
   * Wrapper around {@link v1.SpannerClient#executeStreamingSql}.
   *
   * @see {@link v1.SpannerClient#executeStreamingSql}
   * @see [ExecuteStreamingSql API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.Spanner.ExecuteStreamingSql)
   * @see [ExecuteSqlRequest API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.ExecuteSqlRequest)
   *
   * @param {string|ExecuteSqlRequest} query A SQL query or
   *     {@link ExecuteSqlRequest} object.
   * @param {RunCallback} [callback] Callback function.
   * @returns {Promise<RunResponse>}
   *
   * @example
   * ```
   * transaction.run(query, function(err, rows) {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   *
   *   // rows = [
   *   //   {
   *   //     SingerId: '1',
   *   //     Name: 'Eddie Wilson'
   *   //   }
   *   // ]
   * });
   *
   * ```
   * @example The SQL query string can contain parameter placeholders.
   * A parameter placeholder consists of '@' followed by the parameter name.
   * ```
   * const query = {
   *   sql: 'SELECT * FROM Singers WHERE name = @name',
   *   params: {
   *     name: 'Eddie Wilson'
   *   }
   * };
   *
   * transaction.run(query, function(err, rows) {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   * });
   * ```
   *
   * @example If you need to enforce a specific param type, a types map
   * can be provided. This is typically useful if your param value can be null.
   * ```
   * const query = {
   *   sql: 'SELECT * FROM Singers WHERE name = @name AND id = @id',
   *   params: {
   *     id: spanner.int(8),
   *     name: null
   *   },
   *   types: {
   *     id: 'int64',
   *     name: 'string'
   *   }
   * };
   *
   * transaction.run(query, function(err, rows) {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   * });
   * ```
   */
  run(query: string | ExecuteSqlRequest): Promise<RunResponse>;
  run(query: string | ExecuteSqlRequest, callback: RunCallback): void;
  run(
    query: string | ExecuteSqlRequest,
    callback?: RunCallback,
  ): void | Promise<RunResponse> {
    if (this.runStream !== Snapshot.prototype.runStream) {
      return this._runLegacy(query, callback!);
    }
    return this._run(query, callback!);
  }

  /**
   * Always runs the query through the full streaming pipeline (Snapshot.prototype.runStream).
   * Used when runStream has been overridden on Snapshot to preserve backward compatibility
   * with custom stream implementations.
   *
   * @private
   */
  private _runLegacy(
    query: string | ExecuteSqlRequest,
    callback: RunCallback,
  ): void {
    const rows: Rows = [];
    let stats: google.spanner.v1.ResultSetStats;
    let metadata: google.spanner.v1.ResultSetMetadata;

    startTrace(
      'Snapshot.run',
      {
        ...this._traceConfig,
        transactionTag: this.requestOptions?.transactionTag,
        ...getQueryTraceConfig(query),
      },
      span => {
        this.runStream(query)
          .on('error', err => {
            setSpanError(span, err);
            span.end();
            callback!(normalizeError(err), rows, stats, metadata);
          })
          .on('response', response => {
            if (response.metadata) {
              metadata = response.metadata;
              if (!this.id && hasTransactionId(metadata.transaction)) {
                this._update(metadata.transaction, span);
              }
            }
          })
          .on('data', row => {
            rows.push(row);
          })
          .on('stats', _stats => {
            stats = _stats;
          })
          .on('end', () => {
            span.end();
            callback!(null, rows, stats, metadata);
          });
      },
    );
  }

  /**
   * Executes a query using an optimized streaming model:
   * 1. If all results are returned in a single PartialResultSet, the internal streaming
   *    pipeline is simplified and rows are decoded directly, bypassing Stream overhead.
   * 2. If there are more than one PartialResultSets, it seamlessly falls back to
   *    the standard streaming model.
   *
   * @private
   */
  _run(
    queryInput: string | ExecuteSqlRequest,
    callback: RunCallback,
    options?: {startRunSpan?: boolean; preEncodedParams?: boolean},
  ): void {
    let query: ExecuteSqlRequest =
      typeof queryInput === 'string' ? {sql: queryInput} : queryInput;

    query = Object.assign({}, query) as ExecuteSqlRequest;
    query.queryOptions = Object.assign(
      Object.assign({}, this.queryOptions),
      query.queryOptions,
    );

    const {
      gaxOptions,
      json,
      jsonOptions,
      maxResumeRetries,
      requestOptions,
      columnsMetadata,
      types: _omittedTypes,
      directedReadOptions: rawDirectedReadOptions,
      ...rawQuery
    } = query;
    void _omittedTypes;
    let formattedRequest: google.spanner.v1.IExecuteSqlRequest | undefined;
    const seqno = this._seqno++;

    const directedReadOptions = this._getDirectedReadOptions(
      rawDirectedReadOptions,
    );

    const sanitizeRequest = () => {
      const {params, paramTypes} = options?.preEncodedParams
        ? Snapshot.encodeParams(query, {preEncodedParams: true})
        : Snapshot.encodeParams(query);
      const transaction: spannerClient.spanner.v1.ITransactionSelector = {};
      if (this.id) {
        transaction.id = this.id as Uint8Array;
      } else if (this._options.readWrite) {
        transaction.begin = this._options;
      } else {
        transaction.singleUse = this._options;
      }

      if (!this.id && this._options.readWrite) {
        this._setPreviousTransactionId(transaction);
      }

      formattedRequest = Object.assign({}, rawQuery, {
        session: this.session.formattedName_!,
        seqno,
        requestOptions: this.configureTagOptions(
          typeof transaction.singleUse !== 'undefined',
          this.requestOptions?.transactionTag ?? undefined,
          requestOptions,
        ),
        directedReadOptions,
        transaction,
        params,
        paramTypes,
      });
    };

    const traceConfig: traceConfig = {
      ...this._traceConfig,
      transactionTag: this.requestOptions?.transactionTag,
      ...getQueryTraceConfig(queryInput),
    };

    const executeWithSpans = (
      fn: (runSpan: Span | null, streamSpan: Span) => void,
    ) => {
      const startRunSpan = options?.startRunSpan !== false;
      if (startRunSpan) {
        return startTrace('Snapshot.run', traceConfig, runSpan => {
          return startTrace('Snapshot.runStream', traceConfig, streamSpan => {
            fn(runSpan, streamSpan);
          });
        });
      } else {
        return startTrace('Snapshot.runStream', traceConfig, streamSpan => {
          fn(null, streamSpan);
        });
      }
    };

    executeWithSpans((runSpan, streamSpan) => {
      let attempt = 0;
      const database = this.session.parent as Database;
      const nthRequest = nextNthRequest(database);

      let completed = false;
      const complete = (
        err: Error | null,
        rows: Rows = [],
        stats?: ResultStats,
        metadata?: ResultMetadata,
      ) => {
        if (completed) {
          return;
        }
        completed = true;
        if (err) {
          setSpanError(streamSpan, err);
        }
        streamSpan.end();
        if (runSpan) {
          if (err) {
            setSpanError(runSpan, err);
          }
          runSpan.end();
        }
        callback!(
          err ? normalizeError(err) : null,
          rows,
          stats as google.spanner.v1.ResultSetStats,
          metadata as google.spanner.v1.ResultSetMetadata,
        );
      };

      let releaseInlineBeginOwnership = NOOP_RELEASE_INLINE_BEGIN;
      const makeRequest = (resumeToken?: ResumeToken): Readable => {
        attempt++;
        if (!resumeToken) {
          if (attempt === 1) {
            streamSpan.addEvent('Starting stream');
          } else {
            streamSpan.addEvent('Re-attempting start stream', {attempt});
          }
        } else {
          streamSpan.addEvent('Resuming stream', {
            resume_token: resumeToken!.toString(),
            attempt,
          });
        }

        if (
          !formattedRequest ||
          (this.id && !formattedRequest.transaction?.id)
        ) {
          try {
            sanitizeRequest();
          } catch (e) {
            return this._createEncodingErrorStream(
              e as Error,
              releaseInlineBeginOwnership,
            );
          }
        }

        const injectedHeaders = injectRequestIDIntoHeaders(
          this.commonHeaders_,
          this.session,
          nthRequest,
          attempt,
        );
        const requestId = injectedHeaders[X_GOOG_SPANNER_REQUEST_ID_HEADER];
        if (runSpan && requestId) {
          runSpan.setAttribute(X_GOOG_SPANNER_REQUEST_ID_SPAN_ATTR, requestId);
        }

        return this.requestStream({
          client: 'SpannerClient',
          method: 'executeStreamingSql',
          reqOpts: Object.assign({}, formattedRequest, {
            resumeToken,
          }),
          gaxOpts: gaxOptions,
          headers: injectedHeaders,
        });
      };

      const retryableCodes = [grpc.status.UNAVAILABLE];
      let wrappedMakeRequest = makeRequest;
      if (!this.id && this._options.readWrite) {
        const wrapped = this._wrapWithIdWaiter(makeRequest, err => {
          if (completed) {
            return;
          }
          completed = true;
          setSpanError(streamSpan, err);
          streamSpan.end();
          if (runSpan) {
            setSpanError(runSpan, err);
            runSpan.end();
          }
        });
        wrappedMakeRequest = wrapped.makeRequest;
        releaseInlineBeginOwnership = wrapped.releaseInlineBeginOwnership;
      }
      const startTime = Date.now();
      const timeout = gaxOptions?.timeout ?? Infinity;

      const executeRequest = () => {
        const requestStream = this.id ? makeRequest() : wrappedMakeRequest();

        const onError = (err: grpc.ServiceError) => {
          const elapsed = Date.now() - startTime;
          let maxRetries = Infinity;
          if (maxResumeRetries !== undefined) {
            maxRetries = maxResumeRetries;
          } else if (timeout === Infinity) {
            maxRetries = 10;
          }
          if (
            !isNonRetryableRequestStream(requestStream) &&
            elapsed < timeout &&
            attempt <= maxRetries &&
            err.code &&
            (retryableCodes.includes(err.code) || isRetryableInternalError(err))
          ) {
            requestStream.removeAllListeners();
            requestStream.on('error', () => {});
            requestStream.destroy();
            setImmediate(() => {
              executeRequest();
            });
            return;
          }

          this._handleStatementError(err, releaseInlineBeginOwnership());

          const finalError = elapsed >= timeout ? new DeadlineError(err) : err;
          complete(finalError);
        };

        const onEnd = () => {
          requestStream.removeListener('error', onError);
          this._recoverInlineBegin(releaseInlineBeginOwnership());
          complete(null, []);
        };

        const onData = (firstChunk: google.spanner.v1.PartialResultSet) => {
          requestStream.removeListener('error', onError);
          requestStream.removeListener('end', onEnd);

          if (firstChunk.last && !firstChunk.chunkedValue) {
            // ⚡ FAST-PATH: Complete result in single chunk!
            if (
              !this.id &&
              hasTransactionId(firstChunk.metadata?.transaction)
            ) {
              this._update(firstChunk.metadata.transaction, streamSpan);
            }
            this._updatePrecommitToken(firstChunk);
            this._recoverInlineBegin(releaseInlineBeginOwnership());

            let rows: Rows;
            try {
              rows = decodeRowsDirect(firstChunk, {
                json,
                jsonOptions,
                columnsMetadata,
              });
            } catch (decodeErr) {
              requestStream.removeAllListeners();
              requestStream.on('error', () => {});
              requestStream.destroy();

              complete(
                decodeErr as Error,
                [],
                undefined,
                firstChunk.metadata || undefined,
              );
              return;
            }

            // Query completed successfully. Do not cancel the gRPC call; allow it
            // to drain remaining trailers/EOF in the background so it is not marked
            // CANCELLED by Spanner or Cloud Monitoring.
            requestStream.removeAllListeners('data');
            requestStream.removeAllListeners('error');
            requestStream.on('error', () => {});
            requestStream.resume();

            complete(
              null,
              rows,
              firstChunk.stats || undefined,
              firstChunk.metadata || undefined,
            );
            return;
          }

          // 🌊 FALLBACK PATH: Multi-chunk query!
          if (!this.id && hasTransactionId(firstChunk.metadata?.transaction)) {
            this._update(firstChunk.metadata.transaction, streamSpan);
          }
          this._updatePrecommitToken(firstChunk);

          requestStream.removeAllListeners('data');
          requestStream.removeAllListeners('error');

          const replayStream = new PassThrough({objectMode: true});
          replayStream.write(firstChunk);
          requestStream.pipe(replayStream);

          requestStream.on('error', err => {
            replayStream.destroy(err);
          });
          replayStream.on('close', () => {
            if (!requestStream.destroyed) {
              if (requestStream.readableEnded) {
                requestStream.resume();
              } else {
                requestStream.destroy();
              }
            }
          });

          let initialStream: Readable | null = replayStream;
          const fallbackMakeRequest = (resumeToken?: ResumeToken): Readable => {
            if (!resumeToken && initialStream) {
              const stream = initialStream;
              initialStream = null;
              return stream;
            }
            return makeRequest(resumeToken);
          };

          const rows: Rows = [];
          let stats: google.spanner.v1.ResultSetStats;
          let metadata: google.spanner.v1.ResultSetMetadata;

          const fallbackStream = partialResultStream(
            fallbackMakeRequest,
            {
              json,
              jsonOptions,
              maxResumeRetries,
              columnsMetadata,
              gaxOptions,
            },
            this._createRawChunkHandler(streamSpan),
          );

          fallbackStream
            .on('response', response => {
              this._updatePrecommitToken(response);
              if (
                !this.id &&
                hasTransactionId(response.metadata?.transaction)
              ) {
                this._update(response.metadata.transaction, streamSpan);
              }
              if (response.metadata) {
                metadata = response.metadata;
              }
            })
            .on('data', row => rows.push(row))
            .on('stats', _stats => (stats = _stats))
            .on('error', err => {
              this._handleStatementError(
                err as Error,
                releaseInlineBeginOwnership(),
              );
              complete(err as Error, rows, stats, metadata);
            })
            .on('end', () => {
              this._recoverInlineBegin(releaseInlineBeginOwnership());
              complete(null, rows, stats, metadata);
            });
        };

        requestStream.once('error', onError);
        requestStream.once('data', onData);
        requestStream.once('end', onEnd);
      };

      executeRequest();
    });
  }

  /**
   * ExecuteSql request options. This includes all standard ExecuteSqlRequest
   * options as well as several convenience properties.
   *
   * @see [Query Syntax](https://cloud.google.com/spanner/docs/query-syntax)
   * @see [ExecuteSql API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.Spanner.ExecuteSql)
   *
   * @typedef {object} ExecuteSqlRequest
   * @property {string} resumeToken The token used to resume getting results.
   * @property {google.spanner.v1.ExecuteSqlRequest.QueryMode} queryMode Query plan and
   *     execution statistics for the SQL statement that
   *     produced this result set.
   * @property {string} partitionToken The partition token.
   * @property {number} seqno The Sequence number. This option is used internally and will be overridden.
   * @property {string} sql The SQL string.
   * @property {google.spanner.v1.ExecuteSqlRequest.IQueryOptions} [queryOptions]
   *     Default query options to use with the database. These options will be
   *     overridden by any query options set in environment variables or that
   *     are specified on a per-query basis.
   * @property {google.spanner.v1.IRequestOptions} requestOptions The request options to include
   *     with the commit request.
   * @property {Object.<string, *>} [params] A map of parameter names to values.
   * @property {Object.<string, (string|ParamType)>} [types] A map of parameter
   *     names to types. If omitted the client will attempt to guess for all
   *     non-null values.
   * @property {boolean} [json=false] Receive the rows as serialized objects. This
   *     is the equivalent of calling `toJSON()` on each row.
   * @property {JSONOptions} [jsonOptions] Configuration options for the
   *     serialized objects.
   * @property {object} [gaxOptions] Request configuration options,
   *     See {@link https://googleapis.dev/nodejs/google-gax/latest/interfaces/CallOptions.html|CallOptions}
   *     for more details.
   * @property {number} [maxResumeRetries] The maximum number of times that the
   *     query will retry on retryable errors (such as UNAVAILABLE). Only
   *     applicable to non-streaming queries executed via {@link Snapshot#run}.
   *     For streaming queries ({@link Snapshot#runStream}), this option is
   *     deprecated as backpressure is managed automatically.
   *  @property {object} [directedReadOptions]
   *     Indicates which replicas or regions should be used for non-transactional reads or queries.
   */
  /**
   * Create a readable object stream to receive resulting rows from a SQL
   * statement.
   *
   * Wrapper around {@link v1.SpannerClient#executeStreamingSql}.
   *
   * @see {@link v1.SpannerClient#executeStreamingSql}
   * @see [ExecuteStreamingSql API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.Spanner.ExecuteStreamingSql)
   * @see [ExecuteSqlRequest API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.ExecuteSqlRequest)
   *
   * @fires PartialResultStream#response
   * @fires PartialResultStream#stats
   *
   * @param {string|ExecuteSqlRequest} query A SQL query or
   *     {@link ExecuteSqlRequest} object.
   * @returns {ReadableStream}
   *
   * @example
   * ```
   * const query = 'SELECT * FROM Singers';
   *
   * transaction.runStream(query)
   *   .on('error', function(err) {})
   *   .on('data', function(row) {
   *     // row = {
   *     //   SingerId: '1',
   *     //   Name: 'Eddie Wilson'
   *     // }
   *   })
   *   .on('end', function() {
   *     // All results retrieved.
   *   });
   *
   * ```
   * @example The SQL query string can contain parameter placeholders.
   * A parameter placeholder consists of '@' followed by the parameter name.
   * ```
   * const query = {
   *   sql: 'SELECT * FROM Singers WHERE name = @name',
   *   params: {
   *     name: 'Eddie Wilson'
   *   }
   * };
   *
   * transaction.runStream(query)
   *   .on('error', function(err) {})
   *   .on('data', function(row) {})
   *   .on('end', function() {});
   * ```
   *
   * @example If you anticipate many results, you can end a stream
   * early to prevent unnecessary processing and API requests.
   * ```
   * transaction.runStream(query)
   *   .on('data', function(row) {
   *     this.end();
   *   });
   * ```
   */
  runStream(query: string | ExecuteSqlRequest): PartialResultStream {
    return this._runStream(query);
  }

  /**
   * Internal implementation of {@link Snapshot#runStream}.
   *
   * @private
   */
  _runStream(
    query: string | ExecuteSqlRequest,
    options?: {preEncodedParams?: boolean},
  ): PartialResultStream {
    const originalQuery: ExecuteSqlRequest =
      typeof query === 'string' ? {sql: query} : query;

    const queryOptions = Object.assign(
      {},
      this.queryOptions,
      originalQuery.queryOptions,
    );

    const {
      gaxOptions,
      json,
      jsonOptions,
      maxResumeRetries,
      requestOptions,
      columnsMetadata,
      types: _omittedTypes,
      directedReadOptions: rawDirectedReadOptions,
      ...cleanQuery
    } = originalQuery;
    void _omittedTypes;
    let reqOpts;

    const directedReadOptions = this._getDirectedReadOptions(
      rawDirectedReadOptions,
    );
    const statementSeqno = this._seqno++;

    let encodedParams:
      | {
          params: p.IStruct;
          paramTypes: {[field: string]: spannerClient.spanner.v1.Type};
        }
      | undefined;

    const sanitizeRequest = () => {
      if (!encodedParams) {
        encodedParams = options?.preEncodedParams
          ? Snapshot.encodeParams(originalQuery, {preEncodedParams: true})
          : Snapshot.encodeParams(originalQuery);
      }
      const {params, paramTypes} = encodedParams;
      const transaction: spannerClient.spanner.v1.ITransactionSelector = {};
      if (this.id) {
        transaction.id = this.id as Uint8Array;
      } else if (this._options.readWrite) {
        transaction.begin = this._options;
      } else {
        transaction.singleUse = this._options;
      }

      if (!this.id && this._options.readWrite) {
        this._setPreviousTransactionId(transaction);
      }
      reqOpts = Object.assign({}, cleanQuery, {
        session: this.session.formattedName_!,
        seqno: statementSeqno,
        queryOptions,
        requestOptions: this.configureTagOptions(
          typeof transaction.singleUse !== 'undefined',
          this.requestOptions?.transactionTag ?? undefined,
          requestOptions,
        ),
        directedReadOptions: directedReadOptions,
        transaction,
        params,
        paramTypes,
      });
    };

    const traceConfig: traceConfig = {
      ...this._traceConfig,
      transactionTag: this.requestOptions?.transactionTag,
      ...getQueryTraceConfig(originalQuery),
    };
    return startTrace('Snapshot.runStream', traceConfig, span => {
      let attempt = 0;
      const database = this.session.parent as Database;
      const nthRequest = nextNthRequest(database);
      let releaseInlineBeginOwnership = NOOP_RELEASE_INLINE_BEGIN;
      const makeRequest = (resumeToken?: ResumeToken): Readable => {
        attempt++;

        if (!resumeToken) {
          if (attempt === 1) {
            span.addEvent('Starting stream');
          } else {
            span.addEvent('Re-attempting start stream', {attempt: attempt});
          }
        } else {
          span.addEvent('Resuming stream', {
            resume_token: resumeToken!.toString(),
            attempt: attempt,
          });
        }

        if (!reqOpts || (this.id && !reqOpts.transaction.id)) {
          try {
            sanitizeRequest();
          } catch (e) {
            return this._createEncodingErrorStream(
              e as Error,
              releaseInlineBeginOwnership,
              span,
            );
          }
        }

        return this.requestStream({
          client: 'SpannerClient',
          method: 'executeStreamingSql',
          reqOpts: Object.assign({}, reqOpts, {resumeToken}),
          gaxOpts: gaxOptions,
          headers: injectRequestIDIntoHeaders(
            this.commonHeaders_,
            this.session,
            nthRequest,
            attempt,
          ),
        });
      };

      return this._createManagedResultStream(
        makeRequest,
        {
          json,
          jsonOptions,
          maxResumeRetries,
          columnsMetadata,
          gaxOptions,
        },
        span,
        release => {
          releaseInlineBeginOwnership = release;
        },
      );
    });
  }

  /**
   *
   * @private
   */
  configureTagOptions(
    singleUse?: boolean,
    transactionTag?: string,
    requestOptions = {},
  ): IRequestOptions | null {
    if (!singleUse && transactionTag) {
      return Object.assign({}, requestOptions, {transactionTag});
    }

    return Object.assign({}, requestOptions);
  }

  /**
   * Transforms convenience options `keys` and `ranges` into a KeySet object.
   *
   * @private
   * @static
   *
   * @param {ReadRequest} request The read request.
   * @returns {object}
   */
  static encodeKeySet(request: ReadRequest): spannerClient.spanner.v1.IKeySet {
    const keySet: spannerClient.spanner.v1.IKeySet = Object.assign(
      {},
      request.keySet,
    );

    if (request.keys) {
      keySet.keys = toArray(request.keys as string[]).map(
        codec.convertToListValue,
      );
    }

    if (request.ranges) {
      keySet.ranges = toArray(request.ranges).map(range => {
        const encodedRange: spannerClient.spanner.v1.IKeyRange = {};

        Object.keys(range).forEach(bound => {
          encodedRange[bound] = codec.convertToListValue(range[bound]);
        });

        return encodedRange;
      });
    }

    if (isEmpty(keySet)) {
      keySet.all = true;
    }

    return keySet;
  }

  /**
   * Formats timestamp options into proto format.
   *
   * @private
   * @static
   *
   * @param {TimestampBounds} options The user supplied options.
   * @returns {object}
   */
  static encodeTimestampBounds(
    options: TimestampBounds,
  ): spannerClient.spanner.v1.TransactionOptions.IReadOnly {
    const readOnly: spannerClient.spanner.v1.TransactionOptions.IReadOnly = {};
    const {returnReadTimestamp = true} = options;

    if (options.minReadTimestamp instanceof PreciseDate) {
      readOnly.minReadTimestamp = (
        options.minReadTimestamp as PreciseDate
      ).toStruct();
    }

    if (options.readTimestamp instanceof PreciseDate) {
      readOnly.readTimestamp = (
        options.readTimestamp as PreciseDate
      ).toStruct();
    }

    if (typeof options.maxStaleness === 'number') {
      readOnly.maxStaleness = codec.convertMsToProtoTimestamp(
        options.maxStaleness as number,
      );
    }

    if (typeof options.exactStaleness === 'number') {
      readOnly.exactStaleness = codec.convertMsToProtoTimestamp(
        options.exactStaleness as number,
      );
    }

    // If we didn't detect a convenience format, we'll just assume that
    // they passed in a protobuf timestamp.
    if (isEmpty(readOnly)) {
      Object.assign(readOnly, options);
    }

    readOnly.returnReadTimestamp = returnReadTimestamp;
    return readOnly;
  }

  /**
   * Encodes convenience options `param` and `types` into the proto formatted.
   *
   * @private
   * @static
   *
   * @param {ExecuteSqlRequest} request The SQL request.
   * @returns {object}
   */
  static encodeParams(
    request: ExecuteSqlRequest,
    options?: {preEncodedParams?: boolean},
  ) {
    if (
      !request.params &&
      !request.types &&
      !(options?.preEncodedParams && request.paramTypes)
    ) {
      return {
        params: {fields: {}},
        paramTypes: {},
      };
    }

    const isUuidUntyped = codec.isUuidUntypedEnv();
    const typeMap = Object.assign({}, request.types);

    const params: p.IStruct = {
      fields: {},
    };
    const paramTypes: {[field: string]: spannerClient.spanner.v1.Type} =
      options?.preEncodedParams ? Object.assign({}, request.paramTypes) : {};

    if (options?.preEncodedParams) {
      params.fields = Object.assign({}, request.params?.fields);
    } else if (request.params) {
      const fields = {};

      Object.keys(request.params).forEach(param => {
        const value = request.params![param];

        if (!typeMap[param]) {
          typeMap[param] = codec.getType(value, isUuidUntyped);
        }
        fields[param] = codec.encode(value);
      });

      params.fields = fields;
    }

    if (!isEmpty(typeMap)) {
      Object.keys(typeMap).forEach(param => {
        const type = typeMap[param];
        if (isUuidUntyped) {
          const typeObject = codec.createTypeObject(type);
          if (
            (type.child &&
              typeObject.code === 'ARRAY' &&
              typeObject.arrayElementType?.code !== 'TYPE_CODE_UNSPECIFIED') ||
            (!type.child && typeObject.code !== 'TYPE_CODE_UNSPECIFIED')
          ) {
            paramTypes[param] = typeObject;
          }
        } else {
          paramTypes[param] = codec.createTypeObject(type);
        }
      });
    }

    return {params, paramTypes};
  }

  /**
   * Get directed read options
   * @private
   * @param {google.spanner.v1.IDirectedReadOptions} directedReadOptions Request directedReadOptions object.
   */
  protected _getDirectedReadOptions(
    directedReadOptions:
      google.spanner.v1.IDirectedReadOptions | null | undefined,
  ) {
    if (
      !directedReadOptions &&
      this._getSpanner().directedReadOptions &&
      this._options.readOnly
    ) {
      return this._getSpanner().directedReadOptions;
    }

    return directedReadOptions;
  }

  /**
   * Update transaction properties from the response.
   *
   * @private
   *
   * @param {spannerClient.spanner.v1.ITransaction} resp Response object.
   */
  protected _update(
    resp: spannerClient.spanner.v1.ITransaction,
    span: Span,
    releaseWaiters = true,
  ): void {
    if (!hasTransactionId(resp)) {
      return;
    }
    const {id, readTimestamp} = resp;

    this.id = id;
    this.metadata = resp;
    this._firstStatementFailed = false;
    this._firstStatementError = null;
    this._inlineBeginAbortedError = null;

    span.addEvent('Transaction Creation Done', {id: this.id.toString()});

    if (readTimestamp) {
      this.readTimestampProto = readTimestamp;
      this.readTimestamp = new PreciseDate(readTimestamp as DateStruct);
    }
    if (releaseWaiters) {
      this._releaseWaitingRequests();
    }
  }

  /**
   * Wraps `makeRequest` so only the first statement sends an inline begin, and
   * parallel statements wait for the transaction ID.
   *
   * Ownership is claimed when the stream is actually read (not when created),
   * so an unread stream does not block other statements. If the first
   * statement fails without starting a transaction, waiting and later
   * statements fail immediately instead of starting a new transaction.
   *
   * @param makeRequest
   * @param onAbortIntercepted Optional cleanup called to close open spans when
   *     callback-mode `runTransaction` intercepts a retryable error.
   * @private
   */
  private _wrapWithIdWaiter(
    makeRequest: (resumeToken?: ResumeToken) => Readable,
    onAbortIntercepted?: (err: grpc.ServiceError) => void,
  ): {
    makeRequest: (resumeToken?: ResumeToken) => Readable;
    releaseInlineBeginOwnership: () => boolean;
  } {
    let ownsInlineBegin = false;
    const releaseInlineBeginOwnership = (): boolean => {
      if (!ownsInlineBegin) {
        return false;
      }
      ownsInlineBegin = false;
      return true;
    };

    return {
      releaseInlineBeginOwnership,
      makeRequest: (resumeToken?: ResumeToken): Readable => {
        if (this.id) {
          return makeRequest(resumeToken);
        }
        const precondition = this._checkInlineBeginPreconditions();
        if (precondition.kind === 'intercepted') {
          onAbortIntercepted?.(precondition.error);
          precondition.interceptor(precondition.error);
          return createSilentDestroyedStream();
        }
        if (precondition.kind === 'failed') {
          const failedStream = new PassThrough({objectMode: true});
          markNonRetryableRequestStream(failedStream);
          failedStream.destroy(precondition.error);
          return failedStream;
        }
        if (ownsInlineBegin || !this._inlineBeginStarted) {
          ownsInlineBegin = true;
          this._inlineBeginStarted = true;
          return makeRequest(resumeToken);
        }

        const waitingRequests = this._waitingRequests;
        let innerStream: Readable | null = null;

        const waiter = (err?: Error) => {
          if (err) {
            if (this._abortInterceptor && isRetryableTransactionError(err)) {
              const abortedError = err as grpc.ServiceError;
              onAbortIntercepted?.(abortedError);
              this._abortInterceptor(abortedError);
              streamProxy.on('error', () => {});
              streamProxy.destroy();
              return;
            }
            markNonRetryableRequestStream(streamProxy);
            streamProxy.destroy(err);
            return;
          }
          innerStream = makeRequest(resumeToken);
          innerStream
            .on('error', streamErr => {
              if (!streamProxy.destroyed) {
                streamProxy.destroy(streamErr);
              }
            })
            .pipe(streamProxy);
        };

        const streamProxy = new PassThrough({
          objectMode: true,
          destroy(err, callback) {
            const waiterIndex = waitingRequests.indexOf(waiter);
            if (waiterIndex !== -1) {
              waitingRequests.splice(waiterIndex, 1);
            }
            if (innerStream) {
              innerStream.unpipe(streamProxy);
              innerStream.on('error', () => {});
              if (!innerStream.destroyed) {
                innerStream.destroy();
              }
            }
            callback(err);
          },
        });

        waitingRequests.push(waiter);
        return streamProxy;
      },
    };
  }

  _releaseWaitingRequests(err?: Error) {
    while (this._waitingRequests.length > 0) {
      const request = this._waitingRequests.shift();
      request?.(err ? cloneError(err) : undefined);
    }
  }

  /**
   * Gets the Spanner object
   *
   * @private
   *
   * @returns {Spanner}
   */
  protected _getSpanner(): Spanner {
    return (this.session?.parent as Database)?.parent?.parent as Spanner;
  }
}

/*! Developer Documentation
 *
 * All async methods (except for streams) return a Promise in the event
 * that a callback is omitted.
 */
promisifyAll(Snapshot, {
  exclude: ['configureTagOptions', 'end'],
});

/**
 * Never use DML class directly. Instead, it should be extended upon
 * if a class requires DML capabilities.
 *
 * @private
 * @class
 */
export class Dml extends Snapshot {
  /**
   * @typedef {array} RunUpdateResponse
   * @property {number} 0 Affected row count.
   */
  /**
   * @callback RunUpdateCallback
   * @param {?Error} err Request error, if any.
   * @param {number} rowCount Affected row count.
   */
  /**
   * Execute a DML statement and get the affected row count.
   *
   * @private
   *
   * @see {@link Transaction#run}
   *
   * @param {string|object} query A DML statement or
   *     [`ExecuteSqlRequest`](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.ExecuteSqlRequest)
   *     object.
   * @param {object} [query.params] A map of parameter name to values.
   * @param {object} [query.types] A map of parameter types.
   * @param {RunUpdateCallback} [callback] Callback function.
   * @returns {Promise<RunUpdateResponse>}
   */
  runUpdate(query: string | ExecuteSqlRequest): Promise<RunUpdateResponse>;
  runUpdate(
    query: string | ExecuteSqlRequest,
    callback: RunUpdateCallback,
  ): void;
  runUpdate(
    query: string | ExecuteSqlRequest,
    callback?: RunUpdateCallback,
  ): void | Promise<RunUpdateResponse> {
    if (typeof query === 'string') {
      query = {sql: query} as ExecuteSqlRequest;
    }

    return startTrace(
      'Dml.runUpdate',
      {
        ...this._traceConfig,
        transactionTag: this.requestOptions?.transactionTag,
        ...getQueryTraceConfig(query),
      },
      span => {
        this.run(
          query,
          (
            err: null | grpc.ServiceError,
            rows: Rows,
            stats: spannerClient.spanner.v1.ResultSetStats,
          ) => {
            let rowCount = 0;

            if (stats && stats.rowCount) {
              rowCount = Math.floor(stats[stats.rowCount] as number);
            }

            if (err) {
              setSpanError(span, err);
            }

            span.end();
            callback!(err, rowCount);
          },
        );
      },
    );
  }
}

/*! Developer Documentation
 *
 * All async methods (except for streams) return a Promise in the event
 * that a callback is omitted.
 */
promisifyAll(Dml);

/**
 * This type of transaction is the only way to write data into Cloud Spanner.
 * These transactions rely on pessimistic locking and, if necessary, two-phase
 * commit. Locking read-write transactions may abort, requiring the application
 * to retry.
 *
 * Calling either {@link Transaction#commit} or {@link Transaction#rollback}
 * signals that the transaction is finished and no further requests will be
 * made. If for some reason you decide not to call one of the aformentioned
 * methods, call {@link Transaction#end} to release the underlying
 * {@link Session}.
 *
 * Running a transaction via {@link Database#runTransaction} or
 * {@link Database#runTransactionAsync} automatically re-runs the
 * transaction on `ABORTED` errors.
 *
 * {@link Database#getTransaction} returns a plain {@link Transaction}
 * object, requiring the user to retry manually.
 *
 * @class
 * @extends Snapshot
 *
 * @param {Session} session The parent Session object.
 *
 * @example
 * ```
 * const {Spanner} = require('@google-cloud/spanner');
 * const spanner = new Spanner();
 *
 * const instance = spanner.instance('my-instance');
 * const database = instance.database('my-database');
 *
 * database.runTransaction(function(err, transaction) {
 *   // The `transaction` object is ready for use.
 * });
 *
 * ```
 * @example To manually control retrying the transaction, use the
 * `getTransaction` method.
 * ```
 * database.getTransaction(function(err, transaction) {
 *   // The `transaction` object is ready for use.
 * });
 * ```
 */
export class Transaction extends Dml {
  commitTimestamp?: PreciseDate;
  commitTimestampProto?: spannerClient.protobuf.ITimestamp;
  private _queuedMutations: spannerClient.spanner.v1.Mutation[];
  private _retryCommit: Boolean;

  /**
   * Timestamp at which the transaction was committed. Will be populated once
   * {@link Transaction#commit} is called.
   *
   * @name Transaction#commitTimestamp
   * @type {?external:PreciseDate}
   */
  /**
   * The protobuf version of {@link Transaction#commitTimestamp}. This is useful
   * if you require microsecond precision.
   *
   * @name Transaction#commitTimestampProto
   * @type {?google.protobuf.Timestamp}
   */
  /**
   * Execute a DML statement and get the affected row count.
   *
   * @name Transaction#runUpdate
   *
   * @see {@link Transaction#run}
   *
   * @param {string|object} query A DML statement or
   *     [`ExecuteSqlRequest`](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.ExecuteSqlRequest)
   *     object.
   * @param {object} [query.params] A map of parameter name to values.
   * @param {object} [query.types] A map of parameter types.
   * @param {RunUpdateCallback} [callback] Callback function.
   * @returns {Promise<RunUpdateResponse>}
   *
   * @example
   * ```
   * const query = 'UPDATE Account SET Balance = 1000 WHERE Key = 1';
   *
   * transaction.runUpdate(query, (err, rowCount) => {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   * });
   * ```
   */
  constructor(
    session: Session,
    options = {} as spannerClient.spanner.v1.TransactionOptions.ReadWrite,
    queryOptions?: IQueryOptions,
    requestOptions?: Pick<IRequestOptions, 'transactionTag'>,
  ) {
    super(session, undefined, queryOptions);

    this._queuedMutations = [];
    this._options = {readWrite: options};
    this._options.isolationLevel = IsolationLevel.ISOLATION_LEVEL_UNSPECIFIED;
    this.requestOptions = requestOptions;
    this._retryCommit = false;
    if (this._getSpanner()?.routeToLeaderEnabled) {
      addLeaderAwareRoutingHeader(this.commonHeaders_);
    }
  }

  /**
   * @typedef {error} BatchUpdateError
   * @property {number} code gRPC status code.
   * @property {?object} metadata gRPC metadata.
   * @property {number[]} rowCounts The affected row counts for any DML
   *     statements that were executed successfully before this error occurred.
   */
  /**
   * @typedef {object} BatchUpdateOptions
   * @property {object} [gaxOptions] Request configuration options,
   *     See {@link https://googleapis.dev/nodejs/google-gax/latest/interfaces/CallOptions.html|CallOptions}
   *     for more details.
   * @property {google.spanner.v1.IRequestOptions} [requestOptions] The request options to include
   *     with the commit request.
   */
  /**
   * @typedef {array} BatchUpdateResponse
   * @property {number[]} 0 Affected row counts.
   * @property {object} 1 The full API response.
   */
  /**
   * @callback BatchUpdateCallback
   * @param {?BatchUpdateError} err Request error, if any.
   * @param {number[]} rowCounts Affected row counts.
   * @param {object} apiResponse The full API response.
   */
  /**
   * Execute a series of DML statements and get the affected row counts.
   *
   * If any of the DML statements fail, the returned error will contain a list
   * of results for all successfully executed statements.
   *
   * @param {string[]|object[]} query A DML statement or
   *     [`ExecuteSqlRequest`](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.ExecuteSqlRequest)
   *     object.
   * @param {object} [query.params] A map of parameter name to values.
   * @param {object} [query.types] A map of parameter types.
   * @param {object} [gaxOptions] Request configuration options,
   *     See {@link https://googleapis.dev/nodejs/google-gax/latest/interfaces/CallOptions.html|CallOptions}
   *     for more details.
   * @param {BatchUpdateOptions} [options] Options for configuring the request.
   * @param {RunUpdateCallback} [callback] Callback function.
   * @returns {Promise<RunUpdateResponse>}
   *
   * @example
   * ```
   * const queries = [
   *   {
   *     sql: 'INSERT INTO MyTable (Key, Value) VALUES (@key, @value)',
   *     params: {key: 'my-key', value: 'my-value'},
   *   },
   *   {
   *     sql: 'UPDATE MyTable t SET t.Value = @value WHERE t.KEY = @key',
   *     params: {key: 'my-other-key', value: 'my-other-value'}
   *   }
   * ];
   *
   * transaction.batchUpdate(queries, (err, rowCounts, apiResponse) => {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   * });
   *
   * ```
   * @example If the callback is omitted, we'll return a Promise.
   * ```
   * const [rowCounts, apiResponse] = await transaction.batchUpdate(queries);
   * ```
   */
  batchUpdate(
    queries: Array<string | Statement>,
    options?: BatchUpdateOptions | CallOptions,
  ): Promise<BatchUpdateResponse>;
  batchUpdate(
    queries: Array<string | Statement>,
    callback: BatchUpdateCallback,
  ): void;
  batchUpdate(
    queries: Array<string | Statement>,
    options: BatchUpdateOptions | CallOptions,
    callback: BatchUpdateCallback,
  ): void;
  batchUpdate(
    queries: Array<string | Statement>,
    optionsOrCallback?: BatchUpdateOptions | CallOptions | BatchUpdateCallback,
    cb?: BatchUpdateCallback,
  ): Promise<BatchUpdateResponse> | void {
    const options =
      typeof optionsOrCallback === 'object' ? optionsOrCallback : {};
    const callback =
      typeof optionsOrCallback === 'function' ? optionsOrCallback : cb!;
    const gaxOpts =
      'gaxOptions' in options
        ? (options as BatchUpdateOptions).gaxOptions
        : options;

    if (!Array.isArray(queries) || !queries.length) {
      const rowCounts: number[] = [];
      const error = new Error('batchUpdate requires at least 1 DML statement.');
      const batchError: BatchUpdateError = Object.assign(error, {
        code: 3, // invalid argument
        rowCounts,
      }) as BatchUpdateError;
      callback!(batchError, rowCounts);
      return;
    }

    const statements: spannerClient.spanner.v1.ExecuteBatchDmlRequest.IStatement[] =
      queries.map(query => {
        if (typeof query === 'string') {
          return {sql: query};
        }
        const {sql} = query;
        const {params, paramTypes} = Snapshot.encodeParams(query);
        return {sql, params, paramTypes};
      });

    const requestOptionsWithTag = this.configureTagOptions(
      false,
      this.requestOptions?.transactionTag ?? undefined,
      (options as BatchUpdateOptions).requestOptions,
    );
    const seqno = this._seqno++;

    const traceConfig: traceConfig = {
      ...this._traceConfig,
      transactionTag: requestOptionsWithTag?.transactionTag,
      requestTag: (options as BatchUpdateOptions)?.requestOptions?.requestTag,
    };

    const executeBatchDml = (span: Span, ownsInlineBegin: boolean) => {
      const transaction: spannerClient.spanner.v1.ITransactionSelector = {};
      if (this.id) {
        transaction.id = this.id as Uint8Array;
      } else {
        transaction.begin = this._options;
      }

      if (!this.id && this._options.readWrite) {
        this._setPreviousTransactionId(transaction);
      }

      const reqOpts: spannerClient.spanner.v1.ExecuteBatchDmlRequest = {
        session: this.session.formattedName_!,
        requestOptions: requestOptionsWithTag,
        transaction,
        seqno,
        statements,
      } as spannerClient.spanner.v1.ExecuteBatchDmlRequest;

      const database = this.session.parent as Database;
      const headers = injectRequestIDIntoHeaders(
        this.commonHeaders_,
        this.session,
        nextNthRequest(database),
        1,
      );

      this.request(
        {
          client: 'SpannerClient',
          method: 'executeBatchDml',
          reqOpts,
          gaxOpts,
          headers: headers,
        },
        (
          err: null | grpc.ServiceError,
          resp: spannerClient.spanner.v1.ExecuteBatchDmlResponse,
        ) => {
          let batchUpdateError: BatchUpdateError;

          if (err) {
            const rowCounts: number[] = [];
            const baseError = cloneError(err);
            batchUpdateError = Object.assign(err, {rowCounts});
            this._handleStatementError(baseError, ownsInlineBegin);
            setSpanError(span, batchUpdateError);
            span.end();
            callback!(batchUpdateError, rowCounts, resp);
            return;
          }

          this._updatePrecommitToken(resp);

          const {resultSets, status} = resp;
          const isStatusAborted = status?.code === grpc.status.ABORTED;
          for (const resultSet of resultSets) {
            if (!this.id && hasTransactionId(resultSet.metadata?.transaction)) {
              this._update(
                resultSet.metadata.transaction,
                span,
                !isStatusAborted,
              );
            }
          }
          const rowCounts: number[] = resultSets.map(({stats}) => {
            return (
              (stats &&
                Number(
                  stats[
                    (stats as spannerClient.spanner.v1.ResultSetStats).rowCount!
                  ],
                )) ||
              0
            );
          });

          if (status && status.code !== 0) {
            const baseError = Object.assign(new Error(status.message!), {
              code: status.code,
              metadata: Transaction.extractKnownMetadata(status.details!),
            }) as grpc.ServiceError;
            batchUpdateError = Object.assign(cloneError(baseError), {
              rowCounts,
            }) as BatchUpdateError;
            if (!this.id) {
              this._handleStatementError(baseError, ownsInlineBegin);
            } else if (isStatusAborted) {
              this._inlineBeginStarted = false;
              this._releaseWaitingRequests(baseError);
            }
            setSpanError(span, batchUpdateError);
            if (this._abortInterceptor && isStatusAborted) {
              span.end();
              this._abortInterceptor(batchUpdateError);
              return;
            }
          } else if (!this.id) {
            this._recoverInlineBegin(ownsInlineBegin);
          }

          span.end();
          callback!(batchUpdateError!, rowCounts, resp);
        },
      );
    };

    return startTrace('Transaction.batchUpdate', traceConfig, span => {
      if (this.id || !this._options.readWrite) {
        executeBatchDml(span, false);
        return;
      }
      if (
        this._coordinatePendingInlineBegin(
          span,
          err =>
            callback!(
              err as BatchUpdateError,
              (err as BatchUpdateError).rowCounts,
            ),
          () => executeBatchDml(span, false),
          {transformError: err => toBatchUpdateError(err, [])},
        )
      ) {
        return;
      }
      this._inlineBeginStarted = true;
      executeBatchDml(span, true);
    });
  }

  private static extractKnownMetadata(
    details: IAny[],
  ): grpc.Metadata | undefined {
    if (details && typeof details[Symbol.iterator] === 'function') {
      const metadata = new grpc.Metadata();
      for (const detail of details) {
        if (detail.type_url === RETRY_INFO_TYPE && detail.value) {
          metadata.add(RETRY_INFO_BIN, detail.value as string);
        }
      }
      return metadata;
    }
    return undefined;
  }

  /**
   * This method updates the _queuedMutations property of the transaction.
   *
   * @public
   *
   * @param {spannerClient.spanner.v1.Mutation[]} [mutation]
   */
  setQueuedMutations(mutation: spannerClient.spanner.v1.Mutation[]): void {
    this._queuedMutations = mutation;
  }

  /**
   * @typedef {object} CommitOptions
   * @property {google.spanner.v1.IRequestOptions} requestOptions The request options to include
   *     with the commit request.
   * @property {boolean} returnCommitStats Include statistics related to the
   *     transaction in the {@link CommitResponse}.
   * @property {spannerClient.proto.IDuration} maxCommitDelay Maximum amount
   *     of delay the commit is willing to incur in order to improve
   *     throughput. Value should be between 0ms and 500ms.
   * @property {object} [gaxOptions] The request configuration options,
   *     See {@link https://googleapis.dev/nodejs/google-gax/latest/interfaces/CallOptions.html|CallOptions}
   *     for more details.
   */
  /**
   * @typedef {object} CommitResponse
   * @property {google.protobuf.Timestamp} commitTimestamp The transaction
   *     commit timestamp.
   * @property {google.spanner.v1.CommitResponse.ICommitStats|null} commitStats
   *     The statistics about this commit. Only populated if requested in
   *     {@link CommitOptions}.
   */
  /**
   * @typedef {array} CommitPromiseResponse
   * @property {CommitResponse} 0 The commit response.
   */
  /**
   * @callback CommitCallback
   * @param {?Error} error Request error, if any.
   * @param {CommitResponse} apiResponse The full API response.
   */
  /**
   * Commit the transaction.
   *
   * Wrapper around {@link v1.SpannerClient#commit}.
   *
   * @see {@link v1.SpannerClient#commit}
   * @see [Commit API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.Spanner.Commit)
   *
   * @param {CommitOptions} [options] Options for configuring the request.
   * @param {CommitCallback} [callback] Callback function.
   * @returns {Promise<CommitPromiseResponse>}
   *
   * @example
   * ```
   * database.runTransaction(function(err, transaction) {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   *
   *   // Queue a mutation (note that there is no callback passed to `insert`).
   *   transaction.insert('Singers', {
   *     SingerId: 'Id3b',
   *     Name: 'Joe West'
   *   });
   *
   *   // Commit the transaction.
   *   transaction.commit(function(err, apiResponse) {
   *     if (!err) {
   *       // Get the commit timestamp on successful commits.
   *       const {commitTimestamp} = apiResponse;
   *     }
   *   });
   * });
   * ```
   */
  commit(options?: CommitOptions | CallOptions): Promise<CommitResponse>;
  commit(callback: CommitCallback): void;
  commit(options: CommitOptions | CallOptions, callback: CommitCallback): void;
  commit(
    optionsOrCallback?: CommitOptions | CallOptions | CommitCallback,
    cb?: CommitCallback,
  ): void | Promise<CommitResponse> {
    const options =
      typeof optionsOrCallback === 'object' ? optionsOrCallback : {};
    const callback =
      typeof optionsOrCallback === 'function' ? optionsOrCallback : cb!;
    let gaxOpts =
      'gaxOptions' in options ? (options as CommitOptions).gaxOptions : options;

    const mutations = this._queuedMutations;
    const session = this.session.formattedName_!;
    const precommitToken = this._latestPreCommitToken;
    const requestOptions = (options as CommitOptions).requestOptions;
    const reqOpts: CommitRequest = {
      mutations,
      session,
      requestOptions,
      precommitToken,
    };

    return startTrace(
      'Transaction.commit',
      {
        transactionTag: this.requestOptions?.transactionTag,
        ...this._traceConfig,
      },
      span => {
        if (!this._prepareCommitTransaction(reqOpts, options, span, callback)) {
          return;
        }

        if (
          'returnCommitStats' in options &&
          (options as CommitOptions).returnCommitStats
        ) {
          reqOpts.returnCommitStats = (
            options as CommitOptions
          ).returnCommitStats;
        }
        if (
          'maxCommitDelay' in options &&
          (options as CommitOptions).maxCommitDelay
        ) {
          reqOpts.maxCommitDelay = (options as CommitOptions).maxCommitDelay;
        }
        reqOpts.requestOptions = Object.assign(
          requestOptions || {},
          this.requestOptions,
        );

        span.addEvent('Starting Commit');

        const database = this.session.parent as Database;
        if (this._affinityKey) {
          if (!gaxOpts || Object.keys(gaxOpts).length === 0) {
            gaxOpts = this._unbindGaxOpts as any;
          } else {
            gaxOpts = injectGaxOpt(gaxOpts, 'unbind', true);
          }
        }

        this.request(
          {
            client: 'SpannerClient',
            method: 'commit',
            reqOpts,
            gaxOpts,
            headers: injectRequestIDIntoHeaders(
              this.commonHeaders_,
              this.session,
              nextNthRequest(database),
              1,
            ),
          },
          (
            err: null | Error,
            resp: spannerClient.spanner.v1.ICommitResponse,
          ) => {
            if (
              resp &&
              'MultiplexedSessionRetry' in resp &&
              !this._retryCommit
            ) {
              this._retryCommit = true;
              this._updatePrecommitToken(resp);
              return this.commit(options, callback);
            }

            this.end();

            if (err) {
              span.addEvent('Commit failed');
              setSpanError(span, err);
            } else {
              span.addEvent('Commit Done');
            }

            if (resp && resp.commitTimestamp) {
              this.commitTimestampProto = resp.commitTimestamp;
              this.commitTimestamp = new PreciseDate(
                resp.commitTimestamp as DateStruct,
              );
            }
            err = Transaction.decorateCommitError(
              err as ServiceError,
              mutations,
            );

            span.end();
            callback!(err as ServiceError | null, resp);
          },
        );
      },
    );
  }

  /**
   * Populates `reqOpts` with the transaction selector for `commit()`.
   *
   * Returns `true` when `reqOpts` is ready to send the Commit RPC right away
   * (either with `this.id` or `singleUseTransaction`), or `false` when the
   * commit was already handled (failed fast, queued behind an in-flight inline
   * begin, or deferred until `begin()` completes).
   *
   * @private
   */
  private _prepareCommitTransaction(
    reqOpts: CommitRequest,
    options: CommitOptions | CallOptions,
    span: Span,
    callback: CommitCallback,
  ): boolean {
    if (this.id) {
      reqOpts.transactionId = this.id as Uint8Array;
      return true;
    }

    const commitWithSpan = () => {
      this.commit(options, (commitErr, resp) => {
        if (commitErr) {
          setSpanError(span, commitErr);
        }
        span.end();
        callback(commitErr, resp);
      });
    };

    if (
      this._coordinatePendingInlineBegin(
        span,
        err => callback(err, null),
        commitWithSpan,
      )
    ) {
      return false;
    }

    if (!this._useInRunner) {
      reqOpts.singleUseTransaction = this._options;
      return true;
    }

    this._setMutationKey(this._queuedMutations);
    this.begin()
      .then(() => {
        commitWithSpan();
        return null;
      })
      .catch(err => {
        setSpanError(span, err);
        span.end();
        callback(err, null);
      });
    return false;
  }

  /**
   * Decorates an error returned by a commit with additional information for
   * specific known errors.
   * @param err the error to check and decorate with additional information if possible
   * @param mutations the mutations included in the commit request
   * @private
   */
  private static decorateCommitError(
    err: null | ServiceError,
    mutations: spannerClient.spanner.v1.Mutation[],
  ): null | Error {
    if (!err) {
      return err;
    }
    if (err.code === Status.FAILED_PRECONDITION) {
      const mismatchErr = Transaction.decoratePossibleJsonMismatchError(
        err,
        mutations,
      );
      if (mismatchErr) {
        return mismatchErr;
      }
    }
    return err;
  }

  /**
   * Decorates an error returned by a commit with additional information if the
   * error was returned because the application tried to insert an array of
   * objects into a JSON column. An array of objects will by default be encoded
   * as ARRAY<JSON>, but can also be interpreted as JSON. An application must
   * specify a top-level array of objects that should be inserted into a JSON
   * column as a string instead of as an array of objects.
   * @param err the error returned by the commit RPC
   * @param mutations the mutations included in the commit request
   * @private
   */
  private static decoratePossibleJsonMismatchError(
    err: ServiceError,
    mutations: spannerClient.spanner.v1.Mutation[],
  ): null | ServiceError {
    const errorMessage =
      /Invalid value for column (?<column>.+) in table (?<table>.+): Expected JSON./;
    const found = err.message && err.message.match(errorMessage);
    if (found && found.groups) {
      const table = found.groups.table;
      const column = found.groups.column;
      for (const mutation of mutations) {
        const write =
          mutation.insert ||
          mutation.update ||
          mutation.insertOrUpdate ||
          mutation.replace;
        if (write && write.table === table) {
          const index = write.columns?.indexOf(column);
          if (index && index > -1 && write.values) {
            for (const row of write.values) {
              if (
                row.values?.length &&
                row.values.length > index &&
                row.values[index].listValue
              ) {
                // If the value is an array, the client library also encoded it as
                // an array. Inserting an array into a JSON column is not possible,
                // although if it is encoded as a string containing a top-level JSON
                // array it will work.
                const additionalMessage =
                  'The value is an array. Convert the value to a JSON string containing an array instead in order to insert it into a JSON column. Example: `[{"key": "value 1"}, {"key": "value 2"}]` instead of [{key: "value 1"}, {key: "value 2"}]';
                return {
                  code: err.code,
                  details: `${err.details} ${additionalMessage}`,
                  message: `${err.message} ${additionalMessage}`,
                  metadata: err.metadata,
                  name: err.name,
                  stack: err.stack,
                };
              }
            }
          }
        }
      }
    }
    return null;
  }

  /**
   * Delete rows from a table.
   *
   * @see [Commit API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.Spanner.Commit)
   *
   * @param {string} table The name of the table.
   * @param {array} keys The keys for the rows to delete. If using a
   *     composite key, provide an array within this array. See the example
   * below.
   *
   * @example
   * ```
   * const keys = ['Id1', 'Id2', 'Id3'];
   *
   * database.runTransaction(function(err, transaction) {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   *
   *   // Queue this mutation until later calling `commit`.
   *   // Note that a callback is not passed to `deleteRows`.
   *   transaction.deleteRows('Singers', keys);
   *
   *   // Commit the transaction.
   *   transaction.commit(function(err) {
   *     if (!err) {
   *       // The rows were deleted successfully.
   *     }
   *   });
   * });
   *
   * ```
   * @example Provide an array for `keys` to delete rows with a
   * composite key.
   * ```
   * const keys = [
   *   [
   *     'Id1',
   *     'Name1'
   *   ],
   *   [
   *     'Id2',
   *     'Name2'
   *   ]
   * ];
   * ```
   */
  deleteRows(table: string, keys: Key[]): void {
    this._queuedMutations.push(buildDeleteMutation(table, keys));
  }

  /**
   * Insert rows of data into this table.
   *
   * @see [Commit API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.Spanner.Commit)
   *
   * @param {string} table The name of the table.
   * @param {object|object[]} rows A map of names to values of data to insert
   *     into this table.
   *
   * @example
   * ```
   * const row = {
   *   SingerId: 'Id3',
   *   Name: 'Eddie Wilson'
   * };
   *
   * database.runTransaction(function(err, transaction) {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   *
   *   // Queue this mutation until later calling `commit`.
   *   // Note that a callback is not passed to `insert`.
   *   transaction.insert('Singers', row);
   *
   *   // Commit the transaction.
   *   transaction.commit(function(err) {
   *     if (!err) {
   *       // The row was inserted successfully.
   *     }
   *   });
   * });
   *
   * ```
   * @example Multiple rows can be inserted at once.
   * ```
   * const row2 = {
   *   SingerId: 'Id3b',
   *   Name: 'Joe West'
   * };
   *
   * database.runTransaction(function(err, transaction) {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   *
   *   // Queue multiple mutations until later calling `commit`.
   *   // Note that a callback is not passed to `insert`.
   *   transaction.insert('Singers', [
   *     row,
   *     row2
   *   ]);
   *
   *   // Commit the transaction.
   *   transaction.commit(function(err) {
   *     if (!err) {
   *       // The rows were inserted successfully.
   *     }
   *   });
   * });
   * ```
   */
  insert(table: string, rows: object | object[]): void {
    this._mutate('insert', table, rows);
  }

  /**
   * Queue a send mutation.
   *
   * @param {string} queue The name of the queue.
   * @param {Key} key The key of the message to send.
   * @param {QueueSendOptions} [options] Options for the send mutation.
   */
  queueSend(queue: string, key: Key, options?: QueueSendOptions): void {
    this._queuedMutations.push(buildSendMutation(queue, key, options));
  }

  /**
   * Queue an ack mutation.
   *
   * @param {string} queue The name of the queue.
   * @param {Key} key The key of the message to ack.
   * @param {QueueAckOptions} [options] Options for the ack mutation.
   */
  queueAck(queue: string, key: Key, options?: QueueAckOptions): void {
    this._queuedMutations.push(buildAckMutation(queue, key, options));
  }

  /**
   * Replace rows of data within a table.
   *
   * @see [Commit API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.Spanner.Commit)
   *
   * @param {string} table The table to read from.
   * @param {object|object[]} rows A map of names to values of data to insert
   *     into this table.
   *
   * @example
   * ```
   * const row = {
   *   SingerId: 'Id3',
   *   Name: 'Joe West'
   * };
   *
   * database.runTransaction(function(err, transaction) {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   *
   *   // Queue this mutation until later calling `commit`.
   *   // Note that a callback is not passed to `replace`.
   *   transaction.replace('Singers', row);
   *
   *   // Commit the transaction.
   *   transaction.commit(function(err) {
   *     if (!err) {
   *       // The row was replaced successfully.
   *     }
   *   });
   * });
   * ```
   */
  replace(table: string, rows: object | object[]): void {
    this._mutate('replace', table, rows);
  }

  /**
   * Roll back a transaction, releasing any locks it holds. It is a good idea to
   * call this for any transaction that includes one or more queries that you
   * decide not to commit.
   *
   * Wrapper around {@link v1.SpannerClient#rollback}.
   *
   * @see {@link v1.SpannerClient#rollback}
   * @see [Rollback API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.Spanner.Rollback)
   *
   * @param {object} [gaxOptions] Request configuration options,
   *     See {@link https://googleapis.dev/nodejs/google-gax/latest/interfaces/CallOptions.html|CallOptions}
   *     for more details.
   * @param {BasicCallback} [callback] Callback function.
   * @returns {Promise<BasicResponse>}
   *
   * @example
   * ```
   * database.runTransaction(function(err, transaction) {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   *
   *   transaction.rollback(function(err) {
   *     if (!err) {
   *       // Transaction rolled back successfully.
   *     }
   *   });
   * });
   * ```
   */
  rollback(gaxOptions?: CallOptions): Promise<void>;
  rollback(callback: spannerClient.spanner.v1.Spanner.RollbackCallback): void;
  rollback(
    gaxOptions: CallOptions,
    callback: spannerClient.spanner.v1.Spanner.RollbackCallback,
  ): void;
  rollback(
    gaxOptionsOrCallback?:
      CallOptions | spannerClient.spanner.v1.Spanner.RollbackCallback,
    cb?: spannerClient.spanner.v1.Spanner.RollbackCallback,
  ): void | Promise<void> {
    const gaxOpts =
      typeof gaxOptionsOrCallback === 'object' ? gaxOptionsOrCallback : {};
    const callback =
      typeof gaxOptionsOrCallback === 'function' ? gaxOptionsOrCallback : cb!;

    return startTrace('Transaction.rollback', this._traceConfig, span => {
      if (!this.id) {
        if (this._inlineBeginStarted && !this.ended) {
          this._waitingRequests.push(err => {
            if (
              this.ended &&
              err &&
              this._abortInterceptor &&
              isRetryableTransactionError(err)
            ) {
              span.end();
              this._abortInterceptor(err as grpc.ServiceError);
              return;
            }
            if (err || !this.id || this.ended) {
              span.addEvent('Transaction ID is unknown, nothing to rollback.');
              span.end();
              this.end();
              callback(null);
              return;
            }
            this._sendRollbackRequest(span, gaxOpts, callback);
          });
          return;
        }
        span.addEvent('Transaction ID is unknown, nothing to rollback.');
        span.end();
        this.end();
        callback(null);
        return;
      }
      this._sendRollbackRequest(span, gaxOpts, callback);
    });
  }

  private _sendRollbackRequest(
    span: Span,
    gaxOpts: CallOptions,
    callback: spannerClient.spanner.v1.Spanner.RollbackCallback,
  ): void {
    const session = this.session.formattedName_!;
    const transactionId = this.id!;
    const reqOpts: spannerClient.spanner.v1.IRollbackRequest = {
      session,
      transactionId,
    };

    if (this._affinityKey) {
      if (!gaxOpts || Object.keys(gaxOpts).length === 0) {
        gaxOpts = this._unbindGaxOpts as any;
      } else {
        gaxOpts = injectGaxOpt(gaxOpts, 'unbind', true);
      }
    }

    this.request(
      {
        client: 'SpannerClient',
        method: 'rollback',
        reqOpts,
        gaxOpts,
        headers: {...this.commonHeaders_},
      },
      (err: null | ServiceError) => {
        if (err) {
          setSpanError(span, err);
        }
        span.end();
        this.end();
        callback!(err);
      },
    );
  }

  /**
   * Update rows of data within a table.
   *
   * @see [Commit API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.Spanner.Commit)
   *
   * @param {string} table The table to read from.
   * @param {object|object[]} rows A map of names to values of data to insert
   *     into this table.
   *
   * @example
   * ```
   * const row = {
   *   SingerId: 'Id3',
   *   Name: 'Joe West'
   * };
   *
   * database.runTransaction(function(err, transaction) {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   *
   *   // Queue this mutation until later calling `commit`.
   *   // Note that a callback is not passed to `update`.
   *   transaction.update('Singers', row);
   *
   *   // Commit the transaction.
   *   transaction.commit(function(err) {
   *     if (!err) {
   *       // The row was updated successfully.
   *     }
   *   });
   * });
   * ```
   */
  update(table: string, rows: object | object[]): void {
    this._mutate('update', table, rows);
  }

  /**
   * Insert or update rows of data within a table.
   *
   * @see [Commit API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.Spanner.Commit)
   *
   * @param {string} table The table to read from.
   * @param {object|object[]} rows A map of names to values of data to insert
   *     into this table.
   *
   * @example
   * ```
   * const row = {
   *   SingerId: 'Id3',
   *   Name: 'Joe West'
   * };
   *
   * database.runTransaction(function(err, transaction) {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   *
   *   // Queue this mutation until later calling `commit`.
   *   // Note that a callback is not passed to `upsert`.
   *   transaction.upsert('Singers', row);
   *
   *   // Commit the transaction.
   *   transaction.commit(function(err) {
   *     if (!err) {
   *       // The row was updated or inserted successfully.
   *     }
   *   });
   * });
   * ```
   */
  upsert(table: string, rows: object | object[]): void {
    this._mutate('insertOrUpdate', table, rows);
  }

  /**
   * Formats the mutations.
   *
   * @see [Commit API Documentation](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.Spanner.Commit)
   *
   * @private
   *
   * @param {string} method CRUD method (insert, update, etc.).
   * @param {string} table Table to perform mutations in.
   * @param {object} rows Hash of key value pairs.
   */
  private _mutate(
    method: string,
    table: string,
    keyVals: object | object[],
  ): void {
    this._queuedMutations.push(buildMutation(method, table, keyVals));
  }

  /**
   * Takes a list of rows and returns all unique column names.
   *
   * @private
   *
   * @param {object[]} rows The rows.
   * @returns {string[]}
   */
  static getUniqueKeys(rows: object[]): string[] {
    const allKeys: string[] = [];
    rows.forEach(row => allKeys.push(...Object.keys(row)));
    const unique = new Set(allKeys);
    return Array.from(unique).sort();
  }

  /**
   * Mark transaction as started from the runner.
   */
  useInRunner(): void {
    this._useInRunner = true;
  }

  /**
   * Use optimistic concurrency control for the transaction.
   *
   * In this concurrency mode, operations during the execution phase, i.e.,
   * reads and queries, are performed without acquiring locks, and transactional
   * consistency is ensured by running a validation process in the commit phase
   * (when any needed locks are acquired). The validation process succeeds only
   * if there are no conflicting committed transactions (that committed
   * mutations to the read data at a commit timestamp after the read timestamp).
   *
   * @deprecated Set readLockMode through setReadWriteTransactionOptions instead.
   */
  useOptimisticLock(): void {
    this._options.readWrite!.readLockMode = ReadLockMode.OPTIMISTIC;
  }

  /**
   * Use option excludeTxnFromChangeStreams to exclude read/write transactions
   * from being tracked in change streams.
   *
   * Enabling this options to true will effectively disable change stream tracking
   * for a specified transaction, allowing read/write transaction to operate without being
   * included in change streams.
   */
  excludeTxnFromChangeStreams(): void {
    this._options.excludeTxnFromChangeStreams = true;
  }

  setReadWriteTransactionOptions(options: RunTransactionOptions) {
    /**
     * Set option excludeTxnFromChangeStreams=true to exclude read/write transactions
     * from being tracked in change streams.
     */
    if (options?.excludeTxnFromChangeStreams) {
      this._options.excludeTxnFromChangeStreams = true;
    }
    /**
     * Set isolation level.
     */
    this._options.isolationLevel = options?.isolationLevel
      ? options?.isolationLevel
      : this._getSpanner().defaultTransactionOptions.isolationLevel;

    /**
     * Set read lock mode.
     */
    this._options.readWrite!.readLockMode = options?.readLockMode
      ? options?.readLockMode
      : this._getSpanner().defaultTransactionOptions.readLockMode;
  }
}

/*! Developer Documentation
 *
 * All async methods (except for streams) return a Promise in the event
 * that a callback is omitted.
 */
promisifyAll(Transaction, {
  exclude: ['deleteRows', 'insert', 'replace', 'update', 'upsert'],
});

/**
 * Builds an array of protobuf Mutations from the given row(s).
 *
 * @param {string} method - CRUD method (insert, update, etc.).
 * @param {string} table - Table to perform mutations in.
 * @param {object | object[]} keyVals - Hash of key-value pairs representing the rows.
 * @returns {spannerClient.spanner.v1.Mutation} - The formatted mutation.
 * @throws {GoogleError} - If a row does not contain the correct number of columns.
 */
function buildMutation(
  method: string,
  table: string,
  keyVals: object | object[],
): spannerClient.spanner.v1.Mutation {
  const rows: object[] = toArray(keyVals);
  const columns = Transaction.getUniqueKeys(rows);

  const values = rows.map((row, index) => {
    const keys = Object.keys(row);
    const missingColumns = columns.filter(column => !keys.includes(column));

    if (missingColumns.length > 0) {
      throw new GoogleError(
        [
          `Row at index ${index} does not contain the correct number of columns.`,
          `Missing columns: ${JSON.stringify(missingColumns)}`,
        ].join('\n\n'),
      );
    }

    const values = columns.map(column => row[column]);
    return codec.convertToListValue(values);
  });

  const mutation: spannerClient.spanner.v1.IMutation = {
    [method]: {table, columns, values},
  };
  return mutation as spannerClient.spanner.v1.Mutation;
}

/**
 * Builds a delete mutation.
 *
 * @param {string} table - The name of the table.
 * @param {Key[]} keys - The keys for the rows to delete.
 * @returns {spannerClient.spanner.v1.Mutation} - The formatted delete mutation.
 */
function buildDeleteMutation(
  table: string,
  keys: Key[],
): spannerClient.spanner.v1.Mutation {
  const keySet: spannerClient.spanner.v1.IKeySet = {
    keys: toArray(keys).map(codec.convertToListValue),
  };
  const mutation: spannerClient.spanner.v1.IMutation = {
    delete: {table, keySet},
  };
  return mutation as spannerClient.spanner.v1.Mutation;
}

/**
 * Builds a send mutation.
 *
 * @param {string} queue - The name of the queue.
 * @param {Key} key - The key for the message.
 * @param {QueueSendOptions} [options] - Options for sending the message.
 * @returns {spannerClient.spanner.v1.Mutation} - The formatted send mutation.
 */
function buildSendMutation(
  queue: string,
  key: Key,
  options?: QueueSendOptions,
): spannerClient.spanner.v1.Mutation {
  const send: spannerClient.spanner.v1.Mutation.ISend = {
    queue,
    key: codec.convertToListValue(toArray(key)),
  };
  if (options) {
    if (options.payload !== undefined) {
      send.payload = codec.encode(options.payload);
    }
    if (options.deliverTime) {
      if (options.deliverTime instanceof Date) {
        send.deliverTime = codec.convertMsToProtoTimestamp(
          options.deliverTime.getTime(),
        );
      } else {
        send.deliverTime = options.deliverTime;
      }
    }
  }
  const mutation: spannerClient.spanner.v1.IMutation = {
    send,
  };
  return mutation as spannerClient.spanner.v1.Mutation;
}

/**
 * Builds an ack mutation.
 *
 * @param {string} queue - The name of the queue.
 * @param {Key} key - The key for the message.
 * @param {QueueAckOptions} [options] - Options for acking the message.
 * @returns {spannerClient.spanner.v1.Mutation} - The formatted ack mutation.
 */
function buildAckMutation(
  queue: string,
  key: Key,
  options?: QueueAckOptions,
): spannerClient.spanner.v1.Mutation {
  const ack: spannerClient.spanner.v1.Mutation.IAck = {
    queue,
    key: codec.convertToListValue(toArray(key)),
  };
  if (options && options.ignoreNotFound !== undefined) {
    ack.ignoreNotFound = options.ignoreNotFound;
  }
  const mutation: spannerClient.spanner.v1.IMutation = {
    ack,
  };
  return mutation as spannerClient.spanner.v1.Mutation;
}

/**
 * MutationSet represent a set of changes to be applied atomically to a Cloud Spanner
 * database with a {@link Transaction}.
 * Mutations are used to insert, update, upsert(insert or update), replace, or
 * delete rows within tables.
 *
 * Mutations are added to a {@link Transaction} and are not executed until the
 * transaction is committed via {@link Transaction#commit}.
 *
 * If the transaction is rolled back or encounters an error, the mutations are
 * discarded.
 *
 * @example
 * ```
 * const {Spanner, Mutation} = require('@google-cloud/spanner');
 * const spanner = new Spanner();
 *
 * const instance = spanner.instance('my-instance');
 * const database = instance.database('my-database');
 *
 * const mutations = new MutationSet();
 * mutations.insert('Singers', {SingerId: '123', FirstName: 'David'});
 * mutations.update('Singers', {SingerId: '123', FirstName: 'Marc'});
 *
 * try {
 *  database.writeAtLeastOnce(mutations, (err, res) => {
 *    console.log("RESPONSE: ", res);
 *  });
 * } catch(err) {
 *  console.log("ERROR: ", err);
 * }
 * ```
 */
export class MutationSet {
  /**
   * An array to store the mutations.
   */
  private _queuedMutations: spannerClient.spanner.v1.Mutation[];

  /**
   * Creates a new Mutation object.
   */
  constructor() {
    this._queuedMutations = [];
  }

  /**
   * Adds an insert operation to the mutation set.
   * @param {string} table. The name of the table to insert into.
   * @param {object|object[]} rows. A single row object or an array of row objects to insert.
   */
  insert(table: string, rows: object | object[]): void {
    this._queuedMutations.push(buildMutation('insert', table, rows));
  }

  /**
   * Queue a send mutation.
   *
   * @param {string} queue The name of the queue.
   * @param {Key} key The key of the message to send.
   * @param {QueueSendOptions} [options] Options for the send mutation.
   */
  queueSend(queue: string, key: Key, options?: QueueSendOptions): void {
    this._queuedMutations.push(buildSendMutation(queue, key, options));
  }

  /**
   * Queue an ack mutation.
   *
   * @param {string} queue The name of the queue.
   * @param {Key} key The key of the message to ack.
   * @param {QueueAckOptions} [options] Options for the ack mutation.
   */
  queueAck(queue: string, key: Key, options?: QueueAckOptions): void {
    this._queuedMutations.push(buildAckMutation(queue, key, options));
  }

  /**
   * Adds an update operation to the mutation set.
   * @param {string} table. The name of the table to update.
   * @param {object|object[]} rows. A single row object or an array of row objects to update.
   * Each row object must contain the primary key values to indentify the row to update.
   */
  update(table: string, rows: object | object[]): void {
    this._queuedMutations.push(buildMutation('update', table, rows));
  }

  /**
   * Adds an upsert operation to the mutation set.
   * An upsert will insert a new row if it does not exist or update an existing row if it does.
   * @param {string} table. The name of the table to upsert.
   * @param {object|object[]} rows. A single row object or an array of row objects to upsert.
   */
  upsert(table: string, rows: object | object[]): void {
    this._queuedMutations.push(buildMutation('insertOrUpdate', table, rows));
  }

  /**
   * Adds a replace operation to the mutation set.
   * A replace operation deletes the existing row (if it exists) and inserts the new row.
   * @param {string} table. The name of the table to replace.
   * @param {object|object[]} rows. A single row object or an array of row objects to replace.
   */
  replace(table: string, rows: object | object[]): void {
    this._queuedMutations.push(buildMutation('replace', table, rows));
  }

  /**
   * Adds a deleteRows operation to the mutation set.
   * This operation deletes rows from the specified table based on their primary keys.
   * @param {string} table. The name of the table to deleteRows from.
   * @param {key[]} key. An array of key objects, each represeting the primary key of a row to delete.
   */
  deleteRows(table: string, keys: Key[]): void {
    this._queuedMutations.push(buildDeleteMutation(table, keys));
  }

  /**
   * Returns the internal representation of the queued mutations as a protobuf message.
   * @returns {spannerClient.spanner.v1.Mutation[]}. The protobuf message representing the mutations.
   */
  proto(): spannerClient.spanner.v1.Mutation[] {
    return this._queuedMutations;
  }
}

/**
 * A group of mutations to be committed together.
 * Related mutations should be placed in a group.
 *
 * For example, two mutations inserting rows with the same primary
 * key prefix in both parent and child tables are related.
 *
 * This object is created and returned from {@link Database#MutationGroup}.
 *
 * @example
 * ```
 * const {Spanner} = require('@google-cloud/spanner');
 * const spanner = new Spanner();
 *
 * const instance = spanner.instance('my-instance');
 * const database = instance.database('my-database');
 *
 * const mutationGroup = new MutationGroup();
 * mutationGroup.insert('Singers', {SingerId: '123', FirstName: 'David'});
 * mutationGroup.update('Singers', {SingerId: '123', FirstName: 'Marc'});
 *
 * database.batchWriteAtLeastOnce([mutationGroup], {})
 *    .on('error', console.error)
 *    .on('data', response => {
 *          console.log('response: ', response);
 *      })
 *     .on('end', () => {
 *          console.log('Request completed successfully');
 *      });
 * ```
 */
export class MutationGroup {
  private _proto: spannerClient.spanner.v1.BatchWriteRequest.MutationGroup;

  constructor() {
    this._proto =
      new spannerClient.spanner.v1.BatchWriteRequest.MutationGroup();
  }

  insert(table: string, rows: object | object[]): void {
    this._proto.mutations.push(buildMutation('insert', table, rows));
  }

  queueSend(queue: string, key: Key, options?: QueueSendOptions): void {
    this._proto.mutations.push(buildSendMutation(queue, key, options));
  }

  queueAck(queue: string, key: Key, options?: QueueAckOptions): void {
    this._proto.mutations.push(buildAckMutation(queue, key, options));
  }

  update(table: string, rows: object | object[]): void {
    this._proto.mutations.push(buildMutation('update', table, rows));
  }

  upsert(table: string, rows: object | object[]): void {
    this._proto.mutations.push(buildMutation('insertOrUpdate', table, rows));
  }

  replace(table: string, rows: object | object[]): void {
    this._proto.mutations.push(buildMutation('replace', table, rows));
  }

  deleteRows(table: string, keys: Key[]): void {
    this._proto.mutations.push(buildDeleteMutation(table, keys));
  }

  proto(): spannerClient.spanner.v1.BatchWriteRequest.IMutationGroup {
    return this._proto;
  }
}

/**
 * This type of transaction is used to execute a single Partitioned DML
 * statement. Partitioned DML partitions the key space and runs the DML
 * statement over each partition in parallel using separate, internal
 * transactions that commit independently.
 *
 * Chances are, you'll never need to create a partitioned DML transaction
 * directly, instead you'll want to use {@link Database#runPartitionedUpdate}.
 *
 * @class
 * @extends Snapshot
 *
 * @see Database#runPartitionedUpdate
 */
export class PartitionedDml extends Dml {
  constructor(
    session: Session,
    options = {} as spannerClient.spanner.v1.TransactionOptions.PartitionedDml,
  ) {
    super(session);
    this._options = {partitionedDml: options};
    if (this._getSpanner()?.routeToLeaderEnabled) {
      addLeaderAwareRoutingHeader(this.commonHeaders_);
    }
  }
  /**
   * Use option excludeTxnFromChangeStreams to exclude partitionedDml
   * queries from being tracked in change streams.
   *
   * Enabling this options to true will effectively disable change stream tracking
   * for a specified partitionedDml query, allowing write queries to operate
   * without being included in change streams.
   */
  excludeTxnFromChangeStreams(): void {
    this._options.excludeTxnFromChangeStreams = true;
  }

  /**
   * Execute a DML statement and get the affected row count. Unlike
   * {@link Transaction#runUpdate} after using this method you should
   * immediately discard this transaction, internally it will invoke
   * {@link PartitionedDml#end}.
   *
   * @see Database#runPartitionedUpdate
   *
   * @param {string|object} query A DML statement or
   *     [`ExecuteSqlRequest`](https://cloud.google.com/spanner/docs/reference/rpc/google.spanner.v1#google.spanner.v1.ExecuteSqlRequest)
   *     object.
   * @param {object} [query.params] A map of parameter name to values.
   * @param {object} [query.types] A map of parameter types.
   * @param {RunUpdateCallback} [callback] Callback function.
   * @returns {Promise<RunUpdateResponse>}
   *
   * @example
   * ```
   * transaction.runUpdate(query, (err, rowRount) => {
   *   if (err) {
   *     // Error handling omitted.
   *   }
   * });
   * ```
   */
  runUpdate(query: string | ExecuteSqlRequest): Promise<RunUpdateResponse>;
  runUpdate(
    query: string | ExecuteSqlRequest,
    callback: RunUpdateCallback,
  ): void;
  runUpdate(
    query: string | ExecuteSqlRequest,
    callback?: RunUpdateCallback,
  ): void | Promise<RunUpdateResponse> {
    return startTrace(
      'PartitionedDml.runUpdate',
      {
        ...this._traceConfig,
        ...getQueryTraceConfig(query),
      },
      span => {
        super.runUpdate(query, (err, count) => {
          if (err) {
            setSpanError(span, err);
          }
          this.end();
          span.end();
          callback!(err, count);
        });
      },
    );
  }
}

function isErrorAborted(err): boolean {
  return (
    err &&
    typeof err === 'object' &&
    'code' in err &&
    (err as grpc.ServiceError).code === grpc.status.ABORTED
  );
}

/*! Developer Documentation
 *
 * All async methods (except for streams) return a Promise in the event
 * that a callback is omitted.
 */
promisifyAll(PartitionedDml);
