import type { UiState } from '../../../../shared/types';
import { store, type StoredView, type View } from '../../../state/app';
import { forgetLastQuery } from '../../../state/filter-query';
import { isFiltering } from '../../../state/views';
import { restoreFilter } from './filter';
import { container } from './drawn';
import { shownGroups, type GroupingView } from '../../../state/structure';

/**
 * The sidebar's part of the view kept for the next launch — the filter, the folds, the help's fold and the list's scroll — in the shape `UiState` stores it, and putting it back.
 * The window's saving (view-saving.ts) composes it with the layout tree's part, so `meta.json` keeps the one shape it has.
 */

/** The sidebar's fields of the stored view, as they are now. */
export function sidebarSnapshot(view: StoredView = store.get()): Omit<UiState, 'sidebarWidth' | 'panelState' | 'tabBarExpanded' | 'editor'> {
  const { folds } = view;
  return {
    // The search as typed, not the trimmed and lowercased text it matches: what is restored has to be what was typed.
    ...view.filter,
    queryHelpOpen: view.queryHelpOpen,
    collapsedProjects: [...folds.projects],
    collapsedGroups: [...folds.groups],
    collapsedParents: [...folds.parents],
    filterCollapsedProjects: [...folds.filterProjects],
    filterCollapsedGroups: [...folds.filterGroups],
    filterCollapsedParents: [...folds.filterParents],
    scrollTop: container.scrollTop,
  };
}

/**
 * Put the sidebar back as it was stored: the filter's controls now (`restoreFilter`), and hand back the view the start-up read sets in the store with the listing, and the scroll to apply once there is a list to scroll.
 * A deleted group's fold comes back too, and goes once the groups have been read at start-up (`forgetDeletedGroupFolds`), as does the fold of a session no longer a parent.
 */
export async function restoreSidebar(state: UiState): Promise<{ scrollTop: number; view: Omit<StoredView, 'tabBarExpanded'> }> {
  const filter = await restoreFilter(state);
  // A stored query that does not read shows nothing until it does, rather than whatever the empty filter of the launch drew.
  forgetLastQuery();
  // The folds made under a filter apply only while it is on, so a filter stored off leaves them behind.
  const underFilter = isFiltering({ filter });
  const view: Omit<StoredView, 'tabBarExpanded'> = {
    filter,
    folds: {
      projects: new Set(state.collapsedProjects),
      groups: new Set(state.collapsedGroups),
      parents: new Set(state.collapsedParents),
      filterProjects: new Set(underFilter ? state.filterCollapsedProjects : []),
      filterGroups: new Set(underFilter ? state.filterCollapsedGroups : []),
      filterParents: new Set(underFilter ? state.filterCollapsedParents : []),
    },
    queryHelpOpen: state.queryHelpOpen,
  };
  return { scrollTop: state.scrollTop, view };
}

/** Put the list back where it was scrolled, once start-up has drawn the rows there are to scroll (`restoreSidebar` hands the offset back for that). */
export function restoreListScroll(scrollTop: number): void {
  container.scrollTop = scrollTop;
}

/** Call `persist` on every scroll of the list: the store does not hold the scroll, so nothing else tells the saving it moved. */
export function followListScroll(persist: () => void): void {
  container.addEventListener('scroll', persist);
}

/**
 * A project keeps its fold even while it has no sessions to show (same reasoning as the project order), but a DELETED group is gone for good, and so is the fold of a session no longer a parent, both dropped at the next start-up.
 * The folds come back with the groups' first read, so the list's first draw is already the one you left; a fold of a group that is gone draws nothing meanwhile.
 */
export function forgetDeletedGroupFolds(view: View<'folds'> & GroupingView): void {
  const { folds } = view;
  const groupState = shownGroups(view);
  const live = new Set(groupState.groups.map((g) => g.id));
  const alive = (ids: ReadonlySet<string>): ReadonlySet<string> => new Set([...ids].filter((id) => live.has(id)));
  const parents = new Set(groupState.parents);
  const parentAlive = (ids: ReadonlySet<string>): ReadonlySet<string> => new Set([...ids].filter((id) => parents.has(id)));
  store.set({ folds: { ...folds, groups: alive(folds.groups), filterGroups: alive(folds.filterGroups), parents: parentAlive(folds.parents), filterParents: parentAlive(folds.filterParents) } });
}
