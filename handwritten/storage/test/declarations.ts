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

import assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import {describe, it} from 'mocha';
import ts from 'typescript';

// Compiled to build/cjs/test; the fallback only covers the unused ESM copy.
const buildDir =
  typeof __dirname === 'string'
    ? path.resolve(__dirname, '..', '..')
    : path.resolve('build');

function collectDeclarationFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectDeclarationFiles(fullPath));
    } else if (entry.name.endsWith('.d.ts')) {
      files.push(fullPath);
    }
  }
  return files.sort();
}

describe('generated declarations', () => {
  for (const format of ['cjs', 'esm']) {
    it(`type-checks the ${format} declarations without skipLibCheck`, function () {
      this.timeout(30000);

      const srcDir = path.join(buildDir, format, 'src');
      const indexDts = path.join(srcDir, 'index.d.ts');
      assert.ok(
        fs.existsSync(indexDts),
        `Expected ${format} index declaration to exist at ${indexDts}`,
      );

      const program = ts.createProgram({
        rootNames: collectDeclarationFiles(srcDir),
        options: {
          noEmit: true,
          skipLibCheck: false,
          strict: true,
          // Exclude ambient @types/* globals (such as mocha/sinon) and avoid
          // `types: ['node']`, which resolves relative to process.cwd(); Node
          // types still arrive via dependency references.
          types: [],
          lib: ['lib.es2022.d.ts'],
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.NodeNext,
          moduleResolution: ts.ModuleResolutionKind.NodeNext,
        },
      });
      // Only fail on diagnostics in this package's emitted declarations (or
      // fileless compiler errors) so third-party typing issues in node_modules
      // do not break storage's unit tests.
      const diagnostics = ts
        .getPreEmitDiagnostics(program)
        .filter(diagnostic => {
          if (!diagnostic.file) {
            return true;
          }
          const relative = path.relative(srcDir, diagnostic.file.fileName);
          return (
            relative.split(path.sep)[0] !== '..' && !path.isAbsolute(relative)
          );
        });
      assert.strictEqual(
        diagnostics.length,
        0,
        ts.formatDiagnostics(diagnostics, {
          getCanonicalFileName: file => file,
          getCurrentDirectory: () => process.cwd(),
          getNewLine: () => '\n',
        }),
      );
    });
  }
});
