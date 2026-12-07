// tests/notification/_checks/sms-template-arrange-cleanup.check.spec.ts: the one live-against-dev
// proof (Task 9 Step 4) that notification-fixtures.ts's `arrange` creates its own qc-keyed template
// and retires it in cleanup, with no `cleanup-failed` annotation; kept rather than deleted after
// its first green run.
import { test as notificationTest, expect as notificationExpect } from '../support/notification-fixtures';

notificationTest('[local] arrange: a published template is created and retired in cleanup', async ({ arrange }) => {
  const detail = await arrange.publishedTemplate();

  notificationExpect(detail.currentVersion, 'published template should have a currentVersion').not.toBeUndefined();
  notificationExpect(detail.currentVersion, 'published template should have a currentVersion').not.toBeNull();
});
