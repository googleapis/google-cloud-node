/*!
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import * as assert from 'assert';
import {describe, it} from 'mocha';
import {Instance, InstanceConfig, Spanner} from '../src';

describe('cache keys with deferred projectId resolution', () => {
  function createSpannerWithDeferredProjectId(): Spanner {
    const spanner = new Spanner({disableBuiltInMetrics: true});
    spanner.auth.getProjectId = ((
      callback: (err: Error | null, projectId?: string) => void,
    ) => {
      process.nextTick(() => callback(null, 'resolved-project'));
    }) as typeof spanner.auth.getProjectId;

    const fakeOp = {
      name: 'operations/fake-op',
      on(event: string, listener: Function) {
        if (event === 'complete') {
          process.nextTick(() => listener({}));
        }
        return this;
      },
    };
    spanner.clients_.set('SpannerClient', {
      createSession(_reqOpts: unknown, _gaxOpts: unknown, cb: Function) {
        process.nextTick(() =>
          cb(null, {
            name: 'projects/resolved-project/instances/shared/databases/shared-db/sessions/s1',
          }),
        );
      },
    });
    spanner.clients_.set('InstanceAdminClient', {
      createInstance(_reqOpts: unknown, _gaxOpts: unknown, cb: Function) {
        process.nextTick(() => cb(null, fakeOp));
      },
      createInstanceConfig(_reqOpts: unknown, _gaxOpts: unknown, cb: Function) {
        process.nextTick(() => cb(null, fakeOp));
      },
      listInstances(_reqOpts: unknown, _gaxOpts: unknown, cb: Function) {
        process.nextTick(() => cb(null, []));
      },
      deleteInstance(_reqOpts: unknown, _gaxOpts: unknown, cb: Function) {
        process.nextTick(() => cb(null, {}));
      },
      deleteInstanceConfig(_reqOpts: unknown, _gaxOpts: unknown, cb: Function) {
        process.nextTick(() => cb(null, {}));
      },
    });
    spanner.clients_.set('DatabaseAdminClient', {
      createDatabase(_reqOpts: unknown, _gaxOpts: unknown, cb: Function) {
        process.nextTick(() => cb(null, fakeOp));
      },
      getDatabase(_reqOpts: unknown, _gaxOpts: unknown, cb: Function) {
        const notFoundError = Object.assign(new Error('Database not found'), {
          code: 5,
        });
        process.nextTick(() => cb(notFoundError));
      },
    });
    return spanner;
  }

  it('should resolve and reuse cache key in Spanner.createInstance', async () => {
    const spanner = createSpannerWithDeferredProjectId();

    const [createdInstance] = await spanner.createInstance('my-inst', {
      config: 'regional-us-central1',
    });

    assert.strictEqual(
      createdInstance.formattedName_,
      'projects/resolved-project/instances/my-inst',
    );
    assert.strictEqual(createdInstance, spanner.instance('my-inst'));
    assert.strictEqual(spanner.instances_.size, 1);
  });

  it('should resolve and reuse cache key in Spanner.createInstanceConfig', async () => {
    const spanner = createSpannerWithDeferredProjectId();

    const [createdConfig] = await spanner.createInstanceConfig('custom-cfg', {
      baseConfig: 'nam3',
    });

    assert.strictEqual(
      createdConfig.formattedName_,
      'projects/resolved-project/instanceConfigs/custom-cfg',
    );
    assert.strictEqual(createdConfig, spanner.instanceConfig('custom-cfg'));
    assert.strictEqual(spanner.instanceConfigs_.size, 1);
  });

  it('should not leave an unresolved entry in Instance.create', async () => {
    const spanner = createSpannerWithDeferredProjectId();
    const instance = spanner.instance('my-inst');

    const [createdInstance] = await instance.create({
      config: 'regional-us-central1',
    });

    assert.strictEqual(createdInstance, instance);
    assert.strictEqual(
      instance.formattedName_,
      'projects/resolved-project/instances/my-inst',
    );
    assert.deepStrictEqual(Array.from(spanner.instances_.keys()), [
      'projects/resolved-project/instances/my-inst',
    ]);
  });

  it('should not leave an unresolved entry in InstanceConfig.create', async () => {
    const spanner = createSpannerWithDeferredProjectId();
    const instanceConfig = spanner.instanceConfig('custom-cfg');

    const [createdConfig] = await instanceConfig.create({
      baseConfig: 'nam3',
    });

    assert.strictEqual(createdConfig, instanceConfig);
    assert.strictEqual(
      instanceConfig.formattedName_,
      'projects/resolved-project/instanceConfigs/custom-cfg',
    );
    assert.deepStrictEqual(Array.from(spanner.instanceConfigs_.keys()), [
      'projects/resolved-project/instanceConfigs/custom-cfg',
    ]);
  });

  it('should not leave an unresolved entry in Database.create', async () => {
    const spanner = createSpannerWithDeferredProjectId();
    const instance = spanner.instance('my-inst');
    const database = instance.database('my-db');

    try {
      const [createdDatabase] = await database.create();

      assert.strictEqual(createdDatabase, database);
      assert.strictEqual(
        database.formattedName_,
        'projects/resolved-project/instances/my-inst/databases/my-db',
      );
      assert.strictEqual(instance.databases_.size, 1);
      assert.strictEqual(
        instance.databases_.has(
          'projects/{{projectId}}/instances/my-inst/databases/my-db',
        ),
        false,
      );
    } finally {
      for (const cachedDatabase of Array.from(instance.databases_.values())) {
        await cachedDatabase.close();
      }
    }
  });

  it('should not create a duplicate Database in Database.create when poolOptions are set', async () => {
    const spanner = createSpannerWithDeferredProjectId();
    const instance = spanner.instance('my-inst');
    const database = instance.database('my-db', {min: 5});

    try {
      const [createdDatabase] = await database.create();

      assert.strictEqual(createdDatabase, database);
      assert.strictEqual(
        database.formattedName_,
        'projects/resolved-project/instances/my-inst/databases/my-db',
      );
      assert.strictEqual(instance.databases_.size, 1);
    } finally {
      for (const cachedDatabase of Array.from(instance.databases_.values())) {
        await cachedDatabase.close();
      }
    }
  });

  it('should not create a duplicate Database in Database.get with autoCreate', async () => {
    const spanner = createSpannerWithDeferredProjectId();
    const instance = spanner.instance('my-inst');
    const database = instance.database('my-db', {min: 5});

    try {
      const [fetchedDatabase] = await database.get({autoCreate: true});

      assert.strictEqual(fetchedDatabase, database);
      assert.strictEqual(
        database.formattedName_,
        'projects/resolved-project/instances/my-inst/databases/my-db',
      );
      assert.strictEqual(instance.databases_.size, 1);
    } finally {
      for (const cachedDatabase of Array.from(instance.databases_.values())) {
        await cachedDatabase.close();
      }
    }
  });

  it('should keep explicit full-path entries when short and full paths both exist before projectId resolves', async () => {
    const spanner = createSpannerWithDeferredProjectId();
    spanner.instance('shared');
    const fullInstance = spanner.instance(
      'projects/resolved-project/instances/shared',
    );
    spanner.instanceConfig('shared-cfg');
    const fullConfig = spanner.instanceConfig(
      'projects/resolved-project/instanceConfigs/shared-cfg',
    );

    const databaseInstance = spanner.instance('db-inst');
    const shortDatabase = databaseInstance.database('shared-db');
    const fullDatabase = databaseInstance.database(
      'projects/resolved-project/instances/db-inst/databases/shared-db',
    );

    try {
      await spanner.getInstances();

      assert.strictEqual(
        spanner.instances_.get('projects/resolved-project/instances/shared'),
        fullInstance,
      );
      assert.strictEqual(
        spanner.instances_.has('projects/{{projectId}}/instances/shared'),
        false,
      );
      assert.strictEqual(
        spanner.instanceConfigs_.get(
          'projects/resolved-project/instanceConfigs/shared-cfg',
        ),
        fullConfig,
      );
      assert.strictEqual(
        spanner.instanceConfigs_.has(
          'projects/{{projectId}}/instanceConfigs/shared-cfg',
        ),
        false,
      );
      assert.strictEqual(
        databaseInstance.databases_.get(
          'projects/resolved-project/instances/db-inst/databases/shared-db',
        ),
        fullDatabase,
      );
      assert.strictEqual(
        databaseInstance.databases_.has(
          'projects/{{projectId}}/instances/db-inst/databases/shared-db',
        ),
        false,
      );
    } finally {
      await shortDatabase.close();
      await fullDatabase.close();
    }
  });

  it('should not remove a different cached entry on Instance.delete or InstanceConfig.delete', async () => {
    const spanner = createSpannerWithDeferredProjectId();
    await spanner.getInstances();

    const cachedInstance = spanner.instance('shared');
    const staleInstance = new Instance(spanner, 'shared');
    await staleInstance.delete();
    assert.strictEqual(
      spanner.instances_.get('projects/resolved-project/instances/shared'),
      cachedInstance,
    );

    const cachedConfig = spanner.instanceConfig('shared-cfg');
    const staleConfig = new InstanceConfig(spanner, 'shared-cfg');
    await staleConfig.delete();
    assert.strictEqual(
      spanner.instanceConfigs_.get(
        'projects/resolved-project/instanceConfigs/shared-cfg',
      ),
      cachedConfig,
    );
  });
});
