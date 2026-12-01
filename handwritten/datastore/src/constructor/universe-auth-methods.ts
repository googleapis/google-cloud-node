// Copyright 2026 Google LLC
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import type {GoogleAuth} from 'google-gax';
import {
  getAuthClientWithRollback,
  isComputeClient,
  resolveComputeUniverse,
  wrapAuthClientWithUniverse,
} from './auth-client';
import {DEFAULT_UNIVERSE_DOMAIN} from './constants';

export function buildUniverseAuthMethods(
  auth: GoogleAuth,
  universeDomain: string,
  isApiKeyOnly: boolean,
  getRawClient: () => ReturnType<GoogleAuth['getClient']>,
  mutateClient: boolean,
): {
  getClient: () => ReturnType<GoogleAuth['getClient']>;
  getUniverseDomain: () => Promise<string>;
} {
  const applyClientUniverse = async <
    T extends object & {universeDomain?: string},
  >(
    client: T,
  ): Promise<T> => {
    const trimmedClientUniverse =
      typeof client.universeDomain === 'string'
        ? client.universeDomain.trim()
        : '';
    const hasExplicitNonDefaultUniverse = Boolean(
      trimmedClientUniverse &&
      trimmedClientUniverse !== DEFAULT_UNIVERSE_DOMAIN,
    );
    if (
      universeDomain !== DEFAULT_UNIVERSE_DOMAIN &&
      isComputeClient(client) &&
      !hasExplicitNonDefaultUniverse
    ) {
      const resolved = await resolveComputeUniverse(auth);
      if (mutateClient) {
        client.universeDomain = resolved;
        return client;
      }
      return wrapAuthClientWithUniverse(client, resolved);
    }
    if (
      universeDomain !== DEFAULT_UNIVERSE_DOMAIN &&
      isApiKeyOnly &&
      Boolean((client as {apiKey?: string}).apiKey) &&
      !hasExplicitNonDefaultUniverse
    ) {
      if (mutateClient) {
        client.universeDomain = universeDomain;
        return client;
      }
      return wrapAuthClientWithUniverse(client, universeDomain);
    }
    if (!trimmedClientUniverse) {
      if (mutateClient) {
        client.universeDomain = DEFAULT_UNIVERSE_DOMAIN;
        return client;
      }
      return wrapAuthClientWithUniverse(client, DEFAULT_UNIVERSE_DOMAIN);
    }
    return client;
  };

  const getClient = async () =>
    applyClientUniverse(
      await getAuthClientWithRollback(auth, getRawClient, mutateClient),
    );

  const getUniverseDomain = async () => {
    let client: Awaited<ReturnType<GoogleAuth['getClient']>>;
    try {
      client = await getAuthClientWithRollback(
        auth,
        getRawClient,
        mutateClient,
      );
    } catch (err) {
      if (
        err instanceof Error &&
        err.message.startsWith('Could not load the default credentials')
      ) {
        return DEFAULT_UNIVERSE_DOMAIN;
      }
      throw err;
    }
    const resolvedClient = await applyClientUniverse(client);
    return (
      (typeof resolvedClient.universeDomain === 'string'
        ? resolvedClient.universeDomain.trim()
        : '') || DEFAULT_UNIVERSE_DOMAIN
    );
  };

  return {getClient, getUniverseDomain};
}
