// Copyright 2026 Google LLC
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//      http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

/**
 * Deterministic Cloud KMS identifiers reused across Storage system-test runs.
 * Cloud KMS KeyRings and CryptoKeys cannot be deleted, so creating random
 * per-run rings/keys leaks permanent resources and active CryptoKeyVersions.
 *
 * Intentionally avoids the legacy `storage-tests-*` and
 * `gcloud-storage-tests-*` prefixes targeted by leak-cleanup reapers.
 */
export const DEFAULT_KMS_KEY_RING_ID = 'storage-system-tests-keyring';
export const KMS_PRIMARY_CRYPTO_KEY_ID = 'storage-system-tests-key-primary';
export const KMS_ROTATED_CRYPTO_KEY_ID = 'storage-system-tests-key-rotated';
export const KMS_ENCRYPTER_DECRYPTER_ROLE =
  'roles/cloudkms.cryptoKeyEncrypterDecrypter';

export interface KmsRequestOptions {
  method: 'GET' | 'POST';
  uri: string;
  qs?: Record<string, string>;
  json?: Record<string, unknown>;
  headers?: Record<string, string>;
}

export type KmsRequestFn = <T = unknown>(opts: KmsRequestOptions) => Promise<T>;

export interface KmsCryptoKeyResource {
  name?: string;
  primary?: {
    name?: string;
    state?: string;
  };
}

export interface KmsIamBinding {
  role: string;
  members: string[];
  condition?: Record<string, unknown>;
}

export interface KmsIamPolicy {
  bindings?: KmsIamBinding[];
  etag?: string;
  version?: number;
}

export interface KmsResourceConfig {
  projectId: string;
  location: string;
  keyRingId: string;
}

const MAX_IAM_POLICY_ATTEMPTS = 2;

export function resolveKmsKeyRingId(
  envValue: string | undefined = process.env.STORAGE_TEST_KMS_KEY_RING_ID,
): string {
  const trimmed = envValue?.trim();
  return trimmed ? trimmed : DEFAULT_KMS_KEY_RING_ID;
}

export function getHttpErrorStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') {
    return undefined;
  }
  const candidate = err as {
    code?: number | string;
    status?: number | string;
    response?: {status?: number | string};
  };
  const raw = candidate.response?.status ?? candidate.status ?? candidate.code;
  if (raw === undefined || raw === null || raw === '') {
    return undefined;
  }
  const numeric = Number(raw);
  return Number.isFinite(numeric) ? numeric : undefined;
}

export function getKeyRingsBaseUrl(
  projectId: string,
  location: string,
): string {
  return `https://cloudkms.googleapis.com/v1/projects/${projectId}/locations/${location}/keyRings`;
}

export function buildKmsKeyName(
  config: KmsResourceConfig,
  cryptoKeyId: string,
): string {
  return `projects/${config.projectId}/locations/${config.location}/keyRings/${config.keyRingId}/cryptoKeys/${cryptoKeyId}`;
}

/**
 * Ensures the fixed KMS KeyRing exists, reusing it if already present and
 * tolerating concurrent creation races (HTTP 409).
 */
export async function ensureKeyRing(
  request: KmsRequestFn,
  config: KmsResourceConfig,
): Promise<void> {
  if (!config.keyRingId) {
    throw new Error('FATAL: keyRingId is empty before KMS request.');
  }

  const keyRingsBaseUrl = getKeyRingsBaseUrl(config.projectId, config.location);
  const keyRingUrl = `${keyRingsBaseUrl}/${config.keyRingId}`;

  try {
    await request({
      method: 'GET',
      uri: keyRingUrl,
    });
    return;
  } catch (err) {
    if (getHttpErrorStatus(err) !== 404) {
      throw err;
    }
  }

  try {
    await request({
      method: 'POST',
      uri: keyRingsBaseUrl,
      qs: {keyRingId: config.keyRingId},
    });
  } catch (err) {
    if (getHttpErrorStatus(err) !== 409) {
      throw err;
    }
  }
}

/**
 * Ensures a fixed CryptoKey exists inside the configured KeyRing and returns
 * its active ENABLED primary CryptoKeyVersion resource name.
 */
export async function ensureCryptoKey(
  request: KmsRequestFn,
  config: KmsResourceConfig,
  cryptoKeyId: string,
): Promise<string> {
  const keyRingsBaseUrl = getKeyRingsBaseUrl(config.projectId, config.location);
  const cryptoKeysBaseUrl = `${keyRingsBaseUrl}/${config.keyRingId}/cryptoKeys`;
  const cryptoKeyUrl = `${cryptoKeysBaseUrl}/${cryptoKeyId}`;

  let cryptoKey: KmsCryptoKeyResource | undefined;

  try {
    cryptoKey = await request<KmsCryptoKeyResource>({
      method: 'GET',
      uri: cryptoKeyUrl,
    });
  } catch (err) {
    if (getHttpErrorStatus(err) !== 404) {
      throw err;
    }
  }

  if (!cryptoKey) {
    try {
      cryptoKey = await request<KmsCryptoKeyResource>({
        method: 'POST',
        uri: cryptoKeysBaseUrl,
        qs: {cryptoKeyId},
        json: {purpose: 'ENCRYPT_DECRYPT'},
      });
    } catch (err) {
      if (getHttpErrorStatus(err) !== 409) {
        throw err;
      }
      cryptoKey = await request<KmsCryptoKeyResource>({
        method: 'GET',
        uri: cryptoKeyUrl,
      });
    }
  }

  const primaryName = cryptoKey?.primary?.name;
  const primaryState = cryptoKey?.primary?.state;
  if (!primaryName || primaryState !== 'ENABLED') {
    throw new Error(
      `Fixed KMS CryptoKey "${buildKmsKeyName(config, cryptoKeyId)}" has no ENABLED primary version (state: ${primaryState ?? 'missing'}).`,
    );
  }

  return primaryName;
}

/**
 * Ensures the Cloud Storage service agent holds
 * `roles/cloudkms.cryptoKeyEncrypterDecrypter` on the fixed CryptoKey without
 * clobbering existing IAM bindings or issuing writes when already bound.
 */
export async function ensureCryptoKeyIamBinding(
  request: KmsRequestFn,
  config: KmsResourceConfig,
  cryptoKeyId: string,
  serviceAccountEmail: string,
): Promise<void> {
  const keyRingsBaseUrl = getKeyRingsBaseUrl(config.projectId, config.location);
  const cryptoKeyUrl = `${keyRingsBaseUrl}/${config.keyRingId}/cryptoKeys/${cryptoKeyId}`;
  const member = `serviceAccount:${serviceAccountEmail}`;

  for (let attempt = 1; attempt <= MAX_IAM_POLICY_ATTEMPTS; attempt++) {
    const policy =
      (await request<KmsIamPolicy>({
        method: 'GET',
        uri: `${cryptoKeyUrl}:getIamPolicy`,
        qs: {'options.requestedPolicyVersion': '3'},
      })) ?? {};

    const existingBindings = policy.bindings ?? [];
    const alreadyBound = existingBindings.some(
      binding =>
        binding.role === KMS_ENCRYPTER_DECRYPTER_ROLE &&
        !binding.condition &&
        Array.isArray(binding.members) &&
        binding.members.includes(member),
    );
    if (alreadyBound) {
      return;
    }

    let updatedExistingRole = false;
    const updatedBindings: KmsIamBinding[] = existingBindings.map(binding => {
      if (
        !updatedExistingRole &&
        binding.role === KMS_ENCRYPTER_DECRYPTER_ROLE &&
        !binding.condition
      ) {
        updatedExistingRole = true;
        const currentMembers = Array.isArray(binding.members)
          ? binding.members
          : [];
        return {
          ...binding,
          members: [...currentMembers, member],
        };
      }
      return binding;
    });

    if (!updatedExistingRole) {
      updatedBindings.push({
        role: KMS_ENCRYPTER_DECRYPTER_ROLE,
        members: [member],
      });
    }

    const updatedPolicy: KmsIamPolicy = {
      ...policy,
      bindings: updatedBindings,
    };

    try {
      await request({
        method: 'POST',
        uri: `${cryptoKeyUrl}:setIamPolicy`,
        json: {policy: updatedPolicy},
      });
      return;
    } catch (err) {
      if (
        getHttpErrorStatus(err) === 409 &&
        attempt < MAX_IAM_POLICY_ATTEMPTS
      ) {
        continue;
      }
      throw err;
    }
  }
}
