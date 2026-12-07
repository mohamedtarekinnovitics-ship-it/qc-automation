// tests/notification/_checks/dev-enum-values.check.spec.ts ([local] contract: language and placeholder type
// values seen on dev, Task 8): the Gateway spec types Language and PlaceholderType as plain `int`
// (design §6.5 — request/response bodies carry no enum membership for them), so they aren't part
// of the generated contract. Step 1 reads the real values from dev and asserts the pinned numbers
// in pinned-dev-enums.ts, so drift in either enum fails this test loudly instead of silently mismatching the
// service. Step 2 confirms RetireSmsTemplateVersionRequest's field name the same way: by reading
// what the service itself names in a validation refusal, never by guessing twice.
import { z } from 'zod';
import { toApiResult } from '@qc/platform-testing';
import { test, expect } from '../../../src/shared/fixtures/shared-test';
import { qcKey, qcName } from '../../../src/shared/data/synthetic';
import { SmsTemplatesApi, type SmsTemplateDetail, type SmsTemplateVersion } from '../support/sms-templates-api';
import type { CreateSmsTemplateRequest, RetireSmsTemplateVersionRequest } from '../support/sms-template-request-schemas';
import { Language, PlaceholderType, SmsTemplateVersionStatus } from '../support/pinned-dev-enums';

test('[local] contract: language and placeholder type values seen on dev', async ({ sessions }) => {
  const session = await sessions.for({ tenant: 'primary', role: 'admin' });
  const api = new SmsTemplatesApi(session);

  const catalogueResult = await api.catalogue();
  expect(catalogueResult).toBeSuccess();
  const placeholders = (catalogueResult.data ?? []).flatMap((group) => group.placeholders ?? []);
  const placeholderTypesSeen = placeholders.map((p) => ({ name: p.name, type: p.type }));

  const listResult = await api.list({ pageNumber: 1, pageSize: 20 });
  expect(listResult).toBeSuccess();

  type TwoLanguageTemplate = { id: string; names: SmsTemplateDetail['names']; texts: SmsTemplateVersion['texts'] };
  let twoLanguageTemplate: TwoLanguageTemplate | null = null;
  for (const item of listResult.data?.items ?? []) {
    if (!item.id) continue;
    const detailResult = await api.get(item.id);
    const detail = detailResult.data;
    if (detail && (detail.supportedLanguages ?? []).length === 2) {
      const firstVersion = (detail.versions ?? [])[0];
      twoLanguageTemplate = { id: item.id, names: detail.names, texts: firstVersion?.texts };
      break;
    }
  }

  await test.info().attach('enum-values-seen-on-dev.json', {
    body: JSON.stringify({ placeholderTypesSeen, twoLanguageTemplate }, null, 2),
    contentType: 'application/json',
  });

  // Pinned assertions (observed on dev 2026-11-26; values recorded with their evidence in
  // pinned-dev-enums.ts): drift in either enum now fails loudly instead of mismatching the service silently.
  expect(placeholderTypesSeen).toEqual(
    expect.arrayContaining([
      { name: 'customer_name', type: PlaceholderType.Name },
      { name: 'reference_number', type: PlaceholderType.Reference },
      { name: 'transaction_amount', type: PlaceholderType.Amount },
      { name: 'customer_phone', type: PlaceholderType.Phone },
      { name: 'event_date', type: PlaceholderType.Date },
      { name: 'event_time', type: PlaceholderType.Time },
      { name: 'action_link', type: PlaceholderType.Link },
    ]),
  );

  expect(twoLanguageTemplate).not.toBeNull();
  const languagesSeen = new Set<number>([
    ...(twoLanguageTemplate?.names ?? []).map((n) => n.language).filter((l): l is number => l !== undefined),
    ...(twoLanguageTemplate?.texts ?? []).map((t) => t.language).filter((l): l is number => l !== undefined),
  ]);
  expect(languagesSeen.has(Language.English)).toBe(true);
  expect(languagesSeen.has(Language.Arabic)).toBe(true);
});

test('[local] contract: the retire request field name matches the service (Task 8 Step 2)', async ({ sessions, cleanup, runMeta }) => {
  // Creates, publishes and retires a template, so it runs only on explicit opt-in (controller
  // ruling 2026-11-26); the Phase 1 retire cases exercise the same field on every run.
  test.skip(process.env.QC_PROBES !== '1', 'retire-field probe runs only with QC_PROBES=1');
  const session = await sessions.for({ tenant: 'primary', role: 'admin' });
  const api = new SmsTemplatesApi(session);
  const { runId } = runMeta;

  // Own data only (design §4/§6.7): a template this check creates itself, published once so it
  // has a version retire can act on, then retired in cleanup below — never a pre-existing template.
  const createBody: CreateSmsTemplateRequest = {
    key: qcKey(runId),
    names: [{ language: Language.English, name: qcName(runId, 'retire field check') }],
    tokens: [],
    texts: [{ language: Language.English, text: 'qc automation retire field-name check' }],
    isPriority: false,
    isTargeted: false,
    changeNote: 'qc automation: Task 8 Step 2 retire field-name check',
  };

  const createResult = await api.create(createBody);
  expect(createResult).toBeSuccess();
  const id = createResult.data?.id;
  if (!id) throw new Error('[local] retire field check: create did not return an id');
  // Registered right after create, so it runs even if a later assertion throws: retire every
  // version still published. A draft-only template has no delete route and is left as is.
  cleanup.add(`retire probe template ${createBody.key}`, async () => {
    const read = await api.get(id);
    for (const v of read.data?.versions ?? []) {
      if (v.status === SmsTemplateVersionStatus.Published && typeof v.number === 'number') {
        const r = await api.retire(id, { id, number: v.number });
        if (r.httpStatus < 200 || r.httpStatus >= 300) {
          throw new Error(`retire ${id} v${v.number} -> ${r.httpStatus} (correlation ${r.correlationId ?? 'none'})`);
        }
      }
    }
  });

  const afterCreate = await api.get(id);
  expect(afterCreate).toBeSuccess();
  const draftToken = afterCreate.data?.version;
  if (!draftToken) throw new Error('[local] retire field check: get after create returned no version (If-Match) token');

  const publishResult = await api.publish(id, draftToken);
  expect(publishResult).toBeSuccess();

  const afterPublish = await api.get(id);
  expect(afterPublish).toBeSuccess();
  const currentVersion = afterPublish.data?.currentVersion;
  if (currentVersion === null || currentVersion === undefined) {
    throw new Error('[local] retire field check: template has no currentVersion after publish');
  }

  // test-only: bypass RetireSmsTemplateVersionRequestSchema with session.call directly, so the
  // service's own 400 names the field sms-template-request-schemas.ts must use — never guessed twice.
  const emptyRetireRaw = await session.call('PATCH', `/api/admin/v1/notifications/sms-templates/${id}/retire`, {
    data: {},
  });
  const emptyRetireResult = toApiResult(emptyRetireRaw, z.unknown(), { persona: 'primary.admin', route: 'retire (empty body, test-only)' });
  const fieldName = emptyRetireResult.envelope?.validationList?.[0]?.fieldName ?? null;

  expect(fieldName).not.toBeNull();
  // sms-template-request-schemas.ts's RetireSmsTemplateVersionRequest already names this field; this assertion is the
  // drift guard — if the service ever renames it, this fails loudly instead of silently.
  expect(fieldName?.toLowerCase()).toBe('number');

  // Retire through the typed route and check the outcome; the registered cleanup then finds
  // nothing still published (design §6.7: templates are retired, never deleted).
  const retireBody: RetireSmsTemplateVersionRequest = { id, number: currentVersion };
  const retireResult = await api.retire(id, retireBody);
  expect(retireResult).toBeSuccess();

  const afterRetire = await api.get(id);
  expect(afterRetire).toBeSuccess();
  // Observed on dev: a template whose only version was just retired reads back with an empty
  // `versions` list (it no longer lists any published/active version) rather than keeping the
  // retired entry with a changed `status`.
  const stillPublished = (afterRetire.data?.versions ?? []).some((v) => v.number === currentVersion && v.status === SmsTemplateVersionStatus.Published);
  expect(stillPublished).toBe(false);
});
