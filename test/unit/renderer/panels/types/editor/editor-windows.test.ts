import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CheckoutFileRef } from '../../../../../../src/shared/editor/refs';
import type { EditorWindowOpen, EditorWindowSummary } from '../../../../../../src/shared/types';
import type { AppApi } from '../../../../../../src/renderer/panels/plugins/app-api';
import type { PluginWindowFrom, PluginWindowInfo } from '../../../../../../src/shared/plugins/windows';

type Module = typeof import('../../../../../../bundled/plugins/claude-ui/editor/window/editor-windows');

const ref = (path: string): CheckoutFileRef => ({
  kind: 'checkout',
  root: '/repo',
  file: { path, from: null, status: 'M', added: 1, deleted: 0, binary: false, generated: false },
  diff: { question: 'since', against: 'aaaaaaa' },
  files: [],
});
const PICKS = { view: 'fit', ignoreWs: false, changesOnly: false } as const;
const request = (path: string, into: EditorWindowOpen['into'] = 'new', keep = true): EditorWindowOpen => ({ file: { ref: ref(path), picks: PICKS, session: null, transcript: '' }, keep, spot: null, into });

/** The app's windows as the Editor's code in the main window sees them: what it opens, sends and raises, and what main tells it. */
function fakeApp() {
  let nextId = 10;
  const opened: { id: number; data: EditorWindowOpen }[] = [];
  const sent: { to: PluginWindowFrom; message: { kind: string; file?: { ref: CheckoutFileRef }; windows?: EditorWindowSummary[] } }[] = [];
  const raised: number[] = [];
  let list: PluginWindowInfo[] = [];
  let hear: (message: unknown, from: PluginWindowFrom) => void = () => undefined;
  let watcher: () => void = () => undefined;
  /** Opens answered later, by `answerOpens`, as main answers once the window is made. */
  const pending: (() => void)[] = [];
  const app = {
    windows: {
      self: 'main',
      open: ({ data }: { data: unknown }) =>
        new Promise<number>((resolve) => {
          const id = nextId++;
          opened.push({ id, data: data as EditorWindowOpen });
          pending.push(() => resolve(id));
        }),
      send: (to: PluginWindowFrom, message: unknown) => sent.push({ to, message: message as never }),
      raise: (id: number) => raised.push(id),
      on: (fn: typeof hear) => {
        hear = fn;
        return () => undefined;
      },
      watch: (fn: () => void) => {
        watcher = fn;
        return () => undefined;
      },
      list: () => list,
    },
  } as unknown as AppApi;
  return {
    app,
    opened,
    sent,
    raised,
    answerOpens: async () => {
      for (const resolve of pending.splice(0)) resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
    },
    /** Main lists `windows`, each focused when given. */
    listed: (windows: PluginWindowInfo[]) => {
      list = windows;
      watcher();
    },
    /** Window `from` tells the Editor here `message`. */
    tells: (from: number, message: unknown) => hear(message, from),
  };
}

let editorWindows: Module;
let fake: ReturnType<typeof fakeApp>;
let told: EditorWindowSummary[] = [];
let back: CheckoutFileRef[] = [];

/** A window made for `path`, its open answered. */
async function made(path: string): Promise<number> {
  const sending = editorWindows.toEditorWindow(request(path));
  await fake.answerOpens();
  await sending;
  return fake.opened.at(-1)!.id;
}

/** The paths of the files sent to window `id`. */
const sentTo = (id: number): string[] => fake.sent.filter(({ to, message }) => to === id && message.kind === 'open').map(({ message }) => message.file!.ref.file.path);

beforeEach(async () => {
  vi.resetModules();
  editorWindows = await import('../../../../../../bundled/plugins/claude-ui/editor/window/editor-windows');
  fake = fakeApp();
  told = [];
  back = [];
  editorWindows.startEditorWindows(fake.app, (windows) => (told = windows), (put) => back.push(put as CheckoutFileRef));
});

describe("the Editor's windows", () => {
  it('open a new window for a file none holds, with the file it shows, listed by that file', async () => {
    const id = await made('a.ts');
    expect(fake.opened.map(({ data }) => data.file.ref)).toEqual([ref('a.ts')]);
    expect(told).toEqual([{ id, name: 'a.ts', keys: [expect.any(String)] }]);
  });

  it('hold a file once: a file a window holds goes to it, whatever window the request names, and raises it', async () => {
    const id = await made('a.ts');
    await editorWindows.toEditorWindow(request('a.ts', 'new', false));
    expect(fake.opened).toHaveLength(1);
    expect(sentTo(id)).toEqual(['a.ts']);
    expect(fake.raised).toEqual([id]);
  });

  it('hold a file once also when it is sent twice before the first window is made', async () => {
    const first = editorWindows.toEditorWindow(request('a.ts'));
    const second = editorWindows.toEditorWindow(request('a.ts'));
    await fake.answerOpens();
    await Promise.all([first, second]);
    expect(fake.opened).toHaveLength(1);
  });

  it('send a file for the last focused to the window that had the focus last', async () => {
    const older = await made('a.ts');
    const newer = await made('b.ts');
    fake.listed([
      { id: older, focusedAt: 5, raisedAt: 5 },
      { id: newer, focusedAt: 2, raisedAt: 2 },
    ]);
    await editorWindows.toEditorWindow(request('c.ts', 'last'));
    expect(sentTo(older)).toEqual(['c.ts']);
    expect(sentTo(newer)).toEqual([]);
  });

  it('open a new window for a file sent to a window that is gone', async () => {
    const sending = editorWindows.toEditorWindow(request('a.ts', 99));
    await fake.answerOpens();
    await sending;
    expect(fake.opened).toHaveLength(1);
    expect(fake.sent.filter(({ to }) => to === 99)).toEqual([]);
  });

  it('follow the files a window says it holds, list each to every other window but itself, and forget a window main no longer lists', async () => {
    const first = await made('a.ts');
    const second = await made('b.ts');
    fake.listed([
      { id: first, focusedAt: 1, raisedAt: 1 },
      { id: second, focusedAt: 1, raisedAt: 1 },
    ]);
    fake.tells(first, { kind: 'tabs', refs: [ref('a.ts'), ref('c.ts')], shown: ref('c.ts') });
    expect(told.find((each) => each.id === first)?.name).toBe('c.ts');
    const toSecond = fake.sent.filter(({ to, message }) => to === second && message.kind === 'windows').at(-1)?.message.windows;
    expect(toSecond?.map((each) => each.id)).toEqual([first]);
    await editorWindows.toEditorWindow(request('c.ts', 'new'));
    expect(sentTo(first)).toEqual(['c.ts']);
    fake.listed([{ id: second, focusedAt: 1, raisedAt: 1 }]);
    expect(told.map((each) => each.id)).toEqual([second]);
  });

  it('send a file a window moves out where it was sent, never back to the window it leaves', async () => {
    const leaving = await made('a.ts');
    fake.tells(leaving, { kind: 'to-window', open: request('a.ts', 'new') });
    await fake.answerOpens();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fake.opened).toHaveLength(2);
    expect(sentTo(leaving)).toEqual([]);
  });

  it('hand a file a window puts back to the main window’s Editor', async () => {
    const id = await made('a.ts');
    fake.tells(id, { kind: 'back', ref: ref('a.ts') });
    expect(back).toEqual([ref('a.ts')]);
  });
});
