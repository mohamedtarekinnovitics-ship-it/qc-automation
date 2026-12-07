// tests/notification/_checks/console-session-reads-placeholder-catalogue.check.spec.ts: Phase 0's
// [local] API check (design §8) — the tenant-a admin session reads a read-only, shared catalogue
// (GET only, no dev data touched) through the ConsoleSession/SessionPool built in this task.
import { z } from 'zod';
import { test, expect, toApiResult } from '@qc/platform-testing';

test('[local] notification-api: the tenant-a admin session reads the SMS placeholder catalogue', async ({
  sessions,
}) => {
  const session = await sessions.for({ tenant: 'primary', role: 'admin' });

  const raw = await session.call('GET', '/api/admin/v1/notifications/sms-template-placeholders/catalogue');

  expect(toApiResult(raw, z.array(z.unknown()))).toBeSuccess();
});
