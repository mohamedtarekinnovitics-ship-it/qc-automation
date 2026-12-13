// tests/notification/ntf-003-templates/sms/sms-template-editor-placeholders.web.spec.ts:
// rest-of-Phase-1 Task 7 — the editor's placeholder picker (ADO 14820, 22146, 22145, 14817).
// Observed on dev 2026-12-13: the "Parameters" button opens the picker; a pick inserts `{name}` at
// the cursor and closes it; a token used twice is declared once on save.
import { test, expect } from '../../../web-e2e/web-test';
import { SmsTemplateEditorPage } from '../../../web-e2e/pages/notification/sms/sms-template-editor-page';
import { Toast } from '../../../web-e2e/pages/components/toast';
import { Language, PlaceholderType } from '../../support/pinned-dev-enums';
import { draftText, englishName, findSystem } from '../../support/sms-template-readers';

test.describe('SMS Template Editor', () => {
  test(
    'SMS Template Editor || Validate inserting a placeholder from the picker',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange }) => {
      const draft = await arrange.draftTemplate();
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft));
      await editor.messageInput.fill('Hi ');
      const picker = await editor.openPlaceholders();
      await picker.pick('customer_name');

      await expect(picker.root).toBeHidden();
      await expect(editor.messageInput).toHaveValue('Hi {customer_name}');
      // The case's "[customer_name]" preview form is wording still to be confirmed: the name only.
      await expect(editor.preview).toContainText('customer_name');
    },
  );

  test(
    'SMS Template Editor || Validate picking the same placeholder twice declares it once',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange, smsTemplates }) => {
      test.info().annotations.push({ type: 'case-mismatch', description: 'The case says "Preferences"; the button is "Parameters".' });
      const draft = await arrange.draftTemplate(
        arrange.builder().withTokens([]).withText(Language.English, 'Hi').withText(Language.Arabic, 'مرحبا'),
      );
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft));
      await editor.messageInput.fill('Hi ');
      await (await editor.openPlaceholders()).pick('customer_name');
      await editor.messageInput.press('End');
      await page.keyboard.insertText(' and ');
      await (await editor.openPlaceholders()).pick('customer_name');
      await expect(editor.messageInput).toHaveValue('Hi {customer_name} and {customer_name}');

      await editor.saveAsDraft();
      await expect(new Toast(page).success).toBeVisible();
      const after = await smsTemplates.get(draft.id!);
      const version = (after.data?.versions ?? []).find((v) => v.number === after.data?.draftVersion);
      expect((version?.tokens ?? []).map((t) => t.name)).toEqual(['customer_name']);
    },
  );

  test(
    'SMS Template Editor || Validate the placeholder list offers Name, Date, Time, Phone, Reference, Amount and Link only (BR-02)',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange, smsTemplates }) => {
      const catalogue = await smsTemplates.catalogue();
      expect(catalogue).toBeSuccess();
      const typeOf = new Map(
        (catalogue.data ?? []).flatMap((g) => g.placeholders ?? []).map((p) => [p.name ?? '', p.type]),
      );
      const seven = [
        PlaceholderType.Name,
        PlaceholderType.Reference,
        PlaceholderType.Amount,
        PlaceholderType.Phone,
        PlaceholderType.Date,
        PlaceholderType.Time,
        PlaceholderType.Link,
      ].sort();

      const draft = await arrange.draftTemplate();
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft));
      const picker = await editor.openPlaceholders();
      const names = await picker.allOptionNames();
      await picker.cancel();
      expect(names.filter((n) => /code|email/i.test(n))).toEqual([]);
      expect(names.every((n) => typeOf.has(n))).toBe(true);
      expect([...new Set(names.map((n) => typeOf.get(n)))].sort()).toEqual(seven);

      const system = await findSystem(smsTemplates);
      if (!system) {
        test.info().annotations.push({ type: 'step-not-run', description: 'No system SMS template on the platform.' });
        return;
      }
      // Read-only: opens the system template's editor and lists the options, saves nothing. On dev
      // (2026-12-13) a system template adds an "Other" tab with its own required tokens (e.g.
      // otp_code, type 1); those are the template's, not catalogue options, so they are allowed.
      const detail = await smsTemplates.get(system.id!);
      const own = new Set((detail.data?.mandatoryTokens ?? []).map((t) => t.name ?? ''));
      const systemEditor = new SmsTemplateEditorPage(page);
      await systemEditor.open(system.id!, system.name ?? '', detail.data?.draftVersion ?? detail.data?.currentVersion ?? 1);
      const systemPicker = await systemEditor.openPlaceholders();
      const systemNames = await systemPicker.allOptionNames();
      await systemPicker.cancel();
      const catalogueNames = systemNames.filter((n) => !own.has(n));
      expect(catalogueNames.every((n) => typeOf.has(n))).toBe(true);
      expect([...new Set(catalogueNames.map((n) => typeOf.get(n)))].sort()).toEqual(seven);
    },
  );

  test(
    'SMS Template Editor || Validate writing the message and saving the draft, with the preview showing the placeholders',
    { tag: ['@regression', '@web', '@smoke'] },
    async ({ page, arrange, smsTemplates, runMeta }) => {
      const draft = await arrange.draftTemplate();
      const newName = `qc-${runMeta.runId}-picker`;
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft));
      await editor.nameInput.fill(newName);
      await editor.messageInput.fill('Your order is ready, ');
      await (await editor.openPlaceholders()).pick('customer_name');
      await expect(editor.preview).toContainText('Your order is ready');
      await expect(editor.preview).toContainText('customer_name');

      await editor.saveAsDraft();
      await expect(new Toast(page).success).toBeVisible();

      await editor.open(draft.id!, newName);
      await expect(editor.nameInput).toHaveValue(newName);
      await expect(editor.messageInput).toHaveValue('Your order is ready, {customer_name}');
      const after = await smsTemplates.get(draft.id!);
      expect(after.data?.currentVersion ?? null).toBe(draft.currentVersion ?? null);
      expect(draftText(after.data, Language.English)).toBe('Your order is ready, {customer_name}');
      const version = (after.data?.versions ?? []).find((v) => v.number === after.data?.draftVersion);
      expect((version?.tokens ?? []).map((t) => t.name)).toContain('customer_name');
    },
  );
});
