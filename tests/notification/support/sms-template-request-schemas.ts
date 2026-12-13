// interim: Gateway spec request bodies untyped (type: object). Derived, not from contract: from the command name, ADO test steps and dev validation answers. Delete when the backend types them.
//
// RetireSmsTemplateVersionRequest's field name was confirmed live on dev 2026-11-26 (Task 8 Step
// 2, dev-enum-values.check.spec.ts): `retire(id, {})`, bypassing this schema, against a template created for the
// check, came back 400 with `validationList[0].fieldName === "number"` — not the hand-derived
// guess `versionNumber`. The field below is fixed to match.
import { z } from 'zod';

export const LocalizedNameSchema = z.strictObject({
  language: z.number(),
  name: z.string(),
});
export type LocalizedName = z.infer<typeof LocalizedNameSchema>;

export const TokenSchema = z.strictObject({
  name: z.string(),
  type: z.number(),
  isRequired: z.boolean(),
});
export type Token = z.infer<typeof TokenSchema>;

export const TextSchema = z.strictObject({
  language: z.number(),
  text: z.string(),
});
export type Text = z.infer<typeof TextSchema>;

export const CreateSmsTemplateRequestSchema = z.strictObject({
  key: z.string(),
  names: z.array(LocalizedNameSchema),
  tokens: z.array(TokenSchema),
  texts: z.array(TextSchema),
  isPriority: z.boolean(),
  isTargeted: z.boolean(),
  changeNote: z.string().optional(),
  supportedLanguages: z.array(z.number()).optional(),
  defaultLanguage: z.number().optional(),
});
export type CreateSmsTemplateRequest = z.infer<typeof CreateSmsTemplateRequestSchema>;

export const SaveSmsTemplateDraftRequestSchema = z.strictObject({
  id: z.string(),
  version: z.string(),
  names: z.array(LocalizedNameSchema),
  tokens: z.array(TokenSchema),
  texts: z.array(TextSchema),
  isPriority: z.boolean(),
  isTargeted: z.boolean(),
  changeNote: z.string().optional(),
});
export type SaveSmsTemplateDraftRequest = z.infer<typeof SaveSmsTemplateDraftRequestSchema>;

export const RetireSmsTemplateVersionRequestSchema = z.strictObject({
  id: z.string(),
  number: z.number(),
});
export type RetireSmsTemplateVersionRequest = z.infer<typeof RetireSmsTemplateVersionRequestSchema>;

export const ReplaceSystemSmsTemplateRequestSchema = z.strictObject({
  id: z.string(),
  names: z.array(LocalizedNameSchema),
  tokens: z.array(TokenSchema),
  texts: z.array(TextSchema),
});
export type ReplaceSystemSmsTemplateRequest = z.infer<typeof ReplaceSystemSmsTemplateRequestSchema>;

export const QueryOptionsSchema = z.strictObject({
  // Dev pages on pageIndex, 1-based (probed 2026-12-13); pageNumber was silently ignored.
  pageIndex: z.number(),
  pageSize: z.number(),
});
export type QueryOptions = z.infer<typeof QueryOptionsSchema>;
