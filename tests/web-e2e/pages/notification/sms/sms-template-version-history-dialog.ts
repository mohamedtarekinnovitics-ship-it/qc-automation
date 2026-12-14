// tests/web-e2e/pages/notification/sms/sms-template-version-history-dialog.ts: the version
// history dialog opened from the SMS Templates list's "Version history: <name>" button (Phase 2
// Group B probe, dev 2026-12-13/14). Structure confirmed live: title "<name> Template", a subtitle
// sentence, a "Version History" heading, one card per version ("V.<n>", a status pill, the
// author's change note, who made it, and a date), and a "Close" button in the footer (bug 25067,
// author not shown, no longer reproduces as of 2026-12-14). A server error swaps the version list
// for Ant's `.ant-result-500` (see sms-templates-list-page.ts's errorResult()/tryAgainButton()).
// No `expect` here (te-st-09): assertions live in the test body.
import type { Locator } from '@playwright/test';

export class SmsTemplateVersionHistoryDialog {
  readonly heading: Locator;
  readonly closeButton: Locator;
  readonly errorResult: Locator;
  readonly tryAgainButton: Locator;

  constructor(readonly root: Locator) {
    this.heading = root.getByRole('heading', { name: 'Version History' });
    // Ant's own Modal close icon (top-right X) also carries the accessible name "Close" (confirmed
    // live, dev 2026-12-14 — a strict-mode violation caught it: two buttons now match
    // {name:'Close', exact:true}), so this is narrowed to the footer's own text button.
    this.closeButton = root.getByRole('button', { name: 'Close', exact: true }).last();
    // Same Ant `Result` component as the list's own server-error state (locator-debt: no role).
    this.errorResult = root.locator('.ant-result-500');
    this.tryAgainButton = root.getByRole('button', { name: /try again/i });
  }

  // The card for version `n` ("V.<n>") is a real `<li>` (role listitem, confirmed on dev
  // 2026-12-13), scoped so a status-pill/change-note/date read never crosses into another
  // version's card.
  version(n: number): Locator {
    return this.root.getByRole('listitem').filter({ has: this.root.page().getByText(`V.${n}`, { exact: true }) });
  }

  async close(): Promise<void> {
    await this.closeButton.click();
  }
}
