import { QUESTION_NAMES } from './questions';
import type { DiffQuestion, DiffSummary } from '@ortho-code/claude-ui-plugin-kit/app';
import type { ExplorerScope } from './picks';

/** What an empty list says while a read of its scope is under way. */
export const READING: Record<ExplorerScope, string> = {
  changed: 'Counting the changed files…',
  session: 'Reading what this session did…',
  all: 'Listing the files…',
};

/** What This session never lists, which the top of the scope's menu says, and the list's note while it lists nothing. */
export const SHELL_WRITES = 'A change made through a shell command is not listed.';

/** What Changed's list says in place of files, by question, when there are none. */
const NOTHING: Record<DiffQuestion, (summary: DiffSummary) => string> = {
  since: (summary) => `Nothing changed since ${summary.base?.ref ?? 'the base'}.`,
  unpushed: () => 'Nothing to push.',
  uncommitted: () => 'Nothing uncommitted.',
};

/** What Changed's list says in place of files when there are none and its checkouts answer different questions. */
const NOTHING_MIXED = 'Nothing changed for the questions picked.';

/** What Changed knows when it draws, which its note speaks of. */
export interface ChangedState {
  /** Why git refused the folder the panel looks in, as git said it; null otherwise. */
  failure: string | null;
  /** The summary of the checkout the panel looks in; null where its folder is no checkout. */
  summary: DiffSummary | null;
  /** The question that checkout answers. */
  question: DiffQuestion;
  /** Whether its checkouts answer different questions. */
  mixed: boolean;
  /** Whether no root lists a file the panel counts. */
  nothing: boolean;
}

/** The note under Changed's list, empty where it says nothing. */
export function changedNote({ failure, summary, question, mixed, nothing }: ChangedState): string {
  if (failure) return `Git could not read the changes here: ${failure.replace(/\.$/, '')}.`;
  if (!summary) return '';
  if (question === 'since' && !summary.base) return `No base to measure from: neither upstream nor origin has a default branch, or a develop, main or master branch, here. ${QUESTION_NAMES.unpushed} and ${QUESTION_NAMES.uncommitted} still work.`;
  if (!summary.files.length && nothing) return mixed ? NOTHING_MIXED : NOTHING[question](summary);
  return summary.untrackedLeftOut ? `And ${summary.untrackedLeftOut} more untracked files, not listed.` : '';
}

/** What This session knows when it draws, which its note speaks of. */
export interface SessionState {
  /** Why main could not say what the session touched; null otherwise. */
  failure: string | null;
  /** Whether it lists any file, read or changed. */
  any: boolean;
  readHidden: boolean;
  /** How many files it lists as changed. */
  changed: number;
}

/** The note under This session's list: why it lists nothing and what it never lists; with files listed, empty, since the scope's menu says what is never listed rather than a line under every list. */
export function sessionNote({ failure, any, readHidden, changed }: SessionState): string {
  if (failure) return `Could not read what this session did: ${failure.replace(/\.$/, '')}.`;
  if (!any) return `No file read or changed with claude's file tools yet. ${SHELL_WRITES}`;
  if (readHidden && changed === 0) return `No file changed with claude's file tools yet, and the files only read are hidden. ${SHELL_WRITES}`;
  return '';
}
