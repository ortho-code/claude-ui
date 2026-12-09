import type { Locator, Page } from '@playwright/test';
import { exitLater } from '../../../../support/clock';
import { session, settingsFileWith, startingOn } from '../../../../support/fixture';
import { type App, expect, test } from '../../../../support/harness';
import { row, tab, tabLabels, toastButton } from '../../../../support/window';

// A tab you close and a session you mark finished, from any control, offer Undo in the toast once the tab has gone, which puts the tab back where it was and makes the session unfinished (decided 2026-10-28).
// A tab whose claude the close or the finish ended gets claude started again, unless `undoRunning` says to leave it cold; any other comes back cold (decided 2026-11-11).
// A tab claude's own exit closed offers nothing: you did not remove it.
const one = session({ id: '00000000-0000-4000-8000-0000000000d1', title: 'First tab' });
const two = session({ id: '00000000-0000-4000-8000-0000000000d2', title: 'Second tab' });
const fixture = { sessions: [one, two], openSessions: [one.id, two.id], history: { [one.id]: [], [two.id]: [] } };
const leftCold = { ...fixture, settings: settingsFileWith('settings.json', { undoRunning: 'cold' }) };
// The stand-in numbers the ptys it starts from 1, and the default layout starts no shell, so the first claude is 1.
const FIRST = 1;

const toast = (page: Page): Locator => page.locator('#toast');
const undo = (page: Page): Locator => toastButton(page, 'Undo');

/** An item of a session's menu, from its row's kebab, opened first. */
async function menuItem(page: Page, title: string, item: string): Promise<Locator> {
  await row(page, title).locator('.session-kebab').click();
  return page.locator('.kebab-menu button.menu-row', { hasText: new RegExp(`^${item}$`) });
}

/** Start a session's tab and let claude print, so the tab is live. */
async function startLive(page: Page, app: App, title: string): Promise<void> {
  await tabLabels(page).filter({ hasText: title }).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  expect(await app.emit('onTerminalData', FIRST, 'claude is here')).toBe(1);
}

test('Close tab on a stopped tab offers Undo, which puts the tab back where it was, cold', async ({ app, page }) => {
  await app.boot(fixture);
  await (await menuItem(page, one.title, 'Close tab')).click();
  await expect(tab(page, one.title)).toHaveCount(0);
  await expect(page.locator('#toast-message')).toHaveText(`Closed "${one.title}"`);
  await expect(undo(page)).toHaveText('Undo');

  await undo(page).click();
  await expect(toast(page)).toBeHidden();
  await expect(tabLabels(page)).toHaveText([one.title, two.title]);
  await expect(tab(page, one.title)).toHaveClass(/\bcold\b/);
  expect(await app.calls('startTerminal')).toEqual([]);
});

test("a stopped tab's button and its middle-click offer Undo too", async ({ app, page }) => {
  await app.boot(fixture);
  await tab(page, two.title).locator('.tab-close').click();
  await expect(page.locator('#toast-message')).toHaveText(`Closed "${two.title}"`);
  await undo(page).click();
  await expect(tabLabels(page)).toHaveText([one.title, two.title]);

  await tabLabels(page).filter({ hasText: one.title }).click({ button: 'middle' });
  await expect(page.locator('#toast-message')).toHaveText(`Closed "${one.title}"`);
  await undo(page).click();
  await expect(tabLabels(page)).toHaveText([one.title, two.title]);
});

test('Close tab on a running session offers Undo once claude has gone, which starts claude again in it', async ({ app, page }) => {
  await app.boot(fixture);
  await startLive(page, app, one.title);
  await (await menuItem(page, one.title, 'Close tab')).click();
  await expect(tab(page, one.title)).toHaveCount(1);
  await expect(undo(page)).toBeHidden();

  expect(await app.emit('onTerminalExit', FIRST, 0)).toBe(1);
  await expect(tab(page, one.title)).toHaveCount(0);
  await undo(page).click();
  await expect(tabLabels(page)).toHaveText([one.title, two.title]);
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(2);
});

test('Undo brings the tab that was on show back on show, and one that was not stays behind the one on show', async ({ app, page }) => {
  await app.boot(fixture);
  await startLive(page, app, one.title);
  await (await menuItem(page, one.title, 'Close tab')).click();
  expect(await app.emit('onTerminalExit', FIRST, 0)).toBe(1);
  await undo(page).click();
  await expect(tab(page, one.title)).toHaveClass(/\bactive\b/);

  await tabLabels(page).filter({ hasText: two.title }).click();
  await (await menuItem(page, one.title, 'Close tab')).click();
  await expect.poll(() => app.calls('closeTerminal')).toHaveLength(2);
  expect(await app.emit('onTerminalExit', FIRST + 1, 0)).toBe(1);
  await undo(page).click();
  await expect(tabLabels(page)).toHaveText([one.title, two.title]);
  await expect(tab(page, two.title)).toHaveClass(/\bactive\b/);
  await expect(tab(page, one.title)).not.toHaveClass(/\bactive\b/);
});

test('a tab stopped first and closed while claude was still leaving comes back cold, as the stop left it', async ({ app, page }) => {
  await app.boot(fixture);
  await startLive(page, app, one.title);
  await (await menuItem(page, one.title, 'Stop session')).click();
  await (await menuItem(page, one.title, 'Close tab')).click();
  expect(await app.emit('onTerminalExit', FIRST, 0)).toBe(1);
  await undo(page).click();
  await expect(tabLabels(page)).toHaveText([one.title, two.title]);
  await expect(tab(page, one.title)).toHaveClass(/\bcold\b/);
  expect(await app.calls('startTerminal')).toHaveLength(1);
});

test('with undoRunning "cold", Undo of a close puts a running tab back cold', async ({ app, page }) => {
  await app.boot(leftCold);
  await startLive(page, app, one.title);
  await (await menuItem(page, one.title, 'Close tab')).click();
  expect(await app.emit('onTerminalExit', FIRST, 0)).toBe(1);
  await undo(page).click();
  await expect(tabLabels(page)).toHaveText([one.title, two.title]);
  await expect(tab(page, one.title)).toHaveClass(/\bcold\b/);
  expect(await app.calls('startTerminal')).toHaveLength(1);
});

test("a tab claude's own exit closed offers no Undo", async ({ app, page }) => {
  await app.boot(fixture);
  await startLive(page, app, one.title);
  await exitLater(page);
  expect(await app.emit('onTerminalExit', FIRST, 0)).toBe(1);
  await expect(tab(page, one.title)).toHaveCount(0);
  await expect(undo(page)).toBeHidden();
});

test('Finished offers Undo, which makes the session unfinished and puts its tab back where it was', async ({ app, page }) => {
  await app.boot({ ...fixture, ...startingOn('open') });
  await (await menuItem(page, one.title, 'Finished')).click();
  await expect(row(page, one.title)).toHaveCount(0);
  await expect(page.locator('#toast-message')).toHaveText(`Finished "${one.title}"`);

  await undo(page).click();
  expect(await app.calls('unfinish')).toEqual([[[one.id]]]);
  await expect(row(page, one.title)).toHaveCount(1);
  await expect(tabLabels(page)).toHaveText([one.title, two.title]);
  expect(await app.calls('startTerminal')).toEqual([]);
});

test('Finished on a running session offers Undo once claude has gone and the mark is written, which starts claude again in it', async ({ app, page }) => {
  await app.boot(fixture);
  await startLive(page, app, one.title);
  await (await menuItem(page, one.title, 'Finished')).click();
  await expect(undo(page)).toBeHidden();
  expect(await app.emit('onTerminalExit', FIRST, 0)).toBe(1);
  await expect(page.locator('#toast-message')).toHaveText(`Finished "${one.title}"`);
  await undo(page).click();
  await expect(row(page, one.title)).toHaveCount(1);
  await expect(tabLabels(page)).toHaveText([one.title, two.title]);
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(2);
});

test('with undoRunning "cold", Undo of a finish puts a running tab back cold', async ({ app, page }) => {
  await app.boot(leftCold);
  await startLive(page, app, one.title);
  await (await menuItem(page, one.title, 'Finished')).click();
  expect(await app.emit('onTerminalExit', FIRST, 0)).toBe(1);
  await undo(page).click();
  await expect(tabLabels(page)).toHaveText([one.title, two.title]);
  await expect(tab(page, one.title)).toHaveClass(/\bcold\b/);
  expect(await app.calls('startTerminal')).toHaveLength(1);
});

test('Finished on a session with no tab offers Undo, which makes it unfinished', async ({ app, page }) => {
  await app.boot({ ...fixture, ...startingOn('open'), openSessions: [two.id] });
  await (await menuItem(page, one.title, 'Finished')).click();
  await expect(row(page, one.title)).toHaveCount(0);
  await undo(page).click();
  await expect(row(page, one.title)).toHaveCount(1);
  await expect(tabLabels(page)).toHaveText([two.title]);
});

// Read and then reached for, so longer than a message's 3 s.
test('a toast with Undo is still up after a plain toast would have gone', async ({ app, page }) => {
  await app.boot(fixture);
  await (await menuItem(page, one.title, 'Close tab')).click();
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(4000);
  await expect(undo(page)).toBeVisible();
});
