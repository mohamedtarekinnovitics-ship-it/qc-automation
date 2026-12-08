// orval.config.ts (te-st-07): generates strict Zod *response* schemas only, from the committed spec
// snapshots. No client is generated — request bodies are untyped in the Gateway spec (see
// tests/notification/support/sms-template-request-schemas.ts's header), so a generated client would
// add only paths over the schemas, and a fetch client would have to be bent around APIRequestContext
// through a mutator. The typed routes live in SmsTemplatesApi (Task 8). Revisit when the backend types
// the requests (ADO follow-up raised per design §10.2).
//
// Two projects, one per committed spec snapshot:
//  - `notification`: admin-v1.yaml, filtered to every `Notifications: <channel>` tag (sms, email,
//    push, whatsapp, in-app, plus layouts, deep-link targets, dialling codes, routing and
//    deliveries for each channel) — one tag prefix covers every admin Notification route, so no
//    per-channel filter list is needed. Output: generated/notification/notification.zod.ts.
//  - `notificationInbox`: app-v1.yaml, filtered to the `Inbox` tag (the end-user
//    /api/app/v1/notifications/inbox-items/* routes, needed for NTF-006). Output:
//    generated/notification/notification-inbox.zod.ts. app-v1.yaml also carries unrelated
//    `Storage: *` tags, which this filter excludes.
import { defineConfig } from 'orval';

const strictResponseOnly = {
  strict: {
    response: true,
  },
  generate: {
    param: true,
    query: true,
    header: false,
    body: false,
    response: true,
  },
} as const;

export default defineConfig({
  notification: {
    input: {
      target: 'generated/openapi/admin-v1.yaml',
      filters: {
        tags: [/^Notifications: /],
      },
    },
    output: {
      client: 'zod',
      target: 'generated/notification/notification.zod.ts',
      override: {
        zod: strictResponseOnly,
      },
    },
  },
  notificationInbox: {
    input: {
      target: 'generated/openapi/app-v1.yaml',
      filters: {
        tags: ['Inbox'],
      },
    },
    output: {
      client: 'zod',
      target: 'generated/notification/notification-inbox.zod.ts',
      override: {
        zod: strictResponseOnly,
      },
    },
  },
});
