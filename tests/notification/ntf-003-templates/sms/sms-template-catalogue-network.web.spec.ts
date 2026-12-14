// tests/notification/ntf-003-templates/sms/sms-template-catalogue-network.web.spec.ts: Phase 2
// Group B — the SMS Template Catalogue's network-failure cases (25166, 25167, 25168, 25169) and its
// version history (25158, 25170). Failures are simulated the same way as the editor's own network
// spec (sms-template-editor-network.web.spec.ts): `page.route` for a server answer, and
// `context.setOffline` for no connection; every test restores the network in `finally`, and
// logout/sign-out calls are blocked so a test can never end the session other workers share.
// Observed on dev 2026-12-13 (probed live, see the probe commands in the task notes):
// - Opening the catalogue (or its version history) offline shows no error and no Retry at all — the
//   screen is left on an empty loading skeleton forever while offline (Bug: new, see report) — but it
//   DOES recover on its own a few seconds after reconnecting, with no click needed.
// - A 500 on the list, or on the version history, takes several seconds (a few silent retries) before
//   showing Ant's generic `Result` component: "Something went wrong on our end. Please try again."
//   plus a correlation id and a "Try again" button (not "Retry"). `errorResult()`/`tryAgainButton()`
//   on SmsTemplatesListPage and the same on SmsTemplateVersionHistoryDialog cover both.
// - A 401 on the list (simulating an expired session) redirects to /login with no validation error,
//   same as the editor's own session-expiry case; it needs a fresh request to show (filling the
//   search box), it does not poll on its own.
// - The version history dialog (title, subtitle, "Version History" heading, one card per version
//   with V.n/status pill/change note/date, and a Close button). Bug 25067 still reproduces on
//   2026-12-14: a card has no author line ("V.3 | Current · Published | qc automation v3 |
//   Dec 14, 2026"), so 25158/25170 are fixme and their working steps run as [local] tests.
import type { BrowserContext } from '@playwright/test';
import { test, expect } from '../../../web-e2e/web-test';
import { SmsTemplatesListPage } from '../../../web-e2e/pages/notification/sms/sms-templates-list-page';
import { englishName } from '../../support/sms-template-readers';
import { draftFrom, type SmsTemplateDetail, type SmsTemplatesApi } from '../../support/sms-templates-api';

const BUG_OFFLINE_NO_ERROR =
  'Product bug (dev 2026-12-13): the SMS Template Catalogue shows no error and no Retry at all when it ' +
  'cannot load offline — it is left on an empty loading skeleton. It does recover on its own a few ' +
  'seconds after reconnecting, with no Retry click needed, but the offline screen itself never tells ' +
  'the administrator anything went wrong.';

const BUG_25067 =
  'Product bug 25067 (still on dev 2026-12-14): a version card shows its label, status, change note and ' +
  'date but no author (card text seen: "V.3 | Current · Published | qc automation v3 | Dec 14, 2026").';

// A date as dev shows it on a version card, e.g. "Dec 14, 2026". No leading \b: the card's text
// runs the note and the date together ("qc automationDec 14, 2026").
const DATE_TEXT = /[A-Z][a-z]{2} \d{1,2}, \d{4}\b/;

// The lines of a version card that are not its label, status pill, change note or date: the
// author should be one of them.
function authorLines(cardText: string, n: number, note: string): string[] {
  return cardText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l !== '' && l !== `V.${n}` && l !== note && !DATE_TEXT.test(l))
    .filter((l) => !/^(Current\s*·\s*)?(Published|Retired|Draft)$/.test(l));
}

// A 500 in the gateway's BaseResponse envelope (be-lib-33 fields, as dev sends them).
function serverErrorEnvelope(): Record<string, unknown> {
  return {
    responseData: null,
    responseCode: 500,
    responseMessage: 'System.Exception at Qc.Stack',
    validationList: null,
    internalCode: 0,
    isSuccess: false,
    hasValidationErrors: false,
    timestamp: new Date().toISOString(),
  };
}

async function protectSession(context: BrowserContext): Promise<void> {
  await context.route(/logout|signout|sign-out|log-out|end-session/i, (route) => route.abort());
}

// Saves a draft (with a change note) on a published template and publishes it; returns the new
// detail. Mirrors sms-template-publish-and-retire.api.spec.ts's own helper (not imported: that file
// is a spec, not a support module) so this spec can build a template with more than one version.
async function publishNext(api: SmsTemplatesApi, published: SmsTemplateDetail, changeNote: string): Promise<SmsTemplateDetail> {
  const id = published.id!;
  const save = await api.saveDraft(id, { ...draftFrom(published), changeNote }, published.version!);
  expect(save).toBeSuccess();
  const withDraft = await api.get(id);
  expect(withDraft).toBeSuccess();
  const publish = await api.publish(id, withDraft.data!.version!);
  expect(publish).toBeSuccess();
  const after = await api.get(id);
  expect(after).toBeSuccess();
  return after.data!;
}

test.describe('SMS Template Catalogue', () => {
  test.beforeEach(async ({ context }) => protectSession(context));

  test(
    "SMS Template Catalogue || Validate the list shows an error with Retry when it can't load offline, and recovers",
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, context }) => {
      test.fixme(true, BUG_OFFLINE_NO_ERROR);
      const list = new SmsTemplatesListPage(page);
      try {
        await page.goto('/notifications/sms/instances');
        await context.setOffline(true);
        await list.templatesTabButton().click({ force: true, timeout: 15000, noWaitAfter: true });
        await expect(list.errorResult()).toBeVisible({ timeout: 10000 });
        await expect(page.getByRole('button', { name: /retry/i })).toBeVisible();
      } finally {
        await context.setOffline(false);
        await page.unrouteAll({ behavior: 'ignoreErrors' });
      }
    },
  );

  test(
    'SMS Template Catalogue || Validate search, filter and paging keep the query and filters when offline',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, context, arrange }) => {
      test.info().annotations.push({
        type: 'case-mismatch',
        description:
          'The catalogue has only a search box (by template name or key, picked from a "Search by" ' +
          'combobox) — there is no separate Filter control and no visible status filter (dev ' +
          '2026-12-13), so only the search query is exercised here; "filter" in the case has nothing ' +
          'built to test yet.',
      });
      const published = await arrange.publishedTemplate();
      const name = englishName(published);
      const list = await new SmsTemplatesListPage(page).goto();
      const searchInput = page.getByPlaceholder('Search by template name');
      await searchInput.fill(name);
      await expect(await list.search(name)).toBeVisible();
      try {
        await context.setOffline(true);
        await expect(searchInput).toHaveValue(name);
      } finally {
        await context.setOffline(false);
        await page.unrouteAll({ behavior: 'ignoreErrors' });
      }
      await expect(searchInput).toHaveValue(name);
      await expect(page.getByRole('row').filter({ hasText: name })).toBeVisible({ timeout: 10000 });
    },
  );

  test(
    'SMS Template Catalogue || Validate a server error when loading the list or the version history',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, context, arrange }) => {
      const published = await arrange.publishedTemplate();
      const name = englishName(published);
      const list = new SmsTemplatesListPage(page);

      try {
        await page.goto('/notifications/sms/instances');
        await page.route('**/sms-templates/list', (route) => route.fulfill({ status: 500, json: serverErrorEnvelope() }));
        await list.templatesTabButton().click({ force: true, timeout: 15000, noWaitAfter: true });
        await expect(list.errorResult()).toBeVisible({ timeout: 10000 });
        await expect(list.errorResult()).not.toContainText(/exception|stack|qc\.stack/i);
      } finally {
        await page.unrouteAll({ behavior: 'ignoreErrors' });
      }

      await list.goto();
      const row = await list.search(name);
      await expect(row).toBeVisible({ timeout: 10000 });
      const historyBtn = page.getByRole('button', { name: `Version history: ${name}` });
      await expect(historyBtn).toBeVisible();
      try {
        await page.route('**/sms-templates/*/versions/list', (route) => route.fulfill({ status: 500, json: serverErrorEnvelope() }));
        const dialog = await list.openVersionHistory(name);
        const dialogError = dialog.errorResult;
        await expect(dialogError).toBeVisible({ timeout: 10000 });
        await expect(dialogError).not.toContainText(/exception|stack|qc\.stack/i);
      } finally {
        await page.unrouteAll({ behavior: 'ignoreErrors' });
      }
    },
  );

  test(
    'SMS Template Catalogue || Validate a session that expires while browsing asks you to sign in',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, context, arrange }) => {
      test.info().annotations.push({
        type: 'case-mismatch',
        description:
          'The case signs out in another tab; that would end the session every worker shares, so the ' +
          'expiry is simulated with a 401 on the catalogue list (logout calls are blocked).',
      });
      test.setTimeout(60000);
      await arrange.draftTemplate();
      const list = await new SmsTemplatesListPage(page).goto();
      const searchInput = page.getByPlaceholder('Search by template name');
      // Confirms the real (not yet faked) list actually loaded first — otherwise a slow/expired
      // dev session could already have left the list before the 401 route below is even armed,
      // which would make the rest of this test meaningless.
      await expect(searchInput).toBeVisible({ timeout: 20000 });
      try {
        await page.route('**/sms-templates/list', (route) => route.fulfill({ status: 401, body: '' }));
        // A 401 does not poll on its own: a fresh request (a new search) is what surfaces it.
        await expect(async () => {
          await searchInput.fill('qc-trigger-refetch', { timeout: 5000 });
        }).toPass({ timeout: 20000 });
        await page.waitForURL(/\/login/, { timeout: 15000 });
      } finally {
        await page.unrouteAll({ behavior: 'ignoreErrors' }).catch(() => undefined);
      }
    },
  );

  test(
    "SMS Template Catalogue || Validate the version history shows each version's change note, author and date (S3, BR-04)",
    { tag: ['@regression', '@web'] },
    async ({ page, arrange, smsTemplates }) => {
      test.fixme(true, BUG_25067);
      const v1 = await arrange.publishedTemplate();
      const name = englishName(v1);
      const v2 = await publishNext(smsTemplates, v1, 'qc automation v2');
      await publishNext(smsTemplates, v2, 'qc automation v3');

      const list = await new SmsTemplatesListPage(page).goto();
      await list.search(name);
      const dialog = await list.openVersionHistory(name);
      await expect(dialog.root).toBeVisible();

      for (const n of [1, 2, 3]) {
        await expect(dialog.version(n)).toBeVisible({ timeout: 10000 });
      }
      await expect(dialog.version(2)).toContainText('qc automation v2');
      await expect(dialog.version(3)).toContainText('qc automation v3');

      // BR-04/Scenario 3: the note, who made it, and when. The author is whatever line is left once
      // the label, the status pill, the note and the date are taken out.
      await expect(dialog.version(3)).toContainText(DATE_TEXT);
      expect(authorLines(await dialog.version(3).innerText(), 3, 'qc automation v3'), 'the author line').not.toEqual([]);
    },
  );

  test(
    '[local] 25158: the version history shows each version with its label, change note and date',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange, smsTemplates }) => {
      const v1 = await arrange.publishedTemplate();
      const name = englishName(v1);
      const v2 = await publishNext(smsTemplates, v1, 'qc automation v2');
      await publishNext(smsTemplates, v2, 'qc automation v3');

      const list = await new SmsTemplatesListPage(page).goto();
      await list.search(name);
      const dialog = await list.openVersionHistory(name);
      for (const n of [1, 2, 3]) {
        await expect(dialog.version(n)).toBeVisible({ timeout: 10000 });
        await expect(dialog.version(n)).toContainText(DATE_TEXT);
      }
      await expect(dialog.version(2)).toContainText('qc automation v2');
      await expect(dialog.version(3)).toContainText('qc automation v3');
      await expect(dialog.version(3)).toContainText(/Current/);
    },
  );

  test(
    'UI || SMS Template Catalogue || Version history (Web)',
    { tag: ['@regression', '@web', '@ui'] },
    async ({ page, arrange }) => {
      // Checks visible elements only (no pixel/visual diff). Bug 25316 listed the gaps against the
      // Figma frame: no author line, no Close button. The Close button is there now (dev
      // 2026-12-14); the author line is still missing (bug 25067).
      test.fixme(true, BUG_25067);
      const published = await arrange.publishedTemplate();
      const name = englishName(published);

      const list = await new SmsTemplatesListPage(page).goto();
      await list.search(name);
      const dialog = await list.openVersionHistory(name);

      await expect(dialog.root).toBeVisible();
      await expect(dialog.heading).toBeVisible();
      await expect(dialog.version(1)).toBeVisible({ timeout: 10000 });
      await expect(dialog.closeButton).toBeVisible();

      await expect(dialog.version(1)).toContainText(DATE_TEXT);
      const note1 = (published.versions ?? []).find((v) => v.number === 1)?.changeNote ?? '';
      expect(authorLines(await dialog.version(1).innerText(), 1, note1), 'the author line').not.toEqual([]);

      await dialog.close();
      await expect(dialog.root).toHaveCount(0);
    },
  );

  test(
    '[local] 25170: the version history dialog shows its heading, a version card with a date, and closes',
    { tag: ['@regression', '@web', '@ui'] },
    async ({ page, arrange }) => {
      const published = await arrange.publishedTemplate();
      const name = englishName(published);
      const list = await new SmsTemplatesListPage(page).goto();
      await list.search(name);
      const dialog = await list.openVersionHistory(name);
      await expect(dialog.root).toBeVisible();
      await expect(dialog.heading).toBeVisible();
      await expect(dialog.version(1)).toBeVisible({ timeout: 10000 });
      await expect(dialog.version(1)).toContainText(DATE_TEXT);
      await expect(dialog.closeButton).toBeVisible();
      await dialog.close();
      await expect(dialog.root).toHaveCount(0);
    },
  );
});
