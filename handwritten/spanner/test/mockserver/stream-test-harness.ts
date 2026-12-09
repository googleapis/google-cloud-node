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
import * as sinon from 'sinon';
import {grpc} from 'google-gax';
// eslint-disable-next-line n/no-extraneous-import
import {
  ServerWritableStream,
  ServerUnaryCall,
  sendUnaryData,
} from '@grpc/grpc-js';
import {SpanStatusCode} from '@opentelemetry/api';
import {MetricReader, ResourceMetrics} from '@opentelemetry/sdk-metrics';
import {
  AlwaysOnSampler,
  InMemorySpanExporter,
  NodeTracerProvider,
} from '@opentelemetry/sdk-trace-node';
// eslint-disable-next-line n/no-extraneous-import
import {ReadableSpan, SimpleSpanProcessor} from '@opentelemetry/sdk-trace-base';
import {protos} from '@google-cloud/spanner-api';
import * as mock from './mockspanner';
import {Database, Instance, Snapshot, Spanner} from '../../src';
import {MetricsTracerFactory} from '../../src/metrics/metrics-tracer-factory';
import {
  METRIC_NAME_ATTEMPT_COUNT,
  METRIC_NAME_OPERATION_COUNT,
} from '../../src/metrics/constants';

import spannerProto = protos.google.spanner.v1;

export const SQL_WARMUP = 'SELECT 1';

export interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

export function createDeferred<T = void>(): Deferred<T> {
  let resolveFn!: (value: T) => void;
  let rejectFn!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolve, reject) => {
    resolveFn = resolve;
    rejectFn = reject;
  });
  return {promise, resolve: resolveFn, reject: rejectFn};
}

export async function flushEventLoop(turns = 3): Promise<void> {
  for (let turn = 0; turn < turns; turn++) {
    await new Promise<void>(resolve => setImmediate(resolve));
  }
}

export function createInt64Fields(
  ...names: string[]
): spannerProto.IResultSetMetadata {
  return {
    rowType: {
      fields: names.map(name => ({
        name,
        type: {code: spannerProto.TypeCode.INT64},
      })),
    },
  };
}

export function createStringField(
  name: string,
): spannerProto.IResultSetMetadata {
  return {
    rowType: {
      fields: [
        {
          name,
          type: {code: spannerProto.TypeCode.STRING},
        },
      ],
    },
  };
}

export function multiRowChunks(options?: {
  last?: boolean;
  stats?: spannerProto.IResultSetStats;
}): spannerProto.IPartialResultSet[] {
  return [
    {
      metadata: createInt64Fields('id'),
      values: [{stringValue: '1'}, {stringValue: '2'}, {stringValue: '3'}],
      ...(options?.stats ? {stats: options.stats} : {}),
      resumeToken: Buffer.from('00000001'),
      ...(options?.last ? {last: true} : {}),
    },
  ];
}

export function multiChunkCompleteChunks(): spannerProto.IPartialResultSet[] {
  return [
    {
      metadata: createInt64Fields('id'),
      values: [{stringValue: '1'}, {stringValue: '2'}],
      resumeToken: Buffer.from('00000001'),
    },
    {
      values: [{stringValue: '3'}, {stringValue: '4'}],
      resumeToken: Buffer.from('00000002'),
      last: true,
    },
  ];
}

export function describeTransactionSelector(
  selector?: spannerProto.ITransactionSelector | null,
): string | null {
  if (selector?.begin) {
    return 'begin';
  }
  if (selector?.id) {
    return `id:${Buffer.from(selector.id).toString()}`;
  }
  return null;
}

export function captureRetryRequestTimers(): {
  timers: Array<() => void>;
  restore: () => void;
} {
  const timers: Array<() => void> = [];
  const realSetTimeout = global.setTimeout;
  const stub = sinon.stub(global, 'setTimeout').callsFake(((
    callback: (...args: unknown[]) => void,
    delay?: number,
    ...args: unknown[]
  ) => {
    const handle = realSetTimeout(callback, delay, ...args);
    const stack = new Error().stack ?? '';
    if (stack.includes('retry-request')) {
      clearTimeout(handle);
      timers.push(() => callback(...args));
    }
    return handle;
  }) as typeof setTimeout);
  return {
    timers,
    restore: () => stub.restore(),
  };
}

export function captureTimersInRange(
  minDelayMs: number,
  maxDelayMs: number,
  expectedCount = 1,
): {
  scheduledHandles: NodeJS.Timeout[];
  clearedHandles: Set<NodeJS.Timeout>;
  firstDelay: Promise<number>;
  allScheduled: Promise<void>;
  restore: () => void;
} {
  const realSetTimeout = global.setTimeout;
  const realClearTimeout = global.clearTimeout;
  const scheduledHandles: NodeJS.Timeout[] = [];
  const clearedHandles = new Set<NodeJS.Timeout>();
  const firstDelay = createDeferred<number>();
  const allScheduled = createDeferred<void>();

  const setTimeoutStub = sinon.stub(global, 'setTimeout').callsFake(((
    callback: (...args: unknown[]) => void,
    delay?: number,
    ...args: unknown[]
  ) => {
    const handle = realSetTimeout(callback, delay, ...args);
    if (
      typeof delay === 'number' &&
      delay >= minDelayMs &&
      delay <= maxDelayMs
    ) {
      scheduledHandles.push(handle);
      if (scheduledHandles.length === 1) {
        firstDelay.resolve(delay);
      }
      if (scheduledHandles.length === expectedCount) {
        allScheduled.resolve();
      }
    }
    return handle;
  }) as typeof setTimeout);

  const clearTimeoutStub = sinon.stub(global, 'clearTimeout').callsFake(((
    handle?: NodeJS.Timeout,
  ) => {
    if (handle) {
      clearedHandles.add(handle);
    }
    return realClearTimeout(handle);
  }) as typeof clearTimeout);

  return {
    scheduledHandles,
    clearedHandles,
    firstDelay: firstDelay.promise,
    allScheduled: allScheduled.promise,
    restore: () => {
      for (const handle of scheduledHandles) {
        realClearTimeout(handle);
      }
      setTimeoutStub.restore();
      clearTimeoutStub.restore();
    },
  };
}

export function observeGetSessionCompletion(
  coldDatabase: Database,
): Promise<void> {
  const callbackDone = createDeferred<void>();
  const originalGetSession = coldDatabase.sessionFactory_.getSession.bind(
    coldDatabase.sessionFactory_,
  );
  coldDatabase.sessionFactory_.getSession = callback => {
    originalGetSession((err, session, transaction) => {
      try {
        callback(err, session, transaction);
      } finally {
        callbackDone.resolve();
      }
    });
  };
  return callbackDone.promise;
}

export async function awaitColdSessionSettlement(
  sessionCallbackDone: Promise<void>,
): Promise<void> {
  await sessionCallbackDone;
  // One extra turn so any follow-up callback scheduled from getSession runs.
  await new Promise<void>(resolve => setImmediate(resolve));
}

class InMemoryMetricReader extends MetricReader {
  protected async onForceFlush(): Promise<void> {}
  protected async onShutdown(): Promise<void> {}
}

interface MetricPoint {
  attributes: Record<string, string>;
  value: number;
}

function getMetricDataPoints(
  resourceMetrics: ResourceMetrics,
  metricName: string,
): MetricPoint[] {
  const matchingMetrics = resourceMetrics.scopeMetrics.flatMap(scopeMetric =>
    scopeMetric.metrics.filter(metric => metric.descriptor.name === metricName),
  );
  if (matchingMetrics.length === 0) {
    return [];
  }
  return matchingMetrics[0].dataPoints.map(dataPoint => ({
    attributes: dataPoint.attributes as Record<string, string>,
    value:
      typeof dataPoint.value === 'number'
        ? dataPoint.value
        : ((dataPoint.value as {count?: number})?.count ?? 0),
  }));
}

function findDataPoint(
  dataPoints: MetricPoint[],
  method: string,
  status: string,
): MetricPoint | undefined {
  return dataPoints.find(
    dataPoint =>
      dataPoint.attributes.method === method &&
      dataPoint.attributes.status === status,
  );
}

async function waitForMetrics(
  metricReader: MetricReader,
  predicate: (resourceMetrics: ResourceMetrics) => boolean,
): Promise<ResourceMetrics> {
  for (let iteration = 0; iteration < 100; iteration++) {
    const {resourceMetrics} = await metricReader.collect();
    if (predicate(resourceMetrics)) {
      return resourceMetrics;
    }
    await new Promise<void>(resolve => setImmediate(resolve));
  }
  const {resourceMetrics} = await metricReader.collect();
  return resourceMetrics;
}

export type SqlStreamCall = ServerWritableStream<
  spannerProto.IExecuteSqlRequest,
  spannerProto.IPartialResultSet
>;

export type ReadStreamCall = ServerWritableStream<
  spannerProto.IReadRequest,
  spannerProto.IPartialResultSet
>;

export type SqlStreamHandler = (
  call: SqlStreamCall,
  defaultHandler: (call: SqlStreamCall) => void,
) => void;

export type ReadStreamHandler = (
  call: ReadStreamCall,
  defaultHandler: (call: ReadStreamCall) => void,
) => void;

export type BeginTransactionHandler = (
  call: ServerUnaryCall<
    spannerProto.IBeginTransactionRequest,
    spannerProto.ITransaction
  >,
  callback: sendUnaryData<spannerProto.ITransaction>,
  defaultHandler: (
    call: ServerUnaryCall<
      spannerProto.IBeginTransactionRequest,
      spannerProto.ITransaction
    >,
    callback: sendUnaryData<spannerProto.ITransaction>,
  ) => void,
) => void;

export type CommitHandler = (
  call: ServerUnaryCall<
    spannerProto.ICommitRequest,
    spannerProto.ICommitResponse
  >,
  callback: sendUnaryData<spannerProto.ICommitResponse>,
  defaultHandler: (
    call: ServerUnaryCall<
      spannerProto.ICommitRequest,
      spannerProto.ICommitResponse
    >,
    callback: sendUnaryData<spannerProto.ICommitResponse>,
  ) => void,
) => void;

export interface ColdDatabaseHandle {
  database: Database;
  createSessionEntered: Deferred<void>;
  createSessionGate: Deferred<void>;
}

/**
 * End-to-end mock Spanner gRPC harness with OpenTelemetry tracing, in-memory
 * built-in metrics, and per-test RPC handler registration.
 */
export class StreamTestHarness {
  private static readonly PROJECT_ID = 'test-project';
  private static readonly INSTANCE_NAME = 'test-instance';

  readonly sandbox: sinon.SinonSandbox;
  readonly spanner: Spanner;
  readonly instance: Instance;
  readonly warmDatabase: Database;
  readonly spannerMock: mock.MockSpanner;
  readonly snapshotEndSpy: sinon.SinonSpy;
  readonly requestStreamSpy: sinon.SinonSpy;

  private readonly _server: grpc.Server;
  private readonly _spanExporter: InMemorySpanExporter;
  private readonly _tracerProvider: NodeTracerProvider;
  private _metricReader: InMemoryMetricReader;
  private _metricsFactory: MetricsTracerFactory | null = null;
  private _databaseCounter = 0;

  private _executeStreamingSqlCount = 0;
  private _streamingReadCount = 0;
  private _beginTransactionCount = 0;
  private _serverCancelledDeferred = createDeferred<void>();

  private readonly _sqlHandlers = new Map<string, SqlStreamHandler>();
  private readonly _readHandlers = new Map<string, ReadStreamHandler>();
  private _beginTransactionHandler: BeginTransactionHandler | null = null;
  private _commitHandler: CommitHandler | null = null;
  private _createSessionGate: Deferred<void> | null = null;
  private _createSessionEntered: Deferred<void> | null = null;
  private _pendingGates: Array<Deferred<void>> = [];
  private _openServerCalls: Array<{
    call: ServerWritableStream<unknown, spannerProto.IPartialResultSet>;
    closedByServer: boolean;
  }> = [];

  private constructor(
    sandbox: sinon.SinonSandbox,
    server: grpc.Server,
    spannerMock: mock.MockSpanner,
    spanExporter: InMemorySpanExporter,
    tracerProvider: NodeTracerProvider,
    metricReader: InMemoryMetricReader,
    spanner: Spanner,
    instance: Instance,
    warmDatabase: Database,
  ) {
    this.sandbox = sandbox;
    this._server = server;
    this.spannerMock = spannerMock;
    this._spanExporter = spanExporter;
    this._tracerProvider = tracerProvider;
    this._metricReader = metricReader;
    this.spanner = spanner;
    this.instance = instance;
    this.warmDatabase = warmDatabase;
    this.snapshotEndSpy = sandbox.spy(Snapshot.prototype, 'end');
    this.requestStreamSpy = sandbox.spy(spanner, 'requestStream');
  }

  static async create(): Promise<StreamTestHarness> {
    const sandbox = sinon.createSandbox();
    const server = new grpc.Server();
    let harnessRef: StreamTestHarness | null = null;

    const originalAddService = server.addService.bind(server);
    server.addService = ((
      service: grpc.ServiceDefinition,
      implementation: grpc.UntypedServiceImplementation,
    ) => {
      const originalExecuteStreamingSql =
        implementation.executeStreamingSql as (call: SqlStreamCall) => void;
      const originalStreamingRead = implementation.streamingRead as (
        call: ReadStreamCall,
      ) => void;
      const originalCreateSession = implementation.createSession as (
        call: ServerUnaryCall<
          spannerProto.ICreateSessionRequest,
          spannerProto.ISession
        >,
        callback: sendUnaryData<spannerProto.ISession>,
      ) => void;
      const originalBeginTransaction = implementation.beginTransaction as (
        call: ServerUnaryCall<
          spannerProto.IBeginTransactionRequest,
          spannerProto.ITransaction
        >,
        callback: sendUnaryData<spannerProto.ITransaction>,
      ) => void;
      const originalCommit = implementation.commit as (
        call: ServerUnaryCall<
          spannerProto.ICommitRequest,
          spannerProto.ICommitResponse
        >,
        callback: sendUnaryData<spannerProto.ICommitResponse>,
      ) => void;

      implementation.beginTransaction = (
        call: ServerUnaryCall<
          spannerProto.IBeginTransactionRequest,
          spannerProto.ITransaction
        >,
        callback: sendUnaryData<spannerProto.ITransaction>,
      ) => {
        if (harnessRef) {
          harnessRef._beginTransactionCount++;
          if (harnessRef._beginTransactionHandler) {
            harnessRef._beginTransactionHandler(
              call,
              callback,
              originalBeginTransaction,
            );
            return;
          }
        }
        originalBeginTransaction(call, callback);
      };

      implementation.commit = (
        call: ServerUnaryCall<
          spannerProto.ICommitRequest,
          spannerProto.ICommitResponse
        >,
        callback: sendUnaryData<spannerProto.ICommitResponse>,
      ) => {
        if (harnessRef?._commitHandler) {
          harnessRef._commitHandler(call, callback, originalCommit);
          return;
        }
        originalCommit(call, callback);
      };

      implementation.createSession = (
        call: ServerUnaryCall<
          spannerProto.ICreateSessionRequest,
          spannerProto.ISession
        >,
        callback: sendUnaryData<spannerProto.ISession>,
      ) => {
        const activeGate = harnessRef?._createSessionGate ?? null;
        if (!activeGate) {
          originalCreateSession(call, callback);
          return;
        }
        harnessRef!._createSessionEntered?.resolve();
        void (async () => {
          try {
            await activeGate.promise;
            originalCreateSession(call, callback);
          } catch (error) {
            callback(error as grpc.ServiceError, null);
          }
        })();
      };

      implementation.executeStreamingSql = (call: SqlStreamCall) => {
        if (harnessRef) {
          harnessRef._executeStreamingSqlCount++;
          const sql = call.request?.sql;
          const handler = sql ? harnessRef._sqlHandlers.get(sql) : undefined;
          if (handler) {
            handler(call, originalExecuteStreamingSql);
            return;
          }
        }
        originalExecuteStreamingSql(call);
      };

      implementation.streamingRead = (call: ReadStreamCall) => {
        if (harnessRef) {
          harnessRef._streamingReadCount++;
          const tableName = call.request?.table;
          const handler = tableName
            ? harnessRef._readHandlers.get(tableName)
            : undefined;
          if (handler) {
            handler(call, originalStreamingRead);
            return;
          }
        }
        originalStreamingRead(call);
      };

      return originalAddService(service, implementation);
    }) as typeof server.addService;

    const spannerMock = mock.createMockSpanner(server);
    spannerMock.putStatementResult(
      SQL_WARMUP,
      mock.StatementResult.resultSet(mock.createSelect1ResultSet()),
    );

    const port = await new Promise<number>((resolve, reject) => {
      server.bindAsync(
        'localhost:0',
        grpc.ServerCredentials.createInsecure(),
        (err, assignedPort) => {
          if (err) {
            reject(err);
          } else {
            resolve(assignedPort);
          }
        },
      );
    });

    sandbox
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .stub(MetricsTracerFactory as any, '_detectClientLocation')
      .resolves('test-location');

    await MetricsTracerFactory.resetInstance();
    MetricsTracerFactory.enabled = true;

    const spanExporter = new InMemorySpanExporter();
    const tracerProvider = new NodeTracerProvider({
      sampler: new AlwaysOnSampler(),
      spanProcessors: [new SimpleSpanProcessor(spanExporter)],
    });

    const spanner = new Spanner({
      projectId: StreamTestHarness.PROJECT_ID,
      servicePath: 'localhost',
      port,
      sslCreds: grpc.credentials.createInsecure(),
      observabilityOptions: {tracerProvider},
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (spanner as any)._metricsEnabled = true;
    const instance = spanner.instance(StreamTestHarness.INSTANCE_NAME);

    // Warm up one database once so cached multiplexed-session tests have a ready session.
    const warmDatabase = instance.database('warm-database');
    await warmDatabase.run(SQL_WARMUP);
    assert.ok(
      warmDatabase.sessionFactory_.getSessionSync(),
      'Warm database must have a cached multiplexed session',
    );

    const harness = new StreamTestHarness(
      sandbox,
      server,
      spannerMock,
      spanExporter,
      tracerProvider,
      new InMemoryMetricReader(),
      spanner,
      instance,
      warmDatabase,
    );
    harnessRef = harness;
    return harness;
  }

  get executeStreamingSqlCount(): number {
    return this._executeStreamingSqlCount;
  }

  get streamingReadCount(): number {
    return this._streamingReadCount;
  }

  get beginTransactionCount(): number {
    return this._beginTransactionCount;
  }

  get serverCancelled(): Promise<void> {
    return this._serverCancelledDeferred.promise;
  }

  resetServerCancelled(): void {
    this._serverCancelledDeferred = createDeferred<void>();
  }

  resetCounters(): void {
    this._executeStreamingSqlCount = 0;
    this._streamingReadCount = 0;
    this._beginTransactionCount = 0;
    this.snapshotEndSpy.resetHistory();
    this.requestStreamSpy.resetHistory();
  }

  resetSpans(): void {
    this._spanExporter.reset();
  }

  registerSelect1(sql: string): void {
    this.spannerMock.putStatementResult(
      sql,
      mock.StatementResult.resultSet(mock.createSelect1ResultSet()),
    );
  }

  onSql(sql: string, handler: SqlStreamHandler): void {
    this._sqlHandlers.set(sql, handler);
  }

  onRead(table: string, handler: ReadStreamHandler): void {
    this._readHandlers.set(table, handler);
  }

  onBeginTransaction(handler: BeginTransactionHandler): void {
    this._beginTransactionHandler = handler;
  }

  onCommit(handler: CommitHandler): void {
    this._commitHandler = handler;
  }

  registerOpenSql(
    sql: string,
    chunks: spannerProto.IPartialResultSet[] = multiRowChunks(),
  ): void {
    this.onSql(sql, call => this.openStream(call, chunks));
  }

  registerCompleteSql(
    sql: string,
    chunks: spannerProto.IPartialResultSet[] = multiRowChunks({last: true}),
  ): void {
    this.onSql(sql, call => this.endStream(call, chunks));
  }

  registerErrorSql(
    sql: string,
    error: grpc.ServiceError,
    options?: {sendHeaders?: boolean},
  ): void {
    this.onSql(sql, call => this.failStream(call, error, options));
  }

  registerOpenRead(
    table: string,
    chunks: spannerProto.IPartialResultSet[] = multiRowChunks(),
  ): void {
    this.onRead(table, call => this.openStream(call, chunks));
  }

  registerCompleteRead(
    table: string,
    chunks: spannerProto.IPartialResultSet[] = multiRowChunks({last: true}),
  ): void {
    this.onRead(table, call => this.endStream(call, chunks));
  }

  registerErrorRead(
    table: string,
    error: grpc.ServiceError,
    options?: {sendHeaders?: boolean},
  ): void {
    this.onRead(table, call => this.failStream(call, error, options));
  }

  openStream(
    call: ServerWritableStream<unknown, spannerProto.IPartialResultSet>,
    chunks: spannerProto.IPartialResultSet[],
  ): void {
    const entry = {call, closedByServer: false};
    this._openServerCalls.push(entry);
    call.on('cancelled', () => {
      if (!entry.closedByServer) {
        this._serverCancelledDeferred.resolve();
      }
    });
    for (const chunk of chunks) {
      call.write(chunk);
    }
    // Keep the server stream open until the client cancels it or test teardown closes it.
  }

  endStream(
    call: ServerWritableStream<unknown, spannerProto.IPartialResultSet>,
    chunks: spannerProto.IPartialResultSet[],
  ): void {
    for (const chunk of chunks) {
      call.write(chunk);
    }
    call.end();
  }

  failStream(
    call: ServerWritableStream<unknown, spannerProto.IPartialResultSet>,
    error: grpc.ServiceError,
    options?: {sendHeaders?: boolean},
  ): void {
    if (options?.sendHeaders !== false) {
      call.sendMetadata(new grpc.Metadata());
    }
    call.emit('error', error);
    call.end();
  }

  createColdDatabase(): ColdDatabaseHandle {
    const createSessionGate = createDeferred<void>();
    const createSessionEntered = createDeferred<void>();
    this._createSessionGate = createSessionGate;
    this._createSessionEntered = createSessionEntered;
    this._pendingGates.push(createSessionGate);

    const database = this.instance.database(
      `cold-database-${++this._databaseCounter}`,
    );
    assert.strictEqual(
      database.sessionFactory_.getSessionSync(),
      null,
      'Cold database must not have a cached multiplexed session yet',
    );
    return {database, createSessionEntered, createSessionGate};
  }

  async createClosedDatabase(): Promise<Database> {
    const closedDatabase = this.instance.database(
      `closed-database-${++this._databaseCounter}`,
    );
    await closedDatabase.run(SQL_WARMUP);
    await closedDatabase.close();
    this.resetCounters();
    this.resetSpans();
    return closedDatabase;
  }

  trackGate(gate: Deferred<void>): Deferred<void> {
    this._pendingGates.push(gate);
    return gate;
  }

  getFinishedSpansByName(name: string): ReadableSpan[] {
    return this._spanExporter
      .getFinishedSpans()
      .filter(finishedSpan => finishedSpan.name === name);
  }

  assertFinishedSpanStatus(
    spanName: string,
    expectedStatus: SpanStatusCode,
    expectedMessage?: string,
  ): ReadableSpan {
    const spans = this.getFinishedSpansByName(spanName);
    assert.strictEqual(
      spans.length,
      1,
      `Expected 1 finished ${spanName} span, found ${spans.length}`,
    );
    assert.strictEqual(spans[0].status.code, expectedStatus);
    if (expectedMessage !== undefined) {
      assert.strictEqual(spans[0].status.message, expectedMessage);
    }
    return spans[0];
  }

  assertRunStreamSpansStatus(
    expectedStatus: SpanStatusCode,
    expectedMessage?: string,
  ): void {
    this.assertFinishedSpanStatus(
      'CloudSpanner.Database.runStream',
      expectedStatus,
      expectedMessage,
    );
    this.assertFinishedSpanStatus(
      'CloudSpanner.Snapshot.runStream',
      expectedStatus,
      expectedMessage,
    );
  }

  async assertMetricsStatus(
    method: string,
    expectedStatus: 'OK' | 'CANCELLED',
    unexpectedStatus: 'OK' | 'CANCELLED',
  ): Promise<void> {
    const resourceMetrics = await waitForMetrics(
      this._metricReader,
      metrics => {
        const attemptPoints = getMetricDataPoints(
          metrics,
          METRIC_NAME_ATTEMPT_COUNT,
        );
        const operationPoints = getMetricDataPoints(
          metrics,
          METRIC_NAME_OPERATION_COUNT,
        );
        return (
          findDataPoint(attemptPoints, method, expectedStatus) !== undefined &&
          findDataPoint(operationPoints, method, expectedStatus) !== undefined
        );
      },
    );

    const attemptPoints = getMetricDataPoints(
      resourceMetrics,
      METRIC_NAME_ATTEMPT_COUNT,
    );
    const operationPoints = getMetricDataPoints(
      resourceMetrics,
      METRIC_NAME_OPERATION_COUNT,
    );

    const expectedAttempt = findDataPoint(
      attemptPoints,
      method,
      expectedStatus,
    );
    const expectedOperation = findDataPoint(
      operationPoints,
      method,
      expectedStatus,
    );
    const unexpectedAttempt = findDataPoint(
      attemptPoints,
      method,
      unexpectedStatus,
    );
    const unexpectedOperation = findDataPoint(
      operationPoints,
      method,
      unexpectedStatus,
    );

    assert.ok(
      expectedAttempt,
      `Expected ${method} attempt_count with status ${expectedStatus}`,
    );
    assert.strictEqual(expectedAttempt?.value, 1);
    assert.ok(
      expectedOperation,
      `Expected ${method} operation_count with status ${expectedStatus}`,
    );
    assert.strictEqual(expectedOperation?.value, 1);
    assert.strictEqual(
      unexpectedAttempt,
      undefined,
      `Did not expect ${method} attempt_count with status ${unexpectedStatus}`,
    );
    assert.strictEqual(
      unexpectedOperation,
      undefined,
      `Did not expect ${method} operation_count with status ${unexpectedStatus}`,
    );
  }

  private _closeOpenServerCalls(): void {
    const callsToClose = this._openServerCalls;
    this._openServerCalls = [];
    for (const entry of callsToClose) {
      entry.closedByServer = true;
      try {
        entry.call.end();
      } catch {
        // Ignore calls already ended or cancelled.
      }
    }
  }

  private _releasePendingGates(): void {
    const gates = this._pendingGates;
    this._pendingGates = [];
    for (const gate of gates) {
      gate.resolve();
    }
    this._createSessionGate = null;
    this._createSessionEntered = null;
  }

  async reset(): Promise<void> {
    this._closeOpenServerCalls();
    this._releasePendingGates();
    this._sqlHandlers.clear();
    this._readHandlers.clear();
    this._beginTransactionHandler = null;
    this._commitHandler = null;
    this.resetCounters();
    this.resetServerCancelled();

    await this._tracerProvider.forceFlush();
    this._spanExporter.reset();

    MetricsTracerFactory.enabled = true;
    this._metricsFactory = MetricsTracerFactory.getInstance(
      StreamTestHarness.PROJECT_ID,
    );
    await this._metricsFactory!.resetMeterProvider();
    this._metricReader = new InMemoryMetricReader();
    this._metricsFactory!.getMeterProvider([this._metricReader]);
  }

  async cleanupAfterEach(): Promise<void> {
    this._closeOpenServerCalls();
    this._releasePendingGates();
    await this._metricsFactory?.resetMeterProvider();
    await MetricsTracerFactory.resetInstance();
  }

  async close(): Promise<void> {
    this._closeOpenServerCalls();
    this._releasePendingGates();
    await this.spanner.close();
    this._server.forceShutdown();
    this.sandbox.restore();
    await MetricsTracerFactory.resetInstance();
    MetricsTracerFactory.enabled = false;
  }
}
