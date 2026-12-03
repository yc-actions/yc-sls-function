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
    ...['enabled', 'true', 'yes', 'on'].map(v => [v, MetadataOption.ENABLED] as const),
    ...['disabled', 'false', 'no', 'off'].map(v => [v, MetadataOption.DISABLED] as const)
])

/**
 * Parses metadata service options from input lines.
 *
 * @param lines - Array of strings in format: `<option>=<enabled|disabled>`; values are case-insensitive
 *   and YAML-style booleans `true|yes|on` / `false|no|off` are accepted too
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
                `Invalid metadata option: "${line}". Expected <gce-http-endpoint|aws-v1-http-endpoint>=<enabled|disabled|true|false|yes|no|on|off>`
            )
        }
        options[field] = option
    }
    return options
}
