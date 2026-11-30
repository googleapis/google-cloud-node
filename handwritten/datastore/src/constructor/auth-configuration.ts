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
import {buildUniverseAuthMethods} from './universe-auth-methods';

const DELEGATING_AUTH_METHODS = new Set<PropertyKey>([
  'fetch',
  'request',
  'getRequestHeaders',
  'getAccessToken',
  'authorizeRequest',
  'getCredentials',
  'getCredentialsAsync',
  'getIdTokenClient',
  'sign',
  'signBlob',
]);

interface AuthClientOptionsShape {
  universeDomain?: string;
  universe_domain?: string;
  apiKey?: string;
  credentials?: unknown;
}

function getAuthClientOptions(
  auth: unknown,
): AuthClientOptionsShape | undefined {
  return (auth as {clientOptions?: AuthClientOptionsShape} | null | undefined)
    ?.clientOptions;
}

function isApiKeyOnlyAuth(
  auth: unknown,
  clientOpts?: AuthClientOptionsShape,
): boolean {
  const authRecord = auth as
    | {apiKey?: string | null; jsonContent?: unknown; keyFilename?: string}
    | null
    | undefined;
  return Boolean(
    (authRecord?.apiKey || clientOpts?.apiKey) &&
    !authRecord?.jsonContent &&
    !authRecord?.keyFilename &&
    !clientOpts?.credentials,
  );
}

function createDatastoreAuth(
  options: InternalDatastoreOptions,
  universeDomain: string,
): GoogleAuth {
  const authOptions: InternalDatastoreOptions = {...options};
  if (options.clientOptions) {
    authOptions.clientOptions = {...options.clientOptions};
  }
  delete authOptions.universeDomain;
  delete authOptions.auth;

  const auth = new GoogleAuth(authOptions);
  const clientOpts = authOptions.clientOptions as
    AuthClientOptionsShape | undefined;
  const hasExplicitClientUniverse = Boolean(
    clientOpts?.universeDomain || clientOpts?.universe_domain,
  );
  if (
    hasExplicitClientUniverse ||
    options.authClient ||
    typeof auth?.getClient !== 'function' ||
    typeof auth?.getUniverseDomainFromMetadataServer !== 'function'
  ) {
    return auth;
  }

  const origGetClient = auth.getClient.bind(auth);
  const isApiKeyOnly = Boolean(
    (authOptions.apiKey || clientOpts?.apiKey) &&
    !authOptions.credentials &&
    !authOptions.keyFilename &&
    !authOptions.keyFile &&
    !clientOpts?.credentials,
  );
  const {getClient, getUniverseDomain} = buildUniverseAuthMethods(
    auth,
    universeDomain,
    isApiKeyOnly,
    origGetClient,
    true,
  );
  auth.getClient = getClient;
  auth.getUniverseDomain = getUniverseDomain;
  return auth;
}

function wrapCallerAuth(
  callerAuth: GoogleAuth,
  universeDomain: string,
): GoogleAuth {
  const clientOpts = getAuthClientOptions(callerAuth);
  const hasExplicitClientUniverse = Boolean(
    clientOpts?.universeDomain || clientOpts?.universe_domain,
  );
  if (
    hasExplicitClientUniverse ||
    typeof callerAuth?.getClient !== 'function' ||
    typeof callerAuth?.getUniverseDomainFromMetadataServer !== 'function'
  ) {
    return callerAuth;
  }

  const isApiKeyOnly = isApiKeyOnlyAuth(callerAuth, clientOpts);
  const {getClient, getUniverseDomain} = buildUniverseAuthMethods(
    callerAuth,
    universeDomain,
    isApiKeyOnly,
    () => callerAuth.getClient(),
    false,
  );

  return new Proxy(callerAuth, {
    get(target, prop, receiver) {
      if (prop === 'getClient') {
        return getClient;
      }
      if (prop === 'getUniverseDomain') {
        return getUniverseDomain;
      }
      const value = Reflect.get(target, prop, target);
      if (
        typeof value === 'function' &&
        prop !== 'constructor' &&
        !Object.prototype.hasOwnProperty.call(target, prop)
      ) {
        const proto = GoogleAuth?.prototype as unknown as
          Record<PropertyKey, unknown> | undefined;
        if (
          DELEGATING_AUTH_METHODS.has(prop) &&
          proto &&
          value === proto[prop]
        ) {
          return value.bind(receiver);
        }
        return value.bind(target);
      }
      return value;
    },
    set(target, prop, value) {
      return Reflect.set(target, prop, value, target);
    },
  });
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
  const gapicAuth = callerAuth
    ? wrapCallerAuth(callerAuth, universeDomain)
    : createDatastoreAuth(options, universeDomain);
  const authTarget = callerAuth || gapicAuth;
  if (authTarget && typeof authTarget === 'object') {
    // Pre-populate GAPIC JWT settings before getProjectId() can lazily load
    // and cache a JWT credential prior to GAPIC client construction.
    const defaultServicePath = `datastore.${universeDomain}`;
    authTarget.useJWTAccessWithScope ??= true;
    authTarget.defaultServicePath ??= defaultServicePath;
    if (
      (options.servicePath || options.apiEndpoint || defaultServicePath) ===
      defaultServicePath
    ) {
      authTarget.defaultScopes ??= defaultScopes ?? options.scopes;
    }
    if (
      !callerAuth &&
      isInsecureGrpcWithoutCredentials(options, usedDefaultInsecureCreds)
    ) {
      gapicAuth.getUniverseDomain = async () => universeDomain;
    }
  }
  options.auth = gapicAuth;
  return authTarget;
}
