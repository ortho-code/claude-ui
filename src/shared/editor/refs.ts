import type { DiffFile, DiffQuestion } from '../diff/types';

/** A file opened in the Editor, and what it is compared with: a file of a checkout, against a commit, or any other file, against the text it had when a session first changed it. */
export type FileRef = CheckoutFileRef | SessionFileRef;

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

/** A file a tab steps through: the checkout it is in, the question that checkout was read for and the commit it was read against, and the file. */
export interface StepFile {
  root: string;
  question: DiffQuestion;
  against: string;
  file: DiffFile;
}

/** The absolute path of the file `ref` shows. */
export const pathOf = (ref: FileRef): string => (ref.kind === 'checkout' ? `${ref.root}/${ref.file.path}` : ref.path);

/** A file's tab is one per file, whatever it is compared with. */
export const keyOf = (ref: FileRef): string => `file:${pathOf(ref)}`;
