import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readPlugin } from '@ortho-code/claude-ui-plugin-kit/testing';
import { created, groupsIn, moved, movesOf, renamed, without, type Group } from '../window/groups';

/** Three of /a with one of /b between them, so a rule that leaked outside a group's own project would show in what it answers. */
const given = (): Group[] => [
  { id: 'a1', name: 'a1', project: '/a' },
  { id: 'a2', name: 'a2', project: '/a' },
  { id: 'b1', name: 'b1', project: '/b' },
  { id: 'a3', name: 'a3', project: '/a' },
];
const names = (groups: readonly Group[] | null): string[] | null => groups?.map((group) => group.name) ?? null;

describe('the groups plugin', () => {
  it('reads as the app reads it, with nothing kept from being used and nothing noted', async () => {
    const plugin = await readPlugin(path.resolve(__dirname, '..'));
    expect(plugin.problems).toEqual([]);
    expect(plugin.notes).toEqual([]);
  });

  it('loads as the window starts, as a grouping needs, and declares its grouping over its own data and its parts', async () => {
    const plugin = await readPlugin(path.resolve(__dirname, '..'));
    expect(plugin.manifest?.window).toMatchObject({ entry: 'window.js', start: true });
    expect(plugin.manifest?.groupings).toEqual([{ id: 'group', words: 'your own groups', of: '/group', groups: '/groups' }]);
  });
});

describe('groupsIn', () => {
  it('reads the groups kept, leaving out what does not read as one', () => {
    expect(groupsIn({ groups: [{ id: 'a1', name: 'One', project: '/a' }, { id: 'x', name: 'No project' }, 'nothing'] })).toEqual([{ id: 'a1', name: 'One', project: '/a' }]);
    expect(groupsIn(undefined)).toEqual([]);
  });
});

describe('created', () => {
  it('puts a new group at the top, named as typed but trimmed, and makes nothing for a blank name', () => {
    const groups = given();
    expect(created(groups, 'new', '  Fresh  ', '/a')?.[0]).toEqual({ id: 'new', name: 'Fresh', project: '/a' });
    expect(created(groups, 'new', '  ', '/a')).toBeNull();
    expect(groups).toEqual(given());
  });
});

describe('renamed', () => {
  it('renames a group, trimmed, and changes nothing for a blank name or a group there is not', () => {
    const groups = given();
    expect(renamed(groups, 'b1', ' Bee ')?.[2]).toEqual({ id: 'b1', name: 'Bee', project: '/b' });
    expect(renamed(groups, 'b1', ' ')).toBeNull();
    expect(renamed(groups, 'nope', 'Name')).toBeNull();
    expect(groups).toEqual(given());
  });
});

describe('without', () => {
  it("drops the group alone", () => {
    expect(names(without(given(), 'a1'))).toEqual(['a2', 'b1', 'a3']);
  });
});

describe('moved', () => {
  it("moves a group within its own project, another project's staying in the place it holds", () => {
    expect(names(moved(given(), 'a3', 'top'))).toEqual(['a3', 'a1', 'b1', 'a2']);
  });

  it("steps one place at a time among its own project's, over another project's", () => {
    expect(names(moved(given(), 'a2', 'down'))).toEqual(['a1', 'a3', 'b1', 'a2']);
    expect(names(moved(given(), 'a2', 'up'))).toEqual(['a2', 'a1', 'b1', 'a3']);
  });

  it("sends a group to the end of its own project, not of the list", () => {
    expect(names(moved(given(), 'a1', 'bottom'))).toEqual(['a2', 'a3', 'b1', 'a1']);
  });

  it('changes nothing for a move off either end, or of a group there is not', () => {
    expect(moved(given(), 'a1', 'up')).toBeNull();
    expect(moved(given(), 'a3', 'down')).toBeNull();
    expect(moved(given(), 'nope', 'top')).toBeNull();
  });
});

describe('movesOf', () => {
  it('offers only the moves that go somewhere: none for a lone group, no up for the first, no down for the last', () => {
    expect(movesOf(given(), 'a1')).toEqual(['down', 'bottom']);
    expect(movesOf(given(), 'a2')).toEqual(['top', 'up', 'down', 'bottom']);
    expect(movesOf(given(), 'a3')).toEqual(['top', 'up']);
    expect(movesOf(given(), 'b1')).toEqual([]);
  });
});
