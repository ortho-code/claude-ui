import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { FolderWatches } from '../main/folder-watch';


// Real folders in the system's temp folder, since what is told is what the file system reports.

let top = '';

/** A client of the watches: what it was told. */
function client(): { sent: string[]; tell: (dir: string) => void } {
  const sent: string[] = [];
  return { sent, tell: (dir) => void sent.push(dir) };
}

/** For a check whose folders can all be watched. */
const unsaid = (message: string): void => {
  throw new Error(message);
};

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
    const watches = new FolderWatches(unsaid);
    const one = client();
    watches.set('panel', [path.join(top, 'a')], one.tell);
    writeFileSync(path.join(top, 'a', 'x'), '1');
    writeFileSync(path.join(top, 'a', 'y'), '2');
    writeFileSync(path.join(top, 'b', 'z'), '3');
    await settled();
    expect(one.sent).toEqual([path.join(top, 'a')]);
    watches.set('panel', [], one.tell);
  });

  it('stops telling a client once it asks for other folders, or for none', async () => {
    const watches = new FolderWatches(unsaid);
    const one = client();
    const two = client();
    watches.set('one', [path.join(top, 'a')], one.tell);
    watches.set('two', [path.join(top, 'a')], two.tell);
    watches.set('one', [path.join(top, 'b')], one.tell);
    watches.set('two', [], two.tell);
    writeFileSync(path.join(top, 'a', 'x'), '1');
    await settled();
    // macOS may still tell the new watch on `b` that `b` was just made, so only `a` is asked about.
    expect(one.sent).not.toContain(path.join(top, 'a'));
    expect(two.sent).toEqual([]);
    watches.set('one', [], one.tell);
  });

  it('says a folder that cannot be watched, and nothing of one that is gone', () => {
    const said: string[] = [];
    const watches = new FolderWatches((message) => void said.push(message));
    writeFileSync(path.join(top, 'file'), '');
    const inFile = path.join(top, 'file', 'x');
    watches.set('panel', [path.join(top, 'gone'), inFile], client().tell);
    expect(said).toEqual([expect.stringContaining(`cannot watch ${inFile}: ENOTDIR`)]);
  });
});
