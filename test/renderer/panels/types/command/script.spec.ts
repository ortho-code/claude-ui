import { CONFIG_ROOT, HOME } from '../../../support/fixture';
import { expect, test } from '../../../support/harness';
import { runs, withLayout } from '../../layout/layout';

// A command panel's `script` still runs, with a note that it is going and what to give instead: a plugin's type for a script of the config folder, a command line for one elsewhere.

/** The window with one command panel on the right, given `options`. */
const placing = (options: Record<string, unknown>): ReturnType<typeof withLayout> =>
  withLayout({
    version: 2,
    root: {
      id: 'window',
      columns: [
        { id: 'sidebar', size: '320px', panels: [{ id: 'sessions', type: 'sessions' }] },
        { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] },
        { id: 'right', size: '360px', panels: [{ id: 'status', type: 'command', title: 'Status', options }] },
      ],
    },
  });

test('a script of the config folder still runs, and a note says to move it into a plugin as a panel type of kind command', async ({ app, page }) => {
  await app.boot({ ...placing({ script: 'scripts/status.sh' }), paths: { [`${CONFIG_ROOT}/scripts/status.sh`]: 'executable' } });
  await expect.poll(() => runs(app, 'status')).toHaveLength(1);
  await expect(page.locator('.panel-note', { hasText: 'script still works but is going: move scripts/status.sh into a plugin as a panel type of kind command, list its folder in that plugin’s panels, and name it <vendor>/<plugin>/<folder> in the layout.' })).toBeVisible();
});

test('a script under your home folder still runs, and a note says to give it as a command line instead', async ({ app, page }) => {
  await app.boot({ ...placing({ script: '~/bin/status.sh' }), paths: { [`${HOME}/bin/status.sh`]: 'executable' } });
  await expect.poll(() => runs(app, 'status')).toHaveLength(1);
  await expect(page.locator('.panel-note', { hasText: 'script still works but is going: give it as "command": "~/bin/status.sh" instead, which runs it the same way.' })).toBeVisible();
});

test('a command line says nothing of going', async ({ app, page }) => {
  await app.boot(placing({ command: 'git status --short' }));
  await expect.poll(() => runs(app, 'status')).toHaveLength(1);
  await expect(page.locator('.panel-note')).toHaveCount(0);
});
