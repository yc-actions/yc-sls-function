# Metadata Options Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a multiline `metadata-options` action input that sets `metadataOptions` on each new function version ([#1164](https://github.com/yc-actions/yc-sls-function/issues/1164)).

**Architecture:** A pure parser in `src/parse/metadata-options.ts` turns `<option>=<enabled|disabled>` lines into the SDK's `MetadataOptions`. `readInputs()` calls it, so a bad value fails the run before anything is zipped or uploaded. `createFunctionVersion` passes the result to `CreateFunctionVersionRequest.fromJSON`. When the input is empty the parser returns `undefined` and the request is unchanged.

**Tech Stack:** TypeScript (ESM), Jest 30 with ts-jest, `@actions/core`, `@yandex-cloud/nodejs-sdk` 3.2.0, Rollup (`dist/` is committed).

**Spec:** `docs/superpowers/specs/2026-12-03-metadata-options-design.md`

## Global Constraints

- Supported options: `gce-http-endpoint` maps to `gceHttpEndpoint`, `aws-v1-http-endpoint` maps to `awsV1HttpEndpoint`. Leave out `aws-v2-http-endpoint`, because SDK 3.2.0 does not define it.
- Values `enabled` and `disabled` are case-insensitive. Trim keys and values.
- Empty input means `undefined`: the field is not sent and the platform default applies. Never default to `disabled`.
- An option that has no line stays `MetadataOption.METADATA_OPTION_UNSPECIFIED`. If a key appears twice, the last line wins.
- A line with no `=`, an unknown key, or an unknown value throws an `Error` whose message starts with `Invalid metadata option: "<line>"`.
- Import SDK types from `@yandex-cloud/nodejs-sdk/dist/generated/yandex/cloud/serverless/functions/v1/function`.
- Existing characterization snapshots must not change.
- Prettier settings: 120 columns, 4-space indent, `arrowParens: avoid`. `npm run format:write` applies them.
- Commit messages: Conventional Commits. No `Co-Authored-By` trailer.
- Run a single test file with `--coverage=false`. The global coverage threshold fails partial runs.

---

### Task 1: `parseMetadataOptions` parser

**Files:**
- Create: `src/parse/metadata-options.ts`
- Modify: `src/parse/index.ts` (add one export line)
- Test: `__tests__/metadata-options.test.ts`

**Interfaces:**
- Consumes: nothing from other tasks.
- Produces: `parseMetadataOptions(lines: string[]): MetadataOptions | undefined`, exported from `src/parse/index.js`. `MetadataOptions` is `{ gceHttpEndpoint: MetadataOption; awsV1HttpEndpoint: MetadataOption }` from the SDK path above.

- [ ] **Step 0: Install dependencies** (skip this if `node_modules/` already exists)

Run: `npm ci`
Expected: completes without errors.

- [ ] **Step 1: Write the failing test**

Create `__tests__/metadata-options.test.ts`:

```ts
import { expect, test } from '@jest/globals'
import { MetadataOption } from '@yandex-cloud/nodejs-sdk/dist/generated/yandex/cloud/serverless/functions/v1/function'
import { parseMetadataOptions } from '../src/parse/index.js'

const { METADATA_OPTION_UNSPECIFIED, ENABLED, DISABLED } = MetadataOption

test('returns undefined when no lines given', () => {
    expect(parseMetadataOptions([])).toBeUndefined()
})

test('parses both options', () => {
    expect(parseMetadataOptions(['gce-http-endpoint=disabled', 'aws-v1-http-endpoint=enabled'])).toEqual({
        gceHttpEndpoint: DISABLED,
        awsV1HttpEndpoint: ENABLED
    })
})

test('matches values case-insensitively and trims whitespace', () => {
    expect(parseMetadataOptions([' gce-http-endpoint = Disabled ', 'aws-v1-http-endpoint=ENABLED'])).toEqual({
        gceHttpEndpoint: DISABLED,
        awsV1HttpEndpoint: ENABLED
    })
})

test('leaves an option without a line unspecified', () => {
    expect(parseMetadataOptions(['aws-v1-http-endpoint=disabled'])).toEqual({
        gceHttpEndpoint: METADATA_OPTION_UNSPECIFIED,
        awsV1HttpEndpoint: DISABLED
    })
})

test('lets the last line win for a duplicate key', () => {
    expect(parseMetadataOptions(['gce-http-endpoint=enabled', 'gce-http-endpoint=disabled'])).toEqual({
        gceHttpEndpoint: DISABLED,
        awsV1HttpEndpoint: METADATA_OPTION_UNSPECIFIED
    })
})

test.each([
    'unknown-endpoint=disabled',
    'gce-http-endpoint=off',
    'gce-http-endpoint',
    'gce-http-endpoint=',
    'gce-http-endpoint=disabled=x',
    'toString=enabled',
    'gce-http-endpoint=constructor'
])('throws on invalid line "%s"', line => {
    expect(() => parseMetadataOptions([line])).toThrow(`Invalid metadata option: "${line}"`)
})
```

The `toString` and `constructor` cases make sure an inherited object property is never accepted as a key or a value.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- __tests__/metadata-options.test.ts --coverage=false`
Expected: FAIL. TypeScript reports that `parseMetadataOptions` is not exported from `../src/parse/index.js`.

- [ ] **Step 3: Write the parser**

Create `src/parse/metadata-options.ts`:

```ts
/**
 * Parser for function version metadata service options.
 *
 * Converts `<option>=<enabled|disabled>` lines to MetadataOptions.
 *
 * @module
 */

import {
    MetadataOption,
    MetadataOptions
} from '@yandex-cloud/nodejs-sdk/dist/generated/yandex/cloud/serverless/functions/v1/function'

const KEYS = new Map<string, keyof MetadataOptions>([
    ['gce-http-endpoint', 'gceHttpEndpoint'],
    ['aws-v1-http-endpoint', 'awsV1HttpEndpoint']
])

const VALUES = new Map<string, MetadataOption>([
    ['enabled', MetadataOption.ENABLED],
    ['disabled', MetadataOption.DISABLED]
])

/**
 * Parses metadata service options from input lines.
 *
 * @param lines - Array of strings in format: `<option>=<enabled|disabled>`
 * @returns MetadataOptions, or undefined when no lines are given (platform default)
 * @throws {Error} If a line has no '=', an unknown option, or an unknown value
 *
 * @example
 * parseMetadataOptions(['gce-http-endpoint=disabled'])
 * // Returns: { gceHttpEndpoint: DISABLED, awsV1HttpEndpoint: METADATA_OPTION_UNSPECIFIED }
 *
 * @remarks
 * Options without a line stay METADATA_OPTION_UNSPECIFIED, i.e. the platform default.
 */
export function parseMetadataOptions(lines: string[]): MetadataOptions | undefined {
    if (lines.length === 0) {
        return undefined
    }
    const options: MetadataOptions = {
        gceHttpEndpoint: MetadataOption.METADATA_OPTION_UNSPECIFIED,
        awsV1HttpEndpoint: MetadataOption.METADATA_OPTION_UNSPECIFIED
    }
    for (const line of lines) {
        const [key, value = ''] = line.split(/=(.*)/s)
        const field = KEYS.get(key.trim())
        const option = VALUES.get(value.trim().toLowerCase())
        if (field === undefined || option === undefined) {
            throw new Error(
                `Invalid metadata option: "${line}". Expected <gce-http-endpoint|aws-v1-http-endpoint>=<enabled|disabled>`
            )
        }
        options[field] = option
    }
    return options
}
```

`line.split(/=(.*)/s)` splits only at the first `=` and keeps everything after it, the same way `src/parse/environment-variables.ts` does. As a result, `gce-http-endpoint=disabled=x` produces the value `disabled=x`, which the lookup rejects. (`split('=', 2)` would silently drop `=x` and accept the line.)

- [ ] **Step 4: Export the parser**

In `src/parse/index.ts`, add this after the `parseLogLevel` export line:

```ts
export { parseMetadataOptions } from './metadata-options.js'
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm test -- __tests__/metadata-options.test.ts --coverage=false`
Expected: PASS, 12 tests.

- [ ] **Step 6: Lint**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 7: Commit**

```bash
git add src/parse/metadata-options.ts src/parse/index.ts __tests__/metadata-options.test.ts
git commit -m "feat: add metadata-options parser"
```

---

### Task 2: Wire the `metadata-options` input into version creation, then document and bundle

**Files:**
- Modify: `action.yml` (new input after `mounts`, around line 37)
- Modify: `src/action-inputs.ts` (type field plus `readInputs()` entry)
- Modify: `src/function/version.ts` (one field in `CreateFunctionVersionRequest.fromJSON({...})`, around line 88)
- Modify: `README.md` (new `### Metadata Options` section between `#### Example Usage` of mounts and `### Authorization`)
- Modify: `dist/` (regenerated)
- Test: `__tests__/main.test.ts` (two new `it` cases in `describe('action')`)

**Interfaces:**
- Consumes: `parseMetadataOptions(lines: string[]): MetadataOptions | undefined` from `src/parse/index.js` (Task 1).
- Produces: `ActionInputs.metadataOptions?: MetadataOptions`.

- [ ] **Step 1: Write the failing tests**

In `__tests__/main.test.ts`:

1. Add this import after the `Function` import on line 6:

```ts
import { MetadataOption } from '@yandex-cloud/nodejs-sdk/dist/generated/yandex/cloud/serverless/functions/v1/function'
```

2. Add these two cases inside `describe('action', ...)`, right after the `'should skip function creation if it already exists'` test:

```ts
    it('should pass metadata options to the new version', async () => {
        setupMockInputs({
            ...requiredInputs,
            ...ycSaJsonCredentials,
            'metadata-options': 'gce-http-endpoint=disabled\naws-v1-http-endpoint=disabled'
        })

        await run()

        expect(core.setFailed).not.toHaveBeenCalled()
        expect(FunctionServiceMock.createVersion).toHaveBeenCalledWith(
            expect.objectContaining({
                metadataOptions: {
                    gceHttpEndpoint: MetadataOption.DISABLED,
                    awsV1HttpEndpoint: MetadataOption.DISABLED
                }
            })
        )
    })

    it('should fail before deploying on an invalid metadata option', async () => {
        setupMockInputs({ ...requiredInputs, ...ycSaJsonCredentials, 'metadata-options': 'gce-http-endpoint=off' })

        await run()

        expect(core.setFailed).toHaveBeenCalledWith(
            expect.objectContaining({ message: expect.stringContaining('Invalid metadata option') })
        )
        expect(FunctionServiceMock.createVersion).not.toHaveBeenCalled()
    })
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- __tests__/main.test.ts --coverage=false`
Expected: the two new cases FAIL. In the first, `createVersion` is called with `metadataOptions: undefined`. In the second, `setFailed` is never called. All other cases pass.

- [ ] **Step 3: Add the input to `action.yml`**

Insert this after the `mounts` input block (after its `default: ''` line):

```yaml
    metadata-options:
        description:
            'Metadata service options. Multiline. Pattern: <option>=<enabled|disabled>. Options: gce-http-endpoint,
            aws-v1-http-endpoint. Unset options keep the platform default.'
        default: ''
        required: false
```

- [ ] **Step 4: Read and parse the input in `src/action-inputs.ts`**

Replace the parse import on line 2 with:

```ts
import { MetadataOptions } from '@yandex-cloud/nodejs-sdk/dist/generated/yandex/cloud/serverless/functions/v1/function'
import { parseLogLevel, parseMemory, parseMetadataOptions } from './parse/index.js'
```

In the `ActionInputs` type, add this right after the `mounts?: string[]` field:

```ts
    /** Metadata service options; undefined keeps the platform default */
    metadataOptions?: MetadataOptions
```

In `readInputs()`, replace the last entry `mounts: getMultilineInput('mounts', { required: false })` with:

```ts
        mounts: getMultilineInput('mounts', { required: false }),
        metadataOptions: parseMetadataOptions(getMultilineInput('metadata-options', { required: false }))
```

- [ ] **Step 5: Pass it to the request in `src/function/version.ts`**

In the `CreateFunctionVersionRequest.fromJSON({...})` argument, change the last property:

```ts
            asyncInvocationConfig: await createAsyncInvocationConfig(session, inputs)
```

to:

```ts
            asyncInvocationConfig: await createAsyncInvocationConfig(session, inputs),
            metadataOptions: inputs.metadataOptions
```

`fromJSON` turns `undefined` into `undefined` and maps the numeric enum values 1 and 2 to `ENABLED` and `DISABLED`.

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npm test -- __tests__/main.test.ts --coverage=false`
Expected: PASS, all cases including the two new ones.

- [ ] **Step 7: Document the input in `README.md`**

Insert this section right before the `### Authorization` heading, after the mounts `#### Example Usage` YAML block:

````markdown
### Metadata Options

By default, code running in a function can reach the metadata service at `169.254.169.254` and read the IAM token of
the function's service account. If the function runs untrusted code, disable the metadata endpoints with the
`metadata-options` input. Each line should be in the form:

```text
<option>=<enabled|disabled>
```

- `gce-http-endpoint`: GCE-flavored metadata (`/computeMetadata/v1/...`).
- `aws-v1-http-endpoint`: AWS-flavored metadata (IMDSv1).

Options you leave out keep the platform default. See the
[Yandex Cloud docs](https://yandex.cloud/en/docs/functions/operations/function/metadata-options) for details.

```yaml
- name: Deploy Function without metadata service access
  uses: yc-actions/yc-sls-function@v5
  with:
      metadata-options: |
          gce-http-endpoint=disabled
          aws-v1-http-endpoint=disabled
```

````

Leave the table of contents alone, because it only lists top-level sections.

- [ ] **Step 8: Format, lint, run the full suite, bundle**

Run: `npm run format:write && npm run lint && npm run ci-test && npm run package`
Expected:
- lint shows no errors.
- `ci-test` passes all suites and meets the coverage thresholds. It reports no snapshot changes and no obsolete or written snapshots (`ci` mode fails on new snapshots).
- `package` rebuilds `dist/index.js`.

Then run: `grep -c "metadata-options" dist/index.js`
Expected: `1` or more.

Then run: `git diff --stat __tests__/__snapshots__`
Expected: no output (existing snapshots unchanged).

- [ ] **Step 9: Commit**

```bash
git add action.yml src/action-inputs.ts src/function/version.ts __tests__/main.test.ts README.md dist/
git commit -m "feat: support metadata-options input (#1164)"
```

If `format:write` touched other files, run `git status`, check that those changes are formatting only, and add them too.
