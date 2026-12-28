import { ipcMain } from 'electron';
import type { PluginWindow } from '../../shared/plugins/window';
import { letHostStart } from './host';
import { readAndTell } from './in-force';
import { pluginWindowsNow } from './scheme';
import { tellEveryPage } from './windows';

/**
 * LOAD AGAIN, main's part: the plugins read as they are on disk now, the host let start again, and every other window told, for it to load the plugin afresh where it has its code, before the window that asked loads it (loader.ts).
 */
export function registerLoadAgain(): void {
  ipcMain.handle('plugins:load-again', async (event, name: string): Promise<PluginWindow[]> => {
    await readAndTell();
    letHostStart();
    const windows = pluginWindowsNow();
    tellEveryPage(event.sender, 'plugins:loading-again', name, windows);
    return windows;
  });
}
