// src/platform-testing/test.ts: te-st-04's SDK test object (contract#7, adapted for the
// cookie-BFF ConsoleSession). platformOptions is the worker option playwright.config.ts binds
// from the validated settings; settings and sessions are worker-scoped (te-st-34 #34-03: expensive
// and immutable); correlation is test-scoped and auto (#04-08/#34-12): it binds a fresh
// CorrelationLog to the worker's SessionPool for the test's duration and attaches it as evidence
// only when the test didn't end in its expected status.
import { test as base } from '@playwright/test';
import type { PlatformOptions, QcRunSettings } from '../shared/config/qc-run-settings';
import { CorrelationLog } from './correlation';
import { SessionPool, bindCorrelation, unbindCorrelation } from './session';

export type PlatformWorkerFixtures = {
  platformOptions: PlatformOptions;
  settings: QcRunSettings;
  sessions: SessionPool;
};

export type PlatformTestFixtures = {
  correlation: CorrelationLog;
};

export const test = base.extend<PlatformTestFixtures, PlatformWorkerFixtures>({
  // The default is replaced by playwright.config.ts's `use: { platformOptions: ... }`; it only
  // exists here so the option is declared (and typed) once, for every project.
  platformOptions: [{} as PlatformOptions, { scope: 'worker', option: true }],

  settings: [
    async ({ platformOptions }, use) => {
      const settings: QcRunSettings = {
        targetEnv: process.env.QC_TARGET_ENV ?? 'dev',
        openApiPath: platformOptions.openApiPath,
        consoles: platformOptions.consoles,
        platformTesting: platformOptions,
        appOpenApiPath: platformOptions.appOpenApiPath,
        coreGatewayBaseUrl: platformOptions.coreGatewayBaseUrl,
      };
      await use(settings);
    },
    { scope: 'worker' },
  ],

  sessions: [
    async ({ playwright, settings }, use) => {
      const pool = new SessionPool(playwright, settings);
      await use(pool);
      await pool.dispose();
    },
    { scope: 'worker' },
  ],

  correlation: [
    async ({ sessions }, use, testInfo) => {
      const log = new CorrelationLog();
      bindCorrelation(sessions, log);
      try {
        await use(log);
      } finally {
        unbindCorrelation(sessions);
      }

      if (testInfo.status !== testInfo.expectedStatus) {
        await testInfo.attach('correlation-ids.json', {
          body: JSON.stringify(log.entries(), null, 2),
          contentType: 'application/json',
        });
      }
    },
    { auto: true },
  ],
});
