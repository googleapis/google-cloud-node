/*!
 * Copyright 2022 Google LLC. All Rights Reserved.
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

import {
  Bucket,
  File,
  CRC32C,
  DownloadCallback,
  DownloadOptions,
  IdempotencyStrategy,
  MultiPartHelperGenerator,
  MultiPartUploadError,
  MultiPartUploadHelper,
  UploadOptions,
  TransferManager,
  Storage,
  DownloadResponse,
  DownloadManyFilesOptions,
} from '../src/index.js';
import * as storageIndex from '../src/index.js';
import assert from 'assert';
import {describe, it, beforeEach, before, afterEach, after} from 'mocha';
import * as path from 'path';
import {
  Gaxios,
  GaxiosError,
  GaxiosOptions,
  GaxiosOptionsPrepared,
  GaxiosResponse,
} from 'gaxios';
import {GCCL_GCS_CMD_KEY} from '../src/nodejs-common/util.js';
import {
  AuthClient,
  GoogleAuth,
  OAuth2Client,
  PassThroughClient,
} from 'google-auth-library';
import {tmpdir} from 'os';
import fs, {promises as fsp, Stats} from 'fs';
import * as sinon from 'sinon';
import {DownloadResponseWithStatus, SkipReason} from '../src/file.js';
import {XMLMultiPartUploadHelper} from '../src/transfer-manager.js';

describe('Transfer Manager', () => {
  const BUCKET_NAME = 'test-bucket';
  let sandbox: sinon.SinonSandbox;
  let transferManager: TransferManager;
  let bucket: Bucket;

  before(() => {
    sandbox = sinon.createSandbox();
  });

  beforeEach(() => {
    const storage = sandbox.stub(
      new Storage({
        retryOptions: {
          autoRetry: true,
          maxRetries: 3,
          retryDelayMultiplier: 2,
          totalTimeout: 600,
          maxRetryDelay: 60,
          retryableErrorFn: (err: GaxiosError) => {
            return err.status === 500;
          },
          idempotencyStrategy: IdempotencyStrategy.RetryConditional,
        },
      }),
    );
    bucket = new Bucket(storage, BUCKET_NAME);
    transferManager = new TransferManager(bucket);
  });

  afterEach(() => {
    sandbox.restore();
  });

  describe('instantiation', () => {
    it('should correctly set the bucket', () => {
      assert.strictEqual(transferManager.bucket, bucket);
    });
  });

  describe('uploadManyFiles', () => {
    beforeEach(() => {
      sandbox.stub(fsp, 'lstat').resolves({
        isDirectory: () => {
          return false;
        },
        isSymbolicLink: () => {
          return false;
        },
      } as Stats);
    });

    it('calls upload with the provided file paths', async () => {
      const paths = ['/a/b/c', '/d/e/f', '/h/i/j'];
      let count = 0;
      sandbox.stub(bucket, 'upload').callsFake(path => {
        count++;
        assert(paths.includes(path));
      });

      await transferManager.uploadManyFiles(paths);
      assert.strictEqual(count, paths.length);
    });

    it('sets ifGenerationMatch to 0 if skipIfExists is set', async () => {
      const paths = ['/a/b/c'];
      sandbox.stub(bucket, 'upload').callsFake((path, options) => {
        assert.strictEqual(
          (options as UploadOptions).preconditionOpts?.ifGenerationMatch,
          0,
        );
      });

      await transferManager.uploadManyFiles(paths, {skipIfExists: true});
    });

    it('sets destination to prefix + filename when prefix is supplied', async () => {
      const filePaths = ['a', 'b', 'foo', 'bar.txt'].join(path.sep);
      const expectedDestination = [
        'hello',
        'world',
        'a',
        'b',
        'foo',
        'bar.txt',
      ].join(path.posix.sep);
      sandbox.stub(bucket, 'upload').callsFake((path, options) => {
        assert.strictEqual(
          (options as UploadOptions).destination,
          expectedDestination,
        );
      });

      await transferManager.uploadManyFiles([filePaths], {
        prefix: ['hello', 'world'].join(path.sep),
      });
    });

    it('returns a promise with the uploaded file if there is no callback', async () => {
      const paths = [['a', 'b', 'foo', 'bar.txt'].join(path.sep)];
      sandbox.stub(bucket, 'upload').callsFake(() => {
        const resp = [{name: paths[0].split(path.sep).join(path.posix.sep)}];
        return Promise.resolve(resp);
      });

      const result = await transferManager.uploadManyFiles(paths);
      assert.strictEqual(
        result[0][0].name,
        paths[0].split(path.sep).join(path.posix.sep),
      );
    });

    it('should set the appropriate `GCCL_GCS_CMD_KEY`', async () => {
      const paths = ['/a/b/foo/bar.txt'];

      sandbox.stub(bucket, 'upload').callsFake(async (_path, options) => {
        assert.strictEqual(
          (options as UploadOptions)[GCCL_GCS_CMD_KEY],
          'tm.upload_many',
        );
      });

      await transferManager.uploadManyFiles(paths, {prefix: 'hello/world'});
    });

    it('replaces OS specific separator with posix separator when calling bucket.upload', async () => {
      const filePath = ['a', 'b', 'c'].join(path.sep);
      const expected = ['a', 'b', 'c'].join(path.posix.sep);

      sandbox.stub(bucket, 'upload').callsFake((path, options) => {
        assert.strictEqual(expected, (options as UploadOptions).destination);
      });

      await transferManager.uploadManyFiles([filePath]);
    });

    it('allows the user to apply a custom destination transformation when supplied a custom function', async () => {
      const paths = ['a', 'b', 'foo/bar', 'bar.txt'];
      const expected = ['foo/a', 'b/bar', 'foo/foo/bar', 'bar.txt/bar'];
      sandbox.stub(bucket, 'upload').callsFake((path, options) => {
        const uploadOpts = options as UploadOptions;
        assert(expected.includes(uploadOpts.destination as string));
      });

      let callCount = 0;
      const transformationFunc = (path: string) => {
        assert.strictEqual(path, paths[callCount]);
        return expected[callCount++];
      };
      await transferManager.uploadManyFiles(paths, {
        customDestinationBuilder: transformationFunc,
      });
    });
  });

  describe('uploadManyFiles symbolic links', () => {
    let tempRoot: string | undefined;
    const dirLinkType = process.platform === 'win32' ? 'junction' : 'dir';

    async function createFileSymlinkIfPermitted(
      targetPath: string,
      linkPath: string,
    ): Promise<boolean> {
      try {
        await fsp.symlink(targetPath, linkPath, 'file');
        return true;
      } catch (err) {
        if (
          process.platform !== 'win32' ||
          (err as NodeJS.ErrnoException).code !== 'EPERM'
        ) {
          throw err;
        }
        // File symbolic links may require elevated privileges on Windows;
        // directory junctions still verify symbolic link skipping.
        return false;
      }
    }

    beforeEach(async () => {
      tempRoot = await fsp.mkdtemp(path.join(tmpdir(), 'tm-upload-'));
    });

    afterEach(async () => {
      if (tempRoot) {
        await fsp.rm(tempRoot, {recursive: true, force: true});
        tempRoot = undefined;
      }
    });

    it('should skip symbolic links when uploading a directory', async () => {
      const uploadDir = path.join(tempRoot!, 'upload');
      const nestedDir = path.join(uploadDir, 'nested');
      const externalDir = path.join(tempRoot!, 'external');
      await fsp.mkdir(nestedDir, {recursive: true});
      await fsp.mkdir(externalDir);

      const regularFile = path.join(uploadDir, 'regular.txt');
      const nestedRegularFile = path.join(nestedDir, 'nested-regular.txt');
      const targetFile = path.join(externalDir, 'target.txt');
      const nestedExternalFile = path.join(externalDir, 'nested.txt');
      await fsp.writeFile(regularFile, 'example-content');
      await fsp.writeFile(nestedRegularFile, 'example-nested-regular');
      await fsp.writeFile(targetFile, 'example-target');
      await fsp.writeFile(nestedExternalFile, 'example-nested');

      const linkedFile = path.join(uploadDir, 'linked-file.txt');
      const linkedDir = path.join(uploadDir, 'linked-dir');
      await fsp.symlink(externalDir, linkedDir, dirLinkType);
      await createFileSymlinkIfPermitted(targetFile, linkedFile);

      const uploadedPaths: string[] = [];
      sandbox.stub(bucket, 'upload').callsFake(filePath => {
        uploadedPaths.push(filePath);
        return Promise.resolve([{name: filePath}]);
      });

      const result = await transferManager.uploadManyFiles(uploadDir);
      assert.deepStrictEqual(
        uploadedPaths.sort(),
        [regularFile, nestedRegularFile].sort(),
      );
      assert.strictEqual(result.length, 2);
    });

    it('should skip a top-level symbolic link directory', async () => {
      const externalDir = path.join(tempRoot!, 'external');
      await fsp.mkdir(externalDir);
      await fsp.writeFile(
        path.join(externalDir, 'target.txt'),
        'example-target',
      );

      const linkedDir = path.join(tempRoot!, 'linked-dir');
      await fsp.symlink(externalDir, linkedDir, dirLinkType);

      const uploadStub = sandbox.stub(bucket, 'upload');

      const directResult = await transferManager.uploadManyFiles(linkedDir);
      const trailingSepResult = await transferManager.uploadManyFiles(
        `${linkedDir}${path.sep}`,
      );

      if (process.platform !== 'win32') {
        const regularDir = path.join(tempRoot!, 'backslash-dir');
        const backslashLink = path.join(tempRoot!, 'backslash-dir\\');
        await fsp.mkdir(regularDir);
        await fsp.symlink(externalDir, backslashLink, dirLinkType);
        const backslashResult =
          await transferManager.uploadManyFiles(backslashLink);
        assert.deepStrictEqual(backslashResult, []);
      }

      assert.strictEqual(uploadStub.callCount, 0);
      assert.deepStrictEqual(directResult, []);
      assert.deepStrictEqual(trailingSepResult, []);
    });

    it('should skip symbolic links in a file path list', async () => {
      const externalDir = path.join(tempRoot!, 'external');
      await fsp.mkdir(externalDir);
      const regularFile = path.join(tempRoot!, 'regular.txt');
      const targetFile = path.join(externalDir, 'target.txt');
      await fsp.writeFile(regularFile, 'example-content');
      await fsp.writeFile(targetFile, 'example-target');

      const linkedDir = path.join(tempRoot!, 'linked-dir');
      const linkedFile = path.join(tempRoot!, 'linked-file.txt');
      await fsp.symlink(externalDir, linkedDir, dirLinkType);
      const hasFileSymlink = await createFileSymlinkIfPermitted(
        targetFile,
        linkedFile,
      );

      const uploadedPaths: string[] = [];
      sandbox.stub(bucket, 'upload').callsFake(filePath => {
        uploadedPaths.push(filePath);
        return Promise.resolve([{name: filePath}]);
      });

      const filePaths = [
        ...(hasFileSymlink ? [linkedFile] : []),
        linkedDir,
        regularFile,
      ];
      const result = await transferManager.uploadManyFiles(filePaths);
      assert.deepStrictEqual(uploadedPaths, [regularFile]);
      assert.strictEqual(result.length, 1);
    });
  });

  describe('downloadManyFiles', () => {
    beforeEach(() => {
      sandbox.stub(fs, 'existsSync').returns(true);
    });

    it('calls download for each provided file', async () => {
      let count = 0;
      const firstFile = new File(bucket, 'first.txt');
      sandbox.stub(firstFile, 'download').callsFake(() => {
        count++;
      });
      const secondFile = new File(bucket, 'second.txt');
      sandbox.stub(secondFile, 'download').callsFake(() => {
        count++;
      });

      const files = [firstFile, secondFile];
      await transferManager.downloadManyFiles(files);
      assert.strictEqual(count, 2);
    });

    it('sets the destination correctly when provided a prefix', async () => {
      // Assertions happen after the call because errors thrown inside the
      // download stub are caught by downloadManyFiles and reported as skipped
      // files, which would cause the test to pass silently with wrong values.
      const prefix = 'test-prefix';
      const filename = 'first.txt';
      const expectedDestination = path.resolve(prefix, filename);
      let actualDestination: string | undefined;

      const file = new File(bucket, filename);
      sandbox.stub(fsp, 'mkdir').resolves();
      sandbox.stub(file, 'download').callsFake(async options => {
        actualDestination = (options as DownloadOptions).destination;
        return [Buffer.alloc(0)] as DownloadResponse;
      });
      const result = (await transferManager.downloadManyFiles([file], {
        prefix,
      })) as DownloadResponseWithStatus[];
      assert.strictEqual(result[0].skipped, false);
      assert.strictEqual(actualDestination, expectedDestination);
    });

    it('combines prefix and passthroughOptions.destination', async () => {
      // Assertions happen after the call because errors thrown inside the
      // download stub are caught by downloadManyFiles and reported as skipped
      // files, which would cause the test to pass silently with wrong values.
      const prefix = 'test-prefix';
      const destination = 'nested-destination';
      const filename = 'first.txt';
      const expectedDestination = path.resolve(prefix, destination, filename);
      let actualDestination: string | undefined;

      const file = new File(bucket, filename);
      sandbox.stub(fsp, 'mkdir').resolves();
      sandbox.stub(file, 'download').callsFake(async options => {
        actualDestination = (options as DownloadOptions).destination;
        return [Buffer.alloc(0)] as DownloadResponse;
      });
      const result = (await transferManager.downloadManyFiles([file], {
        prefix,
        passthroughOptions: {destination},
      })) as DownloadResponseWithStatus[];
      assert.strictEqual(result[0].skipped, false);
      assert.strictEqual(actualDestination, expectedDestination);
    });

    it('sets the destination correctly when provided a strip prefix', async () => {
      // Assertions happen after the call because errors thrown inside the
      // download stub are caught by downloadManyFiles and reported as skipped
      // files, which would cause the test to pass silently with wrong values.
      const stripPrefix = 'should-be-removed/';
      const filename = 'should-be-removed/first.txt';
      const expectedDestination = path.resolve('first.txt');
      let actualDestination: string | undefined;

      const file = new File(bucket, filename);
      sandbox.stub(fsp, 'mkdir').resolves();
      sandbox.stub(file, 'download').callsFake(async options => {
        actualDestination = (options as DownloadOptions).destination;
        return [Buffer.alloc(0)] as DownloadResponse;
      });
      const result = (await transferManager.downloadManyFiles([file], {
        stripPrefix,
      })) as DownloadResponseWithStatus[];
      assert.strictEqual(result[0].skipped, false);
      assert.strictEqual(actualDestination, expectedDestination);
    });

    it('should set the appropriate `GCCL_GCS_CMD_KEY`', async () => {
      const file = new File(bucket, 'first.txt');

      sandbox.stub(file, 'download').callsFake(async options => {
        assert.strictEqual(
          (options as DownloadOptions)[GCCL_GCS_CMD_KEY],
          'tm.download_many',
        );
      });

      await transferManager.downloadManyFiles([file]);
    });

    it('sets the destination correctly when provided a passthroughOptions.destination', async () => {
      const passthroughOptions = {
        destination: 'test-destination',
      };
      const filename = 'first.txt';
      const expectedDestination = path.normalize(
        `${passthroughOptions.destination}/${filename}`,
      );
      const download = (optionsOrCb?: DownloadOptions | DownloadCallback) => {
        if (typeof optionsOrCb === 'function') {
          optionsOrCb(null, Buffer.alloc(0));
        } else if (optionsOrCb) {
          assert.strictEqual(optionsOrCb.destination, expectedDestination);
        }
        return Promise.resolve([Buffer.alloc(0)]) as Promise<DownloadResponse>;
      };

      const file = new File(bucket, filename);
      file.download = download;
      await transferManager.downloadManyFiles([file], {passthroughOptions});
    });

    it('does not download files that already exist locally when skipIfExists is true', async () => {
      const firstFile = new File(bucket, 'first.txt');
      sandbox.stub(firstFile, 'download').callsFake(options => {
        assert.strictEqual(
          (options as DownloadManyFilesOptions).skipIfExists,
          0,
        );
      });
      const secondFile = new File(bucket, 'second.txt');
      sandbox.stub(secondFile, 'download').callsFake(options => {
        assert.strictEqual(
          (options as DownloadManyFilesOptions).skipIfExists,
          0,
        );
      });

      const files = [firstFile, secondFile];
      const options = {skipIfExists: true};
      await transferManager.downloadManyFiles(files, options);
    });

    it('does not set the destination when prefix, strip prefix and passthroughOptions.destination are not provided', async () => {
      const options = {};
      const filename = 'first.txt';
      const download = (optionsOrCb?: DownloadOptions | DownloadCallback) => {
        if (typeof optionsOrCb === 'function') {
          optionsOrCb(null, Buffer.alloc(0));
        } else if (optionsOrCb) {
          assert.strictEqual(optionsOrCb.destination, undefined);
        }
        return Promise.resolve([Buffer.alloc(0)]) as Promise<DownloadResponse>;
      };

      const file = new File(bucket, filename);
      file.download = download;
      await transferManager.downloadManyFiles([file], options);
    });

    it('should recursively create directory and write file contents if destination path is nested', async () => {
      const prefix = 'text-prefix';
      const folder = 'nestedFolder/';
      const file = 'first.txt';
      const filesOrFolder = [folder, path.join(folder, file)];
      const expectedFilePath = path.join(prefix, folder, file);
      const expectedDir = path.resolve(prefix, folder);
      const mkdirSpy = sandbox.spy(fsp, 'mkdir');
      const download = (optionsOrCb?: DownloadOptions | DownloadCallback) => {
        if (typeof optionsOrCb === 'function') {
          optionsOrCb(null, Buffer.alloc(0));
        } else if (optionsOrCb) {
          assert.strictEqual(optionsOrCb.destination, expectedFilePath);
        }
        return Promise.resolve([Buffer.alloc(0)]) as Promise<DownloadResponse>;
      };

      sandbox.stub(bucket, 'file').callsFake(filename => {
        const file = new File(bucket, filename);
        file.download = download;
        return file;
      });
      await transferManager.downloadManyFiles(filesOrFolder, {
        passthroughOptions: {destination: prefix},
      });
      assert.strictEqual(
        mkdirSpy.calledWith(expectedDir, {recursive: true}),
        true,
      );
    });

    it('creates directories without downloading for trailing-separator entries', async () => {
      const destination = 'downloads';
      const isWindows = process.platform === 'win32';
      const dirForward = new File(bucket, 'nested/dir/');
      const dirBackward = new File(bucket, 'nested\\win-dir\\');
      const mkdirStub = sandbox.stub(fsp, 'mkdir').resolves();
      const forwardDownloadStub = sandbox.stub(dirForward, 'download');
      const backwardDownloadStub = sandbox
        .stub(dirBackward, 'download')
        .resolves([Buffer.alloc(0)]);

      const results = (await transferManager.downloadManyFiles(
        [dirForward, dirBackward],
        {passthroughOptions: {destination}},
      )) as DownloadResponseWithStatus[];

      const expectedForwardDir = path.resolve(destination, 'nested', 'dir');
      assert.strictEqual(forwardDownloadStub.called, false);
      assert.strictEqual(backwardDownloadStub.called, !isWindows);
      assert.deepStrictEqual(
        results.map(r => ({
          skipped: r.skipped,
          fileName: r.fileName,
          localPath: r.localPath,
        })),
        [
          {
            skipped: false,
            fileName: 'nested/dir/',
            localPath: expectedForwardDir,
          },
          {
            skipped: false,
            fileName: 'nested\\win-dir\\',
            localPath: path.resolve(destination, 'nested\\win-dir\\'),
          },
        ],
      );
      assert.strictEqual(
        mkdirStub.calledWithExactly(expectedForwardDir, {recursive: true}),
        true,
      );
      assert.strictEqual(
        mkdirStub.calledWithExactly(
          isWindows
            ? path.resolve(destination, 'nested', 'win-dir')
            : path.resolve(destination),
          {recursive: true},
        ),
        true,
      );
      assert.strictEqual(mkdirStub.callCount, 2);
    });

    it('creates base directory for directory entries matching stripPrefix', async () => {
      const destination = 'downloads';
      const dirFile = new File(bucket, 'prefix/');
      const mkdirStub = sandbox.stub(fsp, 'mkdir').resolves();
      const downloadStub = sandbox.stub(dirFile, 'download');
      const expectedDir = path.resolve(destination);

      const results = (await transferManager.downloadManyFiles([dirFile], {
        stripPrefix: 'prefix/',
        passthroughOptions: {destination},
      })) as DownloadResponseWithStatus[];

      assert.strictEqual(downloadStub.called, false);
      assert.strictEqual(
        mkdirStub.calledWithExactly(expectedDir, {recursive: true}),
        true,
      );
      assert.deepStrictEqual(
        results.map(r => ({skipped: r.skipped, localPath: r.localPath})),
        [{skipped: false, localPath: expectedDir}],
      );
    });

    it('skips files that attempt path traversal via dot-segments (../) and returns them in skippedFiles', async () => {
      const destination = 'download-directory';
      const maliciousFilename = '../../etc/passwd';
      const validFilename = 'valid.txt';

      const maliciousFile = new File(bucket, maliciousFilename);
      const validFile = new File(bucket, validFilename);

      const downloadStub = sandbox
        .stub(validFile, 'download')
        .resolves([Buffer.alloc(0)]);
      const maliciousDownloadStub = sandbox.stub(maliciousFile, 'download');

      const result = (await transferManager.downloadManyFiles(
        [maliciousFile, validFile],
        {passthroughOptions: {destination: destination}},
      )) as DownloadResponseWithStatus[];

      assert.strictEqual(maliciousDownloadStub.called, false);
      assert.strictEqual(downloadStub.calledOnce, true);

      const skipped = result.find(r => r.fileName === maliciousFilename);
      assert.ok(skipped);
      assert.strictEqual(skipped!.skipped, true);
      assert.strictEqual(skipped!.reason, SkipReason.PATH_TRAVERSAL);
    });

    it('allows files with relative segments that resolve within the target directory', async () => {
      const destination = 'safe-directory';
      const filename = './subdir/../subdir/file.txt';
      const file = new File(bucket, filename);

      const downloadStub = sandbox
        .stub(file, 'download')
        .resolves([Buffer.alloc(0)]);

      await transferManager.downloadManyFiles([file], {
        passthroughOptions: {destination: destination},
      });

      assert.strictEqual(downloadStub.calledOnce, true);
    });

    it('prevents traversal when no prefix is provided', async () => {
      const maliciousFilename = '../../../traversal.txt';
      const file = new File(bucket, maliciousFilename);
      const downloadStub = sandbox.stub(file, 'download');

      const result = (await transferManager.downloadManyFiles([
        file,
      ])) as DownloadResponseWithStatus[];

      assert.strictEqual(downloadStub.called, false);
      assert.strictEqual(result[0].skipped, true);
      assert.strictEqual(result[0].reason, SkipReason.PATH_TRAVERSAL);
    });

    it('jails absolute-looking paths with nested segments into the target directory', async () => {
      const destination = './downloads';
      const filename = '/tmp/shady.txt';
      const file = new File(bucket, filename);
      const expectedDestination = path.resolve(
        destination,
        filename.replace(/^\/+/, ''),
      );

      const downloadStub = sandbox
        .stub(file, 'download')
        .resolves([Buffer.alloc(0)]);

      const result = (await transferManager.downloadManyFiles([file], {
        passthroughOptions: {destination: destination},
      })) as DownloadResponseWithStatus[];

      assert.strictEqual(downloadStub.called, true);
      const options = downloadStub.firstCall.args[0] as DownloadOptions;
      assert.strictEqual(options.destination, expectedDestination);

      assert.strictEqual(result.length, 1);
      assert.strictEqual(result[0].skipped, false);
    });

    it('jails absolute-looking Unix paths (e.g. /etc/passwd) into the target directory instead of skipping', async () => {
      const destination = 'downloads';
      const filename = '/etc/passwd';
      const expectedDestination = path.resolve(
        destination,
        filename.replace(/^\/+/, ''),
      );

      const file = new File(bucket, filename);
      const downloadStub = sandbox
        .stub(file, 'download')
        .resolves([Buffer.alloc(0)]);

      const result = (await transferManager.downloadManyFiles([file], {
        passthroughOptions: {destination: destination},
      })) as DownloadResponseWithStatus[];

      assert.strictEqual(downloadStub.calledOnce, true);
      const options = downloadStub.firstCall.args[0] as DownloadOptions;
      assert.strictEqual(options.destination, expectedDestination);
      assert.strictEqual(result[0].skipped, false);
    });

    it('correctly handles stripPrefix and verifies the resulting path is still safe', async () => {
      const options = {
        stripPrefix: 'secret/',
        prefix: 'local-folder',
      };
      const filename = 'secret/../../escape.txt';
      const file = new File(bucket, filename);

      const downloadStub = sandbox.stub(file, 'download');

      const result = (await transferManager.downloadManyFiles(
        [file],
        options,
      )) as DownloadResponseWithStatus[];

      assert.strictEqual(downloadStub.called, false);
      assert.strictEqual(result[0].skipped, true);
      assert.strictEqual(result[0].reason, SkipReason.PATH_TRAVERSAL);
    });

    it('should skip files containing Windows volume separators (:) to prevent drive-injection attacks', async () => {
      const destination = 'C:\\local\\target';
      const maliciousFile = new File(bucket, 'C:\\system\\win32');

      const result = (await transferManager.downloadManyFiles([maliciousFile], {
        passthroughOptions: {destination: destination},
      })) as DownloadResponseWithStatus[];

      assert.strictEqual(result.length, 1);

      const response = result[0];
      assert.strictEqual(response.skipped, true);
      assert.strictEqual(response.reason, SkipReason.ILLEGAL_CHARACTER);
      assert.strictEqual(response.fileName, 'C:\\system\\win32');
    });

    it('should account for every input file (Parity Check)', async () => {
      const isWindows = process.platform === 'win32';
      const destination = '/local/target';
      const fileNames = [
        'data/file.txt', // Normal (Download)
        'data/../sibling.txt', // Internal Traversal (Download)
        '../escape.txt', // External Traversal (Skip - Path Traversal '..')
        '/etc/passwd', // Leading Slash (Download)
        '/local/usr/a.txt', // Path matches prefix (Download)
        'dir/./file.txt', // Dot segment (Download)
        'windows\\file.txt', // Windows separator (Download)
        'data\\..\\sibling.txt', // Windows traversal (Download) | LINUX: Skip (traversal)
        '..\\escape.txt', // Windows escape (Skip - Path Traversal '..')
        'C:\\system\\win32', // Windows Drive (Skip - Illegal Char ':')
        'C:\\local\\target\\a.txt', // Windows Absolute (Skip - Illegal Char ':')
        '..temp.txt', // Leading dots in filename (Download - Not a traversal)
        'test-2026:01:01.txt', // GCS Timestamps (Download - Colon is middle, not drive)
        '\\a\\b\\c.txt', // Leading backslash (Should stay in base)
        '/abs/path/file.txt', // Leading forward slash (Should stay in base)
        '\\\\network\\share', // UNC-style leading double backslash
        '//multiple//slashes', // Multiple leading forward slashes
      ];

      const files = fileNames.map(name => bucket.file(name));

      sandbox.stub(File.prototype, 'download').resolves([Buffer.alloc(0)]);
      sandbox.stub(fsp, 'mkdir').resolves();

      const result = (await transferManager.downloadManyFiles(files, {
        passthroughOptions: {destination: destination},
      })) as DownloadResponseWithStatus[];

      assert.strictEqual(
        result.length,
        fileNames.length,
        `Parity Failure: Processed ${result.length} files but input had ${fileNames.length}`,
      );

      const downloads = result.filter(r => !r.skipped);
      const skips = result.filter(r => r.skipped);

      const expectedDownloads = isWindows ? 13 : 12;
      const expectedSkips = isWindows ? 4 : 5;
      const expectedTraversalSkips = isWindows ? 2 : 3;

      assert.strictEqual(
        downloads.length,
        expectedDownloads,
        `Expected ${expectedDownloads} downloads but got ${downloads.length}`,
      );

      assert.strictEqual(
        skips.length,
        expectedSkips,
        `Expected ${expectedSkips} skips but got ${skips.length}`,
      );

      const traversalSkips = skips.filter(
        f => f.reason === SkipReason.PATH_TRAVERSAL,
      );
      assert.strictEqual(traversalSkips.length, expectedTraversalSkips);

      const illegalCharSkips = skips.filter(
        f => f.reason === SkipReason.ILLEGAL_CHARACTER,
      );
      assert.strictEqual(illegalCharSkips.length, 2);
    });

    describe('symbolic link destination paths', () => {
      let tempDir: string;
      const dirLinkType = process.platform === 'win32' ? 'junction' : 'dir';

      beforeEach(async () => {
        (fs.existsSync as sinon.SinonStub).restore();
        tempDir = await fsp.mkdtemp(path.join(tmpdir(), 'tm-symlink-test-'));
      });

      afterEach(async () => {
        if (tempDir) {
          await fsp.rm(tempDir, {recursive: true, force: true});
        }
      });

      it('skips files when a directory symbolic link resolves outside the base destination', async () => {
        const baseDir = path.join(tempDir, 'base');
        const otherDir = path.join(tempDir, 'other');
        await fsp.mkdir(baseDir);
        await fsp.mkdir(otherDir);
        const linkTarget =
          process.platform === 'win32' ? otherDir : path.join('..', 'other');
        await fsp.symlink(
          linkTarget,
          path.join(baseDir, 'linked-dir'),
          dirLinkType,
        );

        const file = new File(bucket, 'linked-dir/nested/sample.txt');
        const downloadStub = sandbox
          .stub(file, 'download')
          .resolves([Buffer.alloc(0)]);

        const result = (await transferManager.downloadManyFiles([file], {
          passthroughOptions: {destination: baseDir},
        })) as DownloadResponseWithStatus[];

        assert.strictEqual(downloadStub.called, false);
        assert.strictEqual(result.length, 1);
        assert.strictEqual(result[0].skipped, true);
        assert.strictEqual(result[0].reason, SkipReason.PATH_TRAVERSAL);
        assert.strictEqual(fs.existsSync(path.join(otherDir, 'nested')), false);
      });

      it('skips files when a file symbolic link resolves outside the base destination', async function () {
        const baseDir = path.join(tempDir, 'base');
        const otherDir = path.join(tempDir, 'other');
        await fsp.mkdir(baseDir);
        await fsp.mkdir(otherDir);

        const existingTarget = path.join(otherDir, 'existing.txt');
        const danglingTarget = path.join(otherDir, 'new.txt');
        await fsp.writeFile(existingTarget, 'original-content');
        try {
          await fsp.symlink(
            existingTarget,
            path.join(baseDir, 'linked.txt'),
            'file',
          );
          await fsp.symlink(
            danglingTarget,
            path.join(baseDir, 'dangling.txt'),
            'file',
          );
          await fsp.symlink(
            'looped.txt',
            path.join(baseDir, 'looped.txt'),
            'file',
          );
        } catch (err) {
          if (
            process.platform === 'win32' &&
            (err as NodeJS.ErrnoException).code === 'EPERM'
          ) {
            this.skip();
          }
          throw err;
        }

        const linkedFile = new File(bucket, 'linked.txt');
        const danglingFile = new File(bucket, 'dangling.txt');
        const loopedFile = new File(bucket, 'looped.txt');
        const linkedDownloadStub = sandbox
          .stub(linkedFile, 'download')
          .resolves([Buffer.alloc(0)]);
        const danglingDownloadStub = sandbox
          .stub(danglingFile, 'download')
          .resolves([Buffer.alloc(0)]);
        const loopedDownloadStub = sandbox
          .stub(loopedFile, 'download')
          .resolves([Buffer.alloc(0)]);

        const result = (await transferManager.downloadManyFiles(
          [linkedFile, danglingFile, loopedFile],
          {
            skipIfExists: true,
            passthroughOptions: {destination: baseDir},
          },
        )) as DownloadResponseWithStatus[];

        assert.strictEqual(linkedDownloadStub.called, false);
        assert.strictEqual(danglingDownloadStub.called, false);
        assert.strictEqual(loopedDownloadStub.called, false);
        assert.strictEqual(result.length, 3);
        for (const entry of result) {
          assert.strictEqual(entry.skipped, true);
          assert.strictEqual(entry.reason, SkipReason.PATH_TRAVERSAL);
        }
        assert.strictEqual(
          fs.readFileSync(existingTarget, 'utf8'),
          'original-content',
        );
        assert.strictEqual(fs.existsSync(danglingTarget), false);
      });

      it('skips files when a created parent directory resolves outside the base destination', async () => {
        const baseDir = path.join(tempDir, 'base');
        const otherDir = path.join(tempDir, 'other');
        await fsp.mkdir(baseDir);
        await fsp.mkdir(otherDir);
        const createdDir = path.join(baseDir, 'created-dir');
        const linkTarget =
          process.platform === 'win32' ? otherDir : path.join('..', 'other');

        const realMkdir = fsp.mkdir.bind(fsp);
        sandbox.stub(fsp, 'mkdir').callsFake(async (dirPath, options) => {
          const created = await realMkdir(dirPath, options);
          if (path.resolve(String(dirPath)) === createdDir) {
            await fsp.rm(createdDir, {recursive: true, force: true});
            await fsp.symlink(linkTarget, createdDir, dirLinkType);
          }
          return created;
        });

        const file = new File(bucket, 'created-dir/sample.txt');
        const downloadStub = sandbox
          .stub(file, 'download')
          .resolves([Buffer.alloc(0)]);

        const result = (await transferManager.downloadManyFiles([file], {
          passthroughOptions: {destination: baseDir},
        })) as DownloadResponseWithStatus[];

        assert.strictEqual(downloadStub.called, false);
        assert.strictEqual(result.length, 1);
        assert.strictEqual(result[0].skipped, true);
        assert.strictEqual(result[0].reason, SkipReason.PATH_TRAVERSAL);
        assert.deepStrictEqual(await fsp.readdir(otherDir), []);
      });

      it('allows downloads when the base destination or an in-tree link is a symbolic link', async () => {
        const realBase = path.join(tempDir, 'real-base');
        const linkedBase = path.join(tempDir, 'linked-base');
        await fsp.mkdir(path.join(realBase, 'sub'), {recursive: true});
        await fsp.symlink(realBase, linkedBase, dirLinkType);
        const innerTarget =
          process.platform === 'win32' ? path.join(realBase, 'sub') : 'sub';
        await fsp.symlink(
          innerTarget,
          path.join(realBase, 'inner'),
          dirLinkType,
        );

        const subFile = new File(bucket, 'sub/sample.txt');
        const innerFile = new File(bucket, 'inner/nested/other.txt');
        const subDownloadStub = sandbox
          .stub(subFile, 'download')
          .resolves([Buffer.alloc(0)]);
        const innerDownloadStub = sandbox
          .stub(innerFile, 'download')
          .resolves([Buffer.alloc(0)]);

        const result = (await transferManager.downloadManyFiles(
          [subFile, innerFile],
          {
            passthroughOptions: {destination: linkedBase},
          },
        )) as DownloadResponseWithStatus[];

        assert.strictEqual(subDownloadStub.calledOnce, true);
        assert.strictEqual(innerDownloadStub.calledOnce, true);
        assert.strictEqual(result.length, 2);
        assert.strictEqual(result[0].skipped, false);
        assert.strictEqual(result[1].skipped, false);
        assert.strictEqual(
          fs.existsSync(path.join(realBase, 'sub', 'nested')),
          true,
        );
      });

      it('records per-file path inspection errors without aborting other downloads', async () => {
        const baseDir = path.join(tempDir, 'base');
        await fsp.mkdir(baseDir);

        const lstatError: NodeJS.ErrnoException = new Error('name too long');
        lstatError.code = 'ENAMETOOLONG';
        const lstatStub = sandbox.stub(fsp, 'lstat');
        lstatStub.callThrough();
        lstatStub
          .withArgs(
            sinon.match(
              (targetPath: unknown) =>
                path.basename(String(targetPath)) === 'long-name.txt',
            ),
          )
          .rejects(lstatError);

        const failingFile = new File(bucket, 'long-name.txt');
        const validFile = new File(bucket, 'valid.txt');
        const failingDownloadStub = sandbox
          .stub(failingFile, 'download')
          .resolves([Buffer.alloc(0)]);
        const validDownloadStub = sandbox
          .stub(validFile, 'download')
          .resolves([Buffer.alloc(0)]);

        const result = (await transferManager.downloadManyFiles(
          [failingFile, validFile],
          {
            passthroughOptions: {destination: baseDir},
          },
        )) as DownloadResponseWithStatus[];

        assert.strictEqual(failingDownloadStub.called, false);
        assert.strictEqual(validDownloadStub.calledOnce, true);
        assert.strictEqual(result.length, 2);
        assert.strictEqual(result[0].skipped, true);
        assert.strictEqual(result[0].reason, SkipReason.DOWNLOAD_ERROR);
        assert.strictEqual(result[0].error, lstatError);
        assert.strictEqual(result[1].skipped, false);
      });
    });
  });

  describe('downloadFileInChunks', () => {
    let file: File;
    let fromFileStub: sinon.SinonStub;

    beforeEach(() => {
      sandbox.stub(fsp, 'open').resolves({
        close: () => Promise.resolve(),
        write: (buffer: unknown) => Promise.resolve({buffer}),
      } as fsp.FileHandle);

      fromFileStub = sandbox.stub(CRC32C, 'fromFile').resolves(new CRC32C(0));

      file = new File(bucket, 'some-large-file');
      sandbox.stub(file, 'get').resolves([
        {
          metadata: {
            size: 1024,
            crc32c: 'AAAAAA==',
          },
        },
      ]);
    });

    it('should download a single chunk if file size is below threshold', async () => {
      let downloadCallCount = 0;
      sandbox.stub(file, 'download').callsFake(() => {
        downloadCallCount++;
        return Promise.resolve([Buffer.alloc(100)]);
      });

      await transferManager.downloadFileInChunks(file);
      assert.strictEqual(downloadCallCount, 1);
    });

    it('should return downloaded data', async () => {
      sandbox.stub(file, 'download').callsFake(() => {
        return Promise.resolve([Buffer.alloc(100)]);
      });

      const data = await transferManager.downloadFileInChunks(file);
      assert.deepStrictEqual(data, [Buffer.alloc(1024)]);
    });

    it('should not return downloaded data when noReturnData flag is set', async () => {
      sandbox.stub(file, 'download').callsFake(() => {
        return Promise.resolve([Buffer.alloc(100)]);
      });

      const data = await transferManager.downloadFileInChunks(file, {
        noReturnData: true,
      });
      assert.strictEqual(data, undefined);
    });

    it('should call fromFile when validation is set to crc32c', async () => {
      sandbox.stub(file, 'download').resolves([Buffer.alloc(0)]);

      await transferManager.downloadFileInChunks(file, {validation: 'crc32c'});
      assert.strictEqual(fromFileStub.callCount, 1);
    });

    it('should perform CRC32C validation by default', async () => {
      sandbox.stub(file, 'download').resolves([Buffer.alloc(0)]);

      await transferManager.downloadFileInChunks(file);
      assert.strictEqual(fromFileStub.callCount, 1);
    });

    it('should not perform validation when validation is false', async () => {
      sandbox.stub(file, 'download').resolves([Buffer.alloc(0)]);

      await transferManager.downloadFileInChunks(file, {validation: false});
      assert.strictEqual(fromFileStub.callCount, 0);
    });

    it('should disable individual sharded chunk validation in download calls', async () => {
      let shardedValidationOption: boolean | string | undefined = undefined;
      sandbox.stub(file, 'download').callsFake(async options => {
        shardedValidationOption = (options as DownloadOptions).validation;
        return [Buffer.alloc(100)];
      });

      await transferManager.downloadFileInChunks(file);
      assert.strictEqual(shardedValidationOption, false);
    });

    it('should throw an error if crc32c validation fails', async () => {
      sandbox.stub(file, 'download').resolves([Buffer.alloc(0)]);

      fromFileStub.resolves(new CRC32C(1)); // Set non-expected initial value

      await assert.rejects(
        transferManager.downloadFileInChunks(file, {validation: 'crc32c'}),
        {
          code: 'CONTENT_DOWNLOAD_MISMATCH',
        },
      );
    });

    it('should set the appropriate `GCCL_GCS_CMD_KEY`', async () => {
      sandbox.stub(file, 'download').callsFake(async options => {
        assert.strictEqual(
          (options as DownloadOptions)[GCCL_GCS_CMD_KEY],
          'tm.download_sharded',
        );
        return [Buffer.alloc(100)];
      });

      await transferManager.downloadFileInChunks(file);
    });
  });

  describe('uploadFileInChunks', () => {
    let mockGeneratorFunction: MultiPartHelperGenerator;
    let fakeHelper: sinon.SinonStubbedInstance<MultiPartUploadHelper>;
    let readStreamSpy: sinon.SinonSpy;
    let directory: string;
    let filePath: string;
    class FakeXMLHelper implements MultiPartUploadHelper {
      bucket: Bucket;
      fileName: string;
      uploadId?: string | undefined;
      partsMap?: Map<number, string> | undefined;
      constructor(bucket: Bucket, fileName: string) {
        this.bucket = bucket;
        this.fileName = fileName;
      }
      initiateUpload(): Promise<void> {
        throw new Error('Method not implemented.');
      }
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      uploadPart(partNumber: number, chunk: Buffer): Promise<void> {
        throw new Error('Method not implemented.');
      }
      completeUpload(): Promise<GaxiosResponse | undefined> {
        throw new Error('Method not implemented.');
      }
      abortUpload(): Promise<void> {
        throw new Error('Method not implemented.');
      }
    }

    before(async () => {
      directory = await fsp.mkdtemp(
        path.join(tmpdir(), 'tm-uploadFileInChunks-'),
      );

      filePath = path.join(directory, 't.txt');

      await fsp.writeFile(filePath, 'hello');
    });

    beforeEach(async () => {
      readStreamSpy = sandbox.spy(fs, 'createReadStream');
      mockGeneratorFunction = (bucket, fileName, uploadId, partsMap) => {
        fakeHelper = sandbox.createStubInstance(FakeXMLHelper);
        fakeHelper.uploadId = uploadId || '';
        fakeHelper.partsMap = partsMap || new Map<number, string>();
        fakeHelper.initiateUpload.resolves();
        fakeHelper.uploadPart.resolves();
        fakeHelper.completeUpload.resolves();
        fakeHelper.abortUpload.resolves();
        return fakeHelper;
      };
    });

    after(async () => {
      await fsp.rm(directory, {force: true, recursive: true});
    });

    it('should call initiateUpload, uploadPart, and completeUpload', async () => {
      await transferManager.uploadFileInChunks(
        filePath,
        {},
        mockGeneratorFunction,
      );
      assert.strictEqual(fakeHelper.initiateUpload.calledOnce, true);
      assert.strictEqual(fakeHelper.uploadPart.calledOnce, true);
      assert.strictEqual(fakeHelper.completeUpload.calledOnce, true);
    });

    it('should call createReadStream with a highWaterMark equal to chunkSize', async () => {
      const options = {highWaterMark: 32 * 1024 * 1024, start: 0};

      await transferManager.uploadFileInChunks(
        filePath,
        {
          chunkSizeBytes: 32 * 1024 * 1024,
        },
        mockGeneratorFunction,
      );

      assert.strictEqual(readStreamSpy.calledOnceWith(filePath, options), true);
    });

    it('should set the correct start offset when called with an existing parts map', async () => {
      const options = {
        highWaterMark: 32 * 1024 * 1024,
        start: 64 * 1024 * 1024,
      };

      await transferManager.uploadFileInChunks(
        filePath,
        {
          uploadId: '123',
          partsMap: new Map<number, string>([
            [1, '123'],
            [2, '321'],
          ]),
          chunkSizeBytes: 32 * 1024 * 1024,
        },
        mockGeneratorFunction,
      );

      assert.strictEqual(readStreamSpy.calledOnceWith(filePath, options), true);
    });

    it('should not call initiateUpload if an uploadId is provided', async () => {
      await transferManager.uploadFileInChunks(
        filePath,
        {
          uploadId: '123',
          partsMap: new Map<number, string>([
            [1, '123'],
            [2, '321'],
          ]),
        },
        mockGeneratorFunction,
      );

      assert.strictEqual(fakeHelper.uploadId, '123');
      assert.strictEqual(fakeHelper.initiateUpload.notCalled, true);
    });

    it('should reject with an error with empty uploadId and partsMap', async () => {
      const expectedErr = new MultiPartUploadError(
        'Hello World',
        '',
        new Map<number, string>(),
      );
      mockGeneratorFunction = (bucket, fileName, uploadId, partsMap) => {
        fakeHelper = sandbox.createStubInstance(FakeXMLHelper);
        fakeHelper.uploadId = uploadId || '';
        fakeHelper.partsMap = partsMap || new Map<number, string>();
        fakeHelper.initiateUpload.rejects(new Error(expectedErr.message));
        fakeHelper.uploadPart.resolves();
        fakeHelper.completeUpload.resolves();
        fakeHelper.abortUpload.resolves();
        return fakeHelper;
      };
      await assert.rejects(
        transferManager.uploadFileInChunks(
          filePath,
          {autoAbortFailure: false},
          mockGeneratorFunction,
        ),
        expectedErr,
      );
    });

    it('should pass through headers to initiateUpload', async () => {
      const headersToAdd = {
        'Content-Type': 'foo/bar',
        'x-goog-meta-foo': 'foobar',
        'User-Agent': 'barfoo',
      };

      mockGeneratorFunction = (bucket, fileName, uploadId, partsMap) => {
        fakeHelper = sandbox.createStubInstance(FakeXMLHelper);
        fakeHelper.uploadId = uploadId || '';
        fakeHelper.partsMap = partsMap || new Map<number, string>();
        fakeHelper.initiateUpload.callsFake(headers => {
          assert.deepStrictEqual(headers, headersToAdd);
          return Promise.resolve();
        });
        fakeHelper.uploadPart.resolves();
        fakeHelper.completeUpload.resolves();
        fakeHelper.abortUpload.resolves();
        return fakeHelper;
      };

      await transferManager.uploadFileInChunks(
        filePath,
        {headers: headersToAdd},
        mockGeneratorFunction,
      );
    });

    it('should call abortUpload and reject with the original error when a failure occurs after an uploadID is established', async () => {
      const fakeId = '123';
      const fakePartsMap = new Map<number, string>([[1, 'etag-1']]);
      const expectedErr = new MultiPartUploadError(
        'Hello World',
        fakeId,
        fakePartsMap,
      );

      mockGeneratorFunction = (bucket, fileName, uploadId, partsMap) => {
        fakeHelper = sandbox.createStubInstance(FakeXMLHelper);
        fakeHelper.uploadId = uploadId || '';
        fakeHelper.partsMap = partsMap || new Map<number, string>();
        fakeHelper.initiateUpload.resolves();
        fakeHelper.uploadPart.callsFake(() => {
          fakeHelper.uploadId = fakeId;
          fakeHelper.partsMap = fakePartsMap;
          return Promise.reject(new Error(expectedErr.message));
        });
        fakeHelper.completeUpload.resolves();
        fakeHelper.abortUpload.callsFake(() => {
          assert.strictEqual(fakeHelper.uploadId, fakeId);
          return Promise.resolve();
        });
        return fakeHelper;
      };

      await assert.rejects(
        transferManager.uploadFileInChunks(filePath, {}, mockGeneratorFunction),
        expectedErr,
      );
      assert.strictEqual(fakeHelper.abortUpload.calledOnce, true);
    });

    it('should not call abortUpload when autoAbortFailure is false and a failure occurs after an uploadID is established', async () => {
      const fakeId = '123';
      const fakePartsMap = new Map<number, string>([[1, 'etag-1']]);
      const expectedErr = new MultiPartUploadError(
        'Hello World',
        fakeId,
        fakePartsMap,
      );

      mockGeneratorFunction = (bucket, fileName, uploadId, partsMap) => {
        fakeHelper = sandbox.createStubInstance(FakeXMLHelper);
        fakeHelper.uploadId = uploadId || '';
        fakeHelper.partsMap = partsMap || new Map<number, string>();
        fakeHelper.initiateUpload.resolves();
        fakeHelper.uploadPart.callsFake(() => {
          fakeHelper.uploadId = fakeId;
          fakeHelper.partsMap = fakePartsMap;
          return Promise.reject(new Error(expectedErr.message));
        });
        fakeHelper.completeUpload.resolves();
        fakeHelper.abortUpload.resolves();
        return fakeHelper;
      };

      await assert.rejects(
        transferManager.uploadFileInChunks(
          filePath,
          {autoAbortFailure: false},
          mockGeneratorFunction,
        ),
        expectedErr,
      );
      assert.strictEqual(fakeHelper.abortUpload.notCalled, true);
    });

    it('should reject with an error containing both messages when both uploadPart and abortUpload fail', async () => {
      const fakeId = '123';
      const fakePartsMap = new Map<number, string>([[1, 'etag-1']]);
      const uploadErr = new Error('Chunk upload failed');
      const abortErr = new Error('Abort upload failed');
      const expectedErr = new MultiPartUploadError(
        `${uploadErr.message}\n${abortErr.message}`,
        fakeId,
        fakePartsMap,
      );

      mockGeneratorFunction = (bucket, fileName, uploadId, partsMap) => {
        fakeHelper = sandbox.createStubInstance(FakeXMLHelper);
        fakeHelper.uploadId = uploadId || '';
        fakeHelper.partsMap = partsMap || new Map<number, string>();
        fakeHelper.initiateUpload.resolves();
        fakeHelper.uploadPart.callsFake(() => {
          fakeHelper.uploadId = fakeId;
          fakeHelper.partsMap = fakePartsMap;
          return Promise.reject(uploadErr);
        });
        fakeHelper.completeUpload.resolves();
        fakeHelper.abortUpload.callsFake(() => {
          assert.strictEqual(fakeHelper.uploadId, fakeId);
          return Promise.reject(abortErr);
        });
        return fakeHelper;
      };

      await assert.rejects(
        transferManager.uploadFileInChunks(filePath, {}, mockGeneratorFunction),
        expectedErr,
      );
      assert.strictEqual(fakeHelper.abortUpload.calledOnce, true);
    });

    it('should set the appropriate `GCCL_GCS_CMD_KEY`', async () => {
      let called = false;
      class TestAuthClient extends AuthClient {
        async getAccessToken() {
          return {token: '', res: undefined};
        }

        async getRequestHeaders(): Promise<Headers> {
          return new Headers({});
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        async request(opts: any): Promise<any> {
          called = true;
          const headers = Object.fromEntries(
            (opts.headers as Headers).entries(),
          );
          assert(headers);
          assert('x-goog-api-client' in headers);
          assert.match(
            headers['x-goog-api-client'],
            /gccl-gcs-cmd\/tm.upload_sharded/,
          );

          return {
            data: Buffer.from(
              `<InitiateMultipartUploadResult>
                <UploadId>1</UploadId>
              </InitiateMultipartUploadResult>`,
            ),
            headers: {},
          } as GaxiosResponse;
        }
      }

      transferManager.bucket.storage.storageTransport.authClient =
        new GoogleAuth({
          authClient: new TestAuthClient(),
        });

      await transferManager.uploadFileInChunks(filePath);

      assert(called);
    });

    describe('universe domain', () => {
      const OTHER_UNIVERSE = 'example-universe.test';
      let authClient: GoogleAuth;
      let requestStub: sinon.SinonStub;

      beforeEach(() => {
        authClient = new GoogleAuth({
          credentials: {
            type: 'service_account',
            client_email: 'test@example.iam.gserviceaccount.com',
            private_key: 'not-a-real-key',
            universe_domain: OTHER_UNIVERSE,
          },
        });
        requestStub = sandbox.stub(authClient, 'request');
        transferManager.bucket.storage.storageTransport.authClient = authClient;
      });

      // Each step makes its own requests: the first one starts the upload,
      // the second one uploads a part, the third one completes the upload.
      // The last two also abort the upload once they fail.
      const steps = {
        starting: {},
        resuming: {uploadId: '123', partsMap: new Map<number, string>()},
        completing: {uploadId: '123', partsMap: new Map([[1, 'etag']])},
      };

      const expectedMismatch =
        `The configured universe domain (googleapis.com) does not match the universe domain found in the credentials (${OTHER_UNIVERSE}). ` +
        "If you haven't configured the universe domain explicitly, googleapis.com is the default.";

      for (const [step, options] of Object.entries(steps)) {
        it(`should not send a request with credentials of another universe domain when ${step} an upload`, async () => {
          const expectedMessage =
            step === 'starting'
              ? expectedMismatch
              : `${expectedMismatch}\n${expectedMismatch}`;
          await assert.rejects(
            transferManager.uploadFileInChunks(filePath, options),
            (err: Error) => {
              assert.ok(err instanceof MultiPartUploadError);
              assert.strictEqual(err.message, expectedMessage);
              return true;
            },
          );
          assert.strictEqual(requestStub.called, false);
        });
      }

      it('should send a request with credentials of the configured universe domain', async () => {
        requestStub.rejects(new Error('request sent'));
        transferManager.bucket.storage.universeDomain = OTHER_UNIVERSE;

        await assert.rejects(
          transferManager.uploadFileInChunks(filePath),
          /request sent/,
        );
        assert.strictEqual(requestStub.called, true);
      });
    });

    it('should set User-Agent correctly based on package.json', async () => {
      let called = false;
      class TestAuthClient extends AuthClient {
        async getAccessToken() {
          return {token: '', res: undefined};
        }

        async getRequestHeaders(): Promise<Headers> {
          return new Headers({});
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        async request(opts: any): Promise<any> {
          called = true;
          const headers = Object.fromEntries(
            (opts.headers as Headers).entries(),
          );
          assert(headers);
          assert('user-agent' in headers);
          assert.match(headers['user-agent'], /gcloud-node/);

          return {
            data: Buffer.from(
              `<InitiateMultipartUploadResult>
                <UploadId>1</UploadId>
              </InitiateMultipartUploadResult>`,
            ),
            headers: {},
          } as GaxiosResponse;
        }
      }

      transferManager.bucket.storage.storageTransport.authClient =
        new GoogleAuth({
          authClient: new TestAuthClient(),
        });

      await transferManager.uploadFileInChunks(filePath);

      assert(called);
    });

    it('should throw an error if UploadId cannot be parsed from initiateUpload response', async () => {
      class TestAuthClient extends AuthClient {
        async getAccessToken() {
          return {token: '', res: undefined};
        }

        async getRequestHeaders(): Promise<Headers> {
          return new Headers({});
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        async request(): Promise<any> {
          return {
            data: Buffer.from(
              '<InitiateMultipartUploadResult></InitiateMultipartUploadResult>',
            ),
            headers: {},
          } as GaxiosResponse;
        }
      }

      transferManager.bucket.storage.storageTransport.authClient =
        new GoogleAuth({
          authClient: new TestAuthClient(),
        });

      await assert.rejects(
        transferManager.uploadFileInChunks(filePath, {autoAbortFailure: false}),
        /Failed to parse UploadId from response/,
      );
    });

    it('should use CRC32C validation when specified', async () => {
      mockGeneratorFunction = (bucket, fileName, uploadId, partsMap) => {
        fakeHelper = sandbox.createStubInstance(FakeXMLHelper);
        fakeHelper.uploadId = uploadId || '';
        fakeHelper.partsMap = partsMap || new Map<number, string>();
        fakeHelper.initiateUpload.resolves();
        fakeHelper.uploadPart.callsFake((partNumber, chunk, validation) => {
          assert.strictEqual(validation, 'crc32c');

          return Promise.resolve();
        });
        fakeHelper.completeUpload.resolves();
        fakeHelper.abortUpload.resolves();
        return fakeHelper;
      };

      await transferManager.uploadFileInChunks(
        filePath,
        {validation: 'crc32c'},
        mockGeneratorFunction,
      );

      assert.strictEqual(fakeHelper.uploadPart.calledOnce, true);
    });

    it('should apply crc32c validation by default', async () => {
      let assertionMade = false;

      mockGeneratorFunction = (bucket, fileName, uploadId, partsMap) => {
        fakeHelper = sandbox.createStubInstance(FakeXMLHelper);
        fakeHelper.uploadId = uploadId || '';
        fakeHelper.partsMap = partsMap || new Map<number, string>();
        fakeHelper.initiateUpload.resolves();

        fakeHelper.uploadPart.callsFake((partNumber, chunk, validation) => {
          // Confirm the validation is set to 'crc32c' by default.
          assert.strictEqual(validation, 'crc32c');
          assertionMade = true;
          return Promise.resolve();
        });

        fakeHelper.completeUpload.resolves();
        fakeHelper.abortUpload.resolves();
        return fakeHelper;
      };

      // Call the function without specifying any validation option.
      await transferManager.uploadFileInChunks(
        filePath,
        {},
        mockGeneratorFunction,
      );

      assert.strictEqual(fakeHelper.uploadPart.calledOnce, true);
      assert.strictEqual(assertionMade, true);
    });

    describe('custom endpoint authentication', () => {
      const CUSTOM_ENDPOINT = 'http://localhost:4443';
      const OTHER_UNIVERSE = 'example-universe.test';
      const OTHER_UNIVERSE_CREDENTIALS = {
        type: 'service_account',
        client_email: 'test@example.iam.gserviceaccount.com',
        private_key: 'not-a-real-key',
        universe_domain: OTHER_UNIVERSE,
      };
      let savedEmulatorHost: string | undefined;

      beforeEach(() => {
        savedEmulatorHost = process.env.STORAGE_EMULATOR_HOST;
        delete process.env.STORAGE_EMULATOR_HOST;
      });

      afterEach(() => {
        if (savedEmulatorHost === undefined) {
          delete process.env.STORAGE_EMULATOR_HOST;
        } else {
          process.env.STORAGE_EMULATOR_HOST = savedEmulatorHost;
        }
      });

      function createXmlFetch(
        opts: {
          uploadId?: string;
          failPhase?: 'initiate' | 'part' | 'complete' | 'part-and-abort';
          onRequest?: (url: string, init?: RequestInit) => void;
        } = {},
      ): NonNullable<GaxiosOptions['fetchImplementation']> {
        const uploadId = opts.uploadId ?? 'upload-1';
        return async (url, init) => {
          const urlStr = String(url);
          opts.onRequest?.(urlStr, init);
          if (init?.method === 'POST' && urlStr.includes('?uploads')) {
            return opts.failPhase === 'initiate'
              ? new Response(
                  JSON.stringify({error: {message: 'Initiate forbidden'}}),
                  {status: 403, headers: {'content-type': 'application/json'}},
                )
              : new Response(
                  `<InitiateMultipartUploadResult><UploadId>${uploadId}</UploadId></InitiateMultipartUploadResult>`,
                  {status: 200},
                );
          }
          if (init?.method === 'PUT') {
            return opts.failPhase === 'part' ||
              opts.failPhase === 'part-and-abort'
              ? new Response('Part failed', {status: 500})
              : new Response('', {status: 200, headers: {etag: '"etag-1"'}});
          }
          if (init?.method === 'DELETE') {
            return opts.failPhase === 'part-and-abort'
              ? new Response('Abort unavailable', {status: 503})
              : new Response(null, {status: 204});
          }
          return opts.failPhase === 'complete'
            ? new Response('Complete bad request', {status: 400})
            : new Response('<CompleteMultipartUploadResult/>', {status: 200});
        };
      }

      for (const tc of [
        {label: 'apiEndpoint (omitted)', opts: {apiEndpoint: CUSTOM_ENDPOINT}},
        {
          label: 'apiEndpoint (false)',
          opts: {
            apiEndpoint: CUSTOM_ENDPOINT,
            useAuthWithCustomEndpoint: false,
          },
        },
        {
          label: 'STORAGE_EMULATOR_HOST with credentials',
          opts: {},
          emulator: true,
        },
      ]) {
        it(`should use plain Gaxios and skip GoogleAuth for ${tc.label}`, async () => {
          const err = new Error('Could not load the default credentials');
          const authReqStub = sandbox
            .stub(GoogleAuth.prototype, 'request')
            .rejects(err);
          const getClientStub = sandbox
            .stub(GoogleAuth.prototype, 'getClient')
            .rejects(err);
          const getProjectStub = sandbox
            .stub(GoogleAuth.prototype, 'getProjectId')
            .rejects(err);

          let getReqHeadersSpy: sinon.SinonSpy | undefined;
          const opts: Record<string, unknown> = {...tc.opts};
          if (tc.emulator) {
            process.env.STORAGE_EMULATOR_HOST = CUSTOM_ENDPOINT;
            const oauth = new OAuth2Client();
            oauth.setCredentials({
              access_token: 'leaked-token',
              expiry_date: Date.now() + 3_600_000,
            });
            getReqHeadersSpy = sandbox.spy(oauth, 'getRequestHeaders');
            opts.authClient = oauth;
          }

          const methods: Array<string | undefined> = [];
          const storage = new Storage(opts);
          storage.storageTransport.gaxiosInstance.defaults.fetchImplementation =
            createXmlFetch({
              onRequest: (_u, init) => {
                assert.strictEqual(
                  new Headers(init?.headers).get('authorization'),
                  null,
                );
                methods.push(init?.method);
              },
            });

          await new TransferManager(
            storage.bucket(BUCKET_NAME),
          ).uploadFileInChunks(filePath);

          assert.deepStrictEqual(methods, ['POST', 'PUT', 'POST']);
          assert.strictEqual(authReqStub.called, false);
          assert.strictEqual(getClientStub.called, false);
          assert.strictEqual(getProjectStub.called, false);
          if (getReqHeadersSpy) {
            assert.strictEqual(getReqHeadersSpy.called, false);
          }
        });
      }

      it('should authenticate with OAuth2Client and support PassThroughClient when useAuthWithCustomEndpoint is true', async () => {
        const oauth = new OAuth2Client();
        oauth.setCredentials({
          access_token: 'xml-token',
          expiry_date: Date.now() + 3_600_000,
        });
        const capturedAuth: Array<string | null> = [];
        oauth.transporter.defaults.fetchImplementation = createXmlFetch({
          onRequest: (_u, init) =>
            capturedAuth.push(new Headers(init?.headers).get('authorization')),
        });
        const authStorage = new Storage({
          apiEndpoint: CUSTOM_ENDPOINT,
          useAuthWithCustomEndpoint: true,
          authClient: oauth,
        });
        const authReqSpy = sandbox.spy(
          authStorage.storageTransport.authClient,
          'request',
        );
        await new TransferManager(
          authStorage.bucket(BUCKET_NAME),
        ).uploadFileInChunks(filePath);
        assert.strictEqual(authReqSpy.callCount, 3);
        assert.deepStrictEqual(capturedAuth, [
          'Bearer xml-token',
          'Bearer xml-token',
          'Bearer xml-token',
        ]);

        const passThrough = new PassThroughClient();
        const ptAuth: Array<string | null> = [];
        passThrough.transporter.defaults.fetchImplementation = createXmlFetch({
          onRequest: (_u, init) =>
            ptAuth.push(new Headers(init?.headers).get('authorization')),
        });
        await new TransferManager(
          new Storage({
            apiEndpoint: CUSTOM_ENDPOINT,
            useAuthWithCustomEndpoint: true,
            authClient: passThrough,
            universeDomain: OTHER_UNIVERSE,
          }).bucket(BUCKET_NAME),
        ).uploadFileInChunks(filePath);
        assert.deepStrictEqual(ptAuth, [null, null, null]);
      });

      it('should gate universe domain checks and handle undefined storageTransport/gaxiosInstance', async () => {
        const gaxiosStub = sandbox
          .stub(Gaxios.prototype, 'request')
          .callsFake(async (opts?: GaxiosOptions) => {
            const urlStr = String(opts?.url ?? '');
            const data =
              opts?.method === 'POST' && urlStr.includes('?uploads')
                ? Buffer.from(
                    '<InitiateMultipartUploadResult><UploadId>upload-1</UploadId></InitiateMultipartUploadResult>',
                  )
                : opts?.method === 'PUT'
                  ? ''
                  : '<CompleteMultipartUploadResult/>';
            return {
              data,
              headers: new Headers(
                opts?.method === 'PUT' ? {etag: '"e1"'} : {},
              ),
              status: 200,
            } as unknown as GaxiosResponse;
          });

        const defaultUniverseCredentials = {
          type: 'service_account',
          client_email: 'test@example.iam.gserviceaccount.com',
          private_key: 'not-a-real-key',
        };

        for (const makeStorage of [
          () =>
            new Storage({
              apiEndpoint: CUSTOM_ENDPOINT,
              useAuthWithCustomEndpoint: false,
              credentials: OTHER_UNIVERSE_CREDENTIALS,
            }),
          () =>
            new Storage({
              apiEndpoint: CUSTOM_ENDPOINT,
              useAuthWithCustomEndpoint: false,
              universeDomain: '',
              credentials: defaultUniverseCredentials,
            }),
          () => {
            const s = new Storage({apiEndpoint: CUSTOM_ENDPOINT});
            (s as unknown as {storageTransport?: unknown}).storageTransport =
              undefined;
            return s;
          },
          () => {
            const s = new Storage({apiEndpoint: CUSTOM_ENDPOINT});
            (
              s.storageTransport as unknown as {gaxiosInstance?: unknown}
            ).gaxiosInstance = undefined;
            return s;
          },
        ]) {
          await new TransferManager(
            makeStorage().bucket(BUCKET_NAME),
          ).uploadFileInChunks(filePath);
        }
        assert.strictEqual(gaxiosStub.callCount, 12);

        const authStorage = new Storage({
          apiEndpoint: CUSTOM_ENDPOINT,
          useAuthWithCustomEndpoint: true,
          credentials: OTHER_UNIVERSE_CREDENTIALS,
        });
        const authReqStub = sandbox.stub(
          authStorage.storageTransport.authClient,
          'request',
        );
        await assert.rejects(
          new TransferManager(
            authStorage.bucket(BUCKET_NAME),
          ).uploadFileInChunks(filePath),
          /does not match the universe domain found in the credentials/,
        );
        assert.strictEqual(authReqStub.called, false);

        const emptyUniverseStorage = new Storage({
          apiEndpoint: CUSTOM_ENDPOINT,
          useAuthWithCustomEndpoint: true,
          universeDomain: '',
          credentials: defaultUniverseCredentials,
        });
        const emptyUniverseReqStub = sandbox.stub(
          emptyUniverseStorage.storageTransport.authClient,
          'request',
        );
        await assert.rejects(
          new TransferManager(
            emptyUniverseStorage.bucket(BUCKET_NAME),
          ).uploadFileInChunks(filePath),
          {
            message:
              'The configured universe domain () does not match the universe domain found in the credentials (googleapis.com). ' +
              "If you haven't configured the universe domain explicitly, googleapis.com is the default.",
          },
        );
        assert.strictEqual(emptyUniverseReqStub.called, false);
      });

      it('should inherit defaults, preserve errors across initiate/part/complete/abort, and abort via plain Gaxios', async () => {
        const authReqStub = sandbox
          .stub(GoogleAuth.prototype, 'request')
          .rejects(new Error('Could not load the default credentials'));
        const seenDefaultHdrs: Array<string | null> = [];
        const seenMethods: Array<string | undefined> = [];
        let failPhase: 'initiate' | 'part' | 'complete' | 'part-and-abort' =
          'initiate';

        const customStorage = new Storage({
          apiEndpoint: CUSTOM_ENDPOINT,
          retryOptions: {autoRetry: false},
        });
        customStorage.storageTransport.gaxiosInstance.defaults = {
          fetchImplementation: (url, init) =>
            createXmlFetch({
              uploadId: 'upload-err-1',
              failPhase,
              onRequest: (_u, reqInit) => {
                const headers = new Headers(reqInit?.headers);
                assert.strictEqual(headers.get('authorization'), null);
                seenDefaultHdrs.push(headers.get('x-custom-default'));
                seenMethods.push(reqInit?.method);
              },
            })(url, init),
          headers: {'x-custom-default': 'inherited-header'},
        };
        const customTm = new TransferManager(customStorage.bucket(BUCKET_NAME));

        for (const tc of [
          {phase: 'initiate' as const, matches: [/Initiate forbidden/], id: ''},
          {
            phase: 'part' as const,
            matches: [/Part failed/],
            id: 'upload-err-1',
          },
          {
            phase: 'complete' as const,
            matches: [/Complete bad request/],
            id: 'upload-err-1',
          },
          {
            phase: 'part-and-abort' as const,
            matches: [/Part failed/, /Abort unavailable/],
            id: 'upload-err-1',
          },
        ]) {
          failPhase = tc.phase;
          await assert.rejects(
            customTm.uploadFileInChunks(filePath),
            (err: MultiPartUploadError) => {
              assert(err instanceof MultiPartUploadError);
              for (const pattern of tc.matches) {
                assert.match(err.message, pattern);
              }
              assert.strictEqual(
                (err as unknown as {uploadId: string}).uploadId,
                tc.id,
              );
              return true;
            },
          );
        }

        assert.ok(seenMethods.includes('DELETE'));
        assert.ok(seenDefaultHdrs.every(h => h === 'inherited-header'));
        assert.strictEqual(authReqStub.called, false);
      });

      it('should copy transport and storage interceptors without duplication and strip defaults.adapter', async () => {
        const seenGaxiosHdr: Array<string | null> = [];
        const seenStorageHdr: Array<string | null> = [];
        const gaxiosReqSpy = sandbox.spy(async (cfg: GaxiosOptionsPrepared) => {
          cfg.headers.set('x-tm-gaxios', 'applied');
          return cfg;
        });
        const storageReqSpy = sandbox.spy(
          async (cfg: GaxiosOptionsPrepared) => {
            cfg.headers.set('x-tm-storage', 'applied');
            return cfg;
          },
        );
        const resSpy = sandbox.spy(async (res: GaxiosResponse) => res);
        const adapterSpy = sandbox.spy(async () => {
          throw new Error('defaults.adapter should not be copied');
        });

        const storageInterceptor = {resolved: storageReqSpy};
        const customStorage = new Storage({
          apiEndpoint: CUSTOM_ENDPOINT,
          retryOptions: {autoRetry: false},
          interceptors_: [storageInterceptor],
        });
        customStorage.storageTransport.gaxiosInstance.defaults = {
          fetchImplementation: createXmlFetch({
            uploadId: 'upload-inter-1',
            onRequest: (_u, init) => {
              const headers = new Headers(init?.headers);
              assert.strictEqual(headers.get('authorization'), null);
              seenGaxiosHdr.push(headers.get('x-tm-gaxios'));
              seenStorageHdr.push(headers.get('x-tm-storage'));
            },
          }),
          adapter: adapterSpy,
        };
        customStorage.storageTransport.gaxiosInstance.interceptors.request.add({
          resolved: gaxiosReqSpy,
        });
        customStorage.storageTransport.gaxiosInstance.interceptors.response.add(
          {resolved: resSpy},
        );

        const customTm = new TransferManager(customStorage.bucket(BUCKET_NAME));
        // Before any makeRequest() (storage.interceptors not yet on gaxiosInstance)
        await customTm.uploadFileInChunks(filePath);
        // After storageInterceptor is also on gaxiosInstance (must not double-invoke)
        customStorage.storageTransport.gaxiosInstance.interceptors.request.add(
          storageInterceptor,
        );
        await customTm.uploadFileInChunks(filePath);

        assert.strictEqual(gaxiosReqSpy.callCount, 6);
        assert.strictEqual(storageReqSpy.callCount, 6);
        assert.strictEqual(resSpy.callCount, 6);
        assert.ok(seenGaxiosHdr.every(h => h === 'applied'));
        assert.ok(seenStorageHdr.every(h => h === 'applied'));
        assert.strictEqual(adapterSpy.called, false);
        assert.strictEqual(
          customStorage.storageTransport.gaxiosInstance.defaults.adapter,
          adapterSpy,
        );
      });
    });

    it('should support maxRetryDelay: 0 and treat totalTimeout: 0 as 0 retries in XMLMultiPartUploadHelper', async () => {
      let calls = 0;
      class FlakyAuthClient extends AuthClient {
        async getAccessToken() {
          return {token: '', res: undefined};
        }

        async getRequestHeaders(): Promise<Headers> {
          return new Headers({});
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        async request(): Promise<any> {
          calls++;
          const err = new Error('transient 500') as GaxiosError;
          err.status = 500;
          throw err;
        }
      }

      // maxRetryDelay: 0 must not throw "minTimeout is greater than maxTimeout"
      const zeroDelayStorage = new Storage({
        authClient: new FlakyAuthClient(),
        retryOptions: {
          autoRetry: true,
          maxRetries: 2,
          maxRetryDelay: 0,
          totalTimeout: 600,
          retryableErrorFn: (err: GaxiosError) => err.status === 500,
        },
      });
      const zeroDelayTm = new TransferManager(
        new Bucket(zeroDelayStorage, BUCKET_NAME),
      );
      await assert.rejects(
        zeroDelayTm.uploadFileInChunks(filePath, {autoAbortFailure: false}),
        /transient 500/,
      );
      assert.strictEqual(calls, 3);

      // totalTimeout: 0 must perform 0 retries (not turn maxRetryTime: 0 into Infinity)
      calls = 0;
      const zeroTimeoutStorage = new Storage({
        authClient: new FlakyAuthClient(),
        retryOptions: {
          autoRetry: true,
          maxRetries: 3,
          maxRetryDelay: 0,
          totalTimeout: 0,
          retryableErrorFn: (err: GaxiosError) => err.status === 500,
        },
      });
      const zeroTimeoutTm = new TransferManager(
        new Bucket(zeroTimeoutStorage, BUCKET_NAME),
      );
      await assert.rejects(
        zeroTimeoutTm.uploadFileInChunks(filePath, {autoAbortFailure: false}),
        /transient 500/,
      );
      assert.strictEqual(calls, 1);
    });

    describe('URL construction and bucket name validation', () => {
      let authClient: GoogleAuth;
      let requestStub: sinon.SinonStub;

      function stubMultipartRequests(
        stub: sinon.SinonStub,
        uploadId = 'id-1',
      ): Array<{method: string; url: string}> {
        const seenRequests: Array<{method: string; url: string}> = [];
        stub.callsFake(async (opts: {method?: string; url?: string | URL}) => {
          const method = opts.method || 'GET';
          const url = String(opts.url);
          seenRequests.push({method, url});
          if (method === 'POST' && url.includes('?uploads')) {
            return {
              data: Buffer.from(
                `<InitiateMultipartUploadResult><UploadId>${uploadId}</UploadId></InitiateMultipartUploadResult>`,
              ),
              headers: {},
            } as unknown as GaxiosResponse;
          }
          return {
            data: '<CompleteMultipartUploadResult/>',
            headers: {etag: '"etag-1"'},
          } as unknown as GaxiosResponse;
        });
        return seenRequests;
      }

      beforeEach(() => {
        authClient = new GoogleAuth({
          credentials: {
            type: 'service_account',
            client_email: 'test@example.iam.gserviceaccount.com',
            private_key: 'not-a-real-key',
          },
        });
        requestStub = sandbox.stub(authClient, 'request');
        stubMultipartRequests(requestStub, 'upload-1');
        transferManager.bucket.storage.storageTransport.authClient = authClient;
      });

      const invalidBucketCases: Array<{
        name: string;
        message: RegExp;
        label?: string;
      }> = [
        {name: 'example.invalid/path#', message: /Invalid bucket name/},
        {name: 'bucket/sub', message: /Invalid bucket name/},
        {name: 'bucket\\sub', message: /Invalid bucket name/},
        {name: 'bucket?query=1', message: /Invalid bucket name/},
        {name: 'bucket#fragment', message: /Invalid bucket name/},
        {name: 'user@evil.invalid', message: /Invalid bucket name/},
        {name: 'evil.invalid:8080', message: /Invalid bucket name/},
        {name: 'bucket with spaces', message: /Invalid bucket name/},
        {name: 'bucket\twith\ttabs', message: /printable ASCII/},
        {name: 'bucket\nnewline', message: /printable ASCII/},
        {name: 'bucket\0null', message: /printable ASCII/},
        {name: 'bucket\uFF0Fhomoglyph', message: /printable ASCII/},
        {name: '', message: /non-empty string/},
        {name: 'ab', message: /length must be between 3 and 63/},
        {name: '.leading-dot', message: /Cloud Storage bucket names/},
        {name: 'trailing-dot.', message: /Cloud Storage bucket names/},
        {name: 'double..dot', message: /consecutive dots/},
        {name: 'a..b', message: /consecutive dots/},
        {name: '-leading-dash', message: /Cloud Storage bucket names/},
        {name: 'trailing-dash-', message: /Cloud Storage bucket names/},
        {name: '_leading-underscore', message: /Cloud Storage bucket names/},
        {name: 'trailing-underscore_', message: /Cloud Storage bucket names/},
        {name: '192.168.1.1', message: /IPv4 address/},
        {name: 'Uppercase-Bucket', message: /Cloud Storage bucket names/},
        {
          name: 'a'.repeat(64),
          message: /length must be between 3 and 63/,
          label: '64-char name without dots',
        },
        {
          name: `${'a'.repeat(63)}.${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(31)}`,
          message: /length must be between 3 and 222/,
          label: '223-char dotted name',
        },
        {
          name: `${'a'.repeat(64)}.b`,
          message: /at most 63 characters/,
          label: '64-char dotted label',
        },
      ];

      for (const {name, message, label} of invalidBucketCases) {
        const displayName = label ?? JSON.stringify(name);
        it(`should reject bucket name ${displayName} before calling authClient.request`, async () => {
          transferManager.bucket.name = name;
          await assert.rejects(
            transferManager.uploadFileInChunks(filePath),
            message,
          );
          assert.strictEqual(requestStub.called, false);
        });
      }

      const validBucketNames = [
        {name: 'my.valid_bucket-1', label: 'dots, hyphens, and underscores'},
        {name: 'abc', label: '3-char minimum'},
        {name: 'a'.repeat(63), label: '63-char maximum without dots'},
        {name: `${'a'.repeat(63)}.b`, label: '63-char dotted label'},
        {
          name: `${'a'.repeat(63)}.${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(30)}`,
          label: '222-char dotted maximum',
        },
      ];

      for (const {name: validBucketName, label} of validBucketNames) {
        it(`should accept valid bucket name (${label}) in virtual-hosted mode`, async () => {
          transferManager.bucket.name = validBucketName;
          await transferManager.uploadFileInChunks(filePath, {
            uploadName: 'file.txt',
            validation: false,
          });

          assert.strictEqual(requestStub.callCount, 3);
          for (const call of requestStub.getCalls()) {
            const parsedUrl = new URL(String(call.args[0].url));
            assert.strictEqual(
              parsedUrl.hostname,
              `${validBucketName}.storage.googleapis.com`,
            );
            assert.strictEqual(parsedUrl.protocol, 'https:');
          }
        });
      }

      it('should throw when the URL hostname setter does not apply the bucket host', () => {
        const descriptor = Object.getOwnPropertyDescriptor(
          URL.prototype,
          'hostname',
        )!;
        Object.defineProperty(URL.prototype, 'hostname', {
          ...descriptor,
          set() {},
        });
        try {
          assert.throws(
            () =>
              new XMLMultiPartUploadHelper(transferManager.bucket, 'file.txt'),
            /does not match expected bucket host/,
          );
        } finally {
          Object.defineProperty(URL.prototype, 'hostname', descriptor);
        }
        assert.strictEqual(requestStub.called, false);
      });

      // Node 22 rejects the `xn--a` host; Node 24+ accepts it. Both outcomes are
      // safe: the guard throws before any request, or every request targets the bucket host.
      it('should never send requests to an unexpected host for an xn-- bucket label', async () => {
        transferManager.bucket.name = 'xn--a';
        const expectedPrefix = 'https://xn--a.storage.googleapis.com/';
        const error = await transferManager
          .uploadFileInChunks(filePath, {
            uploadName: 'file.txt',
            validation: false,
          })
          .then(
            () => undefined,
            (err: Error) => err,
          );
        if (error) {
          assert.match(error.message, /does not match expected bucket host/);
          assert.strictEqual(requestStub.called, false);
        } else {
          assert.strictEqual(requestStub.callCount, 3);
          for (const call of requestStub.getCalls()) {
            assert.ok(String(call.args[0].url).startsWith(expectedPrefix));
          }
        }
      });

      it('should accept emulator-style bucket names in path-style mode', async () => {
        const customStorage = new Storage({
          apiEndpoint: 'http://localhost:4443',
          useAuthWithCustomEndpoint: true,
          retryOptions: {autoRetry: false},
        });
        customStorage.storageTransport.authClient = authClient;

        for (const emulatorBucketName of ['MyBucket', 'b1']) {
          const seenRequests = stubMultipartRequests(requestStub);
          const customBucket = new Bucket(customStorage, emulatorBucketName);
          const customTransferManager = new TransferManager(customBucket);

          await customTransferManager.uploadFileInChunks(filePath, {
            uploadName: 'file.txt',
            validation: false,
          });

          assert.strictEqual(seenRequests.length, 3);
          for (const req of seenRequests) {
            const parsedUrl = new URL(req.url);
            assert.strictEqual(parsedUrl.origin, 'http://localhost:4443');
            assert.strictEqual(
              parsedUrl.pathname,
              `/${emulatorBucketName}/file.txt`,
            );
          }
        }
      });

      it('should reject unsafe bucket names in path-style mode before calling authClient.request', () => {
        const customStorage = new Storage({
          apiEndpoint: 'http://localhost:4443',
          retryOptions: {autoRetry: false},
        });
        customStorage.storageTransport.authClient = authClient;

        for (const badPathBucket of [
          '.',
          '..',
          'bucket/sub',
          'bucket\\sub',
          'bucket\0null',
          'bucket\nnewline',
        ]) {
          assert.throws(
            () =>
              new XMLMultiPartUploadHelper(
                new Bucket(customStorage, badPathBucket),
                'file.txt',
              ),
            /Invalid bucket name/,
          );
        }
        assert.strictEqual(requestStub.called, false);
      });

      it('should safely encode URL metacharacters in path-style bucket names without altering origin or query params', async () => {
        const customStorage = new Storage({
          apiEndpoint: 'http://localhost:4443',
          useAuthWithCustomEndpoint: true,
          retryOptions: {autoRetry: false},
        });
        customStorage.storageTransport.authClient = authClient;

        const bucketCases = [
          {name: 'a?b#c', encodedPrefix: '/a%3Fb%23c/'},
          {name: '%2e%2e', encodedPrefix: '/%252e%252e/'},
          {name: 'a b@c:d', encodedPrefix: '/a%20b%40c%3Ad/'},
          {name: "b!'()*", encodedPrefix: '/b%21%27%28%29%2A/'},
        ];

        for (const {name, encodedPrefix} of bucketCases) {
          const seenRequests = stubMultipartRequests(requestStub);
          const customTransferManager = new TransferManager(
            new Bucket(customStorage, name),
          );

          await customTransferManager.uploadFileInChunks(filePath, {
            uploadName: 'file.txt',
            validation: false,
          });

          assert.strictEqual(seenRequests.length, 3);
          const [initiateReq, partReq, completeReq] = seenRequests;

          for (const req of seenRequests) {
            const parsedUrl = new URL(req.url);
            assert.strictEqual(parsedUrl.origin, 'http://localhost:4443');
            assert.strictEqual(parsedUrl.hash, '');
            assert.strictEqual(parsedUrl.pathname, `${encodedPrefix}file.txt`);
          }

          const initiateUrl = new URL(initiateReq.url);
          assert.strictEqual(initiateUrl.search, '?uploads');
          assert.deepStrictEqual(
            [...initiateUrl.searchParams.keys()],
            ['uploads'],
          );

          const partUrl = new URL(partReq.url);
          assert.deepStrictEqual(
            [...partUrl.searchParams.keys()],
            ['partNumber', 'uploadId'],
          );

          const completeUrl = new URL(completeReq.url);
          assert.deepStrictEqual(
            [...completeUrl.searchParams.keys()],
            ['uploadId'],
          );
        }
      });

      it('should encode special characters in fileName and uploadId across initiate, uploadPart, and complete requests', async () => {
        const specialFileName = "dir/sub folder/file!'()*?a=1#frag&b=2";
        const specialUploadId = 'id?evil=1#frag&partNumber=99 with spaces';
        const seenRequests = stubMultipartRequests(
          requestStub,
          specialUploadId,
        );

        await transferManager.uploadFileInChunks(filePath, {
          uploadName: specialFileName,
          validation: false,
        });

        assert.strictEqual(seenRequests.length, 3);
        const [initiateReq, partReq, completeReq] = seenRequests;

        assert.strictEqual(initiateReq.method, 'POST');
        assert.strictEqual(initiateReq.url.endsWith('?uploads'), true);
        const initiateUrl = new URL(initiateReq.url);
        assert.strictEqual(
          initiateUrl.pathname,
          '/dir/sub%20folder/file%21%27%28%29%2A%3Fa%3D1%23frag%26b%3D2',
        );
        assert.strictEqual(initiateUrl.hash, '');
        assert.strictEqual(initiateUrl.search, '?uploads');
        assert.strictEqual(initiateUrl.searchParams.has('uploads'), true);
        assert.strictEqual(initiateUrl.searchParams.get('a'), null);

        assert.strictEqual(partReq.method, 'PUT');
        const partUrl = new URL(partReq.url);
        assert.strictEqual(
          partUrl.pathname,
          '/dir/sub%20folder/file%21%27%28%29%2A%3Fa%3D1%23frag%26b%3D2',
        );
        assert.strictEqual(partUrl.hash, '');
        assert.strictEqual(partUrl.searchParams.get('partNumber'), '1');
        assert.strictEqual(
          partUrl.searchParams.get('uploadId'),
          specialUploadId,
        );
        assert.strictEqual(partUrl.searchParams.get('evil'), null);

        assert.strictEqual(completeReq.method, 'POST');
        const completeUrl = new URL(completeReq.url);
        assert.strictEqual(
          completeUrl.pathname,
          '/dir/sub%20folder/file%21%27%28%29%2A%3Fa%3D1%23frag%26b%3D2',
        );
        assert.strictEqual(completeUrl.hash, '');
        assert.strictEqual(
          completeUrl.searchParams.get('uploadId'),
          specialUploadId,
        );
        assert.strictEqual(completeUrl.searchParams.get('partNumber'), null);
        assert.strictEqual(completeUrl.searchParams.get('evil'), null);
      });

      it('should encode special characters in fileName and uploadId on abort requests', async () => {
        const specialFileName = 'folder/sub file?x=1#frag&y=2';
        const specialUploadId = 'abort?x=1#frag&other=2 space';
        const seenRequests: Array<{method: string; url: string}> = [];

        requestStub.callsFake(async (opts: {method: string; url: string}) => {
          seenRequests.push({method: opts.method, url: opts.url});
          if (opts.method === 'PUT') {
            throw new Error('part upload failed');
          }
          return {data: '', headers: {}} as unknown as GaxiosResponse;
        });

        await assert.rejects(
          transferManager.uploadFileInChunks(filePath, {
            uploadName: specialFileName,
            uploadId: specialUploadId,
            validation: false,
          }),
          /part upload failed/,
        );

        assert.strictEqual(seenRequests.length, 2);
        const [partReq, abortReq] = seenRequests;
        assert.strictEqual(partReq.method, 'PUT');
        assert.strictEqual(abortReq.method, 'DELETE');

        const abortUrl = new URL(abortReq.url);
        assert.strictEqual(
          abortUrl.pathname,
          '/folder/sub%20file%3Fx%3D1%23frag%26y%3D2',
        );
        assert.strictEqual(abortUrl.hash, '');
        assert.strictEqual(
          abortUrl.searchParams.get('uploadId'),
          specialUploadId,
        );
        assert.strictEqual(abortUrl.searchParams.get('other'), null);
      });

      it('should encode %, %2e%2e/foo, and backslashes in object names', async () => {
        const customStorage = new Storage({
          apiEndpoint: 'http://localhost:4443',
          useAuthWithCustomEndpoint: true,
          retryOptions: {autoRetry: false},
        });
        customStorage.storageTransport.authClient = authClient;
        const customBucket = new Bucket(customStorage, 'my-bucket');
        const customTransferManager = new TransferManager(customBucket);

        const encodedCases = [
          {fileName: '100%done.txt', expectedPath: '/my-bucket/100%25done.txt'},
          {
            fileName: '%2e%2e/foo',
            expectedPath: '/my-bucket/%252e%252e/foo',
          },
          {
            fileName: 'dir\\file.txt',
            expectedPath: '/my-bucket/dir%5Cfile.txt',
          },
        ];
        for (const {fileName, expectedPath} of encodedCases) {
          const seenRequests = stubMultipartRequests(requestStub);
          await customTransferManager.uploadFileInChunks(filePath, {
            uploadName: fileName,
            validation: false,
          });
          assert.strictEqual(seenRequests.length, 3);
          for (const req of seenRequests) {
            assert.strictEqual(new URL(req.url).pathname, expectedPath);
          }
        }
      });

      it('should reject empty, dot-segment, and lone-surrogate object names before calling authClient.request', async () => {
        const customStorage = new Storage({
          apiEndpoint: 'http://localhost:4443',
          retryOptions: {autoRetry: false},
        });
        customStorage.storageTransport.authClient = authClient;
        const customBucket = new Bucket(customStorage, 'my-bucket');
        const customTransferManager = new TransferManager(customBucket);

        assert.throws(
          () => new XMLMultiPartUploadHelper(customBucket, ''),
          /Invalid file name: file name must be a non-empty string/,
        );
        assert.throws(
          () => new XMLMultiPartUploadHelper(customBucket, '\uD800'),
          /Invalid file name/,
        );

        for (const badFileName of [
          '.',
          '..',
          './foo',
          '../other-bucket/secret.txt',
          'a/../b',
        ]) {
          assert.throws(
            () => new XMLMultiPartUploadHelper(customBucket, badFileName),
            /XML multipart upload does not support "\." or "\.\." path segments; use bucket\.upload\(\) instead/,
          );
        }

        for (const badUploadName of ['..', 'a/../b']) {
          await assert.rejects(
            customTransferManager.uploadFileInChunks(filePath, {
              uploadName: badUploadName,
            }),
            /XML multipart upload does not support "\." or "\.\." path segments/,
          );
        }
        assert.strictEqual(requestStub.called, false);
      });

      it('should preserve leading and repeated slash segments safely in path-style mode', async () => {
        const customStorage = new Storage({
          apiEndpoint: 'http://127.0.0.1:9000',
          useAuthWithCustomEndpoint: true,
          retryOptions: {autoRetry: false},
        });
        customStorage.storageTransport.authClient = authClient;
        const customBucket = new Bucket(customStorage, 'my-bucket');
        const customTransferManager = new TransferManager(customBucket);

        const seenRequests = stubMultipartRequests(requestStub);

        await customTransferManager.uploadFileInChunks(filePath, {
          uploadName: '/leading//repeated.txt',
          validation: false,
        });

        assert.strictEqual(seenRequests.length, 3);
        for (const req of seenRequests) {
          const parsedUrl = new URL(req.url);
          assert.strictEqual(parsedUrl.origin, 'http://127.0.0.1:9000');
          assert.strictEqual(
            parsedUrl.pathname,
            '/my-bucket//leading//repeated.txt',
          );
        }
      });

      const pathStyleEndpoints = [
        {
          label: 'localhost emulator with http and port',
          apiEndpoint: 'http://localhost:4443',
          expectedOrigin: 'http://localhost:4443',
          expectedBasePath: '',
        },
        {
          label: 'IPv4 endpoint with http and port',
          apiEndpoint: 'http://127.0.0.1:9000',
          expectedOrigin: 'http://127.0.0.1:9000',
          expectedBasePath: '',
        },
        {
          label: 'IPv6 endpoint with http and port',
          apiEndpoint: 'http://[::1]:9000',
          expectedOrigin: 'http://[::1]:9000',
          expectedBasePath: '',
        },
        {
          label: 'custom domain endpoint with https and port',
          apiEndpoint: 'https://custom.gcs.internal:8443',
          expectedOrigin: 'https://custom.gcs.internal:8443',
          expectedBasePath: '',
        },
        {
          label: 'custom domain endpoint with base path',
          apiEndpoint: 'https://custom.gcs.internal:8443/gcs-proxy/',
          expectedOrigin: 'https://custom.gcs.internal:8443',
          expectedBasePath: '/gcs-proxy',
        },
      ];

      for (const {
        label,
        apiEndpoint,
        expectedOrigin,
        expectedBasePath,
      } of pathStyleEndpoints) {
        it(`should use path-style URLs preserving scheme, port, and base path for ${label}`, async () => {
          const customStorage = new Storage({
            apiEndpoint,
            useAuthWithCustomEndpoint: true,
            retryOptions: {autoRetry: false},
          });
          customStorage.storageTransport.authClient = authClient;
          const customBucket = new Bucket(customStorage, 'my.bucket_1-test');
          const customTransferManager = new TransferManager(customBucket);

          const seenRequests = stubMultipartRequests(requestStub);

          await customTransferManager.uploadFileInChunks(filePath, {
            uploadName: 'nested/sub folder/file name.txt',
            validation: false,
          });

          assert.strictEqual(seenRequests.length, 3);
          for (const req of seenRequests) {
            const parsedUrl = new URL(req.url);
            assert.strictEqual(parsedUrl.origin, expectedOrigin);
            assert.strictEqual(
              parsedUrl.pathname,
              `${expectedBasePath}/my.bucket_1-test/nested/sub%20folder/file%20name.txt`,
            );
          }
        });
      }

      it('should keep non-canonical default endpoints virtual-hosted', async () => {
        for (const nonCanonicalDefault of [
          'storage.googleapis.com',
          'https://storage.googleapis.com/',
        ]) {
          const storage = new Storage({
            apiEndpoint: nonCanonicalDefault,
            useAuthWithCustomEndpoint: true,
            retryOptions: {autoRetry: false},
          });
          storage.storageTransport.authClient = authClient;
          const seenRequests = stubMultipartRequests(requestStub);
          const tm = new TransferManager(new Bucket(storage, 'my-bucket'));

          await tm.uploadFileInChunks(filePath, {
            uploadName: 'folder/t.txt',
            validation: false,
          });

          assert.strictEqual(seenRequests.length, 3);
          for (const req of seenRequests) {
            const parsedUrl = new URL(req.url);
            assert.strictEqual(parsedUrl.protocol, 'https:');
            assert.strictEqual(
              parsedUrl.hostname,
              'my-bucket.storage.googleapis.com',
            );
            assert.strictEqual(parsedUrl.pathname, '/folder/t.txt');
          }
        }
      });

      it('should use path-style URLs when STORAGE_EMULATOR_HOST is configured', async () => {
        const originalEmulatorHost = process.env.STORAGE_EMULATOR_HOST;
        try {
          process.env.STORAGE_EMULATOR_HOST = 'http://localhost:9023';
          const emulatorStorage = new Storage({
            useAuthWithCustomEndpoint: true,
            retryOptions: {autoRetry: false},
          });
          emulatorStorage.storageTransport.authClient = authClient;
          const seenRequests = stubMultipartRequests(requestStub);
          const emulatorTm = new TransferManager(
            new Bucket(emulatorStorage, 'MyEmulatorBucket'),
          );

          await emulatorTm.uploadFileInChunks(filePath, {
            uploadName: 'obj.txt',
            validation: false,
          });

          assert.strictEqual(seenRequests.length, 3);
          for (const req of seenRequests) {
            const parsedUrl = new URL(req.url);
            assert.strictEqual(parsedUrl.origin, 'http://localhost:9023');
            assert.strictEqual(parsedUrl.pathname, '/MyEmulatorBucket/obj.txt');
          }
        } finally {
          if (originalEmulatorHost === undefined) {
            delete process.env.STORAGE_EMULATOR_HOST;
          } else {
            process.env.STORAGE_EMULATOR_HOST = originalEmulatorHost;
          }
        }
      });

      it('should use virtual-hosted URLs with exact hostname match for default and universe-domain endpoints', async () => {
        const universeDomain = 'example-universe.test';
        const universeAuthClient = new GoogleAuth({
          credentials: {
            type: 'service_account',
            client_email: 'test@example.iam.gserviceaccount.com',
            private_key: 'not-a-real-key',
            universe_domain: universeDomain,
          },
        });
        const universeRequestStub = sandbox.stub(universeAuthClient, 'request');
        stubMultipartRequests(universeRequestStub);

        const universeStorage = new Storage({
          universeDomain,
          retryOptions: {autoRetry: false},
        });
        universeStorage.storageTransport.authClient = universeAuthClient;
        const universeBucket = new Bucket(universeStorage, 'my.bucket_1-test');
        const universeTransferManager = new TransferManager(universeBucket);

        await universeTransferManager.uploadFileInChunks(filePath, {
          uploadName: 'folder/t.txt',
          validation: false,
        });

        assert.strictEqual(universeRequestStub.callCount, 3);
        for (const call of universeRequestStub.getCalls()) {
          const parsedUrl = new URL(String(call.args[0].url));
          assert.strictEqual(parsedUrl.protocol, 'https:');
          assert.strictEqual(
            parsedUrl.hostname,
            `my.bucket_1-test.storage.${universeDomain}`,
          );
          assert.strictEqual(parsedUrl.pathname, '/folder/t.txt');
        }
      });

      it('should preserve numeric UploadId values as strings', async () => {
        const seenRequests = stubMultipartRequests(requestStub, '00123');
        await transferManager.uploadFileInChunks(filePath, {
          uploadName: 'numeric-id.txt',
          validation: false,
        });

        assert.strictEqual(seenRequests.length, 3);
        assert.strictEqual(
          new URL(seenRequests[1].url).searchParams.get('uploadId'),
          '00123',
        );
        assert.strictEqual(
          new URL(seenRequests[2].url).searchParams.get('uploadId'),
          '00123',
        );
      });

      it('should reject malformed nested UploadId XML without sending a DELETE abort request', async () => {
        requestStub.resetHistory();
        requestStub.resolves({
          data: Buffer.from(
            '<InitiateMultipartUploadResult><UploadId><x/></UploadId></InitiateMultipartUploadResult>',
          ),
          headers: {},
        } as unknown as GaxiosResponse);

        await assert.rejects(
          transferManager.uploadFileInChunks(filePath, {
            validation: false,
          }),
          /Failed to parse UploadId from response/,
        );

        assert.strictEqual(requestStub.callCount, 1);
        assert.strictEqual(requestStub.firstCall.args[0].method, 'POST');
        assert.strictEqual(
          requestStub.getCalls().some(call => call.args[0].method === 'DELETE'),
          false,
        );
      });

      it('should preserve existing uploadId if initiateUpload fails to parse UploadId from response', async () => {
        requestStub.resolves({
          data: Buffer.from(
            '<InitiateMultipartUploadResult><UploadId><x/></UploadId></InitiateMultipartUploadResult>',
          ),
          headers: {},
        } as unknown as GaxiosResponse);

        const helper = new XMLMultiPartUploadHelper(
          bucket,
          'object.txt',
          'old-id',
        );
        await assert.rejects(
          helper.initiateUpload(),
          /Failed to parse UploadId/,
        );
        assert.strictEqual(helper.uploadId, 'old-id');
      });

      it('should reject non-HTTP(S) and credential-bearing apiEndpoint URLs before calling authClient.request', async () => {
        for (const badEndpoint of [
          'file:///tmp',
          'ftp://example.invalid',
          'https://user:pass@storage.googleapis.com',
        ]) {
          const badStorage = new Storage({
            apiEndpoint: badEndpoint,
            retryOptions: {autoRetry: false},
          });
          badStorage.storageTransport.authClient = authClient;
          const badBucket = new Bucket(badStorage, 'valid-bucket-1');
          const badTransferManager = new TransferManager(badBucket);

          await assert.rejects(
            badTransferManager.uploadFileInChunks(filePath),
            /Invalid API endpoint/,
          );
        }
        assert.strictEqual(requestStub.called, false);
      });

      it('should reject empty uploadId upfront with a plain Error before reading chunks', async () => {
        const upfrontErr = await transferManager
          .uploadFileInChunks(filePath, {
            uploadId: '',
            validation: false,
          })
          .then(
            () => assert.fail('Expected uploadFileInChunks to reject'),
            (err: Error) => err,
          );
        assert.strictEqual(upfrontErr.constructor, Error);
        assert.match(upfrontErr.message, /Invalid uploadId/);
        assert.strictEqual(readStreamSpy.called, false);
        assert.strictEqual(requestStub.called, false);
      });

      it('should reject missing uploadId and invalid partNumber values on helper methods before calling authClient.request', async () => {
        const helper = new XMLMultiPartUploadHelper(bucket, 'object.txt');
        await assert.rejects(
          helper.uploadPart(1, Buffer.from('a')),
          /Invalid uploadId/,
        );
        await assert.rejects(helper.completeUpload(), /Invalid uploadId/);
        await assert.rejects(helper.abortUpload(), /Invalid uploadId/);

        const helperWithId = new XMLMultiPartUploadHelper(
          bucket,
          'object.txt',
          'upload-123',
        );
        for (const invalidPart of [0, -1, 1.5, Number.NaN]) {
          await assert.rejects(
            helperWithId.uploadPart(invalidPart, Buffer.from('a')),
            /Invalid partNumber/,
          );
        }

        assert.strictEqual(requestStub.called, false);
      });

      it('should not expose XMLMultiPartUploadHelper from the package entrypoint', () => {
        assert.strictEqual(
          Object.prototype.hasOwnProperty.call(
            storageIndex,
            'XMLMultiPartUploadHelper',
          ),
          false,
        );
      });
    });

    describe('error augmentation', () => {
      const cpuStarvationHint =
        ' (Hint: This may be caused by severe CPU starvation or network throttling in constrained environments like Kubernetes.)';
      const tokenExpirationHint =
        ' (Hint: If this occurs intermittently under heavy load, check your container for CPU starvation which can cause tokens to expire in flight.)';

      it('should augment non-retryable 401 errors when bailing', async () => {
        const authError = new GaxiosError(
          'Invalid Credentials',
          {
            headers: new Headers(),
            url: new URL('https://storage.googleapis.com/test'),
          },
          {
            bodyUsed: true,
            config: {
              headers: new Headers(),
              url: new URL('https://storage.googleapis.com/test'),
            },
            data: {},
            headers: new Headers(),
            status: 401,
            statusText: 'Unauthorized',
          } as unknown as GaxiosResponse,
        );
        const authClient = new GoogleAuth({
          credentials: {
            type: 'service_account',
            client_email: 'test@example.iam.gserviceaccount.com',
            private_key: 'not-a-real-key',
          },
        });
        const requestStub = sandbox.stub(authClient, 'request');
        requestStub.rejects(authError);
        transferManager.bucket.storage.storageTransport.authClient = authClient;

        await assert.rejects(
          transferManager.uploadFileInChunks(filePath, {
            autoAbortFailure: false,
          }),
          (err: Error) => {
            assert.ok(err instanceof MultiPartUploadError);
            assert.strictEqual(
              err.message,
              `Invalid Credentials${tokenExpirationHint}`,
            );
            return true;
          },
        );
        assert.strictEqual(requestStub.calledOnce, true);
      });

      it('should augment retryable fetch timeout errors when throwing for retry', async () => {
        const cause = Object.assign(new Error('Connect Timeout Error'), {
          code: 'UND_ERR_CONNECT_TIMEOUT',
        });
        const fetchError = new (
          TypeError as unknown as new (
            message: string,
            options?: {cause?: unknown},
          ) => TypeError & {cause?: unknown}
        )('fetch failed', {cause});
        const retryableErrorFn = sandbox.stub().returns(true);
        transferManager.bucket.storage.retryOptions = {
          ...transferManager.bucket.storage.retryOptions,
          autoRetry: true,
          maxRetries: 1,
          maxRetryDelay: 0,
          retryableErrorFn,
        };
        const authClient = new GoogleAuth({
          credentials: {
            type: 'service_account',
            client_email: 'test@example.iam.gserviceaccount.com',
            private_key: 'not-a-real-key',
          },
        });
        const requestStub = sandbox.stub(authClient, 'request');
        requestStub.rejects(fetchError);
        transferManager.bucket.storage.storageTransport.authClient = authClient;

        await assert.rejects(
          transferManager.uploadFileInChunks(filePath, {
            autoAbortFailure: false,
          }),
          (err: Error) => {
            assert.ok(err instanceof MultiPartUploadError);
            assert.strictEqual(err.message, `fetch failed${cpuStarvationHint}`);
            return true;
          },
        );
        assert.strictEqual(retryableErrorFn.callCount, 2);
        assert.strictEqual(requestStub.callCount, 2);
      });
    });
  });
});
