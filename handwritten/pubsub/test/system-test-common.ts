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

import * as assert from 'assert';
import {describe, it} from 'mocha';
import {Status} from 'google-gax';
import {TestResources} from 'google-test-utils';
import {ISchema, PubSub, Schema} from '../src';
import {deleteIgnoreNotFound} from '../system-test/common';

describe('system-test common helpers', () => {
  describe('deleteIgnoreNotFound', () => {
    it('resolves when deletion succeeds', async () => {
      let called = false;
      await deleteIgnoreNotFound(async () => {
        called = true;
      });
      assert.strictEqual(called, true);
    });

    it('resolves when deleteFn returns undefined', async () => {
      await deleteIgnoreNotFound(() => undefined);
    });

    it('ignores rejected gRPC NOT_FOUND errors', async () => {
      const notFound = Object.assign(new Error('Resource not found'), {
        code: Status.NOT_FOUND,
      });
      await deleteIgnoreNotFound(async () => {
        throw notFound;
      });
    });

    it('ignores synchronously thrown gRPC NOT_FOUND errors', async () => {
      const notFound = Object.assign(new Error('Resource not found'), {
        code: Status.NOT_FOUND,
      });
      await deleteIgnoreNotFound(() => {
        throw notFound;
      });
    });

    it('rethrows non-NOT_FOUND gRPC errors', async () => {
      const permissionDenied = Object.assign(new Error('Permission denied'), {
        code: Status.PERMISSION_DENIED,
      });
      await assert.rejects(
        () =>
          deleteIgnoreNotFound(async () => {
            throw permissionDenied;
          }),
        err => err === permissionDenied,
      );
    });

    it('rethrows generic errors without a status code', async () => {
      const genericError = new Error('Unexpected failure');
      await assert.rejects(
        () =>
          deleteIgnoreNotFound(async () => {
            throw genericError;
          }),
        err => err === genericError,
      );
    });

    it('rethrows non-object error values', async () => {
      await assert.rejects(
        () =>
          deleteIgnoreNotFound(async () => {
            throw 'string-error';
          }),
        err => err === 'string-error',
      );
    });
  });

  describe('schema cleanup matching', () => {
    it('matches ISchema objects carrying .name rather than Schema instances', () => {
      const resources = new TestResources('ps-sys');
      const schemaId = resources.generateName('sch-create');
      const fullName = `projects/test-project/schemas/${schemaId}`;
      const pubsub = new PubSub({projectId: 'test-project'});

      const schemaInstance = new Schema(pubsub, fullName);
      assert.deepStrictEqual(resources.filterForCleanup([schemaInstance]), []);

      const listedSchema: ISchema = {name: fullName};
      const matched = resources.filterForCleanup([listedSchema]);
      assert.strictEqual(matched.length, 1);
      assert.strictEqual(matched[0].name, fullName);
    });
  });
});
