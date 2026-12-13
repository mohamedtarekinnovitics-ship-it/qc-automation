// tests/notification/support/sms-template-readers.ts: small read helpers shared by the SMS template
// specs (API and web lanes), moved here from the editor specs in the rest-of-Phase-1 plan's Task 1
// so later specs reuse one copy. No behaviour change from the copies they replace.
import { expect } from './notification-fixtures';
import type { PagedSmsTemplates, SmsTemplateDetail, SmsTemplatesApi } from './sms-templates-api';
import type { SaveSmsTemplateDraftRequest } from './sms-template-request-schemas';
import { Language, SmsTemplateVersionStatus } from './pinned-dev-enums';

type TextEntry = { language?: number; text?: string | null };
export type ListedTemplate = NonNullable<PagedSmsTemplates['items']>[number];

export function textIn(texts: TextEntry[] | null | undefined, language: number): string | null {
  return texts?.find((t) => t.language === language)?.text ?? null;
}

export function englishText(texts: TextEntry[] | null | undefined): string | null {
  return textIn(texts, Language.English);
}

export function nameIn(detail: SmsTemplateDetail | null | undefined, language: number): string | null {
  return detail?.names?.find((entry) => entry.language === language)?.name ?? null;
}

export function englishName(detail: SmsTemplateDetail): string {
  const name = nameIn(detail, Language.English);
  if (!name) throw new Error(`template ${detail.id ?? '(unknown id)'} has no English name`);
  return name;
}

export function draftText(detail: SmsTemplateDetail | null | undefined, language: number): string | null {
  const draft = (detail?.versions ?? []).find((v) => v.number === detail?.draftVersion);
  return textIn(draft?.texts, language);
}

export function currentText(detail: SmsTemplateDetail | null | undefined, language: number): string | null {
  const current = (detail?.versions ?? []).find((v) => v.number === detail?.currentVersion);
  return textIn(current?.texts, language);
}

export function publishedCount(detail: SmsTemplateDetail | null | undefined): number {
  return (detail?.versions ?? []).filter((v) => v.status === SmsTemplateVersionStatus.Published).length;
}

export function withEnglishText(request: SaveSmsTemplateDraftRequest, text: string): SaveSmsTemplateDraftRequest {
  return {
    ...request,
    texts: request.texts.map((t) => (t.language === Language.English ? { ...t, text } : t)),
  };
}

// Reads up to 5 pages of 50 for the first listed template matching `match` (Task 13's search).
async function findListed(
  api: SmsTemplatesApi,
  match: (item: ListedTemplate) => boolean,
): Promise<ListedTemplate | null> {
  for (let pageIndex = 1; pageIndex <= 5; pageIndex++) {
    const page = await api.list({ pageIndex, pageSize: 50 });
    expect(page).toBeSuccess();
    const found = (page.data?.items ?? []).find(match);
    if (found) return found;
    if (!page.data?.hasNextPage) return null;
  }
  return null;
}

export function findInherited(
  api: SmsTemplatesApi,
  extra: (item: ListedTemplate) => boolean = () => true,
): Promise<ListedTemplate | null> {
  return findListed(api, (item) => item.isInherited === true && extra(item));
}

export function findSystem(api: SmsTemplatesApi): Promise<ListedTemplate | null> {
  return findListed(api, (item) => item.isSystem === true);
}
