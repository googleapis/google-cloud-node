// Copyright 2026 Google LLC
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     https://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
//

'use strict';

const assert = require('assert');
const {describe, it} = require('mocha');
const {CloudBuildClient} = require('../');
const PROJECT_ID = process.env.GCLOUD_PROJECT || process.env.PROJECT_ID;
const cb = new CloudBuildClient();

describe('Integration Tests', () => {
  it('should list triggers on project', async () => {
    const [result] = await cb.listBuildTriggers({
      projectId: PROJECT_ID,
    });
    assert.ok(result.length > 0);
  });
});
