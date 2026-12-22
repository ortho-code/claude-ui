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

const { moveSetAsideData } = await import('../../../../src/main/plugins/set-aside-move');

useMetaDir();

const partsFile = (): string => path.join(metaDir(), 'plugin-sessions', 'claude-ui', 'set-aside.json');
const readParts = async (): Promise<unknown> => JSON.parse(await fs.readFile(partsFile(), 'utf8'));

describe('the sessions meta.json held as set aside, moved into the set-aside plugin', () => {
  it('are copied once, each with its day and its moment, holding back what came before that moment, and stay in meta.json as they were', async () => {
    await writeMetaFile({ version: 3, setAside: { s1: { due: 900, at: 5 }, s2: { due: null, at: 6 } } });
    await moveSetAsideData();
    expect(await readParts()).toEqual({ version: 1, sessions: { s1: { due: 900, at: 5, holds: 5 }, s2: { due: null, at: 6, holds: 6 } } });
    const meta = await readMetaFile();
    expect(meta.setAside).toEqual({ s1: { due: 900, at: 5 }, s2: { due: null, at: 6 } });
    expect(meta.moved).toContain('setAside');
  });

  it('take a tab an older file lists as paused as set aside whenever', async () => {
    await writeMetaFile({ version: 3, openSessions: ['s1'], pausedSessions: ['s1'] });
    await moveSetAsideData();
    expect(await readParts()).toEqual({ version: 1, sessions: { s1: { due: null, at: expect.any(Number), holds: expect.any(Number) } } });
  });

  it('leave parts the plugin has kept already as they are, and count as moved', async () => {
    await writeMetaFile({ version: 3, setAside: { s1: { due: null, at: 5 } } });
    await fs.mkdir(path.dirname(partsFile()), { recursive: true });
    await fs.writeFile(partsFile(), JSON.stringify({ version: 1, sessions: { s2: { due: 7, at: 1, holds: true } } }));
    await moveSetAsideData();
    expect(await readParts()).toEqual({ version: 1, sessions: { s2: { due: 7, at: 1, holds: true } } });
    expect((await readMetaFile()).moved).toContain('setAside');
  });

  it('write no file where meta.json holds none, and count as moved', async () => {
    await writeMetaFile({ version: 3 });
    await moveSetAsideData();
    expect(existsSync(partsFile())).toBe(false);
    expect((await readMetaFile()).moved).toContain('setAside');
  });

  it('are not copied again once moved', async () => {
    await writeMetaFile({ version: 3, setAside: { s1: { due: null, at: 5 } }, moved: ['setAside'] });
    await moveSetAsideData();
    expect(existsSync(partsFile())).toBe(false);
  });
});
