import type { BrowserWindow } from 'electron';
import { log } from '../logs/log';
import { keepWebRtcIn } from './network';

/**
 * Nothing may take a window of the app anywhere else, or open another from it: a page loaded there would get the preload's bridge, and the bridge runs commands.
 * Every link a window opens leaves through `shell:openExternal` instead.
 * What a page in it can send is kept in too (`network.ts`).
 * The app never navigates on purpose, and `loadFile` is programmatic, which `will-navigate` does not see.
 */
export function lockToApp(win: BrowserWindow): void {
  keepWebRtcIn(win.webContents);
  win.webContents.on('will-navigate', (event) => {
    event.preventDefault();
    log('warn', 'window', 'refused a navigation away from the app');
  });
  win.webContents.setWindowOpenHandler(() => {
    log('warn', 'window', 'refused to open a new window');
    return { action: 'deny' };
  });
}
