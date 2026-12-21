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

const { movePinsData } = await import('../../../../src/main/plugins/pins-move');

useMetaDir();

const pinsFile = (): string => path.join(metaDir(), 'plugin-sessions', 'claude-ui', 'pins.json');
const readPins = async (): Promise<unknown> => JSON.parse(await fs.readFile(pinsFile(), 'utf8'));

describe('the pins meta.json held, moved into the pins plugin', () => {
  it('are copied once, each as true, and stay in meta.json as they were', async () => {
    await writeMetaFile({ version: 3, pinned: ['s1', 's2'] });
    await movePinsData();
    expect(await readPins()).toEqual({ version: 1, sessions: { s1: true, s2: true } });
    const meta = await readMetaFile();
    expect(meta.pinned).toEqual(['s1', 's2']);
    expect(meta.moved).toContain('pins');
  });

  it('leave parts the plugin has kept already as they are, and count as moved', async () => {
    await writeMetaFile({ version: 3, pinned: ['s1'] });
    await fs.mkdir(path.dirname(pinsFile()), { recursive: true });
    await fs.writeFile(pinsFile(), JSON.stringify({ version: 1, sessions: { s2: true } }));
    await movePinsData();
    expect(await readPins()).toEqual({ version: 1, sessions: { s2: true } });
    expect((await readMetaFile()).moved).toContain('pins');
  });

  it('write no file where meta.json holds none, and count as moved', async () => {
    await writeMetaFile({ version: 3 });
    await movePinsData();
    expect(existsSync(pinsFile())).toBe(false);
    expect((await readMetaFile()).moved).toContain('pins');
  });

  it('are not copied again once moved', async () => {
    await writeMetaFile({ version: 3, pinned: ['s1'], moved: ['pins'] });
    await movePinsData();
    expect(existsSync(pinsFile())).toBe(false);
  });
});
