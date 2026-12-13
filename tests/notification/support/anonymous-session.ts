// tests/notification/support/anonymous-session.ts: an SmsTemplatesApi with no console session (no
// storage state, so no session cookie), for the "no credentials" cases such as TC 22375. It still
// sends X-CSRF and Origin like the real console, so the refusal is about the missing session only.
// `authorization` adds an Authorization header (e.g. a Bearer token the console does not accept).
import type { APIRequestContext, PlaywrightWorkerArgs } from '@playwright/test';
import type { ConsoleSession } from '../../../src/platform-testing/session';
import type { Persona } from '../../../src/shared/test-users/catalogue';
import { SmsTemplatesApi } from './sms-templates-api';

export type AnonymousApi = { api: SmsTemplatesApi; dispose(): Promise<void> };

export async function anonymousApi(
  playwright: PlaywrightWorkerArgs['playwright'],
  baseUrl: string,
  persona: Persona,
  authorization?: string,
): Promise<AnonymousApi> {
  const request: APIRequestContext = await playwright.request.newContext({
    baseURL: baseUrl,
    extraHTTPHeaders: {
      'X-CSRF': '1',
      Origin: baseUrl,
      ...(authorization !== undefined ? { Authorization: authorization } : {}),
    },
  });
  const session: ConsoleSession = {
    persona,
    baseUrl,
    request,
    async call(method, path, init) {
      const response = await request.fetch(path, { method, data: init?.data, headers: init?.headers });
      const headers = response.headers();
      return {
        status: response.status(),
        headers,
        bodyText: await response.text(),
        correlationId: headers['x-correlation-id'] ?? null,
      };
    },
  };
  return { api: new SmsTemplatesApi(session), dispose: () => request.dispose() };
}
