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
import { draftText, englishText } from '../../support/sms-template-readers';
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
});
