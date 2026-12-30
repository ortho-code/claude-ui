import { promises as fs, type Dirent } from 'node:fs';
import * as path from 'node:path';
import type { FolderEntry, FolderListing } from '@ortho-code/claude-ui-plugin-kit';
import { git } from '@ortho-code/claude-ui-plugin-kit/main';

/** The most entries one folder lists: more than anyone scrolls through, few enough that a folder of generated files draws at once. */
export const ENTRY_CAP = 2_000;

/** Git's own folder, which no ignore rule names and which holds nothing of the project's. */
const GIT_FOLDER = '.git';

/** The most git's answer about which entries it ignores may print: every name of a full folder, twice over. */
const IGNORED_CAP = 4 * 1024 * 1024;

/**
 * The entries directly in `dir`, folders first and each kind by name, at most `ENTRY_CAP` with the rest counted, each marked ignored as the repository holding `dir` says.
 * With `inIgnored`, `dir` is inside a folder git ignores, so every entry is ignored and git is not asked.
 * A link to a folder is a folder; a link that points nowhere is a file.
 */
export async function listFolder(dir: string, inIgnored: boolean): Promise<FolderListing> {
  let found: Dirent[];
  try {
    found = await fs.readdir(dir, { withFileTypes: true });
  } catch (error) {
    return { kind: 'failed', error: error instanceof Error ? error.message : String(error) };
  }
  const all = (await Promise.all(found.map((dirent) => entryOf(dir, dirent)))).sort((a, b) => Number(b.folder) - Number(a.folder) || a.name.localeCompare(b.name));
  const shown = all.slice(0, ENTRY_CAP);
  const ignored = inIgnored ? null : await ignoredIn(dir, shown.map((entry) => entry.name));
  return {
    kind: 'listed',
    entries: shown.map((entry) => ({ ...entry, ignored: ignored === null || ignored.has(entry.name) || entry.name === GIT_FOLDER })),
    more: all.length - shown.length,
  };
}

async function entryOf(dir: string, dirent: Dirent): Promise<Omit<FolderEntry, 'ignored'>> {
  if (!dirent.isSymbolicLink()) return { name: dirent.name, folder: dirent.isDirectory(), link: null };
  const full = path.join(dir, dirent.name);
  const [target, folder] = await Promise.all([
    fs.readlink(full).catch(() => ''),
    fs.stat(full).then(
      (stat) => stat.isDirectory(),
      () => false,
    ),
  ]);
  return { name: dirent.name, folder, link: target };
}

/**
 * Those of `names`, entries of `dir`, that git ignores, asked of the repository holding `dir`, so a repository inside another answers by its own rules.
 * Git never names a tracked file, whatever a rule says; none where git names none, and none for a folder no repository holds.
 * Git takes `-z` only with `--stdin`, which the runner cannot give, so the names go as arguments and come back a line each: a name git still quotes, one holding `"`, `\` or a control character, matches none and is not greyed.
 * Each goes as `./<name>`, since git reads a leading `:` as pathspec magic, which this command refuses for the whole call, and refuses `--literal-pathspecs` too.
 */
async function ignoredIn(dir: string, names: readonly string[]): Promise<Set<string>> {
  if (!names.length) return new Set();
  try {
    const out = await git(dir, ['-c', 'core.quotePath=false', 'check-ignore', '--', ...names.map((name) => `./${name}`)], IGNORED_CAP);
    return new Set(out.toString('utf8').split('\n').flatMap((line) => (line.startsWith('./') ? [line.slice(2)] : [])));
  } catch {
    // Git says nothing is ignored by ending with 1, and refuses a folder outside every repository; any failure, those included, greys nothing.
    return new Set();
  }
}
