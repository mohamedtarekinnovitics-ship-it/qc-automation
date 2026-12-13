// tests/web-e2e/pages/components/confirm-dialog.ts: the "Save template?" leave-confirmation
// dialog shown when Cancel is clicked with unsaved changes (Task 10's SPA walk). It is a
// `role=dialog`, and its "Save as draft" button shares its accessible name with the page-level
// one, so every action here MUST stay scoped to `root` (te-st-09) to avoid a strict-mode
// violation — this is exactly the case te-st-09 asks component objects to guard against. No
// `expect` here: assertions belong in the test body.
import type { Locator } from '@playwright/test';

export class ConfirmDialog {
  constructor(readonly root: Locator) {}

  async keepEditing(): Promise<void> {
    await this.root.getByRole('button', { name: 'Keep editing' }).click();
  }

  async discard(): Promise<void> {
    await this.root.getByRole('button', { name: 'Discard' }).click();
  }

  async saveAsDraft(): Promise<void> {
    await this.root.getByRole('button', { name: 'Save as draft' }).click();
  }

  // The editor's Retire confirmation (dev 2026-12-13): buttons "Cancel" and "Retire".
  async confirmRetire(): Promise<void> {
    await this.root.getByRole('button', { name: 'Retire', exact: true }).click();
  }
}
