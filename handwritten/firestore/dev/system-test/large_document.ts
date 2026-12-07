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

import {DocumentReference, Firestore, FieldValue, FieldPath} from '../src';
import {expect} from 'chai';
import {Status} from 'google-gax';
import {before, after, describe, it} from 'mocha';
import {getTestDb} from './firestore';

function generateUnicodeString(targetUtf8Bytes: number): string {
  let result = '';
  const emoji = '🚀'; // 4 bytes in UTF-8
  let bytes = 0;
  while (bytes < targetUtf8Bytes) {
    if (bytes % 2 === 0 && bytes + 4 <= targetUtf8Bytes) {
      result += emoji;
      bytes += 4;
    } else {
      result += 'a';
      bytes += 1;
    }
  }
  return result;
}

function generateAsciiString(sizeInBytes: number, char = 'a'): string {
  return char.repeat(sizeInBytes);
}

describe('Large Document Integration Tests', function () {
  this.timeout(120000);
  let db: Firestore;
  let collectionName: string;
  let unicodePayload: string;
  let asciiPayload: string;
  let docRef: any;
  let docA: any;
  let docB: any;

  before(async function () {
    const runLargeTests = process.env.FIRESTORE_RUN_LARGE_DOC_TESTS;
    const targetBackend = process.env.FIRESTORE_TARGET_BACKEND;
    if (runLargeTests !== 'YES' && runLargeTests !== 'true') {
      this.skip();
    }
    if (!targetBackend || targetBackend.toLowerCase() !== 'nightly') {
      this.skip();
    }

    db = getTestDb();
    const autoId = () => db.collection('dummy').doc().id;
    collectionName = 'large_doc_tests_' + autoId();
    const colRef = db.collection(collectionName);
    docRef = colRef.doc('doc_15_9MB_unicode');
    docA = colRef.doc('doc_a');
    docB = colRef.doc('doc_b');

    const targetBytes = Math.floor(15.9 * 1024 * 1024);
    unicodePayload = generateUnicodeString(targetBytes);
    asciiPayload = generateAsciiString(targetBytes);

    // Write documents in parallel
    await Promise.all([
      docRef.set({chunk: unicodePayload}),
      docA.set({chunk: asciiPayload}),
      docB.set({chunk: asciiPayload}),
    ]);
  });

  after(async () => {
    if (db && collectionName) {
      try {
        // Delete documents in parallel
        await Promise.all([docRef.delete(), docA.delete(), docB.delete()]);
      } catch (e) {
        // Suppress cleanup errors
      }
    }
  });

  it('can read a 15.9MB Unicode document', async () => {
    const snapshot = await docRef.get();
    expect(snapshot.exists).to.be.true;
    const data = snapshot.data();
    expect(data).to.exist;
    expect(data!.chunk).to.equal(unicodePayload);
  });

  it('can query multiple large documents', async () => {
    const colRef = db.collection(collectionName);
    const query = colRef.where(FieldPath.documentId(), 'in', [
      'doc_a',
      'doc_b',
    ]);
    const snapshot = await query.get();
    expect(snapshot.size).to.equal(2);
    snapshot.forEach(doc => {
      expect(doc.exists).to.be.true;
      expect(doc.data().chunk).to.equal(asciiPayload);
    });
  });

  it('can run watch snapshot listener on a large document', async () => {
    const deferred = new Promise<void>((resolve, reject) => {
      const unsubscribe = docRef.onSnapshot(
        (snapshot: any) => {
          if (snapshot.exists && snapshot.data().chunk === unicodePayload) {
            unsubscribe();
            resolve();
          }
        },
        (error: any) => {
          unsubscribe();
          reject(error);
        },
      );
    });
    await deferred;
  });

  it('can run transaction read-modify-write on a large document', async () => {
    await db.runTransaction(async transaction => {
      const snapshot = await transaction.get(docRef);
      expect((snapshot as any).exists).to.be.true;
      transaction.update(docRef, {
        transaction_timestamp: FieldValue.serverTimestamp(),
      });
    });
  });

  it('can paginate large documents safely', async () => {
    const colRef = db.collection(collectionName);
    const query = colRef
      .where(FieldPath.documentId(), 'in', ['doc_a', 'doc_b'])
      .orderBy(FieldPath.documentId());

    // Page 1
    const snapshot1 = await query.limit(1).get();
    expect(snapshot1.size).to.equal(1);
    const doc1 = snapshot1.docs[0];
    expect(doc1.exists).to.be.true;
    expect(doc1.data().chunk).to.equal(asciiPayload);

    // Page 2
    const query2 = query.startAfter(doc1).limit(1);
    const snapshot2 = await query2.get();
    expect(snapshot2.size).to.equal(1);
    const doc2 = snapshot2.docs[0];
    expect(doc2.exists).to.be.true;
    expect(doc2.id).to.not.equal(doc1.id);
    expect(doc2.data().chunk).to.equal(asciiPayload);
  });

  it('gracefully rejects oversized payloads', async () => {
    const oversizedDoc = db
      .collection(collectionName)
      .doc('temp_oversized_doc');
    // Generate ~16.1MB payload
    const targetBytes = 16 * 1024 * 1024 + 102400;
    const largePayload = generateAsciiString(targetBytes);

    try {
      await oversizedDoc.set({chunk: largePayload});
      throw new Error(
        'Setting a document exceeding the 16MB limit should fail.',
      );
    } catch (error: any) {
      expect(error.code).to.equal(3); // INVALID_ARGUMENT (gRPC status code 3)
    }
  });

  it('can write multiple 15.9MiB documents via BulkWriter', async () => {
    const colRef = db.collection(collectionName);
    const targetBytes = Math.floor(15.9 * 1024 * 1024);
    const payloads = ['a', 'b', 'c'].map(ch =>
      generateAsciiString(targetBytes, ch),
    );
    const refs: DocumentReference[] = payloads.map((_, i) =>
      colRef.doc(`bw_15_9mb_${i}`),
    );
    const writer = db.bulkWriter();

    try {
      const writePromises = refs.map((ref, i) =>
        writer.set(ref, {index: i, chunk: payloads[i]}),
      );
      const [results] = await Promise.all([
        Promise.all(writePromises),
        writer.close(),
      ]);

      expect(results).to.have.lengthOf(3);
      for (const result of results) {
        expect(result.writeTime).to.exist;
      }

      const snapshots = await Promise.all(refs.map(ref => ref.get()));
      for (let i = 0; i < snapshots.length; ++i) {
        expect(snapshots[i].exists).to.be.true;
        const data = snapshots[i].data();
        expect(data).to.exist;
        expect(data!.index).to.equal(i);
        expect(Buffer.byteLength(data!.chunk, 'utf8')).to.equal(targetBytes);
        expect(data!.chunk).to.equal(payloads[i]);
      }
    } finally {
      await writer.close();
      await Promise.all(
        refs.map(ref =>
          ref.delete().catch(() => {
            // Suppress cleanup errors.
          }),
        ),
      );
    }
  });

  it('can write multiple 6MiB documents via BulkWriter', async () => {
    const colRef = db.collection(collectionName);
    const targetBytes = 6 * 1024 * 1024;
    const payloads = ['d', 'e', 'f'].map(ch =>
      generateAsciiString(targetBytes, ch),
    );
    const refs: DocumentReference[] = payloads.map((_, i) =>
      colRef.doc(`bw_6mb_${i}`),
    );
    const writer = db.bulkWriter();

    try {
      const writePromises = refs.map((ref, i) =>
        writer.set(ref, {index: i, chunk: payloads[i]}),
      );
      const [results] = await Promise.all([
        Promise.all(writePromises),
        writer.close(),
      ]);

      expect(results).to.have.lengthOf(3);
      for (const result of results) {
        expect(result.writeTime).to.exist;
      }

      const snapshots = await Promise.all(refs.map(ref => ref.get()));
      for (let i = 0; i < snapshots.length; ++i) {
        expect(snapshots[i].exists).to.be.true;
        const data = snapshots[i].data();
        expect(data).to.exist;
        expect(data!.index).to.equal(i);
        expect(Buffer.byteLength(data!.chunk, 'utf8')).to.equal(targetBytes);
        expect(data!.chunk).to.equal(payloads[i]);
      }
    } finally {
      await writer.close();
      await Promise.all(
        refs.map(ref =>
          ref.delete().catch(() => {
            // Suppress cleanup errors.
          }),
        ),
      );
    }
  });

  it('can write multiple 6MiB binary documents via BulkWriter with preferRest', async () => {
    const restDb = getTestDb({preferRest: true});
    const colRef = restDb.collection(collectionName);
    const payloadBytes = 6 * 1024 * 1024;
    const payloads = [0x11, 0x22, 0x33].map(fill =>
      Buffer.alloc(payloadBytes, fill),
    );
    const refs: DocumentReference[] = payloads.map((_, i) =>
      colRef.doc(`bw_rest_bin_6mb_${i}`),
    );
    const writer = restDb.bulkWriter();

    try {
      const writePromises = refs.map((ref, i) =>
        writer.set(ref, {index: i, payload: payloads[i]}),
      );
      const [results] = await Promise.all([
        Promise.all(writePromises),
        writer.close(),
      ]);

      expect(results).to.have.lengthOf(3);
      for (const result of results) {
        expect(result.writeTime).to.exist;
      }

      const snapshots = await Promise.all(refs.map(ref => ref.get()));
      for (let i = 0; i < snapshots.length; ++i) {
        expect(snapshots[i].exists).to.be.true;
        const data = snapshots[i].data();
        expect(data).to.exist;
        expect(data!.index).to.equal(i);
        expect(data!.payload).to.be.instanceOf(Uint8Array);
        const actualBytes = Buffer.from(
          data!.payload.buffer,
          data!.payload.byteOffset,
          data!.payload.byteLength,
        );
        expect(actualBytes.byteLength).to.equal(payloadBytes);
        expect(actualBytes.equals(payloads[i])).to.be.true;
      }
    } finally {
      await writer.close();
      await Promise.all(
        refs.map(ref =>
          ref.delete().catch(() => {
            // Suppress cleanup errors.
          }),
        ),
      );
      await restDb.terminate();
    }
  });

  it('can retry multiple 15.9MiB documents via BulkWriter without exceeding request size limits', async () => {
    const colRef = db.collection(collectionName);
    const targetBytes = Math.floor(15.9 * 1024 * 1024);
    const payloads = ['g', 'h', 'i'].map(ch =>
      generateAsciiString(targetBytes, ch),
    );
    const refs: DocumentReference[] = payloads.map((_, i) =>
      colRef.doc(`bw_retry_15_9mb_${i}`),
    );
    const writer = db.bulkWriter();
    const retriedDocIds = new Set<string>();
    const deletePromises: Array<Promise<unknown>> = [];
    let totalRetries = 0;

    let resolveAllThreeErrored!: () => void;
    let rejectAllThreeErrored!: (err: unknown) => void;
    const allThreeErrored = new Promise<void>((resolve, reject) => {
      resolveAllThreeErrored = resolve;
      rejectAllThreeErrored = reject;
    });

    try {
      await Promise.all(refs.map(ref => ref.set({placeholder: true})));

      writer.onWriteError(error => {
        if ((error.code as number) !== Status.ALREADY_EXISTS) {
          rejectAllThreeErrored(error);
          return false;
        }
        totalRetries++;
        if (!retriedDocIds.has(error.documentRef.id)) {
          retriedDocIds.add(error.documentRef.id);
          const deletePromise = error.documentRef.delete();
          deletePromise.catch(() => {});
          deletePromises.push(deletePromise);
          if (retriedDocIds.size === refs.length) {
            resolveAllThreeErrored();
          }
        }
        if (error.failedAttempts > 5) {
          rejectAllThreeErrored(error);
          return false;
        }
        return true;
      });

      const writePromises = refs.map((ref, i) =>
        writer.create(ref, {index: i, chunk: payloads[i]}),
      );
      for (const promise of writePromises) {
        promise.catch(() => {});
      }

      // Wait until all 3 attempt-#1 RPCs fail with ALREADY_EXISTS and re-enter
      // BulkWriter's backoff retry path while the writer is still open.
      await allThreeErrored;
      await Promise.all(deletePromises);

      const [results] = await Promise.all([
        Promise.all(writePromises),
        writer.close(),
      ]);

      expect(retriedDocIds.size).to.equal(refs.length);
      expect(totalRetries).to.be.at.least(refs.length);
      expect(results).to.have.lengthOf(refs.length);
      for (const result of results) {
        expect(result.writeTime).to.exist;
      }

      const snapshots = await Promise.all(refs.map(ref => ref.get()));
      for (let i = 0; i < snapshots.length; ++i) {
        expect(snapshots[i].exists).to.be.true;
        const data = snapshots[i].data();
        expect(data).to.exist;
        expect(data!.placeholder).to.be.undefined;
        expect(data!.index).to.equal(i);
        expect(Buffer.byteLength(data!.chunk, 'utf8')).to.equal(targetBytes);
        expect(data!.chunk).to.equal(payloads[i]);
      }
    } finally {
      await writer.close();
      await Promise.all(
        refs.map(ref =>
          ref.delete().catch(() => {
            // Suppress cleanup errors.
          }),
        ),
      );
    }
  });

  it('can retry multiple 6MiB binary documents via BulkWriter with preferRest', async () => {
    const restDb = getTestDb({preferRest: true});
    const colRef = restDb.collection(collectionName);
    const payloadBytes = 6 * 1024 * 1024;
    const payloads = [0x44, 0x55, 0x66].map(fill =>
      Buffer.alloc(payloadBytes, fill),
    );
    const refs: DocumentReference[] = payloads.map((_, i) =>
      colRef.doc(`bw_retry_rest_bin_6mb_${i}`),
    );
    const writer = restDb.bulkWriter();
    const retriedDocIds = new Set<string>();
    const deletePromises: Array<Promise<unknown>> = [];
    let totalRetries = 0;

    let resolveAllThreeErrored!: () => void;
    let rejectAllThreeErrored!: (err: unknown) => void;
    const allThreeErrored = new Promise<void>((resolve, reject) => {
      resolveAllThreeErrored = resolve;
      rejectAllThreeErrored = reject;
    });

    try {
      await Promise.all(refs.map(ref => ref.set({placeholder: true})));

      writer.onWriteError(error => {
        if ((error.code as number) !== Status.ALREADY_EXISTS) {
          rejectAllThreeErrored(error);
          return false;
        }
        totalRetries++;
        if (!retriedDocIds.has(error.documentRef.id)) {
          retriedDocIds.add(error.documentRef.id);
          const deletePromise = error.documentRef.delete();
          deletePromise.catch(() => {});
          deletePromises.push(deletePromise);
          if (retriedDocIds.size === refs.length) {
            resolveAllThreeErrored();
          }
        }
        if (error.failedAttempts > 5) {
          rejectAllThreeErrored(error);
          return false;
        }
        return true;
      });

      const writePromises = refs.map((ref, i) =>
        writer.create(ref, {index: i, payload: payloads[i]}),
      );
      for (const promise of writePromises) {
        promise.catch(() => {});
      }

      // Each 6MiB binary payload encodes to ~8MiB in REST JSON (<10MiB solo,
      // >10MiB paired). Enqueuing 3 dispatches ops 0 & 1 while op 2 stays
      // buffered; when ops 0/1 retry, byte-budget overflow flushes op 2 and
      // forces every retry into its own single-op batch before close().
      await allThreeErrored;
      await Promise.all(deletePromises);

      const [results] = await Promise.all([
        Promise.all(writePromises),
        writer.close(),
      ]);

      expect(retriedDocIds.size).to.equal(refs.length);
      expect(totalRetries).to.be.at.least(refs.length);
      expect(results).to.have.lengthOf(refs.length);
      for (const result of results) {
        expect(result.writeTime).to.exist;
      }

      const snapshots = await Promise.all(refs.map(ref => ref.get()));
      for (let i = 0; i < snapshots.length; ++i) {
        expect(snapshots[i].exists).to.be.true;
        const data = snapshots[i].data();
        expect(data).to.exist;
        expect(data!.placeholder).to.be.undefined;
        expect(data!.index).to.equal(i);
        expect(data!.payload).to.be.instanceOf(Uint8Array);
        const actualBytes = Buffer.from(
          data!.payload.buffer,
          data!.payload.byteOffset,
          data!.payload.byteLength,
        );
        expect(actualBytes.byteLength).to.equal(payloadBytes);
        expect(actualBytes.equals(payloads[i])).to.be.true;
      }
    } finally {
      await writer.close();
      await Promise.all(
        refs.map(ref =>
          ref.delete().catch(() => {
            // Suppress cleanup errors.
          }),
        ),
      );
      await restDb.terminate();
    }
  });
});
