import { getBooleanInput, getInput, getMultilineInput } from '@actions/core'
import { MetadataOptions } from '@yandex-cloud/nodejs-sdk/dist/generated/yandex/cloud/serverless/functions/v1/function'
import { parseLogLevel, parseMemory, parseMetadataOptions } from './parse/index.js'

/**
 * Complete configuration for Yandex Cloud Serverless Function deployment.
 * Parsed from GitHub Action inputs.
 *
 * @see {@link https://github.com/yc-actions/yc-sls-function#inputs} for input descriptions
 */
export type ActionInputs = {
    /** Yandex Cloud folder ID where function resides */
    folderId: string

    /** Function name (created if doesn't exist) */
    functionName: string

    /** Runtime identifier (e.g., 'nodejs20', 'python312') */
    runtime: string

    /** Entry point in format: `<file-name>.<handler-function>` */
    entrypoint: string

    /** Memory limit in bytes (parsed from '128Mb', '1Gb', etc.) */
    memory: number

    /** Glob patterns for files to include in zip (multiline) */
    include: string[]

    /** Glob patterns to exclude from zip */
    excludePattern: string[]

    /** Root directory for source code (default: '.') */
    sourceRoot: string

    /** Execution timeout in seconds (default: 5) */
    executionTimeout: number

    /** Environment variables in format: `KEY=value` (multiline) */
    environment: string[]

    /** Service account ID for function execution */
    serviceAccount: string

    /** Service account name (resolved to ID if provided) */
    serviceAccountName: string

    /** S3 bucket name for code storage (optional, for >3.5MB) */
    bucket: string

    /** Function version description */
    description: string

    /** Lockbox secrets in format: `ENV_VAR=secret-id/version-id/key` (multiline) */
    secrets: string[]

    /** VPC network ID for function connectivity */
    networkId: string

    /** Version tags (multiline) */
    tags: string[]

    /** Disable cloud logging */
    logsDisabled: boolean

    /** Custom log group ID */
    logsGroupId: string

    /** Minimum log level (TRACE, DEBUG, INFO, WARN, ERROR, FATAL) */
    logLevel: number

    /** Object Storage mount points in format: `<mount>:<bucket>[/<prefix>][:ro]` (multiline) */
    mounts?: string[]
    /** Metadata service options; undefined keeps the platform default */
    metadataOptions?: MetadataOptions

    /** Enable async invocation configuration */
    async: boolean

    /** Service account ID for async invocations */
    asyncSaId: string

    /** Service account name for async invocations */
    asyncSaName: string

    /** Number of retry attempts for failed async invocations (default: 3) */
    asyncRetriesCount: number

    /** YMQ queue ARN for successful async invocation results */
    asyncSuccessYmqArn: string

    /** Service account ID for success queue writes */
    asyncSuccessSaId: string

    /** YMQ queue ARN for failed async invocation results */
    asyncFailureYmqArn: string

    /** Service account ID for failure queue writes */
    asyncFailureSaId: string

    /** Service account name for success queue (resolved to ID) */
    asyncSuccessSaName: string

    /** Service account name for failure queue (resolved to ID) */
    asyncFailureSaName: string
}

/**
 * Reads every action input and parses it into the deployment configuration.
 *
 * @returns Parsed configuration
 * @throws {Error} If a required input is missing or a value fails to parse
 */
export function readInputs(): ActionInputs {
    return {
        folderId: getInput('folder-id', { required: true }),
        functionName: getInput('function-name', { required: true }),
        runtime: getInput('runtime', { required: true }),
        entrypoint: getInput('entrypoint', { required: true }),
        memory: parseMemory(getInput('memory', { required: false }) || '128Mb'),
        include: getMultilineInput('include', { required: false }),
        excludePattern: getMultilineInput('exclude', { required: false }),
        sourceRoot: getInput('source-root', { required: false }) || '.',
        executionTimeout: parseInt(getInput('execution-timeout', { required: false }) || '5', 10),
        environment: getMultilineInput('environment', { required: false }),
        serviceAccount: getInput('service-account', { required: false }),
        serviceAccountName: getInput('service-account-name', { required: false }),
        bucket: getInput('bucket', { required: false }),
        description: getInput('description', { required: false }),
        secrets: getMultilineInput('secrets', { required: false }),
        networkId: getInput('network-id', { required: false }),
        tags: getMultilineInput('tags', { required: false }),
        logsDisabled: getBooleanInput('logs-disabled', { required: false }) || false,
        logsGroupId: getInput('logs-group-id', { required: false }),
        logLevel: parseLogLevel(getInput('log-level', { required: false, trimWhitespace: true })),
        async: getBooleanInput('async', { required: false }),
        asyncSaId: getInput('async-sa-id', { required: false }),
        asyncSaName: getInput('async-sa-name', { required: false }),
        asyncRetriesCount: parseInt(getInput('async-retries-count', { required: false }) || '3', 10),
        asyncSuccessYmqArn: getInput('async-success-ymq-arn', { required: false }),
        asyncSuccessSaId: getInput('async-success-sa-id', { required: false }),
        asyncFailureYmqArn: getInput('async-failure-ymq-arn', { required: false }),
        asyncFailureSaId: getInput('async-failure-sa-id', { required: false }),
        asyncSuccessSaName: getInput('async-success-sa-name', { required: false }),
        asyncFailureSaName: getInput('async-failure-sa-name', { required: false }),
        mounts: getMultilineInput('mounts', { required: false }),
        metadataOptions: parseMetadataOptions(getMultilineInput('metadata-options', { required: false }))
    }
}
