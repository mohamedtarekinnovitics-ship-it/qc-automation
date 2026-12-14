// tests/notification/ntf-003-templates/sms/sms-template-editor-network.web.spec.ts:
// rest-of-Phase-1 Task 8 — the editor's network-failure cases (ADO 14916, 14915, 14917, 14919,
// 14918). Failures are simulated in the browser: `page.route` for a server answer, and
// `context.setOffline` for no connection. Every test restores the network in `finally`, and any
// logout/sign-out call is blocked so a test can never end the session other workers share.
// Observed on dev 2026-12-13: a 500 shows "Something went wrong" with no detail; a 401 shows a
// session-expired toast and goes to /login; an offline save shows nothing at all (Bug 6); an
// editor opened offline shows an empty "New SMS Template" form (Bug 7).
import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../../../web-e2e/web-test';
import { SmsTemplateEditorPage } from '../../../web-e2e/pages/notification/sms/sms-template-editor-page';
import { SmsTemplatesListPage } from '../../../web-e2e/pages/notification/sms/sms-templates-list-page';
import { Toast } from '../../../web-e2e/pages/components/toast';
import { Language } from '../../support/pinned-dev-enums';
import { draftText, englishName } from '../../support/sms-template-readers';

const DRAFT_ROUTE = '**/sms-templates/*/draft';
const BUG_6 = 'Product bug (dev 2026-12-13): an offline Save as draft shows no message at all (Bug 6).';
const BUG_7 = 'Product bug (dev 2026-12-13): the editor opened offline shows an empty "New SMS Template" form, no error or Retry (Bug 7).';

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

async function restoreNetwork(page: Page, context: BrowserContext): Promise<void> {
  await context.setOffline(false);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
}

// Counts successful draft PUTs on this page.
function countSavedDrafts(page: Page): () => number {
  let saved = 0;
  page.on('response', (response) => {
    if (response.request().method() === 'PUT' && /\/sms-templates\/[^/]+\/draft$/.test(response.url()) && response.ok()) saved++;
  });
  return () => saved;
}

test.describe('SMS Template Editor', () => {
  test.beforeEach(async ({ context }) => protectSession(context));

  test(
    'SMS Template Editor || Validate a server error on save shows a generic error message and keeps the content',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, context, arrange, smsTemplates }) => {
      test.fixme(
        true,
        'Product bug (dev 2026-12-13): on a 500 the editor shows the server responseMessage to the user ' +
          '(e.g. exception text) instead of only a generic message (Bug 8).',
      );
      const draft = await arrange.draftTemplate();
      const before = draftText(draft, Language.English);
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft));
      try {
        // te-st-12#12-04: the mock uses the real BaseResponse envelope shape, with a leaked
        // exception text in responseMessage so the test proves the UI does not show it.
        await page.route(DRAFT_ROUTE, (route) => route.fulfill({ status: 500, json: serverErrorEnvelope() }));
        await editor.messageInput.fill('qc automation server error {customer_name}');
        await editor.saveAsDraft();
        const error = new Toast(page).error;
        await expect(error).toBeVisible();
        await expect(error).not.toContainText(/exception|stack|qc\.stack/i);
        await expect(editor.messageInput).toHaveValue('qc automation server error {customer_name}');
      } finally {
        await restoreNetwork(page, context);
      }
      expect(draftText((await smsTemplates.get(draft.id!)).data, Language.English)).toBe(before);
    },
  );

  // Split from the fixme case above (Mohamed's rule, 2026-12-13): everything except the leaked
  // message (Bug 8) runs on its own — an error shows, the content is kept, nothing is saved.
  test(
    '[local] 14916: a server error on save shows an error, keeps the content and saves nothing',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, context, arrange, smsTemplates }) => {
      const draft = await arrange.draftTemplate();
      const before = draftText(draft, Language.English);
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft));
      const text = 'qc automation server error {customer_name}';
      try {
        await page.route(DRAFT_ROUTE, (route) => route.fulfill({ status: 500, json: serverErrorEnvelope() }));
        await editor.messageInput.fill(text);
        await editor.saveAsDraft();
        await expect(new Toast(page).error).toBeVisible();
        await expect(editor.messageInput).toHaveValue(text);
      } finally {
        await restoreNetwork(page, context);
      }
      expect(draftText((await smsTemplates.get(draft.id!)).data, Language.English)).toBe(before);
    },
  );

  test(
    'SMS Template Editor || Validate Save as draft with no connection keeps the content and saves the draft once after reconnecting',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, context, arrange, smsTemplates }) => {
      test.fixme(true, BUG_6);
      const draft = await arrange.draftTemplate();
      const before = draftText(draft, Language.English);
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft));
      const savedDrafts = countSavedDrafts(page);
      const text = 'qc automation offline save {customer_name}';
      try {
        await editor.messageInput.fill(text);
        await context.setOffline(true);
        await editor.saveAsDraft();
        await expect(new Toast(page).error).toBeVisible();
        await expect(editor.messageInput).toHaveValue(text);
      } finally {
        await restoreNetwork(page, context);
      }
      expect(draftText((await smsTemplates.get(draft.id!)).data, Language.English)).toBe(before);

      await editor.saveAsDraft();
      await expect(new Toast(page).success).toBeVisible();
      expect(savedDrafts()).toBe(1);
      const after = await smsTemplates.get(draft.id!);
      expect(after.data?.draftVersion).toBe(draft.draftVersion);
      expect(after.data?.currentVersion ?? null).toBe(draft.currentVersion ?? null);
      expect(draftText(after.data, Language.English)).toBe(text);

      await editor.open(draft.id!, englishName(draft));
      await expect(editor.messageInput).toHaveValue(text);
    },
  );

  // Split from the fixme case above (Mohamed, 2026-12-13): everything except the missing offline
  // message (Bug 6) runs on its own — content kept, nothing saved offline, one save after reconnecting.
  test(
    '[local] 14915: after an offline save, reconnecting and saving saves the draft exactly once',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, context, arrange, smsTemplates }) => {
      // Going offline and back plus two saves can pass 30s on a loaded dev (timed out 2026-12-14).
      test.slow();
      const draft = await arrange.draftTemplate();
      const before = draftText(draft, Language.English);
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft));
      const savedDrafts = countSavedDrafts(page);
      const text = 'qc automation offline save {customer_name}';
      try {
        await editor.messageInput.fill(text);
        await context.setOffline(true);
        await editor.saveAsDraft();
        await expect(editor.messageInput).toHaveValue(text);
      } finally {
        await restoreNetwork(page, context);
      }
      expect(draftText((await smsTemplates.get(draft.id!)).data, Language.English)).toBe(before);

      await editor.saveAsDraft();
      await expect(new Toast(page).success).toBeVisible();
      expect(savedDrafts()).toBe(1);
      const after = await smsTemplates.get(draft.id!);
      expect(after.data?.draftVersion).toBe(draft.draftVersion);
      expect(draftText(after.data, Language.English)).toBe(text);
    },
  );

  test(
    'SMS Template Editor || Validate SMS template editor shows a retry when it cannot load offline',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, context, arrange }) => {
      test.fixme(true, BUG_7);
      const draft = await arrange.draftTemplate();
      const name = englishName(draft);
      const list = await new SmsTemplatesListPage(page).goto();
      await list.search(name);
      await expect(list.editButton(name)).toBeVisible();
      const editor = new SmsTemplateEditorPage(page);
      try {
        await context.setOffline(true);
        await list.editButton(name).click();
        await expect(editor.errorState).toBeVisible();
        await expect(editor.retryButton).toBeVisible();
      } finally {
        await restoreNetwork(page, context);
      }
      await editor.retryButton.click();
      await expect(editor.nameInput).toHaveValue(name);
      await expect(editor.languageTabs.selected()).toBeVisible();
      await expect(editor.messageInput).toBeVisible();
      await expect(editor.preview).toBeVisible();
    },
  );

  test(
    'SMS Template Editor || Validate unsaved work in each language is kept after a failed save',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, context, arrange, smsTemplates }) => {
      test.fixme(true, BUG_6);
      const draft = await arrange.draftTemplate();
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft));
      const english = 'qc automation English kept {customer_name}';
      const arabic = 'مرحبا محفوظ {customer_name}';
      try {
        await editor.messageInput.fill(english);
        await editor.languageTabs.select('Arabic');
        await editor.messageInput.fill(arabic);
        await context.setOffline(true);
        await editor.saveAsDraft();
        await expect(new Toast(page).error).toBeVisible();
      } finally {
        await restoreNetwork(page, context);
      }
      await editor.languageTabs.select('English');
      await expect(editor.messageInput).toHaveValue(english);
      await editor.languageTabs.select('Arabic');
      await expect(editor.messageInput).toHaveValue(arabic);

      await editor.saveAsDraft();
      await expect(new Toast(page).success).toBeVisible();
      const after = await smsTemplates.get(draft.id!);
      expect(after.data?.currentVersion ?? null).toBe(draft.currentVersion ?? null);
      expect(draftText(after.data, Language.English)).toBe(english);
      expect(draftText(after.data, Language.Arabic)).toBe(arabic);
    },
  );

  test(
    'SMS Template Editor || Validate a session that expires while saving asks to sign in',
    { tag: ['@regression', '@web', '@error-paths'] },
    async ({ page, context, arrange }) => {
      test.info().annotations.push({
        type: 'case-mismatch',
        description:
          'The case signs out in another tab; that would end the session every worker shares, so the expiry is ' +
          'simulated with a 401 on the draft save (logout calls are blocked).',
      });
      const draft = await arrange.draftTemplate();
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft));
      try {
        // Empty body on purpose: dev's real 401 has no envelope at all (pinned 2026-12-13, TC 22375).
        await page.route(DRAFT_ROUTE, (route) => route.fulfill({ status: 401, body: '' }));
        await editor.messageInput.fill('qc automation session expired {customer_name}');
        await editor.saveAsDraft();
        await page.waitForURL(/\/login/);
      } finally {
        await restoreNetwork(page, context);
      }
    },
  );
});
