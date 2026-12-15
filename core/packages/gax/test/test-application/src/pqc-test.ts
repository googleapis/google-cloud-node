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

import * as assert from 'assert';
import * as fs from 'fs';
import * as https from 'https';
import * as os from 'os';
import * as path from 'path';
// Use CommonJS import=require so mutating DEFAULT_ECDH_CURVE updates the live
// `tls` module rather than a read-only namespace / __importStar copy.
import tls = require('tls');
import {grpc, GoogleAuth, googleAuthLibrary} from 'google-gax';
import {EchoClient} from 'showcase-echo-client';
import {ShowcaseServer} from 'showcase-server';

const X25519_MLKEM768_GROUP = 'X25519MLKEM768';
const MLKEM1024_GROUP = 'MLKEM1024';
const MLKEM1024_IANA_CODEPOINT = '0x0202';
const DEFAULT_ECDH_CURVE_AUTO = 'auto';
const DEFAULT_SHOWCASE_VERSION = '0.45.0';
const SHOWCASE_TLS_GROUP_HEADER = 'x-showcase-tls-group';
const SHOWCASE_TLS_CLIENT_GROUPS_HEADER =
  'x-showcase-tls-client-supported-groups';
const GRPC_STATUS_UNAVAILABLE = 14;

function setDefaultEcdhCurve(curve: string): void {
  (tls as {DEFAULT_ECDH_CURVE: string}).DEFAULT_ECDH_CURVE = curve;
}

const TLS_HANDSHAKE_ERROR_PATTERN =
  /handshake|ssl|tls|alert|eproto|wrong version/i;
const NON_TLS_CONNECT_ERROR_PATTERN = /econnrefused|enotfound/i;

function collectErrorText(err: unknown): string {
  const parts: string[] = [];
  let current: unknown = err;
  const seen = new Set<unknown>();
  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current);
    const obj = current as {
      message?: unknown;
      code?: unknown;
      details?: unknown;
      cause?: unknown;
    };
    if (typeof obj.message === 'string') {
      parts.push(obj.message);
    }
    if (typeof obj.code === 'string' || typeof obj.code === 'number') {
      parts.push(String(obj.code));
    }
    if (typeof obj.details === 'string') {
      parts.push(obj.details);
    }
    current = obj.cause;
  }
  return parts.join(' | ');
}

function createTlsRestClient(
  pemBuffer: Buffer,
  port: number,
  onResponseHeaders?: (headers: any) => void,
) {
  const auth = new GoogleAuth({
    authClient: new googleAuthLibrary.PassThroughClient(),
  });
  const agent = new https.Agent({
    ca: pemBuffer,
    keepAlive: false,
  });

  const originalFetch = auth.fetch.bind(auth);
  (auth as any).fetch = async (url: string, opts: any) => {
    if (url.startsWith('https:')) {
      opts.agent = agent;
    }
    const res = await originalFetch(url, opts);
    if (onResponseHeaders) {
      onResponseHeaders(res.headers);
    }
    return res;
  };

  const restClient = new EchoClient({
    fallback: true,
    protocol: 'https',
    servicePath: 'localhost',
    port: port,
    auth: auth,
  });

  return {restClient, agent};
}

async function grpcPqcTest(
  pemBuffer: Buffer,
  port: number,
  expectedGroup = X25519_MLKEM768_GROUP,
) {
  let negotiatedGroupGrpc: string | undefined;
  let clientSupportedGroupsGrpc: string | undefined;

  const interceptor = (options: any, nextCall: any) => {
    return new grpc.InterceptingCall(nextCall(options), {
      start: (metadata: any, listener: any, next: any) => {
        next(metadata, {
          onReceiveMetadata: (receivedMetadata: any, nextListener: any) => {
            const group = receivedMetadata.get(SHOWCASE_TLS_GROUP_HEADER);
            if (group && group.length > 0) {
              negotiatedGroupGrpc = group[0].toString();
            }
            const supportedGroups = receivedMetadata.get(
              SHOWCASE_TLS_CLIENT_GROUPS_HEADER,
            );
            if (supportedGroups && supportedGroups.length > 0) {
              clientSupportedGroupsGrpc = supportedGroups[0].toString();
            }
            nextListener(receivedMetadata);
          },
        });
      },
    });
  };

  const grpcClient = new EchoClient({
    grpc,
    sslCreds: grpc.credentials.createSsl(pemBuffer),
    servicePath: 'localhost',
    port: port,
  });

  try {
    const [responseGrpc] = await grpcClient.echo(
      {content: 'grpc-pqc-test'},
      {
        otherArgs: {
          options: {
            interceptors: [interceptor],
          },
        },
      },
    );

    assert.strictEqual(responseGrpc.content, 'grpc-pqc-test');
    assert.ok(
      negotiatedGroupGrpc,
      'Expected negotiated TLS group in gRPC response metadata',
    );
    assert.strictEqual(negotiatedGroupGrpc, expectedGroup);
    assert.ok(
      clientSupportedGroupsGrpc,
      'Expected client supported groups in gRPC response metadata',
    );
    assert.ok(
      clientSupportedGroupsGrpc.includes(expectedGroup),
      `Expected client to include ${expectedGroup} in supported groups`,
    );
  } finally {
    await grpcClient.close();
  }
}

async function httpRestFallbackPqcTest(
  pemBuffer: Buffer,
  port: number,
  expectedGroup = X25519_MLKEM768_GROUP,
) {
  let negotiatedGroupRest: string | undefined;
  let clientSupportedGroupsRest: string | undefined;

  const {restClient, agent} = createTlsRestClient(pemBuffer, port, headers => {
    // headers is a Headers instance (with .get()) in Fetch API or a plain object.
    const group =
      typeof headers.get === 'function'
        ? headers.get(SHOWCASE_TLS_GROUP_HEADER)
        : headers[SHOWCASE_TLS_GROUP_HEADER];
    if (group) {
      negotiatedGroupRest = group;
    }
    const supportedGroups =
      typeof headers.get === 'function'
        ? headers.get(SHOWCASE_TLS_CLIENT_GROUPS_HEADER)
        : headers[SHOWCASE_TLS_CLIENT_GROUPS_HEADER];
    if (supportedGroups) {
      clientSupportedGroupsRest = supportedGroups;
    }
  });

  try {
    const [responseRest] = await restClient.echo({content: 'rest-pqc-test'});

    assert.strictEqual(responseRest.content, 'rest-pqc-test');
    assert.ok(
      negotiatedGroupRest,
      'Expected negotiated TLS group in REST response headers',
    );
    assert.strictEqual(negotiatedGroupRest, expectedGroup);
    assert.ok(
      clientSupportedGroupsRest,
      'Expected client supported groups in REST response headers',
    );
    assert.ok(
      clientSupportedGroupsRest.includes(expectedGroup),
      `Expected client to include ${expectedGroup} in supported groups`,
    );
  } finally {
    await restClient.close();
    agent.destroy();
  }
}

async function grpcPqcHandshakeFailureTest(pemBuffer: Buffer, port: number) {
  const grpcClient = new EchoClient({
    grpc,
    sslCreds: grpc.credentials.createSsl(pemBuffer),
    servicePath: 'localhost',
    port: port,
  });

  try {
    await assert.rejects(
      () =>
        grpcClient.echo({content: 'grpc-mlkem1024-negative'}, {timeout: 5000}),
      (err: unknown) => {
        assert.ok(
          err instanceof Error,
          'Expected gRPC handshake failure error when MLKEM1024 is not opted in',
        );
        const text = collectErrorText(err);
        assert.ok(
          !NON_TLS_CONNECT_ERROR_PATTERN.test(text),
          `Expected TLS handshake failure, got connection error: ${text}`,
        );
        const code = (err as {code?: unknown}).code;
        assert.ok(
          code === GRPC_STATUS_UNAVAILABLE ||
            TLS_HANDSHAKE_ERROR_PATTERN.test(text),
          `Expected gRPC UNAVAILABLE (${GRPC_STATUS_UNAVAILABLE}) or TLS handshake error, got: ${text}`,
        );
        return true;
      },
    );
  } finally {
    await grpcClient.close();
  }
}

async function httpRestFallbackPqcHandshakeFailureTest(
  pemBuffer: Buffer,
  port: number,
) {
  const {restClient, agent} = createTlsRestClient(pemBuffer, port);

  try {
    await assert.rejects(
      () =>
        restClient.echo({content: 'rest-mlkem1024-negative'}, {timeout: 5000}),
      (err: unknown) => {
        assert.ok(
          err instanceof Error,
          'Expected REST handshake failure error when MLKEM1024 is not opted in',
        );
        const text = collectErrorText(err);
        assert.ok(
          !NON_TLS_CONNECT_ERROR_PATTERN.test(text),
          `Expected TLS handshake failure, got connection error: ${text}`,
        );
        assert.ok(
          TLS_HANDSHAKE_ERROR_PATTERN.test(text),
          `Expected TLS handshake error, got: ${text}`,
        );
        return true;
      },
    );
  } finally {
    await restClient.close();
    agent.destroy();
  }
}

/**
 * Tests Post Quantum Cryptography (PQC) using the specified CA cert and port.
 * It verifies both gRPC and HTTP/REST clients by inspecting the negotiated TLS group.
 * @param pemBuffer The CA certificate buffer.
 * @param port The port the TLS showcase server is listening on.
 * @param expectedGroup Expected negotiated TLS group name.
 */
async function testPqc(
  pemBuffer: Buffer,
  port: number,
  expectedGroup = X25519_MLKEM768_GROUP,
) {
  await grpcPqcTest(pemBuffer, port, expectedGroup);
  await httpRestFallbackPqcTest(pemBuffer, port, expectedGroup);
}

/**
 * Verifies ML-KEM-1024 (0x0202) opt-in behavior against a Showcase server
 * restricted to `--tls --tls-groups 0x0202`:
 * 1. An unconfigured default client (`tls.DEFAULT_ECDH_CURVE === 'auto'`) fails the handshake.
 * 2. Setting `tls.DEFAULT_ECDH_CURVE = 'MLKEM1024'` succeeds across both gRPC and HTTP/REST
 *    and negotiates `MLKEM1024`, restoring `'auto'` in `finally`.
 */
async function runMlKem1024PqcTests(pemBuffer: Buffer, port: number) {
  assert.strictEqual(
    tls.DEFAULT_ECDH_CURVE,
    DEFAULT_ECDH_CURVE_AUTO,
    `Expected tls.DEFAULT_ECDH_CURVE to default to "${DEFAULT_ECDH_CURVE_AUTO}" before ML-KEM-1024 tests`,
  );

  // Negative checks: default client must not negotiate ML-KEM-1024 without opt-in.
  await grpcPqcHandshakeFailureTest(pemBuffer, port);
  await httpRestFallbackPqcHandshakeFailureTest(pemBuffer, port);

  // Positive checks: application opt-in via Node.js TLS runtime configuration.
  const originalDefaultEcdhCurve = tls.DEFAULT_ECDH_CURVE;
  setDefaultEcdhCurve(MLKEM1024_GROUP);
  try {
    await testPqc(pemBuffer, port, MLKEM1024_GROUP);
  } finally {
    setDefaultEcdhCurve(originalDefaultEcdhCurve);
  }
}

/**
 * Spins up TLS-enabled showcase servers and runs the PQC compliance tests
 * (default hybrid X25519MLKEM768 and opt-in pure ML-KEM-1024).
 * Cleans up the generated certificate files after the tests complete.
 */
export async function runPqcComplianceTests() {
  const [major, minor] = process.version.replace('v', '').split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 20)) {
    console.log(
      `skipping PQC compliance tests because node version is ${process.version}`,
    );
    return;
  }

  const originalShowcaseVersion = process.env['SHOWCASE_VERSION'];
  process.env['SHOWCASE_VERSION'] =
    originalShowcaseVersion || DEFAULT_SHOWCASE_VERSION;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pqc-test-'));

  try {
    // 1. Default hybrid PQC (X25519MLKEM768) test suite.
    const showcaseServerTls = new ShowcaseServer();
    const tlsPort = 7443;
    const caCertOutputFile = path.join(tempDir, 'showcase.pem');

    try {
      const pemBuffer = await showcaseServerTls.start({
        tls: true,
        port: `:${tlsPort}`,
        fallbackPort: ':1338',
        caCertOutputFile: caCertOutputFile,
      });

      if (!pemBuffer) {
        throw new Error(
          'Expected showcase server to return CA certificate buffer',
        );
      }

      await testPqc(pemBuffer, tlsPort, X25519_MLKEM768_GROUP);
    } finally {
      if (showcaseServerTls.server) {
        showcaseServerTls.stop();
      }
    }

    // 2. Opt-in pure PQC (ML-KEM-1024 / 0x0202) test suite.
    const showcaseServerMlKem1024 = new ShowcaseServer();
    const mlkem1024Port = 7444;
    const mlkem1024CaCertOutputFile = path.join(
      tempDir,
      'showcase-mlkem1024.pem',
    );

    try {
      const mlkem1024PemBuffer = await showcaseServerMlKem1024.start({
        tls: true,
        tlsGroups: MLKEM1024_IANA_CODEPOINT,
        port: `:${mlkem1024Port}`,
        fallbackPort: ':1339',
        caCertOutputFile: mlkem1024CaCertOutputFile,
      });

      if (!mlkem1024PemBuffer) {
        throw new Error(
          'Expected ML-KEM-1024 showcase server to return CA certificate buffer',
        );
      }

      await runMlKem1024PqcTests(mlkem1024PemBuffer, mlkem1024Port);
    } finally {
      if (showcaseServerMlKem1024.server) {
        showcaseServerMlKem1024.stop();
      }
    }
  } finally {
    if (originalShowcaseVersion === undefined) {
      delete process.env['SHOWCASE_VERSION'];
    } else {
      process.env['SHOWCASE_VERSION'] = originalShowcaseVersion;
    }
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, {recursive: true, force: true});
    }
  }
}
