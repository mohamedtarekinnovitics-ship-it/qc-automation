// tests/web-e2e/web-test.ts: te-st-34's web-only fixture layer (design §6.10, Task 10). Extends
// notification-fixtures.ts, so a web spec arranges through the same `smsTemplates`/`arrange` API
// fixtures as the API lane (design §6.10: "arrange through the API, act through the page"), bound
// to the same persona. Overrides Playwright's own `baseURL`/`storageState` built-in options so no
// spec ever sets storageState directly (te-st-34 rule 34-04): both are derived from `persona`,
// which defaults to the platform admin because the web cases in this slice are written for the
// platform console level (design §6.10).
import { test as base, expect } from '../notification/support/notification-fixtures';
import { consoleFor } from '../../src/shared/config/qc-run-settings';
import { storageStatePath } from '../../src/shared/test-users/catalogue';

export const test = base.extend({
  // Overrides notification-fixtures.ts's own default (`{ tenant: 'primary', role: 'admin' }`);
  // already declared as an option fixture there, so only the value is replaced here.
  persona: { tenant: 'platform', role: 'admin' },

  baseURL: async ({ settings, persona }, use) => {
    const { baseUrl } = consoleFor(settings, persona.tenant);
    await use(baseUrl);
  },

  storageState: async ({ settings, persona }, use) => {
    await use(storageStatePath(settings, persona));
  },
});

export { expect };
