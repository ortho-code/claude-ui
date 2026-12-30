import type { DiffQuestion, DiffSummary, DiffSummaryRead } from '@ortho-code/claude-ui-plugin-kit';
import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { handlers, git, kept } = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => unknown>(),
  /** What git says of the checkout, and how often each read was asked. */
  git: { files: ['a.ts'], fingerprint: 'a', summaries: 0, trees: 0 },
  kept: [] as string[],
}));

vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, fn: (...a: unknown[]) => unknown) => handlers.set(channel, fn),
    on: (channel: string, fn: (...a: unknown[]) => unknown) => handlers.set(channel, fn),
  },
}));
vi.mock('../../../../src/main/kit', () => ({
  tie: () => undefined,
  summaryRead: (dir: string): Promise<DiffSummaryRead> => {
    git.summaries++;
    return Promise.resolve({ kind: 'summary', summary: { root: dir, files: git.files.map((path) => ({ path })) } as unknown as DiffSummary });
  },
}));
vi.mock('../../../../src/main/panels/git-state', () => ({
  workingTree: () => {
    git.trees++;
    return Promise.resolve({ kind: 'tree', fingerprint: git.fingerprint });
  },
}));
vi.mock('../../../../src/main/sessions/diff-bases', () => ({
  keptBases: () => Promise.resolve({ project: null, branches: {} }),
  keepBase: (repoRoot: string) => {
    kept.push(repoRoot);
    return Promise.resolve();
  },
}));

const { registerCheckoutsIpc } = await import('../../../../src/main/checkouts/checkouts');
const { answerAsk } = await import('../../../../src/main/plugins/app-asks');
registerCheckoutsIpc();

const ROOT = '/repo';

/** A window as main sees it: what it was sent, and its own events, fired by hand. */
class FakeWindow extends EventEmitter {
  sent: { id: number; files: string[] }[] = [];
  destroyed = false;
  isDestroyed(): boolean {
    return this.destroyed;
  }
  send(_channel: string, id: number, read: DiffSummaryRead): void {
    this.sent.push({ id, files: read.kind === 'summary' ? read.summary.files.map((file) => file.path) : [] });
  }
  follow(id: number, question: DiffQuestion = 'since'): void {
    handlers.get('checkouts:follow')!({ sender: this }, id, ROOT, question);
  }
  unfollow(id: number): void {
    handlers.get('checkouts:unfollow')!({ sender: this }, id);
  }
  /** The window goes. */
  close(): void {
    this.destroyed = true;
    this.emit('destroyed');
  }
}

const read = (dir = ROOT, question: unknown = 'since'): Promise<DiffSummaryRead> => handlers.get('checkouts:read')!({}, dir, question) as Promise<DiffSummaryRead>;

describe('a checkout’s changes, read in main for every window', () => {
  const windows: FakeWindow[] = [];
  const opened = (): FakeWindow => {
    const window = new FakeWindow();
    windows.push(window);
    return window;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    Object.assign(git, { files: ['a.ts'], fingerprint: 'a', summaries: 0, trees: 0 });
    kept.length = 0;
  });
  afterEach(() => {
    for (const window of windows.splice(0)) window.close();
    vi.useRealTimers();
  });

  it('tells a read one window asked to every window following the checkout, each under its own follower’s id, git read once', async () => {
    const main = opened();
    const own = opened();
    main.follow(1);
    own.follow(7);
    await read();
    expect(git.summaries).toBe(1);
    expect(main.sent).toEqual([{ id: 1, files: ['a.ts'] }]);
    expect(own.sent).toEqual([{ id: 7, files: ['a.ts'] }]);
  });

  it('tells a follower no longer followed nothing', async () => {
    const main = opened();
    main.follow(1);
    main.follow(2);
    main.unfollow(1);
    await read();
    expect(main.sent).toEqual([{ id: 2, files: ['a.ts'] }]);
  });

  it('stops watching the checkout once the last window following it goes', async () => {
    const main = opened();
    main.follow(1);
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(1);
    main.close();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('drops a window’s followers once it has loaded its page again, and not when a frame inside it loads one', async () => {
    const main = opened();
    main.follow(1);
    main.emit('did-frame-navigate');
    await read();
    expect(main.sent).toHaveLength(1);
    main.emit('did-navigate');
    git.files = ['a.ts', 'b.ts'];
    await read();
    expect(main.sent).toHaveLength(1);
  });

  it('reads every followed checkout again once a plugin keeps a base, whose followers hear it with no change to the tree', async () => {
    const main = opened();
    main.follow(1);
    await read();
    git.files = ['a.ts', 'b.ts'];
    await answerAsk('acme/explorer', { method: 'bases.keep', args: [ROOT, null, 'origin/main'] });
    await vi.advanceTimersByTimeAsync(0);
    expect(kept).toEqual([ROOT]);
    expect(main.sent).toEqual([
      { id: 1, files: ['a.ts'] },
      { id: 1, files: ['a.ts', 'b.ts'] },
    ]);
  });

  it('refuses a read for a question there is not', async () => {
    expect(() => read(ROOT, 'everything')).toThrow("everything is not a question of a checkout's changes");
  });
});
