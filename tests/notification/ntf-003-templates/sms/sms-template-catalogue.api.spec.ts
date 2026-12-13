// tests/notification/ntf-003-templates/sms/sms-template-catalogue.api.spec.ts: Phase 2 — the
// "SMS Template Catalogue || [API]" cases (25171, 22172, 25172), on our own qc templates. The version
// history response breaks its contract (Bug 5: publishedBy/publishedAt), so 25172 is fixme.
import { test, expect } from '../../support/notification-fixtures';
import { arrangeSharedTemplate } from '../../support/shared-template';
import { draftFrom, type SmsTemplatesApi } from '../../support/sms-templates-api';
import { Language } from '../../support/pinned-dev-enums';
import { draftText } from '../../support/sms-template-readers';

async function listedRow(api: SmsTemplatesApi, id: string) {
  for (let pageIndex = 1; pageIndex <= 10; pageIndex++) {
    const page = await api.list({ pageIndex, pageSize: 50 });
    expect(page).toBeSuccess();
    const row = (page.data?.items ?? []).find((item) => item.id === id);
    if (row) return row;
    if (!page.data?.hasNextPage) break;
  }
  return undefined;
}

test.describe('SMS Template Catalogue', () => {
  test(
    'SMS Template Catalogue || [API] Validate template details return languages, texts and versions',
    { tag: ['@regression', '@api'] },
    async ({ smsTemplates, arrange }) => {
      const published = await arrange.publishedTemplate();
      const read = await smsTemplates.get(published.id!);
      expect(read).toBeSuccess();
      expect(read.data?.supportedLanguages).toEqual([Language.English, Language.Arabic]);
      const current = (read.data?.versions ?? []).find((v) => v.number === read.data?.currentVersion);
      expect(current).toBeDefined();
      expect((current?.texts ?? []).map((t) => t.language).sort()).toEqual([Language.English, Language.Arabic]);
      for (const text of current?.texts ?? []) expect(text.text ?? '').not.toBe('');
    },
  );

  test(
    "SMS Template Catalogue || [API] Validate the template list returns each template's summary fields",
    { tag: ['@regression', '@api'] },
    async ({ smsTemplates, apiAs, arrange, cleanup }) => {
      const own = await arrange.publishedTemplate();
      const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup });

      const ownRow = await listedRow(smsTemplates, own.id!);
      expect(ownRow).toMatchObject({
        key: own.key,
        isInherited: false,
        isSystem: false,
        isPreferenceExempt: false,
        isEnabled: true,
        currentVersion: 1,
      });
      expect(ownRow?.name).toBeTruthy();

      const inheritedRow = await listedRow(smsTemplates, shared.id);
      expect(inheritedRow).toMatchObject({ key: shared.key, isInherited: true, isInheritable: true, currentVersion: 1 });
    },
  );

  test(
    'SMS Template Catalogue || [API] Validate the version history returns each version with note, author and dates',
    { tag: ['@regression', '@api'] },
    async ({ smsTemplates, arrange }) => {
      test.fixme(true, 'Product bug (dev 2026-12-13): the version history returns publishedBy/publishedAt, which the contract lacks (Bug 5).');
      const published = await arrange.publishedTemplate();
      const id = published.id!;
      const save = await smsTemplates.saveDraft(id, { ...draftFrom(published), changeNote: 'qc automation v2' }, published.version!);
      expect(save).toBeSuccess();
      const withDraft = await smsTemplates.get(id);
      expect(await smsTemplates.publish(id, withDraft.data!.version!)).toBeSuccess();

      const history = await smsTemplates.versions(id, { pageIndex: 1, pageSize: 50 });
      expect(history).toBeSuccess();
      const items = history.data?.items ?? [];
      expect(items.map((v) => v.number)).toEqual([2, 1]);
      expect(items[0]?.changeNote).toBe('qc automation v2');
      for (const version of items) {
        expect(version.createdBy ?? '').not.toBe('');
        expect(version.createdAt ?? '').not.toBe('');
      }
      expect(draftText(withDraft.data, Language.English)).toBeTruthy();
    },
  );
});
