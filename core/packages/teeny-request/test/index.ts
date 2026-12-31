/**
 * @license
 * Copyright 2018 Google LLC. All Rights Reserved.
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

import assert from 'assert';
import {describe, it, afterEach, beforeEach} from 'mocha';
import nock from 'nock';
import {Readable} from 'stream';
import * as sinon from 'sinon';
import {teenyRequest} from '../src';
import {TeenyStatistics, TeenyStatisticsWarning} from '../src/TeenyStatistics';
import {pool} from '../src/agents';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const HttpProxyAgent = require('http-proxy-agent');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const HttpsProxyAgent = require('https-proxy-agent');

nock.disableNetConnect();
const uri = 'https://example.com';

function mockJson() {
  return nock(uri).get('/').reply(200, {hello: '🌍'});
}

function mockError() {
  return nock(uri).get('/').replyWithError('mock err');
}

describe('teeny', () => {
  const sandbox = sinon.createSandbox();
  let emitWarnStub: sinon.SinonStub;
  let statsStub: sinon.SinonStubbedInstance<TeenyStatistics>;

  beforeEach(() => {
    for (const v of [
      'http_proxy',
      'https_proxy',
      'HTTP_PROXY',
      'HTTPS_PROXY',
      'no_proxy',
      'NO_PROXY',
    ]) {
      delete process.env[v];
    }

    emitWarnStub = sandbox.stub(process, 'emitWarning');

    // don't mask other process warns
    emitWarnStub
      .callThrough()
      .withArgs(sinon.match.instanceOf(TeenyStatisticsWarning))
      .callsFake(() => {});

    // note: this stubs the already instantiated TeenyStatistics
    statsStub = sandbox.stub(teenyRequest.stats);
  });

  afterEach(() => {
    pool.clear();
    sandbox.restore();
    teenyRequest.resetStats();
    nock.cleanAll();
  });

  it('should get JSON', async () => {
    const scope = mockJson();
    teenyRequest({uri}, (error, response, body) => {
      assert.ifError(error);
      assert.strictEqual(response.statusCode, 200);
      assert.ok(body.hello);
      scope.done();
      // done();
    });
  });

  it('should set defaults', async () => {
    const scope = mockJson();
    const defaultRequest = teenyRequest.defaults({timeout: 60000});
    defaultRequest({uri}, (error, response, body) => {
      assert.ifError(error);
      assert.strictEqual(response.statusCode, 200);
      assert.ok(body.hello);
      scope.done();
    });
  });

  it('response event emits object compatible with request module', async () => {
    const reqHeaders = {fruit: 'banana'};
    const resHeaders = {veggies: 'carrots'};
    const scope = nock(uri).get('/').reply(202, 'ok', resHeaders);
    const reqStream = teenyRequest({uri, headers: reqHeaders});
    reqStream
      .on('response', res => {
        assert.strictEqual(res.statusCode, 202);
        assert.strictEqual(res.headers.veggies, 'carrots');
        assert.deepStrictEqual(res.request.headers, reqHeaders);
        assert.deepStrictEqual(res.toJSON(), {
          headers: resHeaders,
        });
        assert(res instanceof Readable);
        scope.done();
      })
      .on('error', err => {
        throw err;
      });
  });

  it('should include the request in the response', async () => {
    const path = '/?dessert=pie';
    const scope = nock(uri).get(path).reply(202);
    const headers = {dinner: 'tacos'};
    const url = `${uri}${path}`;
    teenyRequest({url, headers}, (error, response) => {
      assert.ifError(error);
      const req = response.request;
      assert.deepStrictEqual(req.headers, headers);
      assert.strictEqual(req.href, url);
      scope.done();
    });
  });

  it('should not wrap the error', async () => {
    const scope = nock(uri)
      .get('/')
      .reply(200, '🚨', {'content-type': 'application/json'});
    teenyRequest({uri}, err => {
      assert.ok(err);
      assert.ok(err!.message.match(/^invalid json response body/));
      scope.done();
    });
  });

  it('should include headers in the response', async () => {
    const headers = {dinner: 'tacos'};
    const body = {hello: '🌍'};
    const scope = nock(uri).get('/').reply(200, body, headers);
    teenyRequest({uri}, (err, res) => {
      assert.ifError(err);
      assert.strictEqual(headers['dinner'], res.headers['dinner']);
      scope.done();
    });
  });

  it('should accept fetch Headers', done => {
    const body = {dish: '🍕'};
    const scope = nock(uri)
      .post('/')
      .matchHeader('dinner', 'pizza')
      .matchHeader('content-type', 'application/json')
      .reply(200, body, {country: 'Italy'});

    const headers = new Headers();
    headers.set('dinner', 'pizza');
    teenyRequest({uri, headers, json: body, method: 'POST'}, (err, res) => {
      assert.ifError(err);
      assert.strictEqual(res.headers['country'], 'Italy');
      assert.strictEqual(res.headers['content-type'], 'application/json');
      scope.done();
      done();
    });
  });

  it('should accept the forever option', async () => {
    const scope = nock(uri).get('/').reply(200);
    teenyRequest({uri, forever: true}, (err, res) => {
      assert.ifError(err);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      assert.strictEqual((res.request.agent as any).keepAlive, true);
      scope.done();
    });
  });

  it('should allow setting compress/gzip to true', async () => {
    const reqheaders = {
      'Accept-Encoding': 'gzip,deflate',
    };

    const scope = nock(uri, {reqheaders}).get('/').reply(200);

    teenyRequest({uri, gzip: true}, err => {
      assert.ifError(err);
      scope.done();
    });
  });

  it('should allow setting compress/gzip to false', async () => {
    const badheaders = ['Accept-Encoding'];

    const scope = nock(uri, {badheaders}).get('/').reply(200);

    teenyRequest({uri, gzip: false}, err => {
      assert.ifError(err);
      scope.done();
    });
  });

  const envVars = ['http_proxy', 'https_proxy', 'HTTP_PROXY', 'HTTPS_PROXY'];
  for (const v of envVars) {
    it(`should respect ${v} environment variable for proxy config`, () => {
      sandbox.stub(process, 'env').value({[v]: 'https://fake.proxy'});
      const expectedBody = {hello: '🌎'};
      const scope = nock(uri).get('/').reply(200, expectedBody);
      teenyRequest({uri}, (err, res, body) => {
        scope.done();
        assert.ifError(err);
        assert.deepStrictEqual(expectedBody, body);
        assert.ok(res.request.agent instanceof HttpsProxyAgent);
        return;
      });
    });
  }

  it('should create http proxy if upstream scheme is http', async () => {
    sandbox.stub(process, 'env').value({http_proxy: 'https://fake.proxy'});
    const expectedBody = {hello: '🌎'};
    const scope = nock('http://example.com').get('/').reply(200, expectedBody);
    teenyRequest({uri: 'http://example.com'}, (err, res, body) => {
      scope.done();
      assert.ifError(err);
      assert.deepStrictEqual(expectedBody, body);
      assert.ok(res.request.agent instanceof HttpProxyAgent);
      return;
    });
  });

  it('should use proxy if set in request options', async () => {
    const expectedBody = {hello: '🌎'};
    const scope = nock(uri).get('/').reply(200, expectedBody);
    teenyRequest({uri, proxy: 'https://fake.proxy'}, (err, res, body) => {
      scope.done();
      assert.ifError(err);
      assert.deepStrictEqual(expectedBody, body);
      assert.ok(res.request.agent instanceof HttpsProxyAgent);
      return;
    });
  });

  // see: https://github.com/googleapis/nodejs-storage/issues/798
  it('should not throw exception when piped through pumpify', async () => {
    const scope = mockJson();
    const stream = teenyRequest({uri});
    // set the encoding for the returned stream
    stream.setEncoding('utf8');

    // collect the buffers, then concat later for performance
    const content: string[] = [];
    for await (const data of stream) {
      content.push(data);
    }

    assert.deepStrictEqual(JSON.parse(content.join('')), {hello: '🌍'});
    scope.done();
  });

  it('should emit response event when called without callback', async () => {
    const scope = mockJson();
    teenyRequest({uri}).on('response', res => {
      assert.ok(res);
      scope.done();
      return;
    });
  });

  it('should pipe response stream to user', () => {
    const scope = mockJson();
    teenyRequest({uri})
      .on('error', err => {
        throw err;
      })
      .on('data', () => {
        scope.done();
      });
  });

  it('should not pipe response stream to user unless they ask for it', async () => {
    const scope = mockJson();
    const stream = teenyRequest({uri}).on('error', err => {
      throw err;
    });
    stream.on('response', responseStream => {
      // We are using an internal property of Readable to get the number of
      // active readers. The property changed from `pipesCount: number` in
      // Node.js 12.x and below to `pipes: Array` in Node.js 13.x.
      let numPipes =
        responseStream.body._readableState.pipesCount ??
        responseStream.body._readableState.pipes?.length;
      assert.strictEqual(numPipes, 0);
      stream.on('data', () => {
        numPipes =
          responseStream.body._readableState.pipesCount ??
          responseStream.body._readableState.pipes?.length;
        assert.strictEqual(numPipes, 1);
        scope.done();
      });
    });
  });

  it('should expose TeenyStatistics instance', () => {
    assert.ok(teenyRequest.stats instanceof TeenyStatistics);
  });

  it('should allow resetting statistics', () => {
    const oldStats = teenyRequest.stats;
    teenyRequest.resetStats();
    assert.notStrictEqual(teenyRequest.stats, oldStats);
    assert.ok(teenyRequest.stats instanceof TeenyStatistics);
  });

  it('should keep the original stats options when resetting', () => {
    statsStub.getOptions.restore();
    statsStub.setOptions.restore();
    teenyRequest.stats.setOptions({concurrentRequests: 42});
    teenyRequest.resetStats();
    const newOptions = teenyRequest.stats.getOptions();
    assert.deepStrictEqual(newOptions, {concurrentRequests: 42});
  });

  it('should emit warning on too many concurrent requests', () => {
    statsStub.setOptions.restore();
    statsStub.requestStarting.restore();
    teenyRequest.stats.setOptions({concurrentRequests: 1});

    const scope = mockJson();
    teenyRequest({uri}, () => {
      assert.ok(emitWarnStub.calledOnce);
      scope.done();
    });
  });

  it('should track stats, callback mode, success', () => {
    const scope = mockJson();
    teenyRequest({uri}, () => {
      assert.ok(statsStub.requestStarting.calledOnceWithExactly());
      assert.ok(statsStub.requestFinished.calledOnceWithExactly());
      scope.done();
    });
  });

  it('should track stats, callback mode, failure', () => {
    const scope = mockError();
    teenyRequest({uri}, err => {
      assert.ok(err);
      assert.ok(statsStub.requestStarting.calledOnceWithExactly());
      assert.ok(statsStub.requestFinished.calledOnceWithExactly());
      scope.done();
    });
  });

  it('should track stats, stream mode, success', () => {
    const scope = mockJson();
    const readable = teenyRequest({uri});
    assert.ok(statsStub.requestStarting.calledOnceWithExactly());

    readable.once('response', () => {
      assert.ok(statsStub.requestFinished.calledOnceWithExactly());
      scope.done();
    });
  });

  it('should track stats, stream mode, failure', () => {
    const scope = mockError();
    const readable = teenyRequest({uri});
    assert.ok(statsStub.requestStarting.calledOnceWithExactly());

    readable.once('error', err => {
      assert.ok(err);
      assert.ok(statsStub.requestFinished.calledOnceWithExactly());
      scope.done();
    });
  });

  it('should accept a Buffer as the body of a request', () => {
    const scope = nock(uri).post('/', 'hello').reply(200, '🌍');
    teenyRequest(
      {uri, method: 'POST', body: Buffer.from('hello')},
      (error, response, body) => {
        assert.ifError(error);
        assert.strictEqual(response.statusCode, 200);
        assert.strictEqual(body, '🌍');
        scope.done();
      },
    );
  });

  it('should accept a plain string as the body of a request', () => {
    const scope = nock(uri).post('/', 'hello').reply(200, '🌍');
    teenyRequest(
      {uri, method: 'POST', body: 'hello'},
      (error, response, body) => {
        assert.ifError(error);
        assert.strictEqual(response.statusCode, 200);
        assert.strictEqual(body, '🌍');
        scope.done();
      },
    );
  });

  it('should accept json as the body of a request', () => {
    const body = {hello: '🌍'};
    const scope = nock(uri).post('/', JSON.stringify(body)).reply(200, '👋');
    teenyRequest({uri, method: 'POST', json: body}, (error, response, body) => {
      assert.ifError(error);
      assert.strictEqual(response.statusCode, 200);
      assert.strictEqual(body, '👋');
      scope.done();
    });
  });

  // TODO multipart is broken with 2 strings
  // see: https://github.com/googleapis/teeny-request/issues/168
  it.skip('should track stats, multipart mode, success', done => {
    const scope = mockJson();
    teenyRequest(
      {
        method: 'POST',
        headers: {},
        multipart: [{body: 'foo'}, {body: 'bar'}],
        uri,
      },
      () => {
        assert.ok(statsStub.requestStarting.calledOnceWithExactly());
        assert.ok(statsStub.requestFinished.calledOnceWithExactly());
        scope.done();
        done();
      },
    );
  });

  it.skip('should track stats, multipart mode, failure', () => {
    const scope = mockError();
    teenyRequest(
      {
        method: 'POST',
        headers: {},
        multipart: [{body: 'foo'}, {body: 'bar'}],
        uri,
      },
      err => {
        assert.ok(err);
        assert.ok(statsStub.requestStarting.calledOnceWithExactly());
        assert.ok(statsStub.requestFinished.calledOnceWithExactly());
        scope.done();
      },
    );
  });

  it('should throw an exception if uri is an empty string', () => {
    assert.throws(
      () => {
        teenyRequest({uri: ''});
      },
      /Missing uri or url in reqOpts/,
      'Did not throw with expected message',
    );
  });

  it('should throw an exception if url is an empty string', () => {
    assert.throws(
      () => {
        teenyRequest({url: ''});
      },
      /Missing uri or url in reqOpts/,
      'Did not throw with expected message',
    );
  });

  it('should support bunFetch transport for json, text, multipart, gzip, redirects, and timeouts', async () => {
    const globalRecord = globalThis as Record<string, unknown>;
    const hadBun = 'Bun' in globalRecord;
    try {
      if (!hadBun) {
        globalRecord.Bun = {};
      }
      const jsonScope = nock(uri)
        .post('/')
        .reply(200, {ok: true}, {
          'content-type': 'application/json',
          'x-multi': ['a', 'b'],
        } as unknown as Record<string, string>);
      await new Promise<void>((resolve, reject) => {
        const customHeaders = {} as Headers;
        Object.defineProperty(customHeaders, 'entries', {
          value: () =>
            [
              ['x-custom', '1'],
              ['accept-encoding', 'gzip'],
            ][Symbol.iterator](),
          enumerable: false,
        });
        teenyRequest(
          {uri, method: 'POST', json: {hi: 1}, headers: customHeaders},
          (err, res, body) => {
            if (err) return reject(err);
            try {
              assert.strictEqual(res.statusCode, 200);
              assert.deepStrictEqual(body, {ok: true});
              jsonScope.done();
              resolve();
            } catch (e) {
              reject(e);
            }
          },
        );
      });

      const redirectScope = nock(uri)
        .get('/old')
        .reply(302, '', {Location: `${uri}/new`});
      const redirectTargetScope = nock(uri)
        .get('/new')
        .reply(200, {redirected: true});
      await new Promise<void>((resolve, reject) => {
        teenyRequest({uri: `${uri}/old`}, (err, res) => {
          if (err) return reject(err);
          try {
            assert.strictEqual(res.statusCode, 302);
            redirectScope.done();
            assert.strictEqual(redirectTargetScope.isDone(), false);
            resolve();
          } catch (e) {
            reject(e);
          }
        });
      });

      const badJsonScope = nock(uri)
        .get('/')
        .reply(200, 'not-json', {'content-type': 'application/json'});
      await new Promise<void>((resolve, reject) => {
        teenyRequest({uri}, err => {
          try {
            assert.ok(err);
            assert.match(err.message, /^invalid json response body/);
            badJsonScope.done();
            resolve();
          } catch (e) {
            reject(e);
          }
        });
      });

      const multipartScope = nock(uri).post('/').reply(200, 'uploaded');
      await new Promise<void>((resolve, reject) => {
        teenyRequest(
          {
            uri,
            method: 'POST',
            headers: {},
            multipart: [{body: 'part1'}, {body: Readable.from(['part2'])}],
          },
          (err, res, body) => {
            if (err) return reject(err);
            try {
              assert.strictEqual(res.statusCode, 200);
              assert.strictEqual(body, 'uploaded');
              multipartScope.done();
              resolve();
            } catch (e) {
              reject(e);
            }
          },
        );
      });

      const zlib = await import('zlib');
      const gzipped = zlib.gzipSync(
        Buffer.from(JSON.stringify({zipped: true})),
      );
      const gzipScope = nock(uri).get('/').reply(200, gzipped, {
        'content-type': 'application/json',
        'content-encoding': 'gzip',
      });
      await new Promise<void>((resolve, reject) => {
        teenyRequest({uri, gzip: true}, (err, res, body) => {
          if (err) return reject(err);
          try {
            assert.strictEqual(res.statusCode, 200);
            assert.deepStrictEqual(body, {zipped: true});
            gzipScope.done();
            resolve();
          } catch (e) {
            reject(e);
          }
        });
      });

      const crossOriginRedirectScope = nock(uri)
        .get('/cross')
        .reply(302, '', {Location: 'https://other.example.com/target'});
      const otherOriginScope = nock('https://other.example.com')
        .get('/target')
        .reply(200, {leaked: true});
      await new Promise<void>((resolve, reject) => {
        teenyRequest(
          {
            uri: `${uri}/cross`,
            headers: {
              Authorization: 'Bearer secret',
              'Proxy-Authorization': 'Basic proxy-secret',
              Cookie: 'sid=123',
              'x-goog-api-key': 'secret-api-key',
            },
          },
          (err, res) => {
            if (err) return reject(err);
            try {
              assert.strictEqual(res.statusCode, 302);
              crossOriginRedirectScope.done();
              assert.strictEqual(otherOriginScope.isDone(), false);
              resolve();
            } catch (e) {
              reject(e);
            }
          },
        );
      });

      const compactJsonScope = nock(uri)
        .get('/compact-json')
        .reply(200, JSON.stringify({compactJson: true}), {
          'content-type': 'application/json;charset=utf-8',
        });
      await new Promise<void>((resolve, reject) => {
        teenyRequest({uri: `${uri}/compact-json`}, (err, res, body) => {
          if (err) return reject(err);
          try {
            assert.strictEqual(res.statusCode, 200);
            assert.deepStrictEqual(body, {compactJson: true});
            compactJsonScope.done();
            resolve();
          } catch (e) {
            reject(e);
          }
        });
      });

      const timeoutScope = nock(uri).get('/').delayConnection(100).reply(200);
      await new Promise<void>((resolve, reject) => {
        teenyRequest({uri, timeout: 10}, err => {
          try {
            assert.ok(err);
            assert.strictEqual((err as {code?: string}).code, 'ETIMEDOUT');
            timeoutScope.done();
            resolve();
          } catch (e) {
            reject(e);
          }
        });
      });

      const http = await import('http');
      nock.enableNetConnect('127.0.0.1');
      const server = http.createServer((req, res) => {
        if (req.url === '/mid-body-stall') {
          res.writeHead(200, {'content-type': 'text/plain'});
          res.write('partial-chunk');
          // Intentionally stall mid-body without calling res.end()
        } else if (req.url === '/gzip-reset') {
          res.writeHead(200, {
            'content-type': 'application/json',
            'content-encoding': 'gzip',
          });
          res.write(gzipped.subarray(0, 8));
          setTimeout(() => {
            res.socket?.destroy();
          }, 10);
        }
      });
      await new Promise<void>(resolve =>
        server.listen(0, '127.0.0.1', resolve),
      );
      const port = (server.address() as {port: number}).port;
      try {
        await new Promise<void>((resolve, reject) => {
          teenyRequest(
            {uri: `http://127.0.0.1:${port}/mid-body-stall`, timeout: 40},
            err => {
              try {
                assert.ok(err);
                assert.strictEqual((err as {code?: string}).code, 'ETIMEDOUT');
                assert.strictEqual(
                  (err as {type?: string}).type,
                  'request-timeout',
                );
                resolve();
              } catch (e) {
                reject(e);
              }
            },
          );
        });

        await new Promise<void>((resolve, reject) => {
          teenyRequest(
            {uri: `http://127.0.0.1:${port}/gzip-reset`, gzip: true},
            err => {
              try {
                assert.ok(err);
                resolve();
              } catch (e) {
                reject(e);
              }
            },
          );
        });
      } finally {
        server.closeAllConnections?.();
        await new Promise<void>(resolve => server.close(() => resolve()));
        nock.disableNetConnect();
      }

      const multibyteContentLengthScope = nock(uri)
        .post('/content-length-utf8', 'hello 🌍')
        .matchHeader('content-length', '10')
        .reply(200, 'ok');
      await new Promise<void>((resolve, reject) => {
        teenyRequest(
          {
            uri: `${uri}/content-length-utf8`,
            method: 'POST',
            body: 'hello 🌍',
          },
          (err, res, body) => {
            if (err) return reject(err);
            try {
              assert.strictEqual(res.statusCode, 200);
              assert.strictEqual(body, 'ok');
              multibyteContentLengthScope.done();
              resolve();
            } catch (e) {
              reject(e);
            }
          },
        );
      });

      const contentLengthScope = nock(uri)
        .post('/content-length', 'hello')
        .matchHeader('content-length', '5')
        .reply(200, 'ok');
      await new Promise<void>((resolve, reject) => {
        teenyRequest(
          {uri: `${uri}/content-length`, method: 'POST', body: 'hello'},
          (err, res, body) => {
            if (err) return reject(err);
            try {
              assert.strictEqual(res.statusCode, 200);
              assert.strictEqual(body, 'ok');
              contentLengthScope.done();
              resolve();
            } catch (e) {
              reject(e);
            }
          },
        );
      });

      for (const method of ['POST', 'PUT']) {
        const emptyBodyLengthScope = nock(uri)
          .intercept(`/empty-${method.toLowerCase()}`, method)
          .matchHeader('content-length', '0')
          .reply(200, 'ok');
        await new Promise<void>((resolve, reject) => {
          teenyRequest(
            {uri: `${uri}/empty-${method.toLowerCase()}`, method},
            (err, res, body) => {
              if (err) return reject(err);
              try {
                assert.strictEqual(res.statusCode, 200);
                assert.strictEqual(body, 'ok');
                emptyBodyLengthScope.done();
                resolve();
              } catch (e) {
                reject(e);
              }
            },
          );
        });
      }

      for (const enc of ['gzip', 'deflate', 'br']) {
        const emptyEncScope = nock(uri)
          .get(`/empty-${enc}`)
          .reply(200, Buffer.alloc(0), {
            'content-type': 'text/plain',
            'content-encoding': enc,
          });
        await new Promise<void>((resolve, reject) => {
          teenyRequest(
            {uri: `${uri}/empty-${enc}`, gzip: true},
            (err, res, body) => {
              if (err) return reject(err);
              try {
                assert.strictEqual(res.statusCode, 200);
                assert.strictEqual(body, '');
                emptyEncScope.done();
                resolve();
              } catch (e) {
                reject(e);
              }
            },
          );
        });
      }

      const rawDeflated = zlib.deflateRawSync(
        Buffer.from(JSON.stringify({deflated: 'raw-rfc1951'})),
      );
      const rawDeflateScope = nock(uri)
        .get('/raw-deflate')
        .reply(200, rawDeflated, {
          'content-type': 'application/json',
          'content-encoding': 'deflate',
        });
      await new Promise<void>((resolve, reject) => {
        teenyRequest(
          {uri: `${uri}/raw-deflate`, gzip: true},
          (err, res, body) => {
            if (err) return reject(err);
            try {
              assert.strictEqual(res.statusCode, 200);
              assert.deepStrictEqual(body, {deflated: 'raw-rfc1951'});
              rawDeflateScope.done();
              resolve();
            } catch (e) {
              reject(e);
            }
          },
        );
      });

      const zlibDeflated = zlib.deflateSync(
        Buffer.from(JSON.stringify({deflated: 'zlib-rfc1950'})),
      );
      const zlibDeflateScope = nock(uri)
        .get('/zlib-deflate')
        .reply(200, zlibDeflated, {
          'content-type': 'application/json',
          'content-encoding': 'deflate',
        });
      await new Promise<void>((resolve, reject) => {
        teenyRequest(
          {uri: `${uri}/zlib-deflate`, gzip: true},
          (err, res, body) => {
            if (err) return reject(err);
            try {
              assert.strictEqual(res.statusCode, 200);
              assert.deepStrictEqual(body, {deflated: 'zlib-rfc1950'});
              zlibDeflateScope.done();
              resolve();
            } catch (e) {
              reject(e);
            }
          },
        );
      });
    } finally {
      if (!hadBun) {
        delete globalRecord.Bun;
      }
    }
  });

  it('should not follow 3xx redirects against real loopback servers on Node and Bun', async () => {
    const http = await import('http');
    const globalRecord = globalThis as Record<string, unknown>;
    const hadBun = 'Bun' in globalRecord;
    const prevHttpProxy = process.env.HTTP_PROXY;
    const prevHttpProxyLower = process.env.http_proxy;
    const prevNoProxy = process.env.NO_PROXY;
    delete process.env.HTTP_PROXY;
    delete process.env.http_proxy;
    process.env.NO_PROXY = '127.0.0.1';

    let originHits = 0;
    let targetHits = 0;
    let currentStatus = 302;
    let targetOrigin = '';

    const targetServer = http.createServer((req, res) => {
      targetHits++;
      req.resume();
      res.writeHead(200, {
        'content-type': 'application/json',
        connection: 'close',
      });
      res.end(JSON.stringify({leaked: true}));
    });
    const originServer = http.createServer((req, res) => {
      originHits++;
      req.resume();
      res.writeHead(currentStatus, {
        location: `${targetOrigin}/redirect-target`,
        connection: 'close',
      });
      res.end();
    });

    await Promise.all([
      new Promise<void>(resolve =>
        targetServer.listen(0, '127.0.0.1', resolve),
      ),
      new Promise<void>(resolve =>
        originServer.listen(0, '127.0.0.1', resolve),
      ),
    ]);
    targetOrigin = `http://127.0.0.1:${(targetServer.address() as {port: number}).port}`;
    const originBase = `http://127.0.0.1:${(originServer.address() as {port: number}).port}`;

    nock.enableNetConnect('127.0.0.1');
    try {
      const modes = hadBun ? [true] : [false, true];
      for (const simulateBun of modes) {
        if (!hadBun) {
          if (simulateBun) {
            globalRecord.Bun = {};
          } else {
            delete globalRecord.Bun;
          }
        }
        for (const status of [301, 302, 303, 307, 308]) {
          originHits = 0;
          targetHits = 0;
          currentStatus = status;

          await new Promise<void>((resolve, reject) => {
            teenyRequest(
              {
                uri: `${originBase}/resource`,
                method: status === 307 || status === 308 ? 'POST' : 'GET',
                json:
                  status === 307 || status === 308
                    ? {secret: 'top-secret'}
                    : undefined,
                headers: {
                  'x-goog-api-key': 'secret-api-key',
                  'x-goog-encryption-key': 'csek-secret',
                },
              },
              (err, res) => {
                if (err) return reject(err);
                try {
                  assert.strictEqual(res.statusCode, status);
                  assert.strictEqual(originHits, 1);
                  assert.strictEqual(targetHits, 0);
                  resolve();
                } catch (e) {
                  reject(e);
                }
              },
            );
          });
        }
      }
    } finally {
      if (!hadBun) {
        delete globalRecord.Bun;
      }
      if (prevHttpProxy !== undefined) {
        process.env.HTTP_PROXY = prevHttpProxy;
      }
      if (prevHttpProxyLower !== undefined) {
        process.env.http_proxy = prevHttpProxyLower;
      }
      if (prevNoProxy === undefined) {
        delete process.env.NO_PROXY;
      } else {
        process.env.NO_PROXY = prevNoProxy;
      }
      nock.disableNetConnect();
      originServer.closeAllConnections?.();
      targetServer.closeAllConnections?.();
      await Promise.all([
        new Promise<void>(resolve => originServer.close(() => resolve())),
        new Promise<void>(resolve => targetServer.close(() => resolve())),
      ]);
    }
  });
});
