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

        /** Namespace agentidentity. */
        namespace agentidentity {

            /** Namespace v1. */
            namespace v1 {

                /** Represents an AuthProviderService */
                class AuthProviderService extends $protobuf.rpc.Service {

                    /**
                     * Constructs a new AuthProviderService service.
                     * @param rpcImpl RPC implementation
                     * @param [requestDelimited=false] Whether requests are length-delimited
                     * @param [responseDelimited=false] Whether responses are length-delimited
                     */
                    constructor(rpcImpl: $protobuf.RPCImpl, requestDelimited?: boolean, responseDelimited?: boolean);

                    /**
                     * Creates new AuthProviderService service using the specified rpc implementation.
                     * @param rpcImpl RPC implementation
                     * @param [requestDelimited=false] Whether requests are length-delimited
                     * @param [responseDelimited=false] Whether responses are length-delimited
                     * @returns RPC service. Useful where requests and/or responses are streamed.
                     */
                    public static create(rpcImpl: $protobuf.RPCImpl, requestDelimited?: boolean, responseDelimited?: boolean): AuthProviderService;

                    /**
                     * Calls ListAuthProviders.
                     * @param request ListAuthProvidersRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and ListAuthProvidersResponse
                     */
                    public listAuthProviders(request: google.cloud.agentidentity.v1.IListAuthProvidersRequest, callback: google.cloud.agentidentity.v1.AuthProviderService.ListAuthProvidersCallback): void;

                    /**
                     * Calls ListAuthProviders.
                     * @param request ListAuthProvidersRequest message or plain object
                     * @returns Promise
                     */
                    public listAuthProviders(request: google.cloud.agentidentity.v1.IListAuthProvidersRequest): Promise<google.cloud.agentidentity.v1.ListAuthProvidersResponse>;

                    /**
                     * Calls GetAuthProvider.
                     * @param request GetAuthProviderRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and AuthProvider
                     */
                    public getAuthProvider(request: google.cloud.agentidentity.v1.IGetAuthProviderRequest, callback: google.cloud.agentidentity.v1.AuthProviderService.GetAuthProviderCallback): void;

                    /**
                     * Calls GetAuthProvider.
                     * @param request GetAuthProviderRequest message or plain object
                     * @returns Promise
                     */
                    public getAuthProvider(request: google.cloud.agentidentity.v1.IGetAuthProviderRequest): Promise<google.cloud.agentidentity.v1.AuthProvider>;

                    /**
                     * Calls CreateAuthProvider.
                     * @param request CreateAuthProviderRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and AuthProvider
                     */
                    public createAuthProvider(request: google.cloud.agentidentity.v1.ICreateAuthProviderRequest, callback: google.cloud.agentidentity.v1.AuthProviderService.CreateAuthProviderCallback): void;

                    /**
                     * Calls CreateAuthProvider.
                     * @param request CreateAuthProviderRequest message or plain object
                     * @returns Promise
                     */
                    public createAuthProvider(request: google.cloud.agentidentity.v1.ICreateAuthProviderRequest): Promise<google.cloud.agentidentity.v1.AuthProvider>;

                    /**
                     * Calls UpdateAuthProvider.
                     * @param request UpdateAuthProviderRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and AuthProvider
                     */
                    public updateAuthProvider(request: google.cloud.agentidentity.v1.IUpdateAuthProviderRequest, callback: google.cloud.agentidentity.v1.AuthProviderService.UpdateAuthProviderCallback): void;

                    /**
                     * Calls UpdateAuthProvider.
                     * @param request UpdateAuthProviderRequest message or plain object
                     * @returns Promise
                     */
                    public updateAuthProvider(request: google.cloud.agentidentity.v1.IUpdateAuthProviderRequest): Promise<google.cloud.agentidentity.v1.AuthProvider>;

                    /**
                     * Calls DeleteAuthProvider.
                     * @param request DeleteAuthProviderRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and Empty
                     */
                    public deleteAuthProvider(request: google.cloud.agentidentity.v1.IDeleteAuthProviderRequest, callback: google.cloud.agentidentity.v1.AuthProviderService.DeleteAuthProviderCallback): void;

                    /**
                     * Calls DeleteAuthProvider.
                     * @param request DeleteAuthProviderRequest message or plain object
                     * @returns Promise
                     */
                    public deleteAuthProvider(request: google.cloud.agentidentity.v1.IDeleteAuthProviderRequest): Promise<google.protobuf.Empty>;

                    /**
                     * Calls UndeleteAuthProvider.
                     * @param request UndeleteAuthProviderRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and AuthProvider
                     */
                    public undeleteAuthProvider(request: google.cloud.agentidentity.v1.IUndeleteAuthProviderRequest, callback: google.cloud.agentidentity.v1.AuthProviderService.UndeleteAuthProviderCallback): void;

                    /**
                     * Calls UndeleteAuthProvider.
                     * @param request UndeleteAuthProviderRequest message or plain object
                     * @returns Promise
                     */
                    public undeleteAuthProvider(request: google.cloud.agentidentity.v1.IUndeleteAuthProviderRequest): Promise<google.cloud.agentidentity.v1.AuthProvider>;

                    /**
                     * Calls QueryAuthProviders.
                     * @param request QueryAuthProvidersRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and QueryAuthProvidersResponse
                     */
                    public queryAuthProviders(request: google.cloud.agentidentity.v1.IQueryAuthProvidersRequest, callback: google.cloud.agentidentity.v1.AuthProviderService.QueryAuthProvidersCallback): void;

                    /**
                     * Calls QueryAuthProviders.
                     * @param request QueryAuthProvidersRequest message or plain object
                     * @returns Promise
                     */
                    public queryAuthProviders(request: google.cloud.agentidentity.v1.IQueryAuthProvidersRequest): Promise<google.cloud.agentidentity.v1.QueryAuthProvidersResponse>;

                    /**
                     * Calls QueryWorkloads.
                     * @param request QueryWorkloadsRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and QueryWorkloadsResponse
                     */
                    public queryWorkloads(request: google.cloud.agentidentity.v1.IQueryWorkloadsRequest, callback: google.cloud.agentidentity.v1.AuthProviderService.QueryWorkloadsCallback): void;

                    /**
                     * Calls QueryWorkloads.
                     * @param request QueryWorkloadsRequest message or plain object
                     * @returns Promise
                     */
                    public queryWorkloads(request: google.cloud.agentidentity.v1.IQueryWorkloadsRequest): Promise<google.cloud.agentidentity.v1.QueryWorkloadsResponse>;

                    /**
                     * Calls ListAuthorizations.
                     * @param request ListAuthorizationsRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and ListAuthorizationsResponse
                     */
                    public listAuthorizations(request: google.cloud.agentidentity.v1.IListAuthorizationsRequest, callback: google.cloud.agentidentity.v1.AuthProviderService.ListAuthorizationsCallback): void;

                    /**
                     * Calls ListAuthorizations.
                     * @param request ListAuthorizationsRequest message or plain object
                     * @returns Promise
                     */
                    public listAuthorizations(request: google.cloud.agentidentity.v1.IListAuthorizationsRequest): Promise<google.cloud.agentidentity.v1.ListAuthorizationsResponse>;

                    /**
                     * Calls GetAuthorization.
                     * @param request GetAuthorizationRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and Authorization
                     */
                    public getAuthorization(request: google.cloud.agentidentity.v1.IGetAuthorizationRequest, callback: google.cloud.agentidentity.v1.AuthProviderService.GetAuthorizationCallback): void;

                    /**
                     * Calls GetAuthorization.
                     * @param request GetAuthorizationRequest message or plain object
                     * @returns Promise
                     */
                    public getAuthorization(request: google.cloud.agentidentity.v1.IGetAuthorizationRequest): Promise<google.cloud.agentidentity.v1.Authorization>;

                    /**
                     * Calls DeleteAuthorization.
                     * @param request DeleteAuthorizationRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and Empty
                     */
                    public deleteAuthorization(request: google.cloud.agentidentity.v1.IDeleteAuthorizationRequest, callback: google.cloud.agentidentity.v1.AuthProviderService.DeleteAuthorizationCallback): void;

                    /**
                     * Calls DeleteAuthorization.
                     * @param request DeleteAuthorizationRequest message or plain object
                     * @returns Promise
                     */
                    public deleteAuthorization(request: google.cloud.agentidentity.v1.IDeleteAuthorizationRequest): Promise<google.protobuf.Empty>;

                    /**
                     * Calls ListAccessSummaries.
                     * @param request ListAccessSummariesRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and ListAccessSummariesResponse
                     */
                    public listAccessSummaries(request: google.cloud.agentidentity.v1.IListAccessSummariesRequest, callback: google.cloud.agentidentity.v1.AuthProviderService.ListAccessSummariesCallback): void;

                    /**
                     * Calls ListAccessSummaries.
                     * @param request ListAccessSummariesRequest message or plain object
                     * @returns Promise
                     */
                    public listAccessSummaries(request: google.cloud.agentidentity.v1.IListAccessSummariesRequest): Promise<google.cloud.agentidentity.v1.ListAccessSummariesResponse>;

                    /**
                     * Calls GetAccessSummary.
                     * @param request GetAccessSummaryRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and AccessSummary
                     */
                    public getAccessSummary(request: google.cloud.agentidentity.v1.IGetAccessSummaryRequest, callback: google.cloud.agentidentity.v1.AuthProviderService.GetAccessSummaryCallback): void;

                    /**
                     * Calls GetAccessSummary.
                     * @param request GetAccessSummaryRequest message or plain object
                     * @returns Promise
                     */
                    public getAccessSummary(request: google.cloud.agentidentity.v1.IGetAccessSummaryRequest): Promise<google.cloud.agentidentity.v1.AccessSummary>;

                    /**
                     * Calls RevokeAuthorization.
                     * @param request RevokeAuthorizationRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and RevokeAuthorizationResponse
                     */
                    public revokeAuthorization(request: google.cloud.agentidentity.v1.IRevokeAuthorizationRequest, callback: google.cloud.agentidentity.v1.AuthProviderService.RevokeAuthorizationCallback): void;

                    /**
                     * Calls RevokeAuthorization.
                     * @param request RevokeAuthorizationRequest message or plain object
                     * @returns Promise
                     */
                    public revokeAuthorization(request: google.cloud.agentidentity.v1.IRevokeAuthorizationRequest): Promise<google.cloud.agentidentity.v1.RevokeAuthorizationResponse>;

                    /**
                     * Calls EnableAuthProvider.
                     * @param request EnableAuthProviderRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and AuthProvider
                     */
                    public enableAuthProvider(request: google.cloud.agentidentity.v1.IEnableAuthProviderRequest, callback: google.cloud.agentidentity.v1.AuthProviderService.EnableAuthProviderCallback): void;

                    /**
                     * Calls EnableAuthProvider.
                     * @param request EnableAuthProviderRequest message or plain object
                     * @returns Promise
                     */
                    public enableAuthProvider(request: google.cloud.agentidentity.v1.IEnableAuthProviderRequest): Promise<google.cloud.agentidentity.v1.AuthProvider>;

                    /**
                     * Calls DisableAuthProvider.
                     * @param request DisableAuthProviderRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and AuthProvider
                     */
                    public disableAuthProvider(request: google.cloud.agentidentity.v1.IDisableAuthProviderRequest, callback: google.cloud.agentidentity.v1.AuthProviderService.DisableAuthProviderCallback): void;

                    /**
                     * Calls DisableAuthProvider.
                     * @param request DisableAuthProviderRequest message or plain object
                     * @returns Promise
                     */
                    public disableAuthProvider(request: google.cloud.agentidentity.v1.IDisableAuthProviderRequest): Promise<google.cloud.agentidentity.v1.AuthProvider>;
                }

                namespace AuthProviderService {

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1.AuthProviderService|listAuthProviders}.
                     * @param error Error, if any
                     * @param [response] ListAuthProvidersResponse
                     */
                    type ListAuthProvidersCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1.ListAuthProvidersResponse) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1.AuthProviderService|getAuthProvider}.
                     * @param error Error, if any
                     * @param [response] AuthProvider
                     */
                    type GetAuthProviderCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1.AuthProvider) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1.AuthProviderService|createAuthProvider}.
                     * @param error Error, if any
                     * @param [response] AuthProvider
                     */
                    type CreateAuthProviderCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1.AuthProvider) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1.AuthProviderService|updateAuthProvider}.
                     * @param error Error, if any
                     * @param [response] AuthProvider
                     */
                    type UpdateAuthProviderCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1.AuthProvider) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1.AuthProviderService|deleteAuthProvider}.
                     * @param error Error, if any
                     * @param [response] Empty
                     */
                    type DeleteAuthProviderCallback = (error: (Error|null), response?: google.protobuf.Empty) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1.AuthProviderService|undeleteAuthProvider}.
                     * @param error Error, if any
                     * @param [response] AuthProvider
                     */
                    type UndeleteAuthProviderCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1.AuthProvider) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1.AuthProviderService|queryAuthProviders}.
                     * @param error Error, if any
                     * @param [response] QueryAuthProvidersResponse
                     */
                    type QueryAuthProvidersCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1.QueryAuthProvidersResponse) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1.AuthProviderService|queryWorkloads}.
                     * @param error Error, if any
                     * @param [response] QueryWorkloadsResponse
                     */
                    type QueryWorkloadsCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1.QueryWorkloadsResponse) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1.AuthProviderService|listAuthorizations}.
                     * @param error Error, if any
                     * @param [response] ListAuthorizationsResponse
                     */
                    type ListAuthorizationsCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1.ListAuthorizationsResponse) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1.AuthProviderService|getAuthorization}.
                     * @param error Error, if any
                     * @param [response] Authorization
                     */
                    type GetAuthorizationCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1.Authorization) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1.AuthProviderService|deleteAuthorization}.
                     * @param error Error, if any
                     * @param [response] Empty
                     */
                    type DeleteAuthorizationCallback = (error: (Error|null), response?: google.protobuf.Empty) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1.AuthProviderService|listAccessSummaries}.
                     * @param error Error, if any
                     * @param [response] ListAccessSummariesResponse
                     */
                    type ListAccessSummariesCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1.ListAccessSummariesResponse) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1.AuthProviderService|getAccessSummary}.
                     * @param error Error, if any
                     * @param [response] AccessSummary
                     */
                    type GetAccessSummaryCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1.AccessSummary) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1.AuthProviderService|revokeAuthorization}.
                     * @param error Error, if any
                     * @param [response] RevokeAuthorizationResponse
                     */
                    type RevokeAuthorizationCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1.RevokeAuthorizationResponse) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1.AuthProviderService|enableAuthProvider}.
                     * @param error Error, if any
                     * @param [response] AuthProvider
                     */
                    type EnableAuthProviderCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1.AuthProvider) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1.AuthProviderService|disableAuthProvider}.
                     * @param error Error, if any
                     * @param [response] AuthProvider
                     */
                    type DisableAuthProviderCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1.AuthProvider) => void;
                }

                /** AuthProviderType enum. */
                enum AuthProviderType {
                    AUTH_PROVIDER_TYPE_UNSPECIFIED = 0,
                    AUTH_PROVIDER_TYPE_THREE_LEGGED_OAUTH = 1,
                    AUTH_PROVIDER_TYPE_TWO_LEGGED_OAUTH = 2,
                    AUTH_PROVIDER_TYPE_API_KEY = 3,
                    AUTH_PROVIDER_TYPE_GEMINI_ENTERPRISE = 4
                }

                /** Properties of an AuthProvider. */
                interface IAuthProvider {

                    /** AuthProvider name */
                    name?: (string|null);

                    /** AuthProvider createTime */
                    createTime?: (google.protobuf.ITimestamp|null);

                    /** AuthProvider updateTime */
                    updateTime?: (google.protobuf.ITimestamp|null);

                    /** AuthProvider labels */
                    labels?: ({ [k: string]: string }|null);

                    /** AuthProvider authProviderTypeParams */
                    authProviderTypeParams?: (google.cloud.agentidentity.v1.AuthProvider.IAuthProviderTypeParams|null);

                    /** AuthProvider allowedScopes */
                    allowedScopes?: (string[]|null);

                    /** AuthProvider blockedScopes */
                    blockedScopes?: (string[]|null);

                    /** AuthProvider description */
                    description?: (string|null);

                    /** AuthProvider deleted */
                    deleted?: (boolean|null);

                    /** AuthProvider expireTime */
                    expireTime?: (google.protobuf.ITimestamp|null);

                    /** AuthProvider state */
                    state?: (google.cloud.agentidentity.v1.AuthProvider.State|keyof typeof google.cloud.agentidentity.v1.AuthProvider.State|null);

                    /** AuthProvider workloadIds */
                    workloadIds?: (string[]|null);

                    /** AuthProvider policyMember */
                    policyMember?: (google.iam.v1.IResourcePolicyMember|null);
                }

                /** Represents an AuthProvider. */
                class AuthProvider implements IAuthProvider {

                    /**
                     * Constructs a new AuthProvider.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IAuthProvider);

                    /** AuthProvider name. */
                    public name: string;

                    /** AuthProvider createTime. */
                    public createTime?: (google.protobuf.ITimestamp|null);

                    /** AuthProvider updateTime. */
                    public updateTime?: (google.protobuf.ITimestamp|null);

                    /** AuthProvider labels. */
                    public labels: { [k: string]: string };

                    /** AuthProvider authProviderTypeParams. */
                    public authProviderTypeParams?: (google.cloud.agentidentity.v1.AuthProvider.IAuthProviderTypeParams|null);

                    /** AuthProvider allowedScopes. */
                    public allowedScopes: string[];

                    /** AuthProvider blockedScopes. */
                    public blockedScopes: string[];

                    /** AuthProvider description. */
                    public description: string;

                    /** AuthProvider deleted. */
                    public deleted: boolean;

                    /** AuthProvider expireTime. */
                    public expireTime?: (google.protobuf.ITimestamp|null);

                    /** AuthProvider state. */
                    public state: (google.cloud.agentidentity.v1.AuthProvider.State|keyof typeof google.cloud.agentidentity.v1.AuthProvider.State);

                    /** AuthProvider workloadIds. */
                    public workloadIds: string[];

                    /** AuthProvider policyMember. */
                    public policyMember?: (google.iam.v1.IResourcePolicyMember|null);

                    /**
                     * Creates a new AuthProvider instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns AuthProvider instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IAuthProvider): google.cloud.agentidentity.v1.AuthProvider;

                    /**
                     * Encodes the specified AuthProvider message. Does not implicitly {@link google.cloud.agentidentity.v1.AuthProvider.verify|verify} messages.
                     * @param message AuthProvider message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IAuthProvider, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified AuthProvider message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.AuthProvider.verify|verify} messages.
                     * @param message AuthProvider message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IAuthProvider, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an AuthProvider message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns AuthProvider
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.AuthProvider;

                    /**
                     * Decodes an AuthProvider message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns AuthProvider
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.AuthProvider;

                    /**
                     * Verifies an AuthProvider message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an AuthProvider message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns AuthProvider
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.AuthProvider;

                    /**
                     * Creates a plain object from an AuthProvider message. Also converts values to other types if specified.
                     * @param message AuthProvider
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.AuthProvider, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this AuthProvider to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for AuthProvider
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                namespace AuthProvider {

                    /** Properties of an AuthProviderTypeParams. */
                    interface IAuthProviderTypeParams {

                        /** AuthProviderTypeParams threeLeggedOauth */
                        threeLeggedOauth?: (google.cloud.agentidentity.v1.IThreeLeggedOAuth|null);

                        /** AuthProviderTypeParams twoLeggedOauth */
                        twoLeggedOauth?: (google.cloud.agentidentity.v1.ITwoLeggedOAuth|null);

                        /** AuthProviderTypeParams apiKey */
                        apiKey?: (google.cloud.agentidentity.v1.IApiKeyParams|null);

                        /** AuthProviderTypeParams geAuthProvider */
                        geAuthProvider?: (google.cloud.agentidentity.v1.IGeminiEnterpriseAuthProviderParams|null);
                    }

                    /** Represents an AuthProviderTypeParams. */
                    class AuthProviderTypeParams implements IAuthProviderTypeParams {

                        /**
                         * Constructs a new AuthProviderTypeParams.
                         * @param [properties] Properties to set
                         */
                        constructor(properties?: google.cloud.agentidentity.v1.AuthProvider.IAuthProviderTypeParams);

                        /** AuthProviderTypeParams threeLeggedOauth. */
                        public threeLeggedOauth?: (google.cloud.agentidentity.v1.IThreeLeggedOAuth|null);

                        /** AuthProviderTypeParams twoLeggedOauth. */
                        public twoLeggedOauth?: (google.cloud.agentidentity.v1.ITwoLeggedOAuth|null);

                        /** AuthProviderTypeParams apiKey. */
                        public apiKey?: (google.cloud.agentidentity.v1.IApiKeyParams|null);

                        /** AuthProviderTypeParams geAuthProvider. */
                        public geAuthProvider?: (google.cloud.agentidentity.v1.IGeminiEnterpriseAuthProviderParams|null);

                        /** AuthProviderTypeParams type. */
                        public type?: ("threeLeggedOauth"|"twoLeggedOauth"|"apiKey"|"geAuthProvider");

                        /**
                         * Creates a new AuthProviderTypeParams instance using the specified properties.
                         * @param [properties] Properties to set
                         * @returns AuthProviderTypeParams instance
                         */
                        public static create(properties?: google.cloud.agentidentity.v1.AuthProvider.IAuthProviderTypeParams): google.cloud.agentidentity.v1.AuthProvider.AuthProviderTypeParams;

                        /**
                         * Encodes the specified AuthProviderTypeParams message. Does not implicitly {@link google.cloud.agentidentity.v1.AuthProvider.AuthProviderTypeParams.verify|verify} messages.
                         * @param message AuthProviderTypeParams message or plain object to encode
                         * @param [writer] Writer to encode to
                         * @returns Writer
                         */
                        public static encode(message: google.cloud.agentidentity.v1.AuthProvider.IAuthProviderTypeParams, writer?: $protobuf.Writer): $protobuf.Writer;

                        /**
                         * Encodes the specified AuthProviderTypeParams message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.AuthProvider.AuthProviderTypeParams.verify|verify} messages.
                         * @param message AuthProviderTypeParams message or plain object to encode
                         * @param [writer] Writer to encode to
                         * @returns Writer
                         */
                        public static encodeDelimited(message: google.cloud.agentidentity.v1.AuthProvider.IAuthProviderTypeParams, writer?: $protobuf.Writer): $protobuf.Writer;

                        /**
                         * Decodes an AuthProviderTypeParams message from the specified reader or buffer.
                         * @param reader Reader or buffer to decode from
                         * @param [length] Message length if known beforehand
                         * @returns AuthProviderTypeParams
                         * @throws {Error} If the payload is not a reader or valid buffer
                         * @throws {$protobuf.util.ProtocolError} If required fields are missing
                         */
                        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.AuthProvider.AuthProviderTypeParams;

                        /**
                         * Decodes an AuthProviderTypeParams message from the specified reader or buffer, length delimited.
                         * @param reader Reader or buffer to decode from
                         * @returns AuthProviderTypeParams
                         * @throws {Error} If the payload is not a reader or valid buffer
                         * @throws {$protobuf.util.ProtocolError} If required fields are missing
                         */
                        public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.AuthProvider.AuthProviderTypeParams;

                        /**
                         * Verifies an AuthProviderTypeParams message.
                         * @param message Plain object to verify
                         * @returns `null` if valid, otherwise the reason why it is not
                         */
                        public static verify(message: { [k: string]: any }): (string|null);

                        /**
                         * Creates an AuthProviderTypeParams message from a plain object. Also converts values to their respective internal types.
                         * @param object Plain object
                         * @returns AuthProviderTypeParams
                         */
                        public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.AuthProvider.AuthProviderTypeParams;

                        /**
                         * Creates a plain object from an AuthProviderTypeParams message. Also converts values to other types if specified.
                         * @param message AuthProviderTypeParams
                         * @param [options] Conversion options
                         * @returns Plain object
                         */
                        public static toObject(message: google.cloud.agentidentity.v1.AuthProvider.AuthProviderTypeParams, options?: $protobuf.IConversionOptions): { [k: string]: any };

                        /**
                         * Converts this AuthProviderTypeParams to JSON.
                         * @returns JSON object
                         */
                        public toJSON(): { [k: string]: any };

                        /**
                         * Gets the default type url for AuthProviderTypeParams
                         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                         * @returns The default type url
                         */
                        public static getTypeUrl(typeUrlPrefix?: string): string;
                    }

                    /** State enum. */
                    enum State {
                        STATE_UNSPECIFIED = 0,
                        ENABLED = 1,
                        DISABLED = 2
                    }
                }

                /** Properties of a ThreeLeggedOAuth. */
                interface IThreeLeggedOAuth {

                    /** ThreeLeggedOAuth clientSecret */
                    clientSecret?: (string|null);

                    /** ThreeLeggedOAuth clientId */
                    clientId?: (string|null);

                    /** ThreeLeggedOAuth redirectUrl */
                    redirectUrl?: (string|null);

                    /** ThreeLeggedOAuth authorizationUrl */
                    authorizationUrl?: (string|null);

                    /** ThreeLeggedOAuth tokenUrl */
                    tokenUrl?: (string|null);

                    /** ThreeLeggedOAuth enablePkce */
                    enablePkce?: (boolean|null);

                    /** ThreeLeggedOAuth defaultContinueUri */
                    defaultContinueUri?: (string|null);

                    /** ThreeLeggedOAuth clientSecretSecretVersion */
                    clientSecretSecretVersion?: (string|null);
                }

                /** Represents a ThreeLeggedOAuth. */
                class ThreeLeggedOAuth implements IThreeLeggedOAuth {

                    /**
                     * Constructs a new ThreeLeggedOAuth.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IThreeLeggedOAuth);

                    /** ThreeLeggedOAuth clientSecret. */
                    public clientSecret: string;

                    /** ThreeLeggedOAuth clientId. */
                    public clientId: string;

                    /** ThreeLeggedOAuth redirectUrl. */
                    public redirectUrl: string;

                    /** ThreeLeggedOAuth authorizationUrl. */
                    public authorizationUrl: string;

                    /** ThreeLeggedOAuth tokenUrl. */
                    public tokenUrl: string;

                    /** ThreeLeggedOAuth enablePkce. */
                    public enablePkce: boolean;

                    /** ThreeLeggedOAuth defaultContinueUri. */
                    public defaultContinueUri: string;

                    /** ThreeLeggedOAuth clientSecretSecretVersion. */
                    public clientSecretSecretVersion: string;

                    /**
                     * Creates a new ThreeLeggedOAuth instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ThreeLeggedOAuth instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IThreeLeggedOAuth): google.cloud.agentidentity.v1.ThreeLeggedOAuth;

                    /**
                     * Encodes the specified ThreeLeggedOAuth message. Does not implicitly {@link google.cloud.agentidentity.v1.ThreeLeggedOAuth.verify|verify} messages.
                     * @param message ThreeLeggedOAuth message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IThreeLeggedOAuth, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ThreeLeggedOAuth message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.ThreeLeggedOAuth.verify|verify} messages.
                     * @param message ThreeLeggedOAuth message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IThreeLeggedOAuth, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ThreeLeggedOAuth message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ThreeLeggedOAuth
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.ThreeLeggedOAuth;

                    /**
                     * Decodes a ThreeLeggedOAuth message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ThreeLeggedOAuth
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.ThreeLeggedOAuth;

                    /**
                     * Verifies a ThreeLeggedOAuth message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ThreeLeggedOAuth message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ThreeLeggedOAuth
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.ThreeLeggedOAuth;

                    /**
                     * Creates a plain object from a ThreeLeggedOAuth message. Also converts values to other types if specified.
                     * @param message ThreeLeggedOAuth
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.ThreeLeggedOAuth, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ThreeLeggedOAuth to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ThreeLeggedOAuth
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a TwoLeggedOAuth. */
                interface ITwoLeggedOAuth {

                    /** TwoLeggedOAuth clientSecret */
                    clientSecret?: (string|null);

                    /** TwoLeggedOAuth clientId */
                    clientId?: (string|null);

                    /** TwoLeggedOAuth tokenUrl */
                    tokenUrl?: (string|null);

                    /** TwoLeggedOAuth clientSecretSecretVersion */
                    clientSecretSecretVersion?: (string|null);
                }

                /** Represents a TwoLeggedOAuth. */
                class TwoLeggedOAuth implements ITwoLeggedOAuth {

                    /**
                     * Constructs a new TwoLeggedOAuth.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.ITwoLeggedOAuth);

                    /** TwoLeggedOAuth clientSecret. */
                    public clientSecret: string;

                    /** TwoLeggedOAuth clientId. */
                    public clientId: string;

                    /** TwoLeggedOAuth tokenUrl. */
                    public tokenUrl: string;

                    /** TwoLeggedOAuth clientSecretSecretVersion. */
                    public clientSecretSecretVersion: string;

                    /**
                     * Creates a new TwoLeggedOAuth instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns TwoLeggedOAuth instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.ITwoLeggedOAuth): google.cloud.agentidentity.v1.TwoLeggedOAuth;

                    /**
                     * Encodes the specified TwoLeggedOAuth message. Does not implicitly {@link google.cloud.agentidentity.v1.TwoLeggedOAuth.verify|verify} messages.
                     * @param message TwoLeggedOAuth message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.ITwoLeggedOAuth, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified TwoLeggedOAuth message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.TwoLeggedOAuth.verify|verify} messages.
                     * @param message TwoLeggedOAuth message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.ITwoLeggedOAuth, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a TwoLeggedOAuth message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns TwoLeggedOAuth
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.TwoLeggedOAuth;

                    /**
                     * Decodes a TwoLeggedOAuth message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns TwoLeggedOAuth
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.TwoLeggedOAuth;

                    /**
                     * Verifies a TwoLeggedOAuth message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a TwoLeggedOAuth message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns TwoLeggedOAuth
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.TwoLeggedOAuth;

                    /**
                     * Creates a plain object from a TwoLeggedOAuth message. Also converts values to other types if specified.
                     * @param message TwoLeggedOAuth
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.TwoLeggedOAuth, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this TwoLeggedOAuth to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for TwoLeggedOAuth
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an ApiKeyParams. */
                interface IApiKeyParams {

                    /** ApiKeyParams apiKey */
                    apiKey?: (string|null);

                    /** ApiKeyParams apiKeySecretVersion */
                    apiKeySecretVersion?: (string|null);
                }

                /** Represents an ApiKeyParams. */
                class ApiKeyParams implements IApiKeyParams {

                    /**
                     * Constructs a new ApiKeyParams.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IApiKeyParams);

                    /** ApiKeyParams apiKey. */
                    public apiKey: string;

                    /** ApiKeyParams apiKeySecretVersion. */
                    public apiKeySecretVersion: string;

                    /**
                     * Creates a new ApiKeyParams instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ApiKeyParams instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IApiKeyParams): google.cloud.agentidentity.v1.ApiKeyParams;

                    /**
                     * Encodes the specified ApiKeyParams message. Does not implicitly {@link google.cloud.agentidentity.v1.ApiKeyParams.verify|verify} messages.
                     * @param message ApiKeyParams message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IApiKeyParams, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ApiKeyParams message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.ApiKeyParams.verify|verify} messages.
                     * @param message ApiKeyParams message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IApiKeyParams, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an ApiKeyParams message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ApiKeyParams
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.ApiKeyParams;

                    /**
                     * Decodes an ApiKeyParams message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ApiKeyParams
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.ApiKeyParams;

                    /**
                     * Verifies an ApiKeyParams message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an ApiKeyParams message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ApiKeyParams
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.ApiKeyParams;

                    /**
                     * Creates a plain object from an ApiKeyParams message. Also converts values to other types if specified.
                     * @param message ApiKeyParams
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.ApiKeyParams, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ApiKeyParams to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ApiKeyParams
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a GeminiEnterpriseAuthProviderParams. */
                interface IGeminiEnterpriseAuthProviderParams {
                }

                /** Represents a GeminiEnterpriseAuthProviderParams. */
                class GeminiEnterpriseAuthProviderParams implements IGeminiEnterpriseAuthProviderParams {

                    /**
                     * Constructs a new GeminiEnterpriseAuthProviderParams.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IGeminiEnterpriseAuthProviderParams);

                    /**
                     * Creates a new GeminiEnterpriseAuthProviderParams instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns GeminiEnterpriseAuthProviderParams instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IGeminiEnterpriseAuthProviderParams): google.cloud.agentidentity.v1.GeminiEnterpriseAuthProviderParams;

                    /**
                     * Encodes the specified GeminiEnterpriseAuthProviderParams message. Does not implicitly {@link google.cloud.agentidentity.v1.GeminiEnterpriseAuthProviderParams.verify|verify} messages.
                     * @param message GeminiEnterpriseAuthProviderParams message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IGeminiEnterpriseAuthProviderParams, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified GeminiEnterpriseAuthProviderParams message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.GeminiEnterpriseAuthProviderParams.verify|verify} messages.
                     * @param message GeminiEnterpriseAuthProviderParams message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IGeminiEnterpriseAuthProviderParams, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a GeminiEnterpriseAuthProviderParams message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns GeminiEnterpriseAuthProviderParams
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.GeminiEnterpriseAuthProviderParams;

                    /**
                     * Decodes a GeminiEnterpriseAuthProviderParams message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns GeminiEnterpriseAuthProviderParams
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.GeminiEnterpriseAuthProviderParams;

                    /**
                     * Verifies a GeminiEnterpriseAuthProviderParams message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a GeminiEnterpriseAuthProviderParams message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns GeminiEnterpriseAuthProviderParams
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.GeminiEnterpriseAuthProviderParams;

                    /**
                     * Creates a plain object from a GeminiEnterpriseAuthProviderParams message. Also converts values to other types if specified.
                     * @param message GeminiEnterpriseAuthProviderParams
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.GeminiEnterpriseAuthProviderParams, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this GeminiEnterpriseAuthProviderParams to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for GeminiEnterpriseAuthProviderParams
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ListAuthProvidersRequest. */
                interface IListAuthProvidersRequest {

                    /** ListAuthProvidersRequest parent */
                    parent?: (string|null);

                    /** ListAuthProvidersRequest pageSize */
                    pageSize?: (number|null);

                    /** ListAuthProvidersRequest pageToken */
                    pageToken?: (string|null);

                    /** ListAuthProvidersRequest filter */
                    filter?: (string|null);

                    /** ListAuthProvidersRequest orderBy */
                    orderBy?: (string|null);

                    /** ListAuthProvidersRequest showDeleted */
                    showDeleted?: (boolean|null);
                }

                /** Represents a ListAuthProvidersRequest. */
                class ListAuthProvidersRequest implements IListAuthProvidersRequest {

                    /**
                     * Constructs a new ListAuthProvidersRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IListAuthProvidersRequest);

                    /** ListAuthProvidersRequest parent. */
                    public parent: string;

                    /** ListAuthProvidersRequest pageSize. */
                    public pageSize: number;

                    /** ListAuthProvidersRequest pageToken. */
                    public pageToken: string;

                    /** ListAuthProvidersRequest filter. */
                    public filter: string;

                    /** ListAuthProvidersRequest orderBy. */
                    public orderBy: string;

                    /** ListAuthProvidersRequest showDeleted. */
                    public showDeleted: boolean;

                    /**
                     * Creates a new ListAuthProvidersRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ListAuthProvidersRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IListAuthProvidersRequest): google.cloud.agentidentity.v1.ListAuthProvidersRequest;

                    /**
                     * Encodes the specified ListAuthProvidersRequest message. Does not implicitly {@link google.cloud.agentidentity.v1.ListAuthProvidersRequest.verify|verify} messages.
                     * @param message ListAuthProvidersRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IListAuthProvidersRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ListAuthProvidersRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.ListAuthProvidersRequest.verify|verify} messages.
                     * @param message ListAuthProvidersRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IListAuthProvidersRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ListAuthProvidersRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ListAuthProvidersRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.ListAuthProvidersRequest;

                    /**
                     * Decodes a ListAuthProvidersRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ListAuthProvidersRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.ListAuthProvidersRequest;

                    /**
                     * Verifies a ListAuthProvidersRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ListAuthProvidersRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ListAuthProvidersRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.ListAuthProvidersRequest;

                    /**
                     * Creates a plain object from a ListAuthProvidersRequest message. Also converts values to other types if specified.
                     * @param message ListAuthProvidersRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.ListAuthProvidersRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ListAuthProvidersRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ListAuthProvidersRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ListAuthProvidersResponse. */
                interface IListAuthProvidersResponse {

                    /** ListAuthProvidersResponse authProviders */
                    authProviders?: (google.cloud.agentidentity.v1.IAuthProvider[]|null);

                    /** ListAuthProvidersResponse nextPageToken */
                    nextPageToken?: (string|null);

                    /** ListAuthProvidersResponse unreachable */
                    unreachable?: (string[]|null);
                }

                /** Represents a ListAuthProvidersResponse. */
                class ListAuthProvidersResponse implements IListAuthProvidersResponse {

                    /**
                     * Constructs a new ListAuthProvidersResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IListAuthProvidersResponse);

                    /** ListAuthProvidersResponse authProviders. */
                    public authProviders: google.cloud.agentidentity.v1.IAuthProvider[];

                    /** ListAuthProvidersResponse nextPageToken. */
                    public nextPageToken: string;

                    /** ListAuthProvidersResponse unreachable. */
                    public unreachable: string[];

                    /**
                     * Creates a new ListAuthProvidersResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ListAuthProvidersResponse instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IListAuthProvidersResponse): google.cloud.agentidentity.v1.ListAuthProvidersResponse;

                    /**
                     * Encodes the specified ListAuthProvidersResponse message. Does not implicitly {@link google.cloud.agentidentity.v1.ListAuthProvidersResponse.verify|verify} messages.
                     * @param message ListAuthProvidersResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IListAuthProvidersResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ListAuthProvidersResponse message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.ListAuthProvidersResponse.verify|verify} messages.
                     * @param message ListAuthProvidersResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IListAuthProvidersResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ListAuthProvidersResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ListAuthProvidersResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.ListAuthProvidersResponse;

                    /**
                     * Decodes a ListAuthProvidersResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ListAuthProvidersResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.ListAuthProvidersResponse;

                    /**
                     * Verifies a ListAuthProvidersResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ListAuthProvidersResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ListAuthProvidersResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.ListAuthProvidersResponse;

                    /**
                     * Creates a plain object from a ListAuthProvidersResponse message. Also converts values to other types if specified.
                     * @param message ListAuthProvidersResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.ListAuthProvidersResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ListAuthProvidersResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ListAuthProvidersResponse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a GetAuthProviderRequest. */
                interface IGetAuthProviderRequest {

                    /** GetAuthProviderRequest name */
                    name?: (string|null);
                }

                /** Represents a GetAuthProviderRequest. */
                class GetAuthProviderRequest implements IGetAuthProviderRequest {

                    /**
                     * Constructs a new GetAuthProviderRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IGetAuthProviderRequest);

                    /** GetAuthProviderRequest name. */
                    public name: string;

                    /**
                     * Creates a new GetAuthProviderRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns GetAuthProviderRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IGetAuthProviderRequest): google.cloud.agentidentity.v1.GetAuthProviderRequest;

                    /**
                     * Encodes the specified GetAuthProviderRequest message. Does not implicitly {@link google.cloud.agentidentity.v1.GetAuthProviderRequest.verify|verify} messages.
                     * @param message GetAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IGetAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified GetAuthProviderRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.GetAuthProviderRequest.verify|verify} messages.
                     * @param message GetAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IGetAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a GetAuthProviderRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns GetAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.GetAuthProviderRequest;

                    /**
                     * Decodes a GetAuthProviderRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns GetAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.GetAuthProviderRequest;

                    /**
                     * Verifies a GetAuthProviderRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a GetAuthProviderRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns GetAuthProviderRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.GetAuthProviderRequest;

                    /**
                     * Creates a plain object from a GetAuthProviderRequest message. Also converts values to other types if specified.
                     * @param message GetAuthProviderRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.GetAuthProviderRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this GetAuthProviderRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for GetAuthProviderRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a CreateAuthProviderRequest. */
                interface ICreateAuthProviderRequest {

                    /** CreateAuthProviderRequest parent */
                    parent?: (string|null);

                    /** CreateAuthProviderRequest authProviderId */
                    authProviderId?: (string|null);

                    /** CreateAuthProviderRequest authProvider */
                    authProvider?: (google.cloud.agentidentity.v1.IAuthProvider|null);

                    /** CreateAuthProviderRequest requestId */
                    requestId?: (string|null);
                }

                /** Represents a CreateAuthProviderRequest. */
                class CreateAuthProviderRequest implements ICreateAuthProviderRequest {

                    /**
                     * Constructs a new CreateAuthProviderRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.ICreateAuthProviderRequest);

                    /** CreateAuthProviderRequest parent. */
                    public parent: string;

                    /** CreateAuthProviderRequest authProviderId. */
                    public authProviderId: string;

                    /** CreateAuthProviderRequest authProvider. */
                    public authProvider?: (google.cloud.agentidentity.v1.IAuthProvider|null);

                    /** CreateAuthProviderRequest requestId. */
                    public requestId: string;

                    /**
                     * Creates a new CreateAuthProviderRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns CreateAuthProviderRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.ICreateAuthProviderRequest): google.cloud.agentidentity.v1.CreateAuthProviderRequest;

                    /**
                     * Encodes the specified CreateAuthProviderRequest message. Does not implicitly {@link google.cloud.agentidentity.v1.CreateAuthProviderRequest.verify|verify} messages.
                     * @param message CreateAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.ICreateAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified CreateAuthProviderRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.CreateAuthProviderRequest.verify|verify} messages.
                     * @param message CreateAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.ICreateAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a CreateAuthProviderRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns CreateAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.CreateAuthProviderRequest;

                    /**
                     * Decodes a CreateAuthProviderRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns CreateAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.CreateAuthProviderRequest;

                    /**
                     * Verifies a CreateAuthProviderRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a CreateAuthProviderRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns CreateAuthProviderRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.CreateAuthProviderRequest;

                    /**
                     * Creates a plain object from a CreateAuthProviderRequest message. Also converts values to other types if specified.
                     * @param message CreateAuthProviderRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.CreateAuthProviderRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this CreateAuthProviderRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for CreateAuthProviderRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an UpdateAuthProviderRequest. */
                interface IUpdateAuthProviderRequest {

                    /** UpdateAuthProviderRequest updateMask */
                    updateMask?: (google.protobuf.IFieldMask|null);

                    /** UpdateAuthProviderRequest authProvider */
                    authProvider?: (google.cloud.agentidentity.v1.IAuthProvider|null);

                    /** UpdateAuthProviderRequest requestId */
                    requestId?: (string|null);
                }

                /** Represents an UpdateAuthProviderRequest. */
                class UpdateAuthProviderRequest implements IUpdateAuthProviderRequest {

                    /**
                     * Constructs a new UpdateAuthProviderRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IUpdateAuthProviderRequest);

                    /** UpdateAuthProviderRequest updateMask. */
                    public updateMask?: (google.protobuf.IFieldMask|null);

                    /** UpdateAuthProviderRequest authProvider. */
                    public authProvider?: (google.cloud.agentidentity.v1.IAuthProvider|null);

                    /** UpdateAuthProviderRequest requestId. */
                    public requestId: string;

                    /**
                     * Creates a new UpdateAuthProviderRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns UpdateAuthProviderRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IUpdateAuthProviderRequest): google.cloud.agentidentity.v1.UpdateAuthProviderRequest;

                    /**
                     * Encodes the specified UpdateAuthProviderRequest message. Does not implicitly {@link google.cloud.agentidentity.v1.UpdateAuthProviderRequest.verify|verify} messages.
                     * @param message UpdateAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IUpdateAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified UpdateAuthProviderRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.UpdateAuthProviderRequest.verify|verify} messages.
                     * @param message UpdateAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IUpdateAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an UpdateAuthProviderRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns UpdateAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.UpdateAuthProviderRequest;

                    /**
                     * Decodes an UpdateAuthProviderRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns UpdateAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.UpdateAuthProviderRequest;

                    /**
                     * Verifies an UpdateAuthProviderRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an UpdateAuthProviderRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns UpdateAuthProviderRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.UpdateAuthProviderRequest;

                    /**
                     * Creates a plain object from an UpdateAuthProviderRequest message. Also converts values to other types if specified.
                     * @param message UpdateAuthProviderRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.UpdateAuthProviderRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this UpdateAuthProviderRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for UpdateAuthProviderRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a DeleteAuthProviderRequest. */
                interface IDeleteAuthProviderRequest {

                    /** DeleteAuthProviderRequest name */
                    name?: (string|null);

                    /** DeleteAuthProviderRequest requestId */
                    requestId?: (string|null);
                }

                /** Represents a DeleteAuthProviderRequest. */
                class DeleteAuthProviderRequest implements IDeleteAuthProviderRequest {

                    /**
                     * Constructs a new DeleteAuthProviderRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IDeleteAuthProviderRequest);

                    /** DeleteAuthProviderRequest name. */
                    public name: string;

                    /** DeleteAuthProviderRequest requestId. */
                    public requestId: string;

                    /**
                     * Creates a new DeleteAuthProviderRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns DeleteAuthProviderRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IDeleteAuthProviderRequest): google.cloud.agentidentity.v1.DeleteAuthProviderRequest;

                    /**
                     * Encodes the specified DeleteAuthProviderRequest message. Does not implicitly {@link google.cloud.agentidentity.v1.DeleteAuthProviderRequest.verify|verify} messages.
                     * @param message DeleteAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IDeleteAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified DeleteAuthProviderRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.DeleteAuthProviderRequest.verify|verify} messages.
                     * @param message DeleteAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IDeleteAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a DeleteAuthProviderRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns DeleteAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.DeleteAuthProviderRequest;

                    /**
                     * Decodes a DeleteAuthProviderRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns DeleteAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.DeleteAuthProviderRequest;

                    /**
                     * Verifies a DeleteAuthProviderRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a DeleteAuthProviderRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns DeleteAuthProviderRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.DeleteAuthProviderRequest;

                    /**
                     * Creates a plain object from a DeleteAuthProviderRequest message. Also converts values to other types if specified.
                     * @param message DeleteAuthProviderRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.DeleteAuthProviderRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this DeleteAuthProviderRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for DeleteAuthProviderRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an UndeleteAuthProviderRequest. */
                interface IUndeleteAuthProviderRequest {

                    /** UndeleteAuthProviderRequest name */
                    name?: (string|null);

                    /** UndeleteAuthProviderRequest requestId */
                    requestId?: (string|null);
                }

                /** Represents an UndeleteAuthProviderRequest. */
                class UndeleteAuthProviderRequest implements IUndeleteAuthProviderRequest {

                    /**
                     * Constructs a new UndeleteAuthProviderRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IUndeleteAuthProviderRequest);

                    /** UndeleteAuthProviderRequest name. */
                    public name: string;

                    /** UndeleteAuthProviderRequest requestId. */
                    public requestId: string;

                    /**
                     * Creates a new UndeleteAuthProviderRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns UndeleteAuthProviderRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IUndeleteAuthProviderRequest): google.cloud.agentidentity.v1.UndeleteAuthProviderRequest;

                    /**
                     * Encodes the specified UndeleteAuthProviderRequest message. Does not implicitly {@link google.cloud.agentidentity.v1.UndeleteAuthProviderRequest.verify|verify} messages.
                     * @param message UndeleteAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IUndeleteAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified UndeleteAuthProviderRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.UndeleteAuthProviderRequest.verify|verify} messages.
                     * @param message UndeleteAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IUndeleteAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an UndeleteAuthProviderRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns UndeleteAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.UndeleteAuthProviderRequest;

                    /**
                     * Decodes an UndeleteAuthProviderRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns UndeleteAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.UndeleteAuthProviderRequest;

                    /**
                     * Verifies an UndeleteAuthProviderRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an UndeleteAuthProviderRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns UndeleteAuthProviderRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.UndeleteAuthProviderRequest;

                    /**
                     * Creates a plain object from an UndeleteAuthProviderRequest message. Also converts values to other types if specified.
                     * @param message UndeleteAuthProviderRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.UndeleteAuthProviderRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this UndeleteAuthProviderRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for UndeleteAuthProviderRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an EnableAuthProviderRequest. */
                interface IEnableAuthProviderRequest {

                    /** EnableAuthProviderRequest name */
                    name?: (string|null);

                    /** EnableAuthProviderRequest requestId */
                    requestId?: (string|null);
                }

                /** Represents an EnableAuthProviderRequest. */
                class EnableAuthProviderRequest implements IEnableAuthProviderRequest {

                    /**
                     * Constructs a new EnableAuthProviderRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IEnableAuthProviderRequest);

                    /** EnableAuthProviderRequest name. */
                    public name: string;

                    /** EnableAuthProviderRequest requestId. */
                    public requestId: string;

                    /**
                     * Creates a new EnableAuthProviderRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns EnableAuthProviderRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IEnableAuthProviderRequest): google.cloud.agentidentity.v1.EnableAuthProviderRequest;

                    /**
                     * Encodes the specified EnableAuthProviderRequest message. Does not implicitly {@link google.cloud.agentidentity.v1.EnableAuthProviderRequest.verify|verify} messages.
                     * @param message EnableAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IEnableAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified EnableAuthProviderRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.EnableAuthProviderRequest.verify|verify} messages.
                     * @param message EnableAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IEnableAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an EnableAuthProviderRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns EnableAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.EnableAuthProviderRequest;

                    /**
                     * Decodes an EnableAuthProviderRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns EnableAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.EnableAuthProviderRequest;

                    /**
                     * Verifies an EnableAuthProviderRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an EnableAuthProviderRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns EnableAuthProviderRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.EnableAuthProviderRequest;

                    /**
                     * Creates a plain object from an EnableAuthProviderRequest message. Also converts values to other types if specified.
                     * @param message EnableAuthProviderRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.EnableAuthProviderRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this EnableAuthProviderRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for EnableAuthProviderRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a DisableAuthProviderRequest. */
                interface IDisableAuthProviderRequest {

                    /** DisableAuthProviderRequest name */
                    name?: (string|null);

                    /** DisableAuthProviderRequest requestId */
                    requestId?: (string|null);
                }

                /** Represents a DisableAuthProviderRequest. */
                class DisableAuthProviderRequest implements IDisableAuthProviderRequest {

                    /**
                     * Constructs a new DisableAuthProviderRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IDisableAuthProviderRequest);

                    /** DisableAuthProviderRequest name. */
                    public name: string;

                    /** DisableAuthProviderRequest requestId. */
                    public requestId: string;

                    /**
                     * Creates a new DisableAuthProviderRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns DisableAuthProviderRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IDisableAuthProviderRequest): google.cloud.agentidentity.v1.DisableAuthProviderRequest;

                    /**
                     * Encodes the specified DisableAuthProviderRequest message. Does not implicitly {@link google.cloud.agentidentity.v1.DisableAuthProviderRequest.verify|verify} messages.
                     * @param message DisableAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IDisableAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified DisableAuthProviderRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.DisableAuthProviderRequest.verify|verify} messages.
                     * @param message DisableAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IDisableAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a DisableAuthProviderRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns DisableAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.DisableAuthProviderRequest;

                    /**
                     * Decodes a DisableAuthProviderRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns DisableAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.DisableAuthProviderRequest;

                    /**
                     * Verifies a DisableAuthProviderRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a DisableAuthProviderRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns DisableAuthProviderRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.DisableAuthProviderRequest;

                    /**
                     * Creates a plain object from a DisableAuthProviderRequest message. Also converts values to other types if specified.
                     * @param message DisableAuthProviderRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.DisableAuthProviderRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this DisableAuthProviderRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for DisableAuthProviderRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an Authorization. */
                interface IAuthorization {

                    /** Authorization name */
                    name?: (string|null);

                    /** Authorization createTime */
                    createTime?: (google.protobuf.ITimestamp|null);

                    /** Authorization updateTime */
                    updateTime?: (google.protobuf.ITimestamp|null);

                    /** Authorization clientUserId */
                    clientUserId?: (string|null);

                    /** Authorization scopes */
                    scopes?: (string[]|null);

                    /** Authorization state */
                    state?: (google.cloud.agentidentity.v1.Authorization.State|keyof typeof google.cloud.agentidentity.v1.Authorization.State|null);
                }

                /** Represents an Authorization. */
                class Authorization implements IAuthorization {

                    /**
                     * Constructs a new Authorization.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IAuthorization);

                    /** Authorization name. */
                    public name: string;

                    /** Authorization createTime. */
                    public createTime?: (google.protobuf.ITimestamp|null);

                    /** Authorization updateTime. */
                    public updateTime?: (google.protobuf.ITimestamp|null);

                    /** Authorization clientUserId. */
                    public clientUserId: string;

                    /** Authorization scopes. */
                    public scopes: string[];

                    /** Authorization state. */
                    public state: (google.cloud.agentidentity.v1.Authorization.State|keyof typeof google.cloud.agentidentity.v1.Authorization.State);

                    /**
                     * Creates a new Authorization instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns Authorization instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IAuthorization): google.cloud.agentidentity.v1.Authorization;

                    /**
                     * Encodes the specified Authorization message. Does not implicitly {@link google.cloud.agentidentity.v1.Authorization.verify|verify} messages.
                     * @param message Authorization message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IAuthorization, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified Authorization message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.Authorization.verify|verify} messages.
                     * @param message Authorization message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IAuthorization, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an Authorization message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns Authorization
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.Authorization;

                    /**
                     * Decodes an Authorization message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns Authorization
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.Authorization;

                    /**
                     * Verifies an Authorization message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an Authorization message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns Authorization
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.Authorization;

                    /**
                     * Creates a plain object from an Authorization message. Also converts values to other types if specified.
                     * @param message Authorization
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.Authorization, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this Authorization to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for Authorization
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                namespace Authorization {

                    /** State enum. */
                    enum State {
                        STATE_UNSPECIFIED = 0,
                        ACTIVE = 1,
                        SUSPENDED = 2
                    }
                }

                /** Properties of a ListAuthorizationsRequest. */
                interface IListAuthorizationsRequest {

                    /** ListAuthorizationsRequest parent */
                    parent?: (string|null);

                    /** ListAuthorizationsRequest pageSize */
                    pageSize?: (number|null);

                    /** ListAuthorizationsRequest pageToken */
                    pageToken?: (string|null);

                    /** ListAuthorizationsRequest filter */
                    filter?: (string|null);

                    /** ListAuthorizationsRequest orderBy */
                    orderBy?: (string|null);
                }

                /** Represents a ListAuthorizationsRequest. */
                class ListAuthorizationsRequest implements IListAuthorizationsRequest {

                    /**
                     * Constructs a new ListAuthorizationsRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IListAuthorizationsRequest);

                    /** ListAuthorizationsRequest parent. */
                    public parent: string;

                    /** ListAuthorizationsRequest pageSize. */
                    public pageSize: number;

                    /** ListAuthorizationsRequest pageToken. */
                    public pageToken: string;

                    /** ListAuthorizationsRequest filter. */
                    public filter: string;

                    /** ListAuthorizationsRequest orderBy. */
                    public orderBy: string;

                    /**
                     * Creates a new ListAuthorizationsRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ListAuthorizationsRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IListAuthorizationsRequest): google.cloud.agentidentity.v1.ListAuthorizationsRequest;

                    /**
                     * Encodes the specified ListAuthorizationsRequest message. Does not implicitly {@link google.cloud.agentidentity.v1.ListAuthorizationsRequest.verify|verify} messages.
                     * @param message ListAuthorizationsRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IListAuthorizationsRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ListAuthorizationsRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.ListAuthorizationsRequest.verify|verify} messages.
                     * @param message ListAuthorizationsRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IListAuthorizationsRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ListAuthorizationsRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ListAuthorizationsRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.ListAuthorizationsRequest;

                    /**
                     * Decodes a ListAuthorizationsRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ListAuthorizationsRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.ListAuthorizationsRequest;

                    /**
                     * Verifies a ListAuthorizationsRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ListAuthorizationsRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ListAuthorizationsRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.ListAuthorizationsRequest;

                    /**
                     * Creates a plain object from a ListAuthorizationsRequest message. Also converts values to other types if specified.
                     * @param message ListAuthorizationsRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.ListAuthorizationsRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ListAuthorizationsRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ListAuthorizationsRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ListAuthorizationsResponse. */
                interface IListAuthorizationsResponse {

                    /** ListAuthorizationsResponse authorizations */
                    authorizations?: (google.cloud.agentidentity.v1.IAuthorization[]|null);

                    /** ListAuthorizationsResponse nextPageToken */
                    nextPageToken?: (string|null);

                    /** ListAuthorizationsResponse unreachable */
                    unreachable?: (string[]|null);
                }

                /** Represents a ListAuthorizationsResponse. */
                class ListAuthorizationsResponse implements IListAuthorizationsResponse {

                    /**
                     * Constructs a new ListAuthorizationsResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IListAuthorizationsResponse);

                    /** ListAuthorizationsResponse authorizations. */
                    public authorizations: google.cloud.agentidentity.v1.IAuthorization[];

                    /** ListAuthorizationsResponse nextPageToken. */
                    public nextPageToken: string;

                    /** ListAuthorizationsResponse unreachable. */
                    public unreachable: string[];

                    /**
                     * Creates a new ListAuthorizationsResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ListAuthorizationsResponse instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IListAuthorizationsResponse): google.cloud.agentidentity.v1.ListAuthorizationsResponse;

                    /**
                     * Encodes the specified ListAuthorizationsResponse message. Does not implicitly {@link google.cloud.agentidentity.v1.ListAuthorizationsResponse.verify|verify} messages.
                     * @param message ListAuthorizationsResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IListAuthorizationsResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ListAuthorizationsResponse message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.ListAuthorizationsResponse.verify|verify} messages.
                     * @param message ListAuthorizationsResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IListAuthorizationsResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ListAuthorizationsResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ListAuthorizationsResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.ListAuthorizationsResponse;

                    /**
                     * Decodes a ListAuthorizationsResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ListAuthorizationsResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.ListAuthorizationsResponse;

                    /**
                     * Verifies a ListAuthorizationsResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ListAuthorizationsResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ListAuthorizationsResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.ListAuthorizationsResponse;

                    /**
                     * Creates a plain object from a ListAuthorizationsResponse message. Also converts values to other types if specified.
                     * @param message ListAuthorizationsResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.ListAuthorizationsResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ListAuthorizationsResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ListAuthorizationsResponse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a GetAuthorizationRequest. */
                interface IGetAuthorizationRequest {

                    /** GetAuthorizationRequest name */
                    name?: (string|null);
                }

                /** Represents a GetAuthorizationRequest. */
                class GetAuthorizationRequest implements IGetAuthorizationRequest {

                    /**
                     * Constructs a new GetAuthorizationRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IGetAuthorizationRequest);

                    /** GetAuthorizationRequest name. */
                    public name: string;

                    /**
                     * Creates a new GetAuthorizationRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns GetAuthorizationRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IGetAuthorizationRequest): google.cloud.agentidentity.v1.GetAuthorizationRequest;

                    /**
                     * Encodes the specified GetAuthorizationRequest message. Does not implicitly {@link google.cloud.agentidentity.v1.GetAuthorizationRequest.verify|verify} messages.
                     * @param message GetAuthorizationRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IGetAuthorizationRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified GetAuthorizationRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.GetAuthorizationRequest.verify|verify} messages.
                     * @param message GetAuthorizationRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IGetAuthorizationRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a GetAuthorizationRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns GetAuthorizationRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.GetAuthorizationRequest;

                    /**
                     * Decodes a GetAuthorizationRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns GetAuthorizationRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.GetAuthorizationRequest;

                    /**
                     * Verifies a GetAuthorizationRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a GetAuthorizationRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns GetAuthorizationRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.GetAuthorizationRequest;

                    /**
                     * Creates a plain object from a GetAuthorizationRequest message. Also converts values to other types if specified.
                     * @param message GetAuthorizationRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.GetAuthorizationRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this GetAuthorizationRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for GetAuthorizationRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a DeleteAuthorizationRequest. */
                interface IDeleteAuthorizationRequest {

                    /** DeleteAuthorizationRequest name */
                    name?: (string|null);

                    /** DeleteAuthorizationRequest requestId */
                    requestId?: (string|null);
                }

                /** Represents a DeleteAuthorizationRequest. */
                class DeleteAuthorizationRequest implements IDeleteAuthorizationRequest {

                    /**
                     * Constructs a new DeleteAuthorizationRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IDeleteAuthorizationRequest);

                    /** DeleteAuthorizationRequest name. */
                    public name: string;

                    /** DeleteAuthorizationRequest requestId. */
                    public requestId: string;

                    /**
                     * Creates a new DeleteAuthorizationRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns DeleteAuthorizationRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IDeleteAuthorizationRequest): google.cloud.agentidentity.v1.DeleteAuthorizationRequest;

                    /**
                     * Encodes the specified DeleteAuthorizationRequest message. Does not implicitly {@link google.cloud.agentidentity.v1.DeleteAuthorizationRequest.verify|verify} messages.
                     * @param message DeleteAuthorizationRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IDeleteAuthorizationRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified DeleteAuthorizationRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.DeleteAuthorizationRequest.verify|verify} messages.
                     * @param message DeleteAuthorizationRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IDeleteAuthorizationRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a DeleteAuthorizationRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns DeleteAuthorizationRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.DeleteAuthorizationRequest;

                    /**
                     * Decodes a DeleteAuthorizationRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns DeleteAuthorizationRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.DeleteAuthorizationRequest;

                    /**
                     * Verifies a DeleteAuthorizationRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a DeleteAuthorizationRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns DeleteAuthorizationRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.DeleteAuthorizationRequest;

                    /**
                     * Creates a plain object from a DeleteAuthorizationRequest message. Also converts values to other types if specified.
                     * @param message DeleteAuthorizationRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.DeleteAuthorizationRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this DeleteAuthorizationRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for DeleteAuthorizationRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an AccessSummary. */
                interface IAccessSummary {

                    /** AccessSummary name */
                    name?: (string|null);

                    /** AccessSummary firstAccessTime */
                    firstAccessTime?: (google.protobuf.ITimestamp|null);

                    /** AccessSummary lastAccessTime */
                    lastAccessTime?: (google.protobuf.ITimestamp|null);

                    /** AccessSummary labels */
                    labels?: ({ [k: string]: string }|null);

                    /** AccessSummary userId */
                    userId?: (string|null);

                    /** AccessSummary workloadId */
                    workloadId?: (string|null);

                    /** AccessSummary tokenUrl */
                    tokenUrl?: (string|null);

                    /** AccessSummary scopes */
                    scopes?: (string[]|null);

                    /** AccessSummary authProvider */
                    authProvider?: (string|null);

                    /** AccessSummary purgeTime */
                    purgeTime?: (google.protobuf.ITimestamp|null);

                    /** AccessSummary authProviderType */
                    authProviderType?: (google.cloud.agentidentity.v1.AuthProviderType|keyof typeof google.cloud.agentidentity.v1.AuthProviderType|null);
                }

                /** Represents an AccessSummary. */
                class AccessSummary implements IAccessSummary {

                    /**
                     * Constructs a new AccessSummary.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IAccessSummary);

                    /** AccessSummary name. */
                    public name: string;

                    /** AccessSummary firstAccessTime. */
                    public firstAccessTime?: (google.protobuf.ITimestamp|null);

                    /** AccessSummary lastAccessTime. */
                    public lastAccessTime?: (google.protobuf.ITimestamp|null);

                    /** AccessSummary labels. */
                    public labels: { [k: string]: string };

                    /** AccessSummary userId. */
                    public userId: string;

                    /** AccessSummary workloadId. */
                    public workloadId: string;

                    /** AccessSummary tokenUrl. */
                    public tokenUrl: string;

                    /** AccessSummary scopes. */
                    public scopes: string[];

                    /** AccessSummary authProvider. */
                    public authProvider: string;

                    /** AccessSummary purgeTime. */
                    public purgeTime?: (google.protobuf.ITimestamp|null);

                    /** AccessSummary authProviderType. */
                    public authProviderType: (google.cloud.agentidentity.v1.AuthProviderType|keyof typeof google.cloud.agentidentity.v1.AuthProviderType);

                    /**
                     * Creates a new AccessSummary instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns AccessSummary instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IAccessSummary): google.cloud.agentidentity.v1.AccessSummary;

                    /**
                     * Encodes the specified AccessSummary message. Does not implicitly {@link google.cloud.agentidentity.v1.AccessSummary.verify|verify} messages.
                     * @param message AccessSummary message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IAccessSummary, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified AccessSummary message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.AccessSummary.verify|verify} messages.
                     * @param message AccessSummary message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IAccessSummary, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an AccessSummary message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns AccessSummary
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.AccessSummary;

                    /**
                     * Decodes an AccessSummary message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns AccessSummary
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.AccessSummary;

                    /**
                     * Verifies an AccessSummary message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an AccessSummary message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns AccessSummary
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.AccessSummary;

                    /**
                     * Creates a plain object from an AccessSummary message. Also converts values to other types if specified.
                     * @param message AccessSummary
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.AccessSummary, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this AccessSummary to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for AccessSummary
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ListAccessSummariesRequest. */
                interface IListAccessSummariesRequest {

                    /** ListAccessSummariesRequest parent */
                    parent?: (string|null);

                    /** ListAccessSummariesRequest pageSize */
                    pageSize?: (number|null);

                    /** ListAccessSummariesRequest pageToken */
                    pageToken?: (string|null);

                    /** ListAccessSummariesRequest filter */
                    filter?: (string|null);

                    /** ListAccessSummariesRequest orderBy */
                    orderBy?: (string|null);
                }

                /** Represents a ListAccessSummariesRequest. */
                class ListAccessSummariesRequest implements IListAccessSummariesRequest {

                    /**
                     * Constructs a new ListAccessSummariesRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IListAccessSummariesRequest);

                    /** ListAccessSummariesRequest parent. */
                    public parent: string;

                    /** ListAccessSummariesRequest pageSize. */
                    public pageSize: number;

                    /** ListAccessSummariesRequest pageToken. */
                    public pageToken: string;

                    /** ListAccessSummariesRequest filter. */
                    public filter: string;

                    /** ListAccessSummariesRequest orderBy. */
                    public orderBy: string;

                    /**
                     * Creates a new ListAccessSummariesRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ListAccessSummariesRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IListAccessSummariesRequest): google.cloud.agentidentity.v1.ListAccessSummariesRequest;

                    /**
                     * Encodes the specified ListAccessSummariesRequest message. Does not implicitly {@link google.cloud.agentidentity.v1.ListAccessSummariesRequest.verify|verify} messages.
                     * @param message ListAccessSummariesRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IListAccessSummariesRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ListAccessSummariesRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.ListAccessSummariesRequest.verify|verify} messages.
                     * @param message ListAccessSummariesRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IListAccessSummariesRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ListAccessSummariesRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ListAccessSummariesRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.ListAccessSummariesRequest;

                    /**
                     * Decodes a ListAccessSummariesRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ListAccessSummariesRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.ListAccessSummariesRequest;

                    /**
                     * Verifies a ListAccessSummariesRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ListAccessSummariesRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ListAccessSummariesRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.ListAccessSummariesRequest;

                    /**
                     * Creates a plain object from a ListAccessSummariesRequest message. Also converts values to other types if specified.
                     * @param message ListAccessSummariesRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.ListAccessSummariesRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ListAccessSummariesRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ListAccessSummariesRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ListAccessSummariesResponse. */
                interface IListAccessSummariesResponse {

                    /** ListAccessSummariesResponse accessSummaries */
                    accessSummaries?: (google.cloud.agentidentity.v1.IAccessSummary[]|null);

                    /** ListAccessSummariesResponse nextPageToken */
                    nextPageToken?: (string|null);

                    /** ListAccessSummariesResponse unreachable */
                    unreachable?: (string[]|null);
                }

                /** Represents a ListAccessSummariesResponse. */
                class ListAccessSummariesResponse implements IListAccessSummariesResponse {

                    /**
                     * Constructs a new ListAccessSummariesResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IListAccessSummariesResponse);

                    /** ListAccessSummariesResponse accessSummaries. */
                    public accessSummaries: google.cloud.agentidentity.v1.IAccessSummary[];

                    /** ListAccessSummariesResponse nextPageToken. */
                    public nextPageToken: string;

                    /** ListAccessSummariesResponse unreachable. */
                    public unreachable: string[];

                    /**
                     * Creates a new ListAccessSummariesResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ListAccessSummariesResponse instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IListAccessSummariesResponse): google.cloud.agentidentity.v1.ListAccessSummariesResponse;

                    /**
                     * Encodes the specified ListAccessSummariesResponse message. Does not implicitly {@link google.cloud.agentidentity.v1.ListAccessSummariesResponse.verify|verify} messages.
                     * @param message ListAccessSummariesResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IListAccessSummariesResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ListAccessSummariesResponse message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.ListAccessSummariesResponse.verify|verify} messages.
                     * @param message ListAccessSummariesResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IListAccessSummariesResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ListAccessSummariesResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ListAccessSummariesResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.ListAccessSummariesResponse;

                    /**
                     * Decodes a ListAccessSummariesResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ListAccessSummariesResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.ListAccessSummariesResponse;

                    /**
                     * Verifies a ListAccessSummariesResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ListAccessSummariesResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ListAccessSummariesResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.ListAccessSummariesResponse;

                    /**
                     * Creates a plain object from a ListAccessSummariesResponse message. Also converts values to other types if specified.
                     * @param message ListAccessSummariesResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.ListAccessSummariesResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ListAccessSummariesResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ListAccessSummariesResponse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a GetAccessSummaryRequest. */
                interface IGetAccessSummaryRequest {

                    /** GetAccessSummaryRequest name */
                    name?: (string|null);
                }

                /** Represents a GetAccessSummaryRequest. */
                class GetAccessSummaryRequest implements IGetAccessSummaryRequest {

                    /**
                     * Constructs a new GetAccessSummaryRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IGetAccessSummaryRequest);

                    /** GetAccessSummaryRequest name. */
                    public name: string;

                    /**
                     * Creates a new GetAccessSummaryRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns GetAccessSummaryRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IGetAccessSummaryRequest): google.cloud.agentidentity.v1.GetAccessSummaryRequest;

                    /**
                     * Encodes the specified GetAccessSummaryRequest message. Does not implicitly {@link google.cloud.agentidentity.v1.GetAccessSummaryRequest.verify|verify} messages.
                     * @param message GetAccessSummaryRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IGetAccessSummaryRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified GetAccessSummaryRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.GetAccessSummaryRequest.verify|verify} messages.
                     * @param message GetAccessSummaryRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IGetAccessSummaryRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a GetAccessSummaryRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns GetAccessSummaryRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.GetAccessSummaryRequest;

                    /**
                     * Decodes a GetAccessSummaryRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns GetAccessSummaryRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.GetAccessSummaryRequest;

                    /**
                     * Verifies a GetAccessSummaryRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a GetAccessSummaryRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns GetAccessSummaryRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.GetAccessSummaryRequest;

                    /**
                     * Creates a plain object from a GetAccessSummaryRequest message. Also converts values to other types if specified.
                     * @param message GetAccessSummaryRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.GetAccessSummaryRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this GetAccessSummaryRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for GetAccessSummaryRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a QueryAuthProvidersRequest. */
                interface IQueryAuthProvidersRequest {

                    /** QueryAuthProvidersRequest parent */
                    parent?: (string|null);

                    /** QueryAuthProvidersRequest workloadId */
                    workloadId?: (string|null);

                    /** QueryAuthProvidersRequest pageSize */
                    pageSize?: (number|null);

                    /** QueryAuthProvidersRequest pageToken */
                    pageToken?: (string|null);
                }

                /** Represents a QueryAuthProvidersRequest. */
                class QueryAuthProvidersRequest implements IQueryAuthProvidersRequest {

                    /**
                     * Constructs a new QueryAuthProvidersRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IQueryAuthProvidersRequest);

                    /** QueryAuthProvidersRequest parent. */
                    public parent: string;

                    /** QueryAuthProvidersRequest workloadId. */
                    public workloadId: string;

                    /** QueryAuthProvidersRequest pageSize. */
                    public pageSize: number;

                    /** QueryAuthProvidersRequest pageToken. */
                    public pageToken: string;

                    /**
                     * Creates a new QueryAuthProvidersRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns QueryAuthProvidersRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IQueryAuthProvidersRequest): google.cloud.agentidentity.v1.QueryAuthProvidersRequest;

                    /**
                     * Encodes the specified QueryAuthProvidersRequest message. Does not implicitly {@link google.cloud.agentidentity.v1.QueryAuthProvidersRequest.verify|verify} messages.
                     * @param message QueryAuthProvidersRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IQueryAuthProvidersRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified QueryAuthProvidersRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.QueryAuthProvidersRequest.verify|verify} messages.
                     * @param message QueryAuthProvidersRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IQueryAuthProvidersRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a QueryAuthProvidersRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns QueryAuthProvidersRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.QueryAuthProvidersRequest;

                    /**
                     * Decodes a QueryAuthProvidersRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns QueryAuthProvidersRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.QueryAuthProvidersRequest;

                    /**
                     * Verifies a QueryAuthProvidersRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a QueryAuthProvidersRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns QueryAuthProvidersRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.QueryAuthProvidersRequest;

                    /**
                     * Creates a plain object from a QueryAuthProvidersRequest message. Also converts values to other types if specified.
                     * @param message QueryAuthProvidersRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.QueryAuthProvidersRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this QueryAuthProvidersRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for QueryAuthProvidersRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a QueryAuthProvidersResponse. */
                interface IQueryAuthProvidersResponse {

                    /** QueryAuthProvidersResponse authProviderNames */
                    authProviderNames?: (string[]|null);

                    /** QueryAuthProvidersResponse nextPageToken */
                    nextPageToken?: (string|null);
                }

                /** Represents a QueryAuthProvidersResponse. */
                class QueryAuthProvidersResponse implements IQueryAuthProvidersResponse {

                    /**
                     * Constructs a new QueryAuthProvidersResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IQueryAuthProvidersResponse);

                    /** QueryAuthProvidersResponse authProviderNames. */
                    public authProviderNames: string[];

                    /** QueryAuthProvidersResponse nextPageToken. */
                    public nextPageToken: string;

                    /**
                     * Creates a new QueryAuthProvidersResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns QueryAuthProvidersResponse instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IQueryAuthProvidersResponse): google.cloud.agentidentity.v1.QueryAuthProvidersResponse;

                    /**
                     * Encodes the specified QueryAuthProvidersResponse message. Does not implicitly {@link google.cloud.agentidentity.v1.QueryAuthProvidersResponse.verify|verify} messages.
                     * @param message QueryAuthProvidersResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IQueryAuthProvidersResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified QueryAuthProvidersResponse message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.QueryAuthProvidersResponse.verify|verify} messages.
                     * @param message QueryAuthProvidersResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IQueryAuthProvidersResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a QueryAuthProvidersResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns QueryAuthProvidersResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.QueryAuthProvidersResponse;

                    /**
                     * Decodes a QueryAuthProvidersResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns QueryAuthProvidersResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.QueryAuthProvidersResponse;

                    /**
                     * Verifies a QueryAuthProvidersResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a QueryAuthProvidersResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns QueryAuthProvidersResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.QueryAuthProvidersResponse;

                    /**
                     * Creates a plain object from a QueryAuthProvidersResponse message. Also converts values to other types if specified.
                     * @param message QueryAuthProvidersResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.QueryAuthProvidersResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this QueryAuthProvidersResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for QueryAuthProvidersResponse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a QueryWorkloadsRequest. */
                interface IQueryWorkloadsRequest {

                    /** QueryWorkloadsRequest name */
                    name?: (string|null);

                    /** QueryWorkloadsRequest pageSize */
                    pageSize?: (number|null);

                    /** QueryWorkloadsRequest pageToken */
                    pageToken?: (string|null);
                }

                /** Represents a QueryWorkloadsRequest. */
                class QueryWorkloadsRequest implements IQueryWorkloadsRequest {

                    /**
                     * Constructs a new QueryWorkloadsRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IQueryWorkloadsRequest);

                    /** QueryWorkloadsRequest name. */
                    public name: string;

                    /** QueryWorkloadsRequest pageSize. */
                    public pageSize: number;

                    /** QueryWorkloadsRequest pageToken. */
                    public pageToken: string;

                    /**
                     * Creates a new QueryWorkloadsRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns QueryWorkloadsRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IQueryWorkloadsRequest): google.cloud.agentidentity.v1.QueryWorkloadsRequest;

                    /**
                     * Encodes the specified QueryWorkloadsRequest message. Does not implicitly {@link google.cloud.agentidentity.v1.QueryWorkloadsRequest.verify|verify} messages.
                     * @param message QueryWorkloadsRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IQueryWorkloadsRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified QueryWorkloadsRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.QueryWorkloadsRequest.verify|verify} messages.
                     * @param message QueryWorkloadsRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IQueryWorkloadsRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a QueryWorkloadsRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns QueryWorkloadsRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.QueryWorkloadsRequest;

                    /**
                     * Decodes a QueryWorkloadsRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns QueryWorkloadsRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.QueryWorkloadsRequest;

                    /**
                     * Verifies a QueryWorkloadsRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a QueryWorkloadsRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns QueryWorkloadsRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.QueryWorkloadsRequest;

                    /**
                     * Creates a plain object from a QueryWorkloadsRequest message. Also converts values to other types if specified.
                     * @param message QueryWorkloadsRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.QueryWorkloadsRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this QueryWorkloadsRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for QueryWorkloadsRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a QueryWorkloadsResponse. */
                interface IQueryWorkloadsResponse {

                    /** QueryWorkloadsResponse workloadIds */
                    workloadIds?: (string[]|null);

                    /** QueryWorkloadsResponse nextPageToken */
                    nextPageToken?: (string|null);
                }

                /** Represents a QueryWorkloadsResponse. */
                class QueryWorkloadsResponse implements IQueryWorkloadsResponse {

                    /**
                     * Constructs a new QueryWorkloadsResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IQueryWorkloadsResponse);

                    /** QueryWorkloadsResponse workloadIds. */
                    public workloadIds: string[];

                    /** QueryWorkloadsResponse nextPageToken. */
                    public nextPageToken: string;

                    /**
                     * Creates a new QueryWorkloadsResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns QueryWorkloadsResponse instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IQueryWorkloadsResponse): google.cloud.agentidentity.v1.QueryWorkloadsResponse;

                    /**
                     * Encodes the specified QueryWorkloadsResponse message. Does not implicitly {@link google.cloud.agentidentity.v1.QueryWorkloadsResponse.verify|verify} messages.
                     * @param message QueryWorkloadsResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IQueryWorkloadsResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified QueryWorkloadsResponse message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.QueryWorkloadsResponse.verify|verify} messages.
                     * @param message QueryWorkloadsResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IQueryWorkloadsResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a QueryWorkloadsResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns QueryWorkloadsResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.QueryWorkloadsResponse;

                    /**
                     * Decodes a QueryWorkloadsResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns QueryWorkloadsResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.QueryWorkloadsResponse;

                    /**
                     * Verifies a QueryWorkloadsResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a QueryWorkloadsResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns QueryWorkloadsResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.QueryWorkloadsResponse;

                    /**
                     * Creates a plain object from a QueryWorkloadsResponse message. Also converts values to other types if specified.
                     * @param message QueryWorkloadsResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.QueryWorkloadsResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this QueryWorkloadsResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for QueryWorkloadsResponse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a RevokeAuthorizationRequest. */
                interface IRevokeAuthorizationRequest {

                    /** RevokeAuthorizationRequest name */
                    name?: (string|null);

                    /** RevokeAuthorizationRequest userId */
                    userId?: (string|null);
                }

                /** Represents a RevokeAuthorizationRequest. */
                class RevokeAuthorizationRequest implements IRevokeAuthorizationRequest {

                    /**
                     * Constructs a new RevokeAuthorizationRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IRevokeAuthorizationRequest);

                    /** RevokeAuthorizationRequest name. */
                    public name: string;

                    /** RevokeAuthorizationRequest userId. */
                    public userId: string;

                    /**
                     * Creates a new RevokeAuthorizationRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns RevokeAuthorizationRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IRevokeAuthorizationRequest): google.cloud.agentidentity.v1.RevokeAuthorizationRequest;

                    /**
                     * Encodes the specified RevokeAuthorizationRequest message. Does not implicitly {@link google.cloud.agentidentity.v1.RevokeAuthorizationRequest.verify|verify} messages.
                     * @param message RevokeAuthorizationRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IRevokeAuthorizationRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified RevokeAuthorizationRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.RevokeAuthorizationRequest.verify|verify} messages.
                     * @param message RevokeAuthorizationRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IRevokeAuthorizationRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a RevokeAuthorizationRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns RevokeAuthorizationRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.RevokeAuthorizationRequest;

                    /**
                     * Decodes a RevokeAuthorizationRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns RevokeAuthorizationRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.RevokeAuthorizationRequest;

                    /**
                     * Verifies a RevokeAuthorizationRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a RevokeAuthorizationRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns RevokeAuthorizationRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.RevokeAuthorizationRequest;

                    /**
                     * Creates a plain object from a RevokeAuthorizationRequest message. Also converts values to other types if specified.
                     * @param message RevokeAuthorizationRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.RevokeAuthorizationRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this RevokeAuthorizationRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for RevokeAuthorizationRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a RevokeAuthorizationResponse. */
                interface IRevokeAuthorizationResponse {
                }

                /** Represents a RevokeAuthorizationResponse. */
                class RevokeAuthorizationResponse implements IRevokeAuthorizationResponse {

                    /**
                     * Constructs a new RevokeAuthorizationResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1.IRevokeAuthorizationResponse);

                    /**
                     * Creates a new RevokeAuthorizationResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns RevokeAuthorizationResponse instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1.IRevokeAuthorizationResponse): google.cloud.agentidentity.v1.RevokeAuthorizationResponse;

                    /**
                     * Encodes the specified RevokeAuthorizationResponse message. Does not implicitly {@link google.cloud.agentidentity.v1.RevokeAuthorizationResponse.verify|verify} messages.
                     * @param message RevokeAuthorizationResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1.IRevokeAuthorizationResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified RevokeAuthorizationResponse message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1.RevokeAuthorizationResponse.verify|verify} messages.
                     * @param message RevokeAuthorizationResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1.IRevokeAuthorizationResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a RevokeAuthorizationResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns RevokeAuthorizationResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1.RevokeAuthorizationResponse;

                    /**
                     * Decodes a RevokeAuthorizationResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns RevokeAuthorizationResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1.RevokeAuthorizationResponse;

                    /**
                     * Verifies a RevokeAuthorizationResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a RevokeAuthorizationResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns RevokeAuthorizationResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1.RevokeAuthorizationResponse;

                    /**
                     * Creates a plain object from a RevokeAuthorizationResponse message. Also converts values to other types if specified.
                     * @param message RevokeAuthorizationResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1.RevokeAuthorizationResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this RevokeAuthorizationResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for RevokeAuthorizationResponse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }
            }

            /** Namespace v1beta. */
            namespace v1beta {

                /** Represents an AuthProviderService */
                class AuthProviderService extends $protobuf.rpc.Service {

                    /**
                     * Constructs a new AuthProviderService service.
                     * @param rpcImpl RPC implementation
                     * @param [requestDelimited=false] Whether requests are length-delimited
                     * @param [responseDelimited=false] Whether responses are length-delimited
                     */
                    constructor(rpcImpl: $protobuf.RPCImpl, requestDelimited?: boolean, responseDelimited?: boolean);

                    /**
                     * Creates new AuthProviderService service using the specified rpc implementation.
                     * @param rpcImpl RPC implementation
                     * @param [requestDelimited=false] Whether requests are length-delimited
                     * @param [responseDelimited=false] Whether responses are length-delimited
                     * @returns RPC service. Useful where requests and/or responses are streamed.
                     */
                    public static create(rpcImpl: $protobuf.RPCImpl, requestDelimited?: boolean, responseDelimited?: boolean): AuthProviderService;

                    /**
                     * Calls ListAuthProviders.
                     * @param request ListAuthProvidersRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and ListAuthProvidersResponse
                     */
                    public listAuthProviders(request: google.cloud.agentidentity.v1beta.IListAuthProvidersRequest, callback: google.cloud.agentidentity.v1beta.AuthProviderService.ListAuthProvidersCallback): void;

                    /**
                     * Calls ListAuthProviders.
                     * @param request ListAuthProvidersRequest message or plain object
                     * @returns Promise
                     */
                    public listAuthProviders(request: google.cloud.agentidentity.v1beta.IListAuthProvidersRequest): Promise<google.cloud.agentidentity.v1beta.ListAuthProvidersResponse>;

                    /**
                     * Calls GetAuthProvider.
                     * @param request GetAuthProviderRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and AuthProvider
                     */
                    public getAuthProvider(request: google.cloud.agentidentity.v1beta.IGetAuthProviderRequest, callback: google.cloud.agentidentity.v1beta.AuthProviderService.GetAuthProviderCallback): void;

                    /**
                     * Calls GetAuthProvider.
                     * @param request GetAuthProviderRequest message or plain object
                     * @returns Promise
                     */
                    public getAuthProvider(request: google.cloud.agentidentity.v1beta.IGetAuthProviderRequest): Promise<google.cloud.agentidentity.v1beta.AuthProvider>;

                    /**
                     * Calls CreateAuthProvider.
                     * @param request CreateAuthProviderRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and AuthProvider
                     */
                    public createAuthProvider(request: google.cloud.agentidentity.v1beta.ICreateAuthProviderRequest, callback: google.cloud.agentidentity.v1beta.AuthProviderService.CreateAuthProviderCallback): void;

                    /**
                     * Calls CreateAuthProvider.
                     * @param request CreateAuthProviderRequest message or plain object
                     * @returns Promise
                     */
                    public createAuthProvider(request: google.cloud.agentidentity.v1beta.ICreateAuthProviderRequest): Promise<google.cloud.agentidentity.v1beta.AuthProvider>;

                    /**
                     * Calls UpdateAuthProvider.
                     * @param request UpdateAuthProviderRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and AuthProvider
                     */
                    public updateAuthProvider(request: google.cloud.agentidentity.v1beta.IUpdateAuthProviderRequest, callback: google.cloud.agentidentity.v1beta.AuthProviderService.UpdateAuthProviderCallback): void;

                    /**
                     * Calls UpdateAuthProvider.
                     * @param request UpdateAuthProviderRequest message or plain object
                     * @returns Promise
                     */
                    public updateAuthProvider(request: google.cloud.agentidentity.v1beta.IUpdateAuthProviderRequest): Promise<google.cloud.agentidentity.v1beta.AuthProvider>;

                    /**
                     * Calls DeleteAuthProvider.
                     * @param request DeleteAuthProviderRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and Empty
                     */
                    public deleteAuthProvider(request: google.cloud.agentidentity.v1beta.IDeleteAuthProviderRequest, callback: google.cloud.agentidentity.v1beta.AuthProviderService.DeleteAuthProviderCallback): void;

                    /**
                     * Calls DeleteAuthProvider.
                     * @param request DeleteAuthProviderRequest message or plain object
                     * @returns Promise
                     */
                    public deleteAuthProvider(request: google.cloud.agentidentity.v1beta.IDeleteAuthProviderRequest): Promise<google.protobuf.Empty>;

                    /**
                     * Calls UndeleteAuthProvider.
                     * @param request UndeleteAuthProviderRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and AuthProvider
                     */
                    public undeleteAuthProvider(request: google.cloud.agentidentity.v1beta.IUndeleteAuthProviderRequest, callback: google.cloud.agentidentity.v1beta.AuthProviderService.UndeleteAuthProviderCallback): void;

                    /**
                     * Calls UndeleteAuthProvider.
                     * @param request UndeleteAuthProviderRequest message or plain object
                     * @returns Promise
                     */
                    public undeleteAuthProvider(request: google.cloud.agentidentity.v1beta.IUndeleteAuthProviderRequest): Promise<google.cloud.agentidentity.v1beta.AuthProvider>;

                    /**
                     * Calls QueryAuthProviders.
                     * @param request QueryAuthProvidersRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and QueryAuthProvidersResponse
                     */
                    public queryAuthProviders(request: google.cloud.agentidentity.v1beta.IQueryAuthProvidersRequest, callback: google.cloud.agentidentity.v1beta.AuthProviderService.QueryAuthProvidersCallback): void;

                    /**
                     * Calls QueryAuthProviders.
                     * @param request QueryAuthProvidersRequest message or plain object
                     * @returns Promise
                     */
                    public queryAuthProviders(request: google.cloud.agentidentity.v1beta.IQueryAuthProvidersRequest): Promise<google.cloud.agentidentity.v1beta.QueryAuthProvidersResponse>;

                    /**
                     * Calls QueryWorkloads.
                     * @param request QueryWorkloadsRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and QueryWorkloadsResponse
                     */
                    public queryWorkloads(request: google.cloud.agentidentity.v1beta.IQueryWorkloadsRequest, callback: google.cloud.agentidentity.v1beta.AuthProviderService.QueryWorkloadsCallback): void;

                    /**
                     * Calls QueryWorkloads.
                     * @param request QueryWorkloadsRequest message or plain object
                     * @returns Promise
                     */
                    public queryWorkloads(request: google.cloud.agentidentity.v1beta.IQueryWorkloadsRequest): Promise<google.cloud.agentidentity.v1beta.QueryWorkloadsResponse>;

                    /**
                     * Calls ListAuthorizations.
                     * @param request ListAuthorizationsRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and ListAuthorizationsResponse
                     */
                    public listAuthorizations(request: google.cloud.agentidentity.v1beta.IListAuthorizationsRequest, callback: google.cloud.agentidentity.v1beta.AuthProviderService.ListAuthorizationsCallback): void;

                    /**
                     * Calls ListAuthorizations.
                     * @param request ListAuthorizationsRequest message or plain object
                     * @returns Promise
                     */
                    public listAuthorizations(request: google.cloud.agentidentity.v1beta.IListAuthorizationsRequest): Promise<google.cloud.agentidentity.v1beta.ListAuthorizationsResponse>;

                    /**
                     * Calls GetAuthorization.
                     * @param request GetAuthorizationRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and Authorization
                     */
                    public getAuthorization(request: google.cloud.agentidentity.v1beta.IGetAuthorizationRequest, callback: google.cloud.agentidentity.v1beta.AuthProviderService.GetAuthorizationCallback): void;

                    /**
                     * Calls GetAuthorization.
                     * @param request GetAuthorizationRequest message or plain object
                     * @returns Promise
                     */
                    public getAuthorization(request: google.cloud.agentidentity.v1beta.IGetAuthorizationRequest): Promise<google.cloud.agentidentity.v1beta.Authorization>;

                    /**
                     * Calls DeleteAuthorization.
                     * @param request DeleteAuthorizationRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and Empty
                     */
                    public deleteAuthorization(request: google.cloud.agentidentity.v1beta.IDeleteAuthorizationRequest, callback: google.cloud.agentidentity.v1beta.AuthProviderService.DeleteAuthorizationCallback): void;

                    /**
                     * Calls DeleteAuthorization.
                     * @param request DeleteAuthorizationRequest message or plain object
                     * @returns Promise
                     */
                    public deleteAuthorization(request: google.cloud.agentidentity.v1beta.IDeleteAuthorizationRequest): Promise<google.protobuf.Empty>;

                    /**
                     * Calls ListAccessSummaries.
                     * @param request ListAccessSummariesRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and ListAccessSummariesResponse
                     */
                    public listAccessSummaries(request: google.cloud.agentidentity.v1beta.IListAccessSummariesRequest, callback: google.cloud.agentidentity.v1beta.AuthProviderService.ListAccessSummariesCallback): void;

                    /**
                     * Calls ListAccessSummaries.
                     * @param request ListAccessSummariesRequest message or plain object
                     * @returns Promise
                     */
                    public listAccessSummaries(request: google.cloud.agentidentity.v1beta.IListAccessSummariesRequest): Promise<google.cloud.agentidentity.v1beta.ListAccessSummariesResponse>;

                    /**
                     * Calls GetAccessSummary.
                     * @param request GetAccessSummaryRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and AccessSummary
                     */
                    public getAccessSummary(request: google.cloud.agentidentity.v1beta.IGetAccessSummaryRequest, callback: google.cloud.agentidentity.v1beta.AuthProviderService.GetAccessSummaryCallback): void;

                    /**
                     * Calls GetAccessSummary.
                     * @param request GetAccessSummaryRequest message or plain object
                     * @returns Promise
                     */
                    public getAccessSummary(request: google.cloud.agentidentity.v1beta.IGetAccessSummaryRequest): Promise<google.cloud.agentidentity.v1beta.AccessSummary>;

                    /**
                     * Calls RevokeAuthorization.
                     * @param request RevokeAuthorizationRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and RevokeAuthorizationResponse
                     */
                    public revokeAuthorization(request: google.cloud.agentidentity.v1beta.IRevokeAuthorizationRequest, callback: google.cloud.agentidentity.v1beta.AuthProviderService.RevokeAuthorizationCallback): void;

                    /**
                     * Calls RevokeAuthorization.
                     * @param request RevokeAuthorizationRequest message or plain object
                     * @returns Promise
                     */
                    public revokeAuthorization(request: google.cloud.agentidentity.v1beta.IRevokeAuthorizationRequest): Promise<google.cloud.agentidentity.v1beta.RevokeAuthorizationResponse>;

                    /**
                     * Calls EnableAuthProvider.
                     * @param request EnableAuthProviderRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and AuthProvider
                     */
                    public enableAuthProvider(request: google.cloud.agentidentity.v1beta.IEnableAuthProviderRequest, callback: google.cloud.agentidentity.v1beta.AuthProviderService.EnableAuthProviderCallback): void;

                    /**
                     * Calls EnableAuthProvider.
                     * @param request EnableAuthProviderRequest message or plain object
                     * @returns Promise
                     */
                    public enableAuthProvider(request: google.cloud.agentidentity.v1beta.IEnableAuthProviderRequest): Promise<google.cloud.agentidentity.v1beta.AuthProvider>;

                    /**
                     * Calls DisableAuthProvider.
                     * @param request DisableAuthProviderRequest message or plain object
                     * @param callback Node-style callback called with the error, if any, and AuthProvider
                     */
                    public disableAuthProvider(request: google.cloud.agentidentity.v1beta.IDisableAuthProviderRequest, callback: google.cloud.agentidentity.v1beta.AuthProviderService.DisableAuthProviderCallback): void;

                    /**
                     * Calls DisableAuthProvider.
                     * @param request DisableAuthProviderRequest message or plain object
                     * @returns Promise
                     */
                    public disableAuthProvider(request: google.cloud.agentidentity.v1beta.IDisableAuthProviderRequest): Promise<google.cloud.agentidentity.v1beta.AuthProvider>;
                }

                namespace AuthProviderService {

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1beta.AuthProviderService|listAuthProviders}.
                     * @param error Error, if any
                     * @param [response] ListAuthProvidersResponse
                     */
                    type ListAuthProvidersCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1beta.ListAuthProvidersResponse) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1beta.AuthProviderService|getAuthProvider}.
                     * @param error Error, if any
                     * @param [response] AuthProvider
                     */
                    type GetAuthProviderCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1beta.AuthProvider) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1beta.AuthProviderService|createAuthProvider}.
                     * @param error Error, if any
                     * @param [response] AuthProvider
                     */
                    type CreateAuthProviderCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1beta.AuthProvider) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1beta.AuthProviderService|updateAuthProvider}.
                     * @param error Error, if any
                     * @param [response] AuthProvider
                     */
                    type UpdateAuthProviderCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1beta.AuthProvider) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1beta.AuthProviderService|deleteAuthProvider}.
                     * @param error Error, if any
                     * @param [response] Empty
                     */
                    type DeleteAuthProviderCallback = (error: (Error|null), response?: google.protobuf.Empty) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1beta.AuthProviderService|undeleteAuthProvider}.
                     * @param error Error, if any
                     * @param [response] AuthProvider
                     */
                    type UndeleteAuthProviderCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1beta.AuthProvider) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1beta.AuthProviderService|queryAuthProviders}.
                     * @param error Error, if any
                     * @param [response] QueryAuthProvidersResponse
                     */
                    type QueryAuthProvidersCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1beta.QueryAuthProvidersResponse) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1beta.AuthProviderService|queryWorkloads}.
                     * @param error Error, if any
                     * @param [response] QueryWorkloadsResponse
                     */
                    type QueryWorkloadsCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1beta.QueryWorkloadsResponse) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1beta.AuthProviderService|listAuthorizations}.
                     * @param error Error, if any
                     * @param [response] ListAuthorizationsResponse
                     */
                    type ListAuthorizationsCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1beta.ListAuthorizationsResponse) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1beta.AuthProviderService|getAuthorization}.
                     * @param error Error, if any
                     * @param [response] Authorization
                     */
                    type GetAuthorizationCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1beta.Authorization) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1beta.AuthProviderService|deleteAuthorization}.
                     * @param error Error, if any
                     * @param [response] Empty
                     */
                    type DeleteAuthorizationCallback = (error: (Error|null), response?: google.protobuf.Empty) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1beta.AuthProviderService|listAccessSummaries}.
                     * @param error Error, if any
                     * @param [response] ListAccessSummariesResponse
                     */
                    type ListAccessSummariesCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1beta.ListAccessSummariesResponse) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1beta.AuthProviderService|getAccessSummary}.
                     * @param error Error, if any
                     * @param [response] AccessSummary
                     */
                    type GetAccessSummaryCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1beta.AccessSummary) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1beta.AuthProviderService|revokeAuthorization}.
                     * @param error Error, if any
                     * @param [response] RevokeAuthorizationResponse
                     */
                    type RevokeAuthorizationCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1beta.RevokeAuthorizationResponse) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1beta.AuthProviderService|enableAuthProvider}.
                     * @param error Error, if any
                     * @param [response] AuthProvider
                     */
                    type EnableAuthProviderCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1beta.AuthProvider) => void;

                    /**
                     * Callback as used by {@link google.cloud.agentidentity.v1beta.AuthProviderService|disableAuthProvider}.
                     * @param error Error, if any
                     * @param [response] AuthProvider
                     */
                    type DisableAuthProviderCallback = (error: (Error|null), response?: google.cloud.agentidentity.v1beta.AuthProvider) => void;
                }

                /** AuthProviderType enum. */
                enum AuthProviderType {
                    AUTH_PROVIDER_TYPE_UNSPECIFIED = 0,
                    AUTH_PROVIDER_TYPE_THREE_LEGGED_OAUTH = 1,
                    AUTH_PROVIDER_TYPE_TWO_LEGGED_OAUTH = 2,
                    AUTH_PROVIDER_TYPE_API_KEY = 3,
                    AUTH_PROVIDER_TYPE_GEMINI_ENTERPRISE = 4
                }

                /** Properties of an AuthProvider. */
                interface IAuthProvider {

                    /** AuthProvider name */
                    name?: (string|null);

                    /** AuthProvider createTime */
                    createTime?: (google.protobuf.ITimestamp|null);

                    /** AuthProvider updateTime */
                    updateTime?: (google.protobuf.ITimestamp|null);

                    /** AuthProvider labels */
                    labels?: ({ [k: string]: string }|null);

                    /** AuthProvider authProviderTypeParams */
                    authProviderTypeParams?: (google.cloud.agentidentity.v1beta.AuthProvider.IAuthProviderTypeParams|null);

                    /** AuthProvider allowedScopes */
                    allowedScopes?: (string[]|null);

                    /** AuthProvider blockedScopes */
                    blockedScopes?: (string[]|null);

                    /** AuthProvider description */
                    description?: (string|null);

                    /** AuthProvider deleted */
                    deleted?: (boolean|null);

                    /** AuthProvider expireTime */
                    expireTime?: (google.protobuf.ITimestamp|null);

                    /** AuthProvider state */
                    state?: (google.cloud.agentidentity.v1beta.AuthProvider.State|keyof typeof google.cloud.agentidentity.v1beta.AuthProvider.State|null);

                    /** AuthProvider workloadIds */
                    workloadIds?: (string[]|null);

                    /** AuthProvider policyMember */
                    policyMember?: (google.iam.v1.IResourcePolicyMember|null);
                }

                /** Represents an AuthProvider. */
                class AuthProvider implements IAuthProvider {

                    /**
                     * Constructs a new AuthProvider.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IAuthProvider);

                    /** AuthProvider name. */
                    public name: string;

                    /** AuthProvider createTime. */
                    public createTime?: (google.protobuf.ITimestamp|null);

                    /** AuthProvider updateTime. */
                    public updateTime?: (google.protobuf.ITimestamp|null);

                    /** AuthProvider labels. */
                    public labels: { [k: string]: string };

                    /** AuthProvider authProviderTypeParams. */
                    public authProviderTypeParams?: (google.cloud.agentidentity.v1beta.AuthProvider.IAuthProviderTypeParams|null);

                    /** AuthProvider allowedScopes. */
                    public allowedScopes: string[];

                    /** AuthProvider blockedScopes. */
                    public blockedScopes: string[];

                    /** AuthProvider description. */
                    public description: string;

                    /** AuthProvider deleted. */
                    public deleted: boolean;

                    /** AuthProvider expireTime. */
                    public expireTime?: (google.protobuf.ITimestamp|null);

                    /** AuthProvider state. */
                    public state: (google.cloud.agentidentity.v1beta.AuthProvider.State|keyof typeof google.cloud.agentidentity.v1beta.AuthProvider.State);

                    /** AuthProvider workloadIds. */
                    public workloadIds: string[];

                    /** AuthProvider policyMember. */
                    public policyMember?: (google.iam.v1.IResourcePolicyMember|null);

                    /**
                     * Creates a new AuthProvider instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns AuthProvider instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IAuthProvider): google.cloud.agentidentity.v1beta.AuthProvider;

                    /**
                     * Encodes the specified AuthProvider message. Does not implicitly {@link google.cloud.agentidentity.v1beta.AuthProvider.verify|verify} messages.
                     * @param message AuthProvider message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IAuthProvider, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified AuthProvider message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.AuthProvider.verify|verify} messages.
                     * @param message AuthProvider message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IAuthProvider, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an AuthProvider message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns AuthProvider
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.AuthProvider;

                    /**
                     * Decodes an AuthProvider message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns AuthProvider
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.AuthProvider;

                    /**
                     * Verifies an AuthProvider message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an AuthProvider message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns AuthProvider
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.AuthProvider;

                    /**
                     * Creates a plain object from an AuthProvider message. Also converts values to other types if specified.
                     * @param message AuthProvider
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.AuthProvider, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this AuthProvider to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for AuthProvider
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                namespace AuthProvider {

                    /** Properties of an AuthProviderTypeParams. */
                    interface IAuthProviderTypeParams {

                        /** AuthProviderTypeParams threeLeggedOauth */
                        threeLeggedOauth?: (google.cloud.agentidentity.v1beta.IThreeLeggedOAuth|null);

                        /** AuthProviderTypeParams twoLeggedOauth */
                        twoLeggedOauth?: (google.cloud.agentidentity.v1beta.ITwoLeggedOAuth|null);

                        /** AuthProviderTypeParams apiKey */
                        apiKey?: (google.cloud.agentidentity.v1beta.IApiKeyParams|null);

                        /** AuthProviderTypeParams geAuthProvider */
                        geAuthProvider?: (google.cloud.agentidentity.v1beta.IGeminiEnterpriseAuthProviderParams|null);
                    }

                    /** Represents an AuthProviderTypeParams. */
                    class AuthProviderTypeParams implements IAuthProviderTypeParams {

                        /**
                         * Constructs a new AuthProviderTypeParams.
                         * @param [properties] Properties to set
                         */
                        constructor(properties?: google.cloud.agentidentity.v1beta.AuthProvider.IAuthProviderTypeParams);

                        /** AuthProviderTypeParams threeLeggedOauth. */
                        public threeLeggedOauth?: (google.cloud.agentidentity.v1beta.IThreeLeggedOAuth|null);

                        /** AuthProviderTypeParams twoLeggedOauth. */
                        public twoLeggedOauth?: (google.cloud.agentidentity.v1beta.ITwoLeggedOAuth|null);

                        /** AuthProviderTypeParams apiKey. */
                        public apiKey?: (google.cloud.agentidentity.v1beta.IApiKeyParams|null);

                        /** AuthProviderTypeParams geAuthProvider. */
                        public geAuthProvider?: (google.cloud.agentidentity.v1beta.IGeminiEnterpriseAuthProviderParams|null);

                        /** AuthProviderTypeParams type. */
                        public type?: ("threeLeggedOauth"|"twoLeggedOauth"|"apiKey"|"geAuthProvider");

                        /**
                         * Creates a new AuthProviderTypeParams instance using the specified properties.
                         * @param [properties] Properties to set
                         * @returns AuthProviderTypeParams instance
                         */
                        public static create(properties?: google.cloud.agentidentity.v1beta.AuthProvider.IAuthProviderTypeParams): google.cloud.agentidentity.v1beta.AuthProvider.AuthProviderTypeParams;

                        /**
                         * Encodes the specified AuthProviderTypeParams message. Does not implicitly {@link google.cloud.agentidentity.v1beta.AuthProvider.AuthProviderTypeParams.verify|verify} messages.
                         * @param message AuthProviderTypeParams message or plain object to encode
                         * @param [writer] Writer to encode to
                         * @returns Writer
                         */
                        public static encode(message: google.cloud.agentidentity.v1beta.AuthProvider.IAuthProviderTypeParams, writer?: $protobuf.Writer): $protobuf.Writer;

                        /**
                         * Encodes the specified AuthProviderTypeParams message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.AuthProvider.AuthProviderTypeParams.verify|verify} messages.
                         * @param message AuthProviderTypeParams message or plain object to encode
                         * @param [writer] Writer to encode to
                         * @returns Writer
                         */
                        public static encodeDelimited(message: google.cloud.agentidentity.v1beta.AuthProvider.IAuthProviderTypeParams, writer?: $protobuf.Writer): $protobuf.Writer;

                        /**
                         * Decodes an AuthProviderTypeParams message from the specified reader or buffer.
                         * @param reader Reader or buffer to decode from
                         * @param [length] Message length if known beforehand
                         * @returns AuthProviderTypeParams
                         * @throws {Error} If the payload is not a reader or valid buffer
                         * @throws {$protobuf.util.ProtocolError} If required fields are missing
                         */
                        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.AuthProvider.AuthProviderTypeParams;

                        /**
                         * Decodes an AuthProviderTypeParams message from the specified reader or buffer, length delimited.
                         * @param reader Reader or buffer to decode from
                         * @returns AuthProviderTypeParams
                         * @throws {Error} If the payload is not a reader or valid buffer
                         * @throws {$protobuf.util.ProtocolError} If required fields are missing
                         */
                        public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.AuthProvider.AuthProviderTypeParams;

                        /**
                         * Verifies an AuthProviderTypeParams message.
                         * @param message Plain object to verify
                         * @returns `null` if valid, otherwise the reason why it is not
                         */
                        public static verify(message: { [k: string]: any }): (string|null);

                        /**
                         * Creates an AuthProviderTypeParams message from a plain object. Also converts values to their respective internal types.
                         * @param object Plain object
                         * @returns AuthProviderTypeParams
                         */
                        public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.AuthProvider.AuthProviderTypeParams;

                        /**
                         * Creates a plain object from an AuthProviderTypeParams message. Also converts values to other types if specified.
                         * @param message AuthProviderTypeParams
                         * @param [options] Conversion options
                         * @returns Plain object
                         */
                        public static toObject(message: google.cloud.agentidentity.v1beta.AuthProvider.AuthProviderTypeParams, options?: $protobuf.IConversionOptions): { [k: string]: any };

                        /**
                         * Converts this AuthProviderTypeParams to JSON.
                         * @returns JSON object
                         */
                        public toJSON(): { [k: string]: any };

                        /**
                         * Gets the default type url for AuthProviderTypeParams
                         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                         * @returns The default type url
                         */
                        public static getTypeUrl(typeUrlPrefix?: string): string;
                    }

                    /** State enum. */
                    enum State {
                        STATE_UNSPECIFIED = 0,
                        ENABLED = 1,
                        DISABLED = 2
                    }
                }

                /** Properties of a ThreeLeggedOAuth. */
                interface IThreeLeggedOAuth {

                    /** ThreeLeggedOAuth clientSecret */
                    clientSecret?: (string|null);

                    /** ThreeLeggedOAuth clientId */
                    clientId?: (string|null);

                    /** ThreeLeggedOAuth redirectUrl */
                    redirectUrl?: (string|null);

                    /** ThreeLeggedOAuth authorizationUrl */
                    authorizationUrl?: (string|null);

                    /** ThreeLeggedOAuth tokenUrl */
                    tokenUrl?: (string|null);

                    /** ThreeLeggedOAuth enablePkce */
                    enablePkce?: (boolean|null);

                    /** ThreeLeggedOAuth defaultContinueUri */
                    defaultContinueUri?: (string|null);

                    /** ThreeLeggedOAuth clientSecretSecretVersion */
                    clientSecretSecretVersion?: (string|null);
                }

                /** Represents a ThreeLeggedOAuth. */
                class ThreeLeggedOAuth implements IThreeLeggedOAuth {

                    /**
                     * Constructs a new ThreeLeggedOAuth.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IThreeLeggedOAuth);

                    /** ThreeLeggedOAuth clientSecret. */
                    public clientSecret: string;

                    /** ThreeLeggedOAuth clientId. */
                    public clientId: string;

                    /** ThreeLeggedOAuth redirectUrl. */
                    public redirectUrl: string;

                    /** ThreeLeggedOAuth authorizationUrl. */
                    public authorizationUrl: string;

                    /** ThreeLeggedOAuth tokenUrl. */
                    public tokenUrl: string;

                    /** ThreeLeggedOAuth enablePkce. */
                    public enablePkce: boolean;

                    /** ThreeLeggedOAuth defaultContinueUri. */
                    public defaultContinueUri: string;

                    /** ThreeLeggedOAuth clientSecretSecretVersion. */
                    public clientSecretSecretVersion: string;

                    /**
                     * Creates a new ThreeLeggedOAuth instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ThreeLeggedOAuth instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IThreeLeggedOAuth): google.cloud.agentidentity.v1beta.ThreeLeggedOAuth;

                    /**
                     * Encodes the specified ThreeLeggedOAuth message. Does not implicitly {@link google.cloud.agentidentity.v1beta.ThreeLeggedOAuth.verify|verify} messages.
                     * @param message ThreeLeggedOAuth message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IThreeLeggedOAuth, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ThreeLeggedOAuth message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.ThreeLeggedOAuth.verify|verify} messages.
                     * @param message ThreeLeggedOAuth message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IThreeLeggedOAuth, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ThreeLeggedOAuth message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ThreeLeggedOAuth
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.ThreeLeggedOAuth;

                    /**
                     * Decodes a ThreeLeggedOAuth message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ThreeLeggedOAuth
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.ThreeLeggedOAuth;

                    /**
                     * Verifies a ThreeLeggedOAuth message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ThreeLeggedOAuth message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ThreeLeggedOAuth
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.ThreeLeggedOAuth;

                    /**
                     * Creates a plain object from a ThreeLeggedOAuth message. Also converts values to other types if specified.
                     * @param message ThreeLeggedOAuth
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.ThreeLeggedOAuth, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ThreeLeggedOAuth to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ThreeLeggedOAuth
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a TwoLeggedOAuth. */
                interface ITwoLeggedOAuth {

                    /** TwoLeggedOAuth clientSecret */
                    clientSecret?: (string|null);

                    /** TwoLeggedOAuth clientId */
                    clientId?: (string|null);

                    /** TwoLeggedOAuth tokenUrl */
                    tokenUrl?: (string|null);

                    /** TwoLeggedOAuth clientSecretSecretVersion */
                    clientSecretSecretVersion?: (string|null);
                }

                /** Represents a TwoLeggedOAuth. */
                class TwoLeggedOAuth implements ITwoLeggedOAuth {

                    /**
                     * Constructs a new TwoLeggedOAuth.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.ITwoLeggedOAuth);

                    /** TwoLeggedOAuth clientSecret. */
                    public clientSecret: string;

                    /** TwoLeggedOAuth clientId. */
                    public clientId: string;

                    /** TwoLeggedOAuth tokenUrl. */
                    public tokenUrl: string;

                    /** TwoLeggedOAuth clientSecretSecretVersion. */
                    public clientSecretSecretVersion: string;

                    /**
                     * Creates a new TwoLeggedOAuth instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns TwoLeggedOAuth instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.ITwoLeggedOAuth): google.cloud.agentidentity.v1beta.TwoLeggedOAuth;

                    /**
                     * Encodes the specified TwoLeggedOAuth message. Does not implicitly {@link google.cloud.agentidentity.v1beta.TwoLeggedOAuth.verify|verify} messages.
                     * @param message TwoLeggedOAuth message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.ITwoLeggedOAuth, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified TwoLeggedOAuth message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.TwoLeggedOAuth.verify|verify} messages.
                     * @param message TwoLeggedOAuth message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.ITwoLeggedOAuth, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a TwoLeggedOAuth message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns TwoLeggedOAuth
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.TwoLeggedOAuth;

                    /**
                     * Decodes a TwoLeggedOAuth message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns TwoLeggedOAuth
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.TwoLeggedOAuth;

                    /**
                     * Verifies a TwoLeggedOAuth message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a TwoLeggedOAuth message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns TwoLeggedOAuth
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.TwoLeggedOAuth;

                    /**
                     * Creates a plain object from a TwoLeggedOAuth message. Also converts values to other types if specified.
                     * @param message TwoLeggedOAuth
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.TwoLeggedOAuth, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this TwoLeggedOAuth to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for TwoLeggedOAuth
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an ApiKeyParams. */
                interface IApiKeyParams {

                    /** ApiKeyParams apiKey */
                    apiKey?: (string|null);

                    /** ApiKeyParams apiKeySecretVersion */
                    apiKeySecretVersion?: (string|null);
                }

                /** Represents an ApiKeyParams. */
                class ApiKeyParams implements IApiKeyParams {

                    /**
                     * Constructs a new ApiKeyParams.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IApiKeyParams);

                    /** ApiKeyParams apiKey. */
                    public apiKey: string;

                    /** ApiKeyParams apiKeySecretVersion. */
                    public apiKeySecretVersion: string;

                    /**
                     * Creates a new ApiKeyParams instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ApiKeyParams instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IApiKeyParams): google.cloud.agentidentity.v1beta.ApiKeyParams;

                    /**
                     * Encodes the specified ApiKeyParams message. Does not implicitly {@link google.cloud.agentidentity.v1beta.ApiKeyParams.verify|verify} messages.
                     * @param message ApiKeyParams message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IApiKeyParams, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ApiKeyParams message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.ApiKeyParams.verify|verify} messages.
                     * @param message ApiKeyParams message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IApiKeyParams, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an ApiKeyParams message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ApiKeyParams
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.ApiKeyParams;

                    /**
                     * Decodes an ApiKeyParams message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ApiKeyParams
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.ApiKeyParams;

                    /**
                     * Verifies an ApiKeyParams message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an ApiKeyParams message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ApiKeyParams
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.ApiKeyParams;

                    /**
                     * Creates a plain object from an ApiKeyParams message. Also converts values to other types if specified.
                     * @param message ApiKeyParams
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.ApiKeyParams, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ApiKeyParams to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ApiKeyParams
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a GeminiEnterpriseAuthProviderParams. */
                interface IGeminiEnterpriseAuthProviderParams {
                }

                /** Represents a GeminiEnterpriseAuthProviderParams. */
                class GeminiEnterpriseAuthProviderParams implements IGeminiEnterpriseAuthProviderParams {

                    /**
                     * Constructs a new GeminiEnterpriseAuthProviderParams.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IGeminiEnterpriseAuthProviderParams);

                    /**
                     * Creates a new GeminiEnterpriseAuthProviderParams instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns GeminiEnterpriseAuthProviderParams instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IGeminiEnterpriseAuthProviderParams): google.cloud.agentidentity.v1beta.GeminiEnterpriseAuthProviderParams;

                    /**
                     * Encodes the specified GeminiEnterpriseAuthProviderParams message. Does not implicitly {@link google.cloud.agentidentity.v1beta.GeminiEnterpriseAuthProviderParams.verify|verify} messages.
                     * @param message GeminiEnterpriseAuthProviderParams message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IGeminiEnterpriseAuthProviderParams, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified GeminiEnterpriseAuthProviderParams message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.GeminiEnterpriseAuthProviderParams.verify|verify} messages.
                     * @param message GeminiEnterpriseAuthProviderParams message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IGeminiEnterpriseAuthProviderParams, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a GeminiEnterpriseAuthProviderParams message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns GeminiEnterpriseAuthProviderParams
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.GeminiEnterpriseAuthProviderParams;

                    /**
                     * Decodes a GeminiEnterpriseAuthProviderParams message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns GeminiEnterpriseAuthProviderParams
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.GeminiEnterpriseAuthProviderParams;

                    /**
                     * Verifies a GeminiEnterpriseAuthProviderParams message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a GeminiEnterpriseAuthProviderParams message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns GeminiEnterpriseAuthProviderParams
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.GeminiEnterpriseAuthProviderParams;

                    /**
                     * Creates a plain object from a GeminiEnterpriseAuthProviderParams message. Also converts values to other types if specified.
                     * @param message GeminiEnterpriseAuthProviderParams
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.GeminiEnterpriseAuthProviderParams, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this GeminiEnterpriseAuthProviderParams to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for GeminiEnterpriseAuthProviderParams
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ListAuthProvidersRequest. */
                interface IListAuthProvidersRequest {

                    /** ListAuthProvidersRequest parent */
                    parent?: (string|null);

                    /** ListAuthProvidersRequest pageSize */
                    pageSize?: (number|null);

                    /** ListAuthProvidersRequest pageToken */
                    pageToken?: (string|null);

                    /** ListAuthProvidersRequest filter */
                    filter?: (string|null);

                    /** ListAuthProvidersRequest orderBy */
                    orderBy?: (string|null);

                    /** ListAuthProvidersRequest showDeleted */
                    showDeleted?: (boolean|null);
                }

                /** Represents a ListAuthProvidersRequest. */
                class ListAuthProvidersRequest implements IListAuthProvidersRequest {

                    /**
                     * Constructs a new ListAuthProvidersRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IListAuthProvidersRequest);

                    /** ListAuthProvidersRequest parent. */
                    public parent: string;

                    /** ListAuthProvidersRequest pageSize. */
                    public pageSize: number;

                    /** ListAuthProvidersRequest pageToken. */
                    public pageToken: string;

                    /** ListAuthProvidersRequest filter. */
                    public filter: string;

                    /** ListAuthProvidersRequest orderBy. */
                    public orderBy: string;

                    /** ListAuthProvidersRequest showDeleted. */
                    public showDeleted: boolean;

                    /**
                     * Creates a new ListAuthProvidersRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ListAuthProvidersRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IListAuthProvidersRequest): google.cloud.agentidentity.v1beta.ListAuthProvidersRequest;

                    /**
                     * Encodes the specified ListAuthProvidersRequest message. Does not implicitly {@link google.cloud.agentidentity.v1beta.ListAuthProvidersRequest.verify|verify} messages.
                     * @param message ListAuthProvidersRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IListAuthProvidersRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ListAuthProvidersRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.ListAuthProvidersRequest.verify|verify} messages.
                     * @param message ListAuthProvidersRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IListAuthProvidersRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ListAuthProvidersRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ListAuthProvidersRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.ListAuthProvidersRequest;

                    /**
                     * Decodes a ListAuthProvidersRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ListAuthProvidersRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.ListAuthProvidersRequest;

                    /**
                     * Verifies a ListAuthProvidersRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ListAuthProvidersRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ListAuthProvidersRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.ListAuthProvidersRequest;

                    /**
                     * Creates a plain object from a ListAuthProvidersRequest message. Also converts values to other types if specified.
                     * @param message ListAuthProvidersRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.ListAuthProvidersRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ListAuthProvidersRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ListAuthProvidersRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ListAuthProvidersResponse. */
                interface IListAuthProvidersResponse {

                    /** ListAuthProvidersResponse authProviders */
                    authProviders?: (google.cloud.agentidentity.v1beta.IAuthProvider[]|null);

                    /** ListAuthProvidersResponse nextPageToken */
                    nextPageToken?: (string|null);

                    /** ListAuthProvidersResponse unreachable */
                    unreachable?: (string[]|null);
                }

                /** Represents a ListAuthProvidersResponse. */
                class ListAuthProvidersResponse implements IListAuthProvidersResponse {

                    /**
                     * Constructs a new ListAuthProvidersResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IListAuthProvidersResponse);

                    /** ListAuthProvidersResponse authProviders. */
                    public authProviders: google.cloud.agentidentity.v1beta.IAuthProvider[];

                    /** ListAuthProvidersResponse nextPageToken. */
                    public nextPageToken: string;

                    /** ListAuthProvidersResponse unreachable. */
                    public unreachable: string[];

                    /**
                     * Creates a new ListAuthProvidersResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ListAuthProvidersResponse instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IListAuthProvidersResponse): google.cloud.agentidentity.v1beta.ListAuthProvidersResponse;

                    /**
                     * Encodes the specified ListAuthProvidersResponse message. Does not implicitly {@link google.cloud.agentidentity.v1beta.ListAuthProvidersResponse.verify|verify} messages.
                     * @param message ListAuthProvidersResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IListAuthProvidersResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ListAuthProvidersResponse message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.ListAuthProvidersResponse.verify|verify} messages.
                     * @param message ListAuthProvidersResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IListAuthProvidersResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ListAuthProvidersResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ListAuthProvidersResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.ListAuthProvidersResponse;

                    /**
                     * Decodes a ListAuthProvidersResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ListAuthProvidersResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.ListAuthProvidersResponse;

                    /**
                     * Verifies a ListAuthProvidersResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ListAuthProvidersResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ListAuthProvidersResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.ListAuthProvidersResponse;

                    /**
                     * Creates a plain object from a ListAuthProvidersResponse message. Also converts values to other types if specified.
                     * @param message ListAuthProvidersResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.ListAuthProvidersResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ListAuthProvidersResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ListAuthProvidersResponse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a GetAuthProviderRequest. */
                interface IGetAuthProviderRequest {

                    /** GetAuthProviderRequest name */
                    name?: (string|null);
                }

                /** Represents a GetAuthProviderRequest. */
                class GetAuthProviderRequest implements IGetAuthProviderRequest {

                    /**
                     * Constructs a new GetAuthProviderRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IGetAuthProviderRequest);

                    /** GetAuthProviderRequest name. */
                    public name: string;

                    /**
                     * Creates a new GetAuthProviderRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns GetAuthProviderRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IGetAuthProviderRequest): google.cloud.agentidentity.v1beta.GetAuthProviderRequest;

                    /**
                     * Encodes the specified GetAuthProviderRequest message. Does not implicitly {@link google.cloud.agentidentity.v1beta.GetAuthProviderRequest.verify|verify} messages.
                     * @param message GetAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IGetAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified GetAuthProviderRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.GetAuthProviderRequest.verify|verify} messages.
                     * @param message GetAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IGetAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a GetAuthProviderRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns GetAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.GetAuthProviderRequest;

                    /**
                     * Decodes a GetAuthProviderRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns GetAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.GetAuthProviderRequest;

                    /**
                     * Verifies a GetAuthProviderRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a GetAuthProviderRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns GetAuthProviderRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.GetAuthProviderRequest;

                    /**
                     * Creates a plain object from a GetAuthProviderRequest message. Also converts values to other types if specified.
                     * @param message GetAuthProviderRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.GetAuthProviderRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this GetAuthProviderRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for GetAuthProviderRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a CreateAuthProviderRequest. */
                interface ICreateAuthProviderRequest {

                    /** CreateAuthProviderRequest parent */
                    parent?: (string|null);

                    /** CreateAuthProviderRequest authProviderId */
                    authProviderId?: (string|null);

                    /** CreateAuthProviderRequest authProvider */
                    authProvider?: (google.cloud.agentidentity.v1beta.IAuthProvider|null);

                    /** CreateAuthProviderRequest requestId */
                    requestId?: (string|null);
                }

                /** Represents a CreateAuthProviderRequest. */
                class CreateAuthProviderRequest implements ICreateAuthProviderRequest {

                    /**
                     * Constructs a new CreateAuthProviderRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.ICreateAuthProviderRequest);

                    /** CreateAuthProviderRequest parent. */
                    public parent: string;

                    /** CreateAuthProviderRequest authProviderId. */
                    public authProviderId: string;

                    /** CreateAuthProviderRequest authProvider. */
                    public authProvider?: (google.cloud.agentidentity.v1beta.IAuthProvider|null);

                    /** CreateAuthProviderRequest requestId. */
                    public requestId: string;

                    /**
                     * Creates a new CreateAuthProviderRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns CreateAuthProviderRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.ICreateAuthProviderRequest): google.cloud.agentidentity.v1beta.CreateAuthProviderRequest;

                    /**
                     * Encodes the specified CreateAuthProviderRequest message. Does not implicitly {@link google.cloud.agentidentity.v1beta.CreateAuthProviderRequest.verify|verify} messages.
                     * @param message CreateAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.ICreateAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified CreateAuthProviderRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.CreateAuthProviderRequest.verify|verify} messages.
                     * @param message CreateAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.ICreateAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a CreateAuthProviderRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns CreateAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.CreateAuthProviderRequest;

                    /**
                     * Decodes a CreateAuthProviderRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns CreateAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.CreateAuthProviderRequest;

                    /**
                     * Verifies a CreateAuthProviderRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a CreateAuthProviderRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns CreateAuthProviderRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.CreateAuthProviderRequest;

                    /**
                     * Creates a plain object from a CreateAuthProviderRequest message. Also converts values to other types if specified.
                     * @param message CreateAuthProviderRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.CreateAuthProviderRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this CreateAuthProviderRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for CreateAuthProviderRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an UpdateAuthProviderRequest. */
                interface IUpdateAuthProviderRequest {

                    /** UpdateAuthProviderRequest updateMask */
                    updateMask?: (google.protobuf.IFieldMask|null);

                    /** UpdateAuthProviderRequest authProvider */
                    authProvider?: (google.cloud.agentidentity.v1beta.IAuthProvider|null);

                    /** UpdateAuthProviderRequest requestId */
                    requestId?: (string|null);
                }

                /** Represents an UpdateAuthProviderRequest. */
                class UpdateAuthProviderRequest implements IUpdateAuthProviderRequest {

                    /**
                     * Constructs a new UpdateAuthProviderRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IUpdateAuthProviderRequest);

                    /** UpdateAuthProviderRequest updateMask. */
                    public updateMask?: (google.protobuf.IFieldMask|null);

                    /** UpdateAuthProviderRequest authProvider. */
                    public authProvider?: (google.cloud.agentidentity.v1beta.IAuthProvider|null);

                    /** UpdateAuthProviderRequest requestId. */
                    public requestId: string;

                    /**
                     * Creates a new UpdateAuthProviderRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns UpdateAuthProviderRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IUpdateAuthProviderRequest): google.cloud.agentidentity.v1beta.UpdateAuthProviderRequest;

                    /**
                     * Encodes the specified UpdateAuthProviderRequest message. Does not implicitly {@link google.cloud.agentidentity.v1beta.UpdateAuthProviderRequest.verify|verify} messages.
                     * @param message UpdateAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IUpdateAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified UpdateAuthProviderRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.UpdateAuthProviderRequest.verify|verify} messages.
                     * @param message UpdateAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IUpdateAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an UpdateAuthProviderRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns UpdateAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.UpdateAuthProviderRequest;

                    /**
                     * Decodes an UpdateAuthProviderRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns UpdateAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.UpdateAuthProviderRequest;

                    /**
                     * Verifies an UpdateAuthProviderRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an UpdateAuthProviderRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns UpdateAuthProviderRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.UpdateAuthProviderRequest;

                    /**
                     * Creates a plain object from an UpdateAuthProviderRequest message. Also converts values to other types if specified.
                     * @param message UpdateAuthProviderRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.UpdateAuthProviderRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this UpdateAuthProviderRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for UpdateAuthProviderRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a DeleteAuthProviderRequest. */
                interface IDeleteAuthProviderRequest {

                    /** DeleteAuthProviderRequest name */
                    name?: (string|null);

                    /** DeleteAuthProviderRequest requestId */
                    requestId?: (string|null);
                }

                /** Represents a DeleteAuthProviderRequest. */
                class DeleteAuthProviderRequest implements IDeleteAuthProviderRequest {

                    /**
                     * Constructs a new DeleteAuthProviderRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IDeleteAuthProviderRequest);

                    /** DeleteAuthProviderRequest name. */
                    public name: string;

                    /** DeleteAuthProviderRequest requestId. */
                    public requestId: string;

                    /**
                     * Creates a new DeleteAuthProviderRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns DeleteAuthProviderRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IDeleteAuthProviderRequest): google.cloud.agentidentity.v1beta.DeleteAuthProviderRequest;

                    /**
                     * Encodes the specified DeleteAuthProviderRequest message. Does not implicitly {@link google.cloud.agentidentity.v1beta.DeleteAuthProviderRequest.verify|verify} messages.
                     * @param message DeleteAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IDeleteAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified DeleteAuthProviderRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.DeleteAuthProviderRequest.verify|verify} messages.
                     * @param message DeleteAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IDeleteAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a DeleteAuthProviderRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns DeleteAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.DeleteAuthProviderRequest;

                    /**
                     * Decodes a DeleteAuthProviderRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns DeleteAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.DeleteAuthProviderRequest;

                    /**
                     * Verifies a DeleteAuthProviderRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a DeleteAuthProviderRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns DeleteAuthProviderRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.DeleteAuthProviderRequest;

                    /**
                     * Creates a plain object from a DeleteAuthProviderRequest message. Also converts values to other types if specified.
                     * @param message DeleteAuthProviderRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.DeleteAuthProviderRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this DeleteAuthProviderRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for DeleteAuthProviderRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an UndeleteAuthProviderRequest. */
                interface IUndeleteAuthProviderRequest {

                    /** UndeleteAuthProviderRequest name */
                    name?: (string|null);

                    /** UndeleteAuthProviderRequest requestId */
                    requestId?: (string|null);
                }

                /** Represents an UndeleteAuthProviderRequest. */
                class UndeleteAuthProviderRequest implements IUndeleteAuthProviderRequest {

                    /**
                     * Constructs a new UndeleteAuthProviderRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IUndeleteAuthProviderRequest);

                    /** UndeleteAuthProviderRequest name. */
                    public name: string;

                    /** UndeleteAuthProviderRequest requestId. */
                    public requestId: string;

                    /**
                     * Creates a new UndeleteAuthProviderRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns UndeleteAuthProviderRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IUndeleteAuthProviderRequest): google.cloud.agentidentity.v1beta.UndeleteAuthProviderRequest;

                    /**
                     * Encodes the specified UndeleteAuthProviderRequest message. Does not implicitly {@link google.cloud.agentidentity.v1beta.UndeleteAuthProviderRequest.verify|verify} messages.
                     * @param message UndeleteAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IUndeleteAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified UndeleteAuthProviderRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.UndeleteAuthProviderRequest.verify|verify} messages.
                     * @param message UndeleteAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IUndeleteAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an UndeleteAuthProviderRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns UndeleteAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.UndeleteAuthProviderRequest;

                    /**
                     * Decodes an UndeleteAuthProviderRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns UndeleteAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.UndeleteAuthProviderRequest;

                    /**
                     * Verifies an UndeleteAuthProviderRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an UndeleteAuthProviderRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns UndeleteAuthProviderRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.UndeleteAuthProviderRequest;

                    /**
                     * Creates a plain object from an UndeleteAuthProviderRequest message. Also converts values to other types if specified.
                     * @param message UndeleteAuthProviderRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.UndeleteAuthProviderRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this UndeleteAuthProviderRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for UndeleteAuthProviderRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an EnableAuthProviderRequest. */
                interface IEnableAuthProviderRequest {

                    /** EnableAuthProviderRequest name */
                    name?: (string|null);

                    /** EnableAuthProviderRequest requestId */
                    requestId?: (string|null);
                }

                /** Represents an EnableAuthProviderRequest. */
                class EnableAuthProviderRequest implements IEnableAuthProviderRequest {

                    /**
                     * Constructs a new EnableAuthProviderRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IEnableAuthProviderRequest);

                    /** EnableAuthProviderRequest name. */
                    public name: string;

                    /** EnableAuthProviderRequest requestId. */
                    public requestId: string;

                    /**
                     * Creates a new EnableAuthProviderRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns EnableAuthProviderRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IEnableAuthProviderRequest): google.cloud.agentidentity.v1beta.EnableAuthProviderRequest;

                    /**
                     * Encodes the specified EnableAuthProviderRequest message. Does not implicitly {@link google.cloud.agentidentity.v1beta.EnableAuthProviderRequest.verify|verify} messages.
                     * @param message EnableAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IEnableAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified EnableAuthProviderRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.EnableAuthProviderRequest.verify|verify} messages.
                     * @param message EnableAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IEnableAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an EnableAuthProviderRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns EnableAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.EnableAuthProviderRequest;

                    /**
                     * Decodes an EnableAuthProviderRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns EnableAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.EnableAuthProviderRequest;

                    /**
                     * Verifies an EnableAuthProviderRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an EnableAuthProviderRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns EnableAuthProviderRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.EnableAuthProviderRequest;

                    /**
                     * Creates a plain object from an EnableAuthProviderRequest message. Also converts values to other types if specified.
                     * @param message EnableAuthProviderRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.EnableAuthProviderRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this EnableAuthProviderRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for EnableAuthProviderRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a DisableAuthProviderRequest. */
                interface IDisableAuthProviderRequest {

                    /** DisableAuthProviderRequest name */
                    name?: (string|null);

                    /** DisableAuthProviderRequest requestId */
                    requestId?: (string|null);
                }

                /** Represents a DisableAuthProviderRequest. */
                class DisableAuthProviderRequest implements IDisableAuthProviderRequest {

                    /**
                     * Constructs a new DisableAuthProviderRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IDisableAuthProviderRequest);

                    /** DisableAuthProviderRequest name. */
                    public name: string;

                    /** DisableAuthProviderRequest requestId. */
                    public requestId: string;

                    /**
                     * Creates a new DisableAuthProviderRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns DisableAuthProviderRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IDisableAuthProviderRequest): google.cloud.agentidentity.v1beta.DisableAuthProviderRequest;

                    /**
                     * Encodes the specified DisableAuthProviderRequest message. Does not implicitly {@link google.cloud.agentidentity.v1beta.DisableAuthProviderRequest.verify|verify} messages.
                     * @param message DisableAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IDisableAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified DisableAuthProviderRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.DisableAuthProviderRequest.verify|verify} messages.
                     * @param message DisableAuthProviderRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IDisableAuthProviderRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a DisableAuthProviderRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns DisableAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.DisableAuthProviderRequest;

                    /**
                     * Decodes a DisableAuthProviderRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns DisableAuthProviderRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.DisableAuthProviderRequest;

                    /**
                     * Verifies a DisableAuthProviderRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a DisableAuthProviderRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns DisableAuthProviderRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.DisableAuthProviderRequest;

                    /**
                     * Creates a plain object from a DisableAuthProviderRequest message. Also converts values to other types if specified.
                     * @param message DisableAuthProviderRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.DisableAuthProviderRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this DisableAuthProviderRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for DisableAuthProviderRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an Authorization. */
                interface IAuthorization {

                    /** Authorization name */
                    name?: (string|null);

                    /** Authorization createTime */
                    createTime?: (google.protobuf.ITimestamp|null);

                    /** Authorization updateTime */
                    updateTime?: (google.protobuf.ITimestamp|null);

                    /** Authorization clientUserId */
                    clientUserId?: (string|null);

                    /** Authorization scopes */
                    scopes?: (string[]|null);

                    /** Authorization state */
                    state?: (google.cloud.agentidentity.v1beta.Authorization.State|keyof typeof google.cloud.agentidentity.v1beta.Authorization.State|null);
                }

                /** Represents an Authorization. */
                class Authorization implements IAuthorization {

                    /**
                     * Constructs a new Authorization.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IAuthorization);

                    /** Authorization name. */
                    public name: string;

                    /** Authorization createTime. */
                    public createTime?: (google.protobuf.ITimestamp|null);

                    /** Authorization updateTime. */
                    public updateTime?: (google.protobuf.ITimestamp|null);

                    /** Authorization clientUserId. */
                    public clientUserId: string;

                    /** Authorization scopes. */
                    public scopes: string[];

                    /** Authorization state. */
                    public state: (google.cloud.agentidentity.v1beta.Authorization.State|keyof typeof google.cloud.agentidentity.v1beta.Authorization.State);

                    /**
                     * Creates a new Authorization instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns Authorization instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IAuthorization): google.cloud.agentidentity.v1beta.Authorization;

                    /**
                     * Encodes the specified Authorization message. Does not implicitly {@link google.cloud.agentidentity.v1beta.Authorization.verify|verify} messages.
                     * @param message Authorization message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IAuthorization, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified Authorization message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.Authorization.verify|verify} messages.
                     * @param message Authorization message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IAuthorization, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an Authorization message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns Authorization
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.Authorization;

                    /**
                     * Decodes an Authorization message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns Authorization
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.Authorization;

                    /**
                     * Verifies an Authorization message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an Authorization message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns Authorization
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.Authorization;

                    /**
                     * Creates a plain object from an Authorization message. Also converts values to other types if specified.
                     * @param message Authorization
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.Authorization, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this Authorization to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for Authorization
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                namespace Authorization {

                    /** State enum. */
                    enum State {
                        STATE_UNSPECIFIED = 0,
                        ACTIVE = 1,
                        SUSPENDED = 2
                    }
                }

                /** Properties of a ListAuthorizationsRequest. */
                interface IListAuthorizationsRequest {

                    /** ListAuthorizationsRequest parent */
                    parent?: (string|null);

                    /** ListAuthorizationsRequest pageSize */
                    pageSize?: (number|null);

                    /** ListAuthorizationsRequest pageToken */
                    pageToken?: (string|null);

                    /** ListAuthorizationsRequest filter */
                    filter?: (string|null);

                    /** ListAuthorizationsRequest orderBy */
                    orderBy?: (string|null);
                }

                /** Represents a ListAuthorizationsRequest. */
                class ListAuthorizationsRequest implements IListAuthorizationsRequest {

                    /**
                     * Constructs a new ListAuthorizationsRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IListAuthorizationsRequest);

                    /** ListAuthorizationsRequest parent. */
                    public parent: string;

                    /** ListAuthorizationsRequest pageSize. */
                    public pageSize: number;

                    /** ListAuthorizationsRequest pageToken. */
                    public pageToken: string;

                    /** ListAuthorizationsRequest filter. */
                    public filter: string;

                    /** ListAuthorizationsRequest orderBy. */
                    public orderBy: string;

                    /**
                     * Creates a new ListAuthorizationsRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ListAuthorizationsRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IListAuthorizationsRequest): google.cloud.agentidentity.v1beta.ListAuthorizationsRequest;

                    /**
                     * Encodes the specified ListAuthorizationsRequest message. Does not implicitly {@link google.cloud.agentidentity.v1beta.ListAuthorizationsRequest.verify|verify} messages.
                     * @param message ListAuthorizationsRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IListAuthorizationsRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ListAuthorizationsRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.ListAuthorizationsRequest.verify|verify} messages.
                     * @param message ListAuthorizationsRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IListAuthorizationsRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ListAuthorizationsRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ListAuthorizationsRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.ListAuthorizationsRequest;

                    /**
                     * Decodes a ListAuthorizationsRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ListAuthorizationsRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.ListAuthorizationsRequest;

                    /**
                     * Verifies a ListAuthorizationsRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ListAuthorizationsRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ListAuthorizationsRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.ListAuthorizationsRequest;

                    /**
                     * Creates a plain object from a ListAuthorizationsRequest message. Also converts values to other types if specified.
                     * @param message ListAuthorizationsRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.ListAuthorizationsRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ListAuthorizationsRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ListAuthorizationsRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ListAuthorizationsResponse. */
                interface IListAuthorizationsResponse {

                    /** ListAuthorizationsResponse authorizations */
                    authorizations?: (google.cloud.agentidentity.v1beta.IAuthorization[]|null);

                    /** ListAuthorizationsResponse nextPageToken */
                    nextPageToken?: (string|null);

                    /** ListAuthorizationsResponse unreachable */
                    unreachable?: (string[]|null);
                }

                /** Represents a ListAuthorizationsResponse. */
                class ListAuthorizationsResponse implements IListAuthorizationsResponse {

                    /**
                     * Constructs a new ListAuthorizationsResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IListAuthorizationsResponse);

                    /** ListAuthorizationsResponse authorizations. */
                    public authorizations: google.cloud.agentidentity.v1beta.IAuthorization[];

                    /** ListAuthorizationsResponse nextPageToken. */
                    public nextPageToken: string;

                    /** ListAuthorizationsResponse unreachable. */
                    public unreachable: string[];

                    /**
                     * Creates a new ListAuthorizationsResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ListAuthorizationsResponse instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IListAuthorizationsResponse): google.cloud.agentidentity.v1beta.ListAuthorizationsResponse;

                    /**
                     * Encodes the specified ListAuthorizationsResponse message. Does not implicitly {@link google.cloud.agentidentity.v1beta.ListAuthorizationsResponse.verify|verify} messages.
                     * @param message ListAuthorizationsResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IListAuthorizationsResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ListAuthorizationsResponse message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.ListAuthorizationsResponse.verify|verify} messages.
                     * @param message ListAuthorizationsResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IListAuthorizationsResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ListAuthorizationsResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ListAuthorizationsResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.ListAuthorizationsResponse;

                    /**
                     * Decodes a ListAuthorizationsResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ListAuthorizationsResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.ListAuthorizationsResponse;

                    /**
                     * Verifies a ListAuthorizationsResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ListAuthorizationsResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ListAuthorizationsResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.ListAuthorizationsResponse;

                    /**
                     * Creates a plain object from a ListAuthorizationsResponse message. Also converts values to other types if specified.
                     * @param message ListAuthorizationsResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.ListAuthorizationsResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ListAuthorizationsResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ListAuthorizationsResponse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a GetAuthorizationRequest. */
                interface IGetAuthorizationRequest {

                    /** GetAuthorizationRequest name */
                    name?: (string|null);
                }

                /** Represents a GetAuthorizationRequest. */
                class GetAuthorizationRequest implements IGetAuthorizationRequest {

                    /**
                     * Constructs a new GetAuthorizationRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IGetAuthorizationRequest);

                    /** GetAuthorizationRequest name. */
                    public name: string;

                    /**
                     * Creates a new GetAuthorizationRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns GetAuthorizationRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IGetAuthorizationRequest): google.cloud.agentidentity.v1beta.GetAuthorizationRequest;

                    /**
                     * Encodes the specified GetAuthorizationRequest message. Does not implicitly {@link google.cloud.agentidentity.v1beta.GetAuthorizationRequest.verify|verify} messages.
                     * @param message GetAuthorizationRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IGetAuthorizationRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified GetAuthorizationRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.GetAuthorizationRequest.verify|verify} messages.
                     * @param message GetAuthorizationRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IGetAuthorizationRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a GetAuthorizationRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns GetAuthorizationRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.GetAuthorizationRequest;

                    /**
                     * Decodes a GetAuthorizationRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns GetAuthorizationRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.GetAuthorizationRequest;

                    /**
                     * Verifies a GetAuthorizationRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a GetAuthorizationRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns GetAuthorizationRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.GetAuthorizationRequest;

                    /**
                     * Creates a plain object from a GetAuthorizationRequest message. Also converts values to other types if specified.
                     * @param message GetAuthorizationRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.GetAuthorizationRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this GetAuthorizationRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for GetAuthorizationRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a DeleteAuthorizationRequest. */
                interface IDeleteAuthorizationRequest {

                    /** DeleteAuthorizationRequest name */
                    name?: (string|null);

                    /** DeleteAuthorizationRequest requestId */
                    requestId?: (string|null);
                }

                /** Represents a DeleteAuthorizationRequest. */
                class DeleteAuthorizationRequest implements IDeleteAuthorizationRequest {

                    /**
                     * Constructs a new DeleteAuthorizationRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IDeleteAuthorizationRequest);

                    /** DeleteAuthorizationRequest name. */
                    public name: string;

                    /** DeleteAuthorizationRequest requestId. */
                    public requestId: string;

                    /**
                     * Creates a new DeleteAuthorizationRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns DeleteAuthorizationRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IDeleteAuthorizationRequest): google.cloud.agentidentity.v1beta.DeleteAuthorizationRequest;

                    /**
                     * Encodes the specified DeleteAuthorizationRequest message. Does not implicitly {@link google.cloud.agentidentity.v1beta.DeleteAuthorizationRequest.verify|verify} messages.
                     * @param message DeleteAuthorizationRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IDeleteAuthorizationRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified DeleteAuthorizationRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.DeleteAuthorizationRequest.verify|verify} messages.
                     * @param message DeleteAuthorizationRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IDeleteAuthorizationRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a DeleteAuthorizationRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns DeleteAuthorizationRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.DeleteAuthorizationRequest;

                    /**
                     * Decodes a DeleteAuthorizationRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns DeleteAuthorizationRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.DeleteAuthorizationRequest;

                    /**
                     * Verifies a DeleteAuthorizationRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a DeleteAuthorizationRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns DeleteAuthorizationRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.DeleteAuthorizationRequest;

                    /**
                     * Creates a plain object from a DeleteAuthorizationRequest message. Also converts values to other types if specified.
                     * @param message DeleteAuthorizationRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.DeleteAuthorizationRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this DeleteAuthorizationRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for DeleteAuthorizationRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of an AccessSummary. */
                interface IAccessSummary {

                    /** AccessSummary name */
                    name?: (string|null);

                    /** AccessSummary firstAccessTime */
                    firstAccessTime?: (google.protobuf.ITimestamp|null);

                    /** AccessSummary lastAccessTime */
                    lastAccessTime?: (google.protobuf.ITimestamp|null);

                    /** AccessSummary labels */
                    labels?: ({ [k: string]: string }|null);

                    /** AccessSummary userId */
                    userId?: (string|null);

                    /** AccessSummary workloadId */
                    workloadId?: (string|null);

                    /** AccessSummary tokenUrl */
                    tokenUrl?: (string|null);

                    /** AccessSummary scopes */
                    scopes?: (string[]|null);

                    /** AccessSummary authProvider */
                    authProvider?: (string|null);

                    /** AccessSummary purgeTime */
                    purgeTime?: (google.protobuf.ITimestamp|null);

                    /** AccessSummary authProviderType */
                    authProviderType?: (google.cloud.agentidentity.v1beta.AuthProviderType|keyof typeof google.cloud.agentidentity.v1beta.AuthProviderType|null);
                }

                /** Represents an AccessSummary. */
                class AccessSummary implements IAccessSummary {

                    /**
                     * Constructs a new AccessSummary.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IAccessSummary);

                    /** AccessSummary name. */
                    public name: string;

                    /** AccessSummary firstAccessTime. */
                    public firstAccessTime?: (google.protobuf.ITimestamp|null);

                    /** AccessSummary lastAccessTime. */
                    public lastAccessTime?: (google.protobuf.ITimestamp|null);

                    /** AccessSummary labels. */
                    public labels: { [k: string]: string };

                    /** AccessSummary userId. */
                    public userId: string;

                    /** AccessSummary workloadId. */
                    public workloadId: string;

                    /** AccessSummary tokenUrl. */
                    public tokenUrl: string;

                    /** AccessSummary scopes. */
                    public scopes: string[];

                    /** AccessSummary authProvider. */
                    public authProvider: string;

                    /** AccessSummary purgeTime. */
                    public purgeTime?: (google.protobuf.ITimestamp|null);

                    /** AccessSummary authProviderType. */
                    public authProviderType: (google.cloud.agentidentity.v1beta.AuthProviderType|keyof typeof google.cloud.agentidentity.v1beta.AuthProviderType);

                    /**
                     * Creates a new AccessSummary instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns AccessSummary instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IAccessSummary): google.cloud.agentidentity.v1beta.AccessSummary;

                    /**
                     * Encodes the specified AccessSummary message. Does not implicitly {@link google.cloud.agentidentity.v1beta.AccessSummary.verify|verify} messages.
                     * @param message AccessSummary message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IAccessSummary, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified AccessSummary message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.AccessSummary.verify|verify} messages.
                     * @param message AccessSummary message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IAccessSummary, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes an AccessSummary message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns AccessSummary
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.AccessSummary;

                    /**
                     * Decodes an AccessSummary message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns AccessSummary
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.AccessSummary;

                    /**
                     * Verifies an AccessSummary message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates an AccessSummary message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns AccessSummary
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.AccessSummary;

                    /**
                     * Creates a plain object from an AccessSummary message. Also converts values to other types if specified.
                     * @param message AccessSummary
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.AccessSummary, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this AccessSummary to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for AccessSummary
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ListAccessSummariesRequest. */
                interface IListAccessSummariesRequest {

                    /** ListAccessSummariesRequest parent */
                    parent?: (string|null);

                    /** ListAccessSummariesRequest pageSize */
                    pageSize?: (number|null);

                    /** ListAccessSummariesRequest pageToken */
                    pageToken?: (string|null);

                    /** ListAccessSummariesRequest filter */
                    filter?: (string|null);

                    /** ListAccessSummariesRequest orderBy */
                    orderBy?: (string|null);
                }

                /** Represents a ListAccessSummariesRequest. */
                class ListAccessSummariesRequest implements IListAccessSummariesRequest {

                    /**
                     * Constructs a new ListAccessSummariesRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IListAccessSummariesRequest);

                    /** ListAccessSummariesRequest parent. */
                    public parent: string;

                    /** ListAccessSummariesRequest pageSize. */
                    public pageSize: number;

                    /** ListAccessSummariesRequest pageToken. */
                    public pageToken: string;

                    /** ListAccessSummariesRequest filter. */
                    public filter: string;

                    /** ListAccessSummariesRequest orderBy. */
                    public orderBy: string;

                    /**
                     * Creates a new ListAccessSummariesRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ListAccessSummariesRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IListAccessSummariesRequest): google.cloud.agentidentity.v1beta.ListAccessSummariesRequest;

                    /**
                     * Encodes the specified ListAccessSummariesRequest message. Does not implicitly {@link google.cloud.agentidentity.v1beta.ListAccessSummariesRequest.verify|verify} messages.
                     * @param message ListAccessSummariesRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IListAccessSummariesRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ListAccessSummariesRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.ListAccessSummariesRequest.verify|verify} messages.
                     * @param message ListAccessSummariesRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IListAccessSummariesRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ListAccessSummariesRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ListAccessSummariesRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.ListAccessSummariesRequest;

                    /**
                     * Decodes a ListAccessSummariesRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ListAccessSummariesRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.ListAccessSummariesRequest;

                    /**
                     * Verifies a ListAccessSummariesRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ListAccessSummariesRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ListAccessSummariesRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.ListAccessSummariesRequest;

                    /**
                     * Creates a plain object from a ListAccessSummariesRequest message. Also converts values to other types if specified.
                     * @param message ListAccessSummariesRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.ListAccessSummariesRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ListAccessSummariesRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ListAccessSummariesRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a ListAccessSummariesResponse. */
                interface IListAccessSummariesResponse {

                    /** ListAccessSummariesResponse accessSummaries */
                    accessSummaries?: (google.cloud.agentidentity.v1beta.IAccessSummary[]|null);

                    /** ListAccessSummariesResponse nextPageToken */
                    nextPageToken?: (string|null);

                    /** ListAccessSummariesResponse unreachable */
                    unreachable?: (string[]|null);
                }

                /** Represents a ListAccessSummariesResponse. */
                class ListAccessSummariesResponse implements IListAccessSummariesResponse {

                    /**
                     * Constructs a new ListAccessSummariesResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IListAccessSummariesResponse);

                    /** ListAccessSummariesResponse accessSummaries. */
                    public accessSummaries: google.cloud.agentidentity.v1beta.IAccessSummary[];

                    /** ListAccessSummariesResponse nextPageToken. */
                    public nextPageToken: string;

                    /** ListAccessSummariesResponse unreachable. */
                    public unreachable: string[];

                    /**
                     * Creates a new ListAccessSummariesResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns ListAccessSummariesResponse instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IListAccessSummariesResponse): google.cloud.agentidentity.v1beta.ListAccessSummariesResponse;

                    /**
                     * Encodes the specified ListAccessSummariesResponse message. Does not implicitly {@link google.cloud.agentidentity.v1beta.ListAccessSummariesResponse.verify|verify} messages.
                     * @param message ListAccessSummariesResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IListAccessSummariesResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified ListAccessSummariesResponse message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.ListAccessSummariesResponse.verify|verify} messages.
                     * @param message ListAccessSummariesResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IListAccessSummariesResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a ListAccessSummariesResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns ListAccessSummariesResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.ListAccessSummariesResponse;

                    /**
                     * Decodes a ListAccessSummariesResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns ListAccessSummariesResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.ListAccessSummariesResponse;

                    /**
                     * Verifies a ListAccessSummariesResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a ListAccessSummariesResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns ListAccessSummariesResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.ListAccessSummariesResponse;

                    /**
                     * Creates a plain object from a ListAccessSummariesResponse message. Also converts values to other types if specified.
                     * @param message ListAccessSummariesResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.ListAccessSummariesResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this ListAccessSummariesResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for ListAccessSummariesResponse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a GetAccessSummaryRequest. */
                interface IGetAccessSummaryRequest {

                    /** GetAccessSummaryRequest name */
                    name?: (string|null);
                }

                /** Represents a GetAccessSummaryRequest. */
                class GetAccessSummaryRequest implements IGetAccessSummaryRequest {

                    /**
                     * Constructs a new GetAccessSummaryRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IGetAccessSummaryRequest);

                    /** GetAccessSummaryRequest name. */
                    public name: string;

                    /**
                     * Creates a new GetAccessSummaryRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns GetAccessSummaryRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IGetAccessSummaryRequest): google.cloud.agentidentity.v1beta.GetAccessSummaryRequest;

                    /**
                     * Encodes the specified GetAccessSummaryRequest message. Does not implicitly {@link google.cloud.agentidentity.v1beta.GetAccessSummaryRequest.verify|verify} messages.
                     * @param message GetAccessSummaryRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IGetAccessSummaryRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified GetAccessSummaryRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.GetAccessSummaryRequest.verify|verify} messages.
                     * @param message GetAccessSummaryRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IGetAccessSummaryRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a GetAccessSummaryRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns GetAccessSummaryRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.GetAccessSummaryRequest;

                    /**
                     * Decodes a GetAccessSummaryRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns GetAccessSummaryRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.GetAccessSummaryRequest;

                    /**
                     * Verifies a GetAccessSummaryRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a GetAccessSummaryRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns GetAccessSummaryRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.GetAccessSummaryRequest;

                    /**
                     * Creates a plain object from a GetAccessSummaryRequest message. Also converts values to other types if specified.
                     * @param message GetAccessSummaryRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.GetAccessSummaryRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this GetAccessSummaryRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for GetAccessSummaryRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a QueryAuthProvidersRequest. */
                interface IQueryAuthProvidersRequest {

                    /** QueryAuthProvidersRequest parent */
                    parent?: (string|null);

                    /** QueryAuthProvidersRequest workloadId */
                    workloadId?: (string|null);

                    /** QueryAuthProvidersRequest pageSize */
                    pageSize?: (number|null);

                    /** QueryAuthProvidersRequest pageToken */
                    pageToken?: (string|null);
                }

                /** Represents a QueryAuthProvidersRequest. */
                class QueryAuthProvidersRequest implements IQueryAuthProvidersRequest {

                    /**
                     * Constructs a new QueryAuthProvidersRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IQueryAuthProvidersRequest);

                    /** QueryAuthProvidersRequest parent. */
                    public parent: string;

                    /** QueryAuthProvidersRequest workloadId. */
                    public workloadId: string;

                    /** QueryAuthProvidersRequest pageSize. */
                    public pageSize: number;

                    /** QueryAuthProvidersRequest pageToken. */
                    public pageToken: string;

                    /**
                     * Creates a new QueryAuthProvidersRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns QueryAuthProvidersRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IQueryAuthProvidersRequest): google.cloud.agentidentity.v1beta.QueryAuthProvidersRequest;

                    /**
                     * Encodes the specified QueryAuthProvidersRequest message. Does not implicitly {@link google.cloud.agentidentity.v1beta.QueryAuthProvidersRequest.verify|verify} messages.
                     * @param message QueryAuthProvidersRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IQueryAuthProvidersRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified QueryAuthProvidersRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.QueryAuthProvidersRequest.verify|verify} messages.
                     * @param message QueryAuthProvidersRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IQueryAuthProvidersRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a QueryAuthProvidersRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns QueryAuthProvidersRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.QueryAuthProvidersRequest;

                    /**
                     * Decodes a QueryAuthProvidersRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns QueryAuthProvidersRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.QueryAuthProvidersRequest;

                    /**
                     * Verifies a QueryAuthProvidersRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a QueryAuthProvidersRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns QueryAuthProvidersRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.QueryAuthProvidersRequest;

                    /**
                     * Creates a plain object from a QueryAuthProvidersRequest message. Also converts values to other types if specified.
                     * @param message QueryAuthProvidersRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.QueryAuthProvidersRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this QueryAuthProvidersRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for QueryAuthProvidersRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a QueryAuthProvidersResponse. */
                interface IQueryAuthProvidersResponse {

                    /** QueryAuthProvidersResponse authProviderNames */
                    authProviderNames?: (string[]|null);

                    /** QueryAuthProvidersResponse nextPageToken */
                    nextPageToken?: (string|null);
                }

                /** Represents a QueryAuthProvidersResponse. */
                class QueryAuthProvidersResponse implements IQueryAuthProvidersResponse {

                    /**
                     * Constructs a new QueryAuthProvidersResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IQueryAuthProvidersResponse);

                    /** QueryAuthProvidersResponse authProviderNames. */
                    public authProviderNames: string[];

                    /** QueryAuthProvidersResponse nextPageToken. */
                    public nextPageToken: string;

                    /**
                     * Creates a new QueryAuthProvidersResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns QueryAuthProvidersResponse instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IQueryAuthProvidersResponse): google.cloud.agentidentity.v1beta.QueryAuthProvidersResponse;

                    /**
                     * Encodes the specified QueryAuthProvidersResponse message. Does not implicitly {@link google.cloud.agentidentity.v1beta.QueryAuthProvidersResponse.verify|verify} messages.
                     * @param message QueryAuthProvidersResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IQueryAuthProvidersResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified QueryAuthProvidersResponse message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.QueryAuthProvidersResponse.verify|verify} messages.
                     * @param message QueryAuthProvidersResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IQueryAuthProvidersResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a QueryAuthProvidersResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns QueryAuthProvidersResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.QueryAuthProvidersResponse;

                    /**
                     * Decodes a QueryAuthProvidersResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns QueryAuthProvidersResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.QueryAuthProvidersResponse;

                    /**
                     * Verifies a QueryAuthProvidersResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a QueryAuthProvidersResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns QueryAuthProvidersResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.QueryAuthProvidersResponse;

                    /**
                     * Creates a plain object from a QueryAuthProvidersResponse message. Also converts values to other types if specified.
                     * @param message QueryAuthProvidersResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.QueryAuthProvidersResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this QueryAuthProvidersResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for QueryAuthProvidersResponse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a QueryWorkloadsRequest. */
                interface IQueryWorkloadsRequest {

                    /** QueryWorkloadsRequest name */
                    name?: (string|null);

                    /** QueryWorkloadsRequest pageSize */
                    pageSize?: (number|null);

                    /** QueryWorkloadsRequest pageToken */
                    pageToken?: (string|null);
                }

                /** Represents a QueryWorkloadsRequest. */
                class QueryWorkloadsRequest implements IQueryWorkloadsRequest {

                    /**
                     * Constructs a new QueryWorkloadsRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IQueryWorkloadsRequest);

                    /** QueryWorkloadsRequest name. */
                    public name: string;

                    /** QueryWorkloadsRequest pageSize. */
                    public pageSize: number;

                    /** QueryWorkloadsRequest pageToken. */
                    public pageToken: string;

                    /**
                     * Creates a new QueryWorkloadsRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns QueryWorkloadsRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IQueryWorkloadsRequest): google.cloud.agentidentity.v1beta.QueryWorkloadsRequest;

                    /**
                     * Encodes the specified QueryWorkloadsRequest message. Does not implicitly {@link google.cloud.agentidentity.v1beta.QueryWorkloadsRequest.verify|verify} messages.
                     * @param message QueryWorkloadsRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IQueryWorkloadsRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified QueryWorkloadsRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.QueryWorkloadsRequest.verify|verify} messages.
                     * @param message QueryWorkloadsRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IQueryWorkloadsRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a QueryWorkloadsRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns QueryWorkloadsRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.QueryWorkloadsRequest;

                    /**
                     * Decodes a QueryWorkloadsRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns QueryWorkloadsRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.QueryWorkloadsRequest;

                    /**
                     * Verifies a QueryWorkloadsRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a QueryWorkloadsRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns QueryWorkloadsRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.QueryWorkloadsRequest;

                    /**
                     * Creates a plain object from a QueryWorkloadsRequest message. Also converts values to other types if specified.
                     * @param message QueryWorkloadsRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.QueryWorkloadsRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this QueryWorkloadsRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for QueryWorkloadsRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a QueryWorkloadsResponse. */
                interface IQueryWorkloadsResponse {

                    /** QueryWorkloadsResponse workloadIds */
                    workloadIds?: (string[]|null);

                    /** QueryWorkloadsResponse nextPageToken */
                    nextPageToken?: (string|null);
                }

                /** Represents a QueryWorkloadsResponse. */
                class QueryWorkloadsResponse implements IQueryWorkloadsResponse {

                    /**
                     * Constructs a new QueryWorkloadsResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IQueryWorkloadsResponse);

                    /** QueryWorkloadsResponse workloadIds. */
                    public workloadIds: string[];

                    /** QueryWorkloadsResponse nextPageToken. */
                    public nextPageToken: string;

                    /**
                     * Creates a new QueryWorkloadsResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns QueryWorkloadsResponse instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IQueryWorkloadsResponse): google.cloud.agentidentity.v1beta.QueryWorkloadsResponse;

                    /**
                     * Encodes the specified QueryWorkloadsResponse message. Does not implicitly {@link google.cloud.agentidentity.v1beta.QueryWorkloadsResponse.verify|verify} messages.
                     * @param message QueryWorkloadsResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IQueryWorkloadsResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified QueryWorkloadsResponse message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.QueryWorkloadsResponse.verify|verify} messages.
                     * @param message QueryWorkloadsResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IQueryWorkloadsResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a QueryWorkloadsResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns QueryWorkloadsResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.QueryWorkloadsResponse;

                    /**
                     * Decodes a QueryWorkloadsResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns QueryWorkloadsResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.QueryWorkloadsResponse;

                    /**
                     * Verifies a QueryWorkloadsResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a QueryWorkloadsResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns QueryWorkloadsResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.QueryWorkloadsResponse;

                    /**
                     * Creates a plain object from a QueryWorkloadsResponse message. Also converts values to other types if specified.
                     * @param message QueryWorkloadsResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.QueryWorkloadsResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this QueryWorkloadsResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for QueryWorkloadsResponse
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a RevokeAuthorizationRequest. */
                interface IRevokeAuthorizationRequest {

                    /** RevokeAuthorizationRequest name */
                    name?: (string|null);

                    /** RevokeAuthorizationRequest userId */
                    userId?: (string|null);
                }

                /** Represents a RevokeAuthorizationRequest. */
                class RevokeAuthorizationRequest implements IRevokeAuthorizationRequest {

                    /**
                     * Constructs a new RevokeAuthorizationRequest.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IRevokeAuthorizationRequest);

                    /** RevokeAuthorizationRequest name. */
                    public name: string;

                    /** RevokeAuthorizationRequest userId. */
                    public userId: string;

                    /**
                     * Creates a new RevokeAuthorizationRequest instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns RevokeAuthorizationRequest instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IRevokeAuthorizationRequest): google.cloud.agentidentity.v1beta.RevokeAuthorizationRequest;

                    /**
                     * Encodes the specified RevokeAuthorizationRequest message. Does not implicitly {@link google.cloud.agentidentity.v1beta.RevokeAuthorizationRequest.verify|verify} messages.
                     * @param message RevokeAuthorizationRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IRevokeAuthorizationRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified RevokeAuthorizationRequest message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.RevokeAuthorizationRequest.verify|verify} messages.
                     * @param message RevokeAuthorizationRequest message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IRevokeAuthorizationRequest, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a RevokeAuthorizationRequest message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns RevokeAuthorizationRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.RevokeAuthorizationRequest;

                    /**
                     * Decodes a RevokeAuthorizationRequest message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns RevokeAuthorizationRequest
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.RevokeAuthorizationRequest;

                    /**
                     * Verifies a RevokeAuthorizationRequest message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a RevokeAuthorizationRequest message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns RevokeAuthorizationRequest
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.RevokeAuthorizationRequest;

                    /**
                     * Creates a plain object from a RevokeAuthorizationRequest message. Also converts values to other types if specified.
                     * @param message RevokeAuthorizationRequest
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.RevokeAuthorizationRequest, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this RevokeAuthorizationRequest to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for RevokeAuthorizationRequest
                     * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                     * @returns The default type url
                     */
                    public static getTypeUrl(typeUrlPrefix?: string): string;
                }

                /** Properties of a RevokeAuthorizationResponse. */
                interface IRevokeAuthorizationResponse {
                }

                /** Represents a RevokeAuthorizationResponse. */
                class RevokeAuthorizationResponse implements IRevokeAuthorizationResponse {

                    /**
                     * Constructs a new RevokeAuthorizationResponse.
                     * @param [properties] Properties to set
                     */
                    constructor(properties?: google.cloud.agentidentity.v1beta.IRevokeAuthorizationResponse);

                    /**
                     * Creates a new RevokeAuthorizationResponse instance using the specified properties.
                     * @param [properties] Properties to set
                     * @returns RevokeAuthorizationResponse instance
                     */
                    public static create(properties?: google.cloud.agentidentity.v1beta.IRevokeAuthorizationResponse): google.cloud.agentidentity.v1beta.RevokeAuthorizationResponse;

                    /**
                     * Encodes the specified RevokeAuthorizationResponse message. Does not implicitly {@link google.cloud.agentidentity.v1beta.RevokeAuthorizationResponse.verify|verify} messages.
                     * @param message RevokeAuthorizationResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encode(message: google.cloud.agentidentity.v1beta.IRevokeAuthorizationResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Encodes the specified RevokeAuthorizationResponse message, length delimited. Does not implicitly {@link google.cloud.agentidentity.v1beta.RevokeAuthorizationResponse.verify|verify} messages.
                     * @param message RevokeAuthorizationResponse message or plain object to encode
                     * @param [writer] Writer to encode to
                     * @returns Writer
                     */
                    public static encodeDelimited(message: google.cloud.agentidentity.v1beta.IRevokeAuthorizationResponse, writer?: $protobuf.Writer): $protobuf.Writer;

                    /**
                     * Decodes a RevokeAuthorizationResponse message from the specified reader or buffer.
                     * @param reader Reader or buffer to decode from
                     * @param [length] Message length if known beforehand
                     * @returns RevokeAuthorizationResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.cloud.agentidentity.v1beta.RevokeAuthorizationResponse;

                    /**
                     * Decodes a RevokeAuthorizationResponse message from the specified reader or buffer, length delimited.
                     * @param reader Reader or buffer to decode from
                     * @returns RevokeAuthorizationResponse
                     * @throws {Error} If the payload is not a reader or valid buffer
                     * @throws {$protobuf.util.ProtocolError} If required fields are missing
                     */
                    public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.cloud.agentidentity.v1beta.RevokeAuthorizationResponse;

                    /**
                     * Verifies a RevokeAuthorizationResponse message.
                     * @param message Plain object to verify
                     * @returns `null` if valid, otherwise the reason why it is not
                     */
                    public static verify(message: { [k: string]: any }): (string|null);

                    /**
                     * Creates a RevokeAuthorizationResponse message from a plain object. Also converts values to their respective internal types.
                     * @param object Plain object
                     * @returns RevokeAuthorizationResponse
                     */
                    public static fromObject(object: { [k: string]: any }): google.cloud.agentidentity.v1beta.RevokeAuthorizationResponse;

                    /**
                     * Creates a plain object from a RevokeAuthorizationResponse message. Also converts values to other types if specified.
                     * @param message RevokeAuthorizationResponse
                     * @param [options] Conversion options
                     * @returns Plain object
                     */
                    public static toObject(message: google.cloud.agentidentity.v1beta.RevokeAuthorizationResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

                    /**
                     * Converts this RevokeAuthorizationResponse to JSON.
                     * @returns JSON object
                     */
                    public toJSON(): { [k: string]: any };

                    /**
                     * Gets the default type url for RevokeAuthorizationResponse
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

        /** Properties of a FieldInfo. */
        interface IFieldInfo {

            /** FieldInfo format */
            format?: (google.api.FieldInfo.Format|keyof typeof google.api.FieldInfo.Format|null);

            /** FieldInfo referencedTypes */
            referencedTypes?: (google.api.ITypeReference[]|null);
        }

        /** Represents a FieldInfo. */
        class FieldInfo implements IFieldInfo {

            /**
             * Constructs a new FieldInfo.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.IFieldInfo);

            /** FieldInfo format. */
            public format: (google.api.FieldInfo.Format|keyof typeof google.api.FieldInfo.Format);

            /** FieldInfo referencedTypes. */
            public referencedTypes: google.api.ITypeReference[];

            /**
             * Creates a new FieldInfo instance using the specified properties.
             * @param [properties] Properties to set
             * @returns FieldInfo instance
             */
            public static create(properties?: google.api.IFieldInfo): google.api.FieldInfo;

            /**
             * Encodes the specified FieldInfo message. Does not implicitly {@link google.api.FieldInfo.verify|verify} messages.
             * @param message FieldInfo message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.IFieldInfo, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified FieldInfo message, length delimited. Does not implicitly {@link google.api.FieldInfo.verify|verify} messages.
             * @param message FieldInfo message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.IFieldInfo, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a FieldInfo message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns FieldInfo
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.FieldInfo;

            /**
             * Decodes a FieldInfo message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns FieldInfo
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.FieldInfo;

            /**
             * Verifies a FieldInfo message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a FieldInfo message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns FieldInfo
             */
            public static fromObject(object: { [k: string]: any }): google.api.FieldInfo;

            /**
             * Creates a plain object from a FieldInfo message. Also converts values to other types if specified.
             * @param message FieldInfo
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.FieldInfo, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this FieldInfo to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for FieldInfo
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
        }

        namespace FieldInfo {

            /** Format enum. */
            enum Format {
                FORMAT_UNSPECIFIED = 0,
                UUID4 = 1,
                IPV4 = 2,
                IPV6 = 3,
                IPV4_OR_IPV6 = 4
            }
        }

        /** Properties of a TypeReference. */
        interface ITypeReference {

            /** TypeReference typeName */
            typeName?: (string|null);
        }

        /** Represents a TypeReference. */
        class TypeReference implements ITypeReference {

            /**
             * Constructs a new TypeReference.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.api.ITypeReference);

            /** TypeReference typeName. */
            public typeName: string;

            /**
             * Creates a new TypeReference instance using the specified properties.
             * @param [properties] Properties to set
             * @returns TypeReference instance
             */
            public static create(properties?: google.api.ITypeReference): google.api.TypeReference;

            /**
             * Encodes the specified TypeReference message. Does not implicitly {@link google.api.TypeReference.verify|verify} messages.
             * @param message TypeReference message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.api.ITypeReference, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified TypeReference message, length delimited. Does not implicitly {@link google.api.TypeReference.verify|verify} messages.
             * @param message TypeReference message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.api.ITypeReference, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes a TypeReference message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns TypeReference
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.api.TypeReference;

            /**
             * Decodes a TypeReference message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns TypeReference
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.api.TypeReference;

            /**
             * Verifies a TypeReference message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates a TypeReference message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns TypeReference
             */
            public static fromObject(object: { [k: string]: any }): google.api.TypeReference;

            /**
             * Creates a plain object from a TypeReference message. Also converts values to other types if specified.
             * @param message TypeReference
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.api.TypeReference, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this TypeReference to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for TypeReference
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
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

            /** FieldOptions .google.api.fieldInfo */
            ".google.api.fieldInfo"?: (google.api.IFieldInfo|null);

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

        /** Properties of an Empty. */
        interface IEmpty {
        }

        /** Represents an Empty. */
        class Empty implements IEmpty {

            /**
             * Constructs a new Empty.
             * @param [properties] Properties to set
             */
            constructor(properties?: google.protobuf.IEmpty);

            /**
             * Creates a new Empty instance using the specified properties.
             * @param [properties] Properties to set
             * @returns Empty instance
             */
            public static create(properties?: google.protobuf.IEmpty): google.protobuf.Empty;

            /**
             * Encodes the specified Empty message. Does not implicitly {@link google.protobuf.Empty.verify|verify} messages.
             * @param message Empty message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encode(message: google.protobuf.IEmpty, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Encodes the specified Empty message, length delimited. Does not implicitly {@link google.protobuf.Empty.verify|verify} messages.
             * @param message Empty message or plain object to encode
             * @param [writer] Writer to encode to
             * @returns Writer
             */
            public static encodeDelimited(message: google.protobuf.IEmpty, writer?: $protobuf.Writer): $protobuf.Writer;

            /**
             * Decodes an Empty message from the specified reader or buffer.
             * @param reader Reader or buffer to decode from
             * @param [length] Message length if known beforehand
             * @returns Empty
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.protobuf.Empty;

            /**
             * Decodes an Empty message from the specified reader or buffer, length delimited.
             * @param reader Reader or buffer to decode from
             * @returns Empty
             * @throws {Error} If the payload is not a reader or valid buffer
             * @throws {$protobuf.util.ProtocolError} If required fields are missing
             */
            public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.protobuf.Empty;

            /**
             * Verifies an Empty message.
             * @param message Plain object to verify
             * @returns `null` if valid, otherwise the reason why it is not
             */
            public static verify(message: { [k: string]: any }): (string|null);

            /**
             * Creates an Empty message from a plain object. Also converts values to their respective internal types.
             * @param object Plain object
             * @returns Empty
             */
            public static fromObject(object: { [k: string]: any }): google.protobuf.Empty;

            /**
             * Creates a plain object from an Empty message. Also converts values to other types if specified.
             * @param message Empty
             * @param [options] Conversion options
             * @returns Plain object
             */
            public static toObject(message: google.protobuf.Empty, options?: $protobuf.IConversionOptions): { [k: string]: any };

            /**
             * Converts this Empty to JSON.
             * @returns JSON object
             */
            public toJSON(): { [k: string]: any };

            /**
             * Gets the default type url for Empty
             * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
             * @returns The default type url
             */
            public static getTypeUrl(typeUrlPrefix?: string): string;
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
    }

    /** Namespace iam. */
    namespace iam {

        /** Namespace v1. */
        namespace v1 {

            /** Properties of a ResourcePolicyMember. */
            interface IResourcePolicyMember {

                /** ResourcePolicyMember iamPolicyNamePrincipal */
                iamPolicyNamePrincipal?: (string|null);

                /** ResourcePolicyMember iamPolicyUidPrincipal */
                iamPolicyUidPrincipal?: (string|null);
            }

            /** Represents a ResourcePolicyMember. */
            class ResourcePolicyMember implements IResourcePolicyMember {

                /**
                 * Constructs a new ResourcePolicyMember.
                 * @param [properties] Properties to set
                 */
                constructor(properties?: google.iam.v1.IResourcePolicyMember);

                /** ResourcePolicyMember iamPolicyNamePrincipal. */
                public iamPolicyNamePrincipal: string;

                /** ResourcePolicyMember iamPolicyUidPrincipal. */
                public iamPolicyUidPrincipal: string;

                /**
                 * Creates a new ResourcePolicyMember instance using the specified properties.
                 * @param [properties] Properties to set
                 * @returns ResourcePolicyMember instance
                 */
                public static create(properties?: google.iam.v1.IResourcePolicyMember): google.iam.v1.ResourcePolicyMember;

                /**
                 * Encodes the specified ResourcePolicyMember message. Does not implicitly {@link google.iam.v1.ResourcePolicyMember.verify|verify} messages.
                 * @param message ResourcePolicyMember message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encode(message: google.iam.v1.IResourcePolicyMember, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Encodes the specified ResourcePolicyMember message, length delimited. Does not implicitly {@link google.iam.v1.ResourcePolicyMember.verify|verify} messages.
                 * @param message ResourcePolicyMember message or plain object to encode
                 * @param [writer] Writer to encode to
                 * @returns Writer
                 */
                public static encodeDelimited(message: google.iam.v1.IResourcePolicyMember, writer?: $protobuf.Writer): $protobuf.Writer;

                /**
                 * Decodes a ResourcePolicyMember message from the specified reader or buffer.
                 * @param reader Reader or buffer to decode from
                 * @param [length] Message length if known beforehand
                 * @returns ResourcePolicyMember
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): google.iam.v1.ResourcePolicyMember;

                /**
                 * Decodes a ResourcePolicyMember message from the specified reader or buffer, length delimited.
                 * @param reader Reader or buffer to decode from
                 * @returns ResourcePolicyMember
                 * @throws {Error} If the payload is not a reader or valid buffer
                 * @throws {$protobuf.util.ProtocolError} If required fields are missing
                 */
                public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): google.iam.v1.ResourcePolicyMember;

                /**
                 * Verifies a ResourcePolicyMember message.
                 * @param message Plain object to verify
                 * @returns `null` if valid, otherwise the reason why it is not
                 */
                public static verify(message: { [k: string]: any }): (string|null);

                /**
                 * Creates a ResourcePolicyMember message from a plain object. Also converts values to their respective internal types.
                 * @param object Plain object
                 * @returns ResourcePolicyMember
                 */
                public static fromObject(object: { [k: string]: any }): google.iam.v1.ResourcePolicyMember;

                /**
                 * Creates a plain object from a ResourcePolicyMember message. Also converts values to other types if specified.
                 * @param message ResourcePolicyMember
                 * @param [options] Conversion options
                 * @returns Plain object
                 */
                public static toObject(message: google.iam.v1.ResourcePolicyMember, options?: $protobuf.IConversionOptions): { [k: string]: any };

                /**
                 * Converts this ResourcePolicyMember to JSON.
                 * @returns JSON object
                 */
                public toJSON(): { [k: string]: any };

                /**
                 * Gets the default type url for ResourcePolicyMember
                 * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
                 * @returns The default type url
                 */
                public static getTypeUrl(typeUrlPrefix?: string): string;
            }
        }
    }
}
