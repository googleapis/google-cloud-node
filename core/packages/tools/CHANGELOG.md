# Changelog


## [2.3.1](https://github.com/googleapis/google-cloud-node/compare/gapic-tools-v2.3.0...gapic-tools-v2.3.1) (2026-12-16)


### Bug Fixes

* **deps:** Bump google-gax to ^6.18.1 ([#10141](https://github.com/googleapis/google-cloud-node/issues/10141)) ([6513be9](https://github.com/googleapis/google-cloud-node/commit/6513be9b85973f6b58c804ec71f75c753bd43bfc))

## [2.3.0](https://github.com/googleapis/google-cloud-node/compare/gapic-tools-v2.2.3...gapic-tools-v2.3.0) (2026-12-07)


### Features

* Update API sources and regenerate ([#10018](https://github.com/googleapis/google-cloud-node/issues/10018)) ([e8a022e](https://github.com/googleapis/google-cloud-node/commit/e8a022ee2ae9cb41912d5e8e4d8d3617c6180779))

## [2.2.3](https://github.com/googleapis/google-cloud-node/compare/gapic-tools-v2.2.2...gapic-tools-v2.2.3) (2026-12-03)


### Bug Fixes

* **tools:** Surface async errors in minifyProtoJson CLI ([#9913](https://github.com/googleapis/google-cloud-node/issues/9913)) ([5962dec](https://github.com/googleapis/google-cloud-node/commit/5962dec0b8e1b085da12aa0b340df78a5d4e170b))

## [2.2.2](https://github.com/googleapis/google-cloud-node/compare/gapic-tools-v2.2.1...gapic-tools-v2.2.2) (2026-11-02)


### Bug Fixes

* **tools:** Remove duplicate compileProtos invocation in ESM mode ([#9764](https://github.com/googleapis/google-cloud-node/issues/9764)) ([6f475fb](https://github.com/googleapis/google-cloud-node/commit/6f475fbce4c949941c095d1281110ed8ed358b9d))

## [2.2.1](https://github.com/googleapis/google-cloud-node/compare/gapic-tools-v2.2.0...gapic-tools-v2.2.1) (2026-10-28)


### Bug Fixes

* **gapic-tools:** Strip JS method bodies before pbts and parallelize minification ([#9737](https://github.com/googleapis/google-cloud-node/issues/9737)) ([c7884b8](https://github.com/googleapis/google-cloud-node/commit/c7884b87b2fca6662d41c46010b211d8339a48bf))

## [2.2.0](https://github.com/googleapis/google-cloud-node/compare/gapic-tools-v2.1.0...gapic-tools-v2.2.0) (2026-10-08)


### Features

* Update API sources and regenerate ([#9554](https://github.com/googleapis/google-cloud-node/issues/9554)) ([8b6837a](https://github.com/googleapis/google-cloud-node/commit/8b6837a9757cc8bb281e0611b173cb19b58d4ac5))

## [2.1.0](https://github.com/googleapis/google-cloud-node/compare/gapic-tools-v2.0.1...gapic-tools-v2.1.0) (2026-09-15)


### Features

* PNPM workspace ([#8973](https://github.com/googleapis/google-cloud-node/issues/8973)) ([1ea27c9](https://github.com/googleapis/google-cloud-node/commit/1ea27c9c9bf4e4cbf79381321dcb9bce7951a76f))

## [2.0.1](https://github.com/googleapis/google-cloud-node/compare/gapic-tools-v2.0.0...gapic-tools-v2.0.1) (2026-08-10)


### Bug Fixes

* Upgrade all node core library dependencies to their latest node 22 version ([#9084](https://github.com/googleapis/google-cloud-node/issues/9084)) ([af8074c](https://github.com/googleapis/google-cloud-node/commit/af8074c0281f4f8dc40570f580f4cdebf1d72cde))

## [2.0.0](https://github.com/googleapis/google-cloud-node/compare/gapic-tools-v1.1.0...gapic-tools-v2.0.0) (2026-07-29)


### ⚠ BREAKING CHANGES

* Update gapic-tools to minimum Node version of 22. ([#9004](https://github.com/googleapis/google-cloud-node/issues/9004))

### Features

* Update gapic-tools to minimum Node version of 22. ([#9004](https://github.com/googleapis/google-cloud-node/issues/9004)) ([858ecbd](https://github.com/googleapis/google-cloud-node/commit/858ecbd6ef2516c078e4d719fc273126f0c32914)), refs [#8985](https://github.com/googleapis/google-cloud-node/issues/8985)

## [1.1.0](https://github.com/googleapis/google-cloud-node/compare/gapic-tools-v1.0.6...gapic-tools-v1.1.0) (2026-07-16)


### Features

* **tools:** Add --no-comments support to compileProtos to reduce proto file size ([#8890](https://github.com/googleapis/google-cloud-node/issues/8890)) ([685b428](https://github.com/googleapis/google-cloud-node/commit/685b4280ea28a961d6d051fb38d68bed1b73f222))


### Bug Fixes

* Correct repository URLs in core package.json files ([#8722](https://github.com/googleapis/google-cloud-node/issues/8722)) ([368f18e](https://github.com/googleapis/google-cloud-node/commit/368f18ecc361310e7bfb323ba0e7836186ea08d1))

## [1.0.6](https://github.com/googleapis/google-cloud-node/compare/gapic-tools-v1.0.5...gapic-tools-v1.0.6) (2026-05-11)


### Bug Fixes

* Bump all node submodules ([#8178](https://github.com/googleapis/google-cloud-node/issues/8178)) ([9fd76ef](https://github.com/googleapis/google-cloud-node/commit/9fd76eff87b1cf02db6205f141449b31e8ab7d8f))

## [1.0.5](https://github.com/googleapis/google-cloud-node-core/compare/gapic-tools-v1.0.4...gapic-tools-v1.0.5) (2025-11-11)


### Bug Fixes

* Package.json links in gax, tools and logging utils ([#498](https://github.com/googleapis/google-cloud-node-core/issues/498)) ([2340de4](https://github.com/googleapis/google-cloud-node-core/commit/2340de472f3936fa80d12535eeaaf540d1f63c8c))

## [1.0.4](https://github.com/googleapis/google-cloud-node-core/compare/gapic-tools-v1.0.3...gapic-tools-v1.0.4) (2025-10-29)


### Bug Fixes

* Add missing dependency in tools and gax ([87a9245](https://github.com/googleapis/google-cloud-node-core/commit/87a92452ef143543a6ba7cee6d9d84a2211140b1))
* Monorepo migration ([b7fb314](https://github.com/googleapis/google-cloud-node-core/commit/b7fb314acfb1fde299849a2793e9bf5f0c355867))
* Monorepo migration ([86a7376](https://github.com/googleapis/google-cloud-node-core/commit/86a7376da60852dae8eacf9ca97a6d302b6b7eb4))
* Remove skipLibCheck from tools ([49a717a](https://github.com/googleapis/google-cloud-node-core/commit/49a717a21b6903cbe844c1474d5b0cf6246c454d))

## [1.0.3](https://github.com/googleapis/gax-nodejs/compare/gapic-tools-v1.0.2...gapic-tools-v1.0.3) (2025-06-24)


### Bug Fixes

* **deps:** update dependency google-proto-files to v5 ([#1764](https://github.com/googleapis/gax-nodejs/issues/1764)) ([191163f](https://github.com/googleapis/gax-nodejs/commit/191163f772150f99a772766fdcb98fa7d461e0ba))

## [1.0.2](https://github.com/googleapis/gax-nodejs/compare/gapic-tools-v1.0.1...gapic-tools-v1.0.2) (2025-04-29)


### Bug Fixes

* **deps:** [gapic-tools] upgrade protobuf.js to its newest versions ([#1741](https://github.com/googleapis/gax-nodejs/issues/1741)) ([ba7b8d1](https://github.com/googleapis/gax-nodejs/commit/ba7b8d122fe1c8edf678f30950c7398f65c76097))

## [1.0.1](https://github.com/googleapis/gax-nodejs/compare/gapic-tools-v1.0.0...gapic-tools-v1.0.1) (2025-03-07)


### Bug Fixes

* update gax dependency in gapic tools ([c025b13](https://github.com/googleapis/gax-nodejs/commit/c025b13db0109f123ac705e419831d96b42514f1))

## [1.0.0](https://github.com/googleapis/gax-nodejs/compare/gapic-tools-v0.4.6...gapic-tools-v1.0.0) (2025-03-05)


### ⚠ BREAKING CHANGES

* migrate gax to Node 18 ([#1699](https://github.com/googleapis/gax-nodejs/issues/1699))

### Bug Fixes

* bytes field should be typed as a Buffer ([#1652](https://github.com/googleapis/gax-nodejs/issues/1652)) ([a81663f](https://github.com/googleapis/gax-nodejs/commit/a81663fcdf69a42ee6335c78355b9c8cb11d6064))
* protobuf export path in compileProtos ([#1708](https://github.com/googleapis/gax-nodejs/issues/1708)) ([113ca18](https://github.com/googleapis/gax-nodejs/commit/113ca18d98f7915c5af05a893d0314744e3d15e1))


### Miscellaneous Chores

* migrate gax to Node 18 ([#1699](https://github.com/googleapis/gax-nodejs/issues/1699)) ([fc3eeaa](https://github.com/googleapis/gax-nodejs/commit/fc3eeaa574e171c445e0768b06df4ed087bf1f67))

## [0.4.6](https://github.com/googleapis/gax-nodejs/compare/gapic-tools-v0.4.5...gapic-tools-v0.4.6) (2024-08-28)


### Bug Fixes

* **deps:** update dependency protobufjs to v7.4.0 ([#1644](https://github.com/googleapis/gax-nodejs/issues/1644)) ([09cf4de](https://github.com/googleapis/gax-nodejs/commit/09cf4de2765e87466a587230477c81a0007ae795))

## [0.4.5](https://github.com/googleapis/gax-nodejs/compare/gapic-tools-v0.4.4...gapic-tools-v0.4.5) (2024-08-27)


### Bug Fixes

* **deps:** update dependency protobufjs-cli to v1.1.3 ([#1645](https://github.com/googleapis/gax-nodejs/issues/1645)) ([1b2ffdf](https://github.com/googleapis/gax-nodejs/commit/1b2ffdfdf2a2eed08c81b1b1be6943424fd15258))

## [0.4.4](https://github.com/googleapis/gax-nodejs/compare/gapic-tools-v0.4.3...gapic-tools-v0.4.4) (2024-07-08)


### Bug Fixes

* **deps:** remove rimraf in favor of native node rm function ([#1626](https://github.com/googleapis/gax-nodejs/issues/1626)) ([dd87646](https://github.com/googleapis/gax-nodejs/commit/dd87646618d5026549920e224df7f85cbb5ff6a8))
* Use a hashed id for default root name ([#1575](https://github.com/googleapis/gax-nodejs/issues/1575)) ([e3cf430](https://github.com/googleapis/gax-nodejs/commit/e3cf430d02bc855df27edf3e0f93454ca8196fdf))

## [0.4.3](https://github.com/googleapis/gax-nodejs/compare/gapic-tools-v0.4.2...gapic-tools-v0.4.3) (2024-06-19)


### Bug Fixes

* update various dependencies and linting ([#1622](https://github.com/googleapis/gax-nodejs/issues/1622)) ([227b296](https://github.com/googleapis/gax-nodejs/commit/227b296dfe7820de1777afe4699ecdc09487b1df))

## [0.4.2](https://github.com/googleapis/gax-nodejs/compare/gapic-tools-v0.4.1...gapic-tools-v0.4.2) (2024-03-27)


### Bug Fixes

* **deps:** update google-proto-files and gax in gapic-tools ([#1579](https://github.com/googleapis/gax-nodejs/issues/1579)) ([c9b83e9](https://github.com/googleapis/gax-nodejs/commit/c9b83e9f16c6c65cf5e49a7f98fe7bfb999271fc))

## [0.4.1](https://github.com/googleapis/gax-nodejs/compare/gapic-tools-v0.4.0...gapic-tools-v0.4.1) (2024-03-23)


### Bug Fixes

* improve package.json lookup for root name ([#1530](https://github.com/googleapis/gax-nodejs/issues/1530)) ([3ec09cf](https://github.com/googleapis/gax-nodejs/commit/3ec09cfe190da615aec7c3443afb39837bd9bef1))

## [0.4.0](https://github.com/googleapis/gax-nodejs/compare/gapic-tools-v0.3.0...gapic-tools-v0.4.0) (2024-02-13)


### Features

* allow passing --keep-case and --force-number to compileProtos ([#1561](https://github.com/googleapis/gax-nodejs/issues/1561)) ([004d112](https://github.com/googleapis/gax-nodejs/commit/004d112445f528a6cb143676e8b397b37137adf3))

## [0.3.0](https://github.com/googleapis/gax-nodejs/compare/v0.2.0...v0.3.0) (2024-01-16)


### Features

* add ESM tools in gax ([#1459](https://github.com/googleapis/gax-nodejs/issues/1459)) ([0fb1cf9](https://github.com/googleapis/gax-nodejs/commit/0fb1cf9acd32dc1ae03a33279eca9449a7d3fca7))


### Bug Fixes

* **deps:** update dependency google-proto-files to v4 ([#1490](https://github.com/googleapis/gax-nodejs/issues/1490)) ([4748c9f](https://github.com/googleapis/gax-nodejs/commit/4748c9fc3a8cfe31e5abb3e35a6ee0d9a6f0e560))
* **deps:** update dependency protobufjs-cli to v1.1.2 ([#1495](https://github.com/googleapis/gax-nodejs/issues/1495)) ([762591e](https://github.com/googleapis/gax-nodejs/commit/762591ed28801e5311ab737b04185781a41752e6))
* make gapic-tools depend on gax-nodejs ([#1480](https://github.com/googleapis/gax-nodejs/issues/1480)) ([d0f410d](https://github.com/googleapis/gax-nodejs/commit/d0f410d2e08f393f2661c8c92568a0b518fddf99))
* release new version of gapic-tools ([#1483](https://github.com/googleapis/gax-nodejs/issues/1483)) ([e4f5482](https://github.com/googleapis/gax-nodejs/commit/e4f548254bfce3daa3b02ae81764bb3394fc4f23))
* update google-gax and google-proto-files ([#1533](https://github.com/googleapis/gax-nodejs/issues/1533)) ([4897bc6](https://github.com/googleapis/gax-nodejs/commit/4897bc60db5e22427e533805d528f434e0cc8e40))

## [0.2.0](https://github.com/googleapis/gax-nodejs/compare/gapic-tools-v0.1.8...gapic-tools-v0.2.0) (2023-09-19)


### Features

* add ESM tools in gax ([#1459](https://github.com/googleapis/gax-nodejs/issues/1459)) ([0fb1cf9](https://github.com/googleapis/gax-nodejs/commit/0fb1cf9acd32dc1ae03a33279eca9449a7d3fca7))


### Bug Fixes

* **deps:** update dependency google-proto-files to v4 ([#1490](https://github.com/googleapis/gax-nodejs/issues/1490)) ([4748c9f](https://github.com/googleapis/gax-nodejs/commit/4748c9fc3a8cfe31e5abb3e35a6ee0d9a6f0e560))
* **deps:** update dependency protobufjs-cli to v1.1.2 ([#1495](https://github.com/googleapis/gax-nodejs/issues/1495)) ([762591e](https://github.com/googleapis/gax-nodejs/commit/762591ed28801e5311ab737b04185781a41752e6))
* make gapic-tools depend on gax-nodejs ([#1480](https://github.com/googleapis/gax-nodejs/issues/1480)) ([d0f410d](https://github.com/googleapis/gax-nodejs/commit/d0f410d2e08f393f2661c8c92568a0b518fddf99))
* release new version of gapic-tools ([#1483](https://github.com/googleapis/gax-nodejs/issues/1483)) ([e4f5482](https://github.com/googleapis/gax-nodejs/commit/e4f548254bfce3daa3b02ae81764bb3394fc4f23))
