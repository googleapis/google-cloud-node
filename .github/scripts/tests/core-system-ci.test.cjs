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

'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {spawnSync} = require('child_process');
const {describe, it, beforeEach, afterEach} = globalThis;

const repoRoot = path.resolve(__dirname, '../../..');
const ciDir = path.join(repoRoot, 'ci');
const isWindows = process.platform === 'win32';

const BUILTIN_CLOUDBUILD_SUBSTITUTIONS = new Set([
  'PROJECT_ID',
  'BUILD_ID',
  'PROJECT_NUMBER',
  'LOCATION',
  'COMMIT_SHA',
  'SHORT_SHA',
  'REPO_NAME',
  'REPO_FULL_NAME',
  'BRANCH_NAME',
  'TAG_NAME',
  'REVISION_ID',
  'TRIGGER_NAME',
  'TRIGGER_BUILD_CONFIG_PATH',
  'SERVICE_ACCOUNT_EMAIL',
  'SERVICE_ACCOUNT',
  'REF_NAME',
  '_PR_NUMBER',
  '_HEAD_BRANCH',
  '_BASE_BRANCH',
  '_HEAD_REPO_URL',
]);

function writeFile(filePath, content, mode) {
  fs.mkdirSync(path.dirname(filePath), {recursive: true});
  fs.writeFileSync(filePath, content, 'utf8');
  if (mode !== undefined && !isWindows) {
    fs.chmodSync(filePath, mode);
  }
}

function runCommand(cmd, args, options = {}) {
  const res = spawnSync(cmd, args, {
    encoding: 'utf8',
    ...options,
  });
  if (res.error) {
    throw res.error;
  }
  return res;
}

function git(cwd, args) {
  const res = runCommand('git', args, {cwd});
  assert.strictEqual(
    res.status,
    0,
    `git ${args.join(' ')} failed: ${res.stderr || res.stdout}`,
  );
  return res.stdout;
}

/**
 * Extracts multiline bash blocks (`- |`) from a Cloud Build YAML file,
 * simulates Cloud Build's `$$` -> `$` unescaping, and validates substitutions.
 */
function extractCloudBuildBashBlocks(yamlContent) {
  const lines = yamlContent.split(/\r?\n/);
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^(\s*)-\s*\|\s*$/);
    if (!match) {
      continue;
    }
    const baseIndent = match[1].length;
    const bodyLines = [];
    let j = i + 1;
    while (j < lines.length) {
      const line = lines[j];
      if (line.trim() === '') {
        bodyLines.push('');
        j++;
        continue;
      }
      const indent = line.match(/^(\s*)/)[1].length;
      if (indent <= baseIndent) {
        break;
      }
      bodyLines.push(line.slice(baseIndent + 2));
      j++;
    }
    blocks.push({startLine: i + 1, raw: bodyLines.join('\n')});
    i = j - 1;
  }
  return blocks;
}

/**
 * Creates an isolated temporary git repository exercising
 * `ci/run_conditional_tests.sh` and `ci/run_single_test.sh`.
 */
function createMockRepo(tmpDir) {
  const repoDir = path.join(tmpDir, 'repo');
  const binDir = path.join(tmpDir, 'bin');
  const logFile = path.join(tmpDir, 'events.log');

  fs.mkdirSync(repoDir, {recursive: true});
  fs.mkdirSync(binDir, {recursive: true});
  fs.writeFileSync(logFile, '', 'utf8');

  for (const scriptName of ['run_conditional_tests.sh', 'run_single_test.sh']) {
    const src = path.join(ciDir, scriptName);
    const dst = path.join(repoDir, 'ci', scriptName);
    writeFile(dst, fs.readFileSync(src, 'utf8'), 0o755);
  }

  writeFile(
    path.join(repoDir, 'ci', 'run_interdependent_tests.sh'),
    '#!/bin/bash\nexit 0\n',
    0o755,
  );

  // Stub pnpm so turbo compile and package script calls are recorded without I/O.
  writeFile(
    path.join(binDir, 'pnpm'),
    [
      '#!/bin/bash',
      'rel_dir="${PWD#"${PROJECT_ROOT}/"}"',
      'echo "PNPM:${rel_dir}:$*" >> "${TEST_LOG_FILE}"',
      'exit 0',
    ].join('\n') + '\n',
    0o755,
  );

  fs.mkdirSync(path.join(repoDir, 'node_modules', '.pnpm'), {recursive: true});

  const mockPackages = {
    'core/common': {
      name: '@google-cloud/common',
      scripts: {'system-test': 'mocha build/system-test'},
    },
    'core/packages/gax': {
      name: 'google-gax',
      scripts: {
        'system-test': 'echo full',
        'system-test:hermetic': 'echo hermetic',
      },
    },
    'core/packages/gaxios': {
      name: 'gaxios',
      scripts: {'system-test': 'mocha build/esm/system-test'},
    },
    'core/packages/gcp-metadata': {
      name: 'gcp-metadata',
      scripts: {
        'system-test': 'mocha build/system-test',
        'system-test:hermetic': 'mocha build/system-test/kitchen.test.js',
        'system-test:live': 'mocha build/system-test/system.js',
      },
    },
    'core/packages/nodejs-googleapis-common': {
      name: 'googleapis-common',
      scripts: {
        'system-test': 'mocha build/system-test',
        'system-test:hermetic': 'mocha build/system-test/test.kitchen.js',
        'system-test:live': 'mocha build/system-test/test.http2.js',
      },
    },
    'packages/google-cloud-speech': {
      name: '@google-cloud/speech',
      scripts: {'system-test': 'echo speech'},
    },
  };

  for (const [pkgDir, pkgJson] of Object.entries(mockPackages)) {
    writeFile(
      path.join(repoDir, pkgDir, 'package.json'),
      JSON.stringify(pkgJson, null, 2) + '\n',
    );
  }

  git(repoDir, ['init', '-b', 'main']);
  git(repoDir, ['config', 'user.email', 'test@example.com']);
  git(repoDir, ['config', 'user.name', 'Test User']);
  git(repoDir, ['add', '-A']);
  git(repoDir, ['commit', '-m', 'initial']);

  return {repoDir, binDir, logFile};
}

describe('core system-test CI hardening', () => {
  it('pins prebuilt gapic-showcase, right-sizes machineType, bounds readiness loop, and splits hermetic vs live-GCP legs in ci/cloudbuild_with_gapic_showcase.yaml', () => {
    const yamlPath = path.join(ciDir, 'cloudbuild_with_gapic_showcase.yaml');
    const content = fs.readFileSync(yamlPath, 'utf8');

    // No unpinned git clone or Go source build.
    assert.ok(!content.includes('gcr.io/cloud-builders/git'));
    assert.ok(!content.includes('golang:1.25'));
    assert.ok(!content.includes('gapic-showcase.git'));
    assert.match(content, /_SHOWCASE_VERSION:\s*"0\.45\.0"/);
    assert.match(
      content,
      /releases\/download\/v\$\{_SHOWCASE_VERSION\}\/gapic-showcase-\$\{_SHOWCASE_VERSION\}-linux-amd64\.tar\.gz/,
    );

    // Right-sized off E2_HIGHCPU_32 to valid Cloud Build enum E2_HIGHCPU_8.
    assert.ok(!content.includes('E2_HIGHCPU_32'));
    assert.match(content, /machineType:\s*'E2_HIGHCPU_8'/);

    // Bounded localhost:7469 readiness loop with process liveness check & trap.
    assert.ok(!content.includes('until bash -c'));
    assert.match(content, /for \(\(i = 1; i <= 30; i\+\+\)\)/);
    assert.match(content, /kill -0 "\$\$\{showcase_pid\}"/);
    assert.match(content, /trap cleanup EXIT/);

    // Hermetic leg runs before Fetch Credentials; live leg requires credentials.
    assert.match(content, /id:\s*"run-hermetic-tests"/);
    assert.match(content, /CORE_SYSTEM_LEG=hermetic/);
    assert.match(content, /SHOWCASE_BIN=\/workspace\/bin\/gapic-showcase/);
    assert.match(content, /SHOWCASE_PORT=7470/);
    assert.match(content, /id:\s*'Fetch Credentials'/);
    assert.match(content, /waitFor:\s*\['run-hermetic-tests'\]/);
    assert.match(
      content,
      /test -s \/workspace\/google_application_credentials\.json/,
    );
    assert.match(content, /id:\s*"run-live-gcp-tests"/);
    assert.match(content, /CORE_SYSTEM_LEG=live/);
    assert.match(
      content,
      /GOOGLE_APPLICATION_CREDENTIALS=\/workspace\/google_application_credentials\.json/,
    );
    assert.match(content, /waitFor:\s*\['Fetch Credentials'\]/);

    // Verify Cloud Build substitution escaping (every single `$` reference
    // must be a known substitution; bash variables must be escaped as `$$`)
    // and verify unescaped bash scripts pass `bash -n`.
    const declaredSubs = new Set([
      ...BUILTIN_CLOUDBUILD_SUBSTITUTIONS,
      '_LOGS_BUCKET',
    ]);
    for (const match of content.matchAll(/^\s*(_[A-Z0-9_]+):/gm)) {
      declaredSubs.add(match[1]);
    }

    const blocks = extractCloudBuildBashBlocks(content);
    assert.strictEqual(blocks.length, 4);
    for (const block of blocks) {
      const strippedEscapes = block.raw.replace(/\$\$/g, '');
      for (const match of strippedEscapes.matchAll(
        /\$(?:\{([A-Za-z_][A-Za-z0-9_]*)\}|([A-Za-z_][A-Za-z0-9_]*))/g,
      )) {
        const varName = match[1] || match[2];
        assert.ok(
          declaredSubs.has(varName),
          `Unescaped bash variable $${varName} in Cloud Build block at line ${block.startLine}; escape as $$$${varName}`,
        );
      }

      if (!isWindows) {
        const unescapedScript = block.raw.replace(/\$\$/g, '$');
        const syntax = runCommand('bash', ['-n'], {input: unescapedScript});
        assert.strictEqual(
          syntax.status,
          0,
          `bash -n failed for block at line ${block.startLine}: ${syntax.stderr}`,
        );
      }
    }
  });

  it('updates ci/export/core-system-{continuous,presubmit,nightly}-node.yaml filters and nightly repo URI', () => {
    const continuous = fs.readFileSync(
      path.join(ciDir, 'export', 'core-system-continuous-node.yaml'),
      'utf8',
    );
    const presubmit = fs.readFileSync(
      path.join(ciDir, 'export', 'core-system-presubmit-node.yaml'),
      'utf8',
    );
    const nightly = fs.readFileSync(
      path.join(ciDir, 'export', 'core-system-nightly-node.yaml'),
      'utf8',
    );

    for (const [name, content] of [
      ['continuous', continuous],
      ['presubmit', presubmit],
    ]) {
      assert.match(
        content,
        /includedFiles:\s*\n- core\/\*\*\s*\n- ci\/\*\*/,
        name,
      );
      assert.match(content, /ignoredFiles:/, name);
      assert.match(content, /- '\*\*\/CHANGELOG\.md'/, name);
      assert.match(content, /- \.release-please-manifest\.json/, name);
      assert.match(content, /- ci\/export\/\*\*/, name);
    }

    assert.match(continuous, /_CORE_SYSTEM_LEG:\s*all/);
    assert.match(presubmit, /_CORE_SYSTEM_LEG:\s*hermetic/);
    assert.match(nightly, /_CORE_SYSTEM_LEG:\s*all/);

    // Nightly trigger must point to google-cloud-node, not archived google-cloud-node-core.
    assert.ok(!nightly.includes('google-cloud-node-core'));
    const repoUris = nightly.match(
      /uri:\s*https:\/\/github\.com\/googleapis\/google-cloud-node\b/g,
    );
    assert.strictEqual(repoUris && repoUris.length, 2);
  });

  it('defines hermetic and live system-test scripts on split core packages', () => {
    const gaxPkg = JSON.parse(
      fs.readFileSync(
        path.join(repoRoot, 'core/packages/gax/package.json'),
        'utf8',
      ),
    );
    const metadataPkg = JSON.parse(
      fs.readFileSync(
        path.join(repoRoot, 'core/packages/gcp-metadata/package.json'),
        'utf8',
      ),
    );
    const commonPkg = JSON.parse(
      fs.readFileSync(
        path.join(
          repoRoot,
          'core/packages/nodejs-googleapis-common/package.json',
        ),
        'utf8',
      ),
    );

    assert.ok(gaxPkg.scripts['system-test:hermetic']);
    assert.ok(
      gaxPkg.scripts['system-test:hermetic'].includes('resumableUpload.js'),
    );
    assert.ok(
      !gaxPkg.scripts['system-test:hermetic'].includes('test.clientlibs'),
    );

    assert.ok(
      metadataPkg.scripts['system-test:hermetic'].includes('kitchen.test.js'),
    );
    assert.ok(metadataPkg.scripts['system-test:live'].includes('system.js'));

    assert.ok(
      commonPkg.scripts['system-test:hermetic'].includes('test.kitchen.js'),
    );
    assert.ok(commonPkg.scripts['system-test:live'].includes('test.http2.js'));
  });

  describe('ci/run_conditional_tests.sh and ci/run_single_test.sh dispatch', function () {
    let tmpDir;
    let repo;

    beforeEach(function () {
      if (isWindows) {
        this.skip();
        return;
      }
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'core-sys-ci-'));
      repo = createMockRepo(tmpDir);
    });

    afterEach(() => {
      if (tmpDir) {
        fs.rmSync(tmpDir, {recursive: true, force: true});
      }
    });

    it('runs top-level core/* and dispatches system-test:hermetic in hermetic leg', () => {
      const res = runCommand('bash', ['ci/run_conditional_tests.sh'], {
        cwd: repo.repoDir,
        env: {
          ...process.env,
          PATH: `${repo.binDir}:${process.env.PATH}`,
          TEST_LOG_FILE: repo.logFile,
          BUILD_TYPE: 'nightly',
          TEST_TYPE: 'system',
          IS_CORE: 'true',
          CORE_SYSTEM_LEG: 'hermetic',
          GIT_DIFF_ARG: '',
        },
      });
      assert.strictEqual(
        res.status,
        0,
        `stdout:\n${res.stdout}\nstderr:\n${res.stderr}`,
      );

      const events = fs.readFileSync(repo.logFile, 'utf8').trim().split('\n');
      assert.ok(events.includes('PNPM:core/common:system-test'));
      assert.ok(
        events.includes('PNPM:core/packages/gax:run system-test:hermetic'),
      );
      assert.ok(events.includes('PNPM:core/packages/gaxios:system-test'));
      assert.ok(
        events.includes(
          'PNPM:core/packages/gcp-metadata:run system-test:hermetic',
        ),
      );
      assert.ok(
        events.includes(
          'PNPM:core/packages/nodejs-googleapis-common:run system-test:hermetic',
        ),
      );
      assert.ok(!events.some(line => line.includes('system-test:live')));
      assert.ok(
        !events.some(line => line.includes('packages/google-cloud-speech')),
      );
    });

    it('selects and runs only system-test:live packages in live leg', () => {
      const res = runCommand('bash', ['ci/run_conditional_tests.sh'], {
        cwd: repo.repoDir,
        env: {
          ...process.env,
          PATH: `${repo.binDir}:${process.env.PATH}`,
          TEST_LOG_FILE: repo.logFile,
          BUILD_TYPE: 'nightly',
          TEST_TYPE: 'system',
          IS_CORE: 'true',
          CORE_SYSTEM_LEG: 'live',
          GIT_DIFF_ARG: '',
        },
      });
      assert.strictEqual(
        res.status,
        0,
        `stdout:\n${res.stdout}\nstderr:\n${res.stderr}`,
      );

      const events = fs
        .readFileSync(repo.logFile, 'utf8')
        .trim()
        .split('\n')
        .filter(line => !line.includes('exec turbo'));
      assert.deepStrictEqual(events, [
        'PNPM:core/packages/gcp-metadata:run system-test:live',
        'PNPM:core/packages/nodejs-googleapis-common:run system-test:live',
      ]);
    });

    it('continues skipping top-level core/* system tests when IS_CORE is not true', () => {
      const res = runCommand('bash', ['ci/run_conditional_tests.sh'], {
        cwd: repo.repoDir,
        env: {
          ...process.env,
          PATH: `${repo.binDir}:${process.env.PATH}`,
          TEST_LOG_FILE: repo.logFile,
          BUILD_TYPE: 'nightly',
          TEST_TYPE: 'system',
          IS_CORE: 'false',
          GIT_DIFF_ARG: '',
        },
      });
      assert.strictEqual(
        res.status,
        0,
        `stdout:\n${res.stdout}\nstderr:\n${res.stderr}`,
      );

      const events = fs.readFileSync(repo.logFile, 'utf8').trim();
      assert.strictEqual(events, '');
    });

    it('fails closed on invalid CORE_SYSTEM_LEG or missing system-test:live script', () => {
      const invalidCond = runCommand('bash', ['ci/run_conditional_tests.sh'], {
        cwd: repo.repoDir,
        env: {
          ...process.env,
          PATH: `${repo.binDir}:${process.env.PATH}`,
          TEST_LOG_FILE: repo.logFile,
          BUILD_TYPE: 'nightly',
          TEST_TYPE: 'system',
          IS_CORE: 'true',
          CORE_SYSTEM_LEG: 'invalid',
        },
      });
      assert.notStrictEqual(invalidCond.status, 0);
      assert.match(
        invalidCond.stderr,
        /CORE_SYSTEM_LEG must be either hermetic or live/,
      );

      const missingLive = runCommand(
        'bash',
        [path.join(repo.repoDir, 'ci', 'run_single_test.sh')],
        {
          cwd: path.join(repo.repoDir, 'core', 'common'),
          env: {
            ...process.env,
            PATH: `${repo.binDir}:${process.env.PATH}`,
            TEST_LOG_FILE: repo.logFile,
            BUILD_TYPE: 'nightly',
            TEST_TYPE: 'system',
            CORE_SYSTEM_LEG: 'live',
          },
        },
      );
      assert.notStrictEqual(missingLive.status, 0);
      assert.match(
        missingLive.stderr,
        /does not define a system-test:live script/,
      );
    });
  });
});
