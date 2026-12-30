/* eslint-disable @typescript-eslint/no-explicit-any */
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
import assert from 'assert';
import {describe, it, beforeEach, afterEach} from 'mocha';
import * as sinon from 'sinon';
import * as SO from '../../src/nodejs-common/service-object.js';
import {util} from '../../src/nodejs-common/util.js';
import {ServiceObject} from '../../src/nodejs-common/service-object.js';
import {Bucket, File, Storage} from '../../src/index.js';
import {StorageTransport} from '../../src/storage-transport.js';
import {GaxiosError, GaxiosOptionsPrepared, GaxiosResponse} from 'gaxios';
import {GoogleAuth, PassThroughClient} from 'google-auth-library';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type FakeServiceObject = any;
describe('ServiceObject', () => {
  let serviceObject: SO.ServiceObject<FakeServiceObject, SO.BaseMetadata>;
  const sandbox = sinon.createSandbox();
  const storageTransport = sandbox.createStubInstance(StorageTransport);

  const CONFIG = {
    baseUrl: 'base-url',
    parent: {},
    id: 'id',
    createMethod: util.noop,
    storageTransport,
  };

  beforeEach(() => {
    serviceObject = new ServiceObject(CONFIG);
  });

  afterEach(() => {
    sandbox.restore();
  });

  describe('instantiation', () => {
    it('should create an empty metadata object', () => {
      assert.deepStrictEqual(serviceObject.metadata, {});
    });

    it('should localize the baseUrl', () => {
      assert.strictEqual(serviceObject.baseUrl, CONFIG.baseUrl);
    });

    it('should localize the parent instance', () => {
      assert.strictEqual(serviceObject.parent, CONFIG.parent);
    });

    it('should localize the ID', () => {
      assert.strictEqual(serviceObject.id, CONFIG.id);
    });

    it('should clear out methods that are not asked for', () => {
      const config = {
        ...CONFIG,
        methods: {
          create: true,
        },
      };
      const serviceObject = new ServiceObject(config);
      assert.strictEqual(typeof serviceObject.create, 'function');
      assert.strictEqual(serviceObject.delete, undefined);
    });

    it('should always expose the request method', () => {
      const methods = {};
      const config = {...CONFIG, methods};
      const serviceObject = new ServiceObject(config);
      assert.strictEqual(
        typeof serviceObject.storageTransport.makeRequest,
        'function',
      );
    });
  });

  describe('create', () => {
    it('should call createMethod', done => {
      const config = {...CONFIG, createMethod};
      const options = {};

      function createMethod(
        id: string,
        options_: {},
        callback: (err: Error | null, a: {}, b: {}) => void,
      ) {
        assert.strictEqual(id, config.id);
        assert.strictEqual(options_, options);
        callback(null, {}, {}); // calls done()
      }

      const serviceObject = new ServiceObject(config);
      serviceObject.create(options, done);
    });

    it('should not require options', async done => {
      const config = {...CONFIG, createMethod};

      function createMethod(id: string, options: Function, callback: Function) {
        assert.strictEqual(id, config.id);
        assert.strictEqual(typeof options, 'function');
        assert.strictEqual(callback, undefined);
        options(null, {}, {}); // calls done()
      }

      const serviceObject = new ServiceObject(config);
      await serviceObject.create(done);
    });

    it('should update id with metadata id', async () => {
      const config = {...CONFIG, createMethod};
      const options = {};

      function createMethod(
        id: string,
        options_: {},
        callback: (err: Error | null, a: {}, b: {}) => void,
      ) {
        assert.strictEqual(id, config.id);
        assert.strictEqual(options_, options);
        callback(null, {metadata: {id: 14}}, {});
      }

      const serviceObject = new ServiceObject(config);
      await serviceObject.create(options);
      assert.strictEqual(serviceObject.id, 14);
    });

    it('should pass error to callback', done => {
      const config = {...CONFIG, createMethod};
      const options = {};
      const error = new Error('Error.');
      const apiResponse = {};
      function createMethod(id: string, options_: {}, callback: Function) {
        callback(error, null, apiResponse);
      }

      const serviceObject = new ServiceObject(config);
      serviceObject.create(options, (err, instance, apiResponse_) => {
        assert.strictEqual(err, error);
        assert.strictEqual(instance, null);
        assert.strictEqual(apiResponse_, apiResponse);
        done();
      });
    });

    it('should return instance and apiResponse to callback', async () => {
      const config = {...CONFIG, createMethod};
      const options = {};
      const apiResponse = {};
      function createMethod(id: string, options_: {}, callback: Function) {
        callback(null, {}, apiResponse);
      }

      const serviceObject = new ServiceObject(config);
      const [instance_, apiResponse_] = await serviceObject.create(options);
      assert.strictEqual(instance_, serviceObject);
      assert.strictEqual(apiResponse_, apiResponse);
    });

    it('should assign metadata', async () => {
      const config = {...CONFIG, createMethod};
      const options = {};
      const instance = {
        metadata: {},
      };
      function createMethod(id: string, options_: {}, callback: Function) {
        callback(null, instance, {});
      }
      const serviceObject = new ServiceObject(config);
      const [instance_] = await serviceObject.create(options);
      assert.strictEqual(instance_.metadata, instance.metadata);
    });

    it('should execute callback with any amount of arguments', done => {
      const config = {...CONFIG, createMethod};
      const options = {};

      const args = ['a', 'b', 'c', 'd', 'e', 'f'];

      function createMethod(id: string, options_: {}, callback: Function) {
        callback(...args);
      }

      const serviceObject = new ServiceObject(config);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      serviceObject.create(options, (...args: any[]) => {
        assert.deepStrictEqual([].slice.call(args), args);
        done();
      });
    });
  });

  describe('delete', () => {
    before(() => {
      sandbox.restore();
    });

    it('should make the correct request', done => {
      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(reqOpts.method, 'DELETE');
          assert.strictEqual(reqOpts.url, 'base-url/id');
          done();
          return Promise.resolve();
        });
      serviceObject.delete(assert.ifError);
    });

    it('should accept options', done => {
      const options = {queryOptionProperty: true};
      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.deepStrictEqual(reqOpts.queryParameters, options);
          done();
          return Promise.resolve();
        });
      serviceObject.delete(options, assert.ifError);
    });

    it('should respect ignoreNotFound option', done => {
      const options = {ignoreNotFound: true};
      const error = new GaxiosError('404', {} as GaxiosOptionsPrepared);
      error.status = 404;
      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          callback(error);
          return Promise.resolve();
        });
      serviceObject.delete(options, (err, apiResponse_) => {
        assert.ifError(err);
        assert.strictEqual(apiResponse_, undefined);
        done();
      });
    });

    it('should respect ignoreNotFound option when 404 is on err.code', async () => {
      const response = {status: 404} as GaxiosResponse;
      const error = new GaxiosError('404', {} as GaxiosOptionsPrepared);
      error.code = 404;
      assert.strictEqual(error.status, undefined);

      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          callback(error, null, response);
          return Promise.resolve();
        });

      const [apiResponse] = await serviceObject.delete({ignoreNotFound: true});
      assert.strictEqual(apiResponse, response);
    });

    it('should respect ignoreNotFound option when 404 is on err.response.status', async () => {
      const response = {status: 404} as GaxiosResponse;
      const error = new GaxiosError('404', {} as GaxiosOptionsPrepared);
      error.response = response;
      assert.strictEqual(error.status, undefined);

      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          callback(error, null, response);
          return Promise.resolve();
        });

      const [apiResponse] = await serviceObject.delete({ignoreNotFound: true});
      assert.strictEqual(apiResponse, response);
    });

    it('should respect ignoreNotFound option when 404 is a numeric string on err.code', async () => {
      const response = {status: 404} as GaxiosResponse;
      const error = new GaxiosError('404', {} as GaxiosOptionsPrepared);
      error.code = '404';
      assert.strictEqual(error.status, undefined);

      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          callback(error, null, response);
          return Promise.resolve();
        });

      const [apiResponse] = await serviceObject.delete({ignoreNotFound: true});
      assert.strictEqual(apiResponse, response);
    });

    it('should propagate 404 on err.code when ignoreNotFound is omitted', async () => {
      const response = {status: 404} as GaxiosResponse;
      const error = new GaxiosError('404', {} as GaxiosOptionsPrepared);
      error.code = 404;
      assert.strictEqual(error.status, undefined);

      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          callback(error, null, response);
          return Promise.resolve();
        });

      await assert.rejects(
        () => serviceObject.delete(),
        err => err === error,
      );
    });

    it('should propagate 404 on err.response.status when ignoreNotFound is false', async () => {
      const response = {status: 404} as GaxiosResponse;
      const error = new GaxiosError('404', {} as GaxiosOptionsPrepared);
      error.response = response;
      assert.strictEqual(error.status, undefined);

      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          callback(error, null, response);
          return Promise.resolve();
        });

      await assert.rejects(
        () => serviceObject.delete({ignoreNotFound: false}),
        err => err === error,
      );
    });

    it('should prefer err.response.status over err.code when both are set (404 vs 500)', async () => {
      const response = {status: 404} as GaxiosResponse;
      const error = new GaxiosError('404', {} as GaxiosOptionsPrepared);
      error.response = response;
      error.code = 500;
      assert.strictEqual(error.status, undefined);

      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          callback(error, null, response);
          return Promise.resolve();
        });

      const [apiResponse] = await serviceObject.delete({ignoreNotFound: true});
      assert.strictEqual(apiResponse, response);
    });

    it('should prefer err.response.status over err.code when both are set (500 vs 404)', async () => {
      const response = {status: 500} as GaxiosResponse;
      const error = new GaxiosError('500', {} as GaxiosOptionsPrepared);
      error.response = response;
      error.code = 404;
      assert.strictEqual(error.status, undefined);

      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          callback(error, null, response);
          return Promise.resolve();
        });

      await assert.rejects(
        () => serviceObject.delete({ignoreNotFound: true}),
        err => err === error,
      );
    });

    it('should prefer err.status over err.code when err.response is undefined (404 vs 500)', async () => {
      const response = {status: 404} as GaxiosResponse;
      const error = new GaxiosError('404', {} as GaxiosOptionsPrepared);
      error.status = 404;
      error.code = 500;
      assert.strictEqual(error.response, undefined);

      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          callback(error, null, response);
          return Promise.resolve();
        });

      const [apiResponse] = await serviceObject.delete({ignoreNotFound: true});
      assert.strictEqual(apiResponse, response);
    });

    it('should prefer err.status over err.code when err.response is undefined (500 vs 404)', async () => {
      const response = {status: 500} as GaxiosResponse;
      const error = new GaxiosError('500', {} as GaxiosOptionsPrepared);
      error.status = 500;
      error.code = 404;
      assert.strictEqual(error.response, undefined);

      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          callback(error, null, response);
          return Promise.resolve();
        });

      await assert.rejects(
        () => serviceObject.delete({ignoreNotFound: true}),
        err => err === error,
      );
    });

    it('should prefer err.response.status over err.status when both are set', async () => {
      const response = {status: 404} as GaxiosResponse;
      const error = new GaxiosError('404', {} as GaxiosOptionsPrepared);
      error.response = response;
      error.status = 500;

      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          callback(error, null, response);
          return Promise.resolve();
        });

      const [apiResponse] = await serviceObject.delete({ignoreNotFound: true});
      assert.strictEqual(apiResponse, response);
    });
    it('should propagate other then 404 error', done => {
      const options = {ignoreNotFound: true};
      const error = new GaxiosError('406', {} as GaxiosOptionsPrepared);
      error.status = 406;
      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          callback(error);
          return Promise.resolve();
        });
      serviceObject.delete(options, (err, apiResponse_) => {
        assert.strictEqual(err, error);
        assert.strictEqual(apiResponse_, undefined);
        done();
      });
    });

    it('should not pass ignoreNotFound to request', done => {
      const options = {ignoreNotFound: true};
      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.strictEqual(
            reqOpts.queryParameters!.ignoreNotFound,
            undefined,
          );
          done();
          return Promise.resolve();
        });
      serviceObject.delete(options, assert.ifError);
    });

    it('should not require a callback', () => {
      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsArgWith(1, null, null, {});
      assert.doesNotThrow(() => {
        void serviceObject.delete();
      });
    });

    it('should execute with correct arguments', done => {
      const error = new Error('🦃');
      const serviceObject = new ServiceObject(CONFIG);
      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((_reqOpts, callback) => {
          callback(error);
          return Promise.resolve();
        });
      serviceObject.delete((err, apiResponse_) => {
        assert.strictEqual(err, error);
        assert.strictEqual(apiResponse_, undefined);
        done();
      });
    });
  });

  describe('exists', () => {
    it('should call get', async done => {
      sandbox.stub(serviceObject, 'get').callsFake(() => done());
      await serviceObject.exists(() => {});
    });

    it('should accept options', done => {
      const options = {queryOptionProperty: true};
      sandbox.stub(serviceObject, 'get').callsFake((reqOpts, callback) => {
        assert.deepStrictEqual(reqOpts, options);
        done();
        callback(null);
      });
      serviceObject.exists(options, assert.ifError);
    });

    it('should execute callback with false if 404', async done => {
      const error = new GaxiosError('404', {} as GaxiosOptionsPrepared);
      error.status = 404;
      sandbox.stub(serviceObject, 'get').callsArgWith(1, error);
      await serviceObject.exists((err: Error, exists: boolean) => {
        assert.ifError(err);
        assert.strictEqual(exists, false);
        done();
      });
    });

    it('should resolve false if 404 is on err.code', async () => {
      const error = new GaxiosError('404', {} as GaxiosOptionsPrepared);
      error.code = 404;
      assert.strictEqual(error.status, undefined);
      sandbox.stub(serviceObject, 'get').callsArgWith(1, error);
      const [exists] = await serviceObject.exists();
      assert.strictEqual(exists, false);
    });

    it('should resolve false if 404 is on err.response.status', async () => {
      const error = new GaxiosError('404', {} as GaxiosOptionsPrepared);
      error.response = {status: 404} as GaxiosResponse;
      assert.strictEqual(error.status, undefined);
      sandbox.stub(serviceObject, 'get').callsArgWith(1, error);
      const [exists] = await serviceObject.exists();
      assert.strictEqual(exists, false);
    });

    it('should resolve false if 404 is a numeric string on err.code', async () => {
      const error = new GaxiosError('404', {} as GaxiosOptionsPrepared);
      error.code = '404';
      assert.strictEqual(error.status, undefined);
      sandbox.stub(serviceObject, 'get').callsArgWith(1, error);
      const [exists] = await serviceObject.exists();
      assert.strictEqual(exists, false);
    });

    it('should propagate error if err.code is a non-numeric string', async () => {
      const error = new GaxiosError('network', {} as GaxiosOptionsPrepared);
      error.code = 'ECONNRESET';
      assert.strictEqual(error.status, undefined);
      sandbox.stub(serviceObject, 'get').callsArgWith(1, error);
      await assert.rejects(
        () => serviceObject.exists(),
        err => err === error,
      );
    });

    it('should execute callback with error if not 404', async done => {
      const error = new GaxiosError('500', {} as GaxiosOptionsPrepared);
      error.status = 500;
      sandbox.stub(serviceObject, 'get').callsArgWith(1, error);
      await serviceObject.exists((err: Error, exists: boolean) => {
        assert.strictEqual(err, error);
        assert.strictEqual(exists, undefined);
        done();
      });
    });

    it('should execute callback with true if no error', async done => {
      sandbox.stub(serviceObject, 'get').callsArgWith(1, null);
      await serviceObject.exists((err: Error, exists: boolean) => {
        assert.ifError(err);
        assert.strictEqual(exists, true);
        done();
      });
    });
  });

  describe('get', () => {
    it('should get the metadata', done => {
      sandbox.stub(serviceObject, 'getMetadata').callsFake(() => {
        done();
      });

      serviceObject.get(assert.ifError);
    });

    it('should accept options', done => {
      const options = {};
      sandbox.stub(serviceObject, 'getMetadata').callsFake(options_ => {
        assert.deepStrictEqual(options, options_);
        done();
      });
      serviceObject.exists(options, assert.ifError);
    });

    it('handles not getting a config', done => {
      sandbox.stub(serviceObject, 'getMetadata').callsFake(() => {
        done();
      });
      serviceObject.get(assert.ifError);
    });

    it('should execute callback with error & metadata', done => {
      const error = new GaxiosError('Error.', {} as GaxiosOptionsPrepared);
      const metadata = {} as SO.BaseMetadata;
      sandbox
        .stub<any, any>(serviceObject, 'getMetadata')
        .callsFake((opts, callback) => {
          (callback as SO.MetadataCallback<SO.BaseMetadata>)!(error, metadata);
          done();
        });

      serviceObject.get((err, instance, metadata_) => {
        assert.strictEqual(err, error);
        assert.strictEqual(instance, null);
        assert.strictEqual(metadata_, metadata);
        done();
      });
    });

    it('should execute callback with metadata', done => {
      const metadata = {} as SO.BaseMetadata;
      sandbox
        .stub<any, any>(serviceObject, 'getMetadata')
        .callsFake((opts, callback) => {
          (callback as SO.MetadataCallback<SO.BaseMetadata>)!(null, metadata);
        });

      serviceObject.get((err, metadata) => {
        assert.ifError(err);
        assert.strictEqual(metadata, metadata);
        done();
      });
    });

    describe('autoCreate', () => {
      let AUTO_CREATE_CONFIG: {};

      const ERROR = new GaxiosError('bad', {} as GaxiosOptionsPrepared);
      ERROR.status = 404;
      const METADATA = {} as SO.BaseMetadata;

      beforeEach(() => {
        AUTO_CREATE_CONFIG = {
          autoCreate: true,
        };

        sandbox
          .stub<any, any>(serviceObject, 'getMetadata')
          .callsFake((opts, callback) => {
            (callback as SO.MetadataCallback<SO.BaseMetadata>)!(
              ERROR,
              METADATA,
            );
          });
      });

      it('should keep the original options intact', () => {
        const expectedConfig = Object.assign({}, AUTO_CREATE_CONFIG);
        serviceObject.get(AUTO_CREATE_CONFIG, () => {});
        assert.deepStrictEqual(AUTO_CREATE_CONFIG, expectedConfig);
      });

      it('should not auto create if there is no create method', done => {
        (serviceObject as FakeServiceObject).create = undefined;

        serviceObject.get(AUTO_CREATE_CONFIG, err => {
          assert.strictEqual(err, ERROR);
          done();
        });
      });

      it('should pass config to create if it was provided', done => {
        const expectedConfig = {maxResults: 5} as SO.GetConfig;
        const config = {...AUTO_CREATE_CONFIG, ...expectedConfig};

        sandbox.stub(serviceObject, 'create').callsFake(config_ => {
          assert.deepStrictEqual(config_, expectedConfig);
          done();
        });
        serviceObject.get(config, assert.ifError);
      });

      it('should pass only a callback to create if no config', done => {
        sandbox.stub(serviceObject, 'create').callsArgWith(0, null);
        serviceObject.get(AUTO_CREATE_CONFIG, done);
      });

      it('should auto create when 404 is on err.code', done => {
        const error = new GaxiosError('bad', {} as GaxiosOptionsPrepared);
        error.code = 404;
        assert.strictEqual(error.status, undefined);
        (serviceObject.getMetadata as sinon.SinonStub).restore();
        sandbox
          .stub<any, any>(serviceObject, 'getMetadata')
          .callsFake((_opts, callback) => {
            (callback as SO.MetadataCallback<SO.BaseMetadata>)!(
              error,
              METADATA,
            );
          });
        sandbox.stub(serviceObject, 'create').callsArgWith(0, null);
        serviceObject.get(AUTO_CREATE_CONFIG, done);
      });

      it('should auto create when 404 is on err.response.status', done => {
        const error = new GaxiosError('bad', {} as GaxiosOptionsPrepared);
        error.response = {status: 404} as GaxiosResponse;
        assert.strictEqual(error.status, undefined);
        (serviceObject.getMetadata as sinon.SinonStub).restore();
        sandbox
          .stub<any, any>(serviceObject, 'getMetadata')
          .callsFake((_opts, callback) => {
            (callback as SO.MetadataCallback<SO.BaseMetadata>)!(
              error,
              METADATA,
            );
          });
        sandbox.stub(serviceObject, 'create').callsArgWith(0, null);
        serviceObject.get(AUTO_CREATE_CONFIG, done);
      });

      describe('error', () => {
        it('should execute callback with error', done => {
          const error = new Error('Error.');

          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (sandbox.stub(serviceObject, 'create') as any).callsFake(
            (optsOrCb: {}, cb: Function) => {
              const callback = typeof optsOrCb === 'function' ? optsOrCb : cb;
              sandbox.stub(serviceObject, 'get').callsFake((cfg, callback) => {
                assert.deepStrictEqual(cfg, {});
                callback!(null); // done()
              });
              callback!(error, null, {});
            },
          );

          serviceObject.get(AUTO_CREATE_CONFIG, err => {
            assert.strictEqual(err, error);
            done();
          });
        });

        it('should refresh the metadata after a 409', done => {
          const error = new GaxiosError('errrr', {} as GaxiosOptionsPrepared);
          error.status = 409;
          sandbox.stub(serviceObject, 'create').callsFake(callback => {
            sandbox.stub(serviceObject, 'get').callsFake((cfgOrCb, cb) => {
              const config = typeof cfgOrCb === 'object' ? cfgOrCb : {};
              const callback = typeof cfgOrCb === 'function' ? cfgOrCb : cb;
              assert.deepStrictEqual(config, {});
              callback!(null); // done()
            });
            callback(error, null, undefined);
          });
          serviceObject.get(AUTO_CREATE_CONFIG, done);
        });

        it('should refresh the metadata after a 409 on err.code', done => {
          const error = new GaxiosError('errrr', {} as GaxiosOptionsPrepared);
          error.code = 409;
          assert.strictEqual(error.status, undefined);
          sandbox.stub(serviceObject, 'create').callsFake(callback => {
            sandbox.stub(serviceObject, 'get').callsFake((cfgOrCb, cb) => {
              const config = typeof cfgOrCb === 'object' ? cfgOrCb : {};
              const callback = typeof cfgOrCb === 'function' ? cfgOrCb : cb;
              assert.deepStrictEqual(config, {});
              callback!(null); // done()
            });
            callback(error, null, undefined);
          });
          serviceObject.get(AUTO_CREATE_CONFIG, done);
        });
      });
    });
  });

  describe('404 handling with injected authClient (gaxios v7 error shape)', () => {
    it('should handle 404s across delete, exists, and get when err.status is undefined', async () => {
      let createCalls = 0;
      const realTransport = new StorageTransport({
        apiEndpoint: 'https://storage.googleapis.com',
        baseUrl: 'https://storage.googleapis.com/storage/v1',
        packageJson: {name: '@google-cloud/storage', version: '9.0.0'},
        projectId: 'test-project',
        retryOptions: {autoRetry: false},
        scopes: [],
        authClient: {
          getProjectId: async () => 'test-project',
          request: async () => {
            const err = Object.assign(new Error('Not Found'), {
              code: 404,
              response: {
                status: 404,
                data: {error: {code: 404, message: 'Not Found'}},
              },
            });
            throw err;
          },
        } as any,
      });

      const obj = new ServiceObject({
        baseUrl: '/b',
        id: 'missing-bucket',
        parent: {},
        storageTransport: realTransport,
        createMethod: (_id: string, cb: Function) => {
          createCalls++;
          cb(null, {metadata: {id: 'missing-bucket'}}, {status: 200});
        },
      });

      const [delResp] = await obj.delete({ignoreNotFound: true});
      assert.strictEqual(delResp.status, 404);

      const [exists] = await obj.exists();
      assert.strictEqual(exists, false);

      const [created] = await obj.get({autoCreate: true});
      assert.strictEqual(created, obj);
      assert.strictEqual(createCalls, 1);
    });
  });

  describe('getMetadata', () => {
    it('should make the correct request', async done => {
      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(function (
          this: SO.ServiceObject<FakeServiceObject, SO.BaseMetadata>,
          reqOpts,
          callback,
        ) {
          assert.strictEqual(this, serviceObject.storageTransport);
          assert.strictEqual(reqOpts.url, 'base-url/id');
          done();
          callback!(null);
          return Promise.resolve();
        });
      await serviceObject.getMetadata(() => {});
    });

    it('should accept options', done => {
      const options = {queryOptionProperty: true};
      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.deepStrictEqual(reqOpts.queryParameters, options);
          done();
          return Promise.resolve();
        });
      serviceObject.getMetadata(options, assert.ifError);
    });

    it('should execute callback with error & apiResponse', async () => {
      const error = new GaxiosError('ಠ_ಠ', {} as GaxiosOptionsPrepared);
      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(error);
          return Promise.resolve();
        });
      await serviceObject.getMetadata((err: Error, metadata: {}) => {
        assert.strictEqual(err, error);
        assert.strictEqual(metadata, undefined);
      });
    });

    it('should update metadata', async () => {
      const apiResponse = {};
      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .resolves(apiResponse);
      await serviceObject.getMetadata((err: Error) => {
        assert.ifError(err);
        assert.deepStrictEqual(serviceObject.metadata, apiResponse);
      });
    });

    it('should execute callback with metadata & API response', async () => {
      const apiResponse = {};
      const requestResponse = {body: apiResponse};
      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(null, apiResponse, requestResponse);
          return Promise.resolve();
        });
      await serviceObject.getMetadata((err: Error, metadata: {}) => {
        assert.ifError(err);
        assert.strictEqual(metadata, apiResponse);
      });
    });
  });

  describe('setMetadata', () => {
    it('should make the correct request', done => {
      const metadata = {metadataProperty: true};
      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(function (
          this: SO.ServiceObject<FakeServiceObject, SO.BaseMetadata>,
          reqOpts,
          callback,
        ) {
          const body = JSON.parse(reqOpts.body);
          assert.strictEqual(this, serviceObject.storageTransport);
          assert.strictEqual(reqOpts.method, 'PATCH');
          assert.strictEqual(reqOpts.url, 'base-url/id');
          assert.deepStrictEqual(body, metadata);
          done();
          callback!(null);
          return Promise.resolve();
        });
      void serviceObject.setMetadata(metadata, () => {});
    });

    it('should accept options', done => {
      const metadata = {};
      const options = {queryOptionProperty: true};
      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake(reqOpts => {
          assert.deepStrictEqual(reqOpts.queryParameters, options);
          done();
          return Promise.resolve();
        });
      serviceObject.setMetadata(metadata, options, () => {});
    });

    it('should execute callback with error & apiResponse', async () => {
      const error = new Error('Error.');
      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(error);
          return Promise.resolve();
        });
      await serviceObject.setMetadata({}, (err: Error, apiResponse_: {}) => {
        assert.strictEqual(err, error);
        assert.strictEqual(apiResponse_, undefined);
      });
    });

    it('should update metadata', async () => {
      const apiResponse = {};
      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .resolves([undefined, apiResponse]);
      await serviceObject.setMetadata({}, (err: Error) => {
        assert.ifError(err);
        assert.strictEqual(serviceObject.metadata, apiResponse);
      });
    });

    it('should execute callback with metadata & API response', async () => {
      const body = {};
      const apiResponse = {body};
      serviceObject.storageTransport.makeRequest = sandbox
        .stub()
        .callsFake((reqOpts, callback) => {
          callback(null, body, apiResponse);
          return Promise.resolve();
        });
      await serviceObject.setMetadata({}, (err: Error, metadata: {}) => {
        assert.ifError(err);
        assert.strictEqual(metadata, body);
      });
    });
  });

  it('should invoke delete callback once with null on 404 when ignoreNotFound is true', async () => {
    const unhandledRejections: unknown[] = [];
    const onUnhandledRejection = (reason: unknown) => {
      unhandledRejections.push(reason);
    };
    process.on('unhandledRejection', onUnhandledRejection);

    try {
      const realTransport = new StorageTransport({
        apiEndpoint: 'https://storage.googleapis.com',
        baseUrl: 'https://storage.googleapis.com/storage/v1',
        packageJson: {name: '@google-cloud/storage', version: '9.0.0'},
        projectId: 'test-project',
        retryOptions: {autoRetry: false},
        scopes: [],
        authClient: new GoogleAuth({authClient: new PassThroughClient()}),
      });
      realTransport.gaxiosInstance.defaults.fetchImplementation = async () =>
        new Response(
          JSON.stringify({error: {code: 404, message: 'Not Found'}}),
          {
            status: 404,
            headers: {'content-type': 'application/json'},
          },
        );

      const obj = new ServiceObject<FakeServiceObject, SO.BaseMetadata>({
        baseUrl: '/b',
        id: 'missing-bucket',
        parent: {},
        storageTransport: realTransport,
      });

      let calls = 0;
      const seenErrors: Array<Error | null> = [];
      let capturedResp: GaxiosResponse | undefined;

      await new Promise<void>(resolve => {
        obj.delete({ignoreNotFound: true}, (err, resp) => {
          calls++;
          seenErrors.push(err);
          capturedResp = resp;
          resolve();
        });
      });
      await new Promise<void>(resolve => setImmediate(resolve));

      assert.strictEqual(calls, 1);
      assert.deepStrictEqual(seenErrors, [null]);
      assert.strictEqual(capturedResp?.status, 404);
      assert.strictEqual(unhandledRejections.length, 0);
    } finally {
      process.off('unhandledRejection', onUnhandledRejection);
    }
  });

  it('should forward maxRetries on req without leaking it into queryParameters in delete and setMetadata', async () => {
    const makeRequestStub = sandbox
      .stub()
      .callsFake((_reqOpts, callback?: Function) => {
        if (callback) {
          callback(null, {}, {status: 200});
          return Promise.resolve();
        }
        return Promise.resolve({data: {}, status: 200} as GaxiosResponse);
      });
    serviceObject.storageTransport.makeRequest = makeRequestStub;

    await serviceObject.delete({
      maxRetries: 0,
      userProject: 'test-project',
    } as SO.DeleteOptions);

    const deleteReq = makeRequestStub.getCall(0).args[0];
    assert.strictEqual(deleteReq.maxRetries, 0);
    assert.strictEqual('maxRetries' in deleteReq.queryParameters, false);
    assert.strictEqual(deleteReq.queryParameters.userProject, 'test-project');

    await serviceObject.setMetadata({a: 'b'}, {
      maxRetries: 0,
      userProject: 'test-project',
    } as SO.SetMetadataOptions);

    const setMetadataReq = makeRequestStub.getCall(1).args[0];
    assert.strictEqual(setMetadataReq.maxRetries, 0);
    assert.strictEqual('maxRetries' in setMetadataReq.queryParameters, false);
    assert.strictEqual(
      setMetadataReq.queryParameters.userProject,
      'test-project',
    );
  });

  describe('resource ID path validation and encoding', () => {
    const ok = {data: {}, headers: new Headers(), status: 200} as never;
    const BASE = 'https://storage.googleapis.com/storage/v1/b';
    const setup = () => {
      const s = new Storage({projectId: 'p', retryOptions: {autoRetry: false}});
      const auth = s.storageTransport.authClient;
      sandbox.stub(auth, 'getClient').resolves();
      const req = sandbox.stub(auth, 'request').resolves(ok);
      const urls = () => req.getCalls().map(c => c.args[0].url);
      return {s, t: s.storageTransport, req, urls};
    };
    const mkBucket = (id: string) => ({
      id,
      name: id,
      baseUrl: '/storage/v1/b',
      getFiles: util.noop,
      upload: util.noop,
      exists: util.noop,
    });
    const mkObj = (t: StorageTransport, id: string, o = {}) =>
      new ServiceObject({
        baseUrl: '/storage/v1/b',
        id,
        parent: {},
        storageTransport: t,
        ...o,
      });
    const runOps = async (o: SO.ServiceObject<any, any>) => {
      await o.delete();
      await o.getMetadata();
      await o.setMetadata({a: 1});
    };
    const failOps = async (o: SO.ServiceObject<any, any>, re: RegExp) => {
      await assert.rejects(o.delete(), re);
      await assert.rejects(o.getMetadata(), re);
      await assert.rejects(o.setMetadata({}), re);
    };

    it('should encode reserved characters in id and parent bucket id', async () => {
      const {t, urls} = setup();
      const id = 'a/../b?x=1#frag';
      const pId = 'parent/../other?p=1#h';
      const d = `${BASE}/${encodeURIComponent(id)}`;
      const n = `${BASE}/${encodeURIComponent(pId)}/notificationConfigs/${encodeURIComponent(id)}`;
      await runOps(mkObj(t, id));
      await runOps(
        mkObj(t, id, {baseUrl: '/notificationConfigs', parent: mkBucket(pId)}),
      );
      assert.deepStrictEqual(urls(), [d, d, d, n, n, n]);
    });

    it('should preserve encoded File id and reject raw delimiters or invalid ids', async () => {
      const {s, req, urls} = setup();
      const raw = 'folder/../file?x=1#frag';
      const file = new File(new Bucket(s, 'my-bucket'), raw);
      const u = `${BASE}/my-bucket/o/${encodeURIComponent(raw)}`;
      await runOps(file);
      assert.deepStrictEqual(urls(), [u, u, u]);
      req.resetHistory();
      const bads = ['a/b', 'a\\b', 'a?x=1', 'a#frag', '', '.', '..', '\uD800'];
      for (const bad of bads) {
        file.id = bad;
        await failOps(file, /Invalid resource ID/);
      }
      assert.strictEqual(req.called, false);
    });

    it('should fall back to name or reject when create() returns no id', async () => {
      const {t, req, urls} = setup();
      const cm = (_id: string, cb: Function) => cb(null, {metadata: {}});
      const named = mkObj(t, 'my-bucket', {createMethod: cm});
      named.name = 'my-bucket';
      await named.create();
      assert.strictEqual(named.id, undefined);
      await runOps(named);
      const u = `${BASE}/my-bucket`;
      assert.deepStrictEqual(urls(), [u, u, u]);
      req.resetHistory();
      const unnamed = mkObj(t, 'temp-id', {createMethod: cm});
      await unnamed.create();
      await failOps(unnamed, /Invalid resource ID/);
      assert.strictEqual(req.called, false);
    });

    it('should reject invalid ids for Promise and async callbacks', async () => {
      const {t, req} = setup();
      for (const bad of ['', '.', '..', '\uD800']) {
        const obj = mkObj(t, bad);
        await failOps(obj, /Invalid resource ID/);
        for (const call of [
          (cb: (e?: Error | null) => void) => obj.delete(cb),
          (cb: (e?: Error | null) => void) => obj.getMetadata(cb),
          (cb: (e?: Error | null) => void) => obj.setMetadata({}, cb),
        ]) {
          let sync = true;
          const err = await new Promise<Error | null>(resolve => {
            call(e => {
              assert.strictEqual(sync, false);
              resolve(e ?? null);
            });
            sync = false;
          });
          assert.match(err!.message, /Invalid resource ID/);
        }
        const opts = {baseUrl: '/notificationConfigs', parent: mkBucket(bad)};
        await failOps(mkObj(t, '1', opts), /Invalid parent resource ID/);
      }
      assert.strictEqual(req.called, false);
    });
  });
});
