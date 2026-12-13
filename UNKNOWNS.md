# Open questions

Questions the specs and test cases leave open. Each has a `TODO(Qn)` at the place in the code
that depends on it. Answer here (or in the ADO case), then remove the TODO.

| Id | Raised | Where | Question | Default in code |
|----|--------|-------|----------|-----------------|
| Q1 | 2026-12-13 | `tests/notification/support/notification-fixtures.ts` (`track`) | May test cleanup **delete** a qc template the test published? Deleting removes its version history; retiring keeps it. | Delete first; retire only if delete is refused. |
| Q2 | 2026-12-13 | — | Can a placeholder name be anything, or only a catalogue name? **Answered by dev:** any name is accepted (see Bug 3). The 50-character boundary of 24864 is tested. | — |

## Case mismatches to reword in ADO

Automated to the case's intent against the real API, title kept, `case-mismatch` annotation in the test.

- **18434**: "level Platform" / "another channel" — there is no level or channel field; the level is the console. Run as the same key from the platform console.
- **18430**: `{{code}}` syntax and a `code` token — the API uses `{x}`, and the catalogue has no code placeholder (uses `customer_name`).
- **18437**: `otp_code` (type code) — no code placeholder in the catalogue (uses `customer_name` required, `reference_number` optional).
