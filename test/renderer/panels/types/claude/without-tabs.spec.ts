import type { Locator, Page } from '@playwright/test';
import type { TerminalLaunch } from '../../../../../src/shared/types';
import { TABS } from '../../../../../src/shared/plugins/tabs';
import { PROJECT, session, settingsFileWith } from '../../../support/fixture';
import { expect, test } from '../../../support/harness';
import { row } from '../../../support/window';
import { token } from '../../../support/looks';
import { STRIP, stripEntry } from '../../../plugins/strip';

// With the tabs plugin switched off the terminal area has no tabs: a press on a row shows its session in the pane, and the others go on running out of sight, each reached from its row (docs/architecture/claude.md § Tab lifecycle).
const one = session({ title: 'First one' });
const two = session({ id: '00000000-0000-4000-8000-000000000002', title: 'Second one', cwd: PROJECT, repoRoot: PROJECT });
const sessions = [one, two];
const base = { sessions, history: Object.fromEntries(sessions.map((s) => [s.id, []])), pluginsOff: [TABS] };

const edge = (row: Locator): Promise<string> => row.evaluate((el) => getComputedStyle(el).boxShadow);
const item = (page: Page, label: string): Locator => page.locator('.kebab-menu button.menu-row').filter({ hasText: new RegExp(`^${label}$`) });
const toasts = (page: Page): Locator => page.locator('#notifications .notif');
const resumed = async (app: { calls: (name: 'startTerminal') => Promise<unknown[][]> }): Promise<(string | undefined)[]> => ((await app.calls('startTerminal')) as [string, TerminalLaunch][]).map(([, launch]) => launch.resumeSessionId);

test('a press on a row shows its session in the pane and starts its claude, with no tab bar', async ({ app, page }) => {
  await app.boot(base);
  await row(page, one.title).click();
  await expect.poll(() => resumed(app)).toEqual([one.id]);
  await expect(row(page, one.title)).toHaveClass(/\bactive-session\b/);
  await expect(page.locator('#tabbar')).toHaveCount(0);
  await expect(page.locator('.terminal-strip > .tabbar-row')).toHaveCount(1);
});

test('a press on another row shows that one, and the first goes on running out of sight, stopped from its row, whose menu has no Close tab', async ({ app, page }) => {
  await app.boot(base);
  await row(page, one.title).click();
  await expect.poll(() => resumed(app)).toEqual([one.id]);
  expect(await app.emit('onTerminalData', 1, 'claude is here')).toBe(1);
  await row(page, two.title).click();
  await expect.poll(() => resumed(app)).toEqual([one.id, two.id]);
  await expect(row(page, two.title)).toHaveClass(/\bactive-session\b/);
  expect(await app.calls('closeTerminal')).toEqual([]);

  await row(page, one.title).locator('.session-kebab').click();
  await expect(item(page, 'Close tab')).toHaveCount(0);
  await item(page, 'Stop session').click();
  await expect.poll(() => app.calls('closeTerminal')).toEqual([[1, false]]);
});

test('a session out of sight that turns waiting is toasted, as a tab out of sight is', async ({ app, page }) => {
  await app.boot(base);
  await row(page, one.title).click();
  await expect.poll(() => resumed(app)).toEqual([one.id]);
  await row(page, two.title).click();
  await expect.poll(() => resumed(app)).toEqual([one.id, two.id]);
  expect(await app.emit('onSessionStatus', one.id, 'waiting', '', '')).toBe(1);
  await expect(toasts(page)).toHaveCount(1);
  await expect(toasts(page).first().locator('.notif-title')).toHaveText(one.title);
});

test('a session stopped out of sight is let go, no longer held in the terminal area', async ({ app, page }) => {
  await app.boot({ ...base, pluginWindows: [STRIP] });
  await row(page, one.title).click();
  await expect.poll(() => resumed(app)).toEqual([one.id]);
  expect(await app.emit('onTerminalData', 1, 'claude is here')).toBe(1);
  await row(page, two.title).click();
  await expect.poll(() => resumed(app)).toEqual([one.id, two.id]);
  await row(page, one.title).locator('.session-kebab').click();
  await item(page, 'Stop session').click();
  await expect.poll(() => app.calls('closeTerminal')).toEqual([[1, false]]);
  await expect(stripEntry(page, one.id)).toHaveCount(1);
  expect(await app.emit('onTerminalExit', 1, 0)).toBe(1);
  await expect(stripEntry(page, one.id)).toHaveCount(0);
  await expect(stripEntry(page, two.id)).toHaveCount(1);
});

test('a launch marks the sessions that were running as needing you, starts them again with start, and holds no other open tab', async ({ app, page }) => {
  await app.boot({ ...base, pluginWindows: [STRIP], openSessions: [one.id, two.id], runningSessions: [one.id], settings: settingsFileWith('settings.json', { runningSessionsAtLaunch: 'start' }) });
  await expect(row(page, one.title).locator('.nudge')).toHaveClass(/\bneeds\b/);
  await expect(row(page, two.title).locator('.nudge')).not.toHaveClass(/\bneeds\b/);
  await expect.poll(() => resumed(app)).toEqual([one.id]);
  // The open tab that was not running is not held: no tabs come back.
  await expect(stripEntry(page, one.id)).toHaveCount(1);
  await expect(stripEntry(page, two.id)).toHaveCount(0);
});

test('the bar of selecting several offers no Close tab, since there is no tab to close', async ({ app, page }) => {
  await app.boot(base);
  await row(page, one.title).click();
  await expect.poll(() => resumed(app)).toEqual([one.id]);
  await row(page, one.title).locator('.session-kebab').click();
  await item(page, 'Select…').click();
  await expect(page.locator('#bulk-bar [data-act="stop"]')).toBeVisible();
  await expect(page.locator('#bulk-bar button').filter({ hasText: /^Close tab$/ })).toHaveCount(0);
});

test('the session on show draws the accent edge while its claude runs, and none once it has stopped and gone off show', async ({ app, page }) => {
  await app.boot(base);
  const accent = await token(page, '--accent');
  await row(page, one.title).click();
  await expect.poll(() => resumed(app)).toEqual([one.id]);
  expect(await app.emit('onTerminalData', 1, 'claude is here')).toBe(1);
  await expect.poll(() => edge(row(page, one.title))).toContain(accent);
  await row(page, one.title).locator('.session-kebab').click();
  await item(page, 'Stop session').click();
  expect(await app.emit('onTerminalExit', 1, 0)).toBe(1);
  await expect(row(page, one.title)).not.toHaveClass(/\bactive-session\b/);
  await expect.poll(() => edge(row(page, one.title))).toBe('none');
});

test('a session on show with no claude behind it, its start failed, draws its fill and no edge', async ({ app, page }) => {
  await app.boot(base);
  await row(page, one.title).click();
  await expect.poll(() => resumed(app)).toEqual([one.id]);
  // claude exits within a start's first moments: the start failed, and the session stays on show with nothing behind it.
  expect(await app.emit('onTerminalExit', 1, 1)).toBe(1);
  await expect(row(page, one.title)).toHaveClass(/\bactive-session\b/);
  expect(await edge(row(page, one.title))).toBe('none');
});
