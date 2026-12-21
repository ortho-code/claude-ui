import { describe, expect, it } from 'vitest';
import { store } from '../../../../src/renderer/state/app';
import { filterQuery, queryReads } from '../../../../src/renderer/state/filter-query';
import { ticketsNeedsYou } from '../../../tickets';
import type { ViewDef } from '../../../../src/shared/views/view';

const needsYouTypes = ticketsNeedsYou();
/** A view whose query reads none of the quiet slices, one whose query reads the tabs, and one whose sections read whether a claude runs and its status. */
const views: ViewDef[] = [
  { id: 'open', name: 'Open', query: '-is:finished', groupBy: 'project', sort: 'activity' },
  { id: 'idle', name: 'Idle', query: '-is:working -is:finished', groupBy: 'none', sort: 'activity' },
  { id: 'split', name: 'Split', query: '', sections: [{ id: 'running', name: 'Running', query: 'is:running -is:asking', sort: 'project', lines: 'state' }, { id: 'asking', name: 'Asking', query: 'is:asking', sort: 'strength', lines: 'state' }] },
];
const read = (query: string): ReturnType<typeof filterQuery> => filterQuery({ needsYouTypes, settings: null, filter: { ...store.get().filter, query } });

describe('filterQuery', () => {
  it('is no query for an empty field', () => {
    expect(read('  ')).toEqual({ inForce: null, problems: [], idle: [] });
  });

  it('keeps the last query that read in force while the field does not read, with why', () => {
    const pinned = read('is:worktree').inForce;
    const halfTyped = read('is:worktree is:runn');
    expect(halfTyped.inForce).toBe(pinned);
    expect(halfTyped.problems.map((problem) => problem.message)).toEqual(['runn is not a value of is:.']);
  });

  it('keeps no filter in force after an empty field, when the next text does not read', () => {
    read('');
    expect(read('is:').inForce).toBeNull();
  });
});

describe('queryReads', () => {
  const reads = (query: string, listView = 'open'): ReturnType<typeof queryReads> => queryReads({ needsYouTypes, settings: null, filter: { ...store.get().filter, query }, views, listView, listedViews: null });

  it('reads the view on show too, its sections included', () => {
    expect(reads('', 'open')).toEqual({ tabs: false, running: false, statuses: false });
    expect(reads('', 'idle')).toEqual({ tabs: true, running: false, statuses: false });
    expect(reads('', 'split')).toEqual({ tabs: false, running: true, statuses: true });
  });

  it("says which of the list's quiet slices a query reads", () => {
    expect(reads('fix is:worktree')).toEqual({ tabs: false, running: false, statuses: false });
    expect(reads('is:working')).toEqual({ tabs: true, running: false, statuses: false });
    expect(reads('-is:working OR is:running')).toEqual({ tabs: true, running: true, statuses: false });
    expect(reads('needs:any')).toEqual({ tabs: false, running: false, statuses: true });
    expect(reads('-status:busy')).toEqual({ tabs: false, running: false, statuses: true });
    expect(reads('is:asking')).toEqual({ tabs: false, running: false, statuses: true });
  });
});
