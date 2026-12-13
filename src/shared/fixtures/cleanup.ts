// src/shared/fixtures/cleanup.ts: te-st-02 rule 02-06's layer-one teardown — a Playwright fixture
// that runs best-effort, after use(), in reverse creation order. A test registers one action per
// thing it created; runAll() never throws over the test's own failure (anti-goal: a cleanup bug
// must never mask or replace the real test result), and every failure becomes a 'cleanup-failed'
// annotation so it is visible in the report instead of silently swallowed. Annotation messages are
// capped (MAX_ANNOTATION_MESSAGE_LENGTH) so a cleanup action that threw a long or unsanitized
// error (e.g. a response body) can never balloon the report — callers are still expected to throw
// short, sanitized errors themselves (status/route/correlationId, never a body).
import type { TestInfo } from '@playwright/test';

type Action = { label: string; action: () => Promise<void> };

const MAX_ANNOTATION_MESSAGE_LENGTH = 300;

export class CleanupRegistry {
  private readonly actions: Action[] = [];

  add(label: string, action: () => Promise<void>): void {
    this.actions.push({ label, action });
  }

  // Empties the list first, so a test that runs cleanup itself (to read the result back) leaves
  // nothing for the fixture teardown to run twice.
  async runAll(testInfo: TestInfo): Promise<void> {
    const reverseOrder = this.actions.splice(0).reverse();
    for (const { label, action } of reverseOrder) {
      try {
        await action();
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const description = `${label}: ${message}`.slice(0, MAX_ANNOTATION_MESSAGE_LENGTH);
        testInfo.annotations.push({ type: 'cleanup-failed', description });
      }
    }
  }
}
