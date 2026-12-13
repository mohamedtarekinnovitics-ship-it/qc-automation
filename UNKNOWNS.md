# Open questions

Questions the specs and test cases leave open. Each has a `TODO(Qn)` at the place in the code
that depends on it. Answer here (or in the ADO case), then remove the TODO.

| Id | Raised | Where | Question | Default in code |
|----|--------|-------|----------|-----------------|
| Q1 | 2026-12-13 | `tests/notification/support/notification-fixtures.ts` (`track`) | May test cleanup **delete** a qc template the test published? Deleting removes its version history; retiring keeps it. | Delete first; retire only if delete is refused. |
| Q2 | 2026-12-13 | — | Can a placeholder name be anything, or only a catalogue name? **Answered by dev:** any name is accepted (see Bug 3). The 50-character boundary of 24864 is tested. | — |
| Q3 | 2026-12-13 | `sms-template-model.api.spec.ts` (18448) | 18448 tests a send-time language fallback; no admin API reads a template in a user language. Reword as a send case (NTF-001), or keep fixme? | fixme |
| Q8 | 2026-12-13 | `sms-templates-api.ts` (`switchInheritedRaw`) | The switch-inherited body is untyped in the contract. Which field switches off/on? | `isSwitchedOff` (guess; test is @shared-state, not run) |

## Case mismatches to reword in ADO

Automated to the case's intent against the real API, title kept, `case-mismatch` annotation in the test.

- **18434**: "level Platform" / "another channel" — there is no level or channel field; the level is the console. Run as the same key from the platform console.
- **18430**: `{{code}}` syntax and a `code` token — the API uses `{x}`, and the catalogue has no code placeholder (uses `customer_name`).
- **18437**: `otp_code` (type code) — no code placeholder in the catalogue (uses `customer_name` required, `reference_number` optional).
