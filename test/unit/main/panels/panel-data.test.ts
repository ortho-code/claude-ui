import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import { promises as fs, rmSync } from 'node:fs';
import * as path from 'node:path';

// A real folder, so the atomic write and the keeping-aside are exercised on a real filesystem.
// The bridge's handlers are kept by channel, so a check can ask what the window would.
const { dataDir, logged, handlers } = vi.hoisted(() => {
  const { mkdtempSync } = require('node:fs') as typeof import('node:fs');
  const { tmpdir } = require('node:os') as typeof import('node:os');
  const { join } = require('node:path') as typeof import('node:path');
  return { dataDir: mkdtempSync(join(tmpdir(), 'claude-ui-paneldata-')), logged: [] as string[], handlers: new Map<string, (...args: unknown[]) => unknown>() };
});

vi.mock('electron', () => ({
  app: { getPath: () => dataDir, setPath: () => {} },
  ipcMain: { handle: (channel: string, handler: (...args: unknown[]) => unknown) => handlers.set(channel, handler), on: () => {} },
}));
vi.mock('../../../../src/main/logs/log', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/main/logs/log')>()),
  log: (level: string, area: string, message: string) => logged.push(`${level} ${area} ${message}`),
}));

import { forgetSessions, keepDiffPicks, keepShellFolders, keepShells, linkSession, readPanelData, registerPanelData } from '../../../../src/main/panels/panel-data';
import { panelDataDir } from '../../../../src/main/paths';
import type { PanelData, PanelShells } from '../../../../src/shared/panels';

const file = (entryId: string): string => path.join(panelDataDir, `${entryId}.json`);
const LINK = { key: 'org/repo#1', label: 'Fix the login redirect', href: 'https://github.com/org/repo/pull/1' };

/** The sessions that exist, as main would answer: by default every one asked about. */
let alive: ((ids: string[]) => Promise<Set<string>>) | null = null;

beforeEach(async () => {
  await fs.rm(panelDataDir, { recursive: true, force: true });
  logged.length = 0;
  alive = null;
  registerPanelData(
    () => null,
    (ids) => (alive ? alive(ids) : Promise.resolve(new Set(ids))),
  );
});
afterAll(() => rmSync(dataDir, { recursive: true, force: true }));

describe('a panel’s own data', () => {
  it('is empty for a panel that has nothing yet, and for a key that is not an entry’s id', async () => {
    expect(await readPanelData('reviews')).toEqual({ sessions: {}, lastGroup: {} });
    expect(await readPanelData('#0.2')).toEqual({ sessions: {}, lastGroup: {} });
    expect(logged).toEqual([]);
  });

  it('remembers a session started from a row, and the group it was filed in, in a file of the panel’s own', async () => {
    const data = await linkSession('reviews', 's1', LINK, { repoRoot: '/repo', groupId: 'g1' });
    expect(data.sessions.s1).toMatchObject(LINK);
    expect(Date.parse(data.sessions.s1.startedAt)).not.toBeNaN();
    expect(data.lastGroup).toEqual({ '/repo': 'g1' });
    const written = JSON.parse(await fs.readFile(file('reviews'), 'utf8'));
    expect(written.version).toBe(1);
    expect(await readPanelData('reviews')).toEqual(data);
    expect(await fs.readdir(panelDataDir)).toEqual(['reviews.json']);
  });

  it('keeps every link when several are written at once', async () => {
    await Promise.all(['s1', 's2', 's3'].map((id) => linkSession('reviews', id, LINK, { repoRoot: '/repo', groupId: null })));
    expect(Object.keys((await readPanelData('reviews')).sessions).sort()).toEqual(['s1', 's2', 's3']);
  });

  // The window is told of a write once it has landed, so an answer older than that write would put back what the window was just told had changed.
  it('answers the window’s read, asked while a write is under way, with what the write wrote', async () => {
    await linkSession('reviews', 's1', LINK, { repoRoot: '/repo', groupId: null });
    const writing = linkSession('reviews', 's2', LINK, { repoRoot: '/repo', groupId: null });
    const read = handlers.get('panelData:get')?.(null, 'reviews') as Promise<PanelData>;
    await writing;
    expect(Object.keys((await read).sessions).sort()).toEqual(['s1', 's2']);
  });

  it('writes nothing for a key that is not an entry’s id', async () => {
    await linkSession('@cli', 's1', LINK, { repoRoot: '/repo', groupId: null });
    await expect(fs.readdir(panelDataDir)).rejects.toThrow();
  });

  it('keeps a file it cannot read beside itself rather than overwriting it, and says so', async () => {
    await fs.mkdir(panelDataDir, { recursive: true });
    await fs.writeFile(file('reviews'), '{"version": 1, "sessions": {');
    expect(await readPanelData('reviews')).toEqual({ sessions: {}, lastGroup: {} });
    const names = await fs.readdir(panelDataDir);
    expect(names).toEqual([expect.stringMatching(/^reviews\.json\.corrupt-\d+\.json$/)]);
    expect(await fs.readFile(path.join(panelDataDir, names[0]), 'utf8')).toBe('{"version": 1, "sessions": {');
    expect(logged).toEqual([expect.stringMatching(/^warn panel-data .+reviews\.json does not parse, kept as reviews\.json\.corrupt-\d+\.json; starting it empty$/)]);
  });

  it('keeps a file of another version aside too, so a later build’s data is never overwritten', async () => {
    await fs.mkdir(panelDataDir, { recursive: true });
    await fs.writeFile(file('reviews'), '{"version": 2, "sessions": {}}');
    await readPanelData('reviews');
    expect(await fs.readdir(panelDataDir)).toEqual([expect.stringMatching(/^reviews\.json\.unread-\d+\.json$/)]);
  });

  it('drops an entry that is not sound, keeps the rest, and says how many it dropped', async () => {
    await fs.mkdir(panelDataDir, { recursive: true });
    const good = { ...LINK, startedAt: '2026-09-30T10:00:00.000Z' };
    await fs.writeFile(file('reviews'), JSON.stringify({ version: 1, sessions: { s1: good, s2: { key: 3 } }, lastGroup: { '/repo': 'g1', '/other': 7 } }));
    expect(await readPanelData('reviews')).toEqual({ sessions: { s1: good }, lastGroup: { '/repo': 'g1' } });
    expect(logged).toEqual([expect.stringMatching(/^warn panel-data .+reviews\.json: dropped 2 entries that were not sound$/)]);
  });

  it('forgets, at the next write, a session that no longer exists, and keeps the one being linked though it has no transcript or tab yet', async () => {
    await linkSession('reviews', 'gone', LINK, { repoRoot: '/repo', groupId: null });
    await linkSession('reviews', 'still-here', LINK, { repoRoot: '/repo', groupId: null });
    alive = (ids) => Promise.resolve(new Set(ids.filter((id) => id === 'still-here')));
    // Reading forgets nothing: only a write does.
    expect(Object.keys((await readPanelData('reviews')).sessions).sort()).toEqual(['gone', 'still-here']);
    const data = await linkSession('reviews', 'brand-new', LINK, { repoRoot: '/repo', groupId: null });
    expect(Object.keys(data.sessions).sort()).toEqual(['brand-new', 'still-here']);
    expect(logged).toEqual([expect.stringMatching(/^info panel-data .+reviews\.json: forgot 1 session that no longer exists$/)]);
  });

  it('forgets nothing when it cannot tell which sessions exist', async () => {
    await linkSession('reviews', 's1', LINK, { repoRoot: '/repo', groupId: null });
    alive = () => Promise.reject(new Error('meta unreadable'));
    const data = await linkSession('reviews', 's2', LINK, { repoRoot: '/repo', groupId: null });
    expect(Object.keys(data.sessions).sort()).toEqual(['s1', 's2']);
    expect(logged).toEqual([expect.stringMatching(/could not tell which sessions still exist \(meta unreadable\), so none were forgotten$/)]);
  });

  it('forgets a deleted session in every panel that names it, and leaves the others alone', async () => {
    await linkSession('reviews', 's1', LINK, { repoRoot: '/repo', groupId: null });
    await linkSession('reviews', 's2', LINK, { repoRoot: '/repo', groupId: null });
    await linkSession('ci', 's1', LINK, { repoRoot: '/repo', groupId: null });
    await linkSession('other', 's9', LINK, { repoRoot: '/repo', groupId: null });
    const before = await fs.stat(file('other'));
    await forgetSessions(['s1']);
    expect(Object.keys((await readPanelData('reviews')).sessions)).toEqual(['s2']);
    expect((await readPanelData('ci')).sessions).toEqual({});
    // Not rewritten: nothing in it changed.
    expect((await fs.stat(file('other'))).mtimeMs).toBe(before.mtimeMs);
  });
});

describe('an Explorer’s picks', () => {
  it('keeps the picks, as the window says them, and reads them back beside a link', async () => {
    await handlers.get('panelData:setDiffPicks')?.(null, 'changes', { question: 'unpushed' });
    await linkSession('changes', 's1', LINK, { repoRoot: '/repo', groupId: null });
    expect((await readPanelData('changes')).diff).toEqual({ question: 'unpushed' });
  });

  it('keeps only the question of picks that held more, as the panel kept them before the Editor drew diffs, and writes nothing when the question is not sound', async () => {
    await keepDiffPicks('partly', { question: 'unpushed', view: 'sideways', ignoreWs: true });
    expect((await readPanelData('partly')).diff).toEqual({ question: 'unpushed' });
    await keepDiffPicks('bad', { question: 'everything' });
    await expect(fs.access(file('bad'))).rejects.toThrow();
  });

  it('forgets the question of a checkout whose folder is gone, and keeps the others', async () => {
    const gone = path.join(panelDataDir, 'removed-worktree');
    await keepDiffPicks('roots', { question: 'since', roots: { [panelDataDir]: 'uncommitted', [gone]: 'unpushed' } });
    expect((await readPanelData('roots')).diff).toEqual({ question: 'since', roots: { [panelDataDir]: 'uncommitted' } });
  });

  it('keeps the scope and the hiding of files only read when it forgets a gone checkout’s question', async () => {
    const gone = path.join(panelDataDir, 'removed-worktree');
    await keepDiffPicks('scoped', { question: 'since', roots: { [gone]: 'unpushed' }, scope: 'session', readHidden: true });
    expect((await readPanelData('scoped')).diff).toEqual({ question: 'since', scope: 'session', readHidden: true });
  });

  it('forgets, at the next write, the look beside a session that no longer exists, and keeps the others', async () => {
    const looks = { gone: { question: 'uncommitted' }, here: { question: 'unpushed', folds: { changed: { '/r\n': true } } } };
    await keepDiffPicks('looks', { question: 'since', looks });
    expect((await readPanelData('looks')).diff?.looks).toEqual(looks);
    alive = (ids) => Promise.resolve(new Set(ids.filter((id) => id === 'here')));
    await keepDiffPicks('looks', { question: 'unpushed', looks });
    expect((await readPanelData('looks')).diff).toEqual({ question: 'unpushed', looks: { here: looks.here } });
    expect(logged).toEqual([expect.stringMatching(/^info panel-data .+looks\.json: forgot 1 session that no longer exists$/)]);
  });

  it('forgets a deleted session’s look at once, in a panel that holds no link to it', async () => {
    await keepDiffPicks('looks', { question: 'since', looks: { s1: { question: 'uncommitted' }, s2: { question: 'unpushed' } } });
    await forgetSessions(['s1']);
    expect((await readPanelData('looks')).diff).toEqual({ question: 'since', looks: { s2: { question: 'unpushed' } } });
  });

  it('drops picks in the file that are not sound, saying so', async () => {
    await fs.mkdir(panelDataDir, { recursive: true });
    await fs.writeFile(file('odd'), JSON.stringify({ version: 1, sessions: {}, lastGroup: {}, diff: { question: 'nope' } }));
    expect(await readPanelData('odd')).toEqual({ sessions: {}, lastGroup: {} });
    expect(logged).toEqual([expect.stringMatching(/^warn panel-data .+odd\.json: dropped 1 entry that was not sound$/)]);
  });
});

describe('a terminal panel’s shells', () => {
  const SHELLS: PanelShells = {
    list: [
      { id: 'a', name: 'demo', project: '/repo', folder: '/repo' },
      { id: 'b', name: 'api', project: '/repo', folder: '/repo/api' },
    ],
    shown: { '/repo': 'b', '': 'a' },
  };

  it('keeps them whole, as the window says them, and reads them back', async () => {
    await handlers.get('panelData:setShells')?.(null, 'shell', SHELLS);
    expect(await readPanelData('shell')).toEqual({ sessions: {}, lastGroup: {}, shells: SHELLS });
    await keepShells('shell', { list: [SHELLS.list[0]], shown: {} });
    expect((await readPanelData('shell')).shells).toEqual({ list: [SHELLS.list[0]], shown: {} });
  });

  it('keeps their tabs folded, and drops a fold that is not a yes or a no, saying so', async () => {
    await keepShells('folded', { ...SHELLS, folded: true });
    expect((await readPanelData('folded')).shells?.folded).toBe(true);
    await fs.mkdir(panelDataDir, { recursive: true });
    await fs.writeFile(file('folded'), JSON.stringify({ version: 1, sessions: {}, lastGroup: {}, shells: { ...SHELLS, folded: 'yes' } }));
    expect((await readPanelData('folded')).shells).toEqual(SHELLS);
    expect(logged).toEqual([expect.stringMatching(/^warn panel-data .+folded\.json: dropped 1 entry that was not sound$/)]);
  });

  it('keeps them beside a session a row links, and the link beside them', async () => {
    await keepShells('mixed', SHELLS);
    await linkSession('mixed', 's1', LINK, { repoRoot: '/repo', groupId: null });
    const data = await readPanelData('mixed');
    expect(data.shells).toEqual(SHELLS);
    expect(Object.keys(data.sessions)).toEqual(['s1']);
  });

  it('drops a shell that is not sound, and a tab on show that names none kept, and says how many', async () => {
    await fs.mkdir(panelDataDir, { recursive: true });
    const shells = { list: [SHELLS.list[0], { id: 'a', name: 'twice', project: null, folder: '/x' }, { id: 'c', name: 'no folder', project: null, folder: '' }, 'not a shell'], shown: { '/repo': 'a', '/other': 'gone' } };
    await fs.writeFile(file('shell'), JSON.stringify({ version: 1, sessions: {}, lastGroup: {}, shells }));
    expect((await readPanelData('shell')).shells).toEqual({ list: [SHELLS.list[0]], shown: { '/repo': 'a' } });
    expect(logged).toEqual([expect.stringMatching(/^warn panel-data .+shell\.json: dropped 4 entries that were not sound$/)]);
  });

  // What the quit finds is kept for the rest of the run, so each check names entries of its own.
  it('keeps where each shell was at the quit as where its next one starts, for the shells the file holds', async () => {
    await keepShells('quit', SHELLS);
    await keepShells('quit-other', { list: [{ id: 'z', name: 'z', project: null, folder: '/z' }], shown: {} });
    const before = await fs.stat(file('quit-other'));
    await keepShellFolders([
      { entryId: 'quit', shellId: 'b', folder: '/repo/api/src' },
      { entryId: 'quit', shellId: 'gone', folder: '/nowhere' },
      // Where it already was: nothing to write.
      { entryId: 'quit-other', shellId: 'z', folder: '/z' },
    ]);
    expect((await readPanelData('quit')).shells?.list).toEqual([SHELLS.list[0], { ...SHELLS.list[1], folder: '/repo/api/src' }]);
    expect((await fs.stat(file('quit-other'))).mtimeMs).toBe(before.mtimeMs);
  });

  // The window stops writing once it hears of the quit, but a write it sent just before can reach main after the quit began.
  it('keeps the quit’s folders over a write of the window’s that arrives after the quit began, and the rest of that write', async () => {
    await keepShells('late', SHELLS);
    await keepShellFolders([{ entryId: 'late', shellId: 'b', folder: '/repo/api/src' }]);
    await keepShells('late', { list: [SHELLS.list[0], { ...SHELLS.list[1], name: 'backend' }], shown: {} });
    expect((await readPanelData('late')).shells?.list).toEqual([SHELLS.list[0], { ...SHELLS.list[1], name: 'backend', folder: '/repo/api/src' }]);
  });
});
