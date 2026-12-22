import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import { promises as fs, rmSync } from 'node:fs';
import * as path from 'node:path';

// A real folder, so the atomic write and the keeping-aside are exercised on a real filesystem.
const { dataDir, logged, handlers } = vi.hoisted(() => {
  const { mkdtempSync } = require('node:fs') as typeof import('node:fs');
  const { tmpdir } = require('node:os') as typeof import('node:os');
  const { join } = require('node:path') as typeof import('node:path');
  return { dataDir: mkdtempSync(join(tmpdir(), 'claude-ui-plugin-sessions-')), logged: [] as string[], handlers: new Map<string, (...args: unknown[]) => unknown>() };
});

vi.mock('electron', () => ({
  app: { getPath: () => dataDir, setPath: () => {} },
  ipcMain: { handle: (channel: string, handler: (...args: unknown[]) => unknown) => handlers.set(channel, handler), on: () => {} },
}));
vi.mock('../../../../src/main/logs/log', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/main/logs/log')>()),
  log: (level: string, area: string, message: string) => logged.push(`${level} ${area} ${message}`),
}));

import { forgetPluginSessions, keepOwn, keepPart, readOwn, readParts, registerPluginSessionData } from '../../../../src/main/plugins/session-data';
import { pluginSessionsDir } from '../../../../src/main/paths';
import { knowWhichSessionsExist } from '../../../../src/main/sessions/gone';
import type { SessionField } from '../../../../src/shared/plugins/session-fields';

const file = (plugin: string): string => path.join(pluginSessionsDir, `${plugin}.json`);

/** The sessions that exist, as main would answer: by default every one asked about. */
let alive: ((ids: string[]) => Promise<Set<string>>) | null = null;
/** The plugins in force, as main says them. */
let inForce: string[] = [];
/** The one session field of the plugins in force here, `acme/notes`'s. */
const NOTE_FIELD: SessionField = { name: 'acme/notes/note', plugin: 'acme/notes', kind: 'has', words: 'a note', from: '/text', search: true, pill: null, icon: 'list' };

beforeEach(async () => {
  await fs.rm(pluginSessionsDir, { recursive: true, force: true });
  logged.length = 0;
  alive = null;
  inForce = ['acme/notes'];
  knowWhichSessionsExist((ids) => (alive ? alive(ids) : Promise.resolve(new Set(ids))));
  registerPluginSessionData(
    () => null,
    () => inForce.map((name) => ({ name, fields: name === 'acme/notes' ? [NOTE_FIELD] : [], holds: name === 'acme/notes' ? '/held' : null, sorts: [], groupings: [], nestings: [] })),
  );
});
afterAll(() => rmSync(dataDir, { recursive: true, force: true }));

describe("what the app keeps beside each session for a plugin", () => {
  it('is nothing for a plugin that has kept nothing', async () => {
    expect(await readParts('acme/notes')).toEqual({});
    expect(logged).toEqual([]);
  });

  it("keeps a part in the plugin's own file, by session, and null forgets it", async () => {
    await keepPart('acme/notes', 's1', { text: 'blocked on design' });
    await keepPart('acme/notes', 's2', { text: 'ship it' });
    expect(JSON.parse(await fs.readFile(file('acme/notes'), 'utf8'))).toEqual({ version: 1, sessions: { s1: { text: 'blocked on design' }, s2: { text: 'ship it' } } });
    await keepPart('acme/notes', 's1', null);
    expect(await readParts('acme/notes')).toEqual({ s2: { text: 'ship it' } });
  });

  it('forgets, at its next write, a session that no longer exists, and keeps the one being kept though it has no transcript or tab yet', async () => {
    await keepPart('acme/notes', 'gone', 1);
    alive = (ids) => Promise.resolve(new Set(ids.filter((id) => id === 'here')));
    await keepPart('acme/notes', 'new', 2);
    expect(await readParts('acme/notes')).toEqual({ new: 2 });
    expect(logged).toEqual([expect.stringMatching(/^info plugin .+acme\/notes\.json: forgot 1 session that no longer exists$/)]);
  });

  it("forgets a deleted session from every plugin's file, a plugin's not in force included, and leaves the files that do not hold it", async () => {
    await keepPart('acme/notes', 's1', 'a');
    await keepPart('acme/pins', 's1', true);
    await keepPart('acme/pins', 's2', true);
    await keepPart('acme/other', 's2', 'b');
    const before = await fs.stat(file('acme/other'));
    inForce = ['acme/notes'];
    expect(await forgetPluginSessions(['s1'])).toBe(true);
    expect([await readParts('acme/notes'), await readParts('acme/pins'), await readParts('acme/other')]).toEqual([{}, { s2: true }, { s2: 'b' }]);
    expect((await fs.stat(file('acme/other'))).mtimeMs).toBe(before.mtimeMs);
    expect(await forgetPluginSessions(['s9'])).toBe(false);
  });

  it('keeps a file that does not parse beside itself, and starts the plugin empty', async () => {
    await fs.mkdir(path.dirname(file('acme/notes')), { recursive: true });
    await fs.writeFile(file('acme/notes'), '{ not json');
    expect(await readParts('acme/notes')).toEqual({});
    expect(await fs.readdir(path.dirname(file('acme/notes')))).toEqual([expect.stringMatching(/^notes\.json\.corrupt-\d+\.json$/)]);
  });

  it('hands the window the parts of the plugins in force alone, with their session fields, and keeps what their code says, refusing a plugin not in force and a part JSON cannot write', async () => {
    await keepPart('acme/notes', 's1', 'a');
    await keepPart('acme/pins', 's1', true);
    expect(await handlers.get('pluginSessions:all')!()).toEqual({ parts: { 'acme/notes': { s1: 'a' } }, own: {}, fields: [NOTE_FIELD], holds: [{ plugin: 'acme/notes', from: '/held' }], sorts: [], groupings: [], nestings: [] });
    await handlers.get('pluginSessions:keep')!({}, 'acme/notes', 's2', 'b');
    expect(await readParts('acme/notes')).toEqual({ s1: 'a', s2: 'b' });
    await expect(handlers.get('pluginSessions:keep')!({}, 'acme/pins', 's2', true)).rejects.toThrow('acme/pins is not in force, so nothing is kept for it.');
    await expect(handlers.get('pluginSessions:keep')!({}, 'acme/notes', 's3', undefined)).rejects.toThrow("acme/notes's part for s3 is not kept: it is not a value JSON can write.");
    expect(await readParts('acme/pins')).toEqual({ s1: true });
  });

  it("keeps a plugin's own data beside its parts, which a session's part kept and a gone session forgotten leave as it is, and null forgets it", async () => {
    expect(await readOwn('acme/notes')).toBeUndefined();
    await keepOwn('acme/notes', { shelves: ['reviews'] });
    await keepPart('acme/notes', 'gone', 1);
    alive = (ids) => Promise.resolve(new Set(ids.filter((id) => id !== 'gone')));
    await keepPart('acme/notes', 's1', 'a');
    expect(JSON.parse(await fs.readFile(file('acme/notes'), 'utf8'))).toEqual({ version: 1, sessions: { s1: 'a' }, data: { shelves: ['reviews'] } });
    expect(await forgetPluginSessions(['s1'])).toBe(true);
    expect(await readOwn('acme/notes')).toEqual({ shelves: ['reviews'] });
    await keepOwn('acme/notes', null);
    expect(JSON.parse(await fs.readFile(file('acme/notes'), 'utf8'))).toEqual({ version: 1, sessions: {} });
  });

  it("hands the window the own data of the plugins in force alone, and keeps what their code says, refusing a plugin not in force and data JSON cannot write", async () => {
    await keepOwn('acme/notes', 'mine');
    await keepOwn('acme/pins', 'theirs');
    expect((await handlers.get('pluginSessions:all')!()) as { own: unknown }).toMatchObject({ own: { 'acme/notes': 'mine' } });
    await handlers.get('pluginSessions:keepOwn')!({}, 'acme/notes', ['changed']);
    expect(await readOwn('acme/notes')).toEqual(['changed']);
    await expect(handlers.get('pluginSessions:keepOwn')!({}, 'acme/pins', 'x')).rejects.toThrow('acme/pins is not in force, so nothing is kept for it.');
    await expect(handlers.get('pluginSessions:keepOwn')!({}, 'acme/notes', undefined)).rejects.toThrow("acme/notes's own data is not kept: it is not a value JSON can write.");
    expect(await readOwn('acme/pins')).toBe('theirs');
  });
});
