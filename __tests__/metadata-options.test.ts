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

test.each([
    ['true', ENABLED],
    ['yes', ENABLED],
    ['On', ENABLED],
    ['false', DISABLED],
    ['NO', DISABLED],
    ['off', DISABLED]
])('accepts YAML-style boolean "%s"', (value, expected) => {
    expect(parseMetadataOptions([`gce-http-endpoint=${value}`])?.gceHttpEndpoint).toBe(expected)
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
    'gce-http-endpoint=maybe',
    'gce-http-endpoint=y',
    'gce-http-endpoint',
    'gce-http-endpoint=',
    'gce-http-endpoint=disabled=x',
    'toString=enabled',
    'gce-http-endpoint=constructor'
])('throws on invalid line "%s"', line => {
    expect(() => parseMetadataOptions([line])).toThrow(`Invalid metadata option: "${line}"`)
})
