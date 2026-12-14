# SMS Template Editor: findings from automation (Phase 1)

- **Environment:** dev (`admin-console`, `tenant-a-admin` consoles), Admin BFF v1
- **Found:** 2026-12-09 to 2026-12-13, while automating the SMS Template Editor cases
- **Area:** Core-Services\NTF, NTF-003 Templates & Content, stories 9336 and 9278
- **Reporter:** Mohamed Tarek (QA)

Each finding lists what the test case expects, what dev does, and the steps to see it again.
The automated tests that show it are named after the ADO test case.

---

## Bug 1: a draft save with no default-language name is accepted (TC 22368)

**Severity:** Major. **Test:** `sms-template-editor.api.spec.ts`, marked `test.fixme`.

**Expected (TC 22368):** `400`, `isSuccess=false`, `validationList` names the `names` field.

**Actual:** `200` with `success: true` ("Draft 1 of … was saved."). Reading the template back
shows the **old** English name is still there. The server silently ignores the missing entry
instead of refusing it.

**Steps:**
1. Create an own-level SMS template that supports English (default, `language: 1`) and Arabic.
2. `GET` the template; note `version` (the If-Match token) and `defaultLanguage` (1).
3. `PUT …/sms-templates/{id}/draft` with If-Match, and `names` holding only the Arabic entry
   (`language: 2`).
4. See `200`. `GET` again: `names` still holds the English name.

---

## Bug 2: a template is published with its Arabic text missing (TC 22370)

**Severity:** Major. **Test:** `sms-template-editor.api.spec.ts`, marked `test.fixme`.

**Expected (TC 22370):** after saving English text only, `draftLanguagesMissingText` lists
Arabic, and publishing is refused with `400` and a validation entry.

**Actual:** `draftLanguagesMissingText` is `[2]` (Arabic), as expected. But
`PATCH …/sms-templates/{id}/publish` answers `200`: "Version 1 of … is published and is now the
current version." A template that is missing a supported language goes live.

**Steps:**
1. Create an SMS template that supports English and Arabic.
2. Save a draft with `texts` holding only the English entry. See `200`.
3. `GET`: `draftLanguagesMissingText` is `[2]`.
4. Publish with the new `version`. See `200`; `currentVersion` is now 1.

**Note:** the web editor blocks this case on its own side (see UX 1), so only the API lets it through.

---

## UX 1: Publish gives no feedback on the English tab when the Arabic text is missing (TC 18557)

**Severity:** Minor. **Test:** `sms-template-editor.web.spec.ts` (passes; the finding is an annotation).

**Expected (TC 18557):** "Publish is refused: 'Add the SMS text in Arabic before publishing.'"

**Actual:** with the English tab open, clicking **Publish** does nothing visible: no toast, no
dialog, no error, and no request is sent. The message "Add the SMS text in Arabic before
publishing." is shown only after switching to the **Arabic** tab, under the message box. The
author has no clue why Publish did nothing.

**Suggestion:** show the refusal on the open tab too (toast or summary), or switch to the tab
that has the error.

---

## Case mismatch 1: a 101-character name cannot be typed, so no refusal shows (TC 18558)

**Test:** `sms-template-editor.web.spec.ts`. The main test asserts the block; a `[local]` fixme
test keeps the refusal message check.

**Expected (TC 18558):** saving a 101-character name is refused with "A template's name can be at
most 100 characters."

**Actual:** the Template Name field has `maxlength=100`. Typing 101 characters keeps 100, and the
save succeeds with 100. The message never shows. (The API does refuse 101 characters: see TC
22369, `400`, `names[0].name`, `PredicateValidator`.)

**Decision needed:** reword TC 18558 to "the field stops at 100 characters", or ask FE to show the
message.

---

## Product gap 1: the undeclared-placeholder refusal has no field or code (TC 22367)

**Test:** `sms-template-editor.api.spec.ts` (passes; checks the message names `{Name}`).

**Expected (TC 22367):** `400`, `validationList` names the field (the undeclared token "Name");
record `errorCode`.

**Actual:** `400`, but `validationList` is `null` and there is no `responseData.code`. The token is
named only in `responseMessage`: "The English text uses the token {Name}, which the template does
not declare. …". A client cannot tell which field failed without reading the message text.

---

## Correction: the inherited and system test data does exist (TC 22371, 22374, 18562)

**Earlier version of this file was wrong.** It said dev has no inherited and no system SMS template.
The automation's list call sent `pageNumber`, which dev ignores (it pages on `pageIndex`), so only
page 1 was ever read. Fixed 2026-12-13. Reading every page:

- **tenant-a** inherits 3 system templates: `system.password-reset`, `system.registration-code`,
  `system.sign-in-code`. It also owns a replacement of `system.registration-code` (someone already
  ran replace-system on it).
- **platform** owns the same 3 system templates.

22371 is now tagged `@shared-state` until Mohamed decides it may run (a wrong accept would change a
shared template). 22374 and 18562 stay `@shared-state`.

---

## Bug 3: a placeholder not in the catalogue, or with the wrong type, is accepted (TC 18438)

**Severity:** Major. **Test:** `sms-template-model.api.spec.ts`, marked `test.fixme`.

**Expected (TC 18438):** `400` naming the unknown placeholder, and `400` naming the type mismatch.

**Actual (dev 2026-12-13):** creating a template with token `qc_not_in_catalogue`, or with
`customer_name` of type 8 (Link) instead of 2 (Name), answers `200`. Only a token declared twice is
refused (`400`, `Tokens`, `PredicateValidator`).

---

## Bug 4: supported and default languages are ignored on create (TC 18694, 18447, 24863)

**Severity:** Major. **Tests:** `sms-template-model.api.spec.ts`, marked `test.fixme`.

**Actual (dev 2026-12-13):** every template is stored with `supportedLanguages [1,2]` and
`defaultLanguage 1`, whatever the request sends:
- English only (`[1]`) is stored as `[1,2]` and marked missing its Arabic text.
- Arabic only with default Arabic (`2`) is stored with default English, missing its English text.
- `supportedLanguages [1, 99]` answers `200`.
- A save adding Arabic to an English-only template answers `200` (BR-03 expects `400`).

---

## Bug 5: the version history breaks its contract (TC 18833, 18834)

**Severity:** Major (any strict client fails). **Tests:** `sms-template-publish-and-retire.api.spec.ts`, `test.fixme`.

**Actual (dev 2026-12-13):** `POST .../sms-templates/{id}/versions/list` returns `publishedBy` and
`publishedAt` on every item. Dev's own admin-v1 contract does not list them, so the strict response
schema refuses the response. Fix: add them to the contract, or stop sending them.

---

## Bug 6: an offline Save as draft shows no message (TC 14915, 14919)

**Severity:** Major. **Tests:** `sms-template-editor-network.web.spec.ts`, `test.fixme`.

**Expected:** "Check your connection and try again"; the changes stay in the editor.

**Actual (dev 2026-12-13):** with no connection, Save as draft shows nothing at all: no toast, no
alert. The text does stay in the editor, so the user does not know the save failed.

---

## Bug 7: the editor opened offline shows an empty "New SMS Template" form (TC 14917)

**Severity:** Major (risk of a wrong save). **Test:** `sms-template-editor-network.web.spec.ts`, `test.fixme`.

**Expected:** an error state with "Check your connection and try again" and a Retry action.

**Actual (dev 2026-12-13):** opening an existing template from the list while offline shows the
**New SMS Template** form, empty, with no error and no Retry. When the connection comes back, a
save from this form would create a new template instead of editing the one opened.

---

## Bug 8: a 500 on save shows the server's message to the user (TC 14916)

- **Found:** 2026-12-13, after the mock was changed to the real BaseResponse envelope (standards
  review, te-st-12#12-04). The old mock body had no `responseMessage`, which hid this.
- **Steps:** open a draft in the editor; make the draft save answer `500` with the normal envelope
  and `responseMessage: "System.Exception at Qc.Stack"`; click Save as draft.
- **Expected (case 14916):** a generic error message only; no technical detail.
- **Actual:** the error toast reads "Couldn't complete that" followed by the server's
  `responseMessage` text, so any exception or internal detail the server puts there reaches the user.
- **Test:** fixme until fixed.

## Bug 9: the catalogue list opened offline shows no error and no Retry (TC 25166)

- **Found:** 2026-12-13/14 (Phase 2, catalogue network cases).
- **Steps:** open SMS Instances; go offline; open the Templates tab.
- **Expected (case 25166):** an error with a Retry button.
- **Actual:** an empty loading skeleton, with no message and no Retry. After reconnecting, the list
  loads by itself a few seconds later (no click needed).
- **Test:** fixme until fixed. The recovery part is covered by 25167 (the search is kept offline and
  the list reloads after reconnecting).
- **Not filed in ADO yet** (waiting for Mohamed's OK).

## Bug 25067 still reproduces: the version history shows no author (TC 25158, 25170)

- **Checked:** 2026-12-14. A version card reads "V.3 | Current · Published | qc automation v3 |
  Dec 14, 2026": label, status, change note and date, but no author.
- **Note:** the Close button from bug 25316 is there now.
- **Test:** 25158 and 25170 are fixme; their working steps run as `[local]` tests.

## Note: in Arabic the list's name search looks at the Arabic name (TC 25165)

- **Seen:** 2026-12-14. A list searched by an English name finds nothing after the app switches to
  Arabic (the grid searches again). Search by key works in both languages. Not a bug on its own; ask
  whether the name search should match both names.

## Note: server error and expired session on save (2026-12-13, TC 14916, 14918)

- A `500` on save shows "Something went wrong on our end" with no internal detail; the text is kept.
- A `401` on save shows "Your session has expired" and goes to `/login`. As the cases expect.

---

## Note: publish and retire behaviour (2026-12-13)

- Publishing version 2 retires version 1 at once (F13). Retired = status `3`.
- Retiring the only published version is accepted (`200`); the template is left with no current
  version. Is that intended? (UNKNOWNS.md Q9.)
- With no session, create/save/publish/get answer `401` with no body; with a Bearer token, `400` with no body.

---

## Pinned codes (2026-12-13, SMS Template Model)

- Duplicate key at the same level: `409` `SmsTemplateKeyTaken`. The same key from the platform: `200`.
- Key over 64 characters, or a bad key format: `400`, `Key`, `PredicateValidator`.
- Key starting `system.`: `400`, `Key`, `PredicateValidator`.
- Token name over 50 characters: `400`, `Tokens[0].Name`, `PredicateValidator`.
- Undeclared token on **create**: `400` with no `validationList` and no code (same gap as 22367).

## Phase 2: inheritance facts (2026-12-13, on our own shared qc template)

- Share / stop sharing (platform only): `PATCH /inheritable` with `{ id, isInheritable }`. Missing
  field: `400` `IsInheritable` `NotNullValidator`. A tenant calling it: empty `403` from the gateway.
- Switch off / on (tenant): `PATCH /switch-inherited` with `{ id, isOn }`. Missing field: `400`
  `IsOn` `NotNullValidator`. Switching off twice: `409` `SmsTemplateAlreadySwitchedOff` (category 4).
  The platform calling it on its own template: empty `403`.
- The switch is for the calling tenant only: tenant-b and the platform still see it enabled.
- A platform template that is not shared is `404` for tenants. GET gives no error code;
  switch-inherited gives `SmsTemplateNotFound` (category 2).
- A tenant can create its own template with the same key as one it inherits (`200`).
- Web: a tenant's list row for an inherited template reads "Inherited, Shared", with only View
  template and Version history actions. The platform's row reads "Own, Shared", with only Edit
  template and Version history. No screen shares, stops sharing or switches a template (Q10-Q12).
- A system template's text must keep its required placeholders: a save without `{otp_code}` is
  refused in the web editor (TC 18562, correct behaviour).

---

## Environment notes

- **2026-12-13:** all three console hosts answered `503 {"error":"console_unavailable"}` for a
  while, and later the sign-in page hung on a loading spinner. The runs were repeated once dev was
  back.
- **2026-12-13:** the admin-v1 spec added `DELETE` and bulk-delete routes for SMS templates.
  The automation still cleans up by retiring; it can switch to delete in a follow-up.

- Save on an inherited template: `403` `SmsTemplateInherited` (category 3). Dev gives no If-Match
  token for it (`version: null`); without the header the save is refused `400` for `If-Match`.
- Version that does not exist: `404` `SmsTemplateVersionNotFound` (category 2).
- Retiring a retired version: `409` `SmsTemplateVersionAlreadyRetired` (category 4).
- Save with no `If-Match`: `400`, `If-Match` validation entry.
