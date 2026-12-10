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
import {context, ROOT_CONTEXT, trace, TraceFlags} from '@opentelemetry/api';
import {protos} from '@google-cloud/spanner-api';
import v1 = protos.google.spanner.v1;
import {codec, Float, Float32, Int, Numeric} from '../../src/codec';
import {Row, RowImpl} from '../../src/partial-result-stream';
import {Snapshot} from '../../src/transaction';
import * as protocol from '../../src/native-core/protocol';

describe('native-core/protocol', () => {
  const sandbox = sinon.createSandbox();
  let savedUuidEnv: string | undefined;

  afterEach(() => {
    sandbox.restore();
    if (savedUuidEnv !== undefined) {
      process.env.SPANNER_ENABLE_UUID_AS_UNTYPED = savedUuidEnv;
      savedUuidEnv = undefined;
    } else {
      delete process.env.SPANNER_ENABLE_UUID_AS_UNTYPED;
    }
  });

  describe('SchemaCache', () => {
    const makeEntry = (name: string) => ({
      rowType: {fields: [{name}]},
      fields: [{name}] as v1.StructType.Field[],
      fieldNames: [name],
      defaultDecoders: [(v: unknown) => v],
      schemaHash: 1,
    });

    it('should evict the oldest entry and handle non-positive/NaN capacities', () => {
      const cache = new protocol.SchemaCache(2);
      cache.set('q1', makeEntry('c1'));
      cache.set('q2', makeEntry('c2'));
      cache.set('q1', makeEntry('c1_updated'));
      assert.strictEqual(cache.size, 2);
      assert.strictEqual(cache.get('q1')?.fieldNames[0], 'c1_updated');

      cache.set('q3', makeEntry('c3'));
      assert.strictEqual(cache.size, 2);
      assert.strictEqual(cache.get('q1'), undefined);
      assert.strictEqual(cache.get('q2')?.fieldNames[0], 'c2');
      assert.strictEqual(cache.get('q3')?.fieldNames[0], 'c3');

      cache.clear();
      assert.strictEqual(cache.size, 0);

      for (const cap of [0, -5]) {
        const disabled = new protocol.SchemaCache(cap);
        disabled.set('q1', makeEntry('c1'));
        assert.strictEqual(disabled.size, 0);
      }
      const nanCache = new protocol.SchemaCache(NaN);
      nanCache.set('q1', makeEntry('c1'));
      assert.strictEqual(nanCache.size, 1);
    });
  });

  describe('encodeFastReadOnlySelector', () => {
    it('should match Snapshot.encodeTimestampBounds for strong and exactStaleness', () => {
      const cases = [
        undefined,
        {},
        {returnReadTimestamp: false},
        {strong: true},
        {strong: true, returnReadTimestamp: false},
        {exactStaleness: 0},
        {exactStaleness: 1500},
        {exactStaleness: 250, returnReadTimestamp: false},
      ];
      for (const opts of cases) {
        const fast = protocol.encodeFastReadOnlySelector(opts);
        assert.ok(fast, `expected fast path for ${JSON.stringify(opts)}`);
        assert.deepStrictEqual(fast, {
          singleUse: {readOnly: Snapshot.encodeTimestampBounds(opts || {})},
        });
      }
      // Repeated exactStaleness hits return the cached selector.
      assert.strictEqual(
        protocol.encodeFastReadOnlySelector({exactStaleness: 1500}),
        protocol.encodeFastReadOnlySelector({exactStaleness: 1500}),
      );
    });

    it('should return null for complex, extra-key, non-boolean rrt, or invalid bounds', () => {
      const fallbackCases: Array<Record<string, unknown>> = [
        {maxStaleness: 5000},
        {minReadTimestamp: new Date()},
        {readTimestamp: new Date()},
        {exactStaleness: -1},
        {exactStaleness: -0},
        {exactStaleness: NaN},
        {exactStaleness: Infinity},
        {exactStaleness: 100, extraProp: 'keep-me'},
        {strong: true, exactStaleness: 100},
        {strong: true, extraProp: 'keep-me'},
        {strong: false},
        {strong: true, returnReadTimestamp: null},
        {exactStaleness: 100, returnReadTimestamp: 0},
        {unknownOpt: true},
      ];
      for (const opts of fallbackCases) {
        assert.strictEqual(protocol.encodeFastReadOnlySelector(opts), null);
      }
      const zeroSel = protocol.encodeFastReadOnlySelector({exactStaleness: 0});
      assert.strictEqual(
        Object.is(zeroSel?.singleUse?.readOnly?.exactStaleness?.seconds, 0),
        true,
      );
    });
  });

  describe('encodeFastScalarParams', () => {
    it('should match Snapshot.encodeParams for scalar params and explicit types', () => {
      const query = {
        sql: 'SELECT @s, @b, @i, @f, @nan, @inf, @wi, @wf, @wfs, @wf32, @wn, @ef, @ef32',
        params: {
          s: 'hello',
          b: true,
          i: 42,
          f: 3.14,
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
        types: {ef: 'float64', ef32: 'float32'},
      };

      const reqObj: v1.IExecuteSqlRequest = {sql: query.sql};
      assert.strictEqual(protocol.encodeFastScalarParams(query, reqObj), true);

      const stock = Snapshot.encodeParams(query);
      assert.deepStrictEqual(reqObj.params, stock.params);

      const stockEncoded = protocol.encodeExecuteSqlRequest({
        sql: query.sql,
        ...stock,
      });
      const fastEncoded = protocol.encodeExecuteSqlRequest(reqObj, true);
      assert.deepStrictEqual(
        v1.ExecuteSqlRequest.decode(fastEncoded),
        v1.ExecuteSqlRequest.decode(stockEncoded),
      );
    });

    it('should fall back on complex values, non-lowercase types, invalid wrappers, and UUID untyped env', () => {
      const req: v1.IExecuteSqlRequest = {sql: 'SELECT 1'};
      assert.strictEqual(
        protocol.encodeFastScalarParams({params: {}}, req),
        true,
      );
      assert.strictEqual(
        protocol.encodeFastScalarParams(
          {params: {toString: 'x'}, types: {}},
          req,
        ),
        true,
      );

      const fallbackQueries = [
        {types: {a: 'string'}},
        {params: {a: 1}, types: {a: 'int64', b: 'string'}},
        {params: {a: null}},
        {params: {a: [1, 2]}},
        {params: {a: Buffer.from('x')}},
        {params: {a: new Float(NaN)}},
        {params: {a: new Float(undefined as unknown as number)}},
        {params: {a: new Numeric(123 as unknown as string)}},
        {params: {a: 1.5}, types: {a: 'string'}},
        {params: {a: 42}, types: {a: 'INT64'}},
        {params: {a: 'x'}, types: {a: {type: 'string'}}},
        {params: {a: 'x'}, types: {a: 'toString'}},
      ];
      for (const q of fallbackQueries) {
        assert.strictEqual(protocol.encodeFastScalarParams(q, req), false);
      }

      const uuid = '550e8400-e29b-41d4-a716-446655440000';
      savedUuidEnv = process.env.SPANNER_ENABLE_UUID_AS_UNTYPED;
      process.env.SPANNER_ENABLE_UUID_AS_UNTYPED = 'true';
      assert.strictEqual(
        protocol.encodeFastScalarParams({params: {u: uuid}}, req),
        false,
      );
      assert.strictEqual(
        protocol.encodeFastScalarParams(
          {params: {u: uuid}, types: {u: 'string'}},
          req,
        ),
        true,
      );
    });
  });

  describe('encodeExecuteSqlRequest', () => {
    it('should normalize string enums across begin, singleUse, directedReadOptions, and paramTypes without mutating input', () => {
      const {IsolationLevel, ReadWrite} = v1.TransactionOptions;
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
          excludeReplicas: {
            replicaSelections: [{location: 'us-west1', type: 'READ_WRITE'}],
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
      const wire = protocol.encodeExecuteSqlRequest(input);
      assert.ok(Buffer.isBuffer(wire));
      assert.strictEqual(JSON.stringify(input), snapshotBefore);

      const decoded = v1.ExecuteSqlRequest.decode(wire);
      const {QueryMode} = v1.ExecuteSqlRequest;
      const {Priority} = v1.RequestOptions;
      const {Type: ReplicaType} = v1.DirectedReadOptions.ReplicaSelection;
      assert.strictEqual(decoded.queryMode, QueryMode.PROFILE);
      assert.strictEqual(
        decoded.requestOptions?.priority,
        Priority.PRIORITY_HIGH,
      );
      assert.strictEqual(
        decoded.transaction?.begin?.isolationLevel,
        IsolationLevel.SERIALIZABLE,
      );
      assert.strictEqual(
        decoded.transaction?.begin?.readWrite?.readLockMode,
        ReadWrite.ReadLockMode.OPTIMISTIC,
      );
      assert.strictEqual(
        decoded.directedReadOptions?.excludeReplicas?.replicaSelections?.[0]
          ?.type,
        ReplicaType.READ_WRITE,
      );
      assert.strictEqual(
        decoded.paramTypes.arr.arrayElementType?.structType?.fields?.[0]?.type
          ?.typeAnnotation,
        v1.TypeAnnotationCode.PG_OID,
      );

      // singleUse enum normalization + unknown string fallback to 0
      const decodedSingle = v1.ExecuteSqlRequest.decode(
        protocol.encodeExecuteSqlRequest({
          sql: 'SELECT 1',
          transaction: {
            singleUse: {
              isolationLevel: 'REPEATABLE_READ',
              readWrite: {readLockMode: 'PESSIMISTIC'},
            },
          },
          queryMode:
            'UNKNOWN_MODE' as unknown as v1.ExecuteSqlRequest.QueryMode,
        }),
      );
      assert.strictEqual(
        decodedSingle.transaction?.singleUse?.isolationLevel,
        IsolationLevel.REPEATABLE_READ,
      );
      assert.strictEqual(
        decodedSingle.transaction?.singleUse?.readWrite?.readLockMode,
        ReadWrite.ReadLockMode.PESSIMISTIC,
      );
      assert.strictEqual(decodedSingle.queryMode, 0);

      // Non-string Numeric.value via Snapshot.encodeParams fallback coerces via fromObject.
      const encodedNumeric = Snapshot.encodeParams({
        sql: 'SELECT @n',
        params: {n: new Numeric(123 as unknown as string)},
      });
      const decodedCoerced = v1.ExecuteSqlRequest.decode(
        protocol.encodeExecuteSqlRequest({sql: 'SELECT @n', ...encodedNumeric}),
      );
      assert.strictEqual(decodedCoerced.params?.fields?.n?.stringValue, '123');
    });
  });

  describe('response decoders, SchemaCache isolation, and decodeCellsIntoRows', () => {
    it('should decode ResultSetMetadata, ResultSetStats, and PrecommitToken', () => {
      const meta = protocol.decodeResultSetMetadata(
        Buffer.from(
          v1.ResultSetMetadata.encode({
            rowType: {
              fields: [
                {name: 'id', type: {code: v1.TypeCode.INT64}},
                {name: 'name', type: {code: v1.TypeCode.STRING}},
              ],
            },
            transaction: {id: Buffer.from('tx-1')},
          }).finish(),
        ),
      );
      assert.strictEqual(meta.rowType?.fields?.[0]?.type?.code, 'INT64');
      assert.deepStrictEqual(meta.transaction?.id, Buffer.from('tx-1'));

      const stats = protocol.decodeResultSetStats(
        Buffer.from(v1.ResultSetStats.encode({rowCountExact: 42}).finish()),
      );
      assert.strictEqual(stats.rowCountExact, '42');

      const token = protocol.decodePrecommitToken(
        Buffer.from(
          v1.MultiplexedSessionPrecommitToken.encode({
            precommitToken: Buffer.from('tok'),
            seqNum: 5,
          }).finish(),
        ),
      );
      assert.strictEqual(token.seqNum, 5);
      assert.deepStrictEqual(token.precommitToken, Buffer.from('tok'));
    });

    it('should decode cells via RowImpl fast path, JSON mode, bounds checks, and skip caching when stubbed', () => {
      const cache = new protocol.SchemaCache(8);
      const rowType: v1.IStructType = {
        fields: [
          {name: 'id', type: {code: 'INT64'}},
          {name: 'name', type: {code: 'STRING'}},
        ],
      };

      for (const [opts, expected] of [
        [{}, true],
        [{jsonOptions: {wrapNumbers: true}}, true],
        [{json: true}, false],
        [{columnsMetadata: {id: {}}}, false],
      ] as const) {
        assert.strictEqual(protocol.canUseDefaultFieldDecoders(opts), expected);
      }

      // Stubbed codec.decode must not poison SchemaCache.
      const stub = sandbox.stub(codec, 'decode').callsFake(v => v);
      protocol.populateAndCacheSchemaFromMetadata(
        cache,
        'stubbed',
        rowType,
        1,
        {},
      );
      assert.strictEqual(cache.get('stubbed'), undefined);
      stub.restore();

      const s = protocol.populateAndCacheSchemaFromMetadata(
        cache,
        'db|SELECT id, name',
        rowType,
        12345,
        {},
      );
      assert.strictEqual(cache.get('db|SELECT id, name')?.schemaHash, 12345);

      const rows: Row[] = [];
      const decode = (cells: unknown[], r: number, c: number) =>
        protocol.decodeCellsIntoRows(
          cells,
          r,
          c,
          s.fields,
          s.fieldNames,
          s.decoders,
          {},
          rows,
        );
      decode(['1', 'alice', '2', 'bob'], 2, 2);
      assert.strictEqual(rows.length, 2);
      assert.ok(rows[0] instanceof RowImpl);
      assert.deepStrictEqual(rows[0].toJSON(), {id: 1, name: 'alice'});
      assert.deepStrictEqual(rows[1].toJSON(), {id: 2, name: 'bob'});

      // Zero-row batch is a no-op; truncated or mismatched dimensions throw RangeError.
      decode([], 0, 2);
      assert.strictEqual(rows.length, 2);
      assert.throws(() => decode(['1', 'alice', '2'], 2, 2), RangeError);
      assert.throws(() => decode(['1'], 1, 1), RangeError);

      const jsonOpts = {json: true, jsonOptions: {wrapNumbers: true}};
      const js = protocol.populateAndCacheSchemaFromMetadata(
        cache,
        'db|SELECT id, name',
        rowType,
        12345,
        jsonOpts,
      );
      const jsonRows: Row[] = [];
      protocol.decodeCellsIntoRows(
        ['9007199254740993', 'carol'],
        1,
        2,
        js.fields,
        js.fieldNames,
        js.decoders,
        jsonOpts,
        jsonRows,
      );
      const jsonObj = jsonRows[0] as unknown as {id: Int; name: string};
      assert.ok(jsonObj.id instanceof Int);
      assert.strictEqual(jsonObj.id.value, '9007199254740993');
      assert.strictEqual(jsonObj.name, 'carol');
    });
  });

  describe('buildHeadersString', () => {
    it('should lowercase/sanitize headers, skip invalid spans, and inject traceparent once', () => {
      assert.strictEqual(
        protocol.buildHeadersString(
          {'X-Foo\r\n': 'bar\nbaz', '\r\n': 'dropped', 'x-empty': ''},
          undefined,
          false,
        ),
        'x-foo:bar baz\nx-empty:',
      );

      const validSpan = {
        traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
        spanId: '00f067aa0ba902b7',
        traceFlags: TraceFlags.SAMPLED,
      };
      const activeStub = sandbox
        .stub(context, 'active')
        .returns(trace.setSpanContext(ROOT_CONTEXT, validSpan));

      assert.strictEqual(
        protocol.buildHeadersString(undefined, '', true),
        'traceparent:00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01',
      );
      assert.strictEqual(
        protocol.buildHeadersString(undefined, 'x-a:1', true),
        'x-a:1\ntraceparent:00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01',
      );
      const existingTp =
        '00-11111111111111111111111111111111-1111111111111111-01';
      assert.strictEqual(
        protocol.buildHeadersString({Traceparent: existingTp}, undefined, true),
        `traceparent:${existingTp}`,
      );

      activeStub.returns(
        trace.setSpanContext(ROOT_CONTEXT, {
          traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
          spanId: '0000000000000000',
          traceFlags: TraceFlags.SAMPLED,
        }),
      );
      assert.strictEqual(
        protocol.buildHeadersString(undefined, 'x-a:1', true),
        'x-a:1',
      );
    });
  });

  describe('createGrpcServiceError, normalizeNativeDecodeError, and normalizeTimeoutMs', () => {
    it('should decode trailers, status details (direct and via trailersJson), errorCode=0, and isolate bad trailers', () => {
      // google.rpc.ErrorInfo wire bytes: field 1 (reason), field 2 (domain)
      const errorInfoBytes = Buffer.from(
        protobuf.Writer.create()
          .uint32(10)
          .string('SESSION_NOT_FOUND')
          .uint32(18)
          .string('spanner.googleapis.com')
          .finish(),
      );
      const statusBytes = Buffer.from(
        protos.google.rpc.Status.encode({
          code: grpc.status.NOT_FOUND,
          message: 'Session not found',
          details: [
            {
              type_url: 'type.googleapis.com/google.rpc.ErrorInfo',
              value: errorInfoBytes,
            },
          ],
        }).finish(),
      );
      const binPayload = Buffer.from([1, 2, 3]);
      const retryBytes = Buffer.from([4, 5]);

      const err = protocol.createGrpcServiceError(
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

      const asErr = (e: grpc.ServiceError) =>
        e as unknown as GoogleError & {requestID?: string};
      assert.strictEqual(err.code, grpc.status.NOT_FOUND);
      assert.strictEqual(err.message, '5 NOT_FOUND: Session not found');
      assert.deepStrictEqual(err.metadata.get('x-text'), ['v1', 'v2']);
      assert.deepStrictEqual(err.metadata.get('x-raw-bin'), [binPayload]);
      assert.deepStrictEqual(err.metadata.get('google.rpc.retryinfo-bin'), [
        retryBytes,
      ]);
      assert.strictEqual(asErr(err).reason, 'SESSION_NOT_FOUND');
      assert.strictEqual(asErr(err).requestID, '1.abc.1.1.1.1');

      const trailerStatusErr = protocol.createGrpcServiceError({
        errorCode: grpc.status.NOT_FOUND,
        errorMessage: 'Session not found',
        trailersJson: JSON.stringify({
          'grpc-status-details-bin': statusBytes.toString('base64'),
        }),
      });
      assert.strictEqual(asErr(trailerStatusErr).reason, 'SESSION_NOT_FOUND');

      const zeroCodeErr = protocol.createGrpcServiceError(
        {errorCode: 0, trailersJson: '{not-json'},
        'fallback-id',
      );
      assert.strictEqual(zeroCodeErr.code, grpc.status.UNKNOWN);
      assert.strictEqual(asErr(zeroCodeErr).requestID, 'fallback-id');
      const unknownCodeErr = protocol.createGrpcServiceError({errorCode: 999});
      assert.strictEqual(unknownCodeErr.code, 999);
      assert.strictEqual(
        unknownCodeErr.message,
        '999 UNKNOWN: Unknown Spanner native core error',
      );
    });

    it('should normalize decode errors (including frozen Errors) and timeout sentinels', () => {
      for (const [raw, msg] of [
        ['boom', 'boom'],
        [Object.freeze(new Error('frozen boom')), 'frozen boom'],
      ] as const) {
        const norm = protocol.normalizeNativeDecodeError(raw);
        assert.strictEqual(norm.code, grpc.status.UNKNOWN);
        assert.strictEqual(norm.details, msg);
        assert.ok(norm.metadata instanceof grpc.Metadata);
      }

      const existing = Object.assign(new Error('bad'), {
        code: grpc.status.INVALID_ARGUMENT,
        details: 'custom',
        metadata: new grpc.Metadata(),
      });
      assert.strictEqual(
        protocol.normalizeNativeDecodeError(existing),
        existing,
      );

      for (const t of [0, -0, null, NaN]) {
        assert.strictEqual(protocol.normalizeTimeoutMs(t), 30000);
      }
      for (const t of [-5, -0.5, -Infinity]) {
        assert.strictEqual(protocol.normalizeTimeoutMs(t), -1);
      }
      for (const t of [undefined, Infinity]) {
        assert.strictEqual(protocol.normalizeTimeoutMs(t), 0);
      }
      assert.strictEqual(protocol.normalizeTimeoutMs(0.4), 1);
      assert.strictEqual(protocol.normalizeTimeoutMs(1234.9), 1234);
      assert.strictEqual(protocol.normalizeTimeoutMs(2147483000), 2147483000);
      assert.strictEqual(
        protocol.normalizeTimeoutMs(9_999_999_999),
        2147483000,
      );
    });
  });
});
