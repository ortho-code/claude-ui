import type { PluginTypeReport } from '../../../../../src/shared/panels';
import { CONFIG_ROOT } from '../../../support/fixture';
import { expect, test } from '../../../support/harness';
import { runs, withLayout } from '../../layout/layout';
import { print } from './list';

// A list panel of a type a plugin carries: placed by its full name, run as its plugin's script, its mistakes named at its folder in the plugin, and one of a plugin not in force saying why.

const FOLDER = 'plugins/acme/board/ui/board';
const DIR = `${CONFIG_ROOT}/${FOLDER}`;
const SCRIPT = `${DIR}/list.mjs`;

/** The type `acme/board/board`, its manifest `json`, as main reads it from the folder the plugin lists. */
const board = (json: Record<string, unknown>): PluginTypeReport => ({ name: 'acme/board/board', plugin: 'acme/board', folder: FOLDER, dir: DIR, status: 'read', error: null, json: { version: 1, kind: 'list', title: 'Board', ...json } });

/** The window with the entry `board` of the plugin's type on the right, and what main says of the plugins. */
function layout(plugins: { types: PluginTypeReport[]; out: { name: string; why: string }[] }): ReturnType<typeof withLayout> {
  const fixture = withLayout({
    version: 2,
    root: {
      id: 'window',
      columns: [
        { id: 'sidebar', size: '320px', panels: [{ id: 'sessions', type: 'sessions' }] },
        { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] },
        { id: 'right', size: '360px', panels: [{ id: 'changes', type: 'acme/board/board' }] },
      ],
    },
  });
  return { ...fixture, layout: { ...fixture.layout, plugins } };
}

test('a type a plugin carries is placed by its full name and runs as its plugin’s script, which need not be executable, drawing what it prints', async ({ app, page }) => {
  await app.boot({ ...layout({ types: [board({ run: 'list.mjs' })], out: [] }), paths: { [SCRIPT]: 'file' }, panelData: { changes: { sessions: {}, lastGroup: {} } } });
  await expect.poll(async () => (await runs(app, 'changes')).map(({ source }) => source)).toEqual([{ plugin: 'acme/board', script: SCRIPT }]);
  await print(app, 0, { version: 1, sections: [{ items: [{ key: 'one', text: 'First card' }] }] });
  await expect(page.locator('.list-row', { hasText: 'First card' })).toBeVisible();
});

test('a type a plugin carries names its mistakes at its folder in the plugin, a script not in JavaScript among them', async ({ app, page }) => {
  await app.boot(layout({ types: [board({ run: 'list.sh' })], out: [] }));
  await expect(page.locator('.panel-problems', { hasText: `${FOLDER}/panel.json: run list.sh is not a .js or .mjs file, which every script acme/board runs is, on the app’s own Node.` })).toBeVisible();
  expect(await runs(app, 'changes')).toEqual([]);
});

test('an entry naming a type of a plugin switched off says so where the panel would be', async ({ app, page }) => {
  await app.boot(layout({ types: [], out: [{ name: 'acme/board', why: 'it is switched off in the settings' }] }));
  await expect(page.locator('.panel-problems', { hasText: 'type "acme/board/board" is a type of acme/board, which is not in force: it is switched off in the settings.' })).toBeVisible();
});
