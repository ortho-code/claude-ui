import * as path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { helperEnv, logOnce } from './ties.js';

const execFileAsync = promisify(execFile);

interface RepoInfo {
  /** The main repo root. */
  repoRoot: string;
  /** The linked-worktree name, or '' for the main tree / a non-repo directory. */
  worktree: string;
  /** Whether the directory is inside a git repo. */
  isRepo: boolean;
}

// A cwd's repo layout is effectively stable, so cache it and never re-run git for the same path.
// The answer is kept from the moment it is asked: a caller may ask for hundreds of folders at once, many of them the same.
const repoCache = new Map<string, Promise<RepoInfo>>();

/** How long `git rev-parse` gets before a directory is treated as not a repo. */
const GIT_TIMEOUT_MS = 3000;

/**
 * Resolve which repo a directory belongs to, and whether it is a linked git worktree.
 * `--show-toplevel` is the directory's own working-tree root; `--git-common-dir` is the main repo's `.git`, so its parent is the main repo root.
 * A worktree's toplevel differs from that.
 */
export function resolveRepo(cwd: string): Promise<RepoInfo> {
  let info = repoCache.get(cwd);
  if (!info) {
    info = askRepo(cwd);
    repoCache.set(cwd, info);
  }
  return info;
}

async function askRepo(cwd: string): Promise<RepoInfo> {
  let info: RepoInfo = { repoRoot: cwd, worktree: '', isRepo: false };
  try {
    const { stdout } = await execFileAsync(
      'git',
      ['-C', cwd, 'rev-parse', '--path-format=absolute', '--show-toplevel', '--git-common-dir'],
      { timeout: GIT_TIMEOUT_MS, env: helperEnv() },
    );
    const [toplevel, commonDir] = stdout.trim().split('\n');
    if (toplevel && commonDir) {
      const mainRoot = path.basename(commonDir) === '.git' ? path.dirname(commonDir) : toplevel;
      info = {
        repoRoot: mainRoot || cwd,
        worktree: toplevel !== mainRoot ? path.basename(toplevel) : '',
        isRepo: true,
      };
    }
  } catch (error) {
    // Not a git repo, git missing, or the directory is gone: fall through to the path fallback.
    // Two of those are worth a line, because the answer is cached for the rest of the run: git itself missing, and git too slow to answer, which files a real repo as none.
    // MEASURED: with `-C`, a gone directory is git's own exit 128 like any non-repo, so ENOENT is only ever the binary; a timeout sets `killed`.
    const failed = error as NodeJS.ErrnoException & { killed?: boolean };
    if (failed.code === 'ENOENT') logOnce('warn', 'sessions', 'git not found on PATH: no session is recognised as being in a repo or a worktree');
    else if (failed.killed) logOnce('warn', 'sessions', `git took over ${(GIT_TIMEOUT_MS / 1000).toFixed(1)} s in ${cwd}: treated as not a repo until a restart`);
  }
  // When git can't tell us it's a worktree (most importantly, when the worktree directory was removed), recognize the `claude -w` layout: <repo>/.claude/worktrees/<name>.
  // That path only exists inside a repo, so it's a repo even though git couldn't answer.
  if (!info.worktree) {
    const match = cwd.match(/^(.*)\/\.claude\/worktrees\/([^/]+)/);
    if (match) info = { repoRoot: match[1]!, worktree: match[2]!, isRepo: true };
  }
  return info;
}
