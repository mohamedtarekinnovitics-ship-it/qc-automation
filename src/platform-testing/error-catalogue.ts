// src/platform-testing/error-catalogue.ts: te-st-04's Notification error codes, resolved to the
// HTTP status and refusal category the gateway answers with (design §6.6). Phase 1 tasks add the
// SMS template codes as they're confirmed against dev; an unknown code is a test-side typo, which
// toBeCatalogueError (assertions.ts) fails fast on rather than letting it pass as any-error-occurred.
export type ErrorCatalogueEntry = { httpStatus: number; category: number };

export const errorCatalogue: Record<string, ErrorCatalogueEntry> = {
  PlatformOnly: { httpStatus: 403, category: 3 },
  SmsProviderInstanceNotFound: { httpStatus: 404, category: 2 },
  SmsProviderInstanceAlreadyDisabled: { httpStatus: 409, category: 4 },
  // Observed on dev 2026-12-09 (Task 12 probe).
  SmsTemplateNoDraft: { httpStatus: 409, category: 4 },
  ConcurrencyConflict: { httpStatus: 409, category: 4 },
  // Observed on dev 2026-12-13 (rest-of-Phase-1 Task 2 probe).
  SmsTemplateKeyTaken: { httpStatus: 409, category: 4 },
  SmsTemplateInherited: { httpStatus: 403, category: 3 },
  SmsTemplateVersionNotFound: { httpStatus: 404, category: 2 },
  SmsTemplateVersionAlreadyRetired: { httpStatus: 409, category: 4 },
  // Observed on dev 2026-12-13 (Phase 2 inheritance probe).
  SmsTemplateNotFound: { httpStatus: 404, category: 2 },
  SmsTemplateAlreadySwitchedOff: { httpStatus: 409, category: 4 },
};
