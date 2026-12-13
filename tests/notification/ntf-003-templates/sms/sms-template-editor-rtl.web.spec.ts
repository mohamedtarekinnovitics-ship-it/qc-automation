// tests/notification/ntf-003-templates/sms/sms-template-editor-rtl.web.spec.ts: Task 9 — the
// editor's Arabic (RTL) cases (ADO 14835, 22389, 22388, 22387, 14825, 22390). The app's language is
// local to the browser (Task 9 Step 1 probe, dev 2026-12-13): a cookie pair (erp_locale/erp_dir),
// not a server-side account preference — a fresh context built from the platform admin's own
// pre-switch sign-in snapshot stayed English after another context for the same account switched to
// Arabic. So each test switches to Arabic itself (through the header's language control) and always
// switches back to English in a `finally`, same shape as the network-failure spec's
// `restoreNetwork`. Every case asserts the editor's (or its preview's) computed `direction` is
// 'rtl', and only the variable part of a message — never full message copy (visible copy is still
// to be confirmed against Figma, same house rule as the other editor specs). 22390 runs on OUR OWN
// shared template (shared-template.ts's arrangeSharedTemplate, same approach as Phase 2's inherited
// RTL cases), not a shared system template, so it carries no @shared-state tag: on dev the inherited
// editor is read-only (fields disabled, no Save/Publish) rather than refusing an edit, so the test
// checks that read-only state instead of a refusal message (case-mismatch annotation in the test).
import type { Page } from '@playwright/test';
import { test, expect } from '../../../web-e2e/web-test';
import { SmsTemplateEditorPage } from '../../../web-e2e/pages/notification/sms/sms-template-editor-page';
import { AppLanguageSwitch } from '../../../web-e2e/pages/components/app-language-switch';
import { Toast } from '../../../web-e2e/pages/components/toast';
import { Language, PlaceholderType } from '../../support/pinned-dev-enums';
import { draftText, englishName } from '../../support/sms-template-readers';
import { arrangeSharedTemplate } from '../../support/shared-template';

async function switchToArabic(page: Page): Promise<void> {
  await new AppLanguageSwitch(page).select('Arabic');
}

async function restoreEnglish(page: Page): Promise<void> {
  await new AppLanguageSwitch(page).select('English');
}

// Each case switches the app language, acts and switches back: twice the usual round trips to dev,
// so the default per-test timeout is doubled (observed dev 2026-12-13: sign-in alone can take tens
// of seconds when dev is under load).
test.describe('SMS Template Editor', () => {
  test.beforeEach(() => {
    test.slow();
  });

  test(
    'SMS Template Editor || Validate the missing default-language name message in Arabic (RTL)',
    { tag: ['@regression', '@web', '@rtl'] },
    async ({ page, arrange }) => {
      const draft = await arrange.draftTemplate();
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft));
      await switchToArabic(page);
      try {
        await expect(editor.root).toHaveCSS('direction', 'rtl');
        await editor.nameInput.fill('');
        await editor.saveAsDraft();
        await expect(editor.formError).toBeVisible();
      } finally {
        await restoreEnglish(page);
      }
    },
  );

  test(
    'SMS Template Editor || Validate the over-one-part warning in Arabic (RTL)',
    { tag: ['@regression', '@web', '@rtl'] },
    async ({ page, arrange, smsTemplates }) => {
      const draft = await arrange.draftTemplate();
      const id = draft.id!;
      const editor = new SmsTemplateEditorPage(page);
      // One Arabic SMS part holds 70 characters (Unicode), not 160 (dev's warning says so):
      // 71 characters is just over one part, so 2 parts.
      const longArabicText = 'م'.repeat(71);
      await editor.open(id, englishName(draft), draft.draftVersion!);
      await switchToArabic(page);
      try {
        await editor.languageTabs.select('Arabic');
        await editor.messageInput.fill(longArabicText);
        await editor.saveAsDraft();
        await expect(editor.partsWarning).toBeVisible();
        await expect(editor.partsWarning).toContainText('2');
        await expect(editor.partsWarning).toHaveCSS('direction', 'rtl');
        await expect.poll(async () => draftText((await smsTemplates.get(id)).data, Language.Arabic)).toBe(longArabicText);
      } finally {
        await restoreEnglish(page);
      }
    },
  );

  test(
    'SMS Template Editor || Validate the text-required-before-publishing message in Arabic (RTL)',
    { tag: ['@regression', '@web', '@rtl', '@error-paths'] },
    async ({ page, arrange, smsTemplates }) => {
      // Supports English and Arabic, but has no Arabic text (mirrors the English-language case).
      const draft = await arrange.draftTemplate(arrange.builder().withoutText(Language.Arabic));
      const id = draft.id!;
      const currentBefore = draft.currentVersion ?? null;
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(id, englishName(draft), draft.draftVersion!);
      await switchToArabic(page);
      try {
        await expect(editor.root).toHaveCSS('direction', 'rtl');
        await editor.languageTabs.select('English');
        await editor.messageInput.fill('qc automation RTL English only text');
        await editor.saveAsDraft();
        await expect(new Toast(page).root).toBeVisible();

        await editor.publish();
        await editor.languageTabs.select('Arabic');
        await expect(editor.messageAlert).toBeVisible();

        const after = await smsTemplates.get(id);
        expect(after).toBeSuccess();
        expect(after.data?.currentVersion ?? null).toBe(currentBefore);
      } finally {
        await restoreEnglish(page);
      }
    },
  );

  test(
    'SMS Template Editor || Validate the undeclared-placeholder message in Arabic (RTL)',
    { tag: ['@regression', '@web', '@rtl', '@error-paths'] },
    async ({ page, arrange, smsTemplates }) => {
      const draft = await arrange.draftTemplate();
      const id = draft.id!;
      const before = draftText(draft, Language.Arabic);
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(id, englishName(draft));
      await switchToArabic(page);
      try {
        await expect(editor.root).toHaveCSS('direction', 'rtl');
        await editor.languageTabs.select('Arabic');
        await editor.messageInput.fill('مرحبا {coupon_code}');
        await editor.saveAsDraft();
        await expect(new Toast(page).error.or(editor.messageAlert).filter({ hasText: 'coupon_code' })).toBeVisible();

        const after = await smsTemplates.get(id);
        expect(draftText(after.data, Language.Arabic)).toBe(before);
      } finally {
        await restoreEnglish(page);
      }
    },
  );

  test(
    'SMS Template Editor || Validate the preview in Arabic (RTL)',
    { tag: ['@regression', '@web', '@rtl'] },
    async ({ page, arrange }) => {
      // case-mismatch: the case's precondition names a placeholder "order_id"; the placeholder
      // catalogue (pinned-dev-enums.ts) has no such name — its closest Reference-type placeholder is
      // "reference_number" (BR-02, confirmed by sms-template-editor-placeholders.web.spec.ts).
      test.info().annotations.push({
        type: 'case-mismatch',
        description: 'The case names the placeholder "order_id"; the catalogue\'s Reference-type placeholder is "reference_number".',
      });
      const draft = await arrange.draftTemplate(
        arrange.builder()
          .withTokens([{ name: 'reference_number', type: PlaceholderType.Reference, isRequired: true }])
          .withText(Language.English, 'Hi {reference_number}')
          .withText(Language.Arabic, 'مرحبا {reference_number}'),
      );
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft), draft.draftVersion!);
      await switchToArabic(page);
      try {
        await editor.languageTabs.select('Arabic');
        await editor.messageInput.fill('مرحبا ');
        await (await editor.openPlaceholders()).pick('reference_number');
        await editor.messageInput.press('End');
        await page.keyboard.insertText(' 123');

        await expect(editor.preview).toContainText('reference_number');
        await expect(editor.preview).toContainText('123');
        await expect(editor.preview).toHaveCSS('direction', 'rtl');
        // TODO(Q4): how to assert the number itself stays LTR inside an RTL paragraph — a visual
        // (bidi-rendering) property with no distinct DOM/CSS hook observed so far. Not asserted.
      } finally {
        await restoreEnglish(page);
      }
    },
  );
});

// The tenant content author persona (default everywhere else in this repo except web-test.ts's own
// platform-admin override, design §6.10): the one account that inherits a platform-level template.
test.describe('SMS Template Editor', () => {
  test.use({ persona: { tenant: 'primary', role: 'admin' } });
  test.beforeEach(() => {
    test.slow();
  });

  test(
    'SMS Template Editor || Validate the inherited-template refusal message in Arabic (RTL)',
    { tag: ['@regression', '@web', '@rtl', '@error-paths'] },
    async ({ page, apiAs, arrange, cleanup, smsTemplates }) => {
      // case-mismatch: the case expects a refusal message after an edit attempt. On dev the
      // inherited editor is read-only instead (name and message fields disabled, no Save as draft
      // or Publish at all), so there is nothing to refuse; this checks that read-only state, in RTL.
      test.info().annotations.push({
        type: 'case-mismatch',
        description:
          'The case expects an edit-refusal message. On dev the inherited editor is read-only instead ' +
          '(fields disabled, no Save or Publish), so there is nothing to refuse; the test checks that, in RTL.',
      });
      // Our own shared template (shared-template.ts), not a shared system template: safe to run in
      // regular runs (no @shared-state tag needed).
      const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup });
      const before = await smsTemplates.get(shared.id);
      expect(before).toBeSuccess();
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(shared.id, englishName(shared.detail), before.data?.currentVersion ?? 1);

      await switchToArabic(page);
      try {
        await expect(editor.root).toHaveCSS('direction', 'rtl');
        await expect(editor.messageInput).toBeDisabled();
        await expect(editor.nameInput).toBeDisabled();
        await expect(editor.saveAsDraftButton).toHaveCount(0);
        await expect(editor.publishButton).toHaveCount(0);
      } finally {
        await restoreEnglish(page);
      }

      const after = await smsTemplates.get(shared.id);
      expect(after.data?.version).toBe(before.data?.version);
      expect(after.data?.isInherited).toBe(true);
    },
  );
});
