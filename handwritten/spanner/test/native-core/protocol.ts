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

import {deepStrictEqual as deq, ok, strictEqual as eq, throws} from 'assert';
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
import {Row, RowImpl} from '../../src/partial-result-stream';
import {
  ExecuteSqlRequest,
  Snapshot,
  Statement,
  TimestampBounds,
} from '../../src/transaction';
import * as p from '../../src/native-core/protocol';

describe('native-core/protocol', () => {
  const sandbox = sinon.createSandbox();
  const S = grpc.status;

  afterEach(() => {
    sandbox.restore();
    propagation.disable();
  });

  describe('SchemaCache', () => {
    const makeEntry = (name: string, schemaHash = 1) => ({
      rowType: {fields: [{name, type: {code: 'STRING' as const}}]},
      fields: [
        {name, type: {code: 'STRING'}},
      ] as unknown as v1.StructType.Field[],
      fieldNames: [name],
      defaultDecoders: [(v: unknown) => v],
      schemaHash,
    });

    it('should evict oldest entry, refresh on update, enforce bounds, and isolate rowType mutations', () => {
      const cache = new p.SchemaCache(2);
      cache.set('q1', makeEntry('c1', 1));
      cache.set('q2', makeEntry('c2', 2));
      cache.set('q1', makeEntry('c1_updated', 3));
      eq(cache.size, 2);
      eq(cache.get('q1')?.fieldNames[0], 'c1_updated');

      cache.set('q3', makeEntry('c3', 4));
      eq(cache.size, 2);
      eq(cache.get('q2'), undefined);
      eq(cache.get('q1')?.fieldNames[0], 'c1_updated');
      eq(cache.get('q3')?.fieldNames[0], 'c3');

      const orig = makeEntry('orig', 5);
      cache.set('q4', orig);
      orig.rowType.fields[0].name = 'mutated_input';
      const hit = cache.get('q4')!;
      eq(hit.rowType.fields?.[0]?.name, 'orig');
      hit.rowType.fields![0].name = 'mutated_hit';
      eq(cache.get('q4')?.rowType.fields?.[0]?.name, 'orig');

      cache.clear();
      for (const badHash of [0, -1, 1.5, 0x1000000, NaN]) {
        cache.set(`bad_${badHash}`, makeEntry('c', badHash));
      }
      cache.set('x'.repeat(8193), makeEntry('big', 7));
      eq(cache.size, 0);

      for (const cap of [0, -5, -Infinity, Infinity, NaN]) {
        const disabled = new p.SchemaCache(cap);
        disabled.set('q1', makeEntry('c1', 1));
        eq(disabled.size, 0);
      }
    });
  });

  describe('encodeFastReadOnlySelector', () => {
    const fastSel = p.encodeFastReadOnlySelector;
    it('should match Snapshot.encodeTimestampBounds, accept TimestampBounds, and freeze singletons', () => {
      const typedBounds: TimestampBounds = {strong: true};
      const strongSel = fastSel(typedBounds)!;
      ok(
        Object.isFrozen(strongSel) &&
          Object.isFrozen(strongSel.singleUse) &&
          Object.isFrozen(strongSel.singleUse?.readOnly),
      );

      for (const opts of [
        undefined,
        {},
        {returnReadTimestamp: false},
        {strong: true},
        {strong: true, returnReadTimestamp: false},
        {exactStaleness: 0},
        {exactStaleness: -0},
        {exactStaleness: 1500},
        {exactStaleness: 250, returnReadTimestamp: false},
      ]) {
        deq(fastSel(opts), {
          singleUse: {readOnly: Snapshot.encodeTimestampBounds(opts || {})},
        });
      }
    });

    it('should return null for complex, inherited/getter, extra-key, non-boolean rrt, or invalid bounds', () => {
      const getterProto = Object.defineProperty({}, 'maxStaleness', {
        get: () => 5000,
      });
      for (const opts of [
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
        eq(fastSel(opts), null);
      }
    });
  });

  describe('encodeFastScalarParams', () => {
    it('should match Snapshot.encodeParams for scalar params, explicit types, and Statement/ExecuteSqlRequest', () => {
      const stmt: Statement = {
        sql: 'SELECT @a',
        params: {a: 1},
        types: {a: 'int64'},
      };
      const execReq: ExecuteSqlRequest = {sql: 'SELECT @a', params: {a: 'x'}};
      ok(p.encodeFastScalarParams(stmt, {sql: stmt.sql}));
      ok(p.encodeFastScalarParams(execReq, {sql: execReq.sql}));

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
      eq(p.encodeFastScalarParams(query, reqObj), true);
      eq(Object.isFrozen(reqObj.paramTypes!.s), true);

      const stock = Snapshot.encodeParams(query);
      deq(reqObj.params, stock.params);
      const dec = (r: v1.IExecuteSqlRequest) =>
        v1.ExecuteSqlRequest.decode(p.encodeExecuteSqlRequest(r));
      deq(dec(reqObj), dec({sql: query.sql, ...stock}));
    });

    it('should fall back without mutating reqObj on complex values, __proto__, invalid wrappers, and UUID env', () => {
      const fast = p.encodeFastScalarParams;
      ok(fast({params: {}}, {sql: 'SELECT 1'}));
      const toStrKey = 'toString';
      const toStrReq: v1.IExecuteSqlRequest = {sql: 'SELECT @toString'};
      ok(fast({params: {[toStrKey]: 'x'}, types: {}}, toStrReq));
      eq(toStrReq.paramTypes?.[toStrKey]?.code, v1.TypeCode.STRING);

      for (const q of [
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
        const fresh: v1.IExecuteSqlRequest = {sql: 'SELECT 1'};
        eq(fast(q, fresh), false);
        eq(fresh.params, undefined);
        eq(fresh.paramTypes, undefined);
      }

      const uuid = '550e8400-e29b-41d4-a716-446655440000';
      const prev = process.env.SPANNER_ENABLE_UUID_AS_UNTYPED;
      try {
        process.env.SPANNER_ENABLE_UUID_AS_UNTYPED = 'true';
        eq(fast({params: {u: uuid}}, {sql: 'SELECT'}), false);
        eq(
          fast({params: {u: uuid}, types: {u: 'string'}}, {sql: 'SELECT'}),
          true,
        );
      } finally {
        if (prev !== undefined) {
          process.env.SPANNER_ENABLE_UUID_AS_UNTYPED = prev;
        } else {
          delete process.env.SPANNER_ENABLE_UUID_AS_UNTYPED;
        }
      }
    });
  });

  describe('encodeExecuteSqlRequest', () => {
    it('should normalize all string enums without mutating input and fall back to fromObject', () => {
      const {IsolationLevel: Iso, ReadWrite} = v1.TransactionOptions;
      const {Type: RType} = v1.DirectedReadOptions.ReplicaSelection;
      const dec = (r: v1.IExecuteSqlRequest) =>
        v1.ExecuteSqlRequest.decode(p.encodeExecuteSqlRequest(r));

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
      const wire = p.encodeExecuteSqlRequest(input);
      ok(Buffer.isBuffer(wire));
      eq(JSON.stringify(input), snapshotBefore);

      const d = v1.ExecuteSqlRequest.decode(wire);
      const begin = d.transaction?.begin;
      const inc =
        d.directedReadOptions?.includeReplicas?.replicaSelections?.[0];
      const arr = d.paramTypes.arr;
      const oid = arr.arrayElementType?.structType?.fields?.[0]?.type;
      eq(d.queryMode, v1.ExecuteSqlRequest.QueryMode.PROFILE);
      eq(d.requestOptions?.priority, v1.RequestOptions.Priority.PRIORITY_HIGH);
      eq(begin?.isolationLevel, Iso.SERIALIZABLE);
      eq(begin?.readWrite?.readLockMode, ReadWrite.ReadLockMode.OPTIMISTIC);
      eq(inc?.type, RType.READ_ONLY);
      eq(arr.code, v1.TypeCode.ARRAY);
      eq(arr.arrayElementType?.code, v1.TypeCode.STRUCT);
      eq(oid?.code, v1.TypeCode.INT64);
      eq(oid?.typeAnnotation, v1.TypeAnnotationCode.PG_OID);

      const ds = dec({
        sql: 'SELECT 1',
        transaction: {
          singleUse: {
            isolationLevel: 'REPEATABLE_READ',
            readWrite: {readLockMode: 'PESSIMISTIC'},
          },
        },
        directedReadOptions: {
          excludeReplicas: {
            replicaSelections: [{location: 'us-west1', type: 'READ_WRITE'}],
          },
        },
        queryMode: 'UNKNOWN_MODE' as unknown as v1.ExecuteSqlRequest.QueryMode,
      });
      const single = ds.transaction?.singleUse;
      const exc =
        ds.directedReadOptions?.excludeReplicas?.replicaSelections?.[0];
      eq(single?.isolationLevel, Iso.REPEATABLE_READ);
      eq(single?.readWrite?.readLockMode, ReadWrite.ReadLockMode.PESSIMISTIC);
      eq(exc?.type, RType.READ_WRITE);
      eq(ds.queryMode, 0);

      const encNum = Snapshot.encodeParams({
        sql: 'SELECT @n',
        params: {n: new Numeric(123 as unknown as string)},
      });
      eq(
        dec({sql: 'SELECT @n', ...encNum}).params?.fields?.n?.stringValue,
        '123',
      );
    });
  });

  describe('response decoders, SchemaCache isolation, and decodeCellsIntoRows', () => {
    it('should decode ResultSetMetadata, ResultSetStats, and PrecommitToken', () => {
      const enc = <T>(m: {encode(x: T): {finish(): Uint8Array}}, v: T) =>
        Buffer.from(m.encode(v).finish());
      const meta = p.decodeResultSetMetadata(
        enc(v1.ResultSetMetadata, {
          rowType: {
            fields: [
              {name: 'id', type: {code: v1.TypeCode.INT64}},
              {name: 'name', type: {code: v1.TypeCode.STRING}},
            ],
          },
          transaction: {id: Buffer.from('tx-1')},
        }),
      );
      eq(meta.rowType?.fields?.[0]?.type?.code, 'INT64');
      deq(meta.transaction?.id, Buffer.from('tx-1'));

      const stats = p.decodeResultSetStats(
        enc(v1.ResultSetStats, {rowCountExact: 42}),
      );
      eq(stats.rowCountExact, '42');

      const token = p.decodePrecommitToken(
        enc(v1.MultiplexedSessionPrecommitToken, {
          precommitToken: Buffer.from('tok'),
          seqNum: 5,
        }),
      );
      eq(token.seqNum, 5);
      deq(token.precommitToken, Buffer.from('tok'));
    });

    it('should decode cells via RowImpl fast path, JSON mode, bounds checks, and skip caching when stubbed or unhashed', () => {
      const cache = new p.SchemaCache(8);
      const rowType: v1.IStructType = {
        fields: [
          {name: 'id', type: {code: 'INT64'}},
          {name: 'name', type: {code: 'STRING'}},
        ],
      };
      const pop = (key: string, hash: number, opts = {}) =>
        p.populateAndCacheSchemaFromMetadata(cache, key, rowType, hash, opts);

      for (const [opts, expected] of [
        [{}, true],
        [{jsonOptions: {wrapNumbers: true}}, true],
        [{json: true}, false],
        [{columnsMetadata: {id: {}}}, false],
      ] as const) {
        eq(p.canUseDefaultFieldDecoders(opts), expected);
      }

      const stub = sandbox.stub(codec, 'decode').callsFake(v => v);
      pop('stubbed', 1);
      eq(cache.get('stubbed'), undefined);
      stub.restore();
      pop('no_hash', 0);
      eq(cache.get('no_hash'), undefined);

      const s = pop('db|SELECT id, name', 12345);
      eq(cache.get('db|SELECT id, name')?.schemaHash, 12345);

      const rows: Row[] = [];
      const dec = (cells: unknown[], r: number, c: number) =>
        p.decodeCellsIntoRows(
          cells,
          r,
          c,
          s.fields,
          s.fieldNames,
          s.decoders,
          {},
          rows,
        );
      dec(['1', 'alice', '2', 'bob'], 2, 2);
      eq(rows.length, 2);
      ok(rows[0] instanceof RowImpl);
      deq(rows[0].toJSON(), {id: 1, name: 'alice'});
      deq(rows[1].toJSON(), {id: 2, name: 'bob'});

      dec([], 0, 2);
      eq(rows.length, 2);
      for (const [cells, r, c] of [
        [['1', 'alice', '2'], 2, 2],
        [['1', 'alice', '2'], 1.5, 2],
        [[], NaN, 2],
        [['1'], 1, 1],
      ] as Array<[unknown[], number, number]>) {
        throws(() => dec(cells, r, c), RangeError);
      }

      const jsonOpts = {json: true, jsonOptions: {wrapNumbers: true}};
      const {
        fields: jf,
        fieldNames: jn,
        decoders: jd,
      } = pop('db|SELECT id, name', 12345, jsonOpts);
      const jsonRows: Row[] = [];
      p.decodeCellsIntoRows(
        ['9007199254740993', 'carol'],
        1,
        2,
        jf,
        jn,
        jd,
        jsonOpts,
        jsonRows,
      );
      const j = jsonRows[0] as unknown as {id: Int; name: string};
      ok(j.id instanceof Int);
      eq(j.id.value, '9007199254740993');
      eq(j.name, 'carol');
    });
  });

  describe('buildHeadersString', () => {
    it('should validate/dedupe headers, drop x-goog-api-client, and propagate OTel context when enabled', () => {
      const hdrs = p.buildHeadersString;
      eq(
        hdrs({
          'X-Foo': 'first',
          'x-foo': 'second',
          'X-Goog-Api-Client': 'dropped',
          'x-empty': '',
        }),
        'x-foo:second\nx-empty:',
      );

      for (const bad of [
        {'a:b': 'v'},
        {'{bad': 'v'},
        {'x-foo\r\n': 'v'},
        {'x-bin-bin': 'v'},
        {'x-k': 'bad\nval'},
        {'x-k': 'bad\0val'},
        {'x-k': Buffer.from('abc')},
      ]) {
        throws(() => hdrs(bad), RangeError);
      }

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

      eq(hdrs({'x-a': '1'}), 'x-a:1');
      const callerTp = `00-${'1'.repeat(32)}-${'1'.repeat(16)}-01`;
      eq(
        hdrs({'x-a': '1', Traceparent: callerTp}, true),
        `x-a:1\ntraceparent:00-${traceId}-${spanId}-01\ntracestate:vendor=1`,
      );

      activeStub.returns(
        trace.setSpanContext(ROOT_CONTEXT, {
          traceId,
          spanId: '0'.repeat(16),
          traceFlags: TraceFlags.SAMPLED,
        }),
      );
      eq(hdrs({'x-a': '1'}, true), 'x-a:1');
    });
  });

  describe('createGrpcServiceError, normalizeNativeDecodeError, and normalizeTimeoutMs', () => {
    it('should decode trailers, status details, invalid errorCodes, and isolate bad trailers', () => {
      const errInfo = Buffer.from(
        protobuf.Writer.create()
          .uint32(10)
          .string('SESSION_NOT_FOUND')
          .uint32(18)
          .string('spanner.googleapis.com')
          .finish(),
      );
      const statusBytes = Buffer.from(
        protos.google.rpc.Status.encode({
          code: S.NOT_FOUND,
          message: 'Session not found',
          details: [
            {
              type_url: 'type.googleapis.com/google.rpc.ErrorInfo',
              value: errInfo,
            },
          ],
        }).finish(),
      );
      const binPayload = Buffer.from([1, 2, 3]);
      const retryBytes = Buffer.from([4, 5]);
      const makeErr = p.createGrpcServiceError;
      const asErr = (e: grpc.ServiceError) =>
        e as unknown as GoogleError & {requestID?: string};

      const err = makeErr(
        {
          errorCode: S.NOT_FOUND,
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

      eq(err.code, S.NOT_FOUND);
      eq(err.message, '5 NOT_FOUND: Session not found');
      deq(err.metadata.get('x-text'), ['v1', 'v2']);
      deq(err.metadata.get('x-raw-bin'), [binPayload]);
      deq(err.metadata.get('google.rpc.retryinfo-bin'), [retryBytes]);
      eq(asErr(err).reason, 'SESSION_NOT_FOUND');
      eq(asErr(err).requestID, '1.abc.1.1.1.1');

      const trailerErr = makeErr({
        errorCode: S.NOT_FOUND,
        errorMessage: 'Session not found',
        trailersJson: JSON.stringify({
          'grpc-status-details-bin': statusBytes.toString('base64'),
        }),
      });
      eq(asErr(trailerErr).reason, 'SESSION_NOT_FOUND');

      for (const badCode of [0, -1, 1.5, NaN]) {
        const bad = makeErr(
          {errorCode: badCode, trailersJson: '{not-json'},
          'fallback-id',
        );
        eq(bad.code, S.UNKNOWN);
        eq(asErr(bad).requestID, 'fallback-id');
      }
      const unknown = makeErr({errorCode: 999});
      eq(unknown.code, 999);
      eq(unknown.message, '999 UNKNOWN: Unknown Spanner native core error');
    });

    it('should normalize decode errors (null-proto, string code, frozen) and timeout sentinels', () => {
      for (const [raw, msg] of [
        ['boom', 'boom'],
        [Object.create(null), '[object Object]'],
        [Object.freeze(new Error('frozen boom')), 'frozen boom'],
        [Object.assign(new Error('ok code'), {code: 0}), 'ok code'],
      ] as const) {
        const norm = p.normalizeNativeDecodeError(raw);
        eq(norm.code, S.UNKNOWN);
        eq(norm.details, msg);
        ok(norm.metadata instanceof grpc.Metadata);
      }

      const nodeErr = Object.assign(new Error('bad range'), {
        code: 'ERR_OUT_OF_RANGE',
      });
      eq(p.normalizeNativeDecodeError(nodeErr).code, S.UNKNOWN);
      eq(nodeErr.code, 'ERR_OUT_OF_RANGE');

      const existing = Object.assign(new Error('bad'), {
        code: S.INVALID_ARGUMENT,
        details: 'custom',
        metadata: new grpc.Metadata(),
      });
      eq(p.normalizeNativeDecodeError(existing), existing);

      const cases: Array<[Array<number | null | undefined>, number]> = [
        [[0, -0, null, NaN], 30000],
        [[-5, -0.5, -Infinity], -1],
        [[undefined, Infinity], 0],
        [[0.4], 1],
        [[1234.9], 1234],
        [[2147483000, 9_999_999_999], 2147483000],
      ];
      for (const [vals, exp] of cases) {
        vals.forEach(t => eq(p.normalizeTimeoutMs(t), exp));
      }
    });
  });
});
