// tests/notification/ntf-003-templates/sms/sms-template-versioning.api.spec.ts: rest-of-Phase-1
// Task 4 — the "SMS Template Versioning || [API]" cases (18527, 18528). Observed on dev
// 2026-12-13: a save with no If-Match is 400 with an `If-Match` validation entry; a stale token is
// 409 ConcurrencyConflict.
import { test, expect } from '../../support/notification-fixtures';
import { draftFrom } from '../../support/sms-templates-api';
import { Language } from '../../support/pinned-dev-enums';
import { draftText, withEnglishText } from '../../support/sms-template-readers';

test.describe('SMS Template Versioning', () => {
  test(
    'SMS Template Versioning || [API] Validate a published version cannot be edited directly',
    { tag: ['@regression', '@api'] },
    async ({ smsTemplates, arrange }) => {
      const published = await arrange.publishedTemplate();
      const id = published.id!;
      expect(published.currentVersion).toBe(1);
      const versionOne = (published.versions ?? []).find((v) => v.number === 1);
      expect(versionOne).toBeDefined();

      const save = await smsTemplates.saveDraft(
        id,
        withEnglishText(draftFrom(published), 'qc automation changed text {customer_name}'),
        published.version!,
      );
      expect(save).toBeSuccess();

      const after = await smsTemplates.get(id);
      expect(after).toBeSuccess();
      expect(after.data?.currentVersion).toBe(1);
      expect((after.data?.versions ?? []).find((v) => v.number === 1)).toEqual(versionOne);
      expect(draftText(after.data, Language.English)).toBe('qc automation changed text {customer_name}');
      test.info().annotations.push({
        type: 'not-automated',
        description: 'Step 3 "a service that does not pin a version still gets version 1": no contract field shows it.',
      });
    },
  );

  test(
    'SMS Template Versioning || [API] Validate a save without the starting version, and a stale save, are refused',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, arrange }) => {
      test.info().annotations.push({
        type: 'case-mismatch',
        description:
          'Author B is the same account through the same session: the console has one admin per tenant, and ' +
          'the concurrency token does not depend on the user.',
      });
      const draft = await arrange.draftTemplate();
      const id = draft.id!;
      const t1 = draft.version!;
      const original = draftText(draft, Language.English);

      const noToken = await smsTemplates.saveDraftRaw(id, withEnglishText(draftFrom(draft), 'qc no token {customer_name}'));
      expect(noToken.httpStatus).toBe(400);
      expect(noToken).toHaveValidationError('If-Match');
      expect(draftText((await smsTemplates.get(id)).data, Language.English)).toBe(original);

      const byA = await smsTemplates.saveDraft(id, withEnglishText(draftFrom(draft), 'Change by author A {customer_name}'), t1);
      expect(byA).toBeSuccess();

      const byB = await smsTemplates.saveDraft(id, withEnglishText(draftFrom(draft), 'Change by author B {customer_name}'), t1);
      expect(byB).toBeCatalogueError('ConcurrencyConflict');

      const reloaded = await smsTemplates.get(id);
      expect(reloaded).toBeSuccess();
      expect(reloaded.data!.version).not.toBe(t1);
      expect(draftText(reloaded.data, Language.English)).toBe('Change by author A {customer_name}');

      const retry = await smsTemplates.saveDraft(
        id,
        withEnglishText(draftFrom(reloaded.data!), 'Change by author B {customer_name}'),
        reloaded.data!.version!,
      );
      expect(retry).toBeSuccess();
      expect(draftText((await smsTemplates.get(id)).data, Language.English)).toBe('Change by author B {customer_name}');
    },
  );
});
