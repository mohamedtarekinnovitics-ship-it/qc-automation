// tests/web-e2e/pages/components/app-language-switch.ts: the header's language dropdown (Task 9
// Step 1 probe, dev 2026-12-13). The trigger is a real role="button" with an accessible name
// ("Change language") even though its visible label is just "EN"/"AR"; its menu offers "English"
// and "العربية". Confirmed local to the browser (a cookie pair, erp_locale/erp_dir): a fresh
// context built from the account's own pre-switch sign-in snapshot stays English after another
// context for the same account switches to Arabic, so this is safe to flip per-test. No `expect`
// here (te-st-09): assertions live in the test body.
import type { Page } from '@playwright/test';

export type AppLanguage = 'English' | 'Arabic';

// The trigger's own aria-label ("Change language") is itself localized once the app is in Arabic
// (Task 9 probe, dev 2026-12-13), so it cannot anchor a switch back to English. Its visible label —
// the two-letter code "EN"/"AR" — is the one language-neutral handle.
const MENU_ITEM_NAME: Record<AppLanguage, RegExp> = {
  English: /English|الإنجليزية/,
  Arabic: /Arabic|عربي/,
};

const TRIGGER_LABEL: Record<AppLanguage, RegExp> = {
  English: /^EN$/,
  Arabic: /^AR$/,
};

export class AppLanguageSwitch {
  constructor(private readonly page: Page) {}

  async select(lang: AppLanguage): Promise<void> {
    await this.page
      .locator('button')
      .filter({ hasText: /^(EN|AR)$/ })
      .click();
    await this.page.getByRole('menuitem', { name: MENU_ITEM_NAME[lang] }).click();
    // Task 9 probe (dev 2026-12-13): the switch re-renders the whole app (new accessible names for
    // most controls follow in the new locale on the server-rendered parts, even though the editor's
    // own English accessible names stay put). Waiting for the trigger's own label to flip confirms
    // the re-render has actually landed before a test acts on the page again — without this, an
    // action right after `select()` can hang the whole test waiting on a control that is mid-reload.
    await this.page
      .locator('button')
      .filter({ hasText: TRIGGER_LABEL[lang] })
      .waitFor({ state: 'visible' });
  }
}
