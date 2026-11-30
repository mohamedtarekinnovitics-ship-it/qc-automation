// tests/notification/notification-test.ts: te-st-34's service-specific fixture layer for the SMS
// Template Editor slice (design §6.7). Extends the shared fixtures (runMeta/cleanup/synthetic/qc,
// in turn extending the platform-testing SDK) with a `persona` option, a bound `smsTemplates`
// client, `apiAs` for a test that needs a second persona, and `arrange` — the one place a test
// creates a qc-keyed template through SmsTemplateBuilder and gets retire-based cleanup registered
// for it, because SMS templates have no delete route (design §7's departure from te-st-02 #02-06:
// templates are retired, not deleted).
import { test as base, expect } from '../../src/shared/fixtures/shared-test';
import type { Persona } from '../../src/shared/test-users/catalogue';
import { SmsTemplateBuilder } from './builders/sms-template-builder';
import { SmsTemplatesApi, type SmsTemplateDetail } from './api/sms-templates-api';
import type { ApiResult } from '@qc/platform-testing';

// Observed on dev 2026-11-30 (Task 9 Step 4, debugged live): a freshly created template's only
// version reads back `status: 1` (draft); after `publish`, the same version reads back `status:
// 2`; after `retire`, the version disappears from `versions` entirely rather than keeping a
// third status value (matches contract/enums.spec.ts's Task 8 note that a retired template's
// `versions` comes back empty). The Gateway spec types `status` as a plain `int` with no enum
// membership (design §6.5), so there is nothing to import from contract/enums.ts — this stays a
// local, commented constant rather than a second, undocumented guess. *Correction:* an earlier
// draft of this file took enums.spec.ts's `v.status === 1` (used there only to assert "not still
// published" after a retire) to mean 1 is the published status; the live create→publish→get
// sequence above shows 1 is draft and 2 is published — using 1 here would have silently skipped
// retiring every published template this fixture creates.
const PUBLISHED_VERSION_STATUS = 2;

export type ArrangeFixture = {
  draftTemplate(builder?: SmsTemplateBuilder): Promise<SmsTemplateDetail>;
  publishedTemplate(builder?: SmsTemplateBuilder): Promise<SmsTemplateDetail>;
  builder(): SmsTemplateBuilder;
  // Registers the same retire-based cleanup action as arrange's own create helpers, for a test
  // that creates (or replace-systems) a template itself instead of going through draft/published.
  track(id: string, key: string): void;
};

export type NotificationTestFixtures = {
  persona: Persona;
  smsTemplates: SmsTemplatesApi;
  apiAs(p: Persona): Promise<SmsTemplatesApi>;
  arrange: ArrangeFixture;
};

// Cleanup actions throw only sanitized, short errors — status, route and correlation id, never a
// response body (carry-forward from the Task 7 review).
function cleanupError(
  step: string,
  result: Pick<ApiResult<unknown>, 'httpStatus' | 'route' | 'correlationId'>,
): Error {
  return new Error(
    `${step} failed: status=${result.httpStatus} route=${result.route ?? '(none)'} correlationId=${result.correlationId ?? '(none)'}`,
  );
}

export const test = base.extend<NotificationTestFixtures>({
  // *Our call:* the default persona never sets isInheritable and never touches another tenant's
  // or another test's templates, so a test that doesn't override this stays single-tenant.
  persona: [{ tenant: 'primary', role: 'admin' }, { option: true }],

  smsTemplates: async ({ sessions, persona }, use) => {
    const session = await sessions.for(persona);
    await use(new SmsTemplatesApi(session));
  },

  apiAs: async ({ sessions }, use) => {
    await use(async (p: Persona) => new SmsTemplatesApi(await sessions.for(p)));
  },

  arrange: async ({ smsTemplates, runMeta, cleanup }, use, testInfo) => {
    function builder(): SmsTemplateBuilder {
      return new SmsTemplateBuilder(runMeta.runId);
    }

    function track(id: string, key: string): void {
      cleanup.add(`sms-template ${key}`, async () => {
        const detail = await smsTemplates.get(id);
        if (!detail.data) throw cleanupError('cleanup get', detail);

        const published = (detail.data.versions ?? []).filter(
          (version) => version.status === PUBLISHED_VERSION_STATUS && version.number !== undefined,
        );

        // A draft-only template has no delete route and nothing published to retire; recorded as
        // evidence instead of a no-op "success" so the report says why nothing happened.
        if (published.length === 0) {
          testInfo.annotations.push({
            type: 'cleanup-skipped',
            description: `draft-only template ${key}: no delete route`,
          });
          return;
        }

        for (const version of published) {
          const retireResult = await smsTemplates.retire(id, { id, number: version.number! });
          if (!retireResult.data) throw cleanupError('cleanup retire', retireResult);
        }
      });
    }

    // Registers cleanup right after create succeeds, before get/publish and their assertions, so
    // a failed get/publish below still leaves a cleanup entry (carry-forward from the Task 7
    // review: an early Task 8 run leaked a template exactly this way).
    async function createTracked(templateBuilder?: SmsTemplateBuilder): Promise<{ id: string; key: string }> {
      const request = (templateBuilder ?? builder()).build();
      const createResult = await smsTemplates.create(request);
      expect(createResult, `arrange: create failed for template ${request.key}`).toBeSuccess();

      const id = createResult.data?.id;
      if (!id) throw new Error(`arrange: create succeeded but returned no id for template ${request.key}`);

      track(id, request.key);
      return { id, key: request.key };
    }

    async function draftTemplate(templateBuilder?: SmsTemplateBuilder): Promise<SmsTemplateDetail> {
      const { id } = await createTracked(templateBuilder);

      const getResult = await smsTemplates.get(id);
      expect(getResult, `arrange: get failed for template ${id}`).toBeSuccess();
      return getResult.data!;
    }

    async function publishedTemplate(templateBuilder?: SmsTemplateBuilder): Promise<SmsTemplateDetail> {
      const { id } = await createTracked(templateBuilder);

      const afterCreate = await smsTemplates.get(id);
      expect(afterCreate, `arrange: get after create failed for template ${id}`).toBeSuccess();
      const version = afterCreate.data?.version;
      if (!version) throw new Error(`arrange: no version (If-Match) token for template ${id}`);

      const publishResult = await smsTemplates.publish(id, version);
      expect(publishResult, `arrange: publish failed for template ${id}`).toBeSuccess();

      const afterPublish = await smsTemplates.get(id);
      expect(afterPublish, `arrange: get after publish failed for template ${id}`).toBeSuccess();
      return afterPublish.data!;
    }

    await use({ draftTemplate, publishedTemplate, builder, track });
  },
});

export { expect };
