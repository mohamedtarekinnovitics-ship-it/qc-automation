// orval.config.ts (te-st-07): generates strict Zod *response* schemas only, from the committed spec
// snapshot, filtered to the Notification tags. No client is generated — request bodies are untyped in
// the Gateway spec (see tests/notification/support/sms-template-request-schemas.ts's header), so a generated client would
// add only paths over the schemas, and a fetch client would have to be bent around APIRequestContext
// through a mutator. The typed routes live in SmsTemplatesApi (Task 8). Revisit when the backend types
// the requests (ADO follow-up raised per design §10.2).
import { defineConfig } from 'orval';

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
        zod: {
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
        },
      },
    },
  },
});
