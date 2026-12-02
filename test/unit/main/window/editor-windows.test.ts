import { EventEmitter } from 'node:events';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CheckoutFileRef } from '../../../../src/shared/editor/refs';
import type { DetachedFile } from '../../../../src/shared/types';

/** A window as main makes one: its page's sends, whether it was brought forward, and its close, which fires `closed` as Electron does. */
class FakeWindow extends EventEmitter {
  readonly sent: unknown[][] = [];
  readonly webContents = Object.assign(new EventEmitter(), { send: (...args: unknown[]) => this.sent.push(args), setWindowOpenHandler: () => {} });
  title: string;
  focused = 0;
  minimized = false;
  destroyed = false;
  constructor(readonly options: { title: string }) {
    super();
    this.title = options.title;
  }
  isDestroyed = (): boolean => this.destroyed;
  show = (): void => {};
  isMinimized = (): boolean => this.minimized;
  restore = (): void => {
    this.minimized = false;
  };
  focus = (): void => {
    this.focused++;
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

const { closeEditorWindows, openEditorWindow, registerEditorWindowIpc } = await import('../../../../src/main/window/editor-windows');

const ref = (path: string): CheckoutFileRef => ({
  kind: 'checkout',
  root: '/repo',
  file: { path, from: null, status: 'M', added: 1, deleted: 0, binary: false, generated: false },
  diff: { question: 'since', against: 'aaaaaaa' },
  files: [],
});
const detached = (path: string): DetachedFile => ({ ref: ref(path), picks: { docked: false, view: 'fit', ignoreWs: false, changesOnly: false } });
const windows = (): FakeWindow[] => made as FakeWindow[];

const main = new FakeWindow({ title: 'main' });
registerEditorWindowIpc(() => main as never);

beforeEach(() => {
  closeEditorWindows();
  made.length = 0;
  main.sent.length = 0;
});

describe("a file's own window", () => {
  it('is one per file: moving a file a window shows already brings that window forward', async () => {
    await openEditorWindow(detached('src/a.ts'));
    await openEditorWindow(detached('src/a.ts'));
    expect(windows()).toHaveLength(1);
    expect(windows()[0].focused).toBe(1);
    expect(windows()[0].title).toBe('a.ts — Claude UI');
  });

  it('brought forward while minimized, comes back from the taskbar', async () => {
    await openEditorWindow(detached('src/a.ts'));
    windows()[0].minimized = true;
    await openEditorWindow(detached('src/a.ts'));
    expect(windows()[0].minimized).toBe(false);
  });

  it('is one per file also when the file is moved twice before the first window is made', async () => {
    await Promise.all([openEditorWindow(detached('src/a.ts')), openEditorWindow(detached('src/a.ts'))]);
    expect(windows()).toHaveLength(1);
  });

  it('follows its file through a step: the window takes its name, and moving that file brings it forward', async () => {
    await openEditorWindow(detached('src/a.ts'));
    const [win] = windows();
    handlers.get('editorWindow:showing')!({ sender: win.webContents }, ref('src/b.ts'));
    expect(win.title).toBe('b.ts — Claude UI');
    await openEditorWindow(detached('src/b.ts'));
    expect(windows()).toHaveLength(1);
    expect(win.focused).toBe(1);
    await openEditorWindow(detached('src/a.ts'));
    expect(windows()).toHaveLength(2);
  });

  it('is told what it shows, and any other window is told nothing', async () => {
    await openEditorWindow(detached('src/a.ts'));
    await openEditorWindow(detached('src/b.ts'));
    const [, second] = windows();
    expect(await handlers.get('editorWindow:file')!({ sender: second.webContents })).toEqual(detached('src/b.ts'));
    expect(await handlers.get('editorWindow:file')!({ sender: main.webContents })).toBeNull();
  });

  it('puts its file back in the main window and closes, after which the file gets a new window', async () => {
    await openEditorWindow(detached('src/a.ts'));
    const [win] = windows();
    handlers.get('editorWindow:back')!({ sender: win.webContents }, ref('src/a.ts'));
    expect(main.sent).toEqual([['editor:back', ref('src/a.ts')]]);
    expect(win.destroyed).toBe(true);
    await openEditorWindow(detached('src/a.ts'));
    expect(windows()).toHaveLength(2);
  });

  it('closes with the main window, every one of them', async () => {
    await openEditorWindow(detached('src/a.ts'));
    await openEditorWindow(detached('src/b.ts'));
    closeEditorWindows();
    expect(windows().map((win) => win.destroyed)).toEqual([true, true]);
  });
});
