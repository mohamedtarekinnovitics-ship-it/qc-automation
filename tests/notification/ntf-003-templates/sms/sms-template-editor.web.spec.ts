// tests/notification/ntf-003-templates/sms/sms-template-editor.web.spec.ts: Phase 1 Task 14 — the
// "SMS Template Editor ||" web editing journeys (ADO 14827, 18561, 14828, 14819, 14818). Every
// test runs as the platform admin (web-test.ts default), arranges through `arrange`, acts through
// the page, and cross-checks the saved state through `smsTemplates` (design §6.10). Visible copy
// is never asserted: the cases say their wording is still to be confirmed against Figma.
import { test, expect } from '../../../web-e2e/web-test';
import { SmsTemplateEditorPage } from '../../../web-e2e/pages/notification/sms/sms-template-editor-page';
import { Toast } from '../../../web-e2e/pages/components/toast';
import { Language } from '../../support/pinned-dev-enums';
import { draftFrom } from '../../support/sms-templates-api';
import { draftText, englishName, findSystem, publishedCount } from '../../support/sms-template-readers';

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
      // first() is not about position: dev may show the refusal in the form banner, the field
      // alert or both (same text); any one visible proves the refusal (te-st-10#10-06).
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
      const system = await findSystem(smsTemplates);
      test.skip(!system, 'no system SMS template on the platform');

      const id = system!.id!;
      const before = await smsTemplates.get(id);
      expect(before).toBeSuccess();
      const original = draftFrom(before.data!);
      const version = before.data!.draftVersion ?? before.data!.currentVersion!;
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(id, system!.name ?? '', version);

      // A system template must keep its required placeholders (dev refuses the save otherwise).
      const required = (before.data?.mandatoryTokens ?? []).map((t) => `{${t.name}}`).join(' ');
      const newText = `qc automation system template text ${required}`.trim();
      await editor.languageTabs.select('English');
      await editor.messageInput.fill(newText);
      try {
        await editor.saveAsDraft();
        await expect(new Toast(page).success).toBeVisible();
        await expect.poll(async () => draftText((await smsTemplates.get(id)).data, Language.English)).toBe(newText);
      } finally {
        // Put the texts back (the draft itself stays: there is no discard-draft route).
        const now = await smsTemplates.get(id);
        if (now.data) await smsTemplates.saveDraft(id, { ...draftFrom(now.data), texts: original.texts }, now.data.version!);
      }
    },
  );

  // Rest-of-Phase-1 Task 6 (dev 2026-12-13): an empty name shows an Ant form error on save; an
  // undeclared token shows a role="alert" under the message box naming the token; typed or pasted
  // HTML stays plain text (the preview renders it as text, and a clipboard paste keeps text/plain).
  test(
    'SMS Template Editor || Validate the template name is required',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, arrange, smsTemplates }) => {
      const draft = await arrange.draftTemplate();
      const name = englishName(draft);
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, name);
      await editor.nameInput.fill('');
      await editor.saveAsDraft();
      await expect(editor.formError).toBeVisible();

      const after = await smsTemplates.get(draft.id!);
      expect(englishName(after.data!)).toBe(name);
    },
  );

  test(
    'SMS Template Editor || Validate an undeclared placeholder blocks saving',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, arrange, smsTemplates }) => {
      const draft = await arrange.draftTemplate();
      const before = draftText(draft, Language.English);
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft));
      await editor.messageInput.fill('Hi {coupon_code}');
      await editor.saveAsDraft();
      await expect(new Toast(page).error.or(editor.messageAlert).filter({ hasText: 'coupon_code' })).toBeVisible();

      const after = await smsTemplates.get(draft.id!);
      expect(draftText(after.data, Language.English)).toBe(before);
    },
  );

  test(
    'SMS Template Editor || Validate the form is plain text only, with no subject, header, footer or formatting',
    { tag: ['@regression', '@web'] },
    async ({ page, context, arrange }) => {
      const draft = await arrange.draftTemplate();
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft));
      await expect(editor.messageInput).toBeVisible();
      const main = page.getByRole('main');
      await expect(main.getByRole('textbox')).toHaveCount(2);
      await expect(main.getByRole('button', { name: /bold|italic|underline|format/i })).toHaveCount(0);

      // Typed markup stays text: the preview shows it literally and builds no elements from it.
      await editor.messageInput.fill('Hi <b>qcbold</b> <img src="qc-x"> {customer_name}');
      await expect(editor.preview.getByText('<b>qcbold</b>', { exact: false })).toBeVisible();
      await expect(page.locator('b', { hasText: 'qcbold' })).toHaveCount(0);
      await expect(page.locator('img[src="qc-x"]')).toHaveCount(0);

      // A rich paste keeps only the plain text.
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await editor.messageInput.fill('');
      await page.evaluate(async () => {
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': new Blob(['<b>Hi</b>'], { type: 'text/html' }),
            'text/plain': new Blob(['Hi'], { type: 'text/plain' }),
          }),
        ]);
      });
      await editor.messageInput.focus();
      await page.keyboard.press('Control+V');
      await expect(editor.messageInput).toHaveValue('Hi');
    },
  );
});
