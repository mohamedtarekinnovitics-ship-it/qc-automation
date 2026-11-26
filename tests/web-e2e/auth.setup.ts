// te-st-11: signs every catalogue account in once per run, from a fresh context with no
// storageState, probes /bff/user so a bad session fails here (not in forty later tests), and
// saves the result to the gitignored .auth/ folder. Never logs a password.
import { test as setup } from '@playwright/test';
import { loadAndValidate, consoleFor } from '../../src/shared/config/qc-run-settings';
import { catalogue, storageStatePath } from '../../src/shared/test-users/catalogue';

// On failure, Playwright's own diagnostics take an aria snapshot of the page, which can include a
// password input's live value in plain text (separate from trace: 'off', set for this project in
// playwright.config.ts). This project types real passwords, so that capture is disabled here; it
// also happens to be the flag for the unrelated "copy prompt for AI" hint.
process.env.PLAYWRIGHT_NO_COPY_PROMPT = '1';

const settings = loadAndValidate();

for (const account of catalogue) {
  const { slug, baseUrl } = consoleFor(settings, account.tenant);
  const path = storageStatePath(settings, account);

  setup(`[local] sign in ${slug}.${account.role}`, async ({ browser }) => {
    const password = process.env[account.passwordEnv];
    if (!password) {
      throw new Error(`Missing password environment variable ${account.passwordEnv} for ${slug}.${account.role}`);
    }

    const context = await browser.newContext({ baseURL: baseUrl });
    const page = await context.newPage();

    try {
      await page.goto('/login');
      await page.locator('input[name="email"]').fill(account.email);
      const passwordInput = page.locator('input[name="password"]');
      await passwordInput.fill(password);
      await passwordInput.press('Enter');

      await page.waitForURL((url) => !url.pathname.includes('/login'));

      // Adapted from the brief: /bff/user returns email: null on dev (verified 2026-11-26), so the
      // expected account is confirmed instead by its clientId, which mirrors the session cookie name
      // (admin-console / tenant-admin-console) and so distinguishes platform from tenant sessions.
      const expectedClientId = account.tenant === 'platform' ? 'admin-console' : 'tenant-admin-console';
      const response = await page.request.get('/bff/user', { headers: { 'X-CSRF': '1' } });
      const status = response.status();
      const body = status === 200 ? await response.text() : '';
      if (status !== 200 || !body.includes(`"clientId":"${expectedClientId}"`)) {
        throw new Error(`sign-in probe failed for ${slug}.${account.role}: ${status}`);
      }

      await context.storageState({ path });
    } finally {
      await context.close();
    }
  });
}
