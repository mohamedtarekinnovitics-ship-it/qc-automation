# Phase 2 scope notes (SMS Template Inheritance & Catalogue)

Collected 2026-12-13 from ADO (area Core-Services\NTF, open test cases). Input for the Phase 2 plan.

## Counts

- 53 cases in total: 24 `SMS Template Catalogue`, 29 `SMS Template Inheritance`.
- 6 are `Pending` (branch level, audit, and 3 `Pending || UI` screens): not automated.
- 2 are `UI ||` screen cases (Templates list 22171, Version history 25170).
- So about 45 cases to automate (API and web).

## Key idea: inheritance on our own data

Most inheritance cases can run on **our own** data instead of the shared system templates:

1. As the platform admin, create a `qc-` template and publish it.
2. Share it with the tenants (`SetSmsTemplateInheritable`, the platform's own template).
3. As tenant-a, the template now shows as inherited: switch it off and on, try to edit it, replace it.
4. Cleanup deletes the tenant's replacement and the platform template.

Only the cases about **system** templates (`system.` keys, e.g. 18474, 19051, 19055, 25137) still
touch shared data and stay `@shared-state`.

Note: while the qc template is shared, tenant-b also sees it in its list. That is our own data, but
other people looking at tenant-b on dev may see a `qc-` template for a few seconds.

## Known blockers from Phase 1

- Bug 5 (the version history breaks its contract) blocks 25172 and 25158 (history: note, author, dates).
- Q8 (the switch-inherited body field is not in the contract) must be answered or probed first
  (18522, 25136, 18446, 18490).
- "Recently sent" rules (18703, 18461, 19050) need a send, which is NTF-001 (not automated yet).

## Case ids

Catalogue: 25171, 22172, 25172, 25163, 25160, 25161, 25168, 25169, 25162, 25167, 25156, 25157,
25165, 25164, 25166, 25159, 25155, 25158, 22171 (UI), 25170 (UI).

Inheritance: 25138, 18522, 25137, 22176, 25136, 25133, 18493, 18702, 19055, 18446, 18490, 18703,
18458, 25135, 19053, 18476, 19050, 18461, 18474, 19051, 18459, 18505, 18475, 19052, 18491, 18492,
18473.

Pending (not automated): 22174, 18520, 18521, 22175, 18523, 19054.
