// tests/notification/ntf-003-templates/sms/sms-template-inheritance-blocked.web.spec.ts: Phase 2 —
// the "SMS Template Inheritance ||" web cases that cannot run on dev today (ADO 18474, 19055,
// 25133, 18461, 18703). Each is mapped and kept as fixme with the reason, so it is ready to write
// once its blocker is gone. Blockers (2026-12-13):
// - no disable / switch control on any screen (ADO note F44; probed: list actions are View /
//   Version history only) — TODO(Q10);
// - they check the wording of a real SMS send, which needs NTF-001 automation — TODO(Q13);
// - 19055 uses replace-system on a real system template, on hold until dev says whether a
//   tenant's replacement can be deleted (pending approvals, item 1);
// - 25133 also needs a branch administrator persona, which the test users catalogue does not have.
import { test } from '../../../web-e2e/web-test';

const NO_DISABLE_CONTROL = 'Blocked: no disable/switch control on any screen yet (ADO F44; TODO(Q10)).';
const NEEDS_SEND = 'Blocked: needs a real SMS send to check the wording (NTF-001; TODO(Q13)).';

test.describe('SMS Template Inheritance', () => {
  test(
    'SMS Template Inheritance || Validate disabling a system template is refused (S6)',
    { tag: ['@regression', '@web', '@error-paths'] },
    async () => {
      // Steps: as tenant-a, try to disable the inherited system sign-in code template → refused,
      // the template stays enabled. The API side is covered by 18450 (model spec).
      test.fixme(true, NO_DISABLE_CONTROL);
    },
  );

  test(
    "SMS Template Inheritance || Validate a system template is replaced with the tenant's own version and the SMS uses it (S6, S7)",
    // @shared-state: replaces a real system template for tenant-a.
    { tag: ['@regression', '@web', '@shared-state'] },
    async () => {
      // Steps: Replace the system sign-in code template with tenant-a's wording, keeping {otp_code}
      // required with the same type; then send a sign-in code SMS and check the wording.
      test.fixme(true, `On hold: replace-system may not be undoable (asked dev 2026-12-13). Also: ${NEEDS_SEND}`);
    },
  );

  test(
    "SMS Template Inheritance || Validate a branch sends with its tenant's template (S10)",
    { tag: ['@regression', '@web'] },
    async () => {
      // Steps: send an SMS for a branch under tenant-a; it uses tenant-a's own template, and there
      // is no template screen at branch level.
      test.fixme(true, `${NEEDS_SEND} Also needs a branch administrator persona (none in the test users catalogue).`);
    },
  );

  test(
    'SMS Template Inheritance || Validate disabling a recently sent inherited template with no own one is refused (S4)',
    { tag: ['@regression', '@web', '@error-paths'] },
    async () => {
      // Steps: tenant-a sent the inherited template recently and has no own one; disabling it is
      // refused and the next SMS still uses the platform wording.
      test.fixme(true, `${NO_DISABLE_CONTROL} ${NEEDS_SEND}`);
    },
  );

  test(
    'SMS Template Inheritance || Validate a tenant that sent the template recently can disable it once its own published template with the same key exists (BR-05)',
    { tag: ['@regression', '@web'] },
    async () => {
      // Steps: with its own published template of the same key, tenant-a disables the inherited one
      // (accepted); tenant-a's SMS uses its own wording, tenant-b's the platform wording.
      test.fixme(true, `${NO_DISABLE_CONTROL} ${NEEDS_SEND}`);
    },
  );
});
