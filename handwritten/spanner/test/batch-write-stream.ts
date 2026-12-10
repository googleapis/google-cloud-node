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
import {beforeEach, afterEach, describe, it} from 'mocha';
import * as sinon from 'sinon';
import * as through from 'through2';
import {Transform} from 'stream';
import {grpc} from 'google-gax';
import {protos} from '@google-cloud/spanner-api';
import {batchWriteStream} from '../src/batch-write-stream';
import {getNextRetryDelayMs, resolveRetryTimeoutMs} from '../src/common';
import {getRetryInfo, RETRY_INFO_BIN} from '../src/protos';
import {DeadlineError} from '../src/transaction-runner';

type IMutationGroup = protos.google.spanner.v1.BatchWriteRequest.IMutationGroup;
type IBatchWriteResponse = protos.google.spanner.v1.IBatchWriteResponse;

function makeServiceError(
  code: grpc.status,
  message: string,
  metadata?: grpc.Metadata,
): grpc.ServiceError {
  return Object.assign(new Error(message), {
    code,
    details: message,
    metadata: metadata ?? new grpc.Metadata(),
  });
}

describe('batchWriteStream', () => {
  const sandbox = sinon.createSandbox();

  const group0: IMutationGroup = {mutations: [{insert: {table: 'T0'}}]};
  const group1: IMutationGroup = {mutations: [{insert: {table: 'T1'}}]};
  const group2: IMutationGroup = {mutations: [{insert: {table: 'T2'}}]};
  const group3: IMutationGroup = {mutations: [{insert: {table: 'T3'}}]};
  const group4: IMutationGroup = {mutations: [{insert: {table: 'T4'}}]};

  const fastGaxOptions = {
    retry: {
      backoffSettings: {
        initialRetryDelayMillis: 1,
        retryDelayMultiplier: 1.3,
        maxRetryDelayMillis: 5,
        totalTimeoutMillis: 5000,
      },
    },
  };

  beforeEach(() => {});

  afterEach(() => {
    sandbox.restore();
  });

  it('should immediately end stream with OK and zero requests when mutationGroups is empty', done => {
    let makeRequestCalled = false;
    let finalStatus: grpc.status | undefined;

    const stream = batchWriteStream(
      [],
      () => {
        makeRequestCalled = true;
        return through.obj();
      },
      {
        gaxOptions: fastGaxOptions,
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );

    stream
      .on('data', () => {
        done(new Error('Should not emit data'));
      })
      .on('error', done)
      .on('end', () => {
        assert.strictEqual(makeRequestCalled, false);
        assert.strictEqual(finalStatus, grpc.status.OK);
        done();
      });
  });

  it('should stream all responses and complete with OK on a single attempt', done => {
    const attemptStream = through.obj();
    const receivedRequests: IMutationGroup[][] = [];
    let finalStatus: grpc.status | undefined;

    const stream = batchWriteStream(
      [group0, group1],
      groups => {
        receivedRequests.push(groups);
        return attemptStream;
      },
      {
        gaxOptions: fastGaxOptions,
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );

    const responses: IBatchWriteResponse[] = [];
    stream
      .on('data', (resp: IBatchWriteResponse) => responses.push(resp))
      .on('error', done)
      .on('end', () => {
        assert.strictEqual(receivedRequests.length, 1);
        assert.deepStrictEqual(receivedRequests[0], [group0, group1]);
        assert.strictEqual(responses.length, 2);
        assert.deepStrictEqual(responses[0].indexes, [0]);
        assert.deepStrictEqual(responses[1].indexes, [1]);
        assert.strictEqual(finalStatus, grpc.status.OK);
        done();
      });

    attemptStream.write({indexes: [0], status: {code: grpc.status.OK}});
    attemptStream.write({indexes: [1], status: {code: grpc.status.OK}});
    attemptStream.end();
  });

  it('should retry only unacknowledged mutation groups on UNAVAILABLE and translate indexes across multiple retries', done => {
    const attemptStreams: Transform[] = [
      through.obj(),
      through.obj(),
      through.obj(),
    ];
    const receivedRequests: IMutationGroup[][] = [];
    let attemptIndex = 0;
    let finalStatus: grpc.status | undefined;

    const stream = batchWriteStream(
      [group0, group1, group2, group3, group4],
      groups => {
        receivedRequests.push(groups);
        const current = attemptStreams[attemptIndex++];
        setImmediate(() => {
          if (attemptIndex === 1) {
            // Attempt 1 acknowledges original indexes 0 and 3, then fails with UNAVAILABLE
            current.write({indexes: [0, 3], status: {code: grpc.status.OK}});
            current.emit(
              'error',
              makeServiceError(grpc.status.UNAVAILABLE, 'Temporary disconnect'),
            );
          } else if (attemptIndex === 2) {
            // Attempt 2 receives [group1, group2, group4] (retry indexes 0, 1, 2 -> original 1, 2, 4)
            // Acknowledges retry index 1 (original index 2), then fails with UNAVAILABLE
            current.write({indexes: [1], status: {code: grpc.status.OK}});
            current.emit(
              'error',
              makeServiceError(grpc.status.UNAVAILABLE, 'Temporary disconnect'),
            );
          } else if (attemptIndex === 3) {
            // Attempt 3 receives [group1, group4] (retry indexes 0, 1 -> original 1, 4)
            // Acknowledges retry indexes 0 and 1
            current.write({indexes: [0, 1], status: {code: grpc.status.OK}});
            current.end();
          }
        });
        return current;
      },
      {
        gaxOptions: fastGaxOptions,
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );

    const responses: IBatchWriteResponse[] = [];
    stream
      .on('data', (resp: IBatchWriteResponse) => responses.push(resp))
      .on('error', done)
      .on('end', () => {
        assert.strictEqual(receivedRequests.length, 3);
        assert.deepStrictEqual(receivedRequests[0], [
          group0,
          group1,
          group2,
          group3,
          group4,
        ]);
        assert.deepStrictEqual(receivedRequests[1], [group1, group2, group4]);
        assert.deepStrictEqual(receivedRequests[2], [group1, group4]);

        assert.strictEqual(responses.length, 3);
        assert.deepStrictEqual(responses[0].indexes, [0, 3]);
        assert.deepStrictEqual(responses[1].indexes, [2]);
        assert.deepStrictEqual(responses[2].indexes, [1, 4]);
        assert.strictEqual(finalStatus, grpc.status.OK);
        done();
      });
  });

  it('should not re-send mutation groups that received a non-OK per-group status in BatchWriteResponse', done => {
    const attemptStreams: Transform[] = [through.obj(), through.obj()];
    const receivedRequests: IMutationGroup[][] = [];
    let attemptIndex = 0;

    const stream = batchWriteStream(
      [group0, group1, group2],
      groups => {
        receivedRequests.push(groups);
        const current = attemptStreams[attemptIndex++];
        setImmediate(() => {
          if (attemptIndex === 1) {
            // Group 0 fails with per-group ALREADY_EXISTS, Group 1 succeeds with OK
            current.write({
              indexes: [0],
              status: {
                code: grpc.status.ALREADY_EXISTS,
                message: 'Row already exists',
              },
            });
            current.write({
              indexes: [1],
              status: {code: grpc.status.OK},
            });
            // Stream then breaks with UNAVAILABLE before Group 2 is acknowledged
            current.emit(
              'error',
              makeServiceError(grpc.status.UNAVAILABLE, 'Stream broken'),
            );
          } else {
            // Only Group 2 should be sent in Attempt 2
            current.write({
              indexes: [0],
              status: {code: grpc.status.OK},
            });
            current.end();
          }
        });
        return current;
      },
      {gaxOptions: fastGaxOptions},
    );

    const responses: IBatchWriteResponse[] = [];
    stream
      .on('data', (resp: IBatchWriteResponse) => responses.push(resp))
      .on('error', done)
      .on('end', () => {
        assert.strictEqual(receivedRequests.length, 2);
        assert.deepStrictEqual(receivedRequests[0], [group0, group1, group2]);
        assert.deepStrictEqual(receivedRequests[1], [group2]);
        assert.strictEqual(responses.length, 3);
        assert.deepStrictEqual(responses[0].indexes, [0]);
        assert.strictEqual(
          responses[0].status?.code,
          grpc.status.ALREADY_EXISTS,
        );
        assert.deepStrictEqual(responses[1].indexes, [1]);
        assert.deepStrictEqual(responses[2].indexes, [2]);
        done();
      });
  });

  it('should retry on retryable INTERNAL errors (e.g. RST_STREAM or EOS on DATA frame)', done => {
    const attemptStreams: Transform[] = [through.obj(), through.obj()];
    const receivedRequests: IMutationGroup[][] = [];
    let attemptIndex = 0;

    const stream = batchWriteStream(
      [group0, group1],
      groups => {
        receivedRequests.push(groups);
        const current = attemptStreams[attemptIndex++];
        setImmediate(() => {
          if (attemptIndex === 1) {
            current.write({indexes: [0], status: {code: grpc.status.OK}});
            current.emit(
              'error',
              makeServiceError(
                grpc.status.INTERNAL,
                'Received unexpected EOS on DATA frame from server',
              ),
            );
          } else {
            current.write({indexes: [0], status: {code: grpc.status.OK}});
            current.end();
          }
        });
        return current;
      },
      {gaxOptions: fastGaxOptions},
    );

    const responses: IBatchWriteResponse[] = [];
    stream
      .on('data', (resp: IBatchWriteResponse) => responses.push(resp))
      .on('error', done)
      .on('end', () => {
        assert.strictEqual(receivedRequests.length, 2);
        assert.deepStrictEqual(receivedRequests[1], [group1]);
        assert.strictEqual(responses.length, 2);
        assert.deepStrictEqual(responses[0].indexes, [0]);
        assert.deepStrictEqual(responses[1].indexes, [1]);
        done();
      });
  });

  it('should treat premature stream end (with unacknowledged mutation groups) as retryable UNAVAILABLE', done => {
    const attemptStreams: Transform[] = [through.obj(), through.obj()];
    const receivedRequests: IMutationGroup[][] = [];
    let attemptIndex = 0;

    const stream = batchWriteStream(
      [group0, group1],
      groups => {
        receivedRequests.push(groups);
        const current = attemptStreams[attemptIndex++];
        setImmediate(() => {
          if (attemptIndex === 1) {
            // Only acknowledges group0, then closes stream prematurely without error
            current.write({indexes: [0], status: {code: grpc.status.OK}});
            current.end();
          } else {
            current.write({indexes: [0], status: {code: grpc.status.OK}});
            current.end();
          }
        });
        return current;
      },
      {gaxOptions: fastGaxOptions},
    );

    const responses: IBatchWriteResponse[] = [];
    stream
      .on('data', (resp: IBatchWriteResponse) => responses.push(resp))
      .on('error', done)
      .on('end', () => {
        assert.strictEqual(receivedRequests.length, 2);
        assert.deepStrictEqual(receivedRequests[1], [group1]);
        assert.strictEqual(responses.length, 2);
        assert.deepStrictEqual(responses[0].indexes, [0]);
        assert.deepStrictEqual(responses[1].indexes, [1]);
        done();
      });
  });

  it('should detach error listener on premature stream end so late errors do not trigger duplicate retries', done => {
    const attemptStreams: Transform[] = [through.obj(), through.obj()];
    const receivedRequests: IMutationGroup[][] = [];
    let attemptIndex = 0;
    let finalStatus: grpc.status | undefined;

    const stream = batchWriteStream(
      [group0, group1],
      groups => {
        receivedRequests.push(groups);
        const current = attemptStreams[attemptIndex++];
        setImmediate(() => {
          if (attemptIndex === 1) {
            // Acknowledge group0, end prematurely, then emit late errors on the closed stream
            current.write({indexes: [0], status: {code: grpc.status.OK}});
            current.end();
            setImmediate(() => {
              current.emit(
                'error',
                makeServiceError(grpc.status.UNAVAILABLE, 'Late disconnect'),
              );
              current.emit(
                'error',
                makeServiceError(grpc.status.CANCELLED, 'Trailing cancel'),
              );
            });
          } else {
            current.write({indexes: [0], status: {code: grpc.status.OK}});
            current.end();
          }
        });
        return current;
      },
      {
        gaxOptions: fastGaxOptions,
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );

    const responses: IBatchWriteResponse[] = [];
    stream
      .on('data', (resp: IBatchWriteResponse) => responses.push(resp))
      .on('error', done)
      .on('end', () => {
        assert.strictEqual(receivedRequests.length, 2);
        assert.deepStrictEqual(receivedRequests[1], [group1]);
        assert.strictEqual(responses.length, 2);
        assert.deepStrictEqual(responses[0].indexes, [0]);
        assert.deepStrictEqual(responses[1].indexes, [1]);
        assert.strictEqual(finalStatus, grpc.status.OK);
        done();
      });
  });

  it('should finalize with OK and end stream when trailing gRPC error occurs after all mutation groups are acknowledged', done => {
    const attemptStream = through.obj();
    let requestCount = 0;
    let finalStatus: grpc.status | undefined;

    const stream = batchWriteStream(
      [group0, group1],
      () => {
        requestCount++;
        setImmediate(() => {
          attemptStream.write({indexes: [0], status: {code: grpc.status.OK}});
          attemptStream.write({indexes: [1], status: {code: grpc.status.OK}});
          attemptStream.emit(
            'error',
            makeServiceError(
              grpc.status.UNAVAILABLE,
              'Connection reset by peer',
            ),
          );
        });
        return attemptStream;
      },
      {
        gaxOptions: fastGaxOptions,
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );

    const responses: IBatchWriteResponse[] = [];
    stream
      .on('data', (resp: IBatchWriteResponse) => responses.push(resp))
      .on('error', done)
      .on('end', () => {
        assert.strictEqual(requestCount, 1);
        assert.strictEqual(responses.length, 2);
        assert.deepStrictEqual(responses[0].indexes, [0]);
        assert.deepStrictEqual(responses[1].indexes, [1]);
        assert.strictEqual(finalStatus, grpc.status.OK);
        done();
      });
  });

  it('should fail with INTERNAL error and not retry when server returns an out-of-bounds index', done => {
    const attemptStream = through.obj();
    let requestCount = 0;
    let finalStatus: grpc.status | undefined;

    const stream = batchWriteStream(
      [group0, group1],
      () => {
        requestCount++;
        return attemptStream;
      },
      {
        gaxOptions: fastGaxOptions,
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );

    stream.on('error', (err: grpc.ServiceError) => {
      assert.strictEqual(requestCount, 1);
      assert.strictEqual(err.code, grpc.status.INTERNAL);
      assert.match(err.message, /out of bounds/);
      assert.strictEqual(finalStatus, grpc.status.INTERNAL);
      done();
    });

    attemptStream.write({indexes: [2], status: {code: grpc.status.OK}});
  });

  it('should fail with INTERNAL error and not retry when server returns an out-of-bounds index on a resumed stream', done => {
    const attemptStreams: Transform[] = [through.obj(), through.obj()];
    const receivedRequests: IMutationGroup[][] = [];
    let attemptIndex = 0;
    let finalStatus: grpc.status | undefined;

    const stream = batchWriteStream(
      [group0, group1, group2],
      groups => {
        receivedRequests.push(groups);
        const current = attemptStreams[attemptIndex++];
        setImmediate(() => {
          if (attemptIndex === 1) {
            // Acknowledge group0, then fail with UNAVAILABLE
            current.write({indexes: [0], status: {code: grpc.status.OK}});
            current.emit(
              'error',
              makeServiceError(grpc.status.UNAVAILABLE, 'Temporary disconnect'),
            );
          } else {
            // Resumed stream only sent 2 groups ([group1, group2]), so index 2 is out of bounds
            current.write({indexes: [2], status: {code: grpc.status.OK}});
          }
        });
        return current;
      },
      {
        gaxOptions: fastGaxOptions,
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );

    const responses: IBatchWriteResponse[] = [];
    stream
      .on('data', (resp: IBatchWriteResponse) => responses.push(resp))
      .on('error', (err: grpc.ServiceError) => {
        assert.strictEqual(receivedRequests.length, 2);
        assert.deepStrictEqual(receivedRequests[0], [group0, group1, group2]);
        assert.deepStrictEqual(receivedRequests[1], [group1, group2]);
        assert.strictEqual(responses.length, 1);
        assert.deepStrictEqual(responses[0].indexes, [0]);
        assert.strictEqual(err.code, grpc.status.INTERNAL);
        assert.match(err.message, /out of bounds/);
        assert.strictEqual(finalStatus, grpc.status.INTERNAL);
        done();
      });
  });

  for (const invalidIndex of [-1, 1.5, null as unknown as number]) {
    it(`should fail with INTERNAL error and not retry on invalid index (${String(invalidIndex)})`, done => {
      const attemptStream = through.obj();
      let requestCount = 0;
      let finalStatus: grpc.status | undefined;

      const stream = batchWriteStream(
        [group0, group1],
        () => {
          requestCount++;
          return attemptStream;
        },
        {
          gaxOptions: fastGaxOptions,
          onTerminate: status => {
            finalStatus = status;
          },
        },
      );

      stream.on('error', (err: grpc.ServiceError) => {
        assert.strictEqual(requestCount, 1);
        assert.strictEqual(err.code, grpc.status.INTERNAL);
        assert.match(err.message, /out of bounds/);
        assert.strictEqual(finalStatus, grpc.status.INTERNAL);
        done();
      });

      attemptStream.write({
        indexes: [invalidIndex],
        status: {code: grpc.status.OK},
      });
    });
  }

  it('should translate duplicate indexes in-place and decrement remaining only once per unique group', done => {
    const attemptStreams: Transform[] = [
      through.obj(),
      through.obj(),
      through.obj(),
    ];
    const receivedRequests: IMutationGroup[][] = [];
    let attemptIndex = 0;
    let finalStatus: grpc.status | undefined;

    const stream = batchWriteStream(
      [group0, group1, group2],
      groups => {
        receivedRequests.push(groups);
        const current = attemptStreams[attemptIndex++];
        setImmediate(() => {
          if (attemptIndex === 1) {
            // Acknowledge group0, then fail with UNAVAILABLE
            current.write({indexes: [0], status: {code: grpc.status.OK}});
            current.emit(
              'error',
              makeServiceError(grpc.status.UNAVAILABLE, 'Temporary disconnect'),
            );
          } else if (attemptIndex === 2) {
            // Resumed stream has [group1, group2] (2 groups).
            // Server sends duplicate index [0, 0] for group1 and ends prematurely.
            // Must NOT decrement remaining to 0 (group2 is still unacknowledged).
            current.write({indexes: [0, 0], status: {code: grpc.status.OK}});
            current.end();
          } else {
            // Attempt 3 must resume with only [group2]
            current.write({indexes: [0], status: {code: grpc.status.OK}});
            current.end();
          }
        });
        return current;
      },
      {
        gaxOptions: fastGaxOptions,
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );

    const responses: IBatchWriteResponse[] = [];
    stream
      .on('data', (resp: IBatchWriteResponse) => responses.push(resp))
      .on('error', done)
      .on('end', () => {
        assert.strictEqual(receivedRequests.length, 3);
        assert.deepStrictEqual(receivedRequests[0], [group0, group1, group2]);
        assert.deepStrictEqual(receivedRequests[1], [group1, group2]);
        assert.deepStrictEqual(receivedRequests[2], [group2]);
        assert.strictEqual(responses.length, 3);
        assert.deepStrictEqual(responses[0].indexes, [0]);
        assert.deepStrictEqual(responses[1].indexes, [1, 1]);
        assert.deepStrictEqual(responses[2].indexes, [2]);
        assert.strictEqual(finalStatus, grpc.status.OK);
        done();
      });
  });

  it('should fail immediately without retrying on non-retryable RPC errors', done => {
    const attemptStream = through.obj();
    let requestCount = 0;
    let finalStatus: grpc.status | undefined;

    const stream = batchWriteStream(
      [group0, group1],
      () => {
        requestCount++;
        return attemptStream;
      },
      {
        gaxOptions: fastGaxOptions,
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );

    const permDeniedErr = makeServiceError(
      grpc.status.PERMISSION_DENIED,
      'Caller lacks permission',
    );

    stream.on('error', (err: grpc.ServiceError) => {
      assert.strictEqual(requestCount, 1);
      assert.strictEqual(err, permDeniedErr);
      assert.strictEqual(finalStatus, grpc.status.PERMISSION_DENIED);
      done();
    });

    attemptStream.emit('error', permDeniedErr);
  });

  it('should emit non-retryable error and stop retrying after partial retry progress', done => {
    const attemptStreams: Transform[] = [through.obj(), through.obj()];
    const receivedRequests: IMutationGroup[][] = [];
    let attemptIndex = 0;
    let finalStatus: grpc.status | undefined;

    const permDeniedErr = makeServiceError(
      grpc.status.PERMISSION_DENIED,
      'Caller lacks permission on table T1',
    );

    const stream = batchWriteStream(
      [group0, group1],
      groups => {
        receivedRequests.push(groups);
        const current = attemptStreams[attemptIndex++];
        setImmediate(() => {
          if (attemptIndex === 1) {
            // Attempt 1 acknowledges group0, then fails with UNAVAILABLE
            current.write({indexes: [0], status: {code: grpc.status.OK}});
            current.emit(
              'error',
              makeServiceError(grpc.status.UNAVAILABLE, 'Temporary disconnect'),
            );
          } else {
            // Attempt 2 receives only [group1] and fails with non-retryable PERMISSION_DENIED
            current.emit('error', permDeniedErr);
          }
        });
        return current;
      },
      {
        gaxOptions: fastGaxOptions,
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );

    const responses: IBatchWriteResponse[] = [];
    stream
      .on('data', (resp: IBatchWriteResponse) => responses.push(resp))
      .on('error', (err: grpc.ServiceError) => {
        assert.strictEqual(receivedRequests.length, 2);
        assert.deepStrictEqual(receivedRequests[0], [group0, group1]);
        assert.deepStrictEqual(receivedRequests[1], [group1]);
        assert.strictEqual(responses.length, 1);
        assert.deepStrictEqual(responses[0].indexes, [0]);
        assert.strictEqual(err, permDeniedErr);
        assert.strictEqual(finalStatus, grpc.status.PERMISSION_DENIED);
        done();
      });
  });

  it('should not retry retryable INTERNAL errors when retryCodes is explicitly empty', done => {
    const attemptStream = through.obj();
    let requestCount = 0;

    const stream = batchWriteStream(
      [group0],
      () => {
        requestCount++;
        return attemptStream;
      },
      {
        gaxOptions: {
          retry: {
            retryCodes: [],
            backoffSettings: {
              initialRetryDelayMillis: 1,
              retryDelayMultiplier: 1.3,
              maxRetryDelayMillis: 5,
              totalTimeoutMillis: 5000,
            },
          },
        },
      },
    );

    const eosErr = makeServiceError(
      grpc.status.INTERNAL,
      'Received unexpected EOS on DATA frame from server',
    );

    stream.on('error', (err: grpc.ServiceError) => {
      assert.strictEqual(requestCount, 1);
      assert.strictEqual(err, eosErr);
      done();
    });

    attemptStream.emit('error', eosErr);
  });

  it('should disable retries on UNAVAILABLE when gaxOptions.retry is null', done => {
    const attemptStream = through.obj();
    let requestCount = 0;
    let finalStatus: grpc.status | undefined;

    const stream = batchWriteStream(
      [group0, group1],
      () => {
        requestCount++;
        return attemptStream;
      },
      {
        gaxOptions: {retry: null},
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );

    const unavailableErr = makeServiceError(
      grpc.status.UNAVAILABLE,
      'Service currently unavailable',
    );

    stream.on('error', (err: grpc.ServiceError) => {
      assert.strictEqual(requestCount, 1);
      assert.strictEqual(err, unavailableErr);
      assert.strictEqual(finalStatus, grpc.status.UNAVAILABLE);
      done();
    });

    attemptStream.emit('error', unavailableErr);
  });

  it('should disable retries on premature stream end when gaxOptions.retry is null', done => {
    const attemptStream = through.obj();
    let requestCount = 0;
    let finalStatus: grpc.status | undefined;

    const stream = batchWriteStream(
      [group0, group1],
      () => {
        requestCount++;
        return attemptStream;
      },
      {
        gaxOptions: {retry: null},
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );

    const responses: IBatchWriteResponse[] = [];
    stream
      .on('data', (resp: IBatchWriteResponse) => responses.push(resp))
      .on('error', (err: grpc.ServiceError) => {
        assert.strictEqual(requestCount, 1);
        assert.strictEqual(responses.length, 1);
        assert.deepStrictEqual(responses[0].indexes, [0]);
        assert.strictEqual(err.code, grpc.status.UNAVAILABLE);
        assert.match(err.message, /ended prematurely/);
        assert.strictEqual(finalStatus, grpc.status.UNAVAILABLE);
        done();
      });

    attemptStream.write({indexes: [0], status: {code: grpc.status.OK}});
    attemptStream.end();
  });

  it('should cancel pending retry timer and active stream when caller destroys stream early', () => {
    const clock = sandbox.useFakeTimers();
    const attemptStream = through.obj();
    let requestCount = 0;
    let finalStatus: grpc.status | undefined;

    const stream = batchWriteStream(
      [group0, group1],
      () => {
        requestCount++;
        return attemptStream;
      },
      {
        gaxOptions: {
          retry: {
            backoffSettings: {
              initialRetryDelayMillis: 50,
              retryDelayMultiplier: 1.3,
              maxRetryDelayMillis: 100,
              totalTimeoutMillis: 5000,
            },
          },
        },
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );

    attemptStream.write({indexes: [0], status: {code: grpc.status.OK}});
    // Trigger retry backoff timer
    attemptStream.emit(
      'error',
      makeServiceError(grpc.status.UNAVAILABLE, 'Unavailable'),
    );

    // Caller destroys stream while retry timer is waiting
    stream.destroy();

    clock.tick(200);
    assert.strictEqual(requestCount, 1);
    assert.strictEqual(finalStatus, grpc.status.CANCELLED);
  });

  it('should emit DeadlineError and finalize with DEADLINE_EXCEEDED when retry delay exceeds total timeout', done => {
    const attemptStream = through.obj();
    let requestCount = 0;
    let finalStatus: grpc.status | undefined;

    const stream = batchWriteStream(
      [group0],
      () => {
        requestCount++;
        setImmediate(() => {
          attemptStream.emit(
            'error',
            makeServiceError(grpc.status.UNAVAILABLE, 'Temporary disconnect'),
          );
        });
        return attemptStream;
      },
      {
        gaxOptions: {
          retry: {
            backoffSettings: {
              initialRetryDelayMillis: 1000,
              retryDelayMultiplier: 1.3,
              maxRetryDelayMillis: 2000,
              totalTimeoutMillis: 50,
            },
          },
        },
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );

    stream.on('error', (err: grpc.ServiceError) => {
      assert.strictEqual(requestCount, 1);
      assert.ok(err instanceof DeadlineError);
      assert.strictEqual(err.code, grpc.status.DEADLINE_EXCEEDED);
      assert.strictEqual(finalStatus, grpc.status.DEADLINE_EXCEEDED);
      assert.strictEqual((err as DeadlineError).errors.length, 1);
      assert.strictEqual(
        (err as DeadlineError).errors[0].code,
        grpc.status.UNAVAILABLE,
      );
      done();
    });
  });

  it('should emit DeadlineError and finalize with DEADLINE_EXCEEDED when total timeout has already elapsed prior to failure', done => {
    const attemptStream = through.obj();
    let requestCount = 0;
    let finalStatus: grpc.status | undefined;

    let currentTime = 1000;
    sandbox.stub(Date, 'now').callsFake(() => currentTime);

    const stream = batchWriteStream(
      [group0],
      () => {
        requestCount++;
        setImmediate(() => {
          // Advance time past the 500ms timeout
          currentTime += 600;
          attemptStream.emit(
            'error',
            makeServiceError(grpc.status.UNAVAILABLE, 'Temporary disconnect'),
          );
        });
        return attemptStream;
      },
      {
        gaxOptions: {
          timeout: 500,
          retry: {
            backoffSettings: {
              initialRetryDelayMillis: 10,
              retryDelayMultiplier: 1.3,
              maxRetryDelayMillis: 50,
              totalTimeoutMillis: 500,
            },
          },
        },
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );

    stream.on('error', (err: grpc.ServiceError) => {
      assert.strictEqual(requestCount, 1);
      assert.ok(err instanceof DeadlineError);
      assert.strictEqual(err.code, grpc.status.DEADLINE_EXCEEDED);
      assert.strictEqual(finalStatus, grpc.status.DEADLINE_EXCEEDED);
      assert.strictEqual((err as DeadlineError).errors.length, 1);
      assert.strictEqual(
        (err as DeadlineError).errors[0].code,
        grpc.status.UNAVAILABLE,
      );
      done();
    });
  });

  it('should cease retrying and emit final error when maxRetries is exhausted', done => {
    const attemptStreams: Transform[] = [
      through.obj(),
      through.obj(),
      through.obj(),
    ];
    let requestCount = 0;
    let finalStatus: grpc.status | undefined;

    const unavailableErr = makeServiceError(
      grpc.status.UNAVAILABLE,
      'Service currently unavailable',
    );

    const stream = batchWriteStream(
      [group0],
      () => {
        const current = attemptStreams[requestCount++];
        setImmediate(() => {
          current.emit('error', unavailableErr);
        });
        return current;
      },
      {
        gaxOptions: {
          retry: {
            backoffSettings: {
              initialRetryDelayMillis: 1,
              retryDelayMultiplier: 1.3,
              maxRetryDelayMillis: 5,
              totalTimeoutMillis: 5000,
              maxRetries: 2,
            },
          },
        },
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );

    stream.on('error', (err: grpc.ServiceError) => {
      // 1 initial attempt + 2 retries = 3 attempts total
      assert.strictEqual(requestCount, 3);
      assert.strictEqual(err, unavailableErr);
      assert.strictEqual(err.code, grpc.status.UNAVAILABLE);
      assert.strictEqual(finalStatus, grpc.status.UNAVAILABLE);
      done();
    });
  });

  it('should respect top-level gaxOptions.maxRetries (taking precedence over backoffSettings.maxRetries)', done => {
    const attemptStreams: Transform[] = [through.obj(), through.obj()];
    let requestCount = 0;
    let finalStatus: grpc.status | undefined;

    const unavailableErr = makeServiceError(
      grpc.status.UNAVAILABLE,
      'Service currently unavailable',
    );

    const stream = batchWriteStream(
      [group0],
      () => {
        const current = attemptStreams[requestCount++];
        setImmediate(() => {
          current.emit('error', unavailableErr);
        });
        return current;
      },
      {
        gaxOptions: {
          maxRetries: 1,
          retry: {
            backoffSettings: {
              initialRetryDelayMillis: 1,
              retryDelayMultiplier: 1.3,
              maxRetryDelayMillis: 5,
              totalTimeoutMillis: 5000,
              maxRetries: 5,
            },
          },
        },
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );

    stream.on('error', (err: grpc.ServiceError) => {
      // 1 initial attempt + 1 retry = 2 attempts total
      assert.strictEqual(requestCount, 2);
      assert.strictEqual(err, unavailableErr);
      assert.strictEqual(finalStatus, grpc.status.UNAVAILABLE);
      done();
    });
  });

  it('should pause active request stream on downstream backpressure and resume on drain', done => {
    const totalGroups = 40; // Exceeds through2.obj readable + writable highWaterMark (16 + 16 = 32)
    const groups: IMutationGroup[] = Array.from(
      {length: totalGroups},
      (_, i) => ({
        mutations: [{insert: {table: `T${i}`}}],
      }),
    );
    const attemptStream = through.obj();
    const pauseSpy = sandbox.spy(attemptStream, 'pause');
    const resumeSpy = sandbox.spy(attemptStream, 'resume');
    let finalStatus: grpc.status | undefined;

    const stream = batchWriteStream(groups, () => attemptStream, {
      gaxOptions: fastGaxOptions,
      onTerminate: status => {
        finalStatus = status;
      },
    });

    const initialResumeCount = resumeSpy.callCount;

    // Push 40 responses while no consumer is reading `stream` to trigger backpressure
    for (let i = 0; i < totalGroups; i++) {
      attemptStream.write({indexes: [i], status: {code: grpc.status.OK}});
    }
    attemptStream.end();

    assert.strictEqual(
      pauseSpy.called,
      true,
      'Expected upstream request stream to be paused on backpressure',
    );

    const receivedIndexes: number[] = [];
    stream
      .on('data', (resp: IBatchWriteResponse) => {
        receivedIndexes.push(...(resp.indexes ?? []));
      })
      .on('error', done)
      .on('end', () => {
        assert.ok(
          resumeSpy.callCount > initialResumeCount,
          'Expected upstream request stream to be resumed on drain',
        );
        assert.deepStrictEqual(
          receivedIndexes,
          Array.from({length: totalGroups}, (_, i) => i),
        );
        assert.strictEqual(finalStatus, grpc.status.OK);
        done();
      });
  });

  it('should handle downstream backpressure cleanly across stream retries', done => {
    const totalGroups = 50;
    const groups: IMutationGroup[] = Array.from(
      {length: totalGroups},
      (_, i) => ({
        mutations: [{insert: {table: `T${i}`}}],
      }),
    );
    const stream1 = through.obj();
    const stream2 = through.obj();
    const stream1PauseSpy = sandbox.spy(stream1, 'pause');
    const stream2PauseSpy = sandbox.spy(stream2, 'pause');
    const stream2ResumeSpy = sandbox.spy(stream2, 'resume');
    let attemptIndex = 0;
    let finalStatus: grpc.status | undefined;

    const stream = batchWriteStream(
      groups,
      currentGroups => {
        attemptIndex++;
        if (attemptIndex === 1) {
          setImmediate(() => {
            // Emit 40 responses with no downstream reader -> triggers backpressure on stream1
            for (let i = 0; i < 40; i++) {
              stream1.write({indexes: [i], status: {code: grpc.status.OK}});
            }
            assert.strictEqual(stream1PauseSpy.called, true);
            stream1.emit(
              'error',
              makeServiceError(grpc.status.UNAVAILABLE, 'Temporary disconnect'),
            );
          });
          return stream1;
        }

        setImmediate(() => {
          const initialStream2Resumes = stream2ResumeSpy.callCount;
          // userStream buffer is still full -> writing remaining 10 responses pauses stream2
          for (let i = 0; i < currentGroups.length; i++) {
            stream2.write({indexes: [i], status: {code: grpc.status.OK}});
          }
          stream2.end();
          assert.strictEqual(stream2PauseSpy.called, true);

          // Start consuming downstream so userStream drains and resumes stream2
          const receivedIndexes: number[] = [];
          stream
            .on('data', (resp: IBatchWriteResponse) => {
              receivedIndexes.push(...(resp.indexes ?? []));
            })
            .on('error', done)
            .on('end', () => {
              assert.ok(stream2ResumeSpy.callCount > initialStream2Resumes);
              assert.deepStrictEqual(
                receivedIndexes,
                Array.from({length: totalGroups}, (_, i) => i),
              );
              assert.strictEqual(finalStatus, grpc.status.OK);
              done();
            });
        });
        return stream2;
      },
      {
        gaxOptions: fastGaxOptions,
        onTerminate: status => {
          finalStatus = status;
        },
      },
    );
  });

  describe('getNextRetryDelayMs', () => {
    it('should extract delay from google.rpc.retryinfo-bin metadata when present', () => {
      const RetryInfo = getRetryInfo();
      const encoded = RetryInfo.encode({
        retryDelay: {seconds: 2, nanos: 250000000},
      }).finish();
      const metadata = new grpc.Metadata();
      metadata.set(RETRY_INFO_BIN, Buffer.from(encoded));

      const err = makeServiceError(
        grpc.status.UNAVAILABLE,
        'Unavailable',
        metadata,
      );
      const delayMs = getNextRetryDelayMs(err, 1);
      assert.strictEqual(delayMs, 2250);
    });

    it('should fall back to jittered exponential backoff when RetryInfo is absent', () => {
      const err = makeServiceError(grpc.status.UNAVAILABLE, 'Unavailable');
      const delayMs = getNextRetryDelayMs(err, 1, {
        initialRetryDelayMillis: 100,
        retryDelayMultiplier: 1.3,
        maxRetryDelayMillis: 32000,
      });
      assert.ok(
        delayMs >= 80 && delayMs <= 120,
        `Expected delay in [80, 120], got ${delayMs}`,
      );
    });

    it('should fall back to jittered exponential backoff when RetryInfo metadata is corrupted', () => {
      const metadata = new grpc.Metadata();
      metadata.set(RETRY_INFO_BIN, Buffer.from('invalid-non-proto-bytes'));

      const err = makeServiceError(
        grpc.status.UNAVAILABLE,
        'Unavailable',
        metadata,
      );
      const delayMs = getNextRetryDelayMs(err, 1, {
        initialRetryDelayMillis: 100,
        retryDelayMultiplier: 1.3,
        maxRetryDelayMillis: 32000,
      });
      assert.ok(
        delayMs >= 80 && delayMs <= 120,
        `Expected delay in [80, 120], got ${delayMs}`,
      );
    });

    it('should fall back to jittered exponential backoff when metadata is undefined or lacks a get method', () => {
      const errWithoutMetadata = Object.assign(new Error('Unavailable'), {
        code: grpc.status.UNAVAILABLE,
      }) as grpc.ServiceError;
      const errWithPlainObjectMetadata = Object.assign(
        new Error('Unavailable'),
        {
          code: grpc.status.UNAVAILABLE,
          metadata: {} as unknown as grpc.Metadata,
        },
      ) as grpc.ServiceError;

      for (const err of [errWithoutMetadata, errWithPlainObjectMetadata]) {
        const delayMs = getNextRetryDelayMs(err, 1, {
          initialRetryDelayMillis: 100,
          retryDelayMultiplier: 1.3,
          maxRetryDelayMillis: 32000,
        });
        assert.ok(
          delayMs >= 80 && delayMs <= 120,
          `Expected delay in [80, 120], got ${delayMs}`,
        );
      }
    });

    it('should cap jittered delay to maxRetryDelayMillis', () => {
      sandbox.stub(Math, 'random').returns(0.9999);
      const err = makeServiceError(grpc.status.UNAVAILABLE, 'Unavailable');
      const delayMs = getNextRetryDelayMs(err, 10, {
        initialRetryDelayMillis: 500,
        retryDelayMultiplier: 2,
        maxRetryDelayMillis: 500,
      });
      assert.strictEqual(delayMs, 500);
    });

    it('should fall back to defaults when backoffSettings contain NaN or non-positive values', () => {
      sandbox.stub(Math, 'random').returns(0.5);
      const err = makeServiceError(grpc.status.UNAVAILABLE, 'Unavailable');
      const delayMs = getNextRetryDelayMs(err, 1, {
        initialRetryDelayMillis: Number.NaN,
        retryDelayMultiplier: -2,
        maxRetryDelayMillis: 0,
      });
      assert.strictEqual(delayMs, 100);

      const largeMaxDelay = getNextRetryDelayMs(err, 100, {
        initialRetryDelayMillis: 100,
        retryDelayMultiplier: 2,
        maxRetryDelayMillis: Number.MAX_SAFE_INTEGER,
      });
      assert.strictEqual(largeMaxDelay, 2147483647);
    });

    it('should validate RetryInfo durations and cap server delays to maxRetryDelayMillis', () => {
      sandbox.stub(Math, 'random').returns(0.5);
      const RetryInfo = getRetryInfo();

      const invalidDurations = [
        {seconds: 0, nanos: 0},
        {seconds: -5, nanos: 0},
        {seconds: 1, nanos: -500000000},
        {seconds: 0, nanos: 1_500_000_000},
      ];
      for (const retryDelay of invalidDurations) {
        const metadata = new grpc.Metadata();
        metadata.set(
          RETRY_INFO_BIN,
          Buffer.from(RetryInfo.encode({retryDelay}).finish()),
        );
        const err = makeServiceError(
          grpc.status.UNAVAILABLE,
          'Unavailable',
          metadata,
        );
        const delayMs = getNextRetryDelayMs(err, 1, {
          initialRetryDelayMillis: 100,
          retryDelayMultiplier: 1.3,
          maxRetryDelayMillis: 32000,
        });
        assert.strictEqual(delayMs, 100);
      }

      const tinyMetadata = new grpc.Metadata();
      tinyMetadata.set(
        RETRY_INFO_BIN,
        Buffer.from(
          RetryInfo.encode({retryDelay: {seconds: 0, nanos: 1}}).finish(),
        ),
      );
      assert.strictEqual(
        getNextRetryDelayMs(
          makeServiceError(
            grpc.status.UNAVAILABLE,
            'Unavailable',
            tinyMetadata,
          ),
          1,
          {maxRetryDelayMillis: 32000},
        ),
        1,
      );

      const hugeMetadata = new grpc.Metadata();
      hugeMetadata.set(
        RETRY_INFO_BIN,
        Buffer.from(
          RetryInfo.encode({retryDelay: {seconds: 999999, nanos: 0}}).finish(),
        ),
      );
      assert.strictEqual(
        getNextRetryDelayMs(
          makeServiceError(
            grpc.status.UNAVAILABLE,
            'Unavailable',
            hugeMetadata,
          ),
          1,
          {maxRetryDelayMillis: 32000},
        ),
        32000,
      );
    });

    it('should scale default initial backoff for tight finite totalTimeoutMs without overriding explicit settings or RetryInfo', () => {
      sandbox.stub(Math, 'random').returns(0.5);
      const err = makeServiceError(grpc.status.UNAVAILABLE, 'Unavailable');

      assert.strictEqual(getNextRetryDelayMs(err, 1, undefined, 50), 12);
      assert.strictEqual(getNextRetryDelayMs(err, 1, undefined, 100), 25);
      assert.strictEqual(getNextRetryDelayMs(err, 1, undefined, 500), 100);
      assert.strictEqual(
        getNextRetryDelayMs(
          err,
          1,
          {initialRetryDelayMillis: 5000, maxRetryDelayMillis: 5000},
          100,
        ),
        5000,
      );

      const RetryInfo = getRetryInfo();
      const metadata = new grpc.Metadata();
      metadata.set(
        RETRY_INFO_BIN,
        Buffer.from(
          RetryInfo.encode({retryDelay: {seconds: 5, nanos: 0}}).finish(),
        ),
      );
      assert.strictEqual(
        getNextRetryDelayMs(
          makeServiceError(grpc.status.UNAVAILABLE, 'Unavailable', metadata),
          1,
          undefined,
          100,
        ),
        5000,
      );
    });

    it('should resolve valid retry timeouts while ignoring NaN and null', () => {
      assert.strictEqual(resolveRetryTimeoutMs(undefined), Infinity);
      assert.strictEqual(
        resolveRetryTimeoutMs({timeout: Number.NaN}),
        Infinity,
      );
      assert.strictEqual(
        resolveRetryTimeoutMs({
          timeout: Number.NaN,
          retry: {
            retryCodes: [],
            backoffSettings: {
              initialRetryDelayMillis: 100,
              retryDelayMultiplier: 1.3,
              maxRetryDelayMillis: 60000,
              totalTimeoutMillis: 2500,
            },
          },
        }),
        2500,
      );
      assert.strictEqual(
        resolveRetryTimeoutMs({
          retry: {
            retryCodes: [],
            backoffSettings: {
              initialRetryDelayMillis: 100,
              retryDelayMultiplier: 1.3,
              maxRetryDelayMillis: 60000,
              totalTimeoutMillis: null as unknown as number,
            },
          },
        }),
        Infinity,
      );
      assert.strictEqual(resolveRetryTimeoutMs({timeout: 0}), 0);
      assert.strictEqual(resolveRetryTimeoutMs({timeout: -1}), -1);
    });
  });
});
