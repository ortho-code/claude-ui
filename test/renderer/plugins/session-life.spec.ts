import type { Page } from '@playwright/test';
import { session, startingOn } from '../support/fixture';
import { expect, test } from '../support/harness';
import { row, tabLabels, toastButton } from '../support/window';
import { ACTIONS } from './actions';
import { JOTTER } from './jotter';

// A plugin's window code hears a prompt you typed and a finish, whose Undo calls back what it answered, a session going on from another and a delete, starts a session from another, keeps data of its own, and reads what a plugin it recommends offers while that one is loaded (docs/plugins.md § Window code).

const one = session({ id: '00000000-0000-4000-8000-0000000000e1', title: 'First work' });
const two = session({ id: '00000000-0000-4000-8000-0000000000e2', title: 'Second work' });
const fixture = { sessions: [one, two], openSessions: [one.id], history: { [one.id]: [] }, pluginWindows: [JOTTER] };

interface Heard { acmePrompts?: string[]; acmeFinished?: string[]; acmeUnfinished?: string[]; acmeRecommended?: string | null; acmeLog?: string[][]; acmeStarted?: string; acmeOwnAtStart?: unknown; acmeOwn?: unknown }
const heard = <K extends keyof Heard>(page: Page, key: K): Promise<Heard[K]> => page.evaluate((name: keyof Heard) => (window as unknown as Heard)[name], key) as Promise<Heard[K]>;

/** Press `item` in `title`'s row menu. */
async function press(page: Page, title: string, item: string): Promise<void> {
  await row(page, title).locator('.session-kebab').click();
  await page.locator('.kebab-menu button.menu-row', { hasText: new RegExp(`^${item}$`) }).click();
}

test("a prompt you type is heard with its session, a scheduled task's turn is not", async ({ app, page }) => {
  const tick = { prompt: 'Reply with the single word tick.', recurring: true, cron: 'Every minute' };
  await app.boot({ ...fixture, scheduledWhenStopped: { [one.id]: [tick] } });
  await app.emit('onSessionStatus', one.id, 'busy', '', 'UserPromptSubmit', undefined, tick.prompt);
  await app.emit('onSessionStatus', one.id, 'busy', '', 'UserPromptSubmit', undefined, 'what next?');
  await expect.poll(() => heard(page, 'acmePrompts')).toEqual([one.id]);
});

test("a finish is heard once written, and its Undo calls back what the plugin answered", async ({ app, page }) => {
  await app.boot(fixture);
  expect(await heard(page, 'acmeFinished')).toBeUndefined();
  await press(page, two.title, 'Finished');
  await expect.poll(() => heard(page, 'acmeFinished')).toEqual([two.id]);
  expect(await heard(page, 'acmeUnfinished')).toBeUndefined();
  await toastButton(page, 'Undo').click();
  await expect.poll(() => heard(page, 'acmeUnfinished')).toEqual([two.id]);
});

test('a plugin reads what the plugin it recommends offers while that one is loaded, and null without it', async ({ app, page }) => {
  await app.boot({ ...fixture, pluginWindows: [JOTTER, ACTIONS] });
  await press(page, two.title, 'Greet');
  await expect.poll(() => heard(page, 'acmeRecommended')).toBe('hello from acme/actions');
});

test('without the plugin it recommends, a plugin is still loaded and reads null', async ({ app, page }) => {
  await app.boot(fixture);
  await press(page, two.title, 'Greet');
  await expect.poll(() => heard(page, 'acmeRecommended')).toBeNull();
});

test('a fork is heard as going on from the session it came from', async ({ app, page }) => {
  await app.boot(fixture);
  await press(page, two.title, 'Fork this session');
  await page.locator('#rename-ok').click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const forked = ((await app.calls('startTerminal')) as [string, { sessionId: string }][])[0][1].sessionId;
  expect(await heard(page, 'acmeLog')).toEqual([['continued', two.id, forked, 'fork']]);
});

test('a start from another session hands its id to `before` first, is heard as going on from that one, and opens its tab', async ({ app, page }) => {
  await app.boot(fixture);
  await press(page, two.title, 'Start from here');
  await expect.poll(() => heard(page, 'acmeStarted')).toBeDefined();
  const started = (await heard(page, 'acmeStarted'))!;
  expect(await heard(page, 'acmeLog')).toEqual([['before', started], ['continued', two.id, started, 'start']]);
  expect((await app.calls('keepPluginSession')).filter(([plugin]) => plugin === 'acme/jotter')).toEqual([['acme/jotter', started, { text: 'started here' }]]);
  await expect(tabLabels(page)).toHaveCount(2);
});

test('a delete is heard with the sessions it took, once gone, and not with one whose delete failed', async ({ app, page }) => {
  await app.boot({ ...fixture, finished: { [one.id]: 1, [two.id]: 2 }, deleteFails: [one.id], ...startingOn('done') });
  await row(page, two.title).locator('.delete-btn').click();
  expect(await heard(page, 'acmeLog')).toBeUndefined();
  await page.locator('#confirm-ok').click();
  await expect.poll(() => heard(page, 'acmeLog')).toEqual([['deleted', two.id]]);
  await row(page, one.title).locator('.delete-btn').click();
  await page.locator('#confirm-ok').click();
  await expect(page.locator('#toast', { hasText: "Couldn't delete" })).toBeVisible();
  expect(await heard(page, 'acmeLog')).toEqual([['deleted', two.id]]);
});

test("a plugin's own data is there in its `activate`, and what it keeps is held at once, heard, and written", async ({ app, page }) => {
  await app.boot({ ...fixture, pluginData: { 'acme/jotter': { last: 'before' } } });
  await expect.poll(() => heard(page, 'acmeOwnAtStart')).toEqual({ last: 'before' });
  await press(page, two.title, 'Keep as its own');
  await expect.poll(() => heard(page, 'acmeOwn')).toEqual({ last: two.title });
  expect((await app.calls('keepPluginData')).filter(([plugin]) => plugin === 'acme/jotter')).toEqual([['acme/jotter', { last: two.title }]]);
});

test('the session a `/clear` moves a tab to is heard as going on from the cleared one', async ({ app, page }) => {
  const next = '00000000-0000-4000-8000-0000000000e3';
  await app.boot({ ...fixture, history: { [one.id]: [], [next]: [] } });
  await row(page, one.title).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  const token = ((await app.calls('startTerminal')) as [string, { tabToken?: string }][])[0][1].tabToken ?? '';
  expect(await app.emit('onTerminalData', 1, 'claude is here')).toBe(1);
  expect(await app.emit('onSessionStart', next, token, 'clear')).toBe(1);
  await expect.poll(() => heard(page, 'acmeLog')).toEqual([['continued', one.id, next, 'clear']]);
});

test("a start whose `before` rejects is named with the plugin once, the plugin stays on, and the session starts", async ({ app, page }) => {
  await app.boot(fixture);
  await page.evaluate(() => ((window as unknown as { acmeBeforeRejects: boolean }).acmeBeforeRejects = true));
  await press(page, two.title, 'Start from here');
  await expect.poll(() => heard(page, 'acmeStarted')).toBeDefined();
  await expect(tabLabels(page)).toHaveCount(2);
  const said = ((await app.calls('log')) as [string, string, string][]).filter(([, , message]) => message.includes("acme/jotter threw in its start's before"));
  expect(said).toHaveLength(1);
  await press(page, two.title, 'Start from here');
  await expect.poll(async () => ((await app.calls('startTerminal')) as unknown[]).length).toBe(2);
});
