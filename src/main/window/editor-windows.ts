import { BrowserWindow, ipcMain } from 'electron';
import type { WebContents } from 'electron';
import * as path from 'node:path';
import { keyOf, pathOf, type FileRef } from '../../shared/editor/refs';
import type { DetachedFile } from '../../shared/types';
import { settingsNow } from '../config/settings';
import { watchWindow } from '../logs/diagnostics';
import { appTitle, windowIcon } from './identity';
import { lockToApp } from './lock';
import { rendererArguments } from './renderer-args';

/** A file's own window opens at this size, given no position, so it opens where Electron and the window manager put it. */
const SIZE = { width: 960, height: 800 };
const MIN_SIZE = { width: 480, height: 360 };

interface Detached {
  win: BrowserWindow;
  /** What it was opened with, then the file it steps to, with the picks it was opened with. */
  file: DetachedFile;
}

/** Each file's own window, while it is open. */
const open = new Set<Detached>();

const titleOf = (ref: FileRef): string => `${pathOf(ref).slice(pathOf(ref).lastIndexOf('/') + 1)} — ${appTitle()}`;

const bySender = (sender: WebContents): Detached | undefined => [...open].find((each) => !each.win.isDestroyed() && each.win.webContents === sender);

/**
 * Show `file` in a window of its own: one window per file, so a file another window shows already brings that one forward.
 * It loads its own page, the Editor's file view and nothing else, through the same bridge as the main window, and closes with it (`closeEditorWindows`).
 */
export async function openEditorWindow(file: DetachedFile): Promise<void> {
  // Read before the look for a window showing the file, so that look and the window's making happen with nothing awaited between them, and a file moved twice meanwhile still gets one window.
  const { locale } = await settingsNow();
  const key = keyOf(file.ref);
  const shown = [...open].find((each) => keyOf(each.file.ref) === key);
  if (shown) {
    if (shown.win.isMinimized()) shown.win.restore();
    shown.win.show();
    shown.win.focus();
    return;
  }
  const win = new BrowserWindow({
    ...SIZE,
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    title: titleOf(file.ref),
    icon: windowIcon(),
    backgroundColor: '#1e1e2e',
    webPreferences: {
      preload: path.join(__dirname, '..', '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      additionalArguments: rendererArguments(locale),
    },
  });
  const detached: Detached = { win, file };
  open.add(detached);
  watchWindow(win);
  lockToApp(win);
  // The window's title names the file it shows, which the page's own <title> would otherwise replace.
  win.on('page-title-updated', (event) => event.preventDefault());
  win.on('closed', () => open.delete(detached));
  void win.loadFile(path.join(__dirname, '..', '..', 'renderer', 'editor-window.html'));
}

/** Close every file's own window, as the main window closes. */
export function closeEditorWindows(): void {
  for (const { win } of open) if (!win.isDestroyed()) win.close();
}

/** The calls a file's own window makes, and the main window's to open one; `mainWindow` is where a file put back goes. */
export function registerEditorWindowIpc(mainWindow: () => BrowserWindow | null): void {
  ipcMain.on('editorWindow:open', (_event, file: DetachedFile) => void openEditorWindow(file));
  ipcMain.handle('editorWindow:file', (event) => bySender(event.sender)?.file ?? null);
  ipcMain.on('editorWindow:showing', (event, ref: FileRef) => {
    const detached = bySender(event.sender);
    if (!detached) return;
    detached.file = { ...detached.file, ref };
    detached.win.setTitle(titleOf(ref));
  });
  ipcMain.on('editorWindow:back', (event, ref: FileRef) => {
    const detached = bySender(event.sender);
    if (!detached) return;
    const main = mainWindow();
    if (main && !main.isDestroyed()) main.webContents.send('editor:back', ref);
    detached.win.close();
  });
}
