# Pending approvals (collected 2026-12-13)

Mohamed asked to collect everything that needs his OK and send it at the end.

1. **Shared-state runs.** May I run these once on dev? They change shared system templates.
   - 24858: saves a draft on a platform system template (text put back after; the draft stays).
   - 18450: switches an inherited system template off and on for tenant-a; creates a tenant replacement.
   - 18562 (web), 22374, 18563 (web) and 25137 (Phase 2): edit / replace a system template.
   - 18834 step 4: retire a version of an inherited system template as tenant-a (should be refused;
     a wrong accept would retire it for everyone).
   - Before any replace-system run: confirm that deleting the tenant's replacement gives the system
     template back to the tenant (not checked yet; review finding).
2. ~~Q8~~ Answered by a probe on our own shared template: `isOn` and `isInheritable`.
3. **Push:** the repo has no remote. Add one, and may I push the branch (not main)?
4. **ADO comments** with the pinned codes: post them from your account? (The Brain is back.)
5. **Correction:** the draft (version 2) on the platform system template `system.password-reset`
   was created on 2026-12-09 by user `00000000-0000-0000-0000-000000000000`, which looks like the
   platform admin account these tests use. It may come from our own earlier work that day, or from
   someone else using that account. It is unpublished; should I leave it, or ask whoever owns it?
7. **Ask dev (contract):** add the `isOn` (switch-inherited) and `isInheritable` (inheritable) body
   fields to the OpenAPI contract. Also: GET of a template the tenant cannot see answers 404 with
   no error code, but switch-inherited answers 404 `SmsTemplateNotFound`. Should GET carry the code too?
8. **Review finding (your choice):** for 3 tests (18694, 18447, 14915) the fixme also skips steps
   that work today. Keep one test per ADO case (current), or split the working steps into extra
   `[local]` tests?
6. **Leftover on tenant-a:** tenant-a has its own replacement of `system.registration-code`
   (made before today's runs; not by today's tests). Leave it, or remove it?
