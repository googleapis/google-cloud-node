// Copyright 2018 Google LLC
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//    http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import assert from 'assert';
import http from 'http';
import {AddressInfo} from 'net';
import nock from 'nock';
import {createSandbox, fake} from 'sinon';
import stream, {Readable} from 'stream';
import {describe, it, beforeEach, afterEach} from 'mocha';
import {HttpsProxyAgent} from 'https-proxy-agent';
import {ClientRequest} from 'http';
import {
  Gaxios,
  GaxiosError,
  request,
  GaxiosOptions,
  GaxiosResponse,
  GaxiosPromise,
} from '../src/index.js';
import {
  AIPErrorInterface,
  GAXIOS_ERROR_SYMBOL,
  GaxiosOptionsPrepared,
} from '../src/common.js';
import util from '../src/util.cjs';

import fs from 'fs';
import path from 'path';
import ts from 'typescript';

const pkg = util.pkg;

nock.disableNetConnect();

const sandbox = createSandbox();
afterEach(() => {
  sandbox.restore();
  nock.cleanAll();
});

const url = 'https://example.com';

function setEnv(obj: {}) {
  return sandbox.stub(process, 'env').value(obj);
}

describe('🦖 option validation', () => {
  it('should throw an error if a url is not provided', async () => {
    await assert.rejects(request({}), /URL is required/);
  });
});

describe('🚙 error handling', () => {
  it('should throw on non-2xx responses by default', async () => {
    const scope = nock(url).get('/').reply(500);
    await assert.rejects(request({url}), (err: GaxiosError) => {
      scope.done();
      return err.status === 500;
    });
  });

  it('should throw the error as a GaxiosError object, regardless of Content-Type header', async () => {
    const body: AIPErrorInterface = {
      error: {
        message: 'File not found',
        code: 404,
        status: 'NOT FOUND',
        details: [
          {
            some: 'details',
          },
        ],
      },
    };
    const scope = nock(url).get('/').reply(404, body);
    await assert.rejects(
      request<JSON>({url, responseType: 'json'}),
      (err: GaxiosError) => {
        scope.done();

        assert.deepStrictEqual(err.cause, body.error);

        return err.status === 404 && err.message === 'File not found';
      },
    );
  });

  it('should throw the error as a `GaxiosError` object (with the message as a string), even if the request type is requested as an arraybuffer', async () => {
    const body = {
      error: {
        status: 404,
        message: 'File not found',
      },
    };
    const scope = nock(url).get('/').reply(404, body);

    await assert.rejects(
      request<ArrayBuffer>({url, responseType: 'arraybuffer'}),
      (err: GaxiosError) => {
        scope.done();
        return (
          err.status === 404 &&
          err.message === 'Request failed with status code 404' &&
          err.response?.data.error.message === 'File not found'
        );
      },
    );
  });

  it('should handle AIP-193 error bodies: passes API error in message', async () => {
    const body = {
      error: {
        code: 429,
        message:
          "The zone 'us-east1-a' does not have enough resources available to fulfill the request. Try a different zone, or try again later.",
        status: 'RESOURCE_EXHAUSTED',
        details: [],
      },
    };
    const readableStream = Readable.from(JSON.stringify(body));
    const scope = nock(url).get('/').reply(429, readableStream);

    await assert.rejects(
      request<ArrayBuffer>({url, responseType: 'stream'}),
      (err: GaxiosError) => {
        scope.done();
        const apiError = JSON.parse(err.message);
        return (
          apiError.error.code === 429 &&
          apiError.error.message ===
            "The zone 'us-east1-a' does not have enough resources available to fulfill the request. Try a different zone, or try again later." &&
          apiError.error.status === 'RESOURCE_EXHAUSTED' &&
          Array.isArray(apiError.error.details) &&
          apiError.error.details.length === 0
        );
      },
    );
  });

  describe('should handle stream error responses', () => {
    it('split across multiple string chunks', async () => {
      const chunks = [
        '{"error": {"code": 400, ',
        '"message": "Invalid ',
        'argument", "status": "INVALID_ARGUMENT"}}',
      ];
      const readableStream = Readable.from(chunks);
      const scope = nock(url).get('/').reply(400, readableStream);

      await assert.rejects(
        request({url, responseType: 'stream'}),
        (err: GaxiosError) => {
          scope.done();
          const apiError = JSON.parse(err.message);
          return (
            apiError.error.code === 400 &&
            apiError.error.message === 'Invalid argument' &&
            apiError.error.status === 'INVALID_ARGUMENT'
          );
        },
      );
    });

    it('split across multiple Buffer chunks', async () => {
      const chunks = [
        Buffer.from('{"error": {"code": 400, '),
        Buffer.from('"message": "Invalid '),
        Buffer.from('argument", "status": "INVALID_ARGUMENT"}}'),
      ];
      const readableStream = Readable.from(chunks);
      const scope = nock(url).get('/').reply(400, readableStream);

      await assert.rejects(
        request({url, responseType: 'stream'}),
        (err: GaxiosError) => {
          scope.done();
          const apiError = JSON.parse(err.message);
          return (
            apiError.error.code === 400 &&
            apiError.error.message === 'Invalid argument' &&
            apiError.error.status === 'INVALID_ARGUMENT'
          );
        },
      );
    });

    it('split across multiple Uint8Array chunks', async () => {
      const chunks = [
        new Uint8Array(Buffer.from('{"error": {"code": 400, ')),
        new Uint8Array(Buffer.from('"message": "Invalid ')),
        new Uint8Array(
          Buffer.from('argument", "status": "INVALID_ARGUMENT"}}'),
        ),
      ];
      const readableStream = Readable.from(chunks);
      const scope = nock(url).get('/').reply(400, readableStream);

      await assert.rejects(
        request({url, responseType: 'stream'}),
        (err: GaxiosError) => {
          scope.done();
          const apiError = JSON.parse(err.message);
          return (
            apiError.error.code === 400 &&
            apiError.error.message === 'Invalid argument' &&
            apiError.error.status === 'INVALID_ARGUMENT'
          );
        },
      );
    });

    it('split across mixed type chunks (string, Buffer, Uint8Array)', async () => {
      const chunks = [
        '{"error": {"code": 400, ',
        Buffer.from('"message": "Invalid '),
        new Uint8Array(
          Buffer.from('argument", "status": "INVALID_ARGUMENT"}}'),
        ),
      ];
      const readableStream = Readable.from(chunks);
      const scope = nock(url).get('/').reply(400, readableStream);

      await assert.rejects(
        request({url, responseType: 'stream'}),
        (err: GaxiosError) => {
          scope.done();
          const apiError = JSON.parse(err.message);
          return (
            apiError.error.code === 400 &&
            apiError.error.message === 'Invalid argument' &&
            apiError.error.status === 'INVALID_ARGUMENT'
          );
        },
      );
    });
  });

  it('should not throw an error during a translation error', () => {
    const notJSON = '.';
    const response = {
      config: {
        responseType: 'json',
      },
      data: notJSON,
      status: 500,
      statusText: '',
      headers: new Headers(),
      // workaround for `node-fetch`'s `.data` deprecation...
      bodyUsed: true,
    } as GaxiosResponse;

    const error = new GaxiosError(
      'translation test',
      {} as GaxiosOptionsPrepared,
      response,
    );

    assert(error.response);
    assert.equal(error.response.data, notJSON);
  });

  it('should support `instanceof` for GaxiosErrors of the same version', () => {
    class A extends GaxiosError {}

    const wrongVersion = {[GAXIOS_ERROR_SYMBOL]: '0.0.0'};
    const correctVersion = {[GAXIOS_ERROR_SYMBOL]: pkg.version};
    const child = new A('', {} as GaxiosOptionsPrepared);

    assert.equal(wrongVersion instanceof GaxiosError, false);
    assert.equal(correctVersion instanceof GaxiosError, true);
    assert.equal(child instanceof GaxiosError, true);
  });
});

describe('🥁 configuration options', () => {
  it('should accept `URL` objects', async () => {
    const scope = nock(url).get('/').reply(204);
    const res = await request({url: new URL(url)});
    scope.done();
    assert.strictEqual(res.status, 204);
  });

  it('should accept `Request` objects', async () => {
    const scope = nock(url).get('/').reply(204);
    const res = await request(new Request(url));
    scope.done();
    assert.strictEqual(res.status, 204);
  });

  it('should use options passed into the constructor', async () => {
    const scope = nock(url).head('/').reply(200);
    const inst = new Gaxios({method: 'HEAD'});
    const res = await inst.request({url});
    scope.done();
    assert.strictEqual(res.config.method, 'HEAD');
  });

  it('should handle nested options passed into the constructor', async () => {
    const scope = nock(url).get('/').reply(200);
    const inst = new Gaxios({headers: new Headers({apple: 'juice'})});
    const res = await inst.request({
      url,
      headers: {figgy: 'pudding'},
    });
    scope.done();
    assert.strictEqual(res.config.headers.get('apple'), 'juice');
    assert.strictEqual(res.config.headers.get('figgy'), 'pudding');
  });

  it('should allow setting a base url in the options', async () => {
    const scope = nock(url).get('/v1/mango').reply(200, {});
    const inst = new Gaxios({baseURL: `${url}/v1/`});
    const res = await inst.request({url: 'mango'});
    scope.done();
    assert.deepStrictEqual(res.data, {});
  });

  it('should allow overriding valid status', async () => {
    const scope = nock(url).get('/').reply(304);
    const res = await request({url, validateStatus: () => true});
    scope.done();
    assert.strictEqual(res.status, 304);
  });

  it('should allow setting maxContentLength', async () => {
    const body = {hello: '🌎'};
    const scope = nock(url)
      .get('/')
      .reply(200, body, {'content-length': body.toString().length.toString()});
    const maxContentLength = 1;
    await assert.rejects(request({url, maxContentLength}), (err: Error) => {
      return err instanceof GaxiosError && /limit/.test(err.message);
    });

    scope.done();
  });

  it('should enforce maxContentLength on responses without a Content-Length header', async () => {
    const body = {hello: 'world'};
    for (const responseType of [
      'json',
      'text',
      'arraybuffer',
      'blob',
    ] as const) {
      // nock's .reply(200, body) omits Content-Length unless .replyContentLength()
      // or an explicit 'content-length' header is specified, so this exercises
      // the stream byte-counting limit ('over limit: 5') rather than the upfront
      // Content-Length header check ("Response's `Content-Length` is over the limit.").
      const scope = nock(url).get('/').reply(200, body);
      await assert.rejects(
        request({url, maxContentLength: 5, responseType}),
        (err: Error) =>
          err instanceof GaxiosError && /over limit: 5/.test(err.message),
      );
      scope.done();
    }
  });

  it('should disallow redirects by default without retrying', async () => {
    const scope = nock(url)
      .get('/')
      .reply(302, undefined, {location: 'https://other.example.com/foo'});
    const targetScope = nock('https://other.example.com')
      .get('/foo')
      .reply(200, {leaked: true});

    await assert.rejects(
      request({
        url,
        retry: true,
        headers: {'x-goog-api-key': 'secret-api-key'},
      }),
      (err: GaxiosError) => {
        assert(err instanceof GaxiosError);
        assert.strictEqual(err.status, 302);
        assert.strictEqual(err.config.retryConfig?.currentRetryAttempt, 0);
        assert(!err.message.includes('other.example.com'));
        return true;
      },
    );
    scope.done();
    assert.strictEqual(targetScope.isDone(), false);
  });

  it('should allow opting in to redirects with redirect: follow', async () => {
    const body = {hello: '🌎'};
    const scopes = [
      nock(url).get('/foo').reply(200, body),
      nock(url).get('/').reply(302, undefined, {location: '/foo'}),
    ];
    const res = await request({url, redirect: 'follow'});
    scopes.forEach(x => x.done());
    assert.deepStrictEqual(res.data, body);
    assert.strictEqual(res.url, `${url}/foo`);
  });

  it('should allow 304 and 308 responses when validateStatus permits them without following Location', async () => {
    for (const status of [304, 308]) {
      const originScope = nock(url).put('/upload').reply(status, '', {
        location: 'https://other.example.com/upload',
        range: 'bytes=0-10',
      });
      const targetScope = nock('https://other.example.com')
        .put('/upload')
        .reply(200, {leaked: true});

      const res = await request({
        url: `${url}/upload`,
        method: 'PUT',
        validateStatus: s => s === status,
      });
      originScope.done();
      assert.strictEqual(targetScope.isDone(), false);
      assert.strictEqual(res.status, status);
      assert.strictEqual(res.headers.get('range'), 'bytes=0-10');
    }
  });

  it('should reject 3xx redirects against real loopback servers without contacting target', async () => {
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
    targetOrigin = `http://127.0.0.1:${(targetServer.address() as AddressInfo).port}`;
    const originBase = `http://127.0.0.1:${(originServer.address() as AddressInfo).port}`;

    const prevNoProxy = process.env.NO_PROXY;
    process.env.NO_PROXY = '127.0.0.1';
    nock.enableNetConnect('127.0.0.1');
    try {
      for (const status of [301, 302, 303, 307, 308]) {
        originHits = 0;
        targetHits = 0;
        currentStatus = status;

        await assert.rejects(
          request({
            url: `${originBase}/resource`,
            method: status === 307 || status === 308 ? 'POST' : 'GET',
            data:
              status === 307 || status === 308
                ? 'refresh_token=secret'
                : undefined,
            headers: {
              'x-goog-api-key': 'secret-api-key',
              'x-goog-encryption-key': 'csek-secret',
            },
            noProxy: ['127.0.0.1'],
            retry: true,
          }),
          (err: GaxiosError) => {
            assert(err instanceof GaxiosError);
            assert.strictEqual(err.status, status);
            assert.strictEqual(err.config.retryConfig?.currentRetryAttempt, 0);
            assert(!err.message.includes(targetOrigin));
            return true;
          },
        );
        assert.strictEqual(originHits, 1);
        assert.strictEqual(targetHits, 0);
      }
    } finally {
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

  it('should allow overriding the adapter', async () => {
    const response = {
      data: {hello: '🌎'},
      config: {},
      status: 200,
      statusText: 'OK',
      headers: new Headers(),
    } as GaxiosResponse;
    const adapter = () => Promise.resolve(response);
    const res = await request({url, adapter});
    assert.strictEqual(response, res);
  });

  it('should allow overriding the adapter with default adapter wrapper', async () => {
    const body = {hello: '🌎'};
    const extraProperty = '🦦';
    const scope = nock(url).get('/').reply(200, body);
    const timings: {duration: number}[] = [];
    const res = await request({
      url,
      adapter: async (opts, defaultAdapter) => {
        const begin = Date.now();
        const res = await defaultAdapter(opts);
        const end = Date.now();
        res.data = {
          ...res.data,
          extraProperty,
        };
        timings.push({duration: end - begin});
        return res;
      },
    });
    scope.done();
    assert.deepStrictEqual(res.data, {
      ...body,
      extraProperty,
    });
    assert(timings.length === 1);
    assert(typeof timings[0].duration === 'number');
  });

  it('should encode URL parameters', async () => {
    const path = '/?james=kirk&montgomery=scott';
    const opts = {url: `${url}${path}`};
    const scope = nock(url).get(path).reply(200, {});
    const res = await request(opts);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.config.url?.toString(), url + path);
    scope.done();
  });

  it('should preserve the original querystring', async () => {
    const path = '/?robot';
    const opts = {url: `${url}${path}`};
    const scope = nock(url).get(path).reply(200, {});
    const res = await request(opts);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.config.url?.toString(), url + path);
    scope.done();
  });

  it('should handle empty querystring params', async () => {
    const scope = nock(url).get('/').reply(200, {});
    const res = await request({
      url,
      params: {},
    });
    assert.strictEqual(res.status, 200);
    scope.done();
  });

  it('should encode parameters from the params option', async () => {
    const opts = {url, params: {james: 'kirk', montgomery: 'scott'}};
    const qs = '?james=kirk&montgomery=scott';
    const path = `/${qs}`;
    const scope = nock(url).get(path).reply(200, {});
    const res = await request(opts);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(
      res.config.url?.toString(),
      new URL(url + qs).toString(),
    );
    scope.done();
  });

  it('should merge URL parameters with the params option', async () => {
    const opts = {
      url: `${url}/?james=beckwith&montgomery=scott`,
      params: {james: 'kirk'},
    };
    const path = '/?james=beckwith&montgomery=scott&james=kirk';
    const scope = nock(url).get(path).reply(200, {});
    const res = await request(opts);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.config.url?.toString(), url + path);
    scope.done();
  });

  it('should allow overriding the param serializer', async () => {
    const qs = '?oh=HAI';
    const params = {james: 'kirk'};
    const opts: GaxiosOptions = {
      url,
      params,
      paramsSerializer: ps => {
        assert.strictEqual(JSON.stringify(params), JSON.stringify(ps));
        return '?oh=HAI';
      },
    };
    const scope = nock(url).get(`/${qs}`).reply(200, {});
    const res = await request(opts);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.config.url.toString(), new URL(url + qs).toString());
    scope.done();
  });

  it('should return json by default', async () => {
    const body = {hello: '🌎'};
    const scope = nock(url).get('/').reply(200, body);
    const res = await request({url});
    scope.done();
    assert.deepStrictEqual(body, res.data);
  });

  it('should send an application/json header by default', async () => {
    const scope = nock(url)
      .matchHeader('accept', 'application/json')
      .get('/')
      .reply(200, {});
    const res = await request({url, responseType: 'json'});
    scope.done();
    assert.deepStrictEqual(res.data, {});
  });

  describe('proxying', () => {
    const url = 'https://domain.example.com/with-path';
    const proxy = 'https://fake.proxy/';
    let gaxios: Gaxios;
    let request: Gaxios['request'];
    let responseBody: {};
    let scope: nock.Scope;

    beforeEach(() => {
      gaxios = new Gaxios();
      request = gaxios.request.bind(gaxios);
      responseBody = {hello: '🌎'};

      const direct = new URL(url);
      scope = nock(direct.origin).get(direct.pathname).reply(200, responseBody);
    });

    function expectDirect(res: GaxiosResponse) {
      scope.done();
      assert.deepStrictEqual(res.data, responseBody);
      assert.strictEqual(res.config.agent, undefined);
    }

    function expectProxy(res: GaxiosResponse) {
      scope.done();
      assert.deepStrictEqual(res.data, responseBody);
      assert.ok(res.config.agent instanceof HttpsProxyAgent);
      assert.equal(res.config.agent.proxy.toString(), proxy);
    }

    it('should use an https proxy if asked nicely (config)', async () => {
      const res = await request({url, proxy});
      expectProxy(res);
    });

    it('should use an https proxy if asked nicely (env)', async () => {
      setEnv({https_proxy: proxy});

      const res = await request({url});
      expectProxy(res);
    });

    it('should use mTLS with proxy', async () => {
      const cert = 'cert';
      const key = 'key';
      const res = await request({url, proxy, cert, key});
      expectProxy(res);

      assert(res.config.agent instanceof HttpsProxyAgent);
      assert.equal(res.config.agent.connectOpts.cert, cert);
      assert.equal(res.config.agent.connectOpts.key, key);
    });

    it('should present the mTLS client certificate to the server behind the proxy', async () => {
      const cert = 'cert';
      const key = 'key';
      const connect = sandbox.stub(HttpsProxyAgent.prototype, 'connect');
      const res = await request({url, proxy, cert, key});
      expectProxy(res);

      const target = {
        host: 'domain.example.com',
        port: 443,
        secureEndpoint: true,
      };
      assert(res.config.agent instanceof HttpsProxyAgent);
      await res.config.agent.connect({} as ClientRequest, target);
      assert.deepStrictEqual(connect.firstCall.args[1], {...target, cert, key});
    });

    it('should pass proxy and tls options to Bun fetch and omit proxy when noProxy matches', async () => {
      scope.persist(false);
      nock.cleanAll();
      const globalRecord = globalThis as Record<string, unknown>;
      const hadBun = 'Bun' in globalRecord;
      const origFetch = globalThis.fetch;
      const capturedInits: Array<Record<string, unknown> | undefined> = [];
      try {
        if (!hadBun) {
          globalRecord.Bun = {};
        }
        globalThis.fetch = (async (
          _u: unknown,
          init?: Record<string, unknown>,
        ) => {
          capturedInits.push(init);
          return new Response(JSON.stringify(responseBody), {
            status: 200,
            headers: {'content-type': 'application/json'},
          });
        }) as unknown as typeof fetch;

        await request({
          url,
          proxy,
          cert: 'cert',
          key: 'key',
        });
        assert.strictEqual(capturedInits[0]?.proxy, proxy);
        assert.deepStrictEqual(capturedInits[0]?.tls, {
          cert: 'cert',
          key: 'key',
        });

        await request({
          url,
          proxy,
        });
        assert.strictEqual(capturedInits[1]?.proxy, proxy);
        assert.strictEqual(capturedInits[1]?.tls, undefined);

        await request({
          url,
          proxy,
          noProxy: ['domain.example.com'],
        });
        assert.strictEqual(capturedInits[2]?.proxy, undefined);
      } finally {
        globalThis.fetch = origFetch;
        if (!hadBun) {
          delete globalRecord.Bun;
        }
      }
    });

    it('should convert Node Readable request body and Web ReadableStream response body in Bun fetch path', async () => {
      scope.persist(false);
      nock.cleanAll();
      const globalRecord = globalThis as Record<string, unknown>;
      const hadBun = 'Bun' in globalRecord;
      const origFetch = globalThis.fetch;
      let capturedBody: unknown;
      try {
        if (!hadBun) {
          globalRecord.Bun = {};
        }
        globalThis.fetch = (async (_u: unknown, init?: RequestInit) => {
          capturedBody = init?.body;
          return new Response(JSON.stringify(responseBody), {
            status: 200,
            headers: {'content-type': 'application/json'},
          });
        }) as typeof fetch;

        const streamRes = await request<Readable>({
          url,
          method: 'POST',
          data: Readable.from(['hello', ' ', 'world']),
          responseType: 'stream',
        });
        assert(capturedBody instanceof ReadableStream);
        assert(streamRes.data instanceof Readable);
        assert.deepStrictEqual(await streamRes.json(), responseBody);

        const byteReadable = new Readable({
          read() {
            this.push(Buffer.from('raw'));
            this.push(null);
          },
        });
        const streamRes2 = await request<Readable>({
          url,
          method: 'POST',
          data: byteReadable,
          responseType: 'stream',
        });
        assert(streamRes2.data instanceof Readable);
        assert.strictEqual(
          (await streamRes2.arrayBuffer()).byteLength,
          Buffer.byteLength(JSON.stringify(responseBody)),
        );

        const streamRes3 = await request<Readable>({
          url,
          responseType: 'stream',
        });
        assert(streamRes3.data instanceof Readable);
        assert.strictEqual((await streamRes3.blob()).size > 0, true);

        const jsonRes = await request({url});
        assert.deepStrictEqual(jsonRes.data, responseBody);

        await assert.rejects(
          request({url, maxContentLength: 2}),
          (err: Error) =>
            err instanceof GaxiosError && /over limit: 2/.test(err.message),
        );

        globalThis.fetch = (async () => {
          throw {code: 'ECONNRESET', message: 'socket hang up'};
        }) as typeof fetch;
        await assert.rejects(request({url, retry: false}), {
          code: 'ECONNRESET',
          message: 'socket hang up',
        });
      } finally {
        globalThis.fetch = origFetch;
        if (!hadBun) {
          delete globalRecord.Bun;
        }
      }
    });

    it('should load the proxy from the cache', async () => {
      const res1 = await request({url, proxy});
      const agent = res1.config.agent;
      expectProxy(res1);

      const direct = new URL(url);

      scope = nock(direct.origin).get(direct.pathname).reply(200, responseBody);

      const res2 = await request({url, proxy});
      assert.strictEqual(agent, res2.config.agent);
      expectProxy(res2);
    });

    it('should load the proxy from the cache with mTLS', async () => {
      const cert = 'cert';
      const key = 'key';
      const res1 = await request({url, proxy, cert, key});

      const agent = res1.config.agent;
      expectProxy(res1);

      const direct = new URL(url);

      scope = nock(direct.origin).get(direct.pathname).reply(200, responseBody);

      const res2 = await request({url, proxy, cert, key});
      assert.strictEqual(agent, res2.config.agent);
      expectProxy(res2);

      assert(res2.config.agent instanceof HttpsProxyAgent);
      assert.equal(res2.config.agent.connectOpts.cert, cert);
      assert.equal(res2.config.agent.connectOpts.key, key);
    });

    it('should not share a cached mTLS proxy agent across different client certificates', async () => {
      const cert = 'cert';
      const res1 = await request({url, proxy, cert, key: 'key'});
      expectProxy(res1);

      const direct = new URL(url);
      const reply = () =>
        (scope = nock(direct.origin)
          .get(direct.pathname)
          .reply(200, responseBody));

      reply();
      const res2 = await request({url, proxy});
      expectProxy(res2);
      assert.notStrictEqual(res1.config.agent, res2.config.agent);
      assert(res2.config.agent instanceof HttpsProxyAgent);
      assert.equal(res2.config.agent.connectOpts.cert, undefined);

      reply();
      const res3 = await request({url, proxy, cert, key: 'other key'});
      expectProxy(res3);
      assert.notStrictEqual(res1.config.agent, res3.config.agent);
      assert.notStrictEqual(res2.config.agent, res3.config.agent);
      assert(res3.config.agent instanceof HttpsProxyAgent);
      assert.equal(res3.config.agent.connectOpts.key, 'other key');
    });

    it('should not share a cached proxy agent across partial or ambiguous client credentials', async () => {
      const direct = new URL(url);
      const credentials = [
        {cert: 'cert'},
        {},
        {key: 'key'},
        {cert: 'a\nb', key: 'c'},
        {cert: 'a', key: 'b\nc'},
      ];
      const agents = [];

      for (const credential of credentials) {
        if (agents.length) {
          scope = nock(direct.origin)
            .get(direct.pathname)
            .reply(200, responseBody);
        }
        const res = await request({url, proxy, ...credential});
        expectProxy(res);
        assert(res.config.agent instanceof HttpsProxyAgent);
        assert.equal(res.config.agent.connectOpts.cert, credential.cert);
        assert.equal(res.config.agent.connectOpts.key, credential.key);
        agents.push(res.config.agent);
      }

      assert.equal(new Set(agents).size, credentials.length);
    });

    describe('noProxy', () => {
      it('should not proxy when url matches `noProxy` (config > string)', async () => {
        const noProxy = [new URL(url).host];

        const res = await request({url, proxy, noProxy});
        expectDirect(res);
      });

      it('should not proxy when url matches `noProxy` (config > URL)', async () => {
        // should match by `URL#origin`
        const noProxyURL = new URL(url);
        noProxyURL.pathname = '/some-other-path';
        const noProxy = [noProxyURL];

        const res = await request({url, proxy, noProxy});
        expectDirect(res);
      });

      it('should not proxy when url matches `noProxy` (config > RegExp)', async () => {
        const noProxy = [/example.com/];

        const res = await request({url, proxy, noProxy});
        expectDirect(res);
      });

      it('should not proxy when url matches `noProxy` (config + env > match config)', async () => {
        const noProxy = [url];
        setEnv({no_proxy: 'https://foo.bar'});

        const res = await request({url, proxy, noProxy});
        expectDirect(res);
      });

      it('should not proxy when url matches `noProxy` (config + env > match env)', async () => {
        const noProxy = ['https://foo.bar'];
        setEnv({no_proxy: url});

        const res = await request({url, proxy, noProxy});
        expectDirect(res);
      });

      it('should proxy when url does not match `noProxy` (config > string)', async () => {
        const noProxy = [url];

        const res = await request({url, proxy, noProxy});
        expectDirect(res);
      });

      it('should proxy if url does not match `noProxy` (config > URL > diff origin > protocol)', async () => {
        const noProxyURL = new URL(url);
        noProxyURL.protocol = 'http:';
        const noProxy = [noProxyURL];

        const res = await request({url, proxy, noProxy});
        expectProxy(res);
      });

      it('should proxy if url does not match `noProxy` (config > URL > diff origin > port)', async () => {
        const noProxyURL = new URL(url);
        noProxyURL.port = '8443';
        const noProxy = [noProxyURL];

        const res = await request({url, proxy, noProxy});
        expectProxy(res);
      });

      it('should proxy if url does not match `noProxy` (env)', async () => {
        setEnv({https_proxy: proxy, no_proxy: 'https://blah'});

        const res = await request({url});
        expectProxy(res);
      });

      it('should not proxy if `noProxy` env var matches the origin or hostname of the URL (config > string)', async () => {
        const noProxy = [new URL(url).hostname];

        const res = await request({url, proxy, noProxy});
        expectDirect(res);
      });

      it('should not proxy if `noProxy` env var matches the origin or hostname of the URL (env)', async () => {
        setEnv({https_proxy: proxy, no_proxy: new URL(url).hostname});

        const res = await request({url});
        expectDirect(res);
      });

      it('should not proxy if `noProxy` env variable has asterisk, and URL partially matches (config)', async () => {
        const parentHost = new URL(url).hostname.split('.').slice(1).join('.');
        // ensure we have a host for a valid test
        assert(parentHost);
        const noProxy = [`*.${parentHost}`];

        const res = await request({url, proxy, noProxy});
        expectDirect(res);
      });

      it('should not proxy if `noProxy` env variable has asterisk, and URL partially matches (env)', async () => {
        const parentHost = new URL(url).hostname.split('.').slice(1).join('.');
        // ensure we have a host for a valid test
        assert(parentHost);
        setEnv({https_proxy: proxy, no_proxy: `*.${parentHost}`});

        const res = await request({url});
        expectDirect(res);
      });

      it('should not proxy if `noProxy` env variable starts with a dot, and URL partially matches (config)', async () => {
        const parentHost = new URL(url).hostname.split('.').slice(1).join('.');
        // ensure we have a host for a valid test
        assert(parentHost);
        const noProxy = [`.${parentHost}`];

        const res = await request({url, proxy, noProxy});
        expectDirect(res);
      });

      it('should not proxy if `noProxy` env variable starts with a dot, and URL partially matches (env)', async () => {
        const parentHost = new URL(url).hostname.split('.').slice(1).join('.');
        // ensure we have a host for a valid test
        assert(parentHost);

        setEnv({https_proxy: proxy, no_proxy: '.example.com'});

        const res = await request({url});
        expectDirect(res);
      });

      it('should proxy if `noProxy` env variable has asterisk, but URL is not matching (config)', async () => {
        const noProxy = ['*.no.match'];

        const res = await request({url, proxy, noProxy});
        expectProxy(res);
      });

      it('should proxy if `noProxy` env variable has asterisk, but URL is not matching (env)', async () => {
        setEnv({https_proxy: proxy, no_proxy: '*.no.match'});

        const res = await request({url});
        expectProxy(res);
      });

      it('should allow comma-separated lists for `noProxy` env variables (config)', async () => {
        const parentHost = new URL(url).hostname.split('.').slice(1).join('.');
        // ensure we have a host for a valid test
        assert(parentHost);

        const noProxy = ['google.com', `*.${parentHost}`, 'hello.com'];

        const res = await request({url, proxy, noProxy});
        expectDirect(res);
      });

      it('should allow comma-separated lists for `noProxy` env variables (env)', async () => {
        const parentHost = new URL(url).hostname.split('.').slice(1).join('.');
        // ensure we have a host for a valid test
        assert(parentHost);
        // added spaces to ensure trimming works as expected
        const noProxy = [' google.com ', ` *.${parentHost} `, ' hello.com '];
        setEnv({https_proxy: proxy, no_proxy: noProxy.join(',')});

        const res = await request({url});
        expectDirect(res);
      });
    });
  });

  it('should include the request data in the response config', async () => {
    const body = {hello: '🌎'};
    const scope = nock(url).post('/', body).reply(200);
    const res = await request({url, method: 'POST', data: body});
    scope.done();
    assert.deepStrictEqual(res.config.data, body);
  });

  it('should not stringify the data if it is appended by a form', async () => {
    const formData = new FormData();
    formData.append('test', '123');

    const scope = nock(url)
      .post('/', body => {
        /**
         * Sample from native `node-fetch`
         * body: '------3785545705014550845559551617\r\n' +
         * 'Content-Disposition: form-data; name="test"\r\n' +
         * '\r\n' +
         * '123\r\n' +
         * '------3785545705014550845559551617--',
         */

        /**
         * Sample from native `fetch`
         * body: '------formdata-undici-0.39470493152687736\r\n' +
         * 'Content-Disposition: form-data; name="test"\r\n' +
         * '\r\n' +
         * '123\r\n' +
         * '------formdata-undici-0.39470493152687736--',
         */

        return body.match('Content-Disposition: form-data;');
      })
      .reply(200);
    const res = await request({
      url,
      method: 'POST',
      data: formData,
    });
    scope.done();
    assert.deepStrictEqual(res.config.data, formData);
    assert.ok(res.config.body instanceof FormData);
    assert.ok(res.config.data instanceof FormData);
  });

  it('should allow explicitly setting the fetch implementation', async () => {
    let customFetchCalled = false;
    const myFetch = (...args: Parameters<typeof fetch>) => {
      customFetchCalled = true;
      return fetch(...args);
    };

    const scope = nock(url).post('/').reply(204);
    const res = await request({
      url,
      method: 'POST',
      fetchImplementation: myFetch,
      // This `data` ensures the 'duplex' option has been set
      data: {sample: 'data'},
    });
    assert(customFetchCalled);
    assert.equal(res.status, 204);
    scope.done();
  });

  it('should be able to disable the `errorRedactor`', async () => {
    const scope = nock(url).get('/').reply(200);
    const instance = new Gaxios({url, errorRedactor: false});

    assert.equal(instance.defaults.errorRedactor, false);

    await instance.request({url});
    scope.done();

    assert.equal(instance.defaults.errorRedactor, false);
  });

  it('should be able to set a custom `errorRedactor`', async () => {
    const scope = nock(url).get('/').reply(200);
    const errorRedactor = (t: {}) => t;

    const instance = new Gaxios({url, errorRedactor});

    assert.equal(instance.defaults.errorRedactor, errorRedactor);

    await instance.request({url});
    scope.done();

    assert.equal(instance.defaults.errorRedactor, errorRedactor);
  });

  describe('timeout', () => {
    it('should accept and use a `timeout`', async () => {
      nock(url).get('/').delay(2000).reply(204);
      const gaxios = new Gaxios();
      const timeout = 10;

      await assert.rejects(
        () => gaxios.request({url, timeout}),
        /abort|timed out/i,
      );
    });

    it('should a `timeout`, an existing `signal`, and be triggered by timeout', async () => {
      nock(url).get('/').delay(2000).reply(204);
      const gaxios = new Gaxios();
      const signal = new AbortController().signal;
      const timeout = 10;

      await assert.rejects(
        () => gaxios.request({url, timeout, signal}),
        /abort|timed out/i,
      );
    });

    it('should use a `timeout`, a `signal`, and be triggered by signal', async () => {
      nock(url).get('/').delay(2000).reply(204);
      const gaxios = new Gaxios();
      const ac = new AbortController();
      const signal = ac.signal;
      const timeout = 4000; // after network delay, so this shouldn't trigger
      const message = 'Changed my mind - no request please';

      setTimeout(() => ac.abort(message), 10);

      await assert.rejects(
        () => gaxios.request({url, timeout, signal}),
        // `node-fetch` always rejects with the generic 'abort' error:
        /abort/,
        // native `fetch` matches the error properly:
        // new RegExp(message)
      );
    });

    it('should immediately reject when a pre-aborted `signal` is passed with `timeout`', async () => {
      const gaxios = new Gaxios();
      const ac = new AbortController();
      ac.abort(new Error('Caller pre-aborted'));
      let adapterCalled = false;

      await assert.rejects(
        () =>
          gaxios.request({
            url,
            timeout: 4000,
            signal: ac.signal,
            adapter: async config => {
              adapterCalled = true;
              if (config.signal?.aborted) {
                throw config.signal.reason;
              }
              return {
                status: 200,
                statusText: 'OK',
                headers: new Headers(),
                data: {},
                config,
              } as GaxiosResponse;
            },
          }),
        /Caller pre-aborted/,
      );
      assert.strictEqual(adapterCalled, true);
    });

    it('should abort retry when caller `signal` is aborted during backoff with `timeout`', async () => {
      const gaxios = new Gaxios();
      const ac = new AbortController();
      let attempts = 0;

      await assert.rejects(
        () =>
          gaxios.request({
            url,
            timeout: 5000,
            signal: ac.signal,
            retry: true,
            retryConfig: {
              retry: 3,
              retryDelay: 50,
              onRetryAttempt: () => {
                ac.abort(new Error('Caller aborted during retry backoff'));
              },
            },
            adapter: async config => {
              attempts++;
              if (config.signal?.aborted) {
                throw config.signal.reason;
              }
              throw Object.assign(new Error('request timed out'), {
                code: 'ETIMEDOUT',
                config,
              });
            },
          }),
        /Caller aborted during retry backoff/,
      );
      assert.strictEqual(attempts, 2);
    });
  });
});

describe('🎏 data handling', () => {
  it('should accept a ReadableStream as request data', async () => {
    const scope = nock(url).post('/', 'test').reply(200, {});
    const res = await request({
      url,
      method: 'POST',
      data: Readable.from('test'),
    });
    scope.done();
    assert.deepStrictEqual(res.data, {});
  });

  it('should accept a string in the request data', async () => {
    const body = {hello: '🌎'};
    const encoded = new URLSearchParams(body);
    const scope = nock(url)
      .matchHeader('content-type', 'application/x-www-form-urlencoded')
      .post('/', encoded.toString())
      .reply(200, {});
    const res = await request({
      url,
      method: 'POST',
      data: encoded,
      headers: new Headers({
        'content-type': 'application/x-www-form-urlencoded',
      }),
    });
    scope.done();
    assert.deepStrictEqual(res.data, {});
  });

  it('should set application/json content-type for object request by default', async () => {
    const body = {hello: '🌎'};
    const scope = nock(url)
      .matchHeader('Content-Type', 'application/json')
      .post('/', JSON.stringify(body))
      .reply(200, {});
    const res = await request({
      url,
      method: 'POST',
      data: body,
    });
    scope.done();
    assert.deepStrictEqual(res.data, {});
  });

  it('should allow other JSON content-types to be specified', async () => {
    const body = {hello: '🌎'};
    const scope = nock(url)
      .matchHeader('Content-Type', 'application/json-patch+json')
      .post('/', JSON.stringify(body))
      .reply(200, {});
    const res = await request({
      url,
      method: 'POST',
      data: body,
      headers: new Headers({
        'Content-Type': 'application/json-patch+json',
      }),
    });
    scope.done();
    assert.deepStrictEqual(res.data, {});
  });

  it('should stringify with qs when content-type is set to application/x-www-form-urlencoded', async () => {
    const body = {hello: '🌎'};
    const scope = nock(url)
      .matchHeader('Content-Type', 'application/x-www-form-urlencoded')
      .post('/', new URLSearchParams(body).toString())
      .reply(200, {});
    const res = await request({
      url,
      method: 'POST',
      data: body,
      headers: new Headers({
        'Content-Type': 'application/x-www-form-urlencoded',
      }),
    });
    scope.done();
    assert.deepStrictEqual(res.data, {});
  });

  it('should return stream if asked nicely', async () => {
    const body = {hello: '🌎'};
    const scope = nock(url).get('/').reply(200, body);
    const res = await request<stream.Readable>({url, responseType: 'stream'});
    scope.done();
    assert(res.data instanceof stream.Readable);
  });

  it('should return a `ReadableStream` when `fetch` has been provided ', async () => {
    const body = {hello: '🌎'};
    const scope = nock(url).get('/').reply(200, body);
    const res = await request<ReadableStream>({
      url,
      responseType: 'stream',
      fetchImplementation: fetch,
    });
    scope.done();
    assert(res.data instanceof ReadableStream);
  });

  it('should return an ArrayBuffer if asked nicely', async () => {
    const body = {hello: '🌎'};
    const scope = nock(url).get('/').reply(200, body);
    const res = await request<ArrayBuffer>({
      url,
      responseType: 'arraybuffer',
    });
    scope.done();
    assert(res.data instanceof ArrayBuffer);
    assert.deepStrictEqual(
      Buffer.from(JSON.stringify(body)),
      Buffer.from(res.data),
    );
  });

  it('should return a blob if asked nicely', async () => {
    const body = {hello: '🌎'};
    const scope = nock(url).get('/').reply(200, body);
    const res = await request<Blob>({url, responseType: 'blob'});
    scope.done();
    assert.ok(res.data);
  });

  it('should return text if asked nicely', async () => {
    const body = 'hello 🌎';
    const scope = nock(url).get('/').reply(200, body);
    const res = await request<string>({url, responseType: 'text'});
    scope.done();
    assert.strictEqual(res.data, body);
  });

  it('should return status text', async () => {
    const body = {hello: '🌎'};
    const scope = nock(url).get('/').reply(200, body);
    const res = await request({url});
    scope.done();
    assert.ok(res.data);
    // node-fetch and native fetch specs differ...
    // https://github.com/node-fetch/node-fetch/issues/1066
    assert.strictEqual(typeof res.statusText, 'string');
    // assert.strictEqual(res.statusText, 'OK');
  });

  it('should return JSON when response Content-Type=application/json', async () => {
    const body = {hello: 'world'};
    const scope = nock(url)
      .get('/')
      .reply(200, body, {'Content-Type': 'application/json'});
    const res = await request({url});
    scope.done();
    assert.ok(res.data);
    assert.deepStrictEqual(res.data, body);
  });

  it('should return invalid JSON as text when response Content-Type=application/json', async () => {
    const body = 'hello world';
    const scope = nock(url)
      .get('/')
      .reply(200, body, {'Content-Type': 'application/json'});
    const res = await request({url});
    scope.done();
    assert.ok(res.data);
    assert.deepStrictEqual(res.data, body);
  });

  it('should return text when response Content-Type=text/plain', async () => {
    const body = 'hello world';
    const scope = nock(url)
      .get('/')
      .reply(200, body, {'Content-Type': 'text/plain'});
    const res = await request({url});
    scope.done();
    assert.ok(res.data);
    assert.deepStrictEqual(res.data, body);
  });

  it('should return text when response Content-Type=text/csv', async () => {
    const body = '"col1","col2"\n"hello","world"';
    const scope = nock(url)
      .get('/')
      .reply(200, body, {'Content-Type': 'text/csv'});
    const res = await request({url});
    scope.done();
    assert.ok(res.data);
    assert.deepStrictEqual(res.data, body);
  });

  it('should return raw data when Content-Type is unable to be parsed', async () => {
    const body = Buffer.from('hello world', 'utf-8');
    const scope = nock(url)
      .get('/')
      .reply(200, body, {'Content-Type': 'image/gif'});
    const res = await request({url});
    scope.done();
    assert.ok(res.data);
    assert.notEqual(res.data, body);
  });

  it('should handle multipart/related when options.multipart is set and a single part', async () => {
    const bodyContent = {hello: '🌎'};
    const body = new Readable();
    body.push(JSON.stringify(bodyContent));
    body.push(null);
    const scope = nock(url)
      .matchHeader(
        'Content-Type',
        /multipart\/related; boundary=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/,
      )
      .post(
        '/',
        /^(--[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[\r\n]+Content-Type: application\/json[\r\n\r\n]+{"hello":"🌎"}[\r\n]+--[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}--)$/,
      )
      .reply(200, {});
    const res = await request({
      url,
      method: 'POST',
      multipart: [
        {
          headers: new Headers({'Content-Type': 'application/json'}),
          content: body,
        },
      ],
    });
    scope.done();
    assert.ok(res.data);
  });

  it('should handle multipart/related when options.multipart is set and a multiple parts', async () => {
    const jsonContent = {hello: '🌎'};
    const textContent = 'hello world';
    const body = new Readable();
    body.push(JSON.stringify(jsonContent));
    body.push(null);
    const scope = nock(url)
      .matchHeader(
        'Content-Type',
        /multipart\/related; boundary=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/,
      )
      .post(
        '/',
        /^(--[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[\r\n]+Content-Type: application\/json[\r\n\r\n]+{"hello":"🌎"}[\r\n]+--[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[\r\n]+Content-Type: text\/plain[\r\n\r\n]+hello world[\r\n]+--[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}--)$/,
      )
      .reply(200, {});
    const res = await request({
      url,
      method: 'POST',
      multipart: [
        {
          headers: new Headers({'Content-Type': 'application/json'}),
          content: body,
        },
        {
          headers: new Headers({'Content-Type': 'text/plain'}),
          content: textContent,
        },
      ],
    });
    scope.done();
    assert.ok(res.data);
  });

  it('should redact sensitive props via the `errorRedactor` by default', async () => {
    const REDACT =
      '<<REDACTED> - See `errorRedactor` option in `gaxios` for configuration>.';

    const customURL = new URL(url);
    customURL.searchParams.append('token', 'sensitive');
    customURL.searchParams.append('client_secret', 'data');
    customURL.searchParams.append('random', 'non-sensitive');

    const config = {
      headers: {
        Authentication: 'My Auth',
        /**
         * Ensure casing is properly handled
         */
        AUTHORIZATION: 'My Auth',
        'content-type': 'application/x-www-form-urlencoded',
        random: 'data',
      },
      data: {
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: 'somesensitivedata',
        unrelated: 'data',
        client_secret: 'data',
      },
      body: 'grant_type=somesensitivedata&assertion=somesensitivedata&client_secret=data',
    } as const;

    // simulate JSON response
    const responseHeaders = {
      ...config.headers,
      'content-type': 'application/json',
    };
    const response = {...config.data};

    const scope = nock(url)
      .post('/')
      .query(() => true)
      .reply(404, response, responseHeaders);

    const instance = new Gaxios(JSON.parse(JSON.stringify(config)));
    const requestConfig: GaxiosOptions = {
      url: customURL.toString(),
      method: 'POST',
    };
    const requestConfigCopy = JSON.parse(JSON.stringify({...requestConfig}));

    try {
      await instance.request(requestConfig);

      throw new Error('Expected a GaxiosError');
    } catch (e) {
      assert(e instanceof GaxiosError);

      // config should not be mutated
      assert.deepStrictEqual(instance.defaults, config);
      assert.deepStrictEqual(requestConfig, requestConfigCopy);
      assert.notStrictEqual(e.config, config);

      // config redactions - headers
      const expectedRequestHeaders = new Headers({
        ...config.headers, // non-redactables should be present
        Authentication: REDACT,
        AUTHORIZATION: REDACT,
      });
      const actualHeaders = e.config.headers;

      expectedRequestHeaders.forEach((value, key) => {
        assert.equal(actualHeaders.get(key), value);
      });

      // config redactions - data
      assert.deepStrictEqual(e.config.data, {
        ...config.data, // non-redactables should be present
        grant_type: REDACT,
        assertion: REDACT,
        client_secret: REDACT,
      });

      assert.deepStrictEqual(
        Object.fromEntries(e.config.body as URLSearchParams),
        {
          ...config.data, // non-redactables should be present
          grant_type: REDACT,
          assertion: REDACT,
          client_secret: REDACT,
        },
      );

      expectedRequestHeaders.forEach((value, key) => {
        assert.equal(actualHeaders.get(key), value);
      });

      // config redactions - url
      assert(e.config.url);
      const resultURL = new URL(e.config.url);
      assert.notDeepStrictEqual(resultURL.toString(), customURL.toString());
      customURL.searchParams.set('token', REDACT);
      customURL.searchParams.set('client_secret', REDACT);
      assert.deepStrictEqual(resultURL.toString(), customURL.toString());

      // response redactions
      assert(e.response);
      assert.deepStrictEqual(e.response.config, e.config);

      const expectedResponseHeaders = new Headers({
        ...responseHeaders, // non-redactables should be present
      });

      expectedResponseHeaders.set('authentication', REDACT);
      expectedResponseHeaders.set('authorization', REDACT);

      expectedResponseHeaders.forEach((value, key) => {
        assert.equal(e.response?.headers.get(key), value);
      });

      assert.deepStrictEqual(e.response.data, {
        ...response, // non-redactables should be present
        assertion: REDACT,
        client_secret: REDACT,
        grant_type: REDACT,
      });
    } finally {
      scope.done();
    }
  });

  it('should redact after final retry', async () => {
    const customURL = new URL(url);
    customURL.searchParams.append('token', 'sensitive');
    customURL.searchParams.append('client_secret', 'data');
    customURL.searchParams.append('random', 'non-sensitive');

    const data = {
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: 'somesensitivedata',
      unrelated: 'data',
      client_secret: 'data',
    };

    let retryAttempted = false;
    const config: GaxiosOptions = {
      url: customURL,
      method: 'POST',
      data: new URLSearchParams(data),
      retry: true,
      retryConfig: {
        httpMethodsToRetry: ['POST'],
        onRetryAttempt: err => {
          assert.deepStrictEqual(err.config.data, new URLSearchParams(data));
          retryAttempted = true;
        },
      },
    };

    const scope = nock(url)
      .post('/', data)
      .query(() => true)
      .reply(500)
      .post('/', data)
      .query(() => true)
      .reply(204);

    const gaxios = new Gaxios();

    try {
      await gaxios.request(config);

      assert(retryAttempted);
    } finally {
      scope.done();
    }
  });

  it('should handle "204 No Content" responses when response type is "json"', async () => {
    const scope = nock(url)
      .matchHeader('content-type', 'application/json')
      .put('/')
      .reply(204, '', {'Content-Type': 'application/json'});
    const res = await request({
      url,
      method: 'PUT',
      data: {},
      headers: new Headers({
        'content-type': 'application/json',
        accept: 'application/json',
      }),
      responseType: 'json',
    });
    scope.done();
    assert.deepStrictEqual(res.data, '');
  });

  it('should not throw an error in case of invalid json and "json" response type', async () => {
    const invalidJsonText = '{foo: 1}',
      scope = nock(url)
        .matchHeader('content-type', 'application/json')
        .put('/')
        .reply(200, invalidJsonText, {'Content-Type': 'application/json'});
    const res = await request({
      url,
      method: 'PUT',
      data: {},
      headers: new Headers({
        'content-type': 'application/json',
        accept: 'application/json',
      }),
      responseType: 'json',
    });
    scope.done();
    assert.deepStrictEqual(res.data, invalidJsonText);
  });
});

describe('🍂 defaults & instances', () => {
  it('should allow creating a new instance', () => {
    const requestInstance = new Gaxios();
    assert.strictEqual(typeof requestInstance.request, 'function');
  });

  it('should allow passing empty options', async () => {
    const body = {hello: '🌎'};
    const scope = nock(url).get('/').reply(200, body);
    const gax = new Gaxios({url});
    const res = await gax.request();
    scope.done();
    assert.deepStrictEqual(res.data, body);
  });

  it('should allow buffer to be posted', async () => {
    const pkg = fs.readFileSync('./package.json');
    const pkgJson = JSON.parse(pkg.toString('utf8'));
    const scope = nock(url)
      .matchHeader('content-type', 'application/dicom')
      .post('/', pkgJson)
      .reply(200, {});
    const res = await request({
      url,
      method: 'POST',
      data: pkg,
      headers: new Headers({'content-type': 'application/dicom'}),
    });
    scope.done();
    assert.deepStrictEqual(res.data, {});
  });

  it('should not set a default content-type for buffers', async () => {
    const jsonLike = '{}';
    const data = Buffer.from(jsonLike);
    const scope = nock(url)
      // no content type should be present
      .matchHeader('content-type', v => v === undefined)
      .post('/', jsonLike)
      .reply(204);

    const res = await request({url, method: 'POST', data});
    scope.done();
    assert.equal(res.status, 204);
  });

  describe('mtls', () => {
    beforeEach(() => {
      setEnv({});
    });
    class GaxiosAssertAgentCache extends Gaxios {
      getAgentCache() {
        return this.agentCache;
      }
      protected async _request<T = ReturnType<JSON['parse']>>(
        opts: GaxiosOptionsPrepared,
      ): GaxiosPromise<T> {
        assert(opts.agent);
        return super._request(opts);
      }
    }
    it('uses HTTPS agent if cert and key provided, on first request', async () => {
      const key = fs.readFileSync('./test/fixtures/fake.key', 'utf8');
      const scope = nock(url).get('/').reply(200);
      const inst = new GaxiosAssertAgentCache({
        headers: new Headers({apple: 'juice'}),
        cert: fs.readFileSync('./test/fixtures/fake.cert', 'utf8'),
        key,
      });
      const res = await inst.request({
        url,
        headers: new Headers({figgy: 'pudding'}),
      });
      scope.done();
      assert.strictEqual(res.config.headers.get('apple'), 'juice');
      assert.strictEqual(res.config.headers.get('figgy'), 'pudding');
      assert.equal(inst.getAgentCache().size, 1);
    });
    it('uses HTTPS agent if cert and key provided, on subsequent requests', async () => {
      const key = fs.readFileSync('./test/fixtures/fake.key', 'utf8');
      const scope = nock(url).get('/').reply(200).get('/').reply(200);
      const inst = new GaxiosAssertAgentCache({
        headers: new Headers({apple: 'juice'}),
        cert: fs.readFileSync('./test/fixtures/fake.cert', 'utf8'),
        key,
      });
      await inst.request({url, headers: new Headers({figgy: 'pudding'})});
      await inst.request({url, headers: new Headers({figgy: 'pudding'})});
      scope.done();
      assert.equal(inst.getAgentCache().size, 1);
    });
    it('does not share an HTTPS agent across certificates with the same key', async () => {
      const scope = nock(url).get('/').reply(200).get('/').reply(200);
      const inst = new GaxiosAssertAgentCache({key: 'key'});
      const res1 = await inst.request({url, cert: 'cert'});
      const res2 = await inst.request({url, cert: 'other cert'});
      scope.done();
      assert.notStrictEqual(res1.config.agent, res2.config.agent);
      assert.equal(inst.getAgentCache().size, 2);
    });
  });
});

describe('interceptors', () => {
  describe('request', () => {
    it('should invoke a request interceptor when one is provided', async () => {
      const scope = nock(url)
        .matchHeader('hello', 'world')
        .get('/')
        .reply(200, {});
      const instance = new Gaxios();
      instance.interceptors.request.add({
        resolved: config => {
          config.headers.set('hello', 'world');
          return Promise.resolve(config);
        },
      });
      await instance.request({url});
      scope.done();
    });

    it('should not invoke a request interceptor after it is removed', async () => {
      const scope = nock(url).persist().get('/').reply(200, {});
      const spyFunc = fake(
        () =>
          Promise.resolve({
            url,
            validateStatus: () => {
              return true;
            },
          }) as unknown as Promise<GaxiosOptionsPrepared>,
      );
      const instance = new Gaxios();
      const interceptor = {resolved: spyFunc};
      instance.interceptors.request.add(interceptor);
      await instance.request({url});
      instance.interceptors.request.delete(interceptor);
      await instance.request({url});
      scope.done();
      assert.strictEqual(spyFunc.callCount, 1);
    });

    it('should invoke multiple request interceptors in the order they were added', async () => {
      const scope = nock(url)
        .matchHeader('foo', 'bar')
        .matchHeader('bar', 'baz')
        .matchHeader('baz', 'buzz')
        .get('/')
        .reply(200, {});
      const instance = new Gaxios();
      instance.interceptors.request.add({
        resolved: config => {
          config.headers.set('foo', 'bar');
          return Promise.resolve(config);
        },
      });
      instance.interceptors.request.add({
        resolved: config => {
          assert.strictEqual(config.headers.get('foo'), 'bar');
          config.headers.set('bar', 'baz');
          return Promise.resolve(config);
        },
      });
      instance.interceptors.request.add({
        resolved: config => {
          assert.strictEqual(config.headers.get('foo'), 'bar');
          assert.strictEqual(config.headers.get('bar'), 'baz');
          config.headers.set('baz', 'buzz');
          return Promise.resolve(config);
        },
      });
      await instance.request({url});
      scope.done();
    });

    it('should not invoke a any request interceptors after they are removed', async () => {
      const scope = nock(url).persist().get('/').reply(200, {});
      const spyFunc = fake(
        () =>
          Promise.resolve({
            url,
            validateStatus: () => {
              return true;
            },
          }) as unknown as Promise<GaxiosOptionsPrepared>,
      );
      const instance = new Gaxios();
      instance.interceptors.request.add({
        resolved: spyFunc,
      });
      instance.interceptors.request.add({
        resolved: spyFunc,
      });
      instance.interceptors.request.add({
        resolved: spyFunc,
      });
      await instance.request({url});
      instance.interceptors.request.clear();
      await instance.request({url});
      scope.done();
      assert.strictEqual(spyFunc.callCount, 3);
    });

    it('should invoke the rejected function when a previous request interceptor rejects', async () => {
      const instance = new Gaxios();
      instance.interceptors.request.add({
        resolved: () => {
          throw new Error('Something went wrong');
        },
      });
      instance.interceptors.request.add({
        resolved: config => {
          config.headers.set('hello', 'world');
          return Promise.resolve(config);
        },
        rejected: err => {
          assert.strictEqual(err.message, 'Something went wrong');
        },
      });
      // Because the options wind up being invalid the call will reject with a URL problem.
      await assert.rejects(instance.request({url}));
    });
  });

  describe('response', () => {
    it('should invoke a response interceptor when one is provided', async () => {
      const scope = nock(url).get('/').reply(200, {});
      const instance = new Gaxios();
      instance.interceptors.response.add({
        resolved(response) {
          response.headers.set('hello', 'world');
          return Promise.resolve(response);
        },
      });
      const resp = await instance.request({url});
      scope.done();
      assert.strictEqual(resp.headers.get('hello'), 'world');
    });

    it('should not invoke a response interceptor after it is removed', async () => {
      const scope = nock(url).persist().get('/').reply(200, {});
      const spyFunc = fake(
        () =>
          Promise.resolve({
            url,
            validateStatus: () => {
              return true;
            },
          }) as unknown as Promise<GaxiosResponse>,
      );
      const instance = new Gaxios();
      const interceptor = {resolved: spyFunc};
      instance.interceptors.response.add(interceptor);
      await instance.request({url});
      instance.interceptors.response.delete(interceptor);
      await instance.request({url});
      scope.done();
      assert.strictEqual(spyFunc.callCount, 1);
    });

    it('should invoke multiple response interceptors in the order they were added', async () => {
      const scope = nock(url).get('/').reply(200, {});
      const instance = new Gaxios();
      instance.interceptors.response.add({
        resolved: response => {
          response.headers.set('foo', 'bar');
          return Promise.resolve(response);
        },
      });
      instance.interceptors.response.add({
        resolved: response => {
          assert.strictEqual(response.headers.get('foo'), 'bar');
          response.headers.set('bar', 'baz');
          return Promise.resolve(response);
        },
      });
      instance.interceptors.response.add({
        resolved: response => {
          assert.strictEqual(response.headers.get('foo'), 'bar');
          assert.strictEqual(response.headers.get('bar'), 'baz');
          response.headers.set('baz', 'buzz');
          return Promise.resolve(response);
        },
      });
      const resp = await instance.request({url});
      scope.done();
      assert.strictEqual(resp.headers.get('foo'), 'bar');
      assert.strictEqual(resp.headers.get('bar'), 'baz');
      assert.strictEqual(resp.headers.get('baz'), 'buzz');
    });

    it('should not invoke a any response interceptors after they are removed', async () => {
      const scope = nock(url).persist().get('/').reply(200, {});
      const spyFunc = fake(
        () =>
          Promise.resolve({
            url,
            validateStatus: () => {
              return true;
            },
          }) as unknown as Promise<GaxiosResponse>,
      );
      const instance = new Gaxios();
      instance.interceptors.response.add({
        resolved: spyFunc,
      });
      instance.interceptors.response.add({
        resolved: spyFunc,
      });
      instance.interceptors.response.add({
        resolved: spyFunc,
      });
      await instance.request({url});
      instance.interceptors.response.clear();
      await instance.request({url});
      scope.done();
      assert.strictEqual(spyFunc.callCount, 3);
    });

    it('should invoke the rejected function when a request has an error', async () => {
      const scope = nock(url).get('/').reply(404, {});
      const instance = new Gaxios();
      instance.interceptors.response.add({
        rejected: err => {
          assert.strictEqual(err.status, 404);
        },
      });

      await instance.request({url});
      scope.done();
    });
  });
});

/**
 * Fetch-compliant API testing.
 *
 * Documentation:
 * - https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API
 * - https://nodejs.org/docs/latest/api/globals.html#fetch
 */
describe('fetch-compatible API', () => {
  it('should accept a `string`', async () => {
    const scope = nock(url).get('/').reply(200, {});

    const gaxios = new Gaxios();
    const res = await gaxios.fetch(url);

    scope.done();
    assert(typeof url === 'string');
    assert.deepStrictEqual(res.data, {});
  });

  it('should accept a `URL`', async () => {
    const scope = nock(url).get('/').reply(200, {});

    const gaxios = new Gaxios();
    const res = await gaxios.fetch(new URL(url));

    scope.done();
    assert.deepStrictEqual(res.data, {});
  });

  it('should accept an input with initialization', async () => {
    const scope = nock(url).post('/', 'abc').reply(200, {});

    const gaxios = new Gaxios();
    const res = await gaxios.fetch(url, {
      body: Buffer.from('abc'),
      method: 'POST',
    });

    scope.done();
    assert.deepStrictEqual(res.data, {});
  });

  it('should accept `GaxiosOptions`', async () => {
    const scope = nock(url).post('/', 'abc').reply(200, {});

    const gaxios = new Gaxios();
    const options: GaxiosOptions = {
      body: Buffer.from('abc'),
      method: 'POST',
    };
    const res = await gaxios.fetch(url, options);

    scope.done();
    assert.deepStrictEqual(res.data, {});
  });

  it('should emit fetch call-signature types compatible with @types/bun when skipLibCheck is false', async () => {
    const pkgRoot = fs.existsSync(
      path.resolve(process.cwd(), 'build/esm/src/index.d.ts'),
    )
      ? process.cwd()
      : path.resolve(process.cwd(), 'core/packages/gaxios');
    const pkgRootNorm = pkgRoot.replace(/\\/g, '/');
    const esmEntry = path
      .resolve(pkgRoot, 'build/esm/src/index.js')
      .replace(/\\/g, '/');
    const cjsEntry = path
      .resolve(pkgRoot, 'build/cjs/src/index.js')
      .replace(/\\/g, '/');
    const virtualFile = path
      .resolve(pkgRoot, 'virtual-bun-consumer.ts')
      .replace(/\\/g, '/');
    const sourceText = [
      'declare global {',
      '  namespace fetch {',
      '    function preconnect(url: string | URL): void;',
      '  }',
      '}',
      `import {Gaxios as EsmGaxios, GaxiosOptions as EsmGaxiosOptions} from '${esmEntry}';`,
      `import {Gaxios as CjsGaxios, GaxiosOptions as CjsGaxiosOptions} from '${cjsEntry}';`,
      'const esmClient = new EsmGaxios();',
      'const cjsClient = new CjsGaxios();',
      'const esmFetch: EsmGaxiosOptions["fetchImplementation"] = (...args) => esmClient.fetch(...args);',
      'const cjsFetch: CjsGaxiosOptions["fetchImplementation"] = (...args) => cjsClient.fetch(...args);',
      'const esmOpts: EsmGaxiosOptions = {url: "https://example.com", fetchImplementation: esmFetch};',
      'const cjsOpts: CjsGaxiosOptions = {url: "https://example.com", fetchImplementation: cjsFetch};',
      'export {esmClient, cjsClient, esmOpts, cjsOpts};',
    ].join('\n');

    const compilerOptions: ts.CompilerOptions = {
      target: ts.ScriptTarget.ES2023,
      lib: ['lib.es2023.d.ts', 'lib.dom.d.ts'],
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      strict: true,
      skipLibCheck: false,
      noEmit: true,
      types: [],
    };
    const baseHost = ts.createCompilerHost(compilerOptions);
    const origGetSourceFile = baseHost.getSourceFile.bind(baseHost);
    const origFileExists = baseHost.fileExists.bind(baseHost);
    const origReadFile = baseHost.readFile.bind(baseHost);
    baseHost.fileExists = fileName =>
      path.resolve(fileName).replace(/\\/g, '/') === virtualFile ||
      origFileExists(fileName);
    baseHost.readFile = fileName =>
      path.resolve(fileName).replace(/\\/g, '/') === virtualFile
        ? sourceText
        : origReadFile(fileName);
    baseHost.getSourceFile = (
      fileName,
      languageVersion,
      onError,
      shouldCreateNewSourceFile,
    ) => {
      if (path.resolve(fileName).replace(/\\/g, '/') === virtualFile) {
        return ts.createSourceFile(fileName, sourceText, languageVersion);
      }
      return origGetSourceFile(
        fileName,
        languageVersion,
        onError,
        shouldCreateNewSourceFile,
      );
    };

    const program = ts.createProgram([virtualFile], compilerOptions, baseHost);
    const targetFiles = program
      .getSourceFiles()
      .filter(
        sf =>
          sf.fileName.replace(/\\/g, '/').startsWith(pkgRootNorm) &&
          !sf.fileName.includes('node_modules'),
      );
    assert(
      targetFiles.length >= 9,
      `Expected ESM and CJS .d.ts files to be loaded, got ${targetFiles.length}`,
    );
    const diagnostics = targetFiles.flatMap(sf => [
      ...program.getSyntacticDiagnostics(sf),
      ...program.getSemanticDiagnostics(sf),
    ]);
    assert.strictEqual(
      diagnostics.length,
      0,
      ts.formatDiagnosticsWithColorAndContext(diagnostics, baseHost),
    );

    const scope = nock(url).get('/').reply(200, {ok: true});
    const gaxios = new Gaxios();
    const bunStyleFetch = Object.assign(
      (...args: Parameters<typeof fetch>) => fetch(...args),
      {preconnect: (target: string | URL) => void target},
    );
    const res = await gaxios.request({
      url,
      fetchImplementation: bunStyleFetch,
    });
    scope.done();
    assert.deepStrictEqual(res.data, {ok: true});
  });
});

describe('merge headers', () => {
  it('should merge Headers', () => {
    const base = {a: 'a'};
    const append = {b: 'b'};
    const expected = new Headers({...base, ...append});

    const matrixBase = [{...base}, Object.entries(base), new Headers(base)];
    const matrixAppend = [
      {...append},
      Object.entries(append),
      new Headers(append),
    ];

    for (const base of matrixBase) {
      for (const append of matrixAppend) {
        const headers = Gaxios.mergeHeaders(base, append);

        assert.deepStrictEqual(headers, expected);
      }
    }
  });

  it('should merge multiple Headers', () => {
    const base = {a: 'a'};
    const append = {b: 'b'};
    const appendMore = {c: 'c'};
    const expected = new Headers({...base, ...append, ...appendMore});

    const headers = Gaxios.mergeHeaders(base, append, appendMore);

    assert.deepStrictEqual(headers, expected);
  });

  it('should merge Set-Cookie Headers', () => {
    const base = {'set-cookie': 'a=a'};
    const append = {'set-cookie': 'b=b'};
    const expected = new Headers([
      ['set-cookie', 'a=a'],
      ['set-cookie', 'b=b'],
    ]);

    const headers = Gaxios.mergeHeaders(base, append);

    assert.deepStrictEqual(headers.getSetCookie(), expected.getSetCookie());
  });
});

describe('package.json files allowlist', () => {
  it('should restrict published files to build/cjs/src, build/esm/src, and build/esm/package.json', () => {
    const pkgFiles = (pkg as {files?: string[]}).files;
    for (const file of [
      'build/cjs/src',
      'build/esm/src',
      'build/esm/package.json',
      '!build/**/*.map',
    ]) {
      assert.strictEqual(pkgFiles?.includes(file), true);
    }
    assert.strictEqual(pkgFiles?.includes('build/'), false);
  });
});
