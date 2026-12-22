import { SORTS, sortNamed } from '../../../../shared/query/sorts';
import { nests } from '../../../../shared/views/view';
import type { SessionSummary } from '../../../../shared/types';
import { floatsOf, offeredBy, sectionsOf, type ShownSection } from '../../../rules/sectioned-view';
import { buildProjectTree, floatedFirst, withFinishedChildren, type ProjectTree } from '../../../rules/session-list';
import { entityKey } from '../../../rules/sessions';
import type { View } from '../../../state/app';
import { passesQuery } from '../../../state/filter-query';
import { listViewOf } from '../../../state/list-view';
import { queryFacts, queryFields, stateNotes, type QueryView } from '../../../state/query-facts';
import { finishedOnlyProjects, isFiltering, viewableSessions, visibleSessions } from '../../../state/views';
import { shownGroups, type GroupingView } from '../../../state/structure';

/**
 * THE LIST'S SHAPE (docs/architecture/session-list.md): what the sidebar's list draws, worked out from the store and the clock and nothing else, so a draw and the minute's look at whether the order moved cannot disagree about it.
 */

/** What the shape reads of the store. */
export type ShapeView = QueryView & Parameters<typeof passesQuery>[0] & View<'sessions' | 'activeProject' | 'needsYouTypes' | 'showingTicked' | 'listView' | 'listedViews' | 'filter' | 'finished' | 'pendingDeletes' | 'projectOrder' | 'views'> & GroupingView;

/**
 * What is ticked while it is on show, else the sessions in scope that the view shown holds (`listViewOf`) and that meet what is typed, with what the filter's count says, by project and group or flat in the view's order, what the view floats first in each (`floatsOf`), or under the view's sections, by the view's id for their folds.
 * Flat, `finished` says why there are no rows when every session in scope is finished and no filter is on, which a view by project says under each such project's heading.
 */
export type ListShape =
  | { ticked: SessionSummary[] }
  | ({ all: readonly SessionSummary[]; matches: number; total: number } & ({ tree: ProjectTree[] } | { recent: SessionSummary[]; finished: string | null } | { sections: ShownSection[]; view: string }));

export function listShape(view: ShapeView): ListShape {
  // What is ticked in place of the list, whatever the view, the filter or the project on show hides, flat and last worked on first, the filter set aside meanwhile.
  if (view.showingTicked !== null) {
    const showing = view.showingTicked;
    return { ticked: viewableSessions(view).filter((session) => showing.has(entityKey(session))).sort(SORTS.activity) };
  }
  // Include new sessions not yet written to disk (from their open tabs) so they appear in the list immediately, in the right project; they reconcile to the real entry once created.
  const all = visibleSessions(view);
  const { activeProject } = view;
  const shown = listViewOf(view);
  // Project scope applies everywhere, the finished view included.
  // It used to be exempt, from when finished was a rarely-visited global bin — but the scope is an explicit statement of what you are looking at, and one view quietly overriding it reads as a leak.
  // Switch to All to find a finished session whose project you have forgotten.
  const inScope = (list: readonly SessionSummary[]): SessionSummary[] => (activeProject ? list.filter((s) => s.repoRoot === activeProject) : [...list]);
  // What the view holds in scope, before what is typed: the total the filter's count compares with, so the count only ever compares a set with part of itself, and in Unfinished the total is the number the switcher shows.
  const held = shown === null ? [] : inScope(offeredBy(shown, viewableSessions(view), queryFields(view), queryFacts(view)));
  const total = held.length;
  const scoped = held.filter(passesQuery(view));
  // A view with sections draws them, each a session in the first whose query holds, `project:current` the project on show; a section shown only while one project is on show (`inProject`) is left out in All.
  if (shown?.sections !== undefined) {
    const sections = sectionsOf(shown, scoped, queryFields(view), queryFacts(view, Date.now(), activeProject), stateNotes(view)).filter((section) => !section.inProject || activeProject !== null);
    return { sections, view: shown.id, all, matches: scoped.length, total };
  }
  // A project whose sessions are all finished stays, empty and saying so, as it does in the switcher; a filter leaves it out, as it leaves out any project with no match, and a view holding its finished sessions, such as Finished, lists it with them.
  const listed = new Set(scoped.map((s) => s.repoRoot));
  const finishedOnly = new Map(isFiltering(view) ? [] : [...finishedOnlyProjects(view)].filter(([repoRoot]) => (!activeProject || repoRoot === activeProject) && !listed.has(repoRoot)));
  if (shown?.groupBy !== 'project') {
    // Nothing to list, and no filter: every session in scope is finished, the project on show's or in All every project's, which a flat list says in place of its rows, as one by project says it under each such project's heading.
    const finished = scoped.length === 0 && finishedOnly.size > 0 ? [...finishedOnly.values()].reduce((count, sessions) => count + sessions.length, 0) : null;
    const facts = queryFacts(view);
    const order = sortNamed(shown?.sort ?? 'activity');
    const sorted = scoped.sort((a, b) => order(a, b, facts));
    return { recent: shown === null ? sorted : floatedFirst(sorted, floatsOf(shown, queryFields(view), facts)), finished: finished === null ? null : allFinishedLine(finished), all, matches: scoped.length, total };
  }
  if (scoped.length === 0 && finishedOnly.size === 0) return { tree: [], all, matches: 0, total };
  // One section per repo, each holding its groups and then the sessions in no group.
  // Every ordering rule (groups first, what the view floats first inside its own section) lives in the pure builder.
  // While filtering, groups whose sessions all fell out are dropped rather than left as empty headings.
  const tree = buildProjectTree(scoped, shownGroups(view), floatsOf(shown, queryFields(view), queryFacts(view)), isFiltering(view), view.projectOrder, finishedOnly, all, nests(shown));
  if (!nests(shown)) return { tree, all, matches: scoped.length, total };
  // A parent's finished children the view's own query leaves out, for the line under it that says how many and shows them (decided 2026-12-02); a view that holds them leaves them to its rows and the filter, as any of its sessions.
  const inView = new Set(held.map(entityKey));
  const finishedChildren = viewableSessions(view).filter((s) => view.finished.has(entityKey(s)) && !inView.has(entityKey(s)));
  return { tree: withFinishedChildren(tree, shownGroups(view), finishedChildren, (s) => view.finished.get(entityKey(s)) ?? 0), all, matches: scoped.length, total };
}

/** The keys of the rows a shape draws, in the order it draws them: a project's groups' rows, then its loose rows (`reconcileProjectSections`), each set's or section's rows in turn, or a flat list's. */
export function keysOf(shape: ListShape): string[] {
  if ('ticked' in shape) return shape.ticked.map(entityKey);
  if ('recent' in shape) return shape.recent.map(entityKey);
  if ('sections' in shape) return shape.sections.flatMap((section) => section.rows.map(entityKey));
  return shape.tree.flatMap((project) => [...project.groups.flatMap((g) => g.sessions), ...project.loose].map(entityKey));
}

/** What is said where every session is finished: under a project's heading in a view by project, and in place of the list in a flat one, for the project on show or for All. */
export function allFinishedLine(count: number): string {
  return count === 1 ? 'Its only session is finished.' : `All ${count} sessions here are finished.`;
}
