// tests/web-e2e/pages/components/toast.ts: the app's global save/publish confirmation toast.
// Confirmed on dev 2026-12-13 (Task 14): a save shows an Ant notification (`.ant-notification`,
// top right) whose notice carries role="status". Scoped to the notification container so another
// role="status" on the page cannot match. No `expect` here (te-st-09): assertions live in the
// test body.
import type { Page, Locator } from '@playwright/test';

// Rest-of-Phase-1 Task 5 probe (dev 2026-12-13): a success notice is
// `.ds-action-notification--success` with role="status"; a refusal is `.ant-notification-notice-error`
// with role="alert" (e.g. a publish from a stale tab). `root` stays the success notice.
export class Toast {
  readonly root: Locator;
  readonly success: Locator;
  readonly error: Locator;

  constructor(page: Page) {
    this.root = page.locator('.ant-notification').getByRole('status');
    this.success = this.root;
    this.error = page.locator('.ant-notification').getByRole('alert');
  }
}
