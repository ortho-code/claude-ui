import { beforeEach, describe, expect, it, vi } from 'vitest';
import { store, type SessionRun } from '../../../../../../src/renderer/state/app';
import { session } from '../../../fixtures';

// The terminal's own modules draw into the page; here a build and a removal only change the runs held.
vi.mock('../../../../../../src/renderer/panels/types/claude/terminals', () => ({
  buildTab: (s: SessionRun['session'], scheduled: SessionRun['scheduledWhenStopped']) => {
    const token = `t-${s.id}`;
    store.set({ sessionRuns: [...store.get().sessionRuns, { token, session: s, terminalId: null, starting: false, stopping: false, scheduledWhenStopped: scheduled } as SessionRun] });
    return token;
  },
  removeTab: (token: string, settles = true) => {
    removed.push([token, settles]);
    store.set({ sessionRuns: store.get().sessionRuns.filter((run) => run.token !== token) });
  },
}));

vi.mock('../../../../../../src/renderer/window/quitting', () => ({ isQuitting: () => false }));

const { heldByPlugins, holdRunsFor, holdsFromLaunch, launchSettled, settleSoon } = await import('../../../../../../src/renderer/panels/types/claude/run-holds');

const removed: [string, boolean][] = [];
const [a, b, c] = [session({ id: 'a' }), session({ id: 'b' }), session({ id: 'c' })];
const ids = (): string[] => store.get().sessionRuns.map((run) => run.session.id);
const settled = (): Promise<void> => new Promise((resolve) => queueMicrotask(resolve));

beforeEach(() => {
  removed.length = 0;
  holdRunsFor('acme/one', []);
  holdRunsFor('acme/two', []);
  store.set({ sessions: [a, b, c], sessionRuns: [], onShow: null, finished: new Map() });
});

describe('the sessions plugins hold', () => {
  it('let nothing go before the launch has started what it starts', async () => {
    holdsFromLaunch({});
    store.set({ sessionRuns: [{ token: 't-a', session: a, terminalId: null, starting: false, stopping: false } as SessionRun] });
    holdRunsFor('acme/one', []);
    await settled();
    expect(ids()).toEqual(['a']);
  });

  it('are built cold at the launch in the order held, each once, with what it kept of its tasks, and nothing that is finished or not listed', () => {
    store.set({ finished: new Map([['c', 1]]) });
    holdRunsFor('acme/one', ['b', 'gone', 'a']);
    holdRunsFor('acme/two', ['a', 'c']);
    expect(heldByPlugins()).toEqual(['b', 'gone', 'a', 'c']);
    const task = { prompt: 'check', cron: '0 * * * *' } as unknown as NonNullable<SessionRun['scheduledWhenStopped']>[number];
    holdsFromLaunch({ a: [task] });
    expect(ids()).toEqual(['b', 'a']);
    expect(store.get().sessionRuns.find((run) => run.session.id === 'a')?.scheduledWhenStopped).toEqual([task]);
  });

  it('let a cold run nobody holds go once off show, without settling what it needed you for, and keep one held, on show, or running', async () => {
    holdsFromLaunch({});
    launchSettled();
    store.set({ sessionRuns: [a, b, c].map((s) => ({ token: `t-${s.id}`, session: s, terminalId: s.id === 'c' ? 7 : null, starting: false, stopping: false }) as SessionRun), onShow: 't-b' });
    holdRunsFor('acme/one', ['a']);
    await settled();
    expect(ids()).toEqual(['a', 'b', 'c']);
    store.set({ onShow: null });
    // Settled as the terminal area settles it on a change of the session on show.
    settleSoon();
    await settled();
    expect(ids()).toEqual(['a', 'c']);
    expect(removed).toEqual([['t-b', false]]);
  });

  it('let a plugin\'s sessions go when it holds none', async () => {
    holdsFromLaunch({});
    launchSettled();
    holdRunsFor('acme/one', ['a']);
    await settled();
    expect(ids()).toEqual(['a']);
    holdRunsFor('acme/one', []);
    await settled();
    expect(ids()).toEqual([]);
  });
});
