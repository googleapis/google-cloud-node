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

import {GoogleAuth} from 'google-gax';
import {InternalDatastoreOptions} from './constants';

interface AuthClientOptionsShape {
  universeDomain?: string;
  universe_domain?: string;
  apiKey?: string;
  credentials?: unknown;
}

function createDatastoreAuth(options: InternalDatastoreOptions): GoogleAuth {
  const authOptions: InternalDatastoreOptions = {...options};
  if (options.clientOptions) {
    authOptions.clientOptions = {...options.clientOptions};
  }
  const clientOpts = authOptions.clientOptions as
    AuthClientOptionsShape | undefined;
  const hasExplicitClientUniverse = Boolean(
    clientOpts?.universeDomain || clientOpts?.universe_domain,
  );
  const isApiKeyOnly = Boolean(
    (authOptions.apiKey || clientOpts?.apiKey) &&
    !authOptions.credentials &&
    !authOptions.keyFilename &&
    !authOptions.keyFile &&
    !authOptions.authClient &&
    !clientOpts?.credentials,
  );
  if (!isApiKeyOnly || hasExplicitClientUniverse) {
    delete authOptions.universeDomain;
  }
  delete authOptions.auth;

  return new GoogleAuth(authOptions);
}

function isInsecureGrpcWithoutCredentials(
  options: InternalDatastoreOptions,
  usedDefaultInsecureCreds = false,
): boolean {
  const sslCreds = options.sslCreds as {_isSecure?: () => boolean} | undefined;
  const clientOpts = options.clientOptions as
    AuthClientOptionsShape | undefined;
  const hasInsecureSslCreds =
    usedDefaultInsecureCreds || sslCreds?._isSecure?.() === false;
  return Boolean(
    hasInsecureSslCreds &&
    !options.fallback &&
    !options.credentials &&
    !options.keyFilename &&
    !options.keyFile &&
    !options.authClient &&
    !options.apiKey &&
    !clientOpts?.apiKey &&
    !clientOpts?.credentials,
  );
}

export function configureDatastoreAuth(
  options: InternalDatastoreOptions,
  universeDomain: string,
  usedDefaultInsecureCreds = false,
  defaultScopes?: string[],
): GoogleAuth {
  const callerAuth = options.auth;
  const gapicAuth = callerAuth || createDatastoreAuth(options);
  if (!callerAuth && gapicAuth && typeof gapicAuth === 'object') {
    // Pre-populate GAPIC JWT settings before getProjectId() can lazily load
    // and cache a JWT credential prior to GAPIC client construction.
    const defaultServicePath = `datastore.${universeDomain}`;
    gapicAuth.useJWTAccessWithScope = true;
    gapicAuth.defaultServicePath = defaultServicePath;
    if (
      (options.servicePath || options.apiEndpoint || defaultServicePath) ===
      defaultServicePath
    ) {
      gapicAuth.defaultScopes = defaultScopes ?? options.scopes;
    }
    if (isInsecureGrpcWithoutCredentials(options, usedDefaultInsecureCreds)) {
      gapicAuth.getUniverseDomain = async () => universeDomain;
    }
  }
  options.auth = gapicAuth;
  return gapicAuth;
}
