// tests/notification/ntf-003-templates/sms/sms-template-model.api.spec.ts: rest-of-Phase-1 Tasks
// 2-3 — the "SMS Template Model || [API]" cases. Codes observed on dev 2026-12-13: duplicate key
// 409 SmsTemplateKeyTaken; key over 64 chars, bad key format and the reserved "system." prefix 400
// PredicateValidator under Key; token name over 50 chars 400 under Tokens[i].Name; a duplicated
// token 400 under Tokens. Where a case's steps don't match the contract, the test follows the
// case's intent against the real API and says so in a `case-mismatch` annotation (Mohamed,
// 2026-12-13); the mismatches are listed in UNKNOWNS.md.
import { test, expect } from '../../support/notification-fixtures';
import { draftFrom, type SmsTemplatesApi } from '../../support/sms-templates-api';
import { Language, PlaceholderType } from '../../support/pinned-dev-enums';
import { draftText, englishText, findInherited, findSystem } from '../../support/sms-template-readers';
import type { Token } from '../../support/sms-template-request-schemas';

const MAX_KEY_LENGTH = 64; // from the key-format message on dev, 2026-12-13
const MAX_TOKEN_NAME_LENGTH = 50; // from the token-name message on dev, 2026-12-13

function caseMismatch(description: string): void {
  test.info().annotations.push({ type: 'case-mismatch', description });
}

// Counts listed templates with this key (up to 5 pages of 50).
async function countWithKey(api: SmsTemplatesApi, key: string): Promise<number> {
  let count = 0;
  for (let pageIndex = 1; pageIndex <= 5; pageIndex++) {
    const page = await api.list({ pageIndex, pageSize: 50 });
    expect(page).toBeSuccess();
    count += (page.data?.items ?? []).filter((item) => item.key === key).length;
    if (!page.data?.hasNextPage) break;
  }
  return count;
}

function bothTexts(english: string, arabic: string): { language: number; text: string }[] {
  return [
    { language: Language.English, text: english },
    { language: Language.Arabic, text: arabic },
  ];
}

test.describe('SMS Template Model', () => {
  test(
    'SMS Template Model || [API] Validate a duplicate key in the same channel and level is refused, and allowed in another channel',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, arrange, apiAs }) => {
      caseMismatch(
        'The contract has no channel or level field: the level is the console the caller signs in to. "Another ' +
          'channel/level" is run as the same key created by the platform console.',
      );
      const request = arrange.builder().build();
      const first = await smsTemplates.create(request);
      expect(first).toBeSuccess();
      arrange.track(first.data!.id!, request.key);

      const duplicate = await smsTemplates.create(arrange.builder().withKey(request.key).build());
      expect(duplicate).toBeCatalogueError('SmsTemplateKeyTaken');
      expect(await countWithKey(smsTemplates, request.key)).toBe(1);

      const platform = await apiAs({ tenant: 'platform', role: 'admin' });
      const otherLevel = await platform.create(arrange.builder().withKey(request.key).build());
      expect(otherLevel).toBeSuccess();
      arrange.track(otherLevel.data!.id!, request.key, platform);
    },
  );

  test(
    'SMS Template Model || [API] Validate a template save is checked against its declared placeholders and language texts',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, arrange }) => {
      caseMismatch('The case writes tokens as {{x}} and a "code" token; the contract uses {x}, and customer_name here.');
      const tokens: Token[] = [{ name: 'customer_name', type: PlaceholderType.Name, isRequired: true }];

      const refused = arrange.builder().withTokens(tokens).withText(Language.English, 'Hi {customer_name} {unknown}').build();
      const refusedResult = await smsTemplates.create(refused);
      expect(refusedResult.httpStatus).toBe(400);
      expect(refusedResult.envelope?.isSuccess).toBe(false);
      expect(await countWithKey(smsTemplates, refused.key)).toBe(0);

      const accepted = arrange
        .builder()
        .withTokens(tokens)
        .withText(Language.English, 'Hi {customer_name}')
        .withText(Language.Arabic, 'مرحبا {customer_name}')
        .build();
      const created = await smsTemplates.create(accepted);
      expect(created).toBeSuccess();
      const id = created.data!.id!;
      arrange.track(id, accepted.key);

      const read = await smsTemplates.get(id);
      expect(read).toBeSuccess();
      const draft = (read.data!.versions ?? []).find((v) => v.number === read.data!.draftVersion);
      expect(draft?.tokens?.map((t) => ({ name: t.name, type: t.type, isRequired: t.isRequired }))).toEqual(tokens);
      expect(draftText(read.data, Language.English)).toBe('Hi {customer_name}');
      expect(draftText(read.data, Language.Arabic)).toBe('مرحبا {customer_name}');

      const base = draftFrom(read.data!);
      const badSave = await smsTemplates.saveDraft(
        id,
        { ...base, texts: base.texts.map((t) => (t.language === Language.English ? { ...t, text: 'Hi {customer_name} {missing}' } : t)) },
        read.data!.version!,
      );
      expect(badSave.httpStatus).toBe(400);
      const after = await smsTemplates.get(id);
      expect(draftText(after.data, Language.English)).toBe('Hi {customer_name}');
    },
  );

  test(
    'SMS Template Model || [API] Validate an invalid placeholder name, unknown type or duplicate is refused',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, arrange }) => {
      test.fixme(
        true,
        'Product bug (dev 2026-12-13): a token name not in the catalogue, and customer_name with a type other than ' +
          'its catalogue type, are both accepted with 200. Only the duplicate is refused.',
      );
      const create = async (tokens: Token[], english: string, arabic: string) => {
        const request = arrange.builder().withTokens(tokens).withText(Language.English, english).withText(Language.Arabic, arabic).build();
        const result = await smsTemplates.create(request);
        if (result.data?.id) arrange.track(result.data.id, request.key);
        return result;
      };

      const unknownName = await create(
        [{ name: 'qc_not_in_catalogue', type: PlaceholderType.Name, isRequired: true }],
        'Hi {qc_not_in_catalogue}',
        'مرحبا {qc_not_in_catalogue}',
      );
      expect(unknownName).toHaveValidationError('tokens');

      const wrongType = await create(
        [{ name: 'customer_name', type: PlaceholderType.Link, isRequired: true }],
        'Hi {customer_name}',
        'مرحبا {customer_name}',
      );
      expect(wrongType).toHaveValidationError('tokens');

      const duplicate = await create(
        [
          { name: 'customer_name', type: PlaceholderType.Name, isRequired: true },
          { name: 'customer_name', type: PlaceholderType.Name, isRequired: true },
        ],
        'Hi {customer_name}',
        'مرحبا {customer_name}',
      );
      expect(duplicate).toHaveValidationError('tokens', 'PredicateValidator');
    },
  );

  test(
    'SMS Template Model || [API] Validate each placeholder of a template shows its name, type and whether it is required (S3)',
    { tag: ['@regression', '@api'] },
    async ({ smsTemplates, arrange }) => {
      caseMismatch(
        'The case uses otp_code (type code, required) and customer_name (optional); the catalogue has no code ' +
          'placeholder, so customer_name (required) and reference_number (optional) are used.',
      );
      const tokens: Token[] = [
        { name: 'customer_name', type: PlaceholderType.Name, isRequired: true },
        { name: 'reference_number', type: PlaceholderType.Reference, isRequired: false },
      ];
      const request = arrange
        .builder()
        .withTokens(tokens)
        .withText(Language.English, 'Hi {customer_name}, ref {reference_number}')
        .withText(Language.Arabic, 'مرحبا {customer_name}، المرجع {reference_number}')
        .build();
      const created = await smsTemplates.create(request);
      expect(created).toBeSuccess();
      arrange.track(created.data!.id!, request.key);

      const read = await smsTemplates.get(created.data!.id!);
      expect(read).toBeSuccess();
      const draft = (read.data!.versions ?? []).find((v) => v.number === read.data!.draftVersion);
      const shown = (draft?.tokens ?? []).map((t) => ({ name: t.name, type: t.type, isRequired: t.isRequired }));
      expect(new Set(shown.map((t) => JSON.stringify(t)))).toEqual(new Set(tokens.map((t) => JSON.stringify(t))));

      const catalogue = await smsTemplates.catalogue();
      expect(catalogue).toBeSuccess();
      for (const placeholder of (catalogue.data ?? []).flatMap((g) => g.placeholders ?? [])) {
        expect(placeholder.name ?? null).not.toBeNull();
        expect(placeholder.type ?? null).not.toBeNull();
        expect(placeholder.label ?? null).not.toBeNull();
        expect(placeholder.editorLength ?? null).not.toBeNull();
        expect(Object.keys(placeholder)).not.toContain('isRequired');
      }
    },
  );

  test(
    'SMS Template Model || [API] Validate omitting an optional placeholder is valid',
    { tag: ['@regression', '@api'] },
    async ({ smsTemplates, arrange }) => {
      const tokens: Token[] = [
        { name: 'customer_name', type: PlaceholderType.Name, isRequired: true },
        { name: 'reference_number', type: PlaceholderType.Reference, isRequired: false },
      ];
      const request = arrange.builder().withTokens(tokens).build(); // texts use only {customer_name}
      const created = await smsTemplates.create(request);
      expect(created).toBeSuccess();
      const id = created.data!.id!;
      arrange.track(id, request.key);

      const read = await smsTemplates.get(id);
      const save = await smsTemplates.saveDraft(
        id,
        { ...draftFrom(read.data!), texts: bothTexts('Hello again {customer_name}', 'مرحبا مجددا {customer_name}') },
        read.data!.version!,
      );
      expect(save).toBeSuccess();

      const after = await smsTemplates.get(id);
      const draft = (after.data!.versions ?? []).find((v) => v.number === after.data!.draftVersion);
      expect(draft?.tokens?.some((t) => t.name === 'reference_number' && t.isRequired === false)).toBe(true);
      expect(englishText(draft?.texts)).not.toContain('{reference_number}');
    },
  );

  test(
    'SMS Template Model || [API] Validate the key and placeholder name length limits at the boundary',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, arrange, runMeta }) => {
      const keyOfLength = (length: number) => {
        const prefix = `qc.${runMeta.runId}.`;
        return prefix + 'x'.repeat(length - prefix.length);
      };
      const createTracked = async (request: ReturnType<ReturnType<typeof arrange.builder>['build']>) => {
        const result = await smsTemplates.create(request);
        if (result.data?.id) arrange.track(result.data.id, request.key);
        return result;
      };

      const keyAtMax = keyOfLength(MAX_KEY_LENGTH);
      expect(await createTracked(arrange.builder().withKey(keyAtMax).build())).toBeSuccess();
      const keyOver = await createTracked(arrange.builder().withKey(keyOfLength(MAX_KEY_LENGTH + 1)).build());
      expect(keyOver.httpStatus).toBe(400);
      expect(keyOver).toHaveValidationError('key', 'PredicateValidator');

      const tokenOfLength = (length: number) => 'qc_' + 'x'.repeat(length - 3);
      const withToken = (name: string) =>
        arrange
          .builder()
          .withTokens([{ name, type: PlaceholderType.Name, isRequired: true }])
          .withText(Language.English, `Hi {${name}}`)
          .withText(Language.Arabic, `مرحبا {${name}}`)
          .build();
      expect(await createTracked(withToken(tokenOfLength(MAX_TOKEN_NAME_LENGTH)))).toBeSuccess();
      const tokenOver = await createTracked(withToken(tokenOfLength(MAX_TOKEN_NAME_LENGTH + 1)));
      expect(tokenOver.httpStatus).toBe(400);
      expect(tokenOver).toHaveValidationError('tokens', 'PredicateValidator');
    },
  );

  test(
    'SMS Template Model || [API] Validate the key format and the reserved system. prefix',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, arrange, runMeta }) => {
      const badFormat = await smsTemplates.create(arrange.builder().withKey('Promo Offer!').build());
      expect(badFormat.httpStatus).toBe(400);
      expect(badFormat).toHaveValidationError('key', 'PredicateValidator');

      const reserved = await smsTemplates.create(arrange.builder().withKey(`system.qc${runMeta.runId}`).build());
      expect(reserved.httpStatus).toBe(400);
      expect(reserved).toHaveValidationError('key', 'PredicateValidator');

      const valid = arrange.builder().build();
      const created = await smsTemplates.create(valid);
      expect(created).toBeSuccess();
      arrange.track(created.data!.id!, valid.key);
    },
  );
  test(
    'SMS Template Model || [API] Validate an SMS template holds one plain-text message per language, with no subject, formatting, header or footer (BR-02)',
    { tag: ['@regression', '@api'] },
    async ({ smsTemplates, arrange }) => {
      const html = '<b>Hello</b> {customer_name}';
      const request = arrange.builder().withText(Language.English, html).build();
      const created = await smsTemplates.create(request);
      expect(created).toBeSuccess();
      arrange.track(created.data!.id!, request.key);

      const read = await smsTemplates.get(created.data!.id!);
      expect(read).toBeSuccess();
      const draft = (read.data!.versions ?? []).find((v) => v.number === read.data!.draftVersion);
      expect(draftText(read.data, Language.English)).toBe(html);
      const languages = (draft?.texts ?? []).map((t) => t.language);
      expect(languages).toHaveLength(new Set(languages).size);
      for (const text of draft?.texts ?? []) expect(Object.keys(text).sort()).toEqual(['language', 'text']);
      const keys = JSON.stringify(read.data, (key, value) => value).match(/"[a-zA-Z]+":/g) ?? [];
      expect(keys.filter((k) => /subject|header|footer|format/i.test(k))).toEqual([]);
    },
  );

  test(
    'SMS Template Model || [API] Validate completeness: a both-language template needs both texts, a one-language template needs one',
    { tag: ['@regression', '@api'] },
    async ({ smsTemplates, arrange }) => {
      test.fixme(
        true,
        'Product bug (dev 2026-12-13): supportedLanguages is ignored on create; an English-only template is ' +
          'stored as English + Arabic and is marked as missing its Arabic text (Bug 4).',
      );
      const both = arrange.builder().withoutText(Language.Arabic).build();
      const bothResult = await smsTemplates.create(both);
      if (bothResult.data?.id) arrange.track(bothResult.data.id, both.key);
      if (bothResult.httpStatus !== 400) {
        expect(bothResult).toBeSuccess();
        const read = await smsTemplates.get(bothResult.data!.id!);
        expect(read.data?.draftLanguagesMissingText).toContain(Language.Arabic);
      }

      const one = arrange.builder().englishOnly().build();
      const oneResult = await smsTemplates.create(one);
      expect(oneResult).toBeSuccess();
      arrange.track(oneResult.data!.id!, one.key);
      const oneRead = await smsTemplates.get(oneResult.data!.id!);
      expect(oneRead.data?.supportedLanguages).toEqual([Language.English]);
      expect(oneRead.data?.draftLanguagesMissingText ?? []).toEqual([]);

      if (bothResult.httpStatus !== 400) {
        const id = bothResult.data!.id!;
        const read = await smsTemplates.get(id);
        const save = await smsTemplates.saveDraft(
          id,
          { ...draftFrom(read.data!), texts: bothTexts('Hello {customer_name}', 'مرحبا {customer_name}') },
          read.data!.version!,
        );
        expect(save).toBeSuccess();
        const after = await smsTemplates.get(id);
        expect(after.data?.draftLanguagesMissingText ?? []).toEqual([]);
      }
    },
  );

  // Split from the fixme case above (Mohamed, 2026-12-13): the both-language steps are not hit by
  // Bug 4, so they run on their own while the case is fixme.
  test(
    '[local] 18694: a both-language template missing Arabic is flagged, and saving both texts clears it',
    { tag: ['@regression', '@api'] },
    async ({ smsTemplates, arrange }) => {
      const both = arrange.builder().withoutText(Language.Arabic).build();
      const created = await smsTemplates.create(both);
      if (created.data?.id) arrange.track(created.data.id, both.key);
      expect(created).toBeSuccess();
      const id = created.data!.id!;
      const read = await smsTemplates.get(id);
      expect(read.data?.draftLanguagesMissingText).toContain(Language.Arabic);

      const save = await smsTemplates.saveDraft(
        id,
        { ...draftFrom(read.data!), texts: bothTexts('Hello {customer_name}', 'مرحبا {customer_name}') },
        read.data!.version!,
      );
      expect(save).toBeSuccess();
      expect((await smsTemplates.get(id)).data?.draftLanguagesMissingText ?? []).toEqual([]);
    },
  );

  test(
    'SMS Template Model || [API] Validate supported languages and the default language rules',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, arrange }) => {
      test.fixme(
        true,
        'Product bug (dev 2026-12-13): an Arabic-only template with no default is stored with default English; ' +
          'a supported language 99 is accepted with 200 (Bug 4).',
      );
      const arabicOnly = arrange.builder().withoutText(Language.English).build() as Record<string, unknown>;
      delete arabicOnly.defaultLanguage;
      const first = await smsTemplates.createRaw(arabicOnly);
      if (first.data?.id) arrange.track(first.data.id, String(arabicOnly.key));
      if (first.httpStatus !== 400) {
        expect(first).toBeSuccess();
        const read = await smsTemplates.get(first.data!.id!);
        expect(read.data?.defaultLanguage).toBe(Language.Arabic);
      }

      const explicit = arrange.builder().build();
      const second = await smsTemplates.create(explicit);
      expect(second).toBeSuccess();
      arrange.track(second.data!.id!, explicit.key);
      const read = await smsTemplates.get(second.data!.id!);
      expect(read.data?.defaultLanguage).toBe(Language.English);
      expect(draftText(read.data, Language.English)).toBeTruthy();
      expect(draftText(read.data, Language.Arabic)).toBeTruthy();

      const unsupported = { ...arrange.builder().build(), supportedLanguages: [Language.English, 99] };
      const third = await smsTemplates.createRaw(unsupported);
      if (third.data?.id) arrange.track(third.data.id, unsupported.key);
      expect(third.httpStatus).toBe(400);
      expect(third).toHaveValidationError('supportedLanguages');
    },
  );

  // Split from the fixme case above (Mohamed, 2026-12-13): the explicit-default step is not hit by Bug 4.
  test(
    '[local] 18447: a template created with an explicit default language keeps it, with both texts',
    { tag: ['@regression', '@api'] },
    async ({ smsTemplates, arrange }) => {
      const explicit = arrange.builder().build();
      const created = await smsTemplates.create(explicit);
      expect(created).toBeSuccess();
      arrange.track(created.data!.id!, explicit.key);
      const read = await smsTemplates.get(created.data!.id!);
      expect(read.data?.defaultLanguage).toBe(Language.English);
      expect(draftText(read.data, Language.English)).toBeTruthy();
      expect(draftText(read.data, Language.Arabic)).toBeTruthy();
    },
  );

  test(
    'SMS Template Model || [API] Validate an unsupported user language falls back to the default and is recorded',
    { tag: ['@regression', '@api'] },
    async ({ smsTemplates, arrange }) => {
      // TODO(Q3): the admin API has no per-user language read; the fallback happens at send time
      // (NTF-001), which has no admin contract. Only the draft save of step 1 is automated.
      test.fixme(true, 'Blocked (Q3): no admin API reads a template in a user language; see UNKNOWNS.md.');
      const request = arrange.builder().build();
      const created = await smsTemplates.create(request);
      expect(created).toBeSuccess();
      arrange.track(created.data!.id!, request.key);
      const read = await smsTemplates.get(created.data!.id!);
      const base = draftFrom(read.data!);
      const save = await smsTemplates.saveDraft(
        created.data!.id!,
        { ...base, texts: base.texts.filter((t) => t.language === Language.English) },
        read.data!.version!,
      );
      expect(save).toBeSuccess();
    },
  );

  test(
    'SMS Template Model || [API] Validate the preference-exempt flag cannot be set through any edit',
    { tag: ['@regression', '@api'] },
    async ({ smsTemplates, arrange }) => {
      const request = arrange.builder().build();
      const created = await smsTemplates.create(request);
      expect(created).toBeSuccess();
      const id = created.data!.id!;
      arrange.track(id, request.key);
      const before = await smsTemplates.get(id);
      expect(before.data?.isPreferenceExempt).toBe(false);

      const save = await smsTemplates.saveDraftRaw(id, { ...draftFrom(before.data!), isPreferenceExempt: true }, before.data!.version!);
      // Either refused, or accepted with the field ignored (both allowed by the case).
      if (save.httpStatus !== 400) expect(save).toBeSuccess();
      const after = await smsTemplates.get(id);
      expect(after.data?.isPreferenceExempt).toBe(false);
    },
  );

  test(
    'SMS Template Model || [API] Validate the template key cannot be changed after creation (BR-01)',
    { tag: ['@regression', '@api'] },
    async ({ smsTemplates, arrange }) => {
      const request = arrange.builder().build();
      const created = await smsTemplates.create(request);
      expect(created).toBeSuccess();
      const id = created.data!.id!;
      arrange.track(id, request.key);
      const before = await smsTemplates.get(id);

      const save = await smsTemplates.saveDraftRaw(id, { ...draftFrom(before.data!), key: `${request.key}.v2` }, before.data!.version!);
      if (save.httpStatus !== 400) expect(save).toBeSuccess();
      const after = await smsTemplates.get(id);
      expect(after.data?.key).toBe(request.key);
    },
  );

  test(
    "SMS Template Model || [API] Validate the template's languages cannot be changed after creation (BR-03)",
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, arrange }) => {
      test.fixme(
        true,
        'Product bug (dev 2026-12-13): supportedLanguages is ignored on create (an English-only request is stored ' +
          'as English + Arabic), and a save adding Arabic text answers 200 (Bug 4).',
      );
      const request = arrange.builder().englishOnly().build();
      const created = await smsTemplates.create(request);
      expect(created).toBeSuccess();
      const id = created.data!.id!;
      arrange.track(id, request.key);
      const before = await smsTemplates.get(id);
      expect(before.data?.supportedLanguages).toEqual([Language.English]);

      const base = draftFrom(before.data!);
      const save = await smsTemplates.saveDraftRaw(
        id,
        { ...base, supportedLanguages: [Language.English, Language.Arabic], texts: bothTexts('Hello {customer_name}', 'مرحبا {customer_name}') },
        before.data!.version!,
      );
      expect(save.httpStatus).toBe(400);
      const after = await smsTemplates.get(id);
      expect(after.data?.supportedLanguages).toEqual([Language.English]);
      expect(after.data?.defaultLanguage).toBe(Language.English);
    },
  );

  test(
    'SMS Template Model || [API] Validate the platform can edit the text of a system template (BR-08)',
    // @shared-state: saves a draft on a platform system template that every tenant inherits.
    // Not run until Mohamed approves a one-off run (QC_INCLUDE_SHARED_STATE=1).
    { tag: ['@regression', '@api', '@shared-state'] },
    async ({ apiAs }) => {
      const platform = await apiAs({ tenant: 'platform', role: 'admin' });
      const system = await findSystem(platform);
      test.skip(!system, 'no system SMS template on the platform');
      const id = system!.id!;
      const before = await platform.get(id);
      expect(before).toBeSuccess();
      expect(before.data?.isSystem).toBe(true);
      const base = draftFrom(before.data!);
      const english = base.texts.find((t) => t.language === Language.English)?.text ?? '';
      const mandatory = (before.data?.mandatoryTokens ?? []).map((t) => t.name);
      const changed = `${english} (qc)`;

      const save = await platform.saveDraft(
        id,
        { ...base, texts: base.texts.map((t) => (t.language === Language.English ? { ...t, text: changed } : t)) },
        before.data!.version!,
      );
      expect(save).toBeSuccess();
      try {
        const after = await platform.get(id);
        expect(draftText(after.data, Language.English)).toBe(changed);
        expect(after.data?.isSystem).toBe(true);
        expect((after.data?.mandatoryTokens ?? []).map((t) => t.name)).toEqual(mandatory);
        const flags = (d: typeof before.data) => {
          const v = (d?.versions ?? []).find((x) => x.number === (d?.draftVersion ?? d?.currentVersion));
          return { isPriority: v?.isPriority, isTargeted: v?.isTargeted };
        };
        expect(flags(after.data)).toEqual(flags(before.data));
      } finally {
        // Put the English text back (the draft itself stays: there is no discard-draft route).
        const now = await platform.get(id);
        if (now.data) await platform.saveDraft(id, { ...draftFrom(now.data), texts: base.texts }, now.data.version!);
      }
    },
  );

  test(
    'SMS Template Model || [API] Validate a system template cannot be disabled or deleted and keeps its required placeholders',
    // @shared-state: switches an inherited system template off and on for tenant-a, and creates a
    // tenant replacement. Not run until Mohamed approves a one-off run (QC_INCLUDE_SHARED_STATE=1).
    { tag: ['@regression', '@api', '@shared-state'] },
    async ({ smsTemplates, arrange, apiAs }) => {
      const system = await findInherited(smsTemplates, (item) => item.isSystem === true);
      test.skip(system === null, 'no inherited system SMS template on tenant-a');
      const id = system!.id!;
      const before = await smsTemplates.get(id);
      expect(before).toBeSuccess();
      const mandatory = before.data?.mandatoryTokens ?? [];

      const off = await smsTemplates.switchInherited(id, false);
      expect(off).toBeSuccess();
      try {
        const platform = await apiAs({ tenant: 'platform', role: 'admin' });
        const atPlatform = await platform.get(id);
        expect(atPlatform).toBeSuccess();
        expect(atPlatform.data?.isSystem).toBe(true);
        expect(atPlatform.data?.isEffectivelyEnabled).toBe(true);
      } finally {
        await smsTemplates.switchInherited(id, true);
      }

      const replace = await smsTemplates.replaceSystem(id, {
        id,
        names: arrange.builder().build().names,
        tokens: mandatory.map((t) => ({ name: t.name ?? '', type: t.type ?? 0, isRequired: true })),
        texts: draftFrom(before.data!).texts,
      });
      expect(replace).toBeSuccess();
      if (replace.data?.id) arrange.track(replace.data.id, system!.key ?? id);

      const after = await smsTemplates.get(id);
      expect(after).toBeSuccess();
      expect(new Set((after.data?.mandatoryTokens ?? []).map((t) => t.name))).toEqual(new Set(mandatory.map((t) => t.name)));
    },
  );
});
