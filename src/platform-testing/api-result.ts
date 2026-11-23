// src/platform-testing/api-result.ts: te-st-04's ApiResult<T> — parses a raw HTTP response into
// the gateway's BaseResponse envelope (be-lib-33). Never throws: a schema mismatch is recorded in
// parseError, and a response with no readable envelope (empty or non-JSON body, as every gateway
// refusal 401/403/429/502/504 has) comes back with envelope: null rather than a guessed shape.
import type { z } from 'zod';

export type RawResponse = { status: number; headers: Record<string, string>; bodyText: string };

// be-lib-33's validationList entry shape (field errors on a 400).
export type ValidationEntry = {
  fieldName: string | null;
  errorCode: string | null;
  validationMessage: string | null;
  page: string | null;
};

// responseData on a refusal: success is always false, category classifies the refusal, code is
// the stable machine-readable error-catalogue key (message is localized — never asserted on).
export type FailedEnvelopeData = {
  id?: string;
  success: false;
  category: 0 | 1 | 2 | 3 | 4;
  code: string | null;
  message?: string | null;
};

// The be-lib-33 wire envelope. Only the fields the SDK reads are named; every other BaseResponse
// field passes through untouched (the index signature), never re-typed or invented here.
export type Envelope = {
  responseCode: number;
  isSuccess: boolean;
  validationList: ValidationEntry[] | null;
  responseData: unknown;
  [field: string]: unknown;
};

export type ApiResult<T> = {
  httpStatus: number;
  envelope: Envelope | null;
  data: T | null;
  failure: FailedEnvelopeData | null;
  correlationId: string | null;
  contentType: string | null;
  parseError: string | null;
  persona?: string;
  route?: string;
  // Not part of te-st-04's public ApiResult<T> contract. Carries the raw body so assertions.ts
  // can quote its first 300 chars in a failure message, but only when envelope is null (there is
  // nothing else to describe); optional so hand-built ApiResult literals in tests need not set it.
  bodyText?: string;
};

function headerValue(headers: Record<string, string>, name: string): string | null {
  const key = Object.keys(headers).find((candidate) => candidate.toLowerCase() === name.toLowerCase());
  return key !== undefined ? headers[key] : null;
}

// A response body is readable as an envelope only when it is non-empty JSON that parses to a
// plain object; an empty body or a non-JSON body (HTML error pages, plain text) is not.
function parseEnvelopeBody(bodyText: string): Envelope | null {
  const trimmed = bodyText.trim();
  if (trimmed === '') return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return null;
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
  return parsed as Envelope;
}

function formatZodError(error: z.ZodError): string {
  return error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`).join('; ');
}

function isFailedEnvelopeData(value: unknown): value is FailedEnvelopeData {
  return typeof value === 'object' && value !== null && (value as Record<string, unknown>).success === false;
}

export function toApiResult<T>(
  raw: RawResponse,
  dataSchema: z.ZodType<T>,
  ctx?: { persona?: string; route?: string },
): ApiResult<T> {
  const correlationId = headerValue(raw.headers, 'x-correlation-id');
  const contentType = headerValue(raw.headers, 'content-type');
  const envelope = parseEnvelopeBody(raw.bodyText);

  if (envelope === null) {
    return {
      httpStatus: raw.status,
      envelope: null,
      data: null,
      failure: null,
      correlationId,
      contentType,
      parseError: null,
      bodyText: raw.bodyText,
      ...ctx,
    };
  }

  const is2xx = raw.status >= 200 && raw.status < 300;
  let data: T | null = null;
  let parseError: string | null = null;
  let failure: FailedEnvelopeData | null = null;

  if (is2xx) {
    const parsed = dataSchema.safeParse(envelope.responseData);
    if (parsed.success) {
      data = parsed.data;
    } else {
      parseError = formatZodError(parsed.error);
    }
  } else if (isFailedEnvelopeData(envelope.responseData)) {
    failure = envelope.responseData;
  }

  return {
    httpStatus: raw.status,
    envelope,
    data,
    failure,
    correlationId,
    contentType,
    parseError,
    bodyText: raw.bodyText,
    ...ctx,
  };
}
