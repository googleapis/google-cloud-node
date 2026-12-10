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

import assert from 'assert';
import {afterEach, beforeEach, describe, it} from 'mocha';
import {
  Compute,
  DEFAULT_UNIVERSE,
  OAuth2Client,
  PassThroughClient,
} from 'google-auth-library';
import {
  toCamelCase as snakeToCamelCase,
  camelToSnakeCase,
  toLowerCamelCase,
  makeUUID,
  getProtoNameFromFullName,
  decodeProtobufAny,
  decodeAnyProtosInArray,
  ignoredClientHeaderTokens,
  resolveUniverseDomain,
  shouldSkipUniverseValidation,
} from '../../src/util';
import {
  checkTracingEnabled,
  checkLoggingEnabled,
} from '../../src/observability/util';
import {CallSettings} from '../../src/gax';
import * as protobuf from 'protobufjs';
import protosJson from '../../protos/status.json';

const PROTOS = protobuf.Root.fromJSON(protosJson);

describe('util.ts', () => {
  it('camelToSnakeCase', () => {
    assert.strictEqual(camelToSnakeCase('test'), 'test');
    assert.strictEqual(camelToSnakeCase('test123'), 'test123');
    assert.strictEqual(camelToSnakeCase('testAbc'), 'test_abc');
    assert.strictEqual(camelToSnakeCase('testAbcDef'), 'test_abc_def');
    assert.strictEqual(camelToSnakeCase('IPProtocol'), 'I_p_protocol');
    assert.strictEqual(camelToSnakeCase('iPProtocol'), 'i_p_protocol');
    assert.strictEqual(camelToSnakeCase('a.1'), 'a.1');
    assert.strictEqual(camelToSnakeCase('abc.1Foo'), 'abc.1_foo');
    assert.strictEqual(camelToSnakeCase('abc.foo'), 'abc.foo');
    assert.strictEqual(camelToSnakeCase('a.1B'), 'a.1_b');
    assert.strictEqual(
      camelToSnakeCase('somethingABCDEValue`'),
      'something_a_b_c_d_e_value',
    );
  });

  it('snakeToCamelCase', () => {
    assert.strictEqual(snakeToCamelCase('test'), 'test');
    assert.strictEqual(snakeToCamelCase('test123'), 'test123');
    assert.strictEqual(snakeToCamelCase('test_abc'), 'testAbc');
    assert.strictEqual(snakeToCamelCase('test_abc_def'), 'testAbcDef');
    assert.strictEqual(snakeToCamelCase('I_p_protocol'), 'IPProtocol');
    assert.strictEqual(snakeToCamelCase('a.1'), 'a.1');
    assert.strictEqual(snakeToCamelCase('abc.1_foo'), 'abc.1Foo');
    assert.strictEqual(snakeToCamelCase('abc.foo'), 'abc.foo');
    assert.strictEqual(snakeToCamelCase('a.1_b'), 'a.1B');
    assert.strictEqual(
      snakeToCamelCase('something_abcde_value'),
      'somethingAbcdeValue',
    );
  });

  it('toLowerCamelCase', () => {
    assert.strictEqual(toLowerCamelCase('test'), 'test');
    assert.strictEqual(toLowerCamelCase('test123'), 'test123');
    assert.strictEqual(toLowerCamelCase('test_abc'), 'testAbc');
    assert.strictEqual(toLowerCamelCase('test_abc_def'), 'testAbcDef');
    assert.strictEqual(toLowerCamelCase('I_p_protocol'), 'iPProtocol');
    assert.strictEqual(toLowerCamelCase('a.1'), 'a.1');
    assert.strictEqual(toLowerCamelCase('abc.1_foo'), 'abc.1Foo');
    assert.strictEqual(toLowerCamelCase('abc.foo'), 'abc.foo');
    assert.strictEqual(toLowerCamelCase('a.1_b'), 'a.1B');
    assert.strictEqual(
      toLowerCamelCase('something_abcde_value'),
      'somethingAbcdeValue',
    );
    assert.strictEqual(
      toLowerCamelCase('PascalCaseString'),
      'pascalCaseString',
    );
    assert.strictEqual(
      toLowerCamelCase('PascalCASEString'),
      'pascalCaseString',
    );
  });

  it('returns UUID', () => {
    assert.match(makeUUID(), /[a-z0-9-]{36}/);
  });

  it('test getProtoNameFromFullName success', () => {
    const fullName = 'type.googleapis.com/google.rpc.Help';
    assert.strictEqual(getProtoNameFromFullName(fullName), 'google.rpc.Help');
  });

  it('test getProtoNameFromFullName fail due to incompatible/wrong fullName', () => {
    const fullName = 'wrongfullname';
    assert.throws(
      () => getProtoNameFromFullName(fullName),
      new Error("Can't get proto name"),
    );
  });

  const makeErrorInfoProtoAsBuffer = (): Buffer => {
    const errorInfo: object = {
      '@type': 'type.googleapis.com/google.rpc.ErrorInfo',
      reason: 'SERVICE_DISABLED',
    };
    const errorInfoType: protobuf.Type = PROTOS.lookupType(
      'google.rpc.ErrorInfo',
    );
    return errorInfoType.encode(errorInfo).finish() as Buffer;
  };

  it('test decodeProtobufAny success', () => {
    const anyProtoType: protobuf.Type = PROTOS.lookupType(
      'google.protobuf.Any',
    );
    const anyProto: protobuf.Message<{}> = anyProtoType.create({
      type_url: 'type.googleapis.com/google.rpc.ErrorInfo',
      value: makeErrorInfoProtoAsBuffer(),
    });
    assert.strictEqual(
      JSON.stringify(decodeProtobufAny(anyProto, anyProtoType)),
      JSON.stringify({reason: 'SERVICE_DISABLED'}),
    );
  });

  it('test decodeProtobufAny fails due to Any missing type_url', () => {
    const anyProtoType: protobuf.Type = PROTOS.lookupType(
      'google.protobuf.Any',
    );
    const anyProto: protobuf.Message<{}> = anyProtoType.create({
      value: makeErrorInfoProtoAsBuffer(),
    });
    assert.throws(
      () => decodeProtobufAny(anyProto, anyProtoType),
      new Error('Any type_url is not set'),
    );
  });

  it('test decodeProtobufAny fails due to proto not found', () => {
    const anyProtoType: protobuf.Type = PROTOS.lookupType(
      'google.protobuf.Any',
    );
    const anyProto: protobuf.Message<{}> = anyProtoType.create({
      type_url: 'type.googleapis.com/google.showcase.v1beta1.PoetryError',
      value: makeErrorInfoProtoAsBuffer(),
    });
    assert.throws(
      () => decodeProtobufAny(anyProto, anyProtoType),
      new Error('no such type: google.showcase.v1beta1.PoetryError'),
    );
  });

  it('test decodeAnyProtosInArray success', () => {
    const anyProtoType: protobuf.Type = PROTOS.lookupType(
      'google.protobuf.Any',
    );

    const anyProtoErrorInfo: protobuf.Message<{}> = anyProtoType.create({
      type_url: 'type.googleapis.com/google.rpc.ErrorInfo',
      value: makeErrorInfoProtoAsBuffer(),
    });

    assert.strictEqual(
      JSON.stringify(decodeAnyProtosInArray([anyProtoErrorInfo], anyProtoType)),
      JSON.stringify([{reason: 'SERVICE_DISABLED'}]),
    );
  });

  it('test decodeAnyProtosInArray success ignore any error decoding', () => {
    const anyProtoType: protobuf.Type = PROTOS.lookupType(
      'google.protobuf.Any',
    );
    const anyProtoErrorInfo: protobuf.Message<{}> = anyProtoType.create({
      type_url: 'type.googleapis.com/google.rpc.ErrorInfo',
      value: makeErrorInfoProtoAsBuffer(),
    });
    const wrongAnyProto: protobuf.Message<{}> = anyProtoType.create({
      type_url: 'type.googleapis.com/google.showcase.v1beta1.PoetryError',
      value: makeErrorInfoProtoAsBuffer(),
    });

    assert.strictEqual(
      JSON.stringify(
        decodeAnyProtosInArray(
          [anyProtoErrorInfo, wrongAnyProto],
          anyProtoType,
        ),
      ),
      JSON.stringify([{reason: 'SERVICE_DISABLED'}]),
    );
  });

  describe('checkTracingEnabled', () => {
    afterEach(() => {
      delete process.env.GOOGLE_SDK_NODE_ENABLE_TRACING;
    });

    const mockSettings = new CallSettings({
      enableTelemetryTracing: true,
    });

    it('returns true when settings are configured with enableTelemetryTracing', () => {
      assert.strictEqual(checkTracingEnabled(mockSettings), true);
    });

    it('returns false when enableTelemetryTracing is false on settings', () => {
      const disabledSettings = new CallSettings({
        enableTelemetryTracing: false,
      });
      assert.strictEqual(checkTracingEnabled(disabledSettings), false);
    });

    it('returns false when enableTelemetryTracing is not set on settings', () => {
      const noTracingSettings = new CallSettings({});
      assert.strictEqual(checkTracingEnabled(noTracingSettings), false);
    });

    it('returns false when settings is undefined', () => {
      assert.strictEqual(checkTracingEnabled(undefined), false);
    });

    it('returns true when GOOGLE_SDK_NODE_ENABLE_TRACING=true and the client option is not set', () => {
      process.env.GOOGLE_SDK_NODE_ENABLE_TRACING = 'true';
      assert.strictEqual(checkTracingEnabled(new CallSettings({})), true);
    });

    it('returns true when GOOGLE_SDK_NODE_ENABLE_TRACING=true even if settings is undefined', () => {
      process.env.GOOGLE_SDK_NODE_ENABLE_TRACING = 'true';
      assert.strictEqual(checkTracingEnabled(), true);
    });

    it('accepts GOOGLE_SDK_NODE_ENABLE_TRACING case-insensitively', () => {
      process.env.GOOGLE_SDK_NODE_ENABLE_TRACING = 'TRUE';
      assert.strictEqual(checkTracingEnabled(new CallSettings({})), true);
    });

    it('returns false when GOOGLE_SDK_NODE_ENABLE_TRACING=false overrides the client option', () => {
      process.env.GOOGLE_SDK_NODE_ENABLE_TRACING = 'false';
      assert.strictEqual(checkTracingEnabled(mockSettings), false);
    });

    it('returns false when GOOGLE_SDK_NODE_ENABLE_TRACING=0 overrides the client option', () => {
      process.env.GOOGLE_SDK_NODE_ENABLE_TRACING = '0';
      assert.strictEqual(checkTracingEnabled(mockSettings), false);
    });

    it('returns true when GOOGLE_SDK_NODE_ENABLE_TRACING=true overrides enableTelemetryTracing=false on client settings', () => {
      process.env.GOOGLE_SDK_NODE_ENABLE_TRACING = 'true';
      const disabledSettings = new CallSettings({
        enableTelemetryTracing: false,
      });
      assert.strictEqual(checkTracingEnabled(disabledSettings), true);
    });

    it('returns true when GOOGLE_SDK_NODE_ENABLE_TRACING=1 overrides enableTelemetryTracing=false on client settings', () => {
      process.env.GOOGLE_SDK_NODE_ENABLE_TRACING = '1';
      const disabledSettings = new CallSettings({
        enableTelemetryTracing: false,
      });
      assert.strictEqual(checkTracingEnabled(disabledSettings), true);
    });

    it('falls back to the client option when GOOGLE_SDK_NODE_ENABLE_TRACING is empty or whitespace', () => {
      process.env.GOOGLE_SDK_NODE_ENABLE_TRACING = '';
      assert.strictEqual(checkTracingEnabled(mockSettings), true);

      process.env.GOOGLE_SDK_NODE_ENABLE_TRACING = '   ';
      assert.strictEqual(checkTracingEnabled(mockSettings), true);
    });

    it('treats an unrecognized GOOGLE_SDK_NODE_ENABLE_TRACING value as disabled', () => {
      process.env.GOOGLE_SDK_NODE_ENABLE_TRACING = 'yes';
      assert.strictEqual(checkTracingEnabled(mockSettings), false);

      process.env.GOOGLE_SDK_NODE_ENABLE_TRACING = 'foo';
      assert.strictEqual(checkTracingEnabled(mockSettings), false);
    });

    it('does not throw when process is undefined, as in a browser', () => {
      const globals = globalThis as {process?: NodeJS.Process};
      const originalProcess = globals.process;
      // The result is captured and `process` restored before asserting,
      // because mocha and assert need `process` themselves.
      let result: boolean | undefined;
      let thrown: unknown;
      delete globals.process;
      try {
        result = checkTracingEnabled(mockSettings);
      } catch (e) {
        thrown = e;
      } finally {
        globals.process = originalProcess;
      }
      assert.strictEqual(thrown, undefined);
      assert.strictEqual(result, true);
    });
  });

  describe('checkLoggingEnabled', () => {
    afterEach(() => {
      delete process.env.GOOGLE_SDK_NODE_LOGGING;
      delete process.env.GOOGLE_SDK_NODE_CLIENT_SERVICE;
      delete process.env.GCP_CLIENT_SERVICE;
      delete process.env.GOOGLE_SDK_NODE_ARTIFACT;
      delete process.env.GCP_ARTIFACT;
    });

    const mockSettings = new CallSettings({
      enableTelemetryLogging: true,
    });

    const storageSettings = new CallSettings({
      apiName: 'google.cloud.storage.v1.Storage',
    });

    it('returns true when settings have enableTelemetryLogging', () => {
      assert.strictEqual(checkLoggingEnabled(mockSettings), true);
    });

    it('returns true when settings.otherArgs have enableTelemetryLogging', () => {
      const otherArgsSettings = new CallSettings({
        otherArgs: {enableTelemetryLogging: true},
      });
      assert.strictEqual(checkLoggingEnabled(otherArgsSettings), true);
    });

    it('returns false when enableTelemetryLogging is false or not set on settings and env var is not set', () => {
      const disabledSettings = new CallSettings({
        enableTelemetryLogging: false,
      });
      assert.strictEqual(checkLoggingEnabled(disabledSettings), false);
      assert.strictEqual(checkLoggingEnabled(new CallSettings({})), false);
      assert.strictEqual(checkLoggingEnabled(undefined), false);
    });

    it('returns true when GOOGLE_SDK_NODE_LOGGING has wildcard *, all, or true tokens (including trimmed or comma-separated)', () => {
      for (const value of [
        'true',
        'all',
        '*',
        ' true ',
        ' all ',
        'foo,true',
        'foo, all',
      ]) {
        process.env.GOOGLE_SDK_NODE_LOGGING = value;
        assert.strictEqual(
          checkLoggingEnabled(storageSettings),
          true,
          `expected ${JSON.stringify(value)} to enable storage`,
        );
        assert.strictEqual(
          checkLoggingEnabled(new CallSettings({})),
          true,
          `expected ${JSON.stringify(value)} to enable default namespace`,
        );
        assert.strictEqual(
          checkLoggingEnabled(),
          true,
          `expected ${JSON.stringify(value)} to enable undefined settings`,
        );
      }
    });

    it('matches comma-separated and wildcard namespace filters identically to DebugLogBackendBase.compileFilters()', () => {
      const secretManagerSettings = new CallSettings({
        apiName: 'google.cloud.secretmanager.v1.SecretManagerService',
      });

      process.env.GOOGLE_SDK_NODE_LOGGING = 'storage';
      assert.strictEqual(checkLoggingEnabled(storageSettings), true);
      assert.strictEqual(checkLoggingEnabled(new CallSettings({})), false);

      process.env.GOOGLE_SDK_NODE_LOGGING = 'auth,STORAGE,bigquery';
      assert.strictEqual(checkLoggingEnabled(storageSettings), true);

      process.env.GOOGLE_SDK_NODE_LOGGING = 'auth,stor*';
      assert.strictEqual(checkLoggingEnabled(storageSettings), true);

      process.env.GOOGLE_SDK_NODE_LOGGING = 'auth,bigquery';
      assert.strictEqual(checkLoggingEnabled(storageSettings), false);

      // Trims whitespace around comma-separated tokens and ignores empty tokens, matching DebugLogBackendBase.compileFilters().
      process.env.GOOGLE_SDK_NODE_LOGGING = 'storage, secretmanager';
      assert.strictEqual(checkLoggingEnabled(storageSettings), true);
      assert.strictEqual(checkLoggingEnabled(secretManagerSettings), true);

      process.env.GOOGLE_SDK_NODE_LOGGING = ' , storage , , ';
      assert.strictEqual(checkLoggingEnabled(storageSettings), true);
      assert.strictEqual(checkLoggingEnabled(secretManagerSettings), false);
      assert.strictEqual(checkLoggingEnabled(new CallSettings({})), false);

      // Rejects empty/whitespace-only filters and values that DebugLogBackendBase.compileFilters() does not alias to '*'.
      for (const dropped of ['1', 'TRUE', 'ALL', '', '   ', ',', ' , , ']) {
        process.env.GOOGLE_SDK_NODE_LOGGING = dropped;
        assert.strictEqual(
          checkLoggingEnabled(storageSettings),
          false,
          `expected ${JSON.stringify(dropped)} to return false`,
        );
      }

      process.env.GOOGLE_SDK_NODE_LOGGING = 'google-gax';
      assert.strictEqual(checkLoggingEnabled(new CallSettings({})), true);
      assert.strictEqual(checkLoggingEnabled(), true);
      assert.strictEqual(checkLoggingEnabled(storageSettings), false);

      process.env.GOOGLE_SDK_NODE_CLIENT_SERVICE = 'custom.svc';
      process.env.GOOGLE_SDK_NODE_LOGGING = 'custom.svc';
      assert.strictEqual(checkLoggingEnabled(storageSettings), true);
      process.env.GOOGLE_SDK_NODE_LOGGING = 'customXsvc';
      assert.strictEqual(checkLoggingEnabled(storageSettings), false);
    });

    it('gives explicit enableTelemetryLogging precedence over GOOGLE_SDK_NODE_LOGGING', () => {
      const disabledStorageSettings = new CallSettings({
        apiName: 'google.cloud.storage.v1.Storage',
        enableTelemetryLogging: false,
      });

      // Explicit enableTelemetryLogging: false suppresses matching GOOGLE_SDK_NODE_LOGGING filters.
      for (const value of ['true', 'all', '*', 'auth,storage']) {
        process.env.GOOGLE_SDK_NODE_LOGGING = value;
        assert.strictEqual(checkLoggingEnabled(disabledStorageSettings), false);
      }

      // Explicit enableTelemetryLogging: true stays enabled even when GOOGLE_SDK_NODE_LOGGING targets another namespace or is false/unset.
      for (const value of ['spanner', 'auth', 'false', '0', '', '   ']) {
        process.env.GOOGLE_SDK_NODE_LOGGING = value;
        assert.strictEqual(checkLoggingEnabled(mockSettings), true);
      }

      // false, 0, and non-matching filters remain disabled when client option is unset or false.
      for (const value of ['false', '0', 'yes']) {
        process.env.GOOGLE_SDK_NODE_LOGGING = value;
        assert.strictEqual(checkLoggingEnabled(disabledStorageSettings), false);
        assert.strictEqual(checkLoggingEnabled(storageSettings), false);
      }
    });

    it('does not throw when process is undefined, as in a browser', () => {
      const globals = globalThis as {process?: NodeJS.Process};
      const originalProcess = globals.process;
      let enabledResult: boolean | undefined;
      let unsetResult: boolean | undefined;
      let thrown: unknown;
      delete globals.process;
      try {
        enabledResult = checkLoggingEnabled(mockSettings);
        unsetResult = checkLoggingEnabled(storageSettings);
      } catch (e) {
        thrown = e;
      } finally {
        globals.process = originalProcess;
      }
      assert.strictEqual(thrown, undefined);
      assert.strictEqual(enabledResult, true);
      assert.strictEqual(unsetResult, false);
    });
  });

  describe('ignoredClientHeaderTokens', () => {
    it('defines ignoredClientHeaderTokens containing ignored client header tokens', () => {
      assert(Array.isArray(ignoredClientHeaderTokens));
      assert(ignoredClientHeaderTokens.includes('gl-node'));
      assert(ignoredClientHeaderTokens.includes('gax'));
      assert(ignoredClientHeaderTokens.includes('gapic'));
    });
  });

  describe('universe domain helpers', () => {
    let savedUniverseEnv: string | undefined;

    beforeEach(() => {
      savedUniverseEnv = process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
    });

    afterEach(() => {
      if (savedUniverseEnv === undefined) {
        delete process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN;
      } else {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = savedUniverseEnv;
      }
    });

    describe('resolveUniverseDomain', () => {
      it('prefers explicit option over env var and falls back to DEFAULT_UNIVERSE', () => {
        assert.strictEqual(resolveUniverseDomain(), DEFAULT_UNIVERSE);

        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env.example.com';
        assert.strictEqual(resolveUniverseDomain(), 'env.example.com');
        assert.strictEqual(
          resolveUniverseDomain('opt.example.com'),
          'opt.example.com',
        );
        assert.strictEqual(
          resolveUniverseDomain(undefined, 'alt.example.com'),
          'alt.example.com',
        );
      });

      it('accepts matching arguments and rejects conflicting arguments', () => {
        assert.strictEqual(
          resolveUniverseDomain('example.com', 'example.com'),
          'example.com',
        );
        assert.throws(
          () => resolveUniverseDomain('a.example.com', 'b.example.com'),
          /Please set either universe_domain or universeDomain, but not both\./,
        );
      });

      it('rejects empty option strings while treating empty env var as unset', () => {
        assert.throws(
          () => resolveUniverseDomain(''),
          /The universe domain cannot be empty\./,
        );
        assert.throws(
          () => resolveUniverseDomain(undefined, ''),
          /The universe domain cannot be empty\./,
        );

        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = '';
        assert.strictEqual(resolveUniverseDomain(), DEFAULT_UNIVERSE);
      });

      it('rejects null in either argument without falling back to env var', () => {
        process.env.GOOGLE_CLOUD_UNIVERSE_DOMAIN = 'env.example.com';
        assert.throws(
          () => resolveUniverseDomain(null as unknown as string),
          /The universe domain cannot be empty\./,
        );
        assert.throws(
          () => resolveUniverseDomain(undefined, null as unknown as string),
          /The universe domain cannot be empty\./,
        );
      });

      it('returns DEFAULT_UNIVERSE when global process is undefined', () => {
        const descriptor = Object.getOwnPropertyDescriptor(
          globalThis,
          'process',
        );
        Object.defineProperty(globalThis, 'process', {
          value: undefined,
          configurable: true,
          writable: true,
        });
        try {
          assert.strictEqual(resolveUniverseDomain(), DEFAULT_UNIVERSE);
        } finally {
          if (descriptor) {
            Object.defineProperty(globalThis, 'process', descriptor);
          }
        }
      });
    });

    describe('shouldSkipUniverseValidation', () => {
      it('returns true for Compute, PassThroughClient, and cross-copy equivalents', () => {
        assert.strictEqual(shouldSkipUniverseValidation(new Compute()), true);
        assert.strictEqual(
          shouldSkipUniverseValidation(new PassThroughClient()),
          true,
        );
        assert.strictEqual(
          shouldSkipUniverseValidation({constructor: {name: 'Compute'}}),
          true,
        );
        assert.strictEqual(
          shouldSkipUniverseValidation({
            constructor: {name: 'PassThroughClient'},
          }),
          true,
        );
      });

      it('returns false for other credentials and nullish values', () => {
        assert.strictEqual(
          shouldSkipUniverseValidation(new OAuth2Client()),
          false,
        );
        assert.strictEqual(
          shouldSkipUniverseValidation({constructor: {name: 'OAuth2Client'}}),
          false,
        );
        assert.strictEqual(shouldSkipUniverseValidation(null), false);
        assert.strictEqual(shouldSkipUniverseValidation(undefined), false);
      });
    });
  });
});
