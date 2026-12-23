# Changelog


## [5.8.2](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v5.8.1...gapic-generator-v5.8.2) (2026-12-23)


### Bug Fixes

* **gax:** Enforce same origin and normalize resumable upload URLs ([#10150](https://github.com/googleapis/google-cloud-node/issues/10150)) ([e0bb0cf](https://github.com/googleapis/google-cloud-node/commit/e0bb0cf96e6396d93c02bb9b61f31c51fcfc37c9))

## [5.8.1](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v5.8.0...gapic-generator-v5.8.1) (2026-12-16)


### Bug Fixes

* **deps:** Bump google-gax to ^6.18.1 ([#10141](https://github.com/googleapis/google-cloud-node/issues/10141)) ([6513be9](https://github.com/googleapis/google-cloud-node/commit/6513be9b85973f6b58c804ec71f75c753bd43bfc))

## [5.8.0](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v5.7.3...gapic-generator-v5.8.0) (2026-12-07)


### Features

* Update API sources and regenerate ([#10018](https://github.com/googleapis/google-cloud-node/issues/10018)) ([e8a022e](https://github.com/googleapis/google-cloud-node/commit/e8a022ee2ae9cb41912d5e8e4d8d3617c6180779))

## [5.7.3](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v5.7.2...gapic-generator-v5.7.3) (2026-10-28)


### Bug Fixes

* **core:** Log request/response payloads at DEBUG severity ([#9754](https://github.com/googleapis/google-cloud-node/issues/9754)) ([bf46818](https://github.com/googleapis/google-cloud-node/commit/bf468181b2c85ffd17cc820d2459d6b42213f016))

## [5.7.2](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v5.7.1...gapic-generator-v5.7.2) (2026-10-23)


### Bug Fixes

* **generator:** Compile protos before running tests in generator-tests ([#9701](https://github.com/googleapis/google-cloud-node/issues/9701)) ([cde8ae3](https://github.com/googleapis/google-cloud-node/commit/cde8ae31806cf36ad0fc29294b1be8dc5a7f883a))
* Remove compile-protos from prepare ([#9690](https://github.com/googleapis/google-cloud-node/issues/9690)) ([1a4c864](https://github.com/googleapis/google-cloud-node/commit/1a4c864c569a884623eb38cc73dda4920b998f87))

## [5.7.1](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v5.7.0...gapic-generator-v5.7.1) (2026-10-19)


### Bug Fixes

* **generator:** Use .jsdoc.json with build/esm/src in ESM template ([#9523](https://github.com/googleapis/google-cloud-node/issues/9523)) ([0131ab8](https://github.com/googleapis/google-cloud-node/commit/0131ab800546769bf644ab55948e1d1994d4d582))

## [5.7.0](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v5.6.0...gapic-generator-v5.7.0) (2026-10-08)


### Features

* Update API sources and regenerate ([#9554](https://github.com/googleapis/google-cloud-node/issues/9554)) ([8b6837a](https://github.com/googleapis/google-cloud-node/commit/8b6837a9757cc8bb281e0611b173cb19b58d4ac5))

## [5.6.0](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v5.5.0...gapic-generator-v5.6.0) (2026-09-28)


### Features

* **generator:** Generate resumable upload client methods ([#9285](https://github.com/googleapis/google-cloud-node/issues/9285)) ([7333216](https://github.com/googleapis/google-cloud-node/commit/733321662eb9b832df1b80227292465814ace10e))
* **generator:** Select resumable upload methods ([#9284](https://github.com/googleapis/google-cloud-node/issues/9284)) ([a9d7cab](https://github.com/googleapis/google-cloud-node/commit/a9d7cab354d75107296197310fc0cd50c965a148))


### Bug Fixes

* Update package.json and .gitignore across packages ([#9378](https://github.com/googleapis/google-cloud-node/issues/9378)) ([9c54cec](https://github.com/googleapis/google-cloud-node/commit/9c54cece565b5cbcae63a9856c1ef3448307d46e))

## [5.5.0](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v5.4.0...gapic-generator-v5.5.0) (2026-09-23)


### Features

* **generator:** Use runtime-agnostic test runner in GAPIC package templates ([0722a34](https://github.com/googleapis/google-cloud-node/commit/0722a3415190ce725537091d67b49dbaccb5cd2a))


### Bug Fixes

* **gax:** Move gapic-generator-typescript into the root pnpm workspace ([#9418](https://github.com/googleapis/google-cloud-node/issues/9418)) ([d2c4b08](https://github.com/googleapis/google-cloud-node/commit/d2c4b08ae8f3a18c252a09a09e1ae1e49d4cd822))

## [5.4.0](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v5.3.0...gapic-generator-v5.4.0) (2026-09-22)


### Features

* **o11y:** Wire enable_telemetry_tracing through the generator CLI ([#9373](https://github.com/googleapis/google-cloud-node/issues/9373)) ([3533155](https://github.com/googleapis/google-cloud-node/commit/353315572a16fb6bf34bfec4b96acea5917e1bf8))

## [5.3.0](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v5.2.0...gapic-generator-v5.3.0) (2026-09-15)


### Features

* PNPM workspace ([#8973](https://github.com/googleapis/google-cloud-node/issues/8973)) ([1ea27c9](https://github.com/googleapis/google-cloud-node/commit/1ea27c9c9bf4e4cbf79381321dcb9bce7951a76f))

## [5.2.0](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v5.1.1...gapic-generator-v5.2.0) (2026-09-03)


### Features

* **generator:** Add internalTelemetryInfo configuration to nunjucks templates ([#9174](https://github.com/googleapis/google-cloud-node/issues/9174)) ([9320305](https://github.com/googleapis/google-cloud-node/commit/932030548323f0181bb175b0519a6e77cbe64cad))

## [5.1.1](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v5.1.0...gapic-generator-v5.1.1) (2026-09-03)


### Bug Fixes

* **gapic-generator-typescript:** Update prettier formatting guidelines ([#9239](https://github.com/googleapis/google-cloud-node/issues/9239)) ([0725ed9](https://github.com/googleapis/google-cloud-node/commit/0725ed96195258b45de6b77f36a07d187f677fe3))

## [5.1.0](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v5.0.1...gapic-generator-v5.1.0) (2026-08-21)


### Features

* **o11y:** Introduce observability flags needed within the generator ([#9052](https://github.com/googleapis/google-cloud-node/issues/9052)) ([849708b](https://github.com/googleapis/google-cloud-node/commit/849708b7f2b54b4fbfbcccd03de1fa808226d249))

## [5.0.1](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v5.0.0...gapic-generator-v5.0.1) (2026-08-12)


### Bug Fixes

* Ensure node 22 dependencies are up to date so they get the latest patches for core and handwritten libraries ([#9116](https://github.com/googleapis/google-cloud-node/issues/9116)) ([fad57ff](https://github.com/googleapis/google-cloud-node/commit/fad57ff4b9164712426a041fc61db035859f9043))

## [5.0.0](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v4.13.0...gapic-generator-v5.0.0) (2026-08-04)


### ⚠ BREAKING CHANGES

* upgrade minimum Node.js version to 22 for the gapic-generator-typescript ([#9029](https://github.com/googleapis/google-cloud-node/issues/9029))

### Features

* Upgrade minimum Node.js version to 22 for the gapic-generator-typescript ([#9029](https://github.com/googleapis/google-cloud-node/issues/9029)) ([863c3cc](https://github.com/googleapis/google-cloud-node/commit/863c3cc4b1c2e1d58f57bbaee1ade8fe96c19bc0))

## [4.13.0](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v4.12.2...gapic-generator-v4.13.0) (2026-07-23)


### Features

* Update API sources and regenerate ([#8914](https://github.com/googleapis/google-cloud-node/issues/8914)) ([e9d308b](https://github.com/googleapis/google-cloud-node/commit/e9d308b814c3d6d97bb39873a398ba0aea807718))

## [4.12.2](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v4.12.1...gapic-generator-v4.12.2) (2026-07-13)


### Bug Fixes

* **generator:** Add long dependency to CJS template and update baselines ([#8685](https://github.com/googleapis/google-cloud-node/issues/8685)) ([8e51888](https://github.com/googleapis/google-cloud-node/commit/8e5188877da05a226e9976b2e5057eaec5054d1f))
* **generator:** Update package.json template to monorepo repository/homepage schema and &gt;=18 engines range ([#8840](https://github.com/googleapis/google-cloud-node/issues/8840)) ([f120e17](https://github.com/googleapis/google-cloud-node/commit/f120e17e588d0a0d7fbf037aa17ab1c869dda90e))

## [4.12.1](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v4.12.0...gapic-generator-v4.12.1) (2026-06-26)


### Bug Fixes

* Correct repository URLs in core package.json files ([#8722](https://github.com/googleapis/google-cloud-node/issues/8722)) ([368f18e](https://github.com/googleapis/google-cloud-node/commit/368f18ecc361310e7bfb323ba0e7836186ea08d1))
* **generator:** Filter out empty services from api.services ([#8686](https://github.com/googleapis/google-cloud-node/issues/8686)) ([aae55b3](https://github.com/googleapis/google-cloud-node/commit/aae55b30b22c27d004d2eaa0fc25b61cbd742832))

## [4.12.0](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v4.11.14...gapic-generator-v4.12.0) (2026-06-08)


### Features

* Clean up per-package eslintrc configurations ([b053d0e](https://github.com/googleapis/google-cloud-node/commit/b053d0edfa1ade74ce069279af86f058c77a589b))
* Consolidate package manager to pnpm on gapic-generator-typescript ([#8365](https://github.com/googleapis/google-cloud-node/issues/8365)) ([5c16c62](https://github.com/googleapis/google-cloud-node/commit/5c16c6218730d4835fae3c2c6abe78f21d856bcb))
* **doc:** Add space to readme ([#8448](https://github.com/googleapis/google-cloud-node/issues/8448)) ([d56eb08](https://github.com/googleapis/google-cloud-node/commit/d56eb080b89bf58bd8235f4843f3801ecd1ae8be))
* **gapic-generator-typescript:** Disable snippet metadata generation ([#8403](https://github.com/googleapis/google-cloud-node/issues/8403)) ([1c44d96](https://github.com/googleapis/google-cloud-node/commit/1c44d96461b5e8729352001ec9027c20e074470b))

## [4.11.14](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v4.11.13...gapic-generator-v4.11.14) (2026-05-11)


### Bug Fixes

* Add logic to check for IAM RPC methods within the service before adding mixin to avoid generating duplicate methods ([#7929](https://github.com/googleapis/google-cloud-node/issues/7929)) ([b908005](https://github.com/googleapis/google-cloud-node/commit/b90800518eb02799a812e6c2d21f57216564da30))
* Bump all node submodules ([#8178](https://github.com/googleapis/google-cloud-node/issues/8178)) ([9fd76ef](https://github.com/googleapis/google-cloud-node/commit/9fd76eff87b1cf02db6205f141449b31e8ab7d8f))
* **gapic-generator-typescript:** Add .boolean() to diregapic and handwritten_layer ([#8100](https://github.com/googleapis/google-cloud-node/issues/8100)) ([5b4ab3b](https://github.com/googleapis/google-cloud-node/commit/5b4ab3bd8487ad5ba4816157e0deb33d418ed836))

## [4.11.13](https://github.com/googleapis/google-cloud-node/compare/gapic-generator-v4.11.12...gapic-generator-v4.11.13) (2026-04-06)


### Bug Fixes

* Upgrade the generator to protobuf 31 and bazel 7.7.1, and update templates to fix system test ([#7943](https://github.com/googleapis/google-cloud-node/issues/7943)) ([31fa06f](https://github.com/googleapis/google-cloud-node/commit/31fa06fe888b173c86c166af1c062c3cc3211342))

## [4.11.12](https://github.com/googleapis/google-cloud-node-core/compare/gapic-generator-v4.11.11...gapic-generator-v4.11.12) (2026-01-15)


### Bug Fixes

* Add api_version breadcrumb to client docs ([#862](https://github.com/googleapis/google-cloud-node-core/issues/862)) ([64de20e](https://github.com/googleapis/google-cloud-node-core/commit/64de20e5622df2a278af38ecce111cbb4e9ce4d6))
* Do not generate stubMethodsContent if there are no methods ([#889](https://github.com/googleapis/google-cloud-node-core/issues/889)) ([99c7bf3](https://github.com/googleapis/google-cloud-node-core/commit/99c7bf31c5b1618bb0597d3dab01e034544484c5))
* Update README templates to use correct API reference link for st… ([#885](https://github.com/googleapis/google-cloud-node-core/issues/885)) ([4583189](https://github.com/googleapis/google-cloud-node-core/commit/458318903330d2ac766f53deffb93a49c2a80ace))

## [4.11.11](https://github.com/googleapis/google-cloud-node-core/compare/gapic-generator-v4.11.10...gapic-generator-v4.11.11) (2025-12-17)


### Bug Fixes

* Add per-service apiVersion to gapic_metadata ([#788](https://github.com/googleapis/google-cloud-node-core/issues/788)) ([506e3ef](https://github.com/googleapis/google-cloud-node-core/commit/506e3ef1a05ae843a94ee85322b5417774d21227))
* Generator release config ([#789](https://github.com/googleapis/google-cloud-node-core/issues/789)) ([2a6287c](https://github.com/googleapis/google-cloud-node-core/commit/2a6287cc0fe8f348b282d6a4e07cf536c010fe67))

## [4.11.10](https://github.com/googleapis/google-cloud-node-core/compare/gapic-generator-v4.11.9...gapic-generator-v4.11.10) (2025-11-11)


### Bug Fixes

* Add per-service apiVersion to gapic_metadata ([#788](https://github.com/googleapis/google-cloud-node-core/issues/788)) ([506e3ef](https://github.com/googleapis/google-cloud-node-core/commit/506e3ef1a05ae843a94ee85322b5417774d21227))
* Generator release config ([#789](https://github.com/googleapis/google-cloud-node-core/issues/789)) ([2a6287c](https://github.com/googleapis/google-cloud-node-core/commit/2a6287cc0fe8f348b282d6a4e07cf536c010fe67))

## [4.9.12](https://github.com/googleapis/gapic-generator-typescript/compare/v4.11.9...v4.9.12) (2025-10-25)


### Bug Fixes

* Release as 4.9.12 ([8579ed1](https://github.com/googleapis/gapic-generator-typescript/commit/8579ed1ada6f1d286df5ea3efdb2b29f48ac3cb2))

## [4.11.9](https://github.com/googleapis/gapic-generator-typescript/compare/v4.11.8...v4.11.9) (2025-10-14)


### Bug Fixes

* **deps:** Update dependency proto3-json-serializer to ^3.0.3 ([#1872](https://github.com/googleapis/gapic-generator-typescript/issues/1872)) ([e953a31](https://github.com/googleapis/gapic-generator-typescript/commit/e953a31fddc7fd8917b290b83c4582b792ebd74d))
* Update gapic-node-processing ([#1870](https://github.com/googleapis/gapic-generator-typescript/issues/1870)) ([7261461](https://github.com/googleapis/gapic-generator-typescript/commit/7261461062c283cc424046b5b76570efc41eae99))

## [4.11.8](https://github.com/googleapis/gapic-generator-typescript/compare/v4.11.7...v4.11.8) (2025-10-01)


### Bug Fixes

* Update gapic-node-processing and add ESM tests ([#1853](https://github.com/googleapis/gapic-generator-typescript/issues/1853)) ([0748ee2](https://github.com/googleapis/gapic-generator-typescript/commit/0748ee2a3ceda1e5722817bc727a6afeacffac99))

## [4.11.7](https://github.com/googleapis/gapic-generator-typescript/compare/v4.11.6...v4.11.7) (2025-09-30)


### Bug Fixes

* Broken compileProto step and add tests ([#1846](https://github.com/googleapis/gapic-generator-typescript/issues/1846)) ([7f8744b](https://github.com/googleapis/gapic-generator-typescript/commit/7f8744b6a793ac89e30355d843d15ffb9240bc36))

## [4.11.6](https://github.com/googleapis/gapic-generator-typescript/compare/v4.11.5...v4.11.6) (2025-09-18)


### Bug Fixes

* Re-add process libraries combination ([#1840](https://github.com/googleapis/gapic-generator-typescript/issues/1840)) ([03b7388](https://github.com/googleapis/gapic-generator-typescript/commit/03b738827f74fa1b0e3c1ec1269d0713160aba7d))

## [4.11.5](https://github.com/googleapis/gapic-generator-typescript/compare/v4.11.4...v4.11.5) (2025-09-17)


### Bug Fixes

* Some remaining cleanups for post processor fixes ([#1837](https://github.com/googleapis/gapic-generator-typescript/issues/1837)) ([2833d91](https://github.com/googleapis/gapic-generator-typescript/commit/2833d917af2da2858f9507d61a5554141e03bcbd))

## [4.11.4](https://github.com/googleapis/gapic-generator-typescript/compare/v4.11.3...v4.11.4) (2025-09-05)


### Bug Fixes

* Match all ids case-insensitive ([#1831](https://github.com/googleapis/gapic-generator-typescript/issues/1831)) ([0dadd1e](https://github.com/googleapis/gapic-generator-typescript/commit/0dadd1ea5f436603f96461380b4d074d106f8c56))

## [4.11.3](https://github.com/googleapis/gapic-generator-typescript/compare/v4.11.2...v4.11.3) (2025-09-05)


### Bug Fixes

* Small issues with end-to-end generation test ([#1828](https://github.com/googleapis/gapic-generator-typescript/issues/1828)) ([6b5390a](https://github.com/googleapis/gapic-generator-typescript/commit/6b5390a58d40951041e70c183aaeb2a6ba082dea))

## [4.11.2](https://github.com/googleapis/gapic-generator-typescript/compare/v4.11.1...v4.11.2) (2025-09-03)


### Bug Fixes

* Remove template that is not needed ([#1824](https://github.com/googleapis/gapic-generator-typescript/issues/1824)) ([72c8505](https://github.com/googleapis/gapic-generator-typescript/commit/72c8505584d5ccd781c31f82f007ade0d7fd8220))

## [4.11.1](https://github.com/googleapis/gapic-generator-typescript/compare/v4.11.0...v4.11.1) (2025-09-02)


### Bug Fixes

* Remove the .md extension for LICENSE ([#1822](https://github.com/googleapis/gapic-generator-typescript/issues/1822)) ([f7b1110](https://github.com/googleapis/gapic-generator-typescript/commit/f7b1110e8b5a5a63b72c710b0982a897e08331b3))

## [4.11.0](https://github.com/googleapis/gapic-generator-typescript/compare/v4.10.4...v4.11.0) (2025-08-29)


### Features

* Create top-level BUILD rule to generate a combined library ([#1811](https://github.com/googleapis/gapic-generator-typescript/issues/1811)) ([726c211](https://github.com/googleapis/gapic-generator-typescript/commit/726c21166ae9f013085b8e0d7df6c63651aad0f6))
* Update generator to published type ([#1819](https://github.com/googleapis/gapic-generator-typescript/issues/1819)) ([d3dd723](https://github.com/googleapis/gapic-generator-typescript/commit/d3dd7235cf61f2da2e56e4d85e098d860129bfeb))

## [4.10.4](https://github.com/googleapis/gapic-generator-typescript/compare/v4.10.3...v4.10.4) (2025-08-21)


### Bug Fixes

* **deps:** Update dependency proto3-json-serializer to ^3.0.2 ([#1803](https://github.com/googleapis/gapic-generator-typescript/issues/1803)) ([cea006c](https://github.com/googleapis/gapic-generator-typescript/commit/cea006c0349f5ff9755b29afee1998dbd6756bc2))
* **deps:** Update dependency protobufjs to ^7.5.4 ([#1813](https://github.com/googleapis/gapic-generator-typescript/issues/1813)) ([bbc6c61](https://github.com/googleapis/gapic-generator-typescript/commit/bbc6c61f82f5021b5958378809c0eb856ce2da27))

## [4.10.3](https://github.com/googleapis/gapic-generator-typescript/compare/v4.10.2...v4.10.3) (2025-07-22)


### Bug Fixes

* **deps:** Update dependency proto3-json-serializer to ^3.0.1 ([#1778](https://github.com/googleapis/gapic-generator-typescript/issues/1778)) ([138b685](https://github.com/googleapis/gapic-generator-typescript/commit/138b6855e282ba09a48f0d578f1680602c7037a2))

## [4.10.2](https://github.com/googleapis/gapic-generator-typescript/compare/v4.10.1...v4.10.2) (2025-06-26)


### Bug Fixes

* Convert ID to string for ID types ([#1773](https://github.com/googleapis/gapic-generator-typescript/issues/1773)) ([abd0fcf](https://github.com/googleapis/gapic-generator-typescript/commit/abd0fcf8f4426b58ccfeae9c212264ee3f4be961))

## [4.10.1](https://github.com/googleapis/gapic-generator-typescript/compare/v4.10.0...v4.10.1) (2025-06-16)


### Bug Fixes

* Distinguish names for singleton & plural patterns ([#1769](https://github.com/googleapis/gapic-generator-typescript/issues/1769)) ([579dcfc](https://github.com/googleapis/gapic-generator-typescript/commit/579dcfc8510040f454668e40b7fd86806840311f))

## [4.10.0](https://github.com/googleapis/gapic-generator-typescript/compare/v4.9.0...v4.10.0) (2025-06-03)


### Features

* Process any details in error status details ([#1763](https://github.com/googleapis/gapic-generator-typescript/issues/1763)) ([43ae174](https://github.com/googleapis/gapic-generator-typescript/commit/43ae17403c131d803154d13c93e7b76e8cd759e3))


### Bug Fixes

* Generate stubSimpleCall with a location mixin and adds retail test to check ([#1762](https://github.com/googleapis/gapic-generator-typescript/issues/1762)) ([6ce3448](https://github.com/googleapis/gapic-generator-typescript/commit/6ce344859cab586652dbd8e6d7dbc6518a600a9f))
* Use the new cached method fromJSON from google-gax ([#1755](https://github.com/googleapis/gapic-generator-typescript/issues/1755)) ([66a6b36](https://github.com/googleapis/gapic-generator-typescript/commit/66a6b36e7d2f54191707dcdcb6d32ceb2b753c39))

## [4.9.0](https://github.com/googleapis/gapic-generator-typescript/compare/v4.8.2...v4.9.0) (2025-04-25)


### Features

* Add edition2023 support ([#1720](https://github.com/googleapis/gapic-generator-typescript/issues/1720)) ([91f1639](https://github.com/googleapis/gapic-generator-typescript/commit/91f1639414aede28d9ba4195609dd2265f43d27e))
* Add Selective GAPIC support for TypeScript generation ([#1690](https://github.com/googleapis/gapic-generator-typescript/issues/1690)) ([849b179](https://github.com/googleapis/gapic-generator-typescript/commit/849b179352295cc81c26ffe6e8313ec60f1ba619))


### Bug Fixes

* **deps:** Update dependency long to ^5.3.1 ([#1712](https://github.com/googleapis/gapic-generator-typescript/issues/1712)) ([539b8ea](https://github.com/googleapis/gapic-generator-typescript/commit/539b8ea423d0814b8afd6d7726fc783fab8d3956))
* **deps:** Update dependency long to ^5.3.2 ([#1723](https://github.com/googleapis/gapic-generator-typescript/issues/1723)) ([2b20542](https://github.com/googleapis/gapic-generator-typescript/commit/2b2054266d53fb39272207ba5bbe913ebb89cd7b))
* **deps:** Update dependency proto3-json-serializer to v3 ([#1737](https://github.com/googleapis/gapic-generator-typescript/issues/1737)) ([fb127d3](https://github.com/googleapis/gapic-generator-typescript/commit/fb127d33508f29d50365f565dcae4ab1bd2cbe69))
* Update gts to v6  & pack-n-play along with necessary linting changes ([#1734](https://github.com/googleapis/gapic-generator-typescript/issues/1734)) ([e318c18](https://github.com/googleapis/gapic-generator-typescript/commit/e318c18cda5cb57c0116f9a5ecdff096d2bc125a))
* Update ts_rules, js_rules, and typescript version ([c51f686](https://github.com/googleapis/gapic-generator-typescript/commit/c51f6862acc6c3163d18256b1283c0bfcb5ec9c4))
* Update ts_rules, js_rules, and typescript version ([#1721](https://github.com/googleapis/gapic-generator-typescript/issues/1721)) ([f98d0f7](https://github.com/googleapis/gapic-generator-typescript/commit/f98d0f712f2a9b928f2d08365a2e7943774d54b9))

## [4.8.2](https://github.com/googleapis/gapic-generator-typescript/compare/v4.8.1...v4.8.2) (2025-03-18)


### Bug Fixes

* Do not generate tests for deprecated services ([#1701](https://github.com/googleapis/gapic-generator-typescript/issues/1701)) ([b8bd84d](https://github.com/googleapis/gapic-generator-typescript/commit/b8bd84d606220cf37979848bd7e9953e4afa8fc4))
* Remove floating promises ([#1697](https://github.com/googleapis/gapic-generator-typescript/issues/1697)) ([c215012](https://github.com/googleapis/gapic-generator-typescript/commit/c21501265f74ab653b732ff7a0ae74a362151b82))
* Update return type for listOperationsAsync ([#1702](https://github.com/googleapis/gapic-generator-typescript/issues/1702)) ([0b56eff](https://github.com/googleapis/gapic-generator-typescript/commit/0b56eff6b1e22d85c15b2cef97cabf56a33bb830))

## [4.8.1](https://github.com/googleapis/gapic-generator-typescript/compare/v4.8.0...v4.8.1) (2025-03-11)


### Bug Fixes

* Add json files to tsconfig templates ([#1692](https://github.com/googleapis/gapic-generator-typescript/issues/1692)) ([ba6be1d](https://github.com/googleapis/gapic-generator-typescript/commit/ba6be1dd31058a1afc8976e636ca40a1f2fbc110))

## [4.8.0](https://github.com/googleapis/gapic-generator-typescript/compare/v4.7.2...v4.8.0) (2025-03-11)


### Features

* Add request/response debug logging to gapics, update templates to gax 5 and node 18 ([#1671](https://github.com/googleapis/gapic-generator-typescript/issues/1671)) ([5b1a577](https://github.com/googleapis/gapic-generator-typescript/commit/5b1a577d40824bf45e73c6afcc91ac55cfa4d02e))

## [4.7.2](https://github.com/googleapis/gapic-generator-typescript/compare/v4.7.1...v4.7.2) (2025-02-05)


### Bug Fixes

* Typings for headers and tests ([#1682](https://github.com/googleapis/gapic-generator-typescript/issues/1682)) ([cf2dfd2](https://github.com/googleapis/gapic-generator-typescript/commit/cf2dfd2f8355530c1e8479cab7079a59a2753bd9))

## [4.7.1](https://github.com/googleapis/gapic-generator-typescript/compare/v4.7.0...v4.7.1) (2025-02-03)


### Bug Fixes

* Add type checking for headers ([#1677](https://github.com/googleapis/gapic-generator-typescript/issues/1677)) ([be289a9](https://github.com/googleapis/gapic-generator-typescript/commit/be289a97e88f409e8f5d12405fff8d9b1516c768))

## [4.7.0](https://github.com/googleapis/gapic-generator-typescript/compare/v4.6.3...v4.7.0) (2025-01-28)


### Features

* Paging changes for bigquery ([#1661](https://github.com/googleapis/gapic-generator-typescript/issues/1661)) ([24f6ad1](https://github.com/googleapis/gapic-generator-typescript/commit/24f6ad106b80ab909f2fd353a44e696732e0a2d1))


### Bug Fixes

* Add x-goog-request-params to header for LRO-checking methods ([#1674](https://github.com/googleapis/gapic-generator-typescript/issues/1674)) ([aaed824](https://github.com/googleapis/gapic-generator-typescript/commit/aaed824ac634408148098976e99e47b756ab7693))
* Remove extra protos & capiture ESM in headers ([#1658](https://github.com/googleapis/gapic-generator-typescript/issues/1658)) ([3bbb2b9](https://github.com/googleapis/gapic-generator-typescript/commit/3bbb2b9cd3af09f36d5b39025fc6c7d4507c78c7))
* Template was missing curly brackets ([#1669](https://github.com/googleapis/gapic-generator-typescript/issues/1669)) ([aa2943b](https://github.com/googleapis/gapic-generator-typescript/commit/aa2943bb748f524abb4c98e9d78446d06f5efa25))

## [4.6.3](https://github.com/googleapis/gapic-generator-typescript/compare/v4.6.2...v4.6.3) (2024-08-30)


### Bug Fixes

* Avoid unhandled exception when reusing a closed client ([#1640](https://github.com/googleapis/gapic-generator-typescript/issues/1640)) ([e9da76a](https://github.com/googleapis/gapic-generator-typescript/commit/e9da76a4aafdc5bd4f1e43fc89eaed540afe87fe))
* **deps:** Update dependency google-gax to ^4.4.0 ([#1636](https://github.com/googleapis/gapic-generator-typescript/issues/1636)) ([6a3f80d](https://github.com/googleapis/gapic-generator-typescript/commit/6a3f80d7c9d44e9cd4d57061571c8e2f5958f6a9))
* **deps:** Update dependency protobufjs-cli to ^1.1.3 ([#1642](https://github.com/googleapis/gapic-generator-typescript/issues/1642)) ([8bc71f2](https://github.com/googleapis/gapic-generator-typescript/commit/8bc71f200c908c71d6298186fce3fabc3d1a6c82))

## [4.6.2](https://github.com/googleapis/gapic-generator-typescript/compare/v4.6.1...v4.6.2) (2024-08-27)


### Bug Fixes

* **deps:** Update dependency google-gax to ^4.3.6 ([#1604](https://github.com/googleapis/gapic-generator-typescript/issues/1604)) ([353b6f3](https://github.com/googleapis/gapic-generator-typescript/commit/353b6f3c721020ce69da9e807dee5f66c42e4215))
* **deps:** Update dependency google-gax to ^4.3.7 ([#1612](https://github.com/googleapis/gapic-generator-typescript/issues/1612)) ([94f7e07](https://github.com/googleapis/gapic-generator-typescript/commit/94f7e071b597b86766d52d10c6d4851cb173c2e8))
* **deps:** Update dependency google-gax to ^4.3.8 ([#1628](https://github.com/googleapis/gapic-generator-typescript/issues/1628)) ([82eb30b](https://github.com/googleapis/gapic-generator-typescript/commit/82eb30bbb6810e7fd5681580d833f3fad4fbc14a))
* **deps:** Update dependency protobufjs to v7.3.2 ([#1606](https://github.com/googleapis/gapic-generator-typescript/issues/1606)) ([a98549d](https://github.com/googleapis/gapic-generator-typescript/commit/a98549de4149eb6acd3b14b347b574064335e48c))
* **deps:** Update dependency protobufjs to v7.4.0 ([#1643](https://github.com/googleapis/gapic-generator-typescript/issues/1643)) ([5d43059](https://github.com/googleapis/gapic-generator-typescript/commit/5d4305931ba09235c48a49ea2342c1d6b491eb1b))
* ExpectedParams in tests should not print out null string, instead should print empty string ([#1621](https://github.com/googleapis/gapic-generator-typescript/issues/1621)) ([67af202](https://github.com/googleapis/gapic-generator-typescript/commit/67af202b68c4b2232a7386b08397fb6ed5f8065c))
* Update various dependencies ([#1614](https://github.com/googleapis/gapic-generator-typescript/issues/1614)) ([17a1772](https://github.com/googleapis/gapic-generator-typescript/commit/17a1772c3e918e380af310bee23a996c6c37d46f))

## [4.6.1](https://github.com/googleapis/gapic-generator-typescript/compare/v4.6.0...v4.6.1) (2024-05-29)


### Bug Fixes

* **deps:** Update dependency google-gax to ^4.3.4 ([#1594](https://github.com/googleapis/gapic-generator-typescript/issues/1594)) ([77a9347](https://github.com/googleapis/gapic-generator-typescript/commit/77a93471a715887708683ecdd11df1310ccfd461))
* **deps:** Update dependency proto3-json-serializer to ^2.0.2 ([#1596](https://github.com/googleapis/gapic-generator-typescript/issues/1596)) ([4bcdde3](https://github.com/googleapis/gapic-generator-typescript/commit/4bcdde3f60a1f5119d11f29276c63f4ea6144369))
* Update generator to generate location mixin separately ([#1598](https://github.com/googleapis/gapic-generator-typescript/issues/1598)) ([13854a4](https://github.com/googleapis/gapic-generator-typescript/commit/13854a447df8acfbe6703a2b62052f7338323a87))

## [4.6.0](https://github.com/googleapis/gapic-generator-typescript/compare/v4.5.0...v4.6.0) (2024-05-15)


### Features

* Add apiVersion to x-goog headers ([#1576](https://github.com/googleapis/gapic-generator-typescript/issues/1576)) ([2ed5cbb](https://github.com/googleapis/gapic-generator-typescript/commit/2ed5cbbf33683a941e3fe30a0e00108c94e295b8))
* Add new API version to protos ([#1560](https://github.com/googleapis/gapic-generator-typescript/issues/1560)) ([9e2005f](https://github.com/googleapis/gapic-generator-typescript/commit/9e2005f9359f55511bdee6a54e9e4e42aa0eb4d5))
* Use ClientOptions gaxServerStreamingRetries value ([#1571](https://github.com/googleapis/gapic-generator-typescript/issues/1571)) ([86e68d2](https://github.com/googleapis/gapic-generator-typescript/commit/86e68d2e9bce783a80b6b3dba0e05b393f0fb998))


### Bug Fixes

* **deps:** Update dependency google-gax to ^4.3.2 ([#1562](https://github.com/googleapis/gapic-generator-typescript/issues/1562)) ([1a5e5ae](https://github.com/googleapis/gapic-generator-typescript/commit/1a5e5ae0a8cab13d4d85344cbda0ce5851c24eff))
* **deps:** Update dependency google-gax to ^4.3.3 ([#1583](https://github.com/googleapis/gapic-generator-typescript/issues/1583)) ([bb76ca8](https://github.com/googleapis/gapic-generator-typescript/commit/bb76ca80695635d6e101df1f6fef9e59eaaec1e4))
* **deps:** Update dependency protobufjs to v7.3.0 ([#1588](https://github.com/googleapis/gapic-generator-typescript/issues/1588)) ([3289424](https://github.com/googleapis/gapic-generator-typescript/commit/328942406d4f9e7207f82c9bed1c274374247cd6))
* Do not use gaxServerStreamingRetries for bidi or client streaming ([#1575](https://github.com/googleapis/gapic-generator-typescript/issues/1575)) ([a69b8b6](https://github.com/googleapis/gapic-generator-typescript/commit/a69b8b6814ac0e33cbcc95d59d4ba85641e267d1))

## [4.5.0](https://github.com/googleapis/gapic-generator-typescript/compare/v4.4.2...v4.5.0) (2024-03-21)


### Features

* Support GOOGLE_CLOUD_UNIVERSE_DOMAIN environment variable ([#1558](https://github.com/googleapis/gapic-generator-typescript/issues/1558)) ([884b02e](https://github.com/googleapis/gapic-generator-typescript/commit/884b02e8e1340faf7911b7ea17b5aed135a363db))

## [4.4.2](https://github.com/googleapis/gapic-generator-typescript/compare/v4.4.1...v4.4.2) (2024-02-23)


### Bug Fixes

* Add client library version to headers ([#1538](https://github.com/googleapis/gapic-generator-typescript/issues/1538)) ([df3e409](https://github.com/googleapis/gapic-generator-typescript/commit/df3e409e1577a077f0fc9eb97cbce58bd1e6035e))
* Allow bundlers to bundle JSON files correctly ([#1545](https://github.com/googleapis/gapic-generator-typescript/issues/1545)) ([f911ac8](https://github.com/googleapis/gapic-generator-typescript/commit/f911ac838d09a1ed0c4e56ea41039a953ed0741c))
* **deps:** Update dependency google-gax to ^4.3.1 ([#1540](https://github.com/googleapis/gapic-generator-typescript/issues/1540)) ([846c62e](https://github.com/googleapis/gapic-generator-typescript/commit/846c62edc09979215c9643959af86befd2557996))
* Export types from protos in esm ([#1543](https://github.com/googleapis/gapic-generator-typescript/issues/1543)) ([28f06d6](https://github.com/googleapis/gapic-generator-typescript/commit/28f06d64f55aec7f77a485a0b97119654e00ce0d))

## [4.4.1](https://github.com/googleapis/gapic-generator-typescript/compare/v4.4.0...v4.4.1) (2024-02-06)


### Bug Fixes

* Remove name conflict for APIs that have servicePath ([#1531](https://github.com/googleapis/gapic-generator-typescript/issues/1531)) ([9312781](https://github.com/googleapis/gapic-generator-typescript/commit/93127813253aac41bdd6f88ecda68e11c701b52c))

## [4.4.0](https://github.com/googleapis/gapic-generator-typescript/compare/v4.3.0...v4.4.0) (2024-02-02)


### Features

* Add UUID autogeneration for fields listed as autoPopulate in service.yaml ([#1511](https://github.com/googleapis/gapic-generator-typescript/issues/1511)) ([e731e91](https://github.com/googleapis/gapic-generator-typescript/commit/e731e912537599540c9efbe158409ab0f78c8882))
* Implement support for Trusted Private Cloud ([#1529](https://github.com/googleapis/gapic-generator-typescript/issues/1529)) ([74149e1](https://github.com/googleapis/gapic-generator-typescript/commit/74149e1228f5403134ad67c29885f68076ade253))


### Bug Fixes

* **deps:** Update dependency proto3-json-serializer to ^2.0.1 ([#1521](https://github.com/googleapis/gapic-generator-typescript/issues/1521)) ([f68039b](https://github.com/googleapis/gapic-generator-typescript/commit/f68039b8932e4489f08e529661eee1d5348755ae))
* **deps:** Update dependency protobufjs to v7.2.6 ([#1519](https://github.com/googleapis/gapic-generator-typescript/issues/1519)) ([58c2334](https://github.com/googleapis/gapic-generator-typescript/commit/58c23344c6b7d9088ddd225ac32ef90c90ba7acf))
* Revert new streaming behavior ([#1528](https://github.com/googleapis/gapic-generator-typescript/issues/1528)) ([605e40a](https://github.com/googleapis/gapic-generator-typescript/commit/605e40a44095f1e9f2c0f8466cc6fb1be6815568))
* **samples:** Remove useless await in async iteration sample ([#1527](https://github.com/googleapis/gapic-generator-typescript/issues/1527)) ([0bdb742](https://github.com/googleapis/gapic-generator-typescript/commit/0bdb74243c6eef89200b35abc0486fd897145d9e))

## [4.3.0](https://github.com/googleapis/gapic-generator-typescript/compare/v4.2.0...v4.3.0) (2024-01-18)


### Features

* Add system tests to ESM ([#1495](https://github.com/googleapis/gapic-generator-typescript/issues/1495)) ([1b2c036](https://github.com/googleapis/gapic-generator-typescript/commit/1b2c036d63693d9fc9b5f0d7478741d71d92702b))
* Use ESM types for ESM ([#1503](https://github.com/googleapis/gapic-generator-typescript/issues/1503)) ([d7f9d7a](https://github.com/googleapis/gapic-generator-typescript/commit/d7f9d7a2a9da246f3a26a3fbb21b7f10e9f987a7))


### Bug Fixes

* **deps:** Update dependency @types/js-yaml to ^4.0.9 ([#1486](https://github.com/googleapis/gapic-generator-typescript/issues/1486)) ([5de2050](https://github.com/googleapis/gapic-generator-typescript/commit/5de20507cb754997c47606f244b0b72ff207be42))
* **deps:** Update gapic-tools and gax for new proto ([#1517](https://github.com/googleapis/gapic-generator-typescript/issues/1517)) ([eeb8851](https://github.com/googleapis/gapic-generator-typescript/commit/eeb88514e90eb98b7d0d4be7c86217c0681e8ab8))
* Fix protos import in index files ([#1498](https://github.com/googleapis/gapic-generator-typescript/issues/1498)) ([eb0e74d](https://github.com/googleapis/gapic-generator-typescript/commit/eb0e74d151c155e3b5ea58a100f09dbeb68df280)), closes [#1496](https://github.com/googleapis/gapic-generator-typescript/issues/1496)
* Remove log message when methodConfig is undefined ([4173a45](https://github.com/googleapis/gapic-generator-typescript/commit/4173a45491caa232655fcfab6d6c4fb5126400e0))
* Use new gax streaming retries ([#1518](https://github.com/googleapis/gapic-generator-typescript/issues/1518)) ([8da1195](https://github.com/googleapis/gapic-generator-typescript/commit/8da1195417063a02170db81032badcb526b31952))

## [4.2.0](https://github.com/googleapis/gapic-generator-typescript/compare/v4.1.0...v4.2.0) (2023-11-07)


### Features

* Move compileProtos from google-gax to generator ([#1484](https://github.com/googleapis/gapic-generator-typescript/issues/1484)) ([b787004](https://github.com/googleapis/gapic-generator-typescript/commit/b787004b92aaa3ceeb21fe5e4563fb6da3914ad9))


### Bug Fixes

* **deps:** Update dependency @types/js-yaml to ^4.0.7 ([#1480](https://github.com/googleapis/gapic-generator-typescript/issues/1480)) ([4912acb](https://github.com/googleapis/gapic-generator-typescript/commit/4912acb94ed684d0326ad4defaf6d443379679a9))
* **deps:** Update dependency google-gax to ^4.0.5 ([#1485](https://github.com/googleapis/gapic-generator-typescript/issues/1485)) ([98f1ec8](https://github.com/googleapis/gapic-generator-typescript/commit/98f1ec876484fcd212ebb675a1d31d8db330e4d2))
* Small esm fixes and add esm-system tests ([#1475](https://github.com/googleapis/gapic-generator-typescript/issues/1475)) ([c6f9acb](https://github.com/googleapis/gapic-generator-typescript/commit/c6f9acb6722756c4e20cdddb4b49105f14fb6fea))

## [4.1.0](https://github.com/googleapis/gapic-generator-typescript/compare/v4.0.3...v4.1.0) (2023-09-26)


### Features

* Add ESM path to generator ([#1402](https://github.com/googleapis/gapic-generator-typescript/issues/1402)) ([2899014](https://github.com/googleapis/gapic-generator-typescript/commit/28990148c4122de8f52c6f3b7882e68228493582))


### Bug Fixes

* **deps:** Update dependency @types/js-yaml to ^4.0.6 ([#1449](https://github.com/googleapis/gapic-generator-typescript/issues/1449)) ([9661cdb](https://github.com/googleapis/gapic-generator-typescript/commit/9661cdb1fb0a20e7dce47ae18161ac15ed9e26f9))
* **deps:** Update dependency google-gax to ^4.0.4 ([#1448](https://github.com/googleapis/gapic-generator-typescript/issues/1448)) ([3564794](https://github.com/googleapis/gapic-generator-typescript/commit/3564794c3789532ccfd67224399f7e37e69d6bbc))
* **deps:** Update dependency google-gax to ^4.0.4 ([#1462](https://github.com/googleapis/gapic-generator-typescript/issues/1462)) ([e9f46bb](https://github.com/googleapis/gapic-generator-typescript/commit/e9f46bb90e8cd721c8d8ac59997dcd9c19f0ab16))

## [4.0.3](https://github.com/googleapis/gapic-generator-typescript/compare/v4.0.2...v4.0.3) (2023-08-23)


### Bug Fixes

* **deps:** Update dependency protobufjs to v7.2.5 ([#1432](https://github.com/googleapis/gapic-generator-typescript/issues/1432)) ([6dc1006](https://github.com/googleapis/gapic-generator-typescript/commit/6dc1006bfebf878283bc5af426d0c4fb392d00cb))
* Simplify HTTP REST fallback setup ([#1434](https://github.com/googleapis/gapic-generator-typescript/issues/1434)) ([a82d0bd](https://github.com/googleapis/gapic-generator-typescript/commit/a82d0bd75a1ce13d3bbe268fe988ee6e8629f057))

## [4.0.2](https://github.com/googleapis/gapic-generator-typescript/compare/v4.0.1...v4.0.2) (2023-08-07)


### Bug Fixes

* **deps:** Update dependency proto3-json-serializer to v2 ([#1422](https://github.com/googleapis/gapic-generator-typescript/issues/1422)) ([ff7a2f7](https://github.com/googleapis/gapic-generator-typescript/commit/ff7a2f70ccc171ace69aa2e2b6f09a66f72ad730))

## [4.0.1](https://github.com/googleapis/gapic-generator-typescript/compare/v4.0.0...v4.0.1) (2023-08-07)


### Bug Fixes

* **deps:** Update dependency google-gax to ^4.0.3 ([#1417](https://github.com/googleapis/gapic-generator-typescript/issues/1417)) ([f253cf7](https://github.com/googleapis/gapic-generator-typescript/commit/f253cf7d5ff0b4e7a77939828cb30b1c1bece9fe))
* Disable retry-request for stream closed test ([#1421](https://github.com/googleapis/gapic-generator-typescript/issues/1421)) ([2a35f78](https://github.com/googleapis/gapic-generator-typescript/commit/2a35f78799e95e76c52d0248afb30a852a027ad4))

## [4.0.0](https://github.com/googleapis/gapic-generator-typescript/compare/v3.0.7...v4.0.0) (2023-07-26)


### ⚠ BREAKING CHANGES

* correct IAM return types ([#1407](https://github.com/googleapis/gapic-generator-typescript/issues/1407))

### Bug Fixes

* Correct IAM return types ([#1407](https://github.com/googleapis/gapic-generator-typescript/issues/1407)) ([945e90f](https://github.com/googleapis/gapic-generator-typescript/commit/945e90f18aaffc6db93d296ee000d45ee68ebe72))
* Depend on protobufjs directly, update typescript, gts ([#1411](https://github.com/googleapis/gapic-generator-typescript/issues/1411)) ([fc4f5d9](https://github.com/googleapis/gapic-generator-typescript/commit/fc4f5d9f193e73d20f31d55a99e12d31686d0b2a))
* **deps:** Update dependency google-gax to ^4.0.2 ([#1414](https://github.com/googleapis/gapic-generator-typescript/issues/1414)) ([cdc7249](https://github.com/googleapis/gapic-generator-typescript/commit/cdc7249d0fde29c5023e0f793cf6ed36f0ad3530))

## [3.0.7](https://github.com/googleapis/gapic-generator-typescript/compare/v3.0.6...v3.0.7) (2023-06-01)


### Bug Fixes

* Do not generate docs-test script ([#1391](https://github.com/googleapis/gapic-generator-typescript/issues/1391)) ([fe5af77](https://github.com/googleapis/gapic-generator-typescript/commit/fe5af77e3dcc9b28eebc2243e8fc497116af0a15))
* Remove linkinator config ([#1395](https://github.com/googleapis/gapic-generator-typescript/issues/1395)) ([4b21891](https://github.com/googleapis/gapic-generator-typescript/commit/4b21891966bf1347a928eb5e0c732406e945366c))

## [3.0.6](https://github.com/googleapis/gapic-generator-typescript/compare/v3.0.5...v3.0.6) (2023-05-16)


### Bug Fixes

* Add explicit Bazel dependency on protos.json ([#1383](https://github.com/googleapis/gapic-generator-typescript/issues/1383)) ([dcc686f](https://github.com/googleapis/gapic-generator-typescript/commit/dcc686f2bbf3337640bf8385d1e511a54f41b2bd))
* **deps:** Update dependency google-gax to ^3.6.0 ([#1369](https://github.com/googleapis/gapic-generator-typescript/issues/1369)) ([1d0d6f6](https://github.com/googleapis/gapic-generator-typescript/commit/1d0d6f6f58cad6cd62ac500be79c5642db2a2b27))
* **deps:** Update dependency long to ^5.2.3 ([#1365](https://github.com/googleapis/gapic-generator-typescript/issues/1365)) ([d6ef18a](https://github.com/googleapis/gapic-generator-typescript/commit/d6ef18a1c7204fdb86a60fa8961f0a9508a71e31))
* **deps:** Update dependency nunjucks to ^3.2.4 ([#1366](https://github.com/googleapis/gapic-generator-typescript/issues/1366)) ([54d9c80](https://github.com/googleapis/gapic-generator-typescript/commit/54d9c8075033346fd91e259b3fa5d526f9497e51))
* **deps:** Update dependency proto3-json-serializer to ^1.1.1 ([#1372](https://github.com/googleapis/gapic-generator-typescript/issues/1372)) ([11684ec](https://github.com/googleapis/gapic-generator-typescript/commit/11684ec2f024edb4eedd4109c1a58d0e5b0ba244))
* **deps:** Update dependency yargs to ^17.7.2 ([#1374](https://github.com/googleapis/gapic-generator-typescript/issues/1374)) ([d127f57](https://github.com/googleapis/gapic-generator-typescript/commit/d127f57998b1f758dc423f10889d1d51fc639a53))
* Replace markdown links with tsdoc compatible link tags ([#1361](https://github.com/googleapis/gapic-generator-typescript/issues/1361)) ([9bc27d5](https://github.com/googleapis/gapic-generator-typescript/commit/9bc27d5bd6bd4cd63e33d05a3d00fa62f4f527d8))

## [3.0.5](https://github.com/googleapis/gapic-generator-typescript/compare/v3.0.4...v3.0.5) (2023-03-27)


### Bug Fixes

* **deps:** Update dependency google-gax to ^3.5.8 ([#1356](https://github.com/googleapis/gapic-generator-typescript/issues/1356)) ([3ea002b](https://github.com/googleapis/gapic-generator-typescript/commit/3ea002bef7a8aa72e86cccf51ae3317ba781c256))
* Ensure links are prefixed with "protos." ([#1351](https://github.com/googleapis/gapic-generator-typescript/issues/1351)) ([ca2387f](https://github.com/googleapis/gapic-generator-typescript/commit/ca2387f21af8c808293df2f5049ffee22358f49b))

## [3.0.4](https://github.com/googleapis/gapic-generator-typescript/compare/v3.0.3...v3.0.4) (2023-03-02)


### Bug Fixes

* **deps:** Update dependency yargs to ^17.7.0 ([#1336](https://github.com/googleapis/gapic-generator-typescript/issues/1336)) ([f5b43e2](https://github.com/googleapis/gapic-generator-typescript/commit/f5b43e2631b9779df14481c9399fc0d6d823edff))
* **deps:** Update dependency yargs to ^17.7.1 ([#1342](https://github.com/googleapis/gapic-generator-typescript/issues/1342)) ([88e21f5](https://github.com/googleapis/gapic-generator-typescript/commit/88e21f517eada3a001e908065c6eaaac5b5ace0b))
* Rename snippet metadata file ([#1343](https://github.com/googleapis/gapic-generator-typescript/issues/1343)) ([fbab492](https://github.com/googleapis/gapic-generator-typescript/commit/fbab4920e70d63a22f9941980511ed29cc69d937))
* Update generated samples to reflect string arrays ([#1331](https://github.com/googleapis/gapic-generator-typescript/issues/1331)) ([e49e945](https://github.com/googleapis/gapic-generator-typescript/commit/e49e9450eaebd5da8f7be1efaf71f3fda3317a2e))

## [3.0.3](https://github.com/googleapis/gapic-generator-typescript/compare/v3.0.2...v3.0.3) (2023-02-13)


### Bug Fixes

* **deps:** Update dependency google-gax to ^3.5.7 ([#1323](https://github.com/googleapis/gapic-generator-typescript/issues/1323)) ([178dcf0](https://github.com/googleapis/gapic-generator-typescript/commit/178dcf039caa7bedf24e779e9f829effae11de81))
* Do not fail if service yaml does not list any apis ([#1325](https://github.com/googleapis/gapic-generator-typescript/issues/1325)) ([28a980a](https://github.com/googleapis/gapic-generator-typescript/commit/28a980a42e7d49d3b90b0cf1391e3b6f8348547e))
* Make error message more visible ([#1330](https://github.com/googleapis/gapic-generator-typescript/issues/1330)) ([9c53c64](https://github.com/googleapis/gapic-generator-typescript/commit/9c53c648871718585a015566e940f4267bc4297b))
* Use correct syntax for inline link tags ([#1328](https://github.com/googleapis/gapic-generator-typescript/issues/1328)) ([801a54d](https://github.com/googleapis/gapic-generator-typescript/commit/801a54d450c1b770593f54731161093009626d1e))
* Use the official rules_ts ([#1329](https://github.com/googleapis/gapic-generator-typescript/issues/1329)) ([4aef706](https://github.com/googleapis/gapic-generator-typescript/commit/4aef70624d39b904000aa201100c87dfd5b8ea05))

## [3.0.2](https://github.com/googleapis/gapic-generator-typescript/compare/v3.0.1...v3.0.2) (2023-02-09)


### Bug Fixes

* Add condition for IAM mixin for stubSimpleCall in gapic_$service_$version.ts.njk ([#1321](https://github.com/googleapis/gapic-generator-typescript/issues/1321)) ([22197aa](https://github.com/googleapis/gapic-generator-typescript/commit/22197aa0b2c469a2c225df8df08708b76e0c334c))

## [3.0.1](https://github.com/googleapis/gapic-generator-typescript/compare/v3.0.0...v3.0.1) (2023-02-06)


### Bug Fixes

* Only ignore folders in the top level ([#1318](https://github.com/googleapis/gapic-generator-typescript/issues/1318)) ([c6b0bfe](https://github.com/googleapis/gapic-generator-typescript/commit/c6b0bfea43b1269a937a53b1e0cce7189a60766b))

## [3.0.0](https://github.com/googleapis/gapic-generator-typescript/compare/v2.18.2...v3.0.0) (2023-02-03)


### ⚠ BREAKING CHANGES

* convert to ESM, use Aspect build rules ([#1307](https://github.com/googleapis/gapic-generator-typescript/issues/1307))

### Features

* Convert to ESM, use Aspect build rules ([#1307](https://github.com/googleapis/gapic-generator-typescript/issues/1307)) ([1653bb0](https://github.com/googleapis/gapic-generator-typescript/commit/1653bb0352c0ee4b53a9c005e97cc19e79aa067c))


### Bug Fixes

* **deps:** Update dependency google-gax to ^3.5.6 ([#1310](https://github.com/googleapis/gapic-generator-typescript/issues/1310)) ([dbebd2a](https://github.com/googleapis/gapic-generator-typescript/commit/dbebd2a12e02f72d9859f7b3cfcb294493f11c67))
* **deps:** Update dependency yargs to ^17.6.0 ([#1282](https://github.com/googleapis/gapic-generator-typescript/issues/1282)) ([5291da0](https://github.com/googleapis/gapic-generator-typescript/commit/5291da08e9db0bc7e694f7ce5142a98a5e3cf682))
* Update .gitignore file to include everything in the proto folder ([#1304](https://github.com/googleapis/gapic-generator-typescript/issues/1304)) ([d1d7399](https://github.com/googleapis/gapic-generator-typescript/commit/d1d7399c613535efbe0f93bc29faa413ba5f264a))

## [2.18.2](https://github.com/googleapis/gapic-generator-typescript/compare/v2.18.1...v2.18.2) (2022-09-27)


### Bug Fixes

* Mixins override command line processing ([#1277](https://github.com/googleapis/gapic-generator-typescript/issues/1277)) ([03bf5a7](https://github.com/googleapis/gapic-generator-typescript/commit/03bf5a73cf09abf2a394a13d7ceb4a05adf6912d))

## [2.18.1](https://github.com/googleapis/gapic-generator-typescript/compare/v2.18.0...v2.18.1) (2022-09-23)


### Bug Fixes

* **deps:** Update dependency google-gax to ^3.5.2 ([#1271](https://github.com/googleapis/gapic-generator-typescript/issues/1271)) ([8b1c234](https://github.com/googleapis/gapic-generator-typescript/commit/8b1c23453c0dbd4aa440d6b78fcaf455abfdf091))
* **deps:** Update dependency protobufjs to ^7.1.2 ([#1272](https://github.com/googleapis/gapic-generator-typescript/issues/1272)) ([9dfd102](https://github.com/googleapis/gapic-generator-typescript/commit/9dfd1020db6ca3b6e84b24c4e35bcbb4eca7fe85))

## [2.18.0](https://github.com/googleapis/gapic-generator-typescript/compare/v2.17.0...v2.18.0) (2022-09-20)


### Features

* An option to override mixins ([#1266](https://github.com/googleapis/gapic-generator-typescript/issues/1266)) ([2546855](https://github.com/googleapis/gapic-generator-typescript/commit/2546855c516ca93417db1f0ad993604ebb85f43f))


### Bug Fixes

* Remove LRO mixin if there are no LRO methods ([#1262](https://github.com/googleapis/gapic-generator-typescript/issues/1262)) ([2d28ae4](https://github.com/googleapis/gapic-generator-typescript/commit/2d28ae41121e298e9078f2ef190c4224e39273ab))
* Use fully qualified request type name in tests ([#1267](https://github.com/googleapis/gapic-generator-typescript/issues/1267)) ([238156e](https://github.com/googleapis/gapic-generator-typescript/commit/238156ed0352e7d9729ab2eca24ef274b7436419))

## [2.17.0](https://github.com/googleapis/gapic-generator-typescript/compare/v2.16.1...v2.17.0) (2022-09-14)


### Features

* Option to request REST numeric enum values ([#1251](https://github.com/googleapis/gapic-generator-typescript/issues/1251)) ([38427db](https://github.com/googleapis/gapic-generator-typescript/commit/38427db4f4e6131ce1013073ab22afc593ef891b))


### Bug Fixes

* **deps:** Update dependency google-gax to ^3.4.0 ([#1240](https://github.com/googleapis/gapic-generator-typescript/issues/1240)) ([e1307ad](https://github.com/googleapis/gapic-generator-typescript/commit/e1307ad18b86442491a48ef3e4b999bde17573d9))
* **deps:** Update dependency google-gax to ^3.5.0 ([#1247](https://github.com/googleapis/gapic-generator-typescript/issues/1247)) ([d62fea1](https://github.com/googleapis/gapic-generator-typescript/commit/d62fea15263f3008484c18828ecbc082323e3c12))
* **deps:** Update dependency google-gax to ^3.5.1 ([#1257](https://github.com/googleapis/gapic-generator-typescript/issues/1257)) ([52a84fe](https://github.com/googleapis/gapic-generator-typescript/commit/52a84fead40fa4d28b0be8694eaca8da169dc23f))
* **deps:** Update dependency protobufjs to ^7.1.1 ([#1256](https://github.com/googleapis/gapic-generator-typescript/issues/1256)) ([d903269](https://github.com/googleapis/gapic-generator-typescript/commit/d903269a1de54d597530e1b97ea2fe778a468b06))
* Minify proto JSONs in the build folder of the generated library ([#1258](https://github.com/googleapis/gapic-generator-typescript/issues/1258)) ([b0c2325](https://github.com/googleapis/gapic-generator-typescript/commit/b0c232510ad25f0580e12f80e118e0c38a4db353))
* Preserve default values in x-goog-request-params ([#1250](https://github.com/googleapis/gapic-generator-typescript/issues/1250)) ([#1248](https://github.com/googleapis/gapic-generator-typescript/issues/1248)) ([f91b28a](https://github.com/googleapis/gapic-generator-typescript/commit/f91b28aead45de514859e5bda2758b37b794c101))

## [2.16.1](https://github.com/googleapis/gapic-generator-typescript/compare/v2.16.0...v2.16.1) (2022-08-30)


### Bug Fixes

* **deps:** update dependency google-gax to ^3.3.1 ([#1234](https://github.com/googleapis/gapic-generator-typescript/issues/1234)) ([9900e88](https://github.com/googleapis/gapic-generator-typescript/commit/9900e88b2756b8fe1b4f48736f3689098a6bfc84))
* **deps:** update dependency protobufjs to ^7.1.0 ([#1228](https://github.com/googleapis/gapic-generator-typescript/issues/1228)) ([0066ceb](https://github.com/googleapis/gapic-generator-typescript/commit/0066ceba9d825a0408f5a024658288725c036225))
* use _gaxModule when accessing gax for bundling ([#1232](https://github.com/googleapis/gapic-generator-typescript/issues/1232)) ([2e8611a](https://github.com/googleapis/gapic-generator-typescript/commit/2e8611aa880b4f3a99d3f10ac2864ab19af38321))

## [2.16.0](https://github.com/googleapis/gapic-generator-typescript/compare/v2.15.4...v2.16.0) (2022-08-26)


### Features

* allow passing gax instance ([#1224](https://github.com/googleapis/gapic-generator-typescript/issues/1224)) ([f0e6aeb](https://github.com/googleapis/gapic-generator-typescript/commit/f0e6aebab8fb61c106e5631b0220747ace04b825))


### Bug Fixes

* **deps:** update dependency google-gax to ^3.2.1 ([#1218](https://github.com/googleapis/gapic-generator-typescript/issues/1218)) ([1e8af28](https://github.com/googleapis/gapic-generator-typescript/commit/1e8af2876c900208117b9af0eddd168d08d164a4))
* **deps:** update dependency google-gax to ^3.2.2 ([#1223](https://github.com/googleapis/gapic-generator-typescript/issues/1223)) ([c2e5bb5](https://github.com/googleapis/gapic-generator-typescript/commit/c2e5bb53c49e926840cd311e58b88865fa7d261c))
* **deps:** update dependency google-gax to ^3.3.0 ([#1227](https://github.com/googleapis/gapic-generator-typescript/issues/1227)) ([1d04855](https://github.com/googleapis/gapic-generator-typescript/commit/1d04855ca907dc83d367172ee65f4821c8725cf5))

## [2.15.4](https://github.com/googleapis/gapic-generator-typescript/compare/v2.15.3...v2.15.4) (2022-08-19)


### Bug Fixes

* bring Docker image back to work ([#1206](https://github.com/googleapis/gapic-generator-typescript/issues/1206)) ([37ebe6b](https://github.com/googleapis/gapic-generator-typescript/commit/37ebe6bfb203e55a04d0903aa2f71190986e09b4))
* **deps:** rollback to use webpack 4 ([#1186](https://github.com/googleapis/gapic-generator-typescript/issues/1186)) ([b7dfa5a](https://github.com/googleapis/gapic-generator-typescript/commit/b7dfa5a40c8a5303525d95afb96e801eaf6834aa))
* **deps:** update dependency fs-extra to ^10.1.0 ([#1188](https://github.com/googleapis/gapic-generator-typescript/issues/1188)) ([6b782dd](https://github.com/googleapis/gapic-generator-typescript/commit/6b782dd417b8b49059d12d75576339622030c050))
* **deps:** update dependency google-gax to ^3.1.4 ([#1175](https://github.com/googleapis/gapic-generator-typescript/issues/1175)) ([2ed4cd5](https://github.com/googleapis/gapic-generator-typescript/commit/2ed4cd53788e74eb8ce9f5441ae52d64d7a25ddd))
* **deps:** update dependency google-gax to ^3.2.0 ([#1212](https://github.com/googleapis/gapic-generator-typescript/issues/1212)) ([a8bbc85](https://github.com/googleapis/gapic-generator-typescript/commit/a8bbc855a409f796cd86a6a474365b780cb80def))
* **deps:** update dependency long to ^5.2.0 ([#1176](https://github.com/googleapis/gapic-generator-typescript/issues/1176)) ([4a18cc2](https://github.com/googleapis/gapic-generator-typescript/commit/4a18cc2579be54f98ef58c3f1ecc66d7d08bc748))
* **deps:** update dependency protobufjs to v7 ([#1166](https://github.com/googleapis/gapic-generator-typescript/issues/1166)) ([123b2ec](https://github.com/googleapis/gapic-generator-typescript/commit/123b2ece491a138cbd41bcbd8eb70ab2b9d87ef3))
* **deps:** update dependency yargs to ^17.5.1 ([#1190](https://github.com/googleapis/gapic-generator-typescript/issues/1190)) ([13c1b02](https://github.com/googleapis/gapic-generator-typescript/commit/13c1b027907e2fb0ffa94a3ff743e3995dc7387e))
* no unused var in tests, reformat ([#1162](https://github.com/googleapis/gapic-generator-typescript/issues/1162)) ([ae96e0b](https://github.com/googleapis/gapic-generator-typescript/commit/ae96e0bb0596ea7be6781395a574720fe7d7ae29))
* pass fallback to createApiCall for browser ([#1216](https://github.com/googleapis/gapic-generator-typescript/issues/1216)) ([7bad386](https://github.com/googleapis/gapic-generator-typescript/commit/7bad3867dabc8132a47f755a6a81f970becabc3c))
* **samples:** add disclaimer ([#1211](https://github.com/googleapis/gapic-generator-typescript/issues/1211)) ([c0fd282](https://github.com/googleapis/gapic-generator-typescript/commit/c0fd28210ff9f400350bfe9526e598f8e84d630d))

## [2.15.3](https://github.com/googleapis/gapic-generator-typescript/compare/v2.15.2...v2.15.3) (2022-07-20)


### Bug Fixes

* proper processing of routing headers ([#1160](https://github.com/googleapis/gapic-generator-typescript/issues/1160)) ([6e9f77f](https://github.com/googleapis/gapic-generator-typescript/commit/6e9f77f5f1251f539202b9ebf65ca9fff3f0d117))

## [2.15.2](https://github.com/googleapis/gapic-generator-typescript/compare/v2.15.1...v2.15.2) (2022-07-01)


### Bug Fixes

* **deps:** update all dependencies (major) ([#1135](https://github.com/googleapis/gapic-generator-typescript/issues/1135)) ([732d192](https://github.com/googleapis/gapic-generator-typescript/commit/732d192eee35ff4794df5ab62239f323bce7ca4a))
* follow case convention [#1149](https://github.com/googleapis/gapic-generator-typescript/issues/1149) in generated tests ([#1157](https://github.com/googleapis/gapic-generator-typescript/issues/1157)) ([365a7cd](https://github.com/googleapis/gapic-generator-typescript/commit/365a7cd8135aadd133c53abd579e671851d4878f))

## [2.15.1](https://github.com/googleapis/gapic-generator-typescript/compare/v2.15.0...v2.15.1) (2022-06-23)


### Bug Fixes

* trigger release for [#1151](https://github.com/googleapis/gapic-generator-typescript/issues/1151) ([#1152](https://github.com/googleapis/gapic-generator-typescript/issues/1152)) ([3d658ac](https://github.com/googleapis/gapic-generator-typescript/commit/3d658acddaa1ac81ea583f492909ecef38bb43bd))

## [2.15.0](https://github.com/googleapis/gapic-generator-typescript/compare/v2.14.6...v2.15.0) (2022-06-17)


### Features

* support regapic LRO ([#1143](https://github.com/googleapis/gapic-generator-typescript/issues/1143)) ([cb9f737](https://github.com/googleapis/gapic-generator-typescript/commit/cb9f737b2e7d458e859fb7900202489fe28912ba))


### Bug Fixes

* camel case for multiple capital letters ([#1149](https://github.com/googleapis/gapic-generator-typescript/issues/1149)) ([cdf4c71](https://github.com/googleapis/gapic-generator-typescript/commit/cdf4c71fe132f15d0661b8b3f9ce7a0aecbce395))

## [2.14.6](https://github.com/googleapis/gapic-generator-typescript/compare/v2.14.5...v2.14.6) (2022-06-10)


### Bug Fixes

* unit tests for LRO and Location need async iteration stub ([#1145](https://github.com/googleapis/gapic-generator-typescript/issues/1145)) ([44e5804](https://github.com/googleapis/gapic-generator-typescript/commit/44e5804b4ad9c0366dbcc86ffd2a66f024953b05))

### [2.14.5](https://github.com/googleapis/gapic-generator-typescript/compare/v2.14.4...v2.14.5) (2022-05-23)


### Bug Fixes

* use optional chaining for routing parameters ([#1138](https://github.com/googleapis/gapic-generator-typescript/issues/1138)) ([b1aa357](https://github.com/googleapis/gapic-generator-typescript/commit/b1aa3577bdcd5b742516136b1753919485504819))

### [2.14.4](https://github.com/googleapis/gapic-generator-typescript/compare/v2.14.3...v2.14.4) (2022-05-10)


### Bug Fixes

* determine transport for construct StreamDescriptor ([#1131](https://github.com/googleapis/gapic-generator-typescript/issues/1131)) ([b542bcf](https://github.com/googleapis/gapic-generator-typescript/commit/b542bcf995200c00a394d328a0c968d3eb1436d7))

### [2.14.3](https://github.com/googleapis/gapic-generator-typescript/compare/v2.14.2...v2.14.3) (2022-04-27)


### Bug Fixes

* dynamic route fix ([#1130](https://github.com/googleapis/gapic-generator-typescript/issues/1130)) ([e6cd782](https://github.com/googleapis/gapic-generator-typescript/commit/e6cd782865dfd7ba3d09d2b42a2746ac2d1dc7fa))

### [2.14.2](https://github.com/googleapis/gapic-generator-typescript/compare/v2.14.1...v2.14.2) (2022-03-15)


### Bug Fixes

* closed method unit test ([#1121](https://github.com/googleapis/gapic-generator-typescript/issues/1121)) ([56dadc8](https://github.com/googleapis/gapic-generator-typescript/commit/56dadc887f4581356db4b6f8be52bbd31ddec795))
* rename path template params which is reserved word in strict mode ([#1124](https://github.com/googleapis/gapic-generator-typescript/issues/1124)) ([e1ebf3a](https://github.com/googleapis/gapic-generator-typescript/commit/e1ebf3aecebf11c78ea77bb9ba275883a8ff2237))
* update comment for diregapic LRO method with map response ([#1123](https://github.com/googleapis/gapic-generator-typescript/issues/1123)) ([79ca616](https://github.com/googleapis/gapic-generator-typescript/commit/79ca616c0ae2f4055563cc0ff513a89facf47c44))

### [2.14.1](https://github.com/googleapis/gapic-generator-typescript/compare/v2.14.0...v2.14.1) (2022-03-04)


### Bug Fixes

* should ignore google/rpc/context/*.proto ([#1119](https://github.com/googleapis/gapic-generator-typescript/issues/1119)) ([62d6913](https://github.com/googleapis/gapic-generator-typescript/commit/62d6913455d09e2fb406f4c44fa34509c1f0181f))

## [2.14.0](https://github.com/googleapis/gapic-generator-typescript/compare/v2.13.0...v2.14.0) (2022-02-15)


### Features

* add note to autogenerated samples for handwritten tags ([#1106](https://github.com/googleapis/gapic-generator-typescript/issues/1106)) ([759f2bb](https://github.com/googleapis/gapic-generator-typescript/commit/759f2bbcb2804a2fbd908e0fd30e8ab80a6321ba))


### Bug Fixes

* add coverage for close method ([#1109](https://github.com/googleapis/gapic-generator-typescript/issues/1109)) ([d886454](https://github.com/googleapis/gapic-generator-typescript/commit/d886454aba9039fbe9510c55321afbaac7d25e4f))
* anti-patten in close method and add unit test for unary call ([#1105](https://github.com/googleapis/gapic-generator-typescript/issues/1105)) ([a0f5fee](https://github.com/googleapis/gapic-generator-typescript/commit/a0f5fee0fc1fd15484c0a85a584afbef732c0754))
* lint of assigned value not being used ([#1103](https://github.com/googleapis/gapic-generator-typescript/issues/1103)) ([68af89c](https://github.com/googleapis/gapic-generator-typescript/commit/68af89c408a323a4af9021073645b93ad6a65928))
* make license header dynamic to change year ([#1107](https://github.com/googleapis/gapic-generator-typescript/issues/1107)) ([ecc7434](https://github.com/googleapis/gapic-generator-typescript/commit/ecc7434eeab0c54f5ae0c1401905cfd244ebe3d5))

## [2.13.0](https://github.com/googleapis/gapic-generator-typescript/compare/v2.12.2...v2.13.0) (2022-02-03)


### Features

* add snippet metadata file ([#1084](https://github.com/googleapis/gapic-generator-typescript/issues/1084)) ([5965e9c](https://github.com/googleapis/gapic-generator-typescript/commit/5965e9cfceedee3f93f8d998beea64087a4277f6))


### Bug Fixes

* close client with stream methodshould return stream object ([#1101](https://github.com/googleapis/gapic-generator-typescript/issues/1101)) ([40f23d1](https://github.com/googleapis/gapic-generator-typescript/commit/40f23d1d310dfd34e620a6d2f3e43d43f93fde77))

### [2.12.2](https://github.com/googleapis/gapic-generator-typescript/compare/v2.12.1...v2.12.2) (2022-02-01)


### Bug Fixes

* add check for undefined routing header parameters ([#1098](https://github.com/googleapis/gapic-generator-typescript/issues/1098)) ([b20e514](https://github.com/googleapis/gapic-generator-typescript/commit/b20e514d39efd1b958f536cf38df5b99f3b93a68))

### [2.12.1](https://github.com/googleapis/gapic-generator-typescript/compare/v2.12.0...v2.12.1) (2022-01-28)


### Bug Fixes

* remove empty else ([#1095](https://github.com/googleapis/gapic-generator-typescript/issues/1095)) ([52b2aa8](https://github.com/googleapis/gapic-generator-typescript/commit/52b2aa873aee307b84255d002a97cd27fed7936f))

## [2.12.0](https://github.com/googleapis/gapic-generator-typescript/compare/v2.11.0...v2.12.0) (2022-01-24)


### Features

* add handwritten_layer variable for handwritten samples ([#1065](https://github.com/googleapis/gapic-generator-typescript/issues/1065)) ([f614a1d](https://github.com/googleapis/gapic-generator-typescript/commit/f614a1d2c2820b4f80210b1f53826d212610006e))


### Bug Fixes

* add null request for bi_di stream call ([#1066](https://github.com/googleapis/gapic-generator-typescript/issues/1066)) ([1149cb1](https://github.com/googleapis/gapic-generator-typescript/commit/1149cb16463531694c580034cc05b9f659a0a058))
* change dynamic routing header field to camelCase ([#1091](https://github.com/googleapis/gapic-generator-typescript/issues/1091)) ([1e05e76](https://github.com/googleapis/gapic-generator-typescript/commit/1e05e7668fb7f4b40c448f784485a73719f9f90d))
* **deps:** update all dependencies ([#1067](https://github.com/googleapis/gapic-generator-typescript/issues/1067)) ([45c1e7e](https://github.com/googleapis/gapic-generator-typescript/commit/45c1e7ef53191d959b22cc1ed31cf6a38b1d6435))
* **deps:** update all dependencies ([#1083](https://github.com/googleapis/gapic-generator-typescript/issues/1083)) ([7820278](https://github.com/googleapis/gapic-generator-typescript/commit/7820278c77dcdb650066895cb7c018ae2d6cc4e6))
* **deps:** update dependency @types/js-yaml to ^4.0.5 ([#1062](https://github.com/googleapis/gapic-generator-typescript/issues/1062)) ([6ce721a](https://github.com/googleapis/gapic-generator-typescript/commit/6ce721aa72ceb0124e9c4a1d3cb0b2ea7bd1e7a8))
* ignore generating non-diregapic pagination with map response ([#1076](https://github.com/googleapis/gapic-generator-typescript/issues/1076)) ([b7dc09f](https://github.com/googleapis/gapic-generator-typescript/commit/b7dc09f6ad026476ea9a20abe331c2dfb033b113))
* **test:** update copyright year in baselines ([#1077](https://github.com/googleapis/gapic-generator-typescript/issues/1077)) ([d19e653](https://github.com/googleapis/gapic-generator-typescript/commit/d19e65355bde5a8cb1e3c1d5715ff4b7f1289f88))
* update test template for dynamic routing header ([#1058](https://github.com/googleapis/gapic-generator-typescript/issues/1058)) ([1f210d4](https://github.com/googleapis/gapic-generator-typescript/commit/1f210d4077562bad3783ef19820f07eaec1bb835))

## [2.11.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.10.0...v2.11.0) (2021-11-08)


### Features

* add example tags ([#1045](https://www.github.com/googleapis/gapic-generator-typescript/issues/1045)) ([c4466b9](https://www.github.com/googleapis/gapic-generator-typescript/commit/c4466b9d9da77c1690a6dec0e7b1687ec11b5dd3))

## [2.10.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.9.0...v2.10.0) (2021-11-08)


### Features

* add dynamic routing to generated client ([#1042](https://www.github.com/googleapis/gapic-generator-typescript/issues/1042)) ([afe38bf](https://www.github.com/googleapis/gapic-generator-typescript/commit/afe38bf0b36e50240684e3806f7505c009611a3f))


### Bug Fixes

* naming collision on samples ([#1034](https://www.github.com/googleapis/gapic-generator-typescript/issues/1034)) ([b1e522e](https://www.github.com/googleapis/gapic-generator-typescript/commit/b1e522e3f6b65766836db9f12a00bf531d71ed35))
* remove deprecated fields ([#1036](https://www.github.com/googleapis/gapic-generator-typescript/issues/1036)) ([dcdb895](https://www.github.com/googleapis/gapic-generator-typescript/commit/dcdb89599857db1715be3438a0a571ff3b05d6ce))
* replace empty objects with curly brackets instead of strings ([#1041](https://www.github.com/googleapis/gapic-generator-typescript/issues/1041)) ([b6c3957](https://www.github.com/googleapis/gapic-generator-typescript/commit/b6c395725d7b0d01e0dbed211fafbaf5764f4171))

## [2.9.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.8.0...v2.9.0) (2021-11-01)


### Features

* add dynamic routing annotation parsing functionality ([#1028](https://www.github.com/googleapis/gapic-generator-typescript/issues/1028)) ([793f885](https://www.github.com/googleapis/gapic-generator-typescript/commit/793f885ceadbd5716267bba81bc3539483256a17))
* remove markdown links ([#1004](https://www.github.com/googleapis/gapic-generator-typescript/issues/1004)) ([39de25d](https://www.github.com/googleapis/gapic-generator-typescript/commit/39de25d97e0a6a224e9a8ad39c8d1b0d250fd788))

## [2.8.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.7.0...v2.8.0) (2021-10-27)


### Features

* move comments in front of overloaded function ([#1030](https://www.github.com/googleapis/gapic-generator-typescript/issues/1030)) ([a0af610](https://www.github.com/googleapis/gapic-generator-typescript/commit/a0af610cc8f28c8ea001ee0d7669e1cbd44ce5a3))

## [2.7.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.6.4...v2.7.0) (2021-10-25)


### Features

* enable npm test to output errors ([#1023](https://www.github.com/googleapis/gapic-generator-typescript/issues/1023)) ([ca1736e](https://www.github.com/googleapis/gapic-generator-typescript/commit/ca1736efe7b879dc1191c42c2a3640e78eb0bfa8))


### Bug Fixes

* **deps:** update all dependencies ([#1020](https://www.github.com/googleapis/gapic-generator-typescript/issues/1020)) ([154d903](https://www.github.com/googleapis/gapic-generator-typescript/commit/154d90368e649fd333c5ae0f6b07a2a6d4620784))
* **deps:** update dependency google-gax to ^2.28.0 ([#1016](https://www.github.com/googleapis/gapic-generator-typescript/issues/1016)) ([0cd2911](https://www.github.com/googleapis/gapic-generator-typescript/commit/0cd291190a9e97ce55e0a6d1eef450db1ba64583))
* handle the fields with nums ([#1019](https://www.github.com/googleapis/gapic-generator-typescript/issues/1019)) ([6a24bf4](https://www.github.com/googleapis/gapic-generator-typescript/commit/6a24bf4acbf613855faa365e3e331ddf377ab500))

### [2.6.4](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.6.3...v2.6.4) (2021-10-18)


### Bug Fixes

* **deps:** update all dependencies ([#998](https://www.github.com/googleapis/gapic-generator-typescript/issues/998)) ([f6c25b0](https://www.github.com/googleapis/gapic-generator-typescript/commit/f6c25b0e8a0da4805d27f516c965e5b029c2c4c8))

### [2.6.3](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.6.2...v2.6.3) (2021-09-30)


### Bug Fixes

* **deps:** update all dependencies ([#993](https://www.github.com/googleapis/gapic-generator-typescript/issues/993)) ([0072eff](https://www.github.com/googleapis/gapic-generator-typescript/commit/0072eff4f3a1016b36a74cd98b0df6e5944a7770))

### [2.6.2](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.6.1...v2.6.2) (2021-09-27)


### Bug Fixes

* add api short name to generated sample region tag ([#987](https://www.github.com/googleapis/gapic-generator-typescript/issues/987)) ([4656468](https://www.github.com/googleapis/gapic-generator-typescript/commit/4656468eaa57390369a21d71f5ead776ebaa6148))

### [2.6.1](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.6.0...v2.6.1) (2021-09-22)


### Bug Fixes

* find protoc based on its bazel location ([#978](https://www.github.com/googleapis/gapic-generator-typescript/issues/978)) ([4a68f0c](https://www.github.com/googleapis/gapic-generator-typescript/commit/4a68f0c71efd0b073b80c03f9467493094a518e3))
* update region tags for generated samples ([#981](https://www.github.com/googleapis/gapic-generator-typescript/issues/981)) ([4d5f9f0](https://www.github.com/googleapis/gapic-generator-typescript/commit/4d5f9f09c9f9641881a0414f576342ac39400ee9))

## [2.6.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.5.0...v2.6.0) (2021-09-16)


### Features

* auto generate samples for each method ([#952](https://www.github.com/googleapis/gapic-generator-typescript/issues/952)) ([68fdeaa](https://www.github.com/googleapis/gapic-generator-typescript/commit/68fdeaa9c3fbb1bb04475acf149b523b82f600e4))
* update retry and timeout logic for generated async/stream methods ([#973](https://www.github.com/googleapis/gapic-generator-typescript/issues/973)) ([5f61bd1](https://www.github.com/googleapis/gapic-generator-typescript/commit/5f61bd1cf42512e4cb3bc67bd6439aedb5ab974b))

## [2.5.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.4.1...v2.5.0) (2021-09-03)


### Features

* Add minimum wrapper for mitigate future full-implementation diregapic LRO change ([#967](https://www.github.com/googleapis/gapic-generator-typescript/issues/967)) ([e12a72d](https://www.github.com/googleapis/gapic-generator-typescript/commit/e12a72d821cc2cb70c2471bc81f3656c5231f7ea))


### Bug Fixes

* **build:** migrate to main branch ([#972](https://www.github.com/googleapis/gapic-generator-typescript/issues/972)) ([faf3819](https://www.github.com/googleapis/gapic-generator-typescript/commit/faf3819e16bc916b274f52b9f63883defd824db4))

### [2.4.1](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.4.0...v2.4.1) (2021-08-27)


### Bug Fixes

* google.cloud.location is a common proto package ([#963](https://www.github.com/googleapis/gapic-generator-typescript/issues/963)) ([7da9ba9](https://www.github.com/googleapis/gapic-generator-typescript/commit/7da9ba9962e8d4e5340741b724d04a8478bd093a))

## [2.4.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.3.0...v2.4.0) (2021-08-19)


### Features

* add variables for self-signed auth to generator ([#908](https://www.github.com/googleapis/gapic-generator-typescript/issues/908)) ([09aa195](https://www.github.com/googleapis/gapic-generator-typescript/commit/09aa19561703e66ec7ad2eb57e8f7f5e506627a1))


### Bug Fixes

* closing mixin clients ([#957](https://www.github.com/googleapis/gapic-generator-typescript/issues/957)) ([7a543bf](https://www.github.com/googleapis/gapic-generator-typescript/commit/7a543bf0c16ff2a99d8e731cca5e40fe43dbb9ed))

## [2.3.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.2.0...v2.3.0) (2021-08-06)


### Features

* Add diregapic option in command line ([#948](https://www.github.com/googleapis/gapic-generator-typescript/issues/948)) ([a3525d4](https://www.github.com/googleapis/gapic-generator-typescript/commit/a3525d49a2cf777ee927f1f92bc7190bd72586b6))

## [2.2.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.1.1...v2.2.0) (2021-07-31)


### Features

* adding location service mixin ([#941](https://www.github.com/googleapis/gapic-generator-typescript/issues/941)) ([c9705d3](https://www.github.com/googleapis/gapic-generator-typescript/commit/c9705d3ec1a43b9b49bc20c8f3f748a20214f59a))
* adding operations mixin service ([#942](https://www.github.com/googleapis/gapic-generator-typescript/issues/942)) ([747f7b5](https://www.github.com/googleapis/gapic-generator-typescript/commit/747f7b5920832adde1388a587de1a64c09103d1e))


### Bug Fixes

* add bazel option for transport ([#945](https://www.github.com/googleapis/gapic-generator-typescript/issues/945)) ([3835239](https://www.github.com/googleapis/gapic-generator-typescript/commit/3835239be746751679a65e8602fbeaf4c91cc437))

### [2.1.1](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.1.0...v2.1.1) (2021-07-26)


### Bug Fixes

* missing call warn() in lro method ([#939](https://www.github.com/googleapis/gapic-generator-typescript/issues/939)) ([af8ce2f](https://www.github.com/googleapis/gapic-generator-typescript/commit/af8ce2f59c005f300aaa8b43383317c88f91bc6a))

## [2.1.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.0.1...v2.1.0) (2021-07-16)


### Features

* support paging map response type ([#922](https://www.github.com/googleapis/gapic-generator-typescript/issues/922)) ([693732f](https://www.github.com/googleapis/gapic-generator-typescript/commit/693732f593227295e6d06e80c1d3e95ff6067671))


### Bug Fixes

* **legacy proto load:** use single proto file ([#936](https://www.github.com/googleapis/gapic-generator-typescript/issues/936)) ([41c4651](https://www.github.com/googleapis/gapic-generator-typescript/commit/41c46518d11908df0be8ef98a060a9e203017fef))

### [2.0.1](https://www.github.com/googleapis/gapic-generator-typescript/compare/v2.0.0...v2.0.1) (2021-07-14)


### Bug Fixes

* remove duplicate service_yaml parameter ([#932](https://www.github.com/googleapis/gapic-generator-typescript/issues/932)) ([78fd850](https://www.github.com/googleapis/gapic-generator-typescript/commit/78fd850094c2517aeea76640a9821d62ba999579))

## [2.0.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.6.0...v2.0.0) (2021-07-14)


### ⚠ BREAKING CHANGES

* Update IAMPolicy mixin to use <$service>.yaml file instead of explicit generator flag (#909)

### Features

* **mtls:** pass variable to indicate whether default service endpoint used ([#900](https://www.github.com/googleapis/gapic-generator-typescript/issues/900)) ([af309c6](https://www.github.com/googleapis/gapic-generator-typescript/commit/af309c6fa97f92773887163bb91211e7577f56af))
* Update IAMPolicy mixin to use <$service>.yaml file instead of explicit generator flag ([#909](https://www.github.com/googleapis/gapic-generator-typescript/issues/909)) ([73199f5](https://www.github.com/googleapis/gapic-generator-typescript/commit/73199f50920a36aaf1aa46d1757b4c254f36be1f))


### Bug Fixes

* multiple proto listing for legacy loading ([#926](https://www.github.com/googleapis/gapic-generator-typescript/issues/926)) ([63dfcbe](https://www.github.com/googleapis/gapic-generator-typescript/commit/63dfcbeb0a5b33c0b2e01abf7372312cdf1ad34a))
* only invoke stub for methods that are deprecated ([#927](https://www.github.com/googleapis/gapic-generator-typescript/issues/927)) ([0fdbf16](https://www.github.com/googleapis/gapic-generator-typescript/commit/0fdbf16ccc134b124b5a7f8ce9d8935ed58b8595))

## [1.6.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.5.0...v1.6.0) (2021-07-12)


### Features

* --legacy-proto-load to load proto files at runtime ([#916](https://www.github.com/googleapis/gapic-generator-typescript/issues/916)) ([898b575](https://www.github.com/googleapis/gapic-generator-typescript/commit/898b5751408f089b9d3711543bdf2b08c130bf4d))
* use stub for warn method in test ([#921](https://www.github.com/googleapis/gapic-generator-typescript/issues/921)) ([0c8479e](https://www.github.com/googleapis/gapic-generator-typescript/commit/0c8479efb2b9f915b97b47dfe821d602efedce75))

## [1.5.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.4.1...v1.5.0) (2021-06-17)


### Features

* Add input option for google discovery api [pg1/3] ([#891](https://www.github.com/googleapis/gapic-generator-typescript/issues/891)) ([f94ae3f](https://www.github.com/googleapis/gapic-generator-typescript/commit/f94ae3f92963ff7f0f174f3f7c2b802b31797b25))
* support max_results field name for discovery-api pagination [pg2/3] ([#887](https://www.github.com/googleapis/gapic-generator-typescript/issues/887)) ([c5a2a7e](https://www.github.com/googleapis/gapic-generator-typescript/commit/c5a2a7eeee79493a6068d034b204590745741f9a))


### Bug Fixes

* **bazel:** Remove monolith Bazel rule deps [typescript] ([#902](https://www.github.com/googleapis/gapic-generator-typescript/issues/902)) ([fff0584](https://www.github.com/googleapis/gapic-generator-typescript/commit/fff058418d0842af71e514876961fa3c6e519ab3))
* updated typescript version for compiler ([#901](https://www.github.com/googleapis/gapic-generator-typescript/issues/901)) ([99e10c3](https://www.github.com/googleapis/gapic-generator-typescript/commit/99e10c3c94ebf9eab52cf1efac9c6d8b769b32a3))

### [1.4.1](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.4.0...v1.4.1) (2021-06-04)


### Bug Fixes

* make request optional in all cases ([#883](https://www.github.com/googleapis/gapic-generator-typescript/issues/883)) ([f6c73fe](https://www.github.com/googleapis/gapic-generator-typescript/commit/f6c73fec21dfadc81597c6b72f6f1bf222107fdb))
* yargs update by passing interface to protect the type ([#888](https://www.github.com/googleapis/gapic-generator-typescript/issues/888)) ([e87beaa](https://www.github.com/googleapis/gapic-generator-typescript/commit/e87beaae6431b8eda9654f7be2a1d2a780183db1))

## [1.4.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.3.2...v1.4.0) (2021-05-25)


### Features

* add headers for rest client ([#871](https://www.github.com/googleapis/gapic-generator-typescript/issues/871)) ([6ccc7fa](https://www.github.com/googleapis/gapic-generator-typescript/commit/6ccc7fa9ad52b7f103308b4793fd165f2063a7b0))


### Bug Fixes

* missing error from ads ([#878](https://www.github.com/googleapis/gapic-generator-typescript/issues/878)) ([1613b8e](https://www.github.com/googleapis/gapic-generator-typescript/commit/1613b8e8bb7bc4c6bea8b5f98cfe92f52bbc5ae1))

### [1.3.2](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.3.1...v1.3.2) (2021-05-07)


### Bug Fixes

* **deps:** update all packages ([#865](https://www.github.com/googleapis/gapic-generator-typescript/issues/865)) ([4b0ee63](https://www.github.com/googleapis/gapic-generator-typescript/commit/4b0ee630e7de50af3edf8a860f2e1fdd50ebae31))
* do not import path ([#867](https://www.github.com/googleapis/gapic-generator-typescript/issues/867)) ([c00476c](https://www.github.com/googleapis/gapic-generator-typescript/commit/c00476ca71f341ea127a9d6a57ff1f2f5b9e536d))

### [1.3.1](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.3.0...v1.3.1) (2021-04-30)


### Bug Fixes

* **protos:** use require to load protos JSON ([#861](https://www.github.com/googleapis/gapic-generator-typescript/issues/861)) ([d06a4a9](https://www.github.com/googleapis/gapic-generator-typescript/commit/d06a4a9b88182940deba545ff20eefef87be27dd))

## [1.3.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.2.11...v1.3.0) (2021-04-28)


### Features

* api_dump template to use in tests ([#845](https://www.github.com/googleapis/gapic-generator-typescript/issues/845)) ([71f3ed0](https://www.github.com/googleapis/gapic-generator-typescript/commit/71f3ed045b9d3456b10a5539fd998d445acdb97d))


### Bug Fixes

* **deps:** update all packages (major), do not use get-stdin ([#855](https://www.github.com/googleapis/gapic-generator-typescript/issues/855)) ([07e645a](https://www.github.com/googleapis/gapic-generator-typescript/commit/07e645aa81e5df1e7582e6940ef911d98c1409a2))
* name generation when multiple packages are involved ([#847](https://www.github.com/googleapis/gapic-generator-typescript/issues/847)) ([9ab2a61](https://www.github.com/googleapis/gapic-generator-typescript/commit/9ab2a615be761a97d44dd6ed775cbce3842bced7))

### [1.2.11](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.2.10...v1.2.11) (2021-03-08)


### Bug Fixes

* filter out all common packages ([#835](https://www.github.com/googleapis/gapic-generator-typescript/issues/835)) ([e6c9fe5](https://www.github.com/googleapis/gapic-generator-typescript/commit/e6c9fe501ed384893782514df8af511ee5efa5bf))

### [1.2.10](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.2.9...v1.2.10) (2021-03-06)


### Bug Fixes

* fixing naming resolution for IAM v1 ([#832](https://www.github.com/googleapis/gapic-generator-typescript/issues/832)) ([5adcacb](https://www.github.com/googleapis/gapic-generator-typescript/commit/5adcacb5df9cae0a2aca91a61f56312e4a98980d))

### [1.2.9](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.2.8...v1.2.9) (2021-03-06)


### Bug Fixes

* make it work with bazel nodejs rules v3; update copyright year ([#805](https://www.github.com/googleapis/gapic-generator-typescript/issues/805)) ([c870a30](https://www.github.com/googleapis/gapic-generator-typescript/commit/c870a30c8e0db21648314a1fcd292d8f3a84f7b0))
* un-blocklist some common package names ([#827](https://www.github.com/googleapis/gapic-generator-typescript/issues/827)) ([7302c58](https://www.github.com/googleapis/gapic-generator-typescript/commit/7302c5875ccb7134c818858d043fac784e661398))

### [1.2.8](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.2.7...v1.2.8) (2020-12-04)


### Bug Fixes

* use proper joiner in GAPIC metadata JSON template ([#795](https://www.github.com/googleapis/gapic-generator-typescript/issues/795)) ([d66e38a](https://www.github.com/googleapis/gapic-generator-typescript/commit/d66e38a58eea458e73a101b52771594beb7aced9))

### [1.2.7](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.2.6...v1.2.7) (2020-12-03)


### Bug Fixes

* **deps:** update dependency @types/yargs to ^15.0.11 ([#789](https://www.github.com/googleapis/gapic-generator-typescript/issues/789)) ([d7a3689](https://www.github.com/googleapis/gapic-generator-typescript/commit/d7a3689b869aad7299d75808140917c443adf3f6))
* proper JSON format for GAPIC metadata file ([#791](https://www.github.com/googleapis/gapic-generator-typescript/issues/791)) ([c06f728](https://www.github.com/googleapis/gapic-generator-typescript/commit/c06f7286d517c32e5cd0b680b3d7208a0538ca3e))

### [1.2.6](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.2.5...v1.2.6) (2020-11-19)


### Bug Fixes

* include test method for paginated calls ([#782](https://www.github.com/googleapis/gapic-generator-typescript/issues/782)) ([2bd3af8](https://www.github.com/googleapis/gapic-generator-typescript/commit/2bd3af86951418c908bf302447c0c7130de12179))

### [1.2.5](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.2.4...v1.2.5) (2020-11-18)


### Bug Fixes

* global window ([#780](https://www.github.com/googleapis/gapic-generator-typescript/issues/780)) ([2a39deb](https://www.github.com/googleapis/gapic-generator-typescript/commit/2a39deb81ad4e04bc8cf112cee31356fa0bc2c02))

### [1.2.4](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.2.3...v1.2.4) (2020-11-18)


### Bug Fixes

* use optional chaining for window.fetch ([#777](https://www.github.com/googleapis/gapic-generator-typescript/issues/777)) ([01a6990](https://www.github.com/googleapis/gapic-generator-typescript/commit/01a6990098e6550e2bc64e9c5bda1ec012d6b8eb))

### [1.2.3](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.2.2...v1.2.3) (2020-11-17)


### Bug Fixes

* linting errors and better jsdoc ([#773](https://www.github.com/googleapis/gapic-generator-typescript/issues/773)) ([bd7eab8](https://www.github.com/googleapis/gapic-generator-typescript/commit/bd7eab83b8f0b4176765c72f4739089e3233e6fa))

### [1.2.2](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.2.1...v1.2.2) (2020-11-17)


### Bug Fixes

* better feature detection for fallback, fixed TODO in jsdoc ([#770](https://www.github.com/googleapis/gapic-generator-typescript/issues/770)) ([e0d5cf5](https://www.github.com/googleapis/gapic-generator-typescript/commit/e0d5cf5b74d8bc7740086fa159cc646f7d25dbc8))

### [1.2.1](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.2.0...v1.2.1) (2020-11-06)


### Bug Fixes

* use yarn instead of npm ([#763](https://www.github.com/googleapis/gapic-generator-typescript/issues/763)) ([cfdd475](https://www.github.com/googleapis/gapic-generator-typescript/commit/cfdd475e75a434cc9adc615205c57c79136861b0))

## [1.2.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.1.0...v1.2.0) (2020-11-05)


### Features

* GAPIC metadata file ([#756](https://www.github.com/googleapis/gapic-generator-typescript/issues/756)) ([04528a1](https://www.github.com/googleapis/gapic-generator-typescript/commit/04528a1463938bc730650df965855c1673e765c6))
* set defaultScopes in auth client ([#761](https://www.github.com/googleapis/gapic-generator-typescript/issues/761)) ([a5c1041](https://www.github.com/googleapis/gapic-generator-typescript/commit/a5c1041cdd8368749f3296d97069d66a26af4cf0))


### Bug Fixes

* **deps:** update dependency google-gax to ^2.9.2 ([#762](https://www.github.com/googleapis/gapic-generator-typescript/issues/762)) ([210a4cf](https://www.github.com/googleapis/gapic-generator-typescript/commit/210a4cf10e74c4cff9dab080e97b1a033fb27872))
* **docs:** better jsdoc for generated libraries ([#760](https://www.github.com/googleapis/gapic-generator-typescript/issues/760)) ([1122522](https://www.github.com/googleapis/gapic-generator-typescript/commit/11225225a1591927c8653cc48b48d0ab2f93204f))
* make the generator work locally with and without bazel ([#755](https://www.github.com/googleapis/gapic-generator-typescript/issues/755)) ([d893363](https://www.github.com/googleapis/gapic-generator-typescript/commit/d893363a63452952163828cc9b587fff89cfadc9))
* **deps:** update dependency google-gax to ^2.8.0 ([#693](https://www.github.com/googleapis/gapic-generator-typescript/issues/693)) ([3a61f08](https://www.github.com/googleapis/gapic-generator-typescript/commit/3a61f080b5cc9af89175f7e4dc70672fdea06c1e))
* **deps:** update dependency prettier to ^2.1.2 ([#717](https://www.github.com/googleapis/gapic-generator-typescript/issues/717)) ([a33875a](https://www.github.com/googleapis/gapic-generator-typescript/commit/a33875ae184fe234d2dc5632ba84b2a3aaeee3cf))
* **deps:** update dependency yargs to ^16.0.3 ([#709](https://www.github.com/googleapis/gapic-generator-typescript/issues/709)) ([c5eb327](https://www.github.com/googleapis/gapic-generator-typescript/commit/c5eb3277a4bf25c6c7636694610388ffebd36e2c))
* **deps:** update dependency yargs to v16 ([#707](https://www.github.com/googleapis/gapic-generator-typescript/issues/707)) ([594a9b1](https://www.github.com/googleapis/gapic-generator-typescript/commit/594a9b1e778fc345a9a192658513ccf15ee1c38c))
* **deps:** use TypeScript v4, gts v3, webpack v5 ([#745](https://www.github.com/googleapis/gapic-generator-typescript/issues/745)) ([0bd3cdd](https://www.github.com/googleapis/gapic-generator-typescript/commit/0bd3cdd7c87659937296a96888d7ea3b43417eab))
* do not overwrite options object ([#696](https://www.github.com/googleapis/gapic-generator-typescript/issues/696)) ([309a69c](https://www.github.com/googleapis/gapic-generator-typescript/commit/309a69c7a0192863df335a11e7a4d285364e4f5d))

## [1.1.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.0.8...v1.1.0) (2020-08-28)


### Features

* reduce possibility of name conflicts ([#682](https://www.github.com/googleapis/gapic-generator-typescript/issues/682)) ([420cbbc](https://www.github.com/googleapis/gapic-generator-typescript/commit/420cbbcd545ac85c21cb61e23b6981a5f6f86166))


### Bug Fixes

* **deps:** update dependency prettier to ^2.1.1 ([#678](https://www.github.com/googleapis/gapic-generator-typescript/issues/678)) ([41b68e9](https://www.github.com/googleapis/gapic-generator-typescript/commit/41b68e976bf2ced9fa744d297feb3b16f4cd921b))
* allow trailing segments after version in package name ([#667](https://www.github.com/googleapis/gapic-generator-typescript/issues/667)) ([43680ad](https://www.github.com/googleapis/gapic-generator-typescript/commit/43680add38d45d07e19d9772d04a92a748db30f5))
* **deps:** update dependency prettier to ^2.1.0 ([#674](https://www.github.com/googleapis/gapic-generator-typescript/issues/674)) ([ee48ad4](https://www.github.com/googleapis/gapic-generator-typescript/commit/ee48ad45383c27991dabc26c92ef1faeadc51717))

### [1.0.8](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.0.7...v1.0.8) (2020-08-12)


### Bug Fixes

* make batching descriptor compile ([#646](https://www.github.com/googleapis/gapic-generator-typescript/issues/646)) ([e85df21](https://www.github.com/googleapis/gapic-generator-typescript/commit/e85df21f63d300af87036d1f63af5ef125da8034))

### [1.0.7](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.0.6...v1.0.7) (2020-08-11)


### Bug Fixes

* **deps:** update dependency google-gax to ^2.7.0 ([#629](https://www.github.com/googleapis/gapic-generator-typescript/issues/629)) ([a5dde0a](https://www.github.com/googleapis/gapic-generator-typescript/commit/a5dde0acf9369fcb86b965730ac8a92a4b541173))
* properly use method descriptors in the generated client ([#641](https://www.github.com/googleapis/gapic-generator-typescript/issues/641)) ([e0d9a68](https://www.github.com/googleapis/gapic-generator-typescript/commit/e0d9a68c66bc2408357a468399430c18746e6dd3))

### [1.0.6](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.0.5...v1.0.6) (2020-07-21)

### Updates

* Now using Bazel Node.js / TypeScript rules v2.0 ([#614](https://github.com/googleapis/gapic-generator-typescript/pull/614)) ([821b068](https://github.com/googleapis/gapic-generator-typescript/commit/821b068c9de835ccf3267b4a19f59634fe144c63))

### Bug Fixes

* **deps:** update dependency nunjucks to ^3.2.2 ([#613](https://www.github.com/googleapis/gapic-generator-typescript/issues/613)) ([d22d753](https://www.github.com/googleapis/gapic-generator-typescript/commit/d22d753b301279e08a48b87d7c6b1d65acd3e911))
* **deps:** update dependency protobufjs to ^6.10.1 ([#603](https://www.github.com/googleapis/gapic-generator-typescript/issues/603)) ([f231769](https://www.github.com/googleapis/gapic-generator-typescript/commit/f231769fed3ffaf5826bfb8014fd4d035bd741ce))
* **deps:** update dependency yargs to ^15.4.1 ([#597](https://www.github.com/googleapis/gapic-generator-typescript/issues/597)) ([98aacee](https://www.github.com/googleapis/gapic-generator-typescript/commit/98aacee546086790af5aaa46c9a013e7d5791c62))

### [1.0.5](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.0.4...v1.0.5) (2020-07-10)


### Bug Fixes

* **deps:** update dependency google-gax to ^2.6.3 ([#594](https://www.github.com/googleapis/gapic-generator-typescript/issues/594)) ([d8f6e19](https://www.github.com/googleapis/gapic-generator-typescript/commit/d8f6e1901689bd39faf28654200b6a5ef6b168e8))
* do not log parameters ([#596](https://www.github.com/googleapis/gapic-generator-typescript/issues/596)) ([0433729](https://www.github.com/googleapis/gapic-generator-typescript/commit/04337295e5b0d69f6bfa703cc89ce31e2fac4d9b))

### [1.0.4](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.0.3...v1.0.4) (2020-07-08)


### Bug Fixes

* **deps:** update dependency @types/js-yaml to ^3.12.5 ([#578](https://www.github.com/googleapis/gapic-generator-typescript/issues/578)) ([6a07554](https://www.github.com/googleapis/gapic-generator-typescript/commit/6a07554d4e8cfcbec9e7bd73b0c97d7bd90eb78d))
* **deps:** update dependency google-gax to ^2.6.2 ([#586](https://www.github.com/googleapis/gapic-generator-typescript/issues/586)) ([2879ed4](https://www.github.com/googleapis/gapic-generator-typescript/commit/2879ed4d1e6d3e45d33d2b99d8816bebb944f505))
* **deps:** update dependency yargs to ^15.4.0 ([#582](https://www.github.com/googleapis/gapic-generator-typescript/issues/582)) ([56efd46](https://www.github.com/googleapis/gapic-generator-typescript/commit/56efd460b7ecb6e7f2e31a9bfb92dda4f7ad49a0))

### [1.0.3](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.0.2...v1.0.3) (2020-06-24)


### Bug Fixes

* make plugin parameters work properly ([#574](https://www.github.com/googleapis/gapic-generator-typescript/issues/574)) ([2d77494](https://www.github.com/googleapis/gapic-generator-typescript/commit/2d774943913fbcc096b39d0786fe603994565ff9))

### [1.0.2](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.0.1...v1.0.2) (2020-06-11)


### Bug Fixes

* **deps:** update dependency google-gax to ^2.6.1 ([#557](https://www.github.com/googleapis/gapic-generator-typescript/issues/557)) ([f7d23cc](https://www.github.com/googleapis/gapic-generator-typescript/commit/f7d23cc2e90b3373d6886621a3d68626ef829040))
* make fallback work properly in Electron ([#565](https://www.github.com/googleapis/gapic-generator-typescript/issues/565)) ([80414e5](https://www.github.com/googleapis/gapic-generator-typescript/commit/80414e54436d752280503075d5e9831831ccc7ec))

### [1.0.1](https://www.github.com/googleapis/gapic-generator-typescript/compare/v1.0.0...v1.0.1) (2020-06-05)


### Bug Fixes

* chmod protoc in docker image ([#552](https://www.github.com/googleapis/gapic-generator-typescript/issues/552)) ([728ebee](https://www.github.com/googleapis/gapic-generator-typescript/commit/728ebee7a751b0883c91c488aa2a9e419ba1c1cd))

## [1.0.0](https://www.github.com/googleapis/gapic-generator-typescript/compare/v0.99.0...v1.0.0) (2020-06-04)


### Features

* list external dependencies in repositories.bzl ([#541](https://www.github.com/googleapis/gapic-generator-typescript/issues/541)) ([e3f50ef](https://www.github.com/googleapis/gapic-generator-typescript/commit/e3f50ef309f9be366761a415d958196d54492f8c))
* proto3 optional support ([#539](https://www.github.com/googleapis/gapic-generator-typescript/issues/539)) ([fcce8ef](https://www.github.com/googleapis/gapic-generator-typescript/commit/fcce8ef30a7c1089ae021b88b2357d5e78d8f018))
* update keywords in package.json ([#535](https://www.github.com/googleapis/gapic-generator-typescript/issues/535)) ([d215e50](https://www.github.com/googleapis/gapic-generator-typescript/commit/d215e500f4ac8c86fced4395c5edda6d1cdb9de7))


### Bug Fixes

* add option to disable validator  ([#522](https://www.github.com/googleapis/gapic-generator-typescript/issues/522)) ([206dac3](https://www.github.com/googleapis/gapic-generator-typescript/commit/206dac380341910709ad2ba38319b513878ad599))
* docker test ([#523](https://www.github.com/googleapis/gapic-generator-typescript/issues/523)) ([df2a0fe](https://www.github.com/googleapis/gapic-generator-typescript/commit/df2a0fe7ea322723d1b5a3777c54ddf1a6d201a6))
* **deps:** update dependency fs-extra to ^9.0.1 ([#537](https://www.github.com/googleapis/gapic-generator-typescript/issues/537)) ([e2cbf68](https://www.github.com/googleapis/gapic-generator-typescript/commit/e2cbf6875f82659bedab215988958cba61e8c37b))
* **deps:** update dependency google-gax to ^2.4.1 ([#529](https://www.github.com/googleapis/gapic-generator-typescript/issues/529)) ([b769669](https://www.github.com/googleapis/gapic-generator-typescript/commit/b769669cfc05b9e13989c50984b4640012414975))
* **deps:** update dependency google-gax to ^2.5.0 ([#534](https://www.github.com/googleapis/gapic-generator-typescript/issues/534)) ([96bbbb0](https://www.github.com/googleapis/gapic-generator-typescript/commit/96bbbb09dcb1ca6747cbd8c2f39fb20cf7096d58))
* fix package.json for renovate ([#544](https://www.github.com/googleapis/gapic-generator-typescript/issues/544)) ([5f2c8bf](https://www.github.com/googleapis/gapic-generator-typescript/commit/5f2c8bf0cd454c947d96582bcbf2a85646aaeeec))
* fix the default value of validation option ([#524](https://www.github.com/googleapis/gapic-generator-typescript/issues/524)) ([7a3657e](https://www.github.com/googleapis/gapic-generator-typescript/commit/7a3657e066671f7c086926651f2bdb997f947f36))
* use es2018 as a target ([#531](https://www.github.com/googleapis/gapic-generator-typescript/issues/531)) ([6c6fae4](https://www.github.com/googleapis/gapic-generator-typescript/commit/6c6fae4c7f3ef4c92bfe9e0ba8bbc5e6d1a82140))
* **deps:** update dependency google-gax to ^2.6.0 ([#548](https://www.github.com/googleapis/gapic-generator-typescript/issues/548)) ([d89e6b1](https://www.github.com/googleapis/gapic-generator-typescript/commit/d89e6b1c34b8c90968f4d90b19c6d1105e93581d))
* **deps:** update dependency js-yaml to ^3.14.0 ([#517](https://www.github.com/googleapis/gapic-generator-typescript/issues/517)) ([1aaca04](https://www.github.com/googleapis/gapic-generator-typescript/commit/1aaca043d92bab20b42aad0ac8d218d463e39227))

## 0.99.0 (2020-05-21)


### ⚠ BREAKING CHANGES

* bazel build (#442)
* drop Node 8 & update Typescript to 3.8.x (#339)
* resource generation logic fix (#225)
* generate all api resources and resource definition which is referenced. (#222)

### Features

* a script to update baselines ([#100](https://www.github.com/googleapis/gapic-generator-typescript/issues/100)) ([07cabdc](https://www.github.com/googleapis/gapic-generator-typescript/commit/07cabdc993b734459699ecddf08f0d05e5b81336))
* add asset API to baseline test ([#454](https://www.github.com/googleapis/gapic-generator-typescript/issues/454)) ([1f76171](https://www.github.com/googleapis/gapic-generator-typescript/commit/1f761719801d28795963f6b393fb7ce6f5b7f920))
* add close() API ([#126](https://www.github.com/googleapis/gapic-generator-typescript/issues/126)) ([9588ddf](https://www.github.com/googleapis/gapic-generator-typescript/commit/9588ddfd270e9ced8f3350ed717d1288bee41560))
* add comments for page stream method ([#116](https://www.github.com/googleapis/gapic-generator-typescript/issues/116)) ([c6a185a](https://www.github.com/googleapis/gapic-generator-typescript/commit/c6a185a7dc15f5aad42ce5d6be6b758f21220e60))
* add docker test script ([#103](https://www.github.com/googleapis/gapic-generator-typescript/issues/103)) ([79deccc](https://www.github.com/googleapis/gapic-generator-typescript/commit/79deccc2f453033c7f42516a309825a64e79653f))
* add jsdoc comment for parameters ([#94](https://www.github.com/googleapis/gapic-generator-typescript/issues/94)) ([48011c6](https://www.github.com/googleapis/gapic-generator-typescript/commit/48011c680962e25794d8e22f50e8006fd883c29b))
* add proto list template ([#24](https://www.github.com/googleapis/gapic-generator-typescript/issues/24)) ([b47fda9](https://www.github.com/googleapis/gapic-generator-typescript/commit/b47fda99821d1bd8b7a6aa50c868470e23852f0c))
* add starter script for micro-gen ([#49](https://www.github.com/googleapis/gapic-generator-typescript/issues/49)) ([9bad51d](https://www.github.com/googleapis/gapic-generator-typescript/commit/9bad51d631d65a4ab4ab41b3f6a9ca0260e6b5dc))
* allow constructors with no parameters ([#65](https://www.github.com/googleapis/gapic-generator-typescript/issues/65)) ([8ba98a0](https://www.github.com/googleapis/gapic-generator-typescript/commit/8ba98a0e64b34431e249234e9ab0550045021daf))
* decode LRO metadata & response for users ([#420](https://www.github.com/googleapis/gapic-generator-typescript/issues/420)) ([1fb42f2](https://www.github.com/googleapis/gapic-generator-typescript/commit/1fb42f2a49e0ce701a20dd855f4ad4a0e3e7864c))
* deferred initialization ([#317](https://www.github.com/googleapis/gapic-generator-typescript/issues/317)) ([d93eea4](https://www.github.com/googleapis/gapic-generator-typescript/commit/d93eea48a906069d46b0b7b62afe47f4c52e1a7c))
* do not mention overriding Promise ([#318](https://www.github.com/googleapis/gapic-generator-typescript/issues/318)) ([76e9d37](https://www.github.com/googleapis/gapic-generator-typescript/commit/76e9d3720026fc84168f89a50fdd890c6d183c54))
* docker interface ([#77](https://www.github.com/googleapis/gapic-generator-typescript/issues/77)) ([193a899](https://www.github.com/googleapis/gapic-generator-typescript/commit/193a899319920db9fa2c88bcd9fa505ae63fde2f))
* drop Node 8 & update Typescript to 3.8.x ([#339](https://www.github.com/googleapis/gapic-generator-typescript/issues/339)) ([1a928a3](https://www.github.com/googleapis/gapic-generator-typescript/commit/1a928a3d7bb7a0056e876fe6d70b140d5cb34876))
* enable --iam-service options for including IAM methods ([#375](https://www.github.com/googleapis/gapic-generator-typescript/issues/375)) ([5a105ee](https://www.github.com/googleapis/gapic-generator-typescript/commit/5a105ee0198e569d46cf763e44d87fab1b336820))
* enable release-please bot ([#472](https://www.github.com/googleapis/gapic-generator-typescript/issues/472)) ([5b8b6f9](https://www.github.com/googleapis/gapic-generator-typescript/commit/5b8b6f9392acae7c4377a0961ecafba2b8348b99))
* export bazel build rules for googleapis ([#511](https://www.github.com/googleapis/gapic-generator-typescript/issues/511)) ([11f6f49](https://www.github.com/googleapis/gapic-generator-typescript/commit/11f6f491a4ecc9dcd1114281c2f0b128d76dd918))
* export protos in src/index.ts ([#296](https://www.github.com/googleapis/gapic-generator-typescript/issues/296)) ([e6ac1b5](https://www.github.com/googleapis/gapic-generator-typescript/commit/e6ac1b569097ffebc486730db339f53a6c3a9fcc))
* expose service stub as public member ([#167](https://www.github.com/googleapis/gapic-generator-typescript/issues/167)) ([f926473](https://www.github.com/googleapis/gapic-generator-typescript/commit/f926473c2364c7bcf7ba0b1ae99c8947d04e8147))
* fail for misconfigured service and longrunning method ([#456](https://www.github.com/googleapis/gapic-generator-typescript/issues/456)) ([cfaef54](https://www.github.com/googleapis/gapic-generator-typescript/commit/cfaef54baba7bcb8058fe54425555cfb882328ee))
* generate .jsdoc.js for client library ([#128](https://www.github.com/googleapis/gapic-generator-typescript/issues/128)) ([6d23093](https://www.github.com/googleapis/gapic-generator-typescript/commit/6d230931646802d912ce649a5dd0525e2064e9bb))
* generate all api resources and resource definition which is referenced. ([#222](https://www.github.com/googleapis/gapic-generator-typescript/issues/222)) ([1e00a2d](https://www.github.com/googleapis/gapic-generator-typescript/commit/1e00a2ddca32dd81df0f6baba23c209933654198))
* generate JSON service config based on gRPC service config ([#73](https://www.github.com/googleapis/gapic-generator-typescript/issues/73)) ([fd114d3](https://www.github.com/googleapis/gapic-generator-typescript/commit/fd114d363b7a9e7539da380a50edcd2d15776673))
* generate webpack config js ([#131](https://www.github.com/googleapis/gapic-generator-typescript/issues/131)) ([2171b6f](https://www.github.com/googleapis/gapic-generator-typescript/commit/2171b6f1898823d052b2aa96260a0bbf562fe824))
* let user pass package name to the generator ([#148](https://www.github.com/googleapis/gapic-generator-typescript/issues/148)) ([5583523](https://www.github.com/googleapis/gapic-generator-typescript/commit/55835232be72648b299345ff4215d81e70d32035))
* pack and install test ([#121](https://www.github.com/googleapis/gapic-generator-typescript/issues/121)) ([b910471](https://www.github.com/googleapis/gapic-generator-typescript/commit/b9104716a1af137e748da2c43f5f835b2fedf72a))
* parse child_type resource ([#176](https://www.github.com/googleapis/gapic-generator-typescript/issues/176)) ([ef7482f](https://www.github.com/googleapis/gapic-generator-typescript/commit/ef7482f77d0491a28beb4be28b6ac837afd010a4))
* replace system test with pack-n-play ([#132](https://www.github.com/googleapis/gapic-generator-typescript/issues/132)) ([2e4bcb5](https://www.github.com/googleapis/gapic-generator-typescript/commit/2e4bcb5a06de33eaeea97083ff6f0233018ee478))
* resource generation logic fix ([#225](https://www.github.com/googleapis/gapic-generator-typescript/issues/225)) ([ab80230](https://www.github.com/googleapis/gapic-generator-typescript/commit/ab80230c89f24f05039d4ccc77ef151a5a5e459d))
* respect common resources ([#81](https://www.github.com/googleapis/gapic-generator-typescript/issues/81)) ([ef6036c](https://www.github.com/googleapis/gapic-generator-typescript/commit/ef6036c1032cede9abe1e9ac6f8b6ecc1ca20347))
* respect resource annotation ([#71](https://www.github.com/googleapis/gapic-generator-typescript/issues/71)) ([c6de4c5](https://www.github.com/googleapis/gapic-generator-typescript/commit/c6de4c50dd8383cbb18181e73905051937c6817d))
* set main service name ([#183](https://www.github.com/googleapis/gapic-generator-typescript/issues/183)) ([be27d86](https://www.github.com/googleapis/gapic-generator-typescript/commit/be27d86c3aa9a37f512bb99c9baf67f490621a04))
* show latest commit when running docker image ([#154](https://www.github.com/googleapis/gapic-generator-typescript/issues/154)) ([654b3aa](https://www.github.com/googleapis/gapic-generator-typescript/commit/654b3aa58d7ce59c799a89c0fd122ea998f57f0d))
* sort package-json for generator to avoid noise in API conversion ([#352](https://www.github.com/googleapis/gapic-generator-typescript/issues/352)) ([383ad4b](https://www.github.com/googleapis/gapic-generator-typescript/commit/383ad4b9448f281a4015698cd6b9030ba39fea60))
* support additional_bindings in google.api.http option ([#223](https://www.github.com/googleapis/gapic-generator-typescript/issues/223)) ([245deef](https://www.github.com/googleapis/gapic-generator-typescript/commit/245deef83e34d72bb16719ce8b5b1ec5653c5379))
* support async iterator for paging method ([#199](https://www.github.com/googleapis/gapic-generator-typescript/issues/199)) ([4d41ad3](https://www.github.com/googleapis/gapic-generator-typescript/commit/4d41ad3a18d9b81b9394e816d69504aef4bbb20c)), closes [#208](https://www.github.com/googleapis/gapic-generator-typescript/issues/208)
* support bundle request ([#330](https://www.github.com/googleapis/gapic-generator-typescript/issues/330)) ([264fb7b](https://www.github.com/googleapis/gapic-generator-typescript/commit/264fb7bb17504ad22622634bef475da3fed918af))
* support file-level resource annotations ([#169](https://www.github.com/googleapis/gapic-generator-typescript/issues/169)) ([e71cb5c](https://www.github.com/googleapis/gapic-generator-typescript/commit/e71cb5cb5185850a69bb8e5303db2d56b6e73e40))
* support google.api.http annotation ([#83](https://www.github.com/googleapis/gapic-generator-typescript/issues/83)) ([712516f](https://www.github.com/googleapis/gapic-generator-typescript/commit/712516fbea18cd1bdc7ad5579d4931a225c7f6c2))
* support LRO methods ([#27](https://www.github.com/googleapis/gapic-generator-typescript/issues/27)) ([65994f9](https://www.github.com/googleapis/gapic-generator-typescript/commit/65994f9a1d86dae0c0eec0fd454835b9ad194dd5))
* support multi-pattern resources ([#213](https://www.github.com/googleapis/gapic-generator-typescript/issues/213)) ([c70d1d4](https://www.github.com/googleapis/gapic-generator-typescript/commit/c70d1d4f95a0314030bbd6c07d518d7d8d7a6175))
* support non-slash resource for Ads ([#461](https://www.github.com/googleapis/gapic-generator-typescript/issues/461)) ([68982db](https://www.github.com/googleapis/gapic-generator-typescript/commit/68982dba00899a5ea58db39117a2bb3257415cfb))
* support pagestreaming method ([#113](https://www.github.com/googleapis/gapic-generator-typescript/issues/113)) ([ba9891b](https://www.github.com/googleapis/gapic-generator-typescript/commit/ba9891be912fe1aa31040b1ebb86e204964938c7))
* support paging method ([#28](https://www.github.com/googleapis/gapic-generator-typescript/issues/28)) ([b445cdc](https://www.github.com/googleapis/gapic-generator-typescript/commit/b445cdc29ebc66b7bc9de5a0d5b3a501e8962841))
* support proto packages in different namespace ([#219](https://www.github.com/googleapis/gapic-generator-typescript/issues/219)) ([90177c6](https://www.github.com/googleapis/gapic-generator-typescript/commit/90177c69cb7ab0c399c6f12fb6a2d63319a9c474))
* support streaming method ([eb563e9](https://www.github.com/googleapis/gapic-generator-typescript/commit/eb563e90a8097c0af05b1197c3d47a77fc1c0f08))
* switch to .mochar.js ([#395](https://www.github.com/googleapis/gapic-generator-typescript/issues/395)) ([94de62f](https://www.github.com/googleapis/gapic-generator-typescript/commit/94de62f83aa043792dfd2378808f762848af98b0))
* TypeScript microgenerator - initial pull request ([6f91152](https://www.github.com/googleapis/gapic-generator-typescript/commit/6f91152a24dba83a26a777122f5c74be8096e6a7))
* use common interface from gax ([#122](https://www.github.com/googleapis/gapic-generator-typescript/issues/122)) ([39e285c](https://www.github.com/googleapis/gapic-generator-typescript/commit/39e285c08f851ff02fc23f951957267620ebde91))
* use explicit mocha imports ([#187](https://www.github.com/googleapis/gapic-generator-typescript/issues/187)) ([5d8608f](https://www.github.com/googleapis/gapic-generator-typescript/commit/5d8608f6149db7c71bfc82142b880f39953ac6b8))
* use protos from google-gax ([#15](https://www.github.com/googleapis/gapic-generator-typescript/issues/15)) ([4076f85](https://www.github.com/googleapis/gapic-generator-typescript/commit/4076f858fbdf905c4a08aaa8c5fef32a5662464a))
* **deps:** update gts dependency for generate client library ([#343](https://www.github.com/googleapis/gapic-generator-typescript/issues/343)) ([a63f235](https://www.github.com/googleapis/gapic-generator-typescript/commit/a63f235296fb92d0c73c1df8a707765a779addcf))
* **deps:** update gts to v2 ([#340](https://www.github.com/googleapis/gapic-generator-typescript/issues/340)) ([26933fe](https://www.github.com/googleapis/gapic-generator-typescript/commit/26933fe0cbcff858af0760e3c102faacad80e11d))


### Bug Fixes

* **deps:** bump google-gax to 1.7.5 ([#63](https://www.github.com/googleapis/gapic-generator-typescript/issues/63)) ([995deac](https://www.github.com/googleapis/gapic-generator-typescript/commit/995deacec358a104d31f4f278ba85fe01a0417cc))
* **deps:** update dependency fs-extra to v9 ([#338](https://www.github.com/googleapis/gapic-generator-typescript/issues/338)) ([9aaaa6f](https://www.github.com/googleapis/gapic-generator-typescript/commit/9aaaa6f4539ebb727c160231fc51ccb7cff99be3))
* sort path templates, ignore useless templates ([#231](https://www.github.com/googleapis/gapic-generator-typescript/issues/231)) ([401e3b5](https://www.github.com/googleapis/gapic-generator-typescript/commit/401e3b56771a773538aa78e7a4996b75a1aad185))
* **deps:** update dependency get-stdin to v7 ([#23](https://www.github.com/googleapis/gapic-generator-typescript/issues/23)) ([568f868](https://www.github.com/googleapis/gapic-generator-typescript/commit/568f8684c3490efe822afa55c65694178bcba4ac))
* add api resource option to resourceDatabase ([#211](https://www.github.com/googleapis/gapic-generator-typescript/issues/211)) ([7ea7034](https://www.github.com/googleapis/gapic-generator-typescript/commit/7ea703440db81902c3ba0839db4024b0d41c070e))
* add eslint disable instruction to system test fixture ([#147](https://www.github.com/googleapis/gapic-generator-typescript/issues/147)) ([68e8a14](https://www.github.com/googleapis/gapic-generator-typescript/commit/68e8a144083c7459a4f0e2c546fd5150aaa87913))
* add jsdoc to resource name methods ([#152](https://www.github.com/googleapis/gapic-generator-typescript/issues/152)) ([cc66e49](https://www.github.com/googleapis/gapic-generator-typescript/commit/cc66e49d73811d68a8eca08fa173a10e057bcd6e))
* add nested message resource to database ([#239](https://www.github.com/googleapis/gapic-generator-typescript/issues/239)) ([94779b4](https://www.github.com/googleapis/gapic-generator-typescript/commit/94779b4eec3e52b6a0c84746ae698595f13c526f))
* add proper warning message ([#97](https://www.github.com/googleapis/gapic-generator-typescript/issues/97)) ([6b277ef](https://www.github.com/googleapis/gapic-generator-typescript/commit/6b277ef25ef0c252986d965445fd2b187c580919))
* add templates to the package ([#75](https://www.github.com/googleapis/gapic-generator-typescript/issues/75)) ([980d2aa](https://www.github.com/googleapis/gapic-generator-typescript/commit/980d2aa1c61bb19c969039571847e9cdd465a9ee))
* add white space between clients ([#462](https://www.github.com/googleapis/gapic-generator-typescript/issues/462)) ([5305fcd](https://www.github.com/googleapis/gapic-generator-typescript/commit/5305fcd0749e4c6c489b5bf1051d64271ca1be77))
* better default exports in src/index.ts ([#120](https://www.github.com/googleapis/gapic-generator-typescript/issues/120)) ([95d757b](https://www.github.com/googleapis/gapic-generator-typescript/commit/95d757b06aac34449ed4658f659a503dc44aeca1))
* camelCase more proto identifiers ([#194](https://www.github.com/googleapis/gapic-generator-typescript/issues/194)) ([ad3c1e9](https://www.github.com/googleapis/gapic-generator-typescript/commit/ad3c1e93944fb4635f0ec51ab23ac941b293c7c4))
* client streaming do not have request ([#235](https://www.github.com/googleapis/gapic-generator-typescript/issues/235)) ([3043372](https://www.github.com/googleapis/gapic-generator-typescript/commit/30433726839e254222b64c65758cc254b0baeebc))
* clientConfig can be omitted ([#41](https://www.github.com/googleapis/gapic-generator-typescript/issues/41)) ([1e84aa3](https://www.github.com/googleapis/gapic-generator-typescript/commit/1e84aa3e5ec5965c31af90d7051be9a7a4373d6c))
* compatibility with gapic-generator ([#105](https://www.github.com/googleapis/gapic-generator-typescript/issues/105)) ([360d352](https://www.github.com/googleapis/gapic-generator-typescript/commit/360d352925b653d57fb90e2a60aa480194d2b05f))
* copy protos in common google gax and googleapis ([#236](https://www.github.com/googleapis/gapic-generator-typescript/issues/236)) ([fc54b35](https://www.github.com/googleapis/gapic-generator-typescript/commit/fc54b3507de64b0169e8e4998d8186094fbcb6cf))
* correct jsdoc for server streaming and pagination ([#171](https://www.github.com/googleapis/gapic-generator-typescript/issues/171)) ([3ec17f1](https://www.github.com/googleapis/gapic-generator-typescript/commit/3ec17f1b575fa36368330c8fdcd249a84648b7c8))
* correctly determine auto-paginated field ([#156](https://www.github.com/googleapis/gapic-generator-typescript/issues/156)) ([a2a88e3](https://www.github.com/googleapis/gapic-generator-typescript/commit/a2a88e35510a65769b97e9a53f619b010965eee4))
* disable auto-pagination for `SearchJobsForAlert` method in talent API ([#446](https://www.github.com/googleapis/gapic-generator-typescript/issues/446)) ([7e55bba](https://www.github.com/googleapis/gapic-generator-typescript/commit/7e55bbaedb03448207883d1f67da37518025efc4))
* disable auto-pagination for Talent API ([#281](https://www.github.com/googleapis/gapic-generator-typescript/issues/281)) ([02aa5e5](https://www.github.com/googleapis/gapic-generator-typescript/commit/02aa5e547ee847789550074227b4d0a69024698a))
* do not consider common protos and no-service protos when determining package name ([#79](https://www.github.com/googleapis/gapic-generator-typescript/issues/79)) ([fdc83b1](https://www.github.com/googleapis/gapic-generator-typescript/commit/fdc83b128445ece67ebc29745c23ae212be634ed))
* do not create empty license file ([#78](https://www.github.com/googleapis/gapic-generator-typescript/issues/78)) ([908dd14](https://www.github.com/googleapis/gapic-generator-typescript/commit/908dd14e8a4884eec34359ed5d3e3a8ced379526))
* do not try to generate code for common protos ([#82](https://www.github.com/googleapis/gapic-generator-typescript/issues/82)) ([105ecd1](https://www.github.com/googleapis/gapic-generator-typescript/commit/105ecd1bede9de78994b0981fd78f714208782a3))
* do not use console in system test ([#153](https://www.github.com/googleapis/gapic-generator-typescript/issues/153)) ([8344bf0](https://www.github.com/googleapis/gapic-generator-typescript/commit/8344bf09380252b6029038ea7471783509804795))
* don't insert underscores for retry codes ([#172](https://www.github.com/googleapis/gapic-generator-typescript/issues/172)) ([88f1e33](https://www.github.com/googleapis/gapic-generator-typescript/commit/88f1e33fe8c8a4e1113b53b0e818d8990234cd26))
* duplicate resource name ([#333](https://www.github.com/googleapis/gapic-generator-typescript/issues/333)) ([6170ffc](https://www.github.com/googleapis/gapic-generator-typescript/commit/6170ffca23557b0031014e2d7c2e6264a8bce751))
* empty request params ([#430](https://www.github.com/googleapis/gapic-generator-typescript/issues/430)) ([f398151](https://www.github.com/googleapis/gapic-generator-typescript/commit/f3981512c340fcfffeb3c51a925e24b09de6ac60))
* escape /*/ in method comments ([#178](https://www.github.com/googleapis/gapic-generator-typescript/issues/178)) ([599e23c](https://www.github.com/googleapis/gapic-generator-typescript/commit/599e23cb4efbe303e6a7f524e711347b002e2d6d))
* export this.operationsClient ([#166](https://www.github.com/googleapis/gapic-generator-typescript/issues/166)) ([17963fb](https://www.github.com/googleapis/gapic-generator-typescript/commit/17963fb5d6263fd1cb97961b1835cb3157148066))
* extra check for undefined ([#144](https://www.github.com/googleapis/gapic-generator-typescript/issues/144)) ([ddf67d1](https://www.github.com/googleapis/gapic-generator-typescript/commit/ddf67d193d50fb9817755c11680ab3089365dbcb))
* fix docker image with symlinks ([#244](https://www.github.com/googleapis/gapic-generator-typescript/issues/244)) ([bc5bc8c](https://www.github.com/googleapis/gapic-generator-typescript/commit/bc5bc8c2d1530ebcb249d6f74694e729c7e26c84))
* fix docker test ([#246](https://www.github.com/googleapis/gapic-generator-typescript/issues/246)) ([e90db03](https://www.github.com/googleapis/gapic-generator-typescript/commit/e90db03152d699d1d3711d66217f82324241c232))
* fix long running interface ([#151](https://www.github.com/googleapis/gapic-generator-typescript/issues/151)) ([cd3b388](https://www.github.com/googleapis/gapic-generator-typescript/commit/cd3b388826a57ed8f2b285b710908f5092bea0c6))
* fixing config name ([#53](https://www.github.com/googleapis/gapic-generator-typescript/issues/53)) ([eda7c44](https://www.github.com/googleapis/gapic-generator-typescript/commit/eda7c44deb954443cedc1b0ae43848a31865c75e))
* generated test fixes ([#155](https://www.github.com/googleapis/gapic-generator-typescript/issues/155)) ([cac5ca4](https://www.github.com/googleapis/gapic-generator-typescript/commit/cac5ca489dde4adbee7942ff93dd0f8ed3b614f7))
* gts linter complains about prefer-spread ([ade3ffa](https://www.github.com/googleapis/gapic-generator-typescript/commit/ade3ffab4c9be73d55f60a2625c1feb40b745cc4))
* ignore http-proxy-agent for webpack ([#159](https://www.github.com/googleapis/gapic-generator-typescript/issues/159)) ([9a87032](https://www.github.com/googleapis/gapic-generator-typescript/commit/9a870321cb924c58442d3af3513a4f239da24b0e))
* ignore img.shields.io in linkinator ([#228](https://www.github.com/googleapis/gapic-generator-typescript/issues/228)) ([e99f416](https://www.github.com/googleapis/gapic-generator-typescript/commit/e99f416c52432ecfd8c29e0558fd7eaf55f0a06d))
* import/require in system test for multiple services ([#146](https://www.github.com/googleapis/gapic-generator-typescript/issues/146)) ([5648cda](https://www.github.com/googleapis/gapic-generator-typescript/commit/5648cda037775a39158aa31f51f5b88109ab1004))
* include IAM into common services to ignore, refactor the code ([#233](https://www.github.com/googleapis/gapic-generator-typescript/issues/233)) ([1c09160](https://www.github.com/googleapis/gapic-generator-typescript/commit/1c091606d87f8bd03ecea907bddf7d1255afba32))
* Init mock request for server/bidi streaming method in test ([#313](https://www.github.com/googleapis/gapic-generator-typescript/issues/313)) ([e716513](https://www.github.com/googleapis/gapic-generator-typescript/commit/e716513b31c0568c3fee4f3cc6c9cd388aee0eb9))
* make generated test more TypeScript-y ([#93](https://www.github.com/googleapis/gapic-generator-typescript/issues/93)) ([128f4af](https://www.github.com/googleapis/gapic-generator-typescript/commit/128f4af500588be73069858d1465e5ddd5c925aa))
* make git log file readable by everyone ([#165](https://www.github.com/googleapis/gapic-generator-typescript/issues/165)) ([56569ee](https://www.github.com/googleapis/gapic-generator-typescript/commit/56569eecf50613e62d778f9d725562f9b2cb4316))
* make npm run baseline behave properly with symlinks ([#302](https://www.github.com/googleapis/gapic-generator-typescript/issues/302)) ([50d1a16](https://www.github.com/googleapis/gapic-generator-typescript/commit/50d1a16583f5a8008f467da2adfd7a770ee1b964)), closes [#240](https://www.github.com/googleapis/gapic-generator-typescript/issues/240)
* make sure npm pack works ([#80](https://www.github.com/googleapis/gapic-generator-typescript/issues/80)) ([3ecdf4c](https://www.github.com/googleapis/gapic-generator-typescript/commit/3ecdf4c25aec044d418472277ee0d98749a91736))
* make sure npm run baseline creates proper symlinks ([#309](https://www.github.com/googleapis/gapic-generator-typescript/issues/309)) ([5bd8a48](https://www.github.com/googleapis/gapic-generator-typescript/commit/5bd8a484e21ac4701580aa8d92e0b6a9513f81a8))
* make sure the order of protos is fixed ([#216](https://www.github.com/googleapis/gapic-generator-typescript/issues/216)) ([b42d6db](https://www.github.com/googleapis/gapic-generator-typescript/commit/b42d6db7b8cc54f926d76575f932a164cebb2444))
* mapping proto types to TypeScript types ([#163](https://www.github.com/googleapis/gapic-generator-typescript/issues/163)) ([54b7ca8](https://www.github.com/googleapis/gapic-generator-typescript/commit/54b7ca85c2fbc4575af42ed0b0ad185456b4e399))
* minor fixes here and there ([#135](https://www.github.com/googleapis/gapic-generator-typescript/issues/135)) ([b8b9d65](https://www.github.com/googleapis/gapic-generator-typescript/commit/b8b9d653717855b6dbe3074cbc32a795f472ef7b))
* more minor fixes ([#111](https://www.github.com/googleapis/gapic-generator-typescript/issues/111)) ([4909e3c](https://www.github.com/googleapis/gapic-generator-typescript/commit/4909e3ca86eff55c2628b7d0b574b18d63731c3d))
* no double quotes in .jsdoc.js ([#301](https://www.github.com/googleapis/gapic-generator-typescript/issues/301)) ([0aa09e1](https://www.github.com/googleapis/gapic-generator-typescript/commit/0aa09e1db073ee19af012ef1abe33f67fd1ee873))
* no proto.list ([#91](https://www.github.com/googleapis/gapic-generator-typescript/issues/91)) ([0dbf468](https://www.github.com/googleapis/gapic-generator-typescript/commit/0dbf468a01aa3dff1ba589fb01164938b0028515))
* no ts-ignore in generated code ([#99](https://www.github.com/googleapis/gapic-generator-typescript/issues/99)) ([355cec8](https://www.github.com/googleapis/gapic-generator-typescript/commit/355cec872e9c75c9313fc705ea785540fa721bfc))
* now we need stubSimpleCall for longrunning ([#466](https://www.github.com/googleapis/gapic-generator-typescript/issues/466)) ([449fca4](https://www.github.com/googleapis/gapic-generator-typescript/commit/449fca4b4357dd16b896ae720f31a4ab5452d453))
* only import GaxCall if needed, and remove unused variables ([#374](https://www.github.com/googleapis/gapic-generator-typescript/issues/374)) ([8b762fb](https://www.github.com/googleapis/gapic-generator-typescript/commit/8b762fb59cfba4ab45d5ef39e03beabe4d348786))
* parameters should be camelcase in path template function ([#212](https://www.github.com/googleapis/gapic-generator-typescript/issues/212)) ([53520fa](https://www.github.com/googleapis/gapic-generator-typescript/commit/53520fabea2e021c3f067f4fff2255fa5a924cbc))
* parse proto packages without namespace correctly ([#202](https://www.github.com/googleapis/gapic-generator-typescript/issues/202)) ([5094bb9](https://www.github.com/googleapis/gapic-generator-typescript/commit/5094bb914311971f66b3012b9e73e6c0907602c0))
* pass x-goog-request-params to streaming methods ([#234](https://www.github.com/googleapis/gapic-generator-typescript/issues/234)) ([456fed0](https://www.github.com/googleapis/gapic-generator-typescript/commit/456fed05fc90b2803f161f19d774ab8d1eb68ecd))
* process messages from all files ([#418](https://www.github.com/googleapis/gapic-generator-typescript/issues/418)) ([6d4e8de](https://www.github.com/googleapis/gapic-generator-typescript/commit/6d4e8deca1effe5c15bfa03862b53dca2010742b))
* proper copyright year for generated .jsdoc.js ([#383](https://www.github.com/googleapis/gapic-generator-typescript/issues/383)) ([102e5d9](https://www.github.com/googleapis/gapic-generator-typescript/commit/102e5d9e6b351fb557607fb875f9b7ff6ad9828c))
* proper handling of paging field name ([#174](https://www.github.com/googleapis/gapic-generator-typescript/issues/174)) ([25871fb](https://www.github.com/googleapis/gapic-generator-typescript/commit/25871fb6c6854219e60cf332902b18b62aa5e039))
* proper licenses and proper link to Apache license ([#386](https://www.github.com/googleapis/gapic-generator-typescript/issues/386)) ([ce8e06d](https://www.github.com/googleapis/gapic-generator-typescript/commit/ce8e06d5199d83d9704d0216591b0596a1a80d6d))
* remove common protos in generated proto list ([#455](https://www.github.com/googleapis/gapic-generator-typescript/issues/455)) ([1c4bd49](https://www.github.com/googleapis/gapic-generator-typescript/commit/1c4bd496f962dd09a98a2ba7860fa9d49bc71d21))
* remove extra backslash from regex ([#145](https://www.github.com/googleapis/gapic-generator-typescript/issues/145)) ([973af3e](https://www.github.com/googleapis/gapic-generator-typescript/commit/973af3ea04e4d1a1a9ca9229644ed739d79877cc))
* remove extra logging ([#232](https://www.github.com/googleapis/gapic-generator-typescript/issues/232)) ([3f60d98](https://www.github.com/googleapis/gapic-generator-typescript/commit/3f60d9806b5d8f180b55117fd3189b9df2ee1d4f))
* remove extra space in template ([#396](https://www.github.com/googleapis/gapic-generator-typescript/issues/396)) ([444c109](https://www.github.com/googleapis/gapic-generator-typescript/commit/444c1097d49f3f4f0b6d38cd95300823935889cc))
* remove most of [@ts-ignores](https://www.github.com/ts-ignores) from the generated code ([#44](https://www.github.com/googleapis/gapic-generator-typescript/issues/44)) ([27dfea2](https://www.github.com/googleapis/gapic-generator-typescript/commit/27dfea21f21a77e363760023e1dafc3f61f2c2b6))
* remove the filter if protos in both googleapis and gax ([#229](https://www.github.com/googleapis/gapic-generator-typescript/issues/229)) ([8d73e62](https://www.github.com/googleapis/gapic-generator-typescript/commit/8d73e62be1d8f72702aac7af73bf75f7bd73739b))
* render subresponse_field as string if it is not null ([#346](https://www.github.com/googleapis/gapic-generator-typescript/issues/346)) ([a0e7b40](https://www.github.com/googleapis/gapic-generator-typescript/commit/a0e7b40d77be114d5e6a94d5a7b23b780b7e8231))
* resource ids can contain underscores and trailing characters ([#206](https://www.github.com/googleapis/gapic-generator-typescript/issues/206)) ([b5460e4](https://www.github.com/googleapis/gapic-generator-typescript/commit/b5460e48d11435513d6b7c937c574a9c2ff619b7))
* separate jsdoc with api version ([#127](https://www.github.com/googleapis/gapic-generator-typescript/issues/127)) ([263d168](https://www.github.com/googleapis/gapic-generator-typescript/commit/263d1682dd89c9b1aaad5f3cb2e135544b67e5bd))
* service host and port undefined, apiEndpoint incorrect  ([#62](https://www.github.com/googleapis/gapic-generator-typescript/issues/62)) ([b172087](https://www.github.com/googleapis/gapic-generator-typescript/commit/b172087bae788e3fad01524b548e03446c2e6235))
* set default timeouts to 60000 ([#175](https://www.github.com/googleapis/gapic-generator-typescript/issues/175)) ([4f9ff79](https://www.github.com/googleapis/gapic-generator-typescript/commit/4f9ff7921adaea3d6486da4c12e11ea3b23d7dab))
* set linkinator to silent, concurrency 10 ([#319](https://www.github.com/googleapis/gapic-generator-typescript/issues/319)) ([f01cec6](https://www.github.com/googleapis/gapic-generator-typescript/commit/f01cec6a8d02b57954c06a01000069fff2a3293c))
* support request params {key} with no =value ([#436](https://www.github.com/googleapis/gapic-generator-typescript/issues/436)) ([bd71f7c](https://www.github.com/googleapis/gapic-generator-typescript/commit/bd71f7cc6c27604d9e906f526c4cc4687d1903c5))
* switch protoc IPATH order ([#227](https://www.github.com/googleapis/gapic-generator-typescript/issues/227)) ([abff60f](https://www.github.com/googleapis/gapic-generator-typescript/commit/abff60fe0b2956fcdd2967b96b8ee1e948244ea5))
* template for configuring jsdoc ([#298](https://www.github.com/googleapis/gapic-generator-typescript/issues/298)) ([4afadae](https://www.github.com/googleapis/gapic-generator-typescript/commit/4afadaeb84113bfae3733d32c16ed85d79c8564c))
* throw err when fail to get service name list ([#230](https://www.github.com/googleapis/gapic-generator-typescript/issues/230)) ([5621dc8](https://www.github.com/googleapis/gapic-generator-typescript/commit/5621dc8818b401824e30441cc2116e4b92661f01))
* trick renovate to update dependencies for us ([#240](https://www.github.com/googleapis/gapic-generator-typescript/issues/240)) ([2a94e91](https://www.github.com/googleapis/gapic-generator-typescript/commit/2a94e9114bc1acae9fdd360e7b88425cc26dd352))
* **deps:** update dependency protobufjs to ^6.8.9 ([#323](https://www.github.com/googleapis/gapic-generator-typescript/issues/323)) ([71e7a2d](https://www.github.com/googleapis/gapic-generator-typescript/commit/71e7a2daa077c15b54fd4ee6324ce40f27708ff2))
* trim trailing whitespace in code, templates, and generated code ([#188](https://www.github.com/googleapis/gapic-generator-typescript/issues/188)) ([096630c](https://www.github.com/googleapis/gapic-generator-typescript/commit/096630c71fc4b8b1ae67846f779b98ad3bb06f82))
* unit test template has wrong paging response type ([#382](https://www.github.com/googleapis/gapic-generator-typescript/issues/382)) ([cfd29ff](https://www.github.com/googleapis/gapic-generator-typescript/commit/cfd29ff66b6550f392f4076f7c9a2cb537a19f31))
* update dependency @types/js-yaml to ^3.12.4, update test script ([#487](https://www.github.com/googleapis/gapic-generator-typescript/issues/487)) ([638a587](https://www.github.com/googleapis/gapic-generator-typescript/commit/638a587edac13cf9e67cc00c346d22aa4d7f636f))
* use c8 for coverage ([#160](https://www.github.com/googleapis/gapic-generator-typescript/issues/160)) ([0dda49a](https://www.github.com/googleapis/gapic-generator-typescript/commit/0dda49accccf4f97cc838f5da5a868b118ce92de))
* use camel case for page token ([#173](https://www.github.com/googleapis/gapic-generator-typescript/issues/173)) ([8cac8e7](https://www.github.com/googleapis/gapic-generator-typescript/commit/8cac8e7ad0d86973316cec83c74cf7141f141654))
* use camel case for path template names ([#184](https://www.github.com/googleapis/gapic-generator-typescript/issues/184)) ([034d991](https://www.github.com/googleapis/gapic-generator-typescript/commit/034d991c2f5ba7386f454ccbdc398badf9f4171d))
* use compatible version of google-gax ([05d08f1](https://www.github.com/googleapis/gapic-generator-typescript/commit/05d08f1ebcda32450d37ec9575394db3419e5447))
* use jsdoc link syntax ([#316](https://www.github.com/googleapis/gapic-generator-typescript/issues/316)) ([b0b280f](https://www.github.com/googleapis/gapic-generator-typescript/commit/b0b280f9bdc3eae6e75d78d53dcaed185c6222f0))
* use pagination types from gax ([#136](https://www.github.com/googleapis/gapic-generator-typescript/issues/136)) ([d5d5b0b](https://www.github.com/googleapis/gapic-generator-typescript/commit/d5d5b0b28234ea7be6e8171cbb9ac81e27b6b8f9))
* use require.resolve to locate google-gax ([#76](https://www.github.com/googleapis/gapic-generator-typescript/issues/76)) ([1ff3617](https://www.github.com/googleapis/gapic-generator-typescript/commit/1ff3617f56ede2b5e2731295f42642c801ee6731))
* use TypeScript 3.6 in the generated code ([#162](https://www.github.com/googleapis/gapic-generator-typescript/issues/162)) ([c73974a](https://www.github.com/googleapis/gapic-generator-typescript/commit/c73974a7cdb819fe80ee7210cc33196118c841b8))
* **deps:** update dependency prettier to ^2.0.2 ([#353](https://www.github.com/googleapis/gapic-generator-typescript/issues/353)) ([5714803](https://www.github.com/googleapis/gapic-generator-typescript/commit/5714803ab5b2a4e632304cbb331113f3635cf1e0))
* use ubuntu-based image instead of alpine-based, update protoc ([#209](https://www.github.com/googleapis/gapic-generator-typescript/issues/209)) ([bf9663d](https://www.github.com/googleapis/gapic-generator-typescript/commit/bf9663d90700efb250af4f9a56d495da83918f1e))
* **deps:** update dependency get-stdin to v8 ([#480](https://www.github.com/googleapis/gapic-generator-typescript/issues/480)) ([8ff4be4](https://www.github.com/googleapis/gapic-generator-typescript/commit/8ff4be489e68fb24f2b7ff29d24115b81b1885f6))
* **deps:** update dependency google-gax to ^1.14.1 ([#272](https://www.github.com/googleapis/gapic-generator-typescript/issues/272)) ([367b81a](https://www.github.com/googleapis/gapic-generator-typescript/commit/367b81acb384fed48f02ad3060233b036edcf9ac))
* **deps:** update dependency google-gax to ^1.14.2 ([#300](https://www.github.com/googleapis/gapic-generator-typescript/issues/300)) ([6981baa](https://www.github.com/googleapis/gapic-generator-typescript/commit/6981baadade67126db5c58258e840c6cbebb5152))
* **deps:** update dependency google-gax to ^1.15.0 ([#335](https://www.github.com/googleapis/gapic-generator-typescript/issues/335)) ([6dc67d4](https://www.github.com/googleapis/gapic-generator-typescript/commit/6dc67d4268bb22af4c2b57f51716b0d16adada84))
* **deps:** update dependency google-gax to ^1.15.1 ([#337](https://www.github.com/googleapis/gapic-generator-typescript/issues/337)) ([65ea018](https://www.github.com/googleapis/gapic-generator-typescript/commit/65ea018508aac6800b9eeeca19110311617b6761))
* **deps:** update dependency google-gax to ^2.0.2 ([#381](https://www.github.com/googleapis/gapic-generator-typescript/issues/381)) ([f531b22](https://www.github.com/googleapis/gapic-generator-typescript/commit/f531b228dcdf2f2549323afe87f3391acd7f1312))
* **deps:** update dependency google-gax to ^2.1.0 ([#413](https://www.github.com/googleapis/gapic-generator-typescript/issues/413)) ([496b093](https://www.github.com/googleapis/gapic-generator-typescript/commit/496b093e5ec16b24ac14d5976ef1538b49e16b24))
* **deps:** update dependency google-gax to ^2.2.0 ([#415](https://www.github.com/googleapis/gapic-generator-typescript/issues/415)) ([39b2bd9](https://www.github.com/googleapis/gapic-generator-typescript/commit/39b2bd9b994a61f552cc839466f4e32376386fe1))
* **deps:** update dependency google-gax to ^2.3.0 ([#441](https://www.github.com/googleapis/gapic-generator-typescript/issues/441)) ([3e7c765](https://www.github.com/googleapis/gapic-generator-typescript/commit/3e7c76583873bf9e757ff9b2f40d66441c655b3c))
* **deps:** update dependency google-gax to v2 ([#364](https://www.github.com/googleapis/gapic-generator-typescript/issues/364)) ([130f2dc](https://www.github.com/googleapis/gapic-generator-typescript/commit/130f2dca1941e3797e7a8d38fced2c67303e9b71))
* **deps:** update dependency nunjucks to ^3.2.0 ([#273](https://www.github.com/googleapis/gapic-generator-typescript/issues/273)) ([156deac](https://www.github.com/googleapis/gapic-generator-typescript/commit/156deac0e20fb0a0b0a15645dfbc52d9d4bf51e5))
* **deps:** update dependency nunjucks to ^3.2.1 ([#336](https://www.github.com/googleapis/gapic-generator-typescript/issues/336)) ([a20db96](https://www.github.com/googleapis/gapic-generator-typescript/commit/a20db963751d2d374b302a79201caa8c6f2ae230))
* **deps:** update dependency object-hash to ^2.0.2 ([#274](https://www.github.com/googleapis/gapic-generator-typescript/issues/274)) ([cf47f68](https://www.github.com/googleapis/gapic-generator-typescript/commit/cf47f68441589c4fdb227b0b8f9c04dab0d55739))
* **deps:** update dependency object-hash to ^2.0.3 ([#282](https://www.github.com/googleapis/gapic-generator-typescript/issues/282)) ([cf40d0e](https://www.github.com/googleapis/gapic-generator-typescript/commit/cf40d0e2e033f3b01550efa88fdb9a5c2267e463))
* **deps:** update dependency prettier to ^2.0.1 ([#349](https://www.github.com/googleapis/gapic-generator-typescript/issues/349)) ([a96378e](https://www.github.com/googleapis/gapic-generator-typescript/commit/a96378ef742bb34fc2e3999a539a5fd053729f95))
* **deps:** update dependency prettier to ^2.0.4 ([#388](https://www.github.com/googleapis/gapic-generator-typescript/issues/388)) ([bc14dc8](https://www.github.com/googleapis/gapic-generator-typescript/commit/bc14dc87939b71f67532ddf12994f271f691c8a0))
* **deps:** update dependency prettier to ^2.0.5 ([#435](https://www.github.com/googleapis/gapic-generator-typescript/issues/435)) ([b0e0ce5](https://www.github.com/googleapis/gapic-generator-typescript/commit/b0e0ce5aa066021f42f1aa3c42ef703f82cb60c2))
* **deps:** update dependency prettier to v2 ([#348](https://www.github.com/googleapis/gapic-generator-typescript/issues/348)) ([da3c97b](https://www.github.com/googleapis/gapic-generator-typescript/commit/da3c97bf5e03c0fec9480eab583546868ab6ad27))
* **deps:** update dependency protobufjs to ^6.9.0 ([#432](https://www.github.com/googleapis/gapic-generator-typescript/issues/432)) ([1c9d9ca](https://www.github.com/googleapis/gapic-generator-typescript/commit/1c9d9cac13a07ee2d39c6c1525563c092ad94310))
* **deps:** update dependency tree-kill to ^1.2.2 ([#275](https://www.github.com/googleapis/gapic-generator-typescript/issues/275)) ([ef2d150](https://www.github.com/googleapis/gapic-generator-typescript/commit/ef2d1505b6441219f12aa0524167ae97f7aea871))
* **deps:** update dependency yargs to ^15.1.0 ([#276](https://www.github.com/googleapis/gapic-generator-typescript/issues/276)) ([b679734](https://www.github.com/googleapis/gapic-generator-typescript/commit/b679734b79c8f1636be3bf28cb48a0aabb39e044))
* **deps:** update dependency yargs to ^15.2.0 ([#310](https://www.github.com/googleapis/gapic-generator-typescript/issues/310)) ([0379b4c](https://www.github.com/googleapis/gapic-generator-typescript/commit/0379b4c9baf85d676380ef0db6fbfd2541c1db73))
* **deps:** update dependency yargs to ^15.3.0 ([#321](https://www.github.com/googleapis/gapic-generator-typescript/issues/321)) ([7ccd230](https://www.github.com/googleapis/gapic-generator-typescript/commit/7ccd230032d84d553b534b554b178f67a9c99073))
* **deps:** update dependency yargs to ^15.3.1 ([#334](https://www.github.com/googleapis/gapic-generator-typescript/issues/334)) ([ba6db7f](https://www.github.com/googleapis/gapic-generator-typescript/commit/ba6db7f9e193d717829113adfcd9fc71d0bd4930))
* **deps:** update dependency yargs to v15 ([#142](https://www.github.com/googleapis/gapic-generator-typescript/issues/142)) ([b920625](https://www.github.com/googleapis/gapic-generator-typescript/commit/b920625b4734d34d22d6a8b2c8b23ca2472f153f))
* wait for client before checking for terminate ([#186](https://www.github.com/googleapis/gapic-generator-typescript/issues/186)) ([cb9136d](https://www.github.com/googleapis/gapic-generator-typescript/commit/cb9136d27fc267ab483a203b60a3df9bbdfa2217))
* **deps:** use gts ^1.0.0 and typescript ~3.6.0 ([#90](https://www.github.com/googleapis/gapic-generator-typescript/issues/90)) ([685737c](https://www.github.com/googleapis/gapic-generator-typescript/commit/685737c2f753697aa2c42dc7dde72afdf53aed1c))
* **deps:** use typescript ~3.7.5 for now ([#289](https://www.github.com/googleapis/gapic-generator-typescript/issues/289)) ([ec9e4d8](https://www.github.com/googleapis/gapic-generator-typescript/commit/ec9e4d8fcf35ace3328b9b8f83133dcdf21fe3e5))


### Code Refactoring

* bazel build ([#442](https://www.github.com/googleapis/gapic-generator-typescript/issues/442)) ([79a5eaf](https://www.github.com/googleapis/gapic-generator-typescript/commit/79a5eafc18eb2d3e774cb957c389dee11069b11b))
