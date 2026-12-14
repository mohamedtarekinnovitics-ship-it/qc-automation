// tests/web-e2e/pages/components/placeholder-picker.ts: the editor's "Parameters" dialog
// ("Customization Selector"). Probed on dev 2026-12-13 (rest-of-Phase-1 Task 7): tabs Customer,
// Transaction, Date & time, Links; each placeholder is a button named after it (e.g.
// "customer_name"); picking one inserts `{name}` at the cursor and closes the dialog. The dialog
// also has "Close" and "Cancel" buttons. No `expect` here (te-st-09).
import type { Locator } from '@playwright/test';

const NOT_OPTIONS = new Set(['Close', 'Cancel']);

export class PlaceholderPicker {
  readonly tabs: Locator;

  constructor(readonly root: Locator) {
    this.tabs = root.getByRole('tab');
  }

  // The placeholder buttons of the open tab.
  options(): Locator {
    return this.root.getByRole('button').filter({ hasNotText: /^(Close|Cancel)$/ });
  }

  // Every option name across all tabs, in tab order.
  // Waits for the tabs, and for each tab's first option, before reading: a one-shot all() on a
  // dialog still rendering returned no tabs at all under load (dev 2026-12-14, TC 22145).
  // first() is only a readiness wait here, not the thing being checked.
  async allOptionNames(): Promise<string[]> {
    const names: string[] = [];
    await this.tabs.first().waitFor({ state: 'visible' });
    for (const tab of await this.tabs.all()) {
      await tab.click();
      await this.options().first().waitFor({ state: 'visible' });
      for (const label of await this.root.getByRole('button').allInnerTexts()) {
        const name = label.trim();
        if (name && !NOT_OPTIONS.has(name) && !names.includes(name)) names.push(name);
      }
    }
    return names;
  }

  async cancel(): Promise<void> {
    await this.root.getByRole('button', { name: 'Cancel', exact: true }).click();
  }

  // Picks `name`, switching tabs until its button is shown. Each look is a short retrying wait,
  // not a one-shot isVisible(), so a tab that is still rendering is not skipped (te-st-10).
  async pick(name: string): Promise<void> {
    const option = this.root.getByRole('button', { name, exact: true });
    const shown = () =>
      option.waitFor({ state: 'visible', timeout: 1500 }).then(
        () => true,
        () => false,
      );
    if (!(await shown())) {
      for (const tab of await this.tabs.all()) {
        await tab.click();
        if (await shown()) break;
      }
    }
    await option.click();
  }
}
