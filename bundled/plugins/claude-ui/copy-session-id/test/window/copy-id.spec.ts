import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { readPlugin, type PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import { allowClipboard, clipboardText, expect, row, session, settingsFileWith, tab, test } from '@ortho-code/claude-ui-plugin-kit/window';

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

test("a session's menu on its row has Copy session id after the app's items, and a press copies the whole id and says so", async ({ app, page }) => {
  await allowClipboard(page);
  // Unavailable items dimmed rather than left out, so Clear needs you is there to compare with.
  await app.boot({ ...setup(), settings: settingsFileWith('settings.json', { unavailableItems: 'dim' }) });
  await row(page, fixing.title).locator('.session-kebab').click();
  const labels = await menuItems(page).allTextContents();
  // After Clear needs you, the last of the app's own items of the place before, among the plugins' items of the `copy` place, and before Select…, the row's own.
  expect(labels).toContain('Clear needs you');
  expect(labels.indexOf(LABEL)).toBeGreaterThan(labels.indexOf('Clear needs you'));
  expect(labels.indexOf(LABEL)).toBe(labels.indexOf('Select…') - 1);
  await copyItem(page).click();
  await expect(page.locator('#toast-message')).toHaveText('Session id copied.');
  expect(await clipboardText(page)).toBe(fixing.id);
});

test('it is in the place `copy`, so a setting that puts that place first puts it first', async ({ app, page }) => {
  await app.boot({ ...setup(), settings: settingsFileWith('settings.json', { sessionActions: { places: [{ id: 'copy' }] } }) });
  await row(page, fixing.title).locator('.session-kebab').click();
  await expect(menuItems(page).first()).toHaveText(LABEL);
});

test("a session's menu on its tab has Copy session id too", async ({ app, page }) => {
  await app.boot(setup());
  await tab(page, fixing.title).locator('.tab-kebab').click();
  await expect(copyItem(page)).toHaveCount(1);
});

test("a finished session's menu has Copy session id before Reopen", async ({ app, page }) => {
  // Listed in Everything, the app's own view, which holds finished sessions too.
  await app.boot({ ...setup(), openSessions: [], finished: { [fixing.id]: Date.parse('2026-10-01T08:00:00.000Z') } });
  await row(page, fixing.title).locator('.session-kebab').click();
  await expect(menuItems(page)).toHaveText([LABEL, 'Reopen', 'Unfinished', 'Delete session…', 'Select…']);
});

test('switched off, the plugin adds nothing to the menu', async ({ app, page }) => {
  await app.boot({ ...setup(), plugins: [] });
  await row(page, fixing.title).locator('.session-kebab').click();
  await expect(menuItems(page).filter({ hasText: 'Fork this session' })).toHaveCount(1);
  await expect(copyItem(page)).toHaveCount(0);
});
