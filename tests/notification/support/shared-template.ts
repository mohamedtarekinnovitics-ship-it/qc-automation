// tests/notification/support/shared-template.ts: arranges OUR OWN platform template, published and
// shared with tenants, so the inheritance cases run on qc data instead of the shared system
// templates (Phase 2 scope notes). Observed on dev 2026-12-13: a tenant cannot see a platform
// template until it is shared (404); sharing uses `isInheritable`; once unshared, it is gone again
// for tenants (404). Cleanup unshares first, then deletes (track), so a failed delete never leaves
// a qc template shared with every tenant.
import type { CleanupRegistry } from '../../../src/shared/fixtures/cleanup';
import { expect, type ArrangeFixture } from './notification-fixtures';
import type { SmsTemplateDetail, SmsTemplatesApi } from './sms-templates-api';
import type { SmsTemplateBuilder } from './sms-template-builder';

export type SharedTemplate = { platform: SmsTemplatesApi; id: string; key: string; detail: SmsTemplateDetail };

type Deps = {
  apiAs: (p: { tenant: 'platform'; role: 'admin' }) => Promise<SmsTemplatesApi>;
  arrange: ArrangeFixture;
  cleanup: CleanupRegistry;
};

export async function arrangeSharedTemplate(
  { apiAs, arrange, cleanup }: Deps,
  builder?: SmsTemplateBuilder,
  share = true,
): Promise<SharedTemplate> {
  const platform = await apiAs({ tenant: 'platform', role: 'admin' });
  const request = (builder ?? arrange.builder()).build();
  const created = await platform.create(request);
  expect(created, 'arrange: platform create').toBeSuccess();
  const id = created.data!.id!;
  arrange.track(id, request.key, platform);
  // Registered after track, so it runs before it (cleanup runs in reverse order).
  cleanup.add(`unshare template ${request.key}`, async () => {
    await platform.setInheritable(id, false);
  });

  const draft = await platform.get(id);
  expect(draft, 'arrange: platform get').toBeSuccess();
  expect(await platform.publish(id, draft.data!.version!), 'arrange: platform publish').toBeSuccess();
  if (share) expect(await platform.setInheritable(id, true), 'arrange: platform share').toBeSuccess();

  const detail = await platform.get(id);
  expect(detail, 'arrange: platform get after share').toBeSuccess();
  return { platform, id, key: request.key, detail: detail.data! };
}
