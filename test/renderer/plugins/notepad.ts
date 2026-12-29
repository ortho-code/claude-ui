import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import type { PluginWindow } from '../../../src/shared/plugins/window';
import type { PluginTypeReport } from '../../../src/shared/panels';
import { CONFIG_ROOT } from '../support/fixture';
import { fixturePluginBase, fixturePluginFile } from '../support/fixture-plugins';

/** The notepad fixture plugin as main tells the window of it: its window code, a panel type of kind `window`, main code and a token. */
export const NOTEPAD: PluginWindow = {
  name: 'acme/notepad',
  title: 'Notepad',
  requires: [], recommends: [],
  unread: null,
  base: fixturePluginBase('acme/notepad'),
  window: { entry: 'window.js', styles: ['window.css'], api: 1, start: false },
  opens: { file: ['*.txt'], page: false },
  bundled: false,
  panelTypes: ['acme/notepad/notes'],
  main: true,
  tokens: { '--acme--notepad--note': 'var(--accent)' },
  marks: [],
};

/** Its main code, as a check has it run. */
export const NOTEPAD_MAIN = { 'acme/notepad': { entry: fixturePluginFile('acme/notepad', 'main.js') } };

/** Its panel type `notes`, as main reads it. */
export const NOTES_TYPE: PluginTypeReport = { name: 'acme/notepad/notes', plugin: 'acme/notepad', folder: 'plugins/acme/notepad/panels/notes', dir: `${CONFIG_ROOT}/plugins/acme/notepad/panels/notes`, status: 'read', error: null, json: JSON.parse(readFileSync(path.resolve(__dirname, '../../fixtures/plugins/acme/notepad/panels/notes/panel.json'), 'utf8')) };
