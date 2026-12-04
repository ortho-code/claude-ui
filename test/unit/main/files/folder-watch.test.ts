import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { WebContents } from 'electron';

vi.mock('electron', () => ({ ipcMain: { handle: vi.fn(), on: vi.fn() } }));

const { FolderWatches } = await import('../../../../src/main/files/folder-watch');

// Real folders in the system's temp folder and a stand-in window, since what is told is what the file system reports.

let top = '';

/** A window as the watches use one: its id, its going away, and what it was sent. */
function windowStandIn(id: number): { sender: WebContents; sent: string[]; close(): void } {
  const sent: string[] = [];
  let destroyed: (() => void) | null = null;
  const sender = {
    id,
    once: (_event: string, listener: () => void) => (destroyed = listener),
    isDestroyed: () => false,
    send: (_channel: string, dir: string) => sent.push(dir),
  } as unknown as WebContents;
  return { sender, sent, close: () => destroyed?.() };
}

/** Wait past the settle time, twice over, so a told change has arrived. */
const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 800));

beforeEach(() => {
  top = mkdtempSync(path.join(os.tmpdir(), 'watch-'));
  mkdirSync(path.join(top, 'a'));
  mkdirSync(path.join(top, 'b'));
});

afterEach(() => {
  rmSync(top, { recursive: true, force: true });
});

describe('FolderWatches', () => {
  it('tells a burst of changes in a watched folder once, and nothing of a folder not asked for', async () => {
    const watches = new FolderWatches();
    const one = windowStandIn(1);
    watches.set(one.sender, 'panel', [path.join(top, 'a')]);
    writeFileSync(path.join(top, 'a', 'x'), '1');
    writeFileSync(path.join(top, 'a', 'y'), '2');
    writeFileSync(path.join(top, 'b', 'z'), '3');
    await settled();
    expect(one.sent).toEqual([path.join(top, 'a')]);
    watches.set(one.sender, 'panel', []);
  });

  it('stops telling a panel once it asks for other folders, and a window once it goes away', async () => {
    const watches = new FolderWatches();
    const one = windowStandIn(1);
    const two = windowStandIn(2);
    watches.set(one.sender, 'panel', [path.join(top, 'a')]);
    watches.set(two.sender, 'panel', [path.join(top, 'a')]);
    watches.set(one.sender, 'panel', [path.join(top, 'b')]);
    two.close();
    writeFileSync(path.join(top, 'a', 'x'), '1');
    await settled();
    expect([one.sent, two.sent]).toEqual([[], []]);
    watches.set(one.sender, 'panel', []);
  });
});
