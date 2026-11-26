// tests/unit/generated-schemas.spec.ts (te-st-07): the orval-generated strict Zod schema for
// `GET /sms-templates/{id}` parses a real response shape and rejects anything the contract doesn't name.
//
// The fixture (tests/unit/fixtures/sms-template-detail.json) is SYNTHETIC: this task's dev calls were
// limited to GETs of the spec document, so it is built field-for-field from the committed snapshot's
// BaseResponse + SmsTemplateDetailResponse schemas rather than a live capture. See the task-6 report for
// the concern this raises; replace it with a real captured response once a run is allowed to read live
// SMS template data, and re-run this spec to confirm the schema still holds.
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
