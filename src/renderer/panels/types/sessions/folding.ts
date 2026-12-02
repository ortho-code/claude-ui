import { setFolded } from '../../../ui/card';
import { fromMarkup } from '../../../ui/dom';
import { store, type View } from '../../../state/app';
import { foldedGroups, foldedOf, foldedParents, foldedProjects, foldsWith, type FoldKind } from '../../../state/folds';
import { listViewOf } from '../../../state/list-view';
import { unavailable } from '../../../ui/unavailable';
import { drawCollapseAll } from '../../../ui/collapse-all';
import { finishedLines, groupSections, projectSections, renderedSections, sidebarRows } from './drawn';
import './folding.css';

/**
 * THE SESSION LIST'S FOLDS: a heading's fold, the reveals' unfold, collapse-all, and the sections on screen folded as the folds say, for each draw and for each change of the folds (`foldsFollow`, which the list registers in `watchList`).
 * Every fold is a write of the store's `folds`, and only `applyFolds` draws one, so nothing that folds needs to draw the list.
 */

/** Collapse-all, built here and placed by the sidebar (index.ts) in its header. */
export const collapseToggle = fromMarkup(`<button id="collapse-toggle" class="icon-btn large" data-tooltip="Collapse all" aria-label="Collapse all"></button>`, HTMLButtonElement);

/**
 * Open a folded project, group or parent's children, for a reveal or a jump, which then measure where it is.
 * The folds' watcher opens it as it is told (`foldsFollow`), so neither may run inside a batch, which would tell it only afterwards.
 */
export function unfold(kind: FoldKind, key: string): void {
  const state = store.get();
  if (foldedOf(kind, state).has(key)) store.set({ folds: foldsWith(state, kind, [key], false) });
}

/**
 * Fold or unfold a section: the folds' watcher hides its rows and turns its caret in place (`foldsFollow`), and saving follows the folds.
 * Neither heading's click draws the list — no flicker, no scroll jump.
 */
export function toggleFold(kind: FoldKind, key: string): void {
  const state = store.get();
  const collapsed = !foldedOf(kind, state).has(key);
  store.set({ folds: foldsWith(state, kind, [key], collapsed) });
}

/** Fold or open every section on screen as the folds in play say: for each draw, and for each change of the folds (`foldsFollow`). */
export function applyFolds(view: View<'folds' | 'filter' | 'activeProject'>): void {
  const { activeProject } = view;
  for (const [repoRoot, els] of projectSections.entries()) {
    // While filtering, the filter's own folds are in play, which every change you make to the filter clears, so a fold made for one filter never hides the results of another; your own folds wait untouched underneath (`Folds`).
    const collapsed = activeProject === null && foldedProjects(view).has(repoRoot);
    els.section.classList.toggle('collapsed', collapsed);
    // A project view can't collapse its one project, so it shows no caret and no clickable styling.
    els.section.classList.toggle('no-collapse', activeProject !== null);
    els.caret.hidden = activeProject !== null;
    setFolded(els.caret, collapsed);
  }
  for (const [id, els] of groupSections.entries()) {
    const collapsed = foldedGroups(view).has(id);
    els.section.classList.toggle('collapsed', collapsed);
    setFolded(els.caret, collapsed);
  }
  // A parent's children are rows of its group, so its fold hides those rows rather than a section of its own.
  for (const [parent, children] of renderedSections.parents) {
    const collapsed = foldedParents(view).has(parent);
    sidebarRows.rows.find(parent)?.classList.toggle('children-folded', collapsed);
    for (const child of children) sidebarRows.rows.find(child)?.classList.toggle('folded-away', collapsed);
    finishedLines.get(parent)?.classList.toggle('folded-away', collapsed);
  }
}

/** A parent's hub folds its children on a press, while it has some drawn under it (`showNesting`); otherwise the press is the row's. */
export function foldChildrenOnPress(hub: HTMLElement, key: string): void {
  hub.addEventListener('click', (event) => {
    if (!hub.classList.contains('foldable')) return;
    event.stopPropagation();
    toggleFold('parents', key);
  });
}

/**
 * The folds changed: every section on screen folds or opens in place (`applyFolds`), and collapse-all says what it will do now.
 * Not the list: a fold hides rows that are already drawn, and drawing them all again would cost a heading's click its stillness.
 */
export function foldsFollow(view: View<'folds' | 'filter' | 'activeProject' | 'listView' | 'listedViews' | 'views'>): void {
  applyFolds(view);
  updateCollapseToggle(view);
}

// What the button folds depends on the view.
// In All it folds the project sections (keyed on projects alone: with every project shut its groups are out of sight anyway).
// In a single-project view folding the one project you asked to look at is pointless, so it folds THAT project's groups instead.
function collapseScope(view: View<'activeProject' | 'filter' | 'folds'>): { kind: 'projects' | 'groups'; ids: string[]; collapsed: ReadonlySet<string> } {
  return view.activeProject === null
    ? { kind: 'projects', ids: renderedSections.projects, collapsed: foldedProjects(view) }
    : { kind: 'groups', ids: renderedSections.groups, collapsed: foldedGroups(view) };
}

// Everything in scope folded away already?
// Then the button offers the way back instead.
function allSectionsCollapsed(view: View<'activeProject' | 'filter' | 'folds'>): boolean {
  const { ids, collapsed } = collapseScope(view);
  return ids.length > 0 && ids.every((id) => collapsed.has(id));
}

export function updateCollapseToggle(view: View<'activeProject' | 'filter' | 'folds' | 'listView' | 'listedViews' | 'views'>): void {
  // Under a filter it folds the filter's own view, as a heading's click does (`foldsWith`).
  // With nothing on screen to fold it is unavailable rather than hidden, since a control vanishing as you type reads worse than one plainly unavailable; a view not by project draws no project or group to fold, and leaves the folds as they are for one that does.
  const { kind, ids } = collapseScope(view);
  const shown = listViewOf(view);
  const byView = shown === null || shown.groupBy === 'project' ? null : shown.sections !== undefined ? `${shown.name}'s sections fold from their own headings.` : `${shown.name} has no projects or groups to fold.`;
  const nothing = byView ?? (kind === 'projects' ? 'No projects to collapse.' : 'No groups in this project to collapse.');
  drawCollapseAll(collapseToggle, allSectionsCollapsed(view), ids.length === 0 ? nothing : null);
}

// Collapsing takes the groups with it, so expanding a project afterwards shows its group headings rather than dumping every row back at once — two levels of overview instead of one.
collapseToggle.addEventListener('click', () => {
  if (unavailable(collapseToggle)) return;
  const state = store.get();
  const { kind, ids } = collapseScope(state);
  const expanding = allSectionsCollapsed(state);
  let folds = foldsWith(state, kind, ids, !expanding);
  // In the All view a project's groups fold along with it, so expanding one afterwards shows its group headings rather than dumping every row back.
  // In a project view the groups ARE the scope already.
  if (state.activeProject === null) {
    const next = { ...state, folds };
    folds = expanding ? foldsWith(next, 'groups', foldedGroups(next), false) : foldsWith(next, 'groups', renderedSections.groups, true);
  }
  store.set({ folds });
});
