// src/platform-testing/session.ts: te-st-04's ConsoleSession (adapted — design §6.6, §7). The
// gateway is a cookie-BFF, not bearer: a session is an APIRequestContext built from the storage
// state auth-setup already saved (Task 3), carrying X-CSRF: 1 and the console's own Origin on
// every request (spec §3 CSRF row). SessionPool caches one session per persona for the life of
// the worker (te-st-34 #34-03: expensive, immutable, worker-scoped).
import { existsSync, readFileSync } from 'node:fs';
import type { APIRequestContext, PlaywrightWorkerArgs } from '@playwright/test';
import { consoleFor, type QcRunSettings } from '../shared/config/qc-run-settings';
import { storageStatePath, type Persona } from '../shared/test-users/catalogue';
import type { RawResponse } from './api-result';
import type { CorrelationLog } from './correlation';

// spec §8 risk: a storage state captured through a *browser* context might not be replayed as a
// Cookie header by request.newContext({ storageState: <path> }) for a __Host- cookie. Task 5 Step
// 4 checks this live against dev; flip to true only if the plain newContext path answers 401, and
// note the outcome in the commit message. When on, the cookie's VALUE is read from the state file
// only to build the Cookie header in memory — it is never logged, attached, or put in an error
// message (rule: secrets never reach logs, traces or reports).
const SEND_COOKIE_EXPLICITLY = false;

type StoredCookie = { name: string; value: string };
type StoredState = { cookies?: StoredCookie[] };

function hostCookieHeader(statePath: string): string | null {
  if (!existsSync(statePath)) return null;
  const state = JSON.parse(readFileSync(statePath, 'utf-8')) as StoredState;
  const cookie = (state.cookies ?? []).find((candidate) => candidate.name.startsWith('__Host-'));
  return cookie ? `${cookie.name}=${cookie.value}` : null;
}

function headerValue(headers: Record<string, string>, name: string): string | null {
  const key = Object.keys(headers).find((candidate) => candidate.toLowerCase() === name.toLowerCase());
  return key !== undefined ? headers[key] : null;
}

export type ConsoleSession = {
  persona: Persona;
  baseUrl: string;
  request: APIRequestContext;
  call(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    init?: { data?: unknown; headers?: Record<string, string> },
  ): Promise<RawResponse & { correlationId: string | null }>;
};

class ConsoleSessionImpl implements ConsoleSession {
  constructor(
    readonly persona: Persona,
    readonly baseUrl: string,
    readonly request: APIRequestContext,
    private readonly pool: SessionPool,
  ) {}

  async call(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    init?: { data?: unknown; headers?: Record<string, string> },
  ): Promise<RawResponse & { correlationId: string | null }> {
    // Capture the log bound at call start, so a call resolving after its test ended can't record
    // into the next test's log. Every call() must still be awaited inside the test body.
    const log = boundLogs.get(this.pool) ?? null;

    const response = await this.request.fetch(path, {
      method,
      data: init?.data,
      headers: withoutEnforcedHeaders(init?.headers),
    });

    const headers = response.headers();
    const correlationId = headerValue(headers, 'x-correlation-id');
    const bodyText = await response.text();
    const status = response.status();

    log?.record({ method, path, status, correlationId });

    return { status, headers, bodyText, correlationId };
  }
}

// X-CSRF and Origin come from the context and must reach every request; a per-call header with
// the same name would override them, so those two are dropped from caller-supplied headers.
const ENFORCED_HEADERS = new Set(['x-csrf', 'origin']);
function withoutEnforcedHeaders(headers?: Record<string, string>): Record<string, string> | undefined {
  if (!headers) return undefined;
  return Object.fromEntries(Object.entries(headers).filter(([name]) => !ENFORCED_HEADERS.has(name.toLowerCase())));
}

// Which CorrelationLog each pool records into. Module-private: only test.ts binds it, through
// bindCorrelation/unbindCorrelation, which index.ts does not re-export, so specs can't reach it.
const boundLogs = new WeakMap<SessionPool, CorrelationLog>();

export function bindCorrelation(pool: SessionPool, log: CorrelationLog): void {
  boundLogs.set(pool, log);
}

export function unbindCorrelation(pool: SessionPool): void {
  boundLogs.delete(pool);
}

export class SessionPool {
  private readonly sessions = new Map<string, ConsoleSession>();

  constructor(
    private readonly playwright: PlaywrightWorkerArgs['playwright'],
    private readonly settings: QcRunSettings,
  ) {}

  async for(p: Persona): Promise<ConsoleSession> {
    const key = `${p.tenant}.${p.role}`;
    const cached = this.sessions.get(key);
    if (cached) return cached;

    const { baseUrl } = consoleFor(this.settings, p.tenant);
    const statePath = storageStatePath(this.settings, p);

    const extraHTTPHeaders: Record<string, string> = { 'X-CSRF': '1', Origin: baseUrl };
    if (SEND_COOKIE_EXPLICITLY) {
      const cookieHeader = hostCookieHeader(statePath);
      if (cookieHeader) {
        extraHTTPHeaders.Cookie = cookieHeader;
      }
    }

    const request = await this.playwright.request.newContext({
      baseURL: baseUrl,
      storageState: statePath,
      extraHTTPHeaders,
    });

    const session = new ConsoleSessionImpl(p, baseUrl, request, this);
    this.sessions.set(key, session);
    return session;
  }

  async dispose(): Promise<void> {
    const requests = [...this.sessions.values()].map((session) => session.request);
    this.sessions.clear();
    await Promise.all(requests.map((request) => request.dispose()));
  }
}
