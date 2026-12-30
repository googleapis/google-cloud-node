# Changelog

## [5.3.1](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v5.3.0...area120-tables-v5.3.1) (2026-12-16)


### Bug Fixes

* **deps:** Bump google-gax minimum version to ^6.18.1 ([#10142](https://github.com/googleapis/google-cloud-node/issues/10142)) ([c148008](https://github.com/googleapis/google-cloud-node/commit/c14800842c5fa7243b348d75bcd10656648b11c2))

## [5.3.0](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v5.2.0...area120-tables-v5.3.0) (2026-12-07)


### Features

* Update API sources and regenerate ([#10018](https://github.com/googleapis/google-cloud-node/issues/10018)) ([e8a022e](https://github.com/googleapis/google-cloud-node/commit/e8a022ee2ae9cb41912d5e8e4d8d3617c6180779))

## [5.2.0](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v5.1.1...area120-tables-v5.2.0) (2026-10-08)


### Features

* Update API sources and regenerate ([#9554](https://github.com/googleapis/google-cloud-node/issues/9554)) ([8b6837a](https://github.com/googleapis/google-cloud-node/commit/8b6837a9757cc8bb281e0611b173cb19b58d4ac5))

## [5.1.1](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v5.1.0...area120-tables-v5.1.1) (2026-09-28)


### Bug Fixes

* Update package.json and .gitignore across packages ([#9378](https://github.com/googleapis/google-cloud-node/issues/9378)) ([9c54cec](https://github.com/googleapis/google-cloud-node/commit/9c54cece565b5cbcae63a9856c1ef3448307d46e))

## [5.1.0](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v5.0.0...area120-tables-v5.1.0) (2026-09-08)


### Features

* Upgrade librarian gapic-generator-typescript to v5.2.0 ([c249594](https://github.com/googleapis/google-cloud-node/commit/c249594c6ef41e4b36f1ef8869341a4c98c092b0))

## [5.0.0](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v4.2.2...area120-tables-v5.0.0) (2026-08-04)


### ⚠ BREAKING CHANGES

* upgrade minimum Node.js version to 22 ([#9026](https://github.com/googleapis/google-cloud-node/issues/9026))

### Features

* Upgrade minimum Node.js version to 22 ([#9026](https://github.com/googleapis/google-cloud-node/issues/9026)) ([1ed703f](https://github.com/googleapis/google-cloud-node/commit/1ed703f36743d61fb302b42a6cee53c07034b2fe))


### Bug Fixes

* Upgrade node auth dependencies in most generated packages to node 22 supported version ([#9053](https://github.com/googleapis/google-cloud-node/issues/9053)) ([128976a](https://github.com/googleapis/google-cloud-node/commit/128976a93ff1d68fb33df730fa3fe7b4dd8de9e0))

## [4.2.2](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v4.2.1...area120-tables-v4.2.2) (2026-05-01)


### Bug Fixes

* Change the copyright year for files in the packages folder ([#8109](https://github.com/googleapis/google-cloud-node/issues/8109)) ([c1a03fe](https://github.com/googleapis/google-cloud-node/commit/c1a03fe604662091be283055c7d34052c64d6334))
* Do not publish the protos to npm ([#8079](https://github.com/googleapis/google-cloud-node/issues/8079)) ([816216b](https://github.com/googleapis/google-cloud-node/commit/816216bbf51afb25935cd930a0d97ed6efd6b91e))
* Revert "fix: Do not publish the protos to npm" ([#8096](https://github.com/googleapis/google-cloud-node/issues/8096)) ([ac0fbb6](https://github.com/googleapis/google-cloud-node/commit/ac0fbb682409bb117fd54d344df10970a240772f))

## [4.2.1](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v4.2.0...area120-tables-v4.2.1) (2025-10-13)


### Bug Fixes

* [gkeconnect-gateway] remove unused GatewayServiceClient ([#6775](https://github.com/googleapis/google-cloud-node/issues/6775)) ([41c2ff2](https://github.com/googleapis/google-cloud-node/commit/41c2ff2851b5fdadabf4f9bd3500167c34b32ff7))

## [4.2.0](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v4.1.0...area120-tables-v4.2.0) (2025-07-09)


### Features

* [Many APIs] add methods from gax to cache proto root and process custom error details ([#6417](https://github.com/googleapis/google-cloud-node/issues/6417)) ([0d6d584](https://github.com/googleapis/google-cloud-node/commit/0d6d584a0c5c8f9f96daf3ede46f9440758e0f35))
* [Many APIs] add methods from gax to cache proto root and process custom error details ([#6419](https://github.com/googleapis/google-cloud-node/issues/6419)) ([f8a324c](https://github.com/googleapis/google-cloud-node/commit/f8a324ca5c3bc0f730e4ed67d9407c44f2414936))
* Add protobufjs 2023 edition support ([#6303](https://github.com/googleapis/google-cloud-node/issues/6303)) ([4a0cba1](https://github.com/googleapis/google-cloud-node/commit/4a0cba1e41a9aeb9c15ad31487ef013c8277cfef))


### Bug Fixes

* **deps:** Update dependency google-auth-library to v10 ([#6409](https://github.com/googleapis/google-cloud-node/issues/6409)) ([152edb5](https://github.com/googleapis/google-cloud-node/commit/152edb50d2db399560d5014f9b61797603b5a4b1))
* **deps:** Update dependency google-gax to v5 ([#6414](https://github.com/googleapis/google-cloud-node/issues/6414)) ([dca6154](https://github.com/googleapis/google-cloud-node/commit/dca61547fedb1e712389ffd6dce00ec4395865ed))

## [4.1.0](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v4.0.0...area120-tables-v4.1.0) (2025-03-19)


### Features

* [Many APIs] await/catch promises, and update listOperationsAsync return type ([#6182](https://github.com/googleapis/google-cloud-node/issues/6182)) ([c41ff07](https://github.com/googleapis/google-cloud-node/commit/c41ff0729b65a1207978b4029d6369cc0552e0bf))

## [4.0.0](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v3.3.0...area120-tables-v4.0.0) (2025-03-18)


### ⚠ BREAKING CHANGES

* upgrade to Node 18 ([#6096](https://github.com/googleapis/google-cloud-node/issues/6096))

### Features

* [Many APIs] add request/response debug logging to gapics, update templates to gax 5  ([54a73fe](https://github.com/googleapis/google-cloud-node/commit/54a73fe74eab0675c006f24d5f1e4574c44d829b))


### Miscellaneous Chores

* Upgrade to Node 18 ([#6096](https://github.com/googleapis/google-cloud-node/issues/6096)) ([eadae64](https://github.com/googleapis/google-cloud-node/commit/eadae64d54e07aa2c65097ea52e65008d4e87436))

## [3.3.0](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v3.2.0...area120-tables-v3.3.0) (2024-05-21)


### Features

* [Many APIs] update Nodejs generator to send API versions in headers for GAPICs ([#5350](https://github.com/googleapis/google-cloud-node/issues/5350)) ([6c03873](https://github.com/googleapis/google-cloud-node/commit/6c038731de1f36456042e6b4ecf2a9686be662c7))
* [Many APIs] update Nodejs generator to send API versions in headers for GAPICs ([#5351](https://github.com/googleapis/google-cloud-node/issues/5351)) ([01f48fc](https://github.com/googleapis/google-cloud-node/commit/01f48fce63ec4ddf801d59ee2b8c0db9f6fb8372))
* [Many APIs] update Nodejs generator to send API versions in headers for GAPICs ([#5354](https://github.com/googleapis/google-cloud-node/issues/5354)) ([a9784ed](https://github.com/googleapis/google-cloud-node/commit/a9784ed3db6ee96d171762308bbbcd57390b6866))

## [3.2.0](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v3.1.0...area120-tables-v3.2.0) (2024-04-16)


### Features

* [Many APIs] support GOOGLE_CLOUD_UNIVERSE_DOMAIN environment variable ([#5185](https://github.com/googleapis/google-cloud-node/issues/5185)) ([cc54e98](https://github.com/googleapis/google-cloud-node/commit/cc54e98f7f51598e88277ac50310b07b778acbc7))

## [3.1.0](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v3.0.1...area120-tables-v3.1.0) (2024-02-09)


### Features

* Trusted Private Cloud support, use the universeDomain parameter  ([#5022](https://github.com/googleapis/google-cloud-node/issues/5022)) ([b6498d8](https://github.com/googleapis/google-cloud-node/commit/b6498d8580d056817981dedbaa0ea5d82e9dccc2))

## [3.0.1](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v3.0.0...area120-tables-v3.0.1) (2023-09-06)


### Bug Fixes

* [Many APIs] simplify logic for HTTP/1.1 REST fallback option ([#4583](https://github.com/googleapis/google-cloud-node/issues/4583)) ([c3ddba8](https://github.com/googleapis/google-cloud-node/commit/c3ddba8df9fee6185e36a4e99f7c67b0319f1242))
* **deps:** Update dependency google-auth-library to v9 ([#4560](https://github.com/googleapis/google-cloud-node/issues/4560)) ([e5099b7](https://github.com/googleapis/google-cloud-node/commit/e5099b7a475e0cfaf0d25aa8d6755cd7bc43cbe0))

## [3.0.0](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v2.2.2...area120-tables-v3.0.0) (2023-08-06)


### ⚠ BREAKING CHANGES

* migrate to Node 14 ([#4443](https://github.com/googleapis/google-cloud-node/issues/4443))

### Bug Fixes

* [Many APIs] fix typings for IAM methods ([#4459](https://github.com/googleapis/google-cloud-node/issues/4459)) ([1d510be](https://github.com/googleapis/google-cloud-node/commit/1d510bef5bd7b0ac3552b4729ef3d9ebe1ac3dc4))


### Miscellaneous Chores

* Migrate to Node 14 ([#4443](https://github.com/googleapis/google-cloud-node/issues/4443)) ([2260f12](https://github.com/googleapis/google-cloud-node/commit/2260f12543d171bda95345e53475f5f0fdc45770))

## [2.2.2](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v2.2.1...area120-tables-v2.2.2) (2023-04-13)


### Bug Fixes

* **deps:** Bump `google-gax` to ^3.5.8 ([#4117](https://github.com/googleapis/google-cloud-node/issues/4117)) ([0b67d88](https://github.com/googleapis/google-cloud-node/commit/0b67d883963643ce1b4f6d2ccd3e8d37adf6e029))
* Minify JSON and JS files, and remove .map files ([#4143](https://github.com/googleapis/google-cloud-node/issues/4143)) ([170f7d5](https://github.com/googleapis/google-cloud-node/commit/170f7d57b8fd344d182a8e758867b8124722eebc))

## [2.2.1](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v2.2.0...area120-tables-v2.2.1) (2023-02-15)


### Bug Fixes

* [Many APIs] changing format of the jsdoc links ([#3985](https://github.com/googleapis/google-cloud-node/issues/3985)) ([fb2a6fd](https://github.com/googleapis/google-cloud-node/commit/fb2a6fdbd9dcf2ae91b3767629d71f0970d0712c))

## [2.2.0](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v2.1.3...area120-tables-v2.2.0) (2023-01-28)


### Features

* Added Snooze API support ([#3832](https://github.com/googleapis/google-cloud-node/issues/3832)) ([f715797](https://github.com/googleapis/google-cloud-node/commit/f715797a46cdd2bf4dffc1a82378986941fd6d79))

## [2.1.3](https://github.com/googleapis/google-cloud-node/compare/area120-tables-v2.1.2...area120-tables-v2.1.3) (2022-12-16)


### Bug Fixes

* **deps:** Update dependency google-gax to v3 ([#3626](https://github.com/googleapis/google-cloud-node/issues/3626)) ([bab338f](https://github.com/googleapis/google-cloud-node/commit/bab338f0dd566df02fb3c41ce4af17439126892e))

## [2.1.2](https://github.com/googleapis/nodejs-area120-tables/compare/v2.1.1...v2.1.2) (2022-11-10)


### Bug Fixes

* **deps:** Use google-gax v3.5.2 ([#167](https://github.com/googleapis/nodejs-area120-tables/issues/167)) ([e227ceb](https://github.com/googleapis/nodejs-area120-tables/commit/e227cebfa22aaca82b4f1e40112e36f8a5bd17f4))
* Preserve default values in x-goog-request-params header ([#160](https://github.com/googleapis/nodejs-area120-tables/issues/160)) ([f07849a](https://github.com/googleapis/nodejs-area120-tables/commit/f07849ae3496daa11c089e7f2a85287d3c66a13f))
* Regenerated protos JS and TS definitions ([#170](https://github.com/googleapis/nodejs-area120-tables/issues/170)) ([284297f](https://github.com/googleapis/nodejs-area120-tables/commit/284297f80752818dbb259a631385ba6c2c84284f))

## [2.1.1](https://github.com/googleapis/nodejs-area120-tables/compare/v2.1.0...v2.1.1) (2022-09-01)


### Bug Fixes

* Allow passing gax instance to client constructor ([#158](https://github.com/googleapis/nodejs-area120-tables/issues/158)) ([1660fa1](https://github.com/googleapis/nodejs-area120-tables/commit/1660fa19243b4199a92ad38b01c3a835f5347c99))
* Better support for fallback mode ([#153](https://github.com/googleapis/nodejs-area120-tables/issues/153)) ([69283b1](https://github.com/googleapis/nodejs-area120-tables/commit/69283b1abf7538382fea4af27935a13abf1800b8))
* Change import long to require ([#154](https://github.com/googleapis/nodejs-area120-tables/issues/154)) ([941e24a](https://github.com/googleapis/nodejs-area120-tables/commit/941e24abe395bb3145d65193bb5a313d9e88141a))
* Do not import the whole google-gax from proto JS ([#1553](https://github.com/googleapis/nodejs-area120-tables/issues/1553)) ([#157](https://github.com/googleapis/nodejs-area120-tables/issues/157)) ([06f14b9](https://github.com/googleapis/nodejs-area120-tables/commit/06f14b9581890a9428423c9b3b0719387013890f))
* Remove pip install statements ([#1546](https://github.com/googleapis/nodejs-area120-tables/issues/1546)) ([#156](https://github.com/googleapis/nodejs-area120-tables/issues/156)) ([e6e1981](https://github.com/googleapis/nodejs-area120-tables/commit/e6e19814573fff8d73776d455f85c81e0c0d2891))

## [2.1.0](https://github.com/googleapis/nodejs-area120-tables/compare/v2.0.0...v2.1.0) (2022-06-29)


### Features

* support regapic LRO ([#147](https://github.com/googleapis/nodejs-area120-tables/issues/147)) ([2909e6d](https://github.com/googleapis/nodejs-area120-tables/commit/2909e6da18f99021b4f81eb60e991ab020e65e5f))

## [2.0.0](https://github.com/googleapis/nodejs-area120-tables/compare/v1.3.0...v2.0.0) (2022-05-17)


### ⚠ BREAKING CHANGES

* update library to use Node 12 (#142)

### Build System

* update library to use Node 12 ([#142](https://github.com/googleapis/nodejs-area120-tables/issues/142)) ([d21b849](https://github.com/googleapis/nodejs-area120-tables/commit/d21b8496ae140038f7e34e630a7978653ce9d92f))

## [1.3.0](https://www.github.com/googleapis/nodejs-area120-tables/compare/v1.2.8...v1.3.0) (2021-08-23)


### Features

* turns on self-signed JWT feature flag ([#91](https://www.github.com/googleapis/nodejs-area120-tables/issues/91)) ([9e385e6](https://www.github.com/googleapis/nodejs-area120-tables/commit/9e385e6d0aa042960879b39c1159b330c1ce356d))

### [1.2.8](https://www.github.com/googleapis/nodejs-area120-tables/compare/v1.2.7...v1.2.8) (2021-08-17)


### Bug Fixes

* **deps:** google-gax v2.24.1 ([#88](https://www.github.com/googleapis/nodejs-area120-tables/issues/88)) ([2067908](https://www.github.com/googleapis/nodejs-area120-tables/commit/2067908f6e2a8eabc3872f03c5538c07a4e59792))

### [1.2.7](https://www.github.com/googleapis/nodejs-area120-tables/compare/v1.2.6...v1.2.7) (2021-08-11)


### Bug Fixes

* **build:** migrate to using main branch ([#86](https://www.github.com/googleapis/nodejs-area120-tables/issues/86)) ([e5a7379](https://www.github.com/googleapis/nodejs-area120-tables/commit/e5a7379282b014d44deec4e5c6191dc8537f7a89))

### [1.2.6](https://www.github.com/googleapis/nodejs-area120-tables/compare/v1.2.5...v1.2.6) (2021-07-16)


### Bug Fixes

* Updating WORKSPACE files to use the newest version of the Typescript generator. ([#78](https://www.github.com/googleapis/nodejs-area120-tables/issues/78)) ([b598d8b](https://www.github.com/googleapis/nodejs-area120-tables/commit/b598d8b97cedb9b5de38c805ed0e8a8263b20e06))

### [1.2.5](https://www.github.com/googleapis/nodejs-area120-tables/compare/v1.2.4...v1.2.5) (2021-07-12)


### Bug Fixes

* **deps:** google-gax v2.17.1 ([#76](https://www.github.com/googleapis/nodejs-area120-tables/issues/76)) ([050b1bd](https://www.github.com/googleapis/nodejs-area120-tables/commit/050b1bd4682ec3f8a8211a6f3a781fc4c045ae37))

### [1.2.4](https://www.github.com/googleapis/nodejs-area120-tables/compare/v1.2.3...v1.2.4) (2021-06-29)


### Bug Fixes

* **deps:** google-gax v2.17.0 with mTLS ([#73](https://www.github.com/googleapis/nodejs-area120-tables/issues/73)) ([9d19f45](https://www.github.com/googleapis/nodejs-area120-tables/commit/9d19f45724f4cf1ef3b6e5f98658d4560669239a))

### [1.2.3](https://www.github.com/googleapis/nodejs-area120-tables/compare/v1.2.2...v1.2.3) (2021-06-22)


### Bug Fixes

* make request optional in all cases ([#67](https://www.github.com/googleapis/nodejs-area120-tables/issues/67)) ([904e384](https://www.github.com/googleapis/nodejs-area120-tables/commit/904e384bff960f0742cf940efd236a4c63c8672e))

### [1.2.2](https://www.github.com/googleapis/nodejs-area120-tables/compare/v1.2.1...v1.2.2) (2021-05-25)


### Bug Fixes

* GoogleAdsError missing using generator version after 1.3.0 ([#60](https://www.github.com/googleapis/nodejs-area120-tables/issues/60)) ([c4dd5b2](https://www.github.com/googleapis/nodejs-area120-tables/commit/c4dd5b28d22eacc2cd34b36519c4abbebb5fa840))

### [1.2.1](https://www.github.com/googleapis/nodejs-area120-tables/compare/v1.2.0...v1.2.1) (2021-05-12)


### Bug Fixes

* **deps:** require google-gax v2.12.0 ([#52](https://www.github.com/googleapis/nodejs-area120-tables/issues/52)) ([68312da](https://www.github.com/googleapis/nodejs-area120-tables/commit/68312daba169bc6697864614cafaef65a9cf1dbf))
* use require() to load JSON protos ([#55](https://www.github.com/googleapis/nodejs-area120-tables/issues/55)) ([ca90de3](https://www.github.com/googleapis/nodejs-area120-tables/commit/ca90de30da4cea5c73a67def7f7290c48bf6d7d5))

## [1.2.0](https://www.github.com/googleapis/nodejs-area120-tables/compare/v1.1.0...v1.2.0) (2021-03-02)


### Features

* Added ListWorkspaces, GetWorkspace, BatchDeleteRows APIs. ([#34](https://www.github.com/googleapis/nodejs-area120-tables/issues/34)) ([e9094fd](https://www.github.com/googleapis/nodejs-area120-tables/commit/e9094fda635c2ade5e72212bd7f10698eaf9a939))

## [1.1.0](https://www.github.com/googleapis/nodejs-area120-tables/compare/v1.0.2...v1.1.0) (2021-01-09)


### Features

* adds style enumeration ([#27](https://www.github.com/googleapis/nodejs-area120-tables/issues/27)) ([61589a9](https://www.github.com/googleapis/nodejs-area120-tables/commit/61589a9f06674b8723fbe3b68022ebee58df9faf))

### [1.0.2](https://www.github.com/googleapis/nodejs-area120-tables/compare/v1.0.1...v1.0.2) (2020-11-24)


### Bug Fixes

* better fallback feature detection, linting, use optional chaining for window.fetch feature detection, mark window as global for linter ([#21](https://www.github.com/googleapis/nodejs-area120-tables/issues/21)) ([bc9a40c](https://www.github.com/googleapis/nodejs-area120-tables/commit/bc9a40c42311fa2a6748a9841bc632d3fe87705b))

### [1.0.1](https://www.github.com/googleapis/nodejs-area120-tables/compare/v1.0.0...v1.0.1) (2020-11-07)


### Bug Fixes

* do not modify options object, use defaultScopes ([#14](https://www.github.com/googleapis/nodejs-area120-tables/issues/14)) ([6048dfa](https://www.github.com/googleapis/nodejs-area120-tables/commit/6048dfa0aa715b1cdd6d9ee309cedd6a4a4e1eb9))

## 1.0.0 (2020-09-19)


### ⚠ BREAKING CHANGES

* stub out initial samples (#2)

### Features

* stub out initial samples ([#2](https://www.github.com/googleapis/nodejs-area120-tables/issues/2)) ([3753448](https://www.github.com/googleapis/nodejs-area120-tables/commit/3753448c287adcd7f6e8b0454509553ea3d80c99))
