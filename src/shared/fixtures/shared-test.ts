// src/shared/fixtures/shared-test.ts: te-st-34 rule 34-01's shared layer. Fixtures both the API
// and web lanes need — run metadata, the cleanup registry, synthetic data and qc keys/names —
// extend the SDK's test object, reached only through its public surface (te-st-04 contract#1,
// '@qc/platform-testing'). Service-specific fixtures (notification-fixtures.ts) and the web-only
// persona/page-object fixtures (web-test.ts) extend this file in turn; no spec imports
// @playwright/test or the SDK directly (te-st-34 rule 34-02).
import type { Faker } from '@faker-js/faker';
import { test as base } from '@qc/platform-testing';
import { runMeta as readRunMeta } from '../config/qc-run-settings';
import { qcKey, qcName, syntheticFor } from '../data/synthetic';
import { CleanupRegistry } from './cleanup';

export type SharedWorkerFixtures = {
  runMeta: { runId: string; seed: number };
};

export type SharedTestFixtures = {
  cleanup: CleanupRegistry;
  synthetic: Faker;
  qc: { key(): string; name(label: string): string };
};

export const test = base.extend<SharedTestFixtures, SharedWorkerFixtures>({
  // te-st-34 rule 34-03: expensive and immutable for the life of the worker — the run's recorded
  // id/seed, read once from the global setup's stamp (qc-run-settings.ts's runMeta()).
  runMeta: [
    async ({}, use) => {
      await use(readRunMeta());
    },
    { scope: 'worker' },
  ],

  // te-st-02 rule 02-06: layer-one teardown, best-effort, after use(), in reverse creation order.
  cleanup: async ({}, use, testInfo) => {
    const registry = new CleanupRegistry();
    await use(registry);
    await registry.runAll(testInfo);
  },

  // te-st-02 rules 02-07/02-bogus: one faker instance per test, seeded from the run's seed plus
  // the worker's own parallel index, so a failed run's data can be replayed deterministically.
  synthetic: async ({ runMeta: meta }, use, testInfo) => {
    await use(syntheticFor(meta.seed, testInfo.workerIndex));
  },

  // te-st-02 rule 02-02: the qc-{runId} natural-key marker, bound to this run's id.
  qc: async ({ runMeta: meta }, use) => {
    await use({
      key: () => qcKey(meta.runId),
      name: (label: string) => qcName(meta.runId, label),
    });
  },
});

export { expect } from '@qc/platform-testing';
