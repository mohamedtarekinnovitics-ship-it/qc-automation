// tests/notification/sms-templates/session-check.spec.ts: Phase 0's [local] API check (design
// §8) — the tenant-a admin session reads a read-only, shared catalogue (GET only, no dev data
// touched) through the ConsoleSession/SessionPool built in this task. The second check (Task 9
// Step 4) is the one live-against-dev proof that notification-test.ts's `arrange` creates its own
// qc-keyed template and retires it in cleanup, with no `cleanup-failed` annotation; kept rather
// than deleted after its first green run.
import { z } from 'zod';
import { test, expect, toApiResult } from '@qc/platform-testing';
import { test as notificationTest, expect as notificationExpect } from '../notification-test';

test('[local] notification-api: the tenant-a admin session reads the SMS placeholder catalogue', async ({
  sessions,
}) => {
  const session = await sessions.for({ tenant: 'primary', role: 'admin' });

  const raw = await session.call('GET', '/api/admin/v1/notifications/sms-template-placeholders/catalogue');

  expect(toApiResult(raw, z.array(z.unknown()))).toBeSuccess();
});

notificationTest('[local] arrange: a published template is created and retired in cleanup', async ({ arrange }) => {
  const detail = await arrange.publishedTemplate();

  notificationExpect(detail.currentVersion, 'published template should have a currentVersion').not.toBeUndefined();
  notificationExpect(detail.currentVersion, 'published template should have a currentVersion').not.toBeNull();
});
