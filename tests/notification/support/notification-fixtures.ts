// tests/notification/support/notification-fixtures.ts: te-st-34's service-specific fixture layer
// for the SMS Template Editor slice (design §6.7). Extends the shared fixtures
// (runMeta/cleanup/synthetic/qc, in turn extending the platform-testing SDK) with a `persona`
// option, a bound `smsTemplates` client, `apiAs` for a test that needs a second persona, and
// `arrange` — the one place a test creates a qc-keyed template through SmsTemplateBuilder and gets
// retire-based cleanup registered for it, because SMS templates have no delete route (design §7's
// departure from te-st-02 #02-06: templates are retired, not deleted).
import { test as base, expect } from '../../../src/shared/fixtures/shared-test';
import type { Persona } from '../../../src/shared/test-users/catalogue';
import { SmsTemplateBuilder } from './sms-template-builder';
import { SmsTemplatesApi, type SmsTemplateDetail } from './sms-templates-api';
import { SmsTemplateVersionStatus } from './pinned-dev-enums';
import type { ApiResult } from '@qc/platform-testing';

// Version status values are pinned in pinned-dev-enums.ts (observed on dev 2026-11-30): 1 draft,
// 2 published; a retired version drops out of `versions`. Cleanup retires every published one.
const PUBLISHED_VERSION_STATUS = SmsTemplateVersionStatus.Published;

export type ArrangeFixture = {
  draftTemplate(builder?: SmsTemplateBuilder): Promise<SmsTemplateDetail>;
  publishedTemplate(builder?: SmsTemplateBuilder): Promise<SmsTemplateDetail>;
  builder(): SmsTemplateBuilder;
  // Registers the same retire-based cleanup action as arrange's own create helpers, for a test
  // that creates (or replace-systems) a template itself instead of going through draft/published.
  // `api` defaults to the test's own `smsTemplates`; pass the `apiAs` client that created it.
  track(id: string, key: string, api?: SmsTemplatesApi): void;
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

    // Cleanup runs as the persona that created the template (`api`, default: this test's own), so a
    // template made through `apiAs` is not read or deleted with the wrong session. It deletes first
    // (admin-v1 gained the route 2026-12-13); a 404 means it is already gone; any other refusal
    // falls back to retiring every published version, which was the only cleanup before.
    // TODO(Q1): confirm deleting a published qc template (it removes its history) is fine.
    function track(id: string, key: string, api: SmsTemplatesApi = smsTemplates): void {
      cleanup.add(`sms-template ${key}`, async () => {
        const deleted = await api.delete(id);
        // Success needs a parsed envelope: an empty or non-JSON 2xx (proxy page, truncated body)
        // is not proof, so it falls through to the read-back below (Task 1 review).
        const deleteSucceeded =
          deleted.httpStatus >= 200 &&
          deleted.httpStatus < 300 &&
          deleted.envelope !== null &&
          deleted.parseError === null &&
          deleted.data?.success !== false;
        if (deleteSucceeded) {
          testInfo.annotations.push({ type: 'cleanup-deleted', description: `template ${key}` });
          return;
        }

        // Any other answer, a 404 included (it could be a missing route, not a missing template),
        // is checked by reading the template back.
        const detail = await api.get(id);
        if (detail.httpStatus === 404) {
          testInfo.annotations.push({
            type: 'cleanup-gone',
            description: `template ${key}: delete answered ${deleted.httpStatus}, read answered 404`,
          });
          return;
        }
        if (!detail.data) throw cleanupError('cleanup get', detail);

        const published = (detail.data.versions ?? []).filter(
          (version) => version.status === PUBLISHED_VERSION_STATUS && version.number !== undefined,
        );
        if (published.length === 0) {
          throw cleanupError(`cleanup delete refused for draft-only template ${key}`, deleted);
        }

        for (const version of published) {
          const retireResult = await api.retire(id, { id, number: version.number! });
          if (!retireResult.data) throw cleanupError('cleanup retire', retireResult);
        }
        testInfo.annotations.push({
          type: 'cleanup-retired',
          description: `template ${key}: delete answered ${deleted.httpStatus}`,
        });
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
