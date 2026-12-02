import { store, type Folds, type View } from './app';
import { isFiltering } from './views';

/**
 * The folds both of the sidebar's surfaces write: the session list's headings, collapse-all and reveals, and the switcher opening a project as it is chosen.
 * Which of the two sides of `Folds`, the stored folds or a filter's own, is in play is decided here, once, so a read and a write can never take different sides.
 */

/**
 * The fold sets in play right now: the transient pair while filtering, the stored pair otherwise (`Folds`).
 * Every read and every write goes through these, so the two can never be mixed up.
 */
export function foldedProjects(view: View<'filter' | 'folds'> = store.get()): ReadonlySet<string> {
  return isFiltering(view) ? view.folds.filterProjects : view.folds.projects;
}
export function foldedGroups(view: View<'filter' | 'folds'> = store.get()): ReadonlySet<string> {
  return isFiltering(view) ? view.folds.filterGroups : view.folds.groups;
}
export function foldedParents(view: View<'filter' | 'folds'> = store.get()): ReadonlySet<string> {
  return isFiltering(view) ? view.folds.filterParents : view.folds.parents;
}

/** A kind of fold: a project's section, a group's, or a parent's children. */
export type FoldKind = 'projects' | 'groups' | 'parents';

const FILTER_FIELD = { projects: 'filterProjects', groups: 'filterGroups', parents: 'filterParents' } as const;

/** The fold set of one kind in play right now. */
export function foldedOf(kind: FoldKind, view: View<'filter' | 'folds'> = store.get()): ReadonlySet<string> {
  return view.folds[isFiltering(view) ? FILTER_FIELD[kind] : kind];
}

/** The folds with `keys` of one kind folded, or opened, on the side in play. */
export function foldsWith(view: View<'filter' | 'folds'>, kind: FoldKind, keys: Iterable<string>, folded: boolean): Folds {
  const field: keyof Folds = isFiltering(view) ? FILTER_FIELD[kind] : kind;
  const next = new Set(view.folds[field]);
  for (const key of keys) {
    if (folded) next.add(key);
    else next.delete(key);
  }
  return { ...view.folds, [field]: next };
}
