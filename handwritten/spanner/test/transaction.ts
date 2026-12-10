/*!
 * Copyright 2017 Google Inc. All Rights Reserved.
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

import {PreciseDate} from '@google-cloud/precise-date';
import * as assert from 'assert';
import {before, beforeEach, afterEach, describe, it} from 'mocha';
import {EventEmitter} from 'events';
import {common as p} from 'protobufjs';
import {proxyquire} from 'google-test-utils';
import * as sinon from 'sinon';

import {codec} from '../src/codec';
import {protos} from '@google-cloud/spanner-api';
import google = protos.google;
import * as common from '../src/common';
const {
  CLOUD_RESOURCE_HEADER,
  LEADER_AWARE_ROUTING_HEADER,
  AFE_SERVER_TIMING_HEADER,
} = common;
import {
  X_GOOG_SPANNER_REQUEST_ID_HEADER,
  craftRequestId,
} from '../src/request_id_header';
import RequestOptions = google.spanner.v1.RequestOptions;
import ReadLockMode = google.spanner.v1.TransactionOptions.ReadWrite.ReadLockMode;
import IsolationLevel = google.spanner.v1.TransactionOptions.IsolationLevel;
import {
  BatchUpdateOptions,
  ExecuteSqlRequest,
  ReadRequest,
} from '../src/transaction';
import {
  PartialResultStream,
  partialResultStream as realPartialResultStream,
  Row,
} from '../src/partial-result-stream';
import {Session} from '../src/session';
import {grpc} from 'google-gax';
import * as through from 'through2';

import {convertToIValue} from './partial-result-stream';

describe('Transaction', () => {
  const sandbox = sinon.createSandbox();

  const REQUEST = sandbox.stub();
  const REQUEST_STREAM = sandbox.stub();
  const SESSION_NAME = 'session-123';

  const SPANNER = {
    routeToLeaderEnabled: true,
    directedReadOptions: {},
    defaultTransactionOptions: {
      isolationLevel: IsolationLevel.ISOLATION_LEVEL_UNSPECIFIED,
      readLockMode: ReadLockMode.READ_LOCK_MODE_UNSPECIFIED,
    },
  };

  const INSTANCE = {
    parent: SPANNER,
  };

  const DATABASE = {
    formattedName_: 'formatted-database-name',
    parent: INSTANCE,
  };

  const SESSION = {
    parent: DATABASE,
    formattedName_: SESSION_NAME,
    request: REQUEST,
    requestStream: REQUEST_STREAM,
    commonHeaders_: {
      [CLOUD_RESOURCE_HEADER]: 'formatted-database-name',
      [AFE_SERVER_TIMING_HEADER]: 'true',
    },
  };

  function createSession(options?: {routeToLeaderEnabled?: boolean}): Session {
    return Object.assign({}, SESSION, {
      parent: {
        ...DATABASE,
        parent: {
          ...INSTANCE,
          parent: {
            ...SPANNER,
            routeToLeaderEnabled: options?.routeToLeaderEnabled,
          },
        },
      },
    }) as unknown as Session;
  }

  const PARTIAL_RESULT_STREAM = sandbox.stub();
  const PROMISIFY_ALL = sandbox.stub();

  const fakeDirectedReadOptions = {
    includeReplicas: {
      replicaSelections: [
        {
          location: 'us-west1',
          type: protos.google.spanner.v1.DirectedReadOptions.ReplicaSelection
            .Type.READ_ONLY,
        },
      ],
      autoFailoverDisabled: true,
    },
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let Snapshot;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let Dml;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let Transaction;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let PartitionedDml;

  before(() => {
    const txns = proxyquire('../src/transaction', {
      '@google-cloud/promisify': {promisifyAll: PROMISIFY_ALL},
      './codec': {codec},
      './partial-result-stream': {
        ...require('../src/partial-result-stream'),
        partialResultStream: PARTIAL_RESULT_STREAM,
      },
    });

    Snapshot = txns.Snapshot;
    Dml = txns.Dml;
    Transaction = txns.Transaction;
    PartitionedDml = txns.PartitionedDml;
  });

  afterEach(() => sandbox.restore());

  describe('Snapshot', () => {
    const OPTIONS = {a: 'b', c: 'd'};

    let snapshot;

    beforeEach(() => {
      sandbox.stub(Snapshot, 'encodeTimestampBounds').returns(OPTIONS);
      snapshot = new Snapshot(SESSION);
    });

    describe('initialization', () => {
      it('should promisify all the things', () => {
        const expectedOptions = sinon.match({
          exclude: ['configureTagOptions', 'end'],
        });

        const stub = PROMISIFY_ALL.withArgs(Snapshot, expectedOptions);

        assert.strictEqual(stub.callCount, 1);
      });

      it('should extend EventEmitter', () => {
        assert(snapshot instanceof EventEmitter);
      });

      it('should default `ended` to false', () => {
        assert.strictEqual(snapshot.ended, false);
      });

      it('should localize the session', () => {
        assert.strictEqual(snapshot.session, SESSION);
      });

      it('should localize `Session#request`', () => {
        snapshot.request();
        assert.strictEqual(REQUEST.callCount, 1);
      });

      it('should localize `Session#requestStream`', () => {
        snapshot.requestStream();
        assert.strictEqual(REQUEST_STREAM.callCount, 1);
      });

      it('should keep `request` and `requestStream` usable when detached', () => {
        REQUEST.resetHistory();
        REQUEST_STREAM.resetHistory();
        const multiplexedSession = Object.assign({}, SESSION, {
          metadata: {multiplexed: true},
        });
        const txn = new Snapshot(multiplexedSession);

        // `TransactionRunner#_interceptErrors` and user code hold on to these
        // methods without their receiver, so they must be pre-bound.
        const {request, requestStream} = txn;

        request({client: 'SpannerClient'}, () => {});
        requestStream({client: 'SpannerClient'});

        assert.strictEqual(REQUEST.callCount, 1);
        assert.strictEqual(REQUEST_STREAM.callCount, 1);
      });

      it('should generate _affinityKey for multiplexed sessions', () => {
        const multiplexedSession = Object.assign({}, SESSION, {
          metadata: {multiplexed: true},
        });
        const txn = new Snapshot(multiplexedSession);
        assert.ok(txn._affinityKey);
        assert.ok(txn._affinityKey.startsWith('mux-affinity-'));
        assert.ok(txn._bindGaxOpts.otherArgs.options.affinityKey);
        assert.strictEqual(
          txn._bindGaxOpts.otherArgs.options.affinityKey,
          txn._affinityKey,
        );
        assert.strictEqual(
          txn._unbindGaxOpts.otherArgs.options.affinityKey,
          txn._affinityKey,
        );
        assert.strictEqual(txn._unbindGaxOpts.otherArgs.options.unbind, true);
      });

      it('should inject affinity key in `Session#request` if multiplexed', () => {
        REQUEST.resetHistory();
        const multiplexedSession = Object.assign({}, SESSION, {
          metadata: {multiplexed: true},
        });
        const txn = new Snapshot(multiplexedSession);
        txn.request({client: 'SpannerClient'}, () => {});
        assert.strictEqual(REQUEST.callCount, 1);
        const arg = REQUEST.lastCall.args[0];
        assert.deepStrictEqual(arg.gaxOpts, txn._bindGaxOpts);
      });

      it('should inject affinity key in `Session#requestStream` if multiplexed', () => {
        REQUEST_STREAM.resetHistory();
        const multiplexedSession = Object.assign({}, SESSION, {
          metadata: {multiplexed: true},
        });
        const txn = new Snapshot(multiplexedSession);
        txn.requestStream({client: 'SpannerClient'});
        assert.strictEqual(REQUEST_STREAM.callCount, 1);
        const arg = REQUEST_STREAM.lastCall.args[0];
        assert.deepStrictEqual(arg.gaxOpts, txn._bindGaxOpts);
      });

      it('should merge the affinity key into caller supplied gaxOpts', () => {
        REQUEST.resetHistory();
        const multiplexedSession = Object.assign({}, SESSION, {
          metadata: {multiplexed: true},
        });
        const txn = new Snapshot(multiplexedSession);
        const gaxOpts = {
          timeout: 1000,
          otherArgs: {options: {unbind: true}},
        };

        txn.request({client: 'SpannerClient', gaxOpts}, () => {});

        const arg = REQUEST.lastCall.args[0];
        assert.deepStrictEqual(arg.gaxOpts, {
          timeout: 1000,
          otherArgs: {
            options: {unbind: true, affinityKey: txn._affinityKey},
          },
        });
        // The caller supplied gax options must not be modified.
        assert.deepStrictEqual(gaxOpts, {
          timeout: 1000,
          otherArgs: {options: {unbind: true}},
        });
      });

      it('should set the commonHeaders_', () => {
        assert.deepStrictEqual(snapshot.commonHeaders_, {
          [CLOUD_RESOURCE_HEADER]: snapshot.session.parent.formattedName_,
          [AFE_SERVER_TIMING_HEADER]: 'true',
        });
      });

      it('should not include leader-aware routing header in commonHeaders_ even when routeToLeaderEnabled is true', () => {
        const s = new Snapshot(SESSION);
        assert.strictEqual(
          s.commonHeaders_[LEADER_AWARE_ROUTING_HEADER],
          undefined,
        );
      });

      it('should not include leader-aware routing header in commonHeaders_ when routeToLeaderEnabled is false', () => {
        const s = new Snapshot(createSession({routeToLeaderEnabled: false}));
        assert.strictEqual(
          s.commonHeaders_[LEADER_AWARE_ROUTING_HEADER],
          undefined,
        );
      });
    });

    describe('begin', () => {
      const BEGIN_RESPONSE = {
        id: Buffer.from('transaction-id-123'),
      };

      it('should send the correct request', () => {
        snapshot.begin();

        const {client, method, reqOpts, gaxOpts, headers} =
          REQUEST.lastCall.args[0];

        assert.strictEqual(client, 'SpannerClient');
        assert.strictEqual(method, 'beginTransaction');
        assert.strictEqual(reqOpts.session, SESSION_NAME);
        assert.deepStrictEqual(gaxOpts, {});
        assert.deepStrictEqual(headers, snapshot.commonHeaders_);
      });

      it('should not include leader-aware routing header in beginTransaction request', () => {
        snapshot.begin();

        const {headers} = REQUEST.lastCall.args[0];
        assert.strictEqual(headers[LEADER_AWARE_ROUTING_HEADER], undefined);
      });

      it('should accept gaxOptions', done => {
        const gaxOptions = {
          timeout: 1000,
        };

        snapshot.request = config => {
          assert.strictEqual(config.gaxOpts, gaxOptions);
          done();
        };

        snapshot.begin(gaxOptions);
      });

      it('should send the formatted options', () => {
        const fakeOptions = {a: 'b'};
        const fakeEncodedOptions = {c: 'd'};
        const expectedOptions = {readOnly: fakeEncodedOptions};

        Snapshot.encodeTimestampBounds
          .withArgs(fakeOptions)
          .returns(fakeEncodedOptions);

        new Snapshot(SESSION, fakeOptions).begin();

        const {reqOpts} = REQUEST.lastCall.args[0];

        assert.deepStrictEqual(reqOpts.options, expectedOptions);
      });

      it('should return any request errors', done => {
        const fakeError = new Error('err');

        REQUEST.callsFake((_, callback) => callback(fakeError));

        snapshot.begin(err => {
          assert.strictEqual(err, fakeError);
          done();
        });
      });

      it('should localize `id`', done => {
        REQUEST.callsFake((_, callback) => callback(null, BEGIN_RESPONSE));

        snapshot.begin(err => {
          assert.ifError(err);
          assert.strictEqual(snapshot.id, BEGIN_RESPONSE.id);
          done();
        });
      });

      it('should localize the response as `metadata`', done => {
        REQUEST.callsFake((_, callback) => callback(null, BEGIN_RESPONSE));

        snapshot.begin(err => {
          assert.ifError(err);
          assert.strictEqual(snapshot.metadata, BEGIN_RESPONSE);
          done();
        });
      });

      it('should localize `readTimestamp` if present', done => {
        const expectedTimestamp = new PreciseDate(0);
        const readTimestamp = {seconds: 0, nanos: 0};
        const response = Object.assign({readTimestamp}, BEGIN_RESPONSE);

        REQUEST.callsFake((_, callback) => callback(null, response));

        snapshot.begin(err => {
          assert.ifError(err);
          assert.deepStrictEqual(snapshot.readTimestamp, expectedTimestamp);
          assert.strictEqual(snapshot.readTimestampProto, readTimestamp);
          done();
        });
      });

      it('should localize precommitToken if present', done => {
        const precommitToken = {
          precommitToken: Buffer.from('precommit-token-begin'),
          seqNum: 1,
        };
        const response = Object.assign({precommitToken}, BEGIN_RESPONSE);

        REQUEST.callsFake((_, callback) => callback(null, response));

        snapshot.begin(err => {
          assert.ifError(err);
          assert.strictEqual(snapshot._latestPreCommitToken, precommitToken);
          done();
        });
      });

      it('should return the response', done => {
        REQUEST.callsFake((_, callback) => callback(null, BEGIN_RESPONSE));

        snapshot.begin((err, resp) => {
          assert.ifError(err);
          assert.strictEqual(resp, BEGIN_RESPONSE);
          done();
        });
      });
    });

    describe('createReadStream', () => {
      const TABLE = 'my-table-123';

      beforeEach(() => {
        PARTIAL_RESULT_STREAM.callsFake(makeRequest => {
          makeRequest();
          return new PartialResultStream();
        });
        REQUEST_STREAM.callsFake(() => new EventEmitter());
      });

      it('should send the correct request', () => {
        snapshot.createReadStream(TABLE);

        const {client, method, headers} = REQUEST_STREAM.lastCall.args[0];

        assert.strictEqual(client, 'SpannerClient');
        assert.strictEqual(method, 'streamingRead');
        assert.deepStrictEqual(headers, {
          ...snapshot.commonHeaders_,
          [X_GOOG_SPANNER_REQUEST_ID_HEADER]: craftRequestId(1, 1, 1, 1),
        });
      });

      it('should not include leader-aware routing header in single-use read', () => {
        snapshot.createReadStream(TABLE);

        const {headers} = REQUEST_STREAM.lastCall.args[0];
        assert.strictEqual(headers[LEADER_AWARE_ROUTING_HEADER], undefined);
      });

      it('should not include leader-aware routing header in multi-use read', () => {
        snapshot.id = 'transaction-id-123';
        snapshot.createReadStream(TABLE);

        const {headers} = REQUEST_STREAM.lastCall.args[0];
        assert.strictEqual(headers[LEADER_AWARE_ROUTING_HEADER], undefined);
      });

      it('should use the transaction id if present', () => {
        const id = 'transaction-id-123';
        const expectedTransaction = {id};

        snapshot.id = id;
        snapshot.createReadStream(TABLE);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.deepStrictEqual(reqOpts.transaction, expectedTransaction);
      });

      it('should configure `singleUse` if id is absent', () => {
        const expectedTransaction = {
          singleUse: {readOnly: OPTIONS},
        };

        snapshot.createReadStream(TABLE);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.deepStrictEqual(reqOpts.transaction, expectedTransaction);
      });

      it('should set request tag', () => {
        const requestTag = 'foo';
        const request: ReadRequest = {requestOptions: {requestTag}};

        snapshot.createReadStream(TABLE, request);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.deepStrictEqual(reqOpts.requestOptions, {requestTag});
      });

      it('should not mutate the original request object', () => {
        const request = {
          keys: ['1'],
          ranges: [{}, {}],
          columns: ['SingerId'],
          json: true,
          jsonOptions: {},
          gaxOptions: {},
          maxResumeRetries: 5,
          requestOptions: {requestTag: 'tag'},
          directedReadOptions: {},
          columnsMetadata: {},
        };
        const requestCopy = Object.assign({}, request);

        snapshot.createReadStream(TABLE, request);

        assert.deepStrictEqual(request, requestCopy);
      });

      it('should send the correct `reqOpts`', () => {
        const id = 'transaction-id-123';
        const fakeKeySet = {all: true};

        const fakeRequest = {
          keys: ['a', 'b', 'c'],
          ranges: [{}, {}],
          columns: ['name'],
          directedReadOptions: fakeDirectedReadOptions,
        };

        const expectedRequest = {
          session: SESSION_NAME,
          requestOptions: {},
          transaction: {id},
          table: TABLE,
          keySet: fakeKeySet,
          resumeToken: undefined,
          columns: ['name'],
          directedReadOptions: fakeDirectedReadOptions,
        };

        sandbox
          .stub(Snapshot, 'encodeKeySet')
          .withArgs(fakeRequest)
          .returns(fakeKeySet);

        snapshot.id = id;
        snapshot.createReadStream(TABLE, fakeRequest);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.deepStrictEqual(reqOpts, expectedRequest);
      });

      it('should pass along `gaxOpts` with transport retries disabled', () => {
        const fakeOptions = {timeout: 5000};

        snapshot.createReadStream(TABLE, {gaxOptions: fakeOptions});

        const {gaxOpts, reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.deepStrictEqual(gaxOpts, {
          timeout: 5000,
          retryRequestOptions: {noResponseRetries: 0, retries: 0},
        });
        assert.deepStrictEqual(fakeOptions, {timeout: 5000});
        assert.strictEqual(reqOpts.gaxOptions, undefined);
      });

      it('should pass a stream to `PartialResultStream`', () => {
        const fakeStream = new EventEmitter();

        REQUEST_STREAM.returns(fakeStream);
        snapshot.createReadStream(TABLE);

        const makeRequest = PARTIAL_RESULT_STREAM.lastCall.args[0];
        const stream = makeRequest();

        assert.strictEqual(stream, fakeStream);
      });

      it('should update the `resumeToken` for subsequent requests', () => {
        const fakeToken = 'fake-token-123';

        PARTIAL_RESULT_STREAM.callsFake(makeRequest => {
          makeRequest(fakeToken);
          return new PartialResultStream();
        });
        snapshot.createReadStream(TABLE);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.strictEqual(reqOpts.resumeToken, fakeToken);
      });

      it('should return a `PartialResultStream`', () => {
        const fakeStream = new PartialResultStream();

        PARTIAL_RESULT_STREAM.returns(fakeStream);

        const stream = snapshot.createReadStream(TABLE);

        assert.strictEqual(stream, fakeStream);
      });

      it('should pass along row options', () => {
        const gaxOptions = {
          timeout: 60,
        };
        const fakeOptions = {
          json: true,
          jsonOptions: {a: 'b'},
          maxResumeRetries: 10,
          columnsMetadata: {column1: {test: 'ss'}, column2: Function},
          gaxOptions: gaxOptions,
        };

        snapshot.createReadStream(TABLE, fakeOptions);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.strictEqual(reqOpts.json, undefined);
        assert.strictEqual(reqOpts.jsonOptions, undefined);
        assert.strictEqual(reqOpts.maxResumeRetries, undefined);

        const options = PARTIAL_RESULT_STREAM.lastCall.args[1];

        assert.deepStrictEqual(options, fakeOptions);
      });

      it('should accept directedReadOptions set for client', () => {
        const id = 'transaction-id-123';
        SESSION.parent.parent.parent = {
          routeToLeaderEnabled: true,
          directedReadOptions: fakeDirectedReadOptions,
          defaultTransactionOptions: {
            isolationLevel: IsolationLevel.ISOLATION_LEVEL_UNSPECIFIED,
            readLockMode: ReadLockMode.READ_LOCK_MODE_UNSPECIFIED,
          },
        };

        const expectedRequest = {
          session: SESSION_NAME,
          requestOptions: {},
          transaction: {id},
          table: TABLE,
          keySet: {all: true},
          resumeToken: undefined,
          directedReadOptions: fakeDirectedReadOptions,
        };

        snapshot.id = id;
        snapshot.createReadStream(TABLE);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.deepStrictEqual(reqOpts, expectedRequest);
      });

      it('should override directedReadOptions set at client level when passed at request level', () => {
        const id = 'transaction-id-123';
        const fakeDirectedReadOptionsForRequest = {
          includeReplicas: {
            replicaSelections: [
              {
                location: 'us-east1',
              },
            ],
          },
        };

        const fakeRequest = {
          directedReadOptions: fakeDirectedReadOptionsForRequest,
        };

        SESSION.parent.parent.parent = {
          routeToLeaderEnabled: true,
          directedReadOptions: fakeDirectedReadOptions,
          defaultTransactionOptions: {
            isolationLevel: IsolationLevel.ISOLATION_LEVEL_UNSPECIFIED,
            readLockMode: ReadLockMode.READ_LOCK_MODE_UNSPECIFIED,
          },
        };

        const expectedRequest = {
          session: SESSION_NAME,
          requestOptions: {},
          transaction: {id},
          table: TABLE,
          keySet: {all: true},
          resumeToken: undefined,
          directedReadOptions: fakeDirectedReadOptionsForRequest,
        };

        snapshot.id = id;
        snapshot.createReadStream(TABLE, fakeRequest);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.deepStrictEqual(reqOpts, expectedRequest);
      });
    });

    describe('end', () => {
      it('should set `ended` to true', () => {
        snapshot.end();

        assert.strictEqual(snapshot.ended, true);
      });

      it('should emit an "end" event', done => {
        snapshot.on('end', done);
        snapshot.end();
      });

      it('should emit an "end" event when listener is attached after end in same tick', done => {
        snapshot.end();
        snapshot.on('end', done);
      });

      it('should noop if already ended', done => {
        snapshot.on('end', done);
        snapshot.end();
        snapshot.end();
      });

      it('should unbind affinity key on end if multiplexed', done => {
        const fakeUnbind = sandbox.stub();
        const fakeStub = {getChannel: () => ({unbind: fakeUnbind})};
        const fakeClient = {spannerStub: Promise.resolve(fakeStub)};
        const fakeSpanner = {
          clients_: new Map([['SpannerClient', fakeClient]]),
        };
        const fakeDatabase = {parent: {parent: fakeSpanner}};

        const multiplexedSession = Object.assign({}, SESSION, {
          parent: fakeDatabase,
          metadata: {multiplexed: true},
        });
        const txn = new Snapshot(multiplexedSession);

        txn.on('end', () => {
          setTimeout(() => {
            assert.strictEqual(fakeUnbind.callCount, 1);
            assert.strictEqual(fakeUnbind.lastCall.args[0], txn._affinityKey);
            done();
          }, 10);
        });
        txn.end();
      });
    });

    describe('read', () => {
      const TABLE = 'my-table-123';

      let fakeStream;
      let stub;

      beforeEach(() => {
        fakeStream = new EventEmitter();
        stub = sandbox.stub(snapshot, 'createReadStream').returns(fakeStream);
      });

      it('should call through to `createReadStream`', () => {
        const fakeRequest = {};

        snapshot.read(TABLE, fakeRequest, () => {});

        const [table, request] = stub.lastCall.args;

        assert.strictEqual(table, TABLE);
        assert.strictEqual(request, fakeRequest);
      });

      it('should return any request errors', done => {
        const fakeError = new Error('err');

        snapshot.read(TABLE, {}, err => {
          assert.strictEqual(err, fakeError);
          done();
        });

        fakeStream.emit('error', fakeError);
      });

      it('should concatenate rows and return them on "end" event', done => {
        const fakeRows = [{a: 'b'}, {c: 'd'}, {e: 'f'}];

        snapshot.read(TABLE, {}, (err, rows) => {
          assert.ifError(err);
          assert.deepStrictEqual(rows, fakeRows);
          done();
        });

        fakeRows.forEach(row => fakeStream.emit('data', row));
        fakeStream.emit('end');
      });

      it('should optionally accept a request object', done => {
        snapshot.read(TABLE, done);
        fakeStream.emit('end');
      });
    });

    describe('run', () => {
      const QUERY = 'SELET * FROM `MyTable`';

      let fakeStream;
      let stub;

      beforeEach(() => {
        fakeStream = new EventEmitter();
        stub = sandbox.stub(snapshot, 'runStream').returns(fakeStream);
      });

      it('should call through to `runStream`', () => {
        snapshot.run(QUERY, () => {});

        const query = stub.lastCall.args[0];

        assert.strictEqual(query, QUERY);
      });

      it('should return any request errors', done => {
        const fakeError = new Error('err');

        snapshot.run(QUERY, err => {
          assert.strictEqual(err, fakeError);
          done();
        });

        fakeStream.emit('error', fakeError);
      });

      it('should concatenate rows and return them on "end" event', done => {
        const fakeRows = [{a: 'b'}, {c: 'd'}, {e: 'f'}];

        snapshot.run(QUERY, (err, rows) => {
          assert.ifError(err);
          assert.deepStrictEqual(rows, fakeRows);
          done();
        });

        fakeRows.forEach(row => fakeStream.emit('data', row));
        fakeStream.emit('end');
      });

      it('should pass back `stats` if available', done => {
        const fakeStats = {};

        snapshot.run(QUERY, (err, rows, stats) => {
          assert.ifError(err);
          assert.strictEqual(stats, fakeStats);
          done();
        });

        fakeStream.emit('stats', fakeStats);
        fakeStream.emit('end');
      });
    });

    describe('run fast-path', () => {
      const QUERY = {sql: 'SELECT * FROM `MyTable`'};

      beforeEach(() => {
        REQUEST_STREAM.resetHistory();
        PARTIAL_RESULT_STREAM.resetHistory();
      });

      it('should execute single-chunk query via fast-path without partialResultStream', done => {
        const fakeRequestStream = through.obj();
        REQUEST_STREAM.returns(fakeRequestStream);

        snapshot.run(QUERY, (err, rows) => {
          try {
            assert.ifError(err);
            assert.strictEqual(rows.length, 1);
            const row = rows[0] as Row;
            assert.strictEqual(row[0].name, 'col1');
            assert.strictEqual(row[0].value, 'val1');
            assert.deepStrictEqual(row.toJSON(), {col1: 'val1'});
            assert.strictEqual(PARTIAL_RESULT_STREAM.called, false);
            done();
          } catch (error) {
            done(error);
          }
        });

        fakeRequestStream.push({
          metadata: {
            rowType: {
              fields: [{name: 'col1', type: {code: 'STRING'}}],
            },
          },
          values: [convertToIValue('val1')],
          last: true,
        });
      });

      it('should pass preEncodedParams through _run without double-encoding', done => {
        const fakeRequestStream = through.obj();
        REQUEST_STREAM.returns(fakeRequestStream);
        const encodeParamsSpy = sandbox.spy(Snapshot, 'encodeParams');
        const partition = {
          sql: 'SELECT * FROM `MyTable` WHERE id = @id',
          params: {fields: {id: {stringValue: '1'}}},
          paramTypes: {id: {code: google.spanner.v1.TypeCode.STRING}},
        };

        snapshot._run(
          partition,
          err => {
            try {
              assert.ifError(err);
              const {reqOpts} = REQUEST_STREAM.lastCall.args[0];
              assert.strictEqual(encodeParamsSpy.callCount, 1);
              assert.deepStrictEqual(encodeParamsSpy.lastCall.args[1], {
                preEncodedParams: true,
              });
              assert.deepStrictEqual(reqOpts.params, partition.params);
              assert.deepStrictEqual(reqOpts.paramTypes, partition.paramTypes);
              done();
            } catch (assertionError) {
              done(assertionError);
            }
          },
          {preEncodedParams: true},
        );

        fakeRequestStream.push({
          metadata: {
            rowType: {
              fields: [{name: 'col1', type: {code: 'STRING'}}],
            },
          },
          values: [convertToIValue('val1')],
          last: true,
        });
      });

      it('should encode params.fields normally alongside sibling params in run', done => {
        const fakeRequestStream = through.obj();
        REQUEST_STREAM.returns(fakeRequestStream);
        const query = {
          sql: 'SELECT * FROM `MyTable` WHERE tenant_id = @tenantId',
          params: {
            fields: {tenantId: {stringValue: 'other'}},
            tenantId: 'expected',
          },
        };

        snapshot.run(query, err => {
          try {
            assert.ifError(err);
            const {reqOpts} = REQUEST_STREAM.lastCall.args[0];
            assert.deepStrictEqual(reqOpts.params.fields.tenantId, {
              stringValue: 'expected',
            });
            assert.ok(reqOpts.params.fields.fields);
            assert.strictEqual(reqOpts.paramTypes.tenantId.code, 'STRING');
            done();
          } catch (assertionError) {
            done(assertionError);
          }
        });

        fakeRequestStream.push({
          metadata: {
            rowType: {
              fields: [{name: 'col1', type: {code: 'STRING'}}],
            },
          },
          values: [convertToIValue('val1')],
          last: true,
        });
      });

      it('should accept plain SQL string input on fast-path', done => {
        const fakeRequestStream = through.obj();
        REQUEST_STREAM.returns(fakeRequestStream);

        snapshot.run('SELECT 1', (error, rows) => {
          try {
            assert.ifError(error);
            assert.strictEqual(rows!.length, 1);
            const row = rows![0] as Row;
            assert.strictEqual(row[0].name, 'col1');
            assert.strictEqual(row[0].value, 'val1');
            assert.strictEqual(PARTIAL_RESULT_STREAM.called, false);
            done();
          } catch (assertionError) {
            done(assertionError);
          }
        });

        fakeRequestStream.push({
          metadata: {
            rowType: {
              fields: [{name: 'col1', type: {code: 'STRING'}}],
            },
          },
          values: [convertToIValue('val1')],
          last: true,
        });
      });

      it('should seamlessly fall back to streaming for multi-chunk query', done => {
        PARTIAL_RESULT_STREAM.resetHistory();
        const {
          partialResultStream: realPartialResultStream,
        } = require('../src/partial-result-stream');
        PARTIAL_RESULT_STREAM.callsFake((makeRequest: any, options: any) =>
          realPartialResultStream(makeRequest, options),
        );
        const fakeRequestStream = through.obj();
        REQUEST_STREAM.returns(fakeRequestStream);

        snapshot.run(QUERY, (err, rows) => {
          try {
            assert.ifError(err);
            assert.strictEqual(rows.length, 2);
            assert.strictEqual(PARTIAL_RESULT_STREAM.called, true);
            done();
          } catch (error) {
            done(error);
          }
        });

        // Chunk 1: last = false
        fakeRequestStream.push({
          metadata: {
            rowType: {
              fields: [{name: 'col1', type: {code: 'STRING'}}],
            },
          },
          values: [convertToIValue('val1')],
          last: false,
          resumeToken: 'token1',
        });

        // Chunk 2: last = true
        fakeRequestStream.push({
          values: [convertToIValue('val2')],
          last: true,
        });
        fakeRequestStream.push(null);
      });

      it('should fall back to streaming when first chunk has chunkedValue=true', done => {
        PARTIAL_RESULT_STREAM.resetHistory();
        const {
          partialResultStream: realPartialResultStream,
        } = require('../src/partial-result-stream');
        PARTIAL_RESULT_STREAM.callsFake((makeRequest: any, options: any) =>
          realPartialResultStream(makeRequest, options),
        );
        const fakeRequestStream = through.obj();
        REQUEST_STREAM.returns(fakeRequestStream);

        snapshot.run(QUERY, (error, rows) => {
          try {
            assert.ifError(error);
            assert.strictEqual(PARTIAL_RESULT_STREAM.called, true);
            assert.strictEqual(rows!.length, 1);
            assert.strictEqual((rows![0] as Row)[0].value, 'hello world');
            done();
          } catch (assertionError) {
            done(assertionError);
          }
        });

        fakeRequestStream.push({
          metadata: {
            rowType: {
              fields: [{name: 'col1', type: {code: 'STRING'}}],
            },
          },
          values: [convertToIValue('hello ')],
          chunkedValue: true,
          last: false,
        });

        setImmediate(() => {
          fakeRequestStream.push({
            values: [convertToIValue('world')],
            last: true,
          });
          fakeRequestStream.push(null);
        });
      });

      it('should update inline transaction ID and precommitToken on fast-path', done => {
        PARTIAL_RESULT_STREAM.resetHistory();
        const fakeRequestStream = through.obj();
        REQUEST_STREAM.returns(fakeRequestStream);
        const fakeTxId = Buffer.from('tx-id-123');

        snapshot.run(QUERY, (err, rows) => {
          try {
            assert.ifError(err);
            assert.strictEqual(snapshot.id, fakeTxId);
            assert.strictEqual(PARTIAL_RESULT_STREAM.called, false);
            done();
          } catch (error) {
            done(error);
          }
        });

        fakeRequestStream.push({
          metadata: {
            transaction: {id: fakeTxId},
            rowType: {
              fields: [{name: 'col1', type: {code: 'STRING'}}],
            },
          },
          precommitToken: {precommitToken: 'token-abc'},
          values: [convertToIValue('val1')],
          last: true,
        });
      });

      it('should drain trailers in background without canceling request stream on chunk.last', done => {
        PARTIAL_RESULT_STREAM.resetHistory();
        const fakeRequestStream = through.obj();
        const resumeSpy = sandbox.spy(fakeRequestStream, 'resume');
        REQUEST_STREAM.returns(fakeRequestStream);

        snapshot.run(QUERY, (err, rows) => {
          try {
            assert.ifError(err);
            assert.strictEqual(rows.length, 1);
            assert.strictEqual(resumeSpy.called, true);
            done();
          } catch (error) {
            done(error);
          }
        });

        fakeRequestStream.push({
          metadata: {
            rowType: {
              fields: [{name: 'col1', type: {code: 'STRING'}}],
            },
          },
          values: [convertToIValue('val1')],
          last: true,
        });
      });

      it('should return decorated error with UNKNOWN code if decoding throws', done => {
        PARTIAL_RESULT_STREAM.resetHistory();
        const fakeRequestStream = through.obj();
        REQUEST_STREAM.returns(fakeRequestStream);

        snapshot.run(
          {sql: 'SELECT * FROM `MyTable`', json: true},
          (err, rows) => {
            try {
              assert(err);
              assert.strictEqual((err as any).code, grpc.status.UNKNOWN);
              assert.strictEqual(rows.length, 0);
              done();
            } catch (error) {
              done(error);
            }
          },
        );

        // Push chunk that causes integer overflow decoding error
        fakeRequestStream.push({
          metadata: {
            rowType: {
              fields: [{name: 'col1', type: {code: 'INT64'}}],
            },
          },
          values: [{stringValue: '9223372036854775807', kind: 'stringValue'}],
          last: true,
        });
      });

      it('should return error for invalid parameters', done => {
        const fakeQuery = {
          sql: 'SELECT * FROM `MyTable`',
          params: {a: undefined},
        };

        snapshot.run(fakeQuery, (error, rows) => {
          try {
            assert(error);
            assert.strictEqual(
              error!.message,
              'Value of type undefined not recognized.',
            );
            assert.strictEqual(rows!.length, 0);
            assert.strictEqual(REQUEST_STREAM.called, false);
            done();
          } catch (assertionError) {
            done(assertionError);
          }
        });
      });

      it('should return error on non-retryable gRPC error', done => {
        PARTIAL_RESULT_STREAM.resetHistory();
        const fakeRequestStream = through.obj();
        REQUEST_STREAM.returns(fakeRequestStream);

        const testError = Object.assign(new Error('Invalid SQL syntax'), {
          code: grpc.status.INVALID_ARGUMENT,
        });

        snapshot.run(QUERY, (err, rows) => {
          try {
            assert.strictEqual(err, testError);
            assert.strictEqual(rows.length, 0);
            done();
          } catch (error) {
            done(error);
          }
        });

        fakeRequestStream.emit('error', testError);
      });

      it('should trigger begin when non-aborted error occurs without transaction id in runner', done => {
        PARTIAL_RESULT_STREAM.resetHistory();
        const fakeRequestStream = through.obj();
        REQUEST_STREAM.returns(fakeRequestStream);

        snapshot.id = undefined;
        snapshot._options = {readWrite: {}};
        snapshot._useInRunner = true;
        const beginStub = sandbox.stub(snapshot, 'begin').resolves();

        const testError = Object.assign(new Error('Internal server error'), {
          code: grpc.status.INTERNAL,
        });

        snapshot.run(QUERY, (error, rows) => {
          try {
            assert.strictEqual(error, testError);
            assert.strictEqual(rows!.length, 0);
            assert.strictEqual(beginStub.calledOnce, true);
            done();
          } catch (assertionError) {
            done(assertionError);
          }
        });

        fakeRequestStream.emit('error', testError);
      });

      it('should retry retryable error up to maxResumeRetries', done => {
        sandbox.stub(common, 'getNextRetryDelayMs').returns(0);
        PARTIAL_RESULT_STREAM.resetHistory();
        let attempt = 0;
        REQUEST_STREAM.callsFake(() => {
          attempt++;
          const stream = through.obj();
          setImmediate(() => {
            if (attempt === 1) {
              stream.emit(
                'error',
                Object.assign(new Error('Unavailable'), {
                  code: grpc.status.UNAVAILABLE,
                }),
              );
            } else {
              stream.push({
                metadata: {
                  rowType: {
                    fields: [{name: 'col1', type: {code: 'STRING'}}],
                  },
                },
                values: [convertToIValue('success')],
                last: true,
              });
            }
          });
          return stream;
        });

        snapshot.run(QUERY, (err, rows) => {
          try {
            assert.ifError(err);
            assert.strictEqual(attempt, 2);
            assert.strictEqual(rows.length, 1);
            done();
          } catch (error) {
            done(error);
          }
        });
      });

      it('should handle empty result set when stream ends without chunks', done => {
        PARTIAL_RESULT_STREAM.resetHistory();
        const fakeRequestStream = through.obj();
        REQUEST_STREAM.returns(fakeRequestStream);

        snapshot.run(QUERY, (err, rows) => {
          try {
            assert.ifError(err);
            assert.strictEqual(rows.length, 0);
            done();
          } catch (error) {
            done(error);
          }
        });

        fakeRequestStream.end();
      });

      it('should preserve the same seqno across retries', done => {
        sandbox.stub(common, 'getNextRetryDelayMs').returns(0);
        PARTIAL_RESULT_STREAM.resetHistory();
        let attempt = 0;
        REQUEST_STREAM.callsFake(() => {
          attempt++;
          const stream = through.obj();
          setImmediate(() => {
            if (attempt === 1) {
              stream.emit(
                'error',
                Object.assign(new Error('Unavailable'), {
                  code: grpc.status.UNAVAILABLE,
                }),
              );
            } else {
              stream.push({
                metadata: {
                  rowType: {
                    fields: [{name: 'col1', type: {code: 'STRING'}}],
                  },
                },
                values: [convertToIValue('success')],
                last: true,
              });
            }
          });
          return stream;
        });

        const initialSeqno = snapshot._seqno;
        snapshot.run(QUERY, (err, rows) => {
          try {
            assert.ifError(err);
            assert.strictEqual(attempt, 2);
            assert.strictEqual(rows.length, 1);
            const firstSeqno = REQUEST_STREAM.firstCall.args[0].reqOpts.seqno;
            const secondSeqno = REQUEST_STREAM.secondCall.args[0].reqOpts.seqno;
            assert.strictEqual(firstSeqno, secondSeqno);
            assert.strictEqual(firstSeqno, initialSeqno);
            assert.strictEqual(snapshot._seqno, initialSeqno + 1);
            done();
          } catch (error) {
            done(error);
          }
        });
      });

      it('should fall back to multi-chunk partialResultStream when result spans multiple chunks', done => {
        const {
          partialResultStream: realPartialResultStream,
        } = require('../src/partial-result-stream');
        PARTIAL_RESULT_STREAM.callsFake((makeRequest: any, options: any) =>
          realPartialResultStream(makeRequest, options),
        );
        const fakeRequestStream = through.obj();
        REQUEST_STREAM.returns(fakeRequestStream);

        snapshot.run(QUERY, (err, rows) => {
          try {
            assert.ifError(err);
            assert.strictEqual(rows.length, 2);
            assert.strictEqual(rows[0][0].value, 'first');
            assert.strictEqual(rows[1][0].value, 'second');
            assert.strictEqual(PARTIAL_RESULT_STREAM.callCount, 1);
            done();
          } catch (error) {
            done(error);
          }
        });

        fakeRequestStream.push({
          metadata: {
            rowType: {
              fields: [{name: 'col1', type: {code: 'STRING'}}],
            },
          },
          values: [convertToIValue('first')],
          last: false,
          resumeToken: 'tok1',
        });
        fakeRequestStream.push({
          values: [convertToIValue('second')],
          last: true,
        });
        fakeRequestStream.push(null);
      });

      it('should propagate error from multi-chunk fallback stream', done => {
        const {
          partialResultStream: realPartialResultStream,
        } = require('../src/partial-result-stream');
        PARTIAL_RESULT_STREAM.callsFake((makeRequest: any, options: any) =>
          realPartialResultStream(makeRequest, options),
        );
        const fakeRequestStream = through.obj();
        REQUEST_STREAM.returns(fakeRequestStream);

        const testError = Object.assign(new Error('Mid-stream error'), {
          code: grpc.status.CANCELLED,
        });

        snapshot.run(QUERY, (err, rows) => {
          try {
            assert(err);
            assert.strictEqual((err as any).code, grpc.status.CANCELLED);
            done();
          } catch (error) {
            done(error);
          }
        });

        fakeRequestStream.push({
          metadata: {
            rowType: {
              fields: [{name: 'col1', type: {code: 'STRING'}}],
            },
          },
          values: [convertToIValue('first')],
          last: false,
        });
        fakeRequestStream.destroy(testError);
      });

      it('should retry multi-chunk fallback stream with resumeToken on retryable error', done => {
        sandbox.stub(common, 'getNextRetryDelayMs').returns(0);
        const {
          partialResultStream: realPartialResultStream,
        } = require('../src/partial-result-stream');
        PARTIAL_RESULT_STREAM.callsFake((makeRequest: any, options: any) =>
          realPartialResultStream(makeRequest, options),
        );
        const fakeRequestStream1 = through.obj();
        const fakeRequestStream2 = through.obj();
        let requestAttempt = 0;

        REQUEST_STREAM.callsFake(() => {
          requestAttempt++;
          if (requestAttempt === 1) {
            return fakeRequestStream1;
          }
          return fakeRequestStream2;
        });

        snapshot.run(QUERY, (error, rows) => {
          try {
            assert.ifError(error);
            assert.strictEqual(requestAttempt, 2);
            assert.strictEqual(rows!.length, 2);
            assert.strictEqual((rows![0] as Row)[0].value, 'first');
            assert.strictEqual((rows![1] as Row)[0].value, 'second');
            const secondCallReqOpts = REQUEST_STREAM.secondCall.args[0].reqOpts;
            assert.strictEqual(secondCallReqOpts.resumeToken, 'resume-token-1');
            done();
          } catch (assertionError) {
            done(assertionError);
          }
        });

        fakeRequestStream1.push({
          metadata: {
            rowType: {
              fields: [{name: 'col1', type: {code: 'STRING'}}],
            },
          },
          values: [convertToIValue('first')],
          last: false,
          resumeToken: 'resume-token-1',
        });

        setImmediate(() => {
          fakeRequestStream1.emit(
            'error',
            Object.assign(new Error('Unavailable'), {
              code: grpc.status.UNAVAILABLE,
            }),
          );

          setImmediate(() => {
            fakeRequestStream2.push({
              values: [convertToIValue('second')],
              last: true,
            });
            fakeRequestStream2.push(null);
          });
        });
      });

      it('should retry when isRetryableInternalError occurs', done => {
        sandbox.stub(common, 'getNextRetryDelayMs').returns(0);
        PARTIAL_RESULT_STREAM.resetHistory();
        let attempt = 0;
        REQUEST_STREAM.callsFake(() => {
          attempt++;
          const stream = through.obj();
          setImmediate(() => {
            if (attempt === 1) {
              stream.emit(
                'error',
                Object.assign(
                  new Error(
                    'Received unexpected EOS on DATA frame from server',
                  ),
                  {code: grpc.status.INTERNAL},
                ),
              );
            } else {
              stream.push({
                metadata: {
                  rowType: {
                    fields: [{name: 'col1', type: {code: 'STRING'}}],
                  },
                },
                values: [convertToIValue('recovered')],
                last: true,
              });
            }
          });
          return stream;
        });

        snapshot.run(QUERY, (err, rows) => {
          try {
            assert.ifError(err);
            assert.strictEqual(attempt, 2);
            assert.strictEqual(rows.length, 1);
            done();
          } catch (error) {
            done(error);
          }
        });
      });

      it('should stop retrying when attempts exceed maxResumeRetries', done => {
        sandbox.stub(common, 'getNextRetryDelayMs').returns(0);
        PARTIAL_RESULT_STREAM.resetHistory();
        let attempts = 0;
        REQUEST_STREAM.callsFake(() => {
          attempts++;
          const stream = through.obj();
          setImmediate(() => {
            stream.emit(
              'error',
              Object.assign(new Error('Unavailable'), {
                code: grpc.status.UNAVAILABLE,
              }),
            );
          });
          return stream;
        });

        snapshot.run({sql: 'SELECT 1', maxResumeRetries: 1}, (err, rows) => {
          try {
            assert(err);
            assert.strictEqual((err as any).code, grpc.status.UNAVAILABLE);
            assert.strictEqual(attempts, 2); // attempt 1 + 1 retry
            done();
          } catch (error) {
            done(error);
          }
        });
      });

      it('should not retry when elapsed time exceeds timeout', done => {
        PARTIAL_RESULT_STREAM.resetHistory();
        let attempts = 0;
        REQUEST_STREAM.callsFake(() => {
          attempts++;
          const stream = through.obj();
          setImmediate(() => {
            stream.emit(
              'error',
              Object.assign(new Error('Unavailable'), {
                code: grpc.status.UNAVAILABLE,
              }),
            );
          });
          return stream;
        });

        snapshot.run(
          {sql: 'SELECT 1', gaxOptions: {timeout: -1}},
          (error, rows) => {
            try {
              assert(error);
              assert.strictEqual(
                (error as any).code,
                grpc.status.DEADLINE_EXCEEDED,
              );
              assert.strictEqual(attempts, 1); // no retries allowed because elapsed > timeout
              done();
            } catch (assertionError) {
              done(assertionError);
            }
          },
        );
      });

      it('should emit DeadlineError without sleeping when backoff delay exceeds remaining totalTimeoutMillis', async () => {
        const clock = sandbox.useFakeTimers();
        sandbox.stub(Math, 'random').returns(0.5);
        PARTIAL_RESULT_STREAM.resetHistory();
        let attempts = 0;
        REQUEST_STREAM.callsFake(() => {
          attempts++;
          const stream = through.obj();
          setImmediate(() => {
            stream.emit(
              'error',
              Object.assign(new Error('Unavailable'), {
                code: grpc.status.UNAVAILABLE,
              }),
            );
          });
          return stream;
        });

        let caughtError: grpc.ServiceError | undefined;
        snapshot.run(
          {
            sql: 'SELECT 1',
            gaxOptions: {
              retry: {
                retryCodes: [grpc.status.UNAVAILABLE],
                backoffSettings: {
                  initialRetryDelayMillis: 5000,
                  retryDelayMultiplier: 1.3,
                  maxRetryDelayMillis: 5000,
                  totalTimeoutMillis: 100,
                },
              },
            },
          },
          error => {
            caughtError = error as grpc.ServiceError;
          },
        );

        await clock.tickAsync(10);
        assert.ok(caughtError);
        assert.strictEqual(caughtError!.code, grpc.status.DEADLINE_EXCEEDED);
        assert.strictEqual(attempts, 1);
      });

      it('should fall back to _runLegacy when runStream is overridden on Snapshot', done => {
        snapshot.runStream = () => through.obj() as any;
        const runLegacyStub = sandbox
          .stub(snapshot as any, '_runLegacy')
          .callsFake((query, callback: any) => {
            assert.strictEqual(query, QUERY);
            callback(null, [{id: 'from_stream'}]);
          });

        snapshot.run(QUERY, (err, rows) => {
          assert.ifError(err);
          assert.deepStrictEqual(rows, [{id: 'from_stream'}]);
          assert.strictEqual(runLegacyStub.callCount, 1);
          done();
        });
      });

      it('should support options.startRunSpan = false', done => {
        PARTIAL_RESULT_STREAM.resetHistory();
        const fakeRequestStream = through.obj();
        REQUEST_STREAM.returns(fakeRequestStream);

        snapshot._run(
          QUERY,
          (err, rows) => {
            try {
              assert.ifError(err);
              assert.strictEqual(rows.length, 1);
              done();
            } catch (error) {
              done(error);
            }
          },
          {startRunSpan: false},
        );

        fakeRequestStream.push({
          metadata: {
            rowType: {
              fields: [{name: 'col1', type: {code: 'STRING'}}],
            },
          },
          values: [convertToIValue('ok')],
          last: true,
        });
      });

      it('should ensure complete is idempotent in fallbackStream path', done => {
        let callbackCalls = 0;
        const fakeRequestStream = through.obj();
        REQUEST_STREAM.returns(fakeRequestStream);

        const fakeFallbackStream = through.obj();
        PARTIAL_RESULT_STREAM.returns(fakeFallbackStream);

        snapshot.run(QUERY, (err, rows) => {
          callbackCalls++;
          try {
            assert(err);
            assert.strictEqual((err as any).message, 'Stream failure');
            assert.strictEqual(callbackCalls, 1);
          } catch (e) {
            done(e);
          }
        });

        // First chunk triggers fallback path
        fakeRequestStream.push({
          metadata: {
            rowType: {
              fields: [{name: 'id', type: {code: 'INT64'}}],
            },
          },
          values: [convertToIValue(1)],
          last: false,
        });

        setImmediate(() => {
          // Emit error, then end
          fakeFallbackStream.emit('error', new Error('Stream failure'));
          fakeFallbackStream.emit('end');

          setImmediate(() => {
            assert.strictEqual(callbackCalls, 1);
            done();
          });
        });
      });

      it('should allow retries beyond 10 attempts as long as elapsed time is within timeout', async () => {
        const clock = sandbox.useFakeTimers();
        sandbox.stub(Math, 'random').returns(0.5);
        PARTIAL_RESULT_STREAM.resetHistory();
        let attempts = 0;
        REQUEST_STREAM.callsFake(() => {
          attempts++;
          const stream = through.obj();
          setImmediate(() => {
            if (attempts < 15) {
              stream.emit(
                'error',
                Object.assign(new Error('Unavailable'), {
                  code: grpc.status.UNAVAILABLE,
                }),
              );
            } else {
              stream.push({
                metadata: {
                  rowType: {
                    fields: [{name: 'id', type: {code: 'INT64'}}],
                  },
                },
                values: [convertToIValue(42)],
                last: true,
              });
            }
          });
          return stream;
        });

        let callbackErr: Error | null | undefined;
        let resultRows: Row[] | undefined;
        snapshot.run(
          {
            sql: 'SELECT 1',
            gaxOptions: {timeout: 30000},
          },
          (err, rows) => {
            callbackErr = err;
            resultRows = rows as Row[];
          },
        );

        await clock.tickAsync(25000);
        assert.ifError(callbackErr);
        assert.strictEqual(attempts, 15);
        assert.strictEqual(resultRows!.length, 1);
      });

      it('should still retry transient errors on low timeouts when using default backoff', async () => {
        const clock = sandbox.useFakeTimers();
        sandbox.stub(Math, 'random').returns(0.5);
        PARTIAL_RESULT_STREAM.resetHistory();
        let attempts = 0;
        REQUEST_STREAM.callsFake(() => {
          attempts++;
          const stream = through.obj();
          setImmediate(() => {
            if (attempts === 1) {
              stream.emit(
                'error',
                Object.assign(new Error('Unavailable'), {
                  code: grpc.status.UNAVAILABLE,
                }),
              );
            } else {
              stream.push({
                metadata: {
                  rowType: {
                    fields: [{name: 'id', type: {code: 'INT64'}}],
                  },
                },
                values: [convertToIValue(7)],
                last: true,
              });
            }
          });
          return stream;
        });

        let callbackErr: Error | null | undefined;
        let resultRows: Row[] | undefined;
        snapshot.run(
          {sql: 'SELECT 1', gaxOptions: {timeout: 50}},
          (err, rows) => {
            callbackErr = err;
            resultRows = rows as Row[];
          },
        );

        await clock.tickAsync(100);
        assert.ifError(callbackErr);
        assert.strictEqual(attempts, 2);
        assert.strictEqual(resultRows!.length, 1);
      });

      it('should surface non-retryable errors instead of DeadlineError after timeout elapses', async () => {
        const clock = sandbox.useFakeTimers();
        PARTIAL_RESULT_STREAM.resetHistory();
        REQUEST_STREAM.callsFake(() => {
          const stream = through.obj();
          setTimeout(() => {
            stream.emit(
              'error',
              Object.assign(new Error('Invalid query'), {
                code: grpc.status.INVALID_ARGUMENT,
              }),
            );
          }, 200);
          return stream;
        });

        let caughtError: grpc.ServiceError | undefined;
        snapshot.run({sql: 'SELECT 1', gaxOptions: {timeout: 50}}, err => {
          caughtError = err as grpc.ServiceError;
        });

        await clock.tickAsync(300);
        assert.ok(caughtError);
        assert.strictEqual(caughtError!.code, grpc.status.INVALID_ARGUMENT);
      });
    });

    describe('runStream', () => {
      const QUERY = {
        sql: 'SELECT * FROM `MyTable`',
      };

      beforeEach(() => {
        PARTIAL_RESULT_STREAM.callsFake(makeRequest => {
          makeRequest();
          return new PartialResultStream();
        });
        REQUEST_STREAM.callsFake(() => new EventEmitter());
      });

      it('should send the correct request', () => {
        snapshot.runStream(QUERY);

        const {client, method, headers} = REQUEST_STREAM.lastCall.args[0];

        assert.strictEqual(client, 'SpannerClient');
        assert.strictEqual(method, 'executeStreamingSql');
        assert.deepStrictEqual(headers, {
          ...snapshot.commonHeaders_,
          [X_GOOG_SPANNER_REQUEST_ID_HEADER]: craftRequestId(1, 1, 1, 1),
        });
      });

      it('should not include leader-aware routing header in single-use read-only query', () => {
        snapshot.runStream(QUERY);

        const {headers} = REQUEST_STREAM.lastCall.args[0];
        assert.strictEqual(headers[LEADER_AWARE_ROUTING_HEADER], undefined);
      });

      it('should not include leader-aware routing header in multi-use read-only query', () => {
        snapshot.id = 'transaction-id-123';
        snapshot.runStream(QUERY);

        const {headers} = REQUEST_STREAM.lastCall.args[0];
        assert.strictEqual(headers[LEADER_AWARE_ROUTING_HEADER], undefined);
      });

      it('should use the transaction id if present', () => {
        const id = 'transaction-id-123';
        const expectedTransaction = {id};

        snapshot.id = id;
        snapshot.runStream(QUERY);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.deepStrictEqual(reqOpts.transaction, expectedTransaction);
      });

      it('should configure `singleUse` if id is absent', () => {
        const expectedTransaction = {
          singleUse: {readOnly: OPTIONS},
        };

        snapshot.runStream(QUERY);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.deepStrictEqual(reqOpts.transaction, expectedTransaction);
      });

      it('should not mutate the original query object', () => {
        const query = {
          sql: 'SELECT * FROM `MyTable` WHERE id = @id',
          json: true,
          jsonOptions: {},
          gaxOptions: {},
          maxResumeRetries: 5,
          params: {id: '1'},
          types: {},
          requestOptions: {requestTag: 'foo'},
          columnsMetadata: {},
        };
        const queryCopy = {
          sql: query.sql,
          json: true,
          jsonOptions: {},
          gaxOptions: {},
          maxResumeRetries: 5,
          params: Object.assign({}, query.params),
          types: Object.assign({}, query.types),
          requestOptions: Object.assign({}, query.requestOptions),
          columnsMetadata: {},
        };

        snapshot.requestOptions = {transactionTag: 'tx-tag'};
        snapshot.runStream(query);

        assert.deepStrictEqual(query, queryCopy);
      });

      it('should preserve parameters and metadata on multiple makeRequest calls', () => {
        const encodeParamsSpy = sandbox.spy(Snapshot, 'encodeParams');
        const query = {
          sql: 'SELECT * FROM `MyTable` WHERE id = @id',
          params: {id: '1'},
          types: {id: 'string'},
          requestOptions: {requestTag: 'custom-tag'},
        };
        snapshot.runStream(query);

        const makeRequest = PARTIAL_RESULT_STREAM.lastCall.args[0];
        makeRequest();
        const firstCallReqOpts = REQUEST_STREAM.lastCall.args[0].reqOpts;

        makeRequest('resume-token');
        const secondCallReqOpts = REQUEST_STREAM.lastCall.args[0].reqOpts;

        assert.strictEqual(encodeParamsSpy.callCount, 1);
        assert.deepStrictEqual(
          firstCallReqOpts.params,
          secondCallReqOpts.params,
        );
        assert.deepStrictEqual(
          firstCallReqOpts.paramTypes,
          secondCallReqOpts.paramTypes,
        );
        assert.deepStrictEqual(
          firstCallReqOpts.requestOptions,
          secondCallReqOpts.requestOptions,
        );
      });

      it('should pass preEncodedParams through _runStream without double-encoding', () => {
        const encodeParamsSpy = sandbox.spy(Snapshot, 'encodeParams');
        const partition = {
          sql: 'SELECT * FROM `MyTable` WHERE id = @id',
          params: {fields: {id: {stringValue: '1'}}},
          paramTypes: {id: {code: google.spanner.v1.TypeCode.STRING}},
        };

        snapshot._runStream(partition, {preEncodedParams: true});

        const makeRequest = PARTIAL_RESULT_STREAM.lastCall.args[0];
        makeRequest();
        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.strictEqual(encodeParamsSpy.callCount, 1);
        assert.deepStrictEqual(encodeParamsSpy.lastCall.args[1], {
          preEncodedParams: true,
        });
        assert.deepStrictEqual(reqOpts.params, partition.params);
        assert.deepStrictEqual(reqOpts.paramTypes, partition.paramTypes);
      });

      it('should encode params.fields normally alongside sibling params in runStream', () => {
        const query = {
          sql: 'SELECT * FROM `MyTable` WHERE tenant_id = @tenantId',
          params: {
            fields: {tenantId: {stringValue: 'other'}},
            tenantId: 'expected',
          },
        };

        snapshot.runStream(query);

        const makeRequest = PARTIAL_RESULT_STREAM.lastCall.args[0];
        makeRequest();
        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.deepStrictEqual(reqOpts.params.fields.tenantId, {
          stringValue: 'expected',
        });
        assert.ok(reqOpts.params.fields.fields);
        assert.strictEqual(reqOpts.paramTypes.tenantId.code, 'STRING');
      });

      it('should set request tag', () => {
        const requestTag = 'foo';
        const query = Object.assign({}, QUERY, {
          requestOptions: {requestTag},
        });

        snapshot.runStream(query);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.deepStrictEqual(reqOpts.requestOptions, {requestTag});
      });

      it('should send the correct `reqOpts`', () => {
        const id = 'transaction-id-123';
        const fakeParams = {b: 'a'};
        const fakeParamTypes = {b: 'number'};

        const fakeQuery = Object.assign({}, QUERY, {
          params: {a: 'b'},
          types: {a: 'string'},
          seqno: 1,
          queryOptions: {},
          directedReadOptions: fakeDirectedReadOptions,
        });

        const expectedRequest = {
          session: SESSION_NAME,
          requestOptions: {},
          transaction: {id},
          sql: QUERY.sql,
          params: fakeParams,
          paramTypes: fakeParamTypes,
          seqno: 1,
          queryOptions: {},
          resumeToken: undefined,
          directedReadOptions: fakeDirectedReadOptions,
        };

        sandbox.stub(Snapshot, 'encodeParams').withArgs(fakeQuery).returns({
          params: fakeParams,
          paramTypes: fakeParamTypes,
        });

        snapshot.id = id;
        snapshot.runStream(fakeQuery);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.deepStrictEqual(reqOpts, expectedRequest);
      });

      it('should accept just a sql string', () => {
        snapshot.runStream(QUERY.sql);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.strictEqual(reqOpts.sql, QUERY.sql);
      });

      it('should pass along `gaxOpts` with transport retries disabled', () => {
        const fakeGaxOptions = {timeout: 5000};
        const fakeQuery = Object.assign({gaxOptions: fakeGaxOptions}, QUERY);

        snapshot.runStream(fakeQuery);

        const {gaxOpts, reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.strictEqual(reqOpts.gaxOptions, undefined);
        assert.deepStrictEqual(gaxOpts, {
          timeout: 5000,
          retryRequestOptions: {noResponseRetries: 0, retries: 0},
        });
        assert.deepStrictEqual(fakeGaxOptions, {timeout: 5000});
      });

      it('should update the `seqno` for each call', () => {
        snapshot.runStream(QUERY);
        const call1 = REQUEST_STREAM.lastCall.args[0];

        snapshot.runStream(QUERY);
        const call2 = REQUEST_STREAM.lastCall.args[0];

        assert.strictEqual(call1.reqOpts.seqno, 1);
        assert.strictEqual(call2.reqOpts.seqno, 2);
      });

      it('should preserve the same `seqno` across makeRequest retries and resumptions', () => {
        snapshot.runStream(QUERY);

        const makeRequest = PARTIAL_RESULT_STREAM.lastCall.args[0];
        makeRequest();
        const call1 = REQUEST_STREAM.lastCall.args[0];

        // Simulate transaction ID arrival and stream resumption
        snapshot.id = 'tx-123';
        makeRequest('resume-token');
        const call2 = REQUEST_STREAM.lastCall.args[0];

        assert.strictEqual(call1.reqOpts.seqno, 1);
        assert.strictEqual(call2.reqOpts.seqno, 1);
      });

      it('should pass a stream to `PartialResultStream`', () => {
        const fakeStream = new EventEmitter();

        REQUEST_STREAM.returns(fakeStream);
        snapshot.runStream(QUERY);

        const makeRequest = PARTIAL_RESULT_STREAM.lastCall.args[0];
        const stream = makeRequest();

        assert.strictEqual(stream, fakeStream);
      });

      it('should return a `PartialResultStream`', () => {
        const fakeStream = new PartialResultStream();

        PARTIAL_RESULT_STREAM.returns(fakeStream);

        const stream = snapshot.runStream(QUERY);

        assert.strictEqual(stream, fakeStream);
      });

      it('should update the `resumeToken` for subsequent requests', () => {
        const fakeToken = 'fake-token-123';

        snapshot.runStream(QUERY);

        const makeRequest = PARTIAL_RESULT_STREAM.lastCall.args[0];

        makeRequest(fakeToken);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.strictEqual(reqOpts.resumeToken, fakeToken);
      });

      it('should pass along row options', () => {
        const gaxOptions = {
          timeout: 60,
        };
        const expectedOptions = {
          json: true,
          jsonOptions: {a: 'b'},
          maxResumeRetries: 10,
          columnsMetadata: {column1: {test: 'ss'}, column2: Function},
          gaxOptions: gaxOptions,
        };

        const fakeQuery = Object.assign({}, QUERY, expectedOptions);

        snapshot.runStream(fakeQuery);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.strictEqual(reqOpts.json, undefined);
        assert.strictEqual(reqOpts.jsonOptions, undefined);
        assert.strictEqual(reqOpts.maxResumeRetries, undefined);

        const options = PARTIAL_RESULT_STREAM.lastCall.args[1];

        assert.deepStrictEqual(options, expectedOptions);
      });

      it('should use valid parameters', () => {
        const fakeQuery = Object.assign({}, QUERY, {
          params: {
            a: 'a',
            b: 3.14,
            c: true,
          },
        });
        const expectedParams = {
          fields: {
            a: {stringValue: 'a'},
            b: {numberValue: 3.14},
            c: {boolValue: true},
          },
        };

        snapshot.runStream(fakeQuery);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];
        assert.deepStrictEqual(reqOpts.params, expectedParams);
      });

      it('should return an error stream for invalid parameters', done => {
        PARTIAL_RESULT_STREAM.callsFake(realPartialResultStream);
        REQUEST_STREAM.resetHistory();

        const fakeQuery = Object.assign({}, QUERY, {
          params: {a: undefined},
        });

        const stream = snapshot.runStream(fakeQuery);
        stream.on('error', error => {
          assert.strictEqual(
            error.message,
            'Value of type undefined not recognized.',
          );
          done();
        });
        stream.resume();
        assert.ok(!REQUEST_STREAM.called, 'No request should be made');
      });

      it('should accept directedReadOptions set for client', () => {
        const id = 'transaction-id-123';
        const fakeParams = {b: 'a'};
        const fakeParamTypes = {b: 'number'};
        SESSION.parent.parent.parent = {
          routeToLeaderEnabled: true,
          directedReadOptions: fakeDirectedReadOptions,
          defaultTransactionOptions: {
            isolationLevel: IsolationLevel.ISOLATION_LEVEL_UNSPECIFIED,
            readLockMode: ReadLockMode.READ_LOCK_MODE_UNSPECIFIED,
          },
        };

        const fakeQuery = Object.assign({}, QUERY, {
          params: {a: 'b'},
          types: {a: 'string'},
          seqno: 1,
          queryOptions: {},
        });

        const expectedRequest = {
          session: SESSION_NAME,
          requestOptions: {},
          transaction: {id},
          sql: QUERY.sql,
          params: fakeParams,
          paramTypes: fakeParamTypes,
          seqno: 1,
          queryOptions: {},
          resumeToken: undefined,
          directedReadOptions: fakeDirectedReadOptions,
        };

        sandbox.stub(Snapshot, 'encodeParams').withArgs(fakeQuery).returns({
          params: fakeParams,
          paramTypes: fakeParamTypes,
        });

        snapshot.id = id;
        snapshot.runStream(fakeQuery);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.deepStrictEqual(reqOpts, expectedRequest);
      });

      it('should override directedReadOptions set at client level when passed for request level', () => {
        const id = 'transaction-id-123';
        const fakeParams = {b: 'a'};
        const fakeParamTypes = {b: 'number'};

        SESSION.parent.parent.parent = {
          routeToLeaderEnabled: true,
          directedReadOptions: fakeDirectedReadOptions,
          defaultTransactionOptions: {
            isolationLevel: IsolationLevel.ISOLATION_LEVEL_UNSPECIFIED,
            readLockMode: ReadLockMode.READ_LOCK_MODE_UNSPECIFIED,
          },
        };

        const fakeDirectedReadOptionsForRequest = {
          includeReplicas: {
            replicaSelections: [
              {
                location: 'us-east1',
              },
            ],
          },
        };

        const fakeQuery = Object.assign({}, QUERY, {
          params: {a: 'b'},
          types: {a: 'string'},
          seqno: 1,
          queryOptions: {},
          directedReadOptions: fakeDirectedReadOptionsForRequest,
        });

        const expectedRequest = {
          session: SESSION_NAME,
          requestOptions: {},
          transaction: {id},
          sql: QUERY.sql,
          params: fakeParams,
          paramTypes: fakeParamTypes,
          seqno: 1,
          queryOptions: {},
          resumeToken: undefined,
          directedReadOptions: fakeDirectedReadOptionsForRequest,
        };

        sandbox.stub(Snapshot, 'encodeParams').withArgs(fakeQuery).returns({
          params: fakeParams,
          paramTypes: fakeParamTypes,
        });

        snapshot.id = id;
        snapshot.runStream(fakeQuery);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.deepStrictEqual(reqOpts, expectedRequest);
      });
    });

    describe('encodeKeySet', () => {
      function toListValue(thing): p.IListValue {
        return {
          values: [{stringValue: thing}],
        };
      }

      it('should encode an array of `keys`', () => {
        const fakeKeys = ['a', 'b', 'c'];
        const encodedKeys = fakeKeys.map(toListValue);

        const stub = sandbox.stub(codec, 'convertToListValue');

        fakeKeys.forEach((key, i) => {
          stub.withArgs(key).returns(encodedKeys[i]);
        });

        const expectedKeySet = {keys: encodedKeys};
        const keySet = Snapshot.encodeKeySet({keys: fakeKeys});

        assert.deepStrictEqual(keySet, expectedKeySet);
      });

      it('should encode an array of `ranges`', () => {
        const fakeRanges = [
          {startClosed: 'a', endOpen: 'b'},
          {startOpen: 'c', endClosed: 'd'},
        ];

        const encodedRanges = [
          {startClosed: toListValue('a'), endOpen: toListValue('b')},
          {startOpen: toListValue('c'), endClosed: toListValue('d')},
        ];

        sandbox.stub(codec, 'convertToListValue').callsFake(toListValue);

        const expectedKeySet = {ranges: encodedRanges};
        const keySet = Snapshot.encodeKeySet({ranges: fakeRanges});

        assert.deepStrictEqual(keySet, expectedKeySet);
      });

      it('should return all keys by default', () => {
        const keySet = Snapshot.encodeKeySet({});

        assert.deepStrictEqual(keySet, {all: true});
      });

      it('should preserve passed in keySet', () => {
        const fakeKeySet = {all: false};
        const keySet = Snapshot.encodeKeySet({keySet: fakeKeySet});

        assert.deepStrictEqual(keySet, fakeKeySet);
      });

      it('should not mutate the original keySet object', () => {
        const fakeKeySet = {keys: []};
        const fakeKeySetCopy = Object.assign({}, fakeKeySet);
        Snapshot.encodeKeySet({keySet: fakeKeySet, keys: ['a']});

        assert.deepStrictEqual(fakeKeySet, fakeKeySetCopy);
      });
    });

    describe('encodeTimestampBounds', () => {
      const PROTO_TIMESTAMP = {
        nanos: 123123,
        seconds: 453452234,
      };

      beforeEach(() => {
        Snapshot.encodeTimestampBounds.restore();
      });

      it('should accept `strong` user value', () => {
        const options = Snapshot.encodeTimestampBounds({strong: false});

        assert.strictEqual(options.strong, false);
      });

      it('should default `returnReadTimestamp` to true', () => {
        const options = Snapshot.encodeTimestampBounds({});

        assert.strictEqual(options.returnReadTimestamp, true);
      });

      it('should accept `returnReadTimestamp` user value', () => {
        const options = Snapshot.encodeTimestampBounds({
          returnReadTimestamp: false,
        });

        assert.strictEqual(options.returnReadTimestamp, false);
      });

      it('should convert `minReadTimestamp` Date to proto', () => {
        const fakeTimestamp = new PreciseDate();

        sandbox.stub(fakeTimestamp, 'toStruct').returns(PROTO_TIMESTAMP);

        const options = Snapshot.encodeTimestampBounds({
          minReadTimestamp: fakeTimestamp,
        });

        assert.strictEqual(options.minReadTimestamp, PROTO_TIMESTAMP);
      });

      it('should convert `readTimestamp` Date to proto', () => {
        const fakeTimestamp = new PreciseDate();

        sandbox.stub(fakeTimestamp, 'toStruct').returns(PROTO_TIMESTAMP);

        const options = Snapshot.encodeTimestampBounds({
          readTimestamp: fakeTimestamp,
        });

        assert.strictEqual(options.readTimestamp, PROTO_TIMESTAMP);
      });

      it('should convert `maxStaleness` ms to proto', () => {
        const fakeTimestamp = Date.now();

        sandbox
          .stub(codec, 'convertMsToProtoTimestamp')
          .withArgs(fakeTimestamp)
          .returns(PROTO_TIMESTAMP);

        const options = Snapshot.encodeTimestampBounds({
          maxStaleness: fakeTimestamp,
        });

        assert.strictEqual(options.maxStaleness, PROTO_TIMESTAMP);
      });

      it('should convert `exactStaleness` ms to proto', () => {
        const fakeTimestamp = Date.now();

        sandbox
          .stub(codec, 'convertMsToProtoTimestamp')
          .withArgs(fakeTimestamp)
          .returns(PROTO_TIMESTAMP);

        const options = Snapshot.encodeTimestampBounds({
          exactStaleness: fakeTimestamp,
        });

        assert.strictEqual(options.exactStaleness, PROTO_TIMESTAMP);
      });

      it('should accept proto timestamp', () => {
        const fakeOptions = {
          exactStaleness: {
            seconds: 23423424,
            nanos: 23234234,
          },
          returnReadTimestamp: false,
        };

        const options = Snapshot.encodeTimestampBounds(fakeOptions);

        assert.deepStrictEqual(options, fakeOptions);
        assert.notStrictEqual(options, fakeOptions);
      });
    });

    describe('encodeParams', () => {
      it('should encode param values', () => {
        const fakeParams = {a: 'foo', b: 3};
        const encodedParams = {
          a: {stringValue: 'bar'},
          b: {numberValue: 4},
        };

        const stub = sandbox.stub(codec, 'encode');

        stub.withArgs(fakeParams.a).returns(encodedParams.a);
        stub.withArgs(fakeParams.b).returns(encodedParams.b);

        const expectedParams = {fields: encodedParams};
        const {params} = Snapshot.encodeParams({params: fakeParams});

        assert.deepStrictEqual(params, expectedParams);
      });

      it('should encode param types', () => {
        const fakeTypes = {a: 'string', b: 'number'};
        const expectedTypes = {
          a: {code: google.spanner.v1.TypeCode.STRING},
          b: {code: google.spanner.v1.TypeCode.INT64},
        };

        const stub = sandbox.stub(codec, 'createTypeObject') as sinon.SinonStub;

        stub
          .withArgs(fakeTypes.a)
          .returns(expectedTypes.a as google.spanner.v1.Type);
        stub
          .withArgs(fakeTypes.b)
          .returns(expectedTypes.b as google.spanner.v1.Type);

        const {paramTypes} = Snapshot.encodeParams({types: fakeTypes});

        assert.deepStrictEqual(paramTypes, expectedTypes);
      });

      it('should guess missing param types', () => {
        const fakeParams = {a: 'foo', b: 3};
        const fakeTypes = {b: 'number'};
        const fakeMissingType = {type: 'string'};
        const expectedTypes = {
          a: {code: google.spanner.v1.TypeCode.STRING},
          b: {code: google.spanner.v1.TypeCode.INT64},
        };

        sandbox
          .stub(codec, 'createTypeObject')
          .withArgs(fakeTypes.b)
          .returns(expectedTypes.b as google.spanner.v1.Type)
          .withArgs(fakeMissingType)
          .returns(expectedTypes.a as google.spanner.v1.Type);

        const {paramTypes} = Snapshot.encodeParams({
          params: fakeParams,
          types: fakeTypes,
        });

        assert.strictEqual(paramTypes.a, expectedTypes.a);
      });

      it('should not mutate the original types or paramTypes objects', () => {
        const fakeParams = {a: 'foo', b: 3};
        const fakeTypes = {b: 'number'};
        const fakeParamTypes = {};

        Snapshot.encodeParams({
          params: fakeParams,
          types: fakeTypes,
          paramTypes: fakeParamTypes,
        });

        assert.deepStrictEqual(fakeTypes, {b: 'number'});
        assert.deepStrictEqual(fakeParamTypes, {});
      });

      it('should return empty params and paramTypes for parameterless queries', () => {
        const result = Snapshot.encodeParams({});
        assert.deepStrictEqual(result, {
          params: {fields: {}},
          paramTypes: {},
        });
      });

      it('should omit TYPE_CODE_UNSPECIFIED when SPANNER_ENABLE_UUID_AS_UNTYPED is true', () => {
        const savedEnv = process.env['SPANNER_ENABLE_UUID_AS_UNTYPED'];
        sandbox.stub(process, 'emitWarning');
        try {
          process.env['SPANNER_ENABLE_UUID_AS_UNTYPED'] = 'true';
          const fakeParams = {a: 'some-uuid'};
          sandbox.stub(codec, 'getType').returns({type: 'unspecified'});
          sandbox.stub(codec, 'createTypeObject').returns({
            code: 'TYPE_CODE_UNSPECIFIED',
          } as any);

          const {paramTypes} = Snapshot.encodeParams({params: fakeParams});
          assert.strictEqual(paramTypes.a, undefined);
        } finally {
          if (savedEnv === undefined) {
            delete process.env['SPANNER_ENABLE_UUID_AS_UNTYPED'];
          } else {
            process.env['SPANNER_ENABLE_UUID_AS_UNTYPED'] = savedEnv;
          }
        }
      });

      it('should encode params normally and not drop sibling params when params.fields is an object', () => {
        const nestedFields = {tenantId: {stringValue: 'other-tenant'}};
        const fakeParams = {
          fields: nestedFields,
          tenantId: 'expected-tenant',
        };

        const {params, paramTypes} = Snapshot.encodeParams({
          params: fakeParams,
        });

        assert.deepStrictEqual(params.fields!.tenantId, {
          stringValue: 'expected-tenant',
        });
        assert.deepStrictEqual(
          params.fields!.fields,
          codec.encode(nestedFields),
        );
        assert.deepStrictEqual(paramTypes.tenantId, {code: 'STRING'});
        assert.strictEqual(paramTypes.fields.code, 'JSON');
      });

      it('should encode a legitimate @fields parameter alongside sibling parameters', () => {
        const fakeParams = {fields: 'name,email', id: '123'};

        const {params, paramTypes} = Snapshot.encodeParams({
          params: fakeParams,
        });

        assert.deepStrictEqual(params, {
          fields: {
            fields: {stringValue: 'name,email'},
            id: {stringValue: '123'},
          },
        });
        assert.deepStrictEqual(paramTypes, {
          fields: {code: 'STRING'},
          id: {code: 'STRING'},
        });
      });

      it('should ignore request.paramTypes when preEncodedParams is not set', () => {
        const onlyParamTypes = Snapshot.encodeParams({
          paramTypes: {
            extra: {code: google.spanner.v1.TypeCode.STRING},
          },
        });
        assert.deepStrictEqual(onlyParamTypes, {
          params: {fields: {}},
          paramTypes: {},
        });

        const withParams = Snapshot.encodeParams({
          params: {id: '123'},
          paramTypes: {
            extra: {code: google.spanner.v1.TypeCode.STRING},
          },
        });
        assert.deepStrictEqual(withParams.paramTypes, {
          id: {code: 'STRING'},
        });
      });

      it('should preserve pre-encoded params and paramTypes when preEncodedParams is true', () => {
        const encodeSpy = sandbox.spy(codec, 'encode');
        const originalPartition = {
          sql: 'SELECT * FROM T WHERE f = @fields AND tenant = @tenantId',
          params: {
            fields: {
              fields: {stringValue: 'name'},
              tenantId: {stringValue: 'expected-tenant'},
            },
          },
          paramTypes: {
            fields: {code: google.spanner.v1.TypeCode.STRING},
            tenantId: {code: google.spanner.v1.TypeCode.STRING},
          },
        };
        const deserializedPartition = JSON.parse(
          JSON.stringify(originalPartition),
        );

        const {params, paramTypes} = Snapshot.encodeParams(
          deserializedPartition,
          {preEncodedParams: true},
        );

        assert.strictEqual(encodeSpy.callCount, 0);
        assert.deepStrictEqual(params, originalPartition.params);
        assert.deepStrictEqual(paramTypes, originalPartition.paramTypes);
        assert.notStrictEqual(
          params.fields,
          deserializedPartition.params.fields,
        );
        assert.notStrictEqual(paramTypes, deserializedPartition.paramTypes);
      });

      it('should handle empty or missing params.fields when preEncodedParams is true', () => {
        const result = Snapshot.encodeParams(
          {params: {}, paramTypes: {}},
          {preEncodedParams: true},
        );

        assert.deepStrictEqual(result, {
          params: {fields: {}},
          paramTypes: {},
        });
      });
    });

    describe('configureTagOptions', () => {
      it('should not mutate the original requestOptions object', () => {
        const originalRequestOptions = {requestTag: 'tag-1'};
        const copy = Object.assign({}, originalRequestOptions);
        const configured = snapshot.configureTagOptions(
          false,
          'tx-tag',
          originalRequestOptions,
        );

        assert.deepStrictEqual(originalRequestOptions, copy);
        assert.deepStrictEqual(configured, {
          requestTag: 'tag-1',
          transactionTag: 'tx-tag',
        });
      });

      it('should return a new object when singleUse is true', () => {
        const originalRequestOptions = {requestTag: 'tag-1'};
        const configured = snapshot.configureTagOptions(
          true,
          'tx-tag',
          originalRequestOptions,
        );

        assert.notStrictEqual(configured, originalRequestOptions);
        assert.deepStrictEqual(configured, originalRequestOptions);
      });
    });
  });

  describe('Dml', () => {
    let dml;

    beforeEach(() => {
      dml = new Dml(SESSION);
    });

    describe('initialization', () => {
      it('should promisify all the things', () => {
        const stub = PROMISIFY_ALL.withArgs(Dml);

        assert.strictEqual(stub.callCount, 1);
      });

      it('should inherit from Snapshot', () => {
        assert(dml instanceof Snapshot);
      });
    });

    describe('runUpdate', () => {
      const SQL = 'SELECT * FROM `MyTable`';

      it('should call through to `run`', () => {
        const fakeQuery = {sql: SQL};

        const stub = sandbox.stub(dml, 'run').withArgs(fakeQuery);

        dml.runUpdate(fakeQuery);

        assert.strictEqual(stub.callCount, 1);
      });

      it('should accept a sql string', () => {
        const expectedQuery = {sql: SQL};

        const stub = sandbox
          .stub(dml, 'run')
          .withArgs(sinon.match(expectedQuery));

        dml.runUpdate(SQL);

        assert.strictEqual(stub.callCount, 1);
      });

      it('should return any request errors', () => {
        const fakeError = new Error('err');
        const stub = sandbox.stub(dml, 'run');
        const callback = sandbox.stub().withArgs(fakeError, 0);

        dml.runUpdate(SQL, callback);

        const runCallback = stub.lastCall.args[1];
        runCallback(fakeError);

        assert.strictEqual(callback.callCount, 1);
      });

      it('should return 0 for `rowCount`', () => {
        const stub = sandbox.stub(dml, 'run');
        const callback = sandbox.stub().withArgs(null, 0);

        dml.runUpdate(SQL, callback);

        const runCallback = stub.lastCall.args[1];
        runCallback(null);

        assert.strictEqual(callback.callCount, 1);
        assert.strictEqual(callback.args[0][1], 0);
      });

      it('should return the `rowCountExact`', () => {
        const fakeRowCount = 5.5;
        const fakeStats = {
          rowCount: 'rowCountExact',
          rowCountExact: fakeRowCount,
        };

        const stub = sandbox.stub(dml, 'run');
        const callback = sandbox.stub().withArgs(null, fakeRowCount);

        dml.runUpdate(SQL, callback);

        const runCallback = stub.lastCall.args[1];
        runCallback(null, undefined, fakeStats);

        assert.strictEqual(callback.callCount, 1);
        assert.strictEqual(callback.args[0][1], Math.floor(fakeRowCount));
      });

      it('should execute end-to-end via fast-path and return rowCountExact', done => {
        const fakeRequestStream = through.obj();
        REQUEST_STREAM.returns(fakeRequestStream);

        dml.runUpdate(SQL, (error, rowCount) => {
          try {
            assert.ifError(error);
            assert.strictEqual(rowCount, 42);
            done();
          } catch (assertionError) {
            done(assertionError);
          }
        });

        fakeRequestStream.push({
          metadata: {
            rowType: {fields: []},
          },
          stats: {
            rowCount: 'rowCountExact',
            rowCountExact: 42,
          },
          last: true,
        });
      });
    });
  });

  describe('Transaction', () => {
    let transaction;

    beforeEach(() => {
      transaction = new Transaction(SESSION);
    });

    describe('initialization', () => {
      it('should promisify all the things', () => {
        const expectedOptions = sinon.match({
          exclude: ['deleteRows', 'insert', 'replace', 'update', 'upsert'],
        });

        const stub = PROMISIFY_ALL.withArgs(Transaction, expectedOptions);

        assert.strictEqual(stub.callCount, 1);
      });

      it('should inherit from Dml', () => {
        assert(transaction instanceof Dml);
      });

      it('should precompute leader-aware routing header in commonHeaders_ when routeToLeaderEnabled is true', () => {
        const txn = new Transaction(SESSION);
        assert.strictEqual(
          txn.commonHeaders_[LEADER_AWARE_ROUTING_HEADER],
          'true',
        );
      });

      it('should not mutate session.commonHeaders_ when routeToLeaderEnabled is true', () => {
        const session = createSession({routeToLeaderEnabled: true});
        const originalHeaders = {...session.commonHeaders_};
        const txn = new Transaction(session);
        assert.strictEqual(
          txn.commonHeaders_[LEADER_AWARE_ROUTING_HEADER],
          'true',
        );
        assert.deepStrictEqual(session.commonHeaders_, originalHeaders);
        assert.strictEqual(
          session.commonHeaders_[LEADER_AWARE_ROUTING_HEADER],
          undefined,
        );
      });

      it('should not include leader-aware routing header in commonHeaders_ when routeToLeaderEnabled is false', () => {
        const txn = new Transaction(
          createSession({routeToLeaderEnabled: false}),
        );
        assert.strictEqual(
          txn.commonHeaders_[LEADER_AWARE_ROUTING_HEADER],
          undefined,
        );
      });

      it('should not include leader-aware routing header when routeToLeaderEnabled is undefined', () => {
        const txn = new Transaction(
          createSession({routeToLeaderEnabled: undefined}),
        );
        assert.strictEqual(
          txn.commonHeaders_[LEADER_AWARE_ROUTING_HEADER],
          undefined,
        );
      });

      it('should safely initialize when session lacks parent hierarchy', () => {
        const mockSession = {
          request: sandbox.stub(),
          requestStream: sandbox.stub(),
          parent: {formattedName_: 'database-name'},
          commonHeaders_: {},
        };
        const txn = new Transaction(mockSession as unknown as Session);
        assert.strictEqual(
          txn.commonHeaders_[LEADER_AWARE_ROUTING_HEADER],
          undefined,
        );
      });
    });

    describe('batchUpdate', () => {
      const STRING_STATEMENTS = [
        "INSERT INTO Table (Key, Str) VALUES('a', 'b')",
        "UPDATE Table t SET t.Str = 'c' WHERE t.Key = 'a'",
      ];

      const OBJ_STATEMENTS = [
        {
          sql: 'INSERT INTO TxnTable (Key, StringValue) VALUES(@key, @str)',
          params: {
            key: 'k999',
            str: 'abc',
          },
        },
        {
          sql: 'UPDATE TxnTable t SET t.StringValue = @str WHERE t.Key = @key',
          params: {
            key: 'k999',
            str: 'abcd',
          },
        },
      ];

      const FORMATTED_STATEMENTS = [
        {
          sql: OBJ_STATEMENTS[0].sql,
          params: {
            fields: {
              key: {stringValue: OBJ_STATEMENTS[0].params.key},
              str: {stringValue: OBJ_STATEMENTS[0].params.str},
            },
          },
          paramTypes: {
            key: {code: 'STRING'},
            str: {code: 'STRING'},
          },
        },
        {
          sql: OBJ_STATEMENTS[1].sql,
          params: {
            fields: {
              key: {stringValue: OBJ_STATEMENTS[1].params.key},
              str: {stringValue: OBJ_STATEMENTS[1].params.str},
            },
          },
          paramTypes: {
            key: {code: 'STRING'},
            str: {code: 'STRING'},
          },
        },
      ];

      it('should accept gaxOptions', done => {
        const gaxOptions = {};
        transaction.request = config => {
          assert.strictEqual(config.gaxOpts, gaxOptions);
          done();
        };
        transaction.batchUpdate(STRING_STATEMENTS, gaxOptions, assert.ifError);
      });

      it('should set transactionTag', done => {
        const transactionTag = 'bar';
        transaction.requestOptions = {transactionTag};
        transaction.request = config => {
          assert.deepStrictEqual(config.reqOpts.requestOptions, {
            transactionTag,
          });
          done();
        };
        transaction.batchUpdate(STRING_STATEMENTS, assert.ifError);
      });

      it('should set requestTag', done => {
        const requestTag = 'foo';
        const options: BatchUpdateOptions = {requestOptions: {requestTag}};
        transaction.request = config => {
          assert.deepStrictEqual(config.reqOpts.requestOptions, {
            requestTag,
          });
          done();
        };
        transaction.batchUpdate(STRING_STATEMENTS, options, assert.ifError);
      });

      it('should set both tags and accept gaxOptions', done => {
        const transactionTag = 'bar';
        transaction.requestOptions = {transactionTag};

        const requestTag = 'foo';
        const gaxOptions = {timeout: 1000};
        const options: BatchUpdateOptions = {
          requestOptions: {requestTag},
          gaxOptions,
        };
        transaction.request = config => {
          assert.deepStrictEqual(config.reqOpts.requestOptions, {
            transactionTag,
            requestTag,
          });
          assert.strictEqual(config.gaxOpts, gaxOptions);
          done();
        };
        transaction.batchUpdate(STRING_STATEMENTS, options, assert.ifError);
      });

      it('should return an error if statements are missing', done => {
        transaction.batchUpdate(null, err => {
          assert.strictEqual(
            err.message,
            'batchUpdate requires at least 1 DML statement.',
          );
          assert.strictEqual(err.code, 3);
          assert.deepStrictEqual(err.rowCounts, []);
          done();
        });
      });

      it('should return an error if statements are empty', done => {
        transaction.batchUpdate([], err => {
          assert.strictEqual(
            err.message,
            'batchUpdate requires at least 1 DML statement.',
          );
          assert.strictEqual(err.code, 3);
          assert.deepStrictEqual(err.rowCounts, []);
          done();
        });
      });

      it('should make the correct request', () => {
        const stub = sandbox.stub(transaction, 'request');
        const fakeId = 'transaction-id-123';

        transaction.id = fakeId;
        transaction.batchUpdate(STRING_STATEMENTS, assert.ifError);

        const {client, method, reqOpts, headers} = stub.lastCall.args[0];

        assert.strictEqual(client, 'SpannerClient');
        assert.strictEqual(method, 'executeBatchDml');
        assert.strictEqual(reqOpts.session, SESSION_NAME);
        assert.deepStrictEqual(reqOpts.transaction, {id: fakeId});
        assert.strictEqual(reqOpts.seqno, 1);
        assert.deepStrictEqual(
          headers,
          Object.assign(
            {
              [X_GOOG_SPANNER_REQUEST_ID_HEADER]: craftRequestId(1, 1, 1, 1),
              [LEADER_AWARE_ROUTING_HEADER]: 'true',
            },
            transaction.commonHeaders_,
          ),
        );
      });

      it('should not include leader-aware routing header when routeToLeaderEnabled is false', () => {
        const txn = new Transaction(
          createSession({routeToLeaderEnabled: false}),
        );
        const stub = sandbox.stub(txn, 'request');
        txn.batchUpdate(STRING_STATEMENTS, assert.ifError);

        const {headers} = stub.lastCall.args[0];
        assert.strictEqual(headers[LEADER_AWARE_ROUTING_HEADER], undefined);
      });

      it('should encode sql string statements', () => {
        const stub = sandbox.stub(transaction, 'request');
        const expectedStatements = STRING_STATEMENTS.map(sql => ({sql}));

        transaction.batchUpdate(STRING_STATEMENTS, assert.ifError);

        const {reqOpts} = stub.lastCall.args[0];
        assert.deepStrictEqual(reqOpts.statements, expectedStatements);
      });

      it('should encode DML object statements', () => {
        const stub = sandbox.stub(transaction, 'request');
        transaction.batchUpdate(OBJ_STATEMENTS, assert.ifError);

        const {reqOpts} = stub.lastCall.args[0];
        assert.deepStrictEqual(reqOpts.statements, FORMATTED_STATEMENTS);
      });

      it('should wrap and return any request errors', done => {
        const stub = sandbox.stub(transaction, 'request');
        const fakeError = new Error('err');
        const fakeResponse = {};

        transaction.batchUpdate(
          OBJ_STATEMENTS,
          (err, rowCounts, apiResponse) => {
            assert.strictEqual(err, fakeError);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            assert.deepStrictEqual((err as any).rowCounts, []);
            assert.deepStrictEqual(rowCounts, []);
            assert.strictEqual(apiResponse, fakeResponse);
            done();
          },
        );

        const requestCallback = stub.lastCall.args[1];
        setImmediate(requestCallback, fakeError, fakeResponse);
      });

      it('should return a list of row counts upon success', done => {
        const stub = sandbox.stub(transaction, 'request');
        const expectedRowCounts = [5, 7];
        const fakeResponse = {
          resultSets: [
            {stats: {rowCount: 'a', a: '5'}},
            {stats: {rowCount: 'b', b: '7'}},
          ],
        };

        transaction.batchUpdate(
          OBJ_STATEMENTS,
          (err, rowCounts, apiResponse) => {
            assert.ifError(err);
            assert.deepStrictEqual(rowCounts, expectedRowCounts);
            assert.strictEqual(apiResponse, fakeResponse);
            done();
          },
        );

        const requestCallback = stub.lastCall.args[1];
        setImmediate(requestCallback, null, fakeResponse);
      });

      it('should return list of 0s for row counts when stats or rowCount value is empty', done => {
        const stub = sandbox.stub(transaction, 'request');
        const expectedRowCounts = [0, 0];
        const fakeResponse = {
          resultSets: [{stats: {rowCount: 'a'}}, {stats: undefined}],
        };

        transaction.batchUpdate(
          OBJ_STATEMENTS,
          (err, rowCounts, apiResponse) => {
            assert.ifError(err);
            assert.deepStrictEqual(rowCounts, expectedRowCounts);
            assert.strictEqual(apiResponse, fakeResponse);
            done();
          },
        );

        const requestCallback = stub.lastCall.args[1];
        setImmediate(requestCallback, null, fakeResponse);
      });

      it('should return both error and row counts for partial failures', done => {
        const stub = sandbox.stub(transaction, 'request');
        const expectedRowCounts = [6, 8];
        const fakeResponse = {
          resultSets: [
            {stats: {rowCount: 'a', a: '6'}},
            {stats: {rowCount: 'b', b: '8'}},
          ],
          status: {code: 3, message: 'Err'},
        };

        transaction.batchUpdate(
          OBJ_STATEMENTS,
          (err, rowCounts, apiResponse) => {
            assert(err instanceof Error);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            assert.strictEqual((err as any).code, fakeResponse.status.code);
            assert.strictEqual(err.message, fakeResponse.status.message);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            assert.deepStrictEqual((err as any).rowCounts, expectedRowCounts);
            assert.deepStrictEqual(rowCounts, expectedRowCounts);
            assert.deepStrictEqual(apiResponse, fakeResponse);
            done();
          },
        );

        const requestCallback = stub.lastCall.args[1];
        setImmediate(requestCallback, null, fakeResponse);
      });

      it('should return precommitToken in the api response', done => {
        const stub = sandbox.stub(transaction, 'request');
        const expectedRowCounts = [5, 7];
        const fakeResponse = {
          resultSets: [
            {stats: {rowCount: 'a', a: '5'}},
            {stats: {rowCount: 'b', b: '7'}},
          ],
          precommitToken: {
            precommitToken: Buffer.from('precommit-token-batch-update'),
            seqNum: 1,
          },
        };

        transaction.batchUpdate(
          OBJ_STATEMENTS,
          (err, rowCounts, apiResponse) => {
            assert.ifError(err);
            assert.deepStrictEqual(rowCounts, expectedRowCounts);
            assert.strictEqual(apiResponse, fakeResponse);
            done();
          },
        );

        const requestCallback = stub.lastCall.args[1];
        setImmediate(requestCallback, null, fakeResponse);
      });
    });

    describe('begin', () => {
      it('should send the correct options', () => {
        const stub = sandbox.stub(transaction, 'request');

        transaction.begin();

        const expectedOptions = {isolationLevel: 0, readWrite: {}};
        const {client, method, reqOpts, headers} = stub.lastCall.args[0];

        assert.strictEqual(client, 'SpannerClient');
        assert.strictEqual(method, 'beginTransaction');
        assert.deepStrictEqual(reqOpts.options, expectedOptions);
        assert.deepStrictEqual(
          headers,
          Object.assign(
            {[LEADER_AWARE_ROUTING_HEADER]: true},
            transaction.commonHeaders_,
          ),
        );
      });

      it('should not include leader-aware routing header when routeToLeaderEnabled is false', () => {
        const txn = new Transaction(
          createSession({routeToLeaderEnabled: false}),
        );
        const stub = sandbox.stub(txn, 'request');
        txn.begin();

        const {headers} = stub.lastCall.args[0];
        assert.strictEqual(headers[LEADER_AWARE_ROUTING_HEADER], undefined);
      });

      it('should accept gaxOptions', done => {
        const gaxOptions = {};
        transaction.request = config => {
          assert.strictEqual(config.gaxOpts, gaxOptions);
          done();
        };
        transaction.begin(gaxOptions, assert.ifError);
      });

      it('should set transaction tag', done => {
        const transactionTag = 'bar';
        transaction.requestOptions = {transactionTag};
        transaction.request = config => {
          assert.deepStrictEqual(config.reqOpts.requestOptions, {
            transactionTag,
          });
          done();
        };
        transaction.begin(assert.ifError);
      });

      it('should set optimistic lock using setReadWriteTransactionOptions', () => {
        const rw = {
          readLockMode: ReadLockMode.OPTIMISTIC,
        };
        transaction = new Transaction(SESSION);
        transaction.setReadWriteTransactionOptions({
          readLockMode: ReadLockMode.OPTIMISTIC,
        });
        const stub = sandbox.stub(transaction, 'request');
        transaction.begin();

        const expectedOptions = {isolationLevel: 0, readWrite: rw};
        const {client, method, reqOpts, headers} = stub.lastCall.args[0];

        assert.strictEqual(client, 'SpannerClient');
        assert.strictEqual(method, 'beginTransaction');
        assert.deepStrictEqual(reqOpts.options, expectedOptions);
        assert.deepStrictEqual(
          headers,
          Object.assign(
            {[LEADER_AWARE_ROUTING_HEADER]: true},
            transaction.commonHeaders_,
          ),
        );
      });

      it('should set repeatable read using setReadWriteTransactionOptions', () => {
        const rw = {
          readLockMode: ReadLockMode.READ_LOCK_MODE_UNSPECIFIED,
        };
        transaction = new Transaction(SESSION);
        transaction.setReadWriteTransactionOptions({
          isolationLevel: IsolationLevel.REPEATABLE_READ,
        });
        const stub = sandbox.stub(transaction, 'request');
        transaction.begin();

        const expectedOptions = {isolationLevel: 2, readWrite: rw};
        const {client, method, reqOpts, headers} = stub.lastCall.args[0];

        assert.strictEqual(client, 'SpannerClient');
        assert.strictEqual(method, 'beginTransaction');
        assert.deepStrictEqual(reqOpts.options, expectedOptions);
        assert.deepStrictEqual(
          headers,
          Object.assign(
            {[LEADER_AWARE_ROUTING_HEADER]: true},
            transaction.commonHeaders_,
          ),
        );
      });

      it('should set repeatable read isolation and pessimistic lock using setReadWriteTransactionOptions', () => {
        const rw = {
          readLockMode: ReadLockMode.PESSIMISTIC,
        };
        transaction = new Transaction(SESSION);
        transaction.setReadWriteTransactionOptions({
          isolationLevel: IsolationLevel.REPEATABLE_READ,
          readLockMode: ReadLockMode.PESSIMISTIC,
        });
        const stub = sandbox.stub(transaction, 'request');
        transaction.begin();

        const expectedOptions = {isolationLevel: 2, readWrite: rw};
        const {client, method, reqOpts, headers} = stub.lastCall.args[0];

        assert.strictEqual(client, 'SpannerClient');
        assert.strictEqual(method, 'beginTransaction');
        assert.deepStrictEqual(reqOpts.options, expectedOptions);
        assert.deepStrictEqual(
          headers,
          Object.assign(
            {[LEADER_AWARE_ROUTING_HEADER]: true},
            transaction.commonHeaders_,
          ),
        );
      });

      it('should pass multiplexedSessionPreviousTransactionId in the BeginTransactionRequest upon retrying an aborted transaction', () => {
        const fakePreviousTransactionId = 'fake-previous-transaction-id';
        const database = {
          formattedName_: 'formatted-database-name',
          isMuxEnabledForRW_: true,
          parent: INSTANCE,
        };
        const SESSION = {
          parent: database,
          formattedName_: SESSION_NAME,
          request: REQUEST,
          requestStream: REQUEST_STREAM,
        };
        // multiplexed session
        const multiplexedSession = Object.assign({multiplexed: true}, SESSION);
        const transaction = new Transaction(multiplexedSession);
        // transaction option must contain the previous transaction id for multiplexed session
        transaction.multiplexedSessionPreviousTransactionId =
          fakePreviousTransactionId;
        const stub = sandbox.stub(transaction, 'request');
        transaction.begin();

        const expectedOptions = {
          isolationLevel: 0,
          readWrite: {
            multiplexedSessionPreviousTransactionId: fakePreviousTransactionId,
          },
        };
        const {client, method, reqOpts, headers} = stub.lastCall.args[0];

        assert.strictEqual(client, 'SpannerClient');
        assert.strictEqual(method, 'beginTransaction');
        // request options should contain the multiplexedSessionPreviousTransactionId
        assert.deepStrictEqual(reqOpts.options, expectedOptions);
        assert.deepStrictEqual(
          headers,
          Object.assign(
            {[LEADER_AWARE_ROUTING_HEADER]: true},
            transaction.commonHeaders_,
          ),
        );
      });

      it('should send the correct options if _mutationKey is set in the transaction object', () => {
        // session with multiplexed enabled
        const multiplexedSession = Object.assign({multiplexed: true}, SESSION);

        // fake mutation key
        const fakeMutationKey = {
          insertOrUpdate: {
            table: 'my-table-123',
            columns: ['Id', 'Name'],
            values: [
              {
                values: [{stringValue: 'Id3'}, {stringValue: 'Name3'}],
              },
            ],
          },
        } as google.spanner.v1.Mutation;

        const transaction = new Transaction(multiplexedSession);

        // stub the transaction request
        const stub = sandbox.stub(transaction, 'request');

        // set the _mutationKey in the transaction object
        transaction._mutationKey = fakeMutationKey;

        // make a call to begin
        transaction.begin();

        const expectedOptions = {isolationLevel: 0, readWrite: {}};
        const {client, method, reqOpts, headers} = stub.lastCall.args[0];

        // assert on the begin transaction call
        assert.strictEqual(client, 'SpannerClient');
        assert.strictEqual(method, 'beginTransaction');
        assert.deepStrictEqual(reqOpts.options, expectedOptions);
        // assert that if the _mutationKey is set in the transaction object
        // it is getting pass in the request as well along with request options
        assert.deepStrictEqual(reqOpts.mutationKey, fakeMutationKey);
        assert.deepStrictEqual(
          headers,
          Object.assign(
            {[LEADER_AWARE_ROUTING_HEADER]: true},
            transaction.commonHeaders_,
          ),
        );
      });
    });

    describe('commit', () => {
      const DEADLINE_EXCEEDED_STATUS_CODE = 4;

      it('should make the correct request', () => {
        const stub = sandbox.stub(transaction, 'request');

        transaction.commit();

        const {client, method, reqOpts, headers} = stub.lastCall.args[0];

        assert.strictEqual(client, 'SpannerClient');
        assert.strictEqual(method, 'commit');
        assert.strictEqual(reqOpts.session, SESSION_NAME);
        assert.deepStrictEqual(reqOpts.mutations, []);
        assert.deepStrictEqual(
          headers,
          Object.assign(
            {
              [X_GOOG_SPANNER_REQUEST_ID_HEADER]: craftRequestId(1, 1, 1, 1),
              [LEADER_AWARE_ROUTING_HEADER]: true,
            },
            transaction.commonHeaders_,
          ),
        );
      });

      it('should not include leader-aware routing header when routeToLeaderEnabled is false', () => {
        const txn = new Transaction(
          createSession({routeToLeaderEnabled: false}),
        );
        const stub = sandbox.stub(txn, 'request');
        txn.commit();

        const {headers} = stub.lastCall.args[0];
        assert.strictEqual(headers[LEADER_AWARE_ROUTING_HEADER], undefined);
      });

      it('should inject _unbindGaxOpts for commit if _affinityKey is present', () => {
        const stub = sandbox.stub(transaction, 'request');
        (transaction as any)._affinityKey = 'mux-affinity-1';
        const unbindOpts = {otherArgs: {options: {unbind: true}}};
        (transaction as any)._unbindGaxOpts = unbindOpts;

        transaction.commit();

        const {gaxOpts} = stub.lastCall.args[0];
        assert.deepStrictEqual(gaxOpts, unbindOpts);
      });

      it('should accept gaxOptions as CallOptions', done => {
        const gaxOptions = {
          retry: {
            retryCodes: [DEADLINE_EXCEEDED_STATUS_CODE],
          },
        };
        transaction.request = config => {
          assert.strictEqual(config.gaxOpts, gaxOptions);
          done();
        };
        transaction.commit(gaxOptions, assert.ifError);
      });

      it('should accept commit options', done => {
        const maxCommitDelay = new google.protobuf.Duration({
          seconds: 0, // 0 seconds
          nanos: 100000000, // 100,000,000 nanoseconds = 100 milliseconds
        });
        const options = {
          returnCommitStats: true,
          maxCommitDelay: maxCommitDelay,
        };
        transaction.request = config => {
          assert.strictEqual(config.reqOpts.returnCommitStats, true);
          done();
        };
        transaction.commit(options, assert.ifError);
      });

      it('should accept commit and gaxOptions', done => {
        const gaxOptions = {
          retry: {
            retryCodes: [DEADLINE_EXCEEDED_STATUS_CODE],
          },
        };
        const options = {
          returnCommitStats: true,
          gaxOptions,
        };
        transaction.request = config => {
          assert.strictEqual(config.reqOpts.returnCommitStats, true);
          assert.strictEqual(config.gaxOpts, gaxOptions);
          done();
        };
        transaction.commit(options, assert.ifError);
      });

      it('should accept gaxOptions in CommitOptions', done => {
        const options = {gaxOptions: {}};
        transaction.request = config => {
          assert.strictEqual(config.gaxOpts, options.gaxOptions);
          done();
        };
        transaction.commit(options, assert.ifError);
      });

      it('should accept requestOptions', done => {
        const options = {
          requestOptions: {priority: RequestOptions.Priority.PRIORITY_MEDIUM},
        };
        transaction.request = config => {
          assert.strictEqual(
            config.reqOpts.requestOptions,
            options.requestOptions,
          );
          done();
        };
        transaction.commit(options, assert.ifError);
      });

      it('should accept precommitToken', done => {
        const precommitToken = {
          precommitToken: Buffer.from('precommit-token-commit'),
          seqNum: 1,
        };
        transaction._latestPreCommitToken = precommitToken;
        transaction.request = config => {
          assert.strictEqual(config.reqOpts.precommitToken, precommitToken);
          done();
        };
        transaction.commit(assert.ifError);
      });

      it('should use the transaction `id` when set', () => {
        const id = 'transaction-id-123';
        const stub = sandbox.stub(transaction, 'request');

        transaction.id = id;
        transaction.commit();

        const {reqOpts} = stub.lastCall.args[0];

        assert.strictEqual(reqOpts.transactionId, id);
      });

      it('should set transactionTag when not single use transaction', done => {
        const id = 'transaction-id-123';
        const transactionTag = 'bar';
        transaction.id = id;
        transaction.requestOptions = {transactionTag};

        transaction.request = config => {
          assert.strictEqual(
            config.reqOpts.requestOptions.transactionTag,
            transactionTag,
          );
          done();
        };
        transaction.commit(assert.ifError);
      });

      it('should set `singleUseTransaction` when `id` is not set', () => {
        const expectedOptions = {isolationLevel: 0, readWrite: {}};
        const stub = sandbox.stub(transaction, 'request');

        transaction.commit();

        const {reqOpts} = stub.lastCall.args[0];

        assert.deepStrictEqual(reqOpts.singleUseTransaction, expectedOptions);
      });

      it('should call _setMutationKey when neither `id` is set nor `singleUseTransaction` is used', async () => {
        // fake mutation key
        const fakeMutations = [
          {
            insertOrUpdate: {
              table: 'my-table-123',
              columns: ['Id', 'Name'],
              values: [
                {
                  values: [{stringValue: 'Id1'}, {stringValue: 'Name1'}],
                },
              ],
            },
          } as google.spanner.v1.Mutation,
        ];

        // fake transaction id
        const fakeTransactionId = 'fake-tx-id-12345';

        const database = {
          formattedName_: 'formatted-database-name',
          isMuxEnabledForRW_: true,
          parent: INSTANCE,
        };
        const SESSION = {
          parent: database,
          formattedName_: SESSION_NAME,
          request: REQUEST,
          requestStream: REQUEST_STREAM,
        };
        // multiplexed session
        const multiplexedSession = Object.assign({multiplexed: true}, SESSION);

        // transaction object
        const transaction = new Transaction(multiplexedSession);

        // ensure transaction is not single use transaction
        transaction._useInRunner = true;

        // ensure transaction ID is not set
        transaction.id = undefined;

        // set the _queuedMutations with the fakeMutations list
        transaction._queuedMutations = fakeMutations;

        // spy on _setMutationKey
        const setMutationKeySpy = sandbox.spy(transaction, '_setMutationKey');

        // stub the begin method
        const beginStub = sandbox.stub(transaction, 'begin').callsFake(() => {
          transaction.id = fakeTransactionId;
          return Promise.resolve();
        });

        // stub transaction request
        sandbox.stub(transaction, 'request');

        // make a call to commit
        transaction.commit();

        // ensure that _setMutationKey was got called once
        sinon.assert.calledOnce(setMutationKeySpy);

        // ensure that _setMutationKey got called with correct arguments
        sinon.assert.calledWith(setMutationKeySpy, fakeMutations);

        // ensure begin was called
        sinon.assert.calledOnce(beginStub);

        // ensure begin set the transaction id
        assert.strictEqual(transaction.id, fakeTransactionId);

        // ensure _mutationKey is set
        assert.strictEqual(transaction._mutationKey, fakeMutations[0]);
      });

      it('should call `end` once complete', () => {
        const endStub = sandbox.stub(transaction, 'end');
        const requestStub = sandbox.stub(transaction, 'request');

        transaction.commit(() => {});

        const requestCallback = requestStub.lastCall.args[1];
        requestCallback();

        assert.strictEqual(endStub.callCount, 1);
      });

      it('should set the `commitTimestamp` if in response', () => {
        const requestStub = sandbox.stub(transaction, 'request');

        const expectedTimestamp = new PreciseDate(0);
        const fakeTimestamp = {seconds: 0, nanos: 0};

        transaction.commit(() => {});

        const requestCallback = requestStub.lastCall.args[1];
        requestCallback(null, {commitTimestamp: fakeTimestamp});

        assert.deepStrictEqual(transaction.commitTimestamp, expectedTimestamp);
        assert.strictEqual(transaction.commitTimestampProto, fakeTimestamp);
      });

      it('should retry commit only once upon sending precommitToken to read-only participants', () => {
        const requestStub = sandbox.stub(transaction, 'request');

        const expectedTimestamp = new PreciseDate(0);
        const fakeTimestamp = {seconds: 0, nanos: 0};

        const fakeResponse = {commitTimestamp: fakeTimestamp};
        const fakePrecommitToken = {
          precommitToken: Buffer.from('precommit-token-commit'),
          seqNum: 1,
        };

        transaction._latestPreCommitToken = fakePrecommitToken;

        // retry response on commit retry
        const fakeCommitRetryResponse = {
          commitTimestamp: null,
          MultiplexedSessionRetry: 'precommitToken',
          precommitToken: {
            precommitToken: Buffer.from('precommit-token-commit-retry'),
            seqNum: 2,
          },
        };

        requestStub.onFirstCall().callsFake((_, callback) => {
          // assert that the transaction contains the precommit token
          assert.deepStrictEqual(
            transaction._latestPreCommitToken,
            fakePrecommitToken,
          );
          // retry commit response
          callback(null, fakeCommitRetryResponse);
        });

        requestStub.onSecondCall().callsFake((_, callback) => {
          // assert that before second commit retry the _latestPreCommitToken
          // containing the commit retry reponse in the transaction object
          assert.deepStrictEqual(
            transaction._latestPreCommitToken,
            fakeCommitRetryResponse.precommitToken,
          );
          callback(null, fakeResponse);
        });

        transaction.commit((err, resp) => {
          // assert there is no error
          assert.ifError(err);
          // make sure that retry happens only once
          assert.strictEqual(requestStub.callCount, 2);
          assert.deepStrictEqual(
            transaction.commitTimestamp,
            expectedTimestamp,
          );
          assert.strictEqual(transaction.commitTimestampProto, fakeTimestamp);
          // assert on the successfull commit response
          assert.deepStrictEqual(resp, fakeResponse);
        });
      });

      it('should return any errors and the response', () => {
        const requestStub = sandbox.stub(transaction, 'request');

        const fakeError = new Error('err');
        const fakeResponse = {};
        const callback = sandbox.stub().withArgs(fakeError, fakeResponse);

        transaction.commit(callback);

        const requestCallback = requestStub.lastCall.args[1];
        requestCallback(fakeError, fakeResponse);

        assert.strictEqual(callback.callCount, 1);
      });

      it('should not decorate non-gRPC error', () => {
        const fakeError = new Error('err');
        const decoratedError = Transaction.decorateCommitError(fakeError, []);
        assert.strictEqual(decoratedError, fakeError);
      });

      it('should not decorate generic gRPC error', () => {
        const tableNotFoundErr = Object.assign(
          new Error('Table TestTable not found'),
          {
            code: grpc.status.NOT_FOUND,
          },
        );
        const decoratedError = Transaction.decorateCommitError(
          tableNotFoundErr,
          [],
        );
        assert.strictEqual(decoratedError, tableNotFoundErr);
      });

      it('should not decorate FAILED_PRECONDITION error without specific JSON error', () => {
        const failedPreconditionErr = Object.assign(
          new Error('Invalid value for column TestColumn'),
          {
            code: grpc.status.FAILED_PRECONDITION,
          },
        );
        const decoratedError = Transaction.decorateCommitError(
          failedPreconditionErr,
          [],
        );
        assert.strictEqual(decoratedError, failedPreconditionErr);
      });

      it('should not decorate FAILED_PRECONDITION error with specific JSON error if mutations are empty', () => {
        const failedPreconditionErr = Object.assign(
          new Error(
            'Invalid value for column TestCol2 in table TestTable: Expected JSON.',
          ),
          {
            code: grpc.status.FAILED_PRECONDITION,
          },
        );
        const decoratedError = Transaction.decorateCommitError(
          failedPreconditionErr,
          [],
        );
        assert.strictEqual(decoratedError, failedPreconditionErr);
      });

      it('should not decorate FAILED_PRECONDITION error with specific JSON error if mutations do not contain a JSON array value', () => {
        transaction._mutate('insert', 'TestTable', {
          TestCol1: 1,
          TestCol2: 'value',
        });
        const mutations = transaction._queuedMutations;

        const failedPreconditionErr = Object.assign(
          new Error(
            'Invalid value for column TestCol2 in table TestTable: Expected JSON.',
          ),
          {
            code: grpc.status.FAILED_PRECONDITION,
          },
        );
        const decoratedError = Transaction.decorateCommitError(
          failedPreconditionErr,
          mutations,
        );
        assert.strictEqual(decoratedError, failedPreconditionErr);
      });

      it('should decorate FAILED_PRECONDITION error with specific JSON error if mutations contain a JSON array value', () => {
        transaction._mutate('insert', 'TestTable', {
          TestCol1: 1,
          TestCol2: [{key1: 'value'}],
        });
        const mutations = transaction._queuedMutations;

        const failedPreconditionErr = Object.assign(
          new Error(
            'Invalid value for column TestCol2 in table TestTable: Expected JSON.',
          ),
          {
            code: grpc.status.FAILED_PRECONDITION,
          },
        );
        const decoratedError = Transaction.decorateCommitError(
          failedPreconditionErr,
          mutations,
        );
        assert.notStrictEqual(decoratedError, failedPreconditionErr);
        assert.ok(
          decoratedError.message.includes(
            'The value is an array. Convert the value to a JSON string containing an array instead in order to insert it into a JSON column. Example: `[{"key": "value 1"}, {"key": "value 2"}]` instead of [{key: "value 1"}, {key: "value 2"}]',
          ),
        );
      });
    });

    describe('deleteRows', () => {
      it('should queue a "delete" mutation', () => {
        const fakeTable = 'my-table-123';
        const fakeKeys = ['a', 'b'];

        const expectedKeySet = {
          keys: fakeKeys.map(key => {
            return {
              values: [{stringValue: key}],
            };
          }),
        };

        const stub = sandbox.stub(transaction, 'request');

        transaction.deleteRows(fakeTable, fakeKeys);
        transaction.commit();

        const {reqOpts} = stub.lastCall.args[0];
        const {table, keySet} = reqOpts.mutations[0].delete;

        assert.strictEqual(table, fakeTable);
        assert.deepStrictEqual(keySet, expectedKeySet);
      });
    });

    describe('insert', () => {
      it('should queue an "insert" mutation', () => {
        const fakeTable = 'my-table-123';
        const fakeKeyVals = {
          name: 'Joe West',
          id: 'Id3b',
        };

        const expectedColumns = Object.keys(fakeKeyVals).sort();
        const expectedValues = [
          {
            values: expectedColumns.map(column => {
              return {stringValue: fakeKeyVals[column]};
            }),
          },
        ];

        const stub = sandbox.stub(transaction, 'request');

        transaction.insert(fakeTable, fakeKeyVals);
        transaction.commit();

        const {reqOpts} = stub.lastCall.args[0];
        const {table, columns, values} = reqOpts.mutations[0].insert;

        assert.strictEqual(table, fakeTable);
        assert.deepStrictEqual(columns, expectedColumns);
        assert.deepStrictEqual(values, expectedValues);
      });
    });

    describe('queueSend', () => {
      it('should queue a "send" mutation', () => {
        const fakeQueue = 'my-queue';
        const fakeKey = 'message-123';
        const fakePayload = {foo: 'bar'};
        const fakeDeliverTime = new Date('2023-01-01T00:00:00Z');

        const stub = sandbox.stub(transaction, 'request');

        transaction.queueSend(fakeQueue, fakeKey, {
          payload: fakePayload,
          deliverTime: fakeDeliverTime,
        });
        transaction.commit();

        const {reqOpts} = stub.lastCall.args[0];
        const {queue, key, payload, deliverTime} = reqOpts.mutations[0].send;

        assert.strictEqual(queue, fakeQueue);
        assert.deepStrictEqual(key, {
          values: [{stringValue: fakeKey}],
        });
        assert.deepStrictEqual(payload, {
          stringValue: '{"foo":"bar"}',
        });
        assert.deepStrictEqual(deliverTime, {
          seconds: 1672531200,
          nanos: 0,
        });
      });

      it('should queue a "send" mutation without optional parameters', () => {
        const fakeQueue = 'my-queue';
        const fakeKey = 'message-123';

        const stub = sandbox.stub(transaction, 'request');

        transaction.queueSend(fakeQueue, fakeKey);
        transaction.commit();

        const {reqOpts} = stub.lastCall.args[0];
        const {queue, key, payload, deliverTime} = reqOpts.mutations[0].send;

        assert.strictEqual(queue, fakeQueue);
        assert.deepStrictEqual(key, {
          values: [{stringValue: fakeKey}],
        });
        assert.strictEqual(payload, undefined);
        assert.strictEqual(deliverTime, undefined);
      });
    });

    describe('queueAck', () => {
      it('should queue an "ack" mutation', () => {
        const fakeQueue = 'my-queue';
        const fakeKey = 'message-123';

        const stub = sandbox.stub(transaction, 'request');

        transaction.queueAck(fakeQueue, fakeKey, {ignoreNotFound: true});
        transaction.commit();

        const {reqOpts} = stub.lastCall.args[0];
        const {queue, key, ignoreNotFound} = reqOpts.mutations[0].ack;

        assert.strictEqual(queue, fakeQueue);
        assert.deepStrictEqual(key, {
          values: [{stringValue: fakeKey}],
        });
        assert.strictEqual(ignoreNotFound, true);
      });

      it('should queue an "ack" mutation without optional parameters', () => {
        const fakeQueue = 'my-queue';
        const fakeKey = 'message-123';

        const stub = sandbox.stub(transaction, 'request');

        transaction.queueAck(fakeQueue, fakeKey);
        transaction.commit();

        const {reqOpts} = stub.lastCall.args[0];
        const {queue, key, ignoreNotFound} = reqOpts.mutations[0].ack;

        assert.strictEqual(queue, fakeQueue);
        assert.deepStrictEqual(key, {
          values: [{stringValue: fakeKey}],
        });
        assert.strictEqual(ignoreNotFound, undefined);
      });
    });

    describe('replace', () => {
      it('should queue a "replace" mutation', () => {
        const fakeTable = 'my-table-123';
        const fakeKeyVals = {
          name: 'Joe West',
          id: 'Id3b',
        };

        const expectedColumns = Object.keys(fakeKeyVals).sort();
        const expectedValues = [
          {
            values: expectedColumns.map(column => {
              return {stringValue: fakeKeyVals[column]};
            }),
          },
        ];

        const stub = sandbox.stub(transaction, 'request');

        transaction.replace(fakeTable, fakeKeyVals);
        transaction.commit();

        const {reqOpts} = stub.lastCall.args[0];
        const {table, columns, values} = reqOpts.mutations[0].replace;

        assert.strictEqual(table, fakeTable);
        assert.deepStrictEqual(columns, expectedColumns);
        assert.deepStrictEqual(values, expectedValues);
      });
    });

    describe('rollback', () => {
      const ID = 'transaction-id-123';

      beforeEach(() => {
        transaction.id = ID;
      });

      it('should not return an error if the `id` is not set', done => {
        delete transaction.id;
        transaction.rollback(err => {
          assert.deepStrictEqual(err, null);
          done();
        });
      });

      it('should make the correct request', () => {
        const stub = sandbox.stub(transaction, 'request');
        const expectedReqOpts = {
          session: SESSION_NAME,
          transactionId: ID,
        };

        transaction.rollback();

        const {client, method, reqOpts, headers} = stub.lastCall.args[0];

        assert.strictEqual(client, 'SpannerClient');
        assert.strictEqual(method, 'rollback');
        assert.deepStrictEqual(reqOpts, expectedReqOpts);
        assert.deepStrictEqual(
          headers,
          Object.assign(
            {[LEADER_AWARE_ROUTING_HEADER]: 'true'},
            transaction.commonHeaders_,
          ),
        );
        assert.notStrictEqual(headers, transaction.commonHeaders_);
      });

      it('should not include leader-aware routing header when routeToLeaderEnabled is false', () => {
        const txn = new Transaction(
          createSession({routeToLeaderEnabled: false}),
        );
        const stub = sandbox.stub(txn, 'request');
        txn.id = 'transaction-id-123';
        txn.rollback();

        const {headers} = stub.lastCall.args[0];
        assert.strictEqual(headers[LEADER_AWARE_ROUTING_HEADER], undefined);
      });

      it('should inject _unbindGaxOpts for rollback if _affinityKey is present', () => {
        const stub = sandbox.stub(transaction, 'request');
        (transaction as any)._affinityKey = 'mux-affinity-1';
        const unbindOpts = {otherArgs: {options: {unbind: true}}};
        (transaction as any)._unbindGaxOpts = unbindOpts;

        transaction.rollback();

        const {gaxOpts} = stub.lastCall.args[0];
        assert.deepStrictEqual(gaxOpts, unbindOpts);
      });

      it('should accept gaxOptions', done => {
        const gaxOptions = {};
        transaction.request = config => {
          assert.strictEqual(config.gaxOpts, gaxOptions);
          done();
        };
        transaction.rollback(gaxOptions, assert.ifError);
      });

      it('should call through to `end`', () => {
        const endStub = sandbox.stub(transaction, 'end');
        const requestStub = sandbox.stub(transaction, 'request');

        transaction.rollback(() => {});

        const requestCallback = requestStub.lastCall.args[1];
        requestCallback(null);

        assert.strictEqual(endStub.callCount, 1);
      });

      it('should return any request errors', () => {
        const fakeError = new Error('err');
        const callback = sandbox.stub().withArgs(fakeError);
        const requestStub = sandbox.stub(transaction, 'request');

        transaction.rollback(callback);

        const requestCallback = requestStub.lastCall.args[1];
        requestCallback(fakeError);

        assert.strictEqual(callback.callCount, 1);
      });
    });

    describe('update', () => {
      it('should queue an "update" mutation', () => {
        const fakeTable = 'my-table-123';
        const fakeKeyVals = {
          name: 'Joe West',
          id: 'Id3b',
        };

        const expectedColumns = Object.keys(fakeKeyVals).sort();
        const expectedValues = [
          {
            values: expectedColumns.map(column => {
              return {stringValue: fakeKeyVals[column]};
            }),
          },
        ];

        const stub = sandbox.stub(transaction, 'request');

        transaction.update(fakeTable, fakeKeyVals);
        transaction.commit();

        const {reqOpts} = stub.lastCall.args[0];
        const {table, columns, values} = reqOpts.mutations[0].update;

        assert.strictEqual(table, fakeTable);
        assert.deepStrictEqual(columns, expectedColumns);
        assert.deepStrictEqual(values, expectedValues);
      });
    });

    describe('upsert', () => {
      it('should queue an "insertOrUpdate" mutation', () => {
        const fakeTable = 'my-table-123';
        const fakeKeyVals = {
          name: 'Joe West',
          id: 'Id3b',
        };

        const expectedColumns = Object.keys(fakeKeyVals).sort();
        const expectedValues = [
          {
            values: expectedColumns.map(column => {
              return {stringValue: fakeKeyVals[column]};
            }),
          },
        ];

        const stub = sandbox.stub(transaction, 'request');

        transaction.upsert(fakeTable, fakeKeyVals);
        transaction.commit();

        const {reqOpts} = stub.lastCall.args[0];
        const {table, columns, values} = reqOpts.mutations[0].insertOrUpdate;

        assert.strictEqual(table, fakeTable);
        assert.deepStrictEqual(columns, expectedColumns);
        assert.deepStrictEqual(values, expectedValues);
      });
    });

    describe('mutations', () => {
      it('should accept an array of rows', () => {
        const stub = sandbox.stub(transaction, 'request');

        const fakeTable = 'my-table-123';
        const rows = [
          {name: 'dave', id: '1'},
          {name: 'stephen', id: '2'},
        ];

        const expectedColumns = Object.keys(rows[0]).sort();
        const expectedValues = rows.map(row => {
          return {
            values: expectedColumns.map(column => {
              return {stringValue: row[column]};
            }),
          };
        });

        transaction.insert(fakeTable, rows);
        transaction.commit();

        const {reqOpts} = stub.lastCall.args[0];
        const {columns, values} = reqOpts.mutations[0].insert;

        assert.deepStrictEqual(columns, expectedColumns);
        assert.deepStrictEqual(values, expectedValues);
      });

      it('should throw an error if missing columns', () => {
        const table = 'my-table-123';
        const rows = [{name: 'dave', id: '1'}, {name: 'stephen'}];

        const errorRegExp =
          /Row at index 1 does not contain the correct number of columns\.\n\nMissing columns: \["id"\]/;

        assert.throws(() => transaction.insert(table, rows), errorRegExp);
      });
    });

    describe('_setMutationKey', () => {
      let transaction;
      before(() => {
        transaction = new Transaction(SESSION);
      });

      it('should have _mutationKey set to null, if mutations list is empty', () => {
        // empty mutations list
        const mutations: google.spanner.v1.Mutation[] = [];
        // make a call to _setMutationKey
        transaction._setMutationKey(mutations);
        // ensure that the transaction's _mutationKey is null
        assert.strictEqual(transaction._mutationKey, null);
      });

      it('should select a high-priority mutation when both types are present', () => {
        // expected mutation objects
        const insertMutation = {
          insert: {
            table: 'my-table-123',
            columns: ['Id', 'Name'],
            values: [
              {
                values: [
                  {
                    stringValue: 'Id1',
                  },
                  {
                    stringValue: 'Name1',
                  },
                ],
              },
            ],
          },
        } as google.spanner.v1.Mutation;

        const updateMutation = {
          update: {
            table: 'my-table-123',
            columns: ['Id', 'Name'],
            values: [
              {
                values: [
                  {
                    stringValue: 'Id2',
                  },
                  {
                    stringValue: 'Name2',
                  },
                ],
              },
            ],
          },
        } as google.spanner.v1.Mutation;

        const deleteMutation = {
          delete: {
            table: 'my-table-123',
            keySet: {
              keys: [
                {
                  values: [
                    {
                      stringValue: 'Id1',
                    },
                  ],
                },
              ],
            },
          },
        } as google.spanner.v1.Mutation;

        const mutations = [insertMutation, updateMutation, deleteMutation];

        transaction._setMutationKey(mutations);

        // assert that _mutationKeys is not null
        assert.notEqual(transaction._mutationKey, null);

        // get the selected mutation key
        const selectedKey = Object.keys(transaction._mutationKey!)[0];

        // assert that chosen key is not insert
        assert.notStrictEqual(
          selectedKey,
          'insert',
          'The selected mutation should not be an insert',
        );

        // assert that chosen key is either insertOrUpdate or delete
        assert.ok(
          ['update', 'delete'].includes(selectedKey),
          'The selected mutation should be a high-priority type',
        );
      });

      it('should select a mutation with maximum number of rows when only insert keys are present', () => {
        // insert mutation objects
        const insertMutation1 = {
          insert: {
            table: 'my-table-123',
            columns: ['Id', 'Name'],
            values: [
              // Row 1
              {
                values: [{stringValue: 'Id1'}, {stringValue: 'Name1'}],
              },
              // Row 2
              {
                values: [{stringValue: 'Id2'}, {stringValue: 'Name2'}],
              },
              // Row 3
              {
                values: [{stringValue: 'Id3'}, {stringValue: 'Name3'}],
              },
            ],
          },
        } as google.spanner.v1.Mutation;

        const insertMutation2 = {
          insert: {
            table: 'my-table-123',
            columns: ['Id', 'Name'],
            values: [
              // Row 1
              {
                values: [{stringValue: 'Id1'}, {stringValue: 'Name1'}],
              },
              // Row 2
              {
                values: [{stringValue: 'Id2'}, {stringValue: 'Name2'}],
              },
              // Row 3
              {
                values: [{stringValue: 'Id3'}, {stringValue: 'Name3'}],
              },
              // Row 4
              {
                values: [{stringValue: 'Id4'}, {stringValue: 'Name4'}],
              },
            ],
          },
        } as google.spanner.v1.Mutation;

        const mutations = [insertMutation1, insertMutation2];

        transaction._setMutationKey(mutations);

        // assert that _mutationKeys is not null
        assert.notEqual(transaction._mutationKey, null);

        // get the selected mutation key
        const selectedKey = Object.keys(transaction._mutationKey!)[0];

        // assert that chosen key is insert
        assert.strictEqual(
          selectedKey,
          'insert',
          'The selected mutation should be an insert',
        );
        // assert that key with maximum of rows is selected
        assert.strictEqual(
          transaction._mutationKey,
          insertMutation2,
          'The mutation with the most rows should have been selected',
        );
      });
    });

    describe('getUniqueKeys', () => {
      it('should create a list of unique keys', () => {
        const rows = [
          {name: 'dave', id: '1'},
          {name: 'stephen', age: 102},
          {big: 'monies', no: 'whammies', id: '2'},
        ];

        const expectedKeys = ['age', 'big', 'id', 'name', 'no'];
        const keys = Transaction.getUniqueKeys(rows);

        assert.deepStrictEqual(keys, expectedKeys);
      });
    });

    describe('run', () => {
      beforeEach(() => {
        REQUEST_STREAM.reset();
        REQUEST_STREAM.resetHistory();
        PARTIAL_RESULT_STREAM.reset();
        PARTIAL_RESULT_STREAM.resetHistory();
      });

      it('should handle parallel queries on an un-begun read-write transaction', done => {
        const fakeRequestStream1 = through.obj();
        const fakeRequestStream2 = through.obj();
        let requestCount = 0;

        REQUEST_STREAM.callsFake(() => {
          requestCount++;
          if (requestCount === 1) {
            return fakeRequestStream1;
          }
          return fakeRequestStream2;
        });

        const fakeTransactionId = Buffer.from('tx-id-parallel');
        let query1Done = false;
        let query2Done = false;

        const checkBothDone = () => {
          if (query1Done && query2Done) {
            try {
              assert.strictEqual(transaction.id, fakeTransactionId);
              assert.strictEqual(PARTIAL_RESULT_STREAM.called, false);
              assert.strictEqual(requestCount, 2);
              const firstCallReqOpts = REQUEST_STREAM.firstCall.args[0].reqOpts;
              const secondCallReqOpts =
                REQUEST_STREAM.secondCall.args[0].reqOpts;
              assert.deepStrictEqual(firstCallReqOpts.transaction, {
                begin: {
                  readWrite: {
                    multiplexedSessionPreviousTransactionId: undefined,
                  },
                  isolationLevel: IsolationLevel.ISOLATION_LEVEL_UNSPECIFIED,
                },
              });
              assert.deepStrictEqual(secondCallReqOpts.transaction, {
                id: fakeTransactionId,
              });
              done();
            } catch (error) {
              done(error);
            }
          }
        };

        transaction.run({sql: 'SELECT 1'}, (error: any, rows: any) => {
          try {
            assert.ifError(error);
            assert.strictEqual(rows!.length, 1);
            assert.strictEqual((rows![0] as Row)[0].value, 'first');
            query1Done = true;
            checkBothDone();
          } catch (assertionError) {
            done(assertionError);
          }
        });

        transaction.run({sql: 'SELECT 2'}, (error: any, rows: any) => {
          try {
            assert.ifError(error);
            assert.strictEqual(rows!.length, 1);
            assert.strictEqual((rows![0] as Row)[0].value, 'second');
            query2Done = true;
            checkBothDone();
          } catch (assertionError) {
            done(assertionError);
          }
        });

        fakeRequestStream1.push({
          metadata: {
            transaction: {id: fakeTransactionId},
            rowType: {
              fields: [{name: 'col1', type: {code: 'STRING'}}],
            },
          },
          values: [convertToIValue('first')],
          last: true,
        });

        fakeRequestStream2.push({
          metadata: {
            rowType: {
              fields: [{name: 'col1', type: {code: 'STRING'}}],
            },
          },
          values: [convertToIValue('second')],
          last: true,
        });
      });

      it('should fall back to stream for queued parallel request returning multiple chunks', done => {
        const {
          partialResultStream: realPartialResultStream,
        } = require('../src/partial-result-stream');
        PARTIAL_RESULT_STREAM.callsFake((makeRequest: any, options: any) =>
          realPartialResultStream(makeRequest, options),
        );
        const fakeRequestStream1 = through.obj();
        const fakeRequestStream2 = through.obj();
        let requestCount = 0;

        REQUEST_STREAM.callsFake(() => {
          requestCount++;
          if (requestCount === 1) {
            return fakeRequestStream1;
          }
          return fakeRequestStream2;
        });

        const fakeTransactionId = Buffer.from('tx-id-queued-multi-chunk');
        let query1Done = false;
        let query2Done = false;

        const checkBothDone = () => {
          if (query1Done && query2Done) {
            try {
              assert.strictEqual(transaction.id, fakeTransactionId);
              assert.strictEqual(requestCount, 2);
              done();
            } catch (assertionError) {
              done(assertionError);
            }
          }
        };

        transaction.run({sql: 'SELECT 1'}, (error: any, rows: any) => {
          try {
            assert.ifError(error);
            assert.strictEqual(rows!.length, 1);
            assert.strictEqual((rows![0] as Row)[0].value, 'first');
            query1Done = true;
            checkBothDone();
          } catch (assertionError) {
            done(assertionError);
          }
        });

        transaction.run({sql: 'SELECT 2'}, (error: any, rows: any) => {
          try {
            assert.ifError(error);
            assert.strictEqual(rows!.length, 2);
            assert.strictEqual((rows![0] as Row)[0].value, 'chunk1-val');
            assert.strictEqual((rows![1] as Row)[0].value, 'chunk2-val');
            query2Done = true;
            checkBothDone();
          } catch (assertionError) {
            done(assertionError);
          }
        });

        // Query 1 completes via fast-path with inline transaction id
        fakeRequestStream1.push({
          metadata: {
            transaction: {id: fakeTransactionId},
            rowType: {
              fields: [{name: 'col1', type: {code: 'STRING'}}],
            },
          },
          values: [convertToIValue('first')],
          last: true,
        });

        // Query 2 is released from queue and returns multiple chunks, falling back to stream
        setImmediate(() => {
          fakeRequestStream2.push({
            metadata: {
              rowType: {
                fields: [{name: 'col2', type: {code: 'STRING'}}],
              },
            },
            values: [convertToIValue('chunk1-val')],
            last: false,
            resumeToken: 'resume-token-query2',
          });
          setImmediate(() => {
            fakeRequestStream2.push({
              values: [convertToIValue('chunk2-val')],
              last: true,
            });
            fakeRequestStream2.push(null);
          });
        });
      });

      it('should update inline transaction ID and release waiting queries even if row decoding throws', done => {
        const fakeRequestStream1 = through.obj();
        const fakeRequestStream2 = through.obj();
        let requestCount = 0;

        REQUEST_STREAM.callsFake(() => {
          requestCount++;
          if (requestCount === 1) {
            return fakeRequestStream1;
          }
          return fakeRequestStream2;
        });

        const fakeTransactionId = Buffer.from('tx-id-decode-error');
        let query1Done = false;
        let query2Done = false;

        const checkBothDone = () => {
          if (query1Done && query2Done) {
            try {
              assert.strictEqual(transaction.id, fakeTransactionId);
              assert.strictEqual(requestCount, 2);
              done();
            } catch (assertionError) {
              done(assertionError);
            }
          }
        };

        transaction.run(
          {sql: 'SELECT 1', json: true},
          (error: any, rows: any) => {
            try {
              assert(error);
              assert.strictEqual((error as any).code, grpc.status.UNKNOWN);
              assert.strictEqual(rows!.length, 0);
              query1Done = true;
              checkBothDone();
            } catch (assertionError) {
              done(assertionError);
            }
          },
        );

        transaction.run({sql: 'SELECT 2'}, (error: any, rows: any) => {
          try {
            assert.ifError(error);
            assert.strictEqual(rows!.length, 1);
            assert.strictEqual((rows![0] as Row)[0].value, 'second');
            query2Done = true;
            checkBothDone();
          } catch (assertionError) {
            done(assertionError);
          }
        });

        fakeRequestStream1.push({
          metadata: {
            transaction: {id: fakeTransactionId},
            rowType: {
              fields: [{name: 'col1', type: {code: 'INT64'}}],
            },
          },
          values: [{stringValue: '9223372036854775807', kind: 'stringValue'}],
          last: true,
        });

        fakeRequestStream2.push({
          metadata: {
            rowType: {
              fields: [{name: 'col1', type: {code: 'STRING'}}],
            },
          },
          values: [convertToIValue('second')],
          last: true,
        });
      });

      it('should fail waiting queries with an error if transaction ends before inline begin finishes', done => {
        const fakeRequestStream1 = through.obj();
        let requestCount = 0;

        REQUEST_STREAM.callsFake(() => {
          requestCount++;
          return fakeRequestStream1;
        });

        transaction.run({sql: 'SELECT 1'}, () => {});
        transaction.run({sql: 'SELECT 2'}, err => {
          try {
            assert(err);
            assert.strictEqual(err!.message, 'Transaction has ended.');
            assert.strictEqual(requestCount, 1);
            fakeRequestStream1.end();
            done();
          } catch (assertionError) {
            done(assertionError);
          }
        });

        assert.strictEqual(requestCount, 1);
        transaction.end();
      });

      it('should reject promise-based waiting query when transaction ends before inline begin finishes', async () => {
        const fakeRequestStream1 = through.obj();
        let requestCount = 0;

        REQUEST_STREAM.callsFake(() => {
          requestCount++;
          return fakeRequestStream1;
        });

        transaction.run({sql: 'SELECT 1'}, () => {});
        const waitingPromise = new Promise((resolve, reject) => {
          transaction.run({sql: 'SELECT 2'}, (err, rows) => {
            if (err) {
              reject(err);
            } else {
              resolve(rows);
            }
          });
        });

        transaction.end();

        await assert.rejects(waitingPromise, {
          message: 'Transaction has ended.',
        });
        assert.strictEqual(requestCount, 1);
        fakeRequestStream1.end();
      });
    });

    describe('runStream', () => {
      beforeEach(() => {
        PARTIAL_RESULT_STREAM.callsFake(makeRequest => {
          makeRequest();
          return new PartialResultStream();
        });
      });

      it('should send the correct options', done => {
        const QUERY: ExecuteSqlRequest = {
          sql: 'SELET * FROM `MyTable`',
        };

        transaction.requestStream = config => {
          assert.strictEqual(config.client, 'SpannerClient');
          assert.strictEqual(config.method, 'executeStreamingSql');
          assert.deepStrictEqual(
            config.headers,
            Object.assign(
              {
                [X_GOOG_SPANNER_REQUEST_ID_HEADER]: craftRequestId(1, 1, 1, 1),
                [LEADER_AWARE_ROUTING_HEADER]: true,
              },
              transaction.commonHeaders_,
            ),
          );
          done();
        };

        transaction.runStream(QUERY);
      });

      it('should not include leader-aware routing header when routeToLeaderEnabled is false', done => {
        const txn = new Transaction(
          createSession({routeToLeaderEnabled: false}),
        );
        const QUERY: ExecuteSqlRequest = {
          sql: 'SELET * FROM `MyTable`',
        };

        txn.requestStream = config => {
          assert.strictEqual(
            config.headers[LEADER_AWARE_ROUTING_HEADER],
            undefined,
          );
          done();
        };

        txn.runStream(QUERY);
      });

      it('should set transaction tag when not `singleUse`', done => {
        const QUERY: ExecuteSqlRequest = {
          sql: 'SELET * FROM `MyTable`',
        };

        const transactionTag = 'bar';
        transaction.requestOptions = {transactionTag};

        const id = 'transaction-id-123';
        transaction.id = id;

        transaction.requestStream = config => {
          assert.deepStrictEqual(config.reqOpts.requestOptions, {
            transactionTag,
          });
          done();
        };

        transaction.runStream(QUERY);
      });

      it('should return a precommitToken in response', done => {
        const QUERY: ExecuteSqlRequest = {
          sql: 'SELET * FROM `MyTable`',
        };
        const fakeRequestStream = through.obj();
        const fakePrecommitToken = {
          precommitToken: Buffer.from('precommit-token-runStream'),
          seqNum: 1,
        };

        PARTIAL_RESULT_STREAM.callsFake(realPartialResultStream);
        transaction.requestStream = () => fakeRequestStream;

        const stream = transaction.runStream(QUERY);

        stream.on('response', resp => {
          assert.deepStrictEqual(resp.precommitToken, fakePrecommitToken);
          assert.deepStrictEqual(
            transaction._latestPreCommitToken,
            fakePrecommitToken,
          );
          done();
        });
        stream.on('data', () => {});

        fakeRequestStream.push({
          precommitToken: fakePrecommitToken,
          resumeToken: Buffer.from('token-1'),
        });
      });
    });

    describe('createReadStream', () => {
      beforeEach(() => {
        PARTIAL_RESULT_STREAM.callsFake(makeRequest => {
          makeRequest();
          return new PartialResultStream();
        });
      });

      it('should send the correct options', () => {
        const TABLE = 'my-table-123';
        transaction.createReadStream(TABLE);

        const {client, method, headers} = REQUEST_STREAM.lastCall.args[0];

        assert.strictEqual(client, 'SpannerClient');
        assert.strictEqual(method, 'streamingRead');
        assert.deepStrictEqual(
          headers,
          Object.assign(
            {
              [X_GOOG_SPANNER_REQUEST_ID_HEADER]: craftRequestId(1, 1, 1, 1),
              [LEADER_AWARE_ROUTING_HEADER]: true,
            },
            transaction.commonHeaders_,
          ),
        );
      });

      it('should not include leader-aware routing header when routeToLeaderEnabled is false', () => {
        const txn = new Transaction(
          createSession({routeToLeaderEnabled: false}),
        );
        const TABLE = 'my-table-123';
        txn.createReadStream(TABLE);

        const {headers} = REQUEST_STREAM.lastCall.args[0];
        assert.strictEqual(headers[LEADER_AWARE_ROUTING_HEADER], undefined);
      });

      it('should set transaction tag if not `singleUse`', () => {
        const TABLE = 'my-table-123';
        const transactionTag = 'bar';
        transaction.id = 'transaction-id-123';
        transaction.requestOptions = {transactionTag};

        transaction.createReadStream(TABLE);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.deepStrictEqual(reqOpts.requestOptions, {
          transactionTag,
        });
      });

      it('should set transaction tag if `begin`', () => {
        const TABLE = 'my-table-123';
        const transactionTag = 'bar';
        transaction.requestOptions = {transactionTag};

        transaction.createReadStream(TABLE);

        const {reqOpts} = REQUEST_STREAM.lastCall.args[0];

        assert.deepStrictEqual(reqOpts.requestOptions, {
          transactionTag,
        });
      });

      it('should return a precommitToken in response', done => {
        const TABLE = 'my-table-123';
        const fakeRequestStream = through.obj();
        const fakePrecommitToken = {
          precommitToken: Buffer.from('precommit-token-createReadStream'),
          seqNum: 1,
        };

        PARTIAL_RESULT_STREAM.callsFake(realPartialResultStream);
        REQUEST_STREAM.returns(fakeRequestStream);

        const stream = transaction.createReadStream(TABLE);

        stream.on('response', resp => {
          assert.deepStrictEqual(resp.precommitToken, fakePrecommitToken);
          assert.deepStrictEqual(
            transaction._latestPreCommitToken,
            fakePrecommitToken,
          );
          done();
        });
        stream.on('data', () => {});

        fakeRequestStream.push({
          precommitToken: fakePrecommitToken,
          resumeToken: Buffer.from('token-1'),
        });
      });

      it('should override the precommitToken with the value that has higher seqNum received in response', done => {
        const TABLE = 'my-table-123';
        const fakeRequestStream = through.obj();
        const fakePrecommitToken1 = {
          precommitToken: Buffer.from('precommit-token1-createReadStream'),
          seqNum: 1,
        };

        const fakePrecommitToken2 = {
          precommitToken: Buffer.from('precommit-token2-createReadStream'),
          seqNum: 2,
        };

        const fakePrecommitToken3 = {
          precommitToken: Buffer.from('precommit-token3-createReadStream'),
          seqNum: 0,
        };

        PARTIAL_RESULT_STREAM.callsFake(realPartialResultStream);
        REQUEST_STREAM.returns(fakeRequestStream);

        const stream = transaction.createReadStream(TABLE);

        assert.strictEqual(transaction._latestPreCommitToken, null);

        let responseCount = 0;

        stream.on('response', resp => {
          responseCount++;
          if (responseCount === 1) {
            assert.deepStrictEqual(resp.precommitToken, fakePrecommitToken1);
            assert.deepStrictEqual(
              transaction._latestPreCommitToken,
              fakePrecommitToken1,
            );
          } else if (responseCount === 2) {
            assert.deepStrictEqual(resp.precommitToken, fakePrecommitToken2);
            assert.deepStrictEqual(
              transaction._latestPreCommitToken,
              fakePrecommitToken2,
            );
          } else if (responseCount === 3) {
            // fakePrecommitToken3 should get ignored
            assert.deepStrictEqual(resp.precommitToken, fakePrecommitToken3);
            assert.deepStrictEqual(
              transaction._latestPreCommitToken,
              fakePrecommitToken2,
            );
            done();
          }
        });
        stream.on('data', () => {});

        fakeRequestStream.push({
          precommitToken: fakePrecommitToken1,
          resumeToken: Buffer.from('token-1'),
        });

        fakeRequestStream.push({
          precommitToken: fakePrecommitToken2,
          resumeToken: Buffer.from('token-2'),
        });

        fakeRequestStream.push({
          precommitToken: fakePrecommitToken3,
          resumeToken: Buffer.from('token-3'),
        });
      });
    });
  });

  describe('PartitionedDml', () => {
    let pdml;

    beforeEach(() => {
      pdml = new PartitionedDml(SESSION);
    });

    describe('initialization', () => {
      it('should promisify all the things', () => {
        const stub = PROMISIFY_ALL.withArgs(PartitionedDml);

        assert.strictEqual(stub.callCount, 1);
      });

      it('should inherit from Dml', () => {
        assert(pdml instanceof Dml);
      });

      it('should precompute leader-aware routing header in commonHeaders_ when routeToLeaderEnabled is true', () => {
        const partitionedDml = new PartitionedDml(SESSION);
        assert.strictEqual(
          partitionedDml.commonHeaders_[LEADER_AWARE_ROUTING_HEADER],
          'true',
        );
      });

      it('should not mutate session.commonHeaders_ when routeToLeaderEnabled is true', () => {
        const session = createSession({routeToLeaderEnabled: true});
        const originalHeaders = {...session.commonHeaders_};
        const partitionedDml = new PartitionedDml(session);
        assert.strictEqual(
          partitionedDml.commonHeaders_[LEADER_AWARE_ROUTING_HEADER],
          'true',
        );
        assert.deepStrictEqual(session.commonHeaders_, originalHeaders);
        assert.strictEqual(
          session.commonHeaders_[LEADER_AWARE_ROUTING_HEADER],
          undefined,
        );
      });

      it('should not include leader-aware routing header in commonHeaders_ when routeToLeaderEnabled is false', () => {
        const partitionedDml = new PartitionedDml(
          createSession({routeToLeaderEnabled: false}),
        );
        assert.strictEqual(
          partitionedDml.commonHeaders_[LEADER_AWARE_ROUTING_HEADER],
          undefined,
        );
      });

      it('should not include leader-aware routing header when routeToLeaderEnabled is undefined', () => {
        const partitionedDml = new PartitionedDml(
          createSession({routeToLeaderEnabled: undefined}),
        );
        assert.strictEqual(
          partitionedDml.commonHeaders_[LEADER_AWARE_ROUTING_HEADER],
          undefined,
        );
      });

      it('should safely initialize when session lacks parent hierarchy', () => {
        const mockSession = {
          request: sandbox.stub(),
          requestStream: sandbox.stub(),
          parent: {formattedName_: 'database-name'},
          commonHeaders_: {},
        };
        const partitionedDml = new PartitionedDml(
          mockSession as unknown as Session,
        );
        assert.strictEqual(
          partitionedDml.commonHeaders_[LEADER_AWARE_ROUTING_HEADER],
          undefined,
        );
      });
    });

    describe('begin', () => {
      it('should send the correct options', () => {
        const stub = sandbox.stub(pdml, 'request');

        pdml.begin();

        const expectedOptions = {partitionedDml: {}};
        const {reqOpts, headers} = stub.lastCall.args[0];

        assert.deepStrictEqual(reqOpts.options, expectedOptions);
        assert.deepStrictEqual(
          headers,
          Object.assign(
            {[LEADER_AWARE_ROUTING_HEADER]: true},
            pdml.commonHeaders_,
          ),
        );
      });

      it('should not include leader-aware routing header when routeToLeaderEnabled is false', () => {
        const partitionedDml = new PartitionedDml(
          createSession({routeToLeaderEnabled: false}),
        );
        const stub = sandbox.stub(partitionedDml, 'request');
        partitionedDml.begin();

        const {headers} = stub.lastCall.args[0];
        assert.strictEqual(headers[LEADER_AWARE_ROUTING_HEADER], undefined);
      });
    });

    describe('runUpdate', () => {
      const SQL = 'SELECT * FROM `MyTable`';

      it('should call through to `super.runUpdate`', () => {
        const stub = sandbox.stub(Dml.prototype, 'runUpdate');

        pdml.runUpdate(SQL);

        const query = stub.lastCall.args[0];

        assert.strictEqual(query, SQL);
      });

      it('should end the transaction after a request', () => {
        const endStub = sandbox.stub(pdml, 'end');
        const superStub = sandbox.stub(Dml.prototype, 'runUpdate');

        pdml.runUpdate(SQL, () => {});

        const superCallback = superStub.lastCall.args[1];
        superCallback();

        assert.strictEqual(endStub.callCount, 1);
      });

      it('should return any errors and the row count', () => {
        const fakeErr = new Error('err');
        const fakeRowCount = 5;

        const superStub = sandbox.stub(Dml.prototype, 'runUpdate');
        const callback = sandbox.stub().withArgs(fakeErr, fakeRowCount);

        pdml.runUpdate(SQL, callback);

        const superCallback = superStub.lastCall.args[1];
        superCallback(fakeErr, fakeRowCount);

        assert.strictEqual(callback.callCount, 1);
      });
    });
  });
});
