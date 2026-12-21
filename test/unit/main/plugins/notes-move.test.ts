import { describe, expect, it, vi } from 'vitest';
import { existsSync, promises as fs } from 'node:fs';
import * as path from 'node:path';
import { metaDir, readMetaFile, useMetaDir, writeMetaFile } from '../sessions/meta-fixture';

vi.mock('electron', async () => ({ ...(await import('../sessions/meta-fixture')).electronStub, ipcMain: { handle: () => {}, on: () => {} } }));
// The plugins' parts beside meta.json, in the test's own folder.
vi.mock('../../../../src/main/paths', async () => {
  const { metaDir: dir } = await import('../sessions/meta-fixture');
  return {
    get pluginSessionsDir(): string {
      return path.join(dir(), 'plugin-sessions');
    },
    get cacheDir(): string {
      return path.join(dir(), 'cache');
    },
  };
});
vi.mock('../../../../src/main/logs/log', async (importOriginal) => ({ ...(await importOriginal<typeof import('../../../../src/main/logs/log')>()), log: () => {} }));

const { moveNotesData } = await import('../../../../src/main/plugins/notes-move');

useMetaDir();

const notesFile = (): string => path.join(metaDir(), 'plugin-sessions', 'claude-ui', 'notes.json');
const readNotes = async (): Promise<unknown> => JSON.parse(await fs.readFile(notesFile(), 'utf8'));

describe('the notes meta.json held, moved into the notes plugin', () => {
  it('are copied once, each as its text, and stay in meta.json as they were', async () => {
    await writeMetaFile({ version: 3, notes: { s1: 'waiting on review', s2: 'blocked' } });
    await moveNotesData();
    expect(await readNotes()).toEqual({ version: 1, sessions: { s1: { text: 'waiting on review' }, s2: { text: 'blocked' } } });
    const meta = await readMetaFile();
    expect(meta.notes).toEqual({ s1: 'waiting on review', s2: 'blocked' });
    expect(meta.moved).toContain('notes');
  });

  it('leave parts the plugin has kept already as they are, and count as moved', async () => {
    await writeMetaFile({ version: 3, notes: { s1: 'older' } });
    await fs.mkdir(path.dirname(notesFile()), { recursive: true });
    await fs.writeFile(notesFile(), JSON.stringify({ version: 1, sessions: { s2: { text: 'newer' } } }));
    await moveNotesData();
    expect(await readNotes()).toEqual({ version: 1, sessions: { s2: { text: 'newer' } } });
    expect((await readMetaFile()).moved).toContain('notes');
  });

  it('write no file where meta.json holds none, and count as moved', async () => {
    await writeMetaFile({ version: 3 });
    await moveNotesData();
    expect(existsSync(notesFile())).toBe(false);
    expect((await readMetaFile()).moved).toContain('notes');
  });

  it('are not copied again once moved', async () => {
    await writeMetaFile({ version: 3, notes: { s1: 'why' }, moved: ['notes'] });
    await moveNotesData();
    expect(existsSync(notesFile())).toBe(false);
  });
});
