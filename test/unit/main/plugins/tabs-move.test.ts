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

const { moveTabsData } = await import('../../../../src/main/plugins/tabs-move');

useMetaDir();

const tabsFile = (): string => path.join(metaDir(), 'plugin-sessions', 'claude-ui', 'tabs.json');
const readTabs = async (): Promise<unknown> => JSON.parse(await fs.readFile(tabsFile(), 'utf8'));

describe('the tabs meta.json held, moved into the tabs plugin', () => {
  it('are copied once into its own data, the open tabs in their order, where each project returns to and the fold, and stay in meta.json as they were', async () => {
    await writeMetaFile({ version: 3, openSessions: ['s2', 's1'], activeSessionByProject: { '/repo': 's1' }, ui: { tabBarExpanded: false } });
    await moveTabsData();
    expect(await readTabs()).toEqual({ version: 1, sessions: {}, data: { open: ['s2', 's1'], returnTo: { '/repo': 's1' }, expanded: false } });
    const meta = await readMetaFile();
    expect(meta.openSessions).toEqual(['s2', 's1']);
    expect(meta.activeSessionByProject).toEqual({ '/repo': 's1' });
    expect(meta.moved).toContain('tabs');
  });

  it('leave data the plugin has kept already as it is, and count as moved', async () => {
    await writeMetaFile({ version: 3, openSessions: ['s1'] });
    await fs.mkdir(path.dirname(tabsFile()), { recursive: true });
    await fs.writeFile(tabsFile(), JSON.stringify({ version: 1, sessions: {}, data: { open: ['mine'], returnTo: {}, expanded: true } }));
    await moveTabsData();
    expect(await readTabs()).toEqual({ version: 1, sessions: {}, data: { open: ['mine'], returnTo: {}, expanded: true } });
    expect((await readMetaFile()).moved).toContain('tabs');
  });

  it('are not copied again once moved', async () => {
    await writeMetaFile({ version: 3, openSessions: ['s1'], moved: ['tabs'] });
    await moveTabsData();
    expect(existsSync(tabsFile())).toBe(false);
  });
});
