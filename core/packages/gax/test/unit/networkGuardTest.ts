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

import assert from 'assert';
import http from 'http';
import https from 'https';
import {before, describe, it} from 'mocha';
import {
  consumeBlockedOutboundRequests,
  installNetworkGuard,
  isLoopbackHost,
  mochaHooks,
} from './networkGuard';

describe('unit test network guard', () => {
  before(() => {
    installNetworkGuard();
  });

  it('sets METADATA_SERVER_DETECTION to none', () => {
    assert.strictEqual(process.env.METADATA_SERVER_DETECTION, 'none');
  });

  it('classifies loopback and non-loopback hosts accurately', () => {
    for (const host of [
      undefined,
      null,
      '',
      'localhost',
      'LOCALHOST.',
      'localhost:8080',
      '127.0.0.1',
      '127.0.0.1:8080',
      '::1',
      '[::1]',
      '[::1]:8080',
      '::ffff:127.0.0.1',
    ]) {
      assert.strictEqual(
        isLoopbackHost(host),
        true,
        `expected ${String(host)} to be treated as loopback`,
      );
    }

    for (const host of [
      '169.254.169.254',
      '169.254.169.254:80',
      'metadata.google.internal',
      'googleapis.com',
      '127.0.0.1.example.com',
      'localhost.example.com',
    ]) {
      assert.strictEqual(
        isLoopbackHost(host),
        false,
        `expected ${host} to be rejected as non-loopback`,
      );
    }
  });

  it('blocks non-loopback http, https, and fetch requests', async () => {
    assert.throws(
      () => http.request('http://169.254.169.254/computeMetadata/v1/'),
      /Blocked outbound network request in unit tests: http\.request http:\/\/169\.254\.169\.254\/computeMetadata\/v1\//,
    );
    assert.throws(
      () => http.get({hostname: 'metadata.google.internal', path: '/'}),
      /Blocked outbound network request in unit tests: http\.get http:\/\/metadata\.google\.internal\//,
    );
    assert.throws(
      () => https.request('https://example.com/v1/test'),
      /Blocked outbound network request in unit tests: https\.request https:\/\/example\.com\/v1\/test/,
    );
    assert.throws(
      () => https.get(new URL('https://googleapis.com/')),
      /Blocked outbound network request in unit tests: https\.get https:\/\/googleapis\.com\//,
    );
    await assert.rejects(
      () => globalThis.fetch('https://example.com/fetch-test'),
      /Blocked outbound network request in unit tests: fetch https:\/\/example\.com\/fetch-test/,
    );

    const blocked = consumeBlockedOutboundRequests();
    assert.strictEqual(blocked.length, 5);
  });

  it('reports unconsumed blocked requests in mochaHooks.afterEach and afterAll', () => {
    assert.throws(() => https.get({hostname: 'example.com', path: '/a'}));
    assert.throws(
      () => mochaHooks.afterEach(),
      /Unexpected outbound network request\(s\) attempted during unit test: https\.get https:\/\/example\.com\/a/,
    );

    assert.throws(() => http.get({hostname: 'example.com', path: '/b'}));
    assert.throws(
      () => mochaHooks.afterAll(),
      /Unexpected outbound network request\(s\) attempted during unit tests: http\.get http:\/\/example\.com\/b/,
    );
  });

  it('allows loopback http and fetch requests', async () => {
    const server = http.createServer((_req, res) => {
      res.writeHead(200, {'Content-Type': 'text/plain'});
      res.end('ok');
    });
    const port = await new Promise<number>(resolve => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as {port: number};
        resolve(addr.port);
      });
    });

    try {
      const httpBody = await new Promise<string>((resolve, reject) => {
        const req = http.get(`http://127.0.0.1:${port}/ping`, res => {
          const chunks: Buffer[] = [];
          res.on('data', chunk => chunks.push(chunk));
          res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        });
        req.on('error', reject);
      });
      assert.strictEqual(httpBody, 'ok');

      const fetchRes = await globalThis.fetch(`http://127.0.0.1:${port}/ping`);
      assert.strictEqual(await fetchRes.text(), 'ok');

      const dataRes = await globalThis.fetch('data:text/plain,hello');
      assert.strictEqual(await dataRes.text(), 'hello');
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  });
});
