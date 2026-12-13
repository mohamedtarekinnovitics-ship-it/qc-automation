// tests/notification/ntf-003-templates/sms/sms-template-editor-blocked.web.spec.ts: rest-of-Phase-1
// Task 10 Step 1 — the "blocked" SMS Template Editor web cases (ADO 18563, 14831, 14920, 14824,
// 14822). 18563 and 14831 need the tenant persona (tenant-a inherits platform system/shared
// templates; web-test.ts's own default is the platform admin), so both are scoped under a nested
// `test.describe` with `test.use({ persona: { tenant: 'primary', role: 'admin' } })`.
//
// Probed read-only on dev 2026-12-13 (deleted after, per house rules):
// - an inherited template's editor has both Name and Message fields disabled, and renders neither
//   Save as draft nor Publish at all (not merely disabled) — so 14831 never needs to click Save;
//   the server's own refusal (403 SmsTemplateInherited) is already covered by the API lane's TC
//   22371 (sms-template-editor.api.spec.ts).
// - the editor's whole button set, open on a plain own-level draft, is exactly Cancel / Save as
//   draft / Publish / Parameters — no control named anything like "Auto Translate"/"Translate" or
//   "emoji" exists anywhere in it. That backs the TODO(Q5)/TODO(Q6) fixme reasons below.
import { test, expect } from '../../../web-e2e/web-test';
import { SmsTemplateEditorPage } from '../../../web-e2e/pages/notification/sms/sms-template-editor-page';
import { Toast } from '../../../web-e2e/pages/components/toast';
import { draftFrom } from '../../support/sms-templates-api';
import { englishName, findInherited } from '../../support/sms-template-readers';

test.describe('SMS Template Editor', () => {
  test.describe('tenant persona', () => {
    test.use({ persona: { tenant: 'primary', role: 'admin' } });

    test(
      'SMS Template Editor || Validate a tenant replaces an inherited system template with its own copy',
      // @shared-state: creates a tenant replacement of a system template, which cannot be deleted
      // (design §7, replace-only); excluded from every normal run (do not set
      // QC_INCLUDE_SHARED_STATE). A real body is kept so it is ready whenever Mohamed decides to
      // run it once.
      { tag: ['@regression', '@web', '@shared-state'] },
      async ({ page, smsTemplates, apiAs, arrange }) => {
        const system = await findInherited(smsTemplates, (item) => item.isSystem === true);
        test.skip(!system, 'no inherited system SMS template on tenant-a');
        const systemId = system!.id!;

        const systemDetail = await smsTemplates.get(systemId);
        expect(systemDetail).toBeSuccess();
        const mandatory = systemDetail.data?.mandatoryTokens ?? [];
        const base = draftFrom(systemDetail.data!);

        // Step: "Choose to replace it with the tenant's own copy" — no web control for this
        // exists yet to probe (out of this slice), so the copy itself is made through the API,
        // same as TC 18563's API-lane analog; the editor only then exercises the copy.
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

        const copy = await smsTemplates.get(copyId);
        expect(copy).toBeSuccess();
        expect(copy.data?.isInherited).toBe(false);

        // Step: "Change the copy's message text and click Save as draft" — the copy can be edited.
        const editor = new SmsTemplateEditorPage(page);
        const version = copy.data?.draftVersion ?? copy.data?.currentVersion ?? 1;
        await editor.open(copyId, englishName(copy.data!), version);
        const newText = 'qc automation replaced-copy text';
        await editor.messageInput.fill(newText);
        await editor.saveAsDraft();
        await expect(new Toast(page).success).toBeVisible();

        const after = await smsTemplates.get(copyId);
        expect(after).toBeSuccess();
        expect(after.data?.isInherited).toBe(false);

        // Step: "As the platform author, open the system template; it is unchanged."
        const platformApi = await apiAs({ tenant: 'platform', role: 'admin' });
        const platformSystem = await platformApi.get(systemId);
        expect(platformSystem).toBeSuccess();
        expect(JSON.stringify(platformSystem.data?.versions ?? [])).toBe(JSON.stringify(systemDetail.data?.versions ?? []));
      },
    );

    test(
      'SMS Template Editor || Validate editing an inherited template is refused',
      { tag: ['@regression', '@web', '@error-paths'] },
      async ({ page, smsTemplates }) => {
        const inherited = await findInherited(smsTemplates);
        test.skip(!inherited, 'no inherited SMS template on tenant-a');
        const id = inherited!.id!;

        const before = await smsTemplates.get(id);
        expect(before).toBeSuccess();
        const version = before.data?.draftVersion ?? before.data?.currentVersion ?? 1;

        const editor = new SmsTemplateEditorPage(page);
        await editor.open(id, inherited!.name ?? '', version);
        await editor.messageInput.waitFor({ state: 'visible' });

        // Read-only, by design: the UI itself refuses the edit (both fields disabled, Save as
        // draft/Publish not rendered at all), confirmed by the dev-12-13 probe above. This never
        // clicks Save or Publish — the server's own 403 SmsTemplateInherited refusal is already
        // asserted in the API lane (TC 22371).
        await expect(editor.nameInput).toBeDisabled();
        await expect(editor.messageInput).toBeDisabled();
        await expect(editor.saveAsDraftButton).toHaveCount(0);
        await expect(editor.publishButton).toHaveCount(0);

        const after = await smsTemplates.get(id);
        expect(after).toBeSuccess();
        expect(after.data?.version).toBe(before.data?.version);
      },
    );
  });

  test(
    'SMS Template Editor || Validate Auto Translate, the preview and the placeholder picker fail gracefully when unavailable',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, arrange }) => {
      // TODO(Q5): is Auto Translate in scope at all? Probed read-only on dev 2026-12-13: the
      // editor has no control named "Auto Translate"/"Translate" anywhere (full button list:
      // Cancel, Save as draft, Publish, Parameters). Nothing to simulate a connection failure
      // against, so this cannot be written until Q5 is answered. The preview and placeholder
      // picker already have their own network-failure coverage (sms-template-editor-network.web.spec.ts,
      // sms-template-editor-placeholders.web.spec.ts) and are not retested here.
      test.fixme(true, 'Product gap (Q5): Auto Translate is not built on dev (2026-12-13 probe: no such control exists).');
      const draft = await arrange.draftTemplate();
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft));
      await editor.messageInput.waitFor({ state: 'visible' });
      // Would use each in turn (Auto Translate, preview, placeholder picker) under a simulated
      // offline/500 connection, then again once restored, asserting a clear message each time and
      // that the content already written stays untouched.
    },
  );

  test(
    'SMS Template Editor || Validate the emoji picker',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange }) => {
      // TODO(Q6): case is Unresolved in ADO — no emoji picker is shown in the linked Figma frames
      // or the "(SMS) Ready for Development" canvas. Probed read-only on dev 2026-12-13: no
      // control named anything like "emoji" exists in the editor either (same full button list as
      // Q5's probe above).
      test.fixme(true, 'Unresolved (Q6): no emoji picker in Figma/canvas, and none found on dev (2026-12-13 probe).');
      const draft = await arrange.draftTemplate();
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft));
      await editor.messageInput.waitFor({ state: 'visible' });
      // Would insert an emoji from the picker at the cursor and assert it is shown in the preview.
    },
  );

  test(
    'SMS Template Editor || Validate the preview shows a code placeholder as a placeholder, not masked',
    { tag: ['@regression', '@web', '@security'] },
    async ({ page, arrange }) => {
      // TODO(Q7): case is Unresolved in ADO — G6 (feature 9278 step 4: sensitive placeholders
      // "shown masked") contradicts BR-04 (story 18150: "No placeholder is treated as sensitive";
      // story 9336: every placeholder previews as a placeholder). It is also untestable through
      // the UI as written: otp_code (type 1, pinned-dev-enums.ts) is not offered by the
      // placeholder catalogue (confirmed by TC 22373's BR-02 case in
      // sms-template-editor-placeholders.web.spec.ts — the picker lists Name/Reference/Amount/
      // Phone/Date/Time/Link only), so there is no picker route to it; it could only be declared
      // by hand-crafting the save request below, bypassing the picker the case means to exercise.
      test.fixme(true, 'Unresolved (Q7): G6 vs BR-04 masking conflict, and otp_code is not in the placeholder catalogue.');
      const draft = await arrange.draftTemplate(
        arrange.builder().withTokens([{ name: 'otp_code', type: 1, isRequired: true }]).withText(1, 'Your code is {otp_code}'),
      );
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft));
      await editor.messageInput.waitFor({ state: 'visible' });
      // Would check the preview shows the literal "{otp_code}" as a placeholder: not masked and
      // not replaced by a value.
    },
  );
});
