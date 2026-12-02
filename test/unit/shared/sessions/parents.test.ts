import { describe, it, expect } from 'vitest';

import { attachedToParent, carriedOver, childrenOf, detachedFromParent, finishedWithAfter, madeParent, removedAsParent, unfinishing } from '../../../../src/shared/sessions/parents';
import type { GroupState } from '../../../../src/shared/types';

// p1 is a parent in group g1 with c1 as its child there; s1 is a session of its own in g2, and s2 one in no group.
const state = (): GroupState => ({
  groups: [
    { id: 'g1', name: 'One', repoRoot: '/a' },
    { id: 'g2', name: 'Two', repoRoot: '/a' },
  ],
  groupOf: { p1: 'g1', c1: 'g1', s1: 'g2' },
  parents: ['p1'],
  parentOf: { c1: 'p1' },
});

describe('childrenOf', () => {
  it('lists a parent\'s children and nobody else', () => {
    expect(childrenOf({ ...state(), parentOf: { c1: 'p1', c2: 'p1', c3: 'p9' } }, 'p1')).toEqual(['c1', 'c2']);
  });
});

describe('madeParent', () => {
  it('makes a session a parent', () => {
    const given = state();
    expect(madeParent(given, 's1').parents).toEqual(['p1', 's1']);
    expect(given).toEqual(state());
  });

  it('refuses a child, and a session that is a parent already', () => {
    const given = state();
    expect(madeParent(given, 'c1')).toBe(given);
    expect(madeParent(given, 'p1')).toBe(given);
  });
});

describe('removedAsParent', () => {
  it('detaches the children and leaves them in their group', () => {
    const next = removedAsParent(state(), 'p1');
    expect(next.parents).toEqual([]);
    expect(next.parentOf).toEqual({});
    expect(next.groupOf).toEqual(state().groupOf);
  });
});

describe('attachedToParent', () => {
  it('moves the session into the parent\'s group as its child', () => {
    const next = attachedToParent(state(), ['s1'], 'p1');
    expect(next.groupOf.s1).toBe('g1');
    expect(next.parentOf).toEqual({ c1: 'p1', s1: 'p1' });
  });

  it('takes a session out of its group when the parent is in none', () => {
    const loose: GroupState = { ...state(), groupOf: { s1: 'g2' } };
    const next = attachedToParent(loose, ['s1'], 'p1');
    expect(next.groupOf).toEqual({});
    expect(next.parentOf.s1).toBe('p1');
  });

  it('refuses a parent under a parent, the parent under itself, and a session that is no parent', () => {
    const given = { ...state(), parents: ['p1', 'p2'] };
    expect(attachedToParent(given, ['p2', 'p1'], 'p1').parentOf).toEqual({ c1: 'p1' });
    expect(attachedToParent(given, ['s1'], 's2')).toBe(given);
  });
});

describe('detachedFromParent', () => {
  it('detaches a child and leaves it in its group', () => {
    const next = detachedFromParent(state(), ['c1']);
    expect(next.parentOf).toEqual({});
    expect(next.groupOf.c1).toBe('g1');
  });
});

describe('carriedOver', () => {
  it('makes what goes on from a parent its child, in its group, the parent staying the parent', () => {
    const next = carriedOver(state(), 'p1', 'n1');
    expect(next.parents).toEqual(['p1']);
    expect(next.parentOf).toEqual({ c1: 'p1', n1: 'p1' });
    expect(next.groupOf.n1).toBe('g1');
  });

  it('makes what goes on from a child a child of the same parent, the child staying one', () => {
    expect(carriedOver(state(), 'c1', 'n1').parentOf).toEqual({ c1: 'p1', n1: 'p1' });
  });

  it('files what goes on from a session of its own in its group, with no parent', () => {
    const next = carriedOver(state(), 's1', 'n1');
    expect(next.groupOf.n1).toBe('g2');
    expect(next.parentOf).toEqual({ c1: 'p1' });
  });
});

describe('finishedWithAfter and unfinishing', () => {
  it('records what finished with its parent, and forgets one finished again on its own', () => {
    expect(finishedWithAfter({ old: 'p1' }, ['p1', 'c1', 'old'], { c1: 'p1' })).toEqual({ c1: 'p1' });
  });

  it('unfinishes a parent with what finished with it, and leaves a child finished on its own', () => {
    // c1 went with p1; a child of p1 finished alone has no entry, so it stays finished.
    const { ids, finishedWith } = unfinishing({ c1: 'p1', x: 'p9' }, ['p1']);
    expect(ids).toEqual(['p1', 'c1']);
    expect(finishedWith).toEqual({ x: 'p9' });
  });
});
