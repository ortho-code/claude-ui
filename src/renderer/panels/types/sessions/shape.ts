import type { SessionSummary } from '../../../../shared/types';
import { recentOrder } from '../../../rules/recent';
import type { ShownSection } from '../../../rules/sectioned-view';
import { buildProjectTree, type ProjectTree } from '../../../rules/session-list';
import { entityKey } from '../../../rules/sessions';
import type { View } from '../../../state/app';
import { passesFilter } from '../../../state/filter-query';
import { finishedOnlyProjects, isFiltering, viewPool, visibleSessions } from '../../../state/views';
import { reviewInScope, type ReviewView } from './review';

/**
 * THE LIST'S SHAPE (docs/architecture/session-list.md): what the sidebar's list draws, worked out from the store and the clock and nothing else, so a draw and the minute's look at whether the order moved cannot disagree about it.
 */

/** What the shape reads of the store. */
export type ShapeView = ReviewView & Parameters<typeof passesFilter>[0] & View<'reviewing' | 'arrangement' | 'filter' | 'finished' | 'pendingDeletes' | 'groupState' | 'pinned' | 'projectOrder'>;

/**
 * The review's sets while it is open, else the sessions in scope that pass the filter, with what the filter's count says, by project and group or in Recent flat (`recentOrder`).
 * In Recent, `finished` says why there are no rows when every session in scope is finished and no filter is on, which Grouped says under each such project's heading.
 */
export type ListShape =
  | { review: ShownSection[] }
  | ({ all: readonly SessionSummary[]; matches: number; total: number } & ({ tree: ProjectTree[] } | { recent: SessionSummary[]; finished: string | null }));

export function listShape(view: ShapeView): ListShape {
  // The review in place of the projects (docs/architecture/session-list.md § The review): its sets in the switcher's scope, the filter set aside meanwhile.
  if (view.reviewing) return { review: reviewInScope(view) };
  // Include new sessions not yet written to disk (from their open tabs) so they appear in the list immediately, in the right project; they reconcile to the real entry once created.
  const all = visibleSessions(view);
  const { activeProject } = view;

  const filtered = all.filter(passesFilter(view));
  // Project scope applies everywhere, the finished view included.
  // It used to be exempt, from when finished was a rarely-visited global bin — but the scope is an explicit statement of what you are looking at, and one view quietly overriding it reads as a leak.
  // Switch to All to find a finished session whose project you have forgotten.
  const inScope = (list: SessionSummary[]): SessionSummary[] => (activeProject ? list.filter((s) => s.repoRoot === activeProject) : list);
  const scoped = inScope(filtered);
  // The total is the set the matches were taken from: the same project scope and the same view, finished or not, before the other filters.
  // So the count only ever compares a set with part of itself, and in the normal view the total is the number the switcher shows.
  const total = inScope(viewPool(all, view.filter.finished, view)).length;
  // A project whose sessions are all finished stays, empty and saying so, as it does in the switcher; a filter leaves it out, as it leaves out any project with no match, and the finished view lists it with its sessions.
  const finishedOnly = new Map(isFiltering(view) ? [] : [...finishedOnlyProjects(view)].filter(([repoRoot]) => !activeProject || repoRoot === activeProject));
  if (view.arrangement === 'recent') {
    // Nothing to list, and no filter: every session in scope is finished, the project on show's or in All every project's, which Recent says in place of its rows, as Grouped says it under each such project's heading.
    const finished = scoped.length === 0 && finishedOnly.size > 0 ? [...finishedOnly.values()].reduce((count, sessions) => count + sessions.length, 0) : null;
    return { recent: recentOrder(scoped), finished: finished === null ? null : allFinishedLine(finished), all, matches: scoped.length, total };
  }
  if (scoped.length === 0 && finishedOnly.size === 0) return { tree: [], all, matches: 0, total };
  // One section per repo, each holding its groups and then the sessions in no group.
  // Every ordering rule (groups first, pins floated inside their own section) lives in the pure builder.
  // While filtering, groups whose sessions all fell out are dropped rather than left as empty headings.
  return { tree: buildProjectTree(scoped, view.groupState, view.pinned, isFiltering(view), view.projectOrder, finishedOnly, all), all, matches: scoped.length, total };
}

/** The keys of the rows a shape draws, in the order it draws them: a project's groups' rows, then its loose rows (`reconcileProjectSections`), each set's rows in turn, or Recent's. */
export function keysOf(shape: ListShape): string[] {
  if ('review' in shape) return shape.review.flatMap((set) => set.rows.map(entityKey));
  if ('recent' in shape) return shape.recent.map(entityKey);
  return shape.tree.flatMap((project) => [...project.groups.flatMap((g) => g.sessions), ...project.loose].map(entityKey));
}

/** What is said where every session is finished: under a project's heading in Grouped, and in place of the list in Recent, for the project on show or for All. */
export function allFinishedLine(count: number): string {
  return count === 1 ? 'Its only session is finished.' : `All ${count} sessions here are finished.`;
}
