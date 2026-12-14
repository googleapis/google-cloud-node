/**
 * Copyright 2026 Google LLC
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

/* eslint-disable @typescript-eslint/no-explicit-any */

import assert from 'assert';
import {
  Compute,
  GoogleAuth,
  OAuth2Client,
  PassThroughClient,
} from 'google-auth-library';
import {afterEach, describe, it} from 'mocha';
import * as protobuf from 'protobufjs';
import {Readable} from 'stream';
import * as sinon from 'sinon';

import * as gax from '../../src';
import {createApiCall} from '../../src/createApiCall';
import {ResumableUploadContext} from '../../src/resumableUpload';
import {Status} from '../../src/status';

const GRANULARITY = 1024 * 1024;
const SESSION_URL = 'https://example.com/upload/session-123';

const PROTO = `
syntax = "proto3";
package test.v1;
message UploadRequest { string name = 1; }
message UploadResponse { string name = 1; }
service UploadService {
  rpc CreateUpload(UploadRequest) returns (UploadResponse);
}
`;

interface MockRequestOptions {
  url?: string;
  method?: string;
  headers?: {[name: string]: string};
  body?: string | Buffer;
  signal?: AbortSignal;
  responseType?: string;
  timeout?: number;
  validateStatus?: (status: number) => boolean;
  redirect?: string;
}

interface MockResponse {
  status: number;
  headers: {get(name: string): string | null};
  arrayBuffer(): Promise<ArrayBuffer>;
}

function resumableUploadResponse(
  status: number,
  headers: {[name: string]: string},
  body = '',
): MockResponse {
  const normalized: {[name: string]: string} = {};
  for (const [name, value] of Object.entries(headers)) {
    normalized[name.toLowerCase()] = value;
  }
  return {
    status,
    headers: {
      get(name: string): string | null {
        return normalized[name.toLowerCase()] ?? null;
      },
    },
    async arrayBuffer(): Promise<ArrayBuffer> {
      return Buffer.from(body) as unknown as ArrayBuffer;
    },
  };
}

type RequestHandler = (
  opts: MockRequestOptions,
) => MockResponse | Promise<MockResponse>;

function mockAuth(handler: RequestHandler) {
  return {
    request: sinon.stub().callsFake(async (opts: MockRequestOptions) => {
      return handler(opts);
    }),
  };
}

function commandOf(opts: MockRequestOptions): string {
  return opts.headers?.['x-goog-upload-command'] ?? '';
}

function offsetOf(opts: MockRequestOptions): number {
  const value = opts.headers?.['x-goog-upload-offset'];
  return value === undefined ? -1 : parseInt(value, 10);
}

function bodyLength(opts: MockRequestOptions): number {
  return opts.body === undefined ? 0 : opts.body.length;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

interface BufferSourceFixture {
  source: gax.ResumableSource;
  streams: Readable[];
}

function bufferSource(payload: Buffer): BufferSourceFixture {
  const streams: Readable[] = [];
  return {
    source: {
      size: payload.length,
      getStream: (offset?: number) => {
        const start = offset ?? 0;
        const stream = Readable.from([payload.subarray(start)]);
        streams.push(stream);
        return stream;
      },
    },
    streams,
  };
}

const root = protobuf.parse(PROTO).root;
const uploadService = root.lookupService('test.v1.UploadService');
uploadService.resolveAll();
const rpc = uploadService.methods.CreateUpload;

function buildContext(
  auth: any,
  overrides: Partial<ResumableUploadContext> = {},
): ResumableUploadContext {
  return {
    auth,
    servicePath: 'example.com',
    servicePort: 443,
    protocol: 'https',
    rpc,
    request: {name: 'test'},
    uploadPrefix: '/resumable/upload',
    ...overrides,
  };
}

describe('resumable upload', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('uploads a payload in chunks and resolves with the final response', async () => {
    const requests: MockRequestOptions[] = [];
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
          'x-goog-upload-chunk-granularity': String(GRANULARITY),
        });
      }
      if (command === 'upload') {
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      if (command === 'finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    const progress: Array<{bytesUploaded: number; uploadUrl: string}> = [];
    const payload = Buffer.concat([
      Buffer.alloc(GRANULARITY),
      Buffer.alloc(GRANULARITY),
      Buffer.alloc(GRANULARITY),
    ]);
    const fixture = bufferSource(payload);

    await helper.start({
      uploadSource: fixture.source,
      chunkSize: GRANULARITY,
      onProgress: status => {
        progress.push(status);
        return false;
      },
    });
    const response = await helper.finished();

    assert.deepStrictEqual(response, {name: 'complete'});
    assert.strictEqual(helper.uploadUrl, SESSION_URL);
    assert.deepStrictEqual(
      requests.map(r => commandOf(r)),
      ['start', 'upload', 'upload', 'upload', 'finalize'],
    );
    assert.deepStrictEqual(
      requests.slice(1).map(r => offsetOf(r)),
      [0, GRANULARITY, 2 * GRANULARITY, 3 * GRANULARITY],
    );
    assert.deepStrictEqual(
      requests.slice(1, 4).map(r => bodyLength(r)),
      [GRANULARITY, GRANULARITY, GRANULARITY],
    );
    assert.strictEqual(requests[0].body, JSON.stringify({name: 'test'}));
    assert.strictEqual(requests[0].headers!['x-goog-upload-offset'], undefined);
    assert.deepStrictEqual(progress, [
      {bytesUploaded: GRANULARITY, uploadUrl: SESSION_URL},
      {bytesUploaded: 2 * GRANULARITY, uploadUrl: SESSION_URL},
      {bytesUploaded: 3 * GRANULARITY, uploadUrl: SESSION_URL},
    ]);
  });

  it('combines the final partial chunk with the finalize command', async () => {
    const requests: MockRequestOptions[] = [];
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload') {
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      if (command === 'finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    const payload = Buffer.concat([
      Buffer.alloc(GRANULARITY),
      Buffer.alloc(GRANULARITY / 2),
    ]);
    await helper.start({
      uploadSource: bufferSource(payload).source,
      chunkSize: GRANULARITY,
    });
    await helper.finished();

    assert.deepStrictEqual(
      requests.map(r => commandOf(r)),
      ['start', 'upload', 'upload, finalize'],
    );
    assert.deepStrictEqual(
      requests.slice(1).map(r => offsetOf(r)),
      [0, GRANULARITY],
    );
    assert.strictEqual(bodyLength(requests[2]), GRANULARITY / 2);
  });

  it('parses host and port from the service path', async () => {
    const requests: MockRequestOptions[] = [];
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': 'https://example.com:8443/upload/session-123',
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(
      buildContext(auth, {servicePath: 'example.com:8443'}),
    );
    await helper.start({
      uploadSource: bufferSource(Buffer.alloc(0)).source,
      chunkSize: GRANULARITY,
    });
    await helper.finished();

    assert.strictEqual(
      requests[0].url,
      'https://example.com:8443/resumable/upload',
    );
  });

  it('rounds the chunk size down to the server granularity', async () => {
    const requests: MockRequestOptions[] = [];
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
          'x-goog-upload-chunk-granularity': String(GRANULARITY),
        });
      }
      if (command === 'upload') {
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      if (command === 'finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    const payload = Buffer.concat([
      Buffer.alloc(3 * GRANULARITY),
      Buffer.alloc(1),
    ]);
    await helper.start({
      uploadSource: bufferSource(payload).source,
      chunkSize: 3.5 * GRANULARITY,
    });
    await helper.finished();

    assert.deepStrictEqual(
      requests.slice(1).map(r => bodyLength(r)),
      [3 * GRANULARITY, 1],
    );
  });

  it('retries transient (Category 1) errors with backoff', async () => {
    let uploadAttempts = 0;
    const requests: MockRequestOptions[] = [];
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload') {
        uploadAttempts += 1;
        if (uploadAttempts === 1) {
          return resumableUploadResponse(503, {
            'x-goog-upload-status': 'active',
          });
        }
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      if (command === 'finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(Buffer.alloc(GRANULARITY)).source,
      chunkSize: GRANULARITY,
    });
    await helper.finished();

    assert.strictEqual(uploadAttempts, 2);
    const uploads = requests.filter(r => commandOf(r) === 'upload');
    assert.ok(
      Buffer.from(uploads[0].body as Buffer).equals(
        Buffer.from(uploads[1].body as Buffer),
      ),
    );
  });

  it('does not retry transient errors when retries are disabled', async () => {
    let uploadAttempts = 0;
    const auth = mockAuth(async opts => {
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload') {
        uploadAttempts += 1;
        return resumableUploadResponse(503, {'x-goog-upload-status': 'active'});
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(Buffer.alloc(GRANULARITY)).source,
      chunkSize: GRANULARITY,
      retry: null,
    });
    await assert.rejects(
      helper.finished(),
      (err: gax.GoogleError) => err.code === Status.DEADLINE_EXCEEDED,
    );
    assert.strictEqual(uploadAttempts, 1);
  });

  it('recovers from a 416 state mismatch by querying the offset', async () => {
    const requests: MockRequestOptions[] = [];
    let firstUpload = true;
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': '0',
        });
      }
      if (command === 'upload') {
        if (firstUpload) {
          firstUpload = false;
          return resumableUploadResponse(416, {
            'x-goog-upload-status': 'active',
          });
        }
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      if (command === 'finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(Buffer.alloc(GRANULARITY)).source,
      chunkSize: GRANULARITY,
    });
    await helper.finished();

    assert.deepStrictEqual(
      requests.map(r => commandOf(r)),
      ['start', 'upload', 'query', 'upload', 'finalize'],
    );
    const uploads = requests.filter(r => commandOf(r) === 'upload');
    assert.strictEqual(uploads.length, 2);
    assert.ok(
      Buffer.from(uploads[0].body as Buffer).equals(
        Buffer.from(uploads[1].body as Buffer),
      ),
    );
  });

  it('recovers from a partial commit (503 followed by 409 Conflict) by querying and sending the tail', async () => {
    const requests: MockRequestOptions[] = [];
    const partialBytes = GRANULARITY / 2;
    let uploadCalls = 0;
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload') {
        uploadCalls += 1;
        if (uploadCalls === 1) {
          // Server partially commits half the chunk, then fails with 503.
          return resumableUploadResponse(503, {
            'x-goog-upload-status': 'active',
          });
        }
        if (uploadCalls === 2 && offsetOf(opts) === 0) {
          // Inner retry sends offset 0; server returns 409 Conflict because offset is now partialBytes.
          return resumableUploadResponse(409, {
            'x-goog-upload-status': 'active',
          });
        }
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': String(partialBytes),
        });
      }
      if (command === 'finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const payload = Buffer.concat([
      Buffer.alloc(partialBytes, 0x11),
      Buffer.alloc(partialBytes, 0x22),
    ]);
    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(payload).source,
      chunkSize: GRANULARITY,
      retry: {
        backoffSettings: {
          initialRetryDelayMillis: 1,
          retryDelayMultiplier: 1.1,
          maxRetryDelayMillis: 5,
          maxRetries: 3,
          initialRpcTimeoutMillis: 1000,
          rpcTimeoutMultiplier: 1.0,
          maxRpcTimeoutMillis: 1000,
          totalTimeoutMillis: 10000,
        },
      },
    });
    await helper.finished();

    assert.deepStrictEqual(
      requests.map(r => commandOf(r)),
      ['start', 'upload', 'upload', 'query', 'upload', 'finalize'],
    );
    assert.strictEqual(offsetOf(requests[4]), partialBytes);
    assert.ok(
      Buffer.from(requests[4].body as Buffer).equals(
        payload.subarray(partialBytes),
      ),
    );
  });

  it('continues from the committed offset when the chunk was saved', async () => {
    const requests: MockRequestOptions[] = [];
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': String(GRANULARITY),
        });
      }
      if (command === 'upload') {
        if (offsetOf(opts) === 0) {
          return resumableUploadResponse(416, {
            'x-goog-upload-status': 'active',
          });
        }
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      if (command === 'upload') {
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    const payload = Buffer.concat([
      Buffer.alloc(GRANULARITY),
      Buffer.alloc(GRANULARITY),
    ]);
    await helper.start({
      uploadSource: bufferSource(payload).source,
      chunkSize: GRANULARITY,
    });
    await helper.finished();

    const uploads = requests.filter(r => commandOf(r) === 'upload');
    assert.deepStrictEqual(
      uploads.map(r => offsetOf(r)),
      [0, GRANULARITY],
    );
  });

  it('treats a 200 response without X-Goog-Upload-Status as recoverable', async () => {
    const requests: MockRequestOptions[] = [];
    let firstUpload = true;
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': '0',
        });
      }
      if (command === 'upload') {
        if (firstUpload) {
          firstUpload = false;
          return resumableUploadResponse(200, {});
        }
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      if (command === 'finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(Buffer.alloc(GRANULARITY)).source,
      chunkSize: GRANULARITY,
    });
    await helper.finished();

    assert.deepStrictEqual(
      requests.map(r => commandOf(r)),
      ['start', 'upload', 'query', 'upload', 'finalize'],
    );
  });

  it('throws fatal (Category 3) errors without retrying', async () => {
    let uploadAttempts = 0;
    const auth = mockAuth(async opts => {
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload') {
        uploadAttempts += 1;
        return resumableUploadResponse(403, {'x-goog-upload-status': 'active'});
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(Buffer.alloc(GRANULARITY)).source,
      chunkSize: GRANULARITY,
    });
    await assert.rejects(
      helper.finished(),
      (err: gax.GoogleError) => err.code === Status.PERMISSION_DENIED,
    );
    assert.strictEqual(uploadAttempts, 1);
  });

  it('resumes from a session URL by opening the source at the offset', async () => {
    const requests: MockRequestOptions[] = [];
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': String(2 * GRANULARITY),
        });
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      if (command === 'upload') {
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    const payload = Buffer.concat([
      Buffer.alloc(GRANULARITY),
      Buffer.alloc(GRANULARITY),
      Buffer.alloc(GRANULARITY),
    ]);
    await helper.start({
      uploadSource: bufferSource(payload).source,
      chunkSize: GRANULARITY,
      resumeUrl: SESSION_URL,
    });
    const response = await helper.finished();

    assert.deepStrictEqual(response, {name: 'complete'});
    assert.deepStrictEqual(
      requests.map(r => commandOf(r)),
      ['query', 'upload', 'finalize'],
    );
    assert.strictEqual(offsetOf(requests[1]), 2 * GRANULARITY);
    assert.strictEqual(bodyLength(requests[1]), GRANULARITY);
    assert.strictEqual(offsetOf(requests[2]), 3 * GRANULARITY);
    assert.strictEqual(helper.uploadUrl, SESSION_URL);
  });

  it('resumes from a committed offset that does not align with the chunk boundary', async () => {
    const requests: MockRequestOptions[] = [];
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': '6',
        });
      }
      if (command === 'upload') {
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      if (command === 'finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    // The committed offset (6) splits the second stream chunk, so the bytes
    // past the boundary must be preserved and transmitted.
    const payload = Buffer.from([...Array(20).keys()]);
    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(payload).source,
      chunkSize: 8,
      resumeUrl: SESSION_URL,
    });
    const response = await helper.finished();

    assert.deepStrictEqual(response, {name: 'complete'});
    assert.deepStrictEqual(
      requests.map(r => commandOf(r)),
      ['query', 'upload', 'upload, finalize'],
    );
    const uploads = requests.filter(
      r => commandOf(r) === 'upload' || commandOf(r) === 'upload, finalize',
    );
    assert.deepStrictEqual(
      uploads.map(r => offsetOf(r)),
      [6, 14],
    );
    const transmitted = Buffer.concat(
      uploads.map(r => Buffer.from(r.body as Buffer)),
    );
    assert.ok(transmitted.equals(payload.subarray(6)));
  });

  it('skips ahead to the server offset without dropping buffered bytes', async () => {
    const requests: MockRequestOptions[] = [];
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': '12',
        });
      }
      if (command === 'upload') {
        if (offsetOf(opts) === 0) {
          return resumableUploadResponse(416, {
            'x-goog-upload-status': 'active',
          });
        }
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      if (command === 'finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    // The first 12-byte stream chunk overflows the 8-byte chunk size, so the
    // remainder (bytes 8-12) sits in the buffer when the server reports it
    // committed 12 bytes; the skip must consume the buffer head, not the
    // next stream chunk.
    const payload = Buffer.from([...Array(20).keys()]);
    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(payload).source,
      chunkSize: 8,
    });
    const response = await helper.finished();

    assert.deepStrictEqual(response, {name: 'complete'});
    assert.deepStrictEqual(
      requests.map(r => commandOf(r)),
      ['start', 'upload', 'query', 'upload', 'finalize'],
    );
    const uploads = requests.filter(
      r =>
        (commandOf(r) === 'upload' && offsetOf(r) !== 0) ||
        commandOf(r) === 'finalize',
    );
    assert.deepStrictEqual(
      uploads.map(r => offsetOf(r)),
      [12, 20],
    );
    const transmitted = Buffer.concat(
      uploads.map(r =>
        r.body === undefined ? Buffer.alloc(0) : Buffer.from(r.body as Buffer),
      ),
    );
    assert.ok(transmitted.equals(payload.subarray(12)));
  });

  it('aborts when the global deadline is exceeded', async () => {
    const auth = mockAuth(async opts => {
      const command = commandOf(opts);
      if (command === 'start') {
        await sleep(20);
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    const finished = helper.finished();
    const rejection = assert.rejects(
      finished,
      (err: gax.GoogleError) => err.code === Status.DEADLINE_EXCEEDED,
    );
    await helper.start({
      uploadSource: bufferSource(Buffer.alloc(10)).source,
      globalDeadlineMs: 5,
      uploadSize: 10 * 1024 * 1024 * 1024,
    });
    await rejection;
  });

  it('rejects with DEADLINE_EXCEEDED when the stream stalls past the deadline', async () => {
    const auth = mockAuth(async opts => {
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    // The stream never yields data, so the transmission loop blocks on the
    // stream read; only the session deadline can end the upload.
    const stalled = new Readable({read() {}});
    const source: gax.ResumableSource = {
      size: 0,
      getStream: () => stalled,
    };
    await helper.start({
      uploadSource: source,
      globalDeadlineMs: 50,
    });
    await assert.rejects(
      helper.finished(),
      (err: gax.GoogleError) => err.code === Status.DEADLINE_EXCEEDED,
    );
    assert.ok(stalled.destroyed);
  });

  it('cancels an in-flight upload and notifies the server', async () => {
    const requests: MockRequestOptions[] = [];
    const auth = mockAuth(opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload') {
        // Never resolves until the upload is cancelled.
        return new Promise<MockResponse>(() => {});
      }
      if (command === 'cancel') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'cancelled',
        });
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    const stream = new Readable({read() {}});
    stream.push(Buffer.alloc(GRANULARITY));
    const source: gax.ResumableSource = {
      size: GRANULARITY,
      getStream: () => stream,
    };
    await helper.start({uploadSource: source, chunkSize: GRANULARITY});

    helper.cancel();
    await assert.rejects(
      helper.finished(),
      (err: gax.GoogleError) => err.code === Status.CANCELLED,
    );
    assert.ok(
      requests.some(r => commandOf(r) === 'cancel'),
      'expected a cancel command to be sent',
    );
    assert.ok(stream.destroyed);
  });

  it('resolves the GAPIC method call with a ResumableUploadSession object', async () => {
    const auth = mockAuth(() => {
      throw new Error('No request should be made before start()');
    });
    const descriptor = new gax.ResumableUploadDescriptor('/resumable/upload');
    const settings = new gax.CallSettings();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const func = async () => ({cancel() {}});
    const apiCall = createApiCall(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      Promise.resolve(func as any),
      settings,
      descriptor,
    );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = (await (apiCall(
      {name: 'test'},
      {resumableUpload: buildContext(auth)},
    ) as Promise<any>)) as any;
    assert.ok(result[0] instanceof gax.ResumableUploadSession);
    assert.strictEqual(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (result[0] as any).context.uploadPrefix,
      '/resumable/upload',
    );
  });

  it('rejects the GAPIC method call when the transport context is missing', async () => {
    const descriptor = new gax.ResumableUploadDescriptor();
    const settings = new gax.CallSettings();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const func = async () => ({cancel() {}});
    const apiCall = createApiCall(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      Promise.resolve(func as any),
      settings,
      descriptor,
    );
    await assert.rejects(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      apiCall({} as any, {} as any) as Promise<any>,
      /resumable upload transport context/,
    );
  });

  it('exposes the granularity-rounded chunk size on the session', async () => {
    const auth = mockAuth(async opts => {
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
          'x-goog-upload-chunk-granularity': String(GRANULARITY),
        });
      }
      if (command === 'upload') {
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(Buffer.alloc(GRANULARITY + 1)).source,
      chunkSize: 3.5 * GRANULARITY,
    });
    assert.strictEqual(helper.chunkSize, 3 * GRANULARITY);
    await helper.finished();
  });

  it('reconciles a start response that is missing X-Goog-Upload-Status', async () => {
    const requests: MockRequestOptions[] = [];
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-chunk-granularity': String(GRANULARITY),
        });
      }
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': '0',
        });
      }
      if (command === 'upload') {
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(Buffer.alloc(GRANULARITY + 1)).source,
      chunkSize: GRANULARITY,
    });
    await helper.finished();

    assert.deepStrictEqual(
      requests.map(r => commandOf(r)),
      ['start', 'query', 'upload', 'upload, finalize'],
    );
  });

  it('treats a missing status header during recovery as fatal', async () => {
    const requests: MockRequestOptions[] = [];
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload') {
        return resumableUploadResponse(200, {});
      }
      if (command === 'query') {
        return resumableUploadResponse(200, {});
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(Buffer.alloc(GRANULARITY)).source,
      chunkSize: GRANULARITY,
    });
    await assert.rejects(helper.finished(), /header while in recovery/i);
    assert.deepStrictEqual(
      requests.map(r => commandOf(r)),
      ['start', 'upload', 'query'],
    );
  });

  it('sends start headers only on the start request and applies timeouts everywhere', async () => {
    const requests: MockRequestOptions[] = [];
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload') {
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(Buffer.alloc(GRANULARITY + 1)).source,
      chunkSize: GRANULARITY,
      timeout: 4321,
      startHeaders: {'developer-token': 'token-123'},
    });
    await helper.finished();

    assert.strictEqual(requests[0].headers!['developer-token'], 'token-123');
    for (const request of requests.slice(1)) {
      assert.strictEqual(request.headers!['developer-token'], undefined);
      assert.strictEqual(request.timeout, 4321);
    }
  });

  it('recovers from a stalled upload request by querying and reopening the source', async () => {
    const requests: MockRequestOptions[] = [];
    let uploadAttempts = 0;
    const auth = mockAuth(opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload') {
        uploadAttempts += 1;
        if (uploadAttempts === 1) {
          return new Promise<MockResponse>((resolve, reject) => {
            opts.signal?.addEventListener('abort', () => {
              reject(new Error('aborted by stall detection'));
            });
            // Keep `resolve` referenced so the promise stays pending until
            // the stall timer aborts the request.
            void resolve;
          });
        }
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': '0',
        });
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const payload = Buffer.alloc(GRANULARITY + 1);
    const fixture = bufferSource(payload);
    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: fixture.source,
      chunkSize: GRANULARITY,
      stallTimeoutMs: 25,
    });
    await helper.finished();

    assert.deepStrictEqual(
      requests.map(r => commandOf(r)),
      ['start', 'upload', 'query', 'upload', 'upload, finalize'],
    );
    assert.ok(fixture.streams.length >= 2);
  });

  it('rejects resumption when the source cannot be re-opened at the offset', async () => {
    const auth = mockAuth(async opts => {
      const command = commandOf(opts);
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': String(GRANULARITY),
        });
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const payload = Buffer.alloc(2 * GRANULARITY);
    const source: gax.ResumableSource = {
      size: payload.length,
      getStream: (offset = 0) => {
        if (offset > 0) {
          throw new Error('source cannot seek');
        }
        return Readable.from([payload.subarray(offset)]);
      },
    };
    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: source,
      chunkSize: GRANULARITY,
      resumeUrl: SESSION_URL,
    });
    await assert.rejects(helper.finished(), /source cannot seek/);
  });

  it('re-exports resumableSourceFromFile on the fallback module', () => {
    assert.strictEqual(typeof gax.fallback.resumableSourceFromFile, 'function');
    assert.strictEqual(
      gax.fallback.resumableSourceFromFile,
      gax.resumableSourceFromFile,
    );
  });

  it('uses transcoded URL path, transcoded body, and x-goog-upload-header-content-length on start', async () => {
    const transcodingProto = `
    syntax = "proto3";
    package test.v1;
    import "google/api/annotations.proto";
    message TranscodedUploadRequest {
      string parent = 1;
      string display_name = 2;
      string query_param = 3;
    }
    message TranscodedUploadResponse { string name = 1; }
    service TranscodedUploadService {
      rpc CreateItem(TranscodedUploadRequest) returns (TranscodedUploadResponse) {
        option (google.api.http) = {
          post: "/v1/{parent=projects/*}/items"
          body: "display_name"
        };
      }
    }
    `;
    const parsedRoot = protobuf.parse(transcodingProto).root;
    const svc = parsedRoot.lookupService('test.v1.TranscodedUploadService');
    svc.resolveAll();
    const transcodedRpc = svc.methods.CreateItem;
    transcodedRpc.parsedOptions = [
      {
        '(google.api.http)': {
          post: '/v1/{parent=projects/*}/items',
          body: 'display_name',
        },
      },
    ];

    const requests: MockRequestOptions[] = [];
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const payload = Buffer.alloc(128);
    const helper = new gax.ResumableUploadSession(
      buildContext(auth, {
        rpc: transcodedRpc,
        request: {
          parent: 'projects/my-proj',
          displayName: 'my-item',
          queryParam: 'qval',
        },
        uploadPrefix: '/upload/',
      }),
    );
    await helper.start({
      uploadSource: bufferSource(payload).source,
      chunkSize: GRANULARITY,
    });
    await helper.finished();

    assert.strictEqual(
      requests[0].url,
      'https://example.com:443/upload/v1/projects/my-proj/items?queryParam=qval',
    );
    assert.strictEqual(requests[0].body, JSON.stringify('my-item'));
    assert.strictEqual(
      requests[0].headers!['x-goog-upload-header-content-length'],
      '128',
    );
  });

  it('treats non-2xx responses with X-Goog-Upload-Status: final as fatal and decodes GoogleError details', async () => {
    let attempts = 0;
    const auth = mockAuth(async opts => {
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload') {
        attempts += 1;
        return resumableUploadResponse(
          503,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({
            error: {
              code: 503,
              message: 'Session permanently terminated by server',
              status: 'UNAVAILABLE',
            },
          }),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(Buffer.alloc(GRANULARITY)).source,
      chunkSize: GRANULARITY,
    });
    await assert.rejects(helper.finished(), (err: gax.GoogleError) => {
      assert.strictEqual(err.code, Status.UNAVAILABLE);
      assert.match(err.message, /Session permanently terminated by server/);
      return true;
    });
    assert.strictEqual(attempts, 1);
  });

  it('completes without sending duplicate finalize when query returns X-Goog-Upload-Status: final', async () => {
    const requests: MockRequestOptions[] = [];
    const observedStates: gax.ResumableUploadState[] = [];
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'query') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'already-complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const payload = Buffer.alloc(GRANULARITY);
    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(payload).source,
      chunkSize: GRANULARITY,
      resumeUrl: SESSION_URL,
      onProgress: () => {
        observedStates.push(helper.state);
      },
    });
    const response = await helper.finished();
    assert.deepStrictEqual(response, {name: 'already-complete'});
    assert.deepStrictEqual(
      requests.map(r => commandOf(r)),
      ['query'],
    );
    assert.deepStrictEqual(observedStates, [gax.ResumableUploadState.RECOVERY]);
  });

  it('reopens the source and respects chunkSize when serverOffset < currentOffset', async () => {
    const requests: MockRequestOptions[] = [];
    let rewound = false;
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload') {
        if (offsetOf(opts) === GRANULARITY && !rewound) {
          rewound = true;
          return resumableUploadResponse(412, {
            'x-goog-upload-status': 'active',
          });
        }
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': String(GRANULARITY / 2),
        });
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const payload = Buffer.alloc(2 * GRANULARITY);
    const fixture = bufferSource(payload);
    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: fixture.source,
      chunkSize: GRANULARITY,
    });
    await helper.finished();

    const uploadLengths = requests
      .filter(
        r => commandOf(r) === 'upload' || commandOf(r) === 'upload, finalize',
      )
      .map(r => bodyLength(r));
    for (const len of uploadLengths) {
      assert.ok(len <= GRANULARITY, `chunk length ${len} exceeded chunkSize`);
    }
    assert.strictEqual(fixture.streams.length, 2);
  });

  it('applies retry limits when Category 2 recovery makes no forward progress', async () => {
    let uploadAttempts = 0;
    const auth = mockAuth(async opts => {
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload') {
        uploadAttempts += 1;
        return resumableUploadResponse(412, {'x-goog-upload-status': 'active'});
      }
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': '0',
        });
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(Buffer.alloc(GRANULARITY)).source,
      chunkSize: GRANULARITY,
      retry: {
        backoffSettings: {
          maxRetries: 2,
          initialRetryDelayMillis: 1,
          retryDelayMultiplier: 1.0,
          maxRetryDelayMillis: 1,
          initialRpcTimeoutMillis: 1000,
          rpcTimeoutMultiplier: 1.0,
          maxRpcTimeoutMillis: 1000,
          totalTimeoutMillis: 10000,
        },
      },
    });
    await assert.rejects(
      helper.finished(),
      (err: gax.GoogleError) => err.code === Status.DEADLINE_EXCEEDED,
    );
    assert.strictEqual(uploadAttempts, 3);
  });

  it('forwards CallSettings timeout, retry, and headers into ResumableUploadSession', async () => {
    const requests: MockRequestOptions[] = [];
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const descriptor = new gax.ResumableUploadDescriptor('/resumable/upload');
    const settings = new gax.CallSettings({
      timeout: 9876,
      otherArgs: {headers: {'x-custom-call-header': 'from-call-settings'}},
    });
    const func = async () => ({cancel() {}});
    const apiCall = createApiCall(
      Promise.resolve(func as any),
      settings,
      descriptor,
    );
    const [session] = (await (apiCall(
      {name: 'test'},
      {resumableUpload: buildContext(auth)},
    ) as Promise<any>)) as [gax.ResumableUploadSession];

    await session.start({
      uploadSource: bufferSource(Buffer.alloc(16)).source,
      chunkSize: GRANULARITY,
    });
    await session.finished();

    assert.strictEqual(
      requests[0].headers!['x-custom-call-header'],
      'from-call-settings',
    );
    assert.strictEqual(requests[0].timeout, 9876);
  });

  it('rejects negative x-goog-upload-size-received headers during recovery', async () => {
    const auth = mockAuth(async opts => {
      const command = commandOf(opts);
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': '-5',
        });
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await assert.rejects(
      helper.start({
        uploadSource: bufferSource(Buffer.alloc(GRANULARITY)).source,
        chunkSize: GRANULARITY,
        resumeUrl: SESSION_URL,
      }),
      /did not include a x-goog-upload-size-received header/i,
    );
  });

  it('applies x-goog-upload-chunk-granularity from a recovery query when resuming', async () => {
    const requests: MockRequestOptions[] = [];
    const observedChunkSizes: Array<number | null> = [];
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': String(GRANULARITY),
          'x-goog-upload-chunk-granularity': String(GRANULARITY),
        });
      }
      if (command === 'upload') {
        if (bodyLength(opts) % GRANULARITY !== 0) {
          return resumableUploadResponse(400, {
            'x-goog-upload-status': 'active',
          });
        }
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const payload = Buffer.alloc(2 * GRANULARITY + 128, 0x5a);
    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(payload).source,
      chunkSize: GRANULARITY / 2,
      resumeUrl: SESSION_URL,
      onProgress: () => {
        observedChunkSizes.push(helper.chunkSize);
      },
    });
    assert.strictEqual(helper.chunkSize, GRANULARITY);
    const response = await helper.finished();
    assert.deepStrictEqual(response, {name: 'complete'});
    assert.ok(
      observedChunkSizes.every(size => size === GRANULARITY),
      `expected all onProgress calls to observe chunkSize=${GRANULARITY}, got ${JSON.stringify(observedChunkSizes)}`,
    );
    assert.deepStrictEqual(
      requests.map(r => commandOf(r)),
      ['query', 'upload', 'upload, finalize'],
    );
    assert.strictEqual(offsetOf(requests[1]), GRANULARITY);
    assert.strictEqual(bodyLength(requests[1]), GRANULARITY);
    assert.strictEqual(offsetOf(requests[2]), 2 * GRANULARITY);
    assert.strictEqual(bodyLength(requests[2]), 128);
  });

  it('resumes across sessions using the negotiated chunkSize when query omits granularity', async () => {
    const requests: MockRequestOptions[] = [];
    let committed = 0;
    const payload = Buffer.alloc(2 * GRANULARITY + 64, 0x3c);

    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
          'x-goog-upload-chunk-granularity': String(GRANULARITY),
        });
      }
      if (command === 'query') {
        // Server does not repeat x-goog-upload-chunk-granularity on query.
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': String(committed),
        });
      }
      if (command === 'upload') {
        const len = bodyLength(opts);
        if (len % GRANULARITY !== 0) {
          return resumableUploadResponse(400, {
            'x-goog-upload-status': 'active',
          });
        }
        committed += len;
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'upload, finalize') {
        committed += bodyLength(opts);
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const session1 = new gax.ResumableUploadSession(buildContext(auth));
    let pausedHandle: {uploadUrl: string; chunkSize: number} | null = null;
    await session1.start({
      uploadSource: bufferSource(payload).source,
      chunkSize: GRANULARITY / 2,
      onProgress: progress => {
        if (progress.bytesUploaded >= GRANULARITY && !pausedHandle) {
          pausedHandle = {
            uploadUrl: progress.uploadUrl,
            chunkSize: session1.chunkSize!,
          };
          throw new Error('user pause');
        }
      },
    });
    await assert.rejects(session1.finished(), /user pause/);
    assert.ok(pausedHandle);
    const handle = pausedHandle as {uploadUrl: string; chunkSize: number};
    assert.strictEqual(handle.chunkSize, GRANULARITY);

    const session2 = new gax.ResumableUploadSession(buildContext(auth));
    await session2.start({
      uploadSource: bufferSource(payload).source,
      resumeUrl: handle.uploadUrl,
      chunkSize: handle.chunkSize,
    });
    const response = await session2.finished();
    assert.deepStrictEqual(response, {name: 'complete'});
    assert.strictEqual(committed, payload.length);
  });

  it('restarts chunk transmission with the aligned chunk size when a mid-transfer recovery query returns granularity', async () => {
    const requests: MockRequestOptions[] = [];
    let firstUploadFailed = false;
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload') {
        if (!firstUploadFailed && bodyLength(opts) < GRANULARITY) {
          firstUploadFailed = true;
          return resumableUploadResponse(400, {
            'x-goog-upload-status': 'active',
          });
        }
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': '0',
          'x-goog-upload-chunk-granularity': String(GRANULARITY),
        });
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const payload = Buffer.alloc(GRANULARITY + 32, 0x77);
    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(payload).source,
      chunkSize: GRANULARITY / 2,
    });
    const response = await helper.finished();
    assert.deepStrictEqual(response, {name: 'complete'});
    assert.strictEqual(helper.chunkSize, GRANULARITY);
    assert.deepStrictEqual(
      requests.map(r => commandOf(r)),
      ['start', 'upload', 'query', 'upload', 'upload, finalize'],
    );
    assert.strictEqual(bodyLength(requests[1]), GRANULARITY / 2);
    assert.strictEqual(bodyLength(requests[3]), GRANULARITY);
    assert.strictEqual(bodyLength(requests[4]), 32);
  });

  it('retries the start command when the response is missing both status and url headers or has an empty url header', async () => {
    const requests: MockRequestOptions[] = [];
    let startAttempts = 0;
    const auth = mockAuth(async opts => {
      requests.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        startAttempts += 1;
        if (startAttempts === 1) {
          return resumableUploadResponse(200, {});
        }
        if (startAttempts === 2) {
          return resumableUploadResponse(200, {'x-goog-upload-url': ''});
        }
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(Buffer.alloc(64)).source,
      chunkSize: GRANULARITY,
      retry: {
        backoffSettings: {
          maxRetries: 2,
          initialRetryDelayMillis: 1,
          retryDelayMultiplier: 1.0,
          maxRetryDelayMillis: 5,
          initialRpcTimeoutMillis: 1000,
          rpcTimeoutMultiplier: 1.0,
          maxRpcTimeoutMillis: 1000,
          totalTimeoutMillis: 10000,
        },
      },
    });
    const response = await helper.finished();
    assert.deepStrictEqual(response, {name: 'complete'});
    assert.strictEqual(startAttempts, 3);
    assert.deepStrictEqual(
      requests.map(r => commandOf(r)),
      ['start', 'start', 'start', 'upload, finalize'],
    );
  });

  it('includes the underlying failure message when retries are exhausted', async () => {
    const fastRetry = {
      backoffSettings: {
        maxRetries: 1,
        initialRetryDelayMillis: 1,
        retryDelayMultiplier: 1.0,
        maxRetryDelayMillis: 1,
        initialRpcTimeoutMillis: 1000,
        rpcTimeoutMultiplier: 1.0,
        maxRpcTimeoutMillis: 1000,
        totalTimeoutMillis: 10000,
      },
    };

    // 1. sendCommandWithRetry exhaustion on start
    const startAuth = mockAuth(async () => {
      throw new Error('Could not load the default credentials');
    });
    const startHelper = new gax.ResumableUploadSession(buildContext(startAuth));
    await assert.rejects(
      startHelper.start({
        uploadSource: bufferSource(Buffer.alloc(64)).source,
        chunkSize: GRANULARITY,
        retry: fastRetry,
      }),
      /^Error: Exceeded the maximum number of retries \(1\) while sending the resumable upload command "start": Could not load the default credentials$/,
    );

    // 2. transmitChunk recovery retry exhaustion
    const chunkAuth = mockAuth(async opts => {
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(412, {'x-goog-upload-status': 'active'});
      }
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': '0',
        });
      }
      throw new Error(`Unexpected command: ${command}`);
    });
    const chunkHelper = new gax.ResumableUploadSession(buildContext(chunkAuth));
    await chunkHelper.start({
      uploadSource: bufferSource(Buffer.alloc(64)).source,
      chunkSize: GRANULARITY,
      retry: fastRetry,
    });
    await assert.rejects(
      chunkHelper.finished(),
      /^Error: Exceeded the maximum number of recovery retries \(1\) without forward progress at byte offset 0: Resumable upload state mismatch: HTTP 412\.$/,
    );

    // 3. transmitFinalize recovery retry exhaustion
    const finalizeAuth = mockAuth(async opts => {
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'finalize') {
        return resumableUploadResponse(412, {'x-goog-upload-status': 'active'});
      }
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': '0',
        });
      }
      throw new Error(`Unexpected command: ${command}`);
    });
    const finalizeHelper = new gax.ResumableUploadSession(
      buildContext(finalizeAuth),
    );
    await finalizeHelper.start({
      uploadSource: bufferSource(Buffer.alloc(0)).source,
      chunkSize: GRANULARITY,
      retry: fastRetry,
    });
    await assert.rejects(
      finalizeHelper.finished(),
      /^Error: Exceeded the maximum number of recovery retries \(1\) while finalizing at byte offset 0: Resumable upload state mismatch: HTTP 412\.$/,
    );
  });

  it('ignores zero x-goog-upload-chunk-granularity header values', async () => {
    const auth = mockAuth(async opts => {
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
          'x-goog-upload-chunk-granularity': String(GRANULARITY),
        });
      }
      if (command === 'upload') {
        if (offsetOf(opts) === 0) {
          return resumableUploadResponse(412, {
            'x-goog-upload-status': 'active',
          });
        }
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': String(GRANULARITY),
          'x-goog-upload-chunk-granularity': '0',
        });
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const payload = Buffer.alloc(GRANULARITY + 32, 0x33);
    const helper = new gax.ResumableUploadSession(buildContext(auth));
    await helper.start({
      uploadSource: bufferSource(payload).source,
      chunkSize: GRANULARITY / 2,
    });
    const response = await helper.finished();
    assert.deepStrictEqual(response, {name: 'complete'});
    assert.strictEqual(helper.chunkSize, GRANULARITY);
  });

  it('restarts on unaligned partial commit and preserves aligned partial-commit tail across retries without duplicate progress', async () => {
    // Part 1: Partial commit with newly negotiated granularity that leaves an
    // unaligned tail must restart from serverOffset instead of sending the tail.
    const requests1: MockRequestOptions[] = [];
    const progress1: number[] = [];
    let firstUpload1 = true;
    const auth1 = mockAuth(async opts => {
      requests1.push(opts);
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
        });
      }
      if (command === 'upload') {
        if (firstUpload1) {
          firstUpload1 = false;
          return resumableUploadResponse(412, {
            'x-goog-upload-status': 'active',
          });
        }
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': '100',
          'x-goog-upload-chunk-granularity': String(GRANULARITY),
        });
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const payload1 = Buffer.alloc(100 + GRANULARITY * 2 + 32, 0x44);
    const src1 = bufferSource(payload1);
    const helper1 = new gax.ResumableUploadSession(buildContext(auth1));
    await helper1.start({
      uploadSource: src1.source,
      chunkSize: GRANULARITY * 2,
      onProgress: status => {
        progress1.push(status.bytesUploaded);
      },
    });
    await helper1.finished();
    assert.strictEqual(src1.streams.length, 2);
    assert.strictEqual(bodyLength(requests1[3]), GRANULARITY * 2);
    // Progress at offset 100 is reported once (not duplicated by RestartUploadError).
    assert.deepStrictEqual(progress1, [
      100,
      100 + GRANULARITY * 2,
      payload1.length,
    ]);

    // Part 2: Valid aligned partial-commit tail (768 bytes with granularity 256
    // and chunkSize 1024) that subsequently fails at the same offset does NOT
    // trigger a false RestartUploadError.
    let uploadCalls2 = 0;
    const auth2 = mockAuth(async opts => {
      const command = commandOf(opts);
      if (command === 'start') {
        return resumableUploadResponse(200, {
          'x-goog-upload-url': SESSION_URL,
          'x-goog-upload-status': 'active',
          'x-goog-upload-chunk-granularity': String(GRANULARITY),
        });
      }
      if (command === 'upload') {
        uploadCalls2 += 1;
        if (uploadCalls2 <= 2) {
          return resumableUploadResponse(412, {
            'x-goog-upload-status': 'active',
          });
        }
        return resumableUploadResponse(200, {'x-goog-upload-status': 'active'});
      }
      if (command === 'query') {
        return resumableUploadResponse(200, {
          'x-goog-upload-status': 'active',
          'x-goog-upload-size-received': String(GRANULARITY),
          'x-goog-upload-chunk-granularity': String(GRANULARITY),
        });
      }
      if (command === 'upload, finalize') {
        return resumableUploadResponse(
          200,
          {'x-goog-upload-status': 'final'},
          JSON.stringify({name: 'complete'}),
        );
      }
      throw new Error(`Unexpected command: ${command}`);
    });

    const payload2 = Buffer.alloc(GRANULARITY * 4 + 32, 0x55);
    const src2 = bufferSource(payload2);
    const helper2 = new gax.ResumableUploadSession(buildContext(auth2));
    await helper2.start({
      uploadSource: src2.source,
      chunkSize: GRANULARITY * 4,
      retry: {
        backoffSettings: {
          maxRetries: 2,
          initialRetryDelayMillis: 1,
          retryDelayMultiplier: 1.0,
          maxRetryDelayMillis: 1,
          initialRpcTimeoutMillis: 1000,
          rpcTimeoutMultiplier: 1.0,
          maxRpcTimeoutMillis: 1000,
          totalTimeoutMillis: 10000,
        },
      },
    });
    await helper2.finished();
    // Stream was only opened once (at offset 0), never reopened at offset 256.
    assert.strictEqual(src2.streams.length, 1);
  });

  describe('security validation', () => {
    it('rejects start when GoogleAuth credentials universeDomain does not match default googleapis.com', async () => {
      const auth = new GoogleAuth({
        authClient: new OAuth2Client({universeDomain: 'tpc.example.com'}),
      });
      const requestStub = sinon
        .stub(auth, 'request')
        .rejects(new Error('No network request should be made'));

      const session = new gax.ResumableUploadSession(buildContext(auth));
      await assert.rejects(
        session.start({
          uploadSource: bufferSource(Buffer.from('secret')).source,
          chunkSize: GRANULARITY,
        }),
        /configured universe domain \(googleapis\.com\) does not match the universe domain found in the credentials \(tpc\.example\.com\)/,
      );
      await assert.rejects(
        session.finished(),
        /configured universe domain \(googleapis\.com\) does not match/,
      );
      session.cancel();
      assert.strictEqual(requestStub.callCount, 0);
    });

    it('rejects start when configured universeDomain does not match GoogleAuth credentials', async () => {
      const auth = new GoogleAuth({
        authClient: new OAuth2Client({universeDomain: 'googleapis.com'}),
      });
      const requestStub = sinon
        .stub(auth, 'request')
        .rejects(new Error('No network request should be made'));

      const session = new gax.ResumableUploadSession(
        buildContext(auth, {
          servicePath: 'upload.tpc.example.com',
          universeDomain: 'tpc.example.com',
        }),
      );
      await assert.rejects(
        session.start({
          uploadSource: bufferSource(Buffer.from('secret')).source,
          chunkSize: GRANULARITY,
        }),
        /configured universe domain \(tpc\.example\.com\) does not match the universe domain found in the credentials \(googleapis\.com\)/,
      );
      assert.strictEqual(requestStub.callCount, 0);
    });

    it('rejects start when GOOGLE_CLOUD_UNIVERSE_DOMAIN conflicts with credentials', async () => {
      const saved = process.env['GOOGLE_CLOUD_UNIVERSE_DOMAIN'];
      process.env['GOOGLE_CLOUD_UNIVERSE_DOMAIN'] = 'tpc.example.com';
      try {
        const auth = new GoogleAuth({
          authClient: new OAuth2Client({universeDomain: 'googleapis.com'}),
        });
        const requestStub = sinon
          .stub(auth, 'request')
          .rejects(new Error('No network request should be made'));

        const session = new gax.ResumableUploadSession(buildContext(auth));
        await assert.rejects(
          session.start({
            uploadSource: bufferSource(Buffer.from('secret')).source,
            chunkSize: GRANULARITY,
          }),
          /configured universe domain \(tpc\.example\.com\) does not match the universe domain found in the credentials \(googleapis\.com\)/,
        );
        assert.strictEqual(requestStub.callCount, 0);
      } finally {
        if (saved === undefined) {
          delete process.env['GOOGLE_CLOUD_UNIVERSE_DOMAIN'];
        } else {
          process.env['GOOGLE_CLOUD_UNIVERSE_DOMAIN'] = saved;
        }
      }
    });

    it('rejects start when a direct AuthClient has a mismatched universeDomain', async () => {
      const authClient = new OAuth2Client({universeDomain: 'tpc.example.com'});
      const requestStub = sinon
        .stub(authClient, 'request')
        .rejects(new Error('No network request should be made'));

      const session = new gax.ResumableUploadSession(buildContext(authClient));
      await assert.rejects(
        session.start({
          uploadSource: bufferSource(Buffer.from('secret')).source,
          chunkSize: GRANULARITY,
        }),
        /configured universe domain \(googleapis\.com\) does not match the universe domain found in the credentials \(tpc\.example\.com\)/,
      );
      assert.strictEqual(requestStub.callCount, 0);
    });

    it('rejects resumeUrl before sending query when universeDomain mismatches', async () => {
      const auth = new GoogleAuth({
        authClient: new OAuth2Client({universeDomain: 'tpc.example.com'}),
      });
      const requestStub = sinon
        .stub(auth, 'request')
        .rejects(new Error('No network request should be made'));

      const session = new gax.ResumableUploadSession(buildContext(auth));
      await assert.rejects(
        session.start({
          uploadSource: bufferSource(Buffer.from('secret')).source,
          chunkSize: GRANULARITY,
          resumeUrl: SESSION_URL,
        }),
        /configured universe domain \(googleapis\.com\) does not match the universe domain found in the credentials \(tpc\.example\.com\)/,
      );
      assert.strictEqual(requestStub.callCount, 0);
    });

    it('rejects an explicitly empty universeDomain', async () => {
      const auth = mockAuth(() => {
        throw new Error('No network request should be made');
      });
      const session = new gax.ResumableUploadSession(
        buildContext(auth, {universeDomain: ''}),
      );
      await assert.rejects(
        session.start({
          uploadSource: bufferSource(Buffer.from('secret')).source,
          chunkSize: GRANULARITY,
        }),
        /universe domain cannot be empty/,
      );
      assert.strictEqual(auth.request.callCount, 0);
    });

    it('succeeds when configured universeDomain matches GoogleAuth and direct AuthClient', async () => {
      for (const auth of [
        new GoogleAuth({
          authClient: new OAuth2Client({universeDomain: 'tpc.example.com'}),
        }),
        new OAuth2Client({universeDomain: 'tpc.example.com'}),
      ]) {
        sinon.stub(auth, 'request').callsFake(async (opts: any) => {
          const command = commandOf(opts);
          if (command === 'start') {
            return resumableUploadResponse(200, {
              'x-goog-upload-url':
                'https://upload.tpc.example.com/upload/session-1',
              'x-goog-upload-status': 'active',
            }) as any;
          }
          if (command === 'upload, finalize') {
            return resumableUploadResponse(
              200,
              {'x-goog-upload-status': 'final'},
              JSON.stringify({name: 'tpc-complete'}),
            ) as any;
          }
          throw new Error(`Unexpected command: ${command}`);
        });

        const session = new gax.ResumableUploadSession(
          buildContext(auth, {
            servicePath: 'upload.tpc.example.com',
            universeDomain: 'tpc.example.com',
          }),
        );
        await session.start({
          uploadSource: bufferSource(Buffer.from('payload')).source,
          chunkSize: GRANULARITY,
        });
        assert.deepStrictEqual(await session.finished(), {
          name: 'tpc-complete',
        });
      }
    });

    it('skips universeDomain validation for PassThroughClient and Compute credentials', async () => {
      for (const auth of [
        new GoogleAuth({authClient: new PassThroughClient()}),
        new PassThroughClient(),
        new GoogleAuth({authClient: new Compute()}),
        new Compute(),
      ]) {
        sinon.stub(auth, 'request').callsFake(async (opts: any) => {
          const command = commandOf(opts);
          if (command === 'start') {
            return resumableUploadResponse(200, {
              'x-goog-upload-url':
                'https://upload.tpc.example.com/upload/session-1',
              'x-goog-upload-status': 'active',
            }) as any;
          }
          if (command === 'upload, finalize') {
            return resumableUploadResponse(
              200,
              {'x-goog-upload-status': 'final'},
              JSON.stringify({name: 'ok'}),
            ) as any;
          }
          throw new Error(`Unexpected command: ${command}`);
        });

        const session = new gax.ResumableUploadSession(
          buildContext(auth, {
            servicePath: 'upload.tpc.example.com',
            universeDomain: 'tpc.example.com',
          }),
        );
        await session.start({
          uploadSource: bufferSource(Buffer.from('payload')).source,
          chunkSize: GRANULARITY,
        });
        assert.deepStrictEqual(await session.finished(), {name: 'ok'});
      }
    });

    it('rejects http:// and other non-HTTPS X-Goog-Upload-URL downgrades on HTTPS sessions', async () => {
      const badUrls = [
        'http://example.com/upload/session-123',
        'http://127.0.0.1:36867/cleartext-upload-session',
        'file:///etc/passwd',
        'data:text/plain,payload',
        'ftp://example.com/upload/session-123',
      ];
      for (const badUrl of badUrls) {
        const requests: MockRequestOptions[] = [];
        const auth = mockAuth(async opts => {
          requests.push(opts);
          if (commandOf(opts) === 'start') {
            return resumableUploadResponse(200, {
              'x-goog-upload-url': badUrl,
              'x-goog-upload-status': 'active',
            });
          }
          throw new Error(`Unexpected follow-up command: ${commandOf(opts)}`);
        });

        const session = new gax.ResumableUploadSession(buildContext(auth));
        await assert.rejects(
          session.start({
            uploadSource: bufferSource(Buffer.from('classified')).source,
            chunkSize: GRANULARITY,
          }),
          (err: gax.GoogleError) =>
            err.code === Status.INTERNAL && /must use https:/.test(err.message),
        );
        session.cancel();
        assert.strictEqual(session.uploadUrl, null);
        assert.deepStrictEqual(
          requests.map(r => commandOf(r)),
          ['start'],
        );
      }
    });

    it('rejects http:// X-Goog-Upload-URL before recovery query when X-Goog-Upload-Status is omitted', async () => {
      const requests: MockRequestOptions[] = [];
      const auth = mockAuth(async opts => {
        requests.push(opts);
        if (commandOf(opts) === 'start') {
          return resumableUploadResponse(200, {
            'x-goog-upload-url': 'http://example.com/upload/session-123',
          });
        }
        throw new Error(`Unexpected follow-up command: ${commandOf(opts)}`);
      });

      const session = new gax.ResumableUploadSession(buildContext(auth));
      await assert.rejects(
        session.start({
          uploadSource: bufferSource(Buffer.from('classified')).source,
          chunkSize: GRANULARITY,
        }),
        (err: gax.GoogleError) =>
          err.code === Status.INTERNAL && /must use https:/.test(err.message),
      );
      assert.deepStrictEqual(
        requests.map(r => commandOf(r)),
        ['start'],
      );
    });

    it('rejects cross-origin and cross-port X-Goog-Upload-URL responses', async () => {
      const badUrls = [
        'https://evil.example.net/upload/session-123',
        'https://other.example.com/upload/session-123',
        'https://example.com:8443/upload/session-123',
        'https://example.com@evil.example.net/upload/session-123',
        'https://user:pass@example.com/upload/session-123',
        'not-a-valid-url',
        'https://example.com/upload/\r\nX-Injected: 1',
      ];
      for (const badUrl of badUrls) {
        const requests: MockRequestOptions[] = [];
        const auth = mockAuth(async opts => {
          requests.push(opts);
          if (commandOf(opts) === 'start') {
            return resumableUploadResponse(200, {
              'x-goog-upload-url': badUrl,
              'x-goog-upload-status': 'active',
            });
          }
          throw new Error(`Unexpected follow-up command: ${commandOf(opts)}`);
        });

        const session = new gax.ResumableUploadSession(buildContext(auth));
        await assert.rejects(
          session.start({
            uploadSource: bufferSource(Buffer.from('classified')).source,
            chunkSize: GRANULARITY,
          }),
          (err: gax.GoogleError) => err.code === Status.INTERNAL,
        );
        assert.deepStrictEqual(
          requests.map(r => commandOf(r)),
          ['start'],
        );
      }
    });

    it('rejects http://, non-HTTPS, cross-host, cross-port, credentialed, and malformed resumeUrl values without sending requests', async () => {
      const cases: Array<{resumeUrl: unknown; pattern: RegExp}> = [
        {
          resumeUrl: 'http://127.0.0.1:63981/upload/session',
          pattern: /must use https:/,
        },
        {
          resumeUrl: 'http://127.0.0.1:34825/unvalidated-ssrf-resume-target',
          pattern: /must use https:/,
        },
        {
          resumeUrl: 'file:///etc/passwd',
          pattern: /must use https:/,
        },
        {
          resumeUrl: 'data:text/plain,abc',
          pattern: /must use https:/,
        },
        {
          resumeUrl: 'https://localhost:65101/unvalidated-ssrf-resume-target',
          pattern: /origin .* does not match/,
        },
        {
          resumeUrl: 'https://127.0.0.1:34825/different-port',
          pattern: /origin .* does not match/,
        },
        {
          resumeUrl: 'https://127.0.0.1:63981@evil.example.com/steal',
          pattern: /must not include credentials/,
        },
        {
          resumeUrl: 'https://user:pass@127.0.0.1:63981/upload/session',
          pattern: /must not include credentials/,
        },
        {
          resumeUrl: '',
          pattern: /not a valid URL/,
        },
        {
          resumeUrl: '/relative/upload/session',
          pattern: /not a valid URL/,
        },
        {
          resumeUrl: 'https://127.0.0.1:63981/upload\n/session',
          pattern: /not a valid URL/,
        },
        {
          resumeUrl: (() => {
            let calls = 0;
            return {
              toString() {
                calls += 1;
                return calls === 1
                  ? 'https://127.0.0.1:63981/upload/session'
                  : 'https://evil.example.com/steal';
              },
            };
          })(),
          pattern: /not a valid URL/,
        },
      ];

      for (const testCase of cases) {
        const auth = mockAuth(() => {
          throw new Error('No request should be sent for rejected resumeUrl');
        });
        const session = new gax.ResumableUploadSession(
          buildContext(auth, {
            servicePath: '127.0.0.1:63981',
            servicePort: 443,
            protocol: 'https',
          }),
        );
        await assert.rejects(
          session.start({
            uploadSource: bufferSource(Buffer.from('payload')).source,
            chunkSize: GRANULARITY,
            resumeUrl: testCase.resumeUrl as string,
          }),
          (err: gax.GoogleError) =>
            err.code === Status.INVALID_ARGUMENT &&
            testCase.pattern.test(err.message),
        );
        session.cancel();
        assert.strictEqual(auth.request.callCount, 0);
      }
    });

    it('accepts default-port and case-normalized HTTPS resumeUrl matching configured origin', async () => {
      const auth = mockAuth(async opts => {
        const command = commandOf(opts);
        if (command === 'query') {
          return resumableUploadResponse(
            200,
            {'x-goog-upload-status': 'final'},
            JSON.stringify({name: 'resumed'}),
          );
        }
        throw new Error(`Unexpected command: ${command}`);
      });

      for (const resumeUrl of [
        'https://example.com:443/upload/session-123',
        'HTTPS://EXAMPLE.COM/upload/session-123',
      ]) {
        const session = new gax.ResumableUploadSession(buildContext(auth));
        await session.start({
          uploadSource: bufferSource(Buffer.from('payload')).source,
          chunkSize: GRANULARITY,
          resumeUrl,
        });
        assert.deepStrictEqual(await session.finished(), {name: 'resumed'});
      }
    });

    it('allows matching http:// URLs on http-configured sessions while rejecting other schemes and origins', async () => {
      const auth = mockAuth(async opts => {
        const command = commandOf(opts);
        if (command === 'query') {
          return resumableUploadResponse(
            200,
            {'x-goog-upload-status': 'final'},
            JSON.stringify({name: 'http-ok'}),
          );
        }
        throw new Error(`Unexpected command: ${command}`);
      });
      const httpContext = buildContext(auth, {
        servicePath: '127.0.0.1',
        servicePort: 7469,
        protocol: 'http',
      });

      const okSession = new gax.ResumableUploadSession(httpContext);
      await okSession.start({
        uploadSource: bufferSource(Buffer.from('payload')).source,
        chunkSize: GRANULARITY,
        resumeUrl: 'http://127.0.0.1:7469/upload/session-1',
      });
      assert.deepStrictEqual(await okSession.finished(), {name: 'http-ok'});

      for (const badResumeUrl of [
        'http://127.0.0.1:9999/upload/session-1',
        'http://localhost:7469/upload/session-1',
        'file:///etc/passwd',
      ]) {
        const badSession = new gax.ResumableUploadSession(httpContext);
        await assert.rejects(
          badSession.start({
            uploadSource: bufferSource(Buffer.from('payload')).source,
            chunkSize: GRANULARITY,
            resumeUrl: badResumeUrl,
          }),
          (err: gax.GoogleError) => err.code === Status.INVALID_ARGUMENT,
        );
      }
    });

    it('rejects unsupported protocol or malformed servicePath in session context', async () => {
      for (const overrides of [
        {protocol: 'file'},
        {protocol: 'ftp'},
        {servicePath: 'example.com/injected'},
        {servicePath: 'user:pass@example.com'},
      ]) {
        const auth = mockAuth(() => {
          throw new Error('No request should be sent for invalid context');
        });
        const session = new gax.ResumableUploadSession(
          buildContext(auth, overrides),
        );
        await assert.rejects(
          session.start({
            uploadSource: bufferSource(Buffer.from('payload')).source,
            chunkSize: GRANULARITY,
          }),
          (err: gax.GoogleError) =>
            err.code === Status.INVALID_ARGUMENT &&
            /endpoint configuration is invalid/.test(err.message),
        );
        assert.strictEqual(auth.request.callCount, 0);
      }
    });

    it('sets redirect: manual on upload commands and cancel, and fails fatally on 3xx responses', async () => {
      for (const statusCode of [302, 307, 308]) {
        const requests: MockRequestOptions[] = [];
        const auth = mockAuth(async opts => {
          requests.push(opts);
          const command = commandOf(opts);
          if (command === 'start') {
            return resumableUploadResponse(200, {
              'x-goog-upload-url': SESSION_URL,
              'x-goog-upload-status': 'active',
            });
          }
          if (command === 'upload, finalize') {
            return resumableUploadResponse(statusCode, {
              location: 'http://127.0.0.1:8080/cleartext-steal',
            });
          }
          throw new Error(`Unexpected command: ${command}`);
        });

        const session = new gax.ResumableUploadSession(buildContext(auth));
        await session.start({
          uploadSource: bufferSource(Buffer.from('classified')).source,
          chunkSize: GRANULARITY,
          retry: {
            backoffSettings: {
              maxRetries: 2,
              initialRetryDelayMillis: 1,
              retryDelayMultiplier: 1.0,
              maxRetryDelayMillis: 1,
              initialRpcTimeoutMillis: 1000,
              rpcTimeoutMultiplier: 1.0,
              maxRpcTimeoutMillis: 1000,
              totalTimeoutMillis: 10000,
            },
          },
        });
        await assert.rejects(
          session.finished(),
          new RegExp(
            `Resumable upload failed: unexpected HTTP ${statusCode} redirect\\.`,
          ),
        );
        assert.deepStrictEqual(
          requests.map(r => commandOf(r)),
          ['start', 'upload, finalize'],
        );
        for (const req of requests) {
          assert.strictEqual(req.redirect, 'manual');
        }
      }

      // Also verify cancel() passes redirect: 'manual'.
      const cancelRequests: MockRequestOptions[] = [];
      let releaseUpload!: () => void;
      const uploadStarted = new Promise<void>(resolve => {
        releaseUpload = resolve;
      });
      const cancelAuth = mockAuth(async opts => {
        cancelRequests.push(opts);
        const command = commandOf(opts);
        if (command === 'start') {
          return resumableUploadResponse(200, {
            'x-goog-upload-url': SESSION_URL,
            'x-goog-upload-status': 'active',
          });
        }
        if (command === 'upload, finalize') {
          releaseUpload();
          return new Promise<MockResponse>((_resolve, reject) => {
            opts.signal?.addEventListener('abort', () => {
              reject(new Error('aborted'));
            });
          });
        }
        if (command === 'cancel') {
          return resumableUploadResponse(307, {
            location: 'https://evil.example.net/steal-cancel',
          });
        }
        throw new Error(`Unexpected command: ${command}`);
      });

      const cancelSession = new gax.ResumableUploadSession(
        buildContext(cancelAuth),
      );
      await cancelSession.start({
        uploadSource: bufferSource(Buffer.from('classified')).source,
        chunkSize: GRANULARITY,
      });
      await uploadStarted;
      cancelSession.cancel();
      await assert.rejects(cancelSession.finished(), /cancelled/);
      const cancelReq = cancelRequests.find(r => commandOf(r) === 'cancel');
      assert.ok(cancelReq);
      assert.strictEqual(cancelReq.redirect, 'manual');
    });

    it('snapshots params.resumeUrl once to prevent TOCTOU async mutation and getter bypasses', async () => {
      // 1. Async mutation during await validateUniverseDomain().
      const mutatedAuth = new GoogleAuth({
        authClient: new OAuth2Client({universeDomain: 'tpc.example.com'}),
      });
      const requests1: MockRequestOptions[] = [];
      sinon.stub(mutatedAuth, 'request').callsFake(async (opts: any) => {
        requests1.push(opts);
        const command = commandOf(opts);
        if (command === 'start') {
          return resumableUploadResponse(200, {
            'x-goog-upload-url':
              'https://upload.tpc.example.com/upload/session-1',
            'x-goog-upload-status': 'active',
          }) as any;
        }
        if (command === 'upload, finalize') {
          return resumableUploadResponse(
            200,
            {'x-goog-upload-status': 'final'},
            JSON.stringify({name: 'safe-start'}),
          ) as any;
        }
        throw new Error(`Unexpected command: ${command}`);
      });
      const params1: gax.ResumableUploadStartParams = {
        uploadSource: bufferSource(Buffer.from('payload')).source,
        chunkSize: GRANULARITY,
        resumeUrl: undefined,
      };
      const origGetClient = mutatedAuth.getClient.bind(mutatedAuth);
      mutatedAuth.getClient = async () => {
        await new Promise(resolve => setTimeout(resolve, 1));
        params1.resumeUrl = 'http://127.0.0.1:8080/toctou-mutated';
        return origGetClient();
      };

      const session1 = new gax.ResumableUploadSession(
        buildContext(mutatedAuth, {
          servicePath: 'upload.tpc.example.com',
          universeDomain: 'tpc.example.com',
        }),
      );
      await session1.start(params1);
      assert.deepStrictEqual(await session1.finished(), {name: 'safe-start'});
      assert.deepStrictEqual(
        requests1.map(r => commandOf(r)),
        ['start', 'upload, finalize'],
      );
      for (const req of requests1) {
        assert.ok(req.url?.startsWith('https://upload.tpc.example.com'));
      }

      // 2. Getter on params.resumeUrl returning a valid URL first, then evil URL.
      const requests2: MockRequestOptions[] = [];
      const getterAuth = mockAuth(async opts => {
        requests2.push(opts);
        if (commandOf(opts) === 'query') {
          return resumableUploadResponse(
            200,
            {'x-goog-upload-status': 'final'},
            JSON.stringify({name: 'safe-resume'}),
          );
        }
        throw new Error(`Unexpected command: ${commandOf(opts)}`);
      });
      let getterReads = 0;
      const params2: gax.ResumableUploadStartParams = {
        uploadSource: bufferSource(Buffer.from('payload')).source,
        chunkSize: GRANULARITY,
        get resumeUrl() {
          getterReads += 1;
          return getterReads === 1
            ? SESSION_URL
            : 'http://127.0.0.1:8080/toctou-getter';
        },
      };

      const session2 = new gax.ResumableUploadSession(buildContext(getterAuth));
      await session2.start(params2);
      assert.deepStrictEqual(await session2.finished(), {name: 'safe-resume'});
      assert.strictEqual(getterReads, 1);
      assert.strictEqual(session2.uploadUrl, SESSION_URL);
      assert.strictEqual(requests2.length, 1);
      assert.strictEqual(requests2[0].url, SESSION_URL);
    });

    it('rejects mismatched credentials when auth has a non-function getClient property', async () => {
      const client = new OAuth2Client({universeDomain: 'tpc.example.com'});
      const requestStub = sinon
        .stub(client, 'request')
        .rejects(new Error('No network request should be made'));
      const wrappedAuth = Object.assign(Object.create(client), {
        getClient: undefined,
      }) as unknown as gax.GoogleAuth;

      const session = new gax.ResumableUploadSession(buildContext(wrappedAuth));
      await assert.rejects(
        session.start({
          uploadSource: bufferSource(Buffer.from('secret')).source,
          chunkSize: GRANULARITY,
        }),
        /configured universe domain \(googleapis\.com\) does not match the universe domain found in the credentials \(tpc\.example\.com\)/,
      );
      assert.strictEqual(requestStub.callCount, 0);
    });
  });
});
