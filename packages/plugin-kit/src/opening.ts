// What the app opens when something is pressed, and what it shows of it.

import type { DiffFile, DiffQuestion } from './diff.js';

/** Where in a file a link lands: a line, or a markdown heading by its GitHub-style anchor. */
export type Spot = { line: number } | { heading: string };

/** A page a link of session `session` opens, as the link names it (`opens.page`), shown from a file on disk. */
export interface PageRef {
  kind: 'page';
  session: string;
  url: string;
  title: string;
  seq: number | null;
  /** The absolute path of the file it is shown from. */
  source: string;
}

/** A file's comparison as a list of a checkout's changed files gives it: the checkout's root, the question the list was read for and the commit it was read against, and the files a step goes through, in the list's order, this one among them. */
export interface FileComparison {
  root: string;
  question: DiffQuestion;
  against: string;
  files: readonly StepFile[];
}

/** A file a step goes through: the checkout it is in, the question that checkout was read for and the commit it was read against, and the file. */
export interface StepFile {
  root: string;
  question: DiffQuestion;
  against: string;
  file: DiffFile;
}

/**
 * What the app opens when one is pressed anywhere: a file by its absolute path, a preview unless `keep`, with `spot` brought into sight, for `session`, or the session on show where it is null, and, from a list of a checkout's changed files, how that list compares it; a link's page; or a web address.
 * Whoever opens each kind is the opener registered for it.
 */
export type Openable = { kind: 'file'; path: string; keep: boolean; spot: Spot | null; session: string | null; diff?: FileComparison } | PageRef | { kind: 'url'; url: string };

/** The file the opener of files shows for the tab on show, as it says: its absolute path, and the root of the checkout it compares it within, null where it compares it within none. */
export interface ShownFile {
  path: string;
  root: string | null;
}

/** What main answers when the Editor asks for a link's page. */
export interface PageFrame {
  /** The address the frame loads the page from, which changes when the file does; null where there is none to load. */
  src: string | null;
  /** The file it is shown from is no longer on disk. */
  gone: boolean;
  /** The file was changed after its link was given, so the page may differ from the one at its address. */
  changed: boolean;
  /** A link of the session opens it in the Editor; false leaves the other fields false too. */
  linked: boolean;
}
