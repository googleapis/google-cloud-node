// Copyright 2020 Google LLC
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

import {BulkWriterOptions, DocumentData} from '@google-cloud/firestore';

import {afterEach, beforeEach, describe, it} from 'mocha';
import {expect} from 'chai';
import * as path from 'path';
import * as protobuf from 'protobufjs';
import * as sinon from 'sinon';
import {GoogleError, Status} from 'google-gax';

import * as proto from '../protos/firestore_v1_proto_api';
import {
  BulkWriter,
  Bytes,
  FieldPath,
  FieldValue,
  Firestore,
  GeoPoint,
  setLogFunction,
  Timestamp,
  VectorValue,
  WriteResult,
} from '../src';
import {
  DEFAULT_BACKOFF_FACTOR,
  DEFAULT_BACKOFF_INITIAL_DELAY_MS,
  DEFAULT_BACKOFF_MAX_DELAY_MS,
  MAX_RETRY_ATTEMPTS,
  setTimeoutHandler,
} from '../src/backoff';
import {
  BulkWriterError,
  DEFAULT_INITIAL_OPS_PER_SECOND_LIMIT,
  DEFAULT_JITTER_FACTOR,
  DEFAULT_MAXIMUM_OPS_PER_SECOND_LIMIT,
  MAX_BATCH_PAYLOAD_BYTES,
  RETRY_MAX_BATCH_SIZE,
} from '../src/bulk-writer';
import {
  BsonObjectId,
  BsonTimestamp,
  Decimal128Value,
  Int32Value,
  MaxKey,
  MinKey,
  RegexValue,
} from '../src/field-value';
import {ClientPool} from '../src/pool';
import {GapicClient} from '../src/types';
import {Deferred} from '../src/util';
import {
  prepareCreateWrite,
  prepareDeleteWrite,
  prepareSetWrite,
  prepareUpdateWrite,
  toPendingWriteOp,
} from '../src/write-batch';
import {
  estimateBatchRequestBaseByteSize,
  estimatePreparedWriteByteSize,
  estimateWriteByteSize,
} from '../src/write-size';
import {
  ApiOverride,
  create,
  createInstance,
  document,
  InvalidApiUsage,
  remove,
  response,
  set,
  update,
  updateMask,
  verifyInstance,
} from './util/helpers';
import api = proto.google.firestore.v1;

// Change the argument to 'console.log' to enable debug output.
setLogFunction(null);

const PROJECT_ID = 'test-project';

interface RequestResponse {
  request: api.IBatchWriteRequest;
  response: api.IBatchWriteResponse;
}

export function createRequest(requests: api.IWrite[]): api.IBatchWriteRequest {
  return {
    writes: requests,
  };
}

export function successResponse(
  updateTimeSeconds: number,
): api.IBatchWriteResponse {
  return {
    writeResults: [
      {
        updateTime: {
          nanos: 0,
          seconds: updateTimeSeconds,
        },
      },
    ],
    status: [{code: Status.OK}],
  };
}

export function failedResponse(
  code = Status.DEADLINE_EXCEEDED,
): api.IBatchWriteResponse {
  return {
    writeResults: [
      {
        updateTime: null,
      },
    ],
    status: [{code}],
  };
}

export function mergeResponses(
  responses: api.IBatchWriteResponse[],
): api.IBatchWriteResponse {
  return {
    writeResults: responses.map(v => v.writeResults![0]),
    status: responses.map(v => v.status![0]),
  };
}

export function setOp(doc: string, value: string): api.IWrite {
  return set({
    document: document(doc, 'foo', value),
  }).writes![0];
}

export function updateOp(doc: string, value: string): api.IWrite {
  return update({
    document: document(doc, 'foo', value),
    mask: updateMask('foo'),
  }).writes![0];
}

export function createOp(doc: string, value: string): api.IWrite {
  return create({
    document: document(doc, 'foo', value),
  }).writes![0];
}

export function deleteOp(doc: string): api.IWrite {
  return remove(doc).writes![0];
}

describe.skip('BulkWriter', () => {
  let firestore: Firestore;
  let requestCounter: number;
  let opCount: number;
  let timeoutHandlerCounter = 0;

  beforeEach(() => {
    requestCounter = 0;
    opCount = 0;
    timeoutHandlerCounter = 0;
    setTimeoutHandler((fn, timeout) => {
      // Since a call to the backoff is made before each batchWrite, only
      // increment the counter if the timeout is non-zero, which indicates a
      // retry from an error.
      if (timeout > 0) {
        timeoutHandlerCounter++;
      }
      fn();
    });
  });

  function incrementOpCount(): void {
    opCount++;
  }

  function verifyOpCount(expected: number): void {
    expect(opCount).to.equal(expected);
  }

  /**
   * Creates an instance with the mocked objects.
   */
  function instantiateInstance(mock: RequestResponse[]): Promise<BulkWriter> {
    const overrides: ApiOverride = {
      batchWrite: async (request, options) => {
        expect(options!.retry!.retryCodes).contains(Status.ABORTED);

        expect(request).to.deep.eq({
          database: `projects/${PROJECT_ID}/databases/(default)`,
          writes: mock[requestCounter].request.writes,
        });
        const responsePromise = response({
          writeResults: mock[requestCounter].response.writeResults,
          status: mock[requestCounter].response.status,
        });
        requestCounter++;
        return responsePromise;
      },
    };
    return createInstance(overrides).then(firestoreClient => {
      firestore = firestoreClient;
      return firestore.bulkWriter();
    });
  }

  afterEach(async () => {
    await verifyInstance(firestore);
    setTimeoutHandler(setTimeout);
  });

  describe('options', () => {
    it('requires object', async () => {
      const firestore = await createInstance();
      expect(() => firestore.bulkWriter(42 as InvalidApiUsage)).to.throw(
        'Value for argument "options" is not a valid bulkWriter() options argument. Input is not an object.',
      );
    });

    it('initialOpsPerSecond requires positive integer', async () => {
      const firestore = await createInstance();
      expect(() =>
        firestore.bulkWriter({throttling: {initialOpsPerSecond: -1}}),
      ).to.throw(
        'Value for argument "initialOpsPerSecond" must be within [1, Infinity] inclusive, but was: -1',
      );

      expect(() =>
        firestore.bulkWriter({throttling: {initialOpsPerSecond: 500.5}}),
      ).to.throw(
        'Value for argument "initialOpsPerSecond" is not a valid integer.',
      );
    });

    it('maxOpsPerSecond requires positive integer', async () => {
      const firestore = await createInstance();
      expect(() =>
        firestore.bulkWriter({throttling: {maxOpsPerSecond: -1}}),
      ).to.throw(
        'Value for argument "maxOpsPerSecond" must be within [1, Infinity] inclusive, but was: -1',
      );

      expect(() =>
        firestore.bulkWriter({throttling: {maxOpsPerSecond: 500.5}}),
      ).to.throw(
        'Value for argument "maxOpsPerSecond" is not a valid integer.',
      );
    });

    it('maxOpsPerSecond must be greater than initial ops per second', async () => {
      const firestore = await createInstance();

      expect(() =>
        firestore.bulkWriter({
          throttling: {initialOpsPerSecond: 550, maxOpsPerSecond: 500},
        }),
      ).to.throw(
        'Value for argument "options" is not a valid bulkWriter() options argument. "maxOpsPerSecond" cannot be less than "initialOpsPerSecond".',
      );
    });

    it('initial and max rates are properly set', async () => {
      const firestore = await createInstance();

      let bulkWriter = firestore.bulkWriter({
        throttling: {initialOpsPerSecond: 500, maxOpsPerSecond: 550},
      });
      expect(bulkWriter._rateLimiter.availableTokens).to.equal(500);
      expect(bulkWriter._rateLimiter.maximumCapacity).to.equal(550);

      bulkWriter = firestore.bulkWriter({
        throttling: {maxOpsPerSecond: 1000},
      });
      expect(bulkWriter._rateLimiter.availableTokens).to.equal(500);
      expect(bulkWriter._rateLimiter.maximumCapacity).to.equal(1000);

      bulkWriter = firestore.bulkWriter({
        throttling: {initialOpsPerSecond: 100},
      });
      expect(bulkWriter._rateLimiter.availableTokens).to.equal(100);
      expect(bulkWriter._rateLimiter.maximumCapacity).to.equal(
        DEFAULT_MAXIMUM_OPS_PER_SECOND_LIMIT,
      );

      bulkWriter = firestore.bulkWriter({
        throttling: {maxOpsPerSecond: 100},
      });
      expect(bulkWriter._rateLimiter.availableTokens).to.equal(100);
      expect(bulkWriter._rateLimiter.maximumCapacity).to.equal(100);

      bulkWriter = firestore.bulkWriter();
      expect(bulkWriter._rateLimiter.availableTokens).to.equal(
        DEFAULT_INITIAL_OPS_PER_SECOND_LIMIT,
      );
      expect(bulkWriter._rateLimiter.maximumCapacity).to.equal(
        DEFAULT_MAXIMUM_OPS_PER_SECOND_LIMIT,
      );

      bulkWriter = firestore.bulkWriter({throttling: true});
      expect(bulkWriter._rateLimiter.availableTokens).to.equal(
        DEFAULT_INITIAL_OPS_PER_SECOND_LIMIT,
      );
      expect(bulkWriter._rateLimiter.maximumCapacity).to.equal(
        DEFAULT_MAXIMUM_OPS_PER_SECOND_LIMIT,
      );

      bulkWriter = firestore.bulkWriter({throttling: false});
      expect(bulkWriter._rateLimiter.availableTokens).to.equal(
        Number.POSITIVE_INFINITY,
      );
      expect(bulkWriter._rateLimiter.maximumCapacity).to.equal(
        Number.POSITIVE_INFINITY,
      );
    });
  });

  it('has a set() method', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([setOp('doc', 'bar')]),
        response: successResponse(2),
      },
    ]);
    const doc = firestore.doc('collectionId/doc');
    const writeResult = await bulkWriter.set(doc, {foo: 'bar'});
    incrementOpCount();
    await bulkWriter.close();
    verifyOpCount(1);
    expect(writeResult.writeTime.isEqual(new Timestamp(2, 0))).to.be.true;
  });

  it('has an update() method', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([updateOp('doc', 'bar')]),
        response: successResponse(2),
      },
    ]);
    const doc = firestore.doc('collectionId/doc');
    const writeResult = await bulkWriter.update(doc, {foo: 'bar'});
    incrementOpCount();
    await bulkWriter.close();
    verifyOpCount(1);
    expect(writeResult.writeTime.isEqual(new Timestamp(2, 0))).to.be.true;
  });

  it('has a delete() method', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([deleteOp('doc')]),
        response: successResponse(2),
      },
    ]);
    const doc = firestore.doc('collectionId/doc');
    const writeResult = await bulkWriter.delete(doc);
    incrementOpCount();
    await bulkWriter.close();
    verifyOpCount(1);
    expect(writeResult.writeTime.isEqual(new Timestamp(2, 0))).to.be.true;
  });

  it('has a create() method', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([createOp('doc', 'bar')]),
        response: successResponse(2),
      },
    ]);
    const doc = firestore.doc('collectionId/doc');
    const writeResult = await bulkWriter.create(doc, {foo: 'bar'});
    incrementOpCount();
    await bulkWriter.close();
    verifyOpCount(1);
    expect(writeResult.writeTime.isEqual(new Timestamp(2, 0))).to.be.true;
  });

  it('surfaces errors', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([setOp('doc', 'bar')]),
        response: failedResponse(),
      },
    ]);

    const doc = firestore.doc('collectionId/doc');
    void bulkWriter.set(doc, {foo: 'bar'}).catch(err => {
      incrementOpCount();
      expect(err instanceof BulkWriterError).to.be.true;
      expect(err.code).to.equal(Status.DEADLINE_EXCEEDED);
    });

    await bulkWriter.close();
    verifyOpCount(1);
  });

  it('throws UnhandledPromiseRejections if no error handler is passed in', async () => {
    let errorThrown = false;
    const unhandledDeferred = new Deferred<void>();
    process.on('unhandledRejection', () => {
      errorThrown = true;
      unhandledDeferred.resolve();
    });

    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([setOp('doc', 'bar')]),
        response: failedResponse(),
      },
    ]);

    const doc = firestore.doc('collectionId/doc');
    void bulkWriter.set(doc, {foo: 'bar'});

    await bulkWriter.close();
    await unhandledDeferred.promise;
    expect(errorThrown).to.be.true;
  });

  it('swallows UnhandledPromiseRejections if an error handler is passed in', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([setOp('doc', 'bar')]),
        response: failedResponse(),
      },
    ]);

    const doc = firestore.doc('collectionId/doc');
    void bulkWriter.set(doc, {foo: 'bar'});
    // Set the error handler after calling set() to ensure that the check is
    // performed when the promise resolves.
    bulkWriter.onWriteError(() => false);
    return bulkWriter.close();
  });

  it('flush() resolves immediately if there are no writes', async () => {
    const bulkWriter = await instantiateInstance([]);
    return bulkWriter.flush().then(() => verifyOpCount(0));
  });

  it('adds writes to a new batch after calling flush()', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([createOp('doc', 'bar')]),
        response: successResponse(2),
      },
      {
        request: createRequest([setOp('doc2', 'bar1')]),
        response: successResponse(2),
      },
    ]);
    void bulkWriter
      .create(firestore.doc('collectionId/doc'), {foo: 'bar'})
      .then(incrementOpCount);
    await bulkWriter.flush();
    void bulkWriter
      .set(firestore.doc('collectionId/doc2'), {foo: 'bar1'})
      .then(incrementOpCount);
    await bulkWriter.close();
    verifyOpCount(2);
  });

  it('close() sends all writes', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([createOp('doc', 'bar')]),
        response: successResponse(2),
      },
    ]);
    const doc = firestore.doc('collectionId/doc');
    void bulkWriter.create(doc, {foo: 'bar'}).then(incrementOpCount);
    await bulkWriter.close();
    verifyOpCount(1);
  });

  it('close() resolves immediately if there are no writes', async () => {
    const bulkWriter = await instantiateInstance([]);
    return bulkWriter.close().then(() => verifyOpCount(0));
  });

  it('cannot call methods after close() is called', async () => {
    const bulkWriter = await instantiateInstance([]);

    const expected = 'BulkWriter has already been closed.';
    const doc = firestore.doc('collectionId/doc');
    await bulkWriter.close();
    expect(() => bulkWriter.set(doc, {})).to.throw(expected);
    expect(() => bulkWriter.create(doc, {})).to.throw(expected);
    expect(() => bulkWriter.update(doc, {})).to.throw(expected);
    expect(() => bulkWriter.flush()).to.throw(expected);

    // Calling close() multiple times is allowed.
    await bulkWriter.close();
  });

  it('send writes to the same documents in the different batches', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([setOp('doc1', 'bar')]),
        response: successResponse(1),
      },
      {
        request: createRequest([updateOp('doc1', 'bar2')]),
        response: successResponse(2),
      },
    ]);

    const doc1 = firestore.doc('collectionId/doc1');
    void bulkWriter.set(doc1, {foo: 'bar'}).then(incrementOpCount);
    void bulkWriter.update(doc1, {foo: 'bar2'}).then(incrementOpCount);

    await bulkWriter.close();
    verifyOpCount(2);
  });

  it('sends writes to different documents in the same batch', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([setOp('doc1', 'bar'), updateOp('doc2', 'bar')]),
        response: mergeResponses([successResponse(1), successResponse(2)]),
      },
    ]);

    const doc1 = firestore.doc('collectionId/doc1');
    const doc2 = firestore.doc('collectionId/doc2');
    void bulkWriter.set(doc1, {foo: 'bar'}).then(incrementOpCount);
    void bulkWriter.update(doc2, {foo: 'bar'}).then(incrementOpCount);

    await bulkWriter.close();
    verifyOpCount(2);
  });

  it('buffers subsequent operations after reaching maximum pending op count', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([
          setOp('doc1', 'bar'),
          setOp('doc2', 'bar'),
          setOp('doc3', 'bar'),
        ]),
        response: mergeResponses([
          successResponse(1),
          successResponse(2),
          successResponse(3),
        ]),
      },
      {
        request: createRequest([setOp('doc4', 'bar'), setOp('doc5', 'bar')]),
        response: mergeResponses([successResponse(4), successResponse(5)]),
      },
    ]);
    bulkWriter._setMaxPendingOpCount(3);
    void bulkWriter
      .set(firestore.doc('collectionId/doc1'), {foo: 'bar'})
      .then(incrementOpCount);
    void bulkWriter
      .set(firestore.doc('collectionId/doc2'), {foo: 'bar'})
      .then(incrementOpCount);
    void bulkWriter
      .set(firestore.doc('collectionId/doc3'), {foo: 'bar'})
      .then(incrementOpCount);
    void bulkWriter
      .set(firestore.doc('collectionId/doc4'), {foo: 'bar'})
      .then(incrementOpCount);
    expect(bulkWriter._getBufferedOperationsCount()).to.equal(1);
    void bulkWriter
      .set(firestore.doc('collectionId/doc5'), {foo: 'bar'})
      .then(incrementOpCount);
    expect(bulkWriter._getBufferedOperationsCount()).to.equal(2);
    await bulkWriter.close();
    verifyOpCount(5);
  });

  it('buffered operations are flushed after being enqueued', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([
          setOp('doc1', 'bar'),
          setOp('doc2', 'bar'),
          setOp('doc3', 'bar'),
        ]),
        response: mergeResponses([
          successResponse(1),
          successResponse(2),
          successResponse(3),
        ]),
      },
      {
        request: createRequest([
          setOp('doc4', 'bar'),
          setOp('doc5', 'bar'),
          setOp('doc6', 'bar'),
        ]),
        response: mergeResponses([
          successResponse(4),
          successResponse(5),
          successResponse(6),
        ]),
      },
      {
        request: createRequest([setOp('doc7', 'bar')]),
        response: successResponse(7),
      },
    ]);
    bulkWriter._setMaxPendingOpCount(6);
    bulkWriter._setMaxBatchSize(3);
    void bulkWriter
      .set(firestore.doc('collectionId/doc1'), {foo: 'bar'})
      .then(incrementOpCount);
    void bulkWriter
      .set(firestore.doc('collectionId/doc2'), {foo: 'bar'})
      .then(incrementOpCount);
    void bulkWriter
      .set(firestore.doc('collectionId/doc3'), {foo: 'bar'})
      .then(incrementOpCount);
    void bulkWriter
      .set(firestore.doc('collectionId/doc4'), {foo: 'bar'})
      .then(incrementOpCount);
    void bulkWriter
      .set(firestore.doc('collectionId/doc5'), {foo: 'bar'})
      .then(incrementOpCount);
    void bulkWriter
      .set(firestore.doc('collectionId/doc6'), {foo: 'bar'})
      .then(incrementOpCount);

    // The 7th operation is buffered. We want to check that the operation is
    // still sent even though it is not enqueued when close() is called.
    void bulkWriter
      .set(firestore.doc('collectionId/doc7'), {foo: 'bar'})
      .then(incrementOpCount);
    await bulkWriter.close();
    verifyOpCount(7);
  });

  it('runs the success handler', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([
          createOp('doc1', 'bar'),
          setOp('doc2', 'bar'),
          updateOp('doc3', 'bar'),
          deleteOp('doc4'),
        ]),
        response: mergeResponses([
          successResponse(1),
          successResponse(2),
          successResponse(3),
          successResponse(4),
        ]),
      },
    ]);
    const writeResults: number[] = [];
    bulkWriter.onWriteResult((documentRef, result) => {
      writeResults.push(result.writeTime.seconds);
    });
    void bulkWriter.create(firestore.doc('collectionId/doc1'), {foo: 'bar'});
    void bulkWriter.set(firestore.doc('collectionId/doc2'), {foo: 'bar'});
    void bulkWriter.update(firestore.doc('collectionId/doc3'), {foo: 'bar'});
    void bulkWriter.delete(firestore.doc('collectionId/doc4'));
    return bulkWriter.close().then(() => {
      expect(writeResults).to.deep.equal([1, 2, 3, 4]);
    });
  });

  it('can retry failed operations with global error callback', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([
          createOp('doc', 'bar'),
          setOp('doc1', 'bar'),
          updateOp('doc2', 'bar'),
          deleteOp('doc3'),
        ]),
        response: mergeResponses([
          successResponse(1),
          failedResponse(Status.CANCELLED),
          failedResponse(Status.CANCELLED),
          failedResponse(Status.CANCELLED),
        ]),
      },
      {
        request: createRequest([
          setOp('doc1', 'bar'),
          updateOp('doc2', 'bar'),
          deleteOp('doc3'),
        ]),
        response: mergeResponses([
          successResponse(2),
          successResponse(3),
          successResponse(4),
        ]),
      },
    ]);
    const ops: string[] = [];
    const writeResults: number[] = [];
    bulkWriter.onWriteError(error => {
      ops.push(error.operationType);
      return true;
    });
    bulkWriter.onWriteResult((documentRef, result) => {
      ops.push('success');
      writeResults.push(result.writeTime.seconds);
    });
    void bulkWriter.create(firestore.doc('collectionId/doc'), {foo: 'bar'});
    void bulkWriter.set(firestore.doc('collectionId/doc1'), {foo: 'bar'});
    void bulkWriter.update(firestore.doc('collectionId/doc2'), {foo: 'bar'});
    void bulkWriter.delete(firestore.doc('collectionId/doc3'));
    return bulkWriter.close().then(() => {
      expect(ops).to.deep.equal([
        'success',
        'set',
        'update',
        'delete',
        'success',
        'success',
        'success',
      ]);
      expect(writeResults).to.deep.equal([1, 2, 3, 4]);
      expect(timeoutHandlerCounter).to.equal(1);
    });
  });

  it('errors are still surfaced even if a retry function is specified', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([setOp('doc', 'bar')]),
        response: failedResponse(Status.INTERNAL),
      },
    ]);
    let onWriteErrorCalled = false;
    let catchCalled = false;
    bulkWriter.onWriteError(() => {
      onWriteErrorCalled = true;
      return false;
    });
    bulkWriter
      .set(firestore.doc('collectionId/doc'), {foo: 'bar'})
      .catch(err => {
        expect(err.code).to.equal(Status.INTERNAL);
        catchCalled = true;
      });
    await bulkWriter.flush();
    expect(catchCalled).to.be.true;
    expect(onWriteErrorCalled).to.be.true;
  });

  it('retries INTERNAL errors for deletes', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([setOp('doc1', 'bar'), deleteOp('doc2')]),
        response: mergeResponses([
          failedResponse(Status.INTERNAL),
          failedResponse(Status.INTERNAL),
        ]),
      },
      {
        request: createRequest([deleteOp('doc2')]),
        response: successResponse(2),
      },
    ]);

    let errorCaught = false;
    bulkWriter
      .set(firestore.doc('collectionId/doc1'), {
        foo: 'bar',
      })
      .catch(() => {
        errorCaught = true;
      });
    const del = bulkWriter.delete(firestore.doc('collectionId/doc2'));
    await bulkWriter.close();
    expect((await del).writeTime).to.deep.equal(new Timestamp(2, 0));
    expect(errorCaught).to.be.true;
  });

  it('surfaces errors thrown by user-provided error callback', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([setOp('doc', 'bar')]),
        response: failedResponse(Status.INTERNAL),
      },
    ]);
    let errorCaught = false;
    bulkWriter.onWriteError(() => {
      throw new Error('User provided error callback failed');
    });
    void bulkWriter
      .set(firestore.doc('collectionId/doc'), {foo: 'bar'})
      .catch(err => {
        expect(err.message).to.equal('User provided error callback failed');
        errorCaught = true;
      });
    await bulkWriter.flush();
    expect(errorCaught).to.be.true;
  });

  it('write fails if user-provided success callback fails', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([setOp('doc', 'bar')]),
        response: successResponse(1),
      },
    ]);
    let errorCaught = false;
    bulkWriter.onWriteResult(() => {
      throw new Error('User provided success callback failed');
    });
    void bulkWriter
      .set(firestore.doc('collectionId/doc'), {foo: 'bar'})
      .catch(err => {
        expect(err.message).to.equal('User provided success callback failed');
        errorCaught = true;
      });
    await bulkWriter.flush();
    expect(errorCaught).to.be.true;
  });

  it('retries multiple times', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([setOp('doc', 'bar')]),
        response: failedResponse(Status.INTERNAL),
      },
      {
        request: createRequest([setOp('doc', 'bar')]),
        response: failedResponse(Status.INTERNAL),
      },
      {
        request: createRequest([setOp('doc', 'bar')]),
        response: failedResponse(Status.INTERNAL),
      },
      {
        request: createRequest([setOp('doc', 'bar')]),
        response: successResponse(1),
      },
    ]);
    let writeResult = 0;
    bulkWriter.onWriteError(() => {
      return true;
    });
    void bulkWriter
      .set(firestore.doc('collectionId/doc'), {foo: 'bar'})
      .then(res => {
        writeResult = res.writeTime.seconds;
      });
    await bulkWriter.close();
    expect(writeResult).to.equal(1);
    expect(timeoutHandlerCounter).to.equal(3);
  });

  it('retries with smaller batch size', async () => {
    const nLengthArray = (n: number): number[] => Array.from(Array(n).keys());

    const bulkWriter = await instantiateInstance([
      {
        request: createRequest(
          nLengthArray(15).map((_, i) => setOp('doc' + i, 'bar')),
        ),
        response: mergeResponses(
          nLengthArray(15).map(() => failedResponse(Status.ABORTED)),
        ),
      },
      {
        request: createRequest(
          nLengthArray(RETRY_MAX_BATCH_SIZE).map((_, i) =>
            setOp('doc' + i, 'bar'),
          ),
        ),
        response: mergeResponses(
          nLengthArray(RETRY_MAX_BATCH_SIZE).map(() => successResponse(1)),
        ),
      },
      {
        request: createRequest(
          nLengthArray(15 - RETRY_MAX_BATCH_SIZE).map((_, i) =>
            setOp('doc' + (i + RETRY_MAX_BATCH_SIZE), 'bar'),
          ),
        ),
        response: mergeResponses(
          nLengthArray(15 - RETRY_MAX_BATCH_SIZE).map(() => successResponse(1)),
        ),
      },
    ]);
    for (let i = 0; i < 15; i++) {
      void bulkWriter
        .set(firestore.doc('collectionId/doc' + i), {foo: 'bar'})
        .then(incrementOpCount);
    }

    await bulkWriter.close();
    expect(opCount).to.equal(15);
  });

  it('retries maintain correct write resolution ordering', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([setOp('doc', 'bar')]),
        response: failedResponse(Status.INTERNAL),
      },
      {
        request: createRequest([setOp('doc', 'bar')]),
        response: successResponse(1),
      },
      {
        request: createRequest([setOp('doc2', 'bar')]),
        response: successResponse(2),
      },
    ]);
    const ops: string[] = [];
    bulkWriter.onWriteError(() => {
      return true;
    });
    void bulkWriter
      .set(firestore.doc('collectionId/doc'), {foo: 'bar'})
      .then(() => {
        ops.push('before_flush');
      });
    await bulkWriter.flush().then(() => {
      ops.push('flush');
    });
    void bulkWriter
      .set(firestore.doc('collectionId/doc2'), {foo: 'bar'})
      .then(() => {
        ops.push('after_flush');
      });

    expect(ops).to.deep.equal(['before_flush', 'flush']);
    await bulkWriter.close();
    expect(ops).to.deep.equal(['before_flush', 'flush', 'after_flush']);
  });

  it('returns the error if no retry is specified', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([setOp('doc', 'bar')]),
        response: failedResponse(Status.INTERNAL),
      },
      {
        request: createRequest([setOp('doc', 'bar')]),
        response: failedResponse(Status.INTERNAL),
      },
      {
        request: createRequest([setOp('doc', 'bar')]),
        response: failedResponse(Status.INTERNAL),
      },
      {
        request: createRequest([setOp('doc', 'bar')]),
        response: failedResponse(Status.INTERNAL),
      },
    ]);
    let code: Status = -1 as Status;
    bulkWriter.onWriteError(error => {
      return error.failedAttempts < 3;
    });
    void bulkWriter
      .set(firestore.doc('collectionId/doc'), {foo: 'bar'})
      .catch(err => {
        code = err.code;
      });
    await bulkWriter.close();
    expect(code).to.equal(Status.INTERNAL);
  });

  it('splits into multiple batches after exceeding maximum batch size', async () => {
    const arrayRange = Array.from(new Array(6), (_, i) => i);
    const requests = arrayRange.map(i => setOp('doc' + i, 'bar'));
    const responses = arrayRange.map(i => successResponse(i));
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([requests[0], requests[1]]),
        response: mergeResponses([responses[0], responses[1]]),
      },
      {
        request: createRequest([requests[2], requests[3]]),
        response: mergeResponses([responses[2], responses[3]]),
      },
      {
        request: createRequest([requests[4], requests[5]]),
        response: mergeResponses([responses[4], responses[5]]),
      },
    ]);

    bulkWriter._setMaxBatchSize(2);
    for (let i = 0; i < 6; i++) {
      void bulkWriter
        .set(firestore.doc('collectionId/doc' + i), {foo: 'bar'})
        .then(incrementOpCount);
    }

    await bulkWriter.close();
    verifyOpCount(6);
  });

  it('sends batches automatically when the batch size limit is reached', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([
          setOp('doc1', 'bar'),
          updateOp('doc2', 'bar'),
          createOp('doc3', 'bar'),
        ]),
        response: mergeResponses([
          successResponse(1),
          successResponse(2),
          successResponse(3),
        ]),
      },
      {
        request: createRequest([deleteOp('doc4')]),
        response: successResponse(3),
      },
    ]);

    bulkWriter._setMaxBatchSize(3);
    const promise1 = bulkWriter
      .set(firestore.doc('collectionId/doc1'), {foo: 'bar'})
      .then(incrementOpCount);
    const promise2 = bulkWriter
      .update(firestore.doc('collectionId/doc2'), {foo: 'bar'})
      .then(incrementOpCount);
    const promise3 = bulkWriter
      .create(firestore.doc('collectionId/doc3'), {foo: 'bar'})
      .then(incrementOpCount);

    // The 4th write should not sent because it should be in a new batch.
    void bulkWriter
      .delete(firestore.doc('collectionId/doc4'))
      .then(incrementOpCount);

    await Promise.all([promise1, promise2, promise3]);
    verifyOpCount(3);

    await bulkWriter.close();
    verifyOpCount(4);
  });

  it('supports different type converters', async () => {
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([setOp('doc1', 'boo'), setOp('doc2', 'moo')]),
        response: mergeResponses([successResponse(1), successResponse(2)]),
      },
    ]);

    class Boo {}
    const booConverter = {
      toFirestore(): DocumentData {
        return {foo: 'boo'};
      },
      fromFirestore(): Boo {
        return new Boo();
      },
    };

    class Moo {}
    const mooConverter = {
      toFirestore(): DocumentData {
        return {foo: 'moo'};
      },
      fromFirestore(): Moo {
        return new Moo();
      },
    };

    const doc1 = firestore.doc('collectionId/doc1').withConverter(booConverter);
    const doc2 = firestore.doc('collectionId/doc2').withConverter(mooConverter);
    void bulkWriter.set(doc1, new Boo()).then(incrementOpCount);
    void bulkWriter.set(doc2, new Moo()).then(incrementOpCount);
    await bulkWriter.close();
    verifyOpCount(2);
  });

  it('retries individual writes that fail with ABORTED and UNAVAILABLE errors', async () => {
    setTimeoutHandler(setImmediate);
    // Create mock responses that simulate one successful write followed by
    // failed responses.
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([
          setOp('doc1', 'bar'),
          setOp('doc2', 'bar2'),
          setOp('doc3', 'bar'),
        ]),
        response: mergeResponses([
          failedResponse(),
          failedResponse(Status.UNAVAILABLE),
          failedResponse(Status.ABORTED),
        ]),
      },
      {
        request: createRequest([setOp('doc2', 'bar2'), setOp('doc3', 'bar')]),
        response: mergeResponses([
          successResponse(2),
          failedResponse(Status.ABORTED),
        ]),
      },
      {
        request: createRequest([setOp('doc3', 'bar')]),
        response: mergeResponses([successResponse(3)]),
      },
    ]);

    // Test writes to the same document in order to verify that retry logic
    // is unaffected by the document key.
    void bulkWriter
      .set(firestore.doc('collectionId/doc1'), {
        foo: 'bar',
      })
      .catch(incrementOpCount);
    const set2 = bulkWriter.set(firestore.doc('collectionId/doc2'), {
      foo: 'bar2',
    });
    const set3 = bulkWriter.set(firestore.doc('collectionId/doc3'), {
      foo: 'bar',
    });
    await bulkWriter.close();
    expect((await set2).writeTime).to.deep.equal(new Timestamp(2, 0));
    expect((await set3).writeTime).to.deep.equal(new Timestamp(3, 0));

    // Check that set1 was not retried
    verifyOpCount(1);
  });

  describe('Timeout handler tests', () => {
    // Return success responses for all requests.
    function instantiateInstance(
      options?: BulkWriterOptions,
    ): Promise<BulkWriter> {
      const overrides: ApiOverride = {
        batchWrite: request => {
          const requestLength = request.writes?.length || 0;
          const responses = mergeResponses(
            Array.from(new Array(requestLength), (_, i) => successResponse(i)),
          );
          return response({
            writeResults: responses.writeResults,
            status: responses.status,
          });
        },
      };
      return createInstance(overrides).then(firestoreClient => {
        firestore = firestoreClient;
        return firestore.bulkWriter(options);
      });
    }

    it('does not send batches if doing so exceeds the rate limit', done => {
      void instantiateInstance({throttling: {maxOpsPerSecond: 5}}).then(
        bulkWriter => {
          let timeoutCalled = false;
          setTimeoutHandler((_, timeout) => {
            if (!timeoutCalled && timeout > 0) {
              timeoutCalled = true;
              done();
            }
          });
          for (let i = 0; i < 500; i++) {
            void bulkWriter.set(firestore.doc('collectionId/doc' + i), {
              foo: 'bar',
            });
          }
          // The close() promise will never resolve. Since we do not call the
          // callback function in the overridden handler, subsequent requests
          // after the timeout will not be made. The close() call is used to
          // ensure that the final batch is sent.
          void bulkWriter.close();
        },
      );
    });
  });

  it('retries batchWrite when the RPC fails with retryable error', async () => {
    setTimeoutHandler(setImmediate);
    let retryAttempts = 0;
    function instantiateInstance(): Promise<BulkWriter> {
      const overrides: ApiOverride = {
        batchWrite: () => {
          retryAttempts++;
          if (retryAttempts < 5) {
            const error = new GoogleError('Mock batchWrite failed in test');
            error.code = Status.ABORTED;
            throw error;
          } else {
            const mockResponse = successResponse(1);
            return response({
              writeResults: mockResponse.writeResults,
              status: mockResponse.status,
            });
          }
        },
      };
      return createInstance(overrides).then(firestoreClient => {
        firestore = firestoreClient;
        return firestore.bulkWriter();
      });
    }
    const bulkWriter = await instantiateInstance();
    let writeResult: WriteResult;
    void bulkWriter
      .create(firestore.doc('collectionId/doc'), {
        foo: 'bar',
      })
      .then(result => {
        incrementOpCount();
        writeResult = result;
      });
    return bulkWriter.close().then(async () => {
      expect(writeResult.writeTime.isEqual(new Timestamp(1, 0))).to.be.true;
    });
  });

  it('fails writes after all retry attempts failed', async () => {
    setTimeoutHandler((fn, timeout) => {
      const expected =
        DEFAULT_BACKOFF_INITIAL_DELAY_MS * Math.pow(1.5, timeoutHandlerCounter);
      expect(timeout).to.be.within(
        (1 - DEFAULT_JITTER_FACTOR) * expected,
        (1 + DEFAULT_JITTER_FACTOR) * expected,
      );
      timeoutHandlerCounter++;
      fn();
    });
    function instantiateInstance(): Promise<BulkWriter> {
      const overrides: ApiOverride = {
        batchWrite: () => {
          const error = new GoogleError('Mock batchWrite failed in test');
          error.code = Status.ABORTED;
          throw error;
        },
      };
      return createInstance(overrides).then(firestoreClient => {
        firestore = firestoreClient;
        return firestore.bulkWriter();
      });
    }
    const bulkWriter = await instantiateInstance();
    bulkWriter
      .create(firestore.doc('collectionId/doc'), {
        foo: 'bar',
      })
      .catch(err => {
        expect(err instanceof BulkWriterError).to.be.true;
        expect(err.code).to.equal(Status.ABORTED);
        incrementOpCount();
      });
    return bulkWriter.close().then(() => {
      verifyOpCount(1);
      expect(timeoutHandlerCounter).to.equal(MAX_RETRY_ATTEMPTS - 1);
    });
  });

  it('applies maximum backoff on retries for RESOURCE_EXHAUSTED', async () => {
    setTimeoutHandler((fn, timeout) => {
      timeoutHandlerCounter++;
      expect(timeout).to.be.within(
        (1 - DEFAULT_JITTER_FACTOR) * DEFAULT_BACKOFF_MAX_DELAY_MS,
        (1 + DEFAULT_JITTER_FACTOR) * DEFAULT_BACKOFF_MAX_DELAY_MS,
      );
      fn();
    });
    function instantiateInstance(): Promise<BulkWriter> {
      const overrides: ApiOverride = {
        batchWrite: () => {
          const error = new GoogleError('Mock batchWrite failed in test');
          error.code = Status.RESOURCE_EXHAUSTED;
          throw error;
        },
      };
      return createInstance(overrides).then(firestoreClient => {
        firestore = firestoreClient;
        return firestore.bulkWriter();
      });
    }
    const bulkWriter = await instantiateInstance();
    bulkWriter.onWriteError(err => err.failedAttempts < 5);
    bulkWriter
      .create(firestore.doc('collectionId/doc'), {
        foo: 'bar',
      })
      .catch(err => {
        expect(err instanceof BulkWriterError).to.be.true;
        expect(err.code).to.equal(Status.RESOURCE_EXHAUSTED);
        incrementOpCount();
      });
    return bulkWriter.close().then(() => {
      verifyOpCount(1);
      expect(timeoutHandlerCounter).to.equal(4);
    });
  });

  it('uses the highest backoff found in the batch', async () => {
    const expected = [
      DEFAULT_BACKOFF_MAX_DELAY_MS,
      DEFAULT_BACKOFF_INITIAL_DELAY_MS * DEFAULT_BACKOFF_FACTOR,
    ];
    setTimeoutHandler((fn, timeout) => {
      // 1st batch should have max backoff. 2nd batch should have 1 round
      // of backoff applied.
      expect(timeout).to.be.within(
        (1 - DEFAULT_JITTER_FACTOR) * expected[timeoutHandlerCounter],
        (1 + DEFAULT_JITTER_FACTOR) * expected[timeoutHandlerCounter],
      );
      timeoutHandlerCounter++;
      fn();
    });
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([createOp('doc1', 'bar'), setOp('doc2', 'bar')]),
        response: mergeResponses([
          failedResponse(Status.RESOURCE_EXHAUSTED),
          failedResponse(Status.UNAVAILABLE),
        ]),
      },
      {
        request: createRequest([createOp('doc1', 'bar'), setOp('doc2', 'bar')]),
        response: mergeResponses([
          successResponse(1),
          failedResponse(Status.UNAVAILABLE),
        ]),
      },
      {
        request: createRequest([setOp('doc2', 'bar')]),
        response: successResponse(2),
      },
    ]);

    bulkWriter.onWriteError(err => err.failedAttempts < 5);
    void bulkWriter.create(firestore.doc('collectionId/doc1'), {
      foo: 'bar',
    });
    void bulkWriter.set(firestore.doc('collectionId/doc2'), {
      foo: 'bar',
    });
    return bulkWriter.close().then(() => {
      expect(timeoutHandlerCounter).to.equal(2);
    });
  });

  it('sends backoff batch after other enqueued batches', async () => {
    setTimeoutHandler(setImmediate);
    const bulkWriter = await instantiateInstance([
      {
        request: createRequest([createOp('doc1', 'bar')]),
        response: failedResponse(Status.RESOURCE_EXHAUSTED),
      },
      {
        request: createRequest([setOp('doc2', 'bar')]),
        response: successResponse(1),
      },
      {
        request: createRequest([createOp('doc1', 'bar')]),
        response: successResponse(2),
      },
    ]);

    bulkWriter.onWriteError(err => err.failedAttempts < 5);
    void bulkWriter.create(firestore.doc('collectionId/doc1'), {
      foo: 'bar',
    });
    await bulkWriter.flush();
    void bulkWriter.set(firestore.doc('collectionId/doc2'), {
      foo: 'bar',
    });
    await bulkWriter.close();
  });

  describe('if bulkCommit() fails', async () => {
    function instantiateInstance(): Promise<BulkWriter> {
      const overrides: ApiOverride = {
        batchWrite: () => {
          throw new Error('Mock batchWrite failed in test');
        },
      };
      return createInstance(overrides).then(firestoreClient => {
        firestore = firestoreClient;
        return firestore.bulkWriter();
      });
    }
    it('flush() should not fail', async () => {
      const bulkWriter = await instantiateInstance();
      void bulkWriter
        .create(firestore.doc('collectionId/doc'), {foo: 'bar'})
        .catch(incrementOpCount);
      void bulkWriter
        .set(firestore.doc('collectionId/doc2'), {foo: 'bar'})
        .catch(incrementOpCount);
      await bulkWriter.flush();
      verifyOpCount(2);

      await bulkWriter.close();
    });

    it('close() should not fail', async () => {
      const bulkWriter = await instantiateInstance();
      void bulkWriter
        .create(firestore.doc('collectionId/doc'), {foo: 'bar'})
        .catch(incrementOpCount);
      void bulkWriter
        .set(firestore.doc('collectionId/doc2'), {foo: 'bar'})
        .catch(incrementOpCount);

      await bulkWriter.close();
      verifyOpCount(2);
    });

    it('all individual writes are rejected', async () => {
      const bulkWriter = await instantiateInstance();
      void bulkWriter
        .create(firestore.doc('collectionId/doc'), {foo: 'bar'})
        .catch(err => {
          expect(err.message).to.equal('Mock batchWrite failed in test');
          incrementOpCount();
        });

      void bulkWriter
        .set(firestore.doc('collectionId/doc2'), {foo: 'bar'})
        .catch(err => {
          expect(err.message).to.equal('Mock batchWrite failed in test');
          incrementOpCount();
        });

      await bulkWriter.close();
      verifyOpCount(2);
    });
  });
});

describe('BulkWriter payload byte budget', () => {
  let firestore: Firestore | undefined;

  const protoRoot = protobuf.Root.fromJSON(require('../protos/v1.json'));
  const batchWriteRequestType = protoRoot.lookupType(
    'google.firestore.v1.BatchWriteRequest',
  );
  const batchWriteRpc = protoRoot.lookupService('google.firestore.v1.Firestore')
    .methods.BatchWrite;
  batchWriteRpc.resolve();
  const fallbackRest = require(
    path.join(
      path.dirname(require.resolve('google-gax/fallback')),
      'fallbackRest',
    ),
  );

  function actualGrpcByteLength(request: api.IBatchWriteRequest): number {
    const msg = batchWriteRequestType.fromObject(request);
    return batchWriteRequestType.encode(msg).finish().length;
  }

  function actualRestByteLength(request: api.IBatchWriteRequest): number {
    const encoded = fallbackRest.encodeRequest(
      batchWriteRpc,
      'https',
      'firestore.googleapis.com',
      443,
      request,
      false,
    );
    return Buffer.byteLength(encoded.body, 'utf8');
  }

  function allSuccessResponse(count: number): api.IBatchWriteResponse {
    return mergeResponses(
      Array.from({length: count}, (_, i) => successResponse(i + 1)),
    );
  }

  function allFailedResponse(
    count: number,
    code = Status.ABORTED,
  ): api.IBatchWriteResponse {
    return mergeResponses(
      Array.from({length: count}, () => failedResponse(code)),
    );
  }

  beforeEach(() => {
    firestore = undefined;
    setTimeoutHandler(fn => fn());
  });

  afterEach(async () => {
    setTimeoutHandler(setTimeout);
    if (firestore) {
      await verifyInstance(firestore);
    }
  });

  describe('initial batch splitting (gRPC 10 MiB budget)', () => {
    it('splits 2 x 6 MiB writes into 2 batches', async () => {
      const receivedBatches: api.IBatchWriteRequest[] = [];
      firestore = await createInstance({
        batchWrite: async request => {
          receivedBatches.push(request);
          return response(allSuccessResponse(request.writes!.length));
        },
      });

      const bulkWriter = firestore.bulkWriter({throttling: false});
      const payload1 = Buffer.alloc(6 * 1024 * 1024, 0x61);
      const payload2 = Buffer.alloc(6 * 1024 * 1024, 0x62);

      const p1 = bulkWriter.set(firestore.doc('col/doc1'), {bin: payload1});
      const p2 = bulkWriter.set(firestore.doc('col/doc2'), {bin: payload2});
      await bulkWriter.close();
      await Promise.all([p1, p2]);

      expect(receivedBatches.map(b => b.writes!.length)).to.deep.equal([1, 1]);
      for (const batch of receivedBatches) {
        expect(actualGrpcByteLength(batch)).to.be.at.most(
          MAX_BATCH_PAYLOAD_BYTES,
        );
      }
    });

    it('splits 11 x 1 MiB writes into 2 batches each within 10 MiB', async () => {
      const receivedBatches: api.IBatchWriteRequest[] = [];
      firestore = await createInstance({
        batchWrite: async request => {
          receivedBatches.push(request);
          return response(allSuccessResponse(request.writes!.length));
        },
      });

      const bulkWriter = firestore.bulkWriter({throttling: false});
      const promises: Array<Promise<WriteResult>> = [];
      for (let i = 0; i < 11; i++) {
        const payload = Buffer.alloc(1024 * 1024, i);
        promises.push(
          bulkWriter.set(firestore.doc(`col/doc${i}`), {bin: payload}),
        );
      }
      await bulkWriter.close();
      await Promise.all(promises);

      expect(receivedBatches.length).to.equal(2);
      expect(receivedBatches.map(b => b.writes!.length)).to.deep.equal([9, 2]);
      for (const batch of receivedBatches) {
        expect(actualGrpcByteLength(batch)).to.be.at.most(
          MAX_BATCH_PAYLOAD_BYTES,
        );
      }
    });

    it('keeps 20 small writes in a single batch', async () => {
      const receivedBatchSizes: number[] = [];
      firestore = await createInstance({
        batchWrite: async request => {
          receivedBatchSizes.push(request.writes!.length);
          return response(allSuccessResponse(request.writes!.length));
        },
      });

      const bulkWriter = firestore.bulkWriter({throttling: false});
      const promises: Array<Promise<WriteResult>> = [];
      for (let i = 0; i < 20; i++) {
        promises.push(
          bulkWriter.set(firestore.doc(`col/small${i}`), {idx: i, tag: 'ok'}),
        );
      }
      await bulkWriter.close();
      await Promise.all(promises);

      expect(receivedBatchSizes).to.deep.equal([20]);
    });

    it('splits at exact _setMaxBatchByteSize boundary and validates empty batch', async () => {
      const receivedBatchSizes: number[] = [];
      firestore = await createInstance({
        batchWrite: async request => {
          receivedBatchSizes.push(request.writes!.length);
          return response(allSuccessResponse(request.writes!.length));
        },
      });

      const docA = firestore.doc('col/docA');
      const docB = firestore.doc('col/docB');
      const docC = firestore.doc('col/docC');
      const dataA = {text: 'a'.repeat(100)};
      const dataB = {text: 'b'.repeat(100)};
      const dataC = {text: 'c'.repeat(100)};

      const base = estimateBatchRequestBaseByteSize(firestore);
      const sizeA = estimatePreparedWriteByteSize(
        prepareSetWrite(docA, dataA, undefined, false),
        firestore,
      );
      const sizeB = estimatePreparedWriteByteSize(
        prepareSetWrite(docB, dataB, undefined, false),
        firestore,
      );

      const bulkWriter = firestore.bulkWriter({throttling: false});
      // Budget fits docA + docB exactly, forcing docC into a second batch.
      bulkWriter._setMaxBatchByteSize(base + sizeA + sizeB);

      const pA = bulkWriter.set(docA, dataA);
      expect(() => bulkWriter._setMaxBatchByteSize(1024)).to.throw(
        'BulkCommitBatch should be empty',
      );
      const pB = bulkWriter.set(docB, dataB);
      // Exact byte capacity (byteSize === _maxBatchByteSize) must auto-flush
      // immediately before any subsequent op or flush()/close().
      await new Promise(resolve => setImmediate(resolve));
      expect(receivedBatchSizes).to.deep.equal([2]);
      await Promise.all([pA, pB]);

      const pC = bulkWriter.set(docC, dataC);
      await bulkWriter.close();
      await pC;

      expect(receivedBatchSizes).to.deep.equal([2, 1]);
    });
  });

  describe('retry batch splitting and batch size clamping', () => {
    it('splits retried writes at 10 MiB even when count < RETRY_MAX_BATCH_SIZE', async () => {
      const receivedBatches: api.IBatchWriteRequest[] = [];
      let attempt = 0;
      firestore = await createInstance({
        batchWrite: async request => {
          receivedBatches.push(request);
          attempt++;
          // Fail the first two initial batches (3 x 3 MiB each) with ABORTED.
          if (attempt <= 2) {
            return response(allFailedResponse(request.writes!.length));
          }
          return response(allSuccessResponse(request.writes!.length));
        },
      });

      const bulkWriter = firestore.bulkWriter({throttling: false});
      const promises: Array<Promise<WriteResult>> = [];
      for (let i = 0; i < 6; i++) {
        promises.push(
          bulkWriter.set(firestore.doc(`col/retry3m_${i}`), {
            bin: Buffer.alloc(3 * 1024 * 1024, i),
          }),
        );
      }
      await bulkWriter.close();
      await Promise.all(promises);

      // 2 initial batches of 3 (9 MiB each), then 2 retry batches of 3 (9 MiB each).
      expect(receivedBatches.map(b => b.writes!.length)).to.deep.equal([
        3, 3, 3, 3,
      ]);
      for (const batch of receivedBatches) {
        expect(actualGrpcByteLength(batch)).to.be.at.most(
          MAX_BATCH_PAYLOAD_BYTES,
        );
      }
    });

    it('clamps retry batch size to Math.min(_maxBatchSize, RETRY_MAX_BATCH_SIZE)', async () => {
      const receivedBatchSizes: number[] = [];
      const failedOnce = new Set<string>();
      firestore = await createInstance({
        batchWrite: async request => {
          receivedBatchSizes.push(request.writes!.length);
          const results = request.writes!.map(w => {
            const name = w.update!.name!;
            if (!failedOnce.has(name)) {
              failedOnce.add(name);
              return failedResponse(Status.ABORTED);
            }
            return successResponse(1);
          });
          return response(mergeResponses(results));
        },
      });

      const fs = firestore;
      const bulkWriter = fs.bulkWriter({throttling: false});
      bulkWriter._setMaxBatchSize(1);

      const promises = [0, 1, 2].map(i =>
        bulkWriter.set(fs.doc(`col/clamp${i}`), {v: i}),
      );
      // Verify retries auto-flush immediately while _pendingFlushCount === 0
      // (before close()). Inflating retry maxBatchSize to RETRY_MAX_BATCH_SIZE
      // (10) would leave all 3 retried ops unflushed in _bulkCommitBatch.
      await new Promise(resolve => setImmediate(resolve));
      expect(receivedBatchSizes).to.deep.equal([1, 1, 1, 1, 1, 1]);
      await Promise.all(promises);
      await bulkWriter.close();

      // Must never inflate batch size from 1 to RETRY_MAX_BATCH_SIZE (10).
      expect(receivedBatchSizes).to.deep.equal([1, 1, 1, 1, 1, 1]);
    });

    it('preserves RETRY_MAX_BATCH_SIZE after same-doc conflict flush during retry', async () => {
      const receivedBatchSizes: number[] = [];
      const batch1Gate = new Deferred<void>();
      const batch2Gate = new Deferred<void>();
      let callIndex = 0;

      firestore = await createInstance({
        batchWrite: async request => {
          const idx = callIndex++;
          receivedBatchSizes.push(request.writes!.length);
          if (idx === 0) {
            await batch1Gate.promise;
            return response(allFailedResponse(request.writes!.length));
          }
          if (idx === 1) {
            await batch2Gate.promise;
            // Fail only doc0 (index 0) so no subsequent retry op re-clamps
            // maxBatchSize after the same-doc conflict pre-add flush.
            const results = request.writes!.map((_, i) =>
              i === 0 ? failedResponse(Status.ABORTED) : successResponse(i + 1),
            );
            return response(mergeResponses(results));
          }
          return response(allSuccessResponse(request.writes!.length));
        },
      });

      const bulkWriter = firestore.bulkWriter({throttling: false});

      // Keep _pendingFlushCount === 0 (do not call close() yet):
      // batch 1 ([doc0_first]) flushes on same-doc conflict with doc0_second,
      // and batch 2 ([doc0_second, pad1..pad19], size 20) auto-flushes at
      // MAX_BATCH_SIZE.
      const p0First = bulkWriter.set(firestore.doc('col/doc0'), {v: 'first'});
      const p0Second = bulkWriter.set(firestore.doc('col/doc0'), {v: 'second'});
      const padPromises: Array<Promise<WriteResult>> = [];
      for (let i = 1; i <= 19; i++) {
        padPromises.push(bulkWriter.set(firestore.doc(`col/pad${i}`), {v: i}));
      }

      // Fail batch 1 first so doc0_first sits in the retry batch, then settle
      // batch 2 so doc0_second triggers a same-doc conflict pre-add flush of
      // [doc0_first] and lands alone in a fresh _bulkCommitBatch.
      batch1Gate.resolve();
      await new Promise(resolve => setImmediate(resolve));
      batch2Gate.resolve();
      await Promise.all([p0First, ...padPromises]);
      expect(receivedBatchSizes).to.deep.equal([1, 20, 1]);

      // Enqueue 10 fresh non-retry ops without calling close(): the batch
      // holding retried doc0_second must auto-flush at RETRY_MAX_BATCH_SIZE
      // (10), leaving fresh9 pending.
      const freshPromises: Array<Promise<WriteResult>> = [];
      for (let i = 0; i < 10; i++) {
        freshPromises.push(
          bulkWriter.set(firestore.doc(`col/fresh${i}`), {v: i}),
        );
      }
      await new Promise(resolve => setImmediate(resolve));
      expect(receivedBatchSizes).to.deep.equal([1, 20, 1, 10]);

      await bulkWriter.close();
      await Promise.all([p0Second, ...freshPromises]);
      expect(receivedBatchSizes).to.deep.equal([1, 20, 1, 10, 1]);
    });

    it('preserves RETRY_MAX_BATCH_SIZE after byte-overflow flush during retry', async () => {
      const receivedBatchSizes: number[] = [];
      const batch1Gate = new Deferred<void>();
      const batch2Gate = new Deferred<void>();
      let callIndex = 0;

      firestore = await createInstance({
        batchWrite: async request => {
          const idx = callIndex++;
          receivedBatchSizes.push(request.writes!.length);
          if (idx === 0) {
            await batch1Gate.promise;
            return response(allFailedResponse(request.writes!.length));
          }
          if (idx === 1) {
            await batch2Gate.promise;
            // Fail only big2 (index 0) so no subsequent retry op re-clamps
            // maxBatchSize after the byte-overflow pre-add flush.
            const results = request.writes!.map((_, i) =>
              i === 0 ? failedResponse(Status.ABORTED) : successResponse(i + 1),
            );
            return response(mergeResponses(results));
          }
          return response(allSuccessResponse(request.writes!.length));
        },
      });

      const bulkWriter = firestore.bulkWriter({throttling: false});
      // 5000 B budget: big1 (2600 B) + big2 (2600 B) overflows, while
      // big2 (2600 B) + 19 small docs (~70 B each) fits under 5000 B so
      // batch 2 auto-flushes at MAX_BATCH_SIZE (20) with _pendingFlushCount === 0.
      bulkWriter._setMaxBatchByteSize(5000);

      const pBig1 = bulkWriter.set(firestore.doc('col/big1'), {
        data: Buffer.alloc(2600, 0x31),
      });
      const pBig2 = bulkWriter.set(firestore.doc('col/big2'), {
        data: Buffer.alloc(2600, 0x32),
      });
      const padPromises: Array<Promise<WriteResult>> = [];
      for (let i = 1; i <= 19; i++) {
        padPromises.push(bulkWriter.set(firestore.doc(`col/s${i}`), {n: i}));
      }

      // Fail batch 1 ([big1]) first, then settle batch 2 ([big2, s1..s19]) so
      // big2 triggers a byte-overflow pre-add flush of [big1] and lands alone
      // in a fresh _bulkCommitBatch.
      batch1Gate.resolve();
      await new Promise(resolve => setImmediate(resolve));
      batch2Gate.resolve();
      await Promise.all([pBig1, ...padPromises]);
      expect(receivedBatchSizes).to.deep.equal([1, 20, 1]);

      // Enqueue 10 fresh non-retry small ops without calling close(): big2 +
      // 10 small ops fits well under 5000 B, so the batch must auto-flush at
      // RETRY_MAX_BATCH_SIZE (10), leaving fresh9 pending.
      const freshPromises: Array<Promise<WriteResult>> = [];
      for (let i = 0; i < 10; i++) {
        freshPromises.push(
          bulkWriter.set(firestore.doc(`col/fresh${i}`), {n: i}),
        );
      }
      await new Promise(resolve => setImmediate(resolve));
      expect(receivedBatchSizes).to.deep.equal([1, 20, 1, 10]);

      await bulkWriter.close();
      await Promise.all([pBig2, ...freshPromises]);
      expect(receivedBatchSizes).to.deep.equal([1, 20, 1, 10, 1]);
    });

    it('flushes retries of a pre-flushed byte-overflow batch during close()', async () => {
      setTimeoutHandler(setImmediate);
      const batch1Gate = new Deferred<void>();
      const receivedBatchSizes: number[] = [];
      let callIndex = 0;

      firestore = await createInstance({
        batchWrite: async request => {
          const idx = callIndex++;
          receivedBatchSizes.push(request.writes!.length);
          if (idx === 0) {
            // Delay batch 1 so batch 2 finishes first, then fail batch 1.
            await batch1Gate.promise;
            return response(allFailedResponse(request.writes!.length));
          }
          if (idx === 1) {
            batch1Gate.resolve();
            return response(allSuccessResponse(request.writes!.length));
          }
          return response(allSuccessResponse(request.writes!.length));
        },
      });

      const bulkWriter = firestore.bulkWriter({throttling: false});
      // doc1 is pre-flushed when doc2 overflows 10 MiB before close() is called.
      const p1 = bulkWriter.set(firestore.doc('col/pre1'), {
        bin: Buffer.alloc(6 * 1024 * 1024, 0x41),
      });
      const p2 = bulkWriter.set(firestore.doc('col/pre2'), {
        bin: Buffer.alloc(6 * 1024 * 1024, 0x42),
      });

      await bulkWriter.close();
      await Promise.all([p1, p2]);
      expect(receivedBatchSizes).to.deep.equal([1, 1, 1]);
    });

    it('keeps active retry batch clamped at RETRY_MAX_BATCH_SIZE when non-retry ops join', async () => {
      setTimeoutHandler(setImmediate);
      const receivedBatchSizes: number[] = [];
      let initialBatchSeen = false;

      firestore = await createInstance({
        batchWrite: async request => {
          receivedBatchSizes.push(request.writes!.length);
          if (!initialBatchSeen) {
            initialBatchSeen = true;
            // Fail only doc 0 so it sits alone in an active retry batch
            // (maxBatchSize = 10), while docs 1..19 resolve.
            return response(
              mergeResponses([
                failedResponse(Status.ABORTED),
                ...Array.from({length: 19}, (_, i) => successResponse(i + 1)),
              ]),
            );
          }
          return response(allSuccessResponse(request.writes!.length));
        },
      });

      const bulkWriter = firestore.bulkWriter({throttling: false});
      // Enqueue 20 writes to auto-flush batch 1 before close() is called.
      const initPromises: Array<Promise<WriteResult>> = [];
      for (let i = 0; i < 20; i++) {
        initPromises.push(
          bulkWriter.set(firestore.doc(`col/init${i}`), {seq: i}),
        );
      }
      // Wait for docs 1..19 to settle so doc 0 has been re-enqueued into the
      // open retry batch before new non-retry writes arrive.
      await Promise.all(initPromises.slice(1));

      // Enqueue 15 fresh non-retry writes; 9 join the active retry batch to
      // flush at RETRY_MAX_BATCH_SIZE (10), and the remaining 6 flush on close.
      const freshPromises: Array<Promise<WriteResult>> = [];
      for (let i = 0; i < 15; i++) {
        freshPromises.push(
          bulkWriter.set(firestore.doc(`col/fresh${i}`), {seq: i}),
        );
      }

      await bulkWriter.close();
      await Promise.all([initPromises[0], ...freshPromises]);

      // Batch of 6 (no backoff) dispatches immediately; retry batch of 10
      // (contains retried init0) dispatches after backoff delay (setImmediate).
      expect(receivedBatchSizes).to.deep.equal([20, 6, 10]);
    });

    it('resets flush tracking after flush() and handles concurrent flush() + close()', async () => {
      setTimeoutHandler(setImmediate);
      const receivedBatchSizes: number[] = [];
      const batch1Gate = new Deferred<void>();
      let phase: 'reset' | 'concurrent' = 'reset';
      let concurrentCallIndex = 0;

      firestore = await createInstance({
        batchWrite: async request => {
          receivedBatchSizes.push(request.writes!.length);
          if (phase === 'concurrent') {
            const idx = concurrentCallIndex++;
            if (idx === 0) {
              await batch1Gate.promise;
              return response(allFailedResponse(request.writes!.length));
            }
            if (idx === 1) {
              batch1Gate.resolve();
              return response(allSuccessResponse(request.writes!.length));
            }
          }
          return response(allSuccessResponse(request.writes!.length));
        },
      });

      const bulkWriter = firestore.bulkWriter({throttling: false});

      // Phase 1: flush() a single write, then verify subsequent 20 writes batch
      // normally into a single 20-op batch (not flushed 1-by-1).
      const firstPromise = bulkWriter.set(firestore.doc('col/flushFirst'), {
        n: 0,
      });
      await bulkWriter.flush();
      await firstPromise;
      expect(receivedBatchSizes).to.deep.equal([1]);

      const batchOf20Promises: Array<Promise<WriteResult>> = [];
      for (let i = 0; i < 20; i++) {
        batchOf20Promises.push(
          bulkWriter.set(firestore.doc(`col/postFlush${i}`), {n: i}),
        );
      }
      // Enqueue 1 partial write in the next batch before batch 2 completes;
      // if _pendingFlushCount were not decremented back to 0, batch 2's
      // _sendBatch would spuriously flush postA alone before postB arrives.
      const postA = bulkWriter.set(firestore.doc('col/postA'), {n: 'a'});
      await Promise.all(batchOf20Promises);
      await new Promise(resolve => setImmediate(resolve));
      expect(receivedBatchSizes).to.deep.equal([1, 20]);

      const postB = bulkWriter.set(firestore.doc('col/postB'), {n: 'b'});
      await bulkWriter.flush();
      await Promise.all([postA, postB]);
      expect(receivedBatchSizes).to.deep.equal([1, 20, 2]);

      // Phase 2: issue concurrent flush() and close() while a pre-flushed
      // byte-overflow batch fails and retries.
      phase = 'concurrent';
      const p1 = bulkWriter.set(firestore.doc('col/conc1'), {
        bin: Buffer.alloc(6 * 1024 * 1024, 0x31),
      });
      const p2 = bulkWriter.set(firestore.doc('col/conc2'), {
        bin: Buffer.alloc(6 * 1024 * 1024, 0x32),
      });

      const flushPromise = bulkWriter.flush();
      const closePromise = bulkWriter.close();
      await Promise.all([flushPromise, closePromise, p1, p2]);

      expect(receivedBatchSizes).to.deep.equal([1, 20, 2, 1, 1, 1]);
    });
  });

  describe('solo-operation rule (>10 MiB single write)', () => {
    it('sends a 16 MiB write solo on initial send, on retry, and resolves flush()/close()', async () => {
      const receivedBatchSizes: number[] = [];
      let attempt = 0;
      firestore = await createInstance({
        batchWrite: async request => {
          receivedBatchSizes.push(request.writes!.length);
          attempt++;
          if (attempt === 1) {
            return response(allFailedResponse(1));
          }
          return response(allSuccessResponse(1));
        },
      });

      const bulkWriter = firestore.bulkWriter({throttling: false});
      const hugePayload = Buffer.alloc(16 * 1024 * 1024, 0x7a);
      const writePromise = bulkWriter.set(firestore.doc('col/enterprise16m'), {
        blob: hugePayload,
      });

      await bulkWriter.flush();
      const result = await writePromise;
      expect(result.writeTime.isEqual(new Timestamp(1, 0))).to.be.true;
      await bulkWriter.close();

      expect(receivedBatchSizes).to.deep.equal([1, 1]);
    });

    it('does not hang when a buffered >10 MiB write is marked flushed and retries', async () => {
      setTimeoutHandler(setImmediate);
      const receivedBatchSizes: number[] = [];
      let hugeAttempts = 0;
      firestore = await createInstance({
        batchWrite: async request => {
          receivedBatchSizes.push(request.writes!.length);
          const docName = request.writes![0].update!.name!;
          if (docName.endsWith('/buffered16m')) {
            hugeAttempts++;
            if (hugeAttempts === 1) {
              return response(allFailedResponse(1));
            }
          }
          return response(allSuccessResponse(request.writes!.length));
        },
      });

      const bulkWriter = firestore.bulkWriter({throttling: false});
      bulkWriter._setMaxPendingOpCount(1);

      const p1 = bulkWriter.set(firestore.doc('col/first'), {k: 'v'});
      // Second op is buffered because maxPendingOpCount is 1, then marked
      // flushed by close().
      const p2 = bulkWriter.set(firestore.doc('col/buffered16m'), {
        blob: Buffer.alloc(16 * 1024 * 1024, 0x55),
      });
      expect(bulkWriter._getBufferedOperationsCount()).to.equal(1);

      await bulkWriter.close();
      await Promise.all([p1, p2]);

      expect(hugeAttempts).to.equal(2);
      expect(receivedBatchSizes).to.deep.equal([1, 1, 1]);
    });

    it('isolates a >10 MiB write sandwiched between small writes into 3 batches', async () => {
      const receivedBatches: api.IBatchWriteRequest[] = [];
      firestore = await createInstance({
        batchWrite: async request => {
          receivedBatches.push(request);
          return response(allSuccessResponse(request.writes!.length));
        },
      });

      const bulkWriter = firestore.bulkWriter({throttling: false});
      const p1 = bulkWriter.set(firestore.doc('col/small1'), {tag: 'before'});
      const p2 = bulkWriter.set(firestore.doc('col/mid16m'), {
        blob: Buffer.alloc(16 * 1024 * 1024, 0x6d),
      });
      const p3 = bulkWriter.set(firestore.doc('col/small2'), {tag: 'after'});

      await bulkWriter.close();
      await Promise.all([p1, p2, p3]);

      expect(receivedBatches.map(b => b.writes!.length)).to.deep.equal([
        1, 1, 1,
      ]);
      expect(
        receivedBatches.map(b => b.writes![0].update!.name!.split('/').pop()),
      ).to.deep.equal(['small1', 'mid16m', 'small2']);
      expect(actualGrpcByteLength(receivedBatches[0])).to.be.at.most(
        MAX_BATCH_PAYLOAD_BYTES,
      );
      expect(actualGrpcByteLength(receivedBatches[2])).to.be.at.most(
        MAX_BATCH_PAYLOAD_BYTES,
      );
    });
  });

  describe('lazy projectId safety', () => {
    it('enqueues writes with DocumentReference fields before projectId is initialized', async () => {
      const receivedRequests: api.IBatchWriteRequest[] = [];
      let getProjectIdCalls = 0;

      const lazyFirestore = new Firestore({ssl: false});
      lazyFirestore['_clientPool'] = new ClientPool<GapicClient>(
        /* concurrentRequestLimit= */ 1,
        /* maxIdleClients= */ 0,
        () =>
          ({
            getProjectId: async () => {
              getProjectIdCalls++;
              return 'lazy-detected-project';
            },
            batchWrite: async (request: api.IBatchWriteRequest) => {
              receivedRequests.push(request);
              return response(allSuccessResponse(request.writes!.length));
            },
            close: () => Promise.resolve(),
          }) as unknown as GapicClient,
      );
      firestore = lazyFirestore;

      // Confirm projectId has NOT been initialized yet.
      expect(lazyFirestore._initializedProjectId).to.be.undefined;

      const bulkWriter = lazyFirestore.bulkWriter({throttling: false});
      const targetRef = lazyFirestore.doc('targets/t1');

      const p1 = bulkWriter.set(lazyFirestore.doc('col/lazy1'), {
        refField: targetRef,
        refs: FieldValue.arrayUnion(targetRef),
      });
      const p2 = bulkWriter.update(lazyFirestore.doc('col/lazy2'), {
        'nested.ref': targetRef,
      });
      const p3 = bulkWriter.create(lazyFirestore.doc('col/lazy3'), {
        nested: {ref: targetRef},
      });
      const p4 = bulkWriter.delete(lazyFirestore.doc('col/lazy4'));

      // Enqueuing must not synchronously trigger getProjectId().
      expect(getProjectIdCalls).to.equal(0);

      await bulkWriter.close();
      await Promise.all([p1, p2, p3, p4]);

      expect(getProjectIdCalls).to.equal(1);
      expect(receivedRequests.length).to.equal(1);
      expect(receivedRequests[0].database).to.equal(
        'projects/lazy-detected-project/databases/(default)',
      );
      expect(
        receivedRequests[0].writes![0].update!.fields!.refField.referenceValue,
      ).to.equal(
        'projects/lazy-detected-project/databases/(default)/documents/targets/t1',
      );
      expect(
        receivedRequests[0].writes![0].updateTransforms![0]
          .appendMissingElements!.values![0].referenceValue,
      ).to.equal(
        'projects/lazy-detected-project/databases/(default)/documents/targets/t1',
      );
    });

    it('reuses cached materialized write on retry when enqueued before projectId is initialized', async () => {
      const receivedRequests: api.IBatchWriteRequest[] = [];
      let getProjectIdCalls = 0;
      let attempt = 0;

      const lazyFirestore = new Firestore({ssl: false});
      lazyFirestore['_clientPool'] = new ClientPool<GapicClient>(
        /* concurrentRequestLimit= */ 1,
        /* maxIdleClients= */ 0,
        () =>
          ({
            getProjectId: async () => {
              getProjectIdCalls++;
              return 'lazy-retry-project';
            },
            batchWrite: async (request: api.IBatchWriteRequest) => {
              receivedRequests.push(request);
              attempt++;
              if (attempt === 1) {
                return response(allFailedResponse(request.writes!.length));
              }
              return response(allSuccessResponse(request.writes!.length));
            },
            close: () => Promise.resolve(),
          }) as unknown as GapicClient,
      );
      firestore = lazyFirestore;

      expect(lazyFirestore._initializedProjectId).to.be.undefined;

      const bulkWriter = lazyFirestore.bulkWriter({throttling: false});
      const targetRef = lazyFirestore.doc('targets/retryTarget');
      const p = bulkWriter.set(lazyFirestore.doc('col/lazyRetry'), {
        refField: targetRef,
        refs: FieldValue.arrayUnion(targetRef),
      });

      expect(getProjectIdCalls).to.equal(0);

      await bulkWriter.close();
      await p;

      expect(getProjectIdCalls).to.equal(1);
      expect(receivedRequests.length).to.equal(2);
      // Second invocation of toPendingWriteOp must hit the cached api.IWrite.
      expect(receivedRequests[1].writes![0]).to.equal(
        receivedRequests[0].writes![0],
      );
      expect(
        receivedRequests[1].writes![0].update!.fields!.refField.referenceValue,
      ).to.equal(
        'projects/lazy-retry-project/databases/(default)/documents/targets/retryTarget',
      );
    });

    it('enforces preferRest: true JSON byte budget with uninitialized projectId and DocumentReference fields', async () => {
      const receivedRequests: api.IBatchWriteRequest[] = [];
      let getProjectIdCalls = 0;

      const lazyRestFirestore = new Firestore({ssl: false, preferRest: true});
      lazyRestFirestore['_clientPool'] = new ClientPool<GapicClient>(
        /* concurrentRequestLimit= */ 1,
        /* maxIdleClients= */ 0,
        () =>
          ({
            getProjectId: async () => {
              getProjectIdCalls++;
              return 'lazy-rest-project';
            },
            batchWrite: async (request: api.IBatchWriteRequest) => {
              receivedRequests.push(request);
              return response(allSuccessResponse(request.writes!.length));
            },
            close: () => Promise.resolve(),
          }) as unknown as GapicClient,
      );
      firestore = lazyRestFirestore;

      expect(lazyRestFirestore._initializedProjectId).to.be.undefined;

      const bulkWriter = lazyRestFirestore.bulkWriter({throttling: false});
      const targetRef = lazyRestFirestore.doc('targets/restTarget');
      // 4.5 MiB binary -> ~6.0 MiB Base64 each under REST JSON -> must split into 2 batches.
      const binSize = Math.floor(4.5 * 1024 * 1024);

      const p1 = bulkWriter.set(lazyRestFirestore.doc('col/lazyRest1'), {
        nested: {ref: targetRef},
        refs: FieldValue.arrayUnion(targetRef),
        bin: Buffer.alloc(binSize, 0x21),
      });
      const p2 = bulkWriter.set(lazyRestFirestore.doc('col/lazyRest2'), {
        ref: targetRef,
        bin: Buffer.alloc(binSize, 0x22),
      });

      // Enqueuing must leave projectId uninitialized and not call getProjectId().
      expect(lazyRestFirestore._initializedProjectId).to.be.undefined;
      expect(getProjectIdCalls).to.equal(0);

      await bulkWriter.close();
      await Promise.all([p1, p2]);

      expect(getProjectIdCalls).to.be.at.least(1);
      expect(receivedRequests.map(r => r.writes!.length)).to.deep.equal([1, 1]);
      expect(receivedRequests[0].database).to.equal(
        'projects/lazy-rest-project/databases/(default)',
      );
      expect(
        receivedRequests[0].writes![0].update!.fields!.nested.mapValue!.fields!
          .ref.referenceValue,
      ).to.equal(
        'projects/lazy-rest-project/databases/(default)/documents/targets/restTarget',
      );
      expect(
        receivedRequests[1].writes![0].update!.fields!.ref.referenceValue,
      ).to.equal(
        'projects/lazy-rest-project/databases/(default)/documents/targets/restTarget',
      );
      for (const req of receivedRequests) {
        expect(actualRestByteLength(req)).to.be.at.most(
          MAX_BATCH_PAYLOAD_BYTES,
        );
      }
    });
  });

  describe('FirestoreDataConverter and single-pass preparation', () => {
    it('calls stateful toFirestore() exactly once across initial send and retry', async () => {
      const receivedRequests: api.IBatchWriteRequest[] = [];
      let attempt = 0;
      firestore = await createInstance({
        batchWrite: async request => {
          receivedRequests.push(request);
          attempt++;
          if (attempt === 1) {
            return response(allFailedResponse(request.writes!.length));
          }
          return response(allSuccessResponse(request.writes!.length));
        },
      });

      let toFirestoreCount = 0;
      const statefulConverter = {
        toFirestore(model: {name: string}): DocumentData {
          toFirestoreCount++;
          return {name: model.name, invocation: toFirestoreCount};
        },
        fromFirestore(): {name: string} {
          return {name: ''};
        },
      };

      const bulkWriter = firestore.bulkWriter({throttling: false});
      const ref1 = firestore.doc('col/conv1').withConverter(statefulConverter);
      const ref2 = firestore.doc('col/conv2').withConverter(statefulConverter);

      const p1 = bulkWriter.set(ref1, {name: 'alpha'});
      const p2 = bulkWriter.create(ref2, {name: 'beta'});
      expect(toFirestoreCount).to.equal(2);

      await bulkWriter.close();
      await Promise.all([p1, p2]);

      // Must NOT re-invoke toFirestore() on initial commit or retry.
      expect(toFirestoreCount).to.equal(2);
      expect(receivedRequests.length).to.equal(2);
      expect(receivedRequests[0]).to.deep.equal(receivedRequests[1]);
      expect(
        receivedRequests[1].writes![0].update!.fields!.invocation.integerValue,
      ).to.equal(1);
      expect(
        receivedRequests[1].writes![1].update!.fields!.invocation.integerValue,
      ).to.equal(2);
    });

    it('throws synchronously on invalid input without flushing prior batch', async () => {
      const receivedBatches: api.IBatchWriteRequest[] = [];
      firestore = await createInstance({
        batchWrite: async request => {
          receivedBatches.push(request);
          return response(allSuccessResponse(request.writes!.length));
        },
      });

      const fs = firestore;
      const bulkWriter = fs.bulkWriter({throttling: false});
      const p1 = bulkWriter.set(fs.doc('col/valid1'), {ok: 'first'});
      expect(receivedBatches.length).to.equal(0);

      // Invalid inputs across set, create, update, and delete (even on the same
      // doc path as valid1) must throw synchronously without flushing valid1.
      expect(() =>
        bulkWriter.set(fs.doc('col/valid1'), {bad: undefined}),
      ).to.throw(/Cannot use "undefined"/);
      expect(() =>
        bulkWriter.create(fs.doc('col/valid1'), {
          del: FieldValue.delete(),
        }),
      ).to.throw(/FieldValue\.delete\(\)/);
      expect(() => bulkWriter.update(fs.doc('col/valid1'), {})).to.throw(
        /At least one field must be updated/,
      );
      expect(() =>
        bulkWriter.delete(fs.doc('col/valid1'), {
          exists: 'nope',
        } as InvalidApiUsage),
      ).to.throw(/"exists" is not a boolean/);

      // Prior batch must still NOT have been flushed.
      expect(receivedBatches.length).to.equal(0);

      const p2 = bulkWriter.set(firestore.doc('col/valid2'), {ok: 'second'});
      await bulkWriter.close();
      await Promise.all([p1, p2]);

      // Both valid writes land together in a single batch.
      expect(receivedBatches.length).to.equal(1);
      expect(receivedBatches[0].writes!.length).to.equal(2);
    });

    it('excludes unmerged large fields from byte budget when mergeFields is used', async () => {
      const receivedBatchSizes: number[] = [];
      firestore = await createInstance({
        batchWrite: async request => {
          receivedBatchSizes.push(request.writes!.length);
          return response(allSuccessResponse(request.writes!.length));
        },
      });

      const bulkWriter = firestore.bulkWriter({throttling: false});
      const p1 = bulkWriter.set(
        firestore.doc('col/merge1'),
        {keep: 'small-a', dropped: Buffer.alloc(6 * 1024 * 1024, 0x11)},
        {mergeFields: ['keep']},
      );
      const p2 = bulkWriter.set(
        firestore.doc('col/merge2'),
        {keep: 'small-b', dropped: Buffer.alloc(6 * 1024 * 1024, 0x22)},
        {mergeFields: ['keep']},
      );

      await bulkWriter.close();
      await Promise.all([p1, p2]);

      // Without pre-sizing mergeFields filtering, 2 x 6 MiB would split into 2 batches.
      expect(receivedBatchSizes).to.deep.equal([2]);
    });
  });

  describe('preferRest: true REST JSON wire budget', () => {
    it('splits dense primitive arrays under REST JSON budget (while gRPC batches together)', async () => {
      // 10,000 ints: ~39 KiB each (~78 KiB for 2 writes) in protobuf (fits in
      // 250 KiB), but ~205 KiB each (~410 KiB for 2 writes) in Proto3 JSON
      // (`{"integerValue":"1"},` = 21 B/elem -> 5.25x expansion).
      const maxBatchBytes = 250 * 1024;
      const denseArray = new Array<number>(10000).fill(1);

      const restBatches: api.IBatchWriteRequest[] = [];
      const restFirestore = await createInstance(
        {
          batchWrite: async request => {
            restBatches.push(request);
            return response(allSuccessResponse(request.writes!.length));
          },
        },
        {preferRest: true},
      );
      firestore = restFirestore;

      const restWriter = restFirestore.bulkWriter({throttling: false});
      restWriter._setMaxBatchByteSize(maxBatchBytes);
      const rp1 = restWriter.set(restFirestore.doc('col/arr1'), {
        nums: denseArray,
      });
      const rp2 = restWriter.set(restFirestore.doc('col/arr2'), {
        nums: denseArray,
      });
      await restWriter.close();
      await Promise.all([rp1, rp2]);
      await verifyInstance(restFirestore);

      expect(restBatches.map(b => b.writes!.length)).to.deep.equal([1, 1]);
      for (const batch of restBatches) {
        expect(actualRestByteLength(batch)).to.be.at.most(maxBatchBytes);
      }

      // Verify same payload stays in a single batch under gRPC protobuf with
      // the same byte budget (while its REST JSON wire size exceeds it).
      const grpcBatches: api.IBatchWriteRequest[] = [];
      firestore = await createInstance(
        {
          batchWrite: async request => {
            grpcBatches.push(request);
            return response(allSuccessResponse(request.writes!.length));
          },
        },
        {preferRest: false},
      );
      const grpcWriter = firestore.bulkWriter({throttling: false});
      grpcWriter._setMaxBatchByteSize(maxBatchBytes);
      const gp1 = grpcWriter.set(firestore.doc('col/arr1'), {
        nums: denseArray,
      });
      const gp2 = grpcWriter.set(firestore.doc('col/arr2'), {
        nums: denseArray,
      });
      await grpcWriter.close();
      await Promise.all([gp1, gp2]);

      expect(grpcBatches.map(b => b.writes!.length)).to.deep.equal([2]);
      expect(actualGrpcByteLength(grpcBatches[0])).to.be.at.most(maxBatchBytes);
      expect(actualRestByteLength(grpcBatches[0])).to.be.greaterThan(
        maxBatchBytes,
      );
    });

    it('splits large binary Buffers under 10 MiB REST JSON Base64 budget (while gRPC batches together)', async () => {
      // 4.5 MiB binary: 2 x 4.5 MiB = 9.0 MiB in gRPC (fits in 1 batch),
      // but 4.5 MiB * 4/3 = 6.0 MiB Base64 each in REST JSON (splits into 2 batches).
      const buf1 = Buffer.alloc(Math.floor(4.5 * 1024 * 1024), 0xaa);
      const buf2 = Buffer.alloc(Math.floor(4.5 * 1024 * 1024), 0xbb);

      const restBatches: api.IBatchWriteRequest[] = [];
      const restFirestore = await createInstance(
        {
          batchWrite: async request => {
            restBatches.push(request);
            return response(allSuccessResponse(request.writes!.length));
          },
        },
        {preferRest: true},
      );
      firestore = restFirestore;

      const restWriter = restFirestore.bulkWriter({throttling: false});
      const rp1 = restWriter.set(restFirestore.doc('col/bin1'), {data: buf1});
      const rp2 = restWriter.set(restFirestore.doc('col/bin2'), {data: buf2});
      await restWriter.close();
      await Promise.all([rp1, rp2]);
      await verifyInstance(restFirestore);

      expect(restBatches.map(b => b.writes!.length)).to.deep.equal([1, 1]);
      for (const batch of restBatches) {
        expect(actualRestByteLength(batch)).to.be.at.most(
          MAX_BATCH_PAYLOAD_BYTES,
        );
      }

      const grpcBatches: api.IBatchWriteRequest[] = [];
      firestore = await createInstance(
        {
          batchWrite: async request => {
            grpcBatches.push(request);
            return response(allSuccessResponse(request.writes!.length));
          },
        },
        {preferRest: false},
      );
      const grpcWriter = firestore.bulkWriter({throttling: false});
      const gp1 = grpcWriter.set(firestore.doc('col/bin1'), {data: buf1});
      const gp2 = grpcWriter.set(firestore.doc('col/bin2'), {data: buf2});
      await grpcWriter.close();
      await Promise.all([gp1, gp2]);

      expect(grpcBatches.map(b => b.writes!.length)).to.deep.equal([2]);
      expect(actualGrpcByteLength(grpcBatches[0])).to.be.at.most(
        MAX_BATCH_PAYLOAD_BYTES,
      );
    });
  });

  describe('constructor throttling batch size clamping', () => {
    it('clamps initial batch size when initialOpsPerSecond < 20', async () => {
      const clock = sinon.useFakeTimers({
        toFake: ['Date', 'performance'],
      });
      try {
        setTimeoutHandler((fn, timeout) => {
          clock.tick(timeout);
          setImmediate(fn);
        });
        const receivedBatchSizes: number[] = [];
        firestore = await createInstance({
          batchWrite: async request => {
            receivedBatchSizes.push(request.writes!.length);
            return response(allSuccessResponse(request.writes!.length));
          },
        });

        const bulkWriter = firestore.bulkWriter({
          throttling: {initialOpsPerSecond: 5},
        });
        // First 5 writes must auto-flush immediately as a batch of 5 before
        // close() is called (proving initial batch size was clamped from 20).
        const firstBatchPromises: Array<Promise<WriteResult>> = [];
        for (let i = 0; i < 5; i++) {
          firstBatchPromises.push(
            bulkWriter.set(firestore.doc(`col/rate${i}`), {seq: i}),
          );
        }
        await Promise.all(firstBatchPromises);
        expect(receivedBatchSizes).to.deep.equal([5]);

        const restPromises: Array<Promise<WriteResult>> = [];
        for (let i = 5; i < 12; i++) {
          restPromises.push(
            bulkWriter.set(firestore.doc(`col/rate${i}`), {seq: i}),
          );
        }
        await bulkWriter.close();
        await Promise.all(restPromises);

        expect([...receivedBatchSizes].sort((a, b) => b - a)).to.deep.equal([
          5, 5, 2,
        ]);
      } finally {
        clock.restore();
      }
    });

    it('clamps initial batch size when maxOpsPerSecond < 20', async () => {
      const clock = sinon.useFakeTimers({
        toFake: ['Date', 'performance'],
      });
      try {
        setTimeoutHandler((fn, timeout) => {
          clock.tick(timeout);
          setImmediate(fn);
        });
        const receivedBatchSizes: number[] = [];
        firestore = await createInstance({
          batchWrite: async request => {
            receivedBatchSizes.push(request.writes!.length);
            return response(allSuccessResponse(request.writes!.length));
          },
        });

        const bulkWriter = firestore.bulkWriter({
          throttling: {maxOpsPerSecond: 4},
        });
        const firstBatchPromises: Array<Promise<WriteResult>> = [];
        for (let i = 0; i < 4; i++) {
          firstBatchPromises.push(
            bulkWriter.set(firestore.doc(`col/maxrate${i}`), {seq: i}),
          );
        }
        await Promise.all(firstBatchPromises);
        expect(receivedBatchSizes).to.deep.equal([4]);

        const restPromises: Array<Promise<WriteResult>> = [];
        for (let i = 4; i < 9; i++) {
          restPromises.push(
            bulkWriter.set(firestore.doc(`col/maxrate${i}`), {seq: i}),
          );
        }
        await bulkWriter.close();
        await Promise.all(restPromises);

        expect([...receivedBatchSizes].sort((a, b) => b - a)).to.deep.equal([
          4, 4, 1,
        ]);
      } finally {
        clock.restore();
      }
    });
  });

  describe('wire-size estimation accuracy', () => {
    for (const preferRest of [false, true]) {
      it(`matches actual ${preferRest ? 'REST JSON' : 'gRPC Protobuf'} wire size across all Firestore value types`, async () => {
        firestore = await createInstance(undefined, {
          preferRest,
          ignoreUndefinedProperties: true,
        });
        const refTarget = firestore.doc('refs/targetDoc');

        const customProtoSerializable = {
          _protoValueType: 'ProtoValue' as const,
          _toProto(): api.IValue {
            return {
              functionValue: {
                name: 'add',
                args: [
                  {integerValue: '9007199254740993'},
                  {doubleValue: Number.NaN},
                  {bytesValue: Buffer.from([1, 2, 3, 4])},
                  {bytesValue: Buffer.alloc(0)},
                ],
              },
            };
          },
        };
        const customFieldRefSerializable = {
          _protoValueType: 'ProtoValue' as const,
          _toProto(): api.IValue {
            return {fieldReferenceValue: 'nested.field'};
          },
        };
        const customVarRefSerializable = {
          _protoValueType: 'ProtoValue' as const,
          _toProto(): api.IValue {
            return {variableReferenceValue: 'varName'};
          },
        };
        const customPipelineSerializable = {
          _protoValueType: 'ProtoValue' as const,
          _toProto(): api.IValue {
            return {
              pipelineValue: {
                stages: [
                  {
                    name: 'limit',
                    args: [{integerValue: 5}],
                    options: {kind: {stringValue: 'first'}},
                  },
                ],
              },
            };
          },
        };

        const richDocument = {
          ascii: 'hello world',
          // Keep lone high (\ud800) and lone low (\udfff) surrogates separated.
          escaped:
            'quote" slash\\ nl\n tab\t bs\b ff\f cr\r ctrl\u0001 latin\u00e9 loneHi\ud800x loneLo\udfff emoji😀 cjk中文',
          'key"\\\n中文😀': 'non-ascii-key-val',
          boolTrue: true,
          boolFalse: false,
          intZero: 0,
          intPos: 987654321,
          intNeg: -77,
          bigPos: BigInt('9007199254740993'),
          bigNeg: BigInt('-9007199254740993'),
          dbl: 3.14159,
          dblNegZero: -0,
          dblNaN: Number.NaN,
          dblInf: Number.POSITIVE_INFINITY,
          dblNegInf: Number.NEGATIVE_INFINITY,
          nullVal: null,
          ignoredUndef: undefined,
          nestedOnlyUndef: {a: undefined},
          buf: Buffer.from([0, 1, 2, 3, 4, 5, 6]),
          emptyBuf: Buffer.alloc(0),
          u8: new Uint8Array([9, 8, 7]),
          bytesSub0: Bytes.fromUint8Array(new Uint8Array([1, 2, 3]), 0),
          bytesSub5: Bytes.fromUint8Array(new Uint8Array([4, 5, 6, 7]), 5),
          dateVal: new Date(1700000000123),
          dateEpoch: new Date(0),
          tsZero: new Timestamp(0, 0),
          tsMicro: new Timestamp(1700000000, 123456000),
          tsNano: new Timestamp(1700000000, 123456789),
          geo: new GeoPoint(37.422, -122.084),
          geoZero: new GeoPoint(0, 0),
          docRef: refTarget,
          vec: new VectorValue([1.5, 2.5, -3.25]),
          emptyVec: new VectorValue([]),
          minKey: MinKey.instance(),
          maxKey: MaxKey.instance(),
          regex: new RegexValue('^abc.*$', 'im'),
          oid: new BsonObjectId('507f1f77bcf86cd799439011'),
          i32: new Int32Value(-12345),
          dec: new Decimal128Value('123.456'),
          bsonTs: new BsonTimestamp(1700000000, 42),
          arr: [1, 'two', null, true, undefined, {nested: [10, 20]}],
          emptyArr: [],
          map: {alpha: 1, beta: {gamma: 'deep'}},
          emptyMap: {},
          tsTransform: FieldValue.serverTimestamp(),
          incTransform: FieldValue.increment(5),
          minTransform: FieldValue.minimum(1.5),
          maxTransform: FieldValue.maximum(-10),
          arrUnion: FieldValue.arrayUnion('x', refTarget, 42),
          arrRemove: FieldValue.arrayRemove(Buffer.from([1, 2])),
          protoFn: customProtoSerializable,
          protoFieldRef: customFieldRefSerializable,
          protoVarRef: customVarRefSerializable,
          protoPipe: customPipelineSerializable,
        };

        const doc1 = firestore.doc('col/rich"中文😀1');
        const doc2 = firestore.doc('col/rich2');
        const doc3 = firestore.doc('col/rich3');
        const doc4 = firestore.doc('col/rich4');
        const doc5 = firestore.doc('col/rich5');
        const doc6 = firestore.doc('col/rich6');
        const doc7 = firestore.doc('col/rich7');
        const doc8 = firestore.doc('col/rich8');

        const updateArgs = [
          doc3,
          {
            'a.b.c': 1,
            'a.b.d': 'hi',
            'nested.undef': {c: undefined},
            'x.y': FieldValue.serverTimestamp(),
            delField: FieldValue.delete(),
          },
        ] as unknown as IArguments;

        const varargsUpdate = [
          doc6,
          'k1',
          'v1',
          new FieldPath('nested', 'k2'),
          42,
          {lastUpdateTime: new Timestamp(1700000000, 0)},
        ] as unknown as IArguments;

        const preparedWrites = [
          prepareCreateWrite(doc1, richDocument, true),
          prepareSetWrite(
            doc2,
            {
              keep: 'ok',
              del: FieldValue.delete(),
              nested: {dropMe: FieldValue.delete(), keepMe: 'kept'},
              ts: FieldValue.serverTimestamp(),
            },
            {merge: true},
            true,
          ),
          prepareUpdateWrite(
            'update',
            updateArgs,
            doc3,
            updateArgs[1],
            [],
            true,
          ),
          prepareUpdateWrite(
            'update',
            varargsUpdate,
            doc6,
            varargsUpdate[1],
            Array.prototype.slice.call(varargsUpdate, 2),
            true,
          ),
          prepareSetWrite(doc7, {}, undefined, true),
          prepareSetWrite(doc8, {ignored: 'val'}, {mergeFields: []}, true),
          prepareDeleteWrite(doc4, {
            lastUpdateTime: new Timestamp(1700000000, 500000),
          }),
          prepareDeleteWrite(doc5, undefined),
        ];

        let estimatedTotal = estimateBatchRequestBaseByteSize(firestore);
        const writes: api.IWrite[] = [];
        for (const prepared of preparedWrites) {
          estimatedTotal += estimatePreparedWriteByteSize(prepared, firestore);
          writes.push(
            toPendingWriteOp(prepared, firestore._serializer!, true)(),
          );
        }

        // Also verify direct estimateWriteByteSize on an IWrite with both empty
        // and non-empty base64 string bytesValue inputs.
        const stringBytesWrite: api.IWrite = {
          update: {
            name: firestore.doc('col/stringBytes').formattedName,
            fields: {
              empty: {bytesValue: '' as unknown as Uint8Array},
              nonEmpty: {bytesValue: 'AQIDBA==' as unknown as Uint8Array},
            },
          },
        };
        estimatedTotal += estimateWriteByteSize(stringBytesWrite, firestore);
        writes.push(stringBytesWrite);

        const request: api.IBatchWriteRequest = {
          database: firestore.formattedName,
          writes,
        };

        if (!preferRest) {
          expect(estimatedTotal).to.equal(actualGrpcByteLength(request));
        } else {
          // REST estimate includes +1 byte comma allowance per write (so +1 byte
          // conservative for the first write in the array).
          const actualRest = actualRestByteLength(request);
          expect(estimatedTotal).to.be.within(actualRest, actualRest + 1);
        }
      });
    }
  });
});
