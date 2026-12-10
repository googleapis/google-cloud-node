/*!
 * Copyright 2026 Google LLC. All Rights Reserved.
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
import * as vm from 'vm';
import {describe, it} from 'mocha';
import {isReadOnlyPropertyError} from 'google-test-utils';
import {
  buildCreateDatabaseStatement,
  buildDropTableStatement,
  hasProjectIdToken,
  isError,
  isPostgresDialect,
  isUuid,
  parseTableName,
  replaceProjectIdToken,
} from '../src/helper';
import {protos} from '@google-cloud/spanner-api';
import {grpc} from 'google-gax';
import {Stream} from 'stream';

describe('helper', () => {
  describe('replaceProjectIdToken', () => {
    const projectId = 'my-project-id';

    it('should replace placeholders in simple strings', () => {
      const input = 'projects/{{projectId}}/instances';
      const expected = 'projects/my-project-id/instances';
      assert.strictEqual(replaceProjectIdToken(input, projectId), expected);
    });

    it('should return non-placeholder strings as is', () => {
      const input = 'projects/fixed-project/instances';
      assert.strictEqual(replaceProjectIdToken(input, projectId), input);
    });

    it('should replace placeholders inside arrays', () => {
      const input = ['projects/{{projectId}}', 'fixed-string'];
      const expected = ['projects/my-project-id', 'fixed-string'];
      assert.deepStrictEqual(replaceProjectIdToken(input, projectId), expected);
    });

    it('should replace placeholders recursively in objects', () => {
      const input = {
        resource: 'projects/{{projectId}}/instances',
        config: {
          parent: 'projects/{{projectId}}',
        },
      };
      const expected = {
        resource: 'projects/my-project-id/instances',
        config: {
          parent: 'projects/my-project-id',
        },
      };
      assert.deepStrictEqual(replaceProjectIdToken(input, projectId), expected);
    });

    it('should completely skip recursive traversal for known user data keys', () => {
      const input = {
        session: 'projects/{{projectId}}/sessions',
        sql: 'SELECT * FROM Users WHERE parent = "{{projectId}}"',
        params: {
          id: '{{projectId}}',
          deep: {
            key: 'projects/{{projectId}}',
          },
        },
        mutations: [
          {
            insert: {
              table: 'Users',
              values: ['{{projectId}}'],
            },
          },
        ],
      };
      const expected = {
        session: 'projects/my-project-id/sessions',
        sql: 'SELECT * FROM Users WHERE parent = "{{projectId}}"', // sql key skipped
        params: {
          id: '{{projectId}}', // params key skipped
          deep: {
            key: 'projects/{{projectId}}',
          },
        },
        mutations: [
          // mutations key skipped
          {
            insert: {
              table: 'Users',
              values: ['{{projectId}}'],
            },
          },
        ],
      };
      assert.deepStrictEqual(replaceProjectIdToken(input, projectId), expected);
    });

    it('should return Buffers and Streams as-is', () => {
      const buffer = Buffer.from('test');
      const stream = new Stream();
      assert.strictEqual(replaceProjectIdToken(buffer, projectId), buffer);
      assert.strictEqual(replaceProjectIdToken(stream, projectId), stream);
    });

    it('should not throw when frozen object does not have a placeholder', () => {
      const frozenObj = Object.freeze({
        name: 'projects/fixed-project',
        fixed: 'no-placeholder',
        nested: Object.freeze({
          other: 'fixed-value',
        }),
      });

      assert.doesNotThrow(() => {
        replaceProjectIdToken(frozenObj, projectId);
      });
    });

    it('should throw if a frozen object contains a placeholder because mutation is illegal', () => {
      const frozenObj = Object.freeze({
        name: 'projects/{{projectId}}',
      });

      assert.throws(
        () => {
          replaceProjectIdToken(frozenObj, projectId);
        },
        err => isReadOnlyPropertyError(err, 'name'),
      );
    });

    it('should replace more than one {{projectId}}', () => {
      const input = 'A {{projectId}} M {{projectId}} Z';
      const expected = 'A my-project-id M my-project-id Z';
      assert.strictEqual(replaceProjectIdToken(input, projectId), expected);
    });

    it('should replace any {{projectId}} it finds (nested / complex tree)', () => {
      const input = {
        parent: 'A {{projectId}} Z',
        database: {
          parent: 'A {{projectId}} Z',
          baseConfig: 'projects/{{projectId}}/instanceConfigs/base-1',
          config: {
            name: 'A {{projectId}} Z',
          },
        },
        backup: [
          {
            name: 'A {{projectId}} Z',
            encryptionConfig: {
              kmsKeyName: 'A {{projectId}} Z',
            },
            database: [
              {
                session: 'A {{projectId}} Z',
                parent: {
                  name: 'A {{projectId}} Z',
                },
              },
            ],
          },
        ],
      };
      const expected = {
        parent: 'A my-project-id Z',
        database: {
          parent: 'A my-project-id Z',
          baseConfig: 'projects/my-project-id/instanceConfigs/base-1',
          config: {
            name: 'A my-project-id Z',
          },
        },
        backup: [
          {
            name: 'A my-project-id Z',
            encryptionConfig: {
              kmsKeyName: 'A my-project-id Z',
            },
            database: [
              {
                session: 'A my-project-id Z',
                parent: {
                  name: 'A my-project-id Z',
                },
              },
            ],
          },
        ],
      };
      assert.deepStrictEqual(replaceProjectIdToken(input, projectId), expected);
    });

    it('should not inject projectId into stream properties', () => {
      const transform = new Stream() as any;
      transform.prop = 'A {{projectId}} Z';

      const replaced = replaceProjectIdToken(transform, projectId);
      assert.deepStrictEqual(transform.prop, replaced.prop);
    });

    it('should throw MissingProjectIdError if projectId is falsy or is the placeholder itself', () => {
      const input = 'projects/{{projectId}}/instances';
      assert.throws(() => {
        replaceProjectIdToken(input, '');
      }, /Sorry, we cannot connect to Cloud Services/);

      assert.throws(() => {
        replaceProjectIdToken(input, '{{projectId}}');
      }, /Sorry, we cannot connect to Cloud Services/);
    });
  });

  describe('hasProjectIdToken', () => {
    it('should return true for strings containing placeholder', () => {
      assert.strictEqual(
        hasProjectIdToken('projects/{{projectId}}/instances'),
        true,
      );
      assert.strictEqual(hasProjectIdToken('{{projectId}}'), true);
      assert.strictEqual(
        hasProjectIdToken('prefix-{{projectId}}-suffix'),
        true,
      );
    });

    it('should return false for strings without placeholder', () => {
      assert.strictEqual(
        hasProjectIdToken('projects/my-project/instances'),
        false,
      );
      assert.strictEqual(hasProjectIdToken(''), false);
    });

    it('should return false for primitive non-string values', () => {
      assert.strictEqual(hasProjectIdToken(null), false);
      assert.strictEqual(hasProjectIdToken(undefined), false);
      assert.strictEqual(hasProjectIdToken(12345), false);
      assert.strictEqual(hasProjectIdToken(true), false);
      assert.strictEqual(hasProjectIdToken(false), false);
    });

    it('should return false for Buffers, Streams, and Dates', () => {
      const buffer = Buffer.from('projects/{{projectId}}');
      const stream = new Stream();
      Object.assign(stream, {session: 'projects/{{projectId}}'});
      const date = new Date();
      Object.assign(date, {session: 'projects/{{projectId}}'});

      assert.strictEqual(hasProjectIdToken(buffer), false);
      assert.strictEqual(hasProjectIdToken(stream), false);
      assert.strictEqual(hasProjectIdToken(date), false);
    });

    it('should return true for arrays containing placeholder', () => {
      assert.strictEqual(
        hasProjectIdToken(['normal-string', 'projects/{{projectId}}']),
        true,
      );
      assert.strictEqual(
        hasProjectIdToken([['nested', 'projects/{{projectId}}']]),
        true,
      );
    });

    it('should return false for arrays without placeholder', () => {
      assert.strictEqual(
        hasProjectIdToken(['normal-string', 'another-string']),
        false,
      );
      assert.strictEqual(hasProjectIdToken([]), false);
    });

    it('should return true for objects with placeholder in KEYS_TO_SCAN', () => {
      assert.strictEqual(
        hasProjectIdToken({session: 'projects/{{projectId}}/sessions/123'}),
        true,
      );
      assert.strictEqual(
        hasProjectIdToken({database: 'projects/{{projectId}}/databases/db'}),
        true,
      );
      assert.strictEqual(
        hasProjectIdToken({parent: 'projects/{{projectId}}'}),
        true,
      );
      assert.strictEqual(
        hasProjectIdToken({name: 'projects/{{projectId}}/instances/inst'}),
        true,
      );
      assert.strictEqual(
        hasProjectIdToken({instance: 'projects/{{projectId}}/instances/inst'}),
        true,
      );
      assert.strictEqual(
        hasProjectIdToken({backup: 'projects/{{projectId}}/backups/b1'}),
        true,
      );
      assert.strictEqual(
        hasProjectIdToken({
          config: {parent: 'projects/{{projectId}}'},
        }),
        true,
      );
      assert.strictEqual(
        hasProjectIdToken({
          encryptionConfig: {kmsKeyName: 'projects/{{projectId}}/keys/k1'},
        }),
        true,
      );
    });

    it('should return false for objects with placeholder only in non-scanned keys', () => {
      const input = {
        sql: 'SELECT * FROM users WHERE col = "{{projectId}}"',
        query: '{{projectId}}',
        params: {
          param1: '{{projectId}}',
          deep: {
            token: '{{projectId}}',
          },
        },
        mutations: [
          {
            insert: {
              table: 'users',
              values: ['{{projectId}}'],
            },
          },
        ],
      };

      assert.strictEqual(hasProjectIdToken(input), false);
    });

    it('should return false for objects without placeholder', () => {
      const input = {
        session: 'projects/my-project/sessions/123',
        database: 'projects/my-project/databases/db',
        parent: 'projects/my-project',
      };

      assert.strictEqual(hasProjectIdToken(input), false);
      assert.strictEqual(hasProjectIdToken({}), false);
    });
  });

  describe('isUuid', () => {
    it('should return true for valid UUIDs including nil and max UUIDs', () => {
      const validUuids = [
        '550e8400-e29b-11d4-a716-446655440000', // v1
        'f47ac10b-58cc-4372-a567-0e02b2c3d479', // v4
        '0192b1a0-7b2c-7d3e-8f01-23456789abcd', // v7
        '0192b1a0-7b2c-8d3e-bf01-23456789abcd', // v8
        '550E8400-E29B-41D4-A716-446655440000', // uppercase
        '00000000-0000-0000-0000-000000000000', // nil
        'ffffffff-ffff-ffff-ffff-ffffffffffff', // max
      ];
      for (const uuid of validUuids) {
        assert.strictEqual(isUuid(uuid), true, `expected ${uuid} to be valid`);
      }
    });

    it('should return false for non-UUID strings and non-string values', () => {
      const invalidValues: unknown[] = [
        '',
        '550e8400-e29b-41d4-a716-44665544000', // 35 chars
        '550e8400-e29b-41d4-a716-4466554400000', // 37 chars
        'not-a-uuid-at-all-but-36-chars-long!', // 36 chars, invalid
        '550e8400-e29b-01d4-a716-446655440000', // invalid version 0
        '550e8400-e29b-41d4-0716-446655440000', // invalid variant 0
        null,
        undefined,
        12345,
        {},
      ];
      for (const value of invalidValues) {
        assert.strictEqual(isUuid(value), false);
      }
    });
  });

  describe('isError', () => {
    it('should return true for same-realm and cross-realm Error instances', () => {
      assert.strictEqual(isError(new Error('err')), true);
      assert.strictEqual(isError(new TypeError('type err')), true);
      assert.strictEqual(isError(vm.runInNewContext('new Error("vm")')), true);
    });

    it('should return false for non-Error values', () => {
      assert.strictEqual(isError(null), false);
      assert.strictEqual(isError(undefined), false);
      assert.strictEqual(isError('error'), false);
      assert.strictEqual(isError({message: 'plain'}), false);
    });
  });

  describe('DDL identifier helpers', () => {
    const {DatabaseDialect} = protos.google.spanner.admin.database.v1;

    describe('isPostgresDialect', () => {
      it('should match numeric and string POSTGRESQL dialects only', () => {
        assert.strictEqual(isPostgresDialect(DatabaseDialect.POSTGRESQL), true);
        assert.strictEqual(isPostgresDialect('POSTGRESQL'), true);
        assert.strictEqual(
          isPostgresDialect(DatabaseDialect.GOOGLE_STANDARD_SQL),
          false,
        );
        assert.strictEqual(isPostgresDialect('GOOGLE_STANDARD_SQL'), false);
        assert.strictEqual(isPostgresDialect(undefined), false);
        assert.strictEqual(isPostgresDialect(null), false);
      });
    });

    describe('parseTableName', () => {
      it('should parse simple and schema-qualified table names', () => {
        assert.deepStrictEqual(parseTableName('table-name'), {
          schema: null,
          table: 'table-name',
        });
        assert.deepStrictEqual(parseTableName('my_schema.table-name'), {
          schema: 'my_schema',
          table: 'table-name',
        });
      });

      it('should reject empty, multi-dot, empty-segment, and control-char names', () => {
        for (const badName of [
          '',
          '.table',
          'schema.',
          'a.b.c',
          'table\nname',
          'table\0name',
        ]) {
          assert.throws(
            () => parseTableName(badName),
            (err: grpc.ServiceError) =>
              err.code === grpc.status.INVALID_ARGUMENT,
          );
        }
      });
    });

    describe('buildDropTableStatement', () => {
      it('should build quoted statements for GoogleSQL, PostgreSQL, and unspecified dialects', () => {
        assert.strictEqual(
          buildDropTableStatement(null, 'table-name', 'GOOGLE_STANDARD_SQL'),
          'DROP TABLE `table-name`',
        );
        assert.strictEqual(
          buildDropTableStatement(
            'my_schema',
            'table-name',
            'GOOGLE_STANDARD_SQL',
          ),
          'DROP TABLE `my_schema`.`table-name`',
        );
        // Preserves schema when dialect is unspecified.
        assert.strictEqual(
          buildDropTableStatement('my_schema', 'table-name', undefined),
          'DROP TABLE `my_schema`.`table-name`',
        );
        assert.strictEqual(
          buildDropTableStatement(
            'my_schema',
            'table-name',
            DatabaseDialect.POSTGRESQL,
          ),
          'DROP TABLE "my_schema"."table-name"',
        );
      });

      it('should reject backticks and backslashes in GoogleSQL identifiers', () => {
        for (const [schema, table] of [
          ['target_tbl` --', 'tmp'],
          [null, 'tbl` --'],
          [null, 'tbl\\name'],
        ] as Array<[string | null, string]>) {
          assert.throws(
            () => buildDropTableStatement(schema, table, 'GOOGLE_STANDARD_SQL'),
            (err: grpc.ServiceError) =>
              err.code === grpc.status.INVALID_ARGUMENT,
          );
        }
      });

      it('should escape embedded double quotes in PostgreSQL identifiers', () => {
        assert.strictEqual(
          buildDropTableStatement(
            'tenant_a',
            'tmp", "target_tbl" --',
            'POSTGRESQL',
          ),
          'DROP TABLE "tenant_a"."tmp"", ""target_tbl"" --"',
        );
      });

      it('should reject empty or control-character identifiers when called directly', () => {
        for (const [schema, table, dialect] of [
          [null, '', 'GOOGLE_STANDARD_SQL'],
          [null, 'tbl\nname', 'GOOGLE_STANDARD_SQL'],
          [null, 'tbl\0name', 'POSTGRESQL'],
          ['bad\rschema', 'tbl', 'POSTGRESQL'],
        ] as Array<
          [string | null, string, 'GOOGLE_STANDARD_SQL' | 'POSTGRESQL']
        >) {
          assert.throws(
            () => buildDropTableStatement(schema, table, dialect),
            (err: grpc.ServiceError) =>
              err.code === grpc.status.INVALID_ARGUMENT,
          );
        }
      });
    });

    describe('buildCreateDatabaseStatement', () => {
      it('should build quoted statements for valid database IDs and paths', () => {
        assert.strictEqual(
          buildCreateDatabaseStatement('clean-db'),
          'CREATE DATABASE `clean-db`',
        );
        assert.strictEqual(
          buildCreateDatabaseStatement(
            'projects/p/instances/i/databases/clean_db1',
            'POSTGRESQL',
          ),
          'CREATE DATABASE "clean_db1"',
        );
        assert.strictEqual(
          buildCreateDatabaseStatement('clean-db', DatabaseDialect.POSTGRESQL),
          'CREATE DATABASE "clean-db"',
        );
      });

      it('should reject invalid or injected database IDs', () => {
        for (const badName of [
          '',
          'a',
          'a'.repeat(31),
          'UpperCase',
          '1starts-with-digit',
          'ends-with-hyphen-',
          "demo_db` OPTIONS (version_retention_period = '1h') --",
          'demo_pg" OWNER "other',
          'projects/p/instances/i/databases/',
          'projects/p\n/instances/i/databases/clean-db',
        ]) {
          assert.throws(
            () => buildCreateDatabaseStatement(badName),
            (err: grpc.ServiceError) =>
              err.code === grpc.status.INVALID_ARGUMENT,
          );
        }
      });
    });
  });
});
