# Notification SMS automation: coverage (2026-12-14)

Source: the full run of `notification-api` + `web-e2e-chromium` + `unit`, counted with
`node scripts/coverage-report.js <report.json>`. Re-runs of tests hit by dev outages (the
"couldn't load this workspace's settings" page, 400/500 on a plain GET) are counted as passes
only after they passed on their own.

## Mapped Azure DevOps cases

| Group | Mapped | Pass | Fixme (product bug / blocked) | @shared-state (not in the default run) |
| --- | --- | --- | --- | --- |
| Phase 1 (editor, model, versioning, publish/retire) | 71 | 49 | 15 | 7 |
| Phase 2 (catalogue, inheritance, Arabic) | 47 | 22 | 19 | 6 |
| **Total** | **118** | **71** | **34** | **13** |

- Every mapped case has a test with its exact ADO title (`npm run meta` passes).
- **Fixme** tests assert what the case says and stop at the product bug or the blocker. Their
  working steps run as extra `[local]` tests (14915, 14916, 18694, 18447, 25158, 25170).
- **@shared-state** cases change shared data (system templates). They run only on request:
  `node scripts/run-shared-state.js <filter>`.
  - Phase 1: 22371, 22374, 18562, 24858, 18450, 18834, 18563.
  - Phase 2: 25137, 18493, 18475, 25135, 19055, 19052.
  - 22371, 24858 and 18562 passed in the approved one-off run (2026-12-13). The replace tests wait
    for dev's answer (pending approvals, item 1).

## Against all open NTF cases

About 1,555 Notification (NTF) test cases are open in ADO (counted 2026-12-13). The 118 automated
cases are about 7.6% of them. The scope so far is the SMS template epic (NTF-003, SMS channel),
API and web.

## Why the fixme cases stop

- Product bugs: Bugs 1 to 9 and bug 25067 (see `2026-12-13-sms-template-editor-findings.md`).
- Blocked: no UI for switching inherited templates, tenant sharing or platform unsharing (Q10 to
  Q12), a real SMS send (Q13), channel sharing (Q14), no branch-admin account (Q15). See
  `UNKNOWNS.md`.

## Checks run

- `npm run typecheck`: clean.
- `unit`: 24 pass.
- `npm run meta`: passes (118 cases).
- `node scripts/leak-check.js`: no password value in any tracked file.
