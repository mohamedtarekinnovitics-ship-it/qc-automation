// tests/notification/ntf-003-templates/sms/sms-template-inheritance.api.spec.ts: Phase 2 — the
// "SMS Template Inheritance || [API]" cases. They run on OUR OWN platform template, shared with the
// tenants by arrangeSharedTemplate (shared-template.ts), never on the shared system templates;
// tenant-a is `smsTemplates` (the default persona), tenant-b is the isolation partner. Observed on
// dev 2026-12-13: a tenant setting what is shared gets an empty 403 from the gateway; switching off
// twice is 409 SmsTemplateAlreadySwitchedOff; an unshared template is 404 for tenants.
import { test, expect } from '../../support/notification-fixtures';
import { arrangeSharedTemplate } from '../../support/shared-template';
import { draftFrom } from '../../support/sms-templates-api';
import { findInherited } from '../../support/sms-template-readers';

function caseMismatch(description: string): void {
  test.info().annotations.push({ type: 'case-mismatch', description });
}

test.describe('SMS Template Inheritance', () => {
  test(
    'SMS Template Inheritance || [API] Validate a tenant is refused when changing what is shared (403)',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, apiAs, arrange, cleanup }) => {
      const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup }, undefined, false);
      const refused = await smsTemplates.setInheritable(shared.id, true);
      expect(refused).toBeGatewayRefusal(403);
      const after = await shared.platform.get(shared.id);
      expect(after.data?.isInheritable).toBe(false);
    },
  );

  test(
    'SMS Template Inheritance || [API] Validate SetSmsTemplateInheritable shares and unshares a platform template',
    { tag: ['@regression', '@api'] },
    async ({ smsTemplates, apiAs, arrange, cleanup }) => {
      const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup }, undefined, false);
      // GET answers 404 with no error code (the switch route does name SmsTemplateNotFound).
      expect((await smsTemplates.get(shared.id)).httpStatus).toBe(404);

      expect(await shared.platform.setInheritable(shared.id, true)).toBeSuccess();
      const seen = await smsTemplates.get(shared.id);
      expect(seen).toBeSuccess();
      expect(seen.data?.isInherited).toBe(true);
      expect(seen.data?.isEffectivelyEnabled).toBe(true);

      expect(await shared.platform.setInheritable(shared.id, false)).toBeSuccess();
      expect((await smsTemplates.get(shared.id)).httpStatus).toBe(404);
      expect(await smsTemplates.switchInherited(shared.id, false)).toBeCatalogueError('SmsTemplateNotFound');
    },
  );

  test(
    'SMS Template Inheritance || [API] Validate inherited templates switch off and on for the calling tenant only',
    { tag: ['@regression', '@api'] },
    async ({ smsTemplates, apiAs, arrange, cleanup }) => {
      const tenantB = await apiAs({ tenant: 'isolationPartner', role: 'admin' });
      const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup });

      expect(await smsTemplates.switchInherited(shared.id, false)).toBeSuccess();
      const offForA = await smsTemplates.get(shared.id);
      expect(offForA.data?.isSwitchedOffForCaller).toBe(true);
      expect(offForA.data?.isEffectivelyEnabled).toBe(false);

      const forB = await tenantB.get(shared.id);
      expect(forB).toBeSuccess();
      expect(forB.data?.isSwitchedOffForCaller).toBe(false);
      expect(forB.data?.isEffectivelyEnabled).toBe(true);

      expect(await smsTemplates.switchInherited(shared.id, true)).toBeSuccess();
      const onForA = await smsTemplates.get(shared.id);
      expect(onForA.data?.isSwitchedOffForCaller).toBe(false);
      expect(onForA.data?.isEffectivelyEnabled).toBe(true);
    },
  );

  test(
    'SMS Template Inheritance || [API] Validate SwitchInheritedSmsTemplate switches an inherited template off and on for the calling tenant only',
    { tag: ['@regression', '@api', '@error-paths'] },
    async ({ smsTemplates, apiAs, arrange, cleanup }) => {
      caseMismatch(
        'The case uses an inherited system template; switching a shared system template off would change dev for ' +
          'every tenant-a user, so the test uses our own shared platform template. Also checks that switching off ' +
          'twice is refused (409 SmsTemplateAlreadySwitchedOff).',
      );
      const tenantB = await apiAs({ tenant: 'isolationPartner', role: 'admin' });
      const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup });

      expect(await smsTemplates.switchInherited(shared.id, false)).toBeSuccess();
      expect((await smsTemplates.get(shared.id)).data?.isSwitchedOffForCaller).toBe(true);
      expect((await tenantB.get(shared.id)).data?.isEffectivelyEnabled).toBe(true);
      expect(await smsTemplates.switchInherited(shared.id, false)).toBeCatalogueError('SmsTemplateAlreadySwitchedOff');

      expect(await smsTemplates.switchInherited(shared.id, true)).toBeSuccess();
      const back = await smsTemplates.get(shared.id);
      expect(back.data?.isInherited).toBe(true);
      expect(back.data?.isEffectivelyEnabled).toBe(true);
      expect((await tenantB.get(shared.id)).data?.isEffectivelyEnabled).toBe(true);
      expect((await shared.platform.get(shared.id)).data?.isEffectivelyEnabled).toBe(true);
    },
  );

  test(
    "SMS Template Inheritance || [API] Validate ReplaceSystemSmsTemplate creates the tenant's own replacement",
    // @shared-state: replaces a real system template for tenant-a. Not run until Mohamed approves a
    // one-off run (QC_INCLUDE_SHARED_STATE=1); see docs/findings/2026-12-13-pending-approvals.md.
    { tag: ['@regression', '@api', '@shared-state'] },
    async ({ smsTemplates, arrange, apiAs }) => {
      const system = await findInherited(smsTemplates, (item) => item.isSystem === true);
      test.skip(system === null, 'no inherited system SMS template on tenant-a');
      const systemId = system!.id!;
      const platform = await apiAs({ tenant: 'platform', role: 'admin' });
      const platformBefore = await platform.get(systemId);
      const detail = await smsTemplates.get(systemId);
      expect(detail).toBeSuccess();

      const replace = await smsTemplates.replaceSystem(systemId, {
        id: systemId,
        names: arrange.builder().build().names,
        tokens: (detail.data?.mandatoryTokens ?? []).map((t) => ({ name: t.name ?? '', type: t.type ?? 0, isRequired: true })),
        texts: draftFrom(detail.data!).texts,
      });
      expect(replace).toBeSuccess();
      const copyId = replace.data!.id!;
      arrange.track(copyId, system!.key ?? systemId);

      const copy = await smsTemplates.get(copyId);
      expect(copy.data?.isInherited).toBe(false);
      expect(copy.data?.currentVersion).toBe(1);
      const platformAfter = await platform.get(systemId);
      expect(JSON.stringify(platformAfter.data?.versions)).toBe(JSON.stringify(platformBefore.data?.versions));
    },
  );
});
