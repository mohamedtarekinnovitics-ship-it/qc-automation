// tests/notification/ntf-003-templates/sms/sms-template-inheritance.web.spec.ts: Group C — the
// "SMS Template Inheritance ||" web cases (ADO 18446, 18458, 18459, 18490, 18491, 18492, 18493,
// 18702, 18473, 18476, 18475, 25135). Every case runs on OUR OWN data: arrangeSharedTemplate
// (shared-template.ts) makes the platform create, publish and share a qc template, so tenant-a
// (and tenant-b) inherit it, instead of running against the shared system templates.
//
// Probed read-only on dev 2026-12-13 (_probe-c-inheritance.web.spec.ts, deleted after use):
// - a tenant's own templates-list row for an inherited qc template reads "Inherited, Shared" in its
//   Source/Status cells; its Actions cell holds only "View template: <name>" / "Version history:
//   <name>" — no switch-off/switch-on/disable control anywhere. This matches the ADO comments
//   ("no inherited marking..., no switch off or switch on"; "no switch-on control exists on any
//   screen yet (F44)") on the Unresolved cases below.
// - the platform's own row for its shared template reads "Own, Shared"; its Actions cell holds only
//   "Edit template" / "Version history" — no "stop sharing"/flow-down control either, confirming the
//   ADO notes that no screen sets or shows the sharing setting for any case to click.
// - a tenant CAN create its own template with the same key as a template it inherits (200, no key
//   collision enforced across levels) — this backs 18446/18492's "own template with the same key".
//
// TODO(Q10): no UI control exists for a tenant to disable or re-enable an inherited template
// (confirmed above). Needed by 18446, 18490, 18492.
// TODO(Q11): no UI route exists for a tenant to even attempt changing what is shared (confirmed
// above). Needed by 18491.
// TODO(Q12): no UI route exists for the platform to stop sharing one template on its own
// (confirmed above: Edit/Version history only). Needed by 18473.
// TODO(Q13): several cases need an actual SMS send (and, for 18458, its sent-history record on
// the dashboard) to verify which template's wording was used; no send route or sent-history screen
// exists in this slice. Needed by 18446, 18458, 18490, 18492, 18473, 18476, 18493.
// TODO(Q14): 18476 also needs the channel sharing switch from story 18090 (the providers epic),
// a different screen outside the SMS Template Editor/List this slice automates.
import { test, expect } from '../../../web-e2e/web-test';
import { SmsTemplatesListPage } from '../../../web-e2e/pages/notification/sms/sms-templates-list-page';
import { SmsTemplateEditorPage } from '../../../web-e2e/pages/notification/sms/sms-template-editor-page';
import { arrangeSharedTemplate } from '../../support/shared-template';
import { draftFrom } from '../../support/sms-templates-api';
import { englishName, findInherited } from '../../support/sms-template-readers';

test.describe('SMS Template Inheritance', () => {
  test.describe('tenant persona', () => {
    test.use({ persona: { tenant: 'primary', role: 'admin' } });

    test(
      'SMS Template Inheritance || Validate editing an inherited template is refused (S3)',
      { tag: ['@regression', '@web', '@error-paths'] },
      async ({ page, apiAs, arrange, cleanup, smsTemplates }) => {
        const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup });
        const before = await smsTemplates.get(shared.id);
        expect(before).toBeSuccess();
        const version = before.data?.draftVersion ?? before.data?.currentVersion ?? 1;
        const name = englishName(shared.detail);

        const editor = new SmsTemplateEditorPage(page);
        await editor.open(shared.id, name, version);
        await editor.messageInput.waitFor({ state: 'visible' });

        // Read-only, by design (same facts as TC 14831's analogue in
        // sms-template-editor-blocked.web.spec.ts): both fields disabled, Save as draft/Publish not
        // rendered at all. Never clicks Save or Publish.
        await expect(editor.nameInput).toBeDisabled();
        await expect(editor.messageInput).toBeDisabled();
        await expect(editor.saveAsDraftButton).toHaveCount(0);
        await expect(editor.publishButton).toHaveCount(0);

        // Close and reopen: content and inherited state are unchanged.
        await editor.open(shared.id, name, version);
        await expect(editor.messageInput).toBeDisabled();

        const after = await smsTemplates.get(shared.id);
        expect(after).toBeSuccess();
        expect(after.data?.version).toBe(before.data?.version);
        expect(after.data?.isInherited).toBe(true);
      },
    );

    test(
      'SMS Template Inheritance || Validate a platform template that is not shared is hidden from tenants (BR-01)',
      { tag: ['@regression', '@web'] },
      async ({ page, apiAs, arrange, cleanup }) => {
        const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup }, undefined, false);
        const name = englishName(shared.detail);
        const list = new SmsTemplatesListPage(page);

        // Not shared yet: absent for the tenant, not shown disabled or greyed out.
        await list.goto();
        await expect(await list.search(name)).toHaveCount(0);

        // Case-mismatch: no console screen shares or unshares a single template (probed
        // 2026-12-13: the platform row's own Actions are Edit template/Version history only). The
        // platform does it through the API, same as arrangeSharedTemplate; the list verifies the
        // visible effect, which is the point of this case.
        test.info().annotations.push({
          type: 'case-mismatch',
          description:
            'No screen shares or unshares a template (probed 2026-12-13: the platform row actions are ' +
            'Edit template/Version history only). The platform shares/unshares through the API; the list ' +
            'verifies the visible effect.',
        });

        expect(await shared.platform.setInheritable(shared.id, true)).toBeSuccess();
        await list.goto();
        const sharedRow = await list.search(name);
        await expect(sharedRow).toBeVisible();
        await expect(sharedRow).toContainText('Inherited');
        await expect(sharedRow).toContainText('Shared');

        expect(await shared.platform.setInheritable(shared.id, false)).toBeSuccess();
        await list.goto();
        await expect(await list.search(name)).toHaveCount(0);

        expect(await shared.platform.setInheritable(shared.id, true)).toBeSuccess();
        await list.goto();
        await expect(await list.search(name)).toBeVisible();
      },
    );
  });

  test(
    'SMS Template Inheritance || Validate a tenant disables an inherited template and publishes its own; others unaffected (S1)',
    { tag: ['@regression', '@web'] },
    async ({ apiAs, arrange, cleanup }) => {
      test.fixme(
        true,
        'Unresolved (ADO comment 2026-11-05): no inherited marking or switch off/on control exists on the ' +
          "templates list (confirmed by probe 2026-12-13 — a tenant's row actions are View template/Version " +
          'history only). The case also needs an actual SMS send to the Tenant A and Tenant B test users ' +
          '(TODO Q13), which is out of this slice.',
      );
      const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup });
      // Would disable the inherited template from the list (no such control exists), then create a
      // tenant-A template with the same key, publish it, and trigger a welcome SMS for tenant-A and
      // tenant-B to confirm each uses the right wording.
      void shared;
    },
  );

  test(
    "SMS Template Inheritance || Validate a tenant that took no action uses the inherited template (S2)",
    { tag: ['@regression', '@web'] },
    async ({ apiAs, arrange, cleanup }) => {
      test.fixme(
        true,
        'TODO(Q13): needs an actual SMS send to the Tenant A test user, then opening that sent SMS’s ' +
          'record on the dashboard to see which template level it came from; no send route or sent-history ' +
          'screen exists in this slice.',
      );
      const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup });
      // Would trigger a welcome SMS for the Tenant A test user, then open its sent-history record and
      // assert it names the platform level.
      void shared;
    },
  );

  test(
    'SMS Template Inheritance || Validate a tenant switches a disabled inherited template back on (S9)',
    { tag: ['@regression', '@web'] },
    async ({ apiAs, arrange, cleanup }) => {
      test.fixme(
        true,
        'Unresolved (ADO comment, F44): no switch-on control exists on any screen yet (confirmed by probe ' +
          "2026-12-13 — a tenant's row actions are View template/Version history only). The case also needs " +
          'an actual SMS send to the Tenant A test user (TODO Q13).',
      );
      const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup });
      // Would switch the inherited template off, then back on (no such control exists), then trigger a
      // welcome SMS for the Tenant A test user to confirm the inherited wording is used again.
      void shared;
    },
  );

  test(
    'SMS Template Inheritance || Validate only the platform can change what is shared',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ apiAs, arrange, cleanup }) => {
      test.fixme(
        true,
        'Unresolved (ADO comment, F44): no screen sets or shows the flow-down (sharing) setting for a tenant ' +
          'to even attempt changing in the first place (confirmed by probe 2026-12-13 — a tenant’s row ' +
          'actions are View template/Version history only, and the inherited template’s own editor has no ' +
          'sharing control). TODO(Q11): nothing to click; the API-level 403 refusal is already covered by ' +
          'the API lane.',
      );
      const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup });
      // Would, as Tenant A, try to change the inherited template's flow-down/sharing setting (no such
      // control exists), then reload and confirm it is unchanged.
      void shared;
    },
  );

  test(
    'SMS Template Inheritance || Validate switched back on while an own template exists, the own one is used first',
    { tag: ['@regression', '@web'] },
    async ({ apiAs, arrange, cleanup }) => {
      test.fixme(
        true,
        'Unresolved (ADO comment, F44): depends on the same switch-on control as the "switches a disabled ' +
          'inherited template back on" case, which has no screen yet (confirmed by probe 2026-12-13). The case ' +
          'also needs an actual SMS send to the Tenant A test user to see which wording wins (TODO Q13).',
      );
      const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup });
      const tenant = await apiAs({ tenant: 'primary', role: 'admin' });
      const ownRequest = arrange.builder().withKey(shared.key).build();
      // Probed 2026-12-13: a tenant can create its own template with the same key as one it
      // inherits (200, no cross-level key collision enforced) — this is how the precondition's "own
      // published template with that key" would be built.
      void ownRequest;
      void tenant;
      // Would switch the disabled inherited template back on (no such control exists), then trigger
      // a welcome SMS for the Tenant A test user and confirm it uses Tenant A's own wording, not the
      // inherited platform wording.
      void shared;
    },
  );

  test(
    "SMS Template Inheritance || Validate a new platform version does not change a tenant's replacement",
    // @shared-state: step 2 publishes a new version of a real, shared system template (whatever
    // tenant-a's own replacement is built from) — the same irreversibility concern as replace-system
    // (design §7), so this stays out of every normal run alongside 18475/25135/22371/22374/18562.
    { tag: ['@regression', '@web', '@shared-state'] },
    async ({ smsTemplates, apiAs }) => {
      test.fixme(
        true,
        'On hold: publishing a new version of a real system template is not easily undoable (same hold as ' +
          'replace-system, asked dev 2026-12-13). The case also needs an actual SMS send to the Tenant A test ' +
          'user (TODO Q13).',
      );
      const system = await findInherited(smsTemplates, (item) => item.isSystem === true);
      test.skip(!system, 'no inherited system SMS template on tenant-a');
      const systemId = system!.id!;
      const platform = await apiAs({ tenant: 'platform', role: 'admin' });
      const detail = await platform.get(systemId);
      expect(detail).toBeSuccess();
      // Would publish a new draft of the platform system template with different wording, then open
      // Tenant A's existing replacement of the same key and confirm its wording/version is unchanged,
      // then trigger a sign-in code SMS for the Tenant A test user to confirm it still uses the
      // replacement.
    },
  );

  test(
    'SMS Template Inheritance || Validate the platform cannot stop sharing a template tenants still need (S5)',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ apiAs, arrange, cleanup }) => {
      test.fixme(
        true,
        'Unresolved (ADO comment 2026-11-05): the API has SetSmsTemplateInheritable, but no screen sets it for ' +
          'a single template (confirmed by probe 2026-12-13 — the platform row actions are Edit template/' +
          'Version history only). TODO(Q12): nothing to click. The precondition also needs two tenants to ' +
          'have actually sent the template within the sent-history period (TODO Q13), which this slice has ' +
          'no route to simulate.',
      );
      const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup });
      // Would, as the platform administrator, try to stop sharing the welcome template while two
      // tenants still send it and own no replacement (no such control exists), then reload and confirm
      // it is still shared, then trigger a welcome SMS for the Tenant A test user.
      void shared;
    },
  );

  test(
    'SMS Template Inheritance || Validate channel sharing off makes inherited templates read-only (S8)',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ apiAs, arrange, cleanup }) => {
      test.fixme(
        true,
        'Unresolved (ADO comment 2026-11-05): no frame shows the read-only state for a tenant when the ' +
          'platform switches channel sharing off, and the channel sharing switch itself (story 18090) is a ' +
          "different epic's screen outside this slice (TODO Q14). The case also needs an actual SMS send " +
          'to the Tenant A test user (TODO Q13).',
      );
      const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup });
      // Would, with SMS sharing switched off for the whole channel (story 18090's control), open the
      // inherited welcome template and confirm it is read-only, then trigger a sign-in code SMS for
      // the Tenant A test user and confirm the system template still reaches them.
      void shared;
    },
  );

  test(
    'SMS Template Inheritance || Validate making a required placeholder optional in a replacement is refused (S7)',
    // @shared-state: replaces a real system template for tenant-a (design §7); on hold alongside
    // 18475/25135's API-lane analogues and the other replace-system cases.
    { tag: ['@regression', '@web', '@shared-state', '@error-paths'] },
    async ({ smsTemplates, arrange }) => {
      test.fixme(true, 'On hold: replace-system may not be undoable (asked dev 2026-12-13).');
      const system = await findInherited(smsTemplates, (item) => item.isSystem === true);
      test.skip(!system, 'no inherited system SMS template on tenant-a');
      const systemId = system!.id!;
      const detail = await smsTemplates.get(systemId);
      expect(detail).toBeSuccess();
      const mandatory = detail.data?.mandatoryTokens ?? [];
      const base = draftFrom(detail.data!);

      const optionalTokens = mandatory.map((t) => ({ name: t.name ?? '', type: t.type ?? 0, isRequired: false }));
      const replace = await smsTemplates.replaceSystem(systemId, {
        id: systemId,
        names: arrange.builder().build().names,
        tokens: optionalTokens,
        texts: base.texts,
      });
      expect(replace.httpStatus).toBe(400);
      expect(replace.data?.id).toBeUndefined();
    },
  );

  test(
    "SMS Template Inheritance || Validate changing a required placeholder's type in a replacement is refused (S7)",
    // @shared-state: see the "making a required placeholder optional" case above — same hold.
    { tag: ['@regression', '@web', '@shared-state', '@error-paths'] },
    async ({ smsTemplates, arrange }) => {
      test.fixme(true, 'On hold: replace-system may not be undoable (asked dev 2026-12-13).');
      const system = await findInherited(smsTemplates, (item) => item.isSystem === true);
      test.skip(!system, 'no inherited system SMS template on tenant-a');
      const systemId = system!.id!;
      const detail = await smsTemplates.get(systemId);
      expect(detail).toBeSuccess();
      const mandatory = detail.data?.mandatoryTokens ?? [];
      const base = draftFrom(detail.data!);

      const retypedTokens = mandatory.map((t) => ({ name: t.name ?? '', type: (t.type ?? 0) + 1, isRequired: true }));
      const replace = await smsTemplates.replaceSystem(systemId, {
        id: systemId,
        names: arrange.builder().build().names,
        tokens: retypedTokens,
        texts: base.texts,
      });
      expect(replace.httpStatus).toBe(400);
      expect(replace.data?.id).toBeUndefined();
    },
  );
});
