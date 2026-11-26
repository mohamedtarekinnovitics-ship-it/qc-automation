// tests/unit/generated-schemas.spec.ts (te-st-07): the orval-generated strict Zod schema for
// `GET /sms-templates/{id}` parses a real response shape and rejects anything the contract doesn't name.
//
// The fixture (tests/unit/fixtures/sms-template-detail.json) is a REAL capture (Task 8, 2026-11-26):
// `GET /api/admin/v1/notifications/sms-templates/{id}` against tenant-a dev, for a pre-existing,
// draft-only template ("Hub QA empty english", read-only — not created or modified by this run).
// It replaces the Task 6 synthetic placeholder now that a run is allowed to read live SMS template
// data (design §4 "own data only" governs writes; GETs of shared data are fine). The body carries
// template content only — no cookies, tokens or personal data.
import { test, expect } from '@playwright/test';
import { AdminNotificationsSmsTemplatesIdGetResponse } from '../../generated/notification/notification.zod';
import fixture from './fixtures/sms-template-detail.json';

test('[local] generated: the SMS template detail schema parses a real dev response', () => {
  const result = AdminNotificationsSmsTemplatesIdGetResponse.safeParse(fixture);
  expect(result.success, result.success ? undefined : JSON.stringify(result.error.issues)).toBe(true);
});

test('[local] generated: the SMS template detail schema rejects an unknown key under responseData (strict)', () => {
  const tampered = {
    ...fixture,
    responseData: { ...fixture.responseData, unexpectedField: 'should not be here' },
  };
  const result = AdminNotificationsSmsTemplatesIdGetResponse.safeParse(tampered);
  expect(result.success).toBe(false);
});
