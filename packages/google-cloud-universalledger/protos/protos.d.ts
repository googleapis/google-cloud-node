// Copyright 2026 Google LLC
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

import type {protobuf as $protobuf} from "google-gax";
import Long = require("long");
/** Namespace google. */
export namespace google {

    /** Namespace cloud. */
    namespace cloud {

        /** Namespace universalledger. */
        namespace universalledger {

            /** Namespace v1. */
            namespace v1 {

                /** AccountStatus enum. */
                enum AccountStatus {
                    ACCOUNT_STATUS_UNSPECIFIED = 0,
                    ACCOUNT_STATUS_ACTIVE = 1,
                    ACCOUNT_STATUS_INACTIVE = 2
                }

                /** Role enum. */
                enum Role {
                    ROLE_UNSPECIFIED = 0,
                    ROLE_PAYER = 5,
                    ROLE_RECEIVER = 6,
                    ROLE_CONTRACT_CREATOR = 7,
                    ROLE_CONTRACT_PARTICIPANT = 8
                }

                /** ContractPermission enum. */
                enum ContractPermission {
                    CONTRACT_PERMISSION_UNSPECIFIED = 0,
                    CONTRACT_PERMISSION_STORAGE = 1
                }

                /** NoneValue enum. */
                enum NoneValue {
                    NONE_VALUE_UNSPECIFIED = 0
                }

                /** KeySlot enum. */
                enum KeySlot {
                    KEY_SLOT_UNSPECIFIED = 0,
                    KEY_SLOT_PRIMARY = 1,
                    KEY_SLOT_ALTERNATE = 2
                }

                /** Properties of a CurrencyValue. */
                interface ICurrencyValue {

                    /** CurrencyValue value */
                    value?: (number|Long|string|null);
                }

                /** Represents a CurrencyValue. */
                class CurrencyValue implements ICurrencyValue {

                    /**
                     * Constructs a new CurrencyValue.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ICurrencyValue);

                    /** CurrencyValue value. */
                    public value: (number|Long|string);

                    /**
                     * Creates a new CurrencyValue instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns CurrencyValue instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ICurrencyValue): google.cloud.universalledger.v1.CurrencyValue;

                    /**
                     * Encodes the specified CurrencyValue message. Does not implicitly {@link google.cloud.universalledger.v1.CurrencyValue.verify|verify} messages.
                     * @param message CurrencyValue message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ICurrencyValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified CurrencyValue message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.CurrencyValue.verify|verify} messages.
                     * @param message CurrencyValue message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ICurrencyValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a CurrencyValue message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns CurrencyValue
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.CurrencyValue;

                    /**
                     * Decodes a CurrencyValue message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns CurrencyValue
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.CurrencyValue;

                    /**
                     * Verifies a CurrencyValue message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a CurrencyValue message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns CurrencyValue
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.CurrencyValue;

                    /**
                     * Creates a plain object from a CurrencyValue message. Also converts values to other types if specified.
                     * @param message CurrencyValue
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.CurrencyValue, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this CurrencyValue to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for CurrencyValue
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a QualifiedCurrencyValue. */
                interface IQualifiedCurrencyValue {

                    /** QualifiedCurrencyValue operatorId */
                    operatorId?: (string|null);
                }

                /** Represents a QualifiedCurrencyValue. */
                class QualifiedCurrencyValue implements IQualifiedCurrencyValue {

                    /**
                     * Constructs a new QualifiedCurrencyValue.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IQualifiedCurrencyValue);

                    /** QualifiedCurrencyValue operatorId. */
                    public operatorId: string;

                    /**
                     * Creates a new QualifiedCurrencyValue instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns QualifiedCurrencyValue instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IQualifiedCurrencyValue): google.cloud.universalledger.v1.QualifiedCurrencyValue;

                    /**
                     * Encodes the specified QualifiedCurrencyValue message. Does not implicitly {@link google.cloud.universalledger.v1.QualifiedCurrencyValue.verify|verify} messages.
                     * @param message QualifiedCurrencyValue message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IQualifiedCurrencyValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified QualifiedCurrencyValue message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.QualifiedCurrencyValue.verify|verify} messages.
                     * @param message QualifiedCurrencyValue message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IQualifiedCurrencyValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a QualifiedCurrencyValue message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns QualifiedCurrencyValue
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.QualifiedCurrencyValue;

                    /**
                     * Decodes a QualifiedCurrencyValue message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns QualifiedCurrencyValue
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.QualifiedCurrencyValue;

                    /**
                     * Verifies a QualifiedCurrencyValue message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a QualifiedCurrencyValue message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns QualifiedCurrencyValue
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.QualifiedCurrencyValue;

                    /**
                     * Creates a plain object from a QualifiedCurrencyValue message. Also converts values to other types if specified.
                     * @param message QualifiedCurrencyValue
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.QualifiedCurrencyValue, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this QualifiedCurrencyValue to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for QualifiedCurrencyValue
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an AmountValue. */
                interface IAmountValue {

                    /** AmountValue currency */
                    currency?: (google.cloud.universalledger.v1.IQualifiedCurrencyValue|null);

                    /** AmountValue amountValue */
                    amountValue?: (number|Long|string|null);
                }

                /** Represents an AmountValue. */
                class AmountValue implements IAmountValue {

                    /**
                     * Constructs a new AmountValue.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IAmountValue);

                    /** AmountValue currency. */
                    public currency?: (google.cloud.universalledger.v1.IQualifiedCurrencyValue|null);

                    /** AmountValue amountValue. */
                    public amountValue: (number|Long|string);

                    /**
                     * Creates a new AmountValue instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns AmountValue instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IAmountValue): google.cloud.universalledger.v1.AmountValue;

                    /**
                     * Encodes the specified AmountValue message. Does not implicitly {@link google.cloud.universalledger.v1.AmountValue.verify|verify} messages.
                     * @param message AmountValue message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IAmountValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified AmountValue message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.AmountValue.verify|verify} messages.
                     * @param message AmountValue message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IAmountValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an AmountValue message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns AmountValue
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.AmountValue;

                    /**
                     * Decodes an AmountValue message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns AmountValue
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.AmountValue;

                    /**
                     * Verifies an AmountValue message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an AmountValue message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns AmountValue
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.AmountValue;

                    /**
                     * Creates a plain object from an AmountValue message. Also converts values to other types if specified.
                     * @param message AmountValue
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.AmountValue, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this AmountValue to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for AmountValue
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a StringList. */
                interface IStringList {

                    /** StringList values */
                    values?: (string[]|null);
                }

                /** Represents a StringList. */
                class StringList implements IStringList {

                    /**
                     * Constructs a new StringList.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IStringList);

                    /** StringList values. */
                    public values: string[];

                    /**
                     * Creates a new StringList instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns StringList instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IStringList): google.cloud.universalledger.v1.StringList;

                    /**
                     * Encodes the specified StringList message. Does not implicitly {@link google.cloud.universalledger.v1.StringList.verify|verify} messages.
                     * @param message StringList message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IStringList, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified StringList message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.StringList.verify|verify} messages.
                     * @param message StringList message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IStringList, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a StringList message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns StringList
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.StringList;

                    /**
                     * Decodes a StringList message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns StringList
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.StringList;

                    /**
                     * Verifies a StringList message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a StringList message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns StringList
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.StringList;

                    /**
                     * Creates a plain object from a StringList message. Also converts values to other types if specified.
                     * @param message StringList
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.StringList, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this StringList to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for StringList
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an Int64List. */
                interface IInt64List {

                    /** Int64List values */
                    values?: ((number|Long|string)[]|null);
                }

                /** Represents an Int64List. */
                class Int64List implements IInt64List {

                    /**
                     * Constructs a new Int64List.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IInt64List);

                    /** Int64List values. */
                    public values: (number|Long|string)[];

                    /**
                     * Creates a new Int64List instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns Int64List instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IInt64List): google.cloud.universalledger.v1.Int64List;

                    /**
                     * Encodes the specified Int64List message. Does not implicitly {@link google.cloud.universalledger.v1.Int64List.verify|verify} messages.
                     * @param message Int64List message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IInt64List, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified Int64List message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.Int64List.verify|verify} messages.
                     * @param message Int64List message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IInt64List, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an Int64List message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns Int64List
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.Int64List;

                    /**
                     * Decodes an Int64List message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns Int64List
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.Int64List;

                    /**
                     * Verifies an Int64List message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an Int64List message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns Int64List
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.Int64List;

                    /**
                     * Creates a plain object from an Int64List message. Also converts values to other types if specified.
                     * @param message Int64List
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.Int64List, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this Int64List to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for Int64List
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an AccountValue. */
                interface IAccountValue {

                    /** AccountValue accountId */
                    accountId?: (string|null);
                }

                /** Represents an AccountValue. */
                class AccountValue implements IAccountValue {

                    /**
                     * Constructs a new AccountValue.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IAccountValue);

                    /** AccountValue accountId. */
                    public accountId: string;

                    /**
                     * Creates a new AccountValue instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns AccountValue instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IAccountValue): google.cloud.universalledger.v1.AccountValue;

                    /**
                     * Encodes the specified AccountValue message. Does not implicitly {@link google.cloud.universalledger.v1.AccountValue.verify|verify} messages.
                     * @param message AccountValue message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IAccountValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified AccountValue message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.AccountValue.verify|verify} messages.
                     * @param message AccountValue message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IAccountValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an AccountValue message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns AccountValue
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.AccountValue;

                    /**
                     * Decodes an AccountValue message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns AccountValue
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.AccountValue;

                    /**
                     * Verifies an AccountValue message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an AccountValue message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns AccountValue
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.AccountValue;

                    /**
                     * Creates a plain object from an AccountValue message. Also converts values to other types if specified.
                     * @param message AccountValue
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.AccountValue, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this AccountValue to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for AccountValue
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a BoolList. */
                interface IBoolList {

                    /** BoolList values */
                    values?: (boolean[]|null);
                }

                /** Represents a BoolList. */
                class BoolList implements IBoolList {

                    /**
                     * Constructs a new BoolList.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IBoolList);

                    /** BoolList values. */
                    public values: boolean[];

                    /**
                     * Creates a new BoolList instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns BoolList instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IBoolList): google.cloud.universalledger.v1.BoolList;

                    /**
                     * Encodes the specified BoolList message. Does not implicitly {@link google.cloud.universalledger.v1.BoolList.verify|verify} messages.
                     * @param message BoolList message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IBoolList, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified BoolList message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.BoolList.verify|verify} messages.
                     * @param message BoolList message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IBoolList, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a BoolList message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns BoolList
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.BoolList;

                    /**
                     * Decodes a BoolList message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns BoolList
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.BoolList;

                    /**
                     * Verifies a BoolList message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a BoolList message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns BoolList
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.BoolList;

                    /**
                     * Creates a plain object from a BoolList message. Also converts values to other types if specified.
                     * @param message BoolList
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.BoolList, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this BoolList to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for BoolList
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ContractValue. */
                interface IContractValue {

                    /** ContractValue contractId */
                    contractId?: (string|null);
                }

                /** Represents a ContractValue. */
                class ContractValue implements IContractValue {

                    /**
                     * Constructs a new ContractValue.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IContractValue);

                    /** ContractValue contractId. */
                    public contractId: string;

                    /**
                     * Creates a new ContractValue instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ContractValue instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IContractValue): google.cloud.universalledger.v1.ContractValue;

                    /**
                     * Encodes the specified ContractValue message. Does not implicitly {@link google.cloud.universalledger.v1.ContractValue.verify|verify} messages.
                     * @param message ContractValue message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IContractValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ContractValue message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.ContractValue.verify|verify} messages.
                     * @param message ContractValue message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IContractValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ContractValue message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ContractValue
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.ContractValue;

                    /**
                     * Decodes a ContractValue message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ContractValue
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.ContractValue;

                    /**
                     * Verifies a ContractValue message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ContractValue message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ContractValue
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.ContractValue;

                    /**
                     * Creates a plain object from a ContractValue message. Also converts values to other types if specified.
                     * @param message ContractValue
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.ContractValue, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ContractValue to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ContractValue
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a DictValue. */
                interface IDictValue {

                    /** DictValue boolKeys */
                    boolKeys?: (google.cloud.universalledger.v1.IBoolList|null);

                    /** DictValue stringKeys */
                    stringKeys?: (google.cloud.universalledger.v1.IStringList|null);

                    /** DictValue int64Keys */
                    int64Keys?: (google.cloud.universalledger.v1.IInt64List|null);

                    /** DictValue genericKeys */
                    genericKeys?: (google.cloud.universalledger.v1.IRepeatedValue|null);

                    /** DictValue boolValues */
                    boolValues?: (google.cloud.universalledger.v1.IBoolList|null);

                    /** DictValue stringValues */
                    stringValues?: (google.cloud.universalledger.v1.IStringList|null);

                    /** DictValue int64Values */
                    int64Values?: (google.cloud.universalledger.v1.IInt64List|null);

                    /** DictValue genericValues */
                    genericValues?: (google.cloud.universalledger.v1.IRepeatedValue|null);
                }

                /** Represents a DictValue. */
                class DictValue implements IDictValue {

                    /**
                     * Constructs a new DictValue.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IDictValue);

                    /** DictValue boolKeys. */
                    public boolKeys?: (google.cloud.universalledger.v1.IBoolList|null);

                    /** DictValue stringKeys. */
                    public stringKeys?: (google.cloud.universalledger.v1.IStringList|null);

                    /** DictValue int64Keys. */
                    public int64Keys?: (google.cloud.universalledger.v1.IInt64List|null);

                    /** DictValue genericKeys. */
                    public genericKeys?: (google.cloud.universalledger.v1.IRepeatedValue|null);

                    /** DictValue boolValues. */
                    public boolValues?: (google.cloud.universalledger.v1.IBoolList|null);

                    /** DictValue stringValues. */
                    public stringValues?: (google.cloud.universalledger.v1.IStringList|null);

                    /** DictValue int64Values. */
                    public int64Values?: (google.cloud.universalledger.v1.IInt64List|null);

                    /** DictValue genericValues. */
                    public genericValues?: (google.cloud.universalledger.v1.IRepeatedValue|null);

                    /** DictValue keys. */
                    public keys?: ("boolKeys"|"stringKeys"|"int64Keys"|"genericKeys");

                    /** DictValue values. */
                    public values?: ("boolValues"|"stringValues"|"int64Values"|"genericValues");

                    /**
                     * Creates a new DictValue instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns DictValue instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IDictValue): google.cloud.universalledger.v1.DictValue;

                    /**
                     * Encodes the specified DictValue message. Does not implicitly {@link google.cloud.universalledger.v1.DictValue.verify|verify} messages.
                     * @param message DictValue message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IDictValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified DictValue message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.DictValue.verify|verify} messages.
                     * @param message DictValue message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IDictValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a DictValue message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns DictValue
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.DictValue;

                    /**
                     * Decodes a DictValue message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns DictValue
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.DictValue;

                    /**
                     * Verifies a DictValue message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a DictValue message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns DictValue
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.DictValue;

                    /**
                     * Creates a plain object from a DictValue message. Also converts values to other types if specified.
                     * @param message DictValue
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.DictValue, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this DictValue to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for DictValue
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ListValue. */
                interface IListValue {

                    /** ListValue boolValues */
                    boolValues?: (google.cloud.universalledger.v1.IBoolList|null);

                    /** ListValue stringValues */
                    stringValues?: (google.cloud.universalledger.v1.IStringList|null);

                    /** ListValue int64Values */
                    int64Values?: (google.cloud.universalledger.v1.IInt64List|null);

                    /** ListValue genericValues */
                    genericValues?: (google.cloud.universalledger.v1.IRepeatedValue|null);
                }

                /** Represents a ListValue. */
                class ListValue implements IListValue {

                    /**
                     * Constructs a new ListValue.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IListValue);

                    /** ListValue boolValues. */
                    public boolValues?: (google.cloud.universalledger.v1.IBoolList|null);

                    /** ListValue stringValues. */
                    public stringValues?: (google.cloud.universalledger.v1.IStringList|null);

                    /** ListValue int64Values. */
                    public int64Values?: (google.cloud.universalledger.v1.IInt64List|null);

                    /** ListValue genericValues. */
                    public genericValues?: (google.cloud.universalledger.v1.IRepeatedValue|null);

                    /** ListValue values. */
                    public values?: ("boolValues"|"stringValues"|"int64Values"|"genericValues");

                    /**
                     * Creates a new ListValue instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ListValue instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IListValue): google.cloud.universalledger.v1.ListValue;

                    /**
                     * Encodes the specified ListValue message. Does not implicitly {@link google.cloud.universalledger.v1.ListValue.verify|verify} messages.
                     * @param message ListValue message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IListValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ListValue message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.ListValue.verify|verify} messages.
                     * @param message ListValue message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IListValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ListValue message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ListValue
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.ListValue;

                    /**
                     * Decodes a ListValue message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ListValue
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.ListValue;

                    /**
                     * Verifies a ListValue message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ListValue message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ListValue
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.ListValue;

                    /**
                     * Creates a plain object from a ListValue message. Also converts values to other types if specified.
                     * @param message ListValue
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.ListValue, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ListValue to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ListValue
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a RepeatedValue. */
                interface IRepeatedValue {

                    /** RepeatedValue values */
                    values?: (google.cloud.universalledger.v1.IValue[]|null);
                }

                /** Represents a RepeatedValue. */
                class RepeatedValue implements IRepeatedValue {

                    /**
                     * Constructs a new RepeatedValue.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IRepeatedValue);

                    /** RepeatedValue values. */
                    public values: google.cloud.universalledger.v1.IValue[];

                    /**
                     * Creates a new RepeatedValue instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns RepeatedValue instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IRepeatedValue): google.cloud.universalledger.v1.RepeatedValue;

                    /**
                     * Encodes the specified RepeatedValue message. Does not implicitly {@link google.cloud.universalledger.v1.RepeatedValue.verify|verify} messages.
                     * @param message RepeatedValue message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IRepeatedValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified RepeatedValue message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.RepeatedValue.verify|verify} messages.
                     * @param message RepeatedValue message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IRepeatedValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a RepeatedValue message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns RepeatedValue
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.RepeatedValue;

                    /**
                     * Decodes a RepeatedValue message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns RepeatedValue
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.RepeatedValue;

                    /**
                     * Verifies a RepeatedValue message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a RepeatedValue message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns RepeatedValue
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.RepeatedValue;

                    /**
                     * Creates a plain object from a RepeatedValue message. Also converts values to other types if specified.
                     * @param message RepeatedValue
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.RepeatedValue, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this RepeatedValue to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for RepeatedValue
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a Value. */
                interface IValue {

                    /** Value noneValue */
                    noneValue?: (google.cloud.universalledger.v1.NoneValue|keyof typeof google.cloud.universalledger.v1.NoneValue|null);

                    /** Value boolValue */
                    boolValue?: (boolean|null);

                    /** Value int64Value */
                    int64Value?: (number|Long|string|null);

                    /** Value stringValue */
                    stringValue?: (string|null);

                    /** Value dictValue */
                    dictValue?: (google.cloud.universalledger.v1.IDictValue|null);

                    /** Value contractValue */
                    contractValue?: (google.cloud.universalledger.v1.IContractValue|null);

                    /** Value listValue */
                    listValue?: (google.cloud.universalledger.v1.IListValue|null);

                    /** Value qualifiedCurrencyValue */
                    qualifiedCurrencyValue?: (google.cloud.universalledger.v1.IQualifiedCurrencyValue|null);

                    /** Value accountValue */
                    accountValue?: (google.cloud.universalledger.v1.IAccountValue|null);

                    /** Value amountValue */
                    amountValue?: (google.cloud.universalledger.v1.IAmountValue|null);
                }

                /** Represents a Value. */
                class Value implements IValue {

                    /**
                     * Constructs a new Value.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IValue);

                    /** Value noneValue. */
                    public noneValue?: (google.cloud.universalledger.v1.NoneValue|keyof typeof google.cloud.universalledger.v1.NoneValue|null);

                    /** Value boolValue. */
                    public boolValue?: (boolean|null);

                    /** Value int64Value. */
                    public int64Value?: (number|Long|string|null);

                    /** Value stringValue. */
                    public stringValue?: (string|null);

                    /** Value dictValue. */
                    public dictValue?: (google.cloud.universalledger.v1.IDictValue|null);

                    /** Value contractValue. */
                    public contractValue?: (google.cloud.universalledger.v1.IContractValue|null);

                    /** Value listValue. */
                    public listValue?: (google.cloud.universalledger.v1.IListValue|null);

                    /** Value qualifiedCurrencyValue. */
                    public qualifiedCurrencyValue?: (google.cloud.universalledger.v1.IQualifiedCurrencyValue|null);

                    /** Value accountValue. */
                    public accountValue?: (google.cloud.universalledger.v1.IAccountValue|null);

                    /** Value amountValue. */
                    public amountValue?: (google.cloud.universalledger.v1.IAmountValue|null);

                    /** Value value. */
                    public value?: ("noneValue"|"boolValue"|"int64Value"|"stringValue"|"dictValue"|"contractValue"|"listValue"|"qualifiedCurrencyValue"|"accountValue"|"amountValue");

                    /**
                     * Creates a new Value instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns Value instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IValue): google.cloud.universalledger.v1.Value;

                    /**
                     * Encodes the specified Value message. Does not implicitly {@link google.cloud.universalledger.v1.Value.verify|verify} messages.
                     * @param message Value message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified Value message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.Value.verify|verify} messages.
                     * @param message Value message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IValue, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a Value message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns Value
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.Value;

                    /**
                     * Decodes a Value message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns Value
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.Value;

                    /**
                     * Verifies a Value message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a Value message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns Value
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.Value;

                    /**
                     * Creates a plain object from a Value message. Also converts values to other types if specified.
                     * @param message Value
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.Value, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this Value to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for Value
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an Account. */
                interface IAccount {

                    /** Account userDetails */
                    userDetails?: (google.cloud.universalledger.v1.IUserDetails|null);

                    /** Account accountManagerDetails */
                    accountManagerDetails?: (google.cloud.universalledger.v1.IAccountManagerDetails|null);

                    /** Account tokenManagerDetails */
                    tokenManagerDetails?: (google.cloud.universalledger.v1.ITokenManagerDetails|null);

                    /** Account contractTokenManagerDetails */
                    contractTokenManagerDetails?: (google.cloud.universalledger.v1.IContractTokenManagerDetails|null);

                    /** Account contractDetails */
                    contractDetails?: (google.cloud.universalledger.v1.IContractDetails|null);

                    /** Account clearinghouseDetails */
                    clearinghouseDetails?: (google.cloud.universalledger.v1.IClearingHouseDetails|null);

                    /** Account currencyOperatorDetails */
                    currencyOperatorDetails?: (google.cloud.universalledger.v1.ICurrencyOperatorDetails|null);

                    /** Account platformOperatorDetails */
                    platformOperatorDetails?: (google.cloud.universalledger.v1.IPlatformOperatorDetails|null);

                    /** Account sequenceNumber */
                    sequenceNumber?: (number|Long|string|null);

                    /** Account publicKey */
                    publicKey?: (Uint8Array|Buffer|string|null);

                    /** Account roundId */
                    roundId?: (number|Long|string|null);

                    /** Account comment */
                    comment?: (string|null);
                }

                /** Represents an Account. */
                class Account implements IAccount {

                    /**
                     * Constructs a new Account.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IAccount);

                    /** Account userDetails. */
                    public userDetails?: (google.cloud.universalledger.v1.IUserDetails|null);

                    /** Account accountManagerDetails. */
                    public accountManagerDetails?: (google.cloud.universalledger.v1.IAccountManagerDetails|null);

                    /** Account tokenManagerDetails. */
                    public tokenManagerDetails?: (google.cloud.universalledger.v1.ITokenManagerDetails|null);

                    /** Account contractTokenManagerDetails. */
                    public contractTokenManagerDetails?: (google.cloud.universalledger.v1.IContractTokenManagerDetails|null);

                    /** Account contractDetails. */
                    public contractDetails?: (google.cloud.universalledger.v1.IContractDetails|null);

                    /** Account clearinghouseDetails. */
                    public clearinghouseDetails?: (google.cloud.universalledger.v1.IClearingHouseDetails|null);

                    /** Account currencyOperatorDetails. */
                    public currencyOperatorDetails?: (google.cloud.universalledger.v1.ICurrencyOperatorDetails|null);

                    /** Account platformOperatorDetails. */
                    public platformOperatorDetails?: (google.cloud.universalledger.v1.IPlatformOperatorDetails|null);

                    /** Account sequenceNumber. */
                    public sequenceNumber: (number|Long|string);

                    /** Account publicKey. */
                    public publicKey: (Uint8Array|Buffer|string);

                    /** Account roundId. */
                    public roundId: (number|Long|string);

                    /** Account comment. */
                    public comment: string;

                    /** Account accountDetails. */
                    public accountDetails?: ("userDetails"|"accountManagerDetails"|"tokenManagerDetails"|"contractTokenManagerDetails"|"contractDetails"|"clearinghouseDetails"|"currencyOperatorDetails"|"platformOperatorDetails");

                    /**
                     * Creates a new Account instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns Account instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IAccount): google.cloud.universalledger.v1.Account;

                    /**
                     * Encodes the specified Account message. Does not implicitly {@link google.cloud.universalledger.v1.Account.verify|verify} messages.
                     * @param message Account message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IAccount, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified Account message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.Account.verify|verify} messages.
                     * @param message Account message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IAccount, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an Account message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns Account
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.Account;

                    /**
                     * Decodes an Account message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns Account
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.Account;

                    /**
                     * Verifies an Account message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an Account message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns Account
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.Account;

                    /**
                     * Creates a plain object from an Account message. Also converts values to other types if specified.
                     * @param message Account
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.Account, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this Account to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for Account
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an AccountManagerDetails. */
                interface IAccountManagerDetails {

                    /** AccountManagerDetails numAccounts */
                    numAccounts?: (number|null);

                    /** AccountManagerDetails tokenManagerId */
                    tokenManagerId?: (string|null);

                    /** AccountManagerDetails currencyOperatorId */
                    currencyOperatorId?: (string|null);
                }

                /** Represents an AccountManagerDetails. */
                class AccountManagerDetails implements IAccountManagerDetails {

                    /**
                     * Constructs a new AccountManagerDetails.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IAccountManagerDetails);

                    /** AccountManagerDetails numAccounts. */
                    public numAccounts: number;

                    /** AccountManagerDetails tokenManagerId. */
                    public tokenManagerId: string;

                    /** AccountManagerDetails currencyOperatorId. */
                    public currencyOperatorId: string;

                    /**
                     * Creates a new AccountManagerDetails instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns AccountManagerDetails instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IAccountManagerDetails): google.cloud.universalledger.v1.AccountManagerDetails;

                    /**
                     * Encodes the specified AccountManagerDetails message. Does not implicitly {@link google.cloud.universalledger.v1.AccountManagerDetails.verify|verify} messages.
                     * @param message AccountManagerDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IAccountManagerDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified AccountManagerDetails message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.AccountManagerDetails.verify|verify} messages.
                     * @param message AccountManagerDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IAccountManagerDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an AccountManagerDetails message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns AccountManagerDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.AccountManagerDetails;

                    /**
                     * Decodes an AccountManagerDetails message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns AccountManagerDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.AccountManagerDetails;

                    /**
                     * Verifies an AccountManagerDetails message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an AccountManagerDetails message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns AccountManagerDetails
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.AccountManagerDetails;

                    /**
                     * Creates a plain object from an AccountManagerDetails message. Also converts values to other types if specified.
                     * @param message AccountManagerDetails
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.AccountManagerDetails, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this AccountManagerDetails to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for AccountManagerDetails
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a TokenManagerDetails. */
                interface ITokenManagerDetails {

                    /** TokenManagerDetails issuanceLimit */
                    issuanceLimit?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /** TokenManagerDetails issuedTokens */
                    issuedTokens?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /** TokenManagerDetails currencyOperatorId */
                    currencyOperatorId?: (string|null);

                    /** TokenManagerDetails clearinghouseId */
                    clearinghouseId?: (string|null);
                }

                /** Represents a TokenManagerDetails. */
                class TokenManagerDetails implements ITokenManagerDetails {

                    /**
                     * Constructs a new TokenManagerDetails.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ITokenManagerDetails);

                    /** TokenManagerDetails issuanceLimit. */
                    public issuanceLimit?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /** TokenManagerDetails issuedTokens. */
                    public issuedTokens?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /** TokenManagerDetails currencyOperatorId. */
                    public currencyOperatorId: string;

                    /** TokenManagerDetails clearinghouseId. */
                    public clearinghouseId: string;

                    /**
                     * Creates a new TokenManagerDetails instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns TokenManagerDetails instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ITokenManagerDetails): google.cloud.universalledger.v1.TokenManagerDetails;

                    /**
                     * Encodes the specified TokenManagerDetails message. Does not implicitly {@link google.cloud.universalledger.v1.TokenManagerDetails.verify|verify} messages.
                     * @param message TokenManagerDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ITokenManagerDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified TokenManagerDetails message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.TokenManagerDetails.verify|verify} messages.
                     * @param message TokenManagerDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ITokenManagerDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a TokenManagerDetails message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns TokenManagerDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.TokenManagerDetails;

                    /**
                     * Decodes a TokenManagerDetails message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns TokenManagerDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.TokenManagerDetails;

                    /**
                     * Verifies a TokenManagerDetails message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a TokenManagerDetails message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns TokenManagerDetails
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.TokenManagerDetails;

                    /**
                     * Creates a plain object from a TokenManagerDetails message. Also converts values to other types if specified.
                     * @param message TokenManagerDetails
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.TokenManagerDetails, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this TokenManagerDetails to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for TokenManagerDetails
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ContractTokenManagerDetails. */
                interface IContractTokenManagerDetails {

                    /** ContractTokenManagerDetails issuanceLimit */
                    issuanceLimit?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /** ContractTokenManagerDetails issuedTokens */
                    issuedTokens?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /** ContractTokenManagerDetails previousContractTokenManagerId */
                    previousContractTokenManagerId?: (string|null);

                    /** ContractTokenManagerDetails accountStatus */
                    accountStatus?: (google.cloud.universalledger.v1.AccountStatus|keyof typeof google.cloud.universalledger.v1.AccountStatus|null);
                }

                /** Represents a ContractTokenManagerDetails. */
                class ContractTokenManagerDetails implements IContractTokenManagerDetails {

                    /**
                     * Constructs a new ContractTokenManagerDetails.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IContractTokenManagerDetails);

                    /** ContractTokenManagerDetails issuanceLimit. */
                    public issuanceLimit?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /** ContractTokenManagerDetails issuedTokens. */
                    public issuedTokens?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /** ContractTokenManagerDetails previousContractTokenManagerId. */
                    public previousContractTokenManagerId: string;

                    /** ContractTokenManagerDetails accountStatus. */
                    public accountStatus: (google.cloud.universalledger.v1.AccountStatus|keyof typeof google.cloud.universalledger.v1.AccountStatus);

                    /**
                     * Creates a new ContractTokenManagerDetails instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ContractTokenManagerDetails instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IContractTokenManagerDetails): google.cloud.universalledger.v1.ContractTokenManagerDetails;

                    /**
                     * Encodes the specified ContractTokenManagerDetails message. Does not implicitly {@link google.cloud.universalledger.v1.ContractTokenManagerDetails.verify|verify} messages.
                     * @param message ContractTokenManagerDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IContractTokenManagerDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ContractTokenManagerDetails message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.ContractTokenManagerDetails.verify|verify} messages.
                     * @param message ContractTokenManagerDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IContractTokenManagerDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ContractTokenManagerDetails message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ContractTokenManagerDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.ContractTokenManagerDetails;

                    /**
                     * Decodes a ContractTokenManagerDetails message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ContractTokenManagerDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.ContractTokenManagerDetails;

                    /**
                     * Verifies a ContractTokenManagerDetails message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ContractTokenManagerDetails message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ContractTokenManagerDetails
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.ContractTokenManagerDetails;

                    /**
                     * Creates a plain object from a ContractTokenManagerDetails message. Also converts values to other types if specified.
                     * @param message ContractTokenManagerDetails
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.ContractTokenManagerDetails, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ContractTokenManagerDetails to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ContractTokenManagerDetails
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a UserDetails. */
                interface IUserDetails {

                    /** UserDetails accountManagerId */
                    accountManagerId?: (string|null);

                    /** UserDetails tokenManagerId */
                    tokenManagerId?: (string|null);

                    /** UserDetails roles */
                    roles?: (google.cloud.universalledger.v1.Role[]|null);

                    /** UserDetails accountStatus */
                    accountStatus?: (google.cloud.universalledger.v1.AccountStatus|keyof typeof google.cloud.universalledger.v1.AccountStatus|null);

                    /** UserDetails balance */
                    balance?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /** UserDetails contractAccountFields */
                    contractAccountFields?: ({ [k: string]: google.cloud.universalledger.v1.IFields }|null);
                }

                /** Represents a UserDetails. */
                class UserDetails implements IUserDetails {

                    /**
                     * Constructs a new UserDetails.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IUserDetails);

                    /** UserDetails accountManagerId. */
                    public accountManagerId: string;

                    /** UserDetails tokenManagerId. */
                    public tokenManagerId: string;

                    /** UserDetails roles. */
                    public roles: google.cloud.universalledger.v1.Role[];

                    /** UserDetails accountStatus. */
                    public accountStatus: (google.cloud.universalledger.v1.AccountStatus|keyof typeof google.cloud.universalledger.v1.AccountStatus);

                    /** UserDetails balance. */
                    public balance?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /** UserDetails contractAccountFields. */
                    public contractAccountFields: { [k: string]: google.cloud.universalledger.v1.IFields };

                    /**
                     * Creates a new UserDetails instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns UserDetails instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IUserDetails): google.cloud.universalledger.v1.UserDetails;

                    /**
                     * Encodes the specified UserDetails message. Does not implicitly {@link google.cloud.universalledger.v1.UserDetails.verify|verify} messages.
                     * @param message UserDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IUserDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified UserDetails message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.UserDetails.verify|verify} messages.
                     * @param message UserDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IUserDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a UserDetails message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns UserDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.UserDetails;

                    /**
                     * Decodes a UserDetails message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns UserDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.UserDetails;

                    /**
                     * Verifies a UserDetails message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a UserDetails message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns UserDetails
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.UserDetails;

                    /**
                     * Creates a plain object from a UserDetails message. Also converts values to other types if specified.
                     * @param message UserDetails
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.UserDetails, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this UserDetails to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for UserDetails
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a CurrencyOperatorDetails. */
                interface ICurrencyOperatorDetails {

                    /** CurrencyOperatorDetails currencyCode */
                    currencyCode?: (string|null);

                    /** CurrencyOperatorDetails accountStatus */
                    accountStatus?: (google.cloud.universalledger.v1.AccountStatus|keyof typeof google.cloud.universalledger.v1.AccountStatus|null);

                    /** CurrencyOperatorDetails previousCurrencyOperatorId */
                    previousCurrencyOperatorId?: (string|null);

                    /** CurrencyOperatorDetails platformOperatorId */
                    platformOperatorId?: (string|null);

                    /** CurrencyOperatorDetails contractTokenManagerId */
                    contractTokenManagerId?: (string|null);

                    /** CurrencyOperatorDetails clearinghouseId */
                    clearinghouseId?: (string|null);
                }

                /** Represents a CurrencyOperatorDetails. */
                class CurrencyOperatorDetails implements ICurrencyOperatorDetails {

                    /**
                     * Constructs a new CurrencyOperatorDetails.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ICurrencyOperatorDetails);

                    /** CurrencyOperatorDetails currencyCode. */
                    public currencyCode: string;

                    /** CurrencyOperatorDetails accountStatus. */
                    public accountStatus: (google.cloud.universalledger.v1.AccountStatus|keyof typeof google.cloud.universalledger.v1.AccountStatus);

                    /** CurrencyOperatorDetails previousCurrencyOperatorId. */
                    public previousCurrencyOperatorId: string;

                    /** CurrencyOperatorDetails platformOperatorId. */
                    public platformOperatorId: string;

                    /** CurrencyOperatorDetails contractTokenManagerId. */
                    public contractTokenManagerId: string;

                    /** CurrencyOperatorDetails clearinghouseId. */
                    public clearinghouseId: string;

                    /**
                     * Creates a new CurrencyOperatorDetails instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns CurrencyOperatorDetails instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ICurrencyOperatorDetails): google.cloud.universalledger.v1.CurrencyOperatorDetails;

                    /**
                     * Encodes the specified CurrencyOperatorDetails message. Does not implicitly {@link google.cloud.universalledger.v1.CurrencyOperatorDetails.verify|verify} messages.
                     * @param message CurrencyOperatorDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ICurrencyOperatorDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified CurrencyOperatorDetails message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.CurrencyOperatorDetails.verify|verify} messages.
                     * @param message CurrencyOperatorDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ICurrencyOperatorDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a CurrencyOperatorDetails message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns CurrencyOperatorDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.CurrencyOperatorDetails;

                    /**
                     * Decodes a CurrencyOperatorDetails message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns CurrencyOperatorDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.CurrencyOperatorDetails;

                    /**
                     * Verifies a CurrencyOperatorDetails message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a CurrencyOperatorDetails message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns CurrencyOperatorDetails
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.CurrencyOperatorDetails;

                    /**
                     * Creates a plain object from a CurrencyOperatorDetails message. Also converts values to other types if specified.
                     * @param message CurrencyOperatorDetails
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.CurrencyOperatorDetails, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this CurrencyOperatorDetails to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for CurrencyOperatorDetails
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a PlatformOperatorDetails. */
                interface IPlatformOperatorDetails {

                    /** PlatformOperatorDetails accountStatus */
                    accountStatus?: (google.cloud.universalledger.v1.AccountStatus|keyof typeof google.cloud.universalledger.v1.AccountStatus|null);

                    /** PlatformOperatorDetails previousPlatformOperatorId */
                    previousPlatformOperatorId?: (string|null);
                }

                /** Represents a PlatformOperatorDetails. */
                class PlatformOperatorDetails implements IPlatformOperatorDetails {

                    /**
                     * Constructs a new PlatformOperatorDetails.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IPlatformOperatorDetails);

                    /** PlatformOperatorDetails accountStatus. */
                    public accountStatus: (google.cloud.universalledger.v1.AccountStatus|keyof typeof google.cloud.universalledger.v1.AccountStatus);

                    /** PlatformOperatorDetails previousPlatformOperatorId. */
                    public previousPlatformOperatorId: string;

                    /**
                     * Creates a new PlatformOperatorDetails instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns PlatformOperatorDetails instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IPlatformOperatorDetails): google.cloud.universalledger.v1.PlatformOperatorDetails;

                    /**
                     * Encodes the specified PlatformOperatorDetails message. Does not implicitly {@link google.cloud.universalledger.v1.PlatformOperatorDetails.verify|verify} messages.
                     * @param message PlatformOperatorDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IPlatformOperatorDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified PlatformOperatorDetails message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.PlatformOperatorDetails.verify|verify} messages.
                     * @param message PlatformOperatorDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IPlatformOperatorDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a PlatformOperatorDetails message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns PlatformOperatorDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.PlatformOperatorDetails;

                    /**
                     * Decodes a PlatformOperatorDetails message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns PlatformOperatorDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.PlatformOperatorDetails;

                    /**
                     * Verifies a PlatformOperatorDetails message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a PlatformOperatorDetails message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns PlatformOperatorDetails
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.PlatformOperatorDetails;

                    /**
                     * Creates a plain object from a PlatformOperatorDetails message. Also converts values to other types if specified.
                     * @param message PlatformOperatorDetails
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.PlatformOperatorDetails, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this PlatformOperatorDetails to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for PlatformOperatorDetails
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ClearingHouseDetails. */
                interface IClearingHouseDetails {

                    /** ClearingHouseDetails accountStatus */
                    accountStatus?: (google.cloud.universalledger.v1.AccountStatus|keyof typeof google.cloud.universalledger.v1.AccountStatus|null);

                    /** ClearingHouseDetails balances */
                    balances?: (google.cloud.universalledger.v1.IBalanceToSettle[]|null);

                    /** ClearingHouseDetails settlementMode */
                    settlementMode?: (google.cloud.universalledger.v1.SettlementMode|keyof typeof google.cloud.universalledger.v1.SettlementMode|null);

                    /** ClearingHouseDetails currencyOperatorId */
                    currencyOperatorId?: (string|null);
                }

                /** Represents a ClearingHouseDetails. */
                class ClearingHouseDetails implements IClearingHouseDetails {

                    /**
                     * Constructs a new ClearingHouseDetails.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IClearingHouseDetails);

                    /** ClearingHouseDetails accountStatus. */
                    public accountStatus: (google.cloud.universalledger.v1.AccountStatus|keyof typeof google.cloud.universalledger.v1.AccountStatus);

                    /** ClearingHouseDetails balances. */
                    public balances: google.cloud.universalledger.v1.IBalanceToSettle[];

                    /** ClearingHouseDetails settlementMode. */
                    public settlementMode: (google.cloud.universalledger.v1.SettlementMode|keyof typeof google.cloud.universalledger.v1.SettlementMode);

                    /** ClearingHouseDetails currencyOperatorId. */
                    public currencyOperatorId: string;

                    /**
                     * Creates a new ClearingHouseDetails instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ClearingHouseDetails instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IClearingHouseDetails): google.cloud.universalledger.v1.ClearingHouseDetails;

                    /**
                     * Encodes the specified ClearingHouseDetails message. Does not implicitly {@link google.cloud.universalledger.v1.ClearingHouseDetails.verify|verify} messages.
                     * @param message ClearingHouseDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IClearingHouseDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ClearingHouseDetails message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.ClearingHouseDetails.verify|verify} messages.
                     * @param message ClearingHouseDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IClearingHouseDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ClearingHouseDetails message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ClearingHouseDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.ClearingHouseDetails;

                    /**
                     * Decodes a ClearingHouseDetails message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ClearingHouseDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.ClearingHouseDetails;

                    /**
                     * Verifies a ClearingHouseDetails message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ClearingHouseDetails message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ClearingHouseDetails
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.ClearingHouseDetails;

                    /**
                     * Creates a plain object from a ClearingHouseDetails message. Also converts values to other types if specified.
                     * @param message ClearingHouseDetails
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.ClearingHouseDetails, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ClearingHouseDetails to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ClearingHouseDetails
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ContractDetails. */
                interface IContractDetails {

                    /** ContractDetails ownerId */
                    ownerId?: (string|null);

                    /** ContractDetails code */
                    code?: (Uint8Array|Buffer|string|null);

                    /** ContractDetails contractFields */
                    contractFields?: (google.cloud.universalledger.v1.IFields|null);

                    /** ContractDetails currencyBalances */
                    currencyBalances?: ({ [k: string]: google.cloud.universalledger.v1.ICurrencyValue }|null);
                }

                /** Represents a ContractDetails. */
                class ContractDetails implements IContractDetails {

                    /**
                     * Constructs a new ContractDetails.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IContractDetails);

                    /** ContractDetails ownerId. */
                    public ownerId: string;

                    /** ContractDetails code. */
                    public code: (Uint8Array|Buffer|string);

                    /** ContractDetails contractFields. */
                    public contractFields?: (google.cloud.universalledger.v1.IFields|null);

                    /** ContractDetails currencyBalances. */
                    public currencyBalances: { [k: string]: google.cloud.universalledger.v1.ICurrencyValue };

                    /**
                     * Creates a new ContractDetails instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ContractDetails instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IContractDetails): google.cloud.universalledger.v1.ContractDetails;

                    /**
                     * Encodes the specified ContractDetails message. Does not implicitly {@link google.cloud.universalledger.v1.ContractDetails.verify|verify} messages.
                     * @param message ContractDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IContractDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ContractDetails message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.ContractDetails.verify|verify} messages.
                     * @param message ContractDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IContractDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ContractDetails message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ContractDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.ContractDetails;

                    /**
                     * Decodes a ContractDetails message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ContractDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.ContractDetails;

                    /**
                     * Verifies a ContractDetails message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ContractDetails message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ContractDetails
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.ContractDetails;

                    /**
                     * Creates a plain object from a ContractDetails message. Also converts values to other types if specified.
                     * @param message ContractDetails
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.ContractDetails, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ContractDetails to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ContractDetails
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a BalanceToSettle. */
                interface IBalanceToSettle {

                    /** BalanceToSettle balancePayerId */
                    balancePayerId?: (string|null);

                    /** BalanceToSettle balanceReceiverId */
                    balanceReceiverId?: (string|null);

                    /** BalanceToSettle balance */
                    balance?: (google.cloud.universalledger.v1.ICurrencyValue|null);
                }

                /** Represents a BalanceToSettle. */
                class BalanceToSettle implements IBalanceToSettle {

                    /**
                     * Constructs a new BalanceToSettle.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IBalanceToSettle);

                    /** BalanceToSettle balancePayerId. */
                    public balancePayerId: string;

                    /** BalanceToSettle balanceReceiverId. */
                    public balanceReceiverId: string;

                    /** BalanceToSettle balance. */
                    public balance?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /**
                     * Creates a new BalanceToSettle instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns BalanceToSettle instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IBalanceToSettle): google.cloud.universalledger.v1.BalanceToSettle;

                    /**
                     * Encodes the specified BalanceToSettle message. Does not implicitly {@link google.cloud.universalledger.v1.BalanceToSettle.verify|verify} messages.
                     * @param message BalanceToSettle message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IBalanceToSettle, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified BalanceToSettle message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.BalanceToSettle.verify|verify} messages.
                     * @param message BalanceToSettle message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IBalanceToSettle, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a BalanceToSettle message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns BalanceToSettle
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.BalanceToSettle;

                    /**
                     * Decodes a BalanceToSettle message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns BalanceToSettle
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.BalanceToSettle;

                    /**
                     * Verifies a BalanceToSettle message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a BalanceToSettle message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns BalanceToSettle
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.BalanceToSettle;

                    /**
                     * Creates a plain object from a BalanceToSettle message. Also converts values to other types if specified.
                     * @param message BalanceToSettle
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.BalanceToSettle, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this BalanceToSettle to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for BalanceToSettle
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a Fields. */
                interface IFields {

                    /** Fields fields */
                    fields?: ({ [k: string]: google.cloud.universalledger.v1.IValue }|null);
                }

                /** Represents a Fields. */
                class Fields implements IFields {

                    /**
                     * Constructs a new Fields.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IFields);

                    /** Fields fields. */
                    public fields: { [k: string]: google.cloud.universalledger.v1.IValue };

                    /**
                     * Creates a new Fields instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns Fields instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IFields): google.cloud.universalledger.v1.Fields;

                    /**
                     * Encodes the specified Fields message. Does not implicitly {@link google.cloud.universalledger.v1.Fields.verify|verify} messages.
                     * @param message Fields message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IFields, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified Fields message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.Fields.verify|verify} messages.
                     * @param message Fields message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IFields, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a Fields message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns Fields
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.Fields;

                    /**
                     * Decodes a Fields message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns Fields
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.Fields;

                    /**
                     * Verifies a Fields message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a Fields message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns Fields
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.Fields;

                    /**
                     * Creates a plain object from a Fields message. Also converts values to other types if specified.
                     * @param message Fields
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.Fields, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this Fields to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for Fields
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a RedactedField. */
                interface IRedactedField {

                    /** RedactedField redactedPath */
                    redactedPath?: (google.protobuf.IFieldMask|null);

                    /** RedactedField reason */
                    reason?: (string|null);

                    /** RedactedField reasonCode */
                    reasonCode?: (google.rpc.Code|keyof typeof google.rpc.Code|null);
                }

                /** Represents a RedactedField. */
                class RedactedField implements IRedactedField {

                    /**
                     * Constructs a new RedactedField.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IRedactedField);

                    /** RedactedField redactedPath. */
                    public redactedPath?: (google.protobuf.IFieldMask|null);

                    /** RedactedField reason. */
                    public reason: string;

                    /** RedactedField reasonCode. */
                    public reasonCode: (google.rpc.Code|keyof typeof google.rpc.Code);

                    /**
                     * Creates a new RedactedField instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns RedactedField instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IRedactedField): google.cloud.universalledger.v1.RedactedField;

                    /**
                     * Encodes the specified RedactedField message. Does not implicitly {@link google.cloud.universalledger.v1.RedactedField.verify|verify} messages.
                     * @param message RedactedField message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IRedactedField, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified RedactedField message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.RedactedField.verify|verify} messages.
                     * @param message RedactedField message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IRedactedField, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a RedactedField message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns RedactedField
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.RedactedField;

                    /**
                     * Decodes a RedactedField message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns RedactedField
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.RedactedField;

                    /**
                     * Verifies a RedactedField message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a RedactedField message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns RedactedField
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.RedactedField;

                    /**
                     * Creates a plain object from a RedactedField message. Also converts values to other types if specified.
                     * @param message RedactedField
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.RedactedField, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this RedactedField to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for RedactedField
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** SettlementMode enum. */
                enum SettlementMode {
                    SETTLEMENT_MODE_UNSPECIFIED = 0,
                    SETTLEMENT_MODE_DEFERRED = 1,
                    SETTLEMENT_MODE_INSTANT = 2
                }

                /** KeyFormat enum. */
                enum KeyFormat {
                    KEY_FORMAT_UNSPECIFIED = 0,
                    KEY_FORMAT_TINK_WIRE_FORMAT = 1,
                    KEY_FORMAT_PEM_EC_P256_SHA256 = 2,
                    KEY_FORMAT_PEM_ML_DSA44 = 5,
                    KEY_FORMAT_PEM_ML_DSA65 = 6
                }

                /** Properties of a SettlementRequest. */
                interface ISettlementRequest {

                    /** SettlementRequest payerId */
                    payerId?: (string|null);

                    /** SettlementRequest beneficiaryId */
                    beneficiaryId?: (string|null);

                    /** SettlementRequest balance */
                    balance?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /** SettlementRequest roundId */
                    roundId?: (number|Long|string|null);
                }

                /** Represents a SettlementRequest. */
                class SettlementRequest implements ISettlementRequest {

                    /**
                     * Constructs a new SettlementRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ISettlementRequest);

                    /** SettlementRequest payerId. */
                    public payerId: string;

                    /** SettlementRequest beneficiaryId. */
                    public beneficiaryId: string;

                    /** SettlementRequest balance. */
                    public balance?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /** SettlementRequest roundId. */
                    public roundId: (number|Long|string);

                    /**
                     * Creates a new SettlementRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns SettlementRequest instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ISettlementRequest): google.cloud.universalledger.v1.SettlementRequest;

                    /**
                     * Encodes the specified SettlementRequest message. Does not implicitly {@link google.cloud.universalledger.v1.SettlementRequest.verify|verify} messages.
                     * @param message SettlementRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ISettlementRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified SettlementRequest message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.SettlementRequest.verify|verify} messages.
                     * @param message SettlementRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ISettlementRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a SettlementRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns SettlementRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.SettlementRequest;

                    /**
                     * Decodes a SettlementRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns SettlementRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.SettlementRequest;

                    /**
                     * Verifies a SettlementRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a SettlementRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns SettlementRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.SettlementRequest;

                    /**
                     * Creates a plain object from a SettlementRequest message. Also converts values to other types if specified.
                     * @param message SettlementRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.SettlementRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this SettlementRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for SettlementRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a CreateAccount. */
                interface ICreateAccount {

                    /** CreateAccount publicKey */
                    publicKey?: (Uint8Array|Buffer|string|null);

                    /** CreateAccount keyFormat */
                    keyFormat?: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat|null);

                    /** CreateAccount roles */
                    roles?: (google.cloud.universalledger.v1.Role[]|null);

                    /** CreateAccount accountStatus */
                    accountStatus?: (google.cloud.universalledger.v1.AccountStatus|keyof typeof google.cloud.universalledger.v1.AccountStatus|null);

                    /** CreateAccount accountComment */
                    accountComment?: (string|null);

                    /** CreateAccount tokenManagerId */
                    tokenManagerId?: (string|null);
                }

                /** Represents a CreateAccount. */
                class CreateAccount implements ICreateAccount {

                    /**
                     * Constructs a new CreateAccount.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ICreateAccount);

                    /** CreateAccount publicKey. */
                    public publicKey: (Uint8Array|Buffer|string);

                    /** CreateAccount keyFormat. */
                    public keyFormat: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat);

                    /** CreateAccount roles. */
                    public roles: google.cloud.universalledger.v1.Role[];

                    /** CreateAccount accountStatus. */
                    public accountStatus: (google.cloud.universalledger.v1.AccountStatus|keyof typeof google.cloud.universalledger.v1.AccountStatus);

                    /** CreateAccount accountComment. */
                    public accountComment: string;

                    /** CreateAccount tokenManagerId. */
                    public tokenManagerId: string;

                    /**
                     * Creates a new CreateAccount instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns CreateAccount instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ICreateAccount): google.cloud.universalledger.v1.CreateAccount;

                    /**
                     * Encodes the specified CreateAccount message. Does not implicitly {@link google.cloud.universalledger.v1.CreateAccount.verify|verify} messages.
                     * @param message CreateAccount message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ICreateAccount, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified CreateAccount message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.CreateAccount.verify|verify} messages.
                     * @param message CreateAccount message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ICreateAccount, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a CreateAccount message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns CreateAccount
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.CreateAccount;

                    /**
                     * Decodes a CreateAccount message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns CreateAccount
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.CreateAccount;

                    /**
                     * Verifies a CreateAccount message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a CreateAccount message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns CreateAccount
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.CreateAccount;

                    /**
                     * Creates a plain object from a CreateAccount message. Also converts values to other types if specified.
                     * @param message CreateAccount
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.CreateAccount, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this CreateAccount to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for CreateAccount
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a DeactivateAccount. */
                interface IDeactivateAccount {

                    /** DeactivateAccount accountId */
                    accountId?: (string|null);
                }

                /** Represents a DeactivateAccount. */
                class DeactivateAccount implements IDeactivateAccount {

                    /**
                     * Constructs a new DeactivateAccount.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IDeactivateAccount);

                    /** DeactivateAccount accountId. */
                    public accountId: string;

                    /**
                     * Creates a new DeactivateAccount instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns DeactivateAccount instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IDeactivateAccount): google.cloud.universalledger.v1.DeactivateAccount;

                    /**
                     * Encodes the specified DeactivateAccount message. Does not implicitly {@link google.cloud.universalledger.v1.DeactivateAccount.verify|verify} messages.
                     * @param message DeactivateAccount message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IDeactivateAccount, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified DeactivateAccount message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.DeactivateAccount.verify|verify} messages.
                     * @param message DeactivateAccount message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IDeactivateAccount, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a DeactivateAccount message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns DeactivateAccount
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.DeactivateAccount;

                    /**
                     * Decodes a DeactivateAccount message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns DeactivateAccount
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.DeactivateAccount;

                    /**
                     * Verifies a DeactivateAccount message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a DeactivateAccount message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns DeactivateAccount
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.DeactivateAccount;

                    /**
                     * Creates a plain object from a DeactivateAccount message. Also converts values to other types if specified.
                     * @param message DeactivateAccount
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.DeactivateAccount, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this DeactivateAccount to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for DeactivateAccount
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an ActivateAccount. */
                interface IActivateAccount {

                    /** ActivateAccount accountId */
                    accountId?: (string|null);
                }

                /** Represents an ActivateAccount. */
                class ActivateAccount implements IActivateAccount {

                    /**
                     * Constructs a new ActivateAccount.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IActivateAccount);

                    /** ActivateAccount accountId. */
                    public accountId: string;

                    /**
                     * Creates a new ActivateAccount instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ActivateAccount instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IActivateAccount): google.cloud.universalledger.v1.ActivateAccount;

                    /**
                     * Encodes the specified ActivateAccount message. Does not implicitly {@link google.cloud.universalledger.v1.ActivateAccount.verify|verify} messages.
                     * @param message ActivateAccount message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IActivateAccount, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ActivateAccount message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.ActivateAccount.verify|verify} messages.
                     * @param message ActivateAccount message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IActivateAccount, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an ActivateAccount message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ActivateAccount
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.ActivateAccount;

                    /**
                     * Decodes an ActivateAccount message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ActivateAccount
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.ActivateAccount;

                    /**
                     * Verifies an ActivateAccount message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an ActivateAccount message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ActivateAccount
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.ActivateAccount;

                    /**
                     * Creates a plain object from an ActivateAccount message. Also converts values to other types if specified.
                     * @param message ActivateAccount
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.ActivateAccount, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ActivateAccount to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ActivateAccount
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an AddRoles. */
                interface IAddRoles {

                    /** AddRoles accountId */
                    accountId?: (string|null);

                    /** AddRoles roles */
                    roles?: (google.cloud.universalledger.v1.Role[]|null);
                }

                /** Represents an AddRoles. */
                class AddRoles implements IAddRoles {

                    /**
                     * Constructs a new AddRoles.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IAddRoles);

                    /** AddRoles accountId. */
                    public accountId: string;

                    /** AddRoles roles. */
                    public roles: google.cloud.universalledger.v1.Role[];

                    /**
                     * Creates a new AddRoles instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns AddRoles instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IAddRoles): google.cloud.universalledger.v1.AddRoles;

                    /**
                     * Encodes the specified AddRoles message. Does not implicitly {@link google.cloud.universalledger.v1.AddRoles.verify|verify} messages.
                     * @param message AddRoles message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IAddRoles, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified AddRoles message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.AddRoles.verify|verify} messages.
                     * @param message AddRoles message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IAddRoles, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an AddRoles message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns AddRoles
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.AddRoles;

                    /**
                     * Decodes an AddRoles message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns AddRoles
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.AddRoles;

                    /**
                     * Verifies an AddRoles message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an AddRoles message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns AddRoles
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.AddRoles;

                    /**
                     * Creates a plain object from an AddRoles message. Also converts values to other types if specified.
                     * @param message AddRoles
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.AddRoles, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this AddRoles to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for AddRoles
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a RemoveRoles. */
                interface IRemoveRoles {

                    /** RemoveRoles accountId */
                    accountId?: (string|null);

                    /** RemoveRoles roles */
                    roles?: (google.cloud.universalledger.v1.Role[]|null);
                }

                /** Represents a RemoveRoles. */
                class RemoveRoles implements IRemoveRoles {

                    /**
                     * Constructs a new RemoveRoles.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IRemoveRoles);

                    /** RemoveRoles accountId. */
                    public accountId: string;

                    /** RemoveRoles roles. */
                    public roles: google.cloud.universalledger.v1.Role[];

                    /**
                     * Creates a new RemoveRoles instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns RemoveRoles instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IRemoveRoles): google.cloud.universalledger.v1.RemoveRoles;

                    /**
                     * Encodes the specified RemoveRoles message. Does not implicitly {@link google.cloud.universalledger.v1.RemoveRoles.verify|verify} messages.
                     * @param message RemoveRoles message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IRemoveRoles, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified RemoveRoles message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.RemoveRoles.verify|verify} messages.
                     * @param message RemoveRoles message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IRemoveRoles, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a RemoveRoles message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns RemoveRoles
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.RemoveRoles;

                    /**
                     * Decodes a RemoveRoles message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns RemoveRoles
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.RemoveRoles;

                    /**
                     * Verifies a RemoveRoles message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a RemoveRoles message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns RemoveRoles
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.RemoveRoles;

                    /**
                     * Creates a plain object from a RemoveRoles message. Also converts values to other types if specified.
                     * @param message RemoveRoles
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.RemoveRoles, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this RemoveRoles to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for RemoveRoles
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ChangeAccountManager. */
                interface IChangeAccountManager {

                    /** ChangeAccountManager accountId */
                    accountId?: (string|null);

                    /** ChangeAccountManager nextManagerId */
                    nextManagerId?: (string|null);
                }

                /** Represents a ChangeAccountManager. */
                class ChangeAccountManager implements IChangeAccountManager {

                    /**
                     * Constructs a new ChangeAccountManager.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IChangeAccountManager);

                    /** ChangeAccountManager accountId. */
                    public accountId: string;

                    /** ChangeAccountManager nextManagerId. */
                    public nextManagerId: string;

                    /**
                     * Creates a new ChangeAccountManager instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ChangeAccountManager instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IChangeAccountManager): google.cloud.universalledger.v1.ChangeAccountManager;

                    /**
                     * Encodes the specified ChangeAccountManager message. Does not implicitly {@link google.cloud.universalledger.v1.ChangeAccountManager.verify|verify} messages.
                     * @param message ChangeAccountManager message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IChangeAccountManager, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ChangeAccountManager message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.ChangeAccountManager.verify|verify} messages.
                     * @param message ChangeAccountManager message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IChangeAccountManager, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ChangeAccountManager message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ChangeAccountManager
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.ChangeAccountManager;

                    /**
                     * Decodes a ChangeAccountManager message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ChangeAccountManager
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.ChangeAccountManager;

                    /**
                     * Verifies a ChangeAccountManager message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ChangeAccountManager message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ChangeAccountManager
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.ChangeAccountManager;

                    /**
                     * Creates a plain object from a ChangeAccountManager message. Also converts values to other types if specified.
                     * @param message ChangeAccountManager
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.ChangeAccountManager, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ChangeAccountManager to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ChangeAccountManager
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an IncreaseTokenIssuanceLimit. */
                interface IIncreaseTokenIssuanceLimit {

                    /** IncreaseTokenIssuanceLimit tokenManagerId */
                    tokenManagerId?: (string|null);

                    /** IncreaseTokenIssuanceLimit amount */
                    amount?: (google.cloud.universalledger.v1.ICurrencyValue|null);
                }

                /** Represents an IncreaseTokenIssuanceLimit. */
                class IncreaseTokenIssuanceLimit implements IIncreaseTokenIssuanceLimit {

                    /**
                     * Constructs a new IncreaseTokenIssuanceLimit.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IIncreaseTokenIssuanceLimit);

                    /** IncreaseTokenIssuanceLimit tokenManagerId. */
                    public tokenManagerId: string;

                    /** IncreaseTokenIssuanceLimit amount. */
                    public amount?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /**
                     * Creates a new IncreaseTokenIssuanceLimit instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns IncreaseTokenIssuanceLimit instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IIncreaseTokenIssuanceLimit): google.cloud.universalledger.v1.IncreaseTokenIssuanceLimit;

                    /**
                     * Encodes the specified IncreaseTokenIssuanceLimit message. Does not implicitly {@link google.cloud.universalledger.v1.IncreaseTokenIssuanceLimit.verify|verify} messages.
                     * @param message IncreaseTokenIssuanceLimit message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IIncreaseTokenIssuanceLimit, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified IncreaseTokenIssuanceLimit message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.IncreaseTokenIssuanceLimit.verify|verify} messages.
                     * @param message IncreaseTokenIssuanceLimit message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IIncreaseTokenIssuanceLimit, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an IncreaseTokenIssuanceLimit message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns IncreaseTokenIssuanceLimit
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.IncreaseTokenIssuanceLimit;

                    /**
                     * Decodes an IncreaseTokenIssuanceLimit message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns IncreaseTokenIssuanceLimit
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.IncreaseTokenIssuanceLimit;

                    /**
                     * Verifies an IncreaseTokenIssuanceLimit message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an IncreaseTokenIssuanceLimit message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns IncreaseTokenIssuanceLimit
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.IncreaseTokenIssuanceLimit;

                    /**
                     * Creates a plain object from an IncreaseTokenIssuanceLimit message. Also converts values to other types if specified.
                     * @param message IncreaseTokenIssuanceLimit
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.IncreaseTokenIssuanceLimit, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this IncreaseTokenIssuanceLimit to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for IncreaseTokenIssuanceLimit
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a DecreaseTokenIssuanceLimit. */
                interface IDecreaseTokenIssuanceLimit {

                    /** DecreaseTokenIssuanceLimit tokenManagerId */
                    tokenManagerId?: (string|null);

                    /** DecreaseTokenIssuanceLimit amount */
                    amount?: (google.cloud.universalledger.v1.ICurrencyValue|null);
                }

                /** Represents a DecreaseTokenIssuanceLimit. */
                class DecreaseTokenIssuanceLimit implements IDecreaseTokenIssuanceLimit {

                    /**
                     * Constructs a new DecreaseTokenIssuanceLimit.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IDecreaseTokenIssuanceLimit);

                    /** DecreaseTokenIssuanceLimit tokenManagerId. */
                    public tokenManagerId: string;

                    /** DecreaseTokenIssuanceLimit amount. */
                    public amount?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /**
                     * Creates a new DecreaseTokenIssuanceLimit instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns DecreaseTokenIssuanceLimit instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IDecreaseTokenIssuanceLimit): google.cloud.universalledger.v1.DecreaseTokenIssuanceLimit;

                    /**
                     * Encodes the specified DecreaseTokenIssuanceLimit message. Does not implicitly {@link google.cloud.universalledger.v1.DecreaseTokenIssuanceLimit.verify|verify} messages.
                     * @param message DecreaseTokenIssuanceLimit message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IDecreaseTokenIssuanceLimit, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified DecreaseTokenIssuanceLimit message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.DecreaseTokenIssuanceLimit.verify|verify} messages.
                     * @param message DecreaseTokenIssuanceLimit message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IDecreaseTokenIssuanceLimit, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a DecreaseTokenIssuanceLimit message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns DecreaseTokenIssuanceLimit
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.DecreaseTokenIssuanceLimit;

                    /**
                     * Decodes a DecreaseTokenIssuanceLimit message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns DecreaseTokenIssuanceLimit
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.DecreaseTokenIssuanceLimit;

                    /**
                     * Verifies a DecreaseTokenIssuanceLimit message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a DecreaseTokenIssuanceLimit message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns DecreaseTokenIssuanceLimit
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.DecreaseTokenIssuanceLimit;

                    /**
                     * Creates a plain object from a DecreaseTokenIssuanceLimit message. Also converts values to other types if specified.
                     * @param message DecreaseTokenIssuanceLimit
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.DecreaseTokenIssuanceLimit, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this DecreaseTokenIssuanceLimit to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for DecreaseTokenIssuanceLimit
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a Mint. */
                interface IMint {

                    /** Mint mintAmount */
                    mintAmount?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /** Mint beneficiaryId */
                    beneficiaryId?: (string|null);
                }

                /** Represents a Mint. */
                class Mint implements IMint {

                    /**
                     * Constructs a new Mint.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IMint);

                    /** Mint mintAmount. */
                    public mintAmount?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /** Mint beneficiaryId. */
                    public beneficiaryId: string;

                    /**
                     * Creates a new Mint instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns Mint instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IMint): google.cloud.universalledger.v1.Mint;

                    /**
                     * Encodes the specified Mint message. Does not implicitly {@link google.cloud.universalledger.v1.Mint.verify|verify} messages.
                     * @param message Mint message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IMint, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified Mint message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.Mint.verify|verify} messages.
                     * @param message Mint message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IMint, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a Mint message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns Mint
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.Mint;

                    /**
                     * Decodes a Mint message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns Mint
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.Mint;

                    /**
                     * Verifies a Mint message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a Mint message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns Mint
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.Mint;

                    /**
                     * Creates a plain object from a Mint message. Also converts values to other types if specified.
                     * @param message Mint
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.Mint, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this Mint to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for Mint
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a Burn. */
                interface IBurn {

                    /** Burn burnAmount */
                    burnAmount?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /** Burn payerId */
                    payerId?: (string|null);
                }

                /** Represents a Burn. */
                class Burn implements IBurn {

                    /**
                     * Constructs a new Burn.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IBurn);

                    /** Burn burnAmount. */
                    public burnAmount?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /** Burn payerId. */
                    public payerId: string;

                    /**
                     * Creates a new Burn instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns Burn instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IBurn): google.cloud.universalledger.v1.Burn;

                    /**
                     * Encodes the specified Burn message. Does not implicitly {@link google.cloud.universalledger.v1.Burn.verify|verify} messages.
                     * @param message Burn message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IBurn, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified Burn message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.Burn.verify|verify} messages.
                     * @param message Burn message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IBurn, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a Burn message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns Burn
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.Burn;

                    /**
                     * Decodes a Burn message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns Burn
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.Burn;

                    /**
                     * Verifies a Burn message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a Burn message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns Burn
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.Burn;

                    /**
                     * Creates a plain object from a Burn message. Also converts values to other types if specified.
                     * @param message Burn
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.Burn, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this Burn to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for Burn
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a Transfer. */
                interface ITransfer {

                    /** Transfer beneficiaryId */
                    beneficiaryId?: (string|null);

                    /** Transfer amount */
                    amount?: (google.cloud.universalledger.v1.ICurrencyValue|null);
                }

                /** Represents a Transfer. */
                class Transfer implements ITransfer {

                    /**
                     * Constructs a new Transfer.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ITransfer);

                    /** Transfer beneficiaryId. */
                    public beneficiaryId: string;

                    /** Transfer amount. */
                    public amount?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /**
                     * Creates a new Transfer instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns Transfer instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ITransfer): google.cloud.universalledger.v1.Transfer;

                    /**
                     * Encodes the specified Transfer message. Does not implicitly {@link google.cloud.universalledger.v1.Transfer.verify|verify} messages.
                     * @param message Transfer message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ITransfer, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified Transfer message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.Transfer.verify|verify} messages.
                     * @param message Transfer message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ITransfer, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a Transfer message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns Transfer
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.Transfer;

                    /**
                     * Decodes a Transfer message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns Transfer
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.Transfer;

                    /**
                     * Verifies a Transfer message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a Transfer message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns Transfer
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.Transfer;

                    /**
                     * Creates a plain object from a Transfer message. Also converts values to other types if specified.
                     * @param message Transfer
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.Transfer, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this Transfer to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for Transfer
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a CreateTokenManager. */
                interface ICreateTokenManager {

                    /** CreateTokenManager publicKey */
                    publicKey?: (Uint8Array|Buffer|string|null);

                    /** CreateTokenManager keyFormat */
                    keyFormat?: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat|null);

                    /** CreateTokenManager accountComment */
                    accountComment?: (string|null);
                }

                /** Represents a CreateTokenManager. */
                class CreateTokenManager implements ICreateTokenManager {

                    /**
                     * Constructs a new CreateTokenManager.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ICreateTokenManager);

                    /** CreateTokenManager publicKey. */
                    public publicKey: (Uint8Array|Buffer|string);

                    /** CreateTokenManager keyFormat. */
                    public keyFormat: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat);

                    /** CreateTokenManager accountComment. */
                    public accountComment: string;

                    /**
                     * Creates a new CreateTokenManager instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns CreateTokenManager instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ICreateTokenManager): google.cloud.universalledger.v1.CreateTokenManager;

                    /**
                     * Encodes the specified CreateTokenManager message. Does not implicitly {@link google.cloud.universalledger.v1.CreateTokenManager.verify|verify} messages.
                     * @param message CreateTokenManager message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ICreateTokenManager, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified CreateTokenManager message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.CreateTokenManager.verify|verify} messages.
                     * @param message CreateTokenManager message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ICreateTokenManager, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a CreateTokenManager message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns CreateTokenManager
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.CreateTokenManager;

                    /**
                     * Decodes a CreateTokenManager message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns CreateTokenManager
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.CreateTokenManager;

                    /**
                     * Verifies a CreateTokenManager message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a CreateTokenManager message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns CreateTokenManager
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.CreateTokenManager;

                    /**
                     * Creates a plain object from a CreateTokenManager message. Also converts values to other types if specified.
                     * @param message CreateTokenManager
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.CreateTokenManager, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this CreateTokenManager to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for CreateTokenManager
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a CreateAccountManager. */
                interface ICreateAccountManager {

                    /** CreateAccountManager publicKey */
                    publicKey?: (Uint8Array|Buffer|string|null);

                    /** CreateAccountManager keyFormat */
                    keyFormat?: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat|null);

                    /** CreateAccountManager defaultTokenManagerId */
                    defaultTokenManagerId?: (string|null);

                    /** CreateAccountManager accountComment */
                    accountComment?: (string|null);
                }

                /** Represents a CreateAccountManager. */
                class CreateAccountManager implements ICreateAccountManager {

                    /**
                     * Constructs a new CreateAccountManager.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ICreateAccountManager);

                    /** CreateAccountManager publicKey. */
                    public publicKey: (Uint8Array|Buffer|string);

                    /** CreateAccountManager keyFormat. */
                    public keyFormat: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat);

                    /** CreateAccountManager defaultTokenManagerId. */
                    public defaultTokenManagerId: string;

                    /** CreateAccountManager accountComment. */
                    public accountComment: string;

                    /**
                     * Creates a new CreateAccountManager instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns CreateAccountManager instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ICreateAccountManager): google.cloud.universalledger.v1.CreateAccountManager;

                    /**
                     * Encodes the specified CreateAccountManager message. Does not implicitly {@link google.cloud.universalledger.v1.CreateAccountManager.verify|verify} messages.
                     * @param message CreateAccountManager message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ICreateAccountManager, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified CreateAccountManager message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.CreateAccountManager.verify|verify} messages.
                     * @param message CreateAccountManager message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ICreateAccountManager, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a CreateAccountManager message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns CreateAccountManager
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.CreateAccountManager;

                    /**
                     * Decodes a CreateAccountManager message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns CreateAccountManager
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.CreateAccountManager;

                    /**
                     * Verifies a CreateAccountManager message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a CreateAccountManager message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns CreateAccountManager
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.CreateAccountManager;

                    /**
                     * Creates a plain object from a CreateAccountManager message. Also converts values to other types if specified.
                     * @param message CreateAccountManager
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.CreateAccountManager, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this CreateAccountManager to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for CreateAccountManager
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a CreateClearinghouse. */
                interface ICreateClearinghouse {

                    /** CreateClearinghouse publicKey */
                    publicKey?: (Uint8Array|Buffer|string|null);

                    /** CreateClearinghouse keyFormat */
                    keyFormat?: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat|null);

                    /** CreateClearinghouse accountComment */
                    accountComment?: (string|null);

                    /** CreateClearinghouse settlementMode */
                    settlementMode?: (google.cloud.universalledger.v1.SettlementMode|keyof typeof google.cloud.universalledger.v1.SettlementMode|null);
                }

                /** Represents a CreateClearinghouse. */
                class CreateClearinghouse implements ICreateClearinghouse {

                    /**
                     * Constructs a new CreateClearinghouse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ICreateClearinghouse);

                    /** CreateClearinghouse publicKey. */
                    public publicKey: (Uint8Array|Buffer|string);

                    /** CreateClearinghouse keyFormat. */
                    public keyFormat: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat);

                    /** CreateClearinghouse accountComment. */
                    public accountComment: string;

                    /** CreateClearinghouse settlementMode. */
                    public settlementMode: (google.cloud.universalledger.v1.SettlementMode|keyof typeof google.cloud.universalledger.v1.SettlementMode);

                    /**
                     * Creates a new CreateClearinghouse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns CreateClearinghouse instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ICreateClearinghouse): google.cloud.universalledger.v1.CreateClearinghouse;

                    /**
                     * Encodes the specified CreateClearinghouse message. Does not implicitly {@link google.cloud.universalledger.v1.CreateClearinghouse.verify|verify} messages.
                     * @param message CreateClearinghouse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ICreateClearinghouse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified CreateClearinghouse message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.CreateClearinghouse.verify|verify} messages.
                     * @param message CreateClearinghouse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ICreateClearinghouse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a CreateClearinghouse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns CreateClearinghouse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.CreateClearinghouse;

                    /**
                     * Decodes a CreateClearinghouse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns CreateClearinghouse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.CreateClearinghouse;

                    /**
                     * Verifies a CreateClearinghouse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a CreateClearinghouse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns CreateClearinghouse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.CreateClearinghouse;

                    /**
                     * Creates a plain object from a CreateClearinghouse message. Also converts values to other types if specified.
                     * @param message CreateClearinghouse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.CreateClearinghouse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this CreateClearinghouse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for CreateClearinghouse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a TransferPlatformOperator. */
                interface ITransferPlatformOperator {

                    /** TransferPlatformOperator publicKey */
                    publicKey?: (Uint8Array|Buffer|string|null);

                    /** TransferPlatformOperator keyFormat */
                    keyFormat?: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat|null);

                    /** TransferPlatformOperator accountComment */
                    accountComment?: (string|null);
                }

                /** Represents a TransferPlatformOperator. */
                class TransferPlatformOperator implements ITransferPlatformOperator {

                    /**
                     * Constructs a new TransferPlatformOperator.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ITransferPlatformOperator);

                    /** TransferPlatformOperator publicKey. */
                    public publicKey: (Uint8Array|Buffer|string);

                    /** TransferPlatformOperator keyFormat. */
                    public keyFormat: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat);

                    /** TransferPlatformOperator accountComment. */
                    public accountComment: string;

                    /**
                     * Creates a new TransferPlatformOperator instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns TransferPlatformOperator instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ITransferPlatformOperator): google.cloud.universalledger.v1.TransferPlatformOperator;

                    /**
                     * Encodes the specified TransferPlatformOperator message. Does not implicitly {@link google.cloud.universalledger.v1.TransferPlatformOperator.verify|verify} messages.
                     * @param message TransferPlatformOperator message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ITransferPlatformOperator, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified TransferPlatformOperator message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.TransferPlatformOperator.verify|verify} messages.
                     * @param message TransferPlatformOperator message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ITransferPlatformOperator, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a TransferPlatformOperator message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns TransferPlatformOperator
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.TransferPlatformOperator;

                    /**
                     * Decodes a TransferPlatformOperator message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns TransferPlatformOperator
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.TransferPlatformOperator;

                    /**
                     * Verifies a TransferPlatformOperator message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a TransferPlatformOperator message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns TransferPlatformOperator
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.TransferPlatformOperator;

                    /**
                     * Creates a plain object from a TransferPlatformOperator message. Also converts values to other types if specified.
                     * @param message TransferPlatformOperator
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.TransferPlatformOperator, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this TransferPlatformOperator to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for TransferPlatformOperator
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a CreateCurrencyOperator. */
                interface ICreateCurrencyOperator {

                    /** CreateCurrencyOperator publicKey */
                    publicKey?: (Uint8Array|Buffer|string|null);

                    /** CreateCurrencyOperator keyFormat */
                    keyFormat?: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat|null);

                    /** CreateCurrencyOperator accountComment */
                    accountComment?: (string|null);

                    /** CreateCurrencyOperator currencyCode */
                    currencyCode?: (string|null);
                }

                /** Represents a CreateCurrencyOperator. */
                class CreateCurrencyOperator implements ICreateCurrencyOperator {

                    /**
                     * Constructs a new CreateCurrencyOperator.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ICreateCurrencyOperator);

                    /** CreateCurrencyOperator publicKey. */
                    public publicKey: (Uint8Array|Buffer|string);

                    /** CreateCurrencyOperator keyFormat. */
                    public keyFormat: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat);

                    /** CreateCurrencyOperator accountComment. */
                    public accountComment: string;

                    /** CreateCurrencyOperator currencyCode. */
                    public currencyCode: string;

                    /**
                     * Creates a new CreateCurrencyOperator instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns CreateCurrencyOperator instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ICreateCurrencyOperator): google.cloud.universalledger.v1.CreateCurrencyOperator;

                    /**
                     * Encodes the specified CreateCurrencyOperator message. Does not implicitly {@link google.cloud.universalledger.v1.CreateCurrencyOperator.verify|verify} messages.
                     * @param message CreateCurrencyOperator message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ICreateCurrencyOperator, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified CreateCurrencyOperator message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.CreateCurrencyOperator.verify|verify} messages.
                     * @param message CreateCurrencyOperator message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ICreateCurrencyOperator, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a CreateCurrencyOperator message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns CreateCurrencyOperator
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.CreateCurrencyOperator;

                    /**
                     * Decodes a CreateCurrencyOperator message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns CreateCurrencyOperator
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.CreateCurrencyOperator;

                    /**
                     * Verifies a CreateCurrencyOperator message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a CreateCurrencyOperator message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns CreateCurrencyOperator
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.CreateCurrencyOperator;

                    /**
                     * Creates a plain object from a CreateCurrencyOperator message. Also converts values to other types if specified.
                     * @param message CreateCurrencyOperator
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.CreateCurrencyOperator, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this CreateCurrencyOperator to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for CreateCurrencyOperator
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a TransferCurrencyOperator. */
                interface ITransferCurrencyOperator {

                    /** TransferCurrencyOperator publicKey */
                    publicKey?: (Uint8Array|Buffer|string|null);

                    /** TransferCurrencyOperator keyFormat */
                    keyFormat?: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat|null);

                    /** TransferCurrencyOperator accountComment */
                    accountComment?: (string|null);

                    /** TransferCurrencyOperator currencyOperatorId */
                    currencyOperatorId?: (string|null);
                }

                /** Represents a TransferCurrencyOperator. */
                class TransferCurrencyOperator implements ITransferCurrencyOperator {

                    /**
                     * Constructs a new TransferCurrencyOperator.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ITransferCurrencyOperator);

                    /** TransferCurrencyOperator publicKey. */
                    public publicKey: (Uint8Array|Buffer|string);

                    /** TransferCurrencyOperator keyFormat. */
                    public keyFormat: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat);

                    /** TransferCurrencyOperator accountComment. */
                    public accountComment: string;

                    /** TransferCurrencyOperator currencyOperatorId. */
                    public currencyOperatorId: string;

                    /**
                     * Creates a new TransferCurrencyOperator instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns TransferCurrencyOperator instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ITransferCurrencyOperator): google.cloud.universalledger.v1.TransferCurrencyOperator;

                    /**
                     * Encodes the specified TransferCurrencyOperator message. Does not implicitly {@link google.cloud.universalledger.v1.TransferCurrencyOperator.verify|verify} messages.
                     * @param message TransferCurrencyOperator message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ITransferCurrencyOperator, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified TransferCurrencyOperator message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.TransferCurrencyOperator.verify|verify} messages.
                     * @param message TransferCurrencyOperator message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ITransferCurrencyOperator, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a TransferCurrencyOperator message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns TransferCurrencyOperator
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.TransferCurrencyOperator;

                    /**
                     * Decodes a TransferCurrencyOperator message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns TransferCurrencyOperator
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.TransferCurrencyOperator;

                    /**
                     * Verifies a TransferCurrencyOperator message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a TransferCurrencyOperator message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns TransferCurrencyOperator
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.TransferCurrencyOperator;

                    /**
                     * Creates a plain object from a TransferCurrencyOperator message. Also converts values to other types if specified.
                     * @param message TransferCurrencyOperator
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.TransferCurrencyOperator, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this TransferCurrencyOperator to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for TransferCurrencyOperator
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a CreateSnapshot. */
                interface ICreateSnapshot {
                }

                /** Represents a CreateSnapshot. */
                class CreateSnapshot implements ICreateSnapshot {

                    /**
                     * Constructs a new CreateSnapshot.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ICreateSnapshot);

                    /**
                     * Creates a new CreateSnapshot instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns CreateSnapshot instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ICreateSnapshot): google.cloud.universalledger.v1.CreateSnapshot;

                    /**
                     * Encodes the specified CreateSnapshot message. Does not implicitly {@link google.cloud.universalledger.v1.CreateSnapshot.verify|verify} messages.
                     * @param message CreateSnapshot message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ICreateSnapshot, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified CreateSnapshot message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.CreateSnapshot.verify|verify} messages.
                     * @param message CreateSnapshot message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ICreateSnapshot, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a CreateSnapshot message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns CreateSnapshot
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.CreateSnapshot;

                    /**
                     * Decodes a CreateSnapshot message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns CreateSnapshot
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.CreateSnapshot;

                    /**
                     * Verifies a CreateSnapshot message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a CreateSnapshot message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns CreateSnapshot
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.CreateSnapshot;

                    /**
                     * Creates a plain object from a CreateSnapshot message. Also converts values to other types if specified.
                     * @param message CreateSnapshot
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.CreateSnapshot, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this CreateSnapshot to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for CreateSnapshot
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a CreateContract. */
                interface ICreateContract {

                    /** CreateContract contractBytes */
                    contractBytes?: (Uint8Array|Buffer|string|null);

                    /** CreateContract initArguments */
                    initArguments?: ({ [k: string]: google.cloud.universalledger.v1.IValue }|null);

                    /** CreateContract contractComment */
                    contractComment?: (string|null);
                }

                /** Represents a CreateContract. */
                class CreateContract implements ICreateContract {

                    /**
                     * Constructs a new CreateContract.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ICreateContract);

                    /** CreateContract contractBytes. */
                    public contractBytes: (Uint8Array|Buffer|string);

                    /** CreateContract initArguments. */
                    public initArguments: { [k: string]: google.cloud.universalledger.v1.IValue };

                    /** CreateContract contractComment. */
                    public contractComment: string;

                    /**
                     * Creates a new CreateContract instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns CreateContract instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ICreateContract): google.cloud.universalledger.v1.CreateContract;

                    /**
                     * Encodes the specified CreateContract message. Does not implicitly {@link google.cloud.universalledger.v1.CreateContract.verify|verify} messages.
                     * @param message CreateContract message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ICreateContract, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified CreateContract message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.CreateContract.verify|verify} messages.
                     * @param message CreateContract message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ICreateContract, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a CreateContract message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns CreateContract
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.CreateContract;

                    /**
                     * Decodes a CreateContract message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns CreateContract
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.CreateContract;

                    /**
                     * Verifies a CreateContract message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a CreateContract message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns CreateContract
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.CreateContract;

                    /**
                     * Creates a plain object from a CreateContract message. Also converts values to other types if specified.
                     * @param message CreateContract
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.CreateContract, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this CreateContract to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for CreateContract
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a GrantContractPermissions. */
                interface IGrantContractPermissions {

                    /** GrantContractPermissions contractId */
                    contractId?: (string|null);

                    /** GrantContractPermissions permissions */
                    permissions?: (google.cloud.universalledger.v1.ContractPermission[]|null);

                    /** GrantContractPermissions delegateContractId */
                    delegateContractId?: (string|null);
                }

                /** Represents a GrantContractPermissions. */
                class GrantContractPermissions implements IGrantContractPermissions {

                    /**
                     * Constructs a new GrantContractPermissions.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IGrantContractPermissions);

                    /** GrantContractPermissions contractId. */
                    public contractId: string;

                    /** GrantContractPermissions permissions. */
                    public permissions: google.cloud.universalledger.v1.ContractPermission[];

                    /** GrantContractPermissions delegateContractId. */
                    public delegateContractId: string;

                    /**
                     * Creates a new GrantContractPermissions instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns GrantContractPermissions instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IGrantContractPermissions): google.cloud.universalledger.v1.GrantContractPermissions;

                    /**
                     * Encodes the specified GrantContractPermissions message. Does not implicitly {@link google.cloud.universalledger.v1.GrantContractPermissions.verify|verify} messages.
                     * @param message GrantContractPermissions message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IGrantContractPermissions, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified GrantContractPermissions message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.GrantContractPermissions.verify|verify} messages.
                     * @param message GrantContractPermissions message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IGrantContractPermissions, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a GrantContractPermissions message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns GrantContractPermissions
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.GrantContractPermissions;

                    /**
                     * Decodes a GrantContractPermissions message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns GrantContractPermissions
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.GrantContractPermissions;

                    /**
                     * Verifies a GrantContractPermissions message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a GrantContractPermissions message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns GrantContractPermissions
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.GrantContractPermissions;

                    /**
                     * Creates a plain object from a GrantContractPermissions message. Also converts values to other types if specified.
                     * @param message GrantContractPermissions
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.GrantContractPermissions, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this GrantContractPermissions to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for GrantContractPermissions
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an InvokeContractMethod. */
                interface IInvokeContractMethod {

                    /** InvokeContractMethod contractId */
                    contractId?: (string|null);

                    /** InvokeContractMethod methodName */
                    methodName?: (string|null);

                    /** InvokeContractMethod methodArguments */
                    methodArguments?: ({ [k: string]: google.cloud.universalledger.v1.IValue }|null);

                    /** InvokeContractMethod payment */
                    payment?: (google.cloud.universalledger.v1.ICurrencyValue|null);
                }

                /** Represents an InvokeContractMethod. */
                class InvokeContractMethod implements IInvokeContractMethod {

                    /**
                     * Constructs a new InvokeContractMethod.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IInvokeContractMethod);

                    /** InvokeContractMethod contractId. */
                    public contractId: string;

                    /** InvokeContractMethod methodName. */
                    public methodName: string;

                    /** InvokeContractMethod methodArguments. */
                    public methodArguments: { [k: string]: google.cloud.universalledger.v1.IValue };

                    /** InvokeContractMethod payment. */
                    public payment?: (google.cloud.universalledger.v1.ICurrencyValue|null);

                    /**
                     * Creates a new InvokeContractMethod instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns InvokeContractMethod instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IInvokeContractMethod): google.cloud.universalledger.v1.InvokeContractMethod;

                    /**
                     * Encodes the specified InvokeContractMethod message. Does not implicitly {@link google.cloud.universalledger.v1.InvokeContractMethod.verify|verify} messages.
                     * @param message InvokeContractMethod message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IInvokeContractMethod, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified InvokeContractMethod message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.InvokeContractMethod.verify|verify} messages.
                     * @param message InvokeContractMethod message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IInvokeContractMethod, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an InvokeContractMethod message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns InvokeContractMethod
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.InvokeContractMethod;

                    /**
                     * Decodes an InvokeContractMethod message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns InvokeContractMethod
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.InvokeContractMethod;

                    /**
                     * Verifies an InvokeContractMethod message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an InvokeContractMethod message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns InvokeContractMethod
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.InvokeContractMethod;

                    /**
                     * Creates a plain object from an InvokeContractMethod message. Also converts values to other types if specified.
                     * @param message InvokeContractMethod
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.InvokeContractMethod, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this InvokeContractMethod to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for InvokeContractMethod
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a CreateContractTokenManager. */
                interface ICreateContractTokenManager {

                    /** CreateContractTokenManager publicKey */
                    publicKey?: (Uint8Array|Buffer|string|null);

                    /** CreateContractTokenManager accountComment */
                    accountComment?: (string|null);

                    /** CreateContractTokenManager keyFormat */
                    keyFormat?: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat|null);
                }

                /** Represents a CreateContractTokenManager. */
                class CreateContractTokenManager implements ICreateContractTokenManager {

                    /**
                     * Constructs a new CreateContractTokenManager.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ICreateContractTokenManager);

                    /** CreateContractTokenManager publicKey. */
                    public publicKey: (Uint8Array|Buffer|string);

                    /** CreateContractTokenManager accountComment. */
                    public accountComment: string;

                    /** CreateContractTokenManager keyFormat. */
                    public keyFormat: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat);

                    /**
                     * Creates a new CreateContractTokenManager instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns CreateContractTokenManager instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ICreateContractTokenManager): google.cloud.universalledger.v1.CreateContractTokenManager;

                    /**
                     * Encodes the specified CreateContractTokenManager message. Does not implicitly {@link google.cloud.universalledger.v1.CreateContractTokenManager.verify|verify} messages.
                     * @param message CreateContractTokenManager message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ICreateContractTokenManager, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified CreateContractTokenManager message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.CreateContractTokenManager.verify|verify} messages.
                     * @param message CreateContractTokenManager message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ICreateContractTokenManager, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a CreateContractTokenManager message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns CreateContractTokenManager
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.CreateContractTokenManager;

                    /**
                     * Decodes a CreateContractTokenManager message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns CreateContractTokenManager
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.CreateContractTokenManager;

                    /**
                     * Verifies a CreateContractTokenManager message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a CreateContractTokenManager message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns CreateContractTokenManager
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.CreateContractTokenManager;

                    /**
                     * Creates a plain object from a CreateContractTokenManager message. Also converts values to other types if specified.
                     * @param message CreateContractTokenManager
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.CreateContractTokenManager, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this CreateContractTokenManager to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for CreateContractTokenManager
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a TransferContractTokenManager. */
                interface ITransferContractTokenManager {

                    /** TransferContractTokenManager publicKey */
                    publicKey?: (Uint8Array|Buffer|string|null);

                    /** TransferContractTokenManager accountComment */
                    accountComment?: (string|null);

                    /** TransferContractTokenManager keyFormat */
                    keyFormat?: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat|null);
                }

                /** Represents a TransferContractTokenManager. */
                class TransferContractTokenManager implements ITransferContractTokenManager {

                    /**
                     * Constructs a new TransferContractTokenManager.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ITransferContractTokenManager);

                    /** TransferContractTokenManager publicKey. */
                    public publicKey: (Uint8Array|Buffer|string);

                    /** TransferContractTokenManager accountComment. */
                    public accountComment: string;

                    /** TransferContractTokenManager keyFormat. */
                    public keyFormat: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat);

                    /**
                     * Creates a new TransferContractTokenManager instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns TransferContractTokenManager instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ITransferContractTokenManager): google.cloud.universalledger.v1.TransferContractTokenManager;

                    /**
                     * Encodes the specified TransferContractTokenManager message. Does not implicitly {@link google.cloud.universalledger.v1.TransferContractTokenManager.verify|verify} messages.
                     * @param message TransferContractTokenManager message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ITransferContractTokenManager, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified TransferContractTokenManager message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.TransferContractTokenManager.verify|verify} messages.
                     * @param message TransferContractTokenManager message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ITransferContractTokenManager, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a TransferContractTokenManager message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns TransferContractTokenManager
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.TransferContractTokenManager;

                    /**
                     * Decodes a TransferContractTokenManager message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns TransferContractTokenManager
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.TransferContractTokenManager;

                    /**
                     * Verifies a TransferContractTokenManager message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a TransferContractTokenManager message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns TransferContractTokenManager
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.TransferContractTokenManager;

                    /**
                     * Creates a plain object from a TransferContractTokenManager message. Also converts values to other types if specified.
                     * @param message TransferContractTokenManager
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.TransferContractTokenManager, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this TransferContractTokenManager to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for TransferContractTokenManager
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a RemoveSigningPublicKey. */
                interface IRemoveSigningPublicKey {

                    /** RemoveSigningPublicKey keySlot */
                    keySlot?: (google.cloud.universalledger.v1.KeySlot|keyof typeof google.cloud.universalledger.v1.KeySlot|null);
                }

                /** Represents a RemoveSigningPublicKey. */
                class RemoveSigningPublicKey implements IRemoveSigningPublicKey {

                    /**
                     * Constructs a new RemoveSigningPublicKey.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IRemoveSigningPublicKey);

                    /** RemoveSigningPublicKey keySlot. */
                    public keySlot: (google.cloud.universalledger.v1.KeySlot|keyof typeof google.cloud.universalledger.v1.KeySlot);

                    /**
                     * Creates a new RemoveSigningPublicKey instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns RemoveSigningPublicKey instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IRemoveSigningPublicKey): google.cloud.universalledger.v1.RemoveSigningPublicKey;

                    /**
                     * Encodes the specified RemoveSigningPublicKey message. Does not implicitly {@link google.cloud.universalledger.v1.RemoveSigningPublicKey.verify|verify} messages.
                     * @param message RemoveSigningPublicKey message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IRemoveSigningPublicKey, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified RemoveSigningPublicKey message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.RemoveSigningPublicKey.verify|verify} messages.
                     * @param message RemoveSigningPublicKey message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IRemoveSigningPublicKey, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a RemoveSigningPublicKey message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns RemoveSigningPublicKey
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.RemoveSigningPublicKey;

                    /**
                     * Decodes a RemoveSigningPublicKey message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns RemoveSigningPublicKey
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.RemoveSigningPublicKey;

                    /**
                     * Verifies a RemoveSigningPublicKey message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a RemoveSigningPublicKey message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns RemoveSigningPublicKey
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.RemoveSigningPublicKey;

                    /**
                     * Creates a plain object from a RemoveSigningPublicKey message. Also converts values to other types if specified.
                     * @param message RemoveSigningPublicKey
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.RemoveSigningPublicKey, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this RemoveSigningPublicKey to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for RemoveSigningPublicKey
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ReplaceSigningPublicKey. */
                interface IReplaceSigningPublicKey {

                    /** ReplaceSigningPublicKey keySlot */
                    keySlot?: (google.cloud.universalledger.v1.KeySlot|keyof typeof google.cloud.universalledger.v1.KeySlot|null);

                    /** ReplaceSigningPublicKey newPublicKey */
                    newPublicKey?: (Uint8Array|Buffer|string|null);

                    /** ReplaceSigningPublicKey newKeyFormat */
                    newKeyFormat?: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat|null);
                }

                /** Represents a ReplaceSigningPublicKey. */
                class ReplaceSigningPublicKey implements IReplaceSigningPublicKey {

                    /**
                     * Constructs a new ReplaceSigningPublicKey.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IReplaceSigningPublicKey);

                    /** ReplaceSigningPublicKey keySlot. */
                    public keySlot: (google.cloud.universalledger.v1.KeySlot|keyof typeof google.cloud.universalledger.v1.KeySlot);

                    /** ReplaceSigningPublicKey newPublicKey. */
                    public newPublicKey: (Uint8Array|Buffer|string);

                    /** ReplaceSigningPublicKey newKeyFormat. */
                    public newKeyFormat: (google.cloud.universalledger.v1.KeyFormat|keyof typeof google.cloud.universalledger.v1.KeyFormat);

                    /**
                     * Creates a new ReplaceSigningPublicKey instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ReplaceSigningPublicKey instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IReplaceSigningPublicKey): google.cloud.universalledger.v1.ReplaceSigningPublicKey;

                    /**
                     * Encodes the specified ReplaceSigningPublicKey message. Does not implicitly {@link google.cloud.universalledger.v1.ReplaceSigningPublicKey.verify|verify} messages.
                     * @param message ReplaceSigningPublicKey message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IReplaceSigningPublicKey, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ReplaceSigningPublicKey message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.ReplaceSigningPublicKey.verify|verify} messages.
                     * @param message ReplaceSigningPublicKey message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IReplaceSigningPublicKey, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ReplaceSigningPublicKey message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ReplaceSigningPublicKey
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.ReplaceSigningPublicKey;

                    /**
                     * Decodes a ReplaceSigningPublicKey message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ReplaceSigningPublicKey
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.ReplaceSigningPublicKey;

                    /**
                     * Verifies a ReplaceSigningPublicKey message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ReplaceSigningPublicKey message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ReplaceSigningPublicKey
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.ReplaceSigningPublicKey;

                    /**
                     * Creates a plain object from a ReplaceSigningPublicKey message. Also converts values to other types if specified.
                     * @param message ReplaceSigningPublicKey
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.ReplaceSigningPublicKey, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ReplaceSigningPublicKey to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ReplaceSigningPublicKey
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** EventType enum. */
                enum EventType {
                    EVENT_TYPE_UNSPECIFIED = 0,
                    EVENT_TYPE_RECEIVED = 1,
                    EVENT_TYPE_BROADCASTED = 2,
                    EVENT_TYPE_ORDERED = 3,
                    EVENT_TYPE_EXECUTION_STARTED = 4,
                    EVENT_TYPE_EXECUTION_COMPLETED = 5,
                    EVENT_TYPE_FINALIZED = 6
                }

                /** Properties of a StatusEvent. */
                interface IStatusEvent {

                    /** StatusEvent eventTime */
                    eventTime?: (google.protobuf.ITimestamp|null);

                    /** StatusEvent eventType */
                    eventType?: (google.cloud.universalledger.v1.EventType|keyof typeof google.cloud.universalledger.v1.EventType|null);

                    /** StatusEvent eventDetails */
                    eventDetails?: (google.cloud.universalledger.v1.IEventDetails|null);
                }

                /** Represents a StatusEvent. */
                class StatusEvent implements IStatusEvent {

                    /**
                     * Constructs a new StatusEvent.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IStatusEvent);

                    /** StatusEvent eventTime. */
                    public eventTime?: (google.protobuf.ITimestamp|null);

                    /** StatusEvent eventType. */
                    public eventType: (google.cloud.universalledger.v1.EventType|keyof typeof google.cloud.universalledger.v1.EventType);

                    /** StatusEvent eventDetails. */
                    public eventDetails?: (google.cloud.universalledger.v1.IEventDetails|null);

                    /**
                     * Creates a new StatusEvent instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns StatusEvent instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IStatusEvent): google.cloud.universalledger.v1.StatusEvent;

                    /**
                     * Encodes the specified StatusEvent message. Does not implicitly {@link google.cloud.universalledger.v1.StatusEvent.verify|verify} messages.
                     * @param message StatusEvent message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IStatusEvent, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified StatusEvent message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.StatusEvent.verify|verify} messages.
                     * @param message StatusEvent message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IStatusEvent, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a StatusEvent message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns StatusEvent
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.StatusEvent;

                    /**
                     * Decodes a StatusEvent message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns StatusEvent
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.StatusEvent;

                    /**
                     * Verifies a StatusEvent message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a StatusEvent message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns StatusEvent
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.StatusEvent;

                    /**
                     * Creates a plain object from a StatusEvent message. Also converts values to other types if specified.
                     * @param message StatusEvent
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.StatusEvent, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this StatusEvent to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for StatusEvent
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an EventDetails. */
                interface IEventDetails {

                    /** EventDetails executionDetails */
                    executionDetails?: (google.cloud.universalledger.v1.IExecutionDetails|null);
                }

                /** Represents an EventDetails. */
                class EventDetails implements IEventDetails {

                    /**
                     * Constructs a new EventDetails.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IEventDetails);

                    /** EventDetails executionDetails. */
                    public executionDetails?: (google.cloud.universalledger.v1.IExecutionDetails|null);

                    /** EventDetails eventDetails. */
                    public eventDetails?: "executionDetails";

                    /**
                     * Creates a new EventDetails instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns EventDetails instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IEventDetails): google.cloud.universalledger.v1.EventDetails;

                    /**
                     * Encodes the specified EventDetails message. Does not implicitly {@link google.cloud.universalledger.v1.EventDetails.verify|verify} messages.
                     * @param message EventDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IEventDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified EventDetails message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.EventDetails.verify|verify} messages.
                     * @param message EventDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IEventDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an EventDetails message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns EventDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.EventDetails;

                    /**
                     * Decodes an EventDetails message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns EventDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.EventDetails;

                    /**
                     * Verifies an EventDetails message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an EventDetails message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns EventDetails
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.EventDetails;

                    /**
                     * Creates a plain object from an EventDetails message. Also converts values to other types if specified.
                     * @param message EventDetails
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.EventDetails, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this EventDetails to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for EventDetails
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an ExecutionDetails. */
                interface IExecutionDetails {

                    /** ExecutionDetails roundId */
                    roundId?: (number|Long|string|null);
                }

                /** Represents an ExecutionDetails. */
                class ExecutionDetails implements IExecutionDetails {

                    /**
                     * Constructs a new ExecutionDetails.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IExecutionDetails);

                    /** ExecutionDetails roundId. */
                    public roundId: (number|Long|string);

                    /**
                     * Creates a new ExecutionDetails instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ExecutionDetails instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IExecutionDetails): google.cloud.universalledger.v1.ExecutionDetails;

                    /**
                     * Encodes the specified ExecutionDetails message. Does not implicitly {@link google.cloud.universalledger.v1.ExecutionDetails.verify|verify} messages.
                     * @param message ExecutionDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IExecutionDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ExecutionDetails message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.ExecutionDetails.verify|verify} messages.
                     * @param message ExecutionDetails message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IExecutionDetails, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an ExecutionDetails message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ExecutionDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.ExecutionDetails;

                    /**
                     * Decodes an ExecutionDetails message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ExecutionDetails
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.ExecutionDetails;

                    /**
                     * Verifies an ExecutionDetails message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an ExecutionDetails message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ExecutionDetails
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.ExecutionDetails;

                    /**
                     * Creates a plain object from an ExecutionDetails message. Also converts values to other types if specified.
                     * @param message ExecutionDetails
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.ExecutionDetails, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ExecutionDetails to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ExecutionDetails
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ClientTransaction. */
                interface IClientTransaction {

                    /** ClientTransaction operational */
                    operational?: (google.protobuf.IAny|null);

                    /** ClientTransaction transferPlatformOperatorTransaction */
                    transferPlatformOperatorTransaction?: (google.cloud.universalledger.v1.ITransferPlatformOperator|null);

                    /** ClientTransaction createCurrencyOperatorTransaction */
                    createCurrencyOperatorTransaction?: (google.cloud.universalledger.v1.ICreateCurrencyOperator|null);

                    /** ClientTransaction transferCurrencyOperatorTransaction */
                    transferCurrencyOperatorTransaction?: (google.cloud.universalledger.v1.ITransferCurrencyOperator|null);

                    /** ClientTransaction createClearinghouseTransaction */
                    createClearinghouseTransaction?: (google.cloud.universalledger.v1.ICreateClearinghouse|null);

                    /** ClientTransaction createAccountManagerTransaction */
                    createAccountManagerTransaction?: (google.cloud.universalledger.v1.ICreateAccountManager|null);

                    /** ClientTransaction createTokenManagerTransaction */
                    createTokenManagerTransaction?: (google.cloud.universalledger.v1.ICreateTokenManager|null);

                    /** ClientTransaction increaseTokenIssuanceLimitTransaction */
                    increaseTokenIssuanceLimitTransaction?: (google.cloud.universalledger.v1.IIncreaseTokenIssuanceLimit|null);

                    /** ClientTransaction decreaseTokenIssuanceLimitTransaction */
                    decreaseTokenIssuanceLimitTransaction?: (google.cloud.universalledger.v1.IDecreaseTokenIssuanceLimit|null);

                    /** ClientTransaction settlementRequestTransaction */
                    settlementRequestTransaction?: (google.cloud.universalledger.v1.ISettlementRequest|null);

                    /** ClientTransaction mintTransaction */
                    mintTransaction?: (google.cloud.universalledger.v1.IMint|null);

                    /** ClientTransaction burnTransaction */
                    burnTransaction?: (google.cloud.universalledger.v1.IBurn|null);

                    /** ClientTransaction createAccountTransaction */
                    createAccountTransaction?: (google.cloud.universalledger.v1.ICreateAccount|null);

                    /** ClientTransaction deactivateAccountTransaction */
                    deactivateAccountTransaction?: (google.cloud.universalledger.v1.IDeactivateAccount|null);

                    /** ClientTransaction activateAccountTransaction */
                    activateAccountTransaction?: (google.cloud.universalledger.v1.IActivateAccount|null);

                    /** ClientTransaction addRolesTransaction */
                    addRolesTransaction?: (google.cloud.universalledger.v1.IAddRoles|null);

                    /** ClientTransaction removeRolesTransaction */
                    removeRolesTransaction?: (google.cloud.universalledger.v1.IRemoveRoles|null);

                    /** ClientTransaction changeAccountManagerTransaction */
                    changeAccountManagerTransaction?: (google.cloud.universalledger.v1.IChangeAccountManager|null);

                    /** ClientTransaction transferTransaction */
                    transferTransaction?: (google.cloud.universalledger.v1.ITransfer|null);

                    /** ClientTransaction createContractTransaction */
                    createContractTransaction?: (google.cloud.universalledger.v1.ICreateContract|null);

                    /** ClientTransaction grantContractPermissionsTransaction */
                    grantContractPermissionsTransaction?: (google.cloud.universalledger.v1.IGrantContractPermissions|null);

                    /** ClientTransaction invokeContractMethodTransaction */
                    invokeContractMethodTransaction?: (google.cloud.universalledger.v1.IInvokeContractMethod|null);

                    /** ClientTransaction createContractTokenManagerTransaction */
                    createContractTokenManagerTransaction?: (google.cloud.universalledger.v1.ICreateContractTokenManager|null);

                    /** ClientTransaction transferContractTokenManagerTransaction */
                    transferContractTokenManagerTransaction?: (google.cloud.universalledger.v1.ITransferContractTokenManager|null);

                    /** ClientTransaction removeSigningPublicKeyTransaction */
                    removeSigningPublicKeyTransaction?: (google.cloud.universalledger.v1.IRemoveSigningPublicKey|null);

                    /** ClientTransaction replaceSigningPublicKeyTransaction */
                    replaceSigningPublicKeyTransaction?: (google.cloud.universalledger.v1.IReplaceSigningPublicKey|null);

                    /** ClientTransaction chain */
                    chain?: (google.cloud.universalledger.v1.ITransactionChain|null);

                    /** ClientTransaction senderId */
                    senderId?: (string|null);

                    /** ClientTransaction otherSignatoryIds */
                    otherSignatoryIds?: (string[]|null);

                    /** ClientTransaction sequenceNumber */
                    sequenceNumber?: (number|Long|string|null);

                    /** ClientTransaction chainedUnit */
                    chainedUnit?: (boolean|null);

                    /** ClientTransaction network */
                    network?: (string|null);
                }

                /** Represents a ClientTransaction. */
                class ClientTransaction implements IClientTransaction {

                    /**
                     * Constructs a new ClientTransaction.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IClientTransaction);

                    /** ClientTransaction operational. */
                    public operational?: (google.protobuf.IAny|null);

                    /** ClientTransaction transferPlatformOperatorTransaction. */
                    public transferPlatformOperatorTransaction?: (google.cloud.universalledger.v1.ITransferPlatformOperator|null);

                    /** ClientTransaction createCurrencyOperatorTransaction. */
                    public createCurrencyOperatorTransaction?: (google.cloud.universalledger.v1.ICreateCurrencyOperator|null);

                    /** ClientTransaction transferCurrencyOperatorTransaction. */
                    public transferCurrencyOperatorTransaction?: (google.cloud.universalledger.v1.ITransferCurrencyOperator|null);

                    /** ClientTransaction createClearinghouseTransaction. */
                    public createClearinghouseTransaction?: (google.cloud.universalledger.v1.ICreateClearinghouse|null);

                    /** ClientTransaction createAccountManagerTransaction. */
                    public createAccountManagerTransaction?: (google.cloud.universalledger.v1.ICreateAccountManager|null);

                    /** ClientTransaction createTokenManagerTransaction. */
                    public createTokenManagerTransaction?: (google.cloud.universalledger.v1.ICreateTokenManager|null);

                    /** ClientTransaction increaseTokenIssuanceLimitTransaction. */
                    public increaseTokenIssuanceLimitTransaction?: (google.cloud.universalledger.v1.IIncreaseTokenIssuanceLimit|null);

                    /** ClientTransaction decreaseTokenIssuanceLimitTransaction. */
                    public decreaseTokenIssuanceLimitTransaction?: (google.cloud.universalledger.v1.IDecreaseTokenIssuanceLimit|null);

                    /** ClientTransaction settlementRequestTransaction. */
                    public settlementRequestTransaction?: (google.cloud.universalledger.v1.ISettlementRequest|null);

                    /** ClientTransaction mintTransaction. */
                    public mintTransaction?: (google.cloud.universalledger.v1.IMint|null);

                    /** ClientTransaction burnTransaction. */
                    public burnTransaction?: (google.cloud.universalledger.v1.IBurn|null);

                    /** ClientTransaction createAccountTransaction. */
                    public createAccountTransaction?: (google.cloud.universalledger.v1.ICreateAccount|null);

                    /** ClientTransaction deactivateAccountTransaction. */
                    public deactivateAccountTransaction?: (google.cloud.universalledger.v1.IDeactivateAccount|null);

                    /** ClientTransaction activateAccountTransaction. */
                    public activateAccountTransaction?: (google.cloud.universalledger.v1.IActivateAccount|null);

                    /** ClientTransaction addRolesTransaction. */
                    public addRolesTransaction?: (google.cloud.universalledger.v1.IAddRoles|null);

                    /** ClientTransaction removeRolesTransaction. */
                    public removeRolesTransaction?: (google.cloud.universalledger.v1.IRemoveRoles|null);

                    /** ClientTransaction changeAccountManagerTransaction. */
                    public changeAccountManagerTransaction?: (google.cloud.universalledger.v1.IChangeAccountManager|null);

                    /** ClientTransaction transferTransaction. */
                    public transferTransaction?: (google.cloud.universalledger.v1.ITransfer|null);

                    /** ClientTransaction createContractTransaction. */
                    public createContractTransaction?: (google.cloud.universalledger.v1.ICreateContract|null);

                    /** ClientTransaction grantContractPermissionsTransaction. */
                    public grantContractPermissionsTransaction?: (google.cloud.universalledger.v1.IGrantContractPermissions|null);

                    /** ClientTransaction invokeContractMethodTransaction. */
                    public invokeContractMethodTransaction?: (google.cloud.universalledger.v1.IInvokeContractMethod|null);

                    /** ClientTransaction createContractTokenManagerTransaction. */
                    public createContractTokenManagerTransaction?: (google.cloud.universalledger.v1.ICreateContractTokenManager|null);

                    /** ClientTransaction transferContractTokenManagerTransaction. */
                    public transferContractTokenManagerTransaction?: (google.cloud.universalledger.v1.ITransferContractTokenManager|null);

                    /** ClientTransaction removeSigningPublicKeyTransaction. */
                    public removeSigningPublicKeyTransaction?: (google.cloud.universalledger.v1.IRemoveSigningPublicKey|null);

                    /** ClientTransaction replaceSigningPublicKeyTransaction. */
                    public replaceSigningPublicKeyTransaction?: (google.cloud.universalledger.v1.IReplaceSigningPublicKey|null);

                    /** ClientTransaction chain. */
                    public chain?: (google.cloud.universalledger.v1.ITransactionChain|null);

                    /** ClientTransaction senderId. */
                    public senderId: string;

                    /** ClientTransaction otherSignatoryIds. */
                    public otherSignatoryIds: string[];

                    /** ClientTransaction sequenceNumber. */
                    public sequenceNumber: (number|Long|string);

                    /** ClientTransaction chainedUnit. */
                    public chainedUnit: boolean;

                    /** ClientTransaction network. */
                    public network: string;

                    /** ClientTransaction kind. */
                    public kind?: ("operational"|"transferPlatformOperatorTransaction"|"createCurrencyOperatorTransaction"|"transferCurrencyOperatorTransaction"|"createClearinghouseTransaction"|"createAccountManagerTransaction"|"createTokenManagerTransaction"|"increaseTokenIssuanceLimitTransaction"|"decreaseTokenIssuanceLimitTransaction"|"settlementRequestTransaction"|"mintTransaction"|"burnTransaction"|"createAccountTransaction"|"deactivateAccountTransaction"|"activateAccountTransaction"|"addRolesTransaction"|"removeRolesTransaction"|"changeAccountManagerTransaction"|"transferTransaction"|"createContractTransaction"|"grantContractPermissionsTransaction"|"invokeContractMethodTransaction"|"createContractTokenManagerTransaction"|"transferContractTokenManagerTransaction"|"removeSigningPublicKeyTransaction"|"replaceSigningPublicKeyTransaction"|"chain");

                    /**
                     * Creates a new ClientTransaction instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ClientTransaction instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IClientTransaction): google.cloud.universalledger.v1.ClientTransaction;

                    /**
                     * Encodes the specified ClientTransaction message. Does not implicitly {@link google.cloud.universalledger.v1.ClientTransaction.verify|verify} messages.
                     * @param message ClientTransaction message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IClientTransaction, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ClientTransaction message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.ClientTransaction.verify|verify} messages.
                     * @param message ClientTransaction message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IClientTransaction, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ClientTransaction message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ClientTransaction
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.ClientTransaction;

                    /**
                     * Decodes a ClientTransaction message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ClientTransaction
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.ClientTransaction;

                    /**
                     * Verifies a ClientTransaction message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ClientTransaction message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ClientTransaction
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.ClientTransaction;

                    /**
                     * Creates a plain object from a ClientTransaction message. Also converts values to other types if specified.
                     * @param message ClientTransaction
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.ClientTransaction, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ClientTransaction to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ClientTransaction
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a SignedTransaction. */
                interface ISignedTransaction {

                    /** SignedTransaction serializedClientTransaction */
                    serializedClientTransaction?: (Uint8Array|Buffer|string|null);

                    /** SignedTransaction senderSignature */
                    senderSignature?: (Uint8Array|Buffer|string|null);

                    /** SignedTransaction senderSigningKeySlot */
                    senderSigningKeySlot?: (google.cloud.universalledger.v1.KeySlot|keyof typeof google.cloud.universalledger.v1.KeySlot|null);

                    /** SignedTransaction otherSignatures */
                    otherSignatures?: (Uint8Array[]|null);

                    /** SignedTransaction otherSigningKeySlots */
                    otherSigningKeySlots?: (google.cloud.universalledger.v1.KeySlot[]|null);
                }

                /** Represents a SignedTransaction. */
                class SignedTransaction implements ISignedTransaction {

                    /**
                     * Constructs a new SignedTransaction.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ISignedTransaction);

                    /** SignedTransaction serializedClientTransaction. */
                    public serializedClientTransaction: (Uint8Array|Buffer|string);

                    /** SignedTransaction senderSignature. */
                    public senderSignature: (Uint8Array|Buffer|string);

                    /** SignedTransaction senderSigningKeySlot. */
                    public senderSigningKeySlot: (google.cloud.universalledger.v1.KeySlot|keyof typeof google.cloud.universalledger.v1.KeySlot);

                    /** SignedTransaction otherSignatures. */
                    public otherSignatures: Uint8Array[];

                    /** SignedTransaction otherSigningKeySlots. */
                    public otherSigningKeySlots: google.cloud.universalledger.v1.KeySlot[];

                    /**
                     * Creates a new SignedTransaction instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns SignedTransaction instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ISignedTransaction): google.cloud.universalledger.v1.SignedTransaction;

                    /**
                     * Encodes the specified SignedTransaction message. Does not implicitly {@link google.cloud.universalledger.v1.SignedTransaction.verify|verify} messages.
                     * @param message SignedTransaction message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ISignedTransaction, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified SignedTransaction message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.SignedTransaction.verify|verify} messages.
                     * @param message SignedTransaction message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ISignedTransaction, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a SignedTransaction message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns SignedTransaction
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.SignedTransaction;

                    /**
                     * Decodes a SignedTransaction message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns SignedTransaction
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.SignedTransaction;

                    /**
                     * Verifies a SignedTransaction message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a SignedTransaction message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns SignedTransaction
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.SignedTransaction;

                    /**
                     * Creates a plain object from a SignedTransaction message. Also converts values to other types if specified.
                     * @param message SignedTransaction
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.SignedTransaction, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this SignedTransaction to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for SignedTransaction
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a TransactionChain. */
                interface ITransactionChain {

                    /** TransactionChain units */
                    units?: (Uint8Array[]|null);
                }

                /** Represents a TransactionChain. */
                class TransactionChain implements ITransactionChain {

                    /**
                     * Constructs a new TransactionChain.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ITransactionChain);

                    /** TransactionChain units. */
                    public units: Uint8Array[];

                    /**
                     * Creates a new TransactionChain instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns TransactionChain instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ITransactionChain): google.cloud.universalledger.v1.TransactionChain;

                    /**
                     * Encodes the specified TransactionChain message. Does not implicitly {@link google.cloud.universalledger.v1.TransactionChain.verify|verify} messages.
                     * @param message TransactionChain message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ITransactionChain, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified TransactionChain message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.TransactionChain.verify|verify} messages.
                     * @param message TransactionChain message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ITransactionChain, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a TransactionChain message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns TransactionChain
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.TransactionChain;

                    /**
                     * Decodes a TransactionChain message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns TransactionChain
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.TransactionChain;

                    /**
                     * Verifies a TransactionChain message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a TransactionChain message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns TransactionChain
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.TransactionChain;

                    /**
                     * Creates a plain object from a TransactionChain message. Also converts values to other types if specified.
                     * @param message TransactionChain
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.TransactionChain, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this TransactionChain to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for TransactionChain
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a MerkleTree. */
                interface IMerkleTree {

                    /** MerkleTree rootDigestHex */
                    rootDigestHex?: (string|null);

                    /** MerkleTree numTransactions */
                    numTransactions?: (number|Long|string|null);
                }

                /** Represents a MerkleTree. */
                class MerkleTree implements IMerkleTree {

                    /**
                     * Constructs a new MerkleTree.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IMerkleTree);

                    /** MerkleTree rootDigestHex. */
                    public rootDigestHex: string;

                    /** MerkleTree numTransactions. */
                    public numTransactions: (number|Long|string);

                    /**
                     * Creates a new MerkleTree instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns MerkleTree instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IMerkleTree): google.cloud.universalledger.v1.MerkleTree;

                    /**
                     * Encodes the specified MerkleTree message. Does not implicitly {@link google.cloud.universalledger.v1.MerkleTree.verify|verify} messages.
                     * @param message MerkleTree message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IMerkleTree, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified MerkleTree message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.MerkleTree.verify|verify} messages.
                     * @param message MerkleTree message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IMerkleTree, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a MerkleTree message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns MerkleTree
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.MerkleTree;

                    /**
                     * Decodes a MerkleTree message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns MerkleTree
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.MerkleTree;

                    /**
                     * Verifies a MerkleTree message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a MerkleTree message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns MerkleTree
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.MerkleTree;

                    /**
                     * Creates a plain object from a MerkleTree message. Also converts values to other types if specified.
                     * @param message MerkleTree
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.MerkleTree, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this MerkleTree to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for MerkleTree
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a RoundCertificate. */
                interface IRoundCertificate {

                    /** RoundCertificate roundId */
                    roundId?: (number|Long|string|null);

                    /** RoundCertificate validatorId */
                    validatorId?: (string|null);

                    /** RoundCertificate roundStateChecksumHex */
                    roundStateChecksumHex?: (string|null);

                    /** RoundCertificate roundDeltaChecksumHex */
                    roundDeltaChecksumHex?: (string|null);

                    /** RoundCertificate merkleTree */
                    merkleTree?: (google.cloud.universalledger.v1.IMerkleTree|null);

                    /** RoundCertificate validatorSignatures */
                    validatorSignatures?: (Uint8Array[]|null);

                    /** RoundCertificate isFinalized */
                    isFinalized?: (boolean|null);
                }

                /** Represents a RoundCertificate. */
                class RoundCertificate implements IRoundCertificate {

                    /**
                     * Constructs a new RoundCertificate.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IRoundCertificate);

                    /** RoundCertificate roundId. */
                    public roundId: (number|Long|string);

                    /** RoundCertificate validatorId. */
                    public validatorId: string;

                    /** RoundCertificate roundStateChecksumHex. */
                    public roundStateChecksumHex: string;

                    /** RoundCertificate roundDeltaChecksumHex. */
                    public roundDeltaChecksumHex: string;

                    /** RoundCertificate merkleTree. */
                    public merkleTree?: (google.cloud.universalledger.v1.IMerkleTree|null);

                    /** RoundCertificate validatorSignatures. */
                    public validatorSignatures: Uint8Array[];

                    /** RoundCertificate isFinalized. */
                    public isFinalized: boolean;

                    /**
                     * Creates a new RoundCertificate instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns RoundCertificate instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IRoundCertificate): google.cloud.universalledger.v1.RoundCertificate;

                    /**
                     * Encodes the specified RoundCertificate message. Does not implicitly {@link google.cloud.universalledger.v1.RoundCertificate.verify|verify} messages.
                     * @param message RoundCertificate message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IRoundCertificate, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified RoundCertificate message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.RoundCertificate.verify|verify} messages.
                     * @param message RoundCertificate message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IRoundCertificate, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a RoundCertificate message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns RoundCertificate
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.RoundCertificate;

                    /**
                     * Decodes a RoundCertificate message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns RoundCertificate
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.RoundCertificate;

                    /**
                     * Verifies a RoundCertificate message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a RoundCertificate message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns RoundCertificate
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.RoundCertificate;

                    /**
                     * Creates a plain object from a RoundCertificate message. Also converts values to other types if specified.
                     * @param message RoundCertificate
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.RoundCertificate, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this RoundCertificate to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for RoundCertificate
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a TransactionEffect. */
                interface ITransactionEffect {

                    /** TransactionEffect key */
                    key?: (Uint8Array|Buffer|string|null);

                    /** TransactionEffect oldVal */
                    oldVal?: (Uint8Array|Buffer|string|null);

                    /** TransactionEffect newVal */
                    newVal?: (Uint8Array|Buffer|string|null);

                    /** TransactionEffect deltaVal */
                    deltaVal?: (number|Long|string|null);
                }

                /** Represents a TransactionEffect. */
                class TransactionEffect implements ITransactionEffect {

                    /**
                     * Constructs a new TransactionEffect.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ITransactionEffect);

                    /** TransactionEffect key. */
                    public key: (Uint8Array|Buffer|string);

                    /** TransactionEffect oldVal. */
                    public oldVal: (Uint8Array|Buffer|string);

                    /** TransactionEffect newVal. */
                    public newVal: (Uint8Array|Buffer|string);

                    /** TransactionEffect deltaVal. */
                    public deltaVal: (number|Long|string);

                    /**
                     * Creates a new TransactionEffect instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns TransactionEffect instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ITransactionEffect): google.cloud.universalledger.v1.TransactionEffect;

                    /**
                     * Encodes the specified TransactionEffect message. Does not implicitly {@link google.cloud.universalledger.v1.TransactionEffect.verify|verify} messages.
                     * @param message TransactionEffect message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ITransactionEffect, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified TransactionEffect message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.TransactionEffect.verify|verify} messages.
                     * @param message TransactionEffect message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ITransactionEffect, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a TransactionEffect message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns TransactionEffect
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.TransactionEffect;

                    /**
                     * Decodes a TransactionEffect message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns TransactionEffect
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.TransactionEffect;

                    /**
                     * Verifies a TransactionEffect message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a TransactionEffect message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns TransactionEffect
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.TransactionEffect;

                    /**
                     * Creates a plain object from a TransactionEffect message. Also converts values to other types if specified.
                     * @param message TransactionEffect
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.TransactionEffect, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this TransactionEffect to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for TransactionEffect
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a TransactionStatus. */
                interface ITransactionStatus {

                    /** TransactionStatus code */
                    code?: (number|null);

                    /** TransactionStatus message */
                    message?: (Uint8Array|Buffer|string|null);
                }

                /** Represents a TransactionStatus. */
                class TransactionStatus implements ITransactionStatus {

                    /**
                     * Constructs a new TransactionStatus.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ITransactionStatus);

                    /** TransactionStatus code. */
                    public code: number;

                    /** TransactionStatus message. */
                    public message: (Uint8Array|Buffer|string);

                    /**
                     * Creates a new TransactionStatus instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns TransactionStatus instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ITransactionStatus): google.cloud.universalledger.v1.TransactionStatus;

                    /**
                     * Encodes the specified TransactionStatus message. Does not implicitly {@link google.cloud.universalledger.v1.TransactionStatus.verify|verify} messages.
                     * @param message TransactionStatus message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ITransactionStatus, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified TransactionStatus message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.TransactionStatus.verify|verify} messages.
                     * @param message TransactionStatus message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ITransactionStatus, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a TransactionStatus message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns TransactionStatus
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.TransactionStatus;

                    /**
                     * Decodes a TransactionStatus message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns TransactionStatus
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.TransactionStatus;

                    /**
                     * Verifies a TransactionStatus message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a TransactionStatus message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns TransactionStatus
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.TransactionStatus;

                    /**
                     * Creates a plain object from a TransactionStatus message. Also converts values to other types if specified.
                     * @param message TransactionStatus
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.TransactionStatus, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this TransactionStatus to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for TransactionStatus
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a TransactionEffects. */
                interface ITransactionEffects {

                    /** TransactionEffects status */
                    status?: (google.cloud.universalledger.v1.ITransactionStatus|null);

                    /** TransactionEffects effects */
                    effects?: (google.cloud.universalledger.v1.ITransactionEffect[]|null);
                }

                /** Represents a TransactionEffects. */
                class TransactionEffects implements ITransactionEffects {

                    /**
                     * Constructs a new TransactionEffects.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ITransactionEffects);

                    /** TransactionEffects status. */
                    public status?: (google.cloud.universalledger.v1.ITransactionStatus|null);

                    /** TransactionEffects effects. */
                    public effects: google.cloud.universalledger.v1.ITransactionEffect[];

                    /**
                     * Creates a new TransactionEffects instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns TransactionEffects instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ITransactionEffects): google.cloud.universalledger.v1.TransactionEffects;

                    /**
                     * Encodes the specified TransactionEffects message. Does not implicitly {@link google.cloud.universalledger.v1.TransactionEffects.verify|verify} messages.
                     * @param message TransactionEffects message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ITransactionEffects, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified TransactionEffects message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.TransactionEffects.verify|verify} messages.
                     * @param message TransactionEffects message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ITransactionEffects, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a TransactionEffects message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns TransactionEffects
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.TransactionEffects;

                    /**
                     * Decodes a TransactionEffects message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns TransactionEffects
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.TransactionEffects;

                    /**
                     * Verifies a TransactionEffects message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a TransactionEffects message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns TransactionEffects
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.TransactionEffects;

                    /**
                     * Creates a plain object from a TransactionEffects message. Also converts values to other types if specified.
                     * @param message TransactionEffects
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.TransactionEffects, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this TransactionEffects to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for TransactionEffects
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a TransactionEvent. */
                interface ITransactionEvent {

                    /** TransactionEvent type */
                    type?: (string|null);

                    /** TransactionEvent attributes */
                    attributes?: (google.cloud.universalledger.v1.TransactionEvent.IEventAttribute[]|null);
                }

                /** Represents a TransactionEvent. */
                class TransactionEvent implements ITransactionEvent {

                    /**
                     * Constructs a new TransactionEvent.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ITransactionEvent);

                    /** TransactionEvent type. */
                    public type: string;

                    /** TransactionEvent attributes. */
                    public attributes: google.cloud.universalledger.v1.TransactionEvent.IEventAttribute[];

                    /**
                     * Creates a new TransactionEvent instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns TransactionEvent instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ITransactionEvent): google.cloud.universalledger.v1.TransactionEvent;

                    /**
                     * Encodes the specified TransactionEvent message. Does not implicitly {@link google.cloud.universalledger.v1.TransactionEvent.verify|verify} messages.
                     * @param message TransactionEvent message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ITransactionEvent, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified TransactionEvent message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.TransactionEvent.verify|verify} messages.
                     * @param message TransactionEvent message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ITransactionEvent, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a TransactionEvent message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns TransactionEvent
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.TransactionEvent;

                    /**
                     * Decodes a TransactionEvent message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns TransactionEvent
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.TransactionEvent;

                    /**
                     * Verifies a TransactionEvent message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a TransactionEvent message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns TransactionEvent
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.TransactionEvent;

                    /**
                     * Creates a plain object from a TransactionEvent message. Also converts values to other types if specified.
                     * @param message TransactionEvent
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.TransactionEvent, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this TransactionEvent to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for TransactionEvent
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                namespace TransactionEvent {

                    /** Properties of an EventAttribute. */
                    interface IEventAttribute {

                        /** EventAttribute key */
                        key?: (string|null);

                        /** EventAttribute value */
                        value?: (string|null);
                    }

                    /** Represents an EventAttribute. */
                    class EventAttribute implements IEventAttribute {

                        /**
                         * Constructs a new EventAttribute.
                         * @param [properties] Properties to set
                         */
                        constructor(properties?: google.cloud.universalledger.v1.TransactionEvent.IEventAttribute);

                        /** EventAttribute key. */
                        public key: string;

                        /** EventAttribute value. */
                        public value: string;

                        /**
                         * Creates a new EventAttribute instance using the specified properties.
                         * @param [properties] Properties to set
                         * @returns EventAttribute instance
                         */
                        public static create(properties?: google.cloud.universalledger.v1.TransactionEvent.IEventAttribute): google.cloud.universalledger.v1.TransactionEvent.EventAttribute;

                        /**
                         * Encodes the specified EventAttribute message. Does not implicitly {@link google.cloud.universalledger.v1.TransactionEvent.EventAttribute.verify|verify} messages.
                         * @param message EventAttribute message or plain object to encode
                         * @param [writer] Writer to encode to
                         * @returns Writer
                         */
                        public static encode(message: google.cloud.universalledger.v1.TransactionEvent.IEventAttribute, writer?: $protobuf.Writer): $protobuf.Writer;

                        /**
                         * Encodes the specified EventAttribute message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.TransactionEvent.EventAttribute.verify|verify} messages.
                         * @param message EventAttribute message or plain object to encode
                         * @param [writer] Writer to encode to
                         * @returns Writer
                         */
                        public static encodeDelimited(message: google.cloud.universalledger.v1.TransactionEvent.IEventAttribute, writer?: $protobuf.Writer): $protobuf.Writer;

                        /**
                         * Decodes an EventAttribute message from the specified reader or buffer.
                         * @param reader Reader or buffer to decode from
                         * @param [length] Message length if known beforehand
                         * @returns EventAttribute
                         * @throws {Error} If the payload is not a reader or valid buffer
                         * @throws {$protobuf.util.ProtocolError} If required fields are missing
                         */
                        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.TransactionEvent.EventAttribute;

                        /**
                         * Decodes an EventAttribute message from the specified reader or buffer, length delimited.
                         * @param reader Reader or buffer to decode from
                         * @returns EventAttribute
                         * @throws {Error} If the payload is not a reader or valid buffer
                         * @throws {$protobuf.util.ProtocolError} If required fields are missing
                         */
                        public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.TransactionEvent.EventAttribute;

                        /**
                         * Verifies an EventAttribute message.
                         * @param message Plain object to verify
                         * @returns `null` if valid, otherwise the reason why it is not
                         */
                        public static verify(message: { [k: string]: any }): (string|null);

                        /**
                         * Creates an EventAttribute message from a plain object. Also converts values to their respective internal types.
                         * @param object Plain object
                         * @returns EventAttribute
                         */
                        public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.TransactionEvent.EventAttribute;

                        /**
                         * Creates a plain object from an EventAttribute message. Also converts values to other types if specified.
                         * @param message EventAttribute
                         * @param [options] Conversion options
                         * @returns Plain object
                         */
                        public static toObject(message: google.cloud.universalledger.v1.TransactionEvent.EventAttribute, options?: $protobuf.IConversionOptions): { [k: string]: any };

                        /**
                         * Converts this EventAttribute to JSON.
                         * @returns JSON object
                         */
                        public toJSON(): { [k: string]: any };

                        /**
                         * Gets the default type url for EventAttribute
                         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                         * @returns The default type url
                         */
                        public static getTypeUrl(typeUrlPrefix?: string): string;
                    }
                }

                /** Properties of a TransactionCertificate. */
                interface ITransactionCertificate {

                    /** TransactionCertificate transactionDigestHex */
                    transactionDigestHex?: (string|null);

                    /** TransactionCertificate roundId */
                    roundId?: (number|Long|string|null);

                    /** TransactionCertificate transactionEffects */
                    transactionEffects?: (google.cloud.universalledger.v1.ITransactionEffects|null);

                    /** TransactionCertificate events */
                    events?: (google.cloud.universalledger.v1.ITransactionEvent[]|null);

                    /** TransactionCertificate transactionEffectsStateChecksumHex */
                    transactionEffectsStateChecksumHex?: (string|null);

                    /** TransactionCertificate certificationResultsDigestHex */
                    certificationResultsDigestHex?: (string|null);
                }

                /** Represents a TransactionCertificate. */
                class TransactionCertificate implements ITransactionCertificate {

                    /**
                     * Constructs a new TransactionCertificate.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ITransactionCertificate);

                    /** TransactionCertificate transactionDigestHex. */
                    public transactionDigestHex: string;

                    /** TransactionCertificate roundId. */
                    public roundId: (number|Long|string);

                    /** TransactionCertificate transactionEffects. */
                    public transactionEffects?: (google.cloud.universalledger.v1.ITransactionEffects|null);

                    /** TransactionCertificate events. */
                    public events: google.cloud.universalledger.v1.ITransactionEvent[];

                    /** TransactionCertificate transactionEffectsStateChecksumHex. */
                    public transactionEffectsStateChecksumHex: string;

                    /** TransactionCertificate certificationResultsDigestHex. */
                    public certificationResultsDigestHex: string;

                    /**
                     * Creates a new TransactionCertificate instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns TransactionCertificate instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ITransactionCertificate): google.cloud.universalledger.v1.TransactionCertificate;

                    /**
                     * Encodes the specified TransactionCertificate message. Does not implicitly {@link google.cloud.universalledger.v1.TransactionCertificate.verify|verify} messages.
                     * @param message TransactionCertificate message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ITransactionCertificate, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified TransactionCertificate message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.TransactionCertificate.verify|verify} messages.
                     * @param message TransactionCertificate message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ITransactionCertificate, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a TransactionCertificate message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns TransactionCertificate
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.TransactionCertificate;

                    /**
                     * Decodes a TransactionCertificate message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns TransactionCertificate
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.TransactionCertificate;

                    /**
                     * Verifies a TransactionCertificate message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a TransactionCertificate message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns TransactionCertificate
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.TransactionCertificate;

                    /**
                     * Creates a plain object from a TransactionCertificate message. Also converts values to other types if specified.
                     * @param message TransactionCertificate
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.TransactionCertificate, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this TransactionCertificate to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for TransactionCertificate
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ProofOfInclusion. */
                interface IProofOfInclusion {

                    /** ProofOfInclusion transactionCertificate */
                    transactionCertificate?: (google.cloud.universalledger.v1.ITransactionCertificate|null);

                    /** ProofOfInclusion roundCertificate */
                    roundCertificate?: (google.cloud.universalledger.v1.IRoundCertificate|null);

                    /** ProofOfInclusion pathToRoundRoot */
                    pathToRoundRoot?: (google.cloud.universalledger.v1.ProofOfInclusion.IMerkleTreeNode[]|null);
                }

                /** Represents a ProofOfInclusion. */
                class ProofOfInclusion implements IProofOfInclusion {

                    /**
                     * Constructs a new ProofOfInclusion.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IProofOfInclusion);

                    /** ProofOfInclusion transactionCertificate. */
                    public transactionCertificate?: (google.cloud.universalledger.v1.ITransactionCertificate|null);

                    /** ProofOfInclusion roundCertificate. */
                    public roundCertificate?: (google.cloud.universalledger.v1.IRoundCertificate|null);

                    /** ProofOfInclusion pathToRoundRoot. */
                    public pathToRoundRoot: google.cloud.universalledger.v1.ProofOfInclusion.IMerkleTreeNode[];

                    /**
                     * Creates a new ProofOfInclusion instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ProofOfInclusion instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IProofOfInclusion): google.cloud.universalledger.v1.ProofOfInclusion;

                    /**
                     * Encodes the specified ProofOfInclusion message. Does not implicitly {@link google.cloud.universalledger.v1.ProofOfInclusion.verify|verify} messages.
                     * @param message ProofOfInclusion message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IProofOfInclusion, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ProofOfInclusion message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.ProofOfInclusion.verify|verify} messages.
                     * @param message ProofOfInclusion message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IProofOfInclusion, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ProofOfInclusion message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ProofOfInclusion
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.ProofOfInclusion;

                    /**
                     * Decodes a ProofOfInclusion message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ProofOfInclusion
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.ProofOfInclusion;

                    /**
                     * Verifies a ProofOfInclusion message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ProofOfInclusion message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ProofOfInclusion
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.ProofOfInclusion;

                    /**
                     * Creates a plain object from a ProofOfInclusion message. Also converts values to other types if specified.
                     * @param message ProofOfInclusion
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.ProofOfInclusion, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ProofOfInclusion to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ProofOfInclusion
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                namespace ProofOfInclusion {

                    /** Properties of a MerkleTreeNode. */
                    interface IMerkleTreeNode {

                        /** MerkleTreeNode leftChildDigestHex */
                        leftChildDigestHex?: (string|null);

                        /** MerkleTreeNode rightChildDigestHex */
                        rightChildDigestHex?: (string|null);
                    }

                    /** Represents a MerkleTreeNode. */
                    class MerkleTreeNode implements IMerkleTreeNode {

                        /**
                         * Constructs a new MerkleTreeNode.
                         * @param [properties] Properties to set
                         */
                        constructor(properties?: google.cloud.universalledger.v1.ProofOfInclusion.IMerkleTreeNode);

                        /** MerkleTreeNode leftChildDigestHex. */
                        public leftChildDigestHex: string;

                        /** MerkleTreeNode rightChildDigestHex. */
                        public rightChildDigestHex: string;

                        /**
                         * Creates a new MerkleTreeNode instance using the specified properties.
                         * @param [properties] Properties to set
                         * @returns MerkleTreeNode instance
                         */
                        public static create(properties?: google.cloud.universalledger.v1.ProofOfInclusion.IMerkleTreeNode): google.cloud.universalledger.v1.ProofOfInclusion.MerkleTreeNode;

                        /**
                         * Encodes the specified MerkleTreeNode message. Does not implicitly {@link google.cloud.universalledger.v1.ProofOfInclusion.MerkleTreeNode.verify|verify} messages.
                         * @param message MerkleTreeNode message or plain object to encode
                         * @param [writer] Writer to encode to
                         * @returns Writer
                         */
                        public static encode(message: google.cloud.universalledger.v1.ProofOfInclusion.IMerkleTreeNode, writer?: $protobuf.Writer): $protobuf.Writer;

                        /**
                         * Encodes the specified MerkleTreeNode message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.ProofOfInclusion.MerkleTreeNode.verify|verify} messages.
                         * @param message MerkleTreeNode message or plain object to encode
                         * @param [writer] Writer to encode to
                         * @returns Writer
                         */
                        public static encodeDelimited(message: google.cloud.universalledger.v1.ProofOfInclusion.IMerkleTreeNode, writer?: $protobuf.Writer): $protobuf.Writer;

                        /**
                         * Decodes a MerkleTreeNode message from the specified reader or buffer.
                         * @param reader Reader or buffer to decode from
                         * @param [length] Message length if known beforehand
                         * @returns MerkleTreeNode
                         * @throws {Error} If the payload is not a reader or valid buffer
                         * @throws {$protobuf.util.ProtocolError} If required fields are missing
                         */
                        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.ProofOfInclusion.MerkleTreeNode;

                        /**
                         * Decodes a MerkleTreeNode message from the specified reader or buffer, length delimited.
                         * @param reader Reader or buffer to decode from
                         * @returns MerkleTreeNode
                         * @throws {Error} If the payload is not a reader or valid buffer
                         * @throws {$protobuf.util.ProtocolError} If required fields are missing
                         */
                        public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.ProofOfInclusion.MerkleTreeNode;

                        /**
                         * Verifies a MerkleTreeNode message.
                         * @param message Plain object to verify
                         * @returns `null` if valid, otherwise the reason why it is not
                         */
                        public static verify(message: { [k: string]: any }): (string|null);

                        /**
                         * Creates a MerkleTreeNode message from a plain object. Also converts values to their respective internal types.
                         * @param object Plain object
                         * @returns MerkleTreeNode
                         */
                        public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.ProofOfInclusion.MerkleTreeNode;

                        /**
                         * Creates a plain object from a MerkleTreeNode message. Also converts values to other types if specified.
                         * @param message MerkleTreeNode
                         * @param [options] Conversion options
                         * @returns Plain object
                         */
                        public static toObject(message: google.cloud.universalledger.v1.ProofOfInclusion.MerkleTreeNode, options?: $protobuf.IConversionOptions): { [k: string]: any };

                        /**
                         * Converts this MerkleTreeNode to JSON.
                         * @returns JSON object
                         */
                        public toJSON(): { [k: string]: any };

                        /**
                         * Gets the default type url for MerkleTreeNode
                         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                         * @returns The default type url
                         */
                        public static getTypeUrl(typeUrlPrefix?: string): string;
                    }
                }

                /** Properties of a TransactionAttempt. */
                interface ITransactionAttempt {

                    /** TransactionAttempt status */
                    status?: (google.cloud.universalledger.v1.TransactionAttempt.TransactionStatus|keyof typeof google.cloud.universalledger.v1.TransactionAttempt.TransactionStatus|null);

                    /** TransactionAttempt proofOfInclusion */
                    proofOfInclusion?: (google.cloud.universalledger.v1.IProofOfInclusion|null);

                    /** TransactionAttempt statusEvents */
                    statusEvents?: (google.cloud.universalledger.v1.IStatusEvent[]|null);
                }

                /** Represents a TransactionAttempt. */
                class TransactionAttempt implements ITransactionAttempt {

                    /**
                     * Constructs a new TransactionAttempt.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ITransactionAttempt);

                    /** TransactionAttempt status. */
                    public status: (google.cloud.universalledger.v1.TransactionAttempt.TransactionStatus|keyof typeof google.cloud.universalledger.v1.TransactionAttempt.TransactionStatus);

                    /** TransactionAttempt proofOfInclusion. */
                    public proofOfInclusion?: (google.cloud.universalledger.v1.IProofOfInclusion|null);

                    /** TransactionAttempt statusEvents. */
                    public statusEvents: google.cloud.universalledger.v1.IStatusEvent[];

                    /**
                     * Creates a new TransactionAttempt instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns TransactionAttempt instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ITransactionAttempt): google.cloud.universalledger.v1.TransactionAttempt;

                    /**
                     * Encodes the specified TransactionAttempt message. Does not implicitly {@link google.cloud.universalledger.v1.TransactionAttempt.verify|verify} messages.
                     * @param message TransactionAttempt message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ITransactionAttempt, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified TransactionAttempt message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.TransactionAttempt.verify|verify} messages.
                     * @param message TransactionAttempt message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ITransactionAttempt, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a TransactionAttempt message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns TransactionAttempt
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.TransactionAttempt;

                    /**
                     * Decodes a TransactionAttempt message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns TransactionAttempt
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.TransactionAttempt;

                    /**
                     * Verifies a TransactionAttempt message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a TransactionAttempt message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns TransactionAttempt
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.TransactionAttempt;

                    /**
                     * Creates a plain object from a TransactionAttempt message. Also converts values to other types if specified.
                     * @param message TransactionAttempt
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.TransactionAttempt, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this TransactionAttempt to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for TransactionAttempt
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                namespace TransactionAttempt {

                    /** TransactionStatus enum. */
                    enum TransactionStatus {
                        TRANSACTION_STATUS_UNSPECIFIED = 0,
                        PENDING = 1,
                        FINALIZED = 2
                    }
                }

                /** Properties of a SignedQueryRequest. */
                interface ISignedQueryRequest {

                    /** SignedQueryRequest serializedClientQuery */
                    serializedClientQuery?: (Uint8Array|Buffer|string|null);

                    /** SignedQueryRequest senderSignature */
                    senderSignature?: (Uint8Array|Buffer|string|null);

                    /** SignedQueryRequest senderSigningKeySlot */
                    senderSigningKeySlot?: (google.cloud.universalledger.v1.KeySlot|keyof typeof google.cloud.universalledger.v1.KeySlot|null);
                }

                /** Represents a SignedQueryRequest. */
                class SignedQueryRequest implements ISignedQueryRequest {

                    /**
                     * Constructs a new SignedQueryRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ISignedQueryRequest);

                    /** SignedQueryRequest serializedClientQuery. */
                    public serializedClientQuery: (Uint8Array|Buffer|string);

                    /** SignedQueryRequest senderSignature. */
                    public senderSignature: (Uint8Array|Buffer|string);

                    /** SignedQueryRequest senderSigningKeySlot. */
                    public senderSigningKeySlot: (google.cloud.universalledger.v1.KeySlot|keyof typeof google.cloud.universalledger.v1.KeySlot);

                    /**
                     * Creates a new SignedQueryRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns SignedQueryRequest instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ISignedQueryRequest): google.cloud.universalledger.v1.SignedQueryRequest;

                    /**
                     * Encodes the specified SignedQueryRequest message. Does not implicitly {@link google.cloud.universalledger.v1.SignedQueryRequest.verify|verify} messages.
                     * @param message SignedQueryRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ISignedQueryRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified SignedQueryRequest message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.SignedQueryRequest.verify|verify} messages.
                     * @param message SignedQueryRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ISignedQueryRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a SignedQueryRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns SignedQueryRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.SignedQueryRequest;

                    /**
                     * Decodes a SignedQueryRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns SignedQueryRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.SignedQueryRequest;

                    /**
                     * Verifies a SignedQueryRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a SignedQueryRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns SignedQueryRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.SignedQueryRequest;

                    /**
                     * Creates a plain object from a SignedQueryRequest message. Also converts values to other types if specified.
                     * @param message SignedQueryRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.SignedQueryRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this SignedQueryRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for SignedQueryRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ClientQuery. */
                interface IClientQuery {

                    /** ClientQuery accountQuery */
                    accountQuery?: (google.cloud.universalledger.v1.IAccountQuery|null);

                    /** ClientQuery transactionStateQuery */
                    transactionStateQuery?: (google.cloud.universalledger.v1.ITransactionStateQuery|null);

                    /** ClientQuery senderId */
                    senderId?: (string|null);

                    /** ClientQuery expireTime */
                    expireTime?: (google.protobuf.ITimestamp|null);
                }

                /** Represents a ClientQuery. */
                class ClientQuery implements IClientQuery {

                    /**
                     * Constructs a new ClientQuery.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IClientQuery);

                    /** ClientQuery accountQuery. */
                    public accountQuery?: (google.cloud.universalledger.v1.IAccountQuery|null);

                    /** ClientQuery transactionStateQuery. */
                    public transactionStateQuery?: (google.cloud.universalledger.v1.ITransactionStateQuery|null);

                    /** ClientQuery senderId. */
                    public senderId: string;

                    /** ClientQuery expireTime. */
                    public expireTime?: (google.protobuf.ITimestamp|null);

                    /** ClientQuery kind. */
                    public kind?: ("accountQuery"|"transactionStateQuery");

                    /**
                     * Creates a new ClientQuery instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ClientQuery instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IClientQuery): google.cloud.universalledger.v1.ClientQuery;

                    /**
                     * Encodes the specified ClientQuery message. Does not implicitly {@link google.cloud.universalledger.v1.ClientQuery.verify|verify} messages.
                     * @param message ClientQuery message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IClientQuery, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ClientQuery message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.ClientQuery.verify|verify} messages.
                     * @param message ClientQuery message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IClientQuery, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ClientQuery message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ClientQuery
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.ClientQuery;

                    /**
                     * Decodes a ClientQuery message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ClientQuery
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.ClientQuery;

                    /**
                     * Verifies a ClientQuery message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ClientQuery message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ClientQuery
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.ClientQuery;

                    /**
                     * Creates a plain object from a ClientQuery message. Also converts values to other types if specified.
                     * @param message ClientQuery
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.ClientQuery, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ClientQuery to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ClientQuery
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an AccountQuery. */
                interface IAccountQuery {

                    /** AccountQuery accountId */
                    accountId?: (string|null);

                    /** AccountQuery roundId */
                    roundId?: (number|Long|string|null);
                }

                /** Represents an AccountQuery. */
                class AccountQuery implements IAccountQuery {

                    /**
                     * Constructs a new AccountQuery.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IAccountQuery);

                    /** AccountQuery accountId. */
                    public accountId: string;

                    /** AccountQuery roundId. */
                    public roundId: (number|Long|string);

                    /**
                     * Creates a new AccountQuery instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns AccountQuery instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IAccountQuery): google.cloud.universalledger.v1.AccountQuery;

                    /**
                     * Encodes the specified AccountQuery message. Does not implicitly {@link google.cloud.universalledger.v1.AccountQuery.verify|verify} messages.
                     * @param message AccountQuery message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IAccountQuery, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified AccountQuery message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.AccountQuery.verify|verify} messages.
                     * @param message AccountQuery message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IAccountQuery, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an AccountQuery message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns AccountQuery
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.AccountQuery;

                    /**
                     * Decodes an AccountQuery message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns AccountQuery
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.AccountQuery;

                    /**
                     * Verifies an AccountQuery message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an AccountQuery message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns AccountQuery
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.AccountQuery;

                    /**
                     * Creates a plain object from an AccountQuery message. Also converts values to other types if specified.
                     * @param message AccountQuery
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.AccountQuery, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this AccountQuery to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for AccountQuery
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a TransactionStateQuery. */
                interface ITransactionStateQuery {

                    /** TransactionStateQuery transactionDigestHex */
                    transactionDigestHex?: (string|null);
                }

                /** Represents a TransactionStateQuery. */
                class TransactionStateQuery implements ITransactionStateQuery {

                    /**
                     * Constructs a new TransactionStateQuery.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ITransactionStateQuery);

                    /** TransactionStateQuery transactionDigestHex. */
                    public transactionDigestHex: string;

                    /**
                     * Creates a new TransactionStateQuery instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns TransactionStateQuery instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ITransactionStateQuery): google.cloud.universalledger.v1.TransactionStateQuery;

                    /**
                     * Encodes the specified TransactionStateQuery message. Does not implicitly {@link google.cloud.universalledger.v1.TransactionStateQuery.verify|verify} messages.
                     * @param message TransactionStateQuery message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ITransactionStateQuery, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified TransactionStateQuery message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.TransactionStateQuery.verify|verify} messages.
                     * @param message TransactionStateQuery message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ITransactionStateQuery, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a TransactionStateQuery message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns TransactionStateQuery
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.TransactionStateQuery;

                    /**
                     * Decodes a TransactionStateQuery message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns TransactionStateQuery
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.TransactionStateQuery;

                    /**
                     * Verifies a TransactionStateQuery message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a TransactionStateQuery message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns TransactionStateQuery
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.TransactionStateQuery;

                    /**
                     * Creates a plain object from a TransactionStateQuery message. Also converts values to other types if specified.
                     * @param message TransactionStateQuery
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.TransactionStateQuery, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this TransactionStateQuery to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for TransactionStateQuery
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a TransactionState. */
                interface ITransactionState {

                    /** TransactionState transactionAttempts */
                    transactionAttempts?: (google.cloud.universalledger.v1.ITransactionAttempt[]|null);
                }

                /** Represents a TransactionState. */
                class TransactionState implements ITransactionState {

                    /**
                     * Constructs a new TransactionState.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ITransactionState);

                    /** TransactionState transactionAttempts. */
                    public transactionAttempts: google.cloud.universalledger.v1.ITransactionAttempt[];

                    /**
                     * Creates a new TransactionState instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns TransactionState instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ITransactionState): google.cloud.universalledger.v1.TransactionState;

                    /**
                     * Encodes the specified TransactionState message. Does not implicitly {@link google.cloud.universalledger.v1.TransactionState.verify|verify} messages.
                     * @param message TransactionState message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ITransactionState, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified TransactionState message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.TransactionState.verify|verify} messages.
                     * @param message TransactionState message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ITransactionState, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a TransactionState message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns TransactionState
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.TransactionState;

                    /**
                     * Decodes a TransactionState message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns TransactionState
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.TransactionState;

                    /**
                     * Verifies a TransactionState message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a TransactionState message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns TransactionState
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.TransactionState;

                    /**
                     * Creates a plain object from a TransactionState message. Also converts values to other types if specified.
                     * @param message TransactionState
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.TransactionState, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this TransactionState to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for TransactionState
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Represents an UniversalLedger */
                class UniversalLedger extends $protobuf.rpc.Service {

                    /**
                     * Constructs a new UniversalLedger service.
                     * @param rpcImpl RPC implementation
                     * @param [requestDelimited=false] Whether requests are length-delimited
                     * @param [responseDelimited=false] Whether responses are length-delimited
                     */
                    constructor(rpcImpl: $protobuf.RPCImpl, requestDelimited?: boolean, responseDelimited?: boolean);

                    /**
                     * Creates new UniversalLedger service using the specified rpc implementation.
                     * @param rpcImpl RPC implementation
                     * @param [requestDelimited=false] Whether requests are length-delimited
                     * @param [responseDelimited=false] Whether responses are length-delimited
                     * @returns RPC service. Useful where requests and/or responses are streamed.
                     */
                    public static create(rpcImpl: $protobuf.RPCImpl, requestDelimited?: boolean, responseDelimited?: boolean): UniversalLedger;

                    /**
                     * Calls SubmitTransaction.
                     * @param request SubmitTransactionRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and SubmitTransactionResponse
                     */
                    public submitTransaction(request: google.cloud.universalledger.v1.ISubmitTransactionRequest, callback: google.cloud.universalledger.v1.UniversalLedger.SubmitTransactionCallback): void;

                    /**
                     * Calls SubmitTransaction.
                     * @param request SubmitTransactionRequest message or plain object
                     * @returns Promise
                     */
                    public submitTransaction(request: google.cloud.universalledger.v1.ISubmitTransactionRequest): Promise<google.cloud.universalledger.v1.SubmitTransactionResponse>;

                    /**
                     * Calls ListEndpoints.
                     * @param request ListEndpointsRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and ListEndpointsResponse
                     */
                    public listEndpoints(request: google.cloud.universalledger.v1.IListEndpointsRequest, callback: google.cloud.universalledger.v1.UniversalLedger.ListEndpointsCallback): void;

                    /**
                     * Calls ListEndpoints.
                     * @param request ListEndpointsRequest message or plain object
                     * @returns Promise
                     */
                    public listEndpoints(request: google.cloud.universalledger.v1.IListEndpointsRequest): Promise<google.cloud.universalledger.v1.ListEndpointsResponse>;

                    /**
                     * Calls GetEndpoint.
                     * @param request GetEndpointRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and Endpoint
                     */
                    public getEndpoint(request: google.cloud.universalledger.v1.IGetEndpointRequest, callback: google.cloud.universalledger.v1.UniversalLedger.GetEndpointCallback): void;

                    /**
                     * Calls GetEndpoint.
                     * @param request GetEndpointRequest message or plain object
                     * @returns Promise
                     */
                    public getEndpoint(request: google.cloud.universalledger.v1.IGetEndpointRequest): Promise<google.cloud.universalledger.v1.Endpoint>;

                    /**
                     * Calls SubmitOperationalTransaction.
                     * @param request SubmitOperationalTransactionRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and SubmitOperationalTransactionResponse
                     */
                    public submitOperationalTransaction(request: google.cloud.universalledger.v1.ISubmitOperationalTransactionRequest, callback: google.cloud.universalledger.v1.UniversalLedger.SubmitOperationalTransactionCallback): void;

                    /**
                     * Calls SubmitOperationalTransaction.
                     * @param request SubmitOperationalTransactionRequest message or plain object
                     * @returns Promise
                     */
                    public submitOperationalTransaction(request: google.cloud.universalledger.v1.ISubmitOperationalTransactionRequest): Promise<google.cloud.universalledger.v1.SubmitOperationalTransactionResponse>;

                    /**
                     * Calls QueryTransactionState.
                     * @param request QueryTransactionStateRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and QueryTransactionStateResponse
                     */
                    public queryTransactionState(request: google.cloud.universalledger.v1.IQueryTransactionStateRequest, callback: google.cloud.universalledger.v1.UniversalLedger.QueryTransactionStateCallback): void;

                    /**
                     * Calls QueryTransactionState.
                     * @param request QueryTransactionStateRequest message or plain object
                     * @returns Promise
                     */
                    public queryTransactionState(request: google.cloud.universalledger.v1.IQueryTransactionStateRequest): Promise<google.cloud.universalledger.v1.QueryTransactionStateResponse>;

                    /**
                     * Calls QueryAccount.
                     * @param request QueryAccountRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and QueryAccountResponse
                     */
                    public queryAccount(request: google.cloud.universalledger.v1.IQueryAccountRequest, callback: google.cloud.universalledger.v1.UniversalLedger.QueryAccountCallback): void;

                    /**
                     * Calls QueryAccount.
                     * @param request QueryAccountRequest message or plain object
                     * @returns Promise
                     */
                    public queryAccount(request: google.cloud.universalledger.v1.IQueryAccountRequest): Promise<google.cloud.universalledger.v1.QueryAccountResponse>;

                    /**
                     * Calls QueryData.
                     * @param request QueryDataRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and QueryDataResponse
                     */
                    public queryData(request: google.cloud.universalledger.v1.IQueryDataRequest, callback: google.cloud.universalledger.v1.UniversalLedger.QueryDataCallback): void;

                    /**
                     * Calls QueryData.
                     * @param request QueryDataRequest message or plain object
                     * @returns Promise
                     */
                    public queryData(request: google.cloud.universalledger.v1.IQueryDataRequest): Promise<google.cloud.universalledger.v1.QueryDataResponse>;
                }

                namespace UniversalLedger {

                    /**
                     * Callback as used by {@link google.cloud.universalledger.v1.UniversalLedger|submitTransaction}.
                     * @param error Error, if any
                     * @param [response] SubmitTransactionResponse
                     */
                    type SubmitTransactionCallback = (error: (Error|null), response?: google.cloud.universalledger.v1.SubmitTransactionResponse) => void;

                    /**
                     * Callback as used by {@link google.cloud.universalledger.v1.UniversalLedger|listEndpoints}.
                     * @param error Error, if any
                     * @param [response] ListEndpointsResponse
                     */
                    type ListEndpointsCallback = (error: (Error|null), response?: google.cloud.universalledger.v1.ListEndpointsResponse) => void;

                    /**
                     * Callback as used by {@link google.cloud.universalledger.v1.UniversalLedger|getEndpoint}.
                     * @param error Error, if any
                     * @param [response] Endpoint
                     */
                    type GetEndpointCallback = (error: (Error|null), response?: google.cloud.universalledger.v1.Endpoint) => void;

                    /**
                     * Callback as used by {@link google.cloud.universalledger.v1.UniversalLedger|submitOperationalTransaction}.
                     * @param error Error, if any
                     * @param [response] SubmitOperationalTransactionResponse
                     */
                    type SubmitOperationalTransactionCallback = (error: (Error|null), response?: google.cloud.universalledger.v1.SubmitOperationalTransactionResponse) => void;

                    /**
                     * Callback as used by {@link google.cloud.universalledger.v1.UniversalLedger|queryTransactionState}.
                     * @param error Error, if any
                     * @param [response] QueryTransactionStateResponse
                     */
                    type QueryTransactionStateCallback = (error: (Error|null), response?: google.cloud.universalledger.v1.QueryTransactionStateResponse) => void;

                    /**
                     * Callback as used by {@link google.cloud.universalledger.v1.UniversalLedger|queryAccount}.
                     * @param error Error, if any
                     * @param [response] QueryAccountResponse
                     */
                    type QueryAccountCallback = (error: (Error|null), response?: google.cloud.universalledger.v1.QueryAccountResponse) => void;

                    /**
                     * Callback as used by {@link google.cloud.universalledger.v1.UniversalLedger|queryData}.
                     * @param error Error, if any
                     * @param [response] QueryDataResponse
                     */
                    type QueryDataCallback = (error: (Error|null), response?: google.cloud.universalledger.v1.QueryDataResponse) => void;
                }

                /** Properties of an Endpoint. */
                interface IEndpoint {

                    /** Endpoint name */
                    name?: (string|null);
                }

                /** Represents an Endpoint. */
                class Endpoint implements IEndpoint {

                    /**
                     * Constructs a new Endpoint.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IEndpoint);

                    /** Endpoint name. */
                    public name: string;

                    /**
                     * Creates a new Endpoint instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns Endpoint instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IEndpoint): google.cloud.universalledger.v1.Endpoint;

                    /**
                     * Encodes the specified Endpoint message. Does not implicitly {@link google.cloud.universalledger.v1.Endpoint.verify|verify} messages.
                     * @param message Endpoint message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IEndpoint, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified Endpoint message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.Endpoint.verify|verify} messages.
                     * @param message Endpoint message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IEndpoint, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an Endpoint message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns Endpoint
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.Endpoint;

                    /**
                     * Decodes an Endpoint message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns Endpoint
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.Endpoint;

                    /**
                     * Verifies an Endpoint message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an Endpoint message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns Endpoint
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.Endpoint;

                    /**
                     * Creates a plain object from an Endpoint message. Also converts values to other types if specified.
                     * @param message Endpoint
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.Endpoint, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this Endpoint to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for Endpoint
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ListEndpointsRequest. */
                interface IListEndpointsRequest {

                    /** ListEndpointsRequest parent */
                    parent?: (string|null);

                    /** ListEndpointsRequest pageSize */
                    pageSize?: (number|null);

                    /** ListEndpointsRequest pageToken */
                    pageToken?: (string|null);
                }

                /** Represents a ListEndpointsRequest. */
                class ListEndpointsRequest implements IListEndpointsRequest {

                    /**
                     * Constructs a new ListEndpointsRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IListEndpointsRequest);

                    /** ListEndpointsRequest parent. */
                    public parent: string;

                    /** ListEndpointsRequest pageSize. */
                    public pageSize: number;

                    /** ListEndpointsRequest pageToken. */
                    public pageToken: string;

                    /**
                     * Creates a new ListEndpointsRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ListEndpointsRequest instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IListEndpointsRequest): google.cloud.universalledger.v1.ListEndpointsRequest;

                    /**
                     * Encodes the specified ListEndpointsRequest message. Does not implicitly {@link google.cloud.universalledger.v1.ListEndpointsRequest.verify|verify} messages.
                     * @param message ListEndpointsRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IListEndpointsRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ListEndpointsRequest message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.ListEndpointsRequest.verify|verify} messages.
                     * @param message ListEndpointsRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IListEndpointsRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ListEndpointsRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ListEndpointsRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.ListEndpointsRequest;

                    /**
                     * Decodes a ListEndpointsRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ListEndpointsRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.ListEndpointsRequest;

                    /**
                     * Verifies a ListEndpointsRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ListEndpointsRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ListEndpointsRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.ListEndpointsRequest;

                    /**
                     * Creates a plain object from a ListEndpointsRequest message. Also converts values to other types if specified.
                     * @param message ListEndpointsRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.ListEndpointsRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ListEndpointsRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ListEndpointsRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ListEndpointsResponse. */
                interface IListEndpointsResponse {

                    /** ListEndpointsResponse endpoints */
                    endpoints?: (google.cloud.universalledger.v1.IEndpoint[]|null);

                    /** ListEndpointsResponse nextPageToken */
                    nextPageToken?: (string|null);
                }

                /** Represents a ListEndpointsResponse. */
                class ListEndpointsResponse implements IListEndpointsResponse {

                    /**
                     * Constructs a new ListEndpointsResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IListEndpointsResponse);

                    /** ListEndpointsResponse endpoints. */
                    public endpoints: google.cloud.universalledger.v1.IEndpoint[];

                    /** ListEndpointsResponse nextPageToken. */
                    public nextPageToken: string;

                    /**
                     * Creates a new ListEndpointsResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ListEndpointsResponse instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IListEndpointsResponse): google.cloud.universalledger.v1.ListEndpointsResponse;

                    /**
                     * Encodes the specified ListEndpointsResponse message. Does not implicitly {@link google.cloud.universalledger.v1.ListEndpointsResponse.verify|verify} messages.
                     * @param message ListEndpointsResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IListEndpointsResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ListEndpointsResponse message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.ListEndpointsResponse.verify|verify} messages.
                     * @param message ListEndpointsResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IListEndpointsResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ListEndpointsResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ListEndpointsResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.ListEndpointsResponse;

                    /**
                     * Decodes a ListEndpointsResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ListEndpointsResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.ListEndpointsResponse;

                    /**
                     * Verifies a ListEndpointsResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ListEndpointsResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ListEndpointsResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.ListEndpointsResponse;

                    /**
                     * Creates a plain object from a ListEndpointsResponse message. Also converts values to other types if specified.
                     * @param message ListEndpointsResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.ListEndpointsResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ListEndpointsResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ListEndpointsResponse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a GetEndpointRequest. */
                interface IGetEndpointRequest {

                    /** GetEndpointRequest name */
                    name?: (string|null);
                }

                /** Represents a GetEndpointRequest. */
                class GetEndpointRequest implements IGetEndpointRequest {

                    /**
                     * Constructs a new GetEndpointRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IGetEndpointRequest);

                    /** GetEndpointRequest name. */
                    public name: string;

                    /**
                     * Creates a new GetEndpointRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns GetEndpointRequest instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IGetEndpointRequest): google.cloud.universalledger.v1.GetEndpointRequest;

                    /**
                     * Encodes the specified GetEndpointRequest message. Does not implicitly {@link google.cloud.universalledger.v1.GetEndpointRequest.verify|verify} messages.
                     * @param message GetEndpointRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IGetEndpointRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified GetEndpointRequest message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.GetEndpointRequest.verify|verify} messages.
                     * @param message GetEndpointRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IGetEndpointRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a GetEndpointRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns GetEndpointRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.GetEndpointRequest;

                    /**
                     * Decodes a GetEndpointRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns GetEndpointRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.GetEndpointRequest;

                    /**
                     * Verifies a GetEndpointRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a GetEndpointRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns GetEndpointRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.GetEndpointRequest;

                    /**
                     * Creates a plain object from a GetEndpointRequest message. Also converts values to other types if specified.
                     * @param message GetEndpointRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.GetEndpointRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this GetEndpointRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for GetEndpointRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a QueryAccountRequest. */
                interface IQueryAccountRequest {

                    /** QueryAccountRequest endpoint */
                    endpoint?: (string|null);

                    /** QueryAccountRequest accountId */
                    accountId?: (string|null);

                    /** QueryAccountRequest roundId */
                    roundId?: (number|Long|string|null);
                }

                /** Represents a QueryAccountRequest. */
                class QueryAccountRequest implements IQueryAccountRequest {

                    /**
                     * Constructs a new QueryAccountRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IQueryAccountRequest);

                    /** QueryAccountRequest endpoint. */
                    public endpoint: string;

                    /** QueryAccountRequest accountId. */
                    public accountId: string;

                    /** QueryAccountRequest roundId. */
                    public roundId: (number|Long|string);

                    /**
                     * Creates a new QueryAccountRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns QueryAccountRequest instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IQueryAccountRequest): google.cloud.universalledger.v1.QueryAccountRequest;

                    /**
                     * Encodes the specified QueryAccountRequest message. Does not implicitly {@link google.cloud.universalledger.v1.QueryAccountRequest.verify|verify} messages.
                     * @param message QueryAccountRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IQueryAccountRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified QueryAccountRequest message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.QueryAccountRequest.verify|verify} messages.
                     * @param message QueryAccountRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IQueryAccountRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a QueryAccountRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns QueryAccountRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.QueryAccountRequest;

                    /**
                     * Decodes a QueryAccountRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns QueryAccountRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.QueryAccountRequest;

                    /**
                     * Verifies a QueryAccountRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a QueryAccountRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns QueryAccountRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.QueryAccountRequest;

                    /**
                     * Creates a plain object from a QueryAccountRequest message. Also converts values to other types if specified.
                     * @param message QueryAccountRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.QueryAccountRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this QueryAccountRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for QueryAccountRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a QueryAccountResponse. */
                interface IQueryAccountResponse {

                    /** QueryAccountResponse account */
                    account?: (google.cloud.universalledger.v1.IAccount|null);
                }

                /** Represents a QueryAccountResponse. */
                class QueryAccountResponse implements IQueryAccountResponse {

                    /**
                     * Constructs a new QueryAccountResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IQueryAccountResponse);

                    /** QueryAccountResponse account. */
                    public account?: (google.cloud.universalledger.v1.IAccount|null);

                    /**
                     * Creates a new QueryAccountResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns QueryAccountResponse instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IQueryAccountResponse): google.cloud.universalledger.v1.QueryAccountResponse;

                    /**
                     * Encodes the specified QueryAccountResponse message. Does not implicitly {@link google.cloud.universalledger.v1.QueryAccountResponse.verify|verify} messages.
                     * @param message QueryAccountResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IQueryAccountResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified QueryAccountResponse message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.QueryAccountResponse.verify|verify} messages.
                     * @param message QueryAccountResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IQueryAccountResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a QueryAccountResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns QueryAccountResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.QueryAccountResponse;

                    /**
                     * Decodes a QueryAccountResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns QueryAccountResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.QueryAccountResponse;

                    /**
                     * Verifies a QueryAccountResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a QueryAccountResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns QueryAccountResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.QueryAccountResponse;

                    /**
                     * Creates a plain object from a QueryAccountResponse message. Also converts values to other types if specified.
                     * @param message QueryAccountResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.QueryAccountResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this QueryAccountResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for QueryAccountResponse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a SubmitTransactionRequest. */
                interface ISubmitTransactionRequest {

                    /** SubmitTransactionRequest endpoint */
                    endpoint?: (string|null);

                    /** SubmitTransactionRequest serializedSignedTransaction */
                    serializedSignedTransaction?: (Uint8Array|Buffer|string|null);
                }

                /** Represents a SubmitTransactionRequest. */
                class SubmitTransactionRequest implements ISubmitTransactionRequest {

                    /**
                     * Constructs a new SubmitTransactionRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ISubmitTransactionRequest);

                    /** SubmitTransactionRequest endpoint. */
                    public endpoint: string;

                    /** SubmitTransactionRequest serializedSignedTransaction. */
                    public serializedSignedTransaction: (Uint8Array|Buffer|string);

                    /**
                     * Creates a new SubmitTransactionRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns SubmitTransactionRequest instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ISubmitTransactionRequest): google.cloud.universalledger.v1.SubmitTransactionRequest;

                    /**
                     * Encodes the specified SubmitTransactionRequest message. Does not implicitly {@link google.cloud.universalledger.v1.SubmitTransactionRequest.verify|verify} messages.
                     * @param message SubmitTransactionRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ISubmitTransactionRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified SubmitTransactionRequest message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.SubmitTransactionRequest.verify|verify} messages.
                     * @param message SubmitTransactionRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ISubmitTransactionRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a SubmitTransactionRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns SubmitTransactionRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.SubmitTransactionRequest;

                    /**
                     * Decodes a SubmitTransactionRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns SubmitTransactionRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.SubmitTransactionRequest;

                    /**
                     * Verifies a SubmitTransactionRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a SubmitTransactionRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns SubmitTransactionRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.SubmitTransactionRequest;

                    /**
                     * Creates a plain object from a SubmitTransactionRequest message. Also converts values to other types if specified.
                     * @param message SubmitTransactionRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.SubmitTransactionRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this SubmitTransactionRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for SubmitTransactionRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a SubmitTransactionResponse. */
                interface ISubmitTransactionResponse {

                    /** SubmitTransactionResponse transactionDigestHex */
                    transactionDigestHex?: (string|null);
                }

                /** Represents a SubmitTransactionResponse. */
                class SubmitTransactionResponse implements ISubmitTransactionResponse {

                    /**
                     * Constructs a new SubmitTransactionResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ISubmitTransactionResponse);

                    /** SubmitTransactionResponse transactionDigestHex. */
                    public transactionDigestHex: string;

                    /**
                     * Creates a new SubmitTransactionResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns SubmitTransactionResponse instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ISubmitTransactionResponse): google.cloud.universalledger.v1.SubmitTransactionResponse;

                    /**
                     * Encodes the specified SubmitTransactionResponse message. Does not implicitly {@link google.cloud.universalledger.v1.SubmitTransactionResponse.verify|verify} messages.
                     * @param message SubmitTransactionResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ISubmitTransactionResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified SubmitTransactionResponse message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.SubmitTransactionResponse.verify|verify} messages.
                     * @param message SubmitTransactionResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ISubmitTransactionResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a SubmitTransactionResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns SubmitTransactionResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.SubmitTransactionResponse;

                    /**
                     * Decodes a SubmitTransactionResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns SubmitTransactionResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.SubmitTransactionResponse;

                    /**
                     * Verifies a SubmitTransactionResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a SubmitTransactionResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns SubmitTransactionResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.SubmitTransactionResponse;

                    /**
                     * Creates a plain object from a SubmitTransactionResponse message. Also converts values to other types if specified.
                     * @param message SubmitTransactionResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.SubmitTransactionResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this SubmitTransactionResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for SubmitTransactionResponse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a SubmitOperationalTransactionRequest. */
                interface ISubmitOperationalTransactionRequest {

                    /** SubmitOperationalTransactionRequest endpoint */
                    endpoint?: (string|null);

                    /** SubmitOperationalTransactionRequest serializedSignedOperationalTransaction */
                    serializedSignedOperationalTransaction?: (Uint8Array|Buffer|string|null);
                }

                /** Represents a SubmitOperationalTransactionRequest. */
                class SubmitOperationalTransactionRequest implements ISubmitOperationalTransactionRequest {

                    /**
                     * Constructs a new SubmitOperationalTransactionRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ISubmitOperationalTransactionRequest);

                    /** SubmitOperationalTransactionRequest endpoint. */
                    public endpoint: string;

                    /** SubmitOperationalTransactionRequest serializedSignedOperationalTransaction. */
                    public serializedSignedOperationalTransaction: (Uint8Array|Buffer|string);

                    /**
                     * Creates a new SubmitOperationalTransactionRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns SubmitOperationalTransactionRequest instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ISubmitOperationalTransactionRequest): google.cloud.universalledger.v1.SubmitOperationalTransactionRequest;

                    /**
                     * Encodes the specified SubmitOperationalTransactionRequest message. Does not implicitly {@link google.cloud.universalledger.v1.SubmitOperationalTransactionRequest.verify|verify} messages.
                     * @param message SubmitOperationalTransactionRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ISubmitOperationalTransactionRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified SubmitOperationalTransactionRequest message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.SubmitOperationalTransactionRequest.verify|verify} messages.
                     * @param message SubmitOperationalTransactionRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ISubmitOperationalTransactionRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a SubmitOperationalTransactionRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns SubmitOperationalTransactionRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.SubmitOperationalTransactionRequest;

                    /**
                     * Decodes a SubmitOperationalTransactionRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns SubmitOperationalTransactionRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.SubmitOperationalTransactionRequest;

                    /**
                     * Verifies a SubmitOperationalTransactionRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a SubmitOperationalTransactionRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns SubmitOperationalTransactionRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.SubmitOperationalTransactionRequest;

                    /**
                     * Creates a plain object from a SubmitOperationalTransactionRequest message. Also converts values to other types if specified.
                     * @param message SubmitOperationalTransactionRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.SubmitOperationalTransactionRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this SubmitOperationalTransactionRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for SubmitOperationalTransactionRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a SubmitOperationalTransactionResponse. */
                interface ISubmitOperationalTransactionResponse {

                    /** SubmitOperationalTransactionResponse transactionDigestHex */
                    transactionDigestHex?: (string|null);
                }

                /** Represents a SubmitOperationalTransactionResponse. */
                class SubmitOperationalTransactionResponse implements ISubmitOperationalTransactionResponse {

                    /**
                     * Constructs a new SubmitOperationalTransactionResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.ISubmitOperationalTransactionResponse);

                    /** SubmitOperationalTransactionResponse transactionDigestHex. */
                    public transactionDigestHex: string;

                    /**
                     * Creates a new SubmitOperationalTransactionResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns SubmitOperationalTransactionResponse instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.ISubmitOperationalTransactionResponse): google.cloud.universalledger.v1.SubmitOperationalTransactionResponse;

                    /**
                     * Encodes the specified SubmitOperationalTransactionResponse message. Does not implicitly {@link google.cloud.universalledger.v1.SubmitOperationalTransactionResponse.verify|verify} messages.
                     * @param message SubmitOperationalTransactionResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.ISubmitOperationalTransactionResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified SubmitOperationalTransactionResponse message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.SubmitOperationalTransactionResponse.verify|verify} messages.
                     * @param message SubmitOperationalTransactionResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.ISubmitOperationalTransactionResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a SubmitOperationalTransactionResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns SubmitOperationalTransactionResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.SubmitOperationalTransactionResponse;

                    /**
                     * Decodes a SubmitOperationalTransactionResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns SubmitOperationalTransactionResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.SubmitOperationalTransactionResponse;

                    /**
                     * Verifies a SubmitOperationalTransactionResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a SubmitOperationalTransactionResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns SubmitOperationalTransactionResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.SubmitOperationalTransactionResponse;

                    /**
                     * Creates a plain object from a SubmitOperationalTransactionResponse message. Also converts values to other types if specified.
                     * @param message SubmitOperationalTransactionResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.SubmitOperationalTransactionResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this SubmitOperationalTransactionResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for SubmitOperationalTransactionResponse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a QueryTransactionStateRequest. */
                interface IQueryTransactionStateRequest {

                    /** QueryTransactionStateRequest endpoint */
                    endpoint?: (string|null);

                    /** QueryTransactionStateRequest transactionDigestHex */
                    transactionDigestHex?: (string|null);
                }

                /** Represents a QueryTransactionStateRequest. */
                class QueryTransactionStateRequest implements IQueryTransactionStateRequest {

                    /**
                     * Constructs a new QueryTransactionStateRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IQueryTransactionStateRequest);

                    /** QueryTransactionStateRequest endpoint. */
                    public endpoint: string;

                    /** QueryTransactionStateRequest transactionDigestHex. */
                    public transactionDigestHex: string;

                    /**
                     * Creates a new QueryTransactionStateRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns QueryTransactionStateRequest instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IQueryTransactionStateRequest): google.cloud.universalledger.v1.QueryTransactionStateRequest;

                    /**
                     * Encodes the specified QueryTransactionStateRequest message. Does not implicitly {@link google.cloud.universalledger.v1.QueryTransactionStateRequest.verify|verify} messages.
                     * @param message QueryTransactionStateRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IQueryTransactionStateRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified QueryTransactionStateRequest message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.QueryTransactionStateRequest.verify|verify} messages.
                     * @param message QueryTransactionStateRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IQueryTransactionStateRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a QueryTransactionStateRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns QueryTransactionStateRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.QueryTransactionStateRequest;

                    /**
                     * Decodes a QueryTransactionStateRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns QueryTransactionStateRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.QueryTransactionStateRequest;

                    /**
                     * Verifies a QueryTransactionStateRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a QueryTransactionStateRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns QueryTransactionStateRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.QueryTransactionStateRequest;

                    /**
                     * Creates a plain object from a QueryTransactionStateRequest message. Also converts values to other types if specified.
                     * @param message QueryTransactionStateRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.QueryTransactionStateRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this QueryTransactionStateRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for QueryTransactionStateRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a QueryTransactionStateResponse. */
                interface IQueryTransactionStateResponse {

                    /** QueryTransactionStateResponse transactionAttempts */
                    transactionAttempts?: (google.cloud.universalledger.v1.ITransactionAttempt[]|null);
                }

                /** Represents a QueryTransactionStateResponse. */
                class QueryTransactionStateResponse implements IQueryTransactionStateResponse {

                    /**
                     * Constructs a new QueryTransactionStateResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IQueryTransactionStateResponse);

                    /** QueryTransactionStateResponse transactionAttempts. */
                    public transactionAttempts: google.cloud.universalledger.v1.ITransactionAttempt[];

                    /**
                     * Creates a new QueryTransactionStateResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns QueryTransactionStateResponse instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IQueryTransactionStateResponse): google.cloud.universalledger.v1.QueryTransactionStateResponse;

                    /**
                     * Encodes the specified QueryTransactionStateResponse message. Does not implicitly {@link google.cloud.universalledger.v1.QueryTransactionStateResponse.verify|verify} messages.
                     * @param message QueryTransactionStateResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IQueryTransactionStateResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified QueryTransactionStateResponse message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.QueryTransactionStateResponse.verify|verify} messages.
                     * @param message QueryTransactionStateResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IQueryTransactionStateResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a QueryTransactionStateResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns QueryTransactionStateResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.QueryTransactionStateResponse;

                    /**
                     * Decodes a QueryTransactionStateResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns QueryTransactionStateResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.QueryTransactionStateResponse;

                    /**
                     * Verifies a QueryTransactionStateResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a QueryTransactionStateResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns QueryTransactionStateResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.QueryTransactionStateResponse;

                    /**
                     * Creates a plain object from a QueryTransactionStateResponse message. Also converts values to other types if specified.
                     * @param message QueryTransactionStateResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.QueryTransactionStateResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this QueryTransactionStateResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for QueryTransactionStateResponse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a QueryDataRequest. */
                interface IQueryDataRequest {

                    /** QueryDataRequest endpoint */
                    endpoint?: (string|null);

                    /** QueryDataRequest serializedSignedQueryRequest */
                    serializedSignedQueryRequest?: (Uint8Array|Buffer|string|null);
                }

                /** Represents a QueryDataRequest. */
                class QueryDataRequest implements IQueryDataRequest {

                    /**
                     * Constructs a new QueryDataRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IQueryDataRequest);

                    /** QueryDataRequest endpoint. */
                    public endpoint: string;

                    /** QueryDataRequest serializedSignedQueryRequest. */
                    public serializedSignedQueryRequest: (Uint8Array|Buffer|string);

                    /**
                     * Creates a new QueryDataRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns QueryDataRequest instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IQueryDataRequest): google.cloud.universalledger.v1.QueryDataRequest;

                    /**
                     * Encodes the specified QueryDataRequest message. Does not implicitly {@link google.cloud.universalledger.v1.QueryDataRequest.verify|verify} messages.
                     * @param message QueryDataRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IQueryDataRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified QueryDataRequest message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.QueryDataRequest.verify|verify} messages.
                     * @param message QueryDataRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IQueryDataRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a QueryDataRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns QueryDataRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.QueryDataRequest;

                    /**
                     * Decodes a QueryDataRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns QueryDataRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.QueryDataRequest;

                    /**
                     * Verifies a QueryDataRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a QueryDataRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns QueryDataRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.QueryDataRequest;

                    /**
                     * Creates a plain object from a QueryDataRequest message. Also converts values to other types if specified.
                     * @param message QueryDataRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.QueryDataRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this QueryDataRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for QueryDataRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a QueryDataResponse. */
                interface IQueryDataResponse {

                    /** QueryDataResponse account */
                    account?: (google.cloud.universalledger.v1.IAccount|null);

                    /** QueryDataResponse transactionState */
                    transactionState?: (google.cloud.universalledger.v1.ITransactionState|null);

                    /** QueryDataResponse redactedFields */
                    redactedFields?: (google.cloud.universalledger.v1.IRedactedField[]|null);
                }

                /** Represents a QueryDataResponse. */
                class QueryDataResponse implements IQueryDataResponse {

                    /**
                     * Constructs a new QueryDataResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.universalledger.v1.IQueryDataResponse);

                    /** QueryDataResponse account. */
                    public account?: (google.cloud.universalledger.v1.IAccount|null);

                    /** QueryDataResponse transactionState. */
                    public transactionState?: (google.cloud.universalledger.v1.ITransactionState|null);

                    /** QueryDataResponse redactedFields. */
                    public redactedFields: google.cloud.universalledger.v1.IRedactedField[];

                    /** QueryDataResponse kind. */
                    public kind?: ("account"|"transactionState");

                    /**
                     * Creates a new QueryDataResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns QueryDataResponse instance
                     */
                    public static create(properties?: google.cloud.universalledger.v1.IQueryDataResponse): google.cloud.universalledger.v1.QueryDataResponse;

                    /**
                     * Encodes the specified QueryDataResponse message. Does not implicitly {@link google.cloud.universalledger.v1.QueryDataResponse.verify|verify} messages.
                     * @param message QueryDataResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.universalledger.v1.IQueryDataResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified QueryDataResponse message, length delimited. Does not implicitly {@link google.cloud.universalledger.v1.QueryDataResponse.verify|verify} messages.
                     * @param message QueryDataResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.universalledger.v1.IQueryDataResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a QueryDataResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns QueryDataResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.universalledger.v1.QueryDataResponse;

                    /**
                     * Decodes a QueryDataResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns QueryDataResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.universalledger.v1.QueryDataResponse;

                    /**
                     * Verifies a QueryDataResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a QueryDataResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns QueryDataResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.universalledger.v1.QueryDataResponse;

                    /**
                     * Creates a plain object from a QueryDataResponse message. Also converts values to other types if specified.
                     * @param message QueryDataResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.universalledger.v1.QueryDataResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this QueryDataResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for QueryDataResponse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }
            }
        }
    }

    /** Namespace api. */
    namespace api {

        /** FieldBehavior enum. */
        enum FieldBehavior {
            FIELD_BEHAVIOR_UNSPECIFIED = 0,
            OPTIONAL = 1,
            REQUIRED = 2,
            OUTPUT_ONLY = 3,
            INPUT_ONLY = 4,
            IMMUTABLE = 5,
            UNORDERED_LIST = 6,
            NON_EMPTY_DEFAULT = 7,
            IDENTIFIER = 8
        }

        /** Properties of a Http. */
        interface IHttp {

            /** Http rules */
            rules?: (google.api.IHttpRule[]|null);

            /** Http fullyDecodeReservedExpansion */
            fullyDecodeReservedExpansion?: (boolean|null);
        }

        /** Represents a Http. */
        class Http implements IHttp {

            /**
             * Constructs a new Http.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.IHttp);

            /** Http rules. */
            public rules: google.api.IHttpRule[];

            /** Http fullyDecodeReservedExpansion. */
            public fullyDecodeReservedExpansion: boolean;

            /**
             * Creates a new Http instance using the specified properties.
             * @param [properties] Properties to set
             * @returns Http instance
             */
            public static create(properties?: google.api.IHttp): google.api.Http;

            /**
             * Encodes the specified Http message. Does not implicitly {@link google.api.Http.verify|verify} messages.
             * @param message Http message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.IHttp, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified Http message, length delimited. Does not implicitly {@link google.api.Http.verify|verify} messages.
             * @param message Http message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.IHttp, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a Http message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns Http
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.Http;

            /**
             * Decodes a Http message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns Http
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.Http;

            /**
             * Verifies a Http message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a Http message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns Http
             */
            public static fromObject(object: { [k: string]: any }): google.api.Http;

            /**
             * Creates a plain object from a Http message. Also converts values to other types if specified.
             * @param message Http
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.Http, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this Http to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for Http
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a HttpRule. */
        interface IHttpRule {

            /** HttpRule selector */
            selector?: (string|null);

            /** HttpRule get */
            get?: (string|null);

            /** HttpRule put */
            put?: (string|null);

            /** HttpRule post */
            post?: (string|null);

            /** HttpRule delete */
            "delete"?: (string|null);

            /** HttpRule patch */
            patch?: (string|null);

            /** HttpRule custom */
            custom?: (google.api.ICustomHttpPattern|null);

            /** HttpRule body */
            body?: (string|null);

            /** HttpRule responseBody */
            responseBody?: (string|null);

            /** HttpRule additionalBindings */
            additionalBindings?: (google.api.IHttpRule[]|null);
        }

        /** Represents a HttpRule. */
        class HttpRule implements IHttpRule {

            /**
             * Constructs a new HttpRule.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.IHttpRule);

            /** HttpRule selector. */
            public selector: string;

            /** HttpRule get. */
            public get?: (string|null);

            /** HttpRule put. */
            public put?: (string|null);

            /** HttpRule post. */
            public post?: (string|null);

            /** HttpRule delete. */
            public delete?: (string|null);

            /** HttpRule patch. */
            public patch?: (string|null);

            /** HttpRule custom. */
            public custom?: (google.api.ICustomHttpPattern|null);

            /** HttpRule body. */
            public body: string;

            /** HttpRule responseBody. */
            public responseBody: string;

            /** HttpRule additionalBindings. */
            public additionalBindings: google.api.IHttpRule[];

            /** HttpRule pattern. */
            public pattern?: ("get"|"put"|"post"|"delete"|"patch"|"custom");

            /**
             * Creates a new HttpRule instance using the specified properties.
             * @param [properties] Properties to set
             * @returns HttpRule instance
             */
            public static create(properties?: google.api.IHttpRule): google.api.HttpRule;

            /**
             * Encodes the specified HttpRule message. Does not implicitly {@link google.api.HttpRule.verify|verify} messages.
             * @param message HttpRule message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.IHttpRule, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified HttpRule message, length delimited. Does not implicitly {@link google.api.HttpRule.verify|verify} messages.
             * @param message HttpRule message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.IHttpRule, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a HttpRule message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns HttpRule
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.HttpRule;

            /**
             * Decodes a HttpRule message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns HttpRule
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.HttpRule;

            /**
             * Verifies a HttpRule message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a HttpRule message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns HttpRule
             */
            public static fromObject(object: { [k: string]: any }): google.api.HttpRule;

            /**
             * Creates a plain object from a HttpRule message. Also converts values to other types if specified.
             * @param message HttpRule
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.HttpRule, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this HttpRule to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for HttpRule
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a CustomHttpPattern. */
        interface ICustomHttpPattern {

            /** CustomHttpPattern kind */
            kind?: (string|null);

            /** CustomHttpPattern path */
            path?: (string|null);
        }

        /** Represents a CustomHttpPattern. */
        class CustomHttpPattern implements ICustomHttpPattern {

            /**
             * Constructs a new CustomHttpPattern.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.ICustomHttpPattern);

            /** CustomHttpPattern kind. */
            public kind: string;

            /** CustomHttpPattern path. */
            public path: string;

            /**
             * Creates a new CustomHttpPattern instance using the specified properties.
             * @param [properties] Properties to set
             * @returns CustomHttpPattern instance
             */
            public static create(properties?: google.api.ICustomHttpPattern): google.api.CustomHttpPattern;

            /**
             * Encodes the specified CustomHttpPattern message. Does not implicitly {@link google.api.CustomHttpPattern.verify|verify} messages.
             * @param message CustomHttpPattern message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.ICustomHttpPattern, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified CustomHttpPattern message, length delimited. Does not implicitly {@link google.api.CustomHttpPattern.verify|verify} messages.
             * @param message CustomHttpPattern message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.ICustomHttpPattern, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a CustomHttpPattern message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns CustomHttpPattern
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.CustomHttpPattern;

            /**
             * Decodes a CustomHttpPattern message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns CustomHttpPattern
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.CustomHttpPattern;

            /**
             * Verifies a CustomHttpPattern message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a CustomHttpPattern message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns CustomHttpPattern
             */
            public static fromObject(object: { [k: string]: any }): google.api.CustomHttpPattern;

            /**
             * Creates a plain object from a CustomHttpPattern message. Also converts values to other types if specified.
             * @param message CustomHttpPattern
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.CustomHttpPattern, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this CustomHttpPattern to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for CustomHttpPattern
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a CommonLanguageSettings. */
        interface ICommonLanguageSettings {

            /** CommonLanguageSettings referenceDocsUri */
            referenceDocsUri?: (string|null);

            /** CommonLanguageSettings destinations */
            destinations?: (google.api.ClientLibraryDestination[]|null);

            /** CommonLanguageSettings selectiveGapicGeneration */
            selectiveGapicGeneration?: (google.api.ISelectiveGapicGeneration|null);
        }

        /** Represents a CommonLanguageSettings. */
        class CommonLanguageSettings implements ICommonLanguageSettings {

            /**
             * Constructs a new CommonLanguageSettings.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.ICommonLanguageSettings);

            /** CommonLanguageSettings referenceDocsUri. */
            public referenceDocsUri: string;

            /** CommonLanguageSettings destinations. */
            public destinations: google.api.ClientLibraryDestination[];

            /** CommonLanguageSettings selectiveGapicGeneration. */
            public selectiveGapicGeneration?: (google.api.ISelectiveGapicGeneration|null);

            /**
             * Creates a new CommonLanguageSettings instance using the specified properties.
             * @param [properties] Properties to set
             * @returns CommonLanguageSettings instance
             */
            public static create(properties?: google.api.ICommonLanguageSettings): google.api.CommonLanguageSettings;

            /**
             * Encodes the specified CommonLanguageSettings message. Does not implicitly {@link google.api.CommonLanguageSettings.verify|verify} messages.
             * @param message CommonLanguageSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.ICommonLanguageSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified CommonLanguageSettings message, length delimited. Does not implicitly {@link google.api.CommonLanguageSettings.verify|verify} messages.
             * @param message CommonLanguageSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.ICommonLanguageSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a CommonLanguageSettings message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns CommonLanguageSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.CommonLanguageSettings;

            /**
             * Decodes a CommonLanguageSettings message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns CommonLanguageSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.CommonLanguageSettings;

            /**
             * Verifies a CommonLanguageSettings message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a CommonLanguageSettings message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns CommonLanguageSettings
             */
            public static fromObject(object: { [k: string]: any }): google.api.CommonLanguageSettings;

            /**
             * Creates a plain object from a CommonLanguageSettings message. Also converts values to other types if specified.
             * @param message CommonLanguageSettings
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.CommonLanguageSettings, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this CommonLanguageSettings to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for CommonLanguageSettings
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a ClientLibrarySettings. */
        interface IClientLibrarySettings {

            /** ClientLibrarySettings version */
            version?: (string|null);

            /** ClientLibrarySettings launchStage */
            launchStage?: (google.api.LaunchStage|keyof typeof google.api.LaunchStage|null);

            /** ClientLibrarySettings restNumericEnums */
            restNumericEnums?: (boolean|null);

            /** ClientLibrarySettings javaSettings */
            javaSettings?: (google.api.IJavaSettings|null);

            /** ClientLibrarySettings cppSettings */
            cppSettings?: (google.api.ICppSettings|null);

            /** ClientLibrarySettings phpSettings */
            phpSettings?: (google.api.IPhpSettings|null);

            /** ClientLibrarySettings pythonSettings */
            pythonSettings?: (google.api.IPythonSettings|null);

            /** ClientLibrarySettings nodeSettings */
            nodeSettings?: (google.api.INodeSettings|null);

            /** ClientLibrarySettings dotnetSettings */
            dotnetSettings?: (google.api.IDotnetSettings|null);

            /** ClientLibrarySettings rubySettings */
            rubySettings?: (google.api.IRubySettings|null);

            /** ClientLibrarySettings goSettings */
            goSettings?: (google.api.IGoSettings|null);
        }

        /** Represents a ClientLibrarySettings. */
        class ClientLibrarySettings implements IClientLibrarySettings {

            /**
             * Constructs a new ClientLibrarySettings.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.IClientLibrarySettings);

            /** ClientLibrarySettings version. */
            public version: string;

            /** ClientLibrarySettings launchStage. */
            public launchStage: (google.api.LaunchStage|keyof typeof google.api.LaunchStage);

            /** ClientLibrarySettings restNumericEnums. */
            public restNumericEnums: boolean;

            /** ClientLibrarySettings javaSettings. */
            public javaSettings?: (google.api.IJavaSettings|null);

            /** ClientLibrarySettings cppSettings. */
            public cppSettings?: (google.api.ICppSettings|null);

            /** ClientLibrarySettings phpSettings. */
            public phpSettings?: (google.api.IPhpSettings|null);

            /** ClientLibrarySettings pythonSettings. */
            public pythonSettings?: (google.api.IPythonSettings|null);

            /** ClientLibrarySettings nodeSettings. */
            public nodeSettings?: (google.api.INodeSettings|null);

            /** ClientLibrarySettings dotnetSettings. */
            public dotnetSettings?: (google.api.IDotnetSettings|null);

            /** ClientLibrarySettings rubySettings. */
            public rubySettings?: (google.api.IRubySettings|null);

            /** ClientLibrarySettings goSettings. */
            public goSettings?: (google.api.IGoSettings|null);

            /**
             * Creates a new ClientLibrarySettings instance using the specified properties.
             * @param [properties] Properties to set
             * @returns ClientLibrarySettings instance
             */
            public static create(properties?: google.api.IClientLibrarySettings): google.api.ClientLibrarySettings;

            /**
             * Encodes the specified ClientLibrarySettings message. Does not implicitly {@link google.api.ClientLibrarySettings.verify|verify} messages.
             * @param message ClientLibrarySettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.IClientLibrarySettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified ClientLibrarySettings message, length delimited. Does not implicitly {@link google.api.ClientLibrarySettings.verify|verify} messages.
             * @param message ClientLibrarySettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.IClientLibrarySettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a ClientLibrarySettings message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns ClientLibrarySettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.ClientLibrarySettings;

            /**
             * Decodes a ClientLibrarySettings message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns ClientLibrarySettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.ClientLibrarySettings;

            /**
             * Verifies a ClientLibrarySettings message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a ClientLibrarySettings message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns ClientLibrarySettings
             */
            public static fromObject(object: { [k: string]: any }): google.api.ClientLibrarySettings;

            /**
             * Creates a plain object from a ClientLibrarySettings message. Also converts values to other types if specified.
             * @param message ClientLibrarySettings
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.ClientLibrarySettings, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this ClientLibrarySettings to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for ClientLibrarySettings
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a Publishing. */
        interface IPublishing {

            /** Publishing methodSettings */
            methodSettings?: (google.api.IMethodSettings[]|null);

            /** Publishing newIssueUri */
            newIssueUri?: (string|null);

            /** Publishing documentationUri */
            documentationUri?: (string|null);

            /** Publishing apiShortName */
            apiShortName?: (string|null);

            /** Publishing githubLabel */
            githubLabel?: (string|null);

            /** Publishing codeownerGithubTeams */
            codeownerGithubTeams?: (string[]|null);

            /** Publishing docTagPrefix */
            docTagPrefix?: (string|null);

            /** Publishing organization */
            organization?: (google.api.ClientLibraryOrganization|keyof typeof google.api.ClientLibraryOrganization|null);

            /** Publishing librarySettings */
            librarySettings?: (google.api.IClientLibrarySettings[]|null);

            /** Publishing protoReferenceDocumentationUri */
            protoReferenceDocumentationUri?: (string|null);

            /** Publishing restReferenceDocumentationUri */
            restReferenceDocumentationUri?: (string|null);
        }

        /** Represents a Publishing. */
        class Publishing implements IPublishing {

            /**
             * Constructs a new Publishing.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.IPublishing);

            /** Publishing methodSettings. */
            public methodSettings: google.api.IMethodSettings[];

            /** Publishing newIssueUri. */
            public newIssueUri: string;

            /** Publishing documentationUri. */
            public documentationUri: string;

            /** Publishing apiShortName. */
            public apiShortName: string;

            /** Publishing githubLabel. */
            public githubLabel: string;

            /** Publishing codeownerGithubTeams. */
            public codeownerGithubTeams: string[];

            /** Publishing docTagPrefix. */
            public docTagPrefix: string;

            /** Publishing organization. */
            public organization: (google.api.ClientLibraryOrganization|keyof typeof google.api.ClientLibraryOrganization);

            /** Publishing librarySettings. */
            public librarySettings: google.api.IClientLibrarySettings[];

            /** Publishing protoReferenceDocumentationUri. */
            public protoReferenceDocumentationUri: string;

            /** Publishing restReferenceDocumentationUri. */
            public restReferenceDocumentationUri: string;

            /**
             * Creates a new Publishing instance using the specified properties.
             * @param [properties] Properties to set
             * @returns Publishing instance
             */
            public static create(properties?: google.api.IPublishing): google.api.Publishing;

            /**
             * Encodes the specified Publishing message. Does not implicitly {@link google.api.Publishing.verify|verify} messages.
             * @param message Publishing message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.IPublishing, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified Publishing message, length delimited. Does not implicitly {@link google.api.Publishing.verify|verify} messages.
             * @param message Publishing message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.IPublishing, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a Publishing message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns Publishing
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.Publishing;

            /**
             * Decodes a Publishing message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns Publishing
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.Publishing;

            /**
             * Verifies a Publishing message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a Publishing message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns Publishing
             */
            public static fromObject(object: { [k: string]: any }): google.api.Publishing;

            /**
             * Creates a plain object from a Publishing message. Also converts values to other types if specified.
             * @param message Publishing
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.Publishing, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this Publishing to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for Publishing
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a JavaSettings. */
        interface IJavaSettings {

            /** JavaSettings libraryPackage */
            libraryPackage?: (string|null);

            /** JavaSettings serviceClassNames */
            serviceClassNames?: ({ [k: string]: string }|null);

            /** JavaSettings common */
            common?: (google.api.ICommonLanguageSettings|null);
        }

        /** Represents a JavaSettings. */
        class JavaSettings implements IJavaSettings {

            /**
             * Constructs a new JavaSettings.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.IJavaSettings);

            /** JavaSettings libraryPackage. */
            public libraryPackage: string;

            /** JavaSettings serviceClassNames. */
            public serviceClassNames: { [k: string]: string };

            /** JavaSettings common. */
            public common?: (google.api.ICommonLanguageSettings|null);

            /**
             * Creates a new JavaSettings instance using the specified properties.
             * @param [properties] Properties to set
             * @returns JavaSettings instance
             */
            public static create(properties?: google.api.IJavaSettings): google.api.JavaSettings;

            /**
             * Encodes the specified JavaSettings message. Does not implicitly {@link google.api.JavaSettings.verify|verify} messages.
             * @param message JavaSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.IJavaSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified JavaSettings message, length delimited. Does not implicitly {@link google.api.JavaSettings.verify|verify} messages.
             * @param message JavaSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.IJavaSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a JavaSettings message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns JavaSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.JavaSettings;

            /**
             * Decodes a JavaSettings message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns JavaSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.JavaSettings;

            /**
             * Verifies a JavaSettings message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a JavaSettings message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns JavaSettings
             */
            public static fromObject(object: { [k: string]: any }): google.api.JavaSettings;

            /**
             * Creates a plain object from a JavaSettings message. Also converts values to other types if specified.
             * @param message JavaSettings
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.JavaSettings, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this JavaSettings to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for JavaSettings
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a CppSettings. */
        interface ICppSettings {

            /** CppSettings common */
            common?: (google.api.ICommonLanguageSettings|null);
        }

        /** Represents a CppSettings. */
        class CppSettings implements ICppSettings {

            /**
             * Constructs a new CppSettings.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.ICppSettings);

            /** CppSettings common. */
            public common?: (google.api.ICommonLanguageSettings|null);

            /**
             * Creates a new CppSettings instance using the specified properties.
             * @param [properties] Properties to set
             * @returns CppSettings instance
             */
            public static create(properties?: google.api.ICppSettings): google.api.CppSettings;

            /**
             * Encodes the specified CppSettings message. Does not implicitly {@link google.api.CppSettings.verify|verify} messages.
             * @param message CppSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.ICppSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified CppSettings message, length delimited. Does not implicitly {@link google.api.CppSettings.verify|verify} messages.
             * @param message CppSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.ICppSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a CppSettings message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns CppSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.CppSettings;

            /**
             * Decodes a CppSettings message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns CppSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.CppSettings;

            /**
             * Verifies a CppSettings message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a CppSettings message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns CppSettings
             */
            public static fromObject(object: { [k: string]: any }): google.api.CppSettings;

            /**
             * Creates a plain object from a CppSettings message. Also converts values to other types if specified.
             * @param message CppSettings
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.CppSettings, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this CppSettings to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for CppSettings
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a PhpSettings. */
        interface IPhpSettings {

            /** PhpSettings common */
            common?: (google.api.ICommonLanguageSettings|null);

            /** PhpSettings libraryPackage */
            libraryPackage?: (string|null);
        }

        /** Represents a PhpSettings. */
        class PhpSettings implements IPhpSettings {

            /**
             * Constructs a new PhpSettings.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.IPhpSettings);

            /** PhpSettings common. */
            public common?: (google.api.ICommonLanguageSettings|null);

            /** PhpSettings libraryPackage. */
            public libraryPackage: string;

            /**
             * Creates a new PhpSettings instance using the specified properties.
             * @param [properties] Properties to set
             * @returns PhpSettings instance
             */
            public static create(properties?: google.api.IPhpSettings): google.api.PhpSettings;

            /**
             * Encodes the specified PhpSettings message. Does not implicitly {@link google.api.PhpSettings.verify|verify} messages.
             * @param message PhpSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.IPhpSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified PhpSettings message, length delimited. Does not implicitly {@link google.api.PhpSettings.verify|verify} messages.
             * @param message PhpSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.IPhpSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a PhpSettings message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns PhpSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.PhpSettings;

            /**
             * Decodes a PhpSettings message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns PhpSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.PhpSettings;

            /**
             * Verifies a PhpSettings message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a PhpSettings message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns PhpSettings
             */
            public static fromObject(object: { [k: string]: any }): google.api.PhpSettings;

            /**
             * Creates a plain object from a PhpSettings message. Also converts values to other types if specified.
             * @param message PhpSettings
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.PhpSettings, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this PhpSettings to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for PhpSettings
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a PythonSettings. */
        interface IPythonSettings {

            /** PythonSettings common */
            common?: (google.api.ICommonLanguageSettings|null);

            /** PythonSettings experimentalFeatures */
            experimentalFeatures?: (google.api.PythonSettings.IExperimentalFeatures|null);
        }

        /** Represents a PythonSettings. */
        class PythonSettings implements IPythonSettings {

            /**
             * Constructs a new PythonSettings.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.IPythonSettings);

            /** PythonSettings common. */
            public common?: (google.api.ICommonLanguageSettings|null);

            /** PythonSettings experimentalFeatures. */
            public experimentalFeatures?: (google.api.PythonSettings.IExperimentalFeatures|null);

            /**
             * Creates a new PythonSettings instance using the specified properties.
             * @param [properties] Properties to set
             * @returns PythonSettings instance
             */
            public static create(properties?: google.api.IPythonSettings): google.api.PythonSettings;

            /**
             * Encodes the specified PythonSettings message. Does not implicitly {@link google.api.PythonSettings.verify|verify} messages.
             * @param message PythonSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.IPythonSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified PythonSettings message, length delimited. Does not implicitly {@link google.api.PythonSettings.verify|verify} messages.
             * @param message PythonSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.IPythonSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a PythonSettings message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns PythonSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.PythonSettings;

            /**
             * Decodes a PythonSettings message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns PythonSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.PythonSettings;

            /**
             * Verifies a PythonSettings message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a PythonSettings message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns PythonSettings
             */
            public static fromObject(object: { [k: string]: any }): google.api.PythonSettings;

            /**
             * Creates a plain object from a PythonSettings message. Also converts values to other types if specified.
             * @param message PythonSettings
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.PythonSettings, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this PythonSettings to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for PythonSettings
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        namespace PythonSettings {

            /** Properties of an ExperimentalFeatures. */
            interface IExperimentalFeatures {

                /** ExperimentalFeatures restAsyncIoEnabled */
                restAsyncIoEnabled?: (boolean|null);

                /** ExperimentalFeatures protobufPythonicTypesEnabled */
                protobufPythonicTypesEnabled?: (boolean|null);

                /** ExperimentalFeatures unversionedPackageDisabled */
                unversionedPackageDisabled?: (boolean|null);
            }

            /** Represents an ExperimentalFeatures. */
            class ExperimentalFeatures implements IExperimentalFeatures {

                /**
                 * Constructs a new ExperimentalFeatures.
                 * @param [properties] Properties to set
                 */
                constructor(properties?: google.api.PythonSettings.IExperimentalFeatures);

                /** ExperimentalFeatures restAsyncIoEnabled. */
                public restAsyncIoEnabled: boolean;

                /** ExperimentalFeatures protobufPythonicTypesEnabled. */
                public protobufPythonicTypesEnabled: boolean;

                /** ExperimentalFeatures unversionedPackageDisabled. */
                public unversionedPackageDisabled: boolean;

                /**
                 * Creates a new ExperimentalFeatures instance using the specified properties.
                 * @param [properties] Properties to set
                 * @returns ExperimentalFeatures instance
                 */
                public static create(properties?: google.api.PythonSettings.IExperimentalFeatures): google.api.PythonSettings.ExperimentalFeatures;

                /**
                 * Encodes the specified ExperimentalFeatures message. Does not implicitly {@link google.api.PythonSettings.ExperimentalFeatures.verify|verify} messages.
                 * @param message ExperimentalFeatures message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encode(message: google.api.PythonSettings.IExperimentalFeatures, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Encodes the specified ExperimentalFeatures message, length delimited. Does not implicitly {@link google.api.PythonSettings.ExperimentalFeatures.verify|verify} messages.
                 * @param message ExperimentalFeatures message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encodeDelimited(message: google.api.PythonSettings.IExperimentalFeatures, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Decodes an ExperimentalFeatures message from the specified reader or buffer.
                 * @param reader Reader or buffer to decode from
                 * @param [length] Message length if known beforehand
                 * @returns ExperimentalFeatures
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.PythonSettings.ExperimentalFeatures;

                /**
                 * Decodes an ExperimentalFeatures message from the specified reader or buffer, length delimited.
                 * @param reader Reader or buffer to decode from
                 * @returns ExperimentalFeatures
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.PythonSettings.ExperimentalFeatures;

                /**
                 * Verifies an ExperimentalFeatures message.
                 * @param message Plain object to verify
                 * @returns `null` if valid, otherwise the reason why it is not
                 */
                public static verify(message: { [k: string]: any }): (string|null);

                /**
                 * Creates an ExperimentalFeatures message from a plain object. Also converts values to their respective internal types.
                 * @param object Plain object
                 * @returns ExperimentalFeatures
                 */
                public static fromObject(object: { [k: string]: any }): google.api.PythonSettings.ExperimentalFeatures;

                /**
                 * Creates a plain object from an ExperimentalFeatures message. Also converts values to other types if specified.
                 * @param message ExperimentalFeatures
                 * @param [options] Conversion options
                 * @returns Plain object
                 */
                public static toObject(message: google.api.PythonSettings.ExperimentalFeatures, options?: $protobuf.IConversionOptions): { [k: string]: any };

                /**
                 * Converts this ExperimentalFeatures to JSON.
                 * @returns JSON object
                 */
                public toJSON(): { [k: string]: any };

                /**
                 * Gets the default type url for ExperimentalFeatures
                 * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                 * @returns The default type url
                 */
                public static getTypeUrl(typeUrlPrefix?: string): string;
            }
        }

        /** Properties of a NodeSettings. */
        interface INodeSettings {

            /** NodeSettings common */
            common?: (google.api.ICommonLanguageSettings|null);
        }

        /** Represents a NodeSettings. */
        class NodeSettings implements INodeSettings {

            /**
             * Constructs a new NodeSettings.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.INodeSettings);

            /** NodeSettings common. */
            public common?: (google.api.ICommonLanguageSettings|null);

            /**
             * Creates a new NodeSettings instance using the specified properties.
             * @param [properties] Properties to set
             * @returns NodeSettings instance
             */
            public static create(properties?: google.api.INodeSettings): google.api.NodeSettings;

            /**
             * Encodes the specified NodeSettings message. Does not implicitly {@link google.api.NodeSettings.verify|verify} messages.
             * @param message NodeSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.INodeSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified NodeSettings message, length delimited. Does not implicitly {@link google.api.NodeSettings.verify|verify} messages.
             * @param message NodeSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.INodeSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a NodeSettings message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns NodeSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.NodeSettings;

            /**
             * Decodes a NodeSettings message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns NodeSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.NodeSettings;

            /**
             * Verifies a NodeSettings message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a NodeSettings message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns NodeSettings
             */
            public static fromObject(object: { [k: string]: any }): google.api.NodeSettings;

            /**
             * Creates a plain object from a NodeSettings message. Also converts values to other types if specified.
             * @param message NodeSettings
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.NodeSettings, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this NodeSettings to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for NodeSettings
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a DotnetSettings. */
        interface IDotnetSettings {

            /** DotnetSettings common */
            common?: (google.api.ICommonLanguageSettings|null);

            /** DotnetSettings renamedServices */
            renamedServices?: ({ [k: string]: string }|null);

            /** DotnetSettings renamedResources */
            renamedResources?: ({ [k: string]: string }|null);

            /** DotnetSettings ignoredResources */
            ignoredResources?: (string[]|null);

            /** DotnetSettings forcedNamespaceAliases */
            forcedNamespaceAliases?: (string[]|null);

            /** DotnetSettings handwrittenSignatures */
            handwrittenSignatures?: (string[]|null);
        }

        /** Represents a DotnetSettings. */
        class DotnetSettings implements IDotnetSettings {

            /**
             * Constructs a new DotnetSettings.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.IDotnetSettings);

            /** DotnetSettings common. */
            public common?: (google.api.ICommonLanguageSettings|null);

            /** DotnetSettings renamedServices. */
            public renamedServices: { [k: string]: string };

            /** DotnetSettings renamedResources. */
            public renamedResources: { [k: string]: string };

            /** DotnetSettings ignoredResources. */
            public ignoredResources: string[];

            /** DotnetSettings forcedNamespaceAliases. */
            public forcedNamespaceAliases: string[];

            /** DotnetSettings handwrittenSignatures. */
            public handwrittenSignatures: string[];

            /**
             * Creates a new DotnetSettings instance using the specified properties.
             * @param [properties] Properties to set
             * @returns DotnetSettings instance
             */
            public static create(properties?: google.api.IDotnetSettings): google.api.DotnetSettings;

            /**
             * Encodes the specified DotnetSettings message. Does not implicitly {@link google.api.DotnetSettings.verify|verify} messages.
             * @param message DotnetSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.IDotnetSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified DotnetSettings message, length delimited. Does not implicitly {@link google.api.DotnetSettings.verify|verify} messages.
             * @param message DotnetSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.IDotnetSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a DotnetSettings message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns DotnetSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.DotnetSettings;

            /**
             * Decodes a DotnetSettings message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns DotnetSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.DotnetSettings;

            /**
             * Verifies a DotnetSettings message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a DotnetSettings message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns DotnetSettings
             */
            public static fromObject(object: { [k: string]: any }): google.api.DotnetSettings;

            /**
             * Creates a plain object from a DotnetSettings message. Also converts values to other types if specified.
             * @param message DotnetSettings
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.DotnetSettings, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this DotnetSettings to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for DotnetSettings
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a RubySettings. */
        interface IRubySettings {

            /** RubySettings common */
            common?: (google.api.ICommonLanguageSettings|null);
        }

        /** Represents a RubySettings. */
        class RubySettings implements IRubySettings {

            /**
             * Constructs a new RubySettings.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.IRubySettings);

            /** RubySettings common. */
            public common?: (google.api.ICommonLanguageSettings|null);

            /**
             * Creates a new RubySettings instance using the specified properties.
             * @param [properties] Properties to set
             * @returns RubySettings instance
             */
            public static create(properties?: google.api.IRubySettings): google.api.RubySettings;

            /**
             * Encodes the specified RubySettings message. Does not implicitly {@link google.api.RubySettings.verify|verify} messages.
             * @param message RubySettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.IRubySettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified RubySettings message, length delimited. Does not implicitly {@link google.api.RubySettings.verify|verify} messages.
             * @param message RubySettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.IRubySettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a RubySettings message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns RubySettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.RubySettings;

            /**
             * Decodes a RubySettings message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns RubySettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.RubySettings;

            /**
             * Verifies a RubySettings message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a RubySettings message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns RubySettings
             */
            public static fromObject(object: { [k: string]: any }): google.api.RubySettings;

            /**
             * Creates a plain object from a RubySettings message. Also converts values to other types if specified.
             * @param message RubySettings
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.RubySettings, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this RubySettings to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for RubySettings
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a GoSettings. */
        interface IGoSettings {

            /** GoSettings common */
            common?: (google.api.ICommonLanguageSettings|null);

            /** GoSettings renamedServices */
            renamedServices?: ({ [k: string]: string }|null);
        }

        /** Represents a GoSettings. */
        class GoSettings implements IGoSettings {

            /**
             * Constructs a new GoSettings.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.IGoSettings);

            /** GoSettings common. */
            public common?: (google.api.ICommonLanguageSettings|null);

            /** GoSettings renamedServices. */
            public renamedServices: { [k: string]: string };

            /**
             * Creates a new GoSettings instance using the specified properties.
             * @param [properties] Properties to set
             * @returns GoSettings instance
             */
            public static create(properties?: google.api.IGoSettings): google.api.GoSettings;

            /**
             * Encodes the specified GoSettings message. Does not implicitly {@link google.api.GoSettings.verify|verify} messages.
             * @param message GoSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.IGoSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified GoSettings message, length delimited. Does not implicitly {@link google.api.GoSettings.verify|verify} messages.
             * @param message GoSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.IGoSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a GoSettings message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns GoSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.GoSettings;

            /**
             * Decodes a GoSettings message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns GoSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.GoSettings;

            /**
             * Verifies a GoSettings message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a GoSettings message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns GoSettings
             */
            public static fromObject(object: { [k: string]: any }): google.api.GoSettings;

            /**
             * Creates a plain object from a GoSettings message. Also converts values to other types if specified.
             * @param message GoSettings
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.GoSettings, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this GoSettings to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for GoSettings
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a MethodSettings. */
        interface IMethodSettings {

            /** MethodSettings selector */
            selector?: (string|null);

            /** MethodSettings longRunning */
            longRunning?: (google.api.MethodSettings.ILongRunning|null);

            /** MethodSettings autoPopulatedFields */
            autoPopulatedFields?: (string[]|null);

            /** MethodSettings batching */
            batching?: (google.api.IBatchingConfigProto|null);
        }

        /** Represents a MethodSettings. */
        class MethodSettings implements IMethodSettings {

            /**
             * Constructs a new MethodSettings.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.IMethodSettings);

            /** MethodSettings selector. */
            public selector: string;

            /** MethodSettings longRunning. */
            public longRunning?: (google.api.MethodSettings.ILongRunning|null);

            /** MethodSettings autoPopulatedFields. */
            public autoPopulatedFields: string[];

            /** MethodSettings batching. */
            public batching?: (google.api.IBatchingConfigProto|null);

            /**
             * Creates a new MethodSettings instance using the specified properties.
             * @param [properties] Properties to set
             * @returns MethodSettings instance
             */
            public static create(properties?: google.api.IMethodSettings): google.api.MethodSettings;

            /**
             * Encodes the specified MethodSettings message. Does not implicitly {@link google.api.MethodSettings.verify|verify} messages.
             * @param message MethodSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.IMethodSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified MethodSettings message, length delimited. Does not implicitly {@link google.api.MethodSettings.verify|verify} messages.
             * @param message MethodSettings message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.IMethodSettings, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a MethodSettings message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns MethodSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.MethodSettings;

            /**
             * Decodes a MethodSettings message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns MethodSettings
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.MethodSettings;

            /**
             * Verifies a MethodSettings message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a MethodSettings message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns MethodSettings
             */
            public static fromObject(object: { [k: string]: any }): google.api.MethodSettings;

            /**
             * Creates a plain object from a MethodSettings message. Also converts values to other types if specified.
             * @param message MethodSettings
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.MethodSettings, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this MethodSettings to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for MethodSettings
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        namespace MethodSettings {

            /** Properties of a LongRunning. */
            interface ILongRunning {

                /** LongRunning initialPollDelay */
                initialPollDelay?: (google.protobuf.IDuration|null);

                /** LongRunning pollDelayMultiplier */
                pollDelayMultiplier?: (number|null);

                /** LongRunning maxPollDelay */
                maxPollDelay?: (google.protobuf.IDuration|null);

                /** LongRunning totalPollTimeout */
                totalPollTimeout?: (google.protobuf.IDuration|null);
            }

            /** Represents a LongRunning. */
            class LongRunning implements ILongRunning {

                /**
                 * Constructs a new LongRunning.
                 * @param [properties] Properties to set
                 */
                constructor(properties?: google.api.MethodSettings.ILongRunning);

                /** LongRunning initialPollDelay. */
                public initialPollDelay?: (google.protobuf.IDuration|null);

                /** LongRunning pollDelayMultiplier. */
                public pollDelayMultiplier: number;

                /** LongRunning maxPollDelay. */
                public maxPollDelay?: (google.protobuf.IDuration|null);

                /** LongRunning totalPollTimeout. */
                public totalPollTimeout?: (google.protobuf.IDuration|null);

                /**
                 * Creates a new LongRunning instance using the specified properties.
                 * @param [properties] Properties to set
                 * @returns LongRunning instance
                 */
                public static create(properties?: google.api.MethodSettings.ILongRunning): google.api.MethodSettings.LongRunning;

                /**
                 * Encodes the specified LongRunning message. Does not implicitly {@link google.api.MethodSettings.LongRunning.verify|verify} messages.
                 * @param message LongRunning message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encode(message: google.api.MethodSettings.ILongRunning, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Encodes the specified LongRunning message, length delimited. Does not implicitly {@link google.api.MethodSettings.LongRunning.verify|verify} messages.
                 * @param message LongRunning message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encodeDelimited(message: google.api.MethodSettings.ILongRunning, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Decodes a LongRunning message from the specified reader or buffer.
                 * @param reader Reader or buffer to decode from
                 * @param [length] Message length if known beforehand
                 * @returns LongRunning
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.MethodSettings.LongRunning;

                /**
                 * Decodes a LongRunning message from the specified reader or buffer, length delimited.
                 * @param reader Reader or buffer to decode from
                 * @returns LongRunning
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.MethodSettings.LongRunning;

                /**
                 * Verifies a LongRunning message.
                 * @param message Plain object to verify
                 * @returns `null` if valid, otherwise the reason why it is not
                 */
                public static verify(message: { [k: string]: any }): (string|null);

                /**
                 * Creates a LongRunning message from a plain object. Also converts values to their respective internal types.
                 * @param object Plain object
                 * @returns LongRunning
                 */
                public static fromObject(object: { [k: string]: any }): google.api.MethodSettings.LongRunning;

                /**
                 * Creates a plain object from a LongRunning message. Also converts values to other types if specified.
                 * @param message LongRunning
                 * @param [options] Conversion options
                 * @returns Plain object
                 */
                public static toObject(message: google.api.MethodSettings.LongRunning, options?: $protobuf.IConversionOptions): { [k: string]: any };

                /**
                 * Converts this LongRunning to JSON.
                 * @returns JSON object
                 */
                public toJSON(): { [k: string]: any };

                /**
                 * Gets the default type url for LongRunning
                 * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                 * @returns The default type url
                 */
                public static getTypeUrl(typeUrlPrefix?: string): string;
            }
        }

        /** ClientLibraryOrganization enum. */
        enum ClientLibraryOrganization {
            CLIENT_LIBRARY_ORGANIZATION_UNSPECIFIED = 0,
            CLOUD = 1,
            ADS = 2,
            PHOTOS = 3,
            STREET_VIEW = 4,
            SHOPPING = 5,
            GEO = 6,
            GENERATIVE_AI = 7
        }

        /** ClientLibraryDestination enum. */
        enum ClientLibraryDestination {
            CLIENT_LIBRARY_DESTINATION_UNSPECIFIED = 0,
            GITHUB = 10,
            PACKAGE_MANAGER = 20
        }

        /** Properties of a SelectiveGapicGeneration. */
        interface ISelectiveGapicGeneration {

            /** SelectiveGapicGeneration methods */
            methods?: (string[]|null);

            /** SelectiveGapicGeneration generateOmittedAsInternal */
            generateOmittedAsInternal?: (boolean|null);
        }

        /** Represents a SelectiveGapicGeneration. */
        class SelectiveGapicGeneration implements ISelectiveGapicGeneration {

            /**
             * Constructs a new SelectiveGapicGeneration.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.ISelectiveGapicGeneration);

            /** SelectiveGapicGeneration methods. */
            public methods: string[];

            /** SelectiveGapicGeneration generateOmittedAsInternal. */
            public generateOmittedAsInternal: boolean;

            /**
             * Creates a new SelectiveGapicGeneration instance using the specified properties.
             * @param [properties] Properties to set
             * @returns SelectiveGapicGeneration instance
             */
            public static create(properties?: google.api.ISelectiveGapicGeneration): google.api.SelectiveGapicGeneration;

            /**
             * Encodes the specified SelectiveGapicGeneration message. Does not implicitly {@link google.api.SelectiveGapicGeneration.verify|verify} messages.
             * @param message SelectiveGapicGeneration message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.ISelectiveGapicGeneration, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified SelectiveGapicGeneration message, length delimited. Does not implicitly {@link google.api.SelectiveGapicGeneration.verify|verify} messages.
             * @param message SelectiveGapicGeneration message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.ISelectiveGapicGeneration, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a SelectiveGapicGeneration message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns SelectiveGapicGeneration
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.SelectiveGapicGeneration;

            /**
             * Decodes a SelectiveGapicGeneration message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns SelectiveGapicGeneration
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.SelectiveGapicGeneration;

            /**
             * Verifies a SelectiveGapicGeneration message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a SelectiveGapicGeneration message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns SelectiveGapicGeneration
             */
            public static fromObject(object: { [k: string]: any }): google.api.SelectiveGapicGeneration;

            /**
             * Creates a plain object from a SelectiveGapicGeneration message. Also converts values to other types if specified.
             * @param message SelectiveGapicGeneration
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.SelectiveGapicGeneration, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this SelectiveGapicGeneration to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for SelectiveGapicGeneration
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a BatchingConfigProto. */
        interface IBatchingConfigProto {

            /** BatchingConfigProto thresholds */
            thresholds?: (google.api.IBatchingSettingsProto|null);

            /** BatchingConfigProto batchDescriptor */
            batchDescriptor?: (google.api.IBatchingDescriptorProto|null);
        }

        /** Represents a BatchingConfigProto. */
        class BatchingConfigProto implements IBatchingConfigProto {

            /**
             * Constructs a new BatchingConfigProto.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.IBatchingConfigProto);

            /** BatchingConfigProto thresholds. */
            public thresholds?: (google.api.IBatchingSettingsProto|null);

            /** BatchingConfigProto batchDescriptor. */
            public batchDescriptor?: (google.api.IBatchingDescriptorProto|null);

            /**
             * Creates a new BatchingConfigProto instance using the specified properties.
             * @param [properties] Properties to set
             * @returns BatchingConfigProto instance
             */
            public static create(properties?: google.api.IBatchingConfigProto): google.api.BatchingConfigProto;

            /**
             * Encodes the specified BatchingConfigProto message. Does not implicitly {@link google.api.BatchingConfigProto.verify|verify} messages.
             * @param message BatchingConfigProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.IBatchingConfigProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified BatchingConfigProto message, length delimited. Does not implicitly {@link google.api.BatchingConfigProto.verify|verify} messages.
             * @param message BatchingConfigProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.IBatchingConfigProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a BatchingConfigProto message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns BatchingConfigProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.BatchingConfigProto;

            /**
             * Decodes a BatchingConfigProto message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns BatchingConfigProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.BatchingConfigProto;

            /**
             * Verifies a BatchingConfigProto message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a BatchingConfigProto message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns BatchingConfigProto
             */
            public static fromObject(object: { [k: string]: any }): google.api.BatchingConfigProto;

            /**
             * Creates a plain object from a BatchingConfigProto message. Also converts values to other types if specified.
             * @param message BatchingConfigProto
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.BatchingConfigProto, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this BatchingConfigProto to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for BatchingConfigProto
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a BatchingSettingsProto. */
        interface IBatchingSettingsProto {

            /** BatchingSettingsProto elementCountThreshold */
            elementCountThreshold?: (number|null);

            /** BatchingSettingsProto requestByteThreshold */
            requestByteThreshold?: (number|Long|string|null);

            /** BatchingSettingsProto delayThreshold */
            delayThreshold?: (google.protobuf.IDuration|null);

            /** BatchingSettingsProto elementCountLimit */
            elementCountLimit?: (number|null);

            /** BatchingSettingsProto requestByteLimit */
            requestByteLimit?: (number|null);

            /** BatchingSettingsProto flowControlElementLimit */
            flowControlElementLimit?: (number|null);

            /** BatchingSettingsProto flowControlByteLimit */
            flowControlByteLimit?: (number|null);

            /** BatchingSettingsProto flowControlLimitExceededBehavior */
            flowControlLimitExceededBehavior?: (google.api.FlowControlLimitExceededBehaviorProto|keyof typeof google.api.FlowControlLimitExceededBehaviorProto|null);
        }

        /** Represents a BatchingSettingsProto. */
        class BatchingSettingsProto implements IBatchingSettingsProto {

            /**
             * Constructs a new BatchingSettingsProto.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.IBatchingSettingsProto);

            /** BatchingSettingsProto elementCountThreshold. */
            public elementCountThreshold: number;

            /** BatchingSettingsProto requestByteThreshold. */
            public requestByteThreshold: (number|Long|string);

            /** BatchingSettingsProto delayThreshold. */
            public delayThreshold?: (google.protobuf.IDuration|null);

            /** BatchingSettingsProto elementCountLimit. */
            public elementCountLimit: number;

            /** BatchingSettingsProto requestByteLimit. */
            public requestByteLimit: number;

            /** BatchingSettingsProto flowControlElementLimit. */
            public flowControlElementLimit: number;

            /** BatchingSettingsProto flowControlByteLimit. */
            public flowControlByteLimit: number;

            /** BatchingSettingsProto flowControlLimitExceededBehavior. */
            public flowControlLimitExceededBehavior: (google.api.FlowControlLimitExceededBehaviorProto|keyof typeof google.api.FlowControlLimitExceededBehaviorProto);

            /**
             * Creates a new BatchingSettingsProto instance using the specified properties.
             * @param [properties] Properties to set
             * @returns BatchingSettingsProto instance
             */
            public static create(properties?: google.api.IBatchingSettingsProto): google.api.BatchingSettingsProto;

            /**
             * Encodes the specified BatchingSettingsProto message. Does not implicitly {@link google.api.BatchingSettingsProto.verify|verify} messages.
             * @param message BatchingSettingsProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.IBatchingSettingsProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified BatchingSettingsProto message, length delimited. Does not implicitly {@link google.api.BatchingSettingsProto.verify|verify} messages.
             * @param message BatchingSettingsProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.IBatchingSettingsProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a BatchingSettingsProto message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns BatchingSettingsProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.BatchingSettingsProto;

            /**
             * Decodes a BatchingSettingsProto message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns BatchingSettingsProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.BatchingSettingsProto;

            /**
             * Verifies a BatchingSettingsProto message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a BatchingSettingsProto message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns BatchingSettingsProto
             */
            public static fromObject(object: { [k: string]: any }): google.api.BatchingSettingsProto;

            /**
             * Creates a plain object from a BatchingSettingsProto message. Also converts values to other types if specified.
             * @param message BatchingSettingsProto
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.BatchingSettingsProto, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this BatchingSettingsProto to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for BatchingSettingsProto
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** FlowControlLimitExceededBehaviorProto enum. */
        enum FlowControlLimitExceededBehaviorProto {
            UNSET_BEHAVIOR = 0,
            THROW_EXCEPTION = 1,
            BLOCK = 2,
            IGNORE = 3
        }

        /** Properties of a BatchingDescriptorProto. */
        interface IBatchingDescriptorProto {

            /** BatchingDescriptorProto batchedField */
            batchedField?: (string|null);

            /** BatchingDescriptorProto discriminatorFields */
            discriminatorFields?: (string[]|null);

            /** BatchingDescriptorProto subresponseField */
            subresponseField?: (string|null);
        }

        /** Represents a BatchingDescriptorProto. */
        class BatchingDescriptorProto implements IBatchingDescriptorProto {

            /**
             * Constructs a new BatchingDescriptorProto.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.IBatchingDescriptorProto);

            /** BatchingDescriptorProto batchedField. */
            public batchedField: string;

            /** BatchingDescriptorProto discriminatorFields. */
            public discriminatorFields: string[];

            /** BatchingDescriptorProto subresponseField. */
            public subresponseField: string;

            /**
             * Creates a new BatchingDescriptorProto instance using the specified properties.
             * @param [properties] Properties to set
             * @returns BatchingDescriptorProto instance
             */
            public static create(properties?: google.api.IBatchingDescriptorProto): google.api.BatchingDescriptorProto;

            /**
             * Encodes the specified BatchingDescriptorProto message. Does not implicitly {@link google.api.BatchingDescriptorProto.verify|verify} messages.
             * @param message BatchingDescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.IBatchingDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified BatchingDescriptorProto message, length delimited. Does not implicitly {@link google.api.BatchingDescriptorProto.verify|verify} messages.
             * @param message BatchingDescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.IBatchingDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a BatchingDescriptorProto message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns BatchingDescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.BatchingDescriptorProto;

            /**
             * Decodes a BatchingDescriptorProto message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns BatchingDescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.BatchingDescriptorProto;

            /**
             * Verifies a BatchingDescriptorProto message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a BatchingDescriptorProto message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns BatchingDescriptorProto
             */
            public static fromObject(object: { [k: string]: any }): google.api.BatchingDescriptorProto;

            /**
             * Creates a plain object from a BatchingDescriptorProto message. Also converts values to other types if specified.
             * @param message BatchingDescriptorProto
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.BatchingDescriptorProto, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this BatchingDescriptorProto to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for BatchingDescriptorProto
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** LaunchStage enum. */
        enum LaunchStage {
            LAUNCH_STAGE_UNSPECIFIED = 0,
            UNIMPLEMENTED = 6,
            PRELAUNCH = 7,
            EARLY_ACCESS = 1,
            ALPHA = 2,
            BETA = 3,
            GA = 4,
            DEPRECATED = 5
        }

        /** Properties of a ResourceDescriptor. */
        interface IResourceDescriptor {

            /** ResourceDescriptor type */
            type?: (string|null);

            /** ResourceDescriptor pattern */
            pattern?: (string[]|null);

            /** ResourceDescriptor nameField */
            nameField?: (string|null);

            /** ResourceDescriptor history */
            history?: (google.api.ResourceDescriptor.History|keyof typeof google.api.ResourceDescriptor.History|null);

            /** ResourceDescriptor plural */
            plural?: (string|null);

            /** ResourceDescriptor singular */
            singular?: (string|null);

            /** ResourceDescriptor style */
            style?: (google.api.ResourceDescriptor.Style[]|null);
        }

        /** Represents a ResourceDescriptor. */
        class ResourceDescriptor implements IResourceDescriptor {

            /**
             * Constructs a new ResourceDescriptor.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.IResourceDescriptor);

            /** ResourceDescriptor type. */
            public type: string;

            /** ResourceDescriptor pattern. */
            public pattern: string[];

            /** ResourceDescriptor nameField. */
            public nameField: string;

            /** ResourceDescriptor history. */
            public history: (google.api.ResourceDescriptor.History|keyof typeof google.api.ResourceDescriptor.History);

            /** ResourceDescriptor plural. */
            public plural: string;

            /** ResourceDescriptor singular. */
            public singular: string;

            /** ResourceDescriptor style. */
            public style: google.api.ResourceDescriptor.Style[];

            /**
             * Creates a new ResourceDescriptor instance using the specified properties.
             * @param [properties] Properties to set
             * @returns ResourceDescriptor instance
             */
            public static create(properties?: google.api.IResourceDescriptor): google.api.ResourceDescriptor;

            /**
             * Encodes the specified ResourceDescriptor message. Does not implicitly {@link google.api.ResourceDescriptor.verify|verify} messages.
             * @param message ResourceDescriptor message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.IResourceDescriptor, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified ResourceDescriptor message, length delimited. Does not implicitly {@link google.api.ResourceDescriptor.verify|verify} messages.
             * @param message ResourceDescriptor message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.IResourceDescriptor, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a ResourceDescriptor message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns ResourceDescriptor
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.ResourceDescriptor;

            /**
             * Decodes a ResourceDescriptor message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns ResourceDescriptor
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.ResourceDescriptor;

            /**
             * Verifies a ResourceDescriptor message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a ResourceDescriptor message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns ResourceDescriptor
             */
            public static fromObject(object: { [k: string]: any }): google.api.ResourceDescriptor;

            /**
             * Creates a plain object from a ResourceDescriptor message. Also converts values to other types if specified.
             * @param message ResourceDescriptor
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.ResourceDescriptor, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this ResourceDescriptor to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for ResourceDescriptor
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        namespace ResourceDescriptor {

            /** History enum. */
            enum History {
                HISTORY_UNSPECIFIED = 0,
                ORIGINALLY_SINGLE_PATTERN = 1,
                FUTURE_MULTI_PATTERN = 2
            }

            /** Style enum. */
            enum Style {
                STYLE_UNSPECIFIED = 0,
                DECLARATIVE_FRIENDLY = 1
            }
        }

        /** Properties of a ResourceReference. */
        interface IResourceReference {

            /** ResourceReference type */
            type?: (string|null);

            /** ResourceReference childType */
            childType?: (string|null);
        }

        /** Represents a ResourceReference. */
        class ResourceReference implements IResourceReference {

            /**
             * Constructs a new ResourceReference.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.IResourceReference);

            /** ResourceReference type. */
            public type: string;

            /** ResourceReference childType. */
            public childType: string;

            /**
             * Creates a new ResourceReference instance using the specified properties.
             * @param [properties] Properties to set
             * @returns ResourceReference instance
             */
            public static create(properties?: google.api.IResourceReference): google.api.ResourceReference;

            /**
             * Encodes the specified ResourceReference message. Does not implicitly {@link google.api.ResourceReference.verify|verify} messages.
             * @param message ResourceReference message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.IResourceReference, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified ResourceReference message, length delimited. Does not implicitly {@link google.api.ResourceReference.verify|verify} messages.
             * @param message ResourceReference message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.IResourceReference, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a ResourceReference message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns ResourceReference
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.ResourceReference;

            /**
             * Decodes a ResourceReference message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns ResourceReference
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.ResourceReference;

            /**
             * Verifies a ResourceReference message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a ResourceReference message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns ResourceReference
             */
            public static fromObject(object: { [k: string]: any }): google.api.ResourceReference;

            /**
             * Creates a plain object from a ResourceReference message. Also converts values to other types if specified.
             * @param message ResourceReference
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.ResourceReference, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this ResourceReference to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for ResourceReference
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }
    }

    /** Namespace protobuf. */
    namespace protobuf {

        /** Properties of a FileDescriptorSet. */
        interface IFileDescriptorSet {

            /** FileDescriptorSet file */
            file?: (google.protobuf.IFileDescriptorProto[]|null);
        }

        /** Represents a FileDescriptorSet. */
        class FileDescriptorSet implements IFileDescriptorSet {

            /**
             * Constructs a new FileDescriptorSet.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IFileDescriptorSet);

            /** FileDescriptorSet file. */
            public file: google.protobuf.IFileDescriptorProto[];

            /**
             * Creates a new FileDescriptorSet instance using the specified properties.
             * @param [properties] Properties to set
             * @returns FileDescriptorSet instance
             */
            public static create(properties?: google.protobuf.IFileDescriptorSet): google.protobuf.FileDescriptorSet;

            /**
             * Encodes the specified FileDescriptorSet message. Does not implicitly {@link google.protobuf.FileDescriptorSet.verify|verify} messages.
             * @param message FileDescriptorSet message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IFileDescriptorSet, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified FileDescriptorSet message, length delimited. Does not implicitly {@link google.protobuf.FileDescriptorSet.verify|verify} messages.
             * @param message FileDescriptorSet message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IFileDescriptorSet, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a FileDescriptorSet message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns FileDescriptorSet
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.FileDescriptorSet;

            /**
             * Decodes a FileDescriptorSet message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns FileDescriptorSet
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.FileDescriptorSet;

            /**
             * Verifies a FileDescriptorSet message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a FileDescriptorSet message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns FileDescriptorSet
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.FileDescriptorSet;

            /**
             * Creates a plain object from a FileDescriptorSet message. Also converts values to other types if specified.
             * @param message FileDescriptorSet
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.FileDescriptorSet, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this FileDescriptorSet to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for FileDescriptorSet
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Edition enum. */
        enum Edition {
            EDITION_UNKNOWN = 0,
            EDITION_LEGACY = 900,
            EDITION_PROTO2 = 998,
            EDITION_PROTO3 = 999,
            EDITION_2023 = 1000,
            EDITION_2024 = 1001,
            EDITION_2026 = 1002,
            EDITION_UNSTABLE = 9999,
            EDITION_1_TEST_ONLY = 1,
            EDITION_2_TEST_ONLY = 2,
            EDITION_99997_TEST_ONLY = 99997,
            EDITION_99998_TEST_ONLY = 99998,
            EDITION_99999_TEST_ONLY = 99999,
            EDITION_MAX = 2147483647
        }

        /** Properties of a FileDescriptorProto. */
        interface IFileDescriptorProto {

            /** FileDescriptorProto name */
            name?: (string|null);

            /** FileDescriptorProto package */
            "package"?: (string|null);

            /** FileDescriptorProto dependency */
            dependency?: (string[]|null);

            /** FileDescriptorProto publicDependency */
            publicDependency?: (number[]|null);

            /** FileDescriptorProto weakDependency */
            weakDependency?: (number[]|null);

            /** FileDescriptorProto optionDependency */
            optionDependency?: (string[]|null);

            /** FileDescriptorProto messageType */
            messageType?: (google.protobuf.IDescriptorProto[]|null);

            /** FileDescriptorProto enumType */
            enumType?: (google.protobuf.IEnumDescriptorProto[]|null);

            /** FileDescriptorProto service */
            service?: (google.protobuf.IServiceDescriptorProto[]|null);

            /** FileDescriptorProto extension */
            extension?: (google.protobuf.IFieldDescriptorProto[]|null);

            /** FileDescriptorProto options */
            options?: (google.protobuf.IFileOptions|null);

            /** FileDescriptorProto sourceCodeInfo */
            sourceCodeInfo?: (google.protobuf.ISourceCodeInfo|null);

            /** FileDescriptorProto syntax */
            syntax?: (string|null);

            /** FileDescriptorProto edition */
            edition?: (google.protobuf.Edition|keyof typeof google.protobuf.Edition|null);
        }

        /** Represents a FileDescriptorProto. */
        class FileDescriptorProto implements IFileDescriptorProto {

            /**
             * Constructs a new FileDescriptorProto.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IFileDescriptorProto);

            /** FileDescriptorProto name. */
            public name: string;

            /** FileDescriptorProto package. */
            public package: string;

            /** FileDescriptorProto dependency. */
            public dependency: string[];

            /** FileDescriptorProto publicDependency. */
            public publicDependency: number[];

            /** FileDescriptorProto weakDependency. */
            public weakDependency: number[];

            /** FileDescriptorProto optionDependency. */
            public optionDependency: string[];

            /** FileDescriptorProto messageType. */
            public messageType: google.protobuf.IDescriptorProto[];

            /** FileDescriptorProto enumType. */
            public enumType: google.protobuf.IEnumDescriptorProto[];

            /** FileDescriptorProto service. */
            public service: google.protobuf.IServiceDescriptorProto[];

            /** FileDescriptorProto extension. */
            public extension: google.protobuf.IFieldDescriptorProto[];

            /** FileDescriptorProto options. */
            public options?: (google.protobuf.IFileOptions|null);

            /** FileDescriptorProto sourceCodeInfo. */
            public sourceCodeInfo?: (google.protobuf.ISourceCodeInfo|null);

            /** FileDescriptorProto syntax. */
            public syntax: string;

            /** FileDescriptorProto edition. */
            public edition: (google.protobuf.Edition|keyof typeof google.protobuf.Edition);

            /**
             * Creates a new FileDescriptorProto instance using the specified properties.
             * @param [properties] Properties to set
             * @returns FileDescriptorProto instance
             */
            public static create(properties?: google.protobuf.IFileDescriptorProto): google.protobuf.FileDescriptorProto;

            /**
             * Encodes the specified FileDescriptorProto message. Does not implicitly {@link google.protobuf.FileDescriptorProto.verify|verify} messages.
             * @param message FileDescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IFileDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified FileDescriptorProto message, length delimited. Does not implicitly {@link google.protobuf.FileDescriptorProto.verify|verify} messages.
             * @param message FileDescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IFileDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a FileDescriptorProto message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns FileDescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.FileDescriptorProto;

            /**
             * Decodes a FileDescriptorProto message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns FileDescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.FileDescriptorProto;

            /**
             * Verifies a FileDescriptorProto message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a FileDescriptorProto message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns FileDescriptorProto
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.FileDescriptorProto;

            /**
             * Creates a plain object from a FileDescriptorProto message. Also converts values to other types if specified.
             * @param message FileDescriptorProto
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.FileDescriptorProto, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this FileDescriptorProto to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for FileDescriptorProto
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a DescriptorProto. */
        interface IDescriptorProto {

            /** DescriptorProto name */
            name?: (string|null);

            /** DescriptorProto field */
            field?: (google.protobuf.IFieldDescriptorProto[]|null);

            /** DescriptorProto extension */
            extension?: (google.protobuf.IFieldDescriptorProto[]|null);

            /** DescriptorProto nestedType */
            nestedType?: (google.protobuf.IDescriptorProto[]|null);

            /** DescriptorProto enumType */
            enumType?: (google.protobuf.IEnumDescriptorProto[]|null);

            /** DescriptorProto extensionRange */
            extensionRange?: (google.protobuf.DescriptorProto.IExtensionRange[]|null);

            /** DescriptorProto oneofDecl */
            oneofDecl?: (google.protobuf.IOneofDescriptorProto[]|null);

            /** DescriptorProto options */
            options?: (google.protobuf.IMessageOptions|null);

            /** DescriptorProto reservedRange */
            reservedRange?: (google.protobuf.DescriptorProto.IReservedRange[]|null);

            /** DescriptorProto reservedName */
            reservedName?: (string[]|null);

            /** DescriptorProto visibility */
            visibility?: (google.protobuf.SymbolVisibility|keyof typeof google.protobuf.SymbolVisibility|null);
        }

        /** Represents a DescriptorProto. */
        class DescriptorProto implements IDescriptorProto {

            /**
             * Constructs a new DescriptorProto.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IDescriptorProto);

            /** DescriptorProto name. */
            public name: string;

            /** DescriptorProto field. */
            public field: google.protobuf.IFieldDescriptorProto[];

            /** DescriptorProto extension. */
            public extension: google.protobuf.IFieldDescriptorProto[];

            /** DescriptorProto nestedType. */
            public nestedType: google.protobuf.IDescriptorProto[];

            /** DescriptorProto enumType. */
            public enumType: google.protobuf.IEnumDescriptorProto[];

            /** DescriptorProto extensionRange. */
            public extensionRange: google.protobuf.DescriptorProto.IExtensionRange[];

            /** DescriptorProto oneofDecl. */
            public oneofDecl: google.protobuf.IOneofDescriptorProto[];

            /** DescriptorProto options. */
            public options?: (google.protobuf.IMessageOptions|null);

            /** DescriptorProto reservedRange. */
            public reservedRange: google.protobuf.DescriptorProto.IReservedRange[];

            /** DescriptorProto reservedName. */
            public reservedName: string[];

            /** DescriptorProto visibility. */
            public visibility: (google.protobuf.SymbolVisibility|keyof typeof google.protobuf.SymbolVisibility);

            /**
             * Creates a new DescriptorProto instance using the specified properties.
             * @param [properties] Properties to set
             * @returns DescriptorProto instance
             */
            public static create(properties?: google.protobuf.IDescriptorProto): google.protobuf.DescriptorProto;

            /**
             * Encodes the specified DescriptorProto message. Does not implicitly {@link google.protobuf.DescriptorProto.verify|verify} messages.
             * @param message DescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified DescriptorProto message, length delimited. Does not implicitly {@link google.protobuf.DescriptorProto.verify|verify} messages.
             * @param message DescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a DescriptorProto message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns DescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.DescriptorProto;

            /**
             * Decodes a DescriptorProto message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns DescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.DescriptorProto;

            /**
             * Verifies a DescriptorProto message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a DescriptorProto message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns DescriptorProto
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.DescriptorProto;

            /**
             * Creates a plain object from a DescriptorProto message. Also converts values to other types if specified.
             * @param message DescriptorProto
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.DescriptorProto, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this DescriptorProto to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for DescriptorProto
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        namespace DescriptorProto {

            /** Properties of an ExtensionRange. */
            interface IExtensionRange {

                /** ExtensionRange start */
                start?: (number|null);

                /** ExtensionRange end */
                end?: (number|null);

                /** ExtensionRange options */
                options?: (google.protobuf.IExtensionRangeOptions|null);
            }

            /** Represents an ExtensionRange. */
            class ExtensionRange implements IExtensionRange {

                /**
                 * Constructs a new ExtensionRange.
                 * @param [properties] Properties to set
                 */
                constructor(properties?: google.protobuf.DescriptorProto.IExtensionRange);

                /** ExtensionRange start. */
                public start: number;

                /** ExtensionRange end. */
                public end: number;

                /** ExtensionRange options. */
                public options?: (google.protobuf.IExtensionRangeOptions|null);

                /**
                 * Creates a new ExtensionRange instance using the specified properties.
                 * @param [properties] Properties to set
                 * @returns ExtensionRange instance
                 */
                public static create(properties?: google.protobuf.DescriptorProto.IExtensionRange): google.protobuf.DescriptorProto.ExtensionRange;

                /**
                 * Encodes the specified ExtensionRange message. Does not implicitly {@link google.protobuf.DescriptorProto.ExtensionRange.verify|verify} messages.
                 * @param message ExtensionRange message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encode(message: google.protobuf.DescriptorProto.IExtensionRange, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Encodes the specified ExtensionRange message, length delimited. Does not implicitly {@link google.protobuf.DescriptorProto.ExtensionRange.verify|verify} messages.
                 * @param message ExtensionRange message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encodeDelimited(message: google.protobuf.DescriptorProto.IExtensionRange, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Decodes an ExtensionRange message from the specified reader or buffer.
                 * @param reader Reader or buffer to decode from
                 * @param [length] Message length if known beforehand
                 * @returns ExtensionRange
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.DescriptorProto.ExtensionRange;

                /**
                 * Decodes an ExtensionRange message from the specified reader or buffer, length delimited.
                 * @param reader Reader or buffer to decode from
                 * @returns ExtensionRange
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.DescriptorProto.ExtensionRange;

                /**
                 * Verifies an ExtensionRange message.
                 * @param message Plain object to verify
                 * @returns `null` if valid, otherwise the reason why it is not
                 */
                public static verify(message: { [k: string]: any }): (string|null);

                /**
                 * Creates an ExtensionRange message from a plain object. Also converts values to their respective internal types.
                 * @param object Plain object
                 * @returns ExtensionRange
                 */
                public static fromObject(object: { [k: string]: any }): google.protobuf.DescriptorProto.ExtensionRange;

                /**
                 * Creates a plain object from an ExtensionRange message. Also converts values to other types if specified.
                 * @param message ExtensionRange
                 * @param [options] Conversion options
                 * @returns Plain object
                 */
                public static toObject(message: google.protobuf.DescriptorProto.ExtensionRange, options?: $protobuf.IConversionOptions): { [k: string]: any };

                /**
                 * Converts this ExtensionRange to JSON.
                 * @returns JSON object
                 */
                public toJSON(): { [k: string]: any };

                /**
                 * Gets the default type url for ExtensionRange
                 * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                 * @returns The default type url
                 */
                public static getTypeUrl(typeUrlPrefix?: string): string;
            }

            /** Properties of a ReservedRange. */
            interface IReservedRange {

                /** ReservedRange start */
                start?: (number|null);

                /** ReservedRange end */
                end?: (number|null);
            }

            /** Represents a ReservedRange. */
            class ReservedRange implements IReservedRange {

                /**
                 * Constructs a new ReservedRange.
                 * @param [properties] Properties to set
                 */
                constructor(properties?: google.protobuf.DescriptorProto.IReservedRange);

                /** ReservedRange start. */
                public start: number;

                /** ReservedRange end. */
                public end: number;

                /**
                 * Creates a new ReservedRange instance using the specified properties.
                 * @param [properties] Properties to set
                 * @returns ReservedRange instance
                 */
                public static create(properties?: google.protobuf.DescriptorProto.IReservedRange): google.protobuf.DescriptorProto.ReservedRange;

                /**
                 * Encodes the specified ReservedRange message. Does not implicitly {@link google.protobuf.DescriptorProto.ReservedRange.verify|verify} messages.
                 * @param message ReservedRange message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encode(message: google.protobuf.DescriptorProto.IReservedRange, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Encodes the specified ReservedRange message, length delimited. Does not implicitly {@link google.protobuf.DescriptorProto.ReservedRange.verify|verify} messages.
                 * @param message ReservedRange message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encodeDelimited(message: google.protobuf.DescriptorProto.IReservedRange, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Decodes a ReservedRange message from the specified reader or buffer.
                 * @param reader Reader or buffer to decode from
                 * @param [length] Message length if known beforehand
                 * @returns ReservedRange
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.DescriptorProto.ReservedRange;

                /**
                 * Decodes a ReservedRange message from the specified reader or buffer, length delimited.
                 * @param reader Reader or buffer to decode from
                 * @returns ReservedRange
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.DescriptorProto.ReservedRange;

                /**
                 * Verifies a ReservedRange message.
                 * @param message Plain object to verify
                 * @returns `null` if valid, otherwise the reason why it is not
                 */
                public static verify(message: { [k: string]: any }): (string|null);

                /**
                 * Creates a ReservedRange message from a plain object. Also converts values to their respective internal types.
                 * @param object Plain object
                 * @returns ReservedRange
                 */
                public static fromObject(object: { [k: string]: any }): google.protobuf.DescriptorProto.ReservedRange;

                /**
                 * Creates a plain object from a ReservedRange message. Also converts values to other types if specified.
                 * @param message ReservedRange
                 * @param [options] Conversion options
                 * @returns Plain object
                 */
                public static toObject(message: google.protobuf.DescriptorProto.ReservedRange, options?: $protobuf.IConversionOptions): { [k: string]: any };

                /**
                 * Converts this ReservedRange to JSON.
                 * @returns JSON object
                 */
                public toJSON(): { [k: string]: any };

                /**
                 * Gets the default type url for ReservedRange
                 * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                 * @returns The default type url
                 */
                public static getTypeUrl(typeUrlPrefix?: string): string;
            }
        }

        /** Properties of an ExtensionRangeOptions. */
        interface IExtensionRangeOptions {

            /** ExtensionRangeOptions uninterpretedOption */
            uninterpretedOption?: (google.protobuf.IUninterpretedOption[]|null);

            /** ExtensionRangeOptions declaration */
            declaration?: (google.protobuf.ExtensionRangeOptions.IDeclaration[]|null);

            /** ExtensionRangeOptions features */
            features?: (google.protobuf.IFeatureSet|null);

            /** ExtensionRangeOptions verification */
            verification?: (google.protobuf.ExtensionRangeOptions.VerificationState|keyof typeof google.protobuf.ExtensionRangeOptions.VerificationState|null);
        }

        /** Represents an ExtensionRangeOptions. */
        class ExtensionRangeOptions implements IExtensionRangeOptions {

            /**
             * Constructs a new ExtensionRangeOptions.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IExtensionRangeOptions);

            /** ExtensionRangeOptions uninterpretedOption. */
            public uninterpretedOption: google.protobuf.IUninterpretedOption[];

            /** ExtensionRangeOptions declaration. */
            public declaration: google.protobuf.ExtensionRangeOptions.IDeclaration[];

            /** ExtensionRangeOptions features. */
            public features?: (google.protobuf.IFeatureSet|null);

            /** ExtensionRangeOptions verification. */
            public verification: (google.protobuf.ExtensionRangeOptions.VerificationState|keyof typeof google.protobuf.ExtensionRangeOptions.VerificationState);

            /**
             * Creates a new ExtensionRangeOptions instance using the specified properties.
             * @param [properties] Properties to set
             * @returns ExtensionRangeOptions instance
             */
            public static create(properties?: google.protobuf.IExtensionRangeOptions): google.protobuf.ExtensionRangeOptions;

            /**
             * Encodes the specified ExtensionRangeOptions message. Does not implicitly {@link google.protobuf.ExtensionRangeOptions.verify|verify} messages.
             * @param message ExtensionRangeOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IExtensionRangeOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified ExtensionRangeOptions message, length delimited. Does not implicitly {@link google.protobuf.ExtensionRangeOptions.verify|verify} messages.
             * @param message ExtensionRangeOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IExtensionRangeOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes an ExtensionRangeOptions message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns ExtensionRangeOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.ExtensionRangeOptions;

            /**
             * Decodes an ExtensionRangeOptions message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns ExtensionRangeOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.ExtensionRangeOptions;

            /**
             * Verifies an ExtensionRangeOptions message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates an ExtensionRangeOptions message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns ExtensionRangeOptions
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.ExtensionRangeOptions;

            /**
             * Creates a plain object from an ExtensionRangeOptions message. Also converts values to other types if specified.
             * @param message ExtensionRangeOptions
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.ExtensionRangeOptions, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this ExtensionRangeOptions to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for ExtensionRangeOptions
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        namespace ExtensionRangeOptions {

            /** Properties of a Declaration. */
            interface IDeclaration {

                /** Declaration number */
                number?: (number|null);

                /** Declaration fullName */
                fullName?: (string|null);

                /** Declaration type */
                type?: (string|null);

                /** Declaration reserved */
                reserved?: (boolean|null);

                /** Declaration repeated */
                repeated?: (boolean|null);
            }

            /** Represents a Declaration. */
            class Declaration implements IDeclaration {

                /**
                 * Constructs a new Declaration.
                 * @param [properties] Properties to set
                 */
                constructor(properties?: google.protobuf.ExtensionRangeOptions.IDeclaration);

                /** Declaration number. */
                public number: number;

                /** Declaration fullName. */
                public fullName: string;

                /** Declaration type. */
                public type: string;

                /** Declaration reserved. */
                public reserved: boolean;

                /** Declaration repeated. */
                public repeated: boolean;

                /**
                 * Creates a new Declaration instance using the specified properties.
                 * @param [properties] Properties to set
                 * @returns Declaration instance
                 */
                public static create(properties?: google.protobuf.ExtensionRangeOptions.IDeclaration): google.protobuf.ExtensionRangeOptions.Declaration;

                /**
                 * Encodes the specified Declaration message. Does not implicitly {@link google.protobuf.ExtensionRangeOptions.Declaration.verify|verify} messages.
                 * @param message Declaration message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encode(message: google.protobuf.ExtensionRangeOptions.IDeclaration, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Encodes the specified Declaration message, length delimited. Does not implicitly {@link google.protobuf.ExtensionRangeOptions.Declaration.verify|verify} messages.
                 * @param message Declaration message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encodeDelimited(message: google.protobuf.ExtensionRangeOptions.IDeclaration, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Decodes a Declaration message from the specified reader or buffer.
                 * @param reader Reader or buffer to decode from
                 * @param [length] Message length if known beforehand
                 * @returns Declaration
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.ExtensionRangeOptions.Declaration;

                /**
                 * Decodes a Declaration message from the specified reader or buffer, length delimited.
                 * @param reader Reader or buffer to decode from
                 * @returns Declaration
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.ExtensionRangeOptions.Declaration;

                /**
                 * Verifies a Declaration message.
                 * @param message Plain object to verify
                 * @returns `null` if valid, otherwise the reason why it is not
                 */
                public static verify(message: { [k: string]: any }): (string|null);

                /**
                 * Creates a Declaration message from a plain object. Also converts values to their respective internal types.
                 * @param object Plain object
                 * @returns Declaration
                 */
                public static fromObject(object: { [k: string]: any }): google.protobuf.ExtensionRangeOptions.Declaration;

                /**
                 * Creates a plain object from a Declaration message. Also converts values to other types if specified.
                 * @param message Declaration
                 * @param [options] Conversion options
                 * @returns Plain object
                 */
                public static toObject(message: google.protobuf.ExtensionRangeOptions.Declaration, options?: $protobuf.IConversionOptions): { [k: string]: any };

                /**
                 * Converts this Declaration to JSON.
                 * @returns JSON object
                 */
                public toJSON(): { [k: string]: any };

                /**
                 * Gets the default type url for Declaration
                 * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                 * @returns The default type url
                 */
                public static getTypeUrl(typeUrlPrefix?: string): string;
            }

            /** VerificationState enum. */
            enum VerificationState {
                DECLARATION = 0,
                UNVERIFIED = 1
            }
        }

        /** Properties of a FieldDescriptorProto. */
        interface IFieldDescriptorProto {

            /** FieldDescriptorProto name */
            name?: (string|null);

            /** FieldDescriptorProto number */
            number?: (number|null);

            /** FieldDescriptorProto label */
            label?: (google.protobuf.FieldDescriptorProto.Label|keyof typeof google.protobuf.FieldDescriptorProto.Label|null);

            /** FieldDescriptorProto type */
            type?: (google.protobuf.FieldDescriptorProto.Type|keyof typeof google.protobuf.FieldDescriptorProto.Type|null);

            /** FieldDescriptorProto typeName */
            typeName?: (string|null);

            /** FieldDescriptorProto extendee */
            extendee?: (string|null);

            /** FieldDescriptorProto defaultValue */
            defaultValue?: (string|null);

            /** FieldDescriptorProto oneofIndex */
            oneofIndex?: (number|null);

            /** FieldDescriptorProto jsonName */
            jsonName?: (string|null);

            /** FieldDescriptorProto options */
            options?: (google.protobuf.IFieldOptions|null);

            /** FieldDescriptorProto proto3Optional */
            proto3Optional?: (boolean|null);
        }

        /** Represents a FieldDescriptorProto. */
        class FieldDescriptorProto implements IFieldDescriptorProto {

            /**
             * Constructs a new FieldDescriptorProto.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IFieldDescriptorProto);

            /** FieldDescriptorProto name. */
            public name: string;

            /** FieldDescriptorProto number. */
            public number: number;

            /** FieldDescriptorProto label. */
            public label: (google.protobuf.FieldDescriptorProto.Label|keyof typeof google.protobuf.FieldDescriptorProto.Label);

            /** FieldDescriptorProto type. */
            public type: (google.protobuf.FieldDescriptorProto.Type|keyof typeof google.protobuf.FieldDescriptorProto.Type);

            /** FieldDescriptorProto typeName. */
            public typeName: string;

            /** FieldDescriptorProto extendee. */
            public extendee: string;

            /** FieldDescriptorProto defaultValue. */
            public defaultValue: string;

            /** FieldDescriptorProto oneofIndex. */
            public oneofIndex: number;

            /** FieldDescriptorProto jsonName. */
            public jsonName: string;

            /** FieldDescriptorProto options. */
            public options?: (google.protobuf.IFieldOptions|null);

            /** FieldDescriptorProto proto3Optional. */
            public proto3Optional: boolean;

            /**
             * Creates a new FieldDescriptorProto instance using the specified properties.
             * @param [properties] Properties to set
             * @returns FieldDescriptorProto instance
             */
            public static create(properties?: google.protobuf.IFieldDescriptorProto): google.protobuf.FieldDescriptorProto;

            /**
             * Encodes the specified FieldDescriptorProto message. Does not implicitly {@link google.protobuf.FieldDescriptorProto.verify|verify} messages.
             * @param message FieldDescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IFieldDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified FieldDescriptorProto message, length delimited. Does not implicitly {@link google.protobuf.FieldDescriptorProto.verify|verify} messages.
             * @param message FieldDescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IFieldDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a FieldDescriptorProto message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns FieldDescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.FieldDescriptorProto;

            /**
             * Decodes a FieldDescriptorProto message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns FieldDescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.FieldDescriptorProto;

            /**
             * Verifies a FieldDescriptorProto message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a FieldDescriptorProto message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns FieldDescriptorProto
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.FieldDescriptorProto;

            /**
             * Creates a plain object from a FieldDescriptorProto message. Also converts values to other types if specified.
             * @param message FieldDescriptorProto
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.FieldDescriptorProto, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this FieldDescriptorProto to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for FieldDescriptorProto
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        namespace FieldDescriptorProto {

            /** Type enum. */
            enum Type {
                TYPE_DOUBLE = 1,
                TYPE_FLOAT = 2,
                TYPE_INT64 = 3,
                TYPE_UINT64 = 4,
                TYPE_INT32 = 5,
                TYPE_FIXED64 = 6,
                TYPE_FIXED32 = 7,
                TYPE_BOOL = 8,
                TYPE_STRING = 9,
                TYPE_GROUP = 10,
                TYPE_MESSAGE = 11,
                TYPE_BYTES = 12,
                TYPE_UINT32 = 13,
                TYPE_ENUM = 14,
                TYPE_SFIXED32 = 15,
                TYPE_SFIXED64 = 16,
                TYPE_SINT32 = 17,
                TYPE_SINT64 = 18
            }

            /** Label enum. */
            enum Label {
                LABEL_OPTIONAL = 1,
                LABEL_REPEATED = 3,
                LABEL_REQUIRED = 2
            }
        }

        /** Properties of an OneofDescriptorProto. */
        interface IOneofDescriptorProto {

            /** OneofDescriptorProto name */
            name?: (string|null);

            /** OneofDescriptorProto options */
            options?: (google.protobuf.IOneofOptions|null);
        }

        /** Represents an OneofDescriptorProto. */
        class OneofDescriptorProto implements IOneofDescriptorProto {

            /**
             * Constructs a new OneofDescriptorProto.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IOneofDescriptorProto);

            /** OneofDescriptorProto name. */
            public name: string;

            /** OneofDescriptorProto options. */
            public options?: (google.protobuf.IOneofOptions|null);

            /**
             * Creates a new OneofDescriptorProto instance using the specified properties.
             * @param [properties] Properties to set
             * @returns OneofDescriptorProto instance
             */
            public static create(properties?: google.protobuf.IOneofDescriptorProto): google.protobuf.OneofDescriptorProto;

            /**
             * Encodes the specified OneofDescriptorProto message. Does not implicitly {@link google.protobuf.OneofDescriptorProto.verify|verify} messages.
             * @param message OneofDescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IOneofDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified OneofDescriptorProto message, length delimited. Does not implicitly {@link google.protobuf.OneofDescriptorProto.verify|verify} messages.
             * @param message OneofDescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IOneofDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes an OneofDescriptorProto message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns OneofDescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.OneofDescriptorProto;

            /**
             * Decodes an OneofDescriptorProto message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns OneofDescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.OneofDescriptorProto;

            /**
             * Verifies an OneofDescriptorProto message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates an OneofDescriptorProto message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns OneofDescriptorProto
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.OneofDescriptorProto;

            /**
             * Creates a plain object from an OneofDescriptorProto message. Also converts values to other types if specified.
             * @param message OneofDescriptorProto
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.OneofDescriptorProto, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this OneofDescriptorProto to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for OneofDescriptorProto
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of an EnumDescriptorProto. */
        interface IEnumDescriptorProto {

            /** EnumDescriptorProto name */
            name?: (string|null);

            /** EnumDescriptorProto value */
            value?: (google.protobuf.IEnumValueDescriptorProto[]|null);

            /** EnumDescriptorProto options */
            options?: (google.protobuf.IEnumOptions|null);

            /** EnumDescriptorProto reservedRange */
            reservedRange?: (google.protobuf.EnumDescriptorProto.IEnumReservedRange[]|null);

            /** EnumDescriptorProto reservedName */
            reservedName?: (string[]|null);

            /** EnumDescriptorProto visibility */
            visibility?: (google.protobuf.SymbolVisibility|keyof typeof google.protobuf.SymbolVisibility|null);
        }

        /** Represents an EnumDescriptorProto. */
        class EnumDescriptorProto implements IEnumDescriptorProto {

            /**
             * Constructs a new EnumDescriptorProto.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IEnumDescriptorProto);

            /** EnumDescriptorProto name. */
            public name: string;

            /** EnumDescriptorProto value. */
            public value: google.protobuf.IEnumValueDescriptorProto[];

            /** EnumDescriptorProto options. */
            public options?: (google.protobuf.IEnumOptions|null);

            /** EnumDescriptorProto reservedRange. */
            public reservedRange: google.protobuf.EnumDescriptorProto.IEnumReservedRange[];

            /** EnumDescriptorProto reservedName. */
            public reservedName: string[];

            /** EnumDescriptorProto visibility. */
            public visibility: (google.protobuf.SymbolVisibility|keyof typeof google.protobuf.SymbolVisibility);

            /**
             * Creates a new EnumDescriptorProto instance using the specified properties.
             * @param [properties] Properties to set
             * @returns EnumDescriptorProto instance
             */
            public static create(properties?: google.protobuf.IEnumDescriptorProto): google.protobuf.EnumDescriptorProto;

            /**
             * Encodes the specified EnumDescriptorProto message. Does not implicitly {@link google.protobuf.EnumDescriptorProto.verify|verify} messages.
             * @param message EnumDescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IEnumDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified EnumDescriptorProto message, length delimited. Does not implicitly {@link google.protobuf.EnumDescriptorProto.verify|verify} messages.
             * @param message EnumDescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IEnumDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes an EnumDescriptorProto message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns EnumDescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.EnumDescriptorProto;

            /**
             * Decodes an EnumDescriptorProto message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns EnumDescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.EnumDescriptorProto;

            /**
             * Verifies an EnumDescriptorProto message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates an EnumDescriptorProto message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns EnumDescriptorProto
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.EnumDescriptorProto;

            /**
             * Creates a plain object from an EnumDescriptorProto message. Also converts values to other types if specified.
             * @param message EnumDescriptorProto
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.EnumDescriptorProto, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this EnumDescriptorProto to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for EnumDescriptorProto
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        namespace EnumDescriptorProto {

            /** Properties of an EnumReservedRange. */
            interface IEnumReservedRange {

                /** EnumReservedRange start */
                start?: (number|null);

                /** EnumReservedRange end */
                end?: (number|null);
            }

            /** Represents an EnumReservedRange. */
            class EnumReservedRange implements IEnumReservedRange {

                /**
                 * Constructs a new EnumReservedRange.
                 * @param [properties] Properties to set
                 */
                constructor(properties?: google.protobuf.EnumDescriptorProto.IEnumReservedRange);

                /** EnumReservedRange start. */
                public start: number;

                /** EnumReservedRange end. */
                public end: number;

                /**
                 * Creates a new EnumReservedRange instance using the specified properties.
                 * @param [properties] Properties to set
                 * @returns EnumReservedRange instance
                 */
                public static create(properties?: google.protobuf.EnumDescriptorProto.IEnumReservedRange): google.protobuf.EnumDescriptorProto.EnumReservedRange;

                /**
                 * Encodes the specified EnumReservedRange message. Does not implicitly {@link google.protobuf.EnumDescriptorProto.EnumReservedRange.verify|verify} messages.
                 * @param message EnumReservedRange message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encode(message: google.protobuf.EnumDescriptorProto.IEnumReservedRange, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Encodes the specified EnumReservedRange message, length delimited. Does not implicitly {@link google.protobuf.EnumDescriptorProto.EnumReservedRange.verify|verify} messages.
                 * @param message EnumReservedRange message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encodeDelimited(message: google.protobuf.EnumDescriptorProto.IEnumReservedRange, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Decodes an EnumReservedRange message from the specified reader or buffer.
                 * @param reader Reader or buffer to decode from
                 * @param [length] Message length if known beforehand
                 * @returns EnumReservedRange
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.EnumDescriptorProto.EnumReservedRange;

                /**
                 * Decodes an EnumReservedRange message from the specified reader or buffer, length delimited.
                 * @param reader Reader or buffer to decode from
                 * @returns EnumReservedRange
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.EnumDescriptorProto.EnumReservedRange;

                /**
                 * Verifies an EnumReservedRange message.
                 * @param message Plain object to verify
                 * @returns `null` if valid, otherwise the reason why it is not
                 */
                public static verify(message: { [k: string]: any }): (string|null);

                /**
                 * Creates an EnumReservedRange message from a plain object. Also converts values to their respective internal types.
                 * @param object Plain object
                 * @returns EnumReservedRange
                 */
                public static fromObject(object: { [k: string]: any }): google.protobuf.EnumDescriptorProto.EnumReservedRange;

                /**
                 * Creates a plain object from an EnumReservedRange message. Also converts values to other types if specified.
                 * @param message EnumReservedRange
                 * @param [options] Conversion options
                 * @returns Plain object
                 */
                public static toObject(message: google.protobuf.EnumDescriptorProto.EnumReservedRange, options?: $protobuf.IConversionOptions): { [k: string]: any };

                /**
                 * Converts this EnumReservedRange to JSON.
                 * @returns JSON object
                 */
                public toJSON(): { [k: string]: any };

                /**
                 * Gets the default type url for EnumReservedRange
                 * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                 * @returns The default type url
                 */
                public static getTypeUrl(typeUrlPrefix?: string): string;
            }
        }

        /** Properties of an EnumValueDescriptorProto. */
        interface IEnumValueDescriptorProto {

            /** EnumValueDescriptorProto name */
            name?: (string|null);

            /** EnumValueDescriptorProto number */
            number?: (number|null);

            /** EnumValueDescriptorProto options */
            options?: (google.protobuf.IEnumValueOptions|null);
        }

        /** Represents an EnumValueDescriptorProto. */
        class EnumValueDescriptorProto implements IEnumValueDescriptorProto {

            /**
             * Constructs a new EnumValueDescriptorProto.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IEnumValueDescriptorProto);

            /** EnumValueDescriptorProto name. */
            public name: string;

            /** EnumValueDescriptorProto number. */
            public number: number;

            /** EnumValueDescriptorProto options. */
            public options?: (google.protobuf.IEnumValueOptions|null);

            /**
             * Creates a new EnumValueDescriptorProto instance using the specified properties.
             * @param [properties] Properties to set
             * @returns EnumValueDescriptorProto instance
             */
            public static create(properties?: google.protobuf.IEnumValueDescriptorProto): google.protobuf.EnumValueDescriptorProto;

            /**
             * Encodes the specified EnumValueDescriptorProto message. Does not implicitly {@link google.protobuf.EnumValueDescriptorProto.verify|verify} messages.
             * @param message EnumValueDescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IEnumValueDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified EnumValueDescriptorProto message, length delimited. Does not implicitly {@link google.protobuf.EnumValueDescriptorProto.verify|verify} messages.
             * @param message EnumValueDescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IEnumValueDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes an EnumValueDescriptorProto message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns EnumValueDescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.EnumValueDescriptorProto;

            /**
             * Decodes an EnumValueDescriptorProto message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns EnumValueDescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.EnumValueDescriptorProto;

            /**
             * Verifies an EnumValueDescriptorProto message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates an EnumValueDescriptorProto message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns EnumValueDescriptorProto
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.EnumValueDescriptorProto;

            /**
             * Creates a plain object from an EnumValueDescriptorProto message. Also converts values to other types if specified.
             * @param message EnumValueDescriptorProto
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.EnumValueDescriptorProto, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this EnumValueDescriptorProto to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for EnumValueDescriptorProto
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a ServiceDescriptorProto. */
        interface IServiceDescriptorProto {

            /** ServiceDescriptorProto name */
            name?: (string|null);

            /** ServiceDescriptorProto method */
            method?: (google.protobuf.IMethodDescriptorProto[]|null);

            /** ServiceDescriptorProto options */
            options?: (google.protobuf.IServiceOptions|null);
        }

        /** Represents a ServiceDescriptorProto. */
        class ServiceDescriptorProto implements IServiceDescriptorProto {

            /**
             * Constructs a new ServiceDescriptorProto.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IServiceDescriptorProto);

            /** ServiceDescriptorProto name. */
            public name: string;

            /** ServiceDescriptorProto method. */
            public method: google.protobuf.IMethodDescriptorProto[];

            /** ServiceDescriptorProto options. */
            public options?: (google.protobuf.IServiceOptions|null);

            /**
             * Creates a new ServiceDescriptorProto instance using the specified properties.
             * @param [properties] Properties to set
             * @returns ServiceDescriptorProto instance
             */
            public static create(properties?: google.protobuf.IServiceDescriptorProto): google.protobuf.ServiceDescriptorProto;

            /**
             * Encodes the specified ServiceDescriptorProto message. Does not implicitly {@link google.protobuf.ServiceDescriptorProto.verify|verify} messages.
             * @param message ServiceDescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IServiceDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified ServiceDescriptorProto message, length delimited. Does not implicitly {@link google.protobuf.ServiceDescriptorProto.verify|verify} messages.
             * @param message ServiceDescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IServiceDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a ServiceDescriptorProto message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns ServiceDescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.ServiceDescriptorProto;

            /**
             * Decodes a ServiceDescriptorProto message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns ServiceDescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.ServiceDescriptorProto;

            /**
             * Verifies a ServiceDescriptorProto message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a ServiceDescriptorProto message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns ServiceDescriptorProto
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.ServiceDescriptorProto;

            /**
             * Creates a plain object from a ServiceDescriptorProto message. Also converts values to other types if specified.
             * @param message ServiceDescriptorProto
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.ServiceDescriptorProto, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this ServiceDescriptorProto to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for ServiceDescriptorProto
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a MethodDescriptorProto. */
        interface IMethodDescriptorProto {

            /** MethodDescriptorProto name */
            name?: (string|null);

            /** MethodDescriptorProto inputType */
            inputType?: (string|null);

            /** MethodDescriptorProto outputType */
            outputType?: (string|null);

            /** MethodDescriptorProto options */
            options?: (google.protobuf.IMethodOptions|null);

            /** MethodDescriptorProto clientStreaming */
            clientStreaming?: (boolean|null);

            /** MethodDescriptorProto serverStreaming */
            serverStreaming?: (boolean|null);
        }

        /** Represents a MethodDescriptorProto. */
        class MethodDescriptorProto implements IMethodDescriptorProto {

            /**
             * Constructs a new MethodDescriptorProto.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IMethodDescriptorProto);

            /** MethodDescriptorProto name. */
            public name: string;

            /** MethodDescriptorProto inputType. */
            public inputType: string;

            /** MethodDescriptorProto outputType. */
            public outputType: string;

            /** MethodDescriptorProto options. */
            public options?: (google.protobuf.IMethodOptions|null);

            /** MethodDescriptorProto clientStreaming. */
            public clientStreaming: boolean;

            /** MethodDescriptorProto serverStreaming. */
            public serverStreaming: boolean;

            /**
             * Creates a new MethodDescriptorProto instance using the specified properties.
             * @param [properties] Properties to set
             * @returns MethodDescriptorProto instance
             */
            public static create(properties?: google.protobuf.IMethodDescriptorProto): google.protobuf.MethodDescriptorProto;

            /**
             * Encodes the specified MethodDescriptorProto message. Does not implicitly {@link google.protobuf.MethodDescriptorProto.verify|verify} messages.
             * @param message MethodDescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IMethodDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified MethodDescriptorProto message, length delimited. Does not implicitly {@link google.protobuf.MethodDescriptorProto.verify|verify} messages.
             * @param message MethodDescriptorProto message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IMethodDescriptorProto, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a MethodDescriptorProto message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns MethodDescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.MethodDescriptorProto;

            /**
             * Decodes a MethodDescriptorProto message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns MethodDescriptorProto
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.MethodDescriptorProto;

            /**
             * Verifies a MethodDescriptorProto message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a MethodDescriptorProto message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns MethodDescriptorProto
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.MethodDescriptorProto;

            /**
             * Creates a plain object from a MethodDescriptorProto message. Also converts values to other types if specified.
             * @param message MethodDescriptorProto
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.MethodDescriptorProto, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this MethodDescriptorProto to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for MethodDescriptorProto
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a FileOptions. */
        interface IFileOptions {

            /** FileOptions javaPackage */
            javaPackage?: (string|null);

            /** FileOptions javaOuterClassname */
            javaOuterClassname?: (string|null);

            /** FileOptions javaMultipleFiles */
            javaMultipleFiles?: (boolean|null);

            /** FileOptions javaGenerateEqualsAndHash */
            javaGenerateEqualsAndHash?: (boolean|null);

            /** FileOptions javaStringCheckUtf8 */
            javaStringCheckUtf8?: (boolean|null);

            /** FileOptions optimizeFor */
            optimizeFor?: (google.protobuf.FileOptions.OptimizeMode|keyof typeof google.protobuf.FileOptions.OptimizeMode|null);

            /** FileOptions goPackage */
            goPackage?: (string|null);

            /** FileOptions ccGenericServices */
            ccGenericServices?: (boolean|null);

            /** FileOptions javaGenericServices */
            javaGenericServices?: (boolean|null);

            /** FileOptions pyGenericServices */
            pyGenericServices?: (boolean|null);

            /** FileOptions deprecated */
            deprecated?: (boolean|null);

            /** FileOptions ccEnableArenas */
            ccEnableArenas?: (boolean|null);

            /** FileOptions objcClassPrefix */
            objcClassPrefix?: (string|null);

            /** FileOptions csharpNamespace */
            csharpNamespace?: (string|null);

            /** FileOptions swiftPrefix */
            swiftPrefix?: (string|null);

            /** FileOptions phpClassPrefix */
            phpClassPrefix?: (string|null);

            /** FileOptions phpNamespace */
            phpNamespace?: (string|null);

            /** FileOptions phpMetadataNamespace */
            phpMetadataNamespace?: (string|null);

            /** FileOptions rubyPackage */
            rubyPackage?: (string|null);

            /** FileOptions features */
            features?: (google.protobuf.IFeatureSet|null);

            /** FileOptions uninterpretedOption */
            uninterpretedOption?: (google.protobuf.IUninterpretedOption[]|null);

            /** FileOptions .google.api.resourceDefinition */
            ".google.api.resourceDefinition"?: (google.api.IResourceDescriptor[]|null);
        }

        /** Represents a FileOptions. */
        class FileOptions implements IFileOptions {

            /**
             * Constructs a new FileOptions.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IFileOptions);

            /** FileOptions javaPackage. */
            public javaPackage: string;

            /** FileOptions javaOuterClassname. */
            public javaOuterClassname: string;

            /** FileOptions javaMultipleFiles. */
            public javaMultipleFiles: boolean;

            /** FileOptions javaGenerateEqualsAndHash. */
            public javaGenerateEqualsAndHash: boolean;

            /** FileOptions javaStringCheckUtf8. */
            public javaStringCheckUtf8: boolean;

            /** FileOptions optimizeFor. */
            public optimizeFor: (google.protobuf.FileOptions.OptimizeMode|keyof typeof google.protobuf.FileOptions.OptimizeMode);

            /** FileOptions goPackage. */
            public goPackage: string;

            /** FileOptions ccGenericServices. */
            public ccGenericServices: boolean;

            /** FileOptions javaGenericServices. */
            public javaGenericServices: boolean;

            /** FileOptions pyGenericServices. */
            public pyGenericServices: boolean;

            /** FileOptions deprecated. */
            public deprecated: boolean;

            /** FileOptions ccEnableArenas. */
            public ccEnableArenas: boolean;

            /** FileOptions objcClassPrefix. */
            public objcClassPrefix: string;

            /** FileOptions csharpNamespace. */
            public csharpNamespace: string;

            /** FileOptions swiftPrefix. */
            public swiftPrefix: string;

            /** FileOptions phpClassPrefix. */
            public phpClassPrefix: string;

            /** FileOptions phpNamespace. */
            public phpNamespace: string;

            /** FileOptions phpMetadataNamespace. */
            public phpMetadataNamespace: string;

            /** FileOptions rubyPackage. */
            public rubyPackage: string;

            /** FileOptions features. */
            public features?: (google.protobuf.IFeatureSet|null);

            /** FileOptions uninterpretedOption. */
            public uninterpretedOption: google.protobuf.IUninterpretedOption[];

            /**
             * Creates a new FileOptions instance using the specified properties.
             * @param [properties] Properties to set
             * @returns FileOptions instance
             */
            public static create(properties?: google.protobuf.IFileOptions): google.protobuf.FileOptions;

            /**
             * Encodes the specified FileOptions message. Does not implicitly {@link google.protobuf.FileOptions.verify|verify} messages.
             * @param message FileOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IFileOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified FileOptions message, length delimited. Does not implicitly {@link google.protobuf.FileOptions.verify|verify} messages.
             * @param message FileOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IFileOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a FileOptions message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns FileOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.FileOptions;

            /**
             * Decodes a FileOptions message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns FileOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.FileOptions;

            /**
             * Verifies a FileOptions message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a FileOptions message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns FileOptions
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.FileOptions;

            /**
             * Creates a plain object from a FileOptions message. Also converts values to other types if specified.
             * @param message FileOptions
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.FileOptions, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this FileOptions to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for FileOptions
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        namespace FileOptions {

            /** OptimizeMode enum. */
            enum OptimizeMode {
                SPEED = 1,
                CODE_SIZE = 2,
                LITE_RUNTIME = 3
            }
        }

        /** Properties of a MessageOptions. */
        interface IMessageOptions {

            /** MessageOptions messageSetWireFormat */
            messageSetWireFormat?: (boolean|null);

            /** MessageOptions noStandardDescriptorAccessor */
            noStandardDescriptorAccessor?: (boolean|null);

            /** MessageOptions deprecated */
            deprecated?: (boolean|null);

            /** MessageOptions mapEntry */
            mapEntry?: (boolean|null);

            /** MessageOptions deprecatedLegacyJsonFieldConflicts */
            deprecatedLegacyJsonFieldConflicts?: (boolean|null);

            /** MessageOptions features */
            features?: (google.protobuf.IFeatureSet|null);

            /** MessageOptions uninterpretedOption */
            uninterpretedOption?: (google.protobuf.IUninterpretedOption[]|null);

            /** MessageOptions .google.api.resource */
            ".google.api.resource"?: (google.api.IResourceDescriptor|null);
        }

        /** Represents a MessageOptions. */
        class MessageOptions implements IMessageOptions {

            /**
             * Constructs a new MessageOptions.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IMessageOptions);

            /** MessageOptions messageSetWireFormat. */
            public messageSetWireFormat: boolean;

            /** MessageOptions noStandardDescriptorAccessor. */
            public noStandardDescriptorAccessor: boolean;

            /** MessageOptions deprecated. */
            public deprecated: boolean;

            /** MessageOptions mapEntry. */
            public mapEntry: boolean;

            /** MessageOptions deprecatedLegacyJsonFieldConflicts. */
            public deprecatedLegacyJsonFieldConflicts: boolean;

            /** MessageOptions features. */
            public features?: (google.protobuf.IFeatureSet|null);

            /** MessageOptions uninterpretedOption. */
            public uninterpretedOption: google.protobuf.IUninterpretedOption[];

            /**
             * Creates a new MessageOptions instance using the specified properties.
             * @param [properties] Properties to set
             * @returns MessageOptions instance
             */
            public static create(properties?: google.protobuf.IMessageOptions): google.protobuf.MessageOptions;

            /**
             * Encodes the specified MessageOptions message. Does not implicitly {@link google.protobuf.MessageOptions.verify|verify} messages.
             * @param message MessageOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IMessageOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified MessageOptions message, length delimited. Does not implicitly {@link google.protobuf.MessageOptions.verify|verify} messages.
             * @param message MessageOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IMessageOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a MessageOptions message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns MessageOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.MessageOptions;

            /**
             * Decodes a MessageOptions message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns MessageOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.MessageOptions;

            /**
             * Verifies a MessageOptions message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a MessageOptions message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns MessageOptions
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.MessageOptions;

            /**
             * Creates a plain object from a MessageOptions message. Also converts values to other types if specified.
             * @param message MessageOptions
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.MessageOptions, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this MessageOptions to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for MessageOptions
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a FieldOptions. */
        interface IFieldOptions {

            /** FieldOptions ctype */
            ctype?: (google.protobuf.FieldOptions.CType|keyof typeof google.protobuf.FieldOptions.CType|null);

            /** FieldOptions packed */
            packed?: (boolean|null);

            /** FieldOptions jstype */
            jstype?: (google.protobuf.FieldOptions.JSType|keyof typeof google.protobuf.FieldOptions.JSType|null);

            /** FieldOptions lazy */
            lazy?: (boolean|null);

            /** FieldOptions unverifiedLazy */
            unverifiedLazy?: (boolean|null);

            /** FieldOptions deprecated */
            deprecated?: (boolean|null);

            /** FieldOptions weak */
            weak?: (boolean|null);

            /** FieldOptions debugRedact */
            debugRedact?: (boolean|null);

            /** FieldOptions retention */
            retention?: (google.protobuf.FieldOptions.OptionRetention|keyof typeof google.protobuf.FieldOptions.OptionRetention|null);

            /** FieldOptions targets */
            targets?: (google.protobuf.FieldOptions.OptionTargetType[]|null);

            /** FieldOptions editionDefaults */
            editionDefaults?: (google.protobuf.FieldOptions.IEditionDefault[]|null);

            /** FieldOptions features */
            features?: (google.protobuf.IFeatureSet|null);

            /** FieldOptions featureSupport */
            featureSupport?: (google.protobuf.FieldOptions.IFeatureSupport|null);

            /** FieldOptions uninterpretedOption */
            uninterpretedOption?: (google.protobuf.IUninterpretedOption[]|null);

            /** FieldOptions .google.api.fieldBehavior */
            ".google.api.fieldBehavior"?: (google.api.FieldBehavior[]|null);

            /** FieldOptions .google.api.resourceReference */
            ".google.api.resourceReference"?: (google.api.IResourceReference|null);
        }

        /** Represents a FieldOptions. */
        class FieldOptions implements IFieldOptions {

            /**
             * Constructs a new FieldOptions.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IFieldOptions);

            /** FieldOptions ctype. */
            public ctype: (google.protobuf.FieldOptions.CType|keyof typeof google.protobuf.FieldOptions.CType);

            /** FieldOptions packed. */
            public packed: boolean;

            /** FieldOptions jstype. */
            public jstype: (google.protobuf.FieldOptions.JSType|keyof typeof google.protobuf.FieldOptions.JSType);

            /** FieldOptions lazy. */
            public lazy: boolean;

            /** FieldOptions unverifiedLazy. */
            public unverifiedLazy: boolean;

            /** FieldOptions deprecated. */
            public deprecated: boolean;

            /** FieldOptions weak. */
            public weak: boolean;

            /** FieldOptions debugRedact. */
            public debugRedact: boolean;

            /** FieldOptions retention. */
            public retention: (google.protobuf.FieldOptions.OptionRetention|keyof typeof google.protobuf.FieldOptions.OptionRetention);

            /** FieldOptions targets. */
            public targets: google.protobuf.FieldOptions.OptionTargetType[];

            /** FieldOptions editionDefaults. */
            public editionDefaults: google.protobuf.FieldOptions.IEditionDefault[];

            /** FieldOptions features. */
            public features?: (google.protobuf.IFeatureSet|null);

            /** FieldOptions featureSupport. */
            public featureSupport?: (google.protobuf.FieldOptions.IFeatureSupport|null);

            /** FieldOptions uninterpretedOption. */
            public uninterpretedOption: google.protobuf.IUninterpretedOption[];

            /**
             * Creates a new FieldOptions instance using the specified properties.
             * @param [properties] Properties to set
             * @returns FieldOptions instance
             */
            public static create(properties?: google.protobuf.IFieldOptions): google.protobuf.FieldOptions;

            /**
             * Encodes the specified FieldOptions message. Does not implicitly {@link google.protobuf.FieldOptions.verify|verify} messages.
             * @param message FieldOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IFieldOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified FieldOptions message, length delimited. Does not implicitly {@link google.protobuf.FieldOptions.verify|verify} messages.
             * @param message FieldOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IFieldOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a FieldOptions message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns FieldOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.FieldOptions;

            /**
             * Decodes a FieldOptions message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns FieldOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.FieldOptions;

            /**
             * Verifies a FieldOptions message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a FieldOptions message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns FieldOptions
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.FieldOptions;

            /**
             * Creates a plain object from a FieldOptions message. Also converts values to other types if specified.
             * @param message FieldOptions
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.FieldOptions, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this FieldOptions to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for FieldOptions
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        namespace FieldOptions {

            /** CType enum. */
            enum CType {
                STRING = 0,
                CORD = 1,
                STRING_PIECE = 2
            }

            /** JSType enum. */
            enum JSType {
                JS_NORMAL = 0,
                JS_STRING = 1,
                JS_NUMBER = 2
            }

            /** OptionRetention enum. */
            enum OptionRetention {
                RETENTION_UNKNOWN = 0,
                RETENTION_RUNTIME = 1,
                RETENTION_SOURCE = 2
            }

            /** OptionTargetType enum. */
            enum OptionTargetType {
                TARGET_TYPE_UNKNOWN = 0,
                TARGET_TYPE_FILE = 1,
                TARGET_TYPE_EXTENSION_RANGE = 2,
                TARGET_TYPE_MESSAGE = 3,
                TARGET_TYPE_FIELD = 4,
                TARGET_TYPE_ONEOF = 5,
                TARGET_TYPE_ENUM = 6,
                TARGET_TYPE_ENUM_ENTRY = 7,
                TARGET_TYPE_SERVICE = 8,
                TARGET_TYPE_METHOD = 9
            }

            /** Properties of an EditionDefault. */
            interface IEditionDefault {

                /** EditionDefault edition */
                edition?: (google.protobuf.Edition|keyof typeof google.protobuf.Edition|null);

                /** EditionDefault value */
                value?: (string|null);
            }

            /** Represents an EditionDefault. */
            class EditionDefault implements IEditionDefault {

                /**
                 * Constructs a new EditionDefault.
                 * @param [properties] Properties to set
                 */
                constructor(properties?: google.protobuf.FieldOptions.IEditionDefault);

                /** EditionDefault edition. */
                public edition: (google.protobuf.Edition|keyof typeof google.protobuf.Edition);

                /** EditionDefault value. */
                public value: string;

                /**
                 * Creates a new EditionDefault instance using the specified properties.
                 * @param [properties] Properties to set
                 * @returns EditionDefault instance
                 */
                public static create(properties?: google.protobuf.FieldOptions.IEditionDefault): google.protobuf.FieldOptions.EditionDefault;

                /**
                 * Encodes the specified EditionDefault message. Does not implicitly {@link google.protobuf.FieldOptions.EditionDefault.verify|verify} messages.
                 * @param message EditionDefault message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encode(message: google.protobuf.FieldOptions.IEditionDefault, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Encodes the specified EditionDefault message, length delimited. Does not implicitly {@link google.protobuf.FieldOptions.EditionDefault.verify|verify} messages.
                 * @param message EditionDefault message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encodeDelimited(message: google.protobuf.FieldOptions.IEditionDefault, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Decodes an EditionDefault message from the specified reader or buffer.
                 * @param reader Reader or buffer to decode from
                 * @param [length] Message length if known beforehand
                 * @returns EditionDefault
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.FieldOptions.EditionDefault;

                /**
                 * Decodes an EditionDefault message from the specified reader or buffer, length delimited.
                 * @param reader Reader or buffer to decode from
                 * @returns EditionDefault
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.FieldOptions.EditionDefault;

                /**
                 * Verifies an EditionDefault message.
                 * @param message Plain object to verify
                 * @returns `null` if valid, otherwise the reason why it is not
                 */
                public static verify(message: { [k: string]: any }): (string|null);

                /**
                 * Creates an EditionDefault message from a plain object. Also converts values to their respective internal types.
                 * @param object Plain object
                 * @returns EditionDefault
                 */
                public static fromObject(object: { [k: string]: any }): google.protobuf.FieldOptions.EditionDefault;

                /**
                 * Creates a plain object from an EditionDefault message. Also converts values to other types if specified.
                 * @param message EditionDefault
                 * @param [options] Conversion options
                 * @returns Plain object
                 */
                public static toObject(message: google.protobuf.FieldOptions.EditionDefault, options?: $protobuf.IConversionOptions): { [k: string]: any };

                /**
                 * Converts this EditionDefault to JSON.
                 * @returns JSON object
                 */
                public toJSON(): { [k: string]: any };

                /**
                 * Gets the default type url for EditionDefault
                 * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                 * @returns The default type url
                 */
                public static getTypeUrl(typeUrlPrefix?: string): string;
            }

            /** Properties of a FeatureSupport. */
            interface IFeatureSupport {

                /** FeatureSupport editionIntroduced */
                editionIntroduced?: (google.protobuf.Edition|keyof typeof google.protobuf.Edition|null);

                /** FeatureSupport editionDeprecated */
                editionDeprecated?: (google.protobuf.Edition|keyof typeof google.protobuf.Edition|null);

                /** FeatureSupport deprecationWarning */
                deprecationWarning?: (string|null);

                /** FeatureSupport editionRemoved */
                editionRemoved?: (google.protobuf.Edition|keyof typeof google.protobuf.Edition|null);

                /** FeatureSupport removalError */
                removalError?: (string|null);
            }

            /** Represents a FeatureSupport. */
            class FeatureSupport implements IFeatureSupport {

                /**
                 * Constructs a new FeatureSupport.
                 * @param [properties] Properties to set
                 */
                constructor(properties?: google.protobuf.FieldOptions.IFeatureSupport);

                /** FeatureSupport editionIntroduced. */
                public editionIntroduced: (google.protobuf.Edition|keyof typeof google.protobuf.Edition);

                /** FeatureSupport editionDeprecated. */
                public editionDeprecated: (google.protobuf.Edition|keyof typeof google.protobuf.Edition);

                /** FeatureSupport deprecationWarning. */
                public deprecationWarning: string;

                /** FeatureSupport editionRemoved. */
                public editionRemoved: (google.protobuf.Edition|keyof typeof google.protobuf.Edition);

                /** FeatureSupport removalError. */
                public removalError: string;

                /**
                 * Creates a new FeatureSupport instance using the specified properties.
                 * @param [properties] Properties to set
                 * @returns FeatureSupport instance
                 */
                public static create(properties?: google.protobuf.FieldOptions.IFeatureSupport): google.protobuf.FieldOptions.FeatureSupport;

                /**
                 * Encodes the specified FeatureSupport message. Does not implicitly {@link google.protobuf.FieldOptions.FeatureSupport.verify|verify} messages.
                 * @param message FeatureSupport message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encode(message: google.protobuf.FieldOptions.IFeatureSupport, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Encodes the specified FeatureSupport message, length delimited. Does not implicitly {@link google.protobuf.FieldOptions.FeatureSupport.verify|verify} messages.
                 * @param message FeatureSupport message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encodeDelimited(message: google.protobuf.FieldOptions.IFeatureSupport, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Decodes a FeatureSupport message from the specified reader or buffer.
                 * @param reader Reader or buffer to decode from
                 * @param [length] Message length if known beforehand
                 * @returns FeatureSupport
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.FieldOptions.FeatureSupport;

                /**
                 * Decodes a FeatureSupport message from the specified reader or buffer, length delimited.
                 * @param reader Reader or buffer to decode from
                 * @returns FeatureSupport
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.FieldOptions.FeatureSupport;

                /**
                 * Verifies a FeatureSupport message.
                 * @param message Plain object to verify
                 * @returns `null` if valid, otherwise the reason why it is not
                 */
                public static verify(message: { [k: string]: any }): (string|null);

                /**
                 * Creates a FeatureSupport message from a plain object. Also converts values to their respective internal types.
                 * @param object Plain object
                 * @returns FeatureSupport
                 */
                public static fromObject(object: { [k: string]: any }): google.protobuf.FieldOptions.FeatureSupport;

                /**
                 * Creates a plain object from a FeatureSupport message. Also converts values to other types if specified.
                 * @param message FeatureSupport
                 * @param [options] Conversion options
                 * @returns Plain object
                 */
                public static toObject(message: google.protobuf.FieldOptions.FeatureSupport, options?: $protobuf.IConversionOptions): { [k: string]: any };

                /**
                 * Converts this FeatureSupport to JSON.
                 * @returns JSON object
                 */
                public toJSON(): { [k: string]: any };

                /**
                 * Gets the default type url for FeatureSupport
                 * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                 * @returns The default type url
                 */
                public static getTypeUrl(typeUrlPrefix?: string): string;
            }
        }

        /** Properties of an OneofOptions. */
        interface IOneofOptions {

            /** OneofOptions features */
            features?: (google.protobuf.IFeatureSet|null);

            /** OneofOptions uninterpretedOption */
            uninterpretedOption?: (google.protobuf.IUninterpretedOption[]|null);
        }

        /** Represents an OneofOptions. */
        class OneofOptions implements IOneofOptions {

            /**
             * Constructs a new OneofOptions.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IOneofOptions);

            /** OneofOptions features. */
            public features?: (google.protobuf.IFeatureSet|null);

            /** OneofOptions uninterpretedOption. */
            public uninterpretedOption: google.protobuf.IUninterpretedOption[];

            /**
             * Creates a new OneofOptions instance using the specified properties.
             * @param [properties] Properties to set
             * @returns OneofOptions instance
             */
            public static create(properties?: google.protobuf.IOneofOptions): google.protobuf.OneofOptions;

            /**
             * Encodes the specified OneofOptions message. Does not implicitly {@link google.protobuf.OneofOptions.verify|verify} messages.
             * @param message OneofOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IOneofOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified OneofOptions message, length delimited. Does not implicitly {@link google.protobuf.OneofOptions.verify|verify} messages.
             * @param message OneofOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IOneofOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes an OneofOptions message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns OneofOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.OneofOptions;

            /**
             * Decodes an OneofOptions message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns OneofOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.OneofOptions;

            /**
             * Verifies an OneofOptions message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates an OneofOptions message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns OneofOptions
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.OneofOptions;

            /**
             * Creates a plain object from an OneofOptions message. Also converts values to other types if specified.
             * @param message OneofOptions
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.OneofOptions, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this OneofOptions to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for OneofOptions
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of an EnumOptions. */
        interface IEnumOptions {

            /** EnumOptions allowAlias */
            allowAlias?: (boolean|null);

            /** EnumOptions deprecated */
            deprecated?: (boolean|null);

            /** EnumOptions deprecatedLegacyJsonFieldConflicts */
            deprecatedLegacyJsonFieldConflicts?: (boolean|null);

            /** EnumOptions features */
            features?: (google.protobuf.IFeatureSet|null);

            /** EnumOptions uninterpretedOption */
            uninterpretedOption?: (google.protobuf.IUninterpretedOption[]|null);
        }

        /** Represents an EnumOptions. */
        class EnumOptions implements IEnumOptions {

            /**
             * Constructs a new EnumOptions.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IEnumOptions);

            /** EnumOptions allowAlias. */
            public allowAlias: boolean;

            /** EnumOptions deprecated. */
            public deprecated: boolean;

            /** EnumOptions deprecatedLegacyJsonFieldConflicts. */
            public deprecatedLegacyJsonFieldConflicts: boolean;

            /** EnumOptions features. */
            public features?: (google.protobuf.IFeatureSet|null);

            /** EnumOptions uninterpretedOption. */
            public uninterpretedOption: google.protobuf.IUninterpretedOption[];

            /**
             * Creates a new EnumOptions instance using the specified properties.
             * @param [properties] Properties to set
             * @returns EnumOptions instance
             */
            public static create(properties?: google.protobuf.IEnumOptions): google.protobuf.EnumOptions;

            /**
             * Encodes the specified EnumOptions message. Does not implicitly {@link google.protobuf.EnumOptions.verify|verify} messages.
             * @param message EnumOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IEnumOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified EnumOptions message, length delimited. Does not implicitly {@link google.protobuf.EnumOptions.verify|verify} messages.
             * @param message EnumOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IEnumOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes an EnumOptions message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns EnumOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.EnumOptions;

            /**
             * Decodes an EnumOptions message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns EnumOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.EnumOptions;

            /**
             * Verifies an EnumOptions message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates an EnumOptions message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns EnumOptions
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.EnumOptions;

            /**
             * Creates a plain object from an EnumOptions message. Also converts values to other types if specified.
             * @param message EnumOptions
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.EnumOptions, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this EnumOptions to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for EnumOptions
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of an EnumValueOptions. */
        interface IEnumValueOptions {

            /** EnumValueOptions deprecated */
            deprecated?: (boolean|null);

            /** EnumValueOptions features */
            features?: (google.protobuf.IFeatureSet|null);

            /** EnumValueOptions debugRedact */
            debugRedact?: (boolean|null);

            /** EnumValueOptions featureSupport */
            featureSupport?: (google.protobuf.FieldOptions.IFeatureSupport|null);

            /** EnumValueOptions uninterpretedOption */
            uninterpretedOption?: (google.protobuf.IUninterpretedOption[]|null);
        }

        /** Represents an EnumValueOptions. */
        class EnumValueOptions implements IEnumValueOptions {

            /**
             * Constructs a new EnumValueOptions.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IEnumValueOptions);

            /** EnumValueOptions deprecated. */
            public deprecated: boolean;

            /** EnumValueOptions features. */
            public features?: (google.protobuf.IFeatureSet|null);

            /** EnumValueOptions debugRedact. */
            public debugRedact: boolean;

            /** EnumValueOptions featureSupport. */
            public featureSupport?: (google.protobuf.FieldOptions.IFeatureSupport|null);

            /** EnumValueOptions uninterpretedOption. */
            public uninterpretedOption: google.protobuf.IUninterpretedOption[];

            /**
             * Creates a new EnumValueOptions instance using the specified properties.
             * @param [properties] Properties to set
             * @returns EnumValueOptions instance
             */
            public static create(properties?: google.protobuf.IEnumValueOptions): google.protobuf.EnumValueOptions;

            /**
             * Encodes the specified EnumValueOptions message. Does not implicitly {@link google.protobuf.EnumValueOptions.verify|verify} messages.
             * @param message EnumValueOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IEnumValueOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified EnumValueOptions message, length delimited. Does not implicitly {@link google.protobuf.EnumValueOptions.verify|verify} messages.
             * @param message EnumValueOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IEnumValueOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes an EnumValueOptions message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns EnumValueOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.EnumValueOptions;

            /**
             * Decodes an EnumValueOptions message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns EnumValueOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.EnumValueOptions;

            /**
             * Verifies an EnumValueOptions message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates an EnumValueOptions message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns EnumValueOptions
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.EnumValueOptions;

            /**
             * Creates a plain object from an EnumValueOptions message. Also converts values to other types if specified.
             * @param message EnumValueOptions
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.EnumValueOptions, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this EnumValueOptions to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for EnumValueOptions
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a ServiceOptions. */
        interface IServiceOptions {

            /** ServiceOptions features */
            features?: (google.protobuf.IFeatureSet|null);

            /** ServiceOptions deprecated */
            deprecated?: (boolean|null);

            /** ServiceOptions uninterpretedOption */
            uninterpretedOption?: (google.protobuf.IUninterpretedOption[]|null);

            /** ServiceOptions .google.api.defaultHost */
            ".google.api.defaultHost"?: (string|null);

            /** ServiceOptions .google.api.oauthScopes */
            ".google.api.oauthScopes"?: (string|null);

            /** ServiceOptions .google.api.apiVersion */
            ".google.api.apiVersion"?: (string|null);
        }

        /** Represents a ServiceOptions. */
        class ServiceOptions implements IServiceOptions {

            /**
             * Constructs a new ServiceOptions.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IServiceOptions);

            /** ServiceOptions features. */
            public features?: (google.protobuf.IFeatureSet|null);

            /** ServiceOptions deprecated. */
            public deprecated: boolean;

            /** ServiceOptions uninterpretedOption. */
            public uninterpretedOption: google.protobuf.IUninterpretedOption[];

            /**
             * Creates a new ServiceOptions instance using the specified properties.
             * @param [properties] Properties to set
             * @returns ServiceOptions instance
             */
            public static create(properties?: google.protobuf.IServiceOptions): google.protobuf.ServiceOptions;

            /**
             * Encodes the specified ServiceOptions message. Does not implicitly {@link google.protobuf.ServiceOptions.verify|verify} messages.
             * @param message ServiceOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IServiceOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified ServiceOptions message, length delimited. Does not implicitly {@link google.protobuf.ServiceOptions.verify|verify} messages.
             * @param message ServiceOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IServiceOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a ServiceOptions message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns ServiceOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.ServiceOptions;

            /**
             * Decodes a ServiceOptions message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns ServiceOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.ServiceOptions;

            /**
             * Verifies a ServiceOptions message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a ServiceOptions message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns ServiceOptions
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.ServiceOptions;

            /**
             * Creates a plain object from a ServiceOptions message. Also converts values to other types if specified.
             * @param message ServiceOptions
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.ServiceOptions, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this ServiceOptions to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for ServiceOptions
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a MethodOptions. */
        interface IMethodOptions {

            /** MethodOptions deprecated */
            deprecated?: (boolean|null);

            /** MethodOptions idempotencyLevel */
            idempotencyLevel?: (google.protobuf.MethodOptions.IdempotencyLevel|keyof typeof google.protobuf.MethodOptions.IdempotencyLevel|null);

            /** MethodOptions features */
            features?: (google.protobuf.IFeatureSet|null);

            /** MethodOptions uninterpretedOption */
            uninterpretedOption?: (google.protobuf.IUninterpretedOption[]|null);

            /** MethodOptions .google.api.http */
            ".google.api.http"?: (google.api.IHttpRule|null);

            /** MethodOptions .google.api.methodSignature */
            ".google.api.methodSignature"?: (string[]|null);
        }

        /** Represents a MethodOptions. */
        class MethodOptions implements IMethodOptions {

            /**
             * Constructs a new MethodOptions.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IMethodOptions);

            /** MethodOptions deprecated. */
            public deprecated: boolean;

            /** MethodOptions idempotencyLevel. */
            public idempotencyLevel: (google.protobuf.MethodOptions.IdempotencyLevel|keyof typeof google.protobuf.MethodOptions.IdempotencyLevel);

            /** MethodOptions features. */
            public features?: (google.protobuf.IFeatureSet|null);

            /** MethodOptions uninterpretedOption. */
            public uninterpretedOption: google.protobuf.IUninterpretedOption[];

            /**
             * Creates a new MethodOptions instance using the specified properties.
             * @param [properties] Properties to set
             * @returns MethodOptions instance
             */
            public static create(properties?: google.protobuf.IMethodOptions): google.protobuf.MethodOptions;

            /**
             * Encodes the specified MethodOptions message. Does not implicitly {@link google.protobuf.MethodOptions.verify|verify} messages.
             * @param message MethodOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IMethodOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified MethodOptions message, length delimited. Does not implicitly {@link google.protobuf.MethodOptions.verify|verify} messages.
             * @param message MethodOptions message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IMethodOptions, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a MethodOptions message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns MethodOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.MethodOptions;

            /**
             * Decodes a MethodOptions message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns MethodOptions
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.MethodOptions;

            /**
             * Verifies a MethodOptions message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a MethodOptions message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns MethodOptions
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.MethodOptions;

            /**
             * Creates a plain object from a MethodOptions message. Also converts values to other types if specified.
             * @param message MethodOptions
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.MethodOptions, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this MethodOptions to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for MethodOptions
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        namespace MethodOptions {

            /** IdempotencyLevel enum. */
            enum IdempotencyLevel {
                IDEMPOTENCY_UNKNOWN = 0,
                NO_SIDE_EFFECTS = 1,
                IDEMPOTENT = 2
            }
        }

        /** Properties of an UninterpretedOption. */
        interface IUninterpretedOption {

            /** UninterpretedOption name */
            name?: (google.protobuf.UninterpretedOption.INamePart[]|null);

            /** UninterpretedOption identifierValue */
            identifierValue?: (string|null);

            /** UninterpretedOption positiveIntValue */
            positiveIntValue?: (number|Long|string|null);

            /** UninterpretedOption negativeIntValue */
            negativeIntValue?: (number|Long|string|null);

            /** UninterpretedOption doubleValue */
            doubleValue?: (number|null);

            /** UninterpretedOption stringValue */
            stringValue?: (Uint8Array|Buffer|string|null);

            /** UninterpretedOption aggregateValue */
            aggregateValue?: (string|null);
        }

        /** Represents an UninterpretedOption. */
        class UninterpretedOption implements IUninterpretedOption {

            /**
             * Constructs a new UninterpretedOption.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IUninterpretedOption);

            /** UninterpretedOption name. */
            public name: google.protobuf.UninterpretedOption.INamePart[];

            /** UninterpretedOption identifierValue. */
            public identifierValue: string;

            /** UninterpretedOption positiveIntValue. */
            public positiveIntValue: (number|Long|string);

            /** UninterpretedOption negativeIntValue. */
            public negativeIntValue: (number|Long|string);

            /** UninterpretedOption doubleValue. */
            public doubleValue: number;

            /** UninterpretedOption stringValue. */
            public stringValue: (Uint8Array|Buffer|string);

            /** UninterpretedOption aggregateValue. */
            public aggregateValue: string;

            /**
             * Creates a new UninterpretedOption instance using the specified properties.
             * @param [properties] Properties to set
             * @returns UninterpretedOption instance
             */
            public static create(properties?: google.protobuf.IUninterpretedOption): google.protobuf.UninterpretedOption;

            /**
             * Encodes the specified UninterpretedOption message. Does not implicitly {@link google.protobuf.UninterpretedOption.verify|verify} messages.
             * @param message UninterpretedOption message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IUninterpretedOption, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified UninterpretedOption message, length delimited. Does not implicitly {@link google.protobuf.UninterpretedOption.verify|verify} messages.
             * @param message UninterpretedOption message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IUninterpretedOption, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes an UninterpretedOption message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns UninterpretedOption
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.UninterpretedOption;

            /**
             * Decodes an UninterpretedOption message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns UninterpretedOption
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.UninterpretedOption;

            /**
             * Verifies an UninterpretedOption message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates an UninterpretedOption message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns UninterpretedOption
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.UninterpretedOption;

            /**
             * Creates a plain object from an UninterpretedOption message. Also converts values to other types if specified.
             * @param message UninterpretedOption
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.UninterpretedOption, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this UninterpretedOption to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for UninterpretedOption
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        namespace UninterpretedOption {

            /** Properties of a NamePart. */
            interface INamePart {

                /** NamePart namePart */
                namePart: string;

                /** NamePart isExtension */
                isExtension: boolean;
            }

            /** Represents a NamePart. */
            class NamePart implements INamePart {

                /**
                 * Constructs a new NamePart.
                 * @param [properties] Properties to set
                 */
                constructor(properties?: google.protobuf.UninterpretedOption.INamePart);

                /** NamePart namePart. */
                public namePart: string;

                /** NamePart isExtension. */
                public isExtension: boolean;

                /**
                 * Creates a new NamePart instance using the specified properties.
                 * @param [properties] Properties to set
                 * @returns NamePart instance
                 */
                public static create(properties?: google.protobuf.UninterpretedOption.INamePart): google.protobuf.UninterpretedOption.NamePart;

                /**
                 * Encodes the specified NamePart message. Does not implicitly {@link google.protobuf.UninterpretedOption.NamePart.verify|verify} messages.
                 * @param message NamePart message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encode(message: google.protobuf.UninterpretedOption.INamePart, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Encodes the specified NamePart message, length delimited. Does not implicitly {@link google.protobuf.UninterpretedOption.NamePart.verify|verify} messages.
                 * @param message NamePart message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encodeDelimited(message: google.protobuf.UninterpretedOption.INamePart, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Decodes a NamePart message from the specified reader or buffer.
                 * @param reader Reader or buffer to decode from
                 * @param [length] Message length if known beforehand
                 * @returns NamePart
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.UninterpretedOption.NamePart;

                /**
                 * Decodes a NamePart message from the specified reader or buffer, length delimited.
                 * @param reader Reader or buffer to decode from
                 * @returns NamePart
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.UninterpretedOption.NamePart;

                /**
                 * Verifies a NamePart message.
                 * @param message Plain object to verify
                 * @returns `null` if valid, otherwise the reason why it is not
                 */
                public static verify(message: { [k: string]: any }): (string|null);

                /**
                 * Creates a NamePart message from a plain object. Also converts values to their respective internal types.
                 * @param object Plain object
                 * @returns NamePart
                 */
                public static fromObject(object: { [k: string]: any }): google.protobuf.UninterpretedOption.NamePart;

                /**
                 * Creates a plain object from a NamePart message. Also converts values to other types if specified.
                 * @param message NamePart
                 * @param [options] Conversion options
                 * @returns Plain object
                 */
                public static toObject(message: google.protobuf.UninterpretedOption.NamePart, options?: $protobuf.IConversionOptions): { [k: string]: any };

                /**
                 * Converts this NamePart to JSON.
                 * @returns JSON object
                 */
                public toJSON(): { [k: string]: any };

                /**
                 * Gets the default type url for NamePart
                 * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                 * @returns The default type url
                 */
                public static getTypeUrl(typeUrlPrefix?: string): string;
            }
        }

        /** Properties of a FeatureSet. */
        interface IFeatureSet {

            /** FeatureSet fieldPresence */
            fieldPresence?: (google.protobuf.FeatureSet.FieldPresence|keyof typeof google.protobuf.FeatureSet.FieldPresence|null);

            /** FeatureSet enumType */
            enumType?: (google.protobuf.FeatureSet.EnumType|keyof typeof google.protobuf.FeatureSet.EnumType|null);

            /** FeatureSet repeatedFieldEncoding */
            repeatedFieldEncoding?: (google.protobuf.FeatureSet.RepeatedFieldEncoding|keyof typeof google.protobuf.FeatureSet.RepeatedFieldEncoding|null);

            /** FeatureSet utf8Validation */
            utf8Validation?: (google.protobuf.FeatureSet.Utf8Validation|keyof typeof google.protobuf.FeatureSet.Utf8Validation|null);

            /** FeatureSet messageEncoding */
            messageEncoding?: (google.protobuf.FeatureSet.MessageEncoding|keyof typeof google.protobuf.FeatureSet.MessageEncoding|null);

            /** FeatureSet jsonFormat */
            jsonFormat?: (google.protobuf.FeatureSet.JsonFormat|keyof typeof google.protobuf.FeatureSet.JsonFormat|null);

            /** FeatureSet enforceNamingStyle */
            enforceNamingStyle?: (google.protobuf.FeatureSet.EnforceNamingStyle|keyof typeof google.protobuf.FeatureSet.EnforceNamingStyle|null);

            /** FeatureSet defaultSymbolVisibility */
            defaultSymbolVisibility?: (google.protobuf.FeatureSet.VisibilityFeature.DefaultSymbolVisibility|keyof typeof google.protobuf.FeatureSet.VisibilityFeature.DefaultSymbolVisibility|null);

            /** FeatureSet enforceProtoLimits */
            enforceProtoLimits?: (google.protobuf.FeatureSet.ProtoLimitsFeature.EnforceProtoLimits|keyof typeof google.protobuf.FeatureSet.ProtoLimitsFeature.EnforceProtoLimits|null);
        }

        /** Represents a FeatureSet. */
        class FeatureSet implements IFeatureSet {

            /**
             * Constructs a new FeatureSet.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IFeatureSet);

            /** FeatureSet fieldPresence. */
            public fieldPresence: (google.protobuf.FeatureSet.FieldPresence|keyof typeof google.protobuf.FeatureSet.FieldPresence);

            /** FeatureSet enumType. */
            public enumType: (google.protobuf.FeatureSet.EnumType|keyof typeof google.protobuf.FeatureSet.EnumType);

            /** FeatureSet repeatedFieldEncoding. */
            public repeatedFieldEncoding: (google.protobuf.FeatureSet.RepeatedFieldEncoding|keyof typeof google.protobuf.FeatureSet.RepeatedFieldEncoding);

            /** FeatureSet utf8Validation. */
            public utf8Validation: (google.protobuf.FeatureSet.Utf8Validation|keyof typeof google.protobuf.FeatureSet.Utf8Validation);

            /** FeatureSet messageEncoding. */
            public messageEncoding: (google.protobuf.FeatureSet.MessageEncoding|keyof typeof google.protobuf.FeatureSet.MessageEncoding);

            /** FeatureSet jsonFormat. */
            public jsonFormat: (google.protobuf.FeatureSet.JsonFormat|keyof typeof google.protobuf.FeatureSet.JsonFormat);

            /** FeatureSet enforceNamingStyle. */
            public enforceNamingStyle: (google.protobuf.FeatureSet.EnforceNamingStyle|keyof typeof google.protobuf.FeatureSet.EnforceNamingStyle);

            /** FeatureSet defaultSymbolVisibility. */
            public defaultSymbolVisibility: (google.protobuf.FeatureSet.VisibilityFeature.DefaultSymbolVisibility|keyof typeof google.protobuf.FeatureSet.VisibilityFeature.DefaultSymbolVisibility);

            /** FeatureSet enforceProtoLimits. */
            public enforceProtoLimits: (google.protobuf.FeatureSet.ProtoLimitsFeature.EnforceProtoLimits|keyof typeof google.protobuf.FeatureSet.ProtoLimitsFeature.EnforceProtoLimits);

            /**
             * Creates a new FeatureSet instance using the specified properties.
             * @param [properties] Properties to set
             * @returns FeatureSet instance
             */
            public static create(properties?: google.protobuf.IFeatureSet): google.protobuf.FeatureSet;

            /**
             * Encodes the specified FeatureSet message. Does not implicitly {@link google.protobuf.FeatureSet.verify|verify} messages.
             * @param message FeatureSet message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IFeatureSet, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified FeatureSet message, length delimited. Does not implicitly {@link google.protobuf.FeatureSet.verify|verify} messages.
             * @param message FeatureSet message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IFeatureSet, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a FeatureSet message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns FeatureSet
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.FeatureSet;

            /**
             * Decodes a FeatureSet message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns FeatureSet
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.FeatureSet;

            /**
             * Verifies a FeatureSet message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a FeatureSet message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns FeatureSet
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.FeatureSet;

            /**
             * Creates a plain object from a FeatureSet message. Also converts values to other types if specified.
             * @param message FeatureSet
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.FeatureSet, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this FeatureSet to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for FeatureSet
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        namespace FeatureSet {

            /** FieldPresence enum. */
            enum FieldPresence {
                FIELD_PRESENCE_UNKNOWN = 0,
                EXPLICIT = 1,
                IMPLICIT = 2,
                LEGACY_REQUIRED = 3
            }

            /** EnumType enum. */
            enum EnumType {
                ENUM_TYPE_UNKNOWN = 0,
                OPEN = 1,
                CLOSED = 2
            }

            /** RepeatedFieldEncoding enum. */
            enum RepeatedFieldEncoding {
                REPEATED_FIELD_ENCODING_UNKNOWN = 0,
                PACKED = 1,
                EXPANDED = 2
            }

            /** Utf8Validation enum. */
            enum Utf8Validation {
                UTF8_VALIDATION_UNKNOWN = 0,
                VERIFY = 2,
                NONE = 3
            }

            /** MessageEncoding enum. */
            enum MessageEncoding {
                MESSAGE_ENCODING_UNKNOWN = 0,
                LENGTH_PREFIXED = 1,
                DELIMITED = 2
            }

            /** JsonFormat enum. */
            enum JsonFormat {
                JSON_FORMAT_UNKNOWN = 0,
                ALLOW = 1,
                LEGACY_BEST_EFFORT = 2
            }

            /** EnforceNamingStyle enum. */
            enum EnforceNamingStyle {
                ENFORCE_NAMING_STYLE_UNKNOWN = 0,
                STYLE2024 = 1,
                STYLE_LEGACY = 2,
                STYLE2026 = 3
            }

            /** Properties of a VisibilityFeature. */
            interface IVisibilityFeature {
            }

            /** Represents a VisibilityFeature. */
            class VisibilityFeature implements IVisibilityFeature {

                /**
                 * Constructs a new VisibilityFeature.
                 * @param [properties] Properties to set
                 */
                constructor(properties?: google.protobuf.FeatureSet.IVisibilityFeature);

                /**
                 * Creates a new VisibilityFeature instance using the specified properties.
                 * @param [properties] Properties to set
                 * @returns VisibilityFeature instance
                 */
                public static create(properties?: google.protobuf.FeatureSet.IVisibilityFeature): google.protobuf.FeatureSet.VisibilityFeature;

                /**
                 * Encodes the specified VisibilityFeature message. Does not implicitly {@link google.protobuf.FeatureSet.VisibilityFeature.verify|verify} messages.
                 * @param message VisibilityFeature message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encode(message: google.protobuf.FeatureSet.IVisibilityFeature, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Encodes the specified VisibilityFeature message, length delimited. Does not implicitly {@link google.protobuf.FeatureSet.VisibilityFeature.verify|verify} messages.
                 * @param message VisibilityFeature message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encodeDelimited(message: google.protobuf.FeatureSet.IVisibilityFeature, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Decodes a VisibilityFeature message from the specified reader or buffer.
                 * @param reader Reader or buffer to decode from
                 * @param [length] Message length if known beforehand
                 * @returns VisibilityFeature
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.FeatureSet.VisibilityFeature;

                /**
                 * Decodes a VisibilityFeature message from the specified reader or buffer, length delimited.
                 * @param reader Reader or buffer to decode from
                 * @returns VisibilityFeature
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.FeatureSet.VisibilityFeature;

                /**
                 * Verifies a VisibilityFeature message.
                 * @param message Plain object to verify
                 * @returns `null` if valid, otherwise the reason why it is not
                 */
                public static verify(message: { [k: string]: any }): (string|null);

                /**
                 * Creates a VisibilityFeature message from a plain object. Also converts values to their respective internal types.
                 * @param object Plain object
                 * @returns VisibilityFeature
                 */
                public static fromObject(object: { [k: string]: any }): google.protobuf.FeatureSet.VisibilityFeature;

                /**
                 * Creates a plain object from a VisibilityFeature message. Also converts values to other types if specified.
                 * @param message VisibilityFeature
                 * @param [options] Conversion options
                 * @returns Plain object
                 */
                public static toObject(message: google.protobuf.FeatureSet.VisibilityFeature, options?: $protobuf.IConversionOptions): { [k: string]: any };

                /**
                 * Converts this VisibilityFeature to JSON.
                 * @returns JSON object
                 */
                public toJSON(): { [k: string]: any };

                /**
                 * Gets the default type url for VisibilityFeature
                 * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                 * @returns The default type url
                 */
                public static getTypeUrl(typeUrlPrefix?: string): string;
            }

            namespace VisibilityFeature {

                /** DefaultSymbolVisibility enum. */
                enum DefaultSymbolVisibility {
                    DEFAULT_SYMBOL_VISIBILITY_UNKNOWN = 0,
                    EXPORT_ALL = 1,
                    EXPORT_TOP_LEVEL = 2,
                    LOCAL_ALL = 3,
                    STRICT = 4
                }
            }

            /** Properties of a ProtoLimitsFeature. */
            interface IProtoLimitsFeature {
            }

            /** Represents a ProtoLimitsFeature. */
            class ProtoLimitsFeature implements IProtoLimitsFeature {

                /**
                 * Constructs a new ProtoLimitsFeature.
                 * @param [properties] Properties to set
                 */
                constructor(properties?: google.protobuf.FeatureSet.IProtoLimitsFeature);

                /**
                 * Creates a new ProtoLimitsFeature instance using the specified properties.
                 * @param [properties] Properties to set
                 * @returns ProtoLimitsFeature instance
                 */
                public static create(properties?: google.protobuf.FeatureSet.IProtoLimitsFeature): google.protobuf.FeatureSet.ProtoLimitsFeature;

                /**
                 * Encodes the specified ProtoLimitsFeature message. Does not implicitly {@link google.protobuf.FeatureSet.ProtoLimitsFeature.verify|verify} messages.
                 * @param message ProtoLimitsFeature message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encode(message: google.protobuf.FeatureSet.IProtoLimitsFeature, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Encodes the specified ProtoLimitsFeature message, length delimited. Does not implicitly {@link google.protobuf.FeatureSet.ProtoLimitsFeature.verify|verify} messages.
                 * @param message ProtoLimitsFeature message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encodeDelimited(message: google.protobuf.FeatureSet.IProtoLimitsFeature, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Decodes a ProtoLimitsFeature message from the specified reader or buffer.
                 * @param reader Reader or buffer to decode from
                 * @param [length] Message length if known beforehand
                 * @returns ProtoLimitsFeature
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.FeatureSet.ProtoLimitsFeature;

                /**
                 * Decodes a ProtoLimitsFeature message from the specified reader or buffer, length delimited.
                 * @param reader Reader or buffer to decode from
                 * @returns ProtoLimitsFeature
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.FeatureSet.ProtoLimitsFeature;

                /**
                 * Verifies a ProtoLimitsFeature message.
                 * @param message Plain object to verify
                 * @returns `null` if valid, otherwise the reason why it is not
                 */
                public static verify(message: { [k: string]: any }): (string|null);

                /**
                 * Creates a ProtoLimitsFeature message from a plain object. Also converts values to their respective internal types.
                 * @param object Plain object
                 * @returns ProtoLimitsFeature
                 */
                public static fromObject(object: { [k: string]: any }): google.protobuf.FeatureSet.ProtoLimitsFeature;

                /**
                 * Creates a plain object from a ProtoLimitsFeature message. Also converts values to other types if specified.
                 * @param message ProtoLimitsFeature
                 * @param [options] Conversion options
                 * @returns Plain object
                 */
                public static toObject(message: google.protobuf.FeatureSet.ProtoLimitsFeature, options?: $protobuf.IConversionOptions): { [k: string]: any };

                /**
                 * Converts this ProtoLimitsFeature to JSON.
                 * @returns JSON object
                 */
                public toJSON(): { [k: string]: any };

                /**
                 * Gets the default type url for ProtoLimitsFeature
                 * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                 * @returns The default type url
                 */
                public static getTypeUrl(typeUrlPrefix?: string): string;
            }

            namespace ProtoLimitsFeature {

                /** EnforceProtoLimits enum. */
                enum EnforceProtoLimits {
                    PROTO_LIMITS_UNKNOWN = 0,
                    LEGACY_NO_EXPLICIT_LIMITS = 1,
                    PROTO_LIMITS2026 = 2
                }
            }
        }

        /** Properties of a FeatureSetDefaults. */
        interface IFeatureSetDefaults {

            /** FeatureSetDefaults defaults */
            defaults?: (google.protobuf.FeatureSetDefaults.IFeatureSetEditionDefault[]|null);

            /** FeatureSetDefaults minimumEdition */
            minimumEdition?: (google.protobuf.Edition|keyof typeof google.protobuf.Edition|null);

            /** FeatureSetDefaults maximumEdition */
            maximumEdition?: (google.protobuf.Edition|keyof typeof google.protobuf.Edition|null);
        }

        /** Represents a FeatureSetDefaults. */
        class FeatureSetDefaults implements IFeatureSetDefaults {

            /**
             * Constructs a new FeatureSetDefaults.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IFeatureSetDefaults);

            /** FeatureSetDefaults defaults. */
            public defaults: google.protobuf.FeatureSetDefaults.IFeatureSetEditionDefault[];

            /** FeatureSetDefaults minimumEdition. */
            public minimumEdition: (google.protobuf.Edition|keyof typeof google.protobuf.Edition);

            /** FeatureSetDefaults maximumEdition. */
            public maximumEdition: (google.protobuf.Edition|keyof typeof google.protobuf.Edition);

            /**
             * Creates a new FeatureSetDefaults instance using the specified properties.
             * @param [properties] Properties to set
             * @returns FeatureSetDefaults instance
             */
            public static create(properties?: google.protobuf.IFeatureSetDefaults): google.protobuf.FeatureSetDefaults;

            /**
             * Encodes the specified FeatureSetDefaults message. Does not implicitly {@link google.protobuf.FeatureSetDefaults.verify|verify} messages.
             * @param message FeatureSetDefaults message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IFeatureSetDefaults, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified FeatureSetDefaults message, length delimited. Does not implicitly {@link google.protobuf.FeatureSetDefaults.verify|verify} messages.
             * @param message FeatureSetDefaults message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IFeatureSetDefaults, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a FeatureSetDefaults message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns FeatureSetDefaults
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.FeatureSetDefaults;

            /**
             * Decodes a FeatureSetDefaults message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns FeatureSetDefaults
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.FeatureSetDefaults;

            /**
             * Verifies a FeatureSetDefaults message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a FeatureSetDefaults message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns FeatureSetDefaults
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.FeatureSetDefaults;

            /**
             * Creates a plain object from a FeatureSetDefaults message. Also converts values to other types if specified.
             * @param message FeatureSetDefaults
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.FeatureSetDefaults, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this FeatureSetDefaults to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for FeatureSetDefaults
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        namespace FeatureSetDefaults {

            /** Properties of a FeatureSetEditionDefault. */
            interface IFeatureSetEditionDefault {

                /** FeatureSetEditionDefault edition */
                edition?: (google.protobuf.Edition|keyof typeof google.protobuf.Edition|null);

                /** FeatureSetEditionDefault overridableFeatures */
                overridableFeatures?: (google.protobuf.IFeatureSet|null);

                /** FeatureSetEditionDefault fixedFeatures */
                fixedFeatures?: (google.protobuf.IFeatureSet|null);
            }

            /** Represents a FeatureSetEditionDefault. */
            class FeatureSetEditionDefault implements IFeatureSetEditionDefault {

                /**
                 * Constructs a new FeatureSetEditionDefault.
                 * @param [properties] Properties to set
                 */
                constructor(properties?: google.protobuf.FeatureSetDefaults.IFeatureSetEditionDefault);

                /** FeatureSetEditionDefault edition. */
                public edition: (google.protobuf.Edition|keyof typeof google.protobuf.Edition);

                /** FeatureSetEditionDefault overridableFeatures. */
                public overridableFeatures?: (google.protobuf.IFeatureSet|null);

                /** FeatureSetEditionDefault fixedFeatures. */
                public fixedFeatures?: (google.protobuf.IFeatureSet|null);

                /**
                 * Creates a new FeatureSetEditionDefault instance using the specified properties.
                 * @param [properties] Properties to set
                 * @returns FeatureSetEditionDefault instance
                 */
                public static create(properties?: google.protobuf.FeatureSetDefaults.IFeatureSetEditionDefault): google.protobuf.FeatureSetDefaults.FeatureSetEditionDefault;

                /**
                 * Encodes the specified FeatureSetEditionDefault message. Does not implicitly {@link google.protobuf.FeatureSetDefaults.FeatureSetEditionDefault.verify|verify} messages.
                 * @param message FeatureSetEditionDefault message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encode(message: google.protobuf.FeatureSetDefaults.IFeatureSetEditionDefault, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Encodes the specified FeatureSetEditionDefault message, length delimited. Does not implicitly {@link google.protobuf.FeatureSetDefaults.FeatureSetEditionDefault.verify|verify} messages.
                 * @param message FeatureSetEditionDefault message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encodeDelimited(message: google.protobuf.FeatureSetDefaults.IFeatureSetEditionDefault, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Decodes a FeatureSetEditionDefault message from the specified reader or buffer.
                 * @param reader Reader or buffer to decode from
                 * @param [length] Message length if known beforehand
                 * @returns FeatureSetEditionDefault
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.FeatureSetDefaults.FeatureSetEditionDefault;

                /**
                 * Decodes a FeatureSetEditionDefault message from the specified reader or buffer, length delimited.
                 * @param reader Reader or buffer to decode from
                 * @returns FeatureSetEditionDefault
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.FeatureSetDefaults.FeatureSetEditionDefault;

                /**
                 * Verifies a FeatureSetEditionDefault message.
                 * @param message Plain object to verify
                 * @returns `null` if valid, otherwise the reason why it is not
                 */
                public static verify(message: { [k: string]: any }): (string|null);

                /**
                 * Creates a FeatureSetEditionDefault message from a plain object. Also converts values to their respective internal types.
                 * @param object Plain object
                 * @returns FeatureSetEditionDefault
                 */
                public static fromObject(object: { [k: string]: any }): google.protobuf.FeatureSetDefaults.FeatureSetEditionDefault;

                /**
                 * Creates a plain object from a FeatureSetEditionDefault message. Also converts values to other types if specified.
                 * @param message FeatureSetEditionDefault
                 * @param [options] Conversion options
                 * @returns Plain object
                 */
                public static toObject(message: google.protobuf.FeatureSetDefaults.FeatureSetEditionDefault, options?: $protobuf.IConversionOptions): { [k: string]: any };

                /**
                 * Converts this FeatureSetEditionDefault to JSON.
                 * @returns JSON object
                 */
                public toJSON(): { [k: string]: any };

                /**
                 * Gets the default type url for FeatureSetEditionDefault
                 * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                 * @returns The default type url
                 */
                public static getTypeUrl(typeUrlPrefix?: string): string;
            }
        }

        /** Properties of a SourceCodeInfo. */
        interface ISourceCodeInfo {

            /** SourceCodeInfo location */
            location?: (google.protobuf.SourceCodeInfo.ILocation[]|null);
        }

        /** Represents a SourceCodeInfo. */
        class SourceCodeInfo implements ISourceCodeInfo {

            /**
             * Constructs a new SourceCodeInfo.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.ISourceCodeInfo);

            /** SourceCodeInfo location. */
            public location: google.protobuf.SourceCodeInfo.ILocation[];

            /**
             * Creates a new SourceCodeInfo instance using the specified properties.
             * @param [properties] Properties to set
             * @returns SourceCodeInfo instance
             */
            public static create(properties?: google.protobuf.ISourceCodeInfo): google.protobuf.SourceCodeInfo;

            /**
             * Encodes the specified SourceCodeInfo message. Does not implicitly {@link google.protobuf.SourceCodeInfo.verify|verify} messages.
             * @param message SourceCodeInfo message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.ISourceCodeInfo, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified SourceCodeInfo message, length delimited. Does not implicitly {@link google.protobuf.SourceCodeInfo.verify|verify} messages.
             * @param message SourceCodeInfo message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.ISourceCodeInfo, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a SourceCodeInfo message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns SourceCodeInfo
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.SourceCodeInfo;

            /**
             * Decodes a SourceCodeInfo message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns SourceCodeInfo
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.SourceCodeInfo;

            /**
             * Verifies a SourceCodeInfo message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a SourceCodeInfo message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns SourceCodeInfo
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.SourceCodeInfo;

            /**
             * Creates a plain object from a SourceCodeInfo message. Also converts values to other types if specified.
             * @param message SourceCodeInfo
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.SourceCodeInfo, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this SourceCodeInfo to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for SourceCodeInfo
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        namespace SourceCodeInfo {

            /** Properties of a Location. */
            interface ILocation {

                /** Location path */
                path?: (number[]|null);

                /** Location span */
                span?: (number[]|null);

                /** Location leadingComments */
                leadingComments?: (string|null);

                /** Location trailingComments */
                trailingComments?: (string|null);

                /** Location leadingDetachedComments */
                leadingDetachedComments?: (string[]|null);
            }

            /** Represents a Location. */
            class Location implements ILocation {

                /**
                 * Constructs a new Location.
                 * @param [properties] Properties to set
                 */
                constructor(properties?: google.protobuf.SourceCodeInfo.ILocation);

                /** Location path. */
                public path: number[];

                /** Location span. */
                public span: number[];

                /** Location leadingComments. */
                public leadingComments: string;

                /** Location trailingComments. */
                public trailingComments: string;

                /** Location leadingDetachedComments. */
                public leadingDetachedComments: string[];

                /**
                 * Creates a new Location instance using the specified properties.
                 * @param [properties] Properties to set
                 * @returns Location instance
                 */
                public static create(properties?: google.protobuf.SourceCodeInfo.ILocation): google.protobuf.SourceCodeInfo.Location;

                /**
                 * Encodes the specified Location message. Does not implicitly {@link google.protobuf.SourceCodeInfo.Location.verify|verify} messages.
                 * @param message Location message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encode(message: google.protobuf.SourceCodeInfo.ILocation, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Encodes the specified Location message, length delimited. Does not implicitly {@link google.protobuf.SourceCodeInfo.Location.verify|verify} messages.
                 * @param message Location message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encodeDelimited(message: google.protobuf.SourceCodeInfo.ILocation, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Decodes a Location message from the specified reader or buffer.
                 * @param reader Reader or buffer to decode from
                 * @param [length] Message length if known beforehand
                 * @returns Location
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.SourceCodeInfo.Location;

                /**
                 * Decodes a Location message from the specified reader or buffer, length delimited.
                 * @param reader Reader or buffer to decode from
                 * @returns Location
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.SourceCodeInfo.Location;

                /**
                 * Verifies a Location message.
                 * @param message Plain object to verify
                 * @returns `null` if valid, otherwise the reason why it is not
                 */
                public static verify(message: { [k: string]: any }): (string|null);

                /**
                 * Creates a Location message from a plain object. Also converts values to their respective internal types.
                 * @param object Plain object
                 * @returns Location
                 */
                public static fromObject(object: { [k: string]: any }): google.protobuf.SourceCodeInfo.Location;

                /**
                 * Creates a plain object from a Location message. Also converts values to other types if specified.
                 * @param message Location
                 * @param [options] Conversion options
                 * @returns Plain object
                 */
                public static toObject(message: google.protobuf.SourceCodeInfo.Location, options?: $protobuf.IConversionOptions): { [k: string]: any };

                /**
                 * Converts this Location to JSON.
                 * @returns JSON object
                 */
                public toJSON(): { [k: string]: any };

                /**
                 * Gets the default type url for Location
                 * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                 * @returns The default type url
                 */
                public static getTypeUrl(typeUrlPrefix?: string): string;
            }
        }

        /** Properties of a GeneratedCodeInfo. */
        interface IGeneratedCodeInfo {

            /** GeneratedCodeInfo annotation */
            annotation?: (google.protobuf.GeneratedCodeInfo.IAnnotation[]|null);
        }

        /** Represents a GeneratedCodeInfo. */
        class GeneratedCodeInfo implements IGeneratedCodeInfo {

            /**
             * Constructs a new GeneratedCodeInfo.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IGeneratedCodeInfo);

            /** GeneratedCodeInfo annotation. */
            public annotation: google.protobuf.GeneratedCodeInfo.IAnnotation[];

            /**
             * Creates a new GeneratedCodeInfo instance using the specified properties.
             * @param [properties] Properties to set
             * @returns GeneratedCodeInfo instance
             */
            public static create(properties?: google.protobuf.IGeneratedCodeInfo): google.protobuf.GeneratedCodeInfo;

            /**
             * Encodes the specified GeneratedCodeInfo message. Does not implicitly {@link google.protobuf.GeneratedCodeInfo.verify|verify} messages.
             * @param message GeneratedCodeInfo message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IGeneratedCodeInfo, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified GeneratedCodeInfo message, length delimited. Does not implicitly {@link google.protobuf.GeneratedCodeInfo.verify|verify} messages.
             * @param message GeneratedCodeInfo message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IGeneratedCodeInfo, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a GeneratedCodeInfo message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns GeneratedCodeInfo
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.GeneratedCodeInfo;

            /**
             * Decodes a GeneratedCodeInfo message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns GeneratedCodeInfo
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.GeneratedCodeInfo;

            /**
             * Verifies a GeneratedCodeInfo message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a GeneratedCodeInfo message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns GeneratedCodeInfo
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.GeneratedCodeInfo;

            /**
             * Creates a plain object from a GeneratedCodeInfo message. Also converts values to other types if specified.
             * @param message GeneratedCodeInfo
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.GeneratedCodeInfo, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this GeneratedCodeInfo to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for GeneratedCodeInfo
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        namespace GeneratedCodeInfo {

            /** Properties of an Annotation. */
            interface IAnnotation {

                /** Annotation path */
                path?: (number[]|null);

                /** Annotation sourceFile */
                sourceFile?: (string|null);

                /** Annotation begin */
                begin?: (number|null);

                /** Annotation end */
                end?: (number|null);

                /** Annotation semantic */
                semantic?: (google.protobuf.GeneratedCodeInfo.Annotation.Semantic|keyof typeof google.protobuf.GeneratedCodeInfo.Annotation.Semantic|null);
            }

            /** Represents an Annotation. */
            class Annotation implements IAnnotation {

                /**
                 * Constructs a new Annotation.
                 * @param [properties] Properties to set
                 */
                constructor(properties?: google.protobuf.GeneratedCodeInfo.IAnnotation);

                /** Annotation path. */
                public path: number[];

                /** Annotation sourceFile. */
                public sourceFile: string;

                /** Annotation begin. */
                public begin: number;

                /** Annotation end. */
                public end: number;

                /** Annotation semantic. */
                public semantic: (google.protobuf.GeneratedCodeInfo.Annotation.Semantic|keyof typeof google.protobuf.GeneratedCodeInfo.Annotation.Semantic);

                /**
                 * Creates a new Annotation instance using the specified properties.
                 * @param [properties] Properties to set
                 * @returns Annotation instance
                 */
                public static create(properties?: google.protobuf.GeneratedCodeInfo.IAnnotation): google.protobuf.GeneratedCodeInfo.Annotation;

                /**
                 * Encodes the specified Annotation message. Does not implicitly {@link google.protobuf.GeneratedCodeInfo.Annotation.verify|verify} messages.
                 * @param message Annotation message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encode(message: google.protobuf.GeneratedCodeInfo.IAnnotation, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Encodes the specified Annotation message, length delimited. Does not implicitly {@link google.protobuf.GeneratedCodeInfo.Annotation.verify|verify} messages.
                 * @param message Annotation message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encodeDelimited(message: google.protobuf.GeneratedCodeInfo.IAnnotation, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Decodes an Annotation message from the specified reader or buffer.
                 * @param reader Reader or buffer to decode from
                 * @param [length] Message length if known beforehand
                 * @returns Annotation
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.GeneratedCodeInfo.Annotation;

                /**
                 * Decodes an Annotation message from the specified reader or buffer, length delimited.
                 * @param reader Reader or buffer to decode from
                 * @returns Annotation
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.GeneratedCodeInfo.Annotation;

                /**
                 * Verifies an Annotation message.
                 * @param message Plain object to verify
                 * @returns `null` if valid, otherwise the reason why it is not
                 */
                public static verify(message: { [k: string]: any }): (string|null);

                /**
                 * Creates an Annotation message from a plain object. Also converts values to their respective internal types.
                 * @param object Plain object
                 * @returns Annotation
                 */
                public static fromObject(object: { [k: string]: any }): google.protobuf.GeneratedCodeInfo.Annotation;

                /**
                 * Creates a plain object from an Annotation message. Also converts values to other types if specified.
                 * @param message Annotation
                 * @param [options] Conversion options
                 * @returns Plain object
                 */
                public static toObject(message: google.protobuf.GeneratedCodeInfo.Annotation, options?: $protobuf.IConversionOptions): { [k: string]: any };

                /**
                 * Converts this Annotation to JSON.
                 * @returns JSON object
                 */
                public toJSON(): { [k: string]: any };

                /**
                 * Gets the default type url for Annotation
                 * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                 * @returns The default type url
                 */
                public static getTypeUrl(typeUrlPrefix?: string): string;
            }

            namespace Annotation {

                /** Semantic enum. */
                enum Semantic {
                    NONE = 0,
                    SET = 1,
                    ALIAS = 2
                }
            }
        }

        /** SymbolVisibility enum. */
        enum SymbolVisibility {
            VISIBILITY_UNSET = 0,
            VISIBILITY_LOCAL = 1,
            VISIBILITY_EXPORT = 2
        }

        /** Properties of a FieldMask. */
        interface IFieldMask {

            /** FieldMask paths */
            paths?: (string[]|null);
        }

        /** Represents a FieldMask. */
        class FieldMask implements IFieldMask {

            /**
             * Constructs a new FieldMask.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IFieldMask);

            /** FieldMask paths. */
            public paths: string[];

            /**
             * Creates a new FieldMask instance using the specified properties.
             * @param [properties] Properties to set
             * @returns FieldMask instance
             */
            public static create(properties?: google.protobuf.IFieldMask): google.protobuf.FieldMask;

            /**
             * Encodes the specified FieldMask message. Does not implicitly {@link google.protobuf.FieldMask.verify|verify} messages.
             * @param message FieldMask message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IFieldMask, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified FieldMask message, length delimited. Does not implicitly {@link google.protobuf.FieldMask.verify|verify} messages.
             * @param message FieldMask message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IFieldMask, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a FieldMask message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns FieldMask
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.FieldMask;

            /**
             * Decodes a FieldMask message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns FieldMask
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.FieldMask;

            /**
             * Verifies a FieldMask message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a FieldMask message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns FieldMask
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.FieldMask;

            /**
             * Creates a plain object from a FieldMask message. Also converts values to other types if specified.
             * @param message FieldMask
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.FieldMask, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this FieldMask to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for FieldMask
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a Timestamp. */
        interface ITimestamp {

            /** Timestamp seconds */
            seconds?: (number|Long|string|null);

            /** Timestamp nanos */
            nanos?: (number|null);
        }

        /** Represents a Timestamp. */
        class Timestamp implements ITimestamp {

            /**
             * Constructs a new Timestamp.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.ITimestamp);

            /** Timestamp seconds. */
            public seconds: (number|Long|string);

            /** Timestamp nanos. */
            public nanos: number;

            /**
             * Creates a new Timestamp instance using the specified properties.
             * @param [properties] Properties to set
             * @returns Timestamp instance
             */
            public static create(properties?: google.protobuf.ITimestamp): google.protobuf.Timestamp;

            /**
             * Encodes the specified Timestamp message. Does not implicitly {@link google.protobuf.Timestamp.verify|verify} messages.
             * @param message Timestamp message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.ITimestamp, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified Timestamp message, length delimited. Does not implicitly {@link google.protobuf.Timestamp.verify|verify} messages.
             * @param message Timestamp message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.ITimestamp, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a Timestamp message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns Timestamp
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.Timestamp;

            /**
             * Decodes a Timestamp message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns Timestamp
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.Timestamp;

            /**
             * Verifies a Timestamp message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a Timestamp message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns Timestamp
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.Timestamp;

            /**
             * Creates a plain object from a Timestamp message. Also converts values to other types if specified.
             * @param message Timestamp
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.Timestamp, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this Timestamp to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for Timestamp
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of an Any. */
        interface IAny {

            /** Any type_url */
            type_url?: (string|null);

            /** Any value */
            value?: (Uint8Array|Buffer|string|null);
        }

        /** Represents an Any. */
        class Any implements IAny {

            /**
             * Constructs a new Any.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IAny);

            /** Any type_url. */
            public type_url: string;

            /** Any value. */
            public value: (Uint8Array|Buffer|string);

            /**
             * Creates a new Any instance using the specified properties.
             * @param [properties] Properties to set
             * @returns Any instance
             */
            public static create(properties?: google.protobuf.IAny): google.protobuf.Any;

            /**
             * Encodes the specified Any message. Does not implicitly {@link google.protobuf.Any.verify|verify} messages.
             * @param message Any message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IAny, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified Any message, length delimited. Does not implicitly {@link google.protobuf.Any.verify|verify} messages.
             * @param message Any message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IAny, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes an Any message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns Any
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.Any;

            /**
             * Decodes an Any message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns Any
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.Any;

            /**
             * Verifies an Any message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates an Any message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns Any
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.Any;

            /**
             * Creates a plain object from an Any message. Also converts values to other types if specified.
             * @param message Any
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.Any, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this Any to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for Any
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        /** Properties of a Duration. */
        interface IDuration {

            /** Duration seconds */
            seconds?: (number|Long|string|null);

            /** Duration nanos */
            nanos?: (number|null);
        }

        /** Represents a Duration. */
        class Duration implements IDuration {

            /**
             * Constructs a new Duration.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IDuration);

            /** Duration seconds. */
            public seconds: (number|Long|string);

            /** Duration nanos. */
            public nanos: number;

            /**
             * Creates a new Duration instance using the specified properties.
             * @param [properties] Properties to set
             * @returns Duration instance
             */
            public static create(properties?: google.protobuf.IDuration): google.protobuf.Duration;

            /**
             * Encodes the specified Duration message. Does not implicitly {@link google.protobuf.Duration.verify|verify} messages.
             * @param message Duration message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IDuration, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified Duration message, length delimited. Does not implicitly {@link google.protobuf.Duration.verify|verify} messages.
             * @param message Duration message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IDuration, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a Duration message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns Duration
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.Duration;

            /**
             * Decodes a Duration message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns Duration
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.Duration;

            /**
             * Verifies a Duration message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a Duration message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns Duration
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.Duration;

            /**
             * Creates a plain object from a Duration message. Also converts values to other types if specified.
             * @param message Duration
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.Duration, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this Duration to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for Duration
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }
    }

    /** Namespace rpc. */
    namespace rpc {

        /** Code enum. */
        enum Code {
            OK = 0,
            CANCELLED = 1,
            UNKNOWN = 2,
            INVALID_ARGUMENT = 3,
            DEADLINE_EXCEEDED = 4,
            NOT_FOUND = 5,
            ALREADY_EXISTS = 6,
            PERMISSION_DENIED = 7,
            UNAUTHENTICATED = 16,
            RESOURCE_EXHAUSTED = 8,
            FAILED_PRECONDITION = 9,
            ABORTED = 10,
            OUT_OF_RANGE = 11,
            UNIMPLEMENTED = 12,
            INTERNAL = 13,
            UNAVAILABLE = 14,
            DATA_LOSS = 15
        }
    }
}
