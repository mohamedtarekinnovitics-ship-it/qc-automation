// src/platform-testing/index.ts: te-st-04's public surface. Imported as @qc/platform-testing
// (tsconfig.json path alias); test code reaches the SDK only through here, never by reaching into
// a sibling file directly (te-st-04/contract#1).
export { test } from './test';
export type { PlatformWorkerFixtures } from './test';

export { expect } from './assertions';

export { toApiResult } from './api-result';
export type { ApiResult } from './api-result';

export { SessionPool } from './session';
export type { ConsoleSession } from './session';

export { Builder } from './builder';

export { errorCatalogue } from './error-catalogue';

export type { PlatformOptions } from '../shared/config/qc-run-settings';
