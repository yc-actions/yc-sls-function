# Support metadata-options on function versions

Date: 2026-12-03
Issue: [#1164](https://github.com/yc-actions/yc-sls-function/issues/1164)

## Goal

Let users set the metadata service options of a new function version, so a function that runs
untrusted code can block requests to `169.254.169.254` and stop that code from reading the
service account's IAM token.

Right now `createFunctionVersion` never sets `CreateFunctionVersionRequest.metadataOptions`. As a
result, every deploy falls back to the platform default, which has the GCE endpoint enabled.

## Decisions

| Question | Decision |
| --- | --- |
| Input shape | One multiline input `metadata-options`, one `<option>=<enabled\|disabled>` per line, matching the yc CLI `--metadata-options` flag. |
| Supported options | `gce-http-endpoint` and `aws-v1-http-endpoint`. |
| Default | Empty. The field is not sent and the platform default applies. |
| Where parsing happens | In `readInputs()`, like `logLevel` and `memory`, so a typo fails the run before anything is zipped or uploaded. |

The default stays as it is because changing it to `disabled` would break functions whose SDKs get
their token from the metadata endpoint.

`aws-v2-http-endpoint` is in the upstream proto, but `@yandex-cloud/nodejs-sdk` 3.2.0 does not have
it: its generated `MetadataOptions` only defines `gceHttpEndpoint` and `awsV1HttpEndpoint`. We can
add it once the SDK does.

## Input

`action.yml`:

```yaml
metadata-options:
    description:
        'Metadata service options. Multiline. Pattern: <option>=<enabled|disabled>. Options: gce-http-endpoint,
        aws-v1-http-endpoint. Unset options keep the platform default.'
    default: ''
    required: false
```

Usage:

```yaml
- uses: yc-actions/yc-sls-function@v5
  with:
      # ...
      metadata-options: |
          gce-http-endpoint=disabled
          aws-v1-http-endpoint=disabled
```

## Parsing

A new file, `src/parse/metadata-options.ts`, exported from `src/parse/index.ts`:

```ts
parseMetadataOptions(lines: string[]): MetadataOptions | undefined
```

`MetadataOptions` and `MetadataOption` come from
`@yandex-cloud/nodejs-sdk/dist/generated/yandex/cloud/serverless/functions/v1/function`.

- If `lines` is empty, return `undefined`.
- Trim each line and split it at the first `=`. Trim both the key and the value.
- Map keys as follows: `gce-http-endpoint` to `gceHttpEndpoint`, `aws-v1-http-endpoint` to `awsV1HttpEndpoint`.
- Match values case-insensitively: `enabled` becomes `MetadataOption.ENABLED`, `disabled` becomes `MetadataOption.DISABLED`.
  YAML-style booleans are accepted as aliases: `true`/`yes`/`on` mean enabled, `false`/`no`/`off` mean disabled. The
  single-letter `y`/`n` from YAML 1.1 are rejected, because they are easy to mistype.
- Leave an option that has no line at `MetadataOption.METADATA_OPTION_UNSPECIFIED`, which means
  the platform default.
- If a key appears more than once, the last line wins.
- A line with no `=`, an unknown key, or an unknown value throws an `Error` whose message quotes
  the line.

## Wiring

- `src/action-inputs.ts`: add `metadataOptions?: MetadataOptions` to `ActionInputs`. Set it in
  `readInputs()` with `parseMetadataOptions(getMultilineInput('metadata-options', { required: false }))`.
- `src/function/version.ts`: add `metadataOptions: inputs.metadataOptions` to the
  `CreateFunctionVersionRequest.fromJSON({...})` argument.

When the input is empty, the request is the same as today, so the existing characterization
snapshots (`metadataOptions: undefined`) still match.

## Tests

- `__tests__/metadata-options.test.ts` covers:
  - empty input returns `undefined`
  - both keys set
  - mixed-case values
  - only one key set (the other stays `METADATA_OPTION_UNSPECIFIED`)
  - unknown key throws
  - unknown value throws
  - a line without `=` throws
- Two new cases in `__tests__/main.test.ts`:
  - With `'metadata-options': 'gce-http-endpoint=disabled\naws-v1-http-endpoint=disabled'`,
    `createVersion` receives `metadataOptions: { gceHttpEndpoint: DISABLED, awsV1HttpEndpoint: DISABLED }`.
  - With an invalid line, `setFailed` is called and `createVersion` is not.

  These use explicit assertions rather than a characterization snapshot. A new snapshot is written
  on its first run, so it cannot fail before the code exists. Existing snapshots stay as they are.

## Docs and build

- README: add a `### Metadata Options` section after `### Mounts Input Syntax`. It covers the syntax,
  the two options, the default behavior, and an example for untrusted code that disables both
  endpoints. The table of contents only lists top-level sections, so it does not change. (The
  README has no inputs table, and `action.yml` documents each input.)
- Rebuild `dist/` with `npm run bundle`.
