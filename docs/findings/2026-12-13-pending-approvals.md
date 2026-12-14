# Pending approvals (collected 2026-12-13)

Mohamed asked to collect everything that needs his OK in this one file.

## Answered

- **1. Shared-state runs: yes.** Run once with `node scripts/run-shared-state.js`.
  Done: 22371, 24858 and 18562 pass (18562 needed a fix: a system template must keep its required
  placeholders; the test now puts the text back). 18834 step 4 did not run (the case is fixme, Bug 5).
- **7. Split fixme cases: split.** Done: three `[local]` tests for 18694, 18447 and 14915 pass.
- **Q8:** answered by a probe on our own shared template: `isOn` and `isInheritable`.

## Still open

1. **Replace tests (22374, 18563, 25137, 18450): run them or not?** Each one makes tenant-a's own
   replacement of a real system template. The contract does not say whether deleting that
   replacement gives the system template back to the tenant, and I cannot check without making
   one. If it cannot be undone, it stays on dev for every tenant-a user.
   **Decision (Mohamed): ask dev first.** Question for dev: "Can a tenant's replacement of a system
   SMS template be deleted, and does the tenant then get the system template back?"
2. **Push: yes, but I need the remote URL.** Which Azure DevOps repo should the branch go to?
   I will push only `feature/notification-sms-automation`, never main.
3. **ADO comments** with the pinned codes: post them from your account?
4. **Draft on `system.password-reset`:** version 2 (unpublished) was created on 2026-12-09 by user
   `00000000-0000-0000-0000-000000000000`, which looks like the platform admin these tests use.
   Today's tests only change its text and put it back. Leave it, or ask whoever owns it?
5. **Leftover on tenant-a:** its own replacement of `system.registration-code` (made before today).
   Leave it, or remove it?
6. **Ask dev (contract):** add the `isOn` and `isInheritable` body fields to the OpenAPI contract.
   Also: GET of a template the tenant cannot see answers 404 with no error code, while
   switch-inherited answers 404 `SmsTemplateNotFound`. Should GET carry the code too?
7. **New bugs to file in ADO (2026-12-14), from your account?**
   - Bug 8: a 500 on save shows the server's `responseMessage` in the toast (TC 14916).
   - Bug 9: the catalogue list opened offline shows no error and no Retry (TC 25166).
   - Bug 25067 still reproduces: no author on a version card (TC 25158, 25170). Comment on 25067?
8. **Ask dev or product:** in Arabic the list's name search looks only at the Arabic name. Should
   it match the English name too? (Seen with TC 25165; the test now searches by key.)

Asked again on 2026-12-14 before Mohamed went to sleep; until answered, every item is treated as
"no" (Mohamed: "only working on script only").
