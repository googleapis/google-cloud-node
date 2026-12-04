/**
 * Copyright 2020 Google LLC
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

import * as execa from 'execa';
import * as download from 'download';
import * as fs from 'fs';
import * as fsp from 'fs/promises';
import * as path from 'path';
import * as util from 'util';

const mkdir = util.promisify(fs.mkdir);

const timeout = 5000; // wait after the server launches

function sleep(timeoutMs: number) {
  return new Promise(resolve => setTimeout(resolve, timeoutMs));
}

export class ShowcaseServer {
  server: execa.ExecaChildProcess | undefined;

  /**
   * Starts the gapic-showcase server.
   * @param opts Optional configuration for the server:
   *  - tls: If true, starts the server with TLS enabled.
   *  - port: The port to bind the server to (e.g. ":7443").
   *  - fallbackPort: Optional fallback port (e.g. ":1337").
   *  - caCertOutputFile: Path where the server should write its CA cert (when TLS is enabled).
   *  - tlsGroups: Comma-separated TLS key-exchange groups (e.g. "0x0202").
   */
  async start(opts?: {
    tls?: boolean;
    port?: string;
    fallbackPort?: string;
    caCertOutputFile?: string;
    tlsGroups?: string;
  }) {
    const cwd = process.cwd();
    const testDir = path.join(cwd, '.showcase-server-dir');
    const platform = process.platform;
    const arch = process.arch === 'x64' ? 'amd64' : process.arch;
    const showcaseVersion = process.env['SHOWCASE_VERSION'] || '0.36.2';
    const tarballFilename = `gapic-showcase-${showcaseVersion}-${platform}-${arch}.tar.gz`;
    const fallbackServerUrl = `https://github.com/googleapis/gapic-showcase/releases/download/v${showcaseVersion}/${tarballFilename}`;
    const customBinary = process.env['SHOWCASE_BIN']?.trim();
    const binaryName = customBinary
      ? customBinary.includes('/') || customBinary.includes(path.sep)
        ? path.resolve(cwd, customBinary)
        : customBinary
      : './gapic-showcase';

    let resolvedCaCertPath = '';
    if (opts?.caCertOutputFile) {
      resolvedCaCertPath = path.resolve(cwd, opts.caCertOutputFile);
    }

    await fsp.rm(testDir, {recursive: true, force: true});
    await mkdir(testDir);
    console.log(`Server will be run from ${testDir}.`);

    if (!customBinary) {
      await download(fallbackServerUrl, testDir);
      await execa('tar', ['xzf', tarballFilename], {cwd: testDir});
    }

    const args = ['run'];
    // Pass additional options to gapic-showcase based on opts
    if (opts?.tls) {
      args.push('--tls');
    }
    if (opts?.port) {
      args.push('--port', opts.port);
    }
    if (opts?.fallbackPort) {
      args.push('--fallback-port', opts.fallbackPort);
    }
    if (opts?.tlsGroups) {
      args.push('--tls-groups', opts.tlsGroups);
    }
    if (resolvedCaCertPath) {
      args.push('--ca-cert-output-file', resolvedCaCertPath);
    }

    const childProcess = execa(binaryName, args, {
      cwd: testDir,
      stdio: 'inherit',
    });

    await sleep(timeout);
    console.log('gRPC/gRPC-fallback server is started.');

    childProcess.then(
      () => {
        throw new Error(
          'gRPC server is not supposed to exit normally - just kill it from the test!'
        );
      },
      () => {
        console.log('gRPC server is terminated.');
      }
    );

    this.server = childProcess;

    if (resolvedCaCertPath) {
      const dir = path.dirname(resolvedCaCertPath);
      const filename = path.basename(resolvedCaCertPath);

      const pemExists = await new Promise<boolean>((resolve) => {
        if (fs.existsSync(resolvedCaCertPath)) {
          return resolve(true);
        }

        const timeoutId = setTimeout(() => {
          watcher.close();
          resolve(false);
        }, 15000);

        const watcher = fs.watch(dir, (eventType, triggeredFilename) => {
          if (triggeredFilename === filename || fs.existsSync(resolvedCaCertPath)) {
            clearTimeout(timeoutId);
            watcher.close();
            // Wait a few milliseconds to ensure showcase has finished writing the file.
            setTimeout(() => {
              resolve(true);
            }, 500);
          }
        });
      });

      if (!pemExists) {
        throw new Error(`CA Certificate file not found at ${resolvedCaCertPath}`);
      }

      return fs.readFileSync(resolvedCaCertPath);
    }
    return undefined;
  }

  stop() {
    if (!this.server) {
      throw new Error("Cannot kill the server, it's not started.");
    }
    this.server.kill();
  }
}

if (require.main === module) {
  const server = new ShowcaseServer();
  server.start();
}
