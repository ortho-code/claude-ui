import type { DiffFile, DiffPicks } from '../../../../shared/diff/types';
import { questionOf } from '../../../../shared/diff/picks';
import type { SessionSummary } from '../../../../shared/types';
import { checkoutReads, type ChangesRead } from '../../checkout-reads';
import { explorerRoots, type ExplorerRoot, type NestedRepository } from './roots';

/** What one read of the Explorer's roots found. */
export interface RootsRead {
  /** The roots, in their order. */
  roots: ExplorerRoot[];
  /** Each root's read, by its path. */
  reads: Map<string, ChangesRead>;
  /** The checkout git named for the folder read; null where git refused it. */
  firstRoot: string | null;
  /** The read of that checkout, or of the folder where git refused it, which the toolbar and the note under the list speak of. */
  first: ChangesRead;
}

/**
 * Read the Explorer's roots in the folder `dir` for `picks`: the checkout `dir` is in and the repositories inside `dir`, then the other roots the session's record gives (`explorerRoots`), each for its own question, through the window's one set of checkout reads.
 * `session` gives that record as it is once the folder's read has landed.
 * `named` is the checkout git last named for `dir`, so a checkout set on its own is asked its own question at once; a read git refused names no checkout, and the repositories inside the folder are then its only roots.
 */
export async function readRoots(dir: string, named: string, picks: DiffPicks, session: () => SessionSummary | null): Promise<RootsRead> {
  const ask = (path: string): Promise<ChangesRead> => checkoutReads.read(path, questionOf(picks, path));
  const [firstRead, inside] = await Promise.all([checkoutReads.read(dir, questionOf(picks, named)), window.claudeUi.nestedRepositories(dir)]);
  const insideReads = await Promise.all(inside.map(ask));
  const reads = new Map(inside.map((path, at) => [path, insideReads[at]!]));
  const nested = inside.map((path): NestedRepository => ({ path, changed: filesOf(reads.get(path)).length > 0 }));
  // The whole checkout, whatever subfolder the panel looks in.
  const firstRoot = firstRead.kind === 'summary' ? firstRead.summary.root : null;
  const first = firstRoot && questionOf(picks, firstRoot) !== questionOf(picks, named) ? await ask(firstRoot) : firstRead;
  if (firstRoot) reads.set(firstRoot, first);
  const roots = explorerRoots(firstRoot, dir, session(), nested);
  const rest = roots.filter((root) => !reads.has(root.path));
  const restReads = await Promise.all(rest.map((root) => ask(root.path)));
  rest.forEach((root, at) => reads.set(root.path, restReads[at]!));
  return { roots, reads, firstRoot, first };
}

/** The files a read lists; none for one git refused, or none yet. */
export function filesOf(read: ChangesRead | undefined): readonly DiffFile[] {
  return read?.kind === 'summary' ? read.summary.files : [];
}
