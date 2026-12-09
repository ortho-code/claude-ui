import type { PluginTypeReport } from '../../../../../src/shared/panels';
import { CONFIG_ROOT } from '../../../support/fixture';
import { expect, test } from '../../../support/harness';
import { runs, withLayout } from '../../layout/layout';

// A panel type of kind `command` a plugin carries: placed by its full name, run as its plugin's script with its stderr in its output and the options it declares, drawn as a command panel draws what it printed.

const FOLDER = 'plugins/acme/tools/checks';
const DIR = `${CONFIG_ROOT}/${FOLDER}`;
const SCRIPT = `${DIR}/checks.mjs`;

/** The type `acme/tools/checks`, its manifest `json`, as main reads it from the folder the plugin lists. */
const checks = (json: Record<string, unknown> = {}): PluginTypeReport => ({ name: 'acme/tools/checks', plugin: 'acme/tools', folder: FOLDER, dir: DIR, status: 'read', error: null, json: { version: 1, kind: 'command', title: 'Checks', run: 'checks.mjs', ...json } });

/** The window with the entry `checks` of the plugin's type on the right, giving `options`. */
function layout(type: PluginTypeReport, options: Record<string, unknown> = {}): ReturnType<typeof withLayout> {
  const fixture = withLayout({
    version: 2,
    root: {
      id: 'window',
      columns: [
        { id: 'sidebar', size: '320px', panels: [{ id: 'sessions', type: 'sessions' }] },
        { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] },
        { id: 'right', size: '360px', panels: [{ id: 'checks', type: 'acme/tools/checks', options }] },
      ],
    },
  });
  return { ...fixture, layout: { ...fixture.layout, plugins: { types: [type], out: [] } } };
}

test('a type of kind command runs its plugin’s script, its stderr in its output and its options handed, and shows what it printed as a command panel does', async ({ app, page }) => {
  const type = checks({ options: [{ name: 'depth', kind: 'number', default: 2 }] });
  await app.boot({ ...layout(type), paths: { [SCRIPT]: 'file' } });
  await expect.poll(async () => (await runs(app, 'checks')).map(({ source, stderr, options }) => ({ source, stderr, options }))).toEqual([{ source: { plugin: 'acme/tools', script: SCRIPT }, stderr: 'merged', options: { depth: '2' } }]);
  const [run] = await runs(app, 'checks');
  await app.emit('onPanelRun', 'checks', run.token, { kind: 'output', text: '\u001b[32mall green\u001b[0m\n' });
  await expect(page.locator('.panel-output:visible')).toHaveText('all green\n');
  await expect(page.locator('.panel-header .panel-title', { hasText: /^Checks$/ })).toHaveCount(1);
});

test('a type of kind command runs again on its manifest’s interval where its entry gives none', async ({ app, page }) => {
  await page.clock.install();
  await app.boot({ ...layout(checks({ interval: '1m' })), paths: { [SCRIPT]: 'file' } });
  await expect.poll(() => runs(app, 'checks')).toHaveLength(1);
  const [run] = await runs(app, 'checks');
  await app.emit('onPanelRun', 'checks', run.token, { kind: 'exit', code: 0, signal: null });
  await page.clock.runFor(61_000);
  await expect.poll(() => runs(app, 'checks')).toHaveLength(2);
});

test('a type of kind command whose script is not there says so and does not run', async ({ app, page }) => {
  await app.boot(layout(checks()));
  await expect(page.locator('.panel-problems', { hasText: `${FOLDER}: run ` })).toBeVisible();
  expect(await runs(app, 'checks')).toEqual([]);
});
