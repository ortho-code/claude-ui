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

import { addsLinks, bundledPluginsDir, loadPlugins } from '../../../../src/main/plugins/manifests';

beforeEach(() => {
  logged.length = 0;
});
afterAll(() => rmSync(base, { recursive: true, force: true }));

const kindOf = (id: string) => ({ id, icon: 'list', one: id, many: `${id}s`, how: 'here', menu: id, has: null, pill: null, inTooltip: false, settles: null });

/** A plugin folder `name`, `<vendor>/<name>`, in `root` adding the kinds `ids`, its script beside its manifest. */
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

const names = async (app: string, yours: string, taken: string[] = []) => (await loadPlugins(app, yours, new Set(taken))).loaded.map((loaded) => loaded.name);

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
  it('reads the app’s plugins before yours, each by vendor and then by name in name order, following a linked folder and skipping a dot-folder', async () => {
    const app = folder('app-order');
    const yours = folder('yours-order');
    plugin(app, 'claude-ui/shipped', ['shipped']);
    plugin(yours, 'zed/alpha', ['zalpha']);
    plugin(yours, 'acme/zeta', ['zeta']);
    plugin(yours, 'acme/alpha', ['alpha']);
    symlinkSync(plugin(folder('elsewhere'), 'linked', ['linked']), path.join(yours, 'acme', 'linked'));
    plugin(yours, 'acme/.hidden', ['hidden']);
    plugin(yours, '.hidden/tool', ['tool']);
    expect(await names(app, yours)).toEqual(['claude-ui/shipped', 'acme/alpha', 'acme/linked', 'acme/zeta', 'zed/alpha']);
  });

  it('leaves out whole a plugin naming a kind the app or a plugin before it has, and says why', async () => {
    const app = folder('app-clash');
    const yours = folder('yours-clash');
    plugin(app, 'claude-ui/shipped', ['shipped']);
    plugin(yours, 'acme/pages', ['shipped', 'page']);
    plugin(yours, 'acme/stories', ['story']);
    plugin(yours, 'acme/todo', ['todo']);
    const read = await loadPlugins(app, yours, new Set(['story']));
    expect(read.loaded.map((loaded) => loaded.name)).toEqual(['claude-ui/shipped', 'acme/todo']);
    expect(read.leftOut.map((left) => left.name)).toEqual(['acme/pages', 'acme/stories']);
    expect(read.leftOut[0].why).toContain('plugins/acme/pages/plugin.json: links.kinds[0].id shipped is a kind of link there is already');
    expect(read.leftOut[1].why).toContain('plugins/acme/stories/plugin.json: links.kinds[0].id story is a kind of link there is already');
  });

  it('leaves out a plugin whose manifest does not parse, or whose script is not there, and says why', async () => {
    const yours = folder('yours-broken');
    writeFileSync(path.join(plugin(yours, 'acme/broken', ['broken']), 'plugin.json'), '{ "version": 1,');
    rmSync(path.join(plugin(yours, 'acme/scriptless', ['scriptless']), 'links.mjs'));
    const read = await loadPlugins(folder('app-broken'), yours, new Set());
    expect(read.loaded).toEqual([]);
    expect(read.leftOut.map((left) => left.name)).toEqual(['acme/broken', 'acme/scriptless']);
    expect(read.leftOut[0].why).toMatch(/^plugins\/acme\/broken\/plugin\.json does not parse: /);
    expect(read.leftOut[1].why).toMatch(/^plugins\/acme\/scriptless\/plugin\.json: links\.run links\.mjs could not be read: /);
  });

  it('does not read a plugin of yours of the app’s vendor, and says why', async () => {
    const app = folder('app-vendor');
    const yours = folder('yours-vendor');
    plugin(app, 'claude-ui/shipped', ['shipped']);
    plugin(yours, 'claude-ui/notes', ['notes']);
    const read = await loadPlugins(app, yours, new Set());
    expect(read.loaded.map((loaded) => loaded.name)).toEqual(['claude-ui/shipped']);
    expect(read.leftOut).toEqual([{ name: 'plugins/claude-ui/', why: 'claude-ui is the vendor of the plugins the app ships; put yours in a folder of a vendor of your own, such as plugins/acme/' }]);
  });

  it('does not read a plugin straight in the folder, without its vendor’s folder, and says where it goes', async () => {
    const yours = folder('yours-flat');
    plugin(yours, 'todo', ['todo']);
    plugin(yours, 'acme/notes', ['notes']);
    const read = await loadPlugins(folder('app-flat'), yours, new Set());
    expect(read.loaded.map((loaded) => loaded.name)).toEqual(['acme/notes']);
    expect(read.leftOut).toEqual([{ name: 'plugins/todo/', why: 'a plugin sits in a folder of its vendor, plugins/<vendor>/<name>/; move it into one, such as plugins/acme/todo/' }]);
  });

  it('reads a manifest with comments and trailing commas, as every file in the config folder may carry', async () => {
    const yours = folder('yours-jsonc');
    const dir = plugin(yours, 'acme/notes', ['notes']);
    writeFileSync(path.join(dir, 'plugin.json'), `// What the notes plugin adds.\n{ "version": 1, "title": "notes", "links": { "kinds": [${JSON.stringify(kindOf('notes'))},], "run": "links.mjs", }, }\n`);
    expect(await names(folder('app-jsonc'), yours)).toEqual(['acme/notes']);
  });

  it('reads the needs-you type files the manifest lists, wherever in the folder, and no other, logging one listed that is not there', async () => {
    const yours = folder('yours-types');
    const dir = plugin(yours, 'acme/notes', ['notes']);
    const manifest = JSON.parse(readFileSync(path.join(dir, 'plugin.json'), 'utf8')) as Record<string, unknown>;
    writeFileSync(path.join(dir, 'plugin.json'), JSON.stringify({ ...manifest, needsYou: ['types/notes.stale.jsonc', 'types/notes.gone.jsonc'] }));
    mkdirSync(path.join(dir, 'types'), { recursive: true });
    mkdirSync(path.join(dir, 'needs-you'), { recursive: true });
    writeFileSync(path.join(dir, 'types', 'notes.stale.jsonc'), '{ "id": "notes.stale" }');
    writeFileSync(path.join(dir, 'needs-you', 'notes.unlisted.jsonc'), '{ "id": "notes.unlisted" }');
    const { loaded } = await loadPlugins(folder('app-types'), yours, new Set());
    expect(loaded.map((each) => each.needsYou)).toEqual([[{ name: 'types/notes.stale.jsonc', json: { id: 'notes.stale' } }]]);
    expect(logged).toEqual(['warn plugin plugins/acme/notes/types/notes.gone.jsonc: it is not there']);
  });

  it('reads the view files the manifest lists, wherever in the folder, each by its path in the config folder and with its id the plugin’s, logging one listed that is not there', async () => {
    const yours = folder('yours-views');
    const dir = plugin(yours, 'acme/notes', ['notes']);
    const manifest = JSON.parse(readFileSync(path.join(dir, 'plugin.json'), 'utf8')) as Record<string, unknown>;
    writeFileSync(path.join(dir, 'plugin.json'), JSON.stringify({ ...manifest, views: ['lists/pinned.jsonc', 'lists/gone.jsonc'] }));
    mkdirSync(path.join(dir, 'lists'), { recursive: true });
    writeFileSync(path.join(dir, 'lists', 'pinned.jsonc'), '{ "id": "pinned" }');
    writeFileSync(path.join(dir, 'lists', 'unlisted.jsonc'), '{ "id": "unlisted" }');
    const { loaded } = await loadPlugins(folder('app-views'), yours, new Set());
    expect(loaded.map((each) => each.views)).toEqual([
      { files: [{ name: 'plugins/acme/notes/lists/pinned.jsonc', json: { id: 'acme/notes/pinned' }, plugin: 'acme/notes' }], unread: ['plugins/acme/notes/lists/gone.jsonc: it is not there'] },
    ]);
    expect(logged).toEqual(['warn plugin plugins/acme/notes/lists/gone.jsonc: it is not there']);
  });

  it('reads a plugin that lists only panels as one with no kinds and no script', async () => {
    const yours = folder('yours-panels');
    mkdirSync(path.join(yours, 'acme/board'), { recursive: true });
    writeFileSync(path.join(yours, 'acme/board/plugin.json'), JSON.stringify({ version: 1, title: 'Board', panels: ['board'] }));
    const read = await loadPlugins(folder('app-panels'), yours, new Set());
    expect(read.loaded.map((loaded) => [loaded.name, addsLinks(loaded), loaded.manifest.links.run, loaded.manifest.panels])).toEqual([['acme/board', false, null, ['board']]]);
  });

  it('gives a plugin with window code a revision of its module and stylesheets, which a change to either changes, and one with none none', async () => {
    const yours = folder('yours-window');
    const dir = path.join(yours, 'acme/notepad');
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, 'plugin.json'), JSON.stringify({ version: 1, title: 'Notepad', window: { entry: 'window.js', styles: ['window.css'], api: 1 } }));
    writeFileSync(path.join(dir, 'window.js'), 'export function activate() {}');
    writeFileSync(path.join(dir, 'window.css'), '.notes {}');
    plugin(yours, 'acme/plain', ['plain']);
    const revisions = async (): Promise<(string | null)[]> => (await loadPlugins(folder('app-window'), yours, new Set())).loaded.map((loaded) => loaded.windowRevision);
    const [first, none] = await revisions();
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(none).toBeNull();
    writeFileSync(path.join(dir, 'window.css'), '.notes { color: red }');
    expect((await revisions())[0]).not.toBe(first);
  });

  it('leaves out a plugin whose window code cannot be read, saying which file', async () => {
    const yours = folder('yours-window-gone');
    mkdirSync(path.join(yours, 'acme/notepad'), { recursive: true });
    writeFileSync(path.join(yours, 'acme/notepad/plugin.json'), JSON.stringify({ version: 1, title: 'Notepad', window: { entry: 'window.js', api: 1 } }));
    const read = await loadPlugins(folder('app-window-gone'), yours, new Set());
    expect(read.loaded).toEqual([]);
    expect(read.leftOut).toEqual([{ name: 'acme/notepad', why: expect.stringMatching(/^plugins\/acme\/notepad\/plugin\.json: window names window\.js, which could not be read: ENOENT/) }]);
  });

  it('reads none from folders that are not there', async () => {
    expect(await names(path.join(base, 'not-there'), path.join(base, 'nor-there'))).toEqual([]);
  });
});
