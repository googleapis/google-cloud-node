// Copyright 2021 Google LLC
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import * as assert from 'assert';
import * as protobuf from 'protobufjs';
import {it} from 'mocha';
import {bytesToProto3JSON} from '../../src/bytes';
import {fromProto3JSON} from '../../src/fromproto3json';
import {toProto3JSON} from '../../src/toproto3json';
import {testTwoTypesOfLoad} from './common';

function testBytes(root: protobuf.Root) {
  const MessageWithBytesField = root.lookupType('test.MessageWithBytesField');
  const buffer = Buffer.from('buffer');
  const message = MessageWithBytesField.fromObject({
    bytesField: buffer,
  });
  const uint8Array = new Uint8Array(buffer);
  const messageWithUint8Array = MessageWithBytesField.fromObject({
    bytesField: uint8Array,
  });
  const json = {
    bytesField: buffer.toString('base64'),
  };

  it('serializes bytes as Buffer to proto3 JSON', () => {
    const serialized = toProto3JSON(message);
    assert.deepStrictEqual(serialized, json);
  });

  it('serializes bytes as Uint8Array to proto3 JSON', () => {
    const serialized = toProto3JSON(messageWithUint8Array);
    assert.deepStrictEqual(serialized, json);
  });

  it('deserializes from proto3 JSON', () => {
    const deserialized = fromProto3JSON(MessageWithBytesField, json);
    assert.deepStrictEqual(deserialized, message);
  });

  it('serializes a Uint8Array subarray with non-zero byteOffset to proto3 JSON', () => {
    const backing = new Uint8Array(Buffer.from('prefix-payload-suffix'));
    const slice = backing.subarray(7, 14);
    assert.strictEqual(slice.byteOffset, 7);
    const msg = MessageWithBytesField.fromObject({
      bytesField: slice,
    });
    assert.deepStrictEqual(toProto3JSON(msg), {
      bytesField: Buffer.from('payload').toString('base64'),
    });
  });

  it('serializes a Uint8Array view over a shared ArrayBuffer with non-zero byteOffset', () => {
    const backing = Buffer.from('AAAABBBBCCCC');
    const view = new Uint8Array(backing.buffer, backing.byteOffset + 4, 4);
    assert.strictEqual(Buffer.isBuffer(view), false);
    assert.ok(view.byteOffset >= 4);
    const msg = MessageWithBytesField.fromObject({
      bytesField: view,
    });
    assert.deepStrictEqual(toProto3JSON(msg), {
      bytesField: Buffer.from('BBBB').toString('base64'),
    });
  });

  it('serializes an empty Uint8Array view with non-zero byteOffset', () => {
    const backing = new Uint8Array(Buffer.from('abcdef'));
    const emptyMiddle = backing.subarray(3, 3);
    const emptyEnd = backing.subarray(backing.byteLength);
    assert.strictEqual(bytesToProto3JSON(emptyMiddle), '');
    assert.strictEqual(bytesToProto3JSON(emptyEnd), '');
    const msg = MessageWithBytesField.fromObject({
      bytesField: emptyEnd,
    });
    assert.deepStrictEqual(toProto3JSON(msg), {
      bytesField: '',
    });
  });
}

testTwoTypesOfLoad('bytes', testBytes);
