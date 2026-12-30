import { describe, it, expect, vi, beforeEach, afterEach, afterAll } from 'vitest';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import * as path from 'node:path';

// The app's data folder, a throwaway one made before any module reads it, and every line logged.
const { base, logged } = await vi.hoisted(async () => {
  const { mkdtempSync, realpathSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  // A run reports its folder with links resolved, and macOS reaches its temp folder through one.
  return { base: realpathSync(mkdtempSync(join(tmpdir(), 'claude-ui-plugins-'))), logged: [] as string[] };
});

vi.mock('electron', () => ({ app: { getPath: () => base, setPath: () => undefined } }));
vi.mock('../../../../src/main/logs/log', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/main/logs/log')>()),
  log: (level: string, area: string, message: string) => logged.push(`${level} ${area} ${message}`),
}));

import type { LoadedPlugin, RunnablePlugin } from '../../../../src/main/plugins/runs';
import type { HandedRecord } from '@ortho-code/claude-ui-plugin-kit';
import type { PluginLinks } from '../../../../src/shared/plugins/stored-link';
import { kindManifest, pluginReport } from '../../../plugins';

type Runs = typeof import('../../../../src/main/plugins/runs');
type Listing = Map<string, Record<string, HandedRecord[]>>;

/** A fresh copy of the runs for each test, since which listing came last is the module's own. */
let runs: Runs;
beforeEach(async () => {
  vi.resetModules();
  runs = await import('../../../../src/main/plugins/runs');
  logged.length = 0;
});
afterEach(() => runs.startPlugins([]));
afterAll(() => rmSync(base, { recursive: true, force: true }));

/** The plugins' kind, by its full name. */
const PAGE = 'acme/pages/page';
const KIND = kindManifest(PAGE, { icon: 'file', menu: 'Pages' });

/** A plugin whose `links.mjs` is `script`, reading records where `records` is set. */
function plugin(name: string, script: string, records = false): RunnablePlugin {
  const dir = path.join(base, 'sources', name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'links.mjs'), script);
  return { name, dir, revision: 'r1', unread: null, added: [], needsYou: [], views: { files: [], unread: [] }, options: {}, manifest: { name, version: '1.0.0', title: name, description: null, author: null, requires: [], recommends: [], needsYou: [], panels: [], views: [], links: { kinds: [KIND], adds: [], records: records ? [{ tool: 'Artifact', results: true }] : [], run: 'links.mjs', interval: null, focus: null }, options: [], window: null, opens: null, main: null, tokens: {}, sessionFields: [], sorts: [], marks: [], holds: null, groupings: [], nestings: [] } };
}

const linksFile = (name: string): string => path.join(base, 'plugin-links', `${name}.json`);
const stored = (name: string): { sessions: Record<string, unknown[]>; delivered: Record<string, string> } => JSON.parse(readFileSync(linksFile(name), 'utf8')) as never;
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 300));

/** A script that copies what it was handed into its data folder, run by run, then prints one link for each session handed it, or for `s1` when handed none. */
const ECHO = `
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const handed = JSON.parse(readFileSync(process.env.CLAUDE_UI_RECORDS, 'utf8'));
const data = process.env.CLAUDE_UI_PLUGIN_DATA;
writeFileSync(data + '/handed-' + readdirSync(data).length + '.json', JSON.stringify({ handed, cwd: process.cwd() }));
const ids = Object.keys(handed.sessions);
const sessions = Object.fromEntries((ids.length ? ids : ['s1']).map((id) => [id, [{ key: 'k-' + id, label: 'L', opens: { url: 'https://x/' + id } }]]));
console.log(JSON.stringify({ format: 1, sessions }));
`;

/** What each run of plugin `name` was handed so far, in order. */
const handed = (name: string): { handed: { full: boolean; sessions: Record<string, HandedRecord[]> }; cwd: string }[] => {
  const data = path.join(base, 'plugin-data', name);
  if (!existsSync(data)) return [];
  return readdirSync(data)
    .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))
    .map((file) => JSON.parse(readFileSync(path.join(data, file), 'utf8')) as never);
};

const call = (id: string): HandedRecord => ({ kind: 'tool', tool: 'Artifact', id, at: '', input: {}, result: null });

/** A script that says it started, waits until a `go` file is in its data folder, then prints a link and says it is done. */
const HELD = `
import { existsSync, writeFileSync } from 'node:fs';
const data = process.env.CLAUDE_UI_PLUGIN_DATA;
writeFileSync(data + '/started', '');
while (!existsSync(data + '/go')) await new Promise((resolve) => setTimeout(resolve, 20));
console.log(JSON.stringify({ format: 1, sessions: { s1: [{ key: 'k', label: 'L', opens: { url: 'https://x/k' } }] } }));
writeFileSync(data + '/done', '');
`;

describe('a plugin’s runs', () => {
  it('keeps nothing a run prints once its plugin is no longer in force, as when it was switched off while the run went on', async () => {
    const data = path.join(base, 'plugin-data', 'held');
    runs.startPlugins([plugin('held', HELD)]);
    runs.pluginsListed(new Map([['s1', {}]]));
    await vi.waitFor(() => expect(existsSync(path.join(data, 'started'))).toBe(true), { timeout: 2_000 });
    runs.startPlugins([]);
    writeFileSync(path.join(data, 'go'), '');
    await vi.waitFor(() => expect(existsSync(path.join(data, 'done'))).toBe(true), { timeout: 2_000 });
    await settle();
    expect(existsSync(linksFile('held'))).toBe(false);
  });

  it('runs a plugin that reads no records once the first listing is in, handed every session, on Node, in its data folder, and keeps what it printed', async () => {
    runs.startPlugins([plugin('todo', ECHO)]);
    await settle();
    expect(handed('todo')).toEqual([]);
    runs.pluginsListed(new Map([['s1', {}], ['s2', {}]]));
    await vi.waitFor(() => expect(existsSync(linksFile('todo'))).toBe(true), { timeout: 2_000 });
    expect(handed('todo')).toEqual([{ handed: { format: 1, full: true, sessions: { s1: [], s2: [] }, held: {} }, cwd: path.join(base, 'plugin-data', 'todo') }]);
    expect(stored('todo').sessions.s1).toEqual([{ kind: PAGE, key: 'k-s1', label: 'L', details: [], muted: false, opens: { url: 'https://x/s1' }, role: null, settled: null }]);
  });

  it('runs a plugin that reads no records only once for a listing, not again on the next', async () => {
    runs.startPlugins([plugin('once', ECHO)]);
    runs.pluginsListed(new Map([['s1', {}]]));
    await vi.waitFor(() => expect(handed('once')).toHaveLength(1), { timeout: 2_000 });
    runs.pluginsListed(new Map([['s1', {}]]));
    await settle();
    expect(handed('once')).toHaveLength(1);
  });

  it('runs a plugin with a focus again when a window gains focus once that long has passed since its last good run, and not before', async () => {
    const focused = { ...plugin('focused', ECHO), manifest: { ...plugin('focused', ECHO).manifest, links: { ...plugin('focused', ECHO).manifest.links, focus: 60_000 } } };
    runs.startPlugins([focused, plugin('unfocused', ECHO)]);
    runs.pluginsListed(new Map([['s1', {}]]));
    await vi.waitFor(() => expect(handed('focused')).toHaveLength(1), { timeout: 2_000 });
    await vi.waitFor(() => expect(handed('unfocused')).toHaveLength(1), { timeout: 2_000 });
    await settle();

    runs.windowFocused(Date.now() + 30_000);
    await settle();
    expect(handed('focused')).toHaveLength(1);

    runs.windowFocused(Date.now() + 60_000);
    await vi.waitFor(() => expect(handed('focused')).toHaveLength(2), { timeout: 2_000 });
    expect(handed('unfocused')).toHaveLength(1);
  });

  it('runs a plugin again when a session is held to a link of its kind, handed that session with the link, and not when one of another kind is', async () => {
    runs.startPlugins([plugin('pages-held', ECHO, true)]);
    runs.pluginsListed(new Map([['s1', {}], ['s2', {}]]));
    await vi.waitFor(() => expect(handed('pages-held')).toHaveLength(1), { timeout: 2_000 });
    runs.pluginsHeld({ s1: [{ kind: 'other', url: 'https://x/1' }] });
    await settle();
    expect(handed('pages-held')).toHaveLength(1);
    runs.pluginsHeld({ s1: [{ kind: 'other', url: 'https://x/1' }], s2: [{ kind: PAGE, url: 'https://x/2' }] });
    await vi.waitFor(() => expect(handed('pages-held')).toHaveLength(2), { timeout: 2_000 });
    expect(handed('pages-held')[1].handed).toEqual({ format: 1, full: false, sessions: { s2: [] }, held: { s2: [{ kind: PAGE, url: 'https://x/2' }] } });
  });

  it('runs a plugin that reads records only once a listing is in, handed the sessions whose records changed', async () => {
    runs.startPlugins([plugin('pages', ECHO, true)]);
    await settle();
    expect(existsSync(linksFile('pages'))).toBe(false);
    runs.pluginsListed(new Map<string, Record<string, HandedRecord[]>>([['s1', { pages: [call('a')] }], ['s2', {}]]));
    await vi.waitFor(() => expect(handed('pages')).toHaveLength(1), { timeout: 2_000 });
    expect(handed('pages')[0].handed).toEqual({ format: 1, full: true, sessions: { s1: [call('a')], s2: [] }, held: {} });
    runs.pluginsListed(new Map([['s1', { pages: [call('a')] }], ['s2', { pages: [call('b')] }]]));
    await vi.waitFor(() => expect(handed('pages')).toHaveLength(2), { timeout: 2_000 });
    expect(handed('pages')[1].handed).toEqual({ format: 1, full: false, sessions: { s2: [call('b')] }, held: {} });
    await vi.waitFor(() => expect(Object.keys(stored('pages').sessions).sort()).toEqual(['s1', 's2']), { timeout: 2_000 });
  });

  it('still runs a plugin that reads records once as it starts, after the first listing, when nothing it reads changed since its last launch', async () => {
    const listing: Listing = new Map([['s1', { again: [call('a')] }]]);
    runs.startPlugins([plugin('again', ECHO, true)]);
    runs.pluginsListed(listing);
    await vi.waitFor(() => expect(existsSync(linksFile('again'))).toBe(true), { timeout: 2_000 });
    vi.resetModules();
    runs = await import('../../../../src/main/plugins/runs');
    runs.startPlugins([plugin('again', ECHO, true)]);
    runs.pluginsListed(listing);
    await vi.waitFor(() => expect(handed('again')).toHaveLength(2), { timeout: 2_000 });
    expect(handed('again')[1].handed).toEqual({ format: 1, full: false, sessions: {}, held: {} });
  });

  it('keeps a plugin’s last links when a run fails, and says so in the log', async () => {
    runs.startPlugins([plugin('flaky', ECHO)]);
    runs.pluginsListed(new Map());
    await vi.waitFor(() => expect(existsSync(linksFile('flaky'))).toBe(true), { timeout: 2_000 });
    const before = readFileSync(linksFile('flaky'), 'utf8');
    runs.startPlugins([{ ...plugin('flaky', 'process.exit(3);'), revision: 'r2' }]);
    await vi.waitFor(() => expect(logged.some((line) => line.startsWith('warn plugin flaky failed: code 3'))).toBe(true), { timeout: 2_000 });
    expect(readFileSync(linksFile('flaky'), 'utf8')).toBe(before);
  });

  it('keeps a plugin’s last links when it prints what this build cannot keep, naming why', async () => {
    runs.startPlugins([plugin('wrong', ECHO)]);
    runs.pluginsListed(new Map());
    await vi.waitFor(() => expect(existsSync(linksFile('wrong'))).toBe(true), { timeout: 2_000 });
    const before = readFileSync(linksFile('wrong'), 'utf8');
    runs.startPlugins([{ ...plugin('wrong', 'console.log(JSON.stringify({ format: 2, sessions: {} }));'), revision: 'r2' }]);
    await vi.waitFor(() => expect(logged).toContain('warn plugin wrong printed links this build cannot keep, so it keeps its last: format 2 is not one this build reads (it reads 1).'), { timeout: 2_000 });
    expect(readFileSync(linksFile('wrong'), 'utf8')).toBe(before);
  });

  it('keeps a plugin’s last links when what it printed was cut at the cap', async () => {
    runs.startPlugins([plugin('long', ECHO)]);
    runs.pluginsListed(new Map());
    await vi.waitFor(() => expect(existsSync(linksFile('long'))).toBe(true), { timeout: 2_000 });
    const before = readFileSync(linksFile('long'), 'utf8');
    // Valid links, then more blank space than the cap holds, which JSON would read past.
    runs.startPlugins([{ ...plugin('long', `process.stdout.write(JSON.stringify({ format: 1, sessions: {} }) + ' '.repeat(2 * 1024 * 1024));`), revision: 'r2' }]);
    await vi.waitFor(() => expect(logged.some((line) => line.startsWith('info plugin long printed more than the cap'))).toBe(true), { timeout: 4_000 });
    await settle();
    expect(readFileSync(linksFile('long'), 'utf8')).toBe(before);
  });

  it('logs what a run wrote on stderr, a line per line with the plugin, once the run ended', async () => {
    runs.startPlugins([plugin('talks', `console.error('looked for T-1\\n\\nfound none');${ECHO}`)]);
    runs.pluginsListed(new Map([['s1', {}]]));
    await vi.waitFor(() => expect(logged).toEqual(['info plugin talks: looked for T-1', 'info plugin talks: found none']), { timeout: 2_000 });
  });

  it('logs what a failed run wrote on stderr as warnings, its last 50 lines, saying how many came before them', async () => {
    runs.startPlugins([plugin('breaks', "console.error(Array.from({ length: 60 }, (_, at) => 'line ' + (at + 1)).join('\\n')); process.exitCode = 3;")]);
    runs.pluginsListed(new Map());
    await vi.waitFor(() => expect(logged).toContain('warn plugin breaks: line 60'), { timeout: 2_000 });
    const lines = logged.filter((line) => line.startsWith('warn plugin breaks: '));
    expect(lines.slice(0, 2)).toEqual(['warn plugin breaks: 10 earlier lines on stderr left out', 'warn plugin breaks: line 11']);
    expect(lines).toHaveLength(51);
  });

  it('logs what a run wrote on stderr as warnings where the app refuses what it printed', async () => {
    runs.startPlugins([plugin('refused', "console.error('no tickets'); console.log('{}');")]);
    runs.pluginsListed(new Map());
    await vi.waitFor(() => expect(logged).toContain('warn plugin refused: no tickets'), { timeout: 2_000 });
  });

  it('does not run a plugin whose records file cannot be made, and says why', async () => {
    const tmp = process.env.TMPDIR;
    process.env.TMPDIR = path.join(base, 'no-such-folder');
    try {
      runs.startPlugins([plugin('nofile', ECHO)]);
      runs.pluginsListed(new Map());
      await vi.waitFor(() => expect(logged).toContain('warn plugin nofile not run: its records file could not be made'), { timeout: 2_000 });
    } finally {
      if (tmp === undefined) delete process.env.TMPDIR;
      else process.env.TMPDIR = tmp;
    }
    expect(handed('nofile')).toEqual([]);
    expect(existsSync(linksFile('nofile'))).toBe(false);
  });

  const gated = (name: string, gate: string, started: string): string => `
import { existsSync, writeFileSync } from 'node:fs';
writeFileSync(${JSON.stringify(started)} + '/${name}-' + process.pid, '');
while (!existsSync(${JSON.stringify(gate)})) await new Promise((resolve) => setTimeout(resolve, 20));
console.log(JSON.stringify({ format: 1, sessions: {} }));
`;

  it('runs at most two plugins at once', async () => {
    const gate = path.join(base, 'gate-cap');
    const started = path.join(base, 'started-cap');
    mkdirSync(started, { recursive: true });
    runs.startPlugins(['w1', 'w2', 'w3'].map((name) => plugin(name, gated(name, gate, started))));
    runs.pluginsListed(new Map());
    await vi.waitFor(() => expect(readdirSync(started)).toHaveLength(2), { timeout: 2_000 });
    await settle();
    expect(readdirSync(started)).toHaveLength(2);
    writeFileSync(gate, '');
    await vi.waitFor(() => expect(readdirSync(started)).toHaveLength(3), { timeout: 2_000 });
  });

  it('runs a plugin started again while its last run goes on only once that run has ended', async () => {
    const gate = path.join(base, 'gate-again');
    const started = path.join(base, 'started-again');
    mkdirSync(started, { recursive: true });
    runs.startPlugins([plugin('slow', gated('slow', gate, started))]);
    runs.pluginsListed(new Map());
    await vi.waitFor(() => expect(readdirSync(started)).toHaveLength(1), { timeout: 2_000 });
    runs.startPlugins([{ ...plugin('slow', gated('slow', gate, started)), revision: 'r2' }]);
    await settle();
    expect(readdirSync(started)).toHaveLength(1);
    writeFileSync(gate, '');
    await vi.waitFor(() => expect(readdirSync(started)).toHaveLength(2), { timeout: 2_000 });
  });
});

describe('telling of a plugin’s links', () => {
  const linkOf = (id: string) => ({ kind: PAGE, key: `k-${id}`, label: 'L', details: [], muted: false, opens: { url: `https://x/${id}` }, role: null, settled: null });

  it('tells its kinds and the links it kept at its last launch as it starts, before any run', async () => {
    runs.startPlugins([plugin('kept', ECHO)]);
    runs.pluginsListed(new Map([['s1', {}]]));
    await vi.waitFor(() => expect(existsSync(linksFile('kept'))).toBe(true), { timeout: 2_000 });
    vi.resetModules();
    runs = await import('../../../../src/main/plugins/runs');
    const told: unknown[] = [];
    runs.onPluginLinks((links) => told.push(links));
    runs.startPlugins([plugin('kept', ECHO)]);
    await vi.waitFor(() => expect(told).toHaveLength(1), { timeout: 2_000 });
    expect(told[0]).toEqual([pluginReport('kept', [KIND], { s1: [linkOf('s1')] })]);
    expect(handed('kept')).toHaveLength(1);
  });

  it('tells again after a run that changed its links, and not after one that printed the same', async () => {
    const told: unknown[] = [];
    runs.onPluginLinks((links) => told.push(links));
    runs.startPlugins([plugin('same', ECHO)]);
    runs.pluginsListed(new Map([['s1', {}]]));
    await vi.waitFor(() => expect(told).toHaveLength(2), { timeout: 2_000 });
    expect(told).toEqual([[pluginReport('same', [KIND], {})], [pluginReport('same', [KIND], { s1: [linkOf('s1')] })]]);
    runs.startPlugins([plugin('same', ECHO)]);
    await vi.waitFor(() => expect(handed('same')).toHaveLength(2), { timeout: 2_000 });
    await settle();
    expect(told).toHaveLength(2);
  });

  it('tells of a plugin that only declares kinds, in its place, with no links, and never runs it', async () => {
    const declares: LoadedPlugin = { ...plugin('declares', ECHO), manifest: { name: 'declares', version: '1.0.0', title: 'declares', description: null, author: null, requires: [], recommends: [], needsYou: [], panels: [], views: [], links: { kinds: [KIND], adds: [], records: [], run: null, interval: null, focus: null }, options: [], window: null, opens: null, main: null, tokens: {}, sessionFields: [], sorts: [], marks: [], holds: null, groupings: [], nestings: [] } };
    const told: unknown[] = [];
    runs.onPluginLinks((links) => told.push(links));
    runs.startPlugins([declares, plugin('after', ECHO)]);
    runs.pluginsListed(new Map([['s1', {}]]));
    await vi.waitFor(() => expect(handed('after')).toHaveLength(1), { timeout: 2_000 });
    await settle();
    expect(handed('declares')).toEqual([]);
    expect((told.at(-1) as PluginLinks[]).map((report) => [report.plugin, Object.keys(report.sessions)])).toEqual([
      ['declares', []],
      ['after', ['s1']],
    ]);
  });
});

describe('two plugins telling of one kind', () => {
  /** A script printing a link of the kind `PAGE` keyed `k` for `s1`, and that it knows it by `label`. */
  const knows = (label: string): string => `console.log(JSON.stringify({ format: 1, sessions: { s1: [{ kind: '${PAGE}', key: 'k', label: 'L', opens: { url: 'https://x/k' } }] }, known: { '${PAGE}': { k: { label: '${label}' } } } }));`;

  it('keeps what the first plugin to know a key says of it, and leaves out the second’s, saying so in the log', async () => {
    const first = plugin('first', knows('First'));
    runs.startPlugins([first]);
    runs.pluginsListed(new Map([['s1', {}]]));
    await vi.waitFor(() => expect(existsSync(linksFile('first'))).toBe(true), { timeout: 2_000 });
    const loaded = plugin('second', knows('Second'));
    const second: RunnablePlugin = { ...loaded, added: [KIND], manifest: { ...loaded.manifest, requires: ['first'], links: { ...loaded.manifest.links, kinds: [], adds: [PAGE] } } };
    runs.startPlugins([first, second]);
    runs.pluginsListed(new Map([['s1', {}]]));
    await vi.waitFor(() => expect(existsSync(linksFile('second'))).toBe(true), { timeout: 2_000 });
    expect((JSON.parse(readFileSync(linksFile('second'), 'utf8')) as { known: unknown }).known).toEqual({});
    expect(logged).toContain(`warn plugin second printed what is known of links another plugin tells of already, which is left out: ${PAGE} k`);
  });
});

describe('wentWell', () => {
  it('keeps what a run printed only where it exited by itself, cleanly, and nothing was cut', () => {
    expect(runs.wentWell({ kind: 'exit', code: 0, signal: null }, false)).toBe(true);
    expect(runs.wentWell({ kind: 'exit', code: 1, signal: null }, false)).toBe(false);
    expect(runs.wentWell({ kind: 'exit', code: null, signal: null, error: 'spawn failed' }, false)).toBe(false);
    expect(runs.wentWell({ kind: 'stopped', reason: 'timeout' }, false)).toBe(false);
  });

  it('keeps nothing a run printed past the cap, even where the process had exited cleanly by then', () => {
    expect(runs.wentWell({ kind: 'exit', code: 0, signal: null }, true)).toBe(false);
  });
});

describe('pluginSpec', () => {
  it('runs a JavaScript script on the app’s own Node, as Node', () => {
    const spec = runs.pluginSpec(plugin('node', ECHO), '{}');
    expect(spec.file).toBe(process.execPath);
    expect(spec.args).toEqual([path.join(base, 'sources', 'node', 'links.mjs')]);
    expect(spec.env.ELECTRON_RUN_AS_NODE).toBe('1');
    expect(spec.env).not.toHaveProperty('CLAUDE_UI');
  });

  it('hands the plugin its options as variables', () => {
    const spec = runs.pluginSpec({ ...plugin('node', ECHO), options: { ask: 'false' } }, '{}');
    expect(spec.env.CLAUDE_UI_OPTION_ASK).toBe('false');
  });
});
