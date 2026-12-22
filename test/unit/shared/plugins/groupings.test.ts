import { describe, expect, it } from 'vitest';
import { checkGroupings, groupedBy, sessionGroupingOf } from '../../../../src/shared/plugins/groupings';
import type { Said } from '../../../../src/shared/plugins/manifest-fields';

const said = (): Said => ({ problems: [], notes: [] });
/** Window code loaded as the window starts, which a grouping needs. */
const START = { start: true };
const SHELF = sessionGroupingOf('acme/shelves', { id: 'shelf', words: 'a shelf', of: '/shelf', groups: '/shelves' });

describe('checkGroupings', () => {
  it('reads a grouping with its id, words and two pointers, named by its full name', () => {
    const told = said();
    expect(checkGroupings([{ id: 'shelf', words: 'a shelf', of: '/shelf', groups: '/shelves' }], START, told)).toEqual([{ id: 'shelf', words: 'a shelf', of: '/shelf', groups: '/shelves' }]);
    expect(told).toEqual({ problems: [], notes: [] });
    expect(SHELF.name).toBe('acme/shelves/shelf');
  });

  it('says a pointer that is not one, and leaves the grouping out', () => {
    const told = said();
    expect(checkGroupings([{ id: 'shelf', words: 'a shelf', of: 'shelf', groups: '/shelves' }], START, told)).toEqual([]);
    expect(told.problems).toEqual(['groupings[0].of "shelf" is not a JSON Pointer, such as "/group", or "" for the whole.']);
  });

  it('needs window code, since only window code keeps the data a grouping reads', () => {
    const told = said();
    checkGroupings([{ id: 'shelf', words: 'a shelf', of: '/shelf', groups: '/shelves' }], null, told);
    expect(told.problems).toEqual(['groupings needs window: only window code keeps the data a grouping reads.']);
  });

  it('needs that code loaded as the window starts, so it hears a session started on one of its groups', () => {
    const told = said();
    checkGroupings([{ id: 'shelf', words: 'a shelf', of: '/shelf', groups: '/shelves' }], { start: false }, told);
    expect(told.problems).toEqual(['groupings needs window to say "start": only code loaded as the window starts hears a session started on one of its groups, to file it there.']);
  });

  it('says two groupings of one id', () => {
    const told = said();
    const entry = { id: 'shelf', words: 'a shelf', of: '/shelf', groups: '/shelves' };
    expect(checkGroupings([entry, entry], START, told)).toHaveLength(1);
    expect(told.problems).toHaveLength(1);
    expect(told.problems[0]).toMatch(/shelf/);
  });
});

describe('groupedBy', () => {
  it("reads the groups in their order from the plugin's own data, and each session's group from its part", () => {
    const own = { shelves: [{ id: 'b', name: 'Bee', project: '/p' }, { id: 'a', name: 'Ay', project: '/p' }] };
    const parts = new Map<string, unknown>([['s1', { shelf: 'a' }], ['s2', { shelf: 'b' }]]);
    expect(groupedBy(SHELF, own, parts)).toEqual({ groups: [{ id: 'b', name: 'Bee', repoRoot: '/p' }, { id: 'a', name: 'Ay', repoRoot: '/p' }], groupOf: { s1: 'a', s2: 'b' } });
  });

  it('leaves out a group without a text id, name or project, the second of an id, and a session naming a group there is not', () => {
    const own = { shelves: [{ id: 'a', name: 'Ay', project: '/p' }, { id: 'a', name: 'Again', project: '/p' }, { id: '', name: 'Blank', project: '/p' }, { id: 'c', name: 'No project' }, 'not a group'] };
    const parts = new Map<string, unknown>([['s1', { shelf: 'a' }], ['s2', { shelf: 'c' }], ['s3', { shelf: 7 }]]);
    expect(groupedBy(SHELF, own, parts)).toEqual({ groups: [{ id: 'a', name: 'Ay', repoRoot: '/p' }], groupOf: { s1: 'a' } });
  });

  it('is no groups for a plugin with no data and no parts', () => {
    expect(groupedBy(SHELF, undefined, undefined)).toEqual({ groups: [], groupOf: {} });
  });
});
