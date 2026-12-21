# Changelog

## [0.11.1](https://github.com/googleapis/google-cloud-node/compare/reviews-v0.11.0...reviews-v0.11.1) (2026-12-16)


### Bug Fixes

* **deps:** Bump google-gax minimum version to ^6.18.1 ([#10142](https://github.com/googleapis/google-cloud-node/issues/10142)) ([c148008](https://github.com/googleapis/google-cloud-node/commit/c14800842c5fa7243b348d75bcd10656648b11c2))

## [0.11.0](https://github.com/googleapis/google-cloud-node/compare/reviews-v0.10.0...reviews-v0.11.0) (2026-12-07)


### Features

* Update API sources and regenerate ([#10018](https://github.com/googleapis/google-cloud-node/issues/10018)) ([e8a022e](https://github.com/googleapis/google-cloud-node/commit/e8a022ee2ae9cb41912d5e8e4d8d3617c6180779))

## [0.10.0](https://github.com/googleapis/google-cloud-node/compare/reviews-v0.9.0...reviews-v0.10.0) (2026-12-03)


### ⚠ BREAKING CHANGES

* **merchantapi:** remove discontinued Merchant API v1beta ([#9850](https://github.com/googleapis/google-cloud-node/issues/9850))

### Features

* **merchantapi:** Remove discontinued Merchant API v1beta ([#9850](https://github.com/googleapis/google-cloud-node/issues/9850)) ([433ca86](https://github.com/googleapis/google-cloud-node/commit/433ca868b43c5cb40be11c9104268f860272c296))

## [0.9.0](https://github.com/googleapis/google-cloud-node/compare/reviews-v0.8.0...reviews-v0.9.0) (2026-10-23)


### Features

* **google/shopping/merchant/reviews/v1:** Onboard a new library ([#9691](https://github.com/googleapis/google-cloud-node/issues/9691)) ([f369d0b](https://github.com/googleapis/google-cloud-node/commit/f369d0bd2044d2fccc89975a8efd5fe3407e8e9c))

## [0.8.0](https://github.com/googleapis/google-cloud-node/compare/reviews-v0.7.1...reviews-v0.8.0) (2026-10-08)


### Features

* Update API sources and regenerate ([#9554](https://github.com/googleapis/google-cloud-node/issues/9554)) ([8b6837a](https://github.com/googleapis/google-cloud-node/commit/8b6837a9757cc8bb281e0611b173cb19b58d4ac5))

## [0.7.1](https://github.com/googleapis/google-cloud-node/compare/reviews-v0.7.0...reviews-v0.7.1) (2026-09-28)


### Bug Fixes

* Update package.json and .gitignore across packages ([#9378](https://github.com/googleapis/google-cloud-node/issues/9378)) ([9c54cec](https://github.com/googleapis/google-cloud-node/commit/9c54cece565b5cbcae63a9856c1ef3448307d46e))

## [0.7.0](https://github.com/googleapis/google-cloud-node/compare/reviews-v0.6.1...reviews-v0.7.0) (2026-08-04)


### ⚠ BREAKING CHANGES

* upgrade minimum Node.js version to 22 ([#9026](https://github.com/googleapis/google-cloud-node/issues/9026))

### Features

* Upgrade minimum Node.js version to 22 ([#9026](https://github.com/googleapis/google-cloud-node/issues/9026)) ([1ed703f](https://github.com/googleapis/google-cloud-node/commit/1ed703f36743d61fb302b42a6cee53c07034b2fe))

## [0.6.1](https://github.com/googleapis/google-cloud-node/compare/reviews-v0.6.0...reviews-v0.6.1) (2026-05-01)


### Bug Fixes

* Change the copyright year for files in the packages folder ([#8109](https://github.com/googleapis/google-cloud-node/issues/8109)) ([c1a03fe](https://github.com/googleapis/google-cloud-node/commit/c1a03fe604662091be283055c7d34052c64d6334))
* Do not publish the protos to npm ([#8079](https://github.com/googleapis/google-cloud-node/issues/8079)) ([816216b](https://github.com/googleapis/google-cloud-node/commit/816216bbf51afb25935cd930a0d97ed6efd6b91e))
* Revert "fix: Do not publish the protos to npm" ([#8096](https://github.com/googleapis/google-cloud-node/issues/8096)) ([ac0fbb6](https://github.com/googleapis/google-cloud-node/commit/ac0fbb682409bb117fd54d344df10970a240772f))

## [0.6.0](https://github.com/googleapis/google-cloud-node/compare/reviews-v0.5.1...reviews-v0.6.0) (2026-03-19)


### Features

* [Many APIs] add more values in DestintionEnum ([#7556](https://github.com/googleapis/google-cloud-node/issues/7556)) ([721dd4c](https://github.com/googleapis/google-cloud-node/commit/721dd4cfb2c8f4759f5e17e3496284d2b78489e0))

## [0.5.1](https://github.com/googleapis/google-cloud-node/compare/reviews-v0.5.0...reviews-v0.5.1) (2025-10-13)


### Bug Fixes

* [gkeconnect-gateway] remove unused GatewayServiceClient ([#6775](https://github.com/googleapis/google-cloud-node/issues/6775)) ([41c2ff2](https://github.com/googleapis/google-cloud-node/commit/41c2ff2851b5fdadabf4f9bd3500167c34b32ff7))

## [0.5.0](https://github.com/googleapis/google-cloud-node/compare/reviews-v0.4.0...reviews-v0.5.0) (2025-07-28)


### ⚠ BREAKING CHANGES

* [merchantapi] An existing field `attributes` is renamed to `merchant_review_attributes` in message `.google.shopping.merchant.reviews.v1beta.MerchantReview` ([#6533](https://github.com/googleapis/google-cloud-node/issues/6533))

### Bug Fixes

* [merchantapi] An existing field `attributes` is renamed to `merchant_review_attributes` in message `.google.shopping.merchant.reviews.v1beta.MerchantReview` ([#6533](https://github.com/googleapis/google-cloud-node/issues/6533)) ([0413b68](https://github.com/googleapis/google-cloud-node/commit/0413b68d2220637f007679641d3c6a55df0bfc68))

## [0.4.0](https://github.com/googleapis/google-cloud-node/compare/reviews-v0.3.0...reviews-v0.4.0) (2025-07-09)


### Features

* [Many APIs] add methods from gax to cache proto root and process custom error details ([#6419](https://github.com/googleapis/google-cloud-node/issues/6419)) ([f8a324c](https://github.com/googleapis/google-cloud-node/commit/f8a324ca5c3bc0f730e4ed67d9407c44f2414936))
* [Many APIs] add methods from gax to cache proto root and process custom error details ([#6426](https://github.com/googleapis/google-cloud-node/issues/6426)) ([6ea5464](https://github.com/googleapis/google-cloud-node/commit/6ea54642532d9797ea87d7cd01c9fac77f9eb035))
* Add protobufjs 2023 edition support ([#6303](https://github.com/googleapis/google-cloud-node/issues/6303)) ([4a0cba1](https://github.com/googleapis/google-cloud-node/commit/4a0cba1e41a9aeb9c15ad31487ef013c8277cfef))

## [0.3.0](https://github.com/googleapis/google-cloud-node/compare/reviews-v0.2.1...reviews-v0.3.0) (2025-06-03)


### Features

* Add protobufjs 2023 edition support ([#6306](https://github.com/googleapis/google-cloud-node/issues/6306)) ([4f02ceb](https://github.com/googleapis/google-cloud-node/commit/4f02ceb7aac05b47b68e3c7c95aeeaa20ac33606))

## [0.2.1](https://github.com/googleapis/google-cloud-node/compare/reviews-v0.2.0...reviews-v0.2.1) (2025-03-21)


### Bug Fixes

* [Many APIs] await/catch promises, and update listOperationsAsync return type ([#6191](https://github.com/googleapis/google-cloud-node/issues/6191)) ([c9adc61](https://github.com/googleapis/google-cloud-node/commit/c9adc6150ad09630854554c2ed7e558fb3e04315))

## [0.2.0](https://github.com/googleapis/google-cloud-node/compare/reviews-v0.1.0...reviews-v0.2.0) (2025-03-18)


### ⚠ BREAKING CHANGES

* upgrade to Node 18 ([#6096](https://github.com/googleapis/google-cloud-node/issues/6096))

### Features

* [Many APIs] add request/response debug logging to gapics ([388b4e2](https://github.com/googleapis/google-cloud-node/commit/388b4e20329b7f6fc0dd061dddff573c45104213))


### Miscellaneous Chores

* Upgrade to Node 18 ([#6096](https://github.com/googleapis/google-cloud-node/issues/6096)) ([eadae64](https://github.com/googleapis/google-cloud-node/commit/eadae64d54e07aa2c65097ea52e65008d4e87436))

## 0.1.0 (2025-01-16)


### Features

* [Many APIs] update Nodejs generator to send API versions in headers for GAPICs ([#5351](https://github.com/googleapis/google-cloud-node/issues/5351)) ([01f48fc](https://github.com/googleapis/google-cloud-node/commit/01f48fce63ec4ddf801d59ee2b8c0db9f6fb8372))
* [Many APIs] update Nodejs generator to send API versions in headers for GAPICs ([#5354](https://github.com/googleapis/google-cloud-node/issues/5354)) ([a9784ed](https://github.com/googleapis/google-cloud-node/commit/a9784ed3db6ee96d171762308bbbcd57390b6866))
* Add initial files for google.shopping.merchant.reviews.v1beta ([#5958](https://github.com/googleapis/google-cloud-node/issues/5958)) ([75e242b](https://github.com/googleapis/google-cloud-node/commit/75e242bb0c613f77f0ef84bcb02784cbf48224d1))
