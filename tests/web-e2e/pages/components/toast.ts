// tests/web-e2e/pages/components/toast.ts: the app's global save/publish confirmation toast.
// *Unverified* (Task 10, 2026-12-08): no save/publish action was actually exercised during the
// SPA walk (see the scratchpad's spa-navigation-notes.md), so this root locator is a best guess
// from this app's other Ant Design idioms (the global `.ant-message` container), not a confirmed
// observation. Phase 1's first spec that exercises save/publish and checks a toast should confirm
// or correct this locator. No `expect` here (te-st-09): assertions live in the test body.
import type { Page, Locator } from '@playwright/test';

export class Toast {
  readonly root: Locator;

  constructor(page: Page) {
    this.root = page.locator('.ant-message');
  }
}
