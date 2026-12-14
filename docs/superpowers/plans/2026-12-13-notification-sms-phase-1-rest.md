# Notification SMS: rest of Phase 1 (Model, Versioning, Publish and Retire [API]; Editor web) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Automate the rest of the Phase 1 SMS cases against dev: 16 `SMS Template Model || [API]`, 2 `SMS Template Versioning || [API]`, 2 `SMS Template Publish and Retire || [API]`, TC 22375, and the 28 non-Ready `SMS Template Editor ||` web cases.

**Architecture:** The same as the Phase 0/1 plan: arrange through `arrange` and `SmsTemplatesApi`, act through the API or the page, cross-check through the API, assert on status/code/`validationList`, never on copy. New: cleanup deletes before it retires, a raw request path for negative bodies the strict request schemas refuse, shared read helpers, and page objects for the placeholder picker, the publish controls, the app language switch and the offline/error states.

**Tech Stack:** Playwright Test 1.65.1, TypeScript 7.0.2, Node 24, zod 4.6.7, orval 8.49.0 (unchanged; no new dependency).

**Spec:** `docs/superpowers/specs/2026-11-22-notification-sms-automation-design.md` (§8 Phase 1). Case steps: re-read 2026-12-13, condensed in the scratchpad file `phase1-rest-cases.md`. Read each case in ADO again before its task if that file is gone.

**Scope decisions (Mohamed, 2026-12-13):**
- Cases with the ADO **tag** `Pending` (but no `Pending ||` title) **are automated**.
- A case whose steps do not match the contract is automated **to its intent against the real API**, keeping the ADO title verbatim, with a `case-mismatch` annotation, and listed in `UNKNOWNS.md` for rewording.
- Web: built features now, network failures (simulated with Playwright routing/offline), Arabic (RTL) cases, and blocked cases written as explicit skips.
- A dev answer that contradicts the case is a product bug: assert the case, `test.fixme(true, 'Product bug (dev <date>): …')`, and add it to `docs/findings/`.

## Global Constraints

Everything in the Phase 0/1 plan's Global Constraints still applies (dev only, `QC_PWD_*` only from env, `X-CSRF: 1` + `Origin`, test name = exact ADO title, `[local]` prefix otherwise, `tc-map.json` in the same commit, own data only, `@shared-state` for shared changes, `qc-{runId}-{guid8}` markers, never assert `responseMessage`, retries 0, Chromium only, pinned dependencies). In addition:
- Codes the cases mark "Unresolved" are pinned the same way as Task 12: first run reads the real code, the same task pins it (`errorCatalogue` for a refusal, `toHaveValidationError(field, code)` for a validation), and adds it to `docs/findings/2026-12-13-sms-template-editor-findings.md` under a "Pinned codes" heading. Comments to ADO only when Mohamed asks.
- A key a test builds (boundary, duplicate, reserved prefix) still starts with `qc.` + runId, except where the case needs the key to be invalid; invalid keys are never created, so they leave nothing behind.
- File names follow `tests/notification/ntf-003-templates/sms/<ado-feature-slug>[-<area>].<api|web>.spec.ts`. The editor web cases are split by area so no file passes ~400 lines.
- Open questions get `// TODO(Qn): …` in code and an entry in `UNKNOWNS.md` (repo root, created in Task 1).

## Review Focus

1. **Cleanup across personas:** a template a test creates as a second persona (`apiAs`) must be cleaned up by that persona, not the default one. Pinned in Task 1 (`track(id, key, api?)`).
2. **Delete refused:** delete answers 409 for some templates (in use, or with history). Cleanup must fall back to retire, never throw over the test's own failure, and annotate what it did. Pinned in Task 1.
3. **App language persisting:** if the Arabic switch is saved on the account, every parallel web test of that account turns Arabic. Task 9 Step 1 checks where it is stored; if server-side, the RTL tests are tagged `@shared-state` and run serially in their own project, and the language is reset in `finally`.
4. **Network simulation leaking:** a route or `setOffline(true)` left on breaks the next action, including cleanup. Each network test restores the state in `finally`; cleanup goes through the API session, never the page. Pinned in Task 8.
5. **Session expiry must not end the shared session:** signing out in "another tab" would end the stored session that every parallel worker uses. TC 14918 simulates the expiry with a routed `401` instead. Pinned in Task 8.

---

## File map

- Modify: `tests/notification/support/notification-fixtures.ts` (cleanup: delete first; `track` takes an optional api)
- Modify: `tests/notification/support/sms-templates-api.ts` (`delete`, `createRaw`, `saveDraftRaw`)
- Create: `tests/notification/support/sms-template-readers.ts` (`englishName`, `nameIn`, `draftText`, `currentText`, `publishedCount`, `findInherited`, `findSystem`)
- Modify: `tests/notification/support/pinned-dev-enums.ts` (`SmsTemplateVersionStatus.Retired`)
- Modify: `src/platform-testing/error-catalogue.ts` (codes pinned per task)
- Create: `tests/notification/ntf-003-templates/sms/sms-template-model.api.spec.ts`
- Create: `tests/notification/ntf-003-templates/sms/sms-template-versioning.api.spec.ts`
- Create: `tests/notification/ntf-003-templates/sms/sms-template-publish-and-retire.api.spec.ts`
- Modify: `tests/notification/ntf-003-templates/sms/sms-template-editor.api.spec.ts` (22375; move helpers to readers)
- Modify: `tests/notification/ntf-003-templates/sms/sms-template-editor.web.spec.ts` (move helpers to readers; name required, undeclared placeholder, plain text)
- Create: `…/sms-template-editor-publish.web.spec.ts`, `…/sms-template-editor-placeholders.web.spec.ts`, `…/sms-template-editor-network.web.spec.ts`, `…/sms-template-editor-rtl.web.spec.ts`, `…/sms-template-editor-blocked.web.spec.ts`
- Modify: `tests/web-e2e/pages/notification/sms/sms-template-editor-page.ts` (`saveAsDraftButton`, `publishButton`, `moreActions`, `retire()`, `errorState`, `retryButton`)
- Modify: `tests/web-e2e/pages/components/toast.ts` (`success`, `error`)
- Create: `tests/web-e2e/pages/components/placeholder-picker.ts`, `tests/web-e2e/pages/components/app-language-switch.ts`
- Modify: `tests/web-e2e/pages/notification/sms/sms-templates-list-page.ts` (status toggle, if the probe finds one)
- Create: `UNKNOWNS.md`
- Modify: `tc-map.json`, `docs/findings/2026-12-13-sms-template-editor-findings.md`

---

### Task 1: Cleanup deletes first, raw requests, shared readers

Full review (touches cleanup of shared dev data).

**Files:** `notification-fixtures.ts`, `sms-templates-api.ts`, `sms-template-readers.ts`, both existing editor specs, `tests/notification/_checks/sms-template-arrange-cleanup.check.spec.ts`, `UNKNOWNS.md`

**Interfaces:**
- Produces: `SmsTemplatesApi.delete(id: string): Promise<ApiResult<DeleteResult>>` (`DELETE …/sms-templates/{id}`, schema from `AdminNotificationsSmsTemplatesIdDeleteResponse`).
- Produces: `SmsTemplatesApi.createRaw(body: unknown)` and `saveDraftRaw(id: string, body: unknown, ifMatch?: string)`, both `Promise<ApiResult<…>>` with the same response schemas as `create`/`saveDraft` but **no** request-schema check. Used only by tests that send a body the contract must refuse.
- Produces: `ArrangeFixture.track(id: string, key: string, api?: SmsTemplatesApi): void` — cleans up with `api` when given.
- Produces in `sms-template-readers.ts`: `englishName(d)`, `nameIn(d, language)`, `draftText(d, language)`, `currentText(d, language)`, `publishedCount(d)`, `findInherited(api, extra?)`, `findSystem(api)` (the last two read up to 5 pages of 50, as Task 13 did).

- [ ] **Step 1: Write the failing check** in `sms-template-arrange-cleanup.check.spec.ts`: `[local] arrange: a draft-only template is deleted in cleanup` — arrange a draft, run the registered cleanup through the fixture's `cleanup` (same pattern as the existing published-template check), then `smsTemplates.get(id)` gives `404`. And `[local] arrange: a template created as another persona is cleaned up by that persona` — `apiAs({ tenant: 'platform', role: 'admin' })`, create, `track(id, key, platformApi)`, cleanup, then the platform `get` gives 404 (or, if delete was refused, every version is retired).
- [ ] **Step 2: Run** `npx playwright test --project=notification-api sms-template-arrange-cleanup`. Expected: FAIL (no delete).
- [ ] **Step 3: Implement** `delete`, `createRaw`, `saveDraftRaw`, and the new `track`: try `delete`; on success stop; on any refusal fall back to retiring every published version (today's code); on a 404 stop (already gone). Record `cleanup-deleted` or `cleanup-retired` (with the delete status) as an annotation. Never throw over the test's own failure (the cleanup registry already guarantees this; keep it so).
- [ ] **Step 4: Move** `englishName`, `draftText`, `publishedCount` (web spec) and `findInherited`, `englishText` (API spec) into `sms-template-readers.ts`; both specs import them. No behaviour change.
- [ ] **Step 5: Create `UNKNOWNS.md`** with a header and `Q1` (below, Task 2). Later tasks append.
- [ ] **Step 6: Run** `npm run typecheck && npx playwright test --project=notification-api --project=web-e2e-chromium`. Expected: all green as on 2026-12-13 (26 passed, 5 skipped) plus the 2 new checks.
- [ ] **Step 7: Commit** `feat(notification): cleanup deletes SMS templates before retiring; raw request path; shared readers`.

### Task 2: SMS Template Model [API], keys and placeholders

**Files:** `sms-template-model.api.spec.ts`, `error-catalogue.ts`, `tc-map.json`, `UNKNOWNS.md`

**Interfaces:** Consumes `createRaw`, `track(id, key, api?)`, `apiAs`, readers (Task 1). Every create the test expects to succeed is followed straight away by `arrange.track`.

- [ ] **Step 1: Write the tests** in `test.describe('SMS Template Model', …)`, tags `@regression @api` (+ `@error-paths` for refusals). Titles verbatim:
  - **18434** `SMS Template Model || [API] Validate a duplicate key in the same channel and level is refused, and allowed in another channel`: as tenant-a, create with key `K = qcKey(runId)` (200, track); create again with `K` → status 400 or 409, pin the code; `list` shows exactly one item with key `K` (search all pages up to 5). Then as the platform (`apiAs`), create with `K` → 200 (track with the platform api). `case-mismatch`: the case's "level Platform" and "another channel" map to "another console level" (there is no level or channel field).
  - **18430** `SMS Template Model || [API] Validate a template save is checked against its declared placeholders and language texts`: create with tokens `[{name:'customer_name', type: PlaceholderType.Name, isRequired: true}]` and EN text `'Hi {customer_name} {unknown}'` → 400, nothing created (list shows no item with that key); create again with `'Hi {customer_name}'` in EN and AR → 200, `get` returns the same tokens and texts; save a draft with `'Hi {customer_name} {missing}'` → 400 and the draft text is unchanged. `case-mismatch`: `{{x}}` → `{x}`, `code` token → `customer_name` (the catalogue has no code placeholder).
  - **18438** `SMS Template Model || [API] Validate an invalid placeholder name, unknown type or duplicate is refused`: three creates, each 400 with a `validationList` entry under `tokens` (pin each code): a name not in `catalogue()`; `customer_name` with a type other than its catalogue type; `customer_name` declared twice.
  - **18437** `SMS Template Model || [API] Validate each placeholder of a template shows its name, type and whether it is required (S3)`: create with `customer_name` (Name, required) and `order_id` (Reference, optional), both in EN and AR text; the draft version's tokens equal exactly those two with their type and `isRequired`; `catalogue()` entries all have `name`, `type`, `label`, `editorLength` and no required flag. `case-mismatch`: `otp_code` → `order_id` (no code placeholder in the catalogue). Read the real catalogue names first; use the names it returns.
  - **18451** `SMS Template Model || [API] Validate omitting an optional placeholder is valid`: create with a required and an optional token, text using only the required one → 200; save a draft that still omits it → 200; the optional token is still declared.
  - **24864** `SMS Template Model || [API] Validate the key and placeholder name length limits at the boundary`: first read `K` and `P` from the 400 answers of an over-long key/name (the message's `{0}`, read once from `validationMessage` to learn the number, then asserted on `fieldName`/`errorCode` only); key of exactly `K` chars (`qc.{runId}.` padded with `x`) → 200; `K+1` → 400 under `key`; placeholder name of exactly `P` chars → depends on the catalogue (a name must exist in it). `// TODO(Q2)`: if every placeholder name must come from the catalogue, the `P` boundary can't be reached; write the `P+1` refusal only and list Q2.
  - **18436** `SMS Template Model || [API] Validate the key format and the reserved system. prefix`: `'Promo Offer!'` → 400 under `key`; `'system.qc' + runId` → 400 (pin); a valid `qcKey` → 200.
- [ ] **Step 2: Run** `npx playwright test --project=notification-api sms-template-model.api`. Pin every code observed, re-run. Expected: all pass, or a product bug marked fixme and recorded in findings.
- [ ] **Step 3: Commit** `test(sms): Template Model API keys and placeholders`.

### Task 3: SMS Template Model [API], languages, content and fixed fields

**Files:** the same spec, `error-catalogue.ts`, `tc-map.json`, `UNKNOWNS.md`

- [ ] **Step 1: Write the tests:**
  - **24860** `SMS Template Model || [API] Validate an SMS template holds one plain-text message per language, with no subject, formatting, header or footer (BR-02)`: create with EN `'<b>Hello</b> {customer_name}'` → 200; `get`: the EN text equals it exactly; each version's text entries have exactly the keys `language` and `text`; the generated detail schema (`AdminNotificationsSmsTemplatesIdGetResponse`) has no key matching `/subject|header|footer|format/i` at any depth (walk `shape`).
  - **18694** `SMS Template Model || [API] Validate completeness: a both-language template needs both texts, a one-language template needs one`: EN+AR supported with EN text only → 200 with `draftLanguagesMissingText` `[Language.Arabic]` (the case allows "created but marked incomplete"); `englishOnly()` → 200 with an empty `draftLanguagesMissingText`; save the first with the AR text added → 200 and the list is empty.
  - **18447** `SMS Template Model || [API] Validate supported languages and the default language rules`: AR text only, no `defaultLanguage` → record which of the case's two outcomes dev gives and assert it (pin); EN+AR with `defaultLanguage: Language.English` → 200, `get` shows it; `supportedLanguages: [Language.English, 99]` → 400 under `supportedLanguages`. `case-mismatch`: `"en"`/`"fr"` → enum values.
  - **18448** `SMS Template Model || [API] Validate an unsupported user language falls back to the default and is recorded`: `test.fixme(true, …)` with `// TODO(Q3)`: the admin API has no per-user language read; the fallback happens at send time (NTF-001), which has no admin contract. Body: the draft save from step 1 only.
  - **18449** `SMS Template Model || [API] Validate the preference-exempt flag cannot be set through any edit`: create (isPreferenceExempt false), `saveDraftRaw` with `isPreferenceExempt: true` added → either 400 or 200 (assert one of them and record which); `get`: `isPreferenceExempt === false`.
  - **18693** `SMS Template Model || [API] Validate the template key cannot be changed after creation (BR-01)`: `saveDraftRaw` with `key: K + '.v2'` → 400 or 200; `get`: key still `K`.
  - **24863** `SMS Template Model || [API] Validate the template's languages cannot be changed after creation (BR-03)`: `englishOnly()` create; `saveDraftRaw` adding `supportedLanguages: [1, 2]` and an AR text → 400 (the case says 400; if dev answers 200 and ignores it, that is a case mismatch, not a bug: annotate, and assert the languages are unchanged); `get`: `supportedLanguages` is `[1]`, `defaultLanguage` 1.
  - **18450** `SMS Template Model || [API] Validate a system template cannot be disabled or deleted and keeps its required placeholders` and **24858** `SMS Template Model || [API] Validate the platform can edit the text of a system template (BR-08)`: both `@shared-state`; `findSystem` → `test.skip(!found, 'no system SMS template on dev')`. 18450 adds: `delete(systemId)` as the tenant is refused (pin), `switchInherited` (add to `SmsTemplatesApi`: `PATCH …/{id}/switch-inherited`, body from the spec) leaves the platform template in place, and `mandatoryTokens` are unchanged. 24858: as the platform, save a draft with changed EN text keeping `{code}`; tokens, flags and `isSystem` unchanged.
- [ ] **Step 2: Run**, pin, re-run. Expected: all pass except the skips/fixmes named here.
- [ ] **Step 3: Commit** `test(sms): Template Model API languages, content and fixed fields`.

### Task 4: Versioning, Publish and Retire [API], and TC 22375

**Files:** `sms-template-versioning.api.spec.ts`, `sms-template-publish-and-retire.api.spec.ts`, `sms-template-editor.api.spec.ts`, `pinned-dev-enums.ts`, `error-catalogue.ts`, `tc-map.json`

- [ ] **Step 1: Pin `SmsTemplateVersionStatus.Retired`:** publish twice, read `versions(id, {pageNumber: 1, pageSize: 50})`; the status of version 1 is the value. Add it with the date observed.
- [ ] **Step 2: Write the tests:**
  - **18527** `SMS Template Versioning || [API] Validate a published version cannot be edited directly`: published v1, save a draft with new EN text; version 1 is unchanged (text, tokens, flags deep-equal the first read) and still current; the draft holds the new text.
  - **18528** `SMS Template Versioning || [API] Validate a save without the starting version, and a stale save, are refused`: save with no `If-Match` → refused (pin; the case's message is its code's meaning); save A with T1 → 200; save B with T1 → `toBeCatalogueError('ConcurrencyConflict')`; the draft text is A; save B with the fresh token → 200. `case-mismatch`: "author B" is a second session of the same account (the console has one admin per tenant; the concurrency token does not depend on the user).
  - **18833** `SMS Template Publish and Retire || [API] Validate publishing makes the draft the next current version`: T1 with a draft and `changeNote` → publish → `currentVersion + 1`, the new version carries the texts and the change note; `versions` lists it first; T2 → `SmsTemplateNoDraft`; T3 (EN only) → 400. **T3 hits Bug 2** (publish accepted): mark the test `test.fixme` with that note, per the rule.
  - **18834** `SMS Template Publish and Retire || [API] Validate retiring a published version, and a wrong version number is refused`: T4 with versions 1 and 2 → retire 1 → 200, history shows 1 `Retired` and 2 current; T5's only published version → refused (pin) or, if dev accepts it, product question → record and annotate; version 99 → 400 or 404 (pin); the inherited step: `findInherited` as tenant-a, skip that step with an annotation when none exists (the test still runs the rest).
  - **22375** `SMS Template Editor || [API] Validate a request without a Bearer token is refused with 401`: in `sms-template-editor.api.spec.ts`. A fresh `request.newContext()` with no storage state, `X-CSRF: 1`, `Origin`, and `Authorization: Bearer qc-not-a-token`, against the four routes (create, draft, publish, get on an arranged id) → each `toBeGatewayRefusal(400)`. Annotation: the title says 401; dev answers an empty 400 for a Bearer request (Mohamed, 2026-11-26). Also check the no-session case gives `401` with no header, as one extra assertion per route.
- [ ] **Step 3: Run** both new files and the editor API spec; pin; re-run.
- [ ] **Step 4: Commit** `test(sms): Versioning and Publish/Retire API cases; TC 22375`.

### Task 5: Editor web, publish and version controls

**Files:** `sms-template-editor-publish.web.spec.ts`, `sms-template-editor-page.ts`, `toast.ts`, `sms-templates-list-page.ts`, `tc-map.json`

**Interfaces:**
- Produces on `SmsTemplateEditorPage`: `saveAsDraftButton: Locator`, `publishButton: Locator`, `moreActions: Locator`, `retire(): Promise<ConfirmDialog>`.
- Produces on `Toast`: `success: Locator` (`.ant-notification-notice[data-status="success"]`), `error: Locator` (`[data-status="error"]`; confirm the value in Step 1).

- [ ] **Step 1: Probe** (a `_probe.web.spec.ts`, deleted before commit): the error toast's `data-status`; whether Save/Publish are `disabled` on an unchanged published template; where Retire lives (list Status toggle or the editor's "More actions"). Record the answers in the page objects' comments.
- [ ] **Step 2: Write the tests** (`@web`, refusals `@error-paths`):
  - **18553** `SMS Template Editor || Validate Publish makes the next version of the template`: published (N), change, save, publish; `Toast.success` visible; API `currentVersion === N + 1`; version N's status is `Retired` (history).
  - **18555** `SMS Template Editor || Validate publishing twice in a row from the same screen creates exactly one version`: change, save, `publishButton.dblclick()`; API `currentVersion === N + 1` and exactly one new version in history; if a second request was sent, `Toast.error` is visible.
  - **18554** `SMS Template Editor || Validate publishing with no draft is refused`: two pages in one context on the same template; tab 1 change/save/publish; tab 2 publish → `Toast.error` visible; `currentVersion === N + 1`.
  - **14830** `SMS Template Editor || Validate Save and Publish stay inactive on a published template until something changes`: both buttons disabled; after a change both enabled; save then publish; `N + 1`.
  - **14832** `SMS Template Editor || Validate retiring from the Status toggle in the Templates list`: retire through what Step 1 found; annotate `case-mismatch` if it is the More-actions menu; API: no published version remains (history all `Retired`), and the list row shows it as retired (`toContainText` on the status cell only).
- [ ] **Step 3: Run** `npx playwright test --project=web-e2e-chromium sms-template-editor-publish`. Expected: 5 passed.
- [ ] **Step 4: Commit** `test(sms): Template Editor web publish and retire controls`.

### Task 6: Editor web, form rules

**Files:** `sms-template-editor.web.spec.ts`, `tc-map.json`

- [ ] **Step 1: Write the tests:**
  - **14829** `SMS Template Editor || Validate the template name is required`: clear the EN name, save; `formError.or(messageAlert)` visible; API EN name unchanged.
  - **14821** `SMS Template Editor || Validate an undeclared placeholder blocks saving`: type `{coupon_code}`, save; an error (`Toast.error` or `messageAlert`) visible and containing `coupon_code` (the variable part); API draft text unchanged.
  - **14823** `SMS Template Editor || Validate the form is plain text only, with no subject, header, footer or formatting`: the editor card has exactly 2 textboxes (name, message) and no button named `/bold|italic|underline|format/i`; dispatch a paste event with `text/html` `<b>Hi</b>` and `text/plain` `Hi` into `messageInput` → its value ends with `Hi` and contains no `<`; the preview contains no `b` element.
- [ ] **Step 2: Run**; Expected: 3 passed.
- [ ] **Step 3: Commit** `test(sms): Template Editor web name, placeholder and plain-text rules`.

### Task 7: Editor web, placeholder picker

**Files:** `sms-template-editor-placeholders.web.spec.ts`, `placeholder-picker.ts`, `sms-template-editor-page.ts`, `tc-map.json`

**Interfaces:** Produces `PlaceholderPicker` (root: the `role=dialog` the Parameters button opens): `open(): Promise<void>` (on the page object, `parametersButton`), `options(): Locator`, `pick(name: string): Promise<void>`.

- [ ] **Step 1: Probe** the dialog (title "Customization Selector", its tabs such as "Contact Column", how options are named, whether a pick adds a token to the draft). Write the component from it.
- [ ] **Step 2: Write the tests:**
  - **14820** `SMS Template Editor || Validate inserting a placeholder from the picker`: pick `customer_name`; `messageInput` contains `{customer_name}`; `preview` contains `customer_name` (the case's `[customer_name]` form is "wording to be confirmed"; assert the name only).
  - **22146** `SMS Template Editor || Validate picking the same placeholder twice declares it once`: pick Name twice; text has the token twice; save; the draft declares it once. `case-mismatch`: "Preferences" → "Parameters".
  - **22145** `SMS Template Editor || Validate the placeholder list offers Name, Date, Time, Phone, Reference, Amount and Link only (BR-02)`: the options map to exactly the 7 concepts (by the catalogue's names → `PlaceholderType`, as 22373 does); no code/email option. The system-template step: `findSystem`; when none, annotate `step-not-run` and stop (the rest already ran).
  - **14817** `SMS Template Editor || Validate writing the message and saving the draft, with the preview showing the placeholders`: name, EN text, pick `customer_name`, preview shows text and name, save, reopen: name, text and token kept; `currentVersion` unchanged.
- [ ] **Step 3: Run**; Expected: 4 passed.
- [ ] **Step 4: Commit** `test(sms): Template Editor web placeholder picker`.

### Task 8: Editor web, network failures

**Files:** `sms-template-editor-network.web.spec.ts`, `sms-template-editor-page.ts`, `tc-map.json`

**Interfaces:** Produces `errorState: Locator` and `retryButton: Locator` (`getByRole('button', { name: /retry/i })`) on the editor page; confirm in Step 1.

Every test restores the network in `finally` (`page.unroute('**')`, `context.setOffline(false)`).

- [ ] **Step 1: Probe** what the editor shows offline on load and on save, and on a 500 and a 401 for the draft PUT.
- [ ] **Step 2: Write the tests** (`@web @error-paths`):
  - **14916** `SMS Template Editor || Validate a server error on save shows a generic error message and keeps the content`: route `PUT **/sms-templates/*/draft` → 500 with a JSON body holding `"System.Exception at Qc.Stack"`; save; `Toast.error` visible and not containing `Exception`; `messageInput` keeps the text; API draft unchanged.
  - **14915** `SMS Template Editor || Validate Save as draft with no connection keeps the content and saves the draft once after reconnecting`: change, `setOffline(true)`, save → error visible, text kept, API unchanged; `setOffline(false)`, save → API draft text new, `draftVersion` one number, exactly one PUT succeeded (count responses).
  - **14917** `SMS Template Editor || Validate SMS template editor shows a retry when it cannot load offline`: open the list, go offline, open the template → `errorState` and `retryButton` visible; online, Retry → `nameInput`, `languageTabs`, `messageInput`, `preview` visible.
  - **14919** `SMS Template Editor || Validate unsaved work in each language is kept after a failed save`: change EN and AR, offline save fails, switch both ways → both kept; online save → API draft has both.
  - **14918** `SMS Template Editor || Validate a session that expires while saving asks to sign in`: route the draft PUT → 401 with an empty body; save → the page goes to `/login` or shows a sign-in prompt (`page.waitForURL(/login/)` or a dialog with a sign-in button); no `formError`. `case-mismatch`: the expiry is simulated (signing out would end the session every worker shares).
- [ ] **Step 3: Run**; Expected: 5 passed.
- [ ] **Step 4: Commit** `test(sms): Template Editor web network failure cases`.

### Task 9: Editor web, Arabic (RTL)

**Files:** `sms-template-editor-rtl.web.spec.ts`, `app-language-switch.ts`, `tc-map.json`, possibly `playwright.config.ts`

**Interfaces:** Produces `AppLanguageSwitch` (root: the header language control showing `EN`): `select(lang: 'English' | 'Arabic'): Promise<void>`.

- [ ] **Step 1: Probe** where the app language is stored: switch to Arabic in one context, then open a second, fresh context from the same storage state. If the second one is Arabic, the setting is server-side: tag every test in this file `@shared-state`, and stop to tell Mohamed (it changes the account for everyone). If it is local, go on.
- [ ] **Step 2: Write the tests** (`test.use({ locale: 'ar' })` plus the in-app switch, spec §8). Each asserts the editor root's computed `direction === 'rtl'` and the variable part of the message only:
  - **14835** `SMS Template Editor || Validate the missing default-language name message in Arabic (RTL)`: clear the EN name, save → an error visible.
  - **22389** `SMS Template Editor || Validate the over-one-part warning in Arabic (RTL)`: 161 Arabic chars → `partsWarning` visible, contains `2`, its computed `direction` is `rtl`; draft saved.
  - **22388** `SMS Template Editor || Validate the text-required-before-publishing message in Arabic (RTL)`: EN only, save, publish, Arabic tab → `messageAlert` visible.
  - **22387** `SMS Template Editor || Validate the undeclared-placeholder message in Arabic (RTL)`: `{coupon_code}` in AR, save → error visible containing `coupon_code`.
  - **14825** `SMS Template Editor || Validate the preview in Arabic (RTL)`: AR text with `order_id` picked and `123`; the preview's computed direction is `rtl`. `// TODO(Q4)`: how to assert "the number stays LTR" (a visual property); list it.
  - **22390** `SMS Template Editor || Validate the inherited-template refusal message in Arabic (RTL)`: tenant persona; `findInherited` → skip when none.
- [ ] **Step 3: Run**; Expected: 5 passed, 22390 skipped.
- [ ] **Step 4: Commit** `test(sms): Template Editor web Arabic (RTL) cases`.

### Task 10: Editor web, blocked cases, and close-out

**Files:** `sms-template-editor-blocked.web.spec.ts`, `tc-map.json`, `UNKNOWNS.md`, findings, this plan

- [x] **Step 1: Write the blocked tests**, each with a real body where data could appear, else a `test.fixme` with the reason and a `TODO(Qn)`:
  - **18563** `SMS Template Editor || Validate a tenant replaces an inherited system template with its own copy` (`@shared-state`, tenant persona, skip when no inherited system template).
  - **14831** `SMS Template Editor || Validate editing an inherited template is refused` (tenant persona, skip when no inherited template).
  - **14920** `SMS Template Editor || Validate Auto Translate, the preview and the placeholder picker fail gracefully when unavailable`: fixme, Auto Translate not built (Q5).
  - **14824** `SMS Template Editor || Validate the emoji picker`: fixme, the case is Unresolved (no emoji picker in Figma) (Q6).
  - **14822** `SMS Template Editor || Validate the preview shows a code placeholder as a placeholder, not masked`: fixme, Unresolved G6 and no `otp_code` in the catalogue (Q7).
- [x] **Step 2: Full run:** `npm run typecheck && npm run test:unit && npx playwright test --project=notification-api --project=web-e2e-chromium && npm run meta`. Expected: green; every skip/fixme has its reason.
- [x] **Step 3: Traceability:** `tc-map.json` holds the 22 earlier ids plus the 49 of this plan (71), no duplicates, `refreshed` updated.
- [x] **Step 4: Leak check** as in the Phase 1 plan's Task 16 Step 3.
- [x] **Step 5: Update** the findings file (pinned codes, new bugs, case mismatches) and add a "Results" section to this plan.
- [x] **Step 6: Commit** `chore(sms): Phase 1 complete; findings and tc-map refreshed`.

## Results (2026-12-14)

- **71 of 71 Phase 1 cases are automated** and in `tc-map.json`: 49 pass, 15 fixme (product bugs or
  blocked), 7 `@shared-state` (run on request only).
- Fixme cases with working steps have `[local]` splits: 14915, 14916, 18694, 18447.
- Bugs found: 1 to 8 (see `docs/findings/2026-12-13-sms-template-editor-findings.md`).
- Checks: typecheck clean, unit 24 pass, `npm run meta` passes, leak check clean.
- Full coverage, with Phase 2: `docs/findings/2026-12-14-sms-coverage.md`.
- Open asks: `docs/findings/2026-12-13-pending-approvals.md`.

## Open questions (seed for UNKNOWNS.md)

- **Q1** (Task 1): may cleanup delete a template whose test published it? (Deleting removes its history; retiring keeps it.) Default in code: delete, fall back to retire.
- **Q2** (Task 2): can a placeholder name be anything, or only a catalogue name? It decides whether the `P` boundary of 24864 can be tested.
- **Q3** (Task 3): 18448 tests a send-time fallback; there is no admin read for it. Reword to a send case (NTF-001), or keep as fixme?
- **Q4** (Task 9): how should "numbers stay LTR" be checked in 14825/22389 (screenshot, or manual only)?
- **Q5–Q7** (Task 10): Auto Translate, emoji picker, code placeholder: in scope at all?
