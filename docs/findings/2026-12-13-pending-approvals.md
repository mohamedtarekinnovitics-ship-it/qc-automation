# Pending approvals (collected 2026-12-13, during the 3-hour run)

Mohamed asked to collect everything that needs his OK and send it at the end.

1. **Shared-state runs.** May I run these once on dev? They change shared system templates.
   - 24858: saves a draft on a platform system template (text put back after; the draft stays).
   - 18450: switches an inherited system template off and on for tenant-a; creates a tenant replacement.
   - 18562 (web) and 22374: edit / replace a system template.
   - 18834 step 4: retire a version of an inherited system template as tenant-a (should be refused;
     a wrong accept would retire it for everyone).
2. **Q8:** the switch-inherited body field is not in the contract. I guessed `isSwitchedOff`. Ask dev?
3. **Push:** the repo has no remote. Add one, and may I push the branch (not main)?
4. **ADO comments** with the pinned codes: post them from your account? (The Brain MCP is down.)
5. **FYI, not mine:** the platform system template `system.password-reset` already has an unpublished
   draft (version 2) that someone else saved. My tests only read it.
