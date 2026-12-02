import { describe, expect, it } from 'vitest';
import { sessionGroups } from '../../../../../../src/renderer/panels/types/explorer/session-groups';
import type { TouchedFile } from '../../../../../../src/shared/diff/types';

const SESSION = 'abc-123';
const REPO = '/home/me/repo';
const NESTED = '/home/me/repo/plugins/one';
const PAD = `/tmp/claude-1000/-home-me-repo/${SESSION}/scratchpad`;
const checkouts = [
  { path: REPO, name: 'repo' },
  { path: NESTED, name: 'plugins/one' },
];

const touched = (path: string): TouchedFile => ({ path, wrote: 'edited', read: false, gone: false });
const shape = (paths: string[]) => sessionGroups(paths.map(touched), checkouts, SESSION).map((group) => [group.kind, group.path, group.name, group.files.map((file) => file.path)]);

describe('sessionGroups', () => {
  it('puts a file in the deepest checkout holding it, the checkouts in the order given', () => {
    expect(shape([`${NESTED}/src/b.ts`, `${REPO}/a.ts`])).toEqual([
      ['checkout', REPO, 'repo', ['a.ts']],
      ['checkout', NESTED, 'plugins/one', ['src/b.ts']],
    ]);
  });

  it("puts the session's scratchpad after the checkouts, and another session's scratchpad with the other folders", () => {
    const other = '/tmp/claude-1000/-home-me-repo/other-session/scratchpad/x.md';
    expect(shape([other, `${PAD}/probe.mjs`, `${REPO}/a.ts`])).toEqual([
      ['checkout', REPO, 'repo', ['a.ts']],
      ['scratchpad', PAD, 'Scratchpad', ['probe.mjs']],
      ['folder', '/tmp/claude-1000/-home-me-repo/other-session/scratchpad', '/tmp/claude-1000/-home-me-repo/other-session/scratchpad', ['x.md']],
    ]);
  });

  it('lists a folder inside another folder as part of it, the folders by path and each one’s files by path', () => {
    expect(shape(['/home/me/notes/plans/b.md', '/home/me/notes/a.md', '/etc/hosts'])).toEqual([
      ['folder', '/etc', '/etc', ['hosts']],
      ['folder', '/home/me/notes', '/home/me/notes', ['a.md', 'plans/b.md']],
    ]);
  });

  it('a file at the top of the disk is in the folder `/`, by its name', () => {
    expect(shape(['/top.md'])).toEqual([['folder', '/', '/', ['top.md']]]);
  });
});
