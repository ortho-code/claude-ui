import type { Locator, Page } from '@playwright/test';
import { PROJECT, session, settingsFileWith, startingOn } from '../support/fixture';
import { type App, expect, test } from '../support/harness';
import { menuItem, pickView, row, toastButton } from '../support/window';
import { MISTAKES } from './mistakes';
import { THREAD_NESTING, THREADS } from './threads';

// A plugin widens a finish a press asks for by more sessions, with a question of its own, and an unfinish by the sessions it brings back; the app keeps one question, one write and one toast with one Undo (docs/plugins.md § A finish widened).

const head = session({ id: '00000000-0000-4000-8000-0000000000c1', title: 'Thread head' });
const reply = session({ id: '00000000-0000-4000-8000-0000000000c2', title: 'Thread reply' });
const loose = session({ id: '00000000-0000-4000-8000-0000000000c3', title: 'Loose work' });
const fixture = {
  sessions: [head, reply, loose],
  history: { [head.id]: [], [reply.id]: [], [loose.id]: [] },
  pluginWindows: [THREADS],
  nestings: [THREAD_NESTING],
  sessionData: { 'acme/threads': { [head.id]: { head: true }, [reply.id]: { in: head.id } } },
  groupState: { groups: [{ id: 'g-work', name: 'Work', repoRoot: PROJECT }], groupOf: {}, parents: [], parentOf: {} },
  settings: settingsFileWith('settings.json', { nesting: 'acme/threads/thread' }),
};

const question = (page: Page): Locator => page.locator('#confirm-message');
const heard = (page: Page): Promise<unknown[][]> => page.evaluate(() => (window as unknown as { acmeThreads?: unknown[][] }).acmeThreads ?? []);
const set = (page: Page, name: string): Promise<void> => page.evaluate((key) => void ((window as unknown as Record<string, boolean>)[key] = true), name);

async function finishFromMenu(page: Page, title: string): Promise<void> {
  await row(page, title).locator('.session-kebab').click();
  await menuItem(page, 'Finished').click();
}

/** Start `title`'s row and let claude print, so its tab is live: the stand-in numbers ptys from 1. */
async function startLive(page: Page, app: App, title: string): Promise<void> {
  await row(page, title).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(1);
  expect(await app.emit('onTerminalData', 1, 'claude is here')).toBe(1);
}

test("a finish a plugin widens asks once, with its question and the app's own line, and finishes the whole thread in one toast", async ({ app, page }) => {
  await app.boot({ ...fixture, openSessions: [reply.id] });
  await set(page, 'acmeThreadsAsk');
  await finishFromMenu(page, head.title);
  await expect(question(page)).toHaveText('Finish the thread?');
  await expect(page.locator('#confirm-detail')).toHaveText('With it: 1. 1 has a tab, which closes.');
  await page.locator('#confirm-ok').click();
  await expect.poll(() => app.calls('finish')).toEqual([[[head.id, reply.id]]]);
  await expect(page.locator('#toast')).toContainText(`Finished "${head.title}" and 1 session`);
  await expect.poll(() => heard(page)).toEqual([['finish', [head.id, reply.id], [head.id, reply.id]]]);
  await toastButton(page, 'Undo').click();
  await expect.poll(() => app.calls('unfinish')).toEqual([[[head.id, reply.id]]]);
});

test('calling the question off finishes nothing', async ({ app, page }) => {
  await app.boot(fixture);
  await set(page, 'acmeThreadsAsk');
  await finishFromMenu(page, head.title);
  await page.locator('#confirm-cancel').click();
  expect(await app.calls('finish')).toEqual([]);
});

test('a widening that asks nothing finishes the thread at once', async ({ app, page }) => {
  await app.boot(fixture);
  await finishFromMenu(page, head.title);
  await expect.poll(() => app.calls('finish')).toEqual([[[head.id, reply.id]]]);
  await expect(question(page)).toBeHidden();
});

test('a session a plugin names that is finished already is left out of the finish', async ({ app, page }) => {
  await app.boot({ ...fixture, finished: { [reply.id]: 1 } });
  await finishFromMenu(page, head.title);
  await expect.poll(() => app.calls('finish')).toEqual([[[head.id]]]);
});

test('a finish from the bar tells the plugin its rows were ticked', async ({ app, page }) => {
  await app.boot(fixture);
  await row(page, head.title).locator('.session-kebab').click();
  await menuItem(page, 'Select…').click();
  await page.locator('#bulk-bar [data-act="finish"]').click();
  await expect(question(page)).toHaveText('Finish the thread?');
});

test("a session of the act written later, at its claude's exit, is heard with the whole act, and unfinishing the head brings it back", async ({ app, page }) => {
  await app.boot({ ...fixture, ...startingOn('open') });
  await startLive(page, app, reply.title);
  await finishFromMenu(page, head.title);
  await expect.poll(() => heard(page)).toEqual([['finish', [head.id], [head.id, reply.id]]]);
  await app.emit('onTerminalExit', 1, 0);
  await expect.poll(() => heard(page)).toHaveLength(2);
  expect((await heard(page))[1]).toEqual(['finish', [reply.id], [head.id, reply.id]]);

  await pickView(page, 'Done');
  await row(page, head.title).locator('.session-kebab').click();
  await menuItem(page, 'Unfinished').click();
  await expect.poll(() => app.calls('unfinish')).toEqual([[[head.id, reply.id]]]);
});

test('an unfinish brings back what a plugin names, a finished session alone', async ({ app, page }) => {
  await app.boot({ ...fixture, ...startingOn('open'), finished: { [head.id]: 1, [reply.id]: 2 }, sessionData: { 'acme/threads': { [head.id]: { head: true }, [reply.id]: { in: head.id, with: head.id }, [loose.id]: { in: head.id, with: head.id } } } });
  await pickView(page, 'Done');
  await row(page, head.title).locator('.session-kebab').click();
  await menuItem(page, 'Unfinished').click();
  await expect.poll(() => app.calls('unfinish')).toEqual([[[head.id, reply.id]]]);
});

test('a rule that throws is named with its plugin, and the finish goes on as asked', async ({ app, page }) => {
  await app.boot({ ...fixture, pluginWindows: [MISTAKES] });
  await page.evaluate(() => void ((window as unknown as { acmeMistake: string }).acmeMistake = 'finish'));
  await finishFromMenu(page, head.title);
  await expect.poll(() => app.calls('finish')).toEqual([[[head.id]]]);
  const said = ((await app.calls('log')) as [string, string, string][]).filter(([, , message]) => message.includes('acme/mistakes threw in its finish rule'));
  expect(said).toHaveLength(1);
});

test("while another plugin's nesting is drawn, the parents plugin widens no finish", async ({ app, page }) => {
  await app.boot({ ...fixture, groupState: { ...fixture.groupState, parents: [loose.id], parentOf: { [head.id]: loose.id } } });
  await finishFromMenu(page, loose.title);
  await expect.poll(() => app.calls('finish')).toEqual([[[loose.id]]]);
});
