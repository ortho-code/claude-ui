import type { Locator, Page } from '@playwright/test';
import { session } from '../support/fixture';
import { expect, test } from '../support/harness';
import { pickView, row, tab } from '../support/window';
import { bootList, row as listRow } from '../panels/types/list/list';
import { JOTTER, JOTTER_FIELDS } from './jotter';

// A plugin's marks on a session, drawn by whatever draws the session, and the lines they add to its row's tooltip and its menu's header (docs/plugins.md § Marks on a session, decision 0380).

const jotted = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'Jotted down' });
const plain = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'Nothing jotted' });
const setup = { sessions: [jotted, plain], openSessions: [jotted.id], history: { [jotted.id]: [] }, pluginWindows: [JOTTER], sessionFields: JOTTER_FIELDS, sessionData: { 'acme/jotter': { [jotted.id]: { text: 'waiting on review' } } } };

const MARK = '.acme--jotter--jot-badge';
const menuHeader = (page: Page): Locator => page.locator('.kebab-menu:not(.submenu) .menu-header').first();
const win = <T>(page: Page, key: string): Promise<T | undefined> => page.evaluate((name) => (window as unknown as Record<string, T | undefined>)[name], key);

test('the mark shows on the row of a session it marks, saying its words on hover, and on no other row', async ({ app, page }) => {
  await app.boot(setup);
  await expect(row(page, jotted.title).locator(MARK)).toBeVisible();
  await expect(row(page, jotted.title).locator(MARK)).toHaveAttribute('data-tooltip', 'Jotted on row: waiting on review');
  await expect(row(page, plain.title).locator(MARK)).toHaveCount(0);
  await expect(row(page, jotted.title).locator('.acme--jotter--quiet-badge')).toHaveCount(0);
});

test("a press on the mark is the plugin's own, and opens nothing of the row", async ({ app, page }) => {
  await app.boot(setup);
  await row(page, jotted.title).locator(MARK).click();
  await expect.poll(() => win<number>(page, 'acmeMarkPressed')).toBe(1);
});

test('the same mark shows on the tab, told it is the tab', async ({ app, page }) => {
  await app.boot(setup);
  await expect(tab(page, jotted.title).locator(MARK)).toHaveAttribute('data-tooltip', 'Jotted on tab: waiting on review');
});

test("the same mark shows on a list panel's row naming the session, told it is a panel's", async ({ app, page }) => {
  await bootList(app, page, { version: 1, sections: [{ items: [{ key: 'r', text: 'The row', session: jotted.id }] }] }, { more: setup });
  await expect(listRow(page, 'The row').locator(MARK)).toHaveAttribute('data-tooltip', 'Jotted on panel: waiting on review');
});

test("its lines join the row's tooltip and the menu's header, a mark showing nowhere saying its line still", async ({ app, page }) => {
  await app.boot(setup);
  await expect(row(page, jotted.title)).toHaveAttribute('data-tooltip', /\nJot: waiting on review$/);
  await row(page, jotted.title).locator('.session-kebab').click();
  await expect(menuHeader(page)).toContainText('Jotted: waiting on review');
  await expect(menuHeader(page)).toContainText('A quiet line');
});

test('the marks follow the parts they read, coming as a jot is kept', async ({ app, page }) => {
  await app.boot(setup);
  await app.emit('onPluginSessions', { parts: { 'acme/jotter': { [jotted.id]: { text: 'waiting on review' }, [plain.id]: { text: 'now this' } } }, fields: JOTTER_FIELDS });
  await expect(row(page, plain.title).locator(MARK)).toHaveAttribute('data-tooltip', 'Jotted on row: now this');
});

test("a section's hides takes the mark off its rows, by its full name", async ({ app, page }) => {
  const view = { id: 'calm', name: 'Calm', query: '', sections: [{ id: 'all', name: 'All', query: '', sort: 'activity', lines: 'time', hides: ['acme/jotter/jot'] }] };
  await app.boot({ ...setup, yourViews: [{ name: 'calm.jsonc', json: view }] });
  await expect(row(page, jotted.title).locator(MARK)).toBeVisible();
  await pickView(page, 'Calm');
  await expect(page.locator('.flat-section').locator('.session', { hasText: jotted.title }).locator(MARK)).toBeHidden();
});

test('register refuses an id its manifest does not list and one it registered already', async ({ app, page }) => {
  await app.boot(setup);
  await expect.poll(() => win<string[]>(page, 'acmeMarkRefused')).toEqual(["acme/jotter registers a mark \"unlisted\", which its manifest's marks does not list.", 'acme/jotter registers the mark jot twice.']);
});

test('a throw from what the mark says leaves it out and names the plugin under the window', async ({ app, page }) => {
  await page.addInitScript(() => ((window as unknown as { acmeMarkThrows: boolean }).acmeMarkThrows = true));
  await app.boot(setup);
  await expect(page.locator('.panel-note').getByText(/acme\/jotter threw (again )?in its mark jot/).first()).toBeVisible();
  await expect(row(page, jotted.title).locator(MARK)).toHaveCount(0);
});
