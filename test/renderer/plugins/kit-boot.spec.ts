import * as path from 'node:path';
import { readPlugin } from '../../../packages/plugin-kit/src/testing';
import { expect, test, withLayout } from '../../../packages/plugin-kit/src/window';

// The plugin kit's window part boots a plugin's window code as main would, from the plugin's own folder: what a plugin's own window checks rely on.

test('the kit boots a plugin’s window code from its folder: its panel type drawn, its main code answering, its token set', async ({ app, page }) => {
  const notepad = await readPlugin(path.resolve(__dirname, '../../fixtures/plugins/acme/notepad'));
  expect(notepad.problems).toEqual([]);
  await app.boot({
    plugins: [notepad],
    ...withLayout({
      version: 2,
      root: {
        id: 'window',
        columns: [
          { id: 'sidebar', size: '320px', panels: [{ id: 'sessions', type: 'sessions' }] },
          { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] },
          { id: 'right', size: '360px', panels: [{ id: 'notes', type: 'acme/notepad/notes' }] },
        ],
      },
    }),
  });
  const panel = page.locator('.plugin-panel .notes');
  await expect(panel).toHaveText('Hello from the notes panel');
  await expect(panel).toHaveAttribute('data-words', '3');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--acme--notepad--note').trim())).not.toBe('');
});
