// tests/notification/ntf-003-templates/sms/sms-template-editor-publish.web.spec.ts: rest-of-Phase-1
// Task 5 — the editor's publish and retire controls (ADO 18553, 18555, 18554, 14830, 14832). Runs
// as the platform admin (web-test.ts default), arranges through `arrange`, and cross-checks the
// saved state through `smsTemplates`. Observed on dev 2026-12-13: Publish has no confirmation and
// returns to the list; publishing version N+1 retires version N, which then drops out of the
// detail's `versions` (the history route breaks its contract, Bug 5, so it is not read here);
// Retire lives in the editor's "More actions" menu, with a Cancel/Retire dialog.
import { test, expect } from '../../../web-e2e/web-test';
import { SmsTemplateEditorPage } from '../../../web-e2e/pages/notification/sms/sms-template-editor-page';
import { SmsTemplatesListPage } from '../../../web-e2e/pages/notification/sms/sms-templates-list-page';
import { Toast } from '../../../web-e2e/pages/components/toast';
import { SmsTemplateVersionStatus } from '../../support/pinned-dev-enums';
import { englishName } from '../../support/sms-template-readers';

test.describe('SMS Template Editor', () => {
  test(
    'SMS Template Editor || Validate Publish makes the next version of the template',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange, smsTemplates }) => {
      const published = await arrange.publishedTemplate();
      const n = published.currentVersion!;
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(published.id!, englishName(published), n);

      await editor.messageInput.fill('qc automation publish {customer_name}');
      await editor.saveAsDraft();
      await expect(new Toast(page).success).toBeVisible();
      await editor.publish();
      await expect(new Toast(page).success.filter({ hasText: /publish/i })).toBeVisible();

      const after = await smsTemplates.get(published.id!);
      expect(after).toBeSuccess();
      expect(after.data?.currentVersion).toBe(n + 1);
      expect(after.data?.draftVersion ?? null).toBeNull();
      // Version N is no longer live: the detail lists only version N+1, published.
      expect((after.data?.versions ?? []).map((v) => [v.number, v.status])).toEqual([
        [n + 1, SmsTemplateVersionStatus.Published],
      ]);
    },
  );

  test(
    'SMS Template Editor || Validate publishing twice in a row from the same screen creates exactly one version',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange, smsTemplates }) => {
      const published = await arrange.publishedTemplate();
      const n = published.currentVersion!;
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(published.id!, englishName(published), n);
      await editor.messageInput.fill('qc automation double publish {customer_name}');

      const publishCalls: string[] = [];
      page.on('request', (request) => {
        if (request.url().endsWith('/publish')) publishCalls.push(request.method());
      });
      await editor.publishButton.dblclick();
      await expect(new Toast(page).success).toBeVisible();

      const after = await smsTemplates.get(published.id!);
      expect(after).toBeSuccess();
      expect(after.data?.currentVersion).toBe(n + 1);
      expect((after.data?.versions ?? []).map((v) => v.number)).toEqual([n + 1]);
      // On dev the second click sends nothing; if it ever does, its refusal must be shown.
      if (publishCalls.length > 1) await expect(new Toast(page).error).toBeVisible();
    },
  );

  test(
    'SMS Template Editor || Validate publishing with no draft is refused',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, arrange, smsTemplates }) => {
      const published = await arrange.publishedTemplate();
      const n = published.currentVersion!;
      const name = englishName(published);
      const second = await page.context().newPage();
      const first = new SmsTemplateEditorPage(page);
      const stale = new SmsTemplateEditorPage(second);
      await first.open(published.id!, name, n);
      await stale.open(published.id!, name, n);

      await first.messageInput.fill('qc automation tab one {customer_name}');
      await stale.messageInput.fill('qc automation tab two {customer_name}');
      await first.publish();
      await expect(new Toast(page).success).toBeVisible();

      await stale.publish();
      await expect(new Toast(second).error).toBeVisible();
      test.info().annotations.push({
        type: 'observed',
        description: 'Dev refuses the second tab as a concurrent change (stale version), not as "no draft".',
      });

      const after = await smsTemplates.get(published.id!);
      expect(after).toBeSuccess();
      expect(after.data?.currentVersion).toBe(n + 1);
      await second.close();
    },
  );

  test(
    'SMS Template Editor || Validate Save and Publish stay inactive on a published template until something changes',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange, smsTemplates }) => {
      test.info().annotations.push({
        type: 'case-mismatch',
        description: 'Dev hides Save as draft and Publish on an unchanged published version (not rendered) instead of disabling them.',
      });
      const published = await arrange.publishedTemplate();
      const n = published.currentVersion!;
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(published.id!, englishName(published), n);
      await expect(editor.messageInput).toBeVisible();
      await expect(editor.saveAsDraftButton).toHaveCount(0);
      await expect(editor.publishButton).toHaveCount(0);

      await editor.messageInput.fill('qc automation change enables {customer_name}');
      await expect(editor.saveAsDraftButton).toBeEnabled();
      await expect(editor.publishButton).toBeEnabled();

      await editor.saveAsDraft();
      await expect(new Toast(page).success).toBeVisible();
      await editor.publish();
      await expect(new Toast(page).success.filter({ hasText: /publish/i })).toBeVisible();

      const after = await smsTemplates.get(published.id!);
      expect(after.data?.currentVersion).toBe(n + 1);
    },
  );

  test(
    'SMS Template Editor || Validate retiring from the Status toggle in the Templates list',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange, smsTemplates }) => {
      test.info().annotations.push({
        type: 'case-mismatch',
        description: 'The list has no Status toggle on dev 2026-12-13; Retire is in the editor\'s "More actions" menu.',
      });
      const published = await arrange.publishedTemplate();
      const name = englishName(published);
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(published.id!, name, published.currentVersion!);
      await expect(editor.messageInput).toBeVisible();

      const dialog = await editor.retire();
      await expect(dialog.root).toBeVisible();
      await dialog.confirmRetire();
      await expect(new Toast(page).success).toBeVisible();

      const after = await smsTemplates.get(published.id!);
      expect(after).toBeSuccess();
      expect(after.data?.currentVersion ?? null).toBeNull();
      expect(after.data?.versions ?? []).toEqual([]);

      const list = await new SmsTemplatesListPage(page).goto();
      const row = await list.search(name);
      await expect(list.statusCell(row)).toContainText('Retired');
    },
  );
});
