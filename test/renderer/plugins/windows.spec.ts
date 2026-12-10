import { NOTEPAD, NOTES_TYPE } from './notepad';
import { expect, test } from '../support/harness';
import { withLayout } from '../panels/layout/layout';
import { menuRows } from '../panels/types/explorer/explorer';

// A plugin's windows of its own: its code in the main window opens one and hears it, and the app's page for one starts its code there, told which window it is in and what it was opened with.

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
  await menuRows(page).filter({ hasText: 'Open in a window' }).click();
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

test('a window belonging to no plugin says so', async ({ app, page }) => {
  await app.bootPluginWindow(null);
  await expect(page.locator('.panel-note')).toHaveText('This window belongs to no plugin.');
});
