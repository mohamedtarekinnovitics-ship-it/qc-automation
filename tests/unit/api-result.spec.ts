// tests/unit/api-result.spec.ts: te-st-04's ApiResult envelope parsing — hand-built RawResponses,
// no network involved. Covers 2xx parsing against the data schema, a schema-mismatch parseError,
// and the envelope-null cases (empty body, non-JSON body) the gateway's refusals produce.
import { test, expect } from '@playwright/test';
import { z } from 'zod';
import { toApiResult, type RawResponse } from '../../src/platform-testing/api-result';
import { expect as apiExpect } from '../../src/platform-testing/assertions';

function raw(status: number, body: unknown, headers: Record<string, string> = {}): RawResponse {
  return { status, headers, bodyText: typeof body === 'string' ? body : JSON.stringify(body) };
}

test('[local] ApiResult: a 200 envelope parses responseData with the schema', () => {
  const envelope = {
    responseCode: 200,
    isSuccess: true,
    validationList: null,
    responseData: { id: 'abc-123' },
  };

  const result = toApiResult(
    raw(200, envelope, { 'Content-Type': 'application/json', 'X-Correlation-Id': 'corr-1' }),
    z.object({ id: z.string() }),
  );

  expect(result.data).toEqual({ id: 'abc-123' });
  expect(result.parseError).toBeNull();
  expect(result.correlationId).toBe('corr-1');
  expect(result.contentType).toBe('application/json');
  apiExpect(result).toBeSuccess();
});

test('[local] ApiResult: an extra field under responseData sets parseError and toBeSuccess fails', () => {
  const envelope = {
    responseCode: 200,
    isSuccess: true,
    validationList: null,
    responseData: { id: 'abc-123', extra: 'nope' },
  };

  const result = toApiResult(raw(200, envelope), z.strictObject({ id: z.string() }));

  expect(result.data).toBeNull();
  expect(result.parseError).not.toBeNull();
  expect(() => apiExpect(result).toBeSuccess()).toThrow();
});

test('[local] ApiResult: an empty-body 401 gives envelope null and toBeGatewayRefusal(401) passes', () => {
  const result = toApiResult(raw(401, ''), z.object({}));

  expect(result.envelope).toBeNull();
  expect(result.httpStatus).toBe(401);
  apiExpect(result).toBeGatewayRefusal(401);
});

test('[local] ApiResult: an HTML 502 gives envelope null, keeps the content type, and toBeSuccess fails with a message containing "text/html"', () => {
  const result = toApiResult(
    raw(502, '<html><body>Bad Gateway</body></html>', { 'content-type': 'text/html' }),
    z.object({}),
  );

  expect(result.envelope).toBeNull();
  expect(result.contentType).toBe('text/html');
  expect(() => apiExpect(result).toBeSuccess()).toThrow(/text\/html/);
});
