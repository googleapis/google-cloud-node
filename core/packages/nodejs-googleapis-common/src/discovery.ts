// Copyright 2020 Google LLC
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

import * as fs from 'fs';
import {Gaxios} from 'gaxios';
import * as util from 'util';

import {GlobalOptions, ServiceOptions, APIRequestParams} from './api';
import {createAPIRequest} from './apirequest';
import {Endpoint} from './endpoint';
import {Schema, Schemas} from './schema';

export type EndpointCreator = (options: GlobalOptions, google: {}) => Endpoint;

const readFile = util.promisify(fs.readFile);

const DISCOVERY_REQUEST_OPTION_KEYS = new Set<string>([
  // GlobalOptions
  'auth',
  'universeDomain',
  'universe_domain',
  // MethodOptions
  'apiVersion',
  'rootUrl',
  'http2',
  'userAgentDirectives',
  // GaxiosOptions / RequestInit
  'adapter',
  'agent',
  'baseURL',
  'body',
  'cache',
  'cert',
  'credentials',
  'data',
  'errorRedactor',
  'fetchImplementation',
  'follow',
  'headers',
  'integrity',
  'keepalive',
  'maxContentLength',
  'maxRedirects',
  'method',
  'mode',
  'multipart',
  'noProxy',
  'onUploadProgress',
  'params',
  'paramsSerializer',
  'proxy',
  'redirect',
  'referrer',
  'referrerPolicy',
  'responseType',
  'retry',
  'retryConfig',
  'signal',
  'size',
  'timeout',
  'url',
  'validateStatus',
]);

function applyEnvUniverseDomain(discoveryUrl: string): string {
  const universeDomainEnvVar =
    typeof process === 'object' && typeof process.env === 'object'
      ? process.env['GOOGLE_CLOUD_UNIVERSE_DOMAIN']
      : undefined;
  if (!universeDomainEnvVar || universeDomainEnvVar === 'googleapis.com') {
    return discoveryUrl;
  }
  try {
    const parsed = new URL(discoveryUrl);
    if (
      parsed.hostname === 'googleapis.com' ||
      parsed.hostname.endsWith('.googleapis.com')
    ) {
      parsed.hostname = parsed.hostname.replace(
        /googleapis\.com$/,
        () => universeDomainEnvVar,
      );
      return parsed.toString();
    }
  } catch {
    // Leave non-URL inputs unchanged.
  }
  return discoveryUrl;
}

export interface DiscoveryOptions {
  includePrivate?: boolean;
  debug?: boolean;
}

export class Discovery {
  private transporter = new Gaxios();
  private options: DiscoveryOptions;

  /**
   * Discovery for discovering API endpoints
   *
   * @param options Options for discovery
   */
  constructor(options: DiscoveryOptions) {
    this.options = options || {};
  }

  /**
   * Generate and Endpoint from an endpoint schema object.
   *
   * @param schema The schema from which to generate the Endpoint.
   * @return A function that creates an endpoint.
   */
  private makeEndpoint(schema: Schema): EndpointCreator {
    return (options: GlobalOptions, google?: {}) => {
      const ep = new Endpoint(options);
      ep.google = google;
      ep.applySchema(ep, schema, schema, ep);
      return ep;
    };
  }

  /**
   * Log output of generator. Works just like console.log
   */
  private log(...args: string[]) {
    if (this.options && this.options.debug) {
      console.log(...args);
    }
  }

  /**
   * Generate all APIs and return as in-memory object.
   * @param discoveryUrl
   */
  async discoverAllAPIs(discoveryUrl: string): Promise<{}> {
    const headers = new Headers(
      this.options.includePrivate ? {} : {'X-User-Ip': '0.0.0.0'},
    );
    const res = await this.transporter.request<Schemas>({
      url: applyEnvUniverseDomain(discoveryUrl),
      headers,
    });
    const items = res.data.items;
    const apis = await Promise.all(
      items.map(async api => {
        const endpointCreator = await this.discoverAPI(api.discoveryRestUrl);
        return {api, endpointCreator};
      }),
    );

    const versionIndex: {
      [index: string]: {[index: string]: EndpointCreator};
    } = {};
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const apisIndex: {[index: string]: any} = {};
    for (const set of apis) {
      if (!apisIndex[set.api.name]) {
        versionIndex[set.api.name] = {};
        apisIndex[set.api.name] = function (
          this: unknown,
          options: ServiceOptions | string,
        ) {
          const type = typeof options;
          let version: string;
          let endpointOptions: GlobalOptions;
          if (type === 'string') {
            version = options as string;
            endpointOptions = {};
          } else if (type === 'object' && options !== null) {
            const {version: optVersion, ...rest} = options as ServiceOptions;
            version = optVersion!;
            endpointOptions = rest;
          } else {
            throw new Error('Argument error: Accepts only string or object');
          }
          try {
            const creator =
              (version && versionIndex[set.api.name][version]) ||
              set.endpointCreator;
            const ep = creator(endpointOptions, this as {});
            return Object.freeze(ep); // create new & freeze
          } catch (e) {
            throw new Error(
              util.format(
                'Unable to load endpoint %s("%s"): %s',
                set.api.name,
                version,
                (e as Error).message,
              ),
            );
          }
        };
      }
      versionIndex[set.api.name][set.api.version] = set.endpointCreator;
    }
    return apisIndex;
  }

  /**
   * Generate API file given discovery URL
   *
   * @param apiDiscoveryUrl URL or filename of discovery doc for API
   * @returns A promise that resolves with a function that creates the endpoint
   */
  async discoverAPI(
    apiDiscoveryUrl: string | ServiceOptions | {url?: string},
  ): Promise<EndpointCreator> {
    if (typeof apiDiscoveryUrl === 'string') {
      let isUrl = false;
      try {
        const parsed = new URL(apiDiscoveryUrl);
        isUrl = parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch (e) {
        // Not a valid URL
      }

      if (apiDiscoveryUrl && !isUrl) {
        this.log('Reading from file ' + apiDiscoveryUrl);
        const file = await readFile(apiDiscoveryUrl, {encoding: 'utf8'});
        return this.makeEndpoint(JSON.parse(file));
      } else {
        const requestUrl = applyEnvUniverseDomain(apiDiscoveryUrl);
        this.log('Requesting ' + requestUrl);
        const res = await this.transporter.request<Schema>({
          url: requestUrl,
        });
        return this.makeEndpoint(res.data);
      }
    } else {
      const input = apiDiscoveryUrl as Record<string, unknown>;
      this.log('Requesting ' + input.url);
      const requestOptions: GlobalOptions = {method: 'GET'};
      const queryParams: Record<string, unknown> = {};
      const hasMtlsCert = input.cert !== undefined;
      for (const [key, value] of Object.entries(input)) {
        if (
          DISCOVERY_REQUEST_OPTION_KEYS.has(key) ||
          (key === 'key' && hasMtlsCert)
        ) {
          if (key === 'method' && value === undefined) {
            continue;
          }
          (requestOptions as Record<string, unknown>)[key] = value;
        } else {
          queryParams[key] = value;
        }
      }
      const parameters: APIRequestParams = {
        options: requestOptions,
        requiredParams: [],
        pathParams: [],
        params: queryParams,
        context: {google: {_options: {}}, _options: {}},
      };
      const res = await createAPIRequest(parameters);
      return this.makeEndpoint(res.data as Schema);
    }
  }
}
