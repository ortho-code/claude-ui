import type { Locator, Page } from '@playwright/test';
import { DIMMED, PROJECT, session } from '../support/fixture';
import { expect, test } from '../support/harness';
import { projectHeading, row } from '../support/window';
import { MISTAKES } from './mistakes';
import { SHELVES } from './shelves';

// A plugin's item may open a submenu in place of a run, in a session's menu and in the bar of selecting several, and a plugin adds items to a project heading's menu (docs/plugins.md § Actions on a session).

const one = session({ id: '00000000-0000-4000-8000-0000000000f1', title: 'First work' });
const two = session({ id: '00000000-0000-4000-8000-0000000000f2', title: 'Second work' });
const fixture = { sessions: [one, two], pluginWindows: [SHELVES], settings: DIMMED };
/** The same with the plugin whose items are mistakes. */
const mistaken = { ...fixture, pluginWindows: [MISTAKES] };

const topItems = (page: Page): Locator => page.locator('.kebab-menu:not(.submenu) button.menu-row');
const subItems = (page: Page): Locator => page.locator('.kebab-menu.submenu button.menu-row');
const shelved = (page: Page): Promise<unknown[][]> => page.evaluate(() => (window as unknown as { acmeShelved?: unknown[][] }).acmeShelved ?? []);

test("an item with a submenu opens it in a session's menu, a press on one of its items runs that one, and an unavailable one says why", async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, one.title).locator('.session-kebab').click();
  await topItems(page).filter({ hasText: /^Put on shelf$/ }).hover();
  await expect(subItems(page)).toHaveText(['Reviews', 'Later', 'Full']);
  await expect(subItems(page).filter({ hasText: 'Full' })).toHaveAttribute('data-tooltip', 'That shelf is full');
  await subItems(page).filter({ hasText: 'Later' }).click();
  expect(await shelved(page)).toEqual([['Later', one.id]]);
});

test('in the bar of selecting several, its button opens the submenu, and a press there acts on the ticked sessions and unticks them', async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, one.title).locator('.session-kebab').click();
  await page.locator('.kebab-menu button.menu-row', { hasText: /^Select…$/ }).click();
  await row(page, two.title).click();
  await page.locator('#bulk-bar [data-act="acme/shelves/shelve"]').click();
  await expect(topItems(page)).toHaveText(['Reviews', 'Later']);
  await topItems(page).filter({ hasText: 'Reviews' }).click();
  expect(await shelved(page)).toEqual([['Reviews', one.id, two.id]]);
  await expect(page.locator('#bulk-line .bulk-count')).toHaveText('0 ticked');
});

test("a project heading's menu holds a plugin's items after the creating items and after its own, and one the plugin leaves out is not there", async ({ app, page }) => {
  await app.boot(fixture);
  await projectHeading(page, 'demo').locator('.project-kebab').click();
  const labels = await topItems(page).allTextContents();
  // The plugins' creating items after the app's, by the plugins' names: acme's before the groups plugin's.
  expect(labels.indexOf('New shelf…')).toBe(labels.indexOf('New session in group') + 1);
  expect(labels.indexOf('New group…')).toBe(labels.indexOf('New shelf…') + 1);
  expect(labels.indexOf('Tidy shelves')).toBeGreaterThan(labels.indexOf('Rename…'));
  expect(labels.indexOf('Tidy shelves')).toBeLessThan(labels.indexOf('Jump to group'));
  await topItems(page).filter({ hasText: 'New shelf…' }).click();
  expect(await shelved(page)).toEqual([['new', PROJECT]]);
  await page.evaluate(() => ((window as unknown as { acmeNoTidy: boolean }).acmeNoTidy = true));
  await projectHeading(page, 'demo').locator('.project-kebab').click();
  await expect(topItems(page).filter({ hasText: 'New shelf…' })).toHaveCount(1);
  await expect(topItems(page).filter({ hasText: 'Tidy shelves' })).toHaveCount(0);
});

test('registerHeading refuses an id not written as one, a place there is not, and one the plugin registered already', async ({ app, page }) => {
  await app.boot(mistaken);
  await expect.poll(() => page.evaluate(() => (window as unknown as { acmeRefusedHeadings?: string[] }).acmeRefusedHeadings)).toEqual([
    'acme/mistakes registers a heading action "Bad Id", which is not lowercase letters, digits, hyphens and underscores.',
    'acme/mistakes registers the heading action nowhere in "elsewhere", which is none of create, own.',
    'acme/mistakes registers the heading action tidy twice.',
  ]);
});

for (const [broken, said] of [
  ['both', 'its item has both a run and a submenu'],
  ['neither', 'its item has neither a run nor a submenu'],
  ['nested', 'an item of its submenu has a submenu of its own'],
  ['not-a-list', 'its submenu is not a list of items'],
  ['not-an-item', 'its submenu is not a list of items'],
] as const) {
  test(`an item that has ${{ nested: 'a submenu in its submenu', both: 'both a run and a submenu', neither: 'neither a run nor a submenu', 'not-a-list': 'a submenu that is not a list', 'not-an-item': 'a submenu holding what is not an item' }[broken]} is left out, and the plugin is named under the window`, async ({ app, page }) => {
    await app.boot(mistaken);
    await page.evaluate((which) => ((window as unknown as { acmeMistake: string }).acmeMistake = which), broken);
    await row(page, one.title).locator('.session-kebab').click();
    await expect(topItems(page).filter({ hasText: 'Fork this session' })).toHaveCount(1);
    await expect(topItems(page).filter({ hasText: /^(Both|Neither|Nested|Not a list|Not an item)$/ })).toHaveCount(0);
    await expect(page.locator('.panel-note').getByText(new RegExp(`acme/mistakes threw (again )?in its session action ${broken}: ${said}`))).toBeVisible();
  });
}

test('an unavailable item needs neither a run nor a submenu: it is drawn dimmed with its reason', async ({ app, page }) => {
  await app.boot(mistaken);
  await page.evaluate(() => ((window as unknown as { acmeMistake: string }).acmeMistake = 'unavailable'));
  await row(page, one.title).locator('.session-kebab').click();
  await expect(topItems(page).filter({ hasText: /^Unavailable$/ })).toHaveAttribute('data-tooltip', 'Not now');
});
