// tests/notification/ntf-003-templates/sms/sms-template-editor.api.spec.ts: Phase 1 Task 11 — the
// 4 "SMS Template Editor || [API]" happy-path cases (ADO 22363, 22364, 22365, 22373). Arranges
// through `arrange` (own-data-only, retire-based cleanup, design §6.7), acts through the typed
// `smsTemplates` client, and asserts only on status/code/validationList per the project's rule
// against asserting response copy.
import { test, expect } from '../../support/notification-fixtures';
import { draftFrom } from '../../support/sms-templates-api';
import type { SaveSmsTemplateDraftRequest } from '../../support/sms-template-request-schemas';
import { Language, PlaceholderType } from '../../support/pinned-dev-enums';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function withEnglishText(request: SaveSmsTemplateDraftRequest, text: string): SaveSmsTemplateDraftRequest {
  return {
    ...request,
    texts: request.texts.map((t) => (t.language === Language.English ? { ...t, text } : t)),
  };
}

function englishText(texts: { language?: number; text?: string | null }[] | null | undefined): string | null {
  return texts?.find((t) => t.language === Language.English)?.text ?? null;
}

test.describe('SMS Template Editor', () => {
  test(
    'SMS Template Editor || [API] Validate CreateSmsTemplate creates an own-level template with its first draft',
    { tag: ['@regression', '@api', '@smoke'] },
    async ({ smsTemplates, arrange }) => {
      const request = arrange.builder().build();
      const createResult = await smsTemplates.create(request);
      expect(createResult).toBeSuccess();
      expect(createResult.data?.success).toBe(true);

      const id = createResult.data?.id;
      if (!id) throw new Error('create: no id returned');
      expect(id).toMatch(UUID_RE);

      // Own data only (te-st-02): register cleanup right after create succeeds, same as `arrange`'s
      // own helpers do.
      arrange.track(id, request.key);

      const getResult = await smsTemplates.get(id);
      expect(getResult).toBeSuccess();
      expect(getResult.data?.draftVersion ?? null).not.toBeNull();
      expect(getResult.data?.isInherited).toBe(false);
    },
  );

  test(
    'SMS Template Editor || [API] Validate SaveSmsTemplateDraft saves the draft in place and does not publish',
    { tag: ['@regression', '@api', '@smoke'] },
    async ({ smsTemplates, arrange }) => {
      const published = await arrange.publishedTemplate();
      const id = published.id;
      if (!id) throw new Error('publishedTemplate: no id');

      const firstSave = await smsTemplates.saveDraft(
        id,
        withEnglishText(draftFrom(published), 'qc automation draft text one'),
        published.version!,
      );
      expect(firstSave).toBeSuccess();

      const afterFirstSave = await smsTemplates.get(id);
      expect(afterFirstSave).toBeSuccess();
      const currentVersionBefore = afterFirstSave.data?.currentVersion;
      const draftVersionAfterFirst = afterFirstSave.data?.draftVersion;
      expect(draftVersionAfterFirst ?? null).not.toBeNull();

      const secondSave = await smsTemplates.saveDraft(
        id,
        withEnglishText(draftFrom(afterFirstSave.data!), 'qc automation draft text two'),
        afterFirstSave.data!.version!,
      );
      expect(secondSave).toBeSuccess();

      const afterSecondSave = await smsTemplates.get(id);
      expect(afterSecondSave).toBeSuccess();
      expect(afterSecondSave.data?.currentVersion ?? null).toBe(currentVersionBefore ?? null);
      expect(afterSecondSave.data?.draftVersion).toBe(draftVersionAfterFirst);

      const draftEntry = (afterSecondSave.data?.versions ?? []).find(
        (v) => v.number === afterSecondSave.data?.draftVersion,
      );
      expect(englishText(draftEntry?.texts)).toBe('qc automation draft text two');
    },
  );

  test(
    'SMS Template Editor || [API] Validate PublishSmsTemplate makes the draft the next current version',
    { tag: ['@regression', '@api'] },
    async ({ smsTemplates, arrange }) => {
      const before = await arrange.publishedTemplate();
      const id = before.id;
      if (!id) throw new Error('publishedTemplate: no id');
      const beforeCurrentVersion = before.currentVersion;
      if (beforeCurrentVersion === null || beforeCurrentVersion === undefined) {
        throw new Error('publishedTemplate: no currentVersion');
      }

      const draftSave = await smsTemplates.saveDraft(
        id,
        withEnglishText(draftFrom(before), 'qc automation next version text'),
        before.version!,
      );
      expect(draftSave).toBeSuccess();

      const afterDraftSave = await smsTemplates.get(id);
      expect(afterDraftSave).toBeSuccess();

      const publishResult = await smsTemplates.publish(id, afterDraftSave.data!.version!);
      expect(publishResult).toBeSuccess();

      const afterPublish = await smsTemplates.get(id);
      expect(afterPublish).toBeSuccess();
      expect(afterPublish.data?.currentVersion).toBe(beforeCurrentVersion + 1);
      expect((afterPublish.data?.versions ?? []).some((v) => v.number === beforeCurrentVersion + 1)).toBe(true);
      expect(afterPublish.data?.draftVersion ?? null).toBeNull();
    },
  );

  test(
    'SMS Template Editor || [API] Validate the placeholder catalogue offers only Name, Date, Time, Phone, Reference, Amount and Link',
    { tag: ['@regression', '@api'] },
    async ({ smsTemplates }) => {
      const result = await smsTemplates.catalogue();
      expect(result).toBeSuccess();

      const placeholders = (result.data ?? []).flatMap((group) => group.placeholders ?? []);
      expect(placeholders.length).toBeGreaterThan(0);

      // *Our finding (see report):* the catalogue's placeholder-level `name` field carries a
      // snake_case technical slug (e.g. `customer_name`), not the capitalized concept name the ADO
      // steps list. The 1:1 mapping to {Name, Date, Time, Phone, Reference, Amount, Link} is
      // already pinned via `type` in pinned-dev-enums.ts (PlaceholderType), observed on dev and
      // matched one concept per type. We assert the invariant through that mapping instead of a
      // literal string match on `.name`, which would fail for every real placeholder on dev.
      const typeToConceptName = new Map<number, string>(
        Object.entries(PlaceholderType).map(([conceptName, type]) => [type, conceptName]),
      );
      const conceptNamesSeen = new Set(
        placeholders.map((p) => {
          const concept = p.type !== undefined ? typeToConceptName.get(p.type) : undefined;
          return concept ?? `unmapped-type-${p.type ?? 'null'}`;
        }),
      );

      expect(conceptNamesSeen).toEqual(
        new Set(['Name', 'Date', 'Time', 'Phone', 'Reference', 'Amount', 'Link']),
      );

      for (const placeholder of placeholders) {
        expect(placeholder.name ?? null).not.toBeNull();
        expect(placeholder.type ?? null).not.toBeNull();
        expect(placeholder.label ?? null).not.toBeNull();
        expect(placeholder.editorLength ?? null).not.toBeNull();
      }
    },
  );
});
