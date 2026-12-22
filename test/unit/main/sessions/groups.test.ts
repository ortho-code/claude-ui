import { describe, it, expect, vi } from 'vitest';
import { readMetaFile, useMetaDir, writeMetaFile } from './meta-fixture';

vi.mock('electron', async () => (await import('./meta-fixture')).electronStub);

import { getProjectNames, getProjectOrder, moveProject, seedProjectOrder, setProjectName } from '../../../../src/main/sessions/groups';
import { finish, unfinish } from '../../../../src/main/sessions/meta';

useMetaDir();

describe('project names', () => {
  it('sets a name in place of the folder name, and a blank one clears it', async () => {
    expect(await getProjectNames()).toEqual({});
    expect(await setProjectName('/p', 'Mine')).toEqual({ '/p': 'Mine' });
    expect(await getProjectNames()).toEqual({ '/p': 'Mine' });
    expect(await setProjectName('/p', '  ')).toEqual({});
    expect(await getProjectNames()).toEqual({});
  });
});

describe('pieces of work kept by a build from before parents were a plugin', () => {
  it('stay in meta.json untouched through a write, and a finish and an unfinish touch none of them', async () => {
    await writeMetaFile({ parents: ['p1'], parentOf: { c1: 'p1' }, finishedWith: { c1: 'p1' }, version: 3 });
    await finish(['p1']);
    await unfinish(['p1']);
    await setProjectName('/p', 'Mine');
    expect(await readMetaFile()).toMatchObject({ parents: ['p1'], parentOf: { c1: 'p1' }, finishedWith: { c1: 'p1' } });
  });
});

describe('projectOrder', () => {
  it('seeds from the order given, so the first run changes nothing on screen', async () => {
    expect(await getProjectOrder()).toEqual([]);
    expect(await seedProjectOrder(['/c', '/a', '/b'])).toEqual(['/c', '/a', '/b']);
    expect(await getProjectOrder()).toEqual(['/c', '/a', '/b']);
  });

  it('puts a project first seen later at the front, keeping the rest put', async () => {
    await seedProjectOrder(['/a', '/b']);
    expect(await seedProjectOrder(['/a', '/b', '/new'])).toEqual(['/new', '/a', '/b']);
  });

  it('keeps the slot of a project that is absent for a while', async () => {
    await seedProjectOrder(['/a', '/b', '/c']);
    // /b contributes no sessions this time (all deleted, say) and must not lose its place.
    expect(await seedProjectOrder(['/a', '/c'])).toEqual(['/a', '/b', '/c']);
    expect(await seedProjectOrder(['/a', '/b', '/c'])).toEqual(['/a', '/b', '/c']);
  });

  it('moves a project to either end and one step at a time', async () => {
    const all = ['/a', '/b', '/c'];
    await seedProjectOrder(all);
    expect(await moveProject('/c', 'top', all)).toEqual(['/c', '/a', '/b']);
    expect(await moveProject('/c', 'down', all)).toEqual(['/a', '/c', '/b']);
    expect(await moveProject('/c', 'up', all)).toEqual(['/c', '/a', '/b']);
    expect(await moveProject('/c', 'bottom', all)).toEqual(['/a', '/b', '/c']);
  });

  it('moves among the projects shown, stepping over the rest', async () => {
    await seedProjectOrder(['/a', '/gone', '/b']);
    expect(await moveProject('/a', 'down', ['/a', '/b'])).toEqual(['/gone', '/b', '/a']);
  });

  it('ignores a move off either end and an unseen project', async () => {
    const all = ['/a', '/b'];
    await seedProjectOrder(all);
    expect(await moveProject('/a', 'up', all)).toEqual(['/a', '/b']);
    expect(await moveProject('/b', 'down', all)).toEqual(['/a', '/b']);
    expect(await moveProject('/nope', 'top', all)).toEqual(['/a', '/b']);
  });

  it('survives a reload', async () => {
    await seedProjectOrder(['/a', '/b']);
    await moveProject('/b', 'top', ['/a', '/b']);
    expect(await getProjectOrder()).toEqual(['/b', '/a']);
  });
});
