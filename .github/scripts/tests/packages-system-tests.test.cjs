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
const vm = require('vm');
const {spawnSync} = require('child_process');
const {describe, it, beforeEach, afterEach} = globalThis;

const repoRoot = path.resolve(__dirname, '../../..');
const ciDir = path.join(repoRoot, 'ci');
const isWindows = process.platform === 'win32';

const EXPECTED_REAL_SYSTEM_TEST_PACKAGES = [
  'packages/google-cloud-billing-budgets',
  'packages/google-cloud-speech',
  'packages/google-cloud-vision',
  'packages/google-cloud-webrisk',
  'packages/google-devtools-cloudbuild',
];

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

function createMockRepo(tmpDir, {useRealRunSingleTest = false} = {}) {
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

  if (!useRealRunSingleTest) {
    writeFile(
      path.join(repoDir, 'ci', 'run_single_test.sh'),
      [
        '#!/bin/bash',
        'set -e',
        'real_d="$(realpath "${PWD}")"',
        'rel_dir="${real_d#"${PROJECT_ROOT}/"}"',
        'echo "TESTED:${rel_dir}" >> "${TEST_LOG_FILE}"',
      ].join('\n') + '\n',
      0o755,
    );
  }

  // Stub bin/run-test.cjs to record exact arguments passed by run_single_test.sh.
  writeFile(
    path.join(repoDir, 'bin', 'run-test.cjs'),
    [
      '#!/usr/bin/env node',
      "const fs = require('fs');",
      "const path = require('path');",
      'const relDir = path.relative(process.env.PROJECT_ROOT, fs.realpathSync(process.cwd())).split(path.sep).join("/");',
      'const args = process.argv.slice(2);',
      'fs.appendFileSync(process.env.TEST_LOG_FILE, `RUN_TEST:${relDir}:${JSON.stringify(args)}\\n`);',
    ].join('\n') + '\n',
    0o755,
  );
  writeFile(path.join(repoDir, '.mocharc.cjs'), 'module.exports = {};\n');

  // Stub pnpm so turbo compile and non-package system-test calls stay hermetic.
  writeFile(
    path.join(binDir, 'pnpm'),
    [
      '#!/bin/bash',
      'echo "PNPM:${PWD}:$*" >> "${TEST_LOG_FILE}"',
      'if [[ "$1" == "compile" ]]; then',
      '  mkdir -p build/system-test',
      'fi',
      'exit 0',
    ].join('\n') + '\n',
    0o755,
  );

  fs.mkdirSync(path.join(repoDir, 'node_modules', '.pnpm'), {recursive: true});

  // 1. Package with compiled TS real system test + install.ts stub
  writeFile(
    path.join(repoDir, 'packages/pkg-ts-real/package.json'),
    JSON.stringify({
      name: 'pkg-ts-real',
      scripts: {compile: 'echo compile', 'system-test': 'echo stub-script'},
    }),
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-ts-real/system-test/install.ts'),
    'throw new Error("install stub");\n',
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-ts-real/system-test/vision.ts'),
    'export {};\n',
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-ts-real/build/system-test/install.js'),
    'throw new Error("install.js must never run");\n',
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-ts-real/build/system-test/vision.js'),
    'module.exports = {};\n',
  );

  // 2. Package with plain JS real system test + install.ts stub (like billing-budgets / cloudbuild)
  writeFile(
    path.join(repoDir, 'packages/pkg-js-real/package.json'),
    JSON.stringify({
      name: 'pkg-js-real',
      scripts: {compile: 'echo compile', 'system-test': 'echo stub-script'},
    }),
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-js-real/system-test/install.ts'),
    'throw new Error("install stub");\n',
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-js-real/system-test/system.js'),
    'module.exports = {};\n',
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-js-real/build/system-test/install.js'),
    'throw new Error("install.js must never run");\n',
  );

  // 3. Package with BOTH TS and JS real system tests (like google-cloud-speech)
  writeFile(
    path.join(repoDir, 'packages/pkg-mixed-real/package.json'),
    JSON.stringify({
      name: 'pkg-mixed-real',
      scripts: {compile: 'echo compile', 'system-test': 'echo stub-script'},
    }),
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-mixed-real/system-test/install.ts'),
    'throw new Error("install stub");\n',
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-mixed-real/system-test/ts_test.ts'),
    'export {};\n',
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-mixed-real/system-test/js_test.js'),
    'module.exports = {};\n',
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-mixed-real/build/system-test/install.js'),
    'throw new Error("install.js must never run");\n',
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-mixed-real/build/system-test/ts_test.js'),
    'module.exports = {};\n',
  );
  // Duplicate name present in both build/system-test and system-test should run once.
  writeFile(
    path.join(repoDir, 'packages/pkg-mixed-real/build/system-test/dup.js'),
    'module.exports = {};\n',
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-mixed-real/system-test/dup.js'),
    'module.exports = {};\n',
  );

  // 4. Stub-only GAPIC package (only install.ts + fixtures)
  writeFile(
    path.join(repoDir, 'packages/pkg-stub-only/package.json'),
    JSON.stringify({name: 'pkg-stub-only', scripts: {'system-test': 'exit 1'}}),
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-stub-only/system-test/install.ts'),
    'throw new Error("install stub");\n',
  );
  writeFile(
    path.join(
      repoDir,
      'packages/pkg-stub-only/system-test/fixtures/sample/index.js',
    ),
    'module.exports = {};\n',
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-stub-only/build/system-test/install.js'),
    'throw new Error("install.js must never run");\n',
  );

  // 5. ESM stub-only GAPIC package (like google-cloud-tasks with install.d.ts)
  writeFile(
    path.join(repoDir, 'packages/pkg-esm-stub/package.json'),
    JSON.stringify({name: 'pkg-esm-stub', scripts: {'system-test': 'exit 1'}}),
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-esm-stub/system-test/install.ts'),
    'throw new Error("install stub");\n',
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-esm-stub/esm/system-test/install.ts'),
    'throw new Error("install stub");\n',
  );
  writeFile(
    path.join(repoDir, 'packages/pkg-esm-stub/esm/system-test/install.d.ts'),
    'export {};\n',
  );

  // 6. Package with no system-test directory at all
  writeFile(
    path.join(repoDir, 'packages/pkg-no-systest/package.json'),
    JSON.stringify({name: 'pkg-no-systest'}),
  );

  // 7. Core package and handwritten package for isolation checks
  writeFile(
    path.join(repoDir, 'core/packages/pkg-core/package.json'),
    JSON.stringify({name: 'pkg-core', scripts: {'system-test': 'echo core'}}),
  );
  writeFile(
    path.join(repoDir, 'handwritten/pkg-hw/package.json'),
    JSON.stringify({name: 'pkg-hw', scripts: {'system-test': 'echo hw'}}),
  );

  git(repoDir, ['init', '-b', 'main']);
  git(repoDir, ['config', 'user.email', 'test@example.com']);
  git(repoDir, ['config', 'user.name', 'Test User']);
  git(repoDir, ['add', '-A']);
  git(repoDir, ['commit', '-m', 'initial commit']);

  return {repoDir, binDir, logFile};
}

function readLogLines(logFile) {
  return fs
    .readFileSync(logFile, 'utf8')
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean);
}

describe('packages/* real system test dispatch and Cloud Build config', () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'packages-sys-tests-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, {recursive: true, force: true});
  });

  it('selects only packages/* with real system tests on nightly (GIT_DIFF_ARG empty)', function () {
    if (isWindows) {
      this.skip();
      return;
    }
    const mock = createMockRepo(tmpDir);
    const res = runCommand('bash', ['ci/run_conditional_tests.sh'], {
      cwd: mock.repoDir,
      env: {
        ...process.env,
        PATH: `${mock.binDir}:${process.env.PATH}`,
        TEST_LOG_FILE: mock.logFile,
        BUILD_TYPE: 'nightly',
        TEST_TYPE: 'system',
        IS_CORE: '',
      },
    });
    assert.strictEqual(
      res.status,
      0,
      `stdout:\n${res.stdout}\nstderr:\n${res.stderr}`,
    );

    const tested = readLogLines(mock.logFile)
      .filter(l => l.startsWith('TESTED:'))
      .map(l => l.slice('TESTED:'.length))
      .sort();
    assert.deepStrictEqual(tested, [
      'packages/pkg-js-real',
      'packages/pkg-mixed-real',
      'packages/pkg-ts-real',
    ]);
  });

  it('skips all packages/* when IS_CORE=true and TEST_TYPE=system', function () {
    if (isWindows) {
      this.skip();
      return;
    }
    const mock = createMockRepo(tmpDir);
    const res = runCommand('bash', ['ci/run_conditional_tests.sh'], {
      cwd: mock.repoDir,
      env: {
        ...process.env,
        PATH: `${mock.binDir}:${process.env.PATH}`,
        TEST_LOG_FILE: mock.logFile,
        BUILD_TYPE: 'nightly',
        TEST_TYPE: 'system',
        IS_CORE: 'true',
      },
    });
    assert.strictEqual(
      res.status,
      0,
      `stdout:\n${res.stdout}\nstderr:\n${res.stderr}`,
    );

    const tested = readLogLines(mock.logFile)
      .filter(l => l.startsWith('TESTED:'))
      .map(l => l.slice('TESTED:'.length));
    assert.deepStrictEqual(tested, ['core/packages/pkg-core']);
  });

  it('runs only changed real-system-test packages on diff-scoped continuous/presubmit builds', function () {
    if (isWindows) {
      this.skip();
      return;
    }
    const mock = createMockRepo(tmpDir);
    // Modify both a stub-only package and one real-system-test package.
    writeFile(
      path.join(mock.repoDir, 'packages/pkg-stub-only/src/index.js'),
      'module.exports = 2;\n',
    );
    writeFile(
      path.join(mock.repoDir, 'packages/pkg-js-real/src/index.js'),
      'module.exports = 2;\n',
    );
    git(mock.repoDir, ['add', '-A']);
    git(mock.repoDir, ['commit', '-m', 'modify stub-only and real pkg']);

    const res = runCommand('bash', ['ci/run_conditional_tests.sh'], {
      cwd: mock.repoDir,
      env: {
        ...process.env,
        PATH: `${mock.binDir}:${process.env.PATH}`,
        TEST_LOG_FILE: mock.logFile,
        BUILD_TYPE: 'continuous',
        TEST_TYPE: 'system',
        GIT_DIFF_ARG: 'HEAD~..',
        IS_CORE: '',
      },
    });
    assert.strictEqual(
      res.status,
      0,
      `stdout:\n${res.stdout}\nstderr:\n${res.stderr}`,
    );

    const tested = readLogLines(mock.logFile)
      .filter(l => l.startsWith('TESTED:'))
      .map(l => l.slice('TESTED:'.length));
    assert.deepStrictEqual(tested, ['packages/pkg-js-real']);
  });

  it('executes only real system test files (TS-compiled and plain JS) and excludes install.js in run_single_test.sh', function () {
    if (isWindows) {
      this.skip();
      return;
    }
    const mock = createMockRepo(tmpDir, {useRealRunSingleTest: true});
    const res = runCommand('bash', ['ci/run_conditional_tests.sh'], {
      cwd: mock.repoDir,
      env: {
        ...process.env,
        PATH: `${mock.binDir}:${process.env.PATH}`,
        TEST_LOG_FILE: mock.logFile,
        BUILD_TYPE: 'nightly',
        TEST_TYPE: 'system',
        IS_CORE: '',
      },
    });
    assert.strictEqual(
      res.status,
      0,
      `stdout:\n${res.stdout}\nstderr:\n${res.stderr}`,
    );

    const invocations = {};
    for (const line of readLogLines(mock.logFile)) {
      if (!line.startsWith('RUN_TEST:')) continue;
      const rest = line.slice('RUN_TEST:'.length);
      const sep = rest.indexOf(':');
      const pkg = rest.slice(0, sep);
      const args = JSON.parse(rest.slice(sep + 1));
      const testFiles = args.filter(
        a => a.startsWith('build/system-test/') || a.startsWith('system-test/'),
      );
      invocations[pkg] = testFiles;
    }

    assert.deepStrictEqual(invocations, {
      'packages/pkg-js-real': ['system-test/system.js'],
      'packages/pkg-mixed-real': [
        'build/system-test/dup.js',
        'build/system-test/ts_test.js',
        'system-test/js_test.js',
      ],
      'packages/pkg-ts-real': ['build/system-test/vision.js'],
    });
  });

  it('skips cleanly in run_single_test.sh when invoked directly on a stub-only package and preserves pnpm system-test for core packages', function () {
    if (isWindows) {
      this.skip();
      return;
    }
    const mock = createMockRepo(tmpDir, {useRealRunSingleTest: true});

    const stubRes = runCommand(
      'bash',
      [path.join(mock.repoDir, 'ci/run_single_test.sh')],
      {
        cwd: path.join(mock.repoDir, 'packages/pkg-stub-only'),
        env: {
          ...process.env,
          PATH: `${mock.binDir}:${process.env.PATH}`,
          TEST_LOG_FILE: mock.logFile,
          BUILD_TYPE: 'presubmit',
          TEST_TYPE: 'system',
        },
      },
    );
    assert.strictEqual(
      stubRes.status,
      0,
      `stdout:\n${stubRes.stdout}\nstderr:\n${stubRes.stderr}`,
    );
    assert.match(stubRes.stdout, /No real system test files found/);
    assert.deepStrictEqual(
      readLogLines(mock.logFile).filter(l => l.startsWith('RUN_TEST:')),
      [],
    );

    const coreRes = runCommand(
      'bash',
      [path.join(mock.repoDir, 'ci/run_single_test.sh')],
      {
        cwd: path.join(mock.repoDir, 'core/packages/pkg-core'),
        env: {
          ...process.env,
          PATH: `${mock.binDir}:${process.env.PATH}`,
          TEST_LOG_FILE: mock.logFile,
          BUILD_TYPE: 'presubmit',
          TEST_TYPE: 'system',
        },
      },
    );
    assert.strictEqual(
      coreRes.status,
      0,
      `stdout:\n${coreRes.stdout}\nstderr:\n${coreRes.stderr}`,
    );
    assert.ok(
      readLogLines(mock.logFile).some(l => l.endsWith(':system-test')),
      'Expected core package to still invoke pnpm system-test',
    );
  });

  it('discovers the exact 5 real GAPIC system-test packages in the real repository', function () {
    if (isWindows) {
      this.skip();
      return;
    }
    // Source only the helper function definition and run it against real packages/*.
    const scriptContent = fs.readFileSync(
      path.join(ciDir, 'run_conditional_tests.sh'),
      'utf8',
    );
    const fnMatch = scriptContent.match(
      /has_real_package_system_tests\(\)\s*\{[\s\S]*?\n\}/,
    );
    assert.ok(
      fnMatch,
      'has_real_package_system_tests must be defined in ci/run_conditional_tests.sh',
    );

    const probe = runCommand(
      'bash',
      [
        '-c',
        `${fnMatch[0]}\nfor d in packages/*/; do [[ -f "\${d}package.json" ]] || continue; if has_real_package_system_tests "\${d}"; then echo "\${d%/}"; fi; done`,
      ],
      {cwd: repoRoot},
    );
    assert.strictEqual(
      probe.status,
      0,
      `stdout:\n${probe.stdout}\nstderr:\n${probe.stderr}`,
    );
    const discovered = probe.stdout
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean)
      .sort();
    assert.deepStrictEqual(discovered, EXPECTED_REAL_SYSTEM_TEST_PACKAGES);
  });

  it('configures ci/cloudbuild.yaml and trigger exports with E2_STANDARD_2, GCLOUD_PROJECT, and scoped filters', () => {
    const cloudbuild = fs.readFileSync(
      path.join(ciDir, 'cloudbuild.yaml'),
      'utf8',
    );
    assert.match(cloudbuild, /machineType:\s*'E2_STANDARD_2'/);
    assert.doesNotMatch(cloudbuild, /E2_HIGHCPU_32/);
    assert.match(cloudbuild, /'GCLOUD_PROJECT=\$PROJECT_ID'/);

    for (const triggerFile of [
      'packages-system-continuous-node.yaml',
      'packages-system-presubmit-node.yaml',
    ]) {
      const yaml = fs.readFileSync(
        path.join(ciDir, 'export', triggerFile),
        'utf8',
      );
      assert.match(
        yaml,
        /^ignoredFiles:/m,
        `${triggerFile} missing ignoredFiles`,
      );
      assert.match(
        yaml,
        /'\*\*\/CHANGELOG\.md'/,
        `${triggerFile} missing CHANGELOG.md ignore`,
      );
      assert.match(
        yaml,
        /^includedFiles:/m,
        `${triggerFile} missing includedFiles`,
      );
      for (const pkg of EXPECTED_REAL_SYSTEM_TEST_PACKAGES) {
        assert.ok(
          yaml.includes(`- ${pkg}/**`),
          `${triggerFile} missing includedFiles entry for ${pkg}/**`,
        );
      }
      assert.ok(yaml.includes('- ci/cloudbuild.yaml'));
      assert.ok(yaml.includes('- ci/run_conditional_tests.sh'));
      assert.ok(yaml.includes('- ci/run_single_test.sh'));
    }
  });

  it('uses CJS-safe Node assert (not ESM-only chai v5) in plain-JS GAPIC system tests', () => {
    for (const relPath of [
      'packages/google-cloud-billing-budgets/system-test/system.js',
      'packages/google-devtools-cloudbuild/system-test/system.js',
    ]) {
      const fullPath = path.join(repoRoot, relPath);
      const content = fs.readFileSync(fullPath, 'utf8');
      assert.doesNotMatch(
        content,
        /require\(['"]chai['"]\)/,
        `${relPath} must not require ESM-only chai v5 in CJS`,
      );
      assert.match(content, /require\(['"]assert['"]\)/);
      assert.doesNotThrow(() => new vm.Script(content, {filename: fullPath}));
    }

    const cloudbuildSysTest = fs.readFileSync(
      path.join(
        repoRoot,
        'packages/google-devtools-cloudbuild/system-test/system.js',
      ),
      'utf8',
    );
    assert.match(
      cloudbuildSysTest,
      /process\.env\.GCLOUD_PROJECT\s*\|\|\s*process\.env\.PROJECT_ID/,
    );
  });
});
