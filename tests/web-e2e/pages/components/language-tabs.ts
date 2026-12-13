// tests/web-e2e/pages/components/language-tabs.ts: the EN/AR language toggle shared by every SMS
// (and later email/push/whatsapp) editor screen. Binds to its root Locator (the
// `role=radiogroup name="Language"` container, per Task 10's SPA walk — te-st-09: a component
// binds to a root Locator, not the whole Page, so a page object can scope it per instance. No
// `expect` here (te-st-09): assertions on the selected language live in the test body.
import type { Locator } from '@playwright/test';

export type Language = 'English' | 'Arabic';

// The tab names follow the app language: "English"/"Arabic" or "الإنجليزية"/"العربية" (dev 2026-12-14).
const TAB_NAME: Record<Language, RegExp> = {
  English: /^(English|الإنجليزية)$/,
  Arabic: /^(Arabic|العربية)$/,
};

export class LanguageTabs {
  constructor(private readonly root: Locator) {}

  async select(lang: Language): Promise<void> {
    await this.root.getByRole('radio', { name: TAB_NAME[lang] }).click();
  }

  selected(): Locator {
    return this.root.getByRole('radio', { checked: true });
  }
}
