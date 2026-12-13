# Open questions

Questions the specs and test cases leave open. Each has a `TODO(Qn)` at the place in the code
that depends on it. Answer here (or in the ADO case), then remove the TODO.

| Id | Raised | Where | Question | Default in code |
|----|--------|-------|----------|-----------------|
| Q1 | 2026-12-13 | `tests/notification/support/notification-fixtures.ts` (`track`) | May test cleanup **delete** a qc template the test published? Deleting removes its version history; retiring keeps it. | Delete first; retire only if delete is refused. |
| Q2 | 2026-12-13 | — | Can a placeholder name be anything, or only a catalogue name? **Answered by dev:** any name is accepted (see Bug 3). The 50-character boundary of 24864 is tested. | — |
| Q3 | 2026-12-13 | `sms-template-model.api.spec.ts` (18448) | 18448 tests a send-time language fallback; no admin API reads a template in a user language. Reword as a send case (NTF-001), or keep fixme? | fixme |
| Q8 | 2026-12-13 | `sms-templates-api.ts` (`switchInherited`, `setInheritable`) | The switch-inherited and inheritable bodies are untyped in the contract. Which fields? **Answered by a probe on our own shared template (2026-12-13):** `isOn` and `isInheritable`. Ask dev to add both to the contract. | — |
| Q9 | 2026-12-13 | `sms-template-publish-and-retire.api.spec.ts` (18834) | Dev lets a tenant retire a template's only published version, leaving it with no current version. Allowed, or should it be refused? | not asserted |
| Q4 | 2026-12-13 | `sms-template-editor-rtl.web.spec.ts` | Is the console language saved on the account, or only in the browser? **Answered by a probe:** browser only (cookies `erp_locale`/`erp_dir`), so each test switches it and back. Open part: how to check that a number stays LTR inside RTL text (no DOM hook; not asserted). | — |
| Q5 | 2026-12-13 | `sms-template-editor-blocked.web.spec.ts` (14920) | Auto Translate is not built (no control in the editor on dev). In scope for Phase 1, or later? | fixme |
| Q6 | 2026-12-13 | `sms-template-editor-blocked.web.spec.ts` (14824) | The emoji picker case is Unresolved (not in Figma; no control on dev). Keep, or remove? | fixme |
| Q7 | 2026-12-13 | `sms-template-editor-blocked.web.spec.ts` (14822) | Code placeholder masking: case Unresolved (G6 vs BR-04), and `otp_code` is not in the catalogue. In scope? | fixme |
| Q10 | 2026-12-13 | `sms-template-inheritance.web.spec.ts` (18446, 18490, 18492) | No screen lets a tenant switch an inherited template off or back on (list actions are View / Version history only). Coming, or API-only? | fixme |
| Q11 | 2026-12-13 | `sms-template-inheritance.web.spec.ts` (18491) | No screen lets a tenant even try to change what is shared. Reword as API-only (covered by 25138)? | fixme |
| Q12 | 2026-12-13 | `sms-template-inheritance.web.spec.ts` (18473) | No screen lets the platform stop sharing one template. Coming, or API-only? | fixme |
| Q13 | 2026-12-13 | `sms-template-inheritance.web.spec.ts` (18446, 18458, 18490, 18492, 18473, 18476, 18493) | These need a real SMS send (and a sent-history view) to see which wording was used. Wait for NTF-001 automation? | fixme |
| Q14 | 2026-12-13 | `sms-template-inheritance.web.spec.ts` (18476) | Needs the channel sharing switch from story 18090 (providers epic). Automate with that epic? | fixme |
| Q15 | 2026-12-14 | `sms-template-catalogue-list.web.spec.ts` (25163), `sms-template-inheritance-blocked.web.spec.ts` (25133) | No branch-administrator test account exists (one admin per tenant). Can one be created on dev? | fixme |

## Case mismatches to reword in ADO

Automated to the case's intent against the real API, title kept, `case-mismatch` annotation in the test.

- **18434**: "level Platform" / "another channel" — there is no level or channel field; the level is the console. Run as the same key from the platform console.
- **18430**: `{{code}}` syntax and a `code` token — the API uses `{x}`, and the catalogue has no code placeholder (uses `customer_name`).
- **18437**: `otp_code` (type code) — no code placeholder in the catalogue (uses `customer_name` required, `reference_number` optional).
- **18834**: step 1 retires version 1 while version 2 is current; on dev, publishing version 2 already retired version 1 (F13). Step 2 (a version "in use") has no contract field.
- **18528**: "author B" is the same account (one admin per tenant).
- **22375**: the title says 401; a Bearer request gets an empty 400 (the console uses cookies). No session gets 401; both are checked.
- **14830**: dev hides Save as draft and Publish on an unchanged published version instead of disabling them.
- **14832**: the list has no Status toggle; Retire is in the editor's "More actions" menu.
- **18554**: dev refuses the second tab's publish as a concurrent change, not as "no draft".
- **22146**: the case says "Preferences"; the button is "Parameters".
- **22145**: a system template's picker adds an "Other" tab with its own required tokens (e.g. `otp_code`, type 1 Code). The test allows those; confirm that is intended.
