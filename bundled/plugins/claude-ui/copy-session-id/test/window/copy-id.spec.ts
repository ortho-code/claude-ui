import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { readPlugin, type PluginRead } from '@claude-ui/plugin-kit/testing';
import { allowClipboard, clipboardText, expect, row, session, tab, test } from '@claude-ui/plugin-kit/window';

// Copy session id sits in a session's menu, on its row, its tab and a finished session's row, after the app's own items before it, and copies the whole id.
const DIR = path.resolve(__dirname, '../..');
let actions: PluginRead;
test.beforeAll(async () => {
  actions = await readPlugin(DIR);
});

const fixing = session({ title: 'Fix the importer' });
const setup = (): { plugins: PluginRead[]; sessions: [typeof fixing]; openSessions: string[]; history: Record<string, []> } => ({ plugins: [actions], sessions: [fixing], openSessions: [fixing.id], history: { [fixing.id]: [] } });

const LABEL = 'Copy session id (00000000)';
const menuItems = (page: Page): Locator => page.locator('.kebab-menu:not(.submenu) button.menu-row');
const copyItem = (page: Page): Locator => menuItems(page).filter({ hasText: LABEL });

test("a session's menu on its row has Copy session id after the parent items, and a press copies the whole id and says so", async ({ app, page }) => {
  await allowClipboard(page);
  await app.boot(setup());
  await row(page, fixing.title).locator('.session-kebab').click();
  const labels = await menuItems(page).allTextContents();
  // Attach to a parent, with no parent in the project to attach to, is unavailable and left out, as `unavailableItems` does by default.
  expect(labels.slice(labels.indexOf('Make parent'), labels.indexOf('Select…') + 1)).toEqual(['Make parent', LABEL, 'Select…']);
  await copyItem(page).click();
  await expect(page.locator('#toast-message')).toHaveText('Session id copied.');
  expect(await clipboardText(page)).toBe(fixing.id);
});

test("a session's menu on its tab has Copy session id too", async ({ app, page }) => {
  await app.boot(setup());
  await tab(page, fixing.title).locator('.tab-kebab').click();
  await expect(copyItem(page)).toHaveCount(1);
});

test("a finished session's menu has Copy session id after its note", async ({ app, page }) => {
  // Listed in Everything, the app's own view, which holds finished sessions too.
  await app.boot({ ...setup(), openSessions: [], finished: { [fixing.id]: Date.parse('2026-10-01T08:00:00.000Z') } });
  await row(page, fixing.title).locator('.session-kebab').click();
  await expect(menuItems(page)).toHaveText(['Add note…', LABEL, 'Reopen', 'Unfinished', 'Delete session…', 'Select…']);
});

test('switched off, the plugin adds nothing to the menu', async ({ app, page }) => {
  await app.boot({ ...setup(), plugins: [] });
  await row(page, fixing.title).locator('.session-kebab').click();
  await expect(menuItems(page).filter({ hasText: 'Fork this session' })).toHaveCount(1);
  await expect(copyItem(page)).toHaveCount(0);
});
