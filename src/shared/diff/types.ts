/**
 * What the Explorer is told about a checkout's changes, across the bridge.
 * Paths are relative to the checkout's root, as git prints them.
 */

/** What a diff is taken against: everything since the branch left its base, what no remote has yet, or what is not committed. */
export type DiffQuestion = 'since' | 'unpushed' | 'uncommitted';

export const DIFF_QUESTIONS: readonly DiffQuestion[] = ['since', 'unpushed', 'uncommitted'];

/** How a file's diff is drawn: split once the panel is wide enough and unified below that, or one of the two whatever the width. */
export type DiffView = 'fit' | 'split' | 'unified';

export const DIFF_VIEWS: readonly DiffView[] = ['fit', 'split', 'unified'];

/** How an Explorer looks: the question its checkouts answer unless set on their own, what it lists, and whether This session leaves out the files only read. */
export interface ExplorerLook {
  question: DiffQuestion;
  /** What it lists; the key is left out for Changed. */
  scope?: Exclude<ExplorerScope, 'changed'>;
  /** This session leaves out the files the session only read; the key is left out while it lists them. */
  readHidden?: true;
  /** The roots and folders folded or opened by hand, by the list's key for each, per scope, one not in it as it starts; the key is left out while none is. */
  folds?: Partial<Record<ExplorerScope, Record<string, boolean>>>;
}

/**
 * What an Explorer keeps of what was picked in it, in its own data file; how a file's diff is drawn is the Editor's (`EditorUi`).
 * Its own question, scope and hiding are the last ones picked beside any session, which a session with no look of its own starts from; it keeps no folds of its own.
 */
export interface DiffPicks extends Omit<ExplorerLook, 'folds'> {
  /** A question a checkout is set to on its own, by the checkout's root; a checkout not in it answers the look's question, and the key is left out while none is set. */
  roots?: Record<string, DiffQuestion>;
  /** How it looks beside each session it was looked at beside, by the session's id; the key is left out while there is none. */
  looks?: Record<string, ExplorerLook>;
}

/** What the Explorer lists: what git says changed in its checkouts, what the session on show read or changed, or every file, a folder at a time. */
export type ExplorerScope = 'changed' | 'session' | 'all';

export const EXPLORER_SCOPES: readonly ExplorerScope[] = ['changed', 'session', 'all'];

/** One entry of a folder, as All files lists it. */
export interface FolderEntry {
  name: string;
  /** A folder, or a link to one. */
  folder: boolean;
  /** Git ignores it, it is inside a folder git ignores, or it is git's own folder. */
  ignored: boolean;
  /** Where a symbolic link points, as it is written; null for anything else. */
  link: string | null;
}

/** A folder's entries, folders first and each kind by name, at most a cap of them with the rest counted in `more`; or why it could not be read. */
export type FolderListing = { kind: 'listed'; entries: FolderEntry[]; more: number } | { kind: 'failed'; error: string };

export const DEFAULT_DIFF_PICKS: DiffPicks = { question: 'since' };

/** Where the base of Since branched came from: a pick for this branch, the project's, or the convention's guess. */
export type BaseSource = 'branch' | 'project' | 'convention';

/** The bases kept for one project: its own, and one per branch, which wins over it. */
export interface DiffBases {
  project: string | null;
  branches: Record<string, string>;
}

export interface DiffBase {
  ref: string;
  source: BaseSource;
}

/** A base kept for a branch or a project, and whether it is gone, a ref that no longer resolves, which the next layer then stands in for. */
export interface KeptLayer {
  ref: string;
  gone: boolean;
}

/** Each layer a base can come from, whichever wins: the base kept for the branch a checkout has out, none for a detached one, the one kept for its project, and the convention's guess; null where a layer gives none. */
export interface BaseLayers {
  branch: KeptLayer | null;
  project: KeptLayer | null;
  guess: string | null;
}

export interface DiffFile {
  path: string;
  /** A rename's old path. */
  from: string | null;
  /** Git's letter: modified, added, deleted, renamed, or untracked. */
  status: 'M' | 'A' | 'D' | 'R' | 'U';
  added: number;
  deleted: number;
  binary: boolean;
  /** A lockfile by its name, or a file the repository marks `linguist-generated`. */
  generated: boolean;
}

/** The commit counts the header's menu shows beside each question; null where there is nothing to count against. */
export interface DiffCounts {
  /** Commits since the branch left its base. */
  ahead: number | null;
  /** Commits on the base the branch does not have. */
  behind: number | null;
  /** Commits on no remote. */
  unpushed: number;
}

export interface DiffSummary {
  /** The root of the checkout the diff covers, which the paths are relative to. */
  root: string;
  /** The branch the checkout has out; null for a detached HEAD. */
  branch: string | null;
  /** The commit the diff is taken against; null when Since branched has no base to measure from. */
  against: string | null;
  /** The base Since branched is measured from, whichever question this is; null when there is none. */
  base: DiffBase | null;
  /** A kept base that no longer resolves, which gave way to the next one; null when none did. */
  missing: string | null;
  files: DiffFile[];
  /** Untracked files past the cap, which are counted rather than listed. */
  untrackedLeftOut: number;
  counts: DiffCounts;
}

/** A summary, or what git said when it could not give one, in its own words. */
export type DiffSummaryRead = { kind: 'summary'; summary: DiffSummary } | { kind: 'failed'; error: string };

export interface DiffRow {
  kind: 'context' | 'add' | 'del';
  old: number | null;
  new: number | null;
  text: string;
  /** Character ranges of `text` that differ from the line it pairs with; absent for a row that pairs with none. */
  words?: [number, number][];
  /** Git's "No newline at end of file" names this row. */
  noEol?: true;
}

export interface DiffHunk {
  oldStart: number;
  newStart: number;
  /** Git's heading for the hunk, the line it names after the second `@@`; empty when it names none. */
  heading: string;
  /** Unchanged lines between the previous hunk, or the file's start, and this one. */
  gapBefore: number;
  rows: DiffRow[];
}

export interface FileDiff {
  path: string;
  hunks: DiffHunk[];
  binary: boolean;
  /** The file's mode before and after, as git's octal, where git prints a change of mode for a file that stays a file, renamed or not; null otherwise, as for a new, deleted or type-changed file. */
  mode: { from: string; to: string } | null;
  /** The file as it is on disk, line by line, which a fold draws its hidden lines from; null when it cannot be read or is past the cap. */
  lines: string[] | null;
}

/**
 * Where a session's changes to a file start: from nothing, since the session created it; from the text it had then, which Claude Code recorded; `unknown` where it did not record that text, so there is nothing to compare with; `unwritten` for a file the session never changed.
 */
export type SessionStart = 'created' | 'recorded' | 'unknown' | 'unwritten';

/** A file a session's file tools read or changed, as its transcript records them; a change made through a shell command is not recorded. */
export interface TouchedFile {
  /** Absolute. */
  path: string;
  /** Whether the session's first change that succeeded created the file or found it there; null for a file it only read. */
  wrote: 'created' | 'edited' | null;
  read: boolean;
  /** No longer a file on disk. */
  gone: boolean;
}

/** A file's changes since a session first changed it, with where they start; no hunks for `unknown` and `unwritten`, nor for a file that is `gone`. */
export interface SessionFileDiff extends FileDiff {
  start: SessionStart;
  /** The file is no longer on disk, so there is nothing to compare with. */
  gone: boolean;
  /** The file's text is the text it had then, whitespace included; false where there is nothing to compare with. */
  identical: boolean;
}

/** The checkout a path is in, and the path from its root. */
export interface PathCheckout {
  root: string;
  file: string;
}

export interface DiffCommit {
  sha: string;
  subject: string;
}

/** A branch the base can be set to; `isDefault` when its remote names it as its default branch, `local` for a branch of this repository rather than of a remote. */
export interface BaseCandidate {
  ref: string;
  isDefault: boolean;
  local: boolean;
}
