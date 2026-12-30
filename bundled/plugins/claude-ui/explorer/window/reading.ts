import { reads as explorerReads } from './reads';
import { app } from './app';
import { explorerRoots, type ExplorerRoot, type NestedRepository } from './roots';
import type { ChangesRead, DiffFile, DiffQuestion, DiffSummary, SessionInfo, TouchedFile } from '@ortho-code/claude-ui-plugin-kit/app';
import { questionOf, scopeOf, type DiffPicks, type ExplorerScope } from './picks';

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
 * Read the Explorer's roots in the folder `dir` for `picks`: the checkout `dir` is in and the repositories inside `dir`, then the other roots the session's record gives (`explorerRoots`), each for its own question, through the app's one set of checkout reads.
 * `session` gives that record as it is when it is asked: at the start, for the checkouts read early, and again once the folder's read has landed.
 * `named` is the checkout git last named for `dir`, so a checkout set on its own is asked its own question at once; a read git refused names no checkout, and the repositories inside the folder are then its only roots.
 * The repositories inside `dir` are the ones its last scan found; a folder never scanned is read without them while a scan starts, and `repositoriesFound` says when to read again.
 */
export async function readRoots(dir: string, named: string, picks: DiffPicks, session: () => SessionInfo | null): Promise<RootsRead> {
  const early = new Map(earlyRoots(dir, session()).map((path) => [path, app().checkouts.read(path, questionOf(picks, path))]));
  for (const read of early.values()) void read.catch(() => undefined);
  const ask = (path: string): Promise<ChangesRead> => early.get(path) ?? app().checkouts.read(path, questionOf(picks, path));
  const [firstRead, inside] = await Promise.all([app().checkouts.read(dir, questionOf(picks, named)), insideOf(dir)]);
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

/**
 * The roots of `session`'s record a read of the folder `dir` can ask beside the folder's own read rather than after it: its checkouts and its repository's main checkout, while `dir` is inside that repository, since outside it they are no roots; the one holding `dir` left out, which the folder's read answers for.
 */
function earlyRoots(dir: string, session: SessionInfo | null): string[] {
  if (!session?.isRepo || !within(dir, session.repoRoot)) return [];
  const paths = [...new Set([...session.checkouts.filter((each) => !each.gone).map((each) => each.root), session.repoRoot])];
  const holding = paths.filter((path) => within(dir, path)).reduce((deepest, path) => (path.length > deepest.length ? path : deepest), '');
  return paths.filter((path) => path !== holding);
}

/** The repositories inside `dir` its last scan found, starting one where none has ended; none where the ask fails. */
async function insideOf(dir: string): Promise<string[]> {
  const known = await explorerReads.knownRepositories(dir).catch(() => null);
  if (known === null) void explorerReads.findRepositories(dir);
  return known ?? [];
}

/** Whether `path` is the folder `folder` or inside it. */
const within = (path: string, folder: string): boolean => path === folder || path.startsWith(`${folder}/`);

/** Whether `drawn` answers what `picks` ask: read for their scope, and each root for the question it answers now. */
export function fits(drawn: Drawn, picks: DiffPicks): boolean {
  return drawn.scope === scopeOf(picks) && drawn.roots.every((root) => drawn.readFor.get(root.path) === questionOf(picks, root.path));
}

/** What a read of the Explorer drew for one session, which a switch back to that session draws again at once while it reads again. */
export interface Drawn {
  /** The scope it was read for. */
  scope: ExplorerScope;
  roots: ExplorerRoot[];
  reads: Map<string, ChangesRead>;
  /** The question each root's read answers, by its path. */
  readFor: Map<string, DiffQuestion>;
  /** The checkout the read looked in, or the folder, where that is no checkout. */
  dir: string;
  /** The folder the read asked about and the checkout git answered for. */
  answered: { dir: string; root: string } | null;
  /** The summary of the checkout it looked in, which the toolbar and the note under the list speak of. */
  summary: DiffSummary | null;
  /** Why git refused the folder, said where nothing inside it is a repository either; null otherwise. */
  failure: string | null;
  /** What the session touched, or why main could not say; null where the read was not for This session. */
  touched: TouchedFile[] | string | null;
}

/** How many sessions' lists are kept for a switch back: more than the tabs anyone keeps open, few enough that the lists of sessions long left go. */
const KEPT_LISTS = 20;

/** The last list read for each session, those of the sessions read most recently kept. */
export class LastDrawn {
  private readonly drawn = new Map<string, Drawn>();

  get(session: string): Drawn | undefined {
    return this.drawn.get(session);
  }

  set(session: string, drawn: Drawn): void {
    this.drawn.delete(session);
    this.drawn.set(session, drawn);
    for (const oldest of this.drawn.keys()) {
      if (this.drawn.size <= KEPT_LISTS) break;
      this.drawn.delete(oldest);
    }
  }
}

/** The files a read lists; none for one git refused, or none yet. */
export function filesOf(read: ChangesRead | undefined): readonly DiffFile[] {
  return read?.kind === 'summary' ? read.summary.files : [];
}
