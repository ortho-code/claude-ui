import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { showMessageBox, relaunch, quit, inForce } = vi.hoisted(() => ({
  showMessageBox: vi.fn(),
  relaunch: vi.fn(),
  quit: vi.fn(),
  inForce: { plugins: [] as { name: string; manifest: { window: object | null } }[] },
}));
vi.mock('electron', () => ({ app: { relaunch, quit }, dialog: { showMessageBox }, ipcMain: { handle: vi.fn() } }));
vi.mock('../../../../src/main/logs/log', () => ({ log: vi.fn() }));
vi.mock('../../../../src/main/plugins/in-force', () => ({ pluginsInForceNow: () => inForce.plugins }));

import { ASK_AFTER_MS, NO_PLUGIN_WINDOWS, offerRestartWhenFrozen, pluginWindowsLeftOut } from '../../../../src/main/plugins/frozen';
import type { BrowserWindow } from 'electron';

/** A window that can stop and start responding, as Electron tells of it. */
const frozenWindow = (): EventEmitter & { isDestroyed(): boolean } => Object.assign(new EventEmitter(), { isDestroyed: () => false });

beforeEach(() => {
  vi.useFakeTimers();
  showMessageBox.mockReset();
  relaunch.mockReset();
  quit.mockReset();
  inForce.plugins = [{ name: 'acme/notepad', manifest: { window: {} } }, { name: 'acme/tickets', manifest: { window: null } }];
});
afterEach(() => vi.useRealTimers());

describe('the frozen window', () => {
  it('asks nothing of a window that answers again within the wait', () => {
    const win = frozenWindow();
    offerRestartWhenFrozen(win as unknown as BrowserWindow);
    win.emit('unresponsive');
    vi.advanceTimersByTime(ASK_AFTER_MS - 1);
    win.emit('responsive');
    vi.advanceTimersByTime(ASK_AFTER_MS);
    expect(showMessageBox).not.toHaveBeenCalled();
  });

  it('offers, after the wait, to restart without the window code of the plugins that have it, and restarts with the flag on yes', async () => {
    showMessageBox.mockResolvedValue({ response: 0 });
    const win = frozenWindow();
    offerRestartWhenFrozen(win as unknown as BrowserWindow);
    win.emit('unresponsive');
    await vi.advanceTimersByTimeAsync(ASK_AFTER_MS);
    expect(showMessageBox).toHaveBeenCalledTimes(1);
    expect((showMessageBox.mock.calls[0][1] as { detail: string }).detail).toContain('which one cannot be told: acme/notepad.');
    expect(relaunch).toHaveBeenCalledWith({ args: expect.arrayContaining([NO_PLUGIN_WINDOWS]) as unknown });
    expect(quit).toHaveBeenCalled();
  });

  it('offers nothing where no plugin has window code', async () => {
    inForce.plugins = [{ name: 'acme/tickets', manifest: { window: null } }];
    const win = frozenWindow();
    offerRestartWhenFrozen(win as unknown as BrowserWindow);
    win.emit('unresponsive');
    await vi.advanceTimersByTimeAsync(ASK_AFTER_MS);
    expect(showMessageBox).not.toHaveBeenCalled();
  });

  it('knows a start that leaves the window code out by its flag', () => {
    expect(pluginWindowsLeftOut(['electron', '.', NO_PLUGIN_WINDOWS])).toBe(true);
    expect(pluginWindowsLeftOut(['electron', '.'])).toBe(false);
  });
});
