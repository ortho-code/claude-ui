import * as path from 'node:path';
import type { Page } from '@playwright/test';
import { shippedPluginsDir } from '#app/files';
import { readPlugin, type PluginRead } from '../../../packages/plugin-kit/src/testing';
import { expect, menuItem, PROJECT, row, session, test } from '../../../packages/plugin-kit/src/window/experimental';
import { DIMMED } from '../support/fixture';

// The shipped plugins' items sit among the app's where each names its place by `before` (docs/plugins.md § Actions on a session): the marks you set in a session's menu, and the bar of selecting several.

const shipped = (...names: string[]): Promise<PluginRead[]> => Promise.all(names.map((name) => readPlugin(path.join(shippedPluginsDir, 'claude-ui', name))));
const a = session({ id: '00000000-0000-4000-8000-0000000000e1', title: 'Alpha', lastActivity: '2026-09-30T10:00:00.000Z' });
const b = session({ id: '00000000-0000-4000-8000-0000000000e2', title: 'Bravo', lastActivity: '2026-09-30T09:00:00.000Z' });
const fixture = {
  sessions: [a, b],
  history: { [a.id]: [], [b.id]: [] },
  pluginData: { 'claude-ui/groups': { groups: [{ id: 'g-bugs', name: 'Bugs', project: PROJECT }] } },
  settings: DIMMED,
};

/** The marks you set on a session, as its menu names them. */
const MARKS = ['Pin in list', 'Mark as read', 'Clear needs you', 'Set aside…', 'Clear set aside', 'Add note…', 'Move to group', 'Make parent', 'Attach to a parent'];

/** The items of `a`'s row menu that are marks you set, in the order drawn. */
async function marksInMenu(page: Page): Promise<string[]> {
  await row(page, a.title).locator('.session-kebab').click();
  const labels = await page.locator('.kebab-menu:not(.submenu) button.menu-row:visible').allTextContents();
  return labels.map((label) => label.trim()).filter((label) => MARKS.includes(label));
}

test("a session's menu holds the marks you set in their order: Pin in list first, then the app's, Set aside before Add note… and Move to group", async ({ app, page }) => {
  await app.boot({ plugins: await shipped('groups', 'parents', 'pins', 'notes', 'set-aside'), ...fixture });
  expect(await marksInMenu(page)).toEqual(MARKS);
});

test('with the notes off, Set aside still goes before Move to group, the next item it names', async ({ app, page }) => {
  await app.boot({ plugins: await shipped('groups', 'parents', 'pins', 'set-aside'), ...fixture });
  expect(await marksInMenu(page)).toEqual(MARKS.filter((label) => label !== 'Add note…'));
});

test('the bar of selecting several holds Set aside… and Move to group before Stop, and Close tab after it', async ({ app, page }) => {
  await app.boot({ plugins: await shipped('groups', 'parents', 'set-aside'), ...fixture });
  await row(page, a.title).locator('.session-kebab').click();
  await menuItem(page, 'Select…').click();
  await row(page, b.title).click();
  await expect(page.locator('#bulk-bar button:visible')).toHaveText(['Finished', 'Set aside…', 'Move to group', 'Stop', 'Close tab']);
});

test("the bar's own button keeps the focus as the bar is drawn again", async ({ app, page }) => {
  await app.boot({ plugins: await shipped('groups', 'parents', 'set-aside'), ...fixture });
  await row(page, a.title).locator('.session-kebab').click();
  await menuItem(page, 'Select…').click();
  const drawn = await page.locator('#bulk-bar [data-act="claude-ui/set-aside/set-aside"]').elementHandle();
  await page.locator('#bulk-bar [data-act="stop"]').focus();
  // The listing changing draws the list again, and the bar with it, its plugins' buttons made anew.
  await app.listOnDisk([a, { ...b, title: 'Bravo, renamed' }]);
  await expect.poll(() => drawn.evaluate((el) => el.isConnected)).toBe(false);
  expect(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.act)).toBe('stop');
});
