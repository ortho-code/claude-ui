import type { DiffFile, DiffQuestion } from '../diff/types';

/** What a tab of the Editor shows: a file of a checkout, against a commit; any other file, against the text it had when a session first changed it; or a page a link of a session opens in the Editor, from the file it is shown from. */
export type FileRef = CheckoutFileRef | SessionFileRef | PageRef;

/** Where in a file a link lands: a line, or a markdown heading by its GitHub-style anchor. */
export type Spot = { line: number } | { heading: string };

/** A file of a checkout, compared with the commit a question names. */
export interface CheckoutFileRef {
  kind: 'checkout';
  /** The checkout's root, which `file.path` is from. */
  root: string;
  file: DiffFile;
  /** The question its diff answers and the commit the opener read it against. */
  diff: { question: DiffQuestion; against: string };
  /** The files its previous and next file step through, in the opener's order, this one among them, each with its own checkout, so a step can cross from one checkout into the next. */
  files: readonly StepFile[];
}

/** A file git has nothing to compare with, by its absolute path, compared with the text it had when session `session` first changed it. */
export interface SessionFileRef {
  kind: 'session';
  session: string;
  path: string;
}

/** A page a link of session `session` opens in the Editor, as the link names it (`opens.editor`), shown from a file on disk. */
export interface PageRef {
  kind: 'page';
  session: string;
  url: string;
  title: string;
  seq: number | null;
  /** The absolute path of the file it is shown from. */
  source: string;
}

/** A file a tab steps through: the checkout it is in, the question that checkout was read for and the commit it was read against, and the file. */
export interface StepFile {
  root: string;
  question: DiffQuestion;
  against: string;
  file: DiffFile;
}

/** The absolute path of the file `ref` shows. */
export const pathOf = (ref: FileRef): string => (ref.kind === 'checkout' ? `${ref.root}/${ref.file.path}` : ref.kind === 'page' ? ref.source : ref.path);

/** A file's tab is one per file, whatever it is compared with; a page's is one per page, apart from its file's. */
export const keyOf = (ref: FileRef): string => (ref.kind === 'page' ? `page:${ref.url}` : `file:${pathOf(ref)}`);

/** What a tab is called: a file by its name, a page by its title and version. */
export const tabNameOf = (ref: FileRef): string => (ref.kind === 'page' ? pageName(ref) : pathOf(ref).slice(pathOf(ref).lastIndexOf('/') + 1));

/** What a tab's tooltip says it shows: a file by its path, a page by its address and the file it is shown from. */
export const tabTooltipOf = (ref: FileRef): string => (ref.kind === 'page' ? `${ref.url}\nShown from ${ref.source}` : pathOf(ref));

/** A page by its title, and its version number where its link gives one. */
const pageName = (page: { title: string; seq: number | null }): string => (page.seq === null ? page.title : `${page.title} · v${page.seq}`);
