// tests/notification/ntf-003-templates/sms/sms-template-catalogue-list.web.spec.ts: Phase 2 Group A
// — the "SMS Template Catalogue || ..." list cases (ADO 25155, 25156, 25157, 25159, 25160, 25161,
// 25162, 25163, 25164, 22171). Web-only (design §6.10); arranges through `arrange`/
// `arrangeSharedTemplate`, acts through `SmsTemplatesListPage`/`SmsTemplateEditorPage`, and never
// touches a shared system template (S6/S7's "inherited" cases use our own platform template,
// shared through `arrangeSharedTemplate`, same house rule as sms-template-inheritance.api.spec.ts).
//
// Probed read-only on dev 2026-12-13 (`_probe-a-catalogue-list.web.spec.ts`, deleted after):
// - Columns, left to right: Template key, Template name, Source, Published, Draft, Status, Actions.
//   `Published`/`Draft` cells read "V.<n>" or "—"; `Status` is Draft/Published/Retired.
// - `Source` is "Own" for a template at the caller's own level, or a comma-joined badge list for an
//   inherited one — observed "Inherited, System, Shared, Preference-exempt" for a real inherited
//   system template (tenant-a, `system.password-reset`). No separate "Disabled" badge was observed
//   (no own-level control flips `isEnabled` from this slice — see the question below).
// - The "Search by" control is a two-option Ant Select (Template name — the default — or Template
//   key); no other field is offered, which is how "filter by any field other than key or name" (S2)
//   actually plays out: the option does not exist to pick. The no-match empty state is a real
//   sentence: "No SMS template matches {term}.\nTry another term, or search by the other field."
// - Template key and Template name column headers are real sorts: clicking either reverses the
//   full visible row order every click. Source/Published/Draft/Status render the same header
//   chrome but clicking them is a silent no-op — no order change, no toast, no alert (case-mismatch
//   against S2's "refused with a message", kept as case-mismatch 1 below).
// - The grid is paged (Ant pagination, page items by title, e.g. ".ant-pagination-item-2"); dev's
//   own tenant-a data already has 7 pages, so BR-08 needs no synthetic data.
// - A draft's missing-language text has no indicator on the editor's tab or body until Publish is
//   clicked — same UX 1 finding already on file for the editor slice (missing text shows as a
//   role="alert" under the message box, only on the language that needs it, only after Publish).
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../../../web-e2e/web-test';
import { SmsTemplatesListPage } from '../../../web-e2e/pages/notification/sms/sms-templates-list-page';
import { SmsTemplateEditorPage } from '../../../web-e2e/pages/notification/sms/sms-template-editor-page';
import { AppLanguageSwitch } from '../../../web-e2e/pages/components/app-language-switch';
import { arrangeSharedTemplate } from '../../support/shared-template';
import { draftFrom } from '../../support/sms-templates-api';
import { Language } from '../../support/pinned-dev-enums';
import { englishName, findInherited, findSystem } from '../../support/sms-template-readers';

// Row 0 is the header row; data rows start at 1. Matches the confirmed cell order (dev 2026-12-13
// probe) `SmsTemplatesListPage.statusCell`/`sourceCell`/`publishedCell`/`draftCell` already use.
async function visibleKeys(page: Page): Promise<string[]> {
  const rows = page.getByRole('row');
  const count = await rows.count();
  const keys: string[] = [];
  for (let i = 1; i < count; i++) {
    keys.push((await rows.nth(i).getByRole('cell').nth(0).innerText()).trim());
  }
  return keys;
}

function caseMismatch(description: string): void {
  test.info().annotations.push({ type: 'case-mismatch', description });
}

test.describe('SMS Template Catalogue', () => {
  test(
    'SMS Template Catalogue || Validate the template list shows key, name, status, shared and own/inherited for each template (S1)',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange, smsTemplates }) => {
      // Own row: a plain qc draft at the caller's own (platform) level.
      const own = await arrange.draftTemplate();
      const list = new SmsTemplatesListPage(page);
      await list.goto();
      // Dev is a shared, heavily-loaded environment (several automation runs write to it
      // concurrently), hence the generous timeouts in this test rather than the default 5s.
      const ownRow = await list.search(englishName(own));
      await expect(ownRow).toBeVisible({ timeout: 20000 });
      await expect(list.sourceCell(ownRow)).toHaveText('Own');
      await expect(list.statusCell(ownRow)).toHaveText('Draft');

      // Shared/system row: a real system template, read-only (never edited). This list is the
      // platform's, which owns its system templates, so the row reads "Own, System, Shared,
      // Preference-exempt" (dev 2026-12-14); the "Inherited" label is a tenant's view, checked in
      // 25162. TODO(Q10-A1): no own-level control in this slice flips a template's `isEnabled`, so
      // the "disabled" badge this step also asks for could not be produced or observed here.
      const system = await findSystem(smsTemplates);
      test.skip(!system, 'no system SMS template on the platform');
      const list2 = new SmsTemplatesListPage(page);
      await list2.goto();
      await list2.searchByKey(system!.key!);
      const sharedRow = page.getByRole('row').filter({ hasText: system!.key! });
      await expect(sharedRow).toBeVisible({ timeout: 20000 });
      const sourceText = await list2.sourceCell(sharedRow).innerText();
      for (const label of ['Own', 'System', 'Shared', 'Preference-exempt']) {
        expect(sourceText).toContain(label);
      }
      // BR-01's "has a published version services can use" is the Published column itself.
      await expect(list2.publishedCell(sharedRow)).not.toHaveText('—');
    },
  );

  test(
    'SMS Template Catalogue || Validate searching by key or name filters the list, with the empty-result message (S2)',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange }) => {
      const draft = await arrange.draftTemplate();
      const name = englishName(draft);
      const key = draft.key!;
      const list = new SmsTemplatesListPage(page);

      // Dev is a shared, heavily-loaded environment (several automation runs write to it
      // concurrently, platform alone now carries well over a hundred templates): the search box's
      // own debounce plus a slower list call need generous timeouts, not the default 5s.
      await list.goto();
      const byName = await list.search(name);
      await expect(byName).toBeVisible({ timeout: 20000 });
      await expect(byName).toHaveCount(1);

      await list.goto();
      await list.searchByKey(key);
      const byKey = page.getByRole('row').filter({ hasText: name });
      await expect(byKey).toBeVisible({ timeout: 20000 });
      await expect(byKey).toHaveCount(1);

      await list.goto();
      await list.search('qc-automation-no-such-template-zzz');
      const main = page.getByRole('main');
      await expect(main).toContainText('No SMS template matches', { timeout: 20000 });
      await expect(main).toContainText('qc-automation-no-such-template-zzz');
      // Dev's own empty state swaps out the whole table (header row included), so no row of any
      // kind is left (confirmed on dev 2026-12-13): nothing further to check once the message shows.
    },
  );

  test(
    'SMS Template Catalogue || Validate sorting by key or name, and that any other filter or sort is refused (S2)',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange }) => {
      // Dev is a shared environment other automation runs also write to concurrently, so neither
      // "the full list" nor "which page a row lands on" is stable between two reads. A random,
      // run-unique key fragment (shared by these two templates only) filters the grid down to just
      // them first (search-by-key), so the comparison never depends on total row count or paging —
      // only the *relative* order of these two is checked.
      const base = arrange.builder().build().key;
      const a = await arrange.draftTemplate(arrange.builder().withKey(`${base}-sorta`));
      const b = await arrange.draftTemplate(arrange.builder().withKey(`${base}-sortb`));
      const keyA = a.key!;
      const keyB = b.key!;
      const list = new SmsTemplatesListPage(page);

      async function filterToPair(): Promise<void> {
        await list.goto();
        await list.searchByKey(base);
        // The search box debounces before its list call fires; without waiting for the filtered
        // row to actually land, an immediate sort click can race it and sort the *unfiltered* list.
        // Dev is shared and heavily loaded by other concurrent automation, hence the generous wait.
        await expect(page.getByRole('row').filter({ hasText: keyA })).toBeVisible({ timeout: 20000 });
      }

      async function relativeOrder(): Promise<'a-before-b' | 'b-before-a'> {
        const keys = await visibleKeys(page);
        const indexA = keys.indexOf(keyA);
        const indexB = keys.indexOf(keyB);
        expect(indexA, `${keyA} not visible while filtered to ${base}`).toBeGreaterThanOrEqual(0);
        expect(indexB, `${keyB} not visible while filtered to ${base}`).toBeGreaterThanOrEqual(0);
        return indexA < indexB ? 'a-before-b' : 'b-before-a';
      }

      // Each click's resort is an async re-render (and, filtered, a fresh list call); polling for
      // the *other* relative order — instead of reading once right after the click — is what makes
      // this wait for it rather than racing it.
      await filterToPair();
      await list.columnHeader('Template key').click();
      const byKeyFirst = await relativeOrder();
      await list.columnHeader('Template key').click();
      await expect.poll(relativeOrder).not.toBe(byKeyFirst);

      await filterToPair();
      await list.columnHeader('Template name').click();
      const byNameFirst = await relativeOrder();
      await list.columnHeader('Template name').click();
      await expect.poll(relativeOrder).not.toBe(byNameFirst);

      // "Filter ... by any field other than key or name": the Search-by selector only ever offers
      // these two fields (dev 2026-12-13 probe) — there is no third option to attempt.
      await list.goto();
      const combo = page.getByRole('combobox', { name: 'Search by' });
      await combo.click({ force: true });
      // Ant's dropdown list renders an options row that can sit outside the (headless) viewport, so
      // `toBeVisible` is unreliable here (same class of artifact as the Actions columnheader, Task
      // group A probe 2026-12-13); the accessible names of the two attached options are the check.
      const options = page.getByRole('option');
      await expect(options).toHaveCount(2);
      await expect(page.getByRole('option', { name: 'Template name' })).toBeAttached();
      await expect(page.getByRole('option', { name: 'Template key' })).toBeAttached();
      await page.keyboard.press('Escape');

      // "Sort ... by any field other than key or name": case-mismatch — dev does not refuse this
      // with a message; clicking Source/Published/Draft/Status is a silent no-op.
      caseMismatch(
        'Dev does not refuse sorting/filtering by another field with a message: the Search-by ' +
          'selector simply has no other option, and clicking another column header is a silent ' +
          'no-op (no order change, no toast, no alert).',
      );
      await filterToPair();
      const beforeOtherSort = await relativeOrder();
      for (const header of ['Source', 'Published', 'Draft', 'Status'] as const) {
        await list.columnHeader(header).click();
        expect(await relativeOrder()).toBe(beforeOtherSort);
      }
    },
  );

  test(
    'SMS Template Catalogue || Validate the published and draft versions are labelled (S4, BR-02)',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange, smsTemplates }) => {
      const published = await arrange.publishedTemplate();
      const id = published.id!;
      const name = englishName(published);

      // Publish twice more (API) to reach a published version 3, then save once more without
      // publishing so the template also carries a newer (version 4) draft.
      let current = await smsTemplates.get(id);
      for (let i = 0; i < 2; i++) {
        expect(current).toBeSuccess();
        const saved = await smsTemplates.saveDraft(id, draftFrom(current.data!), current.data!.version!);
        expect(saved).toBeSuccess();
        const afterSave = await smsTemplates.get(id);
        expect(afterSave).toBeSuccess();
        expect(await smsTemplates.publish(id, afterSave.data!.version!)).toBeSuccess();
        current = await smsTemplates.get(id);
      }
      expect(current.data?.currentVersion).toBe(3);
      const draftSave = await smsTemplates.saveDraft(id, draftFrom(current.data!), current.data!.version!);
      expect(draftSave).toBeSuccess();
      const final = await smsTemplates.get(id);
      expect(final.data?.draftVersion).toBe(4);

      const list = new SmsTemplatesListPage(page);
      await list.goto();
      const row = await list.search(name);
      await expect(row).toBeVisible({ timeout: 20000 });
      await expect(list.publishedCell(row)).toHaveText('V.3');
      await expect(list.draftCell(row)).toHaveText('V.4');
      await expect(list.statusCell(row)).toHaveText('Published');
    },
  );

  test(
    'SMS Template Catalogue || Validate a language with no text is shown as missing in the details (S5, BR-05)',
    { tag: ['@regression', '@web'] },
    async ({ page, arrange }) => {
      // case-mismatch: the editor's tab/body carry no missing-language indicator until Publish is
      // clicked (same UX 1 finding already on file for the editor slice); the only place the
      // missing language is actually listed is the role="alert" under the message box, shown only
      // on the Arabic tab, only after Publish.
      caseMismatch(
        'The editor shows no missing-language indicator until Publish is clicked (same as UX 1 in ' +
          'the editor findings): the message is a role="alert" under the message box, shown only ' +
          'on the Arabic tab after Publish, not a passive "details" badge.',
      );
      const draft = await arrange.draftTemplate(arrange.builder().withoutText(Language.Arabic));
      const editor = new SmsTemplateEditorPage(page);
      await editor.open(draft.id!, englishName(draft), draft.draftVersion!);
      await editor.messageInput.waitFor({ state: 'visible' });

      await editor.publish();
      await editor.languageTabs.select('Arabic');
      await expect(editor.messageAlert.filter({ hasText: 'Arabic' })).toBeVisible();
    },
  );

  test.describe('tenant persona', () => {
    test.use({ persona: { tenant: 'primary', role: 'admin' } });

    test(
      "SMS Template Catalogue || Validate a platform template that isn't shared is hidden from tenants (S6, BR-06)",
      { tag: ['@regression', '@web'] },
      async ({ page, arrange, apiAs, cleanup }) => {
        const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup }, undefined, false);
        const list = new SmsTemplatesListPage(page);
        await list.goto();
        await list.searchByKey(shared.key);
        // Not visible at all, not even as disabled: dev's own empty state replaces the whole table
        // (header row included, same as S2's no-match case), so the no-match message is the check.
        await expect(page.getByRole('main')).toContainText('No SMS template matches', { timeout: 20000 });
      },
    );

    test(
      "SMS Template Catalogue || Validate inherited and own templates can be told apart on a tenant's list (S7, BR-01)",
      { tag: ['@regression', '@web'] },
      async ({ page, arrange, apiAs, cleanup }) => {
        const shared = await arrangeSharedTemplate({ apiAs, arrange, cleanup });
        const own = await arrange.draftTemplate();

        const list = new SmsTemplatesListPage(page);
        await list.goto();
        await list.searchByKey(shared.key);
        // Find the row by its key, so a stale row from before the filter cannot match.
        const inheritedRow = page.getByRole('row').filter({ hasText: shared.key });
        await expect(inheritedRow).toBeVisible({ timeout: 20000 });
        await expect(list.sourceCell(inheritedRow)).toContainText('Inherited');

        await list.goto();
        const ownRow = await list.search(englishName(own));
        await expect(ownRow).toBeVisible({ timeout: 20000 });
        await expect(list.sourceCell(ownRow)).toHaveText('Own');
      },
    );

    test(
      'SMS Template Catalogue || Validate the list is paged (BR-08)',
      { tag: ['@regression', '@web'] },
      async ({ page }) => {
        // tenant-a already carries more SMS templates than fit on one page (dev 2026-12-13 probe:
        // 7 pages at the default page size) — BR-08 needs no synthetic data to see it.
        const list = new SmsTemplatesListPage(page);
        await list.goto();
        await expect(list.paginationPage(2)).toBeVisible({ timeout: 20000 });
        const page1Keys = await visibleKeys(page);

        await list.paginationPage(2).click();
        // Dev is shared and heavily loaded; poll for the page to actually change instead of reading
        // once right after the click.
        await expect.poll(() => visibleKeys(page), { timeout: 20000 }).not.toEqual(page1Keys);
        const page2Keys = await visibleKeys(page);
        expect(page2Keys.length).toBeGreaterThan(0);
      },
    );
  });

  test(
    'SMS Template Catalogue || Validate a branch administrator has no catalogue screen (BR-07)',
    { tag: ['@regression', '@web'] },
    async ({ page }) => {
      // TODO(Q15): the test-account catalogue (src/shared/test-users/catalogue.ts) has exactly one
      // role, 'admin', for every tenant — there is no branch-administrator persona to sign in as.
      // Cannot be built until a branch-admin account/persona exists in the catalogue.
      test.fixme(true, 'Not buildable (Q15): no branch-administrator persona in the test-account catalogue.');
      void page;
    },
  );
});

test.describe('UI || SMS Template Catalogue', () => {
  test(
    'UI || SMS Template Catalogue || Templates list (Web)',
    // Elements-only check (per the automation brief): confirms the documented visible elements are
    // present and rendered, not a Figma pixel comparison (no Figma frame was available to this
    // agent to diff against).
    { tag: ['@regression', '@web', '@ui'] },
    async ({ page, arrange, smsTemplates }) => {
      const own = await arrange.draftTemplate();
      const list = new SmsTemplatesListPage(page);
      await list.goto();

      // "Actions" is left to the row-level buttons check below: dev renders a second, hidden
      // columnheader with the same accessible name (an Ant Table sticky-header artifact, Task group
      // A probe 2026-12-13), so a strict `toBeVisible` on it is unreliable; the row buttons already
      // prove the column itself is there and working.
      // Dev is shared and heavily loaded by other concurrent automation, hence the generous timeouts
      // throughout this test rather than the default 5s.
      const columnNames = ['Template key', 'Template name', 'Source', 'Published', 'Draft', 'Status'] as const;
      for (const name of columnNames) {
        await expect(list.columnHeader(name)).toBeVisible({ timeout: 20000 });
      }
      await expect(page.getByPlaceholder(/Search by template/i)).toBeVisible();
      await expect(page.getByRole('combobox', { name: 'Search by' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Create template' })).toBeVisible();

      const ownRow = await list.search(englishName(own));
      await expect(ownRow).toBeVisible({ timeout: 20000 });
      await expect(list.editButton(englishName(own))).toBeVisible();
      await expect(ownRow.getByRole('button', { name: `Version history: ${englishName(own)}` })).toBeVisible();

      // A shared/system badge row, read-only.
      const system = await findInherited(smsTemplates, (item) => item.isSystem === true);
      if (system) {
        await list.goto();
        await list.searchByKey(system.key!);
        const row = page.getByRole('row').filter({ hasText: system.name ?? '' });
        await expect(row).toBeVisible({ timeout: 20000 });
        await expect(list.sourceCell(row)).toContainText('Inherited');
      }

      // RTL: the list's own landmark renders right-to-left once the app language is switched.
      await new AppLanguageSwitch(page).select('Arabic');
      try {
        await expect(page.getByRole('main')).toHaveCSS('direction', 'rtl');
      } finally {
        await new AppLanguageSwitch(page).select('English');
      }
    },
  );
});
