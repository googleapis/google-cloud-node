/*!
 * Copyright 2026 Google LLC. All Rights Reserved.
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
import {afterEach, describe, it} from 'mocha';
import * as sinon from 'sinon';
import {grpc, GoogleError, protobuf} from 'google-gax';
import {
  context,
  propagation,
  ROOT_CONTEXT,
  trace,
  TraceFlags,
} from '@opentelemetry/api';
import {TraceState, W3CTraceContextPropagator} from '@opentelemetry/core';
import {protos} from '@google-cloud/spanner-api';
import v1 = protos.google.spanner.v1;
import {codec, Float, Float32, Int, Numeric} from '../../src/codec';
import {
  createFieldDecoders,
  Row,
  RowImpl,
} from '../../src/partial-result-stream';
import {
  ExecuteSqlRequest,
  Snapshot,
  Statement,
  TimestampBounds,
} from '../../src/transaction';
import {
  buildHeadersString,
  canUseDefaultFieldDecoders,
  createGrpcServiceError,
  decodeCellsIntoRows,
  decodePrecommitToken,
  decodeResultSetMetadata,
  decodeResultSetStats,
  encodeExecuteSqlRequest,
  encodeFastReadOnlySelector,
  encodeFastScalarParams,
  FieldDecoder,
  normalizeNativeDecodeError,
  normalizeTimeoutMs,
} from '../../src/native-core/protocol';

const decodeRequest = (req: v1.IExecuteSqlRequest) =>
  v1.ExecuteSqlRequest.decode(encodeExecuteSqlRequest(req));

const encodeMessage = <T>(
  messageType: {encode(value: T): {finish(): Uint8Array}},
  value: T,
): Buffer => Buffer.from(messageType.encode(value).finish());

describe('native-core/protocol', () => {
  const sandbox = sinon.createSandbox();

  afterEach(() => {
    sandbox.restore();
  });

  describe('encodeFastReadOnlySelector', () => {
    it('should freeze strong read-only singletons and accept TimestampBounds', () => {
      const typedBounds: TimestampBounds = {strong: true};
      const selector = encodeFastReadOnlySelector(typedBounds)!;
      assert.ok(Object.isFrozen(selector));
      assert.ok(Object.isFrozen(selector.singleUse));
      assert.ok(Object.isFrozen(selector.singleUse?.readOnly));
      assert.strictEqual(encodeFastReadOnlySelector(typedBounds), selector);
    });

    it('should match Snapshot.encodeTimestampBounds for supported options and null-prototype objects', () => {
      const nullProtoStrong = Object.assign(Object.create(null), {
        strong: true,
      }) as Record<string, unknown>;
      for (const options of [
        undefined,
        {},
        {returnReadTimestamp: false},
        {strong: true},
        {strong: true, returnReadTimestamp: false},
        nullProtoStrong,
        {exactStaleness: 0},
        {exactStaleness: -0},
        {exactStaleness: 1500},
        {exactStaleness: 250, returnReadTimestamp: false},
      ]) {
        assert.deepStrictEqual(encodeFastReadOnlySelector(options), {
          singleUse: {
            readOnly: Snapshot.encodeTimestampBounds(options || {}),
          },
        });
      }
    });

    it('should return null for unsupported, inherited, non-object, extra-key, or invalid options', () => {
      const getterProto = Object.defineProperty({}, 'maxStaleness', {
        get: () => 5000,
      });
      for (const options of [
        42 as unknown as Record<string, unknown>,
        {maxStaleness: 5000},
        {minReadTimestamp: new Date()},
        {readTimestamp: new Date()},
        {exactStaleness: -1},
        {exactStaleness: NaN},
        {exactStaleness: Infinity},
        {exactStaleness: 100, extraProp: 'keep-me'},
        {strong: true, exactStaleness: 100},
        {strong: true, extraProp: 'keep-me'},
        {strong: false},
        {strong: true, returnReadTimestamp: null},
        {exactStaleness: 100, returnReadTimestamp: 0},
        {unknownOpt: true},
        Object.create({maxStaleness: 5000}),
        Object.create(getterProto),
      ]) {
        assert.strictEqual(encodeFastReadOnlySelector(options), null);
      }
    });
  });

  describe('encodeFastScalarParams', () => {
    it('should match Snapshot.encodeParams for scalar params, wrappers, and explicit types', () => {
      const stmt: Statement = {
        sql: 'SELECT @a',
        params: {a: 1},
        types: {a: 'int64'},
      };
      const execReq: ExecuteSqlRequest = {sql: 'SELECT @a', params: {a: 'x'}};
      assert.strictEqual(encodeFastScalarParams(stmt, {sql: stmt.sql}), true);
      assert.strictEqual(
        encodeFastScalarParams(execReq, {sql: execReq.sql}),
        true,
      );

      const query = {
        sql: 'SELECT @s, @b, @i, @f, @fs, @nan, @inf, @wi, @wf, @wfs, @wf32, @wn, @ef, @ef32',
        params: {
          s: 'hello',
          b: true,
          i: 42,
          f: 3.14,
          fs: 1.5,
          nan: NaN,
          inf: -Infinity,
          wi: new Int('9007199254740993'),
          wf: new Float(2.5),
          wfs: new Float('1.75' as unknown as number),
          wf32: new Float32(1.25),
          wn: new Numeric('123.456'),
          ef: 7,
          ef32: 1.5,
        },
        types: {fs: 'string', ef: 'float64', ef32: 'float32'},
      };

      const reqObj: v1.IExecuteSqlRequest = {sql: query.sql};
      assert.strictEqual(encodeFastScalarParams(query, reqObj), true);
      assert.strictEqual(Object.isFrozen(reqObj.paramTypes!.s), true);

      const stock = Snapshot.encodeParams(query);
      assert.deepStrictEqual(reqObj.params, stock.params);
      assert.deepStrictEqual(
        decodeRequest(reqObj),
        decodeRequest({sql: query.sql, ...stock}),
      );
    });

    it('should handle empty params, empty explicit types, null-prototype params, and toString keys', () => {
      const emptyReq: v1.IExecuteSqlRequest = {sql: 'SELECT 1'};
      assert.strictEqual(encodeFastScalarParams({params: {}}, emptyReq), true);
      assert.strictEqual(emptyReq.params, undefined);
      assert.strictEqual(emptyReq.paramTypes, undefined);

      assert.strictEqual(
        encodeFastScalarParams({params: undefined, types: {}}, emptyReq),
        true,
      );

      const nullProtoParams = Object.assign(Object.create(null), {
        id: 7,
      }) as Record<string, unknown>;
      const nullProtoReq: v1.IExecuteSqlRequest = {sql: 'SELECT @id'};
      assert.strictEqual(
        encodeFastScalarParams({params: nullProtoParams}, nullProtoReq),
        true,
      );
      assert.strictEqual(nullProtoReq.paramTypes?.id?.code, v1.TypeCode.INT64);

      const toStrKey = 'toString';
      const toStrReq: v1.IExecuteSqlRequest = {sql: 'SELECT @toString'};
      assert.strictEqual(
        encodeFastScalarParams(
          {params: {[toStrKey]: 'x'}, types: {}},
          toStrReq,
        ),
        true,
      );
      assert.strictEqual(
        toStrReq.paramTypes?.[toStrKey]?.code,
        v1.TypeCode.STRING,
      );
    });

    it('should fall back without mutating reqObj on unsupported values, __proto__, or invalid wrappers', () => {
      for (const query of [
        {types: {a: 'string'}},
        {params: {a: 1}, types: {a: 'int64', b: 'string'}},
        {params: {a: null}},
        {params: {a: [1, 2]}},
        {params: {a: Buffer.from('x')}},
        {params: {a: new Float(NaN)}},
        {params: {a: new Float(undefined as unknown as number)}},
        {params: {a: new Numeric(123 as unknown as string)}},
        {params: {a: 42}, types: {a: 'INT64'}},
        {params: {a: 'x'}, types: {a: {type: 'string'}}},
        {params: {a: 'x'}, types: {a: 'toString'}},
        {params: JSON.parse('{"__proto__":"x"}')},
      ]) {
        const reqObj: v1.IExecuteSqlRequest = {sql: 'SELECT 1'};
        assert.strictEqual(encodeFastScalarParams(query, reqObj), false);
        assert.strictEqual(reqObj.params, undefined);
        assert.strictEqual(reqObj.paramTypes, undefined);
      }
    });

    it('should fall back on untyped UUID strings when SPANNER_ENABLE_UUID_AS_UNTYPED is true', () => {
      const uuid = '550e8400-e29b-41d4-a716-446655440000';
      const previous = process.env.SPANNER_ENABLE_UUID_AS_UNTYPED;
      try {
        process.env.SPANNER_ENABLE_UUID_AS_UNTYPED = 'true';
        assert.strictEqual(
          encodeFastScalarParams({params: {u: uuid}}, {sql: 'SELECT'}),
          false,
        );
        assert.strictEqual(
          encodeFastScalarParams(
            {params: {u: uuid}, types: {u: 'string'}},
            {sql: 'SELECT'},
          ),
          true,
        );
      } finally {
        if (previous !== undefined) {
          process.env.SPANNER_ENABLE_UUID_AS_UNTYPED = previous;
        } else {
          delete process.env.SPANNER_ENABLE_UUID_AS_UNTYPED;
        }
      }
    });
  });

  describe('encodeExecuteSqlRequest', () => {
    const {IsolationLevel, ReadWrite} = v1.TransactionOptions;
    const {Type: ReplicaType} = v1.DirectedReadOptions.ReplicaSelection;

    it('should normalize string enums without mutating the input request', () => {
      const input: v1.IExecuteSqlRequest = {
        session: 'projects/p/instances/i/databases/d/sessions/s',
        sql: 'SELECT @arr',
        queryMode: 'PROFILE',
        requestOptions: {priority: 'PRIORITY_HIGH', requestTag: 'tag-1'},
        transaction: {
          begin: {
            isolationLevel: 'SERIALIZABLE',
            readWrite: {readLockMode: 'OPTIMISTIC'},
          },
        },
        directedReadOptions: {
          includeReplicas: {
            replicaSelections: [{location: 'us-east1', type: 'READ_ONLY'}],
            autoFailoverDisabled: true,
          },
        },
        paramTypes: {
          arr: {
            code: 'ARRAY',
            arrayElementType: {
              code: 'STRUCT',
              structType: {
                fields: [
                  {
                    name: 'oid',
                    type: {code: 'INT64', typeAnnotation: 'PG_OID'},
                  },
                ],
              },
            },
          },
        },
      };

      const snapshotBefore = JSON.stringify(input);
      const wire = encodeExecuteSqlRequest(input);
      assert.ok(Buffer.isBuffer(wire));
      assert.strictEqual(JSON.stringify(input), snapshotBefore);

      const decoded = v1.ExecuteSqlRequest.decode(wire);
      const begin = decoded.transaction?.begin;
      const includeReplica =
        decoded.directedReadOptions?.includeReplicas?.replicaSelections?.[0];
      const arrType = decoded.paramTypes.arr;
      const oidType = arrType.arrayElementType?.structType?.fields?.[0]?.type;

      assert.strictEqual(
        decoded.queryMode,
        v1.ExecuteSqlRequest.QueryMode.PROFILE,
      );
      assert.strictEqual(
        decoded.requestOptions?.priority,
        v1.RequestOptions.Priority.PRIORITY_HIGH,
      );
      assert.strictEqual(begin?.isolationLevel, IsolationLevel.SERIALIZABLE);
      assert.strictEqual(
        begin?.readWrite?.readLockMode,
        ReadWrite.ReadLockMode.OPTIMISTIC,
      );
      assert.strictEqual(includeReplica?.type, ReplicaType.READ_ONLY);
      assert.strictEqual(arrType.code, v1.TypeCode.ARRAY);
      assert.strictEqual(arrType.arrayElementType?.code, v1.TypeCode.STRUCT);
      assert.strictEqual(oidType?.code, v1.TypeCode.INT64);
      assert.strictEqual(oidType?.typeAnnotation, v1.TypeAnnotationCode.PG_OID);
    });

    it('should normalize singleUse, both includeReplicas and excludeReplicas, and unknown enums', () => {
      const decoded = decodeRequest({
        sql: 'SELECT 1',
        transaction: {
          singleUse: {
            isolationLevel: 'REPEATABLE_READ',
            readWrite: {readLockMode: 'PESSIMISTIC'},
          },
        },
        directedReadOptions: {
          includeReplicas: {
            replicaSelections: [{location: 'us-east1', type: 'READ_ONLY'}],
          },
          excludeReplicas: {
            replicaSelections: [{location: 'us-west1', type: 'READ_WRITE'}],
          },
        },
        queryMode: 'UNKNOWN_MODE' as unknown as v1.ExecuteSqlRequest.QueryMode,
      });

      assert.strictEqual(
        decoded.transaction?.singleUse?.isolationLevel,
        IsolationLevel.REPEATABLE_READ,
      );
      assert.strictEqual(
        decoded.transaction?.singleUse?.readWrite?.readLockMode,
        ReadWrite.ReadLockMode.PESSIMISTIC,
      );
      assert.strictEqual(
        decoded.directedReadOptions?.includeReplicas?.replicaSelections?.[0]
          ?.type,
        ReplicaType.READ_ONLY,
      );
      assert.strictEqual(
        decoded.directedReadOptions?.excludeReplicas?.replicaSelections?.[0]
          ?.type,
        ReplicaType.READ_WRITE,
      );
      assert.strictEqual(decoded.queryMode, 0);
    });

    it('should normalize null-prototype and __proto__ paramTypes safely', () => {
      const nullProtoTypes = Object.assign(Object.create(null), {
        id: {code: 'INT64'},
      }) as Record<string, v1.IType>;
      const fromNullProto = decodeRequest({
        sql: 'SELECT @id',
        paramTypes: nullProtoTypes,
      });
      assert.strictEqual(fromNullProto.paramTypes.id.code, v1.TypeCode.INT64);

      const protoTypes = JSON.parse('{"__proto__":{"code":"INT64"}}') as Record<
        string,
        v1.IType
      >;
      const fromProtoKey = decodeRequest({
        sql: 'SELECT 1',
        paramTypes: protoTypes,
      });
      assert.strictEqual(
        Object.getPrototypeOf(fromProtoKey.paramTypes),
        Object.prototype,
      );
      assert.strictEqual(
        fromProtoKey.paramTypes['__proto__'].code,
        v1.TypeCode.INT64,
      );
    });

    it('should fall back to fromObject when direct encode throws', () => {
      const encodedNumeric = Snapshot.encodeParams({
        sql: 'SELECT @n',
        params: {n: new Numeric(123 as unknown as string)},
      });
      const decoded = decodeRequest({sql: 'SELECT @n', ...encodedNumeric});
      assert.strictEqual(decoded.params?.fields?.n?.stringValue, '123');
    });
  });

  describe('response decoders', () => {
    it('should decode ResultSetMetadata, ResultSetStats, and PrecommitToken', () => {
      const metadata = decodeResultSetMetadata(
        encodeMessage(v1.ResultSetMetadata, {
          rowType: {
            fields: [
              {name: 'id', type: {code: v1.TypeCode.INT64}},
              {name: 'name', type: {code: v1.TypeCode.STRING}},
            ],
          },
          transaction: {id: Buffer.from('tx-1')},
        }),
      );
      assert.strictEqual(metadata.rowType?.fields?.[0]?.type?.code, 'INT64');
      assert.deepStrictEqual(metadata.transaction?.id, Buffer.from('tx-1'));

      const stats = decodeResultSetStats(
        encodeMessage(v1.ResultSetStats, {rowCountExact: 42}),
      );
      assert.strictEqual(stats.rowCountExact, '42');

      const token = decodePrecommitToken(
        encodeMessage(v1.MultiplexedSessionPrecommitToken, {
          precommitToken: Buffer.from('tok'),
          seqNum: 5,
        }),
      );
      assert.strictEqual(token.seqNum, 5);
      assert.deepStrictEqual(token.precommitToken, Buffer.from('tok'));
    });
  });

  describe('canUseDefaultFieldDecoders', () => {
    it('should check rowOptions and return false when codec.decode is stubbed', () => {
      for (const [options, expected] of [
        [{}, true],
        [{jsonOptions: {wrapNumbers: true}}, true],
        [{json: true}, false],
        [{columnsMetadata: {id: {}}}, false],
      ] as const) {
        assert.strictEqual(canUseDefaultFieldDecoders(options), expected);
      }

      sandbox.stub(codec, 'decode').callsFake(value => value);
      assert.strictEqual(canUseDefaultFieldDecoders({}), false);
    });
  });

  describe('decodeCellsIntoRows', () => {
    const fields = [
      {name: 'id', type: {code: 'INT64'}},
      {name: 'name', type: {code: 'STRING'}},
    ] as unknown as v1.StructType.Field[];
    const fieldNames = ['id', 'name'];
    const defaultDecoders = createFieldDecoders(fields, {}) as FieldDecoder[];

    it('should decode rows using the RowImpl fast path when fieldNames are provided', () => {
      const rows: Row[] = [];
      decodeCellsIntoRows(
        ['1', 'alice', '2', 'bob'],
        2,
        2,
        fields,
        fieldNames,
        defaultDecoders,
        {},
        rows,
      );
      assert.strictEqual(rows.length, 2);
      assert.ok(rows[0] instanceof RowImpl);
      assert.deepStrictEqual(rows[0].toJSON(), {id: 1, name: 'alice'});
      assert.deepStrictEqual(rows[1].toJSON(), {id: 2, name: 'bob'});
    });

    it('should fall back to formatRow when fieldNames is undefined or json mode is enabled', () => {
      const defaultRows: Row[] = [];
      decodeCellsIntoRows(
        ['1', 'alice'],
        1,
        2,
        fields,
        undefined,
        defaultDecoders,
        {},
        defaultRows,
      );
      assert.strictEqual(defaultRows.length, 1);
      assert.deepStrictEqual(defaultRows[0].toJSON(), {id: 1, name: 'alice'});

      const jsonOptions = {json: true, jsonOptions: {wrapNumbers: true}};
      const jsonDecoders = createFieldDecoders(
        fields,
        jsonOptions,
      ) as FieldDecoder[];
      const jsonRows: Row[] = [];
      decodeCellsIntoRows(
        ['9007199254740993', 'carol'],
        1,
        2,
        fields,
        fieldNames,
        jsonDecoders,
        jsonOptions,
        jsonRows,
      );
      const jsonRow = jsonRows[0] as unknown as {id: Int; name: string};
      assert.ok(jsonRow.id instanceof Int);
      assert.strictEqual(jsonRow.id.value, '9007199254740993');
      assert.strictEqual(jsonRow.name, 'carol');
    });

    it('should ignore zero-row batches and reject invalid batch dimensions', () => {
      const rows: Row[] = [];
      decodeCellsIntoRows(
        [],
        0,
        2,
        fields,
        fieldNames,
        defaultDecoders,
        {},
        rows,
      );
      assert.strictEqual(rows.length, 0);

      for (const [cells, numRows, numCols, names] of [
        [['1', 'alice', '2'], 2, 2, fieldNames],
        [['1', 'alice', '2'], 1.5, 2, fieldNames],
        [[], NaN, 2, fieldNames],
        [[], -1, 2, fieldNames],
        [['1', 'alice'], 1, 0, fieldNames],
        [['1'], 1, 1, fieldNames],
        [['1', 'alice'], 1, 2, ['id']],
      ] as Array<[unknown[], number, number, string[]]>) {
        assert.throws(
          () =>
            decodeCellsIntoRows(
              cells,
              numRows,
              numCols,
              fields,
              names,
              defaultDecoders,
              {},
              rows,
            ),
          RangeError,
        );
      }
    });
  });

  describe('buildHeadersString', () => {
    afterEach(() => {
      propagation.disable();
    });

    it('should dedupe lowercase headers, drop x-goog-api-client, and skip nullish values', () => {
      assert.strictEqual(buildHeadersString(undefined), '');
      assert.strictEqual(buildHeadersString({}), '');
      assert.strictEqual(
        buildHeadersString({
          'X-Foo': 'first',
          'x-foo': 'second',
          'X-Goog-Api-Client': 'dropped',
          'x-empty': '',
          'X-Null': null,
          'X-Undef': undefined,
          'invalid:skipped': null,
        }),
        'x-foo:second\nx-empty:',
      );

      const nullProtoHeaders = Object.assign(Object.create(null), {
        'X-Custom': 'ok',
      }) as Record<string, unknown>;
      assert.strictEqual(buildHeadersString(nullProtoHeaders), 'x-custom:ok');
      assert.strictEqual(buildHeadersString({toString: 'val'}), 'tostring:val');
    });

    it('should reject invalid header keys, binary keys, control characters, and Buffer values', () => {
      for (const badHeaders of [
        {'a:b': 'v'},
        {'{bad': 'v'},
        {'x-foo\r\n': 'v'},
        {'x-bin-bin': 'v'},
        {'x-k': 'bad\nval'},
        {'x-k': 'bad\0val'},
        {'x-k': Buffer.from('abc')},
      ]) {
        assert.throws(() => buildHeadersString(badHeaders), RangeError);
      }
    });

    it('should inject OpenTelemetry trace context only when enabled and ignore propagation errors', () => {
      propagation.setGlobalPropagator(new W3CTraceContextPropagator());
      const traceId = '4bf92f3577b34da6a3ce929d0e0e4736';
      const spanId = '00f067aa0ba902b7';
      const activeStub = sandbox.stub(context, 'active').returns(
        trace.setSpanContext(ROOT_CONTEXT, {
          traceId,
          spanId,
          traceFlags: TraceFlags.SAMPLED,
          traceState: new TraceState('vendor=1'),
        }),
      );

      assert.strictEqual(buildHeadersString({'x-a': '1'}), 'x-a:1');
      assert.strictEqual(
        buildHeadersString(undefined, true),
        `traceparent:00-${traceId}-${spanId}-01\ntracestate:vendor=1`,
      );

      const callerTraceparent = `00-${'1'.repeat(32)}-${'1'.repeat(16)}-01`;
      assert.strictEqual(
        buildHeadersString({'x-a': '1', Traceparent: callerTraceparent}, true),
        `x-a:1\ntraceparent:00-${traceId}-${spanId}-01\ntracestate:vendor=1`,
      );

      activeStub.returns(
        trace.setSpanContext(ROOT_CONTEXT, {
          traceId,
          spanId: '0'.repeat(16),
          traceFlags: TraceFlags.SAMPLED,
        }),
      );
      assert.strictEqual(buildHeadersString({'x-a': '1'}, true), 'x-a:1');

      sandbox.stub(propagation, 'inject').throws(new Error('inject failed'));
      assert.strictEqual(buildHeadersString({'x-a': '1'}, true), 'x-a:1');
    });
  });

  describe('createGrpcServiceError', () => {
    const asGoogleError = (err: grpc.ServiceError) =>
      err as unknown as GoogleError & {requestID?: string};

    const makeNotFoundStatusBytes = (): Buffer => {
      const errorInfo = Buffer.from(
        protobuf.Writer.create()
          .uint32(10)
          .string('SESSION_NOT_FOUND')
          .uint32(18)
          .string('spanner.googleapis.com')
          .finish(),
      );
      return encodeMessage(protos.google.rpc.Status, {
        code: grpc.status.NOT_FOUND,
        message: 'Session not found',
        details: [
          {
            type_url: 'type.googleapis.com/google.rpc.ErrorInfo',
            value: errorInfo,
          },
        ],
      });
    };

    it('should decode trailers, status details, retry info, requestId, and skip malformed trailers', () => {
      const statusBytes = makeNotFoundStatusBytes();
      const binPayload = Buffer.from([1, 2, 3]);
      const retryBytes = Buffer.from([4, 5]);

      const err = createGrpcServiceError(
        {
          errorCode: grpc.status.NOT_FOUND,
          errorMessage: 'Session not found',
          statusBytes,
          retryInfoBytes: retryBytes,
          trailersJson: JSON.stringify({
            'bad key': 'ignored',
            'x-text': ['v1', 'v2'],
            'x-raw-bin': binPayload.toString('base64'),
          }),
          requestId: '1.abc.1.1.1.1',
        },
        'fallback-id',
      );

      assert.strictEqual(err.code, grpc.status.NOT_FOUND);
      assert.strictEqual(err.message, '5 NOT_FOUND: Session not found');
      assert.deepStrictEqual(err.metadata.get('x-text'), ['v1', 'v2']);
      assert.deepStrictEqual(err.metadata.get('x-raw-bin'), [binPayload]);
      assert.deepStrictEqual(err.metadata.get('google.rpc.retryinfo-bin'), [
        retryBytes,
      ]);
      assert.strictEqual(asGoogleError(err).reason, 'SESSION_NOT_FOUND');
      assert.strictEqual(asGoogleError(err).requestID, '1.abc.1.1.1.1');
    });

    it('should parse grpc-status-details-bin from trailers and normalize invalid error codes', () => {
      const statusBytes = makeNotFoundStatusBytes();
      const trailerErr = createGrpcServiceError({
        errorCode: grpc.status.NOT_FOUND,
        errorMessage: 'Session not found',
        trailersJson: JSON.stringify({
          'grpc-status-details-bin': statusBytes.toString('base64'),
        }),
      });
      assert.strictEqual(asGoogleError(trailerErr).reason, 'SESSION_NOT_FOUND');

      for (const badCode of [0, -1, 1.5, NaN]) {
        const err = createGrpcServiceError(
          {errorCode: badCode, trailersJson: '{not-json'},
          'fallback-id',
        );
        assert.strictEqual(err.code, grpc.status.UNKNOWN);
        assert.strictEqual(asGoogleError(err).requestID, 'fallback-id');
      }

      const unknown = createGrpcServiceError({errorCode: 999});
      assert.strictEqual(unknown.code, 999);
      assert.strictEqual(
        unknown.message,
        '999 UNKNOWN: Unknown Spanner native core error',
      );
    });
  });

  describe('normalizeNativeDecodeError', () => {
    it('should wrap non-Errors, null-prototype objects, frozen Errors, and code 0 errors', () => {
      for (const [raw, expectedMessage] of [
        ['boom', 'boom'],
        [Object.create(null), '[object Object]'],
        [Object.freeze(new Error('frozen boom')), 'frozen boom'],
        [Object.assign(new Error('ok code'), {code: 0}), 'ok code'],
      ] as const) {
        const normalized = normalizeNativeDecodeError(raw);
        assert.strictEqual(normalized.code, grpc.status.UNKNOWN);
        assert.strictEqual(normalized.details, expectedMessage);
        assert.ok(normalized.metadata instanceof grpc.Metadata);
      }
    });

    it('should wrap non-numeric Error codes without mutating, preserving name and non-enumerable cause', () => {
      const original = Object.assign(new RangeError('bad range'), {
        code: 'ERR_OUT_OF_RANGE',
      });
      const wrapped = normalizeNativeDecodeError(original);

      assert.notStrictEqual(wrapped, original);
      assert.strictEqual(wrapped.code, grpc.status.UNKNOWN);
      assert.strictEqual(wrapped.name, 'RangeError');
      assert.strictEqual(wrapped.stack, original.stack);
      assert.strictEqual(original.code, 'ERR_OUT_OF_RANGE');
      assert.strictEqual(
        (wrapped as unknown as {cause: unknown}).cause,
        original,
      );
      assert.strictEqual(
        Object.prototype.propertyIsEnumerable.call(wrapped, 'cause'),
        false,
      );
    });

    it('should return valid ServiceErrors unchanged and fill missing metadata in place', () => {
      const existing = Object.assign(new Error('bad'), {
        code: grpc.status.INVALID_ARGUMENT,
        details: 'custom',
        metadata: new grpc.Metadata(),
      });
      assert.strictEqual(normalizeNativeDecodeError(existing), existing);

      const partial = new Error('partial');
      Object.defineProperties(partial, {
        code: {value: grpc.status.INVALID_ARGUMENT, enumerable: true},
        details: {value: 'read-only details', enumerable: true},
      });
      const normalized = normalizeNativeDecodeError(partial);
      assert.strictEqual(normalized, partial);
      assert.ok(normalized.metadata instanceof grpc.Metadata);
    });
  });

  describe('normalizeTimeoutMs', () => {
    it('should map caller timeouts to the native bridge sentinel contract', () => {
      const cases: Array<[Array<number | null | undefined>, number]> = [
        [[0, -0, null, NaN], 30000],
        [[-5, -0.5, -Infinity], -1],
        [[undefined, Infinity], 0],
        [[0.4], 1],
        [[1234.9], 1234],
        [[2147483000, 9_999_999_999], 2147483000],
      ];
      for (const [values, expected] of cases) {
        for (const value of values) {
          assert.strictEqual(normalizeTimeoutMs(value), expected);
        }
      }
    });
  });
});
