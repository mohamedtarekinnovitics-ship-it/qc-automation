// tests/notification/support/pinned-dev-enums.ts: Language and PlaceholderType values, neither typed nor
// enumerated by the Gateway spec (design §6.5 — request bodies are `type: object`, and these two
// fields are plain `int` on both requests and responses). Pinned from values actually observed on
// dev, not guessed from a naming convention, and reasserted by _checks/dev-enum-values.check.spec.ts so drift
// fails loudly instead of silently mismatching the service.
//
// observed on dev 2026-11-26 via dev-enum-values.check.spec.ts (tenant-a admin):
// - Language: a two-language template (id 01a1ef00-2339-7e00-8738-f4ba2c8b7a4a, "Hub QA empty
//   english") carries `names: [{ language: 1, ... }]` and `texts: [{ language: 1, text: "Hi
//   {customer_name}{customer_name}" }, { language: 2, text: "مرحبا" }]` — language 1 is the
//   English text, 2 the Arabic text.
// - PlaceholderType: GET /sms-template-placeholders/catalogue returned 4 groups covering exactly
//   7 placeholders — customer_name (2), customer_phone (5), reference_number (3),
//   transaction_amount (4), event_date (6), event_time (7), action_link (8) — matching TC 22373's
//   expected 7-name set (Name/Phone/Reference/Amount/Date/Time/Link) one placeholder per concept.
//   A scan of 40 existing templates' tokens/mandatoryTokens also saw type 1 used by an
//   `otp_code` token; that type is not offered by the catalogue (no group exposes it) and isn't
//   part of TC 22373's 7-name set, so it is deliberately left out of PlaceholderType below.
export const Language = {
  English: 1,
  Arabic: 2,
} as const;

// The placeholder catalogue's own `placeholders[].type` values (GET
// /sms-template-placeholders/catalogue), which also match `tokens[].type` on a template version.
export const PlaceholderType = {
  Name: 2,
  Reference: 3,
  Amount: 4,
  Phone: 5,
  Date: 6,
  Time: 7,
  Link: 8,
} as const;

// A template version's `status` (observed on dev 2026-11-30 via create -> publish -> get): a new
// version reads back 1 (draft), a published one 2. A retired version drops out of `versions`.
export const SmsTemplateVersionStatus = {
  Draft: 1,
  Published: 2,
  Retired: 3, // observed on dev 2026-12-13 (version 1 after publishing version 2)
} as const;
