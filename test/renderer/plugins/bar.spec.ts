import type { Locator, Page } from '@playwright/test';
import type { TerminalLaunch } from '../../../src/shared/types';
import { PROJECT, session, settingsFileWith } from '../support/fixture';
import { expect, test } from '../support/harness';
import { menuItem } from '../support/window';
import { STRIP } from './strip';
import { TABS } from '../../../src/shared/plugins/tabs';

// A bar of a plugin's own in the terminal area's strip, in place of the app's tab bar (`acme/strip` with `window.acmeStripBar`): it opens a session, presses its tab's button and lists its menu through the window API, each as the app's own tab bar does (docs/plugins.md § The sessions held in the terminal area).

const running = session({ id: '00000000-0000-4000-8000-0000000000d1', title: 'Running one' });
const cold = session({ id: '00000000-0000-4000-8000-0000000000d2', title: 'Cold one' });
const sessions = [running, cold];
const setup = {
  sessions,
  history: Object.fromEntries(sessions.map((s) => [s.id, []])),
  openSessions: [running.id, cold.id],
  runningSessions: [running.id],
  settings: settingsFileWith('settings.json', { runningSessionsAtLaunch: 'start' }),
  activeSession: running.id,
  pluginWindows: [STRIP],
};

const barTab = (page: Page, id: string): Locator => page.locator(`#acme-bar .tab[data-id="${id}"]`);
const boot = async (page: Page, boot: () => Promise<void>): Promise<void> => {
  await page.addInitScript(() => ((window as unknown as { acmeStripBar: boolean }).acmeStripBar = true));
  await boot();
};

test("every plugin's bar stands in the terminal area's strip, one above the other by the plugins' names, the first ending in the full-screen button", async ({ app, page }) => {
  await boot(page, () => app.boot(setup));
  const rows = page.locator('.terminal-strip > .tabbar-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0).locator('> #acme-bar')).toBeVisible();
  await expect(rows.nth(0).locator('> .tabbar-end')).toHaveCount(1);
  await expect(rows.nth(1).locator('> #tabbar')).toBeVisible();
  await expect(rows.nth(1).locator('> .tabbar-end')).toHaveCount(0);
  expect(await page.locator('.terminal-strip').evaluate((strip) => [...strip.children].map((child) => child.id || child.className))).toEqual(['tabbar-row', 'acme-bar-edge', 'tabbar-row', 'tabbar-edge']);
  await expect(page.locator('#acme-bar .tab-label')).toHaveText([running.title, cold.title]);
  await expect(barTab(page, running.id)).toHaveClass(/\bactive\b/);
  await expect(barTab(page, cold.id)).toHaveClass(/\bcold\b/);
});

test("with the tabs switched off, the plugin's bar is the strip's only one", async ({ app, page }) => {
  await boot(page, () => app.boot({ ...setup, pluginsOff: [TABS] }));
  await expect(page.locator('.terminal-strip > .tabbar-row')).toHaveCount(1);
  await expect(page.locator('.terminal-strip > .tabbar-row > #acme-bar')).toBeVisible();
  await expect(page.locator('#tabbar')).toHaveCount(0);
});

test('a press on a cold tab of the bar opens its session in the pane and starts its claude, as a press on its tab does', async ({ app, page }) => {
  await boot(page, () => app.boot(setup));
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  await barTab(page, cold.id).locator('.tab-label').click();
  await expect.poll(async () => ((await app.calls('startTerminal')) as [string, TerminalLaunch][]).map(([, launch]) => launch.resumeSessionId)).toEqual([running.id, cold.id]);
  await expect(barTab(page, cold.id)).toHaveClass(/\bactive\b/);
  expect(cold.cwd).toBe(PROJECT);
});

test("the bar's button is the tab's leave by the same rule: stop on a running session, which asks its claude to leave", async ({ app, page }) => {
  await boot(page, () => app.boot(setup));
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const button = barTab(page, running.id).locator('.tab-close');
  await expect(button).toHaveAttribute('data-tooltip', /Stop session/);
  await button.click();
  await expect.poll(() => app.calls('closeTerminal')).toHaveLength(1);
});

test("the bar's button follows the plugin's own choice, not the app's setting: Finished in one press", async ({ app, page }) => {
  await page.addInitScript(() => ((window as unknown as { acmeStripChoice: string }).acmeStripChoice = 'finish'));
  await boot(page, () => app.boot(setup));
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const button = barTab(page, running.id).locator('.tab-close');
  await expect(button).toHaveAttribute('data-tooltip', /Finished/);
  await button.click();
  await expect.poll(() => app.calls('closeTerminal')).toHaveLength(1);
  // The app's own setting is still stop then close, which its tab's button would say.
  await expect(barTab(page, running.id).locator('.tab-close')).not.toHaveAttribute('data-tooltip', /Stop session/);
});

test("the bar's kebab lists the session's menu, as its tab's kebab does", async ({ app, page }) => {
  await boot(page, () => app.boot(setup));
  await barTab(page, cold.id).locator('.tab-kebab').click();
  await expect(menuItem(page, 'Open')).toBeVisible();
  await expect(menuItem(page, 'Close tab')).toBeVisible();
});
