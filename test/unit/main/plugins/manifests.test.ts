import { describe, expect, it, vi, afterAll, beforeEach } from 'vitest';
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import * as path from 'node:path';

// A throwaway folder for the plugin folders a test makes, and every line logged.
const { base, logged } = await vi.hoisted(async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  return { base: mkdtempSync(join(tmpdir(), 'claude-ui-manifests-')), logged: [] as string[] };
});

vi.mock('electron', () => ({ app: { getPath: () => base, setPath: () => undefined } }));
vi.mock('../../../../src/main/logs/log', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/main/logs/log')>()),
  log: (level: string, area: string, message: string) => logged.push(`${level} ${area} ${message}`),
}));

import { bundledPluginsDir, loadPlugins } from '../../../../src/main/plugins/manifests';

beforeEach(() => {
  logged.length = 0;
});
afterAll(() => rmSync(base, { recursive: true, force: true }));

const kindOf = (id: string) => ({ id, icon: 'list', one: id, many: `${id}s`, how: 'here', menu: id, has: null, pill: null, inTooltip: false, settles: null });

/** A plugin folder `name` in `root` adding the kinds `ids`, its script beside its manifest. */
function plugin(root: string, name: string, ids: string[]): string {
  const dir = path.join(root, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'plugin.json'), JSON.stringify({ version: 1, title: name, links: { kinds: ids.map(kindOf), run: 'links.mjs' } }));
  writeFileSync(path.join(dir, 'links.mjs'), '');
  return dir;
}

/** A folder of plugins, made afresh under `base`. */
function folder(name: string): string {
  const dir = path.join(base, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  return dir;
}

const names = async (dirs: string[], taken: string[] = []) => (await loadPlugins(dirs, new Set(taken))).map((loaded) => loaded.name);

describe('bundledPluginsDir', () => {
  it('is the folder the plugin build writes, beside main’s as the build lays out src/ in dist/', () => {
    const root = path.resolve(__dirname, '../../../..');
    const { scripts } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    const outdir = /--outdir=(\S+)/.exec(scripts['build:plugins'])?.[1];
    expect(outdir).toBeDefined();
    expect(path.relative(path.join(root, 'src'), bundledPluginsDir)).toBe(path.relative('dist', outdir!));
  });
});

describe('loadPlugins', () => {
  it('reads each folder in name order, the first folder before the second, following a linked folder and skipping a dot-folder', async () => {
    const app = folder('app-order');
    const yours = folder('yours-order');
    plugin(app, 'shipped', ['shipped']);
    plugin(yours, 'zeta', ['zeta']);
    plugin(yours, 'alpha', ['alpha']);
    symlinkSync(plugin(folder('elsewhere'), 'linked', ['linked']), path.join(yours, 'linked'));
    plugin(yours, '.hidden', ['hidden']);
    expect(await names([app, yours])).toEqual(['shipped', 'alpha', 'linked', 'zeta']);
  });

  it('leaves out whole a plugin of yours named as one the app ships, or naming a kind the app or a plugin before it has, and says why', async () => {
    const app = folder('app-clash');
    const yours = folder('yours-clash');
    plugin(app, 'artifacts', ['artifact']);
    plugin(yours, 'artifacts', ['mine']);
    plugin(yours, 'pages', ['artifact', 'page']);
    plugin(yours, 'prs', ['pr']);
    plugin(yours, 'todo', ['todo']);
    expect(await names([app, yours], ['pr'])).toEqual(['artifacts', 'todo']);
    expect(logged).toContain(`warn plugin ${path.join(yours, 'artifacts')} is not read: a plugin named artifacts is read already, and a plugin is switched and kept by its name`);
    expect(logged.some((line) => line.includes('plugins/pages/plugin.json') && line.includes('artifact is a kind of link there is already'))).toBe(true);
    expect(logged.some((line) => line.includes('plugins/prs/plugin.json') && line.includes('pr is a kind of link there is already'))).toBe(true);
  });

  it('reads a manifest with comments and trailing commas, as every file in the config folder may carry', async () => {
    const yours = folder('yours-jsonc');
    const dir = plugin(yours, 'notes', ['notes']);
    writeFileSync(path.join(dir, 'plugin.json'), `// What the notes plugin adds.\n{ "version": 1, "title": "notes", "links": { "kinds": [${JSON.stringify(kindOf('notes'))},], "run": "links.mjs", }, }\n`);
    expect(await names([yours])).toEqual(['notes']);
  });

  it('reads none from a folder that is not there', async () => {
    expect(await names([path.join(base, 'not-there')])).toEqual([]);
  });
});
