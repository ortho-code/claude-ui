import { app, nativeImage } from 'electron';
import type { NativeImage } from 'electron';
import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { errorText, log } from '../logs/log';

/**
 * Window title, and the app's only always-visible version stamp.
 * See createWindow in main-window.ts.
 * The dev suffix matters because the two are otherwise identical: same name, same version, same icon, and the same data directory, so there is nothing on screen to say whether you are looking at the installed app or one started from source.
 * `app.isPackaged` is derived rather than configured, so it cannot drift.
 */
export const appTitle = `Claude UI ${app.getVersion()}${app.isPackaged ? '' : ' — dev'}`;

/**
 * The window icon, read as BYTES rather than handed over as a path.
 *
 * `BrowserWindow`'s `icon` option is consumed by native code, which does not go through Electron's asar-aware fs layer.
 * Once packaged, `…/resources/app.asar/assets/icon.png` is therefore a path that does not exist on disk: the icon silently fails to load, X11 gets no `_NET_WM_ICON`, and the window shows the desktop's generic fallback instead.
 * It only appears when packaged, because in development `assets/` is a real directory.
 * Node's `fs` does read inside the asar, so loading the bytes here behaves identically both ways with nothing to unpack.
 *
 * Resized down from the 1024px source that macOS needs: this one is drawn at taskbar size, and Electron's own filtering beats leaving a window manager to crush 1024px into 32.
 */
export function windowIcon(): NativeImage | undefined {
  try {
    const png = readFileSync(path.join(__dirname, '..', '..', '..', 'assets', 'icon.png'));
    return nativeImage.createFromBuffer(png).resize({ width: 256, height: 256, quality: 'best' });
  } catch (error) {
    // A default icon is a far better outcome than no window, but a build without its icon is a packaging mistake worth finding.
    log('warn', 'window', `icon not loaded: ${errorText(error)}`);
    return undefined;
  }
}
