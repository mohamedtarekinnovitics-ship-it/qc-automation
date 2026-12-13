// tests/web-e2e/pages/notification/sms/sms-template-editor-page.ts: the SMS Template editor
// (Task 10's SPA walk; see the scratchpad's spa-navigation-notes.md for the full element-by-element
// locator verdict). Locators prefer role/label; two fields have no stable role+name pair in this
// app today and fall back to getByPlaceholder, flagged below and in the scratchpad notes as
// locator-debt / FE data-testid requests (te-st-10) rather than a silent CSS/XPath hack. No
// `expect` here (te-st-09): assertions live in the test body.
import type { Locator, Page } from '@playwright/test';
import { LanguageTabs } from '../../components/language-tabs';
import { ConfirmDialog } from '../../components/confirm-dialog';
import { PlaceholderPicker } from '../../components/placeholder-picker';

export class SmsTemplateEditorPage {
  readonly nameInput: Locator;
  readonly messageInput: Locator;
  readonly preview: Locator;
  readonly partsWarning: Locator;
  readonly messageAlert: Locator;
  readonly formError: Locator;
  readonly languageTabs: LanguageTabs;
  readonly saveAsDraftButton: Locator;
  readonly publishButton: Locator;
  readonly moreActions: Locator;
  readonly parametersButton: Locator;
  readonly errorState: Locator;
  readonly retryButton: Locator;
  // Task 9: the editor's own landmark, for a computed-`direction` check (no stable data-testid on
  // the outer form, but `role="main"` is confirmed stable — the same handle `errorState` already
  // scopes to).
  readonly root: Locator;

  constructor(private readonly page: Page) {
    // Both fields have accessible names on dev since 2026-12-13 (Task 14 probe), which clears the
    // Task 10 locator debt for them.
    // Names accept the English and the Arabic label (Arabic UI seen on dev 2026-12-14), so the same
    // page object works after the app language is switched (Task 9 RTL cases).
    this.nameInput = page.getByRole('textbox', { name: /Template Name|اسم القالب/ });
    this.messageInput = page.getByRole('textbox', { name: /Message body|نص الرسالة/ });

    // Locator-debt: the Preview card has no role or data-testid at all, just plain <div>s. Scoped
    // by its "Preview" heading text, which is the only stable handle currently available.
    this.preview = page
      .locator('div')
      .filter({ has: page.getByText(/^(Preview|المعاينة)$/) })
      .last();

    // role="alert" is a real, stable role here (confirmed in the SPA walk) — no FE ask needed.
    this.partsWarning = page.getByRole('alert');

    // The message-body refusal shown on publish (e.g. a language's text is missing) is also a
    // role="alert" span under the message box (Task 15 probe, dev 2026-12-13). Filter it by text in
    // the test body.
    this.messageAlert = page.getByRole('alert');

    // Locator-debt: Ant Design's per-field form error has no role/aria-describedby/testid wiring;
    // this CSS class is the best available handle (spa-navigation-notes.md).
    this.formError = page.locator('.ant-form-item-explain-error');

    this.languageTabs = new LanguageTabs(page.getByRole('radiogroup', { name: /Language|اللغة/ }));
    // Rest-of-Phase-1 Task 5 probe (dev 2026-12-13): on an unchanged published version, Save as
    // draft and Publish are not rendered at all (not disabled); they appear after the first change.
    // Publish has no confirmation dialog; it shows a success toast and returns to the list.
    this.saveAsDraftButton = page.getByRole('button', { name: /^(Save as draft|حفظ كمسودة)$/ });
    this.publishButton = page.getByRole('button', { name: /^(Publish|نشر)$/ });
    // The header also has a "More actions" button; the editor's own is inside <main>. Its menu
    // holds "Retire" (the only item on 2026-12-13).
    this.moreActions = page.getByRole('main').getByRole('button', { name: 'More actions' });
    this.parametersButton = page.getByRole('button', { name: /Parameters|المتغيرات/ });
    // Rest-of-Phase-1 Task 8 probe (dev 2026-12-13): the editor has NO load-error state today: opened
    // offline it shows an empty "New SMS Template" form (Bug 7). These locators follow TC 14917
    // ("Check your connection and try again" + Retry) and are unconfirmed until the UI exists.
    this.errorState = page.getByRole('main').getByRole('alert');
    this.retryButton = page.getByRole('button', { name: /retry/i });
    this.root = page.getByRole('main');
  }

  // Deep link: `/notifications/sms/templates/{id}/versions/{version}/edit`. `version` defaults to
  // 1, the first draft of a template from `arrange.draftTemplate()`. A template past its first
  // version must pass its draftVersion (or currentVersion when it has no draft) — Task 14.
  async open(id: string, name: string, version = 1): Promise<this> {
    void name; // kept for signature parity (Task 10 brief)
    await this.page.goto(`/notifications/sms/templates/${id}/versions/${version}/edit`);
    return this;
  }

  async saveAsDraft(): Promise<void> {
    await this.saveAsDraftButton.click();
  }

  async publish(): Promise<void> {
    await this.publishButton.click();
  }

  async openPlaceholders(): Promise<PlaceholderPicker> {
    await this.parametersButton.click();
    return new PlaceholderPicker(this.page.getByRole('dialog'));
  }

  async retire(): Promise<ConfirmDialog> {
    await this.moreActions.click();
    await this.page.getByRole('menuitem', { name: 'Retire' }).click();
    return new ConfirmDialog(this.page.getByRole('dialog'));
  }

  async cancel(): Promise<ConfirmDialog> {
    await this.page.getByRole('button', { name: 'Cancel' }).click();
    return new ConfirmDialog(this.page.getByRole('dialog'));
  }
}
