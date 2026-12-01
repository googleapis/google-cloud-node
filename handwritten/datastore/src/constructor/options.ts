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

import {DEFAULT_UNIVERSE_DOMAIN, InternalDatastoreOptions} from './constants';

export function resolveUniverseDomain(
  options: InternalDatastoreOptions,
): string {
  const universeDomain =
    typeof options.universeDomain === 'string'
      ? options.universeDomain.trim()
      : undefined;
  if (universeDomain === '') {
    throw new Error('The universe domain cannot be an empty string.');
  }
  const env =
    typeof process === 'object' && process !== null
      ? process.env?.GOOGLE_CLOUD_UNIVERSE_DOMAIN?.trim()
      : undefined;
  return universeDomain || env || DEFAULT_UNIVERSE_DOMAIN;
}

export function buildClientOptions(
  options: InternalDatastoreOptions,
  scopes: string[],
  universeDomain: string,
  customEndpoint?: boolean,
  baseUrl?: string,
  detectedPort?: number,
): InternalDatastoreOptions {
  const defaultPort = typeof detectedPort === 'number' ? detectedPort : 443;
  const mergedOptions: InternalDatastoreOptions = Object.assign(
    {
      libName: 'gccl',
      libVersion: require('../../../package.json').version,
      scopes,
      port: defaultPort,
    },
    options,
    {universeDomain},
  );
  if ('apiEndpoint' in mergedOptions) {
    const trimmedApiEndpoint =
      typeof mergedOptions.apiEndpoint === 'string'
        ? mergedOptions.apiEndpoint.trim()
        : '';
    if (trimmedApiEndpoint) {
      mergedOptions.apiEndpoint = trimmedApiEndpoint;
    } else {
      delete mergedOptions.apiEndpoint;
    }
  }
  const servicePath =
    typeof mergedOptions.servicePath === 'string'
      ? mergedOptions.servicePath.trim()
      : undefined;
  if (servicePath) {
    mergedOptions.servicePath = servicePath;
  } else if (customEndpoint && baseUrl?.trim()) {
    mergedOptions.servicePath = baseUrl.trim();
  } else {
    delete mergedOptions.servicePath;
  }
  mergedOptions.port ??= defaultPort;
  mergedOptions.scopes ??= scopes;
  if (mergedOptions.fallback === undefined) {
    delete mergedOptions.fallback;
  }
  return mergedOptions;
}
