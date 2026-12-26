# Changelog

## [0.15.0](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.14.0...storage-control-v0.15.0) (2026-12-23)


### Features

* Update API sources and regenerate ([#10018](https://github.com/googleapis/google-cloud-node/issues/10018)) ([e8a022e](https://github.com/googleapis/google-cloud-node/commit/e8a022ee2ae9cb41912d5e8e4d8d3617c6180779))


### Bug Fixes

* **deps:** Bump google-gax minimum version to ^6.18.1 ([#10142](https://github.com/googleapis/google-cloud-node/issues/10142)) ([c148008](https://github.com/googleapis/google-cloud-node/commit/c14800842c5fa7243b348d75bcd10656648b11c2))
* **storage-control:** Disable stripInternal in tsconfig ([#9866](https://github.com/googleapis/google-cloud-node/issues/9866)) ([4663119](https://github.com/googleapis/google-cloud-node/commit/4663119236d00dcc044afc0c1a046faa1d8dd390))

## [0.14.0](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.13.1...storage-control-v0.14.0) (2026-11-12)


### Features

* **storage-control:** Regenerate client with ViewObjectFullContext and RapidCache APIs ([#9845](https://github.com/googleapis/google-cloud-node/issues/9845)) ([e86d507](https://github.com/googleapis/google-cloud-node/commit/e86d5074e6279e88d501b09ec3594b56242483f0))


### Bug Fixes

* **storage-control:** Re-compile protos in librarian.js after renaming Object ([#9844](https://github.com/googleapis/google-cloud-node/issues/9844)) ([987cfe8](https://github.com/googleapis/google-cloud-node/commit/987cfe81ee221020f86e32becd63c83eeed0a03b))
* **storage-control:** Regenerate with gapic-generator-v5.7.3 ([#9865](https://github.com/googleapis/google-cloud-node/issues/9865)) ([9f31cb2](https://github.com/googleapis/google-cloud-node/commit/9f31cb2cc999d07901b2098950c12d5f4934db33))

## [0.13.1](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.13.0...storage-control-v0.13.1) (2026-10-23)


### Bug Fixes

* Remove compile-protos from prepare ([#9690](https://github.com/googleapis/google-cloud-node/issues/9690)) ([1a4c864](https://github.com/googleapis/google-cloud-node/commit/1a4c864c569a884623eb38cc73dda4920b998f87))

## [0.13.0](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.12.1...storage-control-v0.13.0) (2026-10-08)


### Features

* Update API sources and regenerate ([#9554](https://github.com/googleapis/google-cloud-node/issues/9554)) ([8b6837a](https://github.com/googleapis/google-cloud-node/commit/8b6837a9757cc8bb281e0611b173cb19b58d4ac5))

## [0.12.1](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.12.0...storage-control-v0.12.1) (2026-09-28)


### Bug Fixes

* Update package.json and .gitignore across packages ([#9378](https://github.com/googleapis/google-cloud-node/issues/9378)) ([9c54cec](https://github.com/googleapis/google-cloud-node/commit/9c54cece565b5cbcae63a9856c1ef3448307d46e))

## [0.12.0](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.11.0...storage-control-v0.12.0) (2026-09-15)


### Features

* PNPM workspace ([#8973](https://github.com/googleapis/google-cloud-node/issues/8973)) ([1ea27c9](https://github.com/googleapis/google-cloud-node/commit/1ea27c9c9bf4e4cbf79381321dcb9bce7951a76f))

## [0.11.0](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.10.0...storage-control-v0.11.0) (2026-08-04)


### ⚠ BREAKING CHANGES

* upgrade minimum Node.js version to 22 ([#9026](https://github.com/googleapis/google-cloud-node/issues/9026))

### Features

* Upgrade minimum Node.js version to 22 ([#9026](https://github.com/googleapis/google-cloud-node/issues/9026)) ([1ed703f](https://github.com/googleapis/google-cloud-node/commit/1ed703f36743d61fb302b42a6cee53c07034b2fe))

## [0.10.0](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.9.0...storage-control-v0.10.0) (2026-06-01)


### Features

* [control] add support for GCS Storage Control Intelligence Finding APIs ([#8368](https://github.com/googleapis/google-cloud-node/issues/8368)) ([05e3b32](https://github.com/googleapis/google-cloud-node/commit/05e3b32975b0d2123c91553d5be6afc37af3c733))

## [0.9.0](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.8.2...storage-control-v0.9.0) (2026-05-01)


### Features

* [control] populate the `persisted_data_checksums` field with object checksums on write object / query write status responses ([f373cc5](https://github.com/googleapis/google-cloud-node/commit/f373cc54c43afbebc6815a702ad4d854071185d4))


### Bug Fixes

* Change the copyright year for files in the packages folder ([#8109](https://github.com/googleapis/google-cloud-node/issues/8109)) ([c1a03fe](https://github.com/googleapis/google-cloud-node/commit/c1a03fe604662091be283055c7d34052c64d6334))
* Do not publish the protos to npm ([#8079](https://github.com/googleapis/google-cloud-node/issues/8079)) ([816216b](https://github.com/googleapis/google-cloud-node/commit/816216bbf51afb25935cd930a0d97ed6efd6b91e))
* Revert "fix: Do not publish the protos to npm" ([#8096](https://github.com/googleapis/google-cloud-node/issues/8096)) ([ac0fbb6](https://github.com/googleapis/google-cloud-node/commit/ac0fbb682409bb117fd54d344df10970a240772f))

## [0.8.2](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.8.1...storage-control-v0.8.2) (2026-03-25)


### Bug Fixes

* **storage-control:** Update jsdocs headers in v2 clients to include … ([#7851](https://github.com/googleapis/google-cloud-node/issues/7851)) ([1dd5860](https://github.com/googleapis/google-cloud-node/commit/1dd586015cbc85409f4737c995c750bc694c14c3))

## [0.8.1](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.8.0...storage-control-v0.8.1) (2026-03-18)


### Bug Fixes

* **storage-control:** Add utility to use correct client and update al… ([#7600](https://github.com/googleapis/google-cloud-node/issues/7600)) ([08e9bae](https://github.com/googleapis/google-cloud-node/commit/08e9bae6b1f756e2aa457b5f31e2d5096658912f))

## [0.8.0](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.7.0...storage-control-v0.8.0) (2026-01-31)


### Features

* [control] Added a new field `ComposeObjectRequest.delete_source_objects` field ([#7069](https://github.com/googleapis/google-cloud-node/issues/7069)) ([460c16e](https://github.com/googleapis/google-cloud-node/commit/460c16e6c9a744902cf4a2c3474108e172d17024))

## [0.7.0](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.6.1...storage-control-v0.7.0) (2025-12-15)


### Features

* [control] generate bucket ops into storage control lib for nodejs ([#6874](https://github.com/googleapis/google-cloud-node/issues/6874)) ([9dd2f04](https://github.com/googleapis/google-cloud-node/commit/9dd2f04b5926733923b9c46c45a4209099d30759))

## [0.6.1](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.6.0...storage-control-v0.6.1) (2025-10-13)


### Bug Fixes

* [gkeconnect-gateway] remove unused GatewayServiceClient ([#6775](https://github.com/googleapis/google-cloud-node/issues/6775)) ([41c2ff2](https://github.com/googleapis/google-cloud-node/commit/41c2ff2851b5fdadabf4f9bd3500167c34b32ff7))

## [0.6.0](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.5.0...storage-control-v0.6.0) (2025-09-09)


### Features

* [storage] Add new GetIamPolicy, SetIamPolicy, and TestIamPermissions RPCs ([#6698](https://github.com/googleapis/google-cloud-node/issues/6698)) ([70aaf8c](https://github.com/googleapis/google-cloud-node/commit/70aaf8c5d61f93cd5a13d1c1d2f5b80b5c44fe02))

## [0.5.0](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.4.0...storage-control-v0.5.0) (2025-07-09)


### Features

* [Many APIs] add methods from gax to cache proto root and process custom error details ([#6419](https://github.com/googleapis/google-cloud-node/issues/6419)) ([f8a324c](https://github.com/googleapis/google-cloud-node/commit/f8a324ca5c3bc0f730e4ed67d9407c44f2414936))
* [Many APIs] add methods from gax to cache proto root and process custom error details ([#6426](https://github.com/googleapis/google-cloud-node/issues/6426)) ([6ea5464](https://github.com/googleapis/google-cloud-node/commit/6ea54642532d9797ea87d7cd01c9fac77f9eb035))
* Add protobufjs 2023 edition support ([#6303](https://github.com/googleapis/google-cloud-node/issues/6303)) ([4a0cba1](https://github.com/googleapis/google-cloud-node/commit/4a0cba1e41a9aeb9c15ad31487ef013c8277cfef))

## [0.4.0](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.3.0...storage-control-v0.4.0) (2025-03-19)


### Features

* [storage] Add Anywhere cache control APIs ([#6151](https://github.com/googleapis/google-cloud-node/issues/6151)) ([6f0340d](https://github.com/googleapis/google-cloud-node/commit/6f0340dc21027b6c66bcf77e8cb1cd30fc7d4ea3))

## [0.3.0](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.2.1...storage-control-v0.3.0) (2025-03-18)


### ⚠ BREAKING CHANGES

* upgrade to Node 18 ([#6096](https://github.com/googleapis/google-cloud-node/issues/6096))

### Miscellaneous Chores

* Upgrade to Node 18 ([#6096](https://github.com/googleapis/google-cloud-node/issues/6096)) ([eadae64](https://github.com/googleapis/google-cloud-node/commit/eadae64d54e07aa2c65097ea52e65008d4e87436))

## [0.2.1](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.2.0...storage-control-v0.2.1) (2025-02-12)


### Bug Fixes

* [Many APIs] finalize fixing typings for headers in generator ([#6019](https://github.com/googleapis/google-cloud-node/issues/6019)) ([734397c](https://github.com/googleapis/google-cloud-node/commit/734397c6b98d0aafe8832544da3f483b1eade1b2))

## [0.2.0](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.1.1...storage-control-v0.2.0) (2024-05-21)


### Features

* [Many APIs] update Nodejs generator to send API versions in headers for GAPICs ([#5351](https://github.com/googleapis/google-cloud-node/issues/5351)) ([01f48fc](https://github.com/googleapis/google-cloud-node/commit/01f48fce63ec4ddf801d59ee2b8c0db9f6fb8372))
* [Many APIs] update Nodejs generator to send API versions in headers for GAPICs ([#5354](https://github.com/googleapis/google-cloud-node/issues/5354)) ([a9784ed](https://github.com/googleapis/google-cloud-node/commit/a9784ed3db6ee96d171762308bbbcd57390b6866))

## [0.1.1](https://github.com/googleapis/google-cloud-node/compare/storage-control-v0.1.0...storage-control-v0.1.1) (2024-05-08)


### Bug Fixes

* [storage] An existing resource pattern value `projects/{project}/buckets/{bucket}/managedFolders/{managedFolder=**}` to resource definition `storage.googleapis.com/ManagedFolder` is removed ([#5311](https://github.com/googleapis/google-cloud-node/issues/5311)) ([e8dd1b7](https://github.com/googleapis/google-cloud-node/commit/e8dd1b7aa0e455acf2179787b498e6b6a934672b))

## 0.1.0 (2024-04-16)


### Features

* Add initial files for google.storage.control.v2 ([#5154](https://github.com/googleapis/google-cloud-node/issues/5154)) ([4c2848a](https://github.com/googleapis/google-cloud-node/commit/4c2848a9143d15be11155ed13cba9af9dcc5e6b7))
