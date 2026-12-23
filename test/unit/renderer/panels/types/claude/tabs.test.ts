import { beforeEach, describe, expect, it } from 'vitest';
import { store, type SessionRun } from '../../../../../../src/renderer/state/app';
import { moveTab, placeTab, restoreTabs, returnToOf, tabIndex, tabsInOrder } from '../../../../../../src/renderer/panels/types/claude/tabs';
import { session } from '../../../fixtures';

const run = (id: string, repoRoot = '/work/acme'): SessionRun => ({ token: `t-${id}`, session: session({ id, repoRoot }) }) as SessionRun;
const [a, b, c, d] = [run('a'), run('b'), run('c'), run('d', '/work/other')];
const tokens = (runs: readonly SessionRun[]): string[] => runs.map((r) => r.token);
const held = (...runs: SessionRun[]): void => store.set({ sessionRuns: runs });

beforeEach(() => {
  restoreTabs([], {}, () => null);
  held();
});

describe('tabsInOrder', () => {
  it('draws runs not yet placed in the order they are held', () => {
    held(a, b, c);
    expect(tokens(tabsInOrder(store.get().sessionRuns))).toEqual(['t-a', 't-b', 't-c']);
  });

  it('draws placed runs in their place, a run held later after them, and leaves a run gone out', () => {
    held(a, b, c);
    placeTab(c.token, 0);
    held(a, b, c, d);
    expect(tokens(tabsInOrder(store.get().sessionRuns))).toEqual(['t-c', 't-a', 't-b', 't-d']);
    held(b, c, d);
    expect(tokens(tabsInOrder(store.get().sessionRuns))).toEqual(['t-c', 't-b', 't-d']);
    expect(tabIndex(b.token)).toBe(1);
  });
});

describe('moveTab', () => {
  it("moves a run among its own cluster's tabs and leaves another cluster's tab in its slot", () => {
    held(a, d, b, c);
    moveTab(c.token, 0, (r) => r.session.repoRoot);
    expect(tokens(tabsInOrder(store.get().sessionRuns))).toEqual(['t-c', 't-d', 't-a', 't-b']);
  });
});

describe('restoreTabs', () => {
  it('holds the open tabs in the order kept, without a session it could not hold, and keeps where each project returns to', () => {
    const byKey = new Map([a, b, c].map((r) => [r.session.id, r]));
    restoreTabs(['c', 'gone', 'a'], { '/work/acme': 'a' }, (key) => byKey.get(key)?.token ?? null);
    held(a, b, c);
    expect(tokens(tabsInOrder(store.get().sessionRuns))).toEqual(['t-c', 't-a', 't-b']);
    expect(returnToOf('/work/acme')).toBe('a');
    expect(returnToOf('/work/other')).toBeNull();
  });
});
