import type { Locator, Page } from '@playwright/test';
import type { PluginWindow } from '../../../src/shared/plugins/window';
import { session } from '../support/fixture';
import { expect, fixturePluginBase, test } from '../support/harness';
import { row } from '../support/window';

// What the app keeps beside each session for a plugin, which its window code reads at once and keeps through main (docs/plugins.md § Data per session).

/** The jotter fixture plugin as main tells the window of it: window code alone, loaded as the window starts. */
const JOTTER: PluginWindow = { name: 'acme/jotter', title: 'Jotter', requires: [], revision: 'r1', base: fixturePluginBase('acme/jotter'), window: { entry: 'window.js', styles: [], api: 1, start: true }, opens: null, bundled: false, panelTypes: [], main: false, tokens: {} };

const fixing = session({ title: 'Fix the importer' });
const other = session({ id: '00000000-0000-4000-8000-0000000000c2', title: 'Other work' });
const setup = { sessions: [fixing, other], pluginWindows: [JOTTER] };

// Visible ones: a closed menu keeps its rows in the page, hidden.
const menuItems = (page: Page): Locator => page.locator('.kebab-menu:not(.submenu) button.menu-row:visible');
/** The jot item in `title`'s menu, opened afresh, so it is asked for again. */
const jotItem = async (page: Page, title: string): Promise<Locator> => {
  if (await menuItems(page).count()) await page.locator('#search').click();
  await expect(menuItems(page)).toHaveCount(0);
  await row(page, title).locator('.session-kebab').click();
  return menuItems(page).filter({ hasText: /jot/i }).first();
};
const heard = (page: Page): Promise<number> => page.evaluate(() => (window as unknown as { acmeHeard?: number }).acmeHeard ?? 0);

test("a plugin reads a session's part at once, as the window starts, and only that session's", async ({ app, page }) => {
  await app.boot({ ...setup, sessionData: { 'acme/jotter': { [fixing.id]: { text: 'kept before' } } } });
  await expect(await jotItem(page, fixing.title)).toHaveText('Unjot kept before');
  await expect(await jotItem(page, other.title)).toHaveText('Jot');
});

test("a plugin loaded as the window starts reads a session's part in its activate already", async ({ app, page }) => {
  await page.addInitScript((id) => ((window as unknown as { acmeAskAtStart: string }).acmeAskAtStart = id), fixing.id);
  await app.boot({ ...setup, sessionData: { 'acme/jotter': { [fixing.id]: { text: 'kept before' } } } });
  await expect.poll(() => page.evaluate(() => (window as unknown as { acmeAtStart?: unknown }).acmeAtStart)).toEqual({ text: 'kept before' });
});

test('what a plugin keeps it reads back at once, main writes it, and null forgets it', async ({ app, page }) => {
  await app.boot(setup);
  await (await jotItem(page, fixing.title)).click();
  await expect(await jotItem(page, fixing.title)).toHaveText('Unjot jotted');
  expect(await app.calls('keepPluginSession')).toEqual([['acme/jotter', fixing.id, { text: 'jotted' }]]);
  await (await jotItem(page, fixing.title)).click();
  await expect(await jotItem(page, fixing.title)).toHaveText('Jot');
  expect((await app.calls('keepPluginSession')).at(-1)).toEqual(['acme/jotter', fixing.id, null]);
});

test("its watch hears its own keeps and main's word, such as a deleted session's part dropped, and not main's word that changes none of its parts", async ({ app, page }) => {
  await app.boot({ ...setup, sessionData: { 'acme/jotter': { [fixing.id]: { text: 'kept before' } } } });
  expect(await heard(page)).toBe(0);
  await (await jotItem(page, other.title)).click();
  await expect.poll(() => heard(page)).toBe(1);
  // As main says them after `fixing` was deleted: `other`'s part, which the plugin kept, and no other.
  await app.emit('onPluginSessions', { 'acme/jotter': { [other.id]: { text: 'jotted' } } });
  await expect.poll(() => heard(page)).toBe(2);
  await expect(await jotItem(page, fixing.title)).toHaveText('Jot');
  await app.emit('onPluginSessions', { 'acme/jotter': { [other.id]: { text: 'jotted' } }, 'acme/else': { [fixing.id]: 1 } });
  await expect(await jotItem(page, other.title)).toHaveText('Unjot jotted');
  expect(await heard(page)).toBe(2);
});

test('a part JSON cannot write is refused, and nothing is kept', async ({ app, page }) => {
  await app.boot(setup);
  await row(page, fixing.title).locator('.session-kebab').click();
  await menuItems(page).filter({ hasText: 'Jot badly' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { acmeRefused?: string[] }).acmeRefused)).toEqual([`acme/jotter's part for ${fixing.id} is not kept: it is not a value JSON can write.`]);
  expect(await app.calls('keepPluginSession')).toEqual([]);
});
