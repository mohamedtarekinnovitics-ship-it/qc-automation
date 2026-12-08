// tests/notification/_checks/web-opens-arranged-sms-template.check.web.spec.ts: Phase 0's web
// check (design §8, Task 10 — "done when one [local] API check and one [local] web check run
// green against dev"). Arranges a draft template through the API (notification-fixtures.ts's
// `arrange`), opens it in the real editor through the page object, and asserts the EN name shown
// matches what was arranged. The `.web.spec.ts` suffix is what routes it to the web-e2e lane
// (playwright.config.ts), not its `_checks/` directory.
import { test, expect } from '../../web-e2e/web-test';
import { SmsTemplateEditorPage } from '../../web-e2e/pages/notification/sms/sms-template-editor-page';
import { Language } from '../support/pinned-dev-enums';

test('[local] web: the platform admin opens an arranged SMS template in the editor', async ({ page, arrange }) => {
  const detail = await arrange.draftTemplate();
  const enName = detail.names?.find((entry) => entry.language === Language.English)?.name;
  expect(enName, 'arranged template should have an English name').toBeTruthy();

  const editor = new SmsTemplateEditorPage(page);
  await editor.open(detail.id!, enName!);

  await expect(editor.nameInput).toHaveValue(enName!);
});
