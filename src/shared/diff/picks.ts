import { defaultUi } from '../config/defaults';
import type { EditorUi } from '../types';
import { DIFF_QUESTIONS, DIFF_VIEWS, EXPLORER_SCOPES, type DiffPicks, type DiffQuestion, type DiffView, type ExplorerLook, type ExplorerScope } from './types';

const isQuestion = (value: unknown): value is DiffQuestion => DIFF_QUESTIONS.includes(value as DiffQuestion);

const isScope = (value: unknown): value is ExplorerScope => EXPLORER_SCOPES.includes(value as ExplorerScope);

const isDiffView = (value: unknown): value is DiffView => DIFF_VIEWS.includes(value as DiffView);

/** How the Editor draws a diff, as kept: each pick that is not of its kind takes its default. */
export function editorUiOf(raw: unknown): EditorUi {
  const base = defaultUi().editor;
  const editor = isObject(raw) ? raw : {};
  const bool = (value: unknown, fallback: boolean): boolean => (typeof value === 'boolean' ? value : fallback);
  return { view: isDiffView(editor.view) ? editor.view : base.view, ignoreWs: bool(editor.ignoreWs, base.ignoreWs), changesOnly: bool(editor.changesOnly, base.changesOnly) };
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

type Folds = NonNullable<ExplorerLook['folds']>;

/** A look with each key that holds its default left out, as it is kept. */
function lookOf(question: DiffQuestion, scope: ExplorerScope, readHidden: boolean, folds: Folds): ExplorerLook {
  const set = Object.entries(folds).filter(([, each]) => Object.keys(each).length > 0);
  return { question, ...(scope === 'changed' ? {} : { scope }), ...(readHidden ? { readHidden: true as const } : {}), ...(set.length ? { folds: Object.fromEntries(set) } : {}) };
}

/** Picks with each key that holds its default left out: `last` the last pick, whose folds are not kept. */
function picksOf(last: ExplorerLook, roots: Record<string, DiffQuestion>, looks: Record<string, ExplorerLook>): DiffPicks {
  const pick = lookOf(last.question, scopeOf(last), last.readHidden === true, {});
  return { ...pick, ...(Object.keys(roots).length ? { roots } : {}), ...(Object.keys(looks).length ? { looks } : {}) };
}

/** The sound part of a look, or null when its question is not sound; a scope, a hiding or a fold that is not sound is the default. */
function soundLook(value: unknown): ExplorerLook | null {
  if (!isObject(value) || !isQuestion(value.question)) return null;
  const folds: Folds = {};
  if (isObject(value.folds)) {
    for (const scope of EXPLORER_SCOPES) {
      const kept = value.folds[scope];
      if (isObject(kept)) folds[scope] = Object.fromEntries(Object.entries(kept).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean'));
    }
  }
  return lookOf(value.question, isScope(value.scope) ? value.scope : 'changed', value.readHidden === true, folds);
}

/**
 * The sound part of an Explorer's kept picks, or null when its question is not sound: read tolerantly, as the rest of a panel's data is.
 * A checkout's own question or a session's look that is not sound is dropped, the rest kept; a scope, a hiding or a fold that is not sound is the default.
 * A file that also holds how a diff was drawn, as the panel kept it before the Editor drew diffs, keeps only its picks.
 * Main's rule, pure, so that the window's checks keep the picks the way main does.
 */
export function soundDiffPicks(value: unknown): DiffPicks | null {
  const last = soundLook(value);
  if (!last || !isObject(value)) return null;
  const roots = isObject(value.roots) ? Object.entries(value.roots).filter((entry): entry is [string, DiffQuestion] => isQuestion(entry[1])) : [];
  const looks = isObject(value.looks) ? Object.entries(value.looks).flatMap(([session, look]) => (soundLook(look) ? [[session, soundLook(look)!] as const] : [])) : [];
  return picksOf(last, Object.fromEntries(roots), Object.fromEntries(looks));
}

/** The question the checkout at `root` answers: its own, where it is set to one, else the picks' own. */
export const questionOf = (picks: DiffPicks, root: string): DiffQuestion => picks.roots?.[root] ?? picks.question;

/** What the Explorer lists. */
export const scopeOf = (picks: Omit<ExplorerLook, 'folds'>): ExplorerScope => picks.scope ?? 'changed';

/** Those of `roots` set to a question of their own. */
export const setOnTheirOwn = (picks: DiffPicks, roots: readonly string[]): string[] => roots.filter((root) => picks.roots?.[root] !== undefined);

/** How the Explorer looks beside session `session`: its own look, or, for a session without one or for none (empty), the last pick, nothing folded by hand. */
export function lookFor(picks: DiffPicks, session: string): ExplorerLook {
  return (session ? picks.looks?.[session] : undefined) ?? lookOf(picks.question, scopeOf(picks), picks.readHidden === true, {});
}

/** The picks in force beside session `session`: its look's question, scope and hiding in place of the last pick's, the checkouts' own questions as kept. */
export function picksFor(picks: DiffPicks, session: string): DiffPicks {
  const look = lookFor(picks, session);
  return picksOf(look, picks.roots ?? {}, picks.looks ?? {});
}

/** The folds of `scope` beside session `session`, by the list's key for each root and folder. */
export const foldsFor = (picks: DiffPicks, session: string, scope: ExplorerScope): Readonly<Record<string, boolean>> => lookFor(picks, session).folds?.[scope] ?? {};

/**
 * `picks` with session `session`'s look as `change` makes it, and with `picked` that look's question, scope and hiding also the last pick, which a session without a look starts from.
 * With no session (empty) only the last pick changes, and then only with `picked`.
 */
function changed(picks: DiffPicks, session: string, change: (look: ExplorerLook) => ExplorerLook, picked: boolean): DiffPicks {
  const look = change(lookFor(picks, session));
  const looks = session ? { ...picks.looks, [session]: lookOf(look.question, scopeOf(look), look.readHidden === true, look.folds ?? {}) } : (picks.looks ?? {});
  return picksOf(picked ? look : picks, picks.roots ?? {}, looks);
}

/** The picks with the looks of sessions `ids` forgotten. */
export function withoutLooks(picks: DiffPicks, ids: readonly string[]): DiffPicks {
  return picksOf(picks, picks.roots ?? {}, Object.fromEntries(Object.entries(picks.looks ?? {}).filter(([session]) => !ids.includes(session))));
}

/** The picks with session `session`'s look kept as it shows now, so a pick beside another session, which changes the last pick, leaves it as it is; with no session (empty), unchanged. */
export const withLookOf = (picks: DiffPicks, session: string): DiffPicks => changed(picks, session, (look) => look, false);

/** The picks with the checkout at `root` set to `question` on its own, or following the look's again for null. */
export function withRootQuestion(picks: DiffPicks, root: string, question: DiffQuestion | null): DiffPicks {
  const roots = Object.fromEntries(Object.entries(picks.roots ?? {}).filter(([each]) => each !== root));
  if (question !== null) roots[root] = question;
  return picksOf(picks, roots, picks.looks ?? {});
}

/** The picks with every checkout that follows the panel answering `question` beside session `session`; a checkout set on its own keeps its question. */
export const withQuestion = (picks: DiffPicks, session: string, question: DiffQuestion): DiffPicks => changed(picks, session, (look) => ({ ...look, question }), true);

/** The picks listing `scope` beside session `session`. */
export const withScope = (picks: DiffPicks, session: string, scope: ExplorerScope): DiffPicks => changed(picks, session, (look) => ({ ...look, scope: scope === 'changed' ? undefined : scope }), true);

/** The picks with the files the session only read left out of This session, or listed again, beside session `session`. */
export const withReadHidden = (picks: DiffPicks, session: string, readHidden: boolean): DiffPicks => changed(picks, session, (look) => ({ ...look, readHidden: readHidden ? true : undefined }), true);

/** The picks with `folds` as the roots and folders folded or opened by hand in `scope` beside session `session`; the last pick keeps no folds, so with no session nothing changes. */
export const withFolds = (picks: DiffPicks, session: string, scope: ExplorerScope, folds: Readonly<Record<string, boolean>>): DiffPicks => changed(picks, session, (look) => ({ ...look, folds: { ...look.folds, [scope]: { ...folds } } }), false);
