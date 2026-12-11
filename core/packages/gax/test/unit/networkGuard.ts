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

import http from 'http';
import https from 'https';
import moduleBuiltin from 'module';

const LOOPBACK_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '::1',
  '0:0:0:0:0:0:0:1',
  '::ffff:127.0.0.1',
]);

const blockedOutboundRequests: string[] = [];
let installed = false;

export function isLoopbackHost(rawHost: string | undefined | null): boolean {
  if (!rawHost) {
    return true;
  }
  let host = rawHost.trim().toLowerCase();
  if (!host) {
    return true;
  }
  if (host.startsWith('[')) {
    const closeBracket = host.indexOf(']');
    if (closeBracket !== -1) {
      host = host.slice(1, closeBracket);
    }
  } else {
    const firstColon = host.indexOf(':');
    const lastColon = host.lastIndexOf(':');
    if (firstColon !== -1 && firstColon === lastColon) {
      host = host.slice(0, firstColon);
    }
  }
  if (host.endsWith('.')) {
    host = host.slice(0, -1);
  }
  return LOOPBACK_HOSTS.has(host);
}

function recordAndBuildError(method: string, target: string): Error {
  const entry = `${method} ${target}`;
  blockedOutboundRequests.push(entry);
  return new Error(`Blocked outbound network request in unit tests: ${entry}`);
}

interface RequestTargetInfo {
  host: string | undefined;
  target: string;
  isLocalSocket: boolean;
}

function inspectNodeRequestArgs(
  defaultProtocol: 'http:' | 'https:',
  args: unknown[],
): RequestTargetInfo {
  const first = args[0];
  const second = args[1];
  let urlHost: string | undefined;
  let urlString: string | undefined;
  let opts: http.RequestOptions | undefined;

  if (typeof first === 'string') {
    urlString = first;
    try {
      urlHost = new URL(first).hostname;
    } catch {
      urlHost = first;
    }
    if (second && typeof second === 'object' && typeof second !== 'function') {
      opts = second as http.RequestOptions;
    }
  } else if (first instanceof URL) {
    urlString = first.href;
    urlHost = first.hostname;
    if (second && typeof second === 'object' && typeof second !== 'function') {
      opts = second as http.RequestOptions;
    }
  } else if (first && typeof first === 'object') {
    opts = first as http.RequestOptions;
  }

  const explicitHost = opts?.hostname ?? opts?.host;
  const host = explicitHost ?? urlHost;
  if (opts?.socketPath && !host) {
    return {host: undefined, target: opts.socketPath, isLocalSocket: true};
  }

  const protocol = opts?.protocol || defaultProtocol;
  const port = opts?.port ? `:${opts.port}` : '';
  const path = opts?.path || '';
  const target =
    urlString ?? `${protocol}//${host ?? 'localhost'}${port}${path}`;
  return {host, target, isLocalSocket: false};
}

function wrapNodeRequest<T extends (...args: never[]) => http.ClientRequest>(
  methodName: string,
  defaultProtocol: 'http:' | 'https:',
  original: T,
): T {
  return function wrappedNodeRequest(
    this: unknown,
    ...args: unknown[]
  ): http.ClientRequest {
    const info = inspectNodeRequestArgs(defaultProtocol, args);
    if (!info.isLocalSocket && !isLoopbackHost(info.host)) {
      throw recordAndBuildError(methodName, info.target);
    }
    return original.apply(this, args as never);
  } as unknown as T;
}

function inspectFetchInput(input: unknown): {
  allowed: boolean;
  target: string;
} {
  let rawUrl: string;
  if (typeof input === 'string') {
    rawUrl = input;
  } else if (input instanceof URL) {
    rawUrl = input.href;
  } else if (
    input &&
    typeof input === 'object' &&
    'url' in input &&
    typeof (input as {url: unknown}).url === 'string'
  ) {
    rawUrl = (input as {url: string}).url;
  } else {
    rawUrl = String(input);
  }

  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'data:' || parsed.protocol === 'blob:') {
      return {allowed: true, target: rawUrl};
    }
    return {allowed: isLoopbackHost(parsed.hostname), target: parsed.href};
  } catch {
    return {allowed: false, target: rawUrl};
  }
}

export function consumeBlockedOutboundRequests(): string[] {
  return blockedOutboundRequests.splice(0);
}

export function installNetworkGuard(): void {
  if (installed) {
    return;
  }
  installed = true;

  // Prevent gcp-metadata availability probes from trying BIOS or network checks.
  process.env.METADATA_SERVER_DETECTION = 'none';

  const httpModule = http as {
    request: typeof http.request;
    get: typeof http.get;
  };
  const httpsModule = https as {
    request: typeof https.request;
    get: typeof https.get;
  };

  httpModule.request = wrapNodeRequest('http.request', 'http:', http.request);
  httpModule.get = wrapNodeRequest('http.get', 'http:', http.get);
  httpsModule.request = wrapNodeRequest(
    'https.request',
    'https:',
    https.request,
  );
  httpsModule.get = wrapNodeRequest('https.get', 'https:', https.get);

  if (typeof moduleBuiltin.syncBuiltinESMExports === 'function') {
    try {
      moduleBuiltin.syncBuiltinESMExports();
    } catch {
      // Ignore runtimes where built-in ESM export sync is unsupported.
    }
  }

  if (typeof globalThis.fetch === 'function') {
    const originalFetch = globalThis.fetch.bind(globalThis);
    globalThis.fetch = function guardedFetch(
      input: Parameters<typeof fetch>[0],
      init?: Parameters<typeof fetch>[1],
    ): ReturnType<typeof fetch> {
      const {allowed, target} = inspectFetchInput(input);
      if (!allowed) {
        return Promise.reject(recordAndBuildError('fetch', target));
      }
      return originalFetch(input, init);
    };
  }
}

installNetworkGuard();

function formatAttemptedRequests(entries: string[]): string {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    counts.set(entry, (counts.get(entry) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([entry, count]) => (count > 1 ? `${entry} (x${count})` : entry))
    .join(', ');
}

export const mochaHooks = {
  beforeEach() {
    blockedOutboundRequests.length = 0;
  },
  afterEach() {
    if (blockedOutboundRequests.length > 0) {
      const attempted = blockedOutboundRequests.splice(0);
      throw new Error(
        `Unexpected outbound network request(s) attempted during unit test: ${formatAttemptedRequests(attempted)}`,
      );
    }
  },
  after() {
    if (blockedOutboundRequests.length > 0) {
      const attempted = blockedOutboundRequests.splice(0);
      throw new Error(
        `Unexpected outbound network request(s) attempted during unit tests: ${formatAttemptedRequests(attempted)}`,
      );
    }
  },
};
