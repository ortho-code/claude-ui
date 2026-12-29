import type { Locator, Page } from '@playwright/test';
import { PROJECT, session } from '../support/fixture';
import { expect, test } from '../support/harness';
import { group, groupHeading, groupHeadings, row, tabBarGroupRow, tabBarGroups, tabLabelsIn, titlesIn } from '../support/window';
import { shelfKeeps, shelvedOn } from './shelves';
import { onStandIns } from './stand-ins';

// The session list and the tab bar draw the grouping the setting `grouping` names between a project and its sessions: one a plugin declares over its own data and its parts (docs/plugins.md § A grouping).

const one = session({ id: '00000000-0000-4000-8000-0000000000a1', title: 'First work' });
const two = session({ id: '00000000-0000-4000-8000-0000000000a2', title: 'Second work' });
const three = session({ id: '00000000-0000-4000-8000-0000000000a3', title: 'Third work' });
const shelves = [{ id: 'reviews', name: 'Reviews', project: PROJECT }, { id: 'empty', name: 'Empty shelf', project: PROJECT }];
const fixture = {
  sessions: [one, two, three],
  openSessions: [one.id, two.id],
  history: { [one.id]: [], [two.id]: [] },
  ...onStandIns({ shelves, on: { [one.id]: 'reviews' }, settings: { unavailableItems: 'dim' } }),
};

const shelved = (page: Page): Promise<unknown[][]> => page.evaluate(() => (window as unknown as { acmeShelved?: unknown[][] }).acmeShelved ?? []);
const menuItems = (page: Page): Locator => page.locator('.kebab-menu:not(.submenu) button.menu-row');

test("the list draws the plugin's shelves the setting names, an empty one too, each session under the shelf its part names", async ({ app, page }) => {
  await app.boot(fixture);
  await expect(groupHeadings(page)).toHaveText(['Reviews', 'Empty shelf']);
  await expect(titlesIn(group(page, 'Reviews'))).toHaveText([one.title]);
  await expect(row(page, two.title)).toBeVisible();
  await expect(titlesIn(group(page, 'Empty shelf'))).toHaveCount(0);
});

test("the tab bar has a row for each shelf with tabs, by the same grouping the list draws", async ({ app, page }) => {
  await app.boot(fixture);
  await expect(tabBarGroups(page)).toHaveText(['Reviews']);
  await expect(tabLabelsIn(tabBarGroupRow(page, 'Reviews'))).toHaveText([one.title]);
});

test('a grouping no plugin in force declares draws no groups', async ({ app, page }) => {
  await app.boot({ ...fixture, groupings: [] });
  await expect(row(page, one.title)).toBeVisible();
  await expect(groupHeadings(page)).toHaveCount(0);
});

test("a nested session is drawn on its head's shelf, in the list and the tab bar, whatever its own part says", async ({ app, page }) => {
  await app.boot({ ...fixture, ...onStandIns({ shelves, on: { [one.id]: 'reviews', [two.id]: 'empty' }, heads: [one.id], under: { [two.id]: one.id } }) });
  await expect(titlesIn(group(page, 'Reviews'))).toHaveText([one.title, two.title]);
  await expect(titlesIn(group(page, 'Empty shelf'))).toHaveCount(0);
  await expect(tabLabelsIn(tabBarGroupRow(page, 'Reviews'))).toHaveText([one.title, two.title]);
});

test("a session started from a shelf's + is heard by the shelf's plugin, which files it there before its tab is made", async ({ app, page }) => {
  await app.boot(fixture);
  await groupHeading(page, 'Empty shelf').locator('.group-add').click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const started = ((await app.calls('startTerminal')) as [string, { sessionId: string }][])[0][1].sessionId;
  expect(await shelved(page)).toEqual([['started', started, 'acme/shelves/shelf', 'empty']]);
  expect(await shelfKeeps(app)).toEqual([shelvedOn(started, 'empty')]);
});

test("a shelf's heading hands its plugin's item the grouping and the shelf", async ({ app, page }) => {
  await app.boot(fixture);
  await groupHeading(page, 'Reviews').locator('.group-kebab').click();
  await menuItems(page).filter({ hasText: /^Which shelf$/ }).click();
  expect(await shelved(page)).toEqual([['heading', 'acme/shelves/shelf', 'reviews']]);
});

test("a shelf made from a project's heading shows at once, from the plugin's own data", async ({ app, page }) => {
  await app.boot(fixture);
  await page.locator('#sessions .project > .section-heading .project-kebab').click();
  await menuItems(page).filter({ hasText: /^New shelf…$/ }).click();
  await expect(groupHeadings(page)).toHaveText(['Shelf 3', 'Reviews', 'Empty shelf']);
});

test("a grouping's own field in a query finds a session by the name of the shelf it is drawn on", async ({ app, page }) => {
  await app.boot(fixture);
  await page.locator('#search').fill('acme/shelves/shelf:reviews');
  await expect(titlesIn(page.locator('#sessions'))).toHaveText([one.title]);
});

test("the list's first draw waits for the settings, so it is already on the shelves they name, no session drawn before", async ({ app, page }) => {
  await app.boot({ ...fixture, heldFromStart: ['getSettings'] });
  await expect.poll(() => app.calls('getSettings')).not.toHaveLength(0);
  await expect.poll(() => app.calls('getPluginSessions')).not.toHaveLength(0);
  await expect(page.locator('#sessions .session')).toHaveCount(0);
  await app.release('getSettings');
  await expect(groupHeadings(page)).toHaveText(['Reviews', 'Empty shelf']);
});
