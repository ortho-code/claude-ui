import { app, dialog, ipcMain, type BrowserWindow } from 'electron';
import { log } from '../logs/log';
import { pluginsInForceNow } from './in-force';

/**
 * A WINDOW THAT STOPS RESPONDING, with plugins' window code in it: after a while main offers to restart the app with that code left out for the next start.
 * Which plugin hung the window cannot be told, so the offer names every plugin with window code rather than guess; a reload cannot be offered, since a reloaded window could not take back the sessions main still runs.
 */

/** The flag a restart that leaves the plugins' window code out is started with, for that start alone. */
export const NO_PLUGIN_WINDOWS = '--no-plugin-windows';

/** How long the window may stop responding before the restart is offered, so a passing hitch asks nothing. */
export const ASK_AFTER_MS = 10_000;

/** Whether this start leaves the plugins' window code out, as a restart from a frozen window asked. */
export const pluginWindowsLeftOut = (argv: readonly string[] = process.argv): boolean => argv.includes(NO_PLUGIN_WINDOWS);

/** The plugins with window code in force, by name, whose code this start leaves out; none on an ordinary start. */
const leftOutNow = (): string[] => (pluginWindowsLeftOut() ? pluginsInForceNow().flatMap((plugin) => (plugin.manifest.window ? [plugin.name] : [])) : []);

/** Answer the window's ask for the plugins whose window code this start leaves out, which it says on the line under the window. */
export function registerPluginWindowsLeftOut(): void {
  ipcMain.handle('plugins:windows-left-out', () => leftOutNow());
}

/** Offer the restart once `win` has stopped responding for `ASK_AFTER_MS`, where plugins with window code are in force and this start has not left them out already. */
export function offerRestartWhenFrozen(win: BrowserWindow): void {
  let waiting: ReturnType<typeof setTimeout> | null = null;
  win.on('unresponsive', () => {
    waiting ??= setTimeout(() => void offer(win), ASK_AFTER_MS);
  });
  win.on('responsive', () => {
    if (waiting) clearTimeout(waiting);
    waiting = null;
  });
}

async function offer(win: BrowserWindow): Promise<void> {
  const names = pluginsInForceNow().flatMap((plugin) => (plugin.manifest.window ? [plugin.name] : []));
  if (names.length === 0 || pluginWindowsLeftOut() || win.isDestroyed()) return;
  const { response } = await dialog.showMessageBox(win, {
    type: 'warning',
    buttons: ['Restart without their window code', 'Wait'],
    defaultId: 1,
    cancelId: 1,
    message: 'The window has stopped responding.',
    detail: `It may be the window code of a plugin, though which one cannot be told: ${names.join(', ')}. A restart leaves their window code out for the next start; your sessions stop as at any quit and come back as after any restart.`,
  });
  if (response !== 0) return;
  log('warn', 'plugin', `restarting without the plugins' window code, after the window stopped responding: ${names.join(', ')}`);
  app.relaunch({ args: [...process.argv.slice(1), NO_PLUGIN_WINDOWS] });
  app.quit();
}
