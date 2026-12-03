# Changelog

## 5.2.0

### Added

- `metadata-options` input. It sets the metadata service options of each new function version: `gce-http-endpoint` and
  `aws-v1-http-endpoint`, each `enabled` or `disabled`. YAML-style booleans are also accepted (`true`/`false`,
  `yes`/`no`, `on`/`off`). Use it to stop code running in the function from reading the service account's IAM token at
  `169.254.169.254`. An empty input keeps the platform default (#1164).

### Security

- Updated the production dependencies flagged by Trivy: `@grpc/grpc-js`, `axios`, `undici`, `follow-redirects`,
  `cross-spawn`, `brace-expansion`, `glob` (to 14) and `minimatch` (to 11).

### Changed

- `archiver` upgraded to 8. No change to the archive the action produces.

## 5.1.0

### Added

- The `secrets` input accepts a Lockbox secret's name in place of its ID for `latest` references. The name is resolved
  within `folder-id` at deploy time, so the credentials the action authenticates with need `lockbox.viewer` (#1115).

## 5.0.0

### Breaking

- The action now runs on the `node24` Actions runtime. Self-hosted runners and GHES installations without the `node24`
  runtime must upgrade their runner before using `v5`.

### Changed

- Repository restructured onto the `actions/typescript-action` template: ESM source bundled with Rollup, `__fixtures__`
  test doubles, and the template's CI workflows. No change to action inputs, outputs, or deployment behavior.
- `check-dist` now rebuilds the bundle it verifies. Previously it built `lib/` and compared `dist/`, so a stale
  `dist/index.js` could be merged.

## [4.1.0]

- Feature: Add support for Yandex Object Storage mounts via the new `mounts` input (short syntax, e.g.
  `<mount-point>:<bucket>[/<prefix>][:ro]`).
- The `mounts` input now maps to Mount[] objects (with name, mode, and objectStorage fields) in the API request.
- Documentation: Added usage examples and explanation for the mounts input in README.md.
- Refactor: Modularized all parse\* functions and improved test coverage for mount parsing.
