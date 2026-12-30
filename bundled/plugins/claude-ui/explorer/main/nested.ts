import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { git } from '@ortho-code/claude-ui-plugin-kit/main';

/**
 * How many folders the scan reads at once.
 * Over a development folder of about 56,000 folders, reading each folder once took about 1.2 s 16 at once and 0.7 to 1.1 s 64 at once, where a folder at a time with a second look for its `.git` took 17 to 26 s (measured 2026-12-23).
 */
const AT_ONCE = 64;

/** Folders never looked into by name: installed packages, and git's own folder. */
const SKIPPED = new Set(['node_modules', 'vendor', '.git']);

/** The most git's answer about a folder's repository may print: one path. */
const PATH_CAP = 64 * 1024;

/**
 * The repositories inside `dir`, at any depth, by their roots, sorted: each folder holding a `.git` of its own that git takes for a repository, one sharing the repository `dir` is in left out, such as a linked worktree of it, and a repository found looked into further.
 * The worktrees `claude -w` makes under `.claude/worktrees` are not looked into: they are the repository's own checkouts.
 * A folder link is not followed, so a link back up cannot loop; a folder that cannot be read is passed over.
 * It reads every folder below `dir` once, a level at a time, `AT_ONCE` folders at once.
 */
export async function nestedRepositories(dir: string): Promise<string[]> {
  const own = await repositoryOf(dir);
  const found: string[] = [];
  let level = [dir];
  while (level.length) {
    const next: string[] = [];
    await eachAtMost(AT_ONCE, level, async (folder) => {
      const entries = await entriesOf(folder);
      if (folder !== dir && entries.some((entry) => entry.name === '.git') && ((await repositoryOf(folder)) ?? own) !== own) found.push(folder);
      next.push(...childFolders(folder, entries));
    });
    level = next;
  }
  return found.sort();
}

/** The folders of `entries`, read from `folder`, the scan looks into. */
function childFolders(folder: string, entries: readonly import('node:fs').Dirent[]): string[] {
  return entries
    .filter((entry) => entry.isDirectory() && !SKIPPED.has(entry.name))
    .map((entry) => path.join(folder, entry.name))
    .filter((child) => !child.endsWith(`${path.sep}.claude${path.sep}worktrees`));
}

/** Run `job` on each of `items`, at most `limit` at once. */
async function eachAtMost<T>(limit: number, items: readonly T[], job: (item: T) => Promise<void>): Promise<void> {
  let at = 0;
  const worker = async (): Promise<void> => {
    while (at < items.length) await job(items[at++]!);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

/** The repository `dir` is in, as git's own folder for it, which a linked worktree shares with the checkout it was made from; null for a folder git takes for none. */
async function repositoryOf(dir: string): Promise<string | null> {
  try {
    return (await git(dir, ['rev-parse', '--path-format=absolute', '--git-common-dir'], PATH_CAP)).toString('utf8').trim() || null;
  } catch {
    return null;
  }
}

async function entriesOf(dir: string): Promise<import('node:fs').Dirent[]> {
  try {
    return await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}
