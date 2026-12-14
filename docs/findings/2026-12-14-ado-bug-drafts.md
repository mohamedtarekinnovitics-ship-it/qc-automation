# ADO bug drafts for review (2026-12-14)

Drafts only. Nothing is posted until Mohamed approves each one. When approved, they are created
from Mohamed's own account (never the QA account), linked to the test cases named below.

---

## Draft 1 (new bug): a server error on save shows the server's message to the user

- **Area:** Notification > SMS templates > Editor (web)
- **Test case:** 14916 `SMS Template Editor || Validate a server error on save shows a generic error message and keeps the content`
- **Severity (proposal):** 2 - High (it can show internal or technical detail to the user)
- **Steps:**
  1. Sign in to the console as the platform admin.
  2. Open an SMS template draft in the editor.
  3. Make the draft save answer `500`, with the normal response envelope and
     `responseMessage: "System.Exception at Qc.Stack"` (in the test, a mocked response).
  4. Change the message and click **Save as draft**.
- **Expected:** a generic error message only. No technical detail. The content stays on the screen.
- **Actual:** the error toast reads "Couldn't complete that" followed by the server's
  `responseMessage` text. Any exception or internal detail the server puts there reaches the user.
- **Note:** the content stays, and nothing is saved (both correct).

---

## Draft 2 (new bug): the template list opened offline shows no error and no Retry

- **Area:** Notification > SMS templates > Catalogue list (web)
- **Test case:** 25166 `SMS Template Catalogue || Validate the list shows an error with Retry when it can't load offline, and recovers`
- **Severity (proposal):** 3 - Medium
- **Steps:**
  1. Sign in to the console as the platform admin.
  2. Open Notifications > SMS > Instances.
  3. Turn the network off.
  4. Click the **Templates** tab.
- **Expected:** an error message with a **Retry** button.
- **Actual:** an empty loading skeleton, with no message and no Retry. It stays like this while
  offline.
- **Note:** after the network comes back, the list loads by itself a few seconds later (good).

---

## Draft 3 (comment on existing bug 25067): the version history still shows no author

- **Test cases:** 25158 `SMS Template Catalogue || Validate the version history shows each version's change note, author and date (S3, BR-04)`,
  25170 `UI || SMS Template Catalogue || Version history (Web)`
- **Comment text:**
  > Re-checked on dev on 2026-12-14: still reproduces. A version card shows the version label, the
  > status, the change note and the date, but no author. Example card: "V.3 | Current · Published |
  > qc automation v3 | Dec 14, 2026". The Close button from bug 25316 is there now.

---

## Draft 4 (new bug): in Arabic, the list's name search does not find a template by its English name

- **Area:** Notification > SMS templates > Catalogue list (web)
- **Test case:** 25165 `SMS Template Catalogue || Validate the catalogue messages in Arabic (RTL)`
  (found while running it; Mohamed confirmed on 2026-12-14 that the search should match both names)
- **Severity (proposal):** 3 - Medium
- **Steps:**
  1. Sign in as the platform admin, with the app in English.
  2. Open Notifications > SMS > Templates.
  3. Search by **Template name** for a template's English name. The row shows.
  4. Switch the app language to Arabic.
- **Expected:** the row still shows. A name search matches the English name and the Arabic name.
- **Actual:** the list searches again and shows no result. In Arabic, the name search looks only at
  the Arabic name.
- **Note:** a search by **Template key** works in both languages.
