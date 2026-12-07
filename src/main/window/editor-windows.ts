import { BrowserWindow, ipcMain } from 'electron';
import type { WebContents } from 'electron';
import * as path from 'node:path';
import { keyOf, tabNameOf, type FileRef } from '../../shared/editor/refs';
import type { DetachedFile, EditorWindowOpen, EditorWindowSummary } from '../../shared/types';
import { settingsNow } from '../config/settings';
import { watchWindow } from '../logs/diagnostics';
import { appTitle, windowIcon } from './identity';
import { lockToApp } from './lock';
import { rendererArguments } from './renderer-args';

/** An Editor window opens at this size, given no position, so it opens where Electron and the window manager put it. */
const SIZE = { width: 960, height: 800 };
const MIN_SIZE = { width: 480, height: 360 };

interface Detached {
  win: BrowserWindow;
  /** The file it was made for, with the picks it starts from. */
  file: DetachedFile;
  /** The files it holds, in their order, as its page last said, with each file sent to it since added at once, so a file sent again before the page answers finds it here. */
  tabs: FileRef[];
  shown: FileRef | null;
  /** When it last had the focus, or was made; the one with the latest is where a file sent to the last focused goes. */
  focusedAt: number;
  /** When it last came to the top: focused, made, or brought forward without the focus; where windows overlap, the latest is taken to lie on top. */
  raisedAt: number;
  /** The files sent before its page asked for its first one, which is when it starts to hear them: handed over then, in order. */
  waiting: EditorWindowOpen[] | null;
}

/** Hand `request`'s file to `each`'s page, or keep it for when the page is ready to hear it. */
function sendOpen(each: Detached, request: EditorWindowOpen): void {
  if (!each.tabs.some((tab) => keyOf(tab) === keyOf(request.file.ref))) each.tabs = [...each.tabs, request.file.ref];
  if (each.waiting) each.waiting.push(request);
  else each.win.webContents.send('editorWindow:open', request.file, request.keep, request.spot);
}

/** Every Editor window, while it is open. */
const windows = new Set<Detached>();

/** The main window, which is told the Editor windows and gets the files put back. */
let mainWindow: () => BrowserWindow | null = () => null;

const live = (): Detached[] => [...windows].filter((each) => !each.win.isDestroyed());

const titleOf = (ref: FileRef): string => `${tabNameOf(ref)} — ${appTitle()}`;

const bySender = (sender: WebContents): Detached | undefined => live().find((each) => each.win.webContents === sender);

const summaryOf = (each: Detached): EditorWindowSummary => ({ id: each.win.id, name: tabNameOf(each.shown ?? each.file.ref), keys: each.tabs.map(keyOf) });

/** Tell the main window every Editor window, and each Editor window every other one, so each can offer to move a file there, and the main window knows which file a window holds. */
function tellWindows(): void {
  const all = live().map(summaryOf);
  const main = mainWindow();
  if (main && !main.isDestroyed()) main.webContents.send('editor:windows', all);
  for (const each of live()) {
    each.win.webContents.send(
      'editor:windows',
      all.filter((summary) => summary.id !== each.win.id),
    );
  }
}

/** The window a file goes to: the one holding it already, else the one `into` names, else the one last focused for `last`; none means a new one. */
function targetOf(request: EditorWindowOpen): Detached | undefined {
  const key = keyOf(request.file.ref);
  const open = live();
  const holder = open.find((each) => each.tabs.some((tab) => keyOf(tab) === key));
  if (holder) return holder;
  if (typeof request.into === 'number') return open.find((each) => each.win.id === request.into);
  if (request.into === 'last') return open.reduce<Detached | undefined>((latest, each) => (!latest || each.focusedAt > latest.focusedAt ? each : latest), undefined);
  return undefined;
}

const holds = (win: BrowserWindow, point: Electron.Point): boolean => {
  const { x, y, width, height } = win.getBounds();
  return point.x >= x && point.x < x + width && point.y >= y && point.y < y + height;
};

/**
 * The window at the screen point `point`, where a tab dragged out of `from`'s window was let go of: an Editor window by its id, the main window, or none; `from`'s own window counts as none.
 * Electron tells nothing of which window lies on top, so where windows overlap an Editor window wins over the main window, the one raised last first, and a window another app covers there counts as well.
 */
export function windowAt(from: WebContents | null, point: Electron.Point): number | 'main' | null {
  const editor = live()
    .filter((each) => each.win.webContents !== from && holds(each.win, point))
    .sort((a, b) => b.raisedAt - a.raisedAt)[0];
  if (editor) return editor.win.id;
  const main = mainWindow();
  return main && !main.isDestroyed() && main.webContents !== from && holds(main, point) ? 'main' : null;
}

/** Bring `each` forward without taking the focus, so a file sent from the main window leaves the keys where they were. */
function bringForward(each: Detached): void {
  if (each.win.isMinimized()) each.win.restore();
  each.win.showInactive();
  each.win.moveTop();
  each.raisedAt = Date.now();
}

/**
 * Open a file in an Editor window: the window holding it already, whatever `request.into` says, so no two Editor windows hold the same file; else the window `request.into` names; else a new one.
 * A new window loads its own page, the Editor's tabs and file view and nothing else, through the same bridge as the main window, and closes with it (`closeEditorWindows`).
 */
export async function toEditorWindow(request: EditorWindowOpen): Promise<void> {
  // Read before the look for a window holding the file, so that look and the window's making happen with nothing awaited between them, and a file sent twice meanwhile still gets one window.
  const { locale } = await settingsNow();
  const target = targetOf(request);
  if (target) {
    sendOpen(target, request);
    bringForward(target);
    return;
  }
  const win = new BrowserWindow({
    ...SIZE,
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    title: titleOf(request.file.ref),
    icon: windowIcon(),
    backgroundColor: '#1e1e2e',
    webPreferences: {
      preload: path.join(__dirname, '..', '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      additionalArguments: rendererArguments(locale),
    },
  });
  const detached: Detached = { win, file: request.file, tabs: [request.file.ref], shown: request.file.ref, focusedAt: Date.now(), raisedAt: Date.now(), waiting: [] };
  windows.add(detached);
  watchWindow(win);
  lockToApp(win);
  // The window's title names the file it shows, which the page's own <title> would otherwise replace.
  win.on('page-title-updated', (event) => event.preventDefault());
  win.on('focus', () => (detached.focusedAt = detached.raisedAt = Date.now()));
  win.on('closed', () => {
    windows.delete(detached);
    tellWindows();
  });
  void win.loadFile(path.join(__dirname, '..', '..', 'renderer', 'editor-window.html'));
  tellWindows();
}

/** Close every Editor window, as the main window closes. */
export function closeEditorWindows(): void {
  for (const { win } of windows) if (!win.isDestroyed()) win.close();
}

/** The calls an Editor window makes, and the main window's to open a file in one; `main` is the main window, which is told the windows and gets a file put back. */
export function registerEditorWindowIpc(main: () => BrowserWindow | null): void {
  mainWindow = main;
  ipcMain.on('editorWindow:open', (event, request: EditorWindowOpen) => {
    // A file an Editor window moves out leaves it now, so the look for a window holding the file does not find the one it is leaving.
    const from = bySender(event.sender);
    if (from) from.tabs = from.tabs.filter((tab) => keyOf(tab) !== keyOf(request.file.ref));
    void toEditorWindow(request);
  });
  ipcMain.handle('editorWindow:file', (event) => {
    const detached = bySender(event.sender);
    if (!detached) return null;
    // The page hears files sent to it from the moment it has its first, so the ones sent before follow that answer.
    const waiting = detached.waiting ?? [];
    detached.waiting = null;
    setImmediate(() => {
      for (const request of waiting) sendOpen(detached, request);
    });
    return detached.file;
  });
  ipcMain.on('editorWindow:tabs', (event, refs: FileRef[], shown: FileRef | null) => {
    const detached = bySender(event.sender);
    if (!detached) return;
    detached.tabs = refs;
    detached.shown = shown;
    if (shown) detached.win.setTitle(titleOf(shown));
    tellWindows();
  });
  ipcMain.handle('editorWindow:at', (event, x: number, y: number) => windowAt(event.sender, { x, y }));
  ipcMain.on('editorWindow:back', (_event, ref: FileRef) => {
    const win = mainWindow();
    if (win && !win.isDestroyed()) win.webContents.send('editor:back', ref);
  });
}
