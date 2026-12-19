// Copyright 2018 Google LLC
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//    http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import {GaxiosError, RetryConfig} from './common.js';

export async function getRetryConfig(err: GaxiosError) {
  let config = getConfig(err);
  if (!err || !err.config || (!config && !err.config.retry)) {
    return {shouldRetry: false};
  }
  config = config || {};
  config.currentRetryAttempt = config.currentRetryAttempt || 0;
  config.retry =
    config.retry === undefined || config.retry === null ? 3 : config.retry;
  config.httpMethodsToRetry = config.httpMethodsToRetry || [
    'GET',
    'HEAD',
    'PUT',
    'OPTIONS',
    'DELETE',
  ];
  config.noResponseRetries =
    config.noResponseRetries === undefined || config.noResponseRetries === null
      ? 2
      : config.noResponseRetries;
  config.retryDelayMultiplier = config.retryDelayMultiplier
    ? config.retryDelayMultiplier
    : 2;
  config.timeOfFirstRequest = config.timeOfFirstRequest
    ? config.timeOfFirstRequest
    : Date.now();
  config.totalTimeout = config.totalTimeout
    ? config.totalTimeout
    : Number.MAX_SAFE_INTEGER;
  config.maxRetryDelay = config.maxRetryDelay
    ? config.maxRetryDelay
    : Number.MAX_SAFE_INTEGER;

  // If this wasn't in the list of status codes where we want
  // to automatically retry, return.
  const retryRanges = [
    // https://en.wikipedia.org/wiki/List_of_HTTP_status_codes
    // 1xx - Retry (Informational, request still processing)
    // 2xx - Do not retry (Success)
    // 3xx - Do not retry (Redirect)
    // 4xx - Do not retry (Client errors)
    // 408 - Retry ("Request Timeout")
    // 429 - Retry ("Too Many Requests")
    // 5xx - Retry (Server errors)
    [100, 199],
    [408, 408],
    [429, 429],
    [500, 599],
  ];
  config.statusCodesToRetry = config.statusCodesToRetry || retryRanges;

  // Put the config back into the err
  err.config.retryConfig = config;

  // Determine if we should retry the request
  const shouldRetryFn = config.shouldRetry || shouldRetryRequest;
  if (!(await shouldRetryFn(err))) {
    return {shouldRetry: false, config: err.config};
  }

  const delay = getNextRetryDelay(config);

  // We're going to retry!  Increment the counter.
  err.config.retryConfig!.currentRetryAttempt! += 1;

  // Create a promise that invokes the retry after the backOffDelay
  const backoff = config.retryBackoff
    ? config.retryBackoff(err, delay)
    : new Promise(resolve => {
        setTimeout(resolve, delay);
      });

  // Notify the user if they added an `onRetryAttempt` handler
  if (config.onRetryAttempt) {
    await config.onRetryAttempt(err);
  }

  // Return the promise in which recalls Gaxios to retry the request
  await backoff;
  return {shouldRetry: true, config: err.config};
}

/**
 * Determine based on config if we should retry the request.
 * @param err The GaxiosError passed to the interceptor.
 */
function shouldRetryRequest(err: GaxiosError) {
  const config = getConfig(err);

  // Classify the error as a timeout if `err.code` is already `'TimeoutError'`
  // (e.g., extracted from a `DOMException` cause or normalized in `_request`)
  // or if the request's `AbortSignal` aborted with a `'TimeoutError'` reason
  // from `AbortSignal.timeout()` (which can happen when `node-fetch` or a
  // custom/shimmed fetch adapter in Node.js or Bun rejects with a generic
  // `AbortError` instead of propagating `signal.reason`).
  const isTimeoutError =
    err.code === 'TimeoutError' ||
    err.config?.signal?.reason?.name === 'TimeoutError';

  // User-initiated aborts (`signal.aborted` or `AbortError`) should not be
  // retried, except when the abort was triggered by a request timeout.
  if (
    (err.config?.signal?.aborted && !isTimeoutError) ||
    (err.code === 'AbortError' && !isTimeoutError)
  ) {
    return false;
  }

  // If there's no config, or retries are disabled, return.
  if (!config || config.retry === 0) {
    return false;
  }

  // Check if this error has no response (ETIMEDOUT, ENOTFOUND, etc)
  if (
    !err.response &&
    (config.currentRetryAttempt || 0) >= config.noResponseRetries!
  ) {
    return false;
  }

  // Only retry with configured HttpMethods.
  if (
    !config.httpMethodsToRetry ||
    !config.httpMethodsToRetry.includes(
      err.config.method?.toUpperCase() || 'GET',
    )
  ) {
    return false;
  }

  // If this wasn't in the list of status codes where we want
  // to automatically retry, return.
  if (err.response && typeof err.response.status === 'number') {
    let isInRange = false;
    for (const [min, max] of config.statusCodesToRetry!) {
      const status = err.response.status;
      if (status >= min && status <= max) {
        isInRange = true;
        break;
      }
    }
    if (!isInRange) {
      return false;
    }
  }

  // If we are out of retry attempts, return
  config.currentRetryAttempt = config.currentRetryAttempt || 0;
  if (config.currentRetryAttempt >= config.retry!) {
    return false;
  }

  // If the total timeout has elapsed, return
  if (Date.now() - config.timeOfFirstRequest! >= config.totalTimeout!) {
    return false;
  }

  return true;
}

/**
 * Acquire the raxConfig object from an GaxiosError if available.
 * @param err The Gaxios error with a config object.
 */
function getConfig(err: GaxiosError) {
  if (err && err.config && err.config.retryConfig) {
    return err.config.retryConfig;
  }
  return;
}

/**
 * Gets the delay to wait before the next retry.
 *
 * @param {RetryConfig} config The current set of retry options
 * @returns {number} the amount of ms to wait before the next retry attempt.
 */
function getNextRetryDelay(config: RetryConfig) {
  // Calculate time to wait with exponential backoff.
  // If this is the first retry, look for a configured retryDelay.
  const retryDelay = config.currentRetryAttempt
    ? 0
    : (config.retryDelay ?? 100);
  // Formula: retryDelay + ((retryDelayMultiplier^currentRetryAttempt - 1 / 2) * 1000)
  const calculatedDelay =
    retryDelay +
    ((Math.pow(config.retryDelayMultiplier!, config.currentRetryAttempt!) - 1) /
      2) *
      1000;
  const maxAllowableDelay =
    config.totalTimeout! - (Date.now() - config.timeOfFirstRequest!);

  return Math.min(calculatedDelay, maxAllowableDelay, config.maxRetryDelay!);
}
