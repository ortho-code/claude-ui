import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { ENTRY_CAP, listFolder } from '../../../../src/main/files/folder';
import type { FolderEntry } from '../../../../src/shared/diff/types';

// A repository in the system's temp folder for each test, since which entries are ignored is what git says of them.

let top = '';

const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
const git = (dir: string, ...args: string[]): void => {
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', '-c', 'init.defaultBranch=main', '-C', dir, ...args], { env, stdio: 'ignore' });
};

const at = (rel: string): string => path.join(top, rel);

function write(rel: string, text = ''): void {
  mkdirSync(path.dirname(at(rel)), { recursive: true });
  writeFileSync(at(rel), text);
}

/** The entries `dir` lists, or the listing itself where it failed. */
async function entries(dir: string, inIgnored = false): Promise<FolderEntry[]> {
  const listing = await listFolder(dir, inIgnored);
  if (listing.kind !== 'listed') throw new Error(listing.error);
  return listing.entries;
}

beforeEach(() => {
  top = mkdtempSync(path.join(os.tmpdir(), 'folder-'));
});

afterEach(() => {
  rmSync(top, { recursive: true, force: true });
});

describe('listFolder', () => {
  it('lists folders first, each kind by name, marking what git ignores, git’s own folder, and never a tracked file whatever a rule says', async () => {
    git(top, 'init', '-q');
    write('.gitignore', 'build\nnode_modules/\n*.log\n');
    write('src/a.ts');
    write('build/out.js');
    write('node_modules/x/index.js');
    write('kept.log');
    write('new.log');
    write('README.md');
    git(top, 'add', '-f', 'kept.log');
    expect(await entries(top)).toEqual([
      { name: '.git', folder: true, ignored: true, link: null },
      { name: 'build', folder: true, ignored: true, link: null },
      { name: 'node_modules', folder: true, ignored: true, link: null },
      { name: 'src', folder: true, ignored: false, link: null },
      { name: '.gitignore', folder: false, ignored: false, link: null },
      { name: 'kept.log', folder: false, ignored: false, link: null },
      { name: 'new.log', folder: false, ignored: true, link: null },
      { name: 'README.md', folder: false, ignored: false, link: null },
    ]);
  });

  it('answers for a folder holding a name git would read as pathspec magic, and greys such a name by the rules too', async () => {
    git(top, 'init', '-q');
    write('.gitignore', '*.log\n');
    write(':!x');
    write(':x.log');
    write('*');
    write('a.log');
    write('b.txt');
    expect((await entries(top)).filter((entry) => entry.ignored).map((entry) => entry.name)).toEqual(['.git', ':x.log', 'a.log']);
  });

  it('asks the repository inside another by its own rules', async () => {
    git(top, 'init', '-q');
    write('.gitignore', '*.tmp\n');
    mkdirSync(at('inner'));
    git(at('inner'), 'init', '-q');
    write('inner/.gitignore', '*.out\n');
    write('inner/a.tmp');
    write('inner/b.out');
    const inner = await entries(at('inner'));
    expect(inner.filter((entry) => entry.ignored).map((entry) => entry.name)).toEqual(['.git', 'b.out']);
  });

  it('inside an ignored folder marks every entry ignored', async () => {
    git(top, 'init', '-q');
    write('.gitignore', 'build\n');
    write('build/out.js');
    write('build/deep/more.js');
    expect((await entries(at('build'), true)).map((entry) => [entry.name, entry.ignored])).toEqual([
      ['deep', true],
      ['out.js', true],
    ]);
  });

  it('in a folder no repository holds, marks nothing ignored but a `.git` folder', async () => {
    write('plain/a.txt');
    write('plain/b.log');
    expect((await entries(at('plain'))).map((entry) => [entry.name, entry.ignored])).toEqual([
      ['a.txt', false],
      ['b.log', false],
    ]);
  });

  it('lists a link to a folder as a folder and a link that points nowhere as a file, each with where it points', async () => {
    write('real/a.txt');
    symlinkSync('real', at('to-real'));
    symlinkSync('missing', at('to-nothing'));
    const found = await entries(top);
    expect(found.find((entry) => entry.name === 'to-real')).toEqual({ name: 'to-real', folder: true, ignored: false, link: 'real' });
    expect(found.find((entry) => entry.name === 'to-nothing')).toEqual({ name: 'to-nothing', folder: false, ignored: false, link: 'missing' });
  });

  it(`lists at most ${ENTRY_CAP} entries and counts the rest`, async () => {
    for (let n = 0; n < ENTRY_CAP + 3; n++) write(`many/f${String(n).padStart(5, '0')}`);
    const listing = await listFolder(at('many'), false);
    expect(listing.kind === 'listed' && [listing.entries.length, listing.more, listing.entries[0]?.name]).toEqual([ENTRY_CAP, 3, 'f00000']);
  });

  it('says why a folder cannot be read', async () => {
    const listing = await listFolder(at('gone'), false);
    expect(listing).toEqual({ kind: 'failed', error: expect.stringContaining('ENOENT') });
  });
});
