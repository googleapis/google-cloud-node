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
import {afterEach, describe, it} from 'mocha';
import * as sinon from 'sinon';
import {AuthPlus} from '../src/authplus';

describe(__filename, () => {
  afterEach(() => {
    sinon.restore();
  });

  it('should expose auth classes', () => {
    const auth = new AuthPlus();
    assert.ok(auth.JWT);
    assert.ok(auth.Compute);
    assert.ok(auth.OAuth2);
    assert.ok(auth.GoogleAuth);
    assert.ok(auth.AwsClient);
    assert.ok(auth.IdentityPoolClient);
    assert.ok(auth.ExternalAccountClient);
  });

  it('should get a new client', async () => {
    const auth = new AuthPlus();
    const getClientStub = sinon
      .stub(auth.GoogleAuth.prototype, 'getClient')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .resolves({} as any);
    const client = await auth.getClient();
    assert.deepStrictEqual(client, {});
    assert.strictEqual(getClientStub.calledOnce, true);
  });

  it('should preserve constructor options when getClient is called without arguments', async () => {
    const auth = new AuthPlus({
      credentials: {
        type: 'service_account',
        client_email: 'test@example.iam.gserviceaccount.com',
        private_key: 'fake-private-key',
        universe_domain: 'example.com',
      },
      projectId: 'ctor-project',
      scopes: ['https://www.googleapis.com/auth/cloud-platform'],
    });

    const client = await auth.getClient();
    assert.ok(client instanceof auth.JWT);
    assert.strictEqual(client.email, 'test@example.iam.gserviceaccount.com');
    assert.strictEqual(client.universeDomain, 'example.com');
    assert.deepStrictEqual(client.scopes, [
      'https://www.googleapis.com/auth/cloud-platform',
    ]);
    assert.strictEqual(await auth.getUniverseDomain(), 'example.com');
    assert.strictEqual(await auth.getProjectId(), 'ctor-project');
  });

  it('should keep memoized auth across zero-arg getClient, getUniverseDomain, and getProjectId until replaced', async () => {
    const auth = new AuthPlus({
      credentials: {
        type: 'service_account',
        client_email: 'ctor@example.iam.gserviceaccount.com',
        private_key: 'fake-private-key',
        universe_domain: 'ctor.example.com',
      },
      projectId: 'ctor-project',
    });

    const overrideClient = await auth.getClient({
      credentials: {
        type: 'service_account',
        client_email: 'override@example.iam.gserviceaccount.com',
        private_key: 'fake-private-key',
        universe_domain: 'override.example.com',
      },
      projectId: 'override-project',
    });

    assert.ok(overrideClient instanceof auth.JWT);
    assert.strictEqual(
      overrideClient.email,
      'override@example.iam.gserviceaccount.com',
    );
    assert.strictEqual(overrideClient.universeDomain, 'override.example.com');
    assert.strictEqual(await auth.getUniverseDomain(), 'override.example.com');
    assert.strictEqual(await auth.getProjectId(), 'override-project');

    // Subsequent zero-arg getClient() (including internal GoogleAuth methods
    // like getRequestHeaders/request) must remain on the memoized auth.
    const sameClient = await auth.getClient();
    assert.strictEqual(sameClient, overrideClient);
    assert.strictEqual(await auth.getUniverseDomain(), 'override.example.com');
    assert.strictEqual(await auth.getProjectId(), 'override-project');

    // Passing new explicit options replaces the memoized auth cleanly.
    const nextClient = await auth.getClient({
      credentials: {
        type: 'service_account',
        client_email: 'next@example.iam.gserviceaccount.com',
        private_key: 'fake-private-key',
        universe_domain: 'next.example.com',
      },
      projectId: 'next-project',
    });
    assert.ok(nextClient instanceof auth.JWT);
    assert.strictEqual(
      nextClient.email,
      'next@example.iam.gserviceaccount.com',
    );
    assert.strictEqual(await auth.getUniverseDomain(), 'next.example.com');
    assert.strictEqual(await auth.getProjectId(), 'next-project');
  });
});
