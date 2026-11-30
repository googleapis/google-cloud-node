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

import {GoogleAuth, googleAuthLibrary} from 'google-gax';
import {DEFAULT_UNIVERSE_DOMAIN} from './constants';

const computeUniverseCache = new WeakMap<object, Promise<string>>();

export function isComputeClient(client: unknown): boolean {
  if (!client || typeof client !== 'object') {
    return false;
  }
  const ComputeCtor = googleAuthLibrary?.Compute;
  if (typeof ComputeCtor === 'function' && client instanceof ComputeCtor) {
    return true;
  }
  const candidate = client as {
    constructor?: {name?: string};
    serviceAccountEmail?: unknown;
    fetchIdToken?: unknown;
  };
  return (
    candidate.constructor?.name === 'Compute' &&
    typeof candidate.serviceAccountEmail === 'string' &&
    typeof candidate.fetchIdToken === 'function'
  );
}

export function resolveComputeUniverse(auth: GoogleAuth): Promise<string> {
  let promise = computeUniverseCache.get(auth);
  if (!promise) {
    const pending = Promise.resolve()
      .then(() => auth.getUniverseDomainFromMetadataServer())
      .then(domain =>
        typeof domain === 'string' && domain.trim()
          ? domain.trim()
          : DEFAULT_UNIVERSE_DOMAIN,
      )
      .catch(err => {
        if (computeUniverseCache.get(auth) === pending) {
          computeUniverseCache.delete(auth);
        }
        throw err;
      });
    promise = pending;
    computeUniverseCache.set(auth, pending);
  }
  return promise;
}

export async function getAuthClientWithRollback<T>(
  auth: GoogleAuth,
  getClient: () => Promise<T>,
  rollbackOnError: boolean,
): Promise<T> {
  const authRecord = auth as unknown as {
    cachedCredential?: T | null;
    jsonContent?: unknown;
  };
  const hadCachedCredential = Boolean(authRecord.cachedCredential);
  const hadJsonContent = Boolean(authRecord.jsonContent);
  try {
    return await getClient();
  } catch (err) {
    if (
      rollbackOnError &&
      !hadCachedCredential &&
      authRecord.cachedCredential
    ) {
      authRecord.cachedCredential = null;
      if (!hadJsonContent) {
        authRecord.jsonContent = null;
      }
    }
    throw err;
  }
}

export function wrapAuthClientWithUniverse<T extends object>(
  client: T,
  resolvedUniverseDomain: string,
): T {
  return new Proxy(client, {
    get(target, prop) {
      if (prop === 'universeDomain') {
        return resolvedUniverseDomain;
      }
      const value = Reflect.get(target, prop, target);
      if (
        typeof value === 'function' &&
        prop !== 'constructor' &&
        !Object.prototype.hasOwnProperty.call(target, prop)
      ) {
        return value.bind(target);
      }
      return value;
    },
    set(target, prop, value) {
      return Reflect.set(target, prop, value, target);
    },
  });
}
