// tests/notification/ntf-003-templates/sms/sms-template-editor.api.spec.ts: Phase 1 Tasks 11-12 —
// the "SMS Template Editor || [API]" happy paths (ADO 22363, 22364, 22365, 22373) and refusals
// (22366, 18691, 22369, 22372; error codes observed on dev 2026-12-09). Arranges
// through `arrange` (own-data-only, retire-based cleanup, design §6.7), acts through the typed
// `smsTemplates` client, and asserts only on status/code/validationList per the project's rule
// against asserting response copy.
import { test, expect } from '../../support/notification-fixtures';
import { draftFrom } from '../../support/sms-templates-api';
import type { SaveSmsTemplateDraftRequest } from '../../support/sms-template-request-schemas';
import { Language, PlaceholderType } from '../../support/pinned-dev-enums';
import { englishText, findInherited, withEnglishText } from '../../support/sms-template-readers';
import { anonymousApi } from '../../support/anonymous-session';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  test(
    'SMS Template Editor || [API] Validate publishing with no draft is refused',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, arrange }) => {
      const published = await arrange.publishedTemplate();
      const id = published.id;
      if (!id) throw new Error('publishedTemplate: no id');

      const republish = await smsTemplates.publish(id, published.version!);
      expect(republish).toBeCatalogueError('SmsTemplateNoDraft');

      const after = await smsTemplates.get(id);
      expect(after).toBeSuccess();
      expect(after.data?.currentVersion).toBe(published.currentVersion);
    },
  );

  test(
    'SMS Template Editor || [API] Validate a draft save with an out-of-date If-Match token is refused with 409 and nothing changes',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, arrange }) => {
      const published = await arrange.publishedTemplate();
      const id = published.id;
      if (!id) throw new Error('publishedTemplate: no id');
      const staleToken = published.version!;

      const saveA = await smsTemplates.saveDraft(
        id,
        withEnglishText(draftFrom(published), 'qc automation text A'),
        staleToken,
      );
      expect(saveA).toBeSuccess();

      const staleSave = await smsTemplates.saveDraft(
        id,
        withEnglishText(draftFrom(published), 'qc automation text B'),
        staleToken,
      );
      expect(staleSave).toBeCatalogueError('ConcurrencyConflict');

      const after = await smsTemplates.get(id);
      expect(after).toBeSuccess();
      const draftEntry = (after.data?.versions ?? []).find((v) => v.number === after.data?.draftVersion);
      expect(englishText(draftEntry?.texts)).toBe('qc automation text A');
    },
  );

  test(
    'SMS Template Editor || [API] Validate a name over 100 characters is refused, and exactly 100 characters is accepted',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, arrange }) => {
      const draft = await arrange.draftTemplate();
      const id = draft.id;
      if (!id) throw new Error('draftTemplate: no id');
      const base = draftFrom(draft);
      // Our call: the boundary names are not qc-prefixed; the template's key is, which keeps it traceable.
      const withEnglishName = (name: string): SaveSmsTemplateDraftRequest => ({
        ...base,
        names: base.names.map((n) => (n.language === Language.English ? { ...n, name } : n)),
      });

      const over = await smsTemplates.saveDraft(id, withEnglishName('x'.repeat(101)), draft.version!);
      expect(over.httpStatus).toBe(400);
      expect(over).toHaveValidationError('names', 'PredicateValidator');

      const afterOver = await smsTemplates.get(id);
      expect(afterOver).toBeSuccess();
      expect(afterOver.data?.version).toBe(draft.version);

      const exact = await smsTemplates.saveDraft(id, withEnglishName('x'.repeat(100)), draft.version!);
      expect(exact).toBeSuccess();
    },
  );

  test(
    'SMS Template Editor || [API] Validate a text longer than one part returns a warning and the draft is saved',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, arrange }) => {
      const draft = await arrange.draftTemplate();
      const id = draft.id;
      if (!id) throw new Error('draftTemplate: no id');
      const longText = 'A'.repeat(161);

      const save = await smsTemplates.saveDraft(id, withEnglishText(draftFrom(draft), longText), draft.version!);
      expect(save).toBeSuccess();
      const warnings = save.data?.warnings ?? [];
      expect(warnings).toHaveLength(1);
      expect(warnings[0].code).toBe('TextOverOnePart');
      expect(warnings[0].field ?? null).not.toBeNull();
      expect(warnings[0].message ?? null).not.toBeNull();

      const after = await smsTemplates.get(id);
      expect(after).toBeSuccess();
      const draftEntry = (after.data?.versions ?? []).find((v) => v.number === after.data?.draftVersion);
      expect(englishText(draftEntry?.texts)).toBe(longText);
    },
  );

  test(
    'SMS Template Editor || [API] Validate an undeclared placeholder in the text is refused and named',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, arrange }) => {
      test.info().annotations.push({
        type: 'product-gap',
        description:
          'Dev (2026-12-09) refuses with 400 but returns no validationList and no error code; the token is named ' +
          'only in responseMessage. Mohamed chose to check that responseMessage names the token {Name} (the variable part only).',
      });
      const draft = await arrange.draftTemplate();
      const id = draft.id;
      if (!id) throw new Error('draftTemplate: no id');
      const body: SaveSmsTemplateDraftRequest = {
        ...withEnglishText(draftFrom(draft), 'Hello {Name}, your code is ready.'),
        tokens: [],
      };

      const save = await smsTemplates.saveDraft(id, body, draft.version!);
      expect(save.httpStatus).toBe(400);
      expect(save.envelope?.isSuccess).toBe(false);
      expect(save.envelope?.responseMessage ?? '').toContain('{Name}');
    },
  );

  test(
    'SMS Template Editor || [API] Validate a missing default-language name is refused',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, arrange }) => {
      test.fixme(
        true,
        'Product bug (dev 2026-12-09): the save returns 200 and silently keeps the old default-language name.',
      );
      const draft = await arrange.draftTemplate();
      const id = draft.id;
      if (!id) throw new Error('draftTemplate: no id');
      const base = draftFrom(draft);
      const otherLanguageOnly = base.names.filter((n) => n.language !== draft.defaultLanguage);

      const save = await smsTemplates.saveDraft(id, { ...base, names: otherLanguageOnly }, draft.version!);
      expect(save.httpStatus).toBe(400);
      expect(save).toHaveValidationError('names');
    },
  );

  test(
    'SMS Template Editor || [API] Validate draftLanguagesMissingText lists Arabic when only English text is saved, and publishing is refused',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, arrange }) => {
      test.fixme(
        true,
        'Product bug (dev 2026-12-09): draftLanguagesMissingText lists Arabic, but publishing still succeeds with 200.',
      );
      const draft = await arrange.draftTemplate();
      const id = draft.id;
      if (!id) throw new Error('draftTemplate: no id');
      const base = draftFrom(draft);

      const save = await smsTemplates.saveDraft(
        id,
        { ...base, texts: base.texts.filter((t) => t.language === Language.English) },
        draft.version!,
      );
      expect(save).toBeSuccess();

      const after = await smsTemplates.get(id);
      expect(after).toBeSuccess();
      expect(after.data?.draftLanguagesMissingText ?? []).toContain(Language.Arabic);

      const publish = await smsTemplates.publish(id, after.data!.version!);
      expect(publish.httpStatus).toBe(400);
      expect(publish.envelope?.validationList ?? []).not.toHaveLength(0);
    },
  );

  test(
    'SMS Template Editor || [API] Validate saving an inherited template is refused',
    // @shared-state (2026-12-13): tenant-a does inherit system templates (the old page-1-only
    // search missed them). If dev wrongly accepted this save, it would change a shared template,
    // so it stays out of regular runs until Mohamed decides.
    { tag: ['@regression', '@api', '@error-paths', '@shared-state'] },
    async ({ smsTemplates }) => {
      const inherited = await findInherited(smsTemplates);
      test.skip(inherited === null, 'no inherited SMS template on tenant-a');
      const id = inherited!.id!;

      const before = await smsTemplates.get(id);
      expect(before).toBeSuccess();
      expect(before.data!.isInherited).toBe(true);
      const beforeVersion = before.data!.version;
      const beforeTexts = JSON.stringify(before.data!.versions ?? []);

      // Dev gives no If-Match token (`version: null`) for an inherited template, so a placeholder
      // token is sent; without any token the save is refused for the header instead (400 If-Match).
      test.info().annotations.push({
        type: 'case-mismatch',
        description: 'The case says to note the If-Match token; dev returns version null for an inherited template.',
      });
      const shown = (before.data!.versions ?? []).find(
        (v) => v.number === (before.data!.draftVersion ?? before.data!.currentVersion),
      )!;
      const save = await smsTemplates.saveDraftRaw(
        id,
        {
          id,
          version: beforeVersion ?? '',
          names: before.data!.names,
          tokens: shown.tokens,
          texts: (shown.texts ?? []).map((t) =>
            t.language === Language.English ? { ...t, text: 'qc automation must not land on an inherited template' } : t,
          ),
          isPriority: shown.isPriority,
          isTargeted: shown.isTargeted,
        },
        'AAAAAAAAAAA=',
      );
      // Observed on dev 2026-12-13: 403 SmsTemplateInherited.
      expect(save).toBeCatalogueError('SmsTemplateInherited');

      const after = await smsTemplates.get(id);
      expect(after).toBeSuccess();
      expect(after.data?.version).toBe(beforeVersion);
      expect(JSON.stringify(after.data?.versions ?? [])).toBe(beforeTexts);
    },
  );

  test(
    'SMS Template Editor || [API] Validate a tenant replaces an inherited system template with its own copy',
    // @shared-state: changes which template tenant-a uses, and the copy cannot be deleted.
    { tag: ['@regression', '@api', '@shared-state'] },
    async ({ smsTemplates, arrange }) => {
      const system = await findInherited(smsTemplates, (item) => item.isSystem === true);
      test.skip(system === null, 'no inherited system SMS template on tenant-a');
      const systemId = system!.id!;

      const systemDetail = await smsTemplates.get(systemId);
      expect(systemDetail).toBeSuccess();
      const mandatory = systemDetail.data?.mandatoryTokens ?? [];
      const base = draftFrom(systemDetail.data!);

      const replace = await smsTemplates.replaceSystem(systemId, {
        id: systemId,
        names: arrange.builder().build().names,
        tokens: mandatory.map((t) => ({ name: t.name ?? '', type: t.type ?? 0, isRequired: true })),
        texts: base.texts,
      });
      expect(replace).toBeSuccess();
      const copyId = replace.data?.id;
      if (!copyId) throw new Error('replaceSystem: no id returned');
      arrange.track(copyId, system!.key ?? systemId);
      expect(copyId).not.toBe(systemId);

      const copy = await smsTemplates.get(copyId);
      expect(copy).toBeSuccess();
      expect(copy.data?.isInherited).toBe(false);
      expect(new Set((copy.data?.mandatoryTokens ?? []).map((t) => t.name))).toEqual(
        new Set(mandatory.map((t) => t.name)),
      );
    },
  );

  test(
    'SMS Template Editor || [API] Validate a request without a Bearer token is refused with 401',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ arrange, sessions, persona, playwright }) => {
      test.info().annotations.push({
        type: 'case-mismatch',
        description:
          'The title says 401 for a Bearer request; the console gateway answers an empty 400 to any Bearer ' +
          'request (Mohamed, 2026-11-26). With no session at all it answers 401, also checked.',
      });
      const template = await arrange.draftTemplate();
      const id = template.id!;
      const version = template.version!;
      const { baseUrl } = await sessions.for(persona);

      for (const [authorization, status] of [
        ['Bearer qc-not-a-token', 400],
        [undefined, 401],
      ] as const) {
        const anonymous = await anonymousApi(playwright, baseUrl, persona, authorization);
        try {
          const { api } = anonymous;
          expect(await api.create(arrange.builder().build())).toBeGatewayRefusal(status);
          expect(await api.saveDraft(id, draftFrom(template), version)).toBeGatewayRefusal(status);
          expect(await api.publish(id, version)).toBeGatewayRefusal(status);
          expect(await api.get(id)).toBeGatewayRefusal(status);
        } finally {
          await anonymous.dispose();
        }
      }
    },
  );
});
