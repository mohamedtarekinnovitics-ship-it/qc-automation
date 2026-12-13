// tests/notification/_checks/sms-template-arrange-cleanup.check.spec.ts: the live-against-dev
// proof that notification-fixtures.ts's `arrange` cleans up what it creates. Task 9 Step 4 proved a
// published template is retired; the rest-of-Phase-1 plan's Task 1 adds delete-first cleanup and
// cleanup by the persona that created the template. The two newer checks run the registered
// cleanup inside the test (`cleanup.runAll`, which empties the list, so teardown has nothing left)
// and then read the template back.
import { test as notificationTest, expect as notificationExpect } from '../support/notification-fixtures';

notificationTest('[local] arrange: a published template is created and cleaned up', async ({ arrange }) => {
  const detail = await arrange.publishedTemplate();

  notificationExpect(detail.currentVersion, 'published template should have a currentVersion').not.toBeUndefined();
  notificationExpect(detail.currentVersion, 'published template should have a currentVersion').not.toBeNull();
});

notificationTest(
  '[local] arrange: a draft-only template is deleted in cleanup',
  async ({ arrange, cleanup, smsTemplates }, testInfo) => {
    const detail = await arrange.draftTemplate();

    await cleanup.runAll(testInfo);

    const after = await smsTemplates.get(detail.id!);
    notificationExpect(after.httpStatus, 'the template should be gone after cleanup').toBe(404);
    notificationExpect(testInfo.annotations.filter((a) => a.type === 'cleanup-failed')).toEqual([]);
    notificationExpect(testInfo.annotations.map((a) => a.type)).toContain('cleanup-deleted');
  },
);

notificationTest(
  '[local] arrange: a template created as another persona is cleaned up by that persona',
  async ({ arrange, apiAs, cleanup }, testInfo) => {
    const platformApi = await apiAs({ tenant: 'platform', role: 'admin' });
    const request = arrange.builder().build();
    const created = await platformApi.create(request);
    notificationExpect(created).toBeSuccess();
    const id = created.data!.id!;
    arrange.track(id, request.key, platformApi);

    await cleanup.runAll(testInfo);

    const after = await platformApi.get(id);
    notificationExpect(after.httpStatus, 'the platform template should be gone after cleanup').toBe(404);
    notificationExpect(testInfo.annotations.filter((a) => a.type === 'cleanup-failed')).toEqual([]);
  },
);
