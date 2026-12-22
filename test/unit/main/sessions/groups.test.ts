import { describe, it, expect, vi } from 'vitest';
import { useMetaDir, writeMetaFile } from './meta-fixture';

vi.mock('electron', async () => (await import('./meta-fixture')).electronStub);

import { attachToParent, carryOver, detachFromParent, getGroupState, getProjectNames, getProjectOrder, makeParent, moveProject, removeAsParent, seedProjectOrder, setProjectName } from '../../../../src/main/sessions/groups';
import { finish, purgeSession, unfinish } from '../../../../src/main/sessions/meta';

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

describe('parents', () => {
  it('keeps a parent and its children across a reload, the groups\' places empty, since groups are a plugin\'s', async () => {
    await makeParent('p1');
    await attachToParent(['c1', 'c2'], 'p1');
    expect(await getGroupState()).toEqual({ groups: [], groupOf: {}, parents: ['p1'], parentOf: { c1: 'p1', c2: 'p1' } });
  });

  it('writes no group, even where meta.json still holds those of a build from before groups were a plugin', async () => {
    await writeMetaFile({ groups: [{ id: 'g1', name: 'One', repoRoot: '/repo' }], groupOf: { p1: 'g1' }, version: 3 });
    await makeParent('p1');
    await attachToParent(['c1'], 'p1');
    await carryOver('c1', 'n1');
    expect(await getGroupState()).toEqual({ groups: [], groupOf: {}, parents: ['p1'], parentOf: { c1: 'p1', n1: 'p1' } });
  });

  it('detaches, removes as parent, and carries a parent\'s work over to what goes on from it', async () => {
    await makeParent('p1');
    await attachToParent(['c1', 'c2'], 'p1');
    expect((await detachFromParent(['c1'])).parentOf).toEqual({ c2: 'p1' });
    expect((await carryOver('p1', 'n1')).parentOf).toEqual({ c2: 'p1', n1: 'p1' });
    expect(await removeAsParent('p1')).toMatchObject({ parents: [], parentOf: {} });
  });

  it('unfinishes a parent with the children finished with it, and leaves one finished on its own', async () => {
    await finish(['alone']);
    await finish(['p1', 'c1'], { c1: 'p1' });
    const finished = await unfinish(['p1']);
    expect(Object.keys(finished)).toEqual(['alone']);
    expect(Object.keys(await unfinish(['p1']))).toEqual(['alone']);
  });

  it('detaches a deleted parent\'s children', async () => {
    await makeParent('p1');
    await attachToParent(['c1'], 'p1');
    await purgeSession('p1');
    expect(await getGroupState()).toMatchObject({ parents: [], parentOf: {} });
  });

  it('drops on read what would break a piece of work: a parent named twice, a child that is a parent, one whose parent is none', async () => {
    await writeMetaFile({ parents: ['p1', 'p1', 'p2', 7], parentOf: { c1: 'p1', c2: 'nobody', c3: 'p1', p2: 'p1' }, version: 3 });
    expect(await getGroupState()).toMatchObject({ parents: ['p1', 'p2'], parentOf: { c1: 'p1', c3: 'p1' } });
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
