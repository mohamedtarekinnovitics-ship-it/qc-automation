// tests/web-e2e/pages/notification/sms/sms-templates-list-page.ts: the SMS Templates grid
// (`/notifications/sms/templates`, Task 10's SPA walk). Per-row actions carry the template name in
// their own accessible name (`Edit template: <name>` / `Version history: <name>`), confirmed role
// locators, no FE ask needed. Navigation returns the destination page object (te-st-09). No
// `expect` here: assertions live in the test body.
import type { Page } from '@playwright/test';
import { SmsTemplateEditorPage } from './sms-template-editor-page';

export class SmsTemplatesListPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<this> {
    await this.page.goto('/notifications/sms/templates');
    return this;
  }

  async openTemplate(name: string): Promise<SmsTemplateEditorPage> {
    // Narrows the grid to this template first: the list can hold several pages of pre-existing
    // dev data (te-st-10: narrow an ambiguous locator rather than reaching for .first()/.nth()).
    await this.page.getByPlaceholder('Search by template name').fill(name);
    await this.page.getByRole('button', { name: `Edit template: ${name}` }).click();
    return new SmsTemplateEditorPage(this.page);
  }
}
