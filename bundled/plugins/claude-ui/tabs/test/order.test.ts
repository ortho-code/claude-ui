import { beforeEach, describe, expect, it } from 'vitest';
import { moveTab, placeFirst, placeTab, tabIndex, tabsInOrder } from '../window/order';

/** A session held, by its run and the project it is in. */
interface Held {
  run: string;
  root: string;
}

const held = (run: string, root = '/work/acme'): Held => ({ run, root });
const [a, b, c, d] = [held('a'), held('b'), held('c'), held('d', '/work/other')];
const runOf = (h: Held): string => h.run;
const inOrder = (...items: Held[]): string[] => tabsInOrder(items, runOf).map(runOf);

// No run placed but one named '', which no run is.
beforeEach(() => placeTab('', 0, []));

describe('tabsInOrder', () => {
  it('draws runs not yet placed in the order they are held', () => {
    expect(inOrder(a, b, c)).toEqual(['a', 'b', 'c']);
  });

  it('draws placed runs in their place, a run held later after them, and leaves a run gone out', () => {
    placeTab('c', 0, ['a', 'b', 'c']);
    expect(inOrder(a, b, c, d)).toEqual(['c', 'a', 'b', 'd']);
    expect(inOrder(b, c, d)).toEqual(['c', 'b', 'd']);
    expect(tabIndex('b', ['b', 'c', 'd'])).toBe(1);
  });
});

describe('moveTab', () => {
  it("moves a run among its own cluster's tabs and leaves another cluster's tab in its slot", () => {
    moveTab('c', 0, [a, d, b, c], runOf, (h) => h.root);
    expect(inOrder(a, d, b, c)).toEqual(['c', 'd', 'a', 'b']);
  });
});

describe('placeFirst', () => {
  it('puts the runs given first, in their order, and the others after them as they stood', () => {
    placeTab('d', 0, ['a', 'b', 'c', 'd']);
    placeFirst(['c', 'a']);
    expect(inOrder(a, b, c, d)).toEqual(['c', 'a', 'd', 'b']);
  });
});
