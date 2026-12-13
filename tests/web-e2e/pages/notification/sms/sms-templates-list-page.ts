// tests/web-e2e/pages/notification/sms/sms-templates-list-page.ts: the SMS Templates grid
// (`/notifications/sms/templates`, Task 10's SPA walk). Per-row actions carry the template name in
// their own accessible name (`Edit template: <name>` / `Version history: <name>`), confirmed role
// locators, no FE ask needed. Navigation returns the destination page object (te-st-09). No
// `expect` here: assertions live in the test body.
import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { SmsTemplateEditorPage } from './sms-template-editor-page';
import { SmsTemplateVersionHistoryDialog } from './sms-template-version-history-dialog';

export class SmsTemplatesListPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<this> {
    await this.page.goto('/notifications/sms/templates');
    return this;
  }

  // Narrows the grid to this template and returns its row. Columns on dev 2026-12-13: Template key,
  // Template name, Source, Published, Draft, Status, Actions. The list has no Status toggle.
  async search(name: string): Promise<Locator> {
    await this.page.getByPlaceholder('Search by template name').fill(name);
    return this.page.getByRole('row').filter({ hasText: name });
  }

  // The Status cell of a row returned by search() (6th column).
  statusCell(row: Locator): Locator {
    return row.getByRole('cell').nth(5);
  }

  // The row's Edit button, for a row already found by search() (no new search request).
  editButton(name: string): Locator {
    return this.page.getByRole('button', { name: `Edit template: ${name}` });
  }

  async openTemplate(name: string): Promise<SmsTemplateEditorPage> {
    // Narrows the grid to this template first: the list can hold several pages of pre-existing
    // dev data (te-st-10: narrow an ambiguous locator rather than reaching for .first()/.nth()).
    await this.page.getByPlaceholder('Search by template name').fill(name);
    await this.page.getByRole('button', { name: `Edit template: ${name}` }).click();
    return new SmsTemplateEditorPage(this.page);
  }

  // Group A (catalogue list, Phase 2): the other data columns, by the same confirmed cell order
  // (dev 2026-12-13 probe) statusCell already uses — Template key(0), Template name(1), Source(2),
  // Published(3), Draft(4), Status(5), Actions(6).
  sourceCell(row: Locator): Locator {
    return row.getByRole('cell').nth(2);
  }

  publishedCell(row: Locator): Locator {
    return row.getByRole('cell').nth(3);
  }

  draftCell(row: Locator): Locator {
    return row.getByRole('cell').nth(4);
  }

  // The "Search by" field selector (Ant Select, searchable combobox). Confirmed on dev 2026-12-13:
  // exactly two options, "Template name" (default) and "Template key" — no other field is offered,
  // which is how S2's "any other field" refusal (25157) actually shows up: there is no such option
  // to pick in the first place. Selecting an option by mouse click lands outside the (headless)
  // viewport, so this drives it by keyboard instead (confirmed stable): from the default "name"
  // selection, one ArrowDown + Enter selects "Template key"; reloading the page (`goto()`) is the
  // reliable way back to the default "name" selection rather than toggling in place.
  async searchByKey(key: string): Promise<void> {
    const combo = this.page.getByRole('combobox', { name: 'Search by' });
    const keyField = this.page.getByPlaceholder('Search by template key…');
    // Retries the open/select: an occasional dropdown-not-open click was seen to leave the field on
    // "name" (Task group A review, dev 2026-12-13) — waiting for the placeholder to actually flip
    // before filling, instead of a fixed pause, clears that flake. Dev is a shared, heavily-loaded
    // environment (several automation runs write to it concurrently), so this allows generous time.
    await expect(async () => {
      await combo.click({ force: true });
      await this.page.keyboard.press('ArrowDown');
      await this.page.keyboard.press('Enter');
      await expect(keyField).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 30000 });
    await keyField.fill(key);
  }

  // Column headers for key/name are real sort buttons (clicking toggles row order, confirmed on
  // dev); Source/Published/Draft/Status render the same header chrome but clicking them is a
  // silent no-op (no order change, no message) — see 25157's case-mismatch annotation.
  columnHeader(name: 'Template key' | 'Template name' | 'Source' | 'Published' | 'Draft' | 'Status'): Locator {
    return this.page.getByRole('columnheader', { name });
  }

  // Locator-debt: Ant's pagination items have no accessible name (title attribute only), same class
  // of gap as toast.ts/sms-template-editor-page.ts's own CSS fallbacks. `:visible` (a Playwright CSS
  // extension) guards against a second, non-interactive pagination element dev sometimes renders for
  // the same page number (Task group A probe 2026-12-13, same class of artifact as the Actions
  // columnheader/Search-by options).
  paginationPage(n: number): Locator {
    return this.page.locator(`.ant-pagination-item-${n}:visible`);
  }

  // Group B (network + version history, Phase 2): the left-hand sub-nav bar for a channel
  // (Instances / Routing / Templates / Deliveries) is rendered as plain `<button>`s with no
  // role/name wiring beyond their own text (confirmed on dev 2026-12-13: no role="tab", no
  // role="link" — getByRole('link'/'tab') both miss it); the implicit `button` role plus its text
  // is the only stable handle. Used to re-enter the Templates tab by SPA transition (no full page
  // reload) instead of `goto()`, which hard-fails immediately when offline.
  templatesTabButton(): Locator {
    return this.page.getByRole('button', { name: 'Templates', exact: true });
  }

  // Group B probe (dev 2026-12-13): a server error on the list (or on version history, inside the
  // dialog) renders Ant's `Result` component (`.ant-result-500`), no role/alert wiring. The generic
  // message is "Something went wrong on our end. Please try again." with a correlation id and a
  // "Try again" button (not "Retry" — case-mismatch against the "Retry" wording in some ADO cases).
  // It takes a few seconds to appear (a few retries before the fetch gives up); poll for it instead
  // of a fixed wait.
  errorResult(): Locator {
    return this.page.locator('.ant-result-500');
  }

  tryAgainButton(): Locator {
    return this.page.getByRole('button', { name: /try again/i });
  }

  // Opens the version history dialog for a row already found by search() (no new search request).
  async openVersionHistory(name: string): Promise<SmsTemplateVersionHistoryDialog> {
    await this.page.getByRole('button', { name: `Version history: ${name}` }).click();
    return new SmsTemplateVersionHistoryDialog(this.page.getByRole('dialog'));
  }
}
