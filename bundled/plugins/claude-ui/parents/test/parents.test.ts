import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readPlugin } from '@ortho-code/claude-ui-plugin-kit/testing';
import { attached, carried, childrenOf, detached, finishedWithAfter, finishedWithAny, letGo, made, parentOf, removed, type Parts } from '../window/parents';

/** A parent `p` with children `a` and `b`, a session `x` in no piece of work, and a second parent `q` with child `c`. */
const given = (): Parts =>
  new Map<string, unknown>([
    ['p', { parent: true }],
    ['a', { of: 'p' }],
    ['b', { of: 'p' }],
    ['x', { note: 'not a part of ours' }],
    ['q', { parent: true }],
    ['c', { of: 'q' }],
  ]);

describe('the parents plugin', () => {
  it('reads as the app reads it, with nothing kept from being used and nothing noted', async () => {
    const plugin = await readPlugin(path.resolve(__dirname, '..'));
    expect(plugin.problems).toEqual([]);
    expect(plugin.notes).toEqual([]);
  });

  it('declares its nesting over its parts, and its two fields', async () => {
    const plugin = await readPlugin(path.resolve(__dirname, '..'));
    expect(plugin.manifest?.nestings).toEqual([{ id: 'work', words: 'pieces of work', head: '/parent', under: '/of', headName: 'Parent' }]);
    expect(plugin.manifest?.sessionFields.map((field) => field.id)).toEqual(['parent', 'child']);
  });
});

describe('parentOf', () => {
  it('names a child’s parent, but never a parent under another, a session naming no parent, or one naming itself', () => {
    const parts = new Map<string, unknown>([...given(), ['g', { parent: true, of: 'p' }], ['o', { of: 'gone' }], ['s', { of: 's' }]]);
    expect(parentOf(parts, 'a')).toBe('p');
    expect(parentOf(parts, 'g')).toBeUndefined();
    expect(parentOf(parts, 'o')).toBeUndefined();
    expect(parentOf(parts, 's')).toBeUndefined();
  });
});

describe('made', () => {
  it('makes a session a parent, and refuses a child or a parent', () => {
    expect(made(given(), 'x')).toEqual([['x', { parent: true }]]);
    expect(made(given(), 'a')).toEqual([]);
    expect(made(given(), 'p')).toEqual([]);
  });
});

describe('removed', () => {
  it('forgets the parent and lets each of its children go, the other piece of work untouched', () => {
    expect(removed(given(), 'p')).toEqual([
      ['p', null],
      ['a', null],
      ['b', null],
    ]);
    expect(removed(given(), 'x')).toEqual([]);
  });

  it('keeps what a child was finished with', () => {
    const parts = new Map<string, unknown>([...given(), ['a', { of: 'p', finishedWith: 'p' }]]);
    expect(removed(parts, 'p')).toContainEqual(['a', { finishedWith: 'p' }]);
  });
});

describe('attached and detached', () => {
  it('attaches sessions to a parent, leaving out a parent and the parent itself', () => {
    expect(attached(given(), ['x', 'q', 'p'], 'p')).toEqual([['x', { of: 'p' }]]);
    expect(attached(given(), ['x'], 'a')).toEqual([]);
  });

  it('detaches only a session under a parent', () => {
    expect(detached(given(), ['a', 'x'])).toEqual([['a', null]]);
  });
});

describe('carried', () => {
  it('files a session that goes on from a parent as its child, and from a child as its parent’s', () => {
    expect(carried(given(), 'p', 'n')).toEqual([['n', { of: 'p' }]]);
    expect(carried(given(), 'a', 'n')).toEqual([['n', { of: 'p' }]]);
  });

  it('files nothing from a session in no piece of work, and never moves a parent under another', () => {
    expect(carried(given(), 'x', 'n')).toEqual([]);
    expect(carried(given(), 'p', 'q')).toEqual([]);
  });
});

describe('letGo', () => {
  it('lets a deleted parent’s children go, each its own session again', () => {
    expect(letGo(given(), ['p'])).toEqual([
      ['a', null],
      ['b', null],
    ]);
  });
});

describe('finishing with a parent', () => {
  it('records a child as finished with its parent where the act took the parent, and forgets it where the child was finished alone', () => {
    expect(finishedWithAfter(given(), ['a'], ['p', 'a', 'b'])).toEqual([['a', { of: 'p', finishedWith: 'p' }]]);
    const parts = new Map<string, unknown>([...given(), ['a', { of: 'p', finishedWith: 'p' }]]);
    expect(finishedWithAfter(parts, ['a'], ['a'])).toEqual([['a', { of: 'p' }]]);
    expect(finishedWithAfter(given(), ['x'], ['x'])).toEqual([]);
  });

  it('brings back only what was finished with the parent unfinished', () => {
    const parts = new Map<string, unknown>([...given(), ['a', { of: 'p', finishedWith: 'p' }], ['c', { of: 'q', finishedWith: 'q' }]]);
    expect(finishedWithAny(parts, ['p'])).toEqual(['a']);
    expect(childrenOf(parts, 'p')).toEqual(['a', 'b']);
  });
});
