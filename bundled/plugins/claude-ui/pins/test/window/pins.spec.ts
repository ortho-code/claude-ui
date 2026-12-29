import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { readPlugin, type PluginRead } from '@claude-ui/plugin-kit/testing';
import { expect, pickView, row, session, tab, test, type ExperimentalBoot } from '@claude-ui/plugin-kit/window/experimental';

// A pin on a session: the star at the end of its row, Pin in list and Unpin in its menu, is:claude-ui/pins/pinned with its pill, and the pinned first in a view that floats them.
const DIR = path.resolve(__dirname, '../..');
let pins: PluginRead;
test.beforeAll(async () => {
  pins = await readPlugin(DIR);
});

const PINS = 'claude-ui/pins';
// The listing's own order, newest first.
const newer = session({ id: '00000000-0000-4000-8000-0000000000c1', title: 'Fix the login redirect' });
const older = session({ id: '00000000-0000-4000-8000-0000000000c2', title: 'Tidy the docs' });
const setup = (pinned: readonly string[] = []): ExperimentalBoot => ({
  plugins: [pins],
  sessions: [newer, older],
  openSessions: [newer.id],
  history: { [newer.id]: [], [older.id]: [] },
  sessionData: { [PINS]: Object.fromEntries(pinned.map((id) => [id, true])) },
});

const STAR = '.claude-ui--pins--pin-badge';
const star = (page: Page, title: string): Locator => row(page, title).locator(STAR);
const titles = (page: Page): Locator => page.locator('#sessions .session .card-title');
// Visible ones: a closed menu keeps its rows in the page, hidden.
const menuItems = (page: Page): Locator => page.locator('.kebab-menu:not(.submenu) button.menu-row:visible');
const openMenu = async (page: Page, title: string): Promise<void> => {
  if (await menuItems(page).count()) await page.locator('#search').click();
  await expect(menuItems(page)).toHaveCount(0);
  await row(page, title).locator('.session-kebab').click();
};
const floating = { id: 'pinned-first', name: 'Pinned first', query: '', groupBy: 'project', sort: 'activity', floats: `is:${PINS}/pinned` };

test("the star stands at the end of every row before its menu, and a press pins the session and fills it, and a press again unpins it", async ({ app, page }) => {
  await app.boot(setup());
  await expect(row(page, older.title).locator(`.row-end-marks:has(button${STAR}) + .reopen-btn + .delete-btn + .session-kebab`)).toHaveCount(1);
  await expect(star(page, older.title)).toHaveAttribute('data-tooltip', 'Pin');
  const outline = await star(page, older.title).innerHTML();
  await star(page, older.title).click();
  await expect(star(page, older.title)).toHaveAttribute('data-tooltip', 'Unpin');
  await expect.poll(() => star(page, older.title).innerHTML()).not.toBe(outline);
  expect((await app.calls('keepPluginSession')).filter(([plugin]) => plugin === PINS)).toEqual([[PINS, older.id, true]]);
  await star(page, older.title).click();
  await expect(star(page, older.title)).toHaveAttribute('data-tooltip', 'Pin');
  expect((await app.calls('keepPluginSession')).at(-1)).toEqual([PINS, older.id, null]);
});

test('a view floating the pinned puts a pinned row first, and unpinning puts it back where it sorts', async ({ app, page }) => {
  await app.boot({ ...setup([older.id]), yourViews: [{ name: 'pinned-first.jsonc', json: floating }] });
  await pickView(page, 'Pinned first');
  await expect(titles(page)).toHaveText([older.title, newer.title]);
  await star(page, older.title).click();
  await expect(titles(page)).toHaveText([newer.title, older.title]);
});

test("Pin in list in a session's menu pins it, and Unpin there unpins it; its tab wears no star", async ({ app, page }) => {
  await app.boot(setup());
  await openMenu(page, newer.title);
  await menuItems(page).filter({ hasText: 'Pin in list' }).click();
  await expect(star(page, newer.title)).toHaveAttribute('data-tooltip', 'Unpin');
  await openMenu(page, newer.title);
  await menuItems(page).filter({ hasText: 'Unpin' }).click();
  await expect(star(page, newer.title)).toHaveAttribute('data-tooltip', 'Pin');
  await expect(tab(page, newer.title)).toBeVisible();
  await expect(tab(page, newer.title).locator(STAR)).toHaveCount(0);
});

test("Pin in list in a tab's menu pins its row, as the star does", async ({ app, page }) => {
  await app.boot(setup());
  await tab(page, newer.title).locator('.tab-kebab').click();
  await menuItems(page).filter({ hasText: 'Pin in list' }).click();
  await expect(star(page, newer.title)).toHaveAttribute('data-tooltip', 'Unpin');
  expect((await app.calls('keepPluginSession')).filter(([plugin]) => plugin === PINS)).toEqual([[PINS, newer.id, true]]);
});

test("a finished session's row has no star, its end being Reopen and Delete", async ({ app, page }) => {
  await app.boot({ ...setup([older.id]), openSessions: [], finished: { [older.id]: Date.parse('2026-10-01T08:00:00.000Z') }, yourViews: [{ name: 'done.jsonc', json: { id: 'done', name: 'Done', query: 'is:finished', groupBy: 'project', sort: 'activity' } }] });
  await pickView(page, 'Done');
  await expect(row(page, older.title).locator('.reopen-btn')).toBeVisible();
  await expect(star(page, older.title)).toHaveCount(0);
});

test('the Pinned pill writes is:claude-ui/pins/pinned and leaves the pinned sessions', async ({ app, page }) => {
  await app.boot(setup([older.id]));
  await page.locator('#filter-toggle').click();
  const pill = page.locator('#claude-ui--pins--pinned-filter');
  await expect(pill).toHaveText('Pinned');
  await pill.click();
  await expect(page.locator('#search')).toHaveValue(`is:${PINS}/pinned`);
  await expect(row(page, older.title)).toBeVisible();
  await expect(row(page, newer.title)).toHaveCount(0);
});

test('switched off, it adds nothing: no star, no item, no pill, and its is: value holds of no session, with a line saying why', async ({ app, page }) => {
  await app.boot({ ...setup([older.id]), plugins: [], pluginsOff: [PINS] });
  await expect(row(page, older.title)).toBeVisible();
  await expect(star(page, older.title)).toHaveCount(0);
  await openMenu(page, older.title);
  await expect(menuItems(page).filter({ hasText: /^(Pin in list|Unpin)$/ })).toHaveCount(0);
  await page.locator('#search').click();
  await page.locator('#filter-toggle').click();
  await expect(page.locator('#claude-ui--pins--pinned-filter')).toHaveCount(0);
  await page.locator('#search').fill(`is:${PINS}/pinned`);
  await expect(row(page, older.title)).toHaveCount(0);
  await expect(page.locator('.query-idle')).toContainText(PINS);
});
