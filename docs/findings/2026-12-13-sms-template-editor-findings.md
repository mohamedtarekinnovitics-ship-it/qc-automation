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

## Test data missing on dev (TC 22371, 22374, 18562)

Dev has **no inherited** and **no system** SMS template, on the platform or on tenant-a (checked
2026-12-13: 57 platform and 71 tenant-a templates, none with `isInherited` or `isSystem`).

- **22371** (saving an inherited template is refused): skips. Its refusal status and code are not
  pinned yet.
- **22374** (tenant replaces an inherited system template): written, tagged `@shared-state`,
  never run.
- **18562** (platform edits a system template's text): written, tagged `@shared-state`, never run.

**Needed:** a system SMS template seeded on the platform, inherited by tenant-a.

---

## Environment notes

- **2026-12-13:** all three console hosts answered `503 {"error":"console_unavailable"}` for a
  while, and later the sign-in page hung on a loading spinner. The runs were repeated once dev was
  back.
- **2026-12-13:** the admin-v1 spec added `DELETE` and bulk-delete routes for SMS templates.
  The automation still cleans up by retiring; it can switch to delete in a follow-up.
