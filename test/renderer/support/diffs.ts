import type { DiffFile, DiffRow, DiffSummary, FileDiff, SessionFileDiff, SessionStart } from '@ortho-code/claude-ui-plugin-kit';
import { PROJECT } from './fixture';

// What main answers of git, in the shapes the fixture holds them, for any check that reads a checkout.

/** A summary as main reads one, with what a check does not name filled in: a base guessed from the remotes and no files. */
export const summary = (over: Partial<DiffSummary> = {}): DiffSummary => ({
  root: PROJECT,
  branch: 'feature',
  against: 'aaaaaaa',
  base: { ref: 'upstream/main', source: 'convention' },
  missing: null,
  files: [],
  untrackedLeftOut: 0,
  counts: { ahead: 2, behind: 0, unpushed: 1 },
  ...over,
});

/** A changed file, one line added unless a check says otherwise. */
export const file = (path: string, over: Partial<DiffFile> = {}): DiffFile => ({ path, from: null, status: 'M', added: 1, deleted: 0, binary: false, generated: false, ...over });

/**
 * A file's diff from lines as a unified diff writes them, ` ` kept, `-` removed, `+` added, each hunk starting at the old and new lines it names, and the file as it is on disk.
 * Line numbers count on from each hunk's start.
 */
export function fileDiff(path: string, hunks: { old: number; new: number; heading?: string; rows: string[] }[], lines: string[] | null = null): FileDiff {
  let oldEnd = 1;
  return {
    path,
    binary: false,
    mode: null,
    lines,
    hunks: hunks.map((hunk) => {
      let old = hunk.old;
      let now = hunk.new;
      const rows: DiffRow[] = hunk.rows.map((line) => {
        const text = line.slice(1);
        if (line.startsWith('-')) return { kind: 'del', old: old++, new: null, text };
        if (line.startsWith('+')) return { kind: 'add', old: null, new: now++, text };
        return { kind: 'context', old: old++, new: now++, text };
      });
      const gapBefore = hunk.old - oldEnd;
      oldEnd = old;
      return { oldStart: hunk.old, newStart: hunk.new, heading: hunk.heading ?? '', gapBefore, rows };
    }),
  };
}

/** What main reads of a file's changes since a session first changed it: `diff`'s hunks and lines, starting at `start`, on disk and not as it was then unless `over` says so. */
export const sessionFile = (diff: FileDiff, start: SessionStart, over: Partial<Pick<SessionFileDiff, 'gone' | 'identical'>> = {}): SessionFileDiff => ({ ...diff, start, gone: false, identical: false, ...over });
