import { describe, expect, it } from 'vitest';
import { packed, unpacked } from '../../renderer/support/carried';

describe("what the window's checks carry between a plugin's window code and its main code", () => {
  it.each([
    ['a map and a set, inside each other and inside lists and objects', { totals: new Map([['rent', [new Set([1, 2])]]]) }],
    ['a map keyed by an object', new Map([[{ id: 1 }, 'one']])],
    ['what Playwright carries itself', [new Date(0), new Uint8Array([1, 2]), 5n, null, undefined, NaN, 'text']],
  ])('carries %s', (_what, value) => {
    expect(unpacked(packed(value))).toEqual(value);
  });

  it('hands Playwright no map and no set', () => {
    expect(JSON.stringify(packed({ seen: new Set(['a']), totals: new Map([['b', 2]]) }))).toBe('{"seen":{"__carriedSet":["a"]},"totals":{"__carriedMap":[["b",2]]}}');
  });

  it('carries an object that holds itself', () => {
    const loop: Record<string, unknown> = { name: 'loop' };
    loop.self = loop;
    const carried = unpacked(packed(loop)) as Record<string, unknown>;
    expect(carried.self).toBe(carried);
    expect(carried.name).toBe('loop');
  });

  it.each([
    ['a file', new Blob(['x']), 'Blob'],
    ['a buffer without a view', new ArrayBuffer(1), 'ArrayBuffer'],
  ])('refuses %s, which would arrive empty', (_what, value, name) => {
    expect(() => packed({ value })).toThrow(`do not carry [object ${name}]`);
  });
});
