import * as path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { readPlugin } from '../../../packages/plugin-kit/src/testing';
import { expect, menuItem, row, session, startingOn, tab, test, toastButton, type ExperimentalApp } from '../../../packages/plugin-kit/src/window/experimental';

// A plugin's action acts on several sessions at once, in the bar of selecting several and on a close's toast, and stops their claude under a toast of its own whose Undo puts it all back (docs/plugins.md § Actions on a session).

const later = (): ReturnType<typeof readPlugin> => readPlugin(path.resolve(__dirname, '../../fixtures/plugins/acme/later'));
const a = session({ id: '00000000-0000-4000-8000-0000000000d5', title: 'Alpha', lastActivity: '2026-09-30T10:00:00.000Z' });
const b = session({ id: '00000000-0000-4000-8000-0000000000d6', title: 'Bravo', lastActivity: '2026-09-30T09:00:00.000Z' });
const fixture = { sessions: [a, b], history: { [a.id]: [], [b.id]: [] } };
const putOff = (page: Page): Locator => page.locator('#bulk-bar [data-act="acme/later/put-off"]');
const parts = (page: Page): Promise<unknown> => page.evaluate(() => window.__claudeUiFixture.sessionData['acme/later'] ?? {});

/** Tick `a` and `b` in the bar of selecting several, starting from `a`'s row menu. */
async function tickBoth(page: Page): Promise<void> {
  await row(page, a.title).locator('.session-kebab').click();
  await menuItem(page, 'Select…').click();
  await row(page, b.title).click();
}

/** Start a session's tab and let claude print, so it runs: the stand-in numbers ptys from 1. */
async function startLive(page: Page, app: ExperimentalApp, title: string, pty: number): Promise<void> {
  await row(page, title).click();
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(pty);
  expect(await app.emit('onTerminalData', pty, 'claude is here')).toBe(1);
}

test("a plugin's item for several sessions sits in the bar, runs on every ticked session, and unticks them", async ({ app, page }) => {
  await app.boot({ plugins: [await later()], ...fixture });
  await tickBoth(page);
  await expect(putOff(page)).toHaveText('Put off');
  await putOff(page).click();
  await expect.poll(() => parts(page)).toEqual({ [a.id]: { later: true }, [b.id]: { later: true } });
  await expect(page.locator('#toast-message')).toHaveText('Put off 2');
  await expect(page.locator('#bulk-line .bulk-count')).toHaveText('0 ticked');
});

test('stopping for a plugin asks each running claude to leave, and its Undo forgets the marks and starts claude again', async ({ app, page }) => {
  await app.boot({ plugins: [await later()], ...fixture, ...startingOn('open') });
  await startLive(page, app, a.title, 1);
  await row(page, a.title).locator('.session-kebab').click();
  await menuItem(page, 'Put off').click();
  await expect.poll(() => app.calls('closeTerminal')).toHaveLength(1);
  // Stopped, not closed: the tab stays, cold, once claude has gone.
  expect(await app.emit('onTerminalExit', 1, 0)).toBe(1);
  await expect(tab(page, a.title)).toHaveCount(1);
  await toastButton(page, 'Undo').click();
  await expect.poll(() => parts(page)).toEqual({});
  await expect.poll(() => app.calls('startTerminal')).toHaveLength(2);
});

test("a close's toast offers the plugin's item for the sessions it closed, whose Undo puts the tab back", async ({ app, page }) => {
  await app.boot({ plugins: [await later()], ...fixture, openSessions: [a.id] });
  await tab(page, a.title).locator('.tab-close').click();
  await expect(tab(page, a.title)).toHaveCount(0);
  await toastButton(page, 'Put off').click();
  await expect.poll(() => parts(page)).toEqual({ [a.id]: { later: true } });
  await toastButton(page, 'Undo').click();
  await expect(tab(page, a.title)).toHaveCount(1);
  await expect.poll(() => parts(page)).toEqual({});
});
