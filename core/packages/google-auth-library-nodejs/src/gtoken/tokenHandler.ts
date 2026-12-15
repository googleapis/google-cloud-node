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

import {getToken, TokenData} from './getToken';
import {TokenOptions} from './tokenOptions';
import {getCredentials, Credentials} from './getCredentials';
import {DEFAULT_UNIVERSE} from '../auth/authclient';
/**
 * Manages the fetching and caching of access tokens.
 */
class TokenHandler {
  /** The cached access token. */
  public token: TokenData | undefined;
  /** The expiration time of the cached access token. */
  public tokenExpiresAt: number | undefined;
  /** A promise for an in-flight token request. */
  private inFlightRequest: Promise<TokenData> | undefined;
  private tokenOptions: TokenOptions;

  /**
   * Creates an instance of TokenHandler.
   * @param tokenOptions The options for fetching tokens.
   * @param transporter The transporter to use for making requests.
   */
  constructor(tokenOptions: TokenOptions) {
    this.tokenOptions = tokenOptions;
  }

  /**
   * Processes the credentials, loading them from a key file if necessary.
   * This method is called before any token request.
   */
  private async processCredentials() {
    if (!this.tokenOptions.key && !this.tokenOptions.keyFile) {
      throw new Error('No key or keyFile set.');
    }
    if (!this.tokenOptions.key && this.tokenOptions.keyFile) {
      const credentials: Credentials = await getCredentials(
        this.tokenOptions.keyFile,
      );
      this.tokenOptions.key = credentials.privateKey;
      this.tokenOptions.email = credentials.clientEmail;
      this.tokenOptions.iss = this.tokenOptions.iss || credentials.clientEmail;
      if (!this.tokenOptions.universeDomain && credentials.universeDomain) {
        this.tokenOptions.universeDomain = credentials.universeDomain;
      }
    }
    if (
      this.tokenOptions.universeDomain &&
      this.tokenOptions.universeDomain !== DEFAULT_UNIVERSE
    ) {
      throw new RangeError(
        `GoogleToken is not supported in universes other than ${DEFAULT_UNIVERSE}.`,
      );
    }
  }

  /**
   * Checks if the cached token is expired or close to expiring.
   * @returns True if the token is expiring, false otherwise.
   */
  isTokenExpiring(): boolean {
    if (!this.token || !this.tokenExpiresAt) {
      return true;
    }
    const now = new Date().getTime();
    const eagerRefreshThresholdMillis =
      this.tokenOptions.eagerRefreshThresholdMillis ?? 0;
    return this.tokenExpiresAt <= now + eagerRefreshThresholdMillis;
  }

  /**
   * Returns whether the token has completely expired.
   *
   * @returns true if the token has expired, false otherwise.
   */
  hasExpired() {
    if (this.token && this.tokenExpiresAt) {
      const now = new Date().getTime();
      return now >= this.tokenExpiresAt;
    }
    return true;
  }

  /**
   * Fetches an access token, using a cached one if available and not expired.
   * @param forceRefresh If true, forces a new token to be fetched.
   * @returns A promise that resolves with the token data.
   */
  async getToken(forceRefresh: boolean): Promise<TokenData> {
    // Ensure credentials are processed before proceeding.
    await this.processCredentials();
    // If there's an in-flight request, return it.
    if (this.inFlightRequest && !forceRefresh) {
      return this.inFlightRequest;
    }
    // If we have a valid, non-expiring token, return it.
    if (this.token && !this.isTokenExpiring() && !forceRefresh) {
      return this.token;
    }
    // Otherwise, fetch a new token.
    try {
      this.inFlightRequest = getToken(this.tokenOptions);
      const token = await this.inFlightRequest;
      // Cache the new token and its expiration time.
      this.token = token;
      this.tokenExpiresAt =
        new Date().getTime() + (token.expires_in ?? 0) * 1000;
      return token;
    } finally {
      // Clear the in-flight request promise once it's settled.
      this.inFlightRequest = undefined;
    }
  }
}

export {TokenHandler};
