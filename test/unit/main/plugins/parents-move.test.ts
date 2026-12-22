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

const { moveParentsData } = await import('../../../../src/main/plugins/parents-move');

useMetaDir();

const parentsFile = (): string => path.join(metaDir(), 'plugin-sessions', 'claude-ui', 'parents.json');
const readParents = async (): Promise<unknown> => JSON.parse(await fs.readFile(parentsFile(), 'utf8'));

describe('the pieces of work meta.json held, moved into the parents plugin', () => {
  it('are copied once, each parent, child and child finished with its parent into its part, and stay in meta.json as they were', async () => {
    await writeMetaFile({ version: 3, parents: ['p1'], parentOf: { c1: 'p1', c2: 'p1' }, finishedWith: { c2: 'p1' } });
    await moveParentsData();
    expect(await readParents()).toEqual({ version: 1, sessions: { p1: { parent: true }, c1: { of: 'p1' }, c2: { of: 'p1', finishedWith: 'p1' } } });
    const meta = await readMetaFile();
    expect(meta.parents).toEqual(['p1']);
    expect(meta.parentOf).toEqual({ c1: 'p1', c2: 'p1' });
    expect(meta.finishedWith).toEqual({ c2: 'p1' });
    expect(meta.moved).toContain('parents');
  });

  it('leave out what would break a piece of work: a parent named twice, a child that is a parent, one whose parent is none', async () => {
    await writeMetaFile({ version: 3, parents: ['p1', 'p1', 'p2', 7], parentOf: { c1: 'p1', c2: 'nobody', p2: 'p1' } });
    await moveParentsData();
    expect(await readParents()).toEqual({ version: 1, sessions: { p1: { parent: true }, p2: { parent: true }, c1: { of: 'p1' } } });
  });

  it('leave parts the plugin has kept already as they are, and count as moved', async () => {
    await writeMetaFile({ version: 3, parents: ['p1'], parentOf: { c1: 'p1' } });
    await fs.mkdir(path.dirname(parentsFile()), { recursive: true });
    await fs.writeFile(parentsFile(), JSON.stringify({ version: 1, sessions: { mine: { parent: true } } }));
    await moveParentsData();
    expect(await readParents()).toEqual({ version: 1, sessions: { mine: { parent: true } } });
    expect((await readMetaFile()).moved).toContain('parents');
  });

  it('write no file where meta.json holds none, and count as moved', async () => {
    await writeMetaFile({ version: 3 });
    await moveParentsData();
    expect(existsSync(parentsFile())).toBe(false);
    expect((await readMetaFile()).moved).toContain('parents');
  });

  it('are not copied a second time', async () => {
    await writeMetaFile({ version: 3, parents: ['p1'], parentOf: {} });
    await moveParentsData();
    await fs.writeFile(parentsFile(), JSON.stringify({ version: 1, sessions: {} }));
    await moveParentsData();
    expect(await readParents()).toEqual({ version: 1, sessions: {} });
  });
});
