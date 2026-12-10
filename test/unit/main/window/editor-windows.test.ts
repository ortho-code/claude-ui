import { EventEmitter } from 'node:events';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CheckoutFileRef } from '../../../../src/shared/editor/refs';
import type { DetachedFile, EditorWindowOpen } from '../../../../src/shared/types';

let nextId = 1;

/** A window as main makes one: its page's sends, whether it was brought forward and how, and its close, which fires `closed` as Electron does. */
class FakeWindow extends EventEmitter {
  readonly id = nextId++;
  readonly sent: unknown[][] = [];
  readonly webContents = Object.assign(new EventEmitter(), { send: (...args: unknown[]) => this.sent.push(args), setWindowOpenHandler: () => {} });
  title: string;
  /** How often it was shown without the focus, and raised. */
  shownInactive = 0;
  raised = 0;
  minimized = false;
  destroyed = false;
  bounds = { x: 0, y: 0, width: 0, height: 0 };
  getBounds = (): { x: number; y: number; width: number; height: number } => this.bounds;
  constructor(readonly options: { title: string }) {
    super();
    this.title = options.title;
  }
  isDestroyed = (): boolean => this.destroyed;
  showInactive = (): void => {
    this.shownInactive++;
  };
  moveTop = (): void => {
    this.raised++;
  };
  isMinimized = (): boolean => this.minimized;
  restore = (): void => {
    this.minimized = false;
  };
  setTitle = (title: string): void => {
    this.title = title;
  };
  loadFile = (): Promise<void> => Promise.resolve();
  close = (): void => {
    this.destroyed = true;
    this.emit('closed');
  };
}

const { handlers, made } = vi.hoisted(() => ({ handlers: new Map<string, (...args: unknown[]) => unknown>(), made: [] as unknown[] }));

vi.mock('electron', () => ({
  BrowserWindow: class {
    constructor(options: { title: string }) {
      const win = new FakeWindow(options);
      made.push(win);
      return win;
    }
  },
  ipcMain: {
    handle: (channel: string, fn: (...a: unknown[]) => unknown) => handlers.set(channel, fn),
    on: (channel: string, fn: (...a: unknown[]) => unknown) => handlers.set(channel, fn),
  },
}));
vi.mock('../../../../src/main/config/settings', () => ({ settingsNow: () => Promise.resolve({ locale: '' }) }));
vi.mock('../../../../src/main/logs/diagnostics', () => ({ watchWindow: () => {} }));
vi.mock('../../../../src/main/window/identity', () => ({ appTitle: () => 'Claude UI', windowIcon: () => undefined }));
vi.mock('../../../../src/main/logs/log', () => ({ log: () => {} }));
vi.mock('../../../../src/main/plugins/in-force', () => ({ pluginsInForceNow: () => [] }));

const { closeEditorWindows, toEditorWindow, registerEditorWindowIpc } = await import('../../../../src/main/window/editor-windows');

const ref = (path: string): CheckoutFileRef => ({
  kind: 'checkout',
  root: '/repo',
  file: { path, from: null, status: 'M', added: 1, deleted: 0, binary: false, generated: false },
  diff: { question: 'since', against: 'aaaaaaa' },
  files: [],
});
const PICKS = { view: 'fit', ignoreWs: false, changesOnly: false } as const;
const request = (path: string, into: EditorWindowOpen['into'] = 'new', keep = true): EditorWindowOpen => ({ file: { ref: ref(path), picks: PICKS, session: null }, keep, spot: null, into });
const windows = (): FakeWindow[] => made as FakeWindow[];
/** What `win` was sent to open, by path. */
const opened = (win: FakeWindow): string[] => win.sent.filter(([channel]) => channel === 'editorWindow:open').map(([, sent]) => ((sent as DetachedFile).ref as CheckoutFileRef).file.path);
/** `win`'s page telling main the files it holds, the last of them on show. */
const holds = (win: FakeWindow, ...paths: string[]): unknown => handlers.get('editorWindow:tabs')!({ sender: win.webContents }, paths.map(ref), paths.length ? ref(paths.at(-1)!) : null);

/** The window main finds at the screen point `x`, `y` for a tab dragged out of `from`'s page. */
const at = (x: number, y: number, from: FakeWindow | null): unknown => handlers.get('editorWindow:at')!({ sender: from?.webContents ?? null }, x, y);

/** A window made for `path` whose page has loaded and asked for that file, from when it hears files sent to it. */
async function loaded(path: string): Promise<FakeWindow> {
  await toEditorWindow(request(path));
  const win = windows().at(-1)!;
  await handlers.get('editorWindow:file')!({ sender: win.webContents });
  return win;
}

const main = new FakeWindow({ title: 'main' });
registerEditorWindowIpc(() => main as never);

beforeEach(() => {
  closeEditorWindows();
  made.length = 0;
  main.sent.length = 0;
});

describe('an Editor window', () => {
  it('holds a file once: a file a window holds goes to it, whatever window the request names', async () => {
    await loaded('src/a.ts');
    await toEditorWindow(request('src/a.ts'));
    await toEditorWindow(request('src/a.ts', 'last', false));
    expect(windows()).toHaveLength(1);
    expect(opened(windows()[0])).toEqual(['src/a.ts', 'src/a.ts']);
    expect(windows()[0].title).toBe('a.ts — Claude UI');
  });

  it('comes forward without the focus when a file is sent to it, and back from the taskbar while minimized', async () => {
    const win = await loaded('src/a.ts');
    win.minimized = true;
    await toEditorWindow(request('src/b.ts', win.id));
    expect([win.minimized, win.shownInactive, win.raised]).toEqual([false, 1, 1]);
    expect(opened(win)).toEqual(['src/b.ts']);
  });

  it('holds a file once also when it is sent twice before the first window is made', async () => {
    await Promise.all([toEditorWindow(request('src/a.ts')), toEditorWindow(request('src/a.ts'))]);
    expect(windows()).toHaveLength(1);
  });

  it('gets a file sent to the last focused, the one that had the focus last', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: 1000 });
    const first = await loaded('src/a.ts');
    vi.setSystemTime(2000);
    const second = await loaded('src/b.ts');
    vi.setSystemTime(3000);
    first.emit('focus');
    await toEditorWindow(request('src/c.ts', 'last', false));
    vi.setSystemTime(4000);
    second.emit('focus');
    await toEditorWindow(request('src/d.ts', 'last', false));
    vi.useRealTimers();
    expect([opened(first), opened(second)]).toEqual([['src/c.ts'], ['src/d.ts']]);
  });

  it('follows the files its page says it holds: its name, and where a file it holds goes', async () => {
    await toEditorWindow(request('src/a.ts'));
    const [win] = windows();
    holds(win, 'src/a.ts', 'src/b.ts');
    expect(win.title).toBe('b.ts — Claude UI');
    await toEditorWindow(request('src/b.ts'));
    expect(windows()).toHaveLength(1);
    holds(win, 'src/b.ts');
    await toEditorWindow(request('src/a.ts'));
    expect(windows()).toHaveLength(2);
  });

  it('is listed to the main window with the files it holds, and to every other window, never to itself', async () => {
    await toEditorWindow(request('src/a.ts'));
    await toEditorWindow(request('src/b.ts'));
    const [first, second] = windows();
    const lastList = (win: FakeWindow): unknown => win.sent.filter(([channel]) => channel === 'editor:windows').at(-1)?.[1];
    expect(lastList(main)).toEqual([
      { id: first.id, name: 'a.ts', keys: ['file:/repo/src/a.ts'] },
      { id: second.id, name: 'b.ts', keys: ['file:/repo/src/b.ts'] },
    ]);
    expect(lastList(first)).toEqual([{ id: second.id, name: 'b.ts', keys: ['file:/repo/src/b.ts'] }]);
    second.close();
    expect(lastList(main)).toEqual([{ id: first.id, name: 'a.ts', keys: ['file:/repo/src/a.ts'] }]);
  });

  it('is told the file it was made for, and any other window is told nothing', async () => {
    await toEditorWindow(request('src/a.ts'));
    await toEditorWindow(request('src/b.ts'));
    const [, second] = windows();
    expect(await handlers.get('editorWindow:file')!({ sender: second.webContents })).toEqual(request('src/b.ts').file);
    expect(await handlers.get('editorWindow:file')!({ sender: main.webContents })).toBeNull();
  });

  it('puts a file back in the main window and stays open, its page closing it once its last tab goes', async () => {
    await toEditorWindow(request('src/a.ts'));
    const [win] = windows();
    handlers.get('editorWindow:back')!({ sender: win.webContents }, ref('src/a.ts'));
    expect(main.sent.filter(([channel]) => channel === 'editor:back')).toEqual([['editor:back', ref('src/a.ts')]]);
    expect(win.destroyed).toBe(false);
  });

  it('hands a file sent before its page asked for its first one over once it has, after that answer', async () => {
    await toEditorWindow(request('src/a.ts'));
    const [win] = windows();
    await toEditorWindow(request('src/b.ts', win.id, false));
    expect(opened(win)).toEqual([]);
    expect(await handlers.get('editorWindow:file')!({ sender: win.webContents })).toEqual(request('src/a.ts').file);
    expect(opened(win)).toEqual([]);
    await new Promise((resolve) => setImmediate(resolve));
    expect(opened(win)).toEqual(['src/b.ts']);
  });

  it('finds a file it was sent in it before its page says it holds it', async () => {
    await toEditorWindow(request('src/a.ts'));
    const [win] = windows();
    await handlers.get('editorWindow:file')!({ sender: win.webContents });
    await toEditorWindow(request('src/b.ts', win.id, false));
    await toEditorWindow(request('src/b.ts'));
    expect(windows()).toHaveLength(1);
    expect(opened(win)).toEqual(['src/b.ts', 'src/b.ts']);
  });

  it('sends a file another window moves out where it was sent, never back to the window it leaves', async () => {
    await toEditorWindow(request('src/a.ts'));
    await toEditorWindow(request('src/b.ts'));
    const [first, second] = windows();
    for (const win of [first, second]) await handlers.get('editorWindow:file')!({ sender: win.webContents });
    handlers.get('editorWindow:open')!({ sender: first.webContents }, request('src/a.ts', second.id));
    await vi.waitFor(() => expect(opened(second)).toEqual(['src/a.ts']));
    expect(opened(first)).toEqual([]);
  });

  it('is found at a point by its bounds, over the main window beneath it, and never by the page asking from inside it', async () => {
    main.bounds = { x: 0, y: 0, width: 1000, height: 800 };
    const win = await loaded('src/a.ts');
    win.bounds = { x: 600, y: 100, width: 300, height: 300 };
    expect([at(700, 200, main), at(100, 200, win), at(700, 200, win), at(1200, 200, win), at(100, 200, main)]).toEqual([win.id, 'main', 'main', null, null]);
  });

  it('at a point where two overlap is the one raised last: focused, or brought forward by a file sent to it, which leaves where the next file goes', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: 1000 });
    const first = await loaded('src/a.ts');
    vi.setSystemTime(2000);
    const second = await loaded('src/b.ts');
    first.bounds = second.bounds = { x: 0, y: 0, width: 400, height: 400 };
    expect(at(100, 100, main)).toBe(second.id);
    vi.setSystemTime(3000);
    first.emit('focus');
    expect(at(100, 100, main)).toBe(first.id);
    vi.setSystemTime(4000);
    await toEditorWindow(request('src/c.ts', second.id, false));
    expect(at(100, 100, main)).toBe(second.id);
    await toEditorWindow(request('src/d.ts', 'last', false));
    vi.useRealTimers();
    expect(opened(first)).toEqual(['src/d.ts']);
  });

  it('closes with the main window, every one of them', async () => {
    await toEditorWindow(request('src/a.ts'));
    await toEditorWindow(request('src/b.ts'));
    closeEditorWindows();
    expect(windows().map((win) => win.destroyed)).toEqual([true, true]);
  });
});
