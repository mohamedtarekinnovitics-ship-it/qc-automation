// src/shared/fixtures/cleanup.ts: te-st-02 rule 02-06's layer-one teardown — a Playwright fixture
// that runs best-effort, after use(), in reverse creation order. A test registers one action per
// thing it created; runAll() never throws over the test's own failure (anti-goal: a cleanup bug
// must never mask or replace the real test result), and every failure becomes a 'cleanup-failed'
// annotation so it is visible in the report instead of silently swallowed.
import type { TestInfo } from '@playwright/test';

type Action = { label: string; action: () => Promise<void> };

export class CleanupRegistry {
  private readonly actions: Action[] = [];

  add(label: string, action: () => Promise<void>): void {
    this.actions.push({ label, action });
  }

  async runAll(testInfo: TestInfo): Promise<void> {
    const reverseOrder = [...this.actions].reverse();
    for (const { label, action } of reverseOrder) {
      try {
        await action();
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        testInfo.annotations.push({ type: 'cleanup-failed', description: `${label}: ${message}` });
      }
    }
  }
}
