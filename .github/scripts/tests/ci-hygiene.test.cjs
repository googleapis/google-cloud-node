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

  // Sentinel ci/run_interdependent_tests.sh that fails loudly if ever called.
  writeFile(
    path.join(repoDir, 'ci', 'run_interdependent_tests.sh'),
    '#!/bin/bash\necho "INTERDEPENDENT_CALLED $*" >> "$TEST_LOG_FILE"\nexit 99\n',
    0o755,
  );

  if (!useRealRunSingleTest) {
    writeFile(
      path.join(repoDir, 'ci', 'run_single_test.sh'),
      [
        '#!/bin/bash',
        'set -e',
        'rel_dir="${PWD#"${PROJECT_ROOT}/"}"',
        'echo "TESTED:${rel_dir}:RUN_INTERDEPENDENT=${RUN_INTERDEPENDENT_TESTS:-unset}" >> "${TEST_LOG_FILE}"',
      ].join('\n') + '\n',
      0o755,
    );
  }

  writeFile(
    path.join(binDir, 'pnpm'),
    ['#!/bin/bash', 'echo "PNPM:$*" >> "${TEST_LOG_FILE}"', 'exit 0'].join(
      '\n',
    ) + '\n',
    0o755,
  );

  // Mark root workspace node_modules as present so scripts skip workspace install.
  fs.mkdirSync(path.join(repoDir, 'node_modules', '.pnpm'), {recursive: true});

  writeFile(
    path.join(repoDir, '.github', 'scripts', 'package.json'),
    JSON.stringify({
      name: 'tests',
      private: true,
      scripts: {test: 'echo scripts-test'},
    }),
  );
  writeFile(
    path.join(repoDir, '.github', 'scripts', 'helper.cjs'),
    'module.exports = () => true;\n',
  );
  writeFile(
    path.join(repoDir, '.github', 'scripts', 'tests', 'sample.test.cjs'),
    '// placeholder\n',
  );
  writeFile(
    path.join(repoDir, 'core', 'packages', 'gax', 'package.json'),
    JSON.stringify({
      name: 'google-gax',
      scripts: {test: 'echo unit', 'system-test': 'echo sys'},
    }),
  );

  git(repoDir, ['init', '-b', 'main']);
  git(repoDir, ['config', 'user.email', 'test@example.com']);
  git(repoDir, ['config', 'user.name', 'Test User']);
  git(repoDir, ['add', '.']);
  git(repoDir, ['commit', '-m', 'chore: initial commit']);

  return {repoDir, binDir, logFile};
}

describe('CI hygiene regressions', () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-hygiene-test-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, {recursive: true, force: true});
  });

  it('removes dead ci/run_interdependent_tests.sh from the repository', () => {
    assert.strictEqual(
      fs.existsSync(path.join(ciDir, 'run_interdependent_tests.sh')),
      false,
      'ci/run_interdependent_tests.sh should be deleted',
    );
  });

  it('discovers .github/scripts/ when files change under .github/scripts on Linux and skips it on Windows', function () {
    if (isWindows) {
      this.skip();
      return;
    }

    const {repoDir, binDir, logFile} = createMockRepo(tmpDir);
    writeFile(
      path.join(repoDir, '.github', 'scripts', 'helper.cjs'),
      'module.exports = () => 42;\n',
    );
    git(repoDir, ['add', '.']);
    git(repoDir, ['commit', '-m', 'fix: update github script']);

    const baseEnv = {
      ...process.env,
      PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
      TEST_LOG_FILE: logFile,
      RUN_TESTS_MODE: 'RUN_UNIT_TESTS',
      BUILD_TYPE: 'presubmit',
      TEST_TYPE: 'units',
      SHARD_TOTAL: '1',
      SHARD_INDEX: '0',
      GIT_DIFF_ARG: 'HEAD~1...HEAD',
      JS_RUNTIME: '',
      TEST_CMD: '',
      OSTYPE: 'linux-gnu',
    };

    const linuxRes = runCommand(
      'bash',
      ['ci/run_conditional_tests.sh', '--strict'],
      {cwd: repoDir, env: baseEnv},
    );
    assert.strictEqual(
      linuxRes.status,
      0,
      `Linux run failed:\n${linuxRes.stderr}\n${linuxRes.stdout}`,
    );
    const linuxEvents = fs
      .readFileSync(logFile, 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean);
    assert.ok(
      linuxEvents.includes('TESTED:.github/scripts:RUN_INTERDEPENDENT=unset'),
      `Expected .github/scripts to be tested on Linux, got: ${JSON.stringify(linuxEvents)}`,
    );

    fs.writeFileSync(logFile, '', 'utf8');
    const winRes = runCommand(
      'bash',
      ['ci/run_conditional_tests.sh', '--strict'],
      {
        cwd: repoDir,
        env: {...baseEnv, OSTYPE: 'msys'},
      },
    );
    assert.strictEqual(
      winRes.status,
      0,
      `Windows simulated run failed:\n${winRes.stderr}\n${winRes.stdout}`,
    );
    const winEvents = fs
      .readFileSync(logFile, 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean);
    assert.strictEqual(
      winEvents.length,
      0,
      `Expected .github/scripts to be skipped on Windows, got: ${JSON.stringify(winEvents)}`,
    );
  });

  it('never exports RUN_INTERDEPENDENT_TESTS or invokes ci/run_interdependent_tests.sh', function () {
    if (isWindows) {
      this.skip();
      return;
    }

    const {repoDir, binDir, logFile} = createMockRepo(tmpDir, {
      useRealRunSingleTest: true,
    });
    writeFile(
      path.join(repoDir, 'core', 'packages', 'gax', 'index.js'),
      'module.exports = {};\n',
    );
    git(repoDir, ['add', '.']);
    git(repoDir, ['commit', '-m', 'fix(gax): touch core package']);

    const res = runCommand(
      'bash',
      ['ci/run_conditional_tests.sh', '--strict'],
      {
        cwd: repoDir,
        env: {
          ...process.env,
          PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
          TEST_LOG_FILE: logFile,
          RUN_TESTS_MODE: 'RUN_UNIT_TESTS',
          BUILD_TYPE: 'presubmit',
          TEST_TYPE: 'system',
          IS_CORE: 'true',
          SHARD_TOTAL: '1',
          SHARD_INDEX: '0',
          GIT_DIFF_ARG: 'HEAD~1...HEAD',
          RUN_INTERDEPENDENT_TESTS: 'true',
          JS_RUNTIME: '',
          TEST_CMD: '',
          OSTYPE: 'linux-gnu',
        },
      },
    );
    assert.strictEqual(
      res.status,
      0,
      `Core system test run failed:\n${res.stderr}\n${res.stdout}`,
    );
    const events = fs
      .readFileSync(logFile, 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean);
    assert.ok(
      !events.some(line => line.startsWith('INTERDEPENDENT_CALLED')),
      `ci/run_interdependent_tests.sh must never be called, got: ${JSON.stringify(events)}`,
    );
    assert.ok(
      events.includes('PNPM:system-test'),
      `Expected pnpm system-test to execute, got: ${JSON.stringify(events)}`,
    );
  });

  it('passes --frozen-lockfile in bin/linter.mjs for both workspace and standalone installs', function () {
    if (isWindows) {
      this.skip();
      return;
    }

    const repoDir = path.join(tmpDir, 'lint-repo');
    const binDir = path.join(tmpDir, 'lint-bin');
    const pnpmLog = path.join(tmpDir, 'pnpm-calls.log');

    fs.mkdirSync(repoDir, {recursive: true});
    fs.mkdirSync(binDir, {recursive: true});
    fs.writeFileSync(pnpmLog, '', 'utf8');

    // Symlink root node_modules so bin/linter.mjs can import eslint without reinstalling.
    fs.symlinkSync(
      path.join(repoRoot, 'node_modules'),
      path.join(repoDir, 'node_modules'),
      'junction',
    );
    writeFile(
      path.join(repoDir, 'bin', 'linter.mjs'),
      fs.readFileSync(path.join(repoRoot, 'bin', 'linter.mjs'), 'utf8'),
    );

    // Stub pnpm that records arguments and exits 0 (leaving package node_modules absent so linter prunes them cleanly).
    writeFile(
      path.join(binDir, 'pnpm'),
      '#!/bin/bash\necho "$PWD|$*" >> "$PNPM_LOG_FILE"\nexit 0\n',
      0o755,
    );

    // Workspace package (no local pnpm-lock.yaml, no node_modules)
    writeFile(
      path.join(repoDir, 'packages', 'ws-pkg', 'package.json'),
      JSON.stringify({name: 'ws-pkg'}),
    );
    writeFile(
      path.join(repoDir, 'packages', 'ws-pkg', 'tsconfig.json'),
      JSON.stringify({compilerOptions: {noEmit: true}}),
    );
    writeFile(
      path.join(repoDir, 'packages', 'ws-pkg', 'src', 'index.ts'),
      'export const a = 1;\n',
    );

    // Standalone package (has its own pnpm-lock.yaml, no node_modules)
    writeFile(
      path.join(repoDir, 'packages', 'standalone-pkg', 'package.json'),
      JSON.stringify({name: 'standalone-pkg'}),
    );
    writeFile(
      path.join(repoDir, 'packages', 'standalone-pkg', 'pnpm-lock.yaml'),
      "lockfileVersion: '9.0'\n",
    );
    writeFile(
      path.join(repoDir, 'packages', 'standalone-pkg', 'tsconfig.json'),
      JSON.stringify({compilerOptions: {noEmit: true}}),
    );
    writeFile(
      path.join(repoDir, 'packages', 'standalone-pkg', 'src', 'index.ts'),
      'export const b = 2;\n',
    );

    git(repoDir, ['init', '-b', 'main']);
    git(repoDir, ['config', 'user.email', 'test@example.com']);
    git(repoDir, ['config', 'user.name', 'Test User']);
    git(repoDir, ['add', '.']);
    git(repoDir, ['commit', '-m', 'chore: initial']);

    writeFile(
      path.join(repoDir, 'packages', 'ws-pkg', 'src', 'index.ts'),
      'export const a = 2;\n',
    );
    writeFile(
      path.join(repoDir, 'packages', 'standalone-pkg', 'src', 'index.ts'),
      'export const b = 3;\n',
    );
    git(repoDir, ['add', '.']);
    git(repoDir, ['commit', '-m', 'fix: touch ts files']);

    const res = runCommand(
      process.execPath,
      [path.join(repoDir, 'bin', 'linter.mjs'), '--strict'],
      {
        cwd: repoDir,
        env: {
          ...process.env,
          PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
          PNPM_LOG_FILE: pnpmLog,
          GIT_DIFF_ARG: 'HEAD~1...HEAD',
        },
      },
    );

    assert.strictEqual(
      res.status,
      0,
      `linter.mjs failed:\n${res.stderr}\n${res.stdout}`,
    );

    const calls = fs
      .readFileSync(pnpmLog, 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean);
    const workspaceCall = calls.find(c =>
      c.includes('--filter ./packages/ws-pkg'),
    );
    const standaloneCall = calls.find(c => c.includes('--ignore-workspace'));

    assert.ok(
      workspaceCall && workspaceCall.includes('--frozen-lockfile'),
      `Expected workspace pnpm install to pass --frozen-lockfile, got: ${JSON.stringify(calls)}`,
    );
    assert.ok(
      standaloneCall && standaloneCall.includes('--frozen-lockfile'),
      `Expected standalone pnpm install to pass --frozen-lockfile, got: ${JSON.stringify(calls)}`,
    );
  });
});
