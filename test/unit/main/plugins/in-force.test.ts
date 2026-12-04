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
vi.mock('../../../../src/main/plugins/runs', () => ({ startPlugins: (plugins: { name: string }[]) => started.push(plugins.map((plugin) => plugin.name)) }));

import { pluginsDir } from '../../../../src/main/paths';
import { readPluginsAgain, startPluginsInForce } from '../../../../src/main/plugins/in-force';
import type { KindManifest } from '../../../../src/shared/plugins/contract';

afterAll(() => rmSync(base, { recursive: true, force: true }));

/** A plugin of yours named `name`, adding a kind of the same id, its script holding `script`. */
function plugin(name: string, script = ''): void {
  const dir = path.join(pluginsDir, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'plugin.json'), JSON.stringify({ version: 1, title: name, links: { kinds: [{ id: name, icon: 'list', one: name, many: name, how: 'here', menu: name }], run: 'links.mjs' } }));
  writeFileSync(path.join(dir, 'links.mjs'), script);
}

describe('the plugins in force', () => {
  it('registers the kinds and starts the runs of the plugins not switched off, again only when that or a plugin changed', async () => {
    plugin('todo');
    plugin('notes');
    let off = new Set<string>();
    const registered: string[][] = [];
    const register = (kinds: readonly KindManifest[]): void => void registered.push(kinds.map((kind) => kind.id));
    // The app's own plugin is read from src/ here, where its script is not built, so it is left out and only yours are in force.
    expect(await startPluginsInForce({ taken: new Set(['pr']), switchedOff: () => Promise.resolve(off), register })).toBe(true);
    expect(registered.at(-1)).toEqual(['notes', 'todo']);
    expect(started.at(-1)).toEqual(['notes', 'todo']);

    expect(await readPluginsAgain()).toBe(false);

    off = new Set(['notes']);
    expect(await readPluginsAgain()).toBe(true);
    expect(registered.at(-1)).toEqual(['todo']);
    expect(started.at(-1)).toEqual(['todo']);

    plugin('todo', 'console.log("changed")');
    expect(await readPluginsAgain()).toBe(true);
    expect(started.at(-1)).toEqual(['todo']);
    expect(started).toHaveLength(3);
  });

  it('says once in the log when the settings switch off a name no plugin has, and nothing for a name a plugin has', async () => {
    plugin('todo');
    logged.length = 0;
    await startPluginsInForce({ taken: new Set(), switchedOff: () => Promise.resolve(new Set(['artifact', 'todo'])), register: () => undefined });
    await readPluginsAgain();
    expect(logged.filter((line) => line.includes('settings.json'))).toEqual(['warn plugin plugins in settings.json switches off artifact, which no plugin is named']);
  });
});
