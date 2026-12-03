// Copyright 2020 Google LLC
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

import * as crypto from 'crypto';
import * as http from 'http';
import * as url from 'url';
import {ExceptionMessages, Storage} from './storage.js';
import {
  encodeURI,
  qsStringify,
  objectEntries,
  formatAsUTCISO,
  signBlob,
} from './util.js';
import {GoogleAuth} from 'google-auth-library';

type GoogleAuthLike = Pick<GoogleAuth, 'getCredentials' | 'sign'>;

/**
 * @deprecated Use {@link GoogleAuth} instead
 */
export interface AuthClient {
  sign(blobToSign: string, signingEndpoint?: string): Promise<string>;
  getCredentials(): Promise<{
    client_email?: string;
  }>;
}

export interface BucketI {
  name: string;
}

export interface FileI {
  name: string;
}

export interface Query {
  [key: string]: string;
}

export interface GetSignedUrlConfigInternal {
  expiration: number;
  accessibleAt?: Date;
  method: string;
  extensionHeaders?: http.OutgoingHttpHeaders;
  queryParams?: Query;
  cname?: string;
  contentMd5?: string;
  contentType?: string;
  bucket: string;
  file?: string;
  /**
   * The host for the generated signed URL
   *
   * @example
   * 'https://localhost:8080/'
   */
  host?: string | URL;
  /**
   * An endpoint for generating the signed URL
   *
   * @example
   * 'https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/'
   */
  signingEndpoint?: string | URL;
}

interface SignedUrlQuery {
  generation?: number;
  'response-content-type'?: string;
  'response-content-disposition'?: string;
}

interface V2SignedUrlQuery extends SignedUrlQuery {
  GoogleAccessId: string;
  Expires: number;
  Signature: string;
}

export interface SignerGetSignedUrlConfig {
  method: 'GET' | 'PUT' | 'DELETE' | 'POST';
  expires: string | number | Date;
  accessibleAt?: string | number | Date;
  virtualHostedStyle?: boolean;
  /**
   * The signing version to use.
   *
   * Warning: For V2 Signed URLs, query parameters are not used to compute the
   * signature and can be added, removed, or altered after the URL has been
   * signed. The `'v4'` signing version is recommended instead, as query
   * parameters cannot be added, removed, or otherwise altered after a V4
   * signature is generated.
   *
   * @default 'v2'
   */
  version?: 'v2' | 'v4';
  cname?: string;
  extensionHeaders?: http.OutgoingHttpHeaders;
  /**
   * Additional query parameters to include in the generated signed URL.
   *
   * Warning: For V2 Signed URLs, it is possible for query parameters to be
   * altered after the URL has been signed, as the parameters are not used to
   * compute the signature. The `'v4'` signing version should be preferred when
   * supplying additional query parameters, as the parameters cannot be added,
   * removed, or otherwise altered after a V4 signature is generated.
   */
  queryParams?: Query;
  contentMd5?: string;
  contentType?: string;
  /**
   * The host for the generated signed URL
   *
   * @example
   * 'https://localhost:8080/'
   */
  host?: string | URL;
  /**
   * An endpoint for generating the signed URL
   *
   * @example
   * 'https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/'
   */
  signingEndpoint?: string | URL;
}

export type SignerGetSignedUrlResponse = string;

export type GetSignedUrlResponse = [SignerGetSignedUrlResponse];

export interface GetSignedUrlCallback {
  (err: Error | null, url?: string): void;
}
type ValueOf<T> = T[keyof T];
type HeaderValue = ValueOf<http.OutgoingHttpHeaders>;

export enum SignerExceptionMessages {
  ACCESSIBLE_DATE_INVALID = 'The accessible at date provided was invalid.',
  EXPIRATION_BEFORE_ACCESSIBLE_DATE = 'An expiration date cannot be before accessible date.',
  X_GOOG_CONTENT_SHA256 = 'The header X-Goog-Content-SHA256 must be a hexadecimal string.',
}

/*
 * Default signing version for getSignedUrl is 'v2'.
 */
const DEFAULT_SIGNING_VERSION = 'v2';

const SEVEN_DAYS = 7 * 24 * 60 * 60;

/**
 * @const {string}
 * @deprecated - unused
 */
export const PATH_STYLED_HOST = 'https://storage.googleapis.com';

export class URLSigner {
  constructor(
    private auth: AuthClient | GoogleAuthLike,
    private bucket: BucketI,
    private file?: FileI,
    /**
     * A {@link Storage} object.
     *
     * @privateRemarks
     *
     * Technically this is a required field, however it would be a breaking change to
     * move it before optional properties. In the next major we should refactor the
     * constructor of this class to only accept a config object.
     */
    private storage: Storage = new Storage(),
  ) {}

  /**
   * Generates a signed URL using either V2 or V4 signing.
   *
   * Warning: For V2 Signed URLs, query parameters are not used to compute the
   * signature and can be added, removed, or altered after the URL has been
   * signed. The `'v4'` signing version is recommended instead, as query
   * parameters cannot be added, removed, or otherwise altered after a V4
   * signature is generated.
   */
  getSignedUrl(
    cfg: SignerGetSignedUrlConfig,
  ): Promise<SignerGetSignedUrlResponse> {
    const expiresInSeconds = this.parseExpires(cfg.expires);
    const method = cfg.method;
    const accessibleAtInSeconds = this.parseAccessibleAt(cfg.accessibleAt);

    if (expiresInSeconds < accessibleAtInSeconds) {
      throw new Error(
        SignerExceptionMessages.EXPIRATION_BEFORE_ACCESSIBLE_DATE,
      );
    }

    let customHost: string | undefined;
    // Default style is `path`.
    const isVirtualHostedStyle = cfg.virtualHostedStyle || false;

    if (cfg.cname) {
      customHost = cfg.cname;
    } else if (isVirtualHostedStyle) {
      customHost = `https://${this.bucket.name}.storage.${this.storage.universeDomain}`;
    }

    const secondsToMilliseconds = 1000;
    const config: GetSignedUrlConfigInternal = Object.assign({}, cfg, {
      method,
      expiration: expiresInSeconds,
      accessibleAt: new Date(secondsToMilliseconds * accessibleAtInSeconds),
      bucket: this.bucket.name,
      file: this.file ? encodeURI(this.file.name, false) : undefined,
    });

    if (customHost) {
      config.cname = customHost;
    }

    const version = cfg.version || DEFAULT_SIGNING_VERSION;

    let promise: Promise<SignedUrlQuery>;
    if (version === 'v2') {
      promise = this.getSignedUrlV2(config);
    } else if (version === 'v4') {
      promise = this.getSignedUrlV4(config);
    } else {
      throw new Error(
        `Invalid signed URL version: ${version}. Supported versions are 'v2' and 'v4'.`,
      );
    }

    return promise.then(query => {
      query = Object.assign(query, cfg.queryParams);

      const signedUrl = new url.URL(
        cfg.host?.toString() || config.cname || this.storage.apiEndpoint,
      );

      signedUrl.pathname = this.getResourcePath(
        !!config.cname,
        this.bucket.name,
        config.file,
      );
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      signedUrl.search = qsStringify(query as any);
      return signedUrl.href;
    });
  }

  /**
   * Computes a V2 signed URL query object.
   *
   * Warning: For V2 Signed URLs, query parameters are not used to compute the
   * signature and can be added, removed, or altered after the URL has been
   * signed. The `'v4'` signing method (`getSignedUrlV4`) should be preferred
   * when supplying additional query parameters, as query parameters cannot be
   * added, removed, or otherwise altered after a V4 signature is generated.
   */
  private getSignedUrlV2(
    config: GetSignedUrlConfigInternal,
  ): Promise<SignedUrlQuery> {
    const canonicalHeadersString = this.getCanonicalHeaders(
      config.extensionHeaders || {},
    );
    const resourcePath = this.getResourcePath(
      false,
      config.bucket,
      config.file,
    );

    const blobToSign = [
      config.method,
      config.contentMd5 || '',
      config.contentType || '',
      config.expiration,
      canonicalHeadersString + resourcePath,
    ].join('\n');

    const sign = async () => {
      const auth = this.auth;
      try {
        const signature = await signBlob(
          auth,
          this.storage.universeDomain,
          blobToSign,
          config.signingEndpoint?.toString(),
          {showCustomEndpointHint: this.storage.showCustomEndpointHint},
        );
        const credentials = await auth.getCredentials();

        return {
          GoogleAccessId: credentials.client_email!,
          Expires: config.expiration,
          Signature: signature,
        } as V2SignedUrlQuery;
      } catch (err) {
        const error = err as Error;
        const signingErr = new SigningError(error.message);
        signingErr.stack = error.stack;
        throw signingErr;
      }
    };
    return sign();
  }

  private getSignedUrlV4(
    config: GetSignedUrlConfigInternal,
  ): Promise<SignedUrlQuery> {
    config.accessibleAt = config.accessibleAt
      ? config.accessibleAt
      : new Date();
    const millisecondsToSeconds = 1.0 / 1000.0;
    const expiresPeriodInSeconds =
      config.expiration - config.accessibleAt.valueOf() * millisecondsToSeconds;

    // v4 limit expiration to be 7 days maximum
    if (expiresPeriodInSeconds > SEVEN_DAYS) {
      throw new Error(
        `Max allowed expiration is seven days (${SEVEN_DAYS} seconds).`,
      );
    }

    const extensionHeaders = Object.assign({}, config.extensionHeaders);
    const fqdn = new url.URL(
      config.host?.toString() || config.cname || this.storage.apiEndpoint,
    );
    extensionHeaders.host = fqdn.hostname;
    if (config.contentMd5) {
      extensionHeaders['content-md5'] = config.contentMd5;
    }
    if (config.contentType) {
      extensionHeaders['content-type'] = config.contentType;
    }

    let contentSha256: string;
    const sha256Header = extensionHeaders['x-goog-content-sha256'];
    if (sha256Header) {
      if (
        typeof sha256Header !== 'string' ||
        !/[A-Fa-f0-9]{40}/.test(sha256Header)
      ) {
        throw new Error(SignerExceptionMessages.X_GOOG_CONTENT_SHA256);
      }
      contentSha256 = sha256Header;
    }

    const signedHeaders = Object.keys(extensionHeaders)
      .map(header => header.toLowerCase())
      .sort()
      .join(';');

    const extensionHeadersString = this.getCanonicalHeaders(extensionHeaders);

    const datestamp = formatAsUTCISO(config.accessibleAt);
    const credentialScope = `${datestamp}/auto/storage/goog4_request`;

    const sign = async () => {
      const credentials = await this.auth.getCredentials();
      const credential = `${credentials.client_email}/${credentialScope}`;
      const dateISO = formatAsUTCISO(
        config.accessibleAt ? config.accessibleAt : new Date(),
        true,
      );
      const queryParams: Query = {
        'X-Goog-Algorithm': 'GOOG4-RSA-SHA256',
        'X-Goog-Credential': credential,
        'X-Goog-Date': dateISO,
        'X-Goog-Expires': expiresPeriodInSeconds.toString(10),
        'X-Goog-SignedHeaders': signedHeaders,
        ...(config.queryParams || {}),
      };

      const canonicalQueryParams = this.getCanonicalQueryParams(queryParams);

      const canonicalRequest = this.getCanonicalRequest(
        config.method,
        this.getResourcePath(!!config.cname, config.bucket, config.file),
        canonicalQueryParams,
        extensionHeadersString,
        signedHeaders,
        contentSha256,
      );

      const hash = crypto
        .createHash('sha256')
        .update(canonicalRequest)
        .digest('hex');

      const blobToSign = [
        'GOOG4-RSA-SHA256',
        dateISO,
        credentialScope,
        hash,
      ].join('\n');

      try {
        const signature = await signBlob(
          this.auth,
          this.storage.universeDomain,
          blobToSign,
          config.signingEndpoint?.toString(),
          {showCustomEndpointHint: this.storage.showCustomEndpointHint},
        );
        const signatureHex = Buffer.from(signature, 'base64').toString('hex');
        const signedQuery: Query = Object.assign({}, queryParams, {
          'X-Goog-Signature': signatureHex,
        });
        return signedQuery;
      } catch (err) {
        const error = err as Error;
        const signingErr = new SigningError(error.message);
        signingErr.stack = error.stack;
        throw signingErr;
      }
    };

    return sign();
  }

  /**
   * Create canonical headers for signing v4 url.
   *
   * The canonical headers for v4-signing a request demands header names are
   * first lowercased, followed by sorting the header names.
   * Then, construct the canonical headers part of the request:
   *  <lowercasedHeaderName> + ":" + Trim(<value>) + "\n"
   *  ..
   *  <lowercasedHeaderName> + ":" + Trim(<value>) + "\n"
   *
   * @param headers
   * @private
   */
  getCanonicalHeaders(headers: http.OutgoingHttpHeaders) {
    // Sort headers by their lowercased names
    const sortedHeaders = objectEntries(headers)
      // Convert header names to lowercase
      .map<[string, HeaderValue]>(([headerName, value]) => [
        headerName.toLowerCase(),
        value,
      ])
      .sort((a, b) => a[0].localeCompare(b[0]));

    return sortedHeaders
      .filter(([, value]) => value !== undefined)
      .map(([headerName, value]) => {
        // - Convert Array (multi-valued header) into string, delimited by
        //      ',' (no space).
        // - Trim leading and trailing spaces.
        // - Convert sequential (2+) spaces into a single space
        const canonicalValue = `${value}`.trim().replace(/\s{2,}/g, ' ');

        return `${headerName}:${canonicalValue}\n`;
      })
      .join('');
  }

  getCanonicalRequest(
    method: string,
    path: string,
    query: string,
    headers: string,
    signedHeaders: string,
    contentSha256?: string,
  ) {
    return [
      method,
      path,
      query,
      headers,
      signedHeaders,
      contentSha256 || 'UNSIGNED-PAYLOAD',
    ].join('\n');
  }

  getCanonicalQueryParams(query: Query) {
    return objectEntries(query)
      .map(([key, value]) => [encodeURI(key, true), encodeURI(value, true)])
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .map(([key, value]) => `${key}=${value}`)
      .join('&');
  }

  getResourcePath(cname: boolean, bucket: string, file?: string): string {
    if (cname) {
      return '/' + (file || '');
    } else if (file) {
      return `/${bucket}/${file}`;
    } else {
      return `/${bucket}`;
    }
  }

  parseExpires(
    expires: string | number | Date,
    current: Date = new Date(),
  ): number {
    const expiresInMSeconds = new Date(expires).valueOf();

    if (isNaN(expiresInMSeconds)) {
      throw new Error(ExceptionMessages.EXPIRATION_DATE_INVALID);
    }

    if (expiresInMSeconds < current.valueOf()) {
      throw new Error(ExceptionMessages.EXPIRATION_DATE_PAST);
    }

    return Math.floor(expiresInMSeconds / 1000); // The API expects seconds.
  }

  parseAccessibleAt(accessibleAt?: string | number | Date): number {
    const accessibleAtInMSeconds = new Date(
      accessibleAt || new Date(),
    ).valueOf();

    if (isNaN(accessibleAtInMSeconds)) {
      throw new Error(SignerExceptionMessages.ACCESSIBLE_DATE_INVALID);
    }

    return Math.floor(accessibleAtInMSeconds / 1000); // The API expects seconds.
  }
}

/**
 * Custom error type for errors related to getting signed errors and policies.
 *
 * @private
 */
export class SigningError extends Error {
  name = 'SigningError';
}
