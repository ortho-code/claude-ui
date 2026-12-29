import { EventEmitter } from 'node:events';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let nextId = 1;

/** A window as main makes one: its page's sends, the page it loads, whether it was brought forward and how, and its close, which fires `closed` as Electron does. */
class FakeWindow extends EventEmitter {
  readonly id = nextId++;
  readonly sent: unknown[][] = [];
  readonly webContents = Object.assign(new EventEmitter(), { send: (...args: unknown[]) => this.sent.push(args), setWindowOpenHandler: () => {}, setWebRTCIPHandlingPolicy: (policy: string) => (this.webRtc = policy) });
  webRtc = '';
  title: string;
  loaded = '';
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
  loadFile = (file: string): Promise<void> => {
    this.loaded = file;
    return Promise.resolve();
  };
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
vi.mock('../../../../src/main/plugins/in-force', () => ({
  pluginsInForceNow: () => [
    { name: 'acme/notepad', manifest: { window: {} } },
    { name: 'acme/other', manifest: { window: {} } },
    { name: 'acme/plain', manifest: { window: null } },
  ],
}));

const { closePluginWindows, registerPluginWindowIpc, tellEveryPage } = await import('../../../../src/main/plugins/windows');

const main = new FakeWindow({ title: 'main' });
registerPluginWindowIpc(() => main as never);

const call = (channel: string, sender: FakeWindow | null, ...args: unknown[]): unknown => handlers.get(channel)!({ sender: sender?.webContents ?? null }, ...args);

/** A window of `plugin` opened from the main window, its page loaded and told who it is, from when it hears what is sent to it. */
async function opened(plugin: string, data: unknown = null): Promise<FakeWindow> {
  await call('pluginWindows:open', main, plugin, 'Notes', data);
  const win = made.at(-1) as FakeWindow;
  await call('pluginWindows:self', win);
  await new Promise((resolve) => setImmediate(resolve));
  return win;
}

/** What `win` was sent on `channel`, each send's arguments. */
const sentOn = (win: FakeWindow, channel: string): unknown[][] => win.sent.filter(([sent]) => sent === channel).map(([, ...args]) => args);

beforeEach(() => {
  closePluginWindows();
  made.length = 0;
  main.sent.length = 0;
});

describe("a plugin's window of its own", () => {
  it('is told what every page is told, as the main window is, the page that asked apart', async () => {
    const [asking, elses] = [await opened('acme/notepad'), await opened('acme/other')];
    tellEveryPage(asking.webContents as never, 'plugins:loading-again', 'acme/notepad', []);
    expect([main, asking, elses].map((win) => sentOn(win, 'plugins:loading-again'))).toEqual([[['acme/notepad', []]], [], [['acme/notepad', []]]]);
    tellEveryPage(main.webContents as never, 'plugins:windows-changed', []);
    expect([main, asking, elses].map((win) => sentOn(win, 'plugins:windows-changed'))).toEqual([[], [[[]]], [[[]]]]);
  });

  it('keeps its WebRTC to what goes through the proxy, as the main window’s is', async () => {
    expect((await opened('acme/notepad')).webRtc).toBe('disable_non_proxied_udp');
  });

  it('loads the app’s page for one, titled after what the plugin asks and the app, and answers its id', async () => {
    const id = await call('pluginWindows:open', main, 'acme/notepad', 'Notes', 'hello');
    const win = made.at(-1) as FakeWindow;
    expect(id).toBe(win.id);
    expect(win.loaded).toMatch(/renderer[/\\]plugin-window\.html$/);
    expect(win.title).toBe('Notes — Claude UI');
  });

  it('is told whose it is, its id and what it was opened with, and a page that is no plugin’s window is told nothing', async () => {
    await call('pluginWindows:open', main, 'acme/notepad', 'Notes', { file: 'a.txt' });
    const win = made.at(-1) as FakeWindow;
    expect(await call('pluginWindows:self', win)).toEqual({ plugin: 'acme/notepad', id: win.id, data: { file: 'a.txt' } });
    expect(await call('pluginWindows:self', main)).toBeNull();
  });

  it('is listed to the main window and to the plugin’s windows, never to another plugin’s', async () => {
    const other = await opened('acme/other');
    const win = await opened('acme/notepad');
    const listed = sentOn(main, 'pluginWindows:changed').filter(([plugin]) => plugin === 'acme/notepad').at(-1);
    expect(listed?.[1]).toEqual([expect.objectContaining({ id: win.id })]);
    expect(sentOn(win, 'pluginWindows:changed').at(-1)?.[1]).toEqual([expect.objectContaining({ id: win.id })]);
    expect(sentOn(other, 'pluginWindows:changed').every(([plugin]) => plugin === 'acme/other')).toBe(true);
    win.close();
    expect(sentOn(main, 'pluginWindows:changed').at(-1)).toEqual(['acme/notepad', []]);
  });

  it('hears what is sent to it before its page asked who it is once it has, after that answer, in order', async () => {
    await call('pluginWindows:open', main, 'acme/notepad', 'Notes', null);
    const win = made.at(-1) as FakeWindow;
    call('pluginWindows:send', main, 'acme/notepad', win.id, 'first');
    call('pluginWindows:send', main, 'acme/notepad', win.id, 'second');
    expect(sentOn(win, 'pluginWindows:message')).toEqual([]);
    await call('pluginWindows:self', win);
    await new Promise((resolve) => setImmediate(resolve));
    expect(sentOn(win, 'pluginWindows:message')).toEqual([
      ['acme/notepad', 'main', 'first'],
      ['acme/notepad', 'main', 'second'],
    ]);
  });

  it('gets what its plugin’s code sends it, and sends the main window what it sends, by where it comes from; another plugin’s window of that id hears nothing', async () => {
    const win = await opened('acme/notepad');
    const other = await opened('acme/other');
    call('pluginWindows:send', main, 'acme/notepad', win.id, 'to the window');
    call('pluginWindows:send', main, 'acme/notepad', other.id, 'to the other');
    call('pluginWindows:send', win, 'acme/notepad', 'main', 'to main');
    expect(sentOn(win, 'pluginWindows:message')).toEqual([['acme/notepad', 'main', 'to the window']]);
    expect(sentOn(other, 'pluginWindows:message')).toEqual([]);
    expect(sentOn(main, 'pluginWindows:message')).toEqual([['acme/notepad', win.id, 'to main']]);
  });

  it('comes forward without the focus when raised, and back from the taskbar while minimized', async () => {
    const win = await opened('acme/notepad');
    win.minimized = true;
    call('pluginWindows:raise', main, 'acme/notepad', win.id);
    expect(win.minimized).toBe(false);
    expect(win.shownInactive).toBe(1);
    expect(win.raised).toBe(1);
    call('pluginWindows:raise', main, 'acme/other', win.id);
    expect(win.raised).toBe(1);
  });

  it('is titled by its page, and the main window is not', async () => {
    const win = await opened('acme/notepad');
    call('pluginWindows:title', win, 'a.txt');
    call('pluginWindows:title', main, 'taken');
    expect(win.title).toBe('a.txt — Claude UI');
    expect(main.title).toBe('main');
  });

  it('is found at a point by its bounds, over the main window beneath it, the one raised last where two overlap, never by its own page and never as another plugin’s', async () => {
    main.bounds = { x: 0, y: 0, width: 1000, height: 1000 };
    const first = await opened('acme/notepad');
    const second = await opened('acme/notepad');
    const other = await opened('acme/other');
    first.bounds = second.bounds = other.bounds = { x: 100, y: 100, width: 200, height: 200 };
    call('pluginWindows:raise', main, 'acme/notepad', first.id);
    call('pluginWindows:raise', main, 'acme/other', other.id);
    expect(await call('pluginWindows:at', main, 'acme/notepad', 150, 150)).toBe(first.id);
    expect(await call('pluginWindows:at', first, 'acme/notepad', 150, 150)).toBe(second.id);
    expect(await call('pluginWindows:at', main, 'acme/notepad', 500, 500)).toBeNull();
    expect(await call('pluginWindows:at', first, 'acme/notepad', 500, 500)).toBe('main');
    expect(await call('pluginWindows:at', first, 'acme/notepad', 2000, 2000)).toBeNull();
  });

  it('hands what a press in it opens to the main window', async () => {
    const win = await opened('acme/notepad');
    const thing = { kind: 'url', url: 'https://example.com/' };
    call('pluginWindows:openInMain', win, thing);
    expect(sentOn(main, 'pluginWindows:openInMain')).toEqual([[thing]]);
  });

  it('acts for its own plugin alone: another plugin’s window is neither sent to nor raised from it', async () => {
    const win = await opened('acme/notepad');
    const other = await opened('acme/other');
    call('pluginWindows:send', win, 'acme/other', other.id, 'not yours');
    call('pluginWindows:raise', win, 'acme/other', other.id);
    call('pluginWindows:send', win, 'acme/notepad', 'main', 'mine');
    expect(sentOn(other, 'pluginWindows:message')).toEqual([]);
    expect(other.raised).toBe(0);
    expect(sentOn(main, 'pluginWindows:message')).toEqual([['acme/notepad', win.id, 'mine']]);
    expect(() => call('pluginWindows:open', win, 'acme/other', 'Notes', null)).toThrow();
  });

  it('opens from the main window for a plugin in force with window code, and for no other', async () => {
    expect(() => call('pluginWindows:open', main, 'acme/plain', 'Notes', null)).toThrow();
    expect(() => call('pluginWindows:open', main, 'acme/missing', 'Notes', null)).toThrow();
    await call('pluginWindows:open', main, 'acme/notepad', 'Notes', null);
    expect(made).toHaveLength(1);
  });

  it('closes with the main window, every one of them', async () => {
    const first = await opened('acme/notepad');
    const second = await opened('acme/other');
    closePluginWindows();
    expect(first.destroyed && second.destroyed).toBe(true);
  });
});
