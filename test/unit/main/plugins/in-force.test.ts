import { describe, expect, it, vi, afterAll } from 'vitest';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import * as path from 'node:path';

// The app's data folder, a throwaway one made before any module reads it, which `plugins/` of yours is under.
const { base } = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  return { base: mkdtempSync(join(tmpdir(), 'claude-ui-in-force-')) };
});

vi.mock('electron', () => ({ app: { getPath: () => base, setPath: () => undefined } }));
// Every line logged.
const logged: string[] = [];
vi.mock('../../../../src/main/logs/log', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/main/logs/log')>()),
  log: (level: string, area: string, message: string) => logged.push(`${level} ${area} ${message}`),
}));
// The runs started, by plugin name: what a change of the plugins in force puts to work.
const started: string[][] = [];
// The options each run started was handed, by plugin name.
const handed: Record<string, Record<string, string>>[] = [];
// The revision each run started with, by plugin name.
const revisions: Record<string, string>[] = [];
vi.mock('../../../../src/main/plugins/runs', () => ({
  startPlugins: (plugins: { name: string; options: Record<string, string>; revision: string }[]) => {
    started.push(plugins.map((plugin) => plugin.name));
    handed.push(Object.fromEntries(plugins.map((plugin) => [plugin.name, plugin.options])));
    revisions.push(Object.fromEntries(plugins.map((plugin) => [plugin.name, plugin.revision])));
  },
}));

import { pluginsDir } from '../../../../src/main/paths';
import { pluginsInForceNow, pluginsLeftOutNow, pluginsSwitchedOffNow, readPluginsAgain, startPluginsInForce } from '../../../../src/main/plugins/in-force';
import { pluginsForSettings } from '../../../../src/main/plugins/in-settings';
import type { KindManifest } from '../../../../src/shared/plugins/contract';
import type { PluginChanges } from '../../../../src/shared/plugins/settings';

afterAll(() => rmSync(base, { recursive: true, force: true }));

/** A plugin of yours of the vendor acme named `name`, adding a kind of the same id, its script holding `script`, declaring `options`. */
function plugin(name: string, script = '', options: object[] = []): void {
  const dir = path.join(pluginsDir, 'acme', name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'plugin.json'), JSON.stringify({ format: 1, version: '1.0.0', title: name, options, links: { kinds: [{ id: name, icon: 'list', one: name, many: name, how: 'here', menu: name }], run: 'links.mjs' } }));
  writeFileSync(path.join(dir, 'links.mjs'), script);
}

describe('the plugins in force', () => {
  it('registers the kinds and starts the runs of the plugins not switched off, again only when that or a plugin changed', async () => {
    plugin('todo');
    plugin('notes');
    let settings: PluginChanges = {};
    const registered: string[][] = [];
    const register = (kinds: readonly KindManifest[]): void => void registered.push(kinds.map((kind) => kind.id));
    // The app's own plugins are read from beside main in src/ here, where there are none, so only yours are in force.
    expect(await startPluginsInForce({ settings: () => Promise.resolve(settings), register })).toBe(true);
    expect(registered.at(-1)).toEqual(['acme/notes/notes', 'acme/todo/todo']);
    expect(started.at(-1)).toEqual(['acme/notes', 'acme/todo']);

    expect(await readPluginsAgain()).toBe(false);

    settings = { 'acme/notes': { enabled: false } };
    expect(await readPluginsAgain()).toBe(true);
    expect(registered.at(-1)).toEqual(['acme/todo/todo']);
    expect(started.at(-1)).toEqual(['acme/todo']);

    plugin('todo', 'console.log("changed")');
    expect(await readPluginsAgain()).toBe(true);
    expect(started.at(-1)).toEqual(['acme/todo']);
    expect(started).toHaveLength(3);
  });

  it('leaves out a name the settings give that no plugin has, to switch it off or give it options, and nothing for a name a plugin has', async () => {
    plugin('todo');
    await startPluginsInForce({ settings: () => Promise.resolve({ 'claude-ui/artifact': { enabled: false }, 'acme/todo': { enabled: false }, 'acme/trackr': { options: { days: 7 } } }), register: () => undefined });
    expect(pluginsLeftOutNow()).toEqual([
      { name: 'acme/trackr', why: 'plugins in settings.json names it, and no plugin has that name' },
      { name: 'claude-ui/artifact', why: 'plugins in settings.json names it, and no plugin has that name' },
    ]);
  });

  it('keeps each plugin left out with why, says it once in the log, and tells again when only why changed', async () => {
    plugin('todo');
    const manifest = path.join(pluginsDir, 'acme', 'broken', 'plugin.json');
    mkdirSync(path.dirname(manifest), { recursive: true });
    writeFileSync(manifest, '{ "format": 1,');
    logged.length = 0;
    await startPluginsInForce({ settings: () => Promise.resolve({}), register: () => undefined });
    expect(pluginsLeftOutNow().map((left) => left.name)).toEqual(['acme/broken']);
    expect(pluginsLeftOutNow()[0].why).toMatch(/^plugins\/acme\/broken\/plugin\.json does not parse: /);
    expect(await readPluginsAgain()).toBe(false);
    expect(logged.filter((line) => line.startsWith('warn plugin acme/broken is not working: '))).toHaveLength(1);

    writeFileSync(manifest, '{ "format": 1 }');
    expect(await readPluginsAgain()).toBe(true);
    expect(pluginsLeftOutNow()[0].why).toContain('title is missing');
    rmSync(path.dirname(manifest), { recursive: true });
  });

  it('holds in force a plugin carrying only panels without registering a kind or starting a run for it, and names a plugin switched off', async () => {
    const board = path.join(pluginsDir, 'acme', 'board');
    mkdirSync(board, { recursive: true });
    writeFileSync(path.join(board, 'plugin.json'), JSON.stringify({ format: 1, version: '1.0.0', title: 'board', panels: ['.'] }));
    plugin('todo');
    const registered: string[][] = [];
    await startPluginsInForce({ settings: () => Promise.resolve({ 'acme/todo': { enabled: false } }), register: (kinds) => void registered.push(kinds.map((kind) => kind.id)) });
    expect(pluginsInForceNow().map((each) => each.name)).toContain('acme/board');
    expect(started.at(-1)).not.toContain('acme/board');
    expect(registered.at(-1)?.filter((kind) => kind.startsWith('acme/board/'))).toEqual([]);
    expect(pluginsSwitchedOffNow()).toEqual(['acme/todo']);
    rmSync(board, { recursive: true });
  });

  it('does not list a plugin switched off, whatever else would keep it out', async () => {
    const manifest = path.join(pluginsDir, 'acme', 'off', 'plugin.json');
    mkdirSync(path.dirname(manifest), { recursive: true });
    writeFileSync(manifest, '{ "format": 1,');
    await startPluginsInForce({ settings: () => Promise.resolve({ 'acme/off': { enabled: false } }), register: () => undefined });
    expect(pluginsLeftOutNow().map((left) => left.name)).not.toContain('acme/off');
    rmSync(path.dirname(manifest), { recursive: true });
  });

  it('hands each plugin the options the settings give it as text, leaving out and logging one with a mistake on its own, and runs it again when they change', async () => {
    plugin('todo', '', [
      { name: 'ask', kind: 'on-off', default: true },
      { name: 'days', kind: 'number' },
    ]);
    logged.length = 0;
    let settings: PluginChanges = { 'acme/todo': { options: { ask: false, days: 'seven' } } };
    await startPluginsInForce({ settings: () => Promise.resolve(settings), register: () => undefined });
    expect(handed.at(-1)?.['acme/todo']).toEqual({ ask: 'false' });
    expect(logged.filter((line) => line.includes('options'))).toEqual(['warn plugin plugins.acme/todo.options in settings.json: days is not a number.']);

    const runs = started.length;
    const before = revisions.at(-1)?.['acme/todo'];
    settings = { 'acme/todo': { options: { ask: false, days: 7, colour: 'red' } } };
    expect(await readPluginsAgain()).toBe(true);
    expect(started).toHaveLength(runs + 1);
    expect(handed.at(-1)?.['acme/todo']).toEqual({ ask: 'false', days: '7' });
    // A new revision hands a plugin that reads records every session again, as a changed script does.
    expect(revisions.at(-1)?.['acme/todo']).not.toBe(before);
    expect(logged.filter((line) => line.includes('options')).at(-1)).toBe('warn plugin plugins.acme/todo.options in settings.json: colour is not an option of the acme/todo plugin (it has: ask, days).');
  });
});

describe('what Settings is told of the plugins', () => {
  it('has each plugin once, in force, switched off or left out, and hears of a change to one that is not in force', async () => {
    plugin('on');
    plugin('off');
    plugin('broken');
    const broken = path.join(pluginsDir, 'acme', 'broken', 'plugin.json');
    writeFileSync(broken, '{');
    // A plugin's folder straight in plugins/, named so by the settings too.
    mkdirSync(path.join(pluginsDir, 'stray'), { recursive: true });
    writeFileSync(path.join(pluginsDir, 'stray', 'plugin.json'), '{}');
    const settings: PluginChanges = { 'plugins/stray/': { enabled: false }, 'acme/off': { enabled: false }, 'acme/broken': { enabled: false }, 'acme/nobody': { enabled: false }, 'acme/emptied': {}, 'acme/idle': { enabled: true, options: {} } };
    await startPluginsInForce({ settings: () => Promise.resolve(settings), register: () => undefined });
    const told = pluginsForSettings();
    expect(told.inForce.find(({ name }) => name === 'acme/on')?.about).toEqual({ version: '1.0.0', description: null, author: null, adds: ['links to on'], requires: [] });
    const notInForce = Object.fromEntries(told.notInForce.map((each) => [each.name, each]));
    expect(notInForce['acme/off']).toEqual({ name: 'acme/off', title: 'off', about: { version: '1.0.0', description: null, author: null, adds: ['links to off'], requires: [] }, off: true, why: null });
    expect(notInForce['acme/broken']).toMatchObject({ title: 'acme/broken', about: null, off: true });
    expect(notInForce['acme/broken'].why).toContain('does not parse');
    // A name no plugin has is named under the list, and is no plugin to draw.
    expect(Object.keys(notInForce)).not.toContain('acme/nobody');
    expect(Object.keys(notInForce)).not.toContain('plugins/stray/');
    expect(told.leftOut.map(({ name }) => name)).toContain('acme/nobody');
    for (const name of ['acme/emptied', 'acme/idle']) expect(told.leftOut.map((one) => one.name)).not.toContain(name);

    expect(await readPluginsAgain()).toBe(false);
    plugin('broken');
    expect(await readPluginsAgain()).toBe(true);
    expect(pluginsForSettings().notInForce.find(({ name }) => name === 'acme/broken')?.why).toBeNull();
  });
});
