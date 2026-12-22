import type { Page } from '@playwright/test';
import type { PluginWindow } from '../../../src/shared/plugins/window';
import { NOTEPAD, NOTES_TYPE } from './notepad';
import { expect, fixturePluginBase, test, type App } from '../support/harness';
import { withLayout } from '../panels/layout/layout';
import { menuItem } from '../support/window';

// A plugin's windows of its own: its code in the main window opens one and hears it, and the app's page for one starts its code there, told which window it is in and what it was opened with.

/** The quiet fixture plugin as main tells the window of it: window code whose `activate` waits until a check calls `quietGo`, and which listens to its windows only once a check calls `quietListen`. */
const QUIET: PluginWindow = { name: 'acme/quiet', title: 'Quiet', requires: [], recommends: [], revision: 'r1', base: fixturePluginBase('acme/quiet'), window: { entry: 'window.js', styles: [], api: 1, start: false }, opens: { file: [], page: false }, bundled: false, panelTypes: [], main: false, tokens: {}, marks: [] };

/** What the quiet fixture's code sets on the window. */
interface Quiet { quietGo?: () => void; quietListen?: () => void; quietHeard?: string[] }

/** Boot with the quiet plugin and have main list a window of it, which loads its code; answers once its `activate` is waiting. */
async function quietActivating(app: App, page: Page): Promise<void> {
  await app.boot({ pluginWindows: [QUIET] });
  await app.emit('onPluginWindowList', 'acme/quiet', [{ id: 7, focusedAt: 1, raisedAt: 1 }]);
  await page.waitForFunction(() => typeof (window as unknown as Quiet).quietGo === 'function');
}

const quietGo = (page: Page): Promise<void> => page.evaluate(() => (window as unknown as Quiet).quietGo?.());
const quietListen = (page: Page): Promise<void> => page.evaluate(() => (window as unknown as Quiet).quietListen?.());
const quietHeard = (page: Page): Promise<string[] | undefined> => page.evaluate(() => (window as unknown as Quiet).quietHeard);
/** A turn of the page's own, for what the last message or call set going to settle. */
const aTurn = (page: Page): Promise<unknown> => page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0)));

test('a plugin’s code opens a window of its own, and hears what its code there sends, not what another plugin’s does', async ({ app, page }) => {
  const fixture = withLayout({
    version: 2,
    root: {
      id: 'window',
      columns: [
        { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] },
        { id: 'right', size: '360px', panels: [{ id: 'notes', type: 'acme/notepad/notes' }] },
      ],
    },
  });
  await app.boot({ ...fixture, layout: { ...fixture.layout, plugins: { types: [NOTES_TYPE], out: [] } }, pluginWindows: [NOTEPAD], pluginMains: { 'acme/notepad': `${NOTEPAD.base}main.js` }, pluginWindowOpened: 7 });
  const panel = page.locator('.plugin-panel .notes');
  await panel.click();
  await menuItem(page, 'Open in a window').click();
  await expect(panel).toHaveAttribute('data-window', '7');
  expect(await app.calls('openPluginWindow')).toEqual([['acme/notepad', 'Notes', 'Hello from the notes panel']]);
  await app.emit('onPluginWindowMessage', 'acme/other', 7, 'not yours');
  await app.emit('onPluginWindowMessage', 'acme/notepad', 7, 'ready');
  await expect(panel).toHaveAttribute('data-heard', '7: ready');
});

test('a plugin’s window of its own starts its code there, told which window and what it was opened with, with its stylesheet and its token', async ({ app, page }) => {
  await app.bootPluginWindow({ plugin: 'acme/notepad', id: 7, data: 'Hello' }, { pluginWindows: [NOTEPAD], pluginMains: { 'acme/notepad': `${NOTEPAD.base}main.js` } });
  const here = page.locator('.notepad-window');
  await expect(here).toHaveText('Notepad window 7: Hello');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--acme--notepad--note').trim())).not.toBe('');
  expect(await app.calls('setPluginWindowTitle')).toEqual([['Notes']]);
  expect(await app.calls('sendPluginWindow')).toEqual([['acme/notepad', 'main', 'ready']]);
  await app.emit('onPluginWindowMessage', 'acme/notepad', 'main', 'hi');
  await expect(here).toHaveAttribute('data-heard', 'main: hi');
});

test('a plugin whose code has loaded without listening to its windows is not handed later what they sent meanwhile', async ({ app, page }) => {
  await quietActivating(app, page);
  await quietGo(page);
  await aTurn(page);
  await app.emit('onPluginWindowMessage', 'acme/quiet', 7, 'unheard');
  await aTurn(page);
  await quietListen(page);
  await app.emit('onPluginWindowMessage', 'acme/quiet', 7, 'heard');
  await expect.poll(() => quietHeard(page)).toEqual(['7: heard']);
});

test('a plugin that listens to its windows while its activate runs hears what they sent before it did', async ({ app, page }) => {
  await quietActivating(app, page);
  await app.emit('onPluginWindowMessage', 'acme/quiet', 7, 'before');
  await aTurn(page);
  await quietListen(page);
  await quietGo(page);
  await expect.poll(() => quietHeard(page)).toEqual(['7: before']);
});

test('a window belonging to no plugin says so', async ({ app, page }) => {
  await app.bootPluginWindow(null);
  await expect(page.locator('.panel-note')).toHaveText('This window belongs to no plugin.');
});
