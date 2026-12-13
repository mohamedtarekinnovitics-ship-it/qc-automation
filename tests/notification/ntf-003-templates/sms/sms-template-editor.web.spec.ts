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

  test(
    'SMS Template Editor || Validate the template name has at most 100 characters',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, arrange, smsTemplates }) => {
      const draft = await arrange.draftTemplate();
      const id = draft.id!;
      const editor = new SmsTemplateEditorPage(page);
      const toast = new Toast(page);
      await editor.open(id, englishName(draft), draft.draftVersion!);
      // Our call: the boundary names are not qc-prefixed; the template's key is, which keeps it traceable.
      const name100 = 'x'.repeat(100);

      await editor.languageTabs.select('English');
      await editor.nameInput.fill(name100);
      await editor.saveAsDraft();
      await expect(toast.root).toBeVisible();
      await expect
        .poll(async () => (await smsTemplates.get(id)).data?.names?.find((n) => n.language === Language.English)?.name)
        .toBe(name100);

      // Mohamed's call (2026-12-13): dev's name field has maxlength=100, so the 101st character is
      // blocked and no refusal message shows. This test asserts the block; the message the case
      // expects is kept as the fixme check below.
      test.info().annotations.push({
        type: 'case-mismatch',
        description: 'Dev blocks the 101st character (maxlength=100) instead of refusing the save with a message.',
      });
      await editor.nameInput.fill('x'.repeat(101));
      await expect(editor.nameInput).toHaveValue(name100);
      await editor.saveAsDraft();

      const after = await smsTemplates.get(id);
      expect(after).toBeSuccess();
      expect(after.data?.names?.find((n) => n.language === Language.English)?.name).toBe(name100);
    },
  );

  test(
    '[local] 18558: saving a 101-character template name shows the name-length refusal',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, arrange }) => {
      test.fixme(
        true,
        'Case mismatch (dev 2026-12-13): the name field has maxlength=100, so a 101-character name cannot be ' +
          'entered and the refusal message never shows.',
      );
      const draft = await arrange.draftTemplate();
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft), draft.draftVersion!);
      await editor.languageTabs.select('English');
      await editor.nameInput.fill('x'.repeat(101));
      await editor.saveAsDraft();
      await expect(editor.formError.or(editor.messageAlert).filter({ hasText: '100' }).first()).toBeVisible();
    },
  );

  test(
    'SMS Template Editor || Validate the SMS text is required in each language before publishing',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, arrange, smsTemplates }) => {
      // Supports English and Arabic, but has no Arabic text.
      const draft = await arrange.draftTemplate(arrange.builder().withoutText(Language.Arabic));
      const id = draft.id!;
      const currentBefore = draft.currentVersion ?? null;
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(id, englishName(draft), draft.draftVersion!);

      await editor.languageTabs.select('English');
      await editor.messageInput.fill('qc automation English only text');
      await editor.saveAsDraft();
      await expect(new Toast(page).root).toBeVisible();

      test.info().annotations.push({
        type: 'ux-finding',
        description:
          'Dev 2026-12-13: with the English tab open, Publish shows nothing and sends no request. The refusal ' +
          'appears only as a field error on the Arabic tab.',
      });
      await editor.publish();
      await editor.languageTabs.select('Arabic');
      await expect(editor.messageAlert.filter({ hasText: 'Arabic' })).toBeVisible();

      const after = await smsTemplates.get(id);
      expect(after).toBeSuccess();
      expect(after.data?.currentVersion ?? null).toBe(currentBefore);
    },
  );

  test(
    'SMS Template Editor || Validate a text longer than one part warns on save and the draft is still saved',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange, smsTemplates }) => {
      const draft = await arrange.draftTemplate();
      const id = draft.id!;
      const name = englishName(draft);
      const editor = new SmsTemplateEditorPage(page);
      const longText = 'A'.repeat(161);
      await editor.open(id, name, draft.draftVersion!);

      await editor.languageTabs.select('English');
      await editor.messageInput.fill(longText);
      await editor.saveAsDraft();
      await expect(editor.partsWarning).toBeVisible();
      await expect(editor.partsWarning).toContainText('2');
      await expect.poll(async () => draftText((await smsTemplates.get(id)).data, Language.English)).toBe(longText);

      const after = await smsTemplates.get(id);
      await editor.open(id, name, after.data!.draftVersion!);
      await editor.languageTabs.select('English');
      await expect(editor.messageInput).toHaveValue(longText);
    },
  );

  test(
    "SMS Template Editor || Validate the platform can edit a system template's text",
    // @shared-state: saves a draft on a shared system template, so regular runs leave it out.
    { tag: ['@regression', '@web', '@shared-state'] },
    async ({ page, smsTemplates }) => {
      let system: { id?: string; name?: string | null } | undefined;
      for (let pageNumber = 1; pageNumber <= 5 && !system; pageNumber++) {
        const list = await smsTemplates.list({ pageNumber, pageSize: 50 });
        expect(list).toBeSuccess();
        system = (list.data?.items ?? []).find((item) => item.isSystem === true);
        if (!list.data?.hasNextPage) break;
      }
      test.skip(!system, 'no system SMS template on the platform');

      const before = await smsTemplates.get(system!.id!);
      expect(before).toBeSuccess();
      const version = before.data!.draftVersion ?? before.data!.currentVersion!;
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(system!.id!, system!.name ?? '', version);

      const newText = 'qc automation system template text';
      await editor.languageTabs.select('English');
      await editor.messageInput.fill(newText);
      await editor.saveAsDraft();
      await expect(new Toast(page).root).toBeVisible();
      await expect.poll(async () => draftText((await smsTemplates.get(system!.id!)).data, Language.English)).toBe(newText);
    },
  );
});
