// tests/notification/ntf-003-templates/sms/sms-template-inheritance-rtl.web.spec.ts: Phase 2 — the
// Arabic (RTL) Inheritance and Catalogue cases (ADO 18505, 25165, 19050, 19051, 19052, 19053).
// Same approach as the Task 9 editor RTL spec: the app language is a browser cookie, so each test
// switches to Arabic through the header and back to English in `finally`. Only direction and
// state are asserted, never the Arabic copy (still to be confirmed against Figma and a native
// speaker). 18505 runs on OUR OWN shared template (arrangeSharedTemplate), not on a system template.
import type { Page } from '@playwright/test';
import { test, expect } from '../../../web-e2e/web-test';
import { SmsTemplateEditorPage } from '../../../web-e2e/pages/notification/sms/sms-template-editor-page';
import { SmsTemplatesListPage } from '../../../web-e2e/pages/notification/sms/sms-templates-list-page';
import { AppLanguageSwitch } from '../../../web-e2e/pages/components/app-language-switch';
import { arrangeSharedTemplate } from '../../support/shared-template';
import { englishName } from '../../support/sms-template-readers';

const NO_DISABLE_CONTROL = 'Blocked: no disable/switch control on any screen yet (ADO F44; TODO(Q10)).';
const NEEDS_SEND = 'Blocked: needs a real SMS send to check the wording (NTF-001; TODO(Q13)).';

async function inArabic(page: Page, body: () => Promise<void>): Promise<void> {
  await new AppLanguageSwitch(page).select('Arabic');
  try {
    await body();
  } finally {
    await new AppLanguageSwitch(page).select('English');
  }
}

test.describe('SMS Template Inheritance', () => {
  test.describe('tenant persona', () => {
    test.use({ persona: { tenant: 'primary', role: 'admin' } });
    test.beforeEach(() => {
      test.slow();
    });

    test(
      'SMS Template Inheritance || Validate editing an inherited template is refused in Arabic (S3)',
      { tag: ['@regression', '@web', '@rtl', '@error-paths'] },
      async ({ page, apiAs, arrange, cleanup, smsTemplates }) => {
        test.info().annotations.push({
          type: 'case-mismatch',
          description:
            'The case expects an edit refusal message. On dev the inherited editor is read-only instead ' +
            '(fields disabled, no Save or Publish), so there is nothing to refuse; the test checks that, in RTL.',
        });
        const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup });
        const before = await smsTemplates.get(shared.id);
        expect(before).toBeSuccess();
        const editor = new SmsTemplateEditorPage(page);
        await editor.open(shared.id, englishName(shared.detail), before.data?.currentVersion ?? 1);

        await inArabic(page, async () => {
          await expect(editor.root).toHaveCSS('direction', 'rtl');
          await expect(editor.messageInput).toBeDisabled();
          await expect(editor.nameInput).toBeDisabled();
          await expect(editor.saveAsDraftButton).toHaveCount(0);
          await expect(editor.publishButton).toHaveCount(0);
        });

        const after = await smsTemplates.get(shared.id);
        expect(after.data?.version).toBe(before.data?.version);
        expect(after.data?.isInherited).toBe(true);
      },
    );
  });

  test(
    'SMS Template Inheritance || Validate disabling a recently sent inherited template is refused in Arabic (S4)',
    { tag: ['@regression', '@web', '@rtl', '@error-paths'] },
    async () => {
      test.fixme(true, `${NO_DISABLE_CONTROL} ${NEEDS_SEND}`);
    },
  );

  test(
    'SMS Template Inheritance || Validate disabling the system sign-in code template is refused in Arabic (S6)',
    { tag: ['@regression', '@web', '@rtl', '@error-paths'] },
    async () => {
      test.fixme(true, NO_DISABLE_CONTROL);
    },
  );

  test(
    'SMS Template Inheritance || Validate making a required placeholder optional is refused in Arabic (S7)',
    // @shared-state: would replace a real system template for tenant-a.
    { tag: ['@regression', '@web', '@rtl', '@shared-state', '@error-paths'] },
    async () => {
      test.fixme(true, 'On hold: replace-system may not be undoable (asked dev 2026-12-13).');
    },
  );

  test(
    'SMS Template Inheritance || Validate changing the sharing setting is refused in Arabic (BR-08)',
    { tag: ['@regression', '@web', '@rtl', '@error-paths'] },
    async () => {
      test.fixme(true, 'Blocked: no screen lets a tenant try to change what is shared (TODO(Q11)); the API side is 25138.');
    },
  );
});

test.describe('SMS Template Catalogue', () => {
  test.beforeEach(() => {
    test.slow();
  });

  test(
    'SMS Template Catalogue || Validate the catalogue messages in Arabic (RTL)',
    { tag: ['@regression', '@web', '@rtl'] },
    async ({ page, arrange }) => {
      const published = await arrange.publishedTemplate();
      const list = new SmsTemplatesListPage(page);
      await list.goto();
      // Search by key while the page is English (the search controls are found by English names).
      // Not by name: the grid searches again when the language changes, and in Arabic a name search
      // looks at the Arabic name, so an English name finds nothing (seen on dev 2026-12-14).
      await list.searchByKey(published.key!);
      const row = page.getByRole('row').filter({ hasText: published.key! });
      await expect(row).toBeVisible({ timeout: 20000 });

      await inArabic(page, async () => {
        await expect(page.locator('main')).toHaveCSS('direction', 'rtl');
        await expect(row).toBeVisible();
        // Numbers and keys stay left-to-right inside the RTL page.
        const key = row.getByText(published.key!, { exact: true });
        await expect(key).toBeVisible();
        await expect(key).toHaveCSS('direction', 'ltr');
      });
    },
  );
});
