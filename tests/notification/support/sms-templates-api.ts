// tests/notification/support/sms-templates-api.ts: typed routes over a ConsoleSession for the SMS
// Template Editor slice (design §6.5, Task 8). Request bodies are validated client-side with the
// interim schemas in sms-template-request-schemas.ts before the call is made (so a wrong field fails at build
// time, not at random); responses are parsed with the orval-generated strict Zod `responseData`
// schemas (te-st-07), reached only through this file — specs never import generated names.
import { z } from 'zod';
import { toApiResult, type ApiResult, type ConsoleSession } from '@qc/platform-testing';
import {
  AdminNotificationsSmsTemplatePlaceholdersCatalogueGetResponse,
  AdminNotificationsSmsTemplatesListPostResponse,
  AdminNotificationsSmsTemplatesIdGetResponse,
  AdminNotificationsSmsTemplatesPostResponse,
  AdminNotificationsSmsTemplatesIdDraftPutResponse,
  AdminNotificationsSmsTemplatesIdPublishPatchResponse,
  AdminNotificationsSmsTemplatesIdRetirePatchResponse,
  AdminNotificationsSmsTemplatesIdReplaceSystemPostResponse,
  AdminNotificationsSmsTemplatesIdVersionsListPostResponse,
  AdminNotificationsSmsTemplatesIdDeleteResponse,
} from '../../../generated/notification/notification.zod';
import {
  CreateSmsTemplateRequestSchema,
  QueryOptionsSchema,
  ReplaceSystemSmsTemplateRequestSchema,
  RetireSmsTemplateVersionRequestSchema,
  SaveSmsTemplateDraftRequestSchema,
  type CreateSmsTemplateRequest,
  type QueryOptions,
  type ReplaceSystemSmsTemplateRequest,
  type RetireSmsTemplateVersionRequest,
  type SaveSmsTemplateDraftRequest,
} from './sms-template-request-schemas';

// The generated response objects type responseData as optional/nullish (orval mirrors the spec's
// `nullable: true`/absent-on-non-2xx shape); on a real 2xx it is always present, so the result
// types below drop the `| undefined`/`| null` for a result type a test can use without an extra
// null check on every read. The schema passed to toApiResult is still the exact generated one —
// only the TS-side generic parameter is narrowed, runtime validation is untouched.
const catalogueDataSchema = AdminNotificationsSmsTemplatePlaceholdersCatalogueGetResponse.shape.responseData;
const listDataSchema = AdminNotificationsSmsTemplatesListPostResponse.shape.responseData;
const detailDataSchema = AdminNotificationsSmsTemplatesIdGetResponse.shape.responseData;
const createDataSchema = AdminNotificationsSmsTemplatesPostResponse.shape.responseData;
const draftSaveDataSchema = AdminNotificationsSmsTemplatesIdDraftPutResponse.shape.responseData;
const publishDataSchema = AdminNotificationsSmsTemplatesIdPublishPatchResponse.shape.responseData;
const retireDataSchema = AdminNotificationsSmsTemplatesIdRetirePatchResponse.shape.responseData;
const replaceSystemDataSchema = AdminNotificationsSmsTemplatesIdReplaceSystemPostResponse.shape.responseData;
const versionsDataSchema = AdminNotificationsSmsTemplatesIdVersionsListPostResponse.shape.responseData;
const deleteDataSchema = AdminNotificationsSmsTemplatesIdDeleteResponse.shape.responseData;

export type PlaceholderGroup = NonNullable<z.infer<typeof catalogueDataSchema>>[number];
export type PagedSmsTemplates = NonNullable<z.infer<typeof listDataSchema>>;
export type SmsTemplateDetail = NonNullable<z.infer<typeof detailDataSchema>>;
export type SmsTemplateVersion = NonNullable<SmsTemplateDetail['versions']>[number];
export type SmsTemplateCreationResult = NonNullable<z.infer<typeof createDataSchema>>;
export type SmsTemplateDraftSaveResult = NonNullable<z.infer<typeof draftSaveDataSchema>>;
export type UpdateResult = NonNullable<z.infer<typeof publishDataSchema>>;
export type PagedVersions = NonNullable<z.infer<typeof versionsDataSchema>>;
export type DeleteResult = NonNullable<z.infer<typeof deleteDataSchema>>;

const SMS_TEMPLATES_BASE = '/api/admin/v1/notifications/sms-templates';

export class SmsTemplatesApi {
  constructor(private readonly session: ConsoleSession) {}

  private ctx(route: string): { persona: string; route: string } {
    return { persona: `${this.session.persona.tenant}.${this.session.persona.role}`, route };
  }

  // A request that fails its interim schema is never sent: it comes back as an ApiResult with
  // httpStatus 0 and the Zod issues in parseError, so callers never see a thrown ZodError.
  private invalid<T>(route: string, error: z.ZodError): ApiResult<T> {
    const issues = error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`).join('; ');
    return {
      httpStatus: 0,
      envelope: null,
      data: null,
      failure: null,
      correlationId: null,
      contentType: null,
      parseError: `request not sent, failed client-side validation: ${issues}`,
      ...this.ctx(route),
    };
  }

  async catalogue(): Promise<ApiResult<PlaceholderGroup[]>> {
    const route = '/api/admin/v1/notifications/sms-template-placeholders/catalogue';
    const raw = await this.session.call('GET', route);
    return toApiResult<PlaceholderGroup[]>(raw, catalogueDataSchema as z.ZodType<PlaceholderGroup[]>, this.ctx(route));
  }

  async list(q: QueryOptions): Promise<ApiResult<PagedSmsTemplates>> {
    const route = `${SMS_TEMPLATES_BASE}/list`;
    const checked = QueryOptionsSchema.safeParse(q);
    if (!checked.success) return this.invalid(route, checked.error);
    const raw = await this.session.call('POST', route, { data: checked.data });
    return toApiResult<PagedSmsTemplates>(raw, listDataSchema as z.ZodType<PagedSmsTemplates>, this.ctx(route));
  }

  async get(id: string): Promise<ApiResult<SmsTemplateDetail>> {
    const route = `${SMS_TEMPLATES_BASE}/${id}`;
    const raw = await this.session.call('GET', route);
    return toApiResult<SmsTemplateDetail>(raw, detailDataSchema as z.ZodType<SmsTemplateDetail>, this.ctx(route));
  }

  async create(body: CreateSmsTemplateRequest): Promise<ApiResult<SmsTemplateCreationResult>> {
    const route = SMS_TEMPLATES_BASE;
    const checked = CreateSmsTemplateRequestSchema.safeParse(body);
    if (!checked.success) return this.invalid(route, checked.error);
    const raw = await this.session.call('POST', route, { data: checked.data });
    return toApiResult<SmsTemplateCreationResult>(raw, createDataSchema as z.ZodType<SmsTemplateCreationResult>, this.ctx(route));
  }

  async saveDraft(
    id: string,
    body: SaveSmsTemplateDraftRequest,
    ifMatch?: string,
  ): Promise<ApiResult<SmsTemplateDraftSaveResult>> {
    const route = `${SMS_TEMPLATES_BASE}/${id}/draft`;
    const checked = SaveSmsTemplateDraftRequestSchema.safeParse(body);
    if (!checked.success) return this.invalid(route, checked.error);
    const raw = await this.session.call('PUT', route, {
      data: checked.data,
      headers: ifMatch !== undefined ? { 'If-Match': ifMatch } : undefined,
    });
    return toApiResult<SmsTemplateDraftSaveResult>(raw, draftSaveDataSchema as z.ZodType<SmsTemplateDraftSaveResult>, this.ctx(route));
  }

  async publish(id: string, ifMatch?: string): Promise<ApiResult<UpdateResult>> {
    const route = `${SMS_TEMPLATES_BASE}/${id}/publish`;
    const raw = await this.session.call('PATCH', route, {
      headers: ifMatch !== undefined ? { 'If-Match': ifMatch } : undefined,
    });
    return toApiResult<UpdateResult>(raw, publishDataSchema as z.ZodType<UpdateResult>, this.ctx(route));
  }

  async retire(id: string, body: RetireSmsTemplateVersionRequest): Promise<ApiResult<UpdateResult>> {
    const route = `${SMS_TEMPLATES_BASE}/${id}/retire`;
    const checked = RetireSmsTemplateVersionRequestSchema.safeParse(body);
    if (!checked.success) return this.invalid(route, checked.error);
    const raw = await this.session.call('PATCH', route, { data: checked.data });
    return toApiResult<UpdateResult>(raw, retireDataSchema as z.ZodType<UpdateResult>, this.ctx(route));
  }

  async replaceSystem(id: string, body: ReplaceSystemSmsTemplateRequest): Promise<ApiResult<SmsTemplateCreationResult>> {
    const route = `${SMS_TEMPLATES_BASE}/${id}/replace-system`;
    const checked = ReplaceSystemSmsTemplateRequestSchema.safeParse(body);
    if (!checked.success) return this.invalid(route, checked.error);
    const raw = await this.session.call('POST', route, { data: checked.data });
    return toApiResult<SmsTemplateCreationResult>(raw, replaceSystemDataSchema as z.ZodType<SmsTemplateCreationResult>, this.ctx(route));
  }

  async versions(id: string, q: QueryOptions): Promise<ApiResult<PagedVersions>> {
    const route = `${SMS_TEMPLATES_BASE}/${id}/versions/list`;
    const checked = QueryOptionsSchema.safeParse(q);
    if (!checked.success) return this.invalid(route, checked.error);
    const raw = await this.session.call('POST', route, { data: checked.data });
    return toApiResult<PagedVersions>(raw, versionsDataSchema as z.ZodType<PagedVersions>, this.ctx(route));
  }

  // Added with the admin-v1 refresh of 2026-12-13: deletes one of the caller's own templates.
  async delete(id: string): Promise<ApiResult<DeleteResult>> {
    const route = `${SMS_TEMPLATES_BASE}/${id}`;
    const raw = await this.session.call('DELETE', route);
    return toApiResult<DeleteResult>(raw, deleteDataSchema as z.ZodType<DeleteResult>, this.ctx(route));
  }

  // The contract leaves both bodies untyped ("SwitchInheritedSmsTemplateCommand",
  // "SetSmsTemplateInheritableCommand"). Probed on dev 2026-12-13 (Q8, answered): switch-inherited
  // takes `isOn` (false = off for the caller only), inheritable takes `isInheritable`; each answers
  // 400 NotNullValidator naming the field when it is missing.
  async switchInherited(id: string, isOn: boolean): Promise<ApiResult<UpdateResult>> {
    return this.switchInheritedRaw(id, { id, isOn });
  }

  // Platform only: shares one of the platform's own templates with tenants, or stops sharing it.
  async setInheritable(id: string, isInheritable: boolean): Promise<ApiResult<UpdateResult>> {
    const route = `${SMS_TEMPLATES_BASE}/${id}/inheritable`;
    const raw = await this.session.call('PATCH', route, { data: { id, isInheritable } });
    return toApiResult<UpdateResult>(raw, retireDataSchema as z.ZodType<UpdateResult>, this.ctx(route));
  }

  async switchInheritedRaw(id: string, body: unknown): Promise<ApiResult<UpdateResult>> {
    const route = `${SMS_TEMPLATES_BASE}/${id}/switch-inherited`;
    const raw = await this.session.call('PATCH', route, { data: body });
    return toApiResult<UpdateResult>(raw, retireDataSchema as z.ZodType<UpdateResult>, this.ctx(route));
  }

  // Raw variants for negative tests only: they send a body the interim request schemas would
  // refuse client-side (an extra field, a wrong type), so the server's own answer can be asserted.
  // Responses are still parsed with the generated schemas.
  async createRaw(body: unknown): Promise<ApiResult<SmsTemplateCreationResult>> {
    const route = SMS_TEMPLATES_BASE;
    const raw = await this.session.call('POST', route, { data: body });
    return toApiResult<SmsTemplateCreationResult>(raw, createDataSchema as z.ZodType<SmsTemplateCreationResult>, this.ctx(route));
  }

  async saveDraftRaw(id: string, body: unknown, ifMatch?: string): Promise<ApiResult<SmsTemplateDraftSaveResult>> {
    const route = `${SMS_TEMPLATES_BASE}/${id}/draft`;
    const raw = await this.session.call('PUT', route, {
      data: body,
      headers: ifMatch !== undefined ? { 'If-Match': ifMatch } : undefined,
    });
    return toApiResult<SmsTemplateDraftSaveResult>(raw, draftSaveDataSchema as z.ZodType<SmsTemplateDraftSaveResult>, this.ctx(route));
  }
}

// Builds the next SaveSmsTemplateDraftRequest from a read: the If-Match token (`version`) and the
// template-level `names` come from the detail itself; the tokens, texts and flags come from the
// version entry a test is about to re-save — the draft if there is one, otherwise the current one.
export function draftFrom(detail: SmsTemplateDetail): SaveSmsTemplateDraftRequest {
  const targetNumber = detail.draftVersion ?? detail.currentVersion;
  const version = (detail.versions ?? []).find((candidate) => candidate.number === targetNumber);
  if (!version) {
    throw new Error(`draftFrom: template ${detail.id ?? '(unknown id)'} has no version numbered ${targetNumber}`);
  }
  if (detail.id === undefined || detail.version === null || detail.version === undefined) {
    throw new Error(`draftFrom: template ${detail.id ?? '(unknown id)'} is missing id or version (If-Match token)`);
  }

  return {
    id: detail.id,
    version: detail.version,
    names: (detail.names ?? []).map((entry) => ({ language: entry.language ?? 0, name: entry.name ?? '' })),
    tokens: (version.tokens ?? []).map((token) => ({
      name: token.name ?? '',
      type: token.type ?? 0,
      isRequired: token.isRequired ?? false,
    })),
    texts: (version.texts ?? []).map((text) => ({ language: text.language ?? 0, text: text.text ?? '' })),
    isPriority: version.isPriority ?? false,
    isTargeted: version.isTargeted ?? false,
  };
}
