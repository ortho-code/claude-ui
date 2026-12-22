import { describe, expect, it } from 'vitest';
import { checkNestings, nestedBy, sessionNestingOf } from '../../../../src/shared/plugins/nestings';
import type { Said } from '../../../../src/shared/plugins/manifest-fields';

const said = (): Said => ({ problems: [], notes: [] });
const ENTRY = { id: 'thread', words: 'a thread', head: '/head', under: '/in', headName: 'Thread' };
const THREAD = sessionNestingOf('acme/threads', ENTRY);

describe('checkNestings', () => {
  it('reads a nesting with its id, words, two pointers and the word for a head, named by its full name', () => {
    const told = said();
    expect(checkNestings([ENTRY], true, told)).toEqual([ENTRY]);
    expect(told).toEqual({ problems: [], notes: [] });
    expect(THREAD.name).toBe('acme/threads/thread');
  });

  it('says a pointer that is not one, and leaves the nesting out', () => {
    const told = said();
    expect(checkNestings([{ ...ENTRY, under: 'in' }], true, told)).toEqual([]);
    expect(told.problems).toEqual(['nestings[0].under "in" is not a JSON Pointer, such as "/parent", or "" for the whole.']);
  });

  it('says a missing word for a head', () => {
    const told = said();
    expect(checkNestings([{ ...ENTRY, headName: undefined }], true, told)).toEqual([]);
    expect(told.problems).toEqual(['nestings[0].headName is missing.']);
  });

  it('needs window code, since only window code keeps the parts a nesting reads', () => {
    const told = said();
    checkNestings([ENTRY], false, told);
    expect(told.problems).toEqual(['nestings needs window: only window code keeps the parts a nesting reads.']);
  });

  it('says two nestings of one id', () => {
    const told = said();
    expect(checkNestings([ENTRY, ENTRY], true, told)).toHaveLength(1);
    expect(told.problems).toHaveLength(1);
  });
});

describe('nestedBy', () => {
  it('reads the heads and each session under one', () => {
    const parts = new Map<string, unknown>([
      ['h', { head: true }],
      ['a', { in: 'h' }],
    ]);
    expect(nestedBy(THREAD, parts)).toEqual({ parents: ['h'], parentOf: { a: 'h' } });
  });

  it('keeps only what holds together: a head named by its part, a session under a head, never a head under another', () => {
    const parts = new Map<string, unknown>([
      ['h', { head: true }],
      ['g', { head: true, in: 'h' }],
      ['a', { in: 'gone' }],
      ['b', { in: 'h' }],
      ['c', { head: 'yes', in: 'h' }],
    ]);
    expect(nestedBy(THREAD, parts)).toEqual({ parents: ['h', 'g'], parentOf: { b: 'h', c: 'h' } });
  });

  it('reads nothing from no parts', () => {
    expect(nestedBy(THREAD, undefined)).toEqual({ parents: [], parentOf: {} });
  });
});
