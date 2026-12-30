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

import * as assert from 'assert';
import {describe, it, afterEach} from 'mocha';
import {Discovery} from '../src/discovery';
import * as nock from 'nock';
import {GlobalOptions, ServiceOptions} from '../src/api';
import {Schema} from '../src/schema';

nock.disableNetConnect();

const TEST_SCHEMA: Schema = {
  kind: 'discovery#restDescription',
  discoveryVersion: 'v1',
  id: 'example:v1',
  name: 'example',
  version: 'v1',
  rootUrl: 'https://example.googleapis.com/',
  servicePath: 'v1/',
  parameters: {},
  schemas: {},
  resources: {
    items: {
      methods: {
        get: {
          id: 'example.items.get',
          path: 'items/{id}',
          httpMethod: 'GET',
          parameters: {
            id: {type: 'string', location: 'path', required: true},
          },
          parameterOrder: ['id'],
        },
      },
    },
  },
} as unknown as Schema;

describe(__filename, () => {
  const savedUniverseEnv = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;

  afterEach(() => {
    nock.cleanAll();
    if (savedUniverseEnv === undefined) {
      delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    } else {
      process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = savedUniverseEnv;
    }
  });
  it('should discover an API', async () => {
    const discoUrl = 'http://test.local';
    const scope = nock(discoUrl)
      .get('/')
      .replyWithFile(200, './test/fixtures/compute-v1.json', {
        'Content-Type': 'application/json',
      });
    const disco = new Discovery({});
    const makeEndpoint = await disco.discoverAPI(discoUrl);
    const endpoint = makeEndpoint({}, {});
    assert.ok(endpoint.zones);
    scope.done();
  });
  it('should discover an API through second weird path', async () => {
    const discoUrl = 'http://test.local:80';
    const scope = nock(discoUrl)
      .get('/')
      .replyWithFile(200, './test/fixtures/compute-v1.json', {
        'Content-Type': 'application/json',
      });
    const disco = new Discovery({});
    const makeEndpoint = await disco.discoverAPI({url: discoUrl});
    const endpoint = makeEndpoint({}, {});
    assert.ok(endpoint.zones);
    scope.done();
  });
  it('should discover all APIs', async () => {
    const discoUrl = 'http://test.local';
    const scopes = [
      nock(discoUrl)
        .get('/')
        .reply(200, {
          items: [
            {
              name: 'compute',
              version: 'v1',
              discoveryRestUrl: `${discoUrl}/compute-v1`,
            },
          ],
        }),
      nock(discoUrl)
        .get('/compute-v1')
        .replyWithFile(200, './test/fixtures/compute-v1.json', {
          'Content-Type': 'application/json',
        }),
    ];
    const disco = new Discovery({});
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res: any = await disco.discoverAllAPIs(discoUrl);
    const compute = res['compute'];
    const endpoint = compute('v1');
    assert.ok(endpoint.zones);
    scopes.forEach(x => x.done());
  });

  it('should apply universeDomain, rootUrl, auth, headers, and retry options in discoverAPI without mutating input', async () => {
    const disco = new Discovery({});

    const universeScope = nock('https://example.custom.example', {
      reqheaders: {'x-custom-header': 'custom-value'},
    })
      .get('/$discovery/rest')
      .query({version: 'v1', key: 'api-key-1'})
      .reply(200, TEST_SCHEMA);

    const universeInput: ServiceOptions = {
      url: 'https://example.googleapis.com/$discovery/rest',
      version: 'v1',
      universeDomain: 'custom.example',
      auth: 'api-key-1',
      headers: {'x-custom-header': 'custom-value'},
      retry: false,
    };
    const creator1 = await disco.discoverAPI(universeInput);
    assert.ok(creator1({}, {}).items);
    assert.strictEqual(
      universeInput.url,
      'https://example.googleapis.com/$discovery/rest',
    );
    universeScope.done();

    const rootUrlScope = nock('https://custom-root.example')
      .get('/$discovery/rest')
      .query({version: 'v1', key: 'api-key-2'})
      .reply(200, TEST_SCHEMA);

    const rootUrlInput: ServiceOptions = {
      url: 'https://example.googleapis.com/$discovery/rest',
      version: 'v1',
      rootUrl: 'https://custom-root.example/',
      auth: 'api-key-2',
      retry: false,
    };
    const creator2 = await disco.discoverAPI(rootUrlInput);
    assert.ok(creator2({}, {}).items);
    assert.strictEqual(
      rootUrlInput.url,
      'https://example.googleapis.com/$discovery/rest',
    );
    rootUrlScope.done();
  });

  it('should preserve direct key query parameter and nested params in discoverAPI', async () => {
    const disco = new Discovery({});
    const scope = nock('https://example.custom.example')
      .get('/$discovery/rest')
      .query({version: 'v1', labels: 'beta', key: 'direct-api-key'})
      .reply(200, TEST_SCHEMA);

    const creator = await disco.discoverAPI({
      url: 'https://example.googleapis.com/$discovery/rest',
      version: 'v1',
      params: {labels: 'beta'},
      key: 'direct-api-key',
      universeDomain: 'custom.example',
      retry: false,
    });
    assert.ok(creator({}, {}).items);
    scope.done();
  });

  it('should treat key as a request option when cert is also provided', async () => {
    const disco = new Discovery({});
    let capturedOpts: GlobalOptions | undefined;
    const customAuth = {
      getUniverseDomain: async () => 'custom.example',
      request: async (opts: GlobalOptions) => {
        capturedOpts = opts;
        return {
          data: TEST_SCHEMA,
          headers: new Headers(),
          status: 200,
          statusText: 'OK',
          config: opts,
        };
      },
    };

    const creator = await disco.discoverAPI({
      url: 'https://example.googleapis.com/$discovery/rest',
      version: 'v1',
      cert: 'test-cert-pem',
      key: 'test-key-pem',
      universeDomain: 'custom.example',
      auth: customAuth as unknown as GlobalOptions['auth'],
      retry: false,
    });
    assert.ok(creator({}, {}).items);
    assert.strictEqual(
      capturedOpts?.url,
      'https://example.custom.example/$discovery/rest',
    );
    assert.strictEqual(capturedOpts?.cert, 'test-cert-pem');
    assert.strictEqual(capturedOpts?.key, 'test-key-pem');
    assert.deepStrictEqual(capturedOpts?.params, {version: 'v1'});
  });

  it('should propagate google context in makeEndpoint for universeDomain, rootUrl, and auth', async () => {
    const disco = new Discovery({});
    const discoveryScope = nock('http://test.local')
      .get('/schema')
      .reply(200, TEST_SCHEMA);
    const makeEndpoint = await disco.discoverAPI('http://test.local/schema');
    discoveryScope.done();

    const universeScope = nock('https://example.custom.example')
      .get('/v1/items/42')
      .query({key: 'ep-api-key'})
      .reply(200, {ok: true});
    const googleUniverse = {_options: {universeDomain: 'custom.example'}};
    const epUniverse = makeEndpoint(
      {auth: 'ep-api-key', retry: false},
      googleUniverse,
    );
    assert.strictEqual(epUniverse.google, googleUniverse);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (epUniverse as any).items.get({id: '42'});
    universeScope.done();

    const rootUrlScope = nock('https://custom-root.example')
      .get('/v1/items/99')
      .query({key: 'ep-api-key'})
      .reply(200, {ok: true});
    const googleRootUrl = {_options: {rootUrl: 'https://custom-root.example/'}};
    const epRootUrl = makeEndpoint(
      {auth: 'ep-api-key', retry: false},
      googleRootUrl,
    );
    assert.strictEqual(epRootUrl.google, googleRootUrl);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (epRootUrl as any).items.get({id: '99'});
    rootUrlScope.done();

    let globalAuthUrl: string | undefined;
    const googleWithAuth = {
      _options: {
        universeDomain: 'custom.example',
        auth: {
          getUniverseDomain: async () => 'custom.example',
          request: async (opts: GlobalOptions) => {
            globalAuthUrl = String(opts.url);
            return {
              data: {ok: true},
              headers: new Headers(),
              status: 200,
              statusText: 'OK',
              config: opts,
            };
          },
        },
      },
    };
    const epGlobalAuth = makeEndpoint({retry: false}, googleWithAuth);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (epGlobalAuth as any).items.get({id: '7'});
    assert.strictEqual(
      globalAuthUrl,
      'https://example.custom.example/v1/items/7',
    );
  });

  it('should respect bound google context and preserve caller options in discoverAllAPIs', async () => {
    const discoUrl = 'http://test.local/apis';
    const scopes = [
      nock('http://test.local')
        .get('/apis')
        .reply(200, {
          items: [
            {
              name: 'example',
              version: 'v1',
              discoveryRestUrl: 'http://test.local/example-v1',
            },
          ],
        }),
      nock('http://test.local').get('/example-v1').reply(200, TEST_SCHEMA),
      nock('https://example.custom.example')
        .get('/v1/items/123')
        .query({key: 'bound-api-key'})
        .reply(200, {ok: true}),
    ];

    const disco = new Discovery({});
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const allApis: any = await disco.discoverAllAPIs(discoUrl);
    const googleInstance = {
      _options: {universeDomain: 'custom.example'},
    };
    const boundFactory = allApis['example'].bind(googleInstance);
    const callerOpts: ServiceOptions = {
      version: 'v1',
      auth: 'bound-api-key',
      retry: false,
    };
    const ep = boundFactory(callerOpts);
    assert.strictEqual(ep.google, googleInstance);
    assert.strictEqual(callerOpts.version, 'v1');
    await ep.items.get({id: '123'});
    scopes.forEach(s => s.done());
  });

  it('should apply GOOGLE_CLOUD_UNIVERSE_DOMAIN for string URLs in discoverAPI and discoverAllAPIs', async () => {
    process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'custom.example';
    const scopes = [
      nock('https://www.custom.example')
        .get('/discovery/v1/apis')
        .reply(200, {
          items: [
            {
              name: 'example',
              version: 'v1',
              discoveryRestUrl:
                'https://example.googleapis.com/$discovery/rest?version=v1',
            },
          ],
        }),
      nock('https://example.custom.example')
        .get('/$discovery/rest')
        .query({version: 'v1'})
        .reply(200, TEST_SCHEMA),
    ];

    const disco = new Discovery({});
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const allApis: any = await disco.discoverAllAPIs(
      'https://www.googleapis.com/discovery/v1/apis',
    );
    assert.ok(allApis['example']('v1').items);
    scopes.forEach(s => s.done());
  });
});
