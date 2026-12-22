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

const { moveGroupsData } = await import('../../../../src/main/plugins/groups-move');

useMetaDir();

const groupsFile = (): string => path.join(metaDir(), 'plugin-sessions', 'claude-ui', 'groups.json');
const readGroups = async (): Promise<unknown> => JSON.parse(await fs.readFile(groupsFile(), 'utf8'));
const ONE = { id: 'g1', name: 'Reviews', repoRoot: '/repo' };

describe('the groups meta.json held, moved into the groups plugin', () => {
  it('are copied once, the groups into its own data in their order and each membership into a part, the ids kept, and stay in meta.json as they were', async () => {
    await writeMetaFile({ version: 3, groups: [ONE, { id: 'g2', name: 'Later', repoRoot: '/repo' }], groupOf: { s1: 'g1', s2: 'g2' } });
    await moveGroupsData();
    expect(await readGroups()).toEqual({ version: 1, sessions: { s1: { group: 'g1' }, s2: { group: 'g2' } }, data: { groups: [{ id: 'g1', name: 'Reviews', project: '/repo' }, { id: 'g2', name: 'Later', project: '/repo' }] } });
    const meta = await readMetaFile();
    expect(meta.groups).toEqual([ONE, { id: 'g2', name: 'Later', repoRoot: '/repo' }]);
    expect(meta.groupOf).toEqual({ s1: 'g1', s2: 'g2' });
    expect(meta.moved).toContain('groups');
  });

  it('leave out a group that does not read as one or has no project, and a membership naming a group that is not there', async () => {
    await writeMetaFile({ version: 3, groups: [ONE, { id: 'g0', name: 'Nowhere', repoRoot: null }, { id: 7 }], groupOf: { s1: 'g1', s2: 'g0', s3: 'gone' } });
    await moveGroupsData();
    expect(await readGroups()).toEqual({ version: 1, sessions: { s1: { group: 'g1' } }, data: { groups: [{ id: 'g1', name: 'Reviews', project: '/repo' }] } });
  });

  it('leave data the plugin has kept already as it is, and count as moved', async () => {
    await writeMetaFile({ version: 3, groups: [ONE], groupOf: { s1: 'g1' } });
    await fs.mkdir(path.dirname(groupsFile()), { recursive: true });
    await fs.writeFile(groupsFile(), JSON.stringify({ version: 1, sessions: { s9: { group: 'mine' } }, data: { groups: [{ id: 'mine', name: 'Mine', project: '/repo' }] } }));
    await moveGroupsData();
    expect(await readGroups()).toEqual({ version: 1, sessions: { s9: { group: 'mine' } }, data: { groups: [{ id: 'mine', name: 'Mine', project: '/repo' }] } });
    expect((await readMetaFile()).moved).toContain('groups');
  });

  it('write no file where meta.json holds none, and count as moved', async () => {
    await writeMetaFile({ version: 3 });
    await moveGroupsData();
    expect(existsSync(groupsFile())).toBe(false);
    expect((await readMetaFile()).moved).toContain('groups');
  });

  it('are not copied again once moved', async () => {
    await writeMetaFile({ version: 3, groups: [ONE], groupOf: { s1: 'g1' }, moved: ['groups'] });
    await moveGroupsData();
    expect(existsSync(groupsFile())).toBe(false);
  });
});
