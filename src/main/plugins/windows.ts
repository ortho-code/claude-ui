import { BrowserWindow, ipcMain, type WebContents } from 'electron';
import * as path from 'node:path';
import type { Openable } from '../../shared/opening';
import type { PluginWindowFrom, PluginWindowInfo, PluginWindowSelf } from '../../shared/plugins/windows';
import { pluginsInForceNow } from './in-force';
import { settingsNow } from '../config/settings';
import { watchWindow } from '../logs/diagnostics';
import { appTitle, windowIcon } from '../window/identity';
import { lockToApp } from '../window/lock';
import { rendererArguments } from '../window/renderer-args';

/**
 * A PLUGIN'S WINDOWS OF ITS OWN: made, listed, raised, titled and found at a point here, each loading the app's page for one (`plugin-window.html`), which starts the plugin's window code told which window it is in.
 * What a plugin keeps in them, and which of them gets what, is its own: it sends its code in each window what it likes, through here.
 */

/** A window opens at this size, given no position, so it opens where Electron and the window manager put it. */
const SIZE = { width: 960, height: 800 };
const MIN_SIZE = { width: 480, height: 360 };

interface Held {
  win: BrowserWindow;
  plugin: string;
  /** What it was opened with, which its code is handed. */
  data: unknown;
  /** When it last had the focus, or was made. */
  focusedAt: number;
  /** When it last came to the top: focused, made, or raised without the focus; where windows overlap, the latest is taken to lie on top. */
  raisedAt: number;
  /** The messages sent to it before its page asked who it is, which is when it starts to hear them: handed over then, in order. */
  waiting: unknown[][] | null;
}

const windows = new Set<Held>();

/** The main window, which is told of every plugin's windows and hears what they send it. */
let mainWindow: () => BrowserWindow | null = () => null;

const live = (): Held[] => [...windows].filter((each) => !each.win.isDestroyed());
const bySender = (sender: WebContents): Held | undefined => live().find((each) => each.win.webContents === sender);
const infoOf = (each: Held): PluginWindowInfo => ({ id: each.win.id, focusedAt: each.focusedAt, raisedAt: each.raisedAt });

/** Send `args` on `channel` to `each`'s page, or keep them for when it is ready to hear them. */
function sendTo(each: Held, channel: string, ...args: unknown[]): void {
  if (each.waiting) each.waiting.push([channel, ...args]);
  else each.win.webContents.send(channel, ...args);
}

/** Tell the main window and every window of `plugin` which windows it has. */
function tellWindows(plugin: string): void {
  const all = live().filter((each) => each.plugin === plugin);
  const infos = all.map(infoOf);
  const main = mainWindow();
  if (main && !main.isDestroyed()) main.webContents.send('pluginWindows:changed', plugin, infos);
  for (const each of all) sendTo(each, 'pluginWindows:changed', plugin, infos);
}

/** Send `args` on `channel` to the main window and every plugin's window, the page `except` apart: a plugin's window holds the code of the plugins it requires too. */
export function tellEveryPage(except: WebContents | null, channel: string, ...args: unknown[]): void {
  const main = mainWindow();
  if (main && !main.isDestroyed() && main.webContents !== except) main.webContents.send(channel, ...args);
  for (const each of live()) if (each.win.webContents !== except) sendTo(each, channel, ...args);
}

/** Open a window of `plugin`'s own, titled `title`, its code handed `data`; answers its id. */
export async function openPluginWindow(plugin: string, title: string, data: unknown): Promise<number> {
  const { locale } = await settingsNow();
  const win = new BrowserWindow({
    ...SIZE,
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    title: `${title} — ${appTitle()}`,
    icon: windowIcon(),
    backgroundColor: '#1e1e2e',
    webPreferences: {
      preload: path.join(__dirname, '..', '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      additionalArguments: rendererArguments(locale),
    },
  });
  const held: Held = { win, plugin, data, focusedAt: Date.now(), raisedAt: Date.now(), waiting: [] };
  windows.add(held);
  watchWindow(win);
  lockToApp(win);
  // Its title is the plugin's to set, which the page's own <title> would otherwise replace.
  win.on('page-title-updated', (event) => event.preventDefault());
  win.on('focus', () => {
    held.focusedAt = held.raisedAt = Date.now();
    tellWindows(plugin);
  });
  win.on('closed', () => {
    windows.delete(held);
    tellWindows(plugin);
  });
  void win.loadFile(path.join(__dirname, '..', '..', 'renderer', 'plugin-window.html'));
  tellWindows(plugin);
  return win.id;
}

/** Bring window `id` of `plugin` forward without taking the focus, so the keys stay where they were; restored from the taskbar where it was minimized. */
export function raisePluginWindow(plugin: string, id: number): void {
  const held = live().find((each) => each.plugin === plugin && each.win.id === id);
  if (!held) return;
  if (held.win.isMinimized()) held.win.restore();
  held.win.showInactive();
  held.win.moveTop();
  held.raisedAt = Date.now();
  tellWindows(plugin);
}

/** Whether `win` covers the screen point `point`. */
const holds = (win: BrowserWindow, point: Electron.Point): boolean => {
  const { x, y, width, height } = win.getBounds();
  return point.x >= x && point.x < x + width && point.y >= y && point.y < y + height;
};

/**
 * The window at the screen point `point` for code of `plugin` in `from`: one of the plugin's windows by its id, the main window, or none; `from`'s own window counts as none.
 * Electron tells nothing of which window lies on top, so where windows overlap a plugin's window wins over the main window, the one raised last first, and a window another app covers there counts as well.
 */
export function pluginWindowAt(plugin: string, from: WebContents | null, point: Electron.Point): number | 'main' | null {
  const found = live()
    .filter((each) => each.plugin === plugin && each.win.webContents !== from && holds(each.win, point))
    .sort((a, b) => b.raisedAt - a.raisedAt)[0];
  if (found) return found.win.id;
  const main = mainWindow();
  return main && !main.isDestroyed() && main.webContents !== from && holds(main, point) ? 'main' : null;
}

/** Whether the page `sender` may act for `plugin`'s windows: one of a plugin's windows for that plugin alone; any other page for a plugin in force with window code. */
function mayActFor(sender: WebContents, plugin: string): boolean {
  const held = bySender(sender);
  if (held) return held.plugin === plugin;
  return pluginsInForceNow().some((each) => each.name === plugin && each.manifest.window !== null);
}

/** Where `sender` is, as the code of a plugin sees it: one of its windows, by id, or the main window. */
const fromOf = (sender: WebContents): PluginWindowFrom => bySender(sender)?.win.id ?? 'main';

/** Hand `message` from `plugin`'s code in `sender`'s window to its code in window `to`, or in the main window. */
function relay(sender: WebContents, plugin: string, to: PluginWindowFrom, message: unknown): void {
  const from = fromOf(sender);
  if (to === 'main') {
    const main = mainWindow();
    if (main && !main.isDestroyed()) main.webContents.send('pluginWindows:message', plugin, from, message);
    return;
  }
  const held = live().find((each) => each.plugin === plugin && each.win.id === to);
  if (held) sendTo(held, 'pluginWindows:message', plugin, from, message);
}

/** Close every plugin's windows, as the main window closes. */
export function closePluginWindows(): void {
  for (const { win } of windows) if (!win.isDestroyed()) win.close();
}

/** The calls a plugin's code makes about its windows, from the main window or one of them; `main` is the main window. */
export function registerPluginWindowIpc(main: () => BrowserWindow | null): void {
  mainWindow = main;
  ipcMain.handle('pluginWindows:open', (event, plugin: string, title: string, data: unknown) => {
    if (!mayActFor(event.sender, plugin)) throw new Error(`no window can be opened for ${plugin} from here`);
    return openPluginWindow(plugin, title, data);
  });
  ipcMain.handle('pluginWindows:self', (event): PluginWindowSelf | null => {
    const held = bySender(event.sender);
    if (!held) return null;
    // The page hears what is sent to it from the moment it knows who it is, so what was sent before follows that answer.
    const waiting = held.waiting ?? [];
    held.waiting = null;
    setImmediate(() => {
      for (const [channel, ...args] of waiting) held.win.webContents.send(channel as string, ...args);
    });
    return { plugin: held.plugin, id: held.win.id, data: held.data };
  });
  ipcMain.handle('pluginWindows:list', (_event, plugin: string) => live().filter((each) => each.plugin === plugin).map(infoOf));
  ipcMain.on('pluginWindows:send', (event, plugin: string, to: PluginWindowFrom, message: unknown) => {
    if (mayActFor(event.sender, plugin)) relay(event.sender, plugin, to, message);
  });
  ipcMain.on('pluginWindows:raise', (event, plugin: string, id: number) => {
    if (mayActFor(event.sender, plugin)) raisePluginWindow(plugin, id);
  });
  ipcMain.on('pluginWindows:title', (event, title: string) => bySender(event.sender)?.win.setTitle(`${title} — ${appTitle()}`));
  ipcMain.handle('pluginWindows:at', (event, plugin: string, x: number, y: number) => pluginWindowAt(plugin, event.sender, { x, y }));
  // What a press in a plugin's window opens, the main window opens, as a press there would.
  ipcMain.on('pluginWindows:openInMain', (_event, thing: Openable) => {
    const win = mainWindow();
    if (win && !win.isDestroyed()) win.webContents.send('pluginWindows:openInMain', thing);
  });
}
