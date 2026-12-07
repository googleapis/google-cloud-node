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
import {resolveDsn} from '../../src/lib/config.js';

describe('resolveDsn', () => {
  const origEnv = {...process.env};

  beforeEach(() => {
    delete process.env.GOOGLE_CLOUD_PROJECT;
  });

  afterEach(() => {
    delete process.env.GOOGLE_CLOUD_PROJECT;
    Object.assign(process.env, origEnv);
  });

  it('should resolve standard Spanner DSN string directly', () => {
    const dsn = resolveDsn('projects/p/instances/i/databases/d');
    assert.strictEqual(dsn, 'projects/p/instances/i/databases/d');
  });

  it('should pass postgres connection URL straight through for Go driver extraction', () => {
    const url =
      'postgresql://user:pass@localhost:5432/projects/p/instances/i/databases/d?param=val';
    const dsn = resolveDsn(url);
    assert.strictEqual(dsn, url);
  });

  it('should construct DSN from config object parts', () => {
    const dsn = resolveDsn({
      project: 'p',
      instance: 'i',
      database: 'd',
    });
    assert.strictEqual(dsn, 'projects/p/instances/i/databases/d');
  });

  it('should prioritize explicit cfg.project over process.env.GOOGLE_CLOUD_PROJECT', () => {
    process.env.GOOGLE_CLOUD_PROJECT = 'env-project';
    const dsn = resolveDsn({
      project: 'explicit-project',
      instance: 'i',
      database: 'd',
    });
    assert.strictEqual(
      dsn,
      'projects/explicit-project/instances/i/databases/d',
    );
  });

  it('should prepend custom host and port to resource path', () => {
    const dsn = resolveDsn({
      project: 'p',
      instance: 'i',
      database: 'd',
      host: 'localhost',
      port: 9010,
    });
    assert.strictEqual(
      dsn,
      'localhost:9010/projects/p/instances/i/databases/d',
    );
  });

  it('should prepend custom host without port to resource path', () => {
    const dsn = resolveDsn({
      project: 'p',
      instance: 'i',
      database: 'd',
      host: 'spanner.googleapis.com',
    });
    assert.strictEqual(
      dsn,
      'spanner.googleapis.com/projects/p/instances/i/databases/d',
    );
  });

  it('should return empty string for invalid/incomplete configurations on Node object level', () => {
    delete process.env.GOOGLE_CLOUD_PROJECT;
    assert.strictEqual(resolveDsn({database: 'd'}), '');
    assert.strictEqual(resolveDsn({}), '');
  });

  describe('environment variables', () => {
    const origEnv = {...process.env};

    beforeEach(() => {
      delete process.env.GOOGLE_CLOUD_PROJECT;
    });

    afterEach(() => {
      delete process.env.GOOGLE_CLOUD_PROJECT;
      Object.assign(process.env, origEnv);
    });

    it('should fall back to GOOGLE_CLOUD_PROJECT if project is missing in config object', () => {
      process.env.GOOGLE_CLOUD_PROJECT = 'gcp-project';

      const dsn = resolveDsn({
        instance: 'i',
        database: 'd',
      });
      assert.strictEqual(dsn, 'projects/gcp-project/instances/i/databases/d');
    });
  });

  describe('structured config validation', () => {
    const envKeys = [
      'GCLOUD_PROJECT',
      'GOOGLE_CLOUD_PROJECT',
      'SPANNER_PROJECT',
      'SPANNER_INSTANCE',
      'SPANNER_DATABASE',
    ] as const;
    const savedEnv: Record<string, string | undefined> = {};

    beforeEach(() => {
      for (const key of envKeys) {
        savedEnv[key] = process.env[key];
        delete process.env[key];
      }
    });

    afterEach(() => {
      for (const key of envKeys) {
        if (savedEnv[key] === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = savedEnv[key];
        }
      }
    });

    it('should accept valid domain-scoped projects, DEFAULT_PROJECT_ID, underscores in database/host, IPv4, and numeric string or null ports', () => {
      assert.strictEqual(
        resolveDsn({
          project: 'example.com:my-project-1',
          instance: 'my-instance-1',
          database: 'my_database-1',
          host: '127.0.0.1',
          port: 9010,
        }),
        '127.0.0.1:9010/projects/example.com:my-project-1/instances/my-instance-1/databases/my_database-1',
      );
      assert.strictEqual(
        resolveDsn({
          project: 'DEFAULT_PROJECT_ID',
          instance: 'inst',
          database: 'db',
          host: 'spanner_emulator',
          port: '9010' as unknown as number,
        }),
        'spanner_emulator:9010/projects/DEFAULT_PROJECT_ID/instances/inst/databases/db',
      );
      assert.strictEqual(
        resolveDsn({
          project: 'p',
          instance: 'i',
          database: 'd',
          host: 'localhost',
          port: null as unknown as number,
        }),
        'localhost/projects/p/instances/i/databases/d',
      );
      assert.strictEqual(
        resolveDsn({
          project: 'p',
          instance: 'i',
          database: 'd',
          host: '',
        }),
        'projects/p/instances/i/databases/d',
      );
    });

    it('should leave raw connectionString with parameters untouched', () => {
      const raw =
        'projects/p/instances/i/databases/d;usePlainText=true;disableRouteToLeader=true';
      assert.strictEqual(resolveDsn({connectionString: raw}), raw);
    });

    it('should reject disallowed characters in database, instance, and project', () => {
      const invalidIds = [
        'mydb;usePlainText=true',
        'mydb?endpoint=example.com:443',
        'mydb;credentials=/path/to/file',
        'mydb;databaseRole=custom',
        'mydb#fragment',
        'mydb with spaces',
        'mydb\n;usePlainText=true',
        'mydb\r\n',
        'mydb\0',
      ];
      for (const value of invalidIds) {
        assert.throws(
          () => resolveDsn({project: 'p', instance: 'i', database: value}),
          /Invalid Spanner database ID/,
        );
        assert.throws(
          () => resolveDsn({project: 'p', instance: value, database: 'd'}),
          /Invalid Spanner instance ID/,
        );
        assert.throws(
          () => resolveDsn({project: value, instance: 'i', database: 'd'}),
          /Invalid Spanner project ID/,
        );
      }
    });

    it('should reject "/" separators in project, instance, and database', () => {
      assert.throws(
        () =>
          resolveDsn({
            project:
              'other/instances/other-i/databases/other-d;usePlainText=true;x=',
            instance: 'i',
            database: 'd',
          }),
        /Invalid Spanner project ID/,
      );
      assert.throws(
        () =>
          resolveDsn({
            project: 'p',
            instance: 'other/databases/other-d;usePlainText=true;x=',
            database: 'd',
          }),
        /Invalid Spanner instance ID/,
      );
      assert.throws(
        () =>
          resolveDsn({
            project: 'p',
            instance: 'i',
            database: 'other/db',
          }),
        /Invalid Spanner database ID/,
      );
    });

    it('should reject invalid host values including IPv6 and single-char hosts', () => {
      const badHosts = [
        'example.com/projects/p/instances/i/databases/d;usePlainText=true;x=',
        'localhost:9010;usePlainText=true',
        'localhost?foo=bar',
        'localhost#frag',
        'local host',
        'localhost\n',
        '::1',
        '[::1]',
        '[::1/other]',
        'a',
        'http://localhost',
      ];
      for (const host of badHosts) {
        assert.throws(
          () => resolveDsn({project: 'p', instance: 'i', database: 'd', host}),
          /Invalid Spanner host/,
        );
      }
    });

    it('should reject invalid port values', () => {
      const badPorts: unknown[] = [
        0,
        -1,
        65536,
        1.5,
        Number.NaN,
        Infinity,
        '',
        '0',
        '65536',
        ' 9010 ',
        '9010/other',
      ];
      for (const port of badPorts) {
        assert.throws(
          () =>
            resolveDsn({
              project: 'p',
              instance: 'i',
              database: 'd',
              host: 'localhost',
              port: port as number,
            }),
          /Invalid Spanner port/,
        );
      }
    });

    it('should reject invalid values from environment variable fallbacks', () => {
      process.env.GOOGLE_CLOUD_PROJECT = 'p/instances/other/databases/other;x=';
      assert.throws(
        () => resolveDsn({instance: 'i', database: 'd'}),
        /Invalid Spanner project ID/,
      );

      process.env.GOOGLE_CLOUD_PROJECT = 'p';
      process.env.SPANNER_INSTANCE = 'i;usePlainText=true';
      assert.throws(
        () => resolveDsn({database: 'd'}),
        /Invalid Spanner instance ID/,
      );

      process.env.SPANNER_INSTANCE = 'i';
      process.env.SPANNER_DATABASE = 'd;endpoint=example.com:443';
      assert.throws(() => resolveDsn({}), /Invalid Spanner database ID/);
    });
  });
});
