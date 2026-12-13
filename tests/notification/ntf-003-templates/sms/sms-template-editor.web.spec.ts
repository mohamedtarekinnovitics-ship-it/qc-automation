// tests/notification/ntf-003-templates/sms/sms-template-editor.web.spec.ts: Phase 1 Task 14 — the
// "SMS Template Editor ||" web editing journeys (ADO 14827, 18561, 14828, 14819, 14818). Every
// test runs as the platform admin (web-test.ts default), arranges through `arrange`, acts through
// the page, and cross-checks the saved state through `smsTemplates` (design §6.10). Visible copy
// is never asserted: the cases say their wording is still to be confirmed against Figma.
import { test, expect } from '../../../web-e2e/web-test';
import { SmsTemplateEditorPage } from '../../../web-e2e/pages/notification/sms/sms-template-editor-page';
import { Toast } from '../../../web-e2e/pages/components/toast';
import type { SmsTemplateDetail } from '../../support/sms-templates-api';
import { Language, SmsTemplateVersionStatus } from '../../support/pinned-dev-enums';

function englishName(detail: SmsTemplateDetail): string {
  const name = detail.names?.find((entry) => entry.language === Language.English)?.name;
  if (!name) throw new Error(`template ${detail.id ?? '(unknown id)'} has no English name`);
  return name;
}

function draftText(detail: SmsTemplateDetail | null | undefined, language: number): string | null {
  const draft = (detail?.versions ?? []).find((v) => v.number === detail?.draftVersion);
  return draft?.texts?.find((t) => t.language === language)?.text ?? null;
}

function publishedCount(detail: SmsTemplateDetail | null | undefined): number {
  return (detail?.versions ?? []).filter((v) => v.status === SmsTemplateVersionStatus.Published).length;
}

test.describe('SMS Template Editor', () => {
  test(
    'SMS Template Editor || Validate Save as draft does not publish',
    { tag: ['@regression', '@web', '@smoke'] },
    async ({ page, arrange, smsTemplates }) => {
      const published = await arrange.publishedTemplate();
      const v = published.currentVersion!;
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(published.id!, englishName(published), v);

      await editor.messageInput.fill('qc automation web draft text');
      await editor.saveAsDraft();
      await expect(new Toast(page).root).toBeVisible();

      const after = await smsTemplates.get(published.id!);
      expect(after).toBeSuccess();
      expect(after.data?.currentVersion).toBe(v);
      expect(after.data?.draftVersion ?? null).not.toBeNull();
    },
  );

  test(
    'SMS Template Editor || Validate saving again updates the same single draft',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange, smsTemplates }) => {
      const published = await arrange.publishedTemplate();
      const id = published.id!;
      const publishedBefore = publishedCount(published);
      const editor = new SmsTemplateEditorPage(page);
      const toast = new Toast(page);
      await editor.open(id, englishName(published), published.currentVersion!);

      await editor.messageInput.fill('qc automation web text A');
      await editor.saveAsDraft();
      await expect(toast.root).toBeVisible();
      const afterFirst = await smsTemplates.get(id);
      expect(afterFirst).toBeSuccess();
      const draftNumber = afterFirst.data?.draftVersion ?? null;
      expect(draftNumber).not.toBeNull();

      await editor.messageInput.fill('qc automation web text B');
      await editor.saveAsDraft();
      await expect
        .poll(async () => draftText((await smsTemplates.get(id)).data, Language.English))
        .toBe('qc automation web text B');

      const afterSecond = await smsTemplates.get(id);
      expect(afterSecond).toBeSuccess();
      expect(afterSecond.data?.draftVersion).toBe(draftNumber);
      expect(publishedCount(afterSecond.data)).toBe(publishedBefore);
    },
  );

  test(
    'SMS Template Editor || Validate Cancel discards changes',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange, smsTemplates }) => {
      const draft = await arrange.draftTemplate();
      const id = draft.id!;
      const name = englishName(draft);
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(id, name, draft.draftVersion!);

      await editor.messageInput.fill('Version A');
      await editor.saveAsDraft();
      await expect(new Toast(page).root).toBeVisible();

      await editor.messageInput.fill('Version B');
      const dialog = await editor.cancel();
      await dialog.discard();

      const after = await smsTemplates.get(id);
      expect(after).toBeSuccess();
      expect(draftText(after.data, Language.English)).toBe('Version A');

      await editor.open(id, name, after.data!.draftVersion!);
      await expect(editor.messageInput).toHaveValue('Version A');
    },
  );

  test(
    'SMS Template Editor || Validate switching languages keeps unsaved work',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange }) => {
      const draft = await arrange.draftTemplate();
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft), draft.draftVersion!);

      await editor.languageTabs.select('English');
      await editor.messageInput.fill('qc automation unsaved English text');
      await editor.languageTabs.select('Arabic');
      await editor.languageTabs.select('English');

      await expect(editor.messageInput).toHaveValue('qc automation unsaved English text');
    },
  );

  test(
    'SMS Template Editor || Validate the language selector swaps the editor and the preview',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange }) => {
      const draft = await arrange.draftTemplate();
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft), draft.draftVersion!);
      const englishText = 'qc automation English message';
      const arabicText = 'رسالة اختبار عربية';

      await editor.languageTabs.select('English');
      await editor.messageInput.fill(englishText);
      await editor.languageTabs.select('Arabic');
      await editor.messageInput.fill(arabicText);

      await expect(editor.messageInput).toHaveValue(arabicText);
      await expect(editor.preview).toContainText(arabicText);
      await expect(editor.preview).not.toContainText(englishText);
    },
  );
});
