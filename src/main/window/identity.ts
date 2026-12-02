import { app, nativeImage } from 'electron';
import type { NativeImage } from 'electron';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { errorText, log } from '../logs/log';
import { markedEnv } from '../pty/leftovers';

/** How long git gets to name the checkout before the title goes without it. */
const GIT_TIMEOUT_MS = 3000;

/**
 * The title for a version, packaged or run from source, and for a run from source the checkout it was started from.
 * The dev suffix matters because the two are otherwise identical: same name, same version, same icon, and the same data directory, so there is nothing on screen to say whether you are looking at the installed app or one started from source.
 * The checkout tells runs from source apart, such as the main checkout and a worktree's build open side by side.
 */
export function titleFor(version: string, packaged: boolean, checkout: string): string {
  if (packaged) return `Claude UI ${version}`;
  return `Claude UI ${version} — dev${checkout ? ` · ${checkout}` : ''}`;
}

/**
 * The branch the app's own checkout is on, or its short commit when HEAD is detached; '' when git cannot say.
 * Read once: a checkout after launch does not change the code that is running, so the branch at launch is the true answer.
 */
function sourceCheckout(): string {
  const git = (...args: string[]): string =>
    execFileSync('git', ['-C', app.getAppPath(), 'rev-parse', ...args], { timeout: GIT_TIMEOUT_MS, env: markedEnv(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try {
    const branch = git('--abbrev-ref', 'HEAD');
    return branch === 'HEAD' ? git('--short', 'HEAD') : branch;
  } catch (error) {
    log('warn', 'window', `the title goes without its branch: ${errorText(error)}`);
    return '';
  }
}

let title: string | undefined;

/**
 * Window title, and the app's only always-visible version stamp.
 * See createWindow in main-window.ts.
 * `app.isPackaged` is derived rather than configured, so it cannot drift; a packaged build runs from no checkout, so it never asks git.
 */
export function appTitle(): string {
  title ??= titleFor(app.getVersion(), app.isPackaged, app.isPackaged ? '' : sourceCheckout());
  return title;
}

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
