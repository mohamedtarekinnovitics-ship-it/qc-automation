// tests/web-e2e/pages/notification/sms/sms-template-editor-page.ts: the SMS Template editor
// (Task 10's SPA walk; see the scratchpad's spa-navigation-notes.md for the full element-by-element
// locator verdict). Locators prefer role/label; two fields have no stable role+name pair in this
// app today and fall back to getByPlaceholder, flagged below and in the scratchpad notes as
// locator-debt / FE data-testid requests (te-st-10) rather than a silent CSS/XPath hack. No
// `expect` here (te-st-09): assertions live in the test body.
import type { Locator, Page } from '@playwright/test';
import { LanguageTabs } from '../../components/language-tabs';
import { ConfirmDialog } from '../../components/confirm-dialog';

export class SmsTemplateEditorPage {
  readonly nameInput: Locator;
  readonly messageInput: Locator;
  readonly preview: Locator;
  readonly partsWarning: Locator;
  readonly formError: Locator;
  readonly languageTabs: LanguageTabs;

  constructor(private readonly page: Page) {
    // Locator-debt (FE data-testid request): neither field carries an aria-label or an
    // associated <label> — getByRole('textbox'/'textbox', { name: ... }) does not resolve them.
    // getByPlaceholder is the best locator available today (spa-navigation-notes.md).
    this.nameInput = page.getByPlaceholder('Enter the template name');
    this.messageInput = page.getByPlaceholder('Type the SMS message');

    // Locator-debt: the Preview card has no role or data-testid at all, just plain <div>s. Scoped
    // by its "Preview" heading text, which is the only stable handle currently available.
    this.preview = page
      .locator('div')
      .filter({ has: page.getByText('Preview', { exact: true }) })
      .last();

    // role="alert" is a real, stable role here (confirmed in the SPA walk) — no FE ask needed.
    this.partsWarning = page.getByRole('alert');

    // Locator-debt: Ant Design's per-field form error has no role/aria-describedby/testid wiring;
    // this CSS class is the best available handle (spa-navigation-notes.md).
    this.formError = page.locator('.ant-form-item-explain-error');

    this.languageTabs = new LanguageTabs(page.getByRole('radiogroup', { name: 'Language' }));
  }

  // Deep link exists (`/notifications/sms/templates/{id}/versions/{version}/edit`), but the
  // version number isn't part of this method's signature. `arrange.draftTemplate()` always
  // creates a brand-new template whose first draft is version 1, so version 1 is assumed here —
  // correct for this slice's checks, NOT correct for a template already past its first version
  // (see spa-navigation-notes.md for the limitation and the list-based alternative).
  async open(id: string, name: string): Promise<this> {
    void name; // kept for signature parity (Task 10 brief); see the deep-link note above
    await this.page.goto(`/notifications/sms/templates/${id}/versions/1/edit`);
    return this;
  }

  async saveAsDraft(): Promise<void> {
    await this.page.getByRole('button', { name: 'Save as draft' }).click();
  }

  async publish(): Promise<void> {
    await this.page.getByRole('button', { name: 'Publish' }).click();
  }

  async cancel(): Promise<ConfirmDialog> {
    await this.page.getByRole('button', { name: 'Cancel' }).click();
    return new ConfirmDialog(this.page.getByRole('dialog'));
  }
}
