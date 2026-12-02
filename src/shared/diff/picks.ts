import { DIFF_QUESTIONS, DIFF_VIEWS, type DiffPicks, type DiffQuestion, type DiffView, type ExplorerScope } from './types';

const isQuestion = (value: unknown): value is DiffQuestion => DIFF_QUESTIONS.includes(value as DiffQuestion);

export const isDiffView = (value: unknown): value is DiffView => DIFF_VIEWS.includes(value as DiffView);

/** Picks with each key that holds its default left out, as they are kept. */
function picksOf(question: DiffQuestion, roots: Record<string, DiffQuestion>, scope: ExplorerScope, readHidden: boolean): DiffPicks {
  return { question, ...(Object.keys(roots).length ? { roots } : {}), ...(scope === 'session' ? { scope } : {}), ...(readHidden ? { readHidden: true as const } : {}) };
}

/** What `picks` say, every key given. */
const partsOf = (picks: DiffPicks): [DiffQuestion, Record<string, DiffQuestion>, ExplorerScope, boolean] => [picks.question, picks.roots ?? {}, scopeOf(picks), picks.readHidden === true];

/**
 * The sound part of an Explorer's kept picks, or null when its question is not sound: read tolerantly, as the rest of a panel's data is.
 * A checkout's own question that is not sound is dropped, the rest kept; a scope or a hiding that is not sound is the default.
 * A file that also holds how a diff was drawn, as the panel kept it before the Editor drew diffs, keeps only its picks.
 * Main's rule, pure, so that the window's checks keep the picks the way main does.
 */
export function soundDiffPicks(value: unknown): DiffPicks | null {
  if (typeof value !== 'object' || value === null) return null;
  const { question, roots, scope, readHidden } = value as { question?: unknown; roots?: unknown; scope?: unknown; readHidden?: unknown };
  if (!isQuestion(question)) return null;
  const own = typeof roots === 'object' && roots !== null ? Object.entries(roots).filter((entry): entry is [string, DiffQuestion] => isQuestion(entry[1])) : [];
  return picksOf(question, Object.fromEntries(own), scope === 'session' ? 'session' : 'changed', readHidden === true);
}

/** The question the checkout at `root` answers: its own, where it is set to one, else the panel's. */
export const questionOf = (picks: DiffPicks, root: string): DiffQuestion => picks.roots?.[root] ?? picks.question;

/** What the Explorer lists. */
export const scopeOf = (picks: DiffPicks): ExplorerScope => picks.scope ?? 'changed';

/** Those of `roots` set to a question of their own, the panel's own question included. */
export const setOnTheirOwn = (picks: DiffPicks, roots: readonly string[]): string[] => roots.filter((root) => picks.roots?.[root] !== undefined);

/** The picks with the checkout at `root` set to `question` on its own, or following the panel again for null. */
export function withRootQuestion(picks: DiffPicks, root: string, question: DiffQuestion | null): DiffPicks {
  const [panel, kept, scope, readHidden] = partsOf(picks);
  const roots = Object.fromEntries(Object.entries(kept).filter(([each]) => each !== root));
  if (question !== null) roots[root] = question;
  return picksOf(panel, roots, scope, readHidden);
}

/** The picks with every checkout answering `question`, those set on their own included. */
export function withQuestion(picks: DiffPicks, question: DiffQuestion): DiffPicks {
  const [, , scope, readHidden] = partsOf(picks);
  return picksOf(question, {}, scope, readHidden);
}

/** The picks listing `scope`. */
export function withScope(picks: DiffPicks, scope: ExplorerScope): DiffPicks {
  const [question, roots, , readHidden] = partsOf(picks);
  return picksOf(question, roots, scope, readHidden);
}

/** The picks with the files the session only read left out of This session, or listed again. */
export function withReadHidden(picks: DiffPicks, readHidden: boolean): DiffPicks {
  const [question, roots, scope] = partsOf(picks);
  return picksOf(question, roots, scope, readHidden);
}
