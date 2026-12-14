// tests/notification/ntf-003-templates/sms/sms-template-publish-and-retire.api.spec.ts:
// rest-of-Phase-1 Task 4 — the "SMS Template Publish and Retire || [API]" cases (18833, 18834).
// Observed on dev 2026-12-13: publishing version 2 retires version 1 at once (the F13 reading of
// the cases); the version history lists the newest first; retiring a retired version is 409
// SmsTemplateVersionAlreadyRetired; a version that does not exist is 404 SmsTemplateVersionNotFound.
// The history response carries publishedBy/publishedAt, which the contract lacks (Bug 5), so
// every step that reads it fails the strict schema; those tests are fixme until the contract or the
// response is fixed.
import { test, expect } from '../../support/notification-fixtures';
import { draftFrom, type SmsTemplateDetail, type SmsTemplatesApi } from '../../support/sms-templates-api';
import { Language, SmsTemplateVersionStatus } from '../../support/pinned-dev-enums';
import { findInherited } from '../../support/sms-template-readers';

const BUG_5 = 'Product bug (dev 2026-12-13): the version history returns publishedBy/publishedAt, which the contract lacks (Bug 5).';

// Saves a draft (with a change note) on a published template and publishes it; returns the new detail.
async function publishNext(api: SmsTemplatesApi, published: SmsTemplateDetail, changeNote: string): Promise<SmsTemplateDetail> {
  const id = published.id!;
  const save = await api.saveDraft(id, { ...draftFrom(published), changeNote }, published.version!);
  expect(save).toBeSuccess();
  const withDraft = await api.get(id);
  expect(withDraft).toBeSuccess();
  const publish = await api.publish(id, withDraft.data!.version!);
  expect(publish).toBeSuccess();
  const after = await api.get(id);
  expect(after).toBeSuccess();
  return after.data!;
}

test.describe('SMS Template Publish and Retire', () => {
  test(
    'SMS Template Publish and Retire || [API] Validate publishing makes the draft the next current version',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, arrange }) => {
      test.fixme(
        true,
        'Product bug (dev 2026-12-13): a draft missing its Arabic text is published (Bug 2). ' + BUG_5,
      );
      const t1 = await arrange.publishedTemplate();
      const after = await publishNext(smsTemplates, t1, 'qc automation version 2');
      expect(after.currentVersion).toBe(t1.currentVersion! + 1);
      const current = (after.versions ?? []).find((v) => v.number === after.currentVersion);
      expect(current?.changeNote).toBe('qc automation version 2');
      expect(current?.texts).toEqual((t1.versions ?? []).find((v) => v.number === 1)?.texts);

      const history = await smsTemplates.versions(t1.id!, { pageIndex: 1, pageSize: 50 });
      expect(history).toBeSuccess();
      expect(history.data?.items?.[0]?.number).toBe(after.currentVersion);

      const t2 = await arrange.publishedTemplate();
      expect(await smsTemplates.publish(t2.id!, t2.version!)).toBeCatalogueError('SmsTemplateNoDraft');

      const t3 = await arrange.draftTemplate(arrange.builder().withoutText(Language.Arabic));
      const incomplete = await smsTemplates.publish(t3.id!, t3.version!);
      expect(incomplete.httpStatus).toBe(400);
    },
  );

  test(
    'SMS Template Publish and Retire || [API] Validate retiring a published version, and a wrong version number is refused',
    // @shared-state: step 4 tries to retire a version of an inherited (system) template.
    { tag: ['@regression', '@api', '@error-paths', '@shared-state'] },
    async ({ smsTemplates, arrange }) => {
      test.fixme(true, BUG_5);
      const annotate = (type: string, description: string) => test.info().annotations.push({ type, description });
      annotate(
        'case-mismatch',
        'Step 1 retires version 1 while version 2 is current; on dev, publishing version 2 already retires version 1 ' +
          '(F13). The test checks that, then that retiring it again is refused.',
      );

      const t4 = await arrange.publishedTemplate();
      const id = t4.id!;
      const after = await publishNext(smsTemplates, t4, 'qc automation version 2');
      expect(after.currentVersion).toBe(2);
      expect(await smsTemplates.retire(id, { id, number: 1 })).toBeCatalogueError('SmsTemplateVersionAlreadyRetired');
      const history = await smsTemplates.versions(id, { pageIndex: 1, pageSize: 50 });
      expect(history).toBeSuccess();
      const statuses = Object.fromEntries((history.data?.items ?? []).map((v) => [v.number, v.status]));
      expect(statuses).toEqual({ 1: SmsTemplateVersionStatus.Retired, 2: SmsTemplateVersionStatus.Published });

      annotate(
        'not-automated',
        'Step 2 "still in use / pinned": no contract field pins a service to a version. Note: dev accepts ' +
          'retiring the only published version (200), see UNKNOWNS.md Q9.',
      );

      expect(await smsTemplates.retire(id, { id, number: 99 })).toBeCatalogueError('SmsTemplateVersionNotFound');

      if (process.env.QC_INCLUDE_SHARED_STATE === '1') {
        // @shared-state step: a wrong accept would retire a version of a system template for everyone.
        const inherited = await findInherited(smsTemplates);
        if (inherited) {
          const refused = await smsTemplates.retire(inherited.id!, { id: inherited.id!, number: 1 });
          expect(refused.httpStatus).toBeGreaterThanOrEqual(400);
        } else annotate('skipped-step', 'Step 4: no inherited template on tenant-a.');
      } else {
        annotate('skipped-step', 'Step 4 (retire an inherited version) changes shared data; runs only with QC_INCLUDE_SHARED_STATE=1.');
      }
    },
  );
});
