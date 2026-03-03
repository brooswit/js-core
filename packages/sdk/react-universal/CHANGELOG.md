# Changelog

All notable changes to the LaunchDarkly React Universal package will be documented in this file. This project adheres to [Semantic Versioning](https://semver.org).

## [Unreleased]

### Added

* The `LDProvider` now accepts an optional `client` prop. When provided, a pre-initialized LaunchDarkly JS SDK client is used instead of creating one internally; `clientSideID`, `context`, and `options` are ignored in that case. The provider does not call `close()` on an externally provided client on unmount.
