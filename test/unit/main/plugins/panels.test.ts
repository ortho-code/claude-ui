import { describe, expect, it, vi, afterAll } from 'vitest';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import * as path from 'node:path';

const { base } = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  return { base: mkdtempSync(join(tmpdir(), 'claude-ui-plugin-panels-')) };
});

vi.mock('electron', () => ({ app: { getPath: () => base, setPath: () => undefined }, ipcMain: { handle: () => undefined } }));

import { pluginListedFolders, pluginPanelRun, pluginTypes, SWITCHED_OFF } from '../../../../src/main/plugins/panels';
import type { LoadedPlugin } from '../../../../src/main/plugins/runs';

afterAll(() => rmSync(base, { recursive: true, force: true }));

/** A plugin in force named `name` listing `panels`, each listed folder holding a manifest whose title is the path listed; `missing` lists one with no folder, and `views` and `needsYou` the files it lists. */
function inForce(name: string, panels: string[], missing: string[] = [], views: string[] = [], needsYou: string[] = []): LoadedPlugin {
  const dir = path.join(base, name);
  for (const entry of panels) {
    mkdirSync(path.join(dir, entry), { recursive: true });
    writeFileSync(path.join(dir, entry, 'panel.json'), JSON.stringify({ title: entry }));
  }
  mkdirSync(dir, { recursive: true });
  return { name, dir, manifest: { panels: [...panels, ...missing], views, needsYou } } as unknown as LoadedPlugin;
}

describe('pluginTypes', () => {
  it('names each folder a plugin in force lists by the plugin and the folder, its own for `.`, read as it is now, and the plugins not in force with why', async () => {
    const board = inForce('acme/board', ['ui/archive', '.'], ['gone']);
    const read = await pluginTypes({ inForce: [board], leftOut: [{ name: 'acme/broken', why: 'plugins/acme/broken/plugin.json does not parse' }], off: ['acme/todo'] });
    expect(read.types.map(({ name, plugin, folder, status, json }) => ({ name, plugin, folder, status, json }))).toEqual([
      { name: 'acme/board/archive', plugin: 'acme/board', folder: 'plugins/acme/board/ui/archive', status: 'read', json: { title: 'ui/archive' } },
      { name: 'acme/board/board', plugin: 'acme/board', folder: 'plugins/acme/board', status: 'read', json: { title: '.' } },
      { name: 'acme/board/gone', plugin: 'acme/board', folder: 'plugins/acme/board/gone', status: 'missing', json: null },
    ]);
    expect(read.out).toEqual([
      { name: 'acme/broken', why: 'plugins/acme/broken/plugin.json does not parse' },
      { name: 'acme/todo', why: SWITCHED_OFF },
    ]);
  });
});

describe('pluginPanelRun', () => {
  it('lets a script inside a listed folder of a plugin in force run, with the plugin’s data folder, and names why not for another plugin or a script elsewhere', () => {
    const board = inForce('acme/run', ['ui/archive', '.']);
    const own = inForce('acme/own', ['ui/archive']);
    expect(pluginPanelRun([board], 'acme/run', path.join(board.dir, 'ui/archive/list.mjs'))).toEqual({ data: path.join(base, 'plugin-data', 'acme/run') });
    expect(pluginPanelRun([board], 'acme/run', path.join(board.dir, 'links.mjs'))).toEqual({ data: path.join(base, 'plugin-data', 'acme/run') });
    expect(pluginPanelRun([own], 'acme/own', path.join(own.dir, 'links.mjs'))).toBe(`${path.join(own.dir, 'links.mjs')} is not inside a panel type acme/own lists`);
    expect(pluginPanelRun([own], 'acme/own', path.join(base, 'elsewhere/list.mjs'))).toBe(`${path.join(base, 'elsewhere/list.mjs')} is not inside a panel type acme/own lists`);
    expect(pluginPanelRun([own], 'acme/off', path.join(own.dir, 'ui/archive/list.mjs'))).toBe('acme/off is not in force, so its panel types do not run');
    expect(pluginPanelRun([own], 'acme/own', path.join(own.dir, 'ui/archive/list.sh'))).toBe(`${path.join(own.dir, 'ui/archive/list.sh')} is not a .js or .mjs file, which every script a plugin runs is`);
  });
});

describe('pluginListedFolders', () => {
  it('gives the folders of the panel types, needs-you type files and view files the plugins list to watch, each once, leaving out a plugin’s own folder, which is watched already', () => {
    const board = inForce('acme/watch', ['ui/archive', '.'], [], ['views/due.jsonc', 'views/later.jsonc', 'ui/archive/archived.jsonc', 'top.jsonc'], ['needs-you/due.jsonc', 'top.due.jsonc']);
    expect(pluginListedFolders([board])).toEqual([path.join(base, 'acme/watch/ui/archive'), path.join(base, 'acme/watch/needs-you'), path.join(base, 'acme/watch/views')]);
  });
});
