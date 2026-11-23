// src/platform-testing/assertions.ts: te-st-04's envelope matchers, registered once through
// expect.extend. Every failure message names httpStatus/persona/route/correlationId/contentType,
// plus the first 300 chars of the body when there is no envelope to describe instead — never a
// raw header or cookie value (the cookie-BFF session's headers never appear in a message).
import { expect as baseExpect } from '@playwright/test';
import type { ApiResult } from './api-result';
import { errorCatalogue } from './error-catalogue';

function bodyExcerpt(bodyText: string | undefined): string {
  return (bodyText ?? '').slice(0, 300);
}

// Shared failure-message context: the evidence every matcher reports, in one place so it stays
// consistent and so no caller can forget to redact headers/cookies from it.
function context(received: ApiResult<unknown>): string {
  const parts = [
    `httpStatus=${received.httpStatus}`,
    `persona=${received.persona ?? '(none)'}`,
    `route=${received.route ?? '(none)'}`,
    `correlationId=${received.correlationId ?? '(none)'}`,
    `contentType=${received.contentType ?? '(none)'}`,
  ];
  if (received.envelope === null) {
    parts.push(`body(first 300 chars)=${JSON.stringify(bodyExcerpt(received.bodyText))}`);
  }
  return parts.join(', ');
}

// Case-insensitive match on a validationList entry's fieldName: exact, or a nested/indexed path
// under it ("names[0].name", "names.first" both match field "names"; "namesSuffix" does not).
function matchesField(fieldName: string | null, field: string): boolean {
  if (fieldName === null) return false;
  const lower = fieldName.toLowerCase();
  const target = field.toLowerCase();
  return lower === target || lower.startsWith(`${target}[`) || lower.startsWith(`${target}.`);
}

export const expect = baseExpect.extend({
  toBeSuccess(received: ApiResult<unknown>) {
    const is2xx = received.httpStatus >= 200 && received.httpStatus < 300;
    const envelopeMatchesStatus = received.envelope !== null && received.envelope.responseCode === received.httpStatus;
    const nonZeroResponseCode = received.envelope !== null && received.envelope.responseCode !== 0;
    const pass = is2xx && envelopeMatchesStatus && nonZeroResponseCode && received.parseError === null;

    return {
      pass,
      message: () =>
        'expected ApiResult to be a success: 2xx httpStatus, envelope.responseCode === httpStatus, ' +
        `a non-zero responseCode, and no parseError (${context(received)}` +
        `${received.parseError ? `, parseError=${received.parseError}` : ''})`,
    };
  },

  toBeCatalogueError(received: ApiResult<unknown>, code: string) {
    const entry = errorCatalogue[code];
    if (!entry) {
      return {
        pass: false,
        message: () => `Unknown error catalogue code "${code}". Known codes: ${Object.keys(errorCatalogue).join(', ')}`,
      };
    }

    const pass = received.failure?.code === code && received.httpStatus === entry.httpStatus;
    return {
      pass,
      message: () =>
        `expected ApiResult to be catalogue error "${code}" (expected httpStatus ${entry.httpStatus}) ` +
        `(${context(received)}, failure.code=${received.failure?.code ?? '(none)'})`,
    };
  },

  toHaveValidationError(received: ApiResult<unknown>, field: string, errorCode?: string) {
    const list = received.envelope?.validationList ?? [];
    const match = list.find(
      (entry) => matchesField(entry.fieldName, field) && (errorCode === undefined || entry.errorCode === errorCode),
    );

    return {
      pass: match !== undefined,
      message: () =>
        `expected ApiResult to have a validation error for field "${field}"` +
        `${errorCode !== undefined ? ` with errorCode "${errorCode}"` : ''} ` +
        `(${context(received)}, validationList=${JSON.stringify(list)})`,
    };
  },

  toBeGatewayRefusal(received: ApiResult<unknown>, status: number) {
    const pass = received.httpStatus === status && received.envelope === null;
    return {
      pass,
      message: () => `expected ApiResult to be a gateway refusal with status ${status} (${context(received)})`,
    };
  },
});
