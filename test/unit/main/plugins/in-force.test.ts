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
import { readPluginsAgain, startPluginsInForce } from '../../../../src/main/plugins/in-force';
import type { KindManifest } from '../../../../src/shared/plugins/contract';
import type { PluginChanges } from '../../../../src/shared/plugins/settings';

afterAll(() => rmSync(base, { recursive: true, force: true }));

/** A plugin of yours of the vendor acme named `name`, adding a kind of the same id, its script holding `script`, declaring `options`. */
function plugin(name: string, script = '', options: object[] = []): void {
  const dir = path.join(pluginsDir, 'acme', name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'plugin.json'), JSON.stringify({ version: 1, title: name, options, links: { kinds: [{ id: name, icon: 'list', one: name, many: name, how: 'here', menu: name }], run: 'links.mjs' } }));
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
    expect(await startPluginsInForce({ taken: new Set(['pr']), settings: () => Promise.resolve(settings), register })).toBe(true);
    expect(registered.at(-1)).toEqual(['notes', 'todo']);
    expect(started.at(-1)).toEqual(['acme/notes', 'acme/todo']);

    expect(await readPluginsAgain()).toBe(false);

    settings = { 'acme/notes': { enabled: false } };
    expect(await readPluginsAgain()).toBe(true);
    expect(registered.at(-1)).toEqual(['todo']);
    expect(started.at(-1)).toEqual(['acme/todo']);

    plugin('todo', 'console.log("changed")');
    expect(await readPluginsAgain()).toBe(true);
    expect(started.at(-1)).toEqual(['acme/todo']);
    expect(started).toHaveLength(3);
  });

  it('says once in the log when the settings name a plugin no plugin is, to switch it off or give it options, and nothing for a name a plugin has', async () => {
    plugin('todo');
    logged.length = 0;
    await startPluginsInForce({ taken: new Set(), settings: () => Promise.resolve({ 'claude-ui/artifact': { enabled: false }, 'acme/todo': { enabled: false }, 'acme/trackr': { options: { days: 7 } } }), register: () => undefined });
    await readPluginsAgain();
    expect(logged.filter((line) => line.includes('settings.json'))).toEqual(['warn plugin plugins in settings.json names acme/trackr, claude-ui/artifact, which no plugin is named']);
  });

  it('hands each plugin the options the settings give it as text, leaving out and logging one with a mistake on its own, and runs it again when they change', async () => {
    plugin('todo', '', [
      { name: 'ask', kind: 'on-off', default: true },
      { name: 'days', kind: 'number' },
    ]);
    logged.length = 0;
    let settings: PluginChanges = { 'acme/todo': { options: { ask: false, days: 'seven' } } };
    await startPluginsInForce({ taken: new Set(), settings: () => Promise.resolve(settings), register: () => undefined });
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
