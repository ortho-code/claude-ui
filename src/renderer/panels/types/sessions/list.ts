import { placeChildren } from '../../../ui/keyed';
import { inBatches, placeRows } from './placing';
import { groupJumpTargets, type ProjectTree } from '../../../rules/session-list';
import { entityKey, projectGoneReason, READING_SESSIONS, structuralSignature } from '../../../rules/sessions';
import { markProjectGone } from '../../../status/project-gone';
import { onMinute } from '../../../ui/moments';
import { sameOrder, store, type SessionRun, type View } from '../../../state/app';
import { mutedNeedsYou, projName, STATUS_SLICES, statusChanges, strengthNow, tabDotChanges, visibleSessions, type StatusView } from '../../../state/views';
import { applyStatus } from '../../../status/status-dot';
import { folderIcon } from '../../../ui/svg';
import { setUnavailable } from '../../../ui/unavailable';
import { container, groupSections, jumpTrees, projectFacts, projectSections, renderedSections, sidebarRows, type FlatSection } from './drawn';
import { drawFlat, sectionsDrawn, sidebarLead, tickedLead, type FlatLead } from './flat';
import { updateFilterStatus } from './filter';
import { queryReads } from '../../../state/filter-query';
import { showBulk } from './bulk';
import { applyFolds, foldsFollow, updateCollapseToggle } from './folding';
import { createGroupSection, createProjectSection } from './headings';
import { allFinishedLine, keysOf, listShape } from './shape';
import { syncStickyOffsetSoon } from './reveal';
import { drawRow, markTabs, ROW_SLICES, showNesting, showTabMarks, updateRow, type RowView } from './rows';
import { withFinishedLines } from './finished-children';
import './list.css';

/**
 * The sidebar's session list, drawn: a section per project holding its groups and then its loose rows, each row a session's card, reconciled with what is on screen on every render and kept current by its watchers.
 * Its parts: the sections and their headings (headings.ts), the rows (rows.ts), the menus and the writes they make (actions.ts), the folds and collapse-all (folding.ts), bringing a row or a heading into view (reveal.ts), and what is on screen by key (drawn.ts).
 * It follows the store (`listChanged`, `listFollowsTabs`, `dotsFollowStatuses`, `foldsFollow`, registered by `watchList` in the sidebar's repaints, watch.ts); what it draws is read from main in one change (`fullRead`, read.ts).
 */

/** Mark the sidebar's rows whose session has a tab (`markTabs`). */
function updateSidebarHighlight(view: View<'sessionRuns' | 'onShow'>): void {
  markTabs(sidebarRows, view);
}

/**
 * A tab opened, started, stopped, closed or came on show: the rows' marks follow, and the list itself is drawn again only when what it draws from the tabs moved since it last followed them (`before`).
 * The open and live filters ask which sessions have a tab and which of those run, and a session with no transcript yet is in the list only through its tab's stand-in row.
 */
function listFollowsTabs(view: ListView, { sessionRuns: before }: View<'sessionRuns'>): void {
  const onDisk = new Set(view.sessions.map((s) => s.id));
  const keys = (tabs: readonly SessionRun[], running: boolean): string =>
    tabs
      .filter((t) => !running || t.terminalId !== null)
      .map((t) => entityKey(t.session))
      .sort()
      .join('\n');
  const standIns = (tabs: readonly SessionRun[]): string => structuralSignature(tabs.filter((t) => !onDisk.has(t.session.id)).map((t) => t.session));
  const reads = queryReads(view);
  const moved =
    (reads.tabs && keys(before, false) !== keys(view.sessionRuns, false)) ||
    (reads.running && keys(before, true) !== keys(view.sessionRuns, true)) ||
    standIns(before) !== standIns(view.sessionRuns);
  if (moved) renderList(view);
  else {
    updateSidebarHighlight(view);
    // A tab whose claude was asked to leave, or went, changes what its session's dot shows (`dotStatus`).
    repaintDots(tabDotChanges({ sessionRuns: before }, view), view);
    // And one whose claude went, or reported again, what its clock shows (`clockOf`); and one whose stop has gone on, whether it says claude has not left.
    for (const [id, marks] of sidebarRows.tabMarks) showTabMarks(marks, id, view);
  }
}

/** Repaint the dots of these sessions' rows, those drawn, from what each shows now. */
function repaintDots(ids: Set<string>, view: StatusView & View<'sessionRuns' | 'finished'>): void {
  for (const id of ids) {
    const dot = sidebarRows.dots.get(id);
    if (dot) applyStatus(dot, id, view);
  }
}

/**
 * A status, the work behind one, a mark read, a needs-you mark or a plugin's hold, which can mute it, changed, or the strength order or the categories that place a reason in it: repaint the rows' dots that differ from what they were last painted from (`before`).
 * Not the list: it paints every dot it draws itself, and this is what keeps them current between its renders.
 */
function dotsFollowStatuses(view: StatusView & View<'sessionRuns' | 'finished' | 'filter' | 'views' | 'listView' | 'listedViews'>, before: StatusView): void {
  const changed = statusChanges(before, view);
  // A query that asks what claude is doing, or what needs you, can take a row in or out with any of these.
  if (changed.size > 0 && queryReads(view).statuses) renderList(store.get());
  else repaintDots(changed, view);
}

/** What draws the list again: the listing, a model switch, a pin, the finished marks, a plugin's part beside a session, a delete in flight, the groups, a project's name or place, the project on show, the filter, what GitHub says of the PRs and what they are called, which search matches, the needs-you types, whose roles say whose turn a PR is, a task claude scheduled, the view picked and the views in force, a keep stamp, what is ticked shown or put away, the settings, which say whether GitHub is asked, and the plugins' kinds of link and their links. */
const LIST_TOLD = ['sessions', 'sessionsRead', 'switchedModel', 'finished', 'pluginSessionData', 'pluginSessionSorts', 'pluginHolds', 'pendingDeletes', 'pluginData', 'pluginGroupings', 'pluginNestings', 'projectNames', 'projectOrder', 'activeProject', 'filter', 'needsYouTypes', 'scheduledTasks', 'listView', 'listedViews', 'showingTicked', 'settings', 'views', 'pluginKinds', 'pluginLinks', 'pluginSessionData', 'pluginSessionFields', 'sessionMarks'] as const;
/** The tabs, which have a watcher of their own (`listFollowsTabs`), since most of a tab's changes move only the rows' marks. */
const LIST_TABS = ['sessionRuns', 'onShow'] as const;
/**
 * What the list reads and is never told of: a status change repaints only the dots (`dotsFollowStatuses`); a fold only folds what is drawn (`foldsFollow`); and whether the filter panel is open.
 */
const LIST_QUIET = ['statuses', 'backgroundTasks', 'acked', 'needsYou', 'folds', 'filterPanelOpen', 'bulk'] as const;

/** Everything the list draws from the store. */
type ListView = View<(typeof LIST_TOLD)[number] | (typeof LIST_TABS)[number] | (typeof LIST_QUIET)[number]>;

type RowSlice = (typeof ROW_SLICES)[number];

/** The list's watchers, registered in the sidebar's repaints (watch.ts), each slice named once above. */
export function watchList(): void {
  store.watch(LIST_TOLD, listChanged, { reads: [...LIST_TABS, ...LIST_QUIET] });
  store.watch(LIST_TABS, listFollowsTabs, { reads: [...LIST_TOLD, ...LIST_QUIET] });
  store.watch(STATUS_SLICES, dotsFollowStatuses, { reads: ['sessionRuns', 'finished', 'filter', 'views', 'listView', 'listedViews'] });
  store.watch(['folds'], foldsFollow, { reads: ['filter', 'activeProject', 'listView', 'listedViews', 'views'] });
  // Bulk mode draws its boxes, its count and its acts over the rows as drawn, without drawing the list again; the tabs say what Stop and Close can do.
  // A new search or another view picked keeps it and its ticks: a ticked row the list no longer draws stays ticked, and nothing acts on it meanwhile; the list's draw shows the bar again over its new rows.
  store.watch(['bulk', 'sessionRuns'], showBulk, { reads: ['sessions', 'pendingDeletes', 'showingTicked', 'activeProject', 'projectNames', 'finished'] });
  // The order catching up with the sessions' activity, and a view's sessions crossing their days, both with nothing in the store moving.
  onMinute(catchUp);
}

/** The list follows the store, with the filter's count it draws. */
function listChanged(view: ListView, before: View<'filter' | 'activeProject' | 'listView' | 'showingTicked'>): void {
  const reshaped = view.filter !== before.filter || view.activeProject !== before.activeProject || view.listView !== before.listView || (view.showingTicked === null) !== (before.showingTicked === null);
  // A new filter, another project or another view reshapes the list, so it starts at the top rather than at a stale scroll offset — whoever chose the project, the switcher or a session opened or started in another project.
  // Set before the rows change, while the page's layout is still the one drawn, since setting it after would make the browser lay out the whole list at once.
  if (reshaped) container.scrollTop = 0;
  renderList(view);
}

// Render from the cached session list, applying the current search filter.
// Keystrokes call this directly so filtering never re-reads disk.
// Keeps project, group and row nodes by key and leaves in place what already is (keyed.ts), so a re-render does not rebuild the sidebar: no flicker, the scroll stays put, and a press or the focus on a row that keeps its place survives it.
// What it draws is the shape (`listShape`, shape.ts).

/**
 * At each minute's tick, the list drawn again where the order it would draw now differs from the one drawn (docs/architecture/ui-conventions.md § UI conventions): a session's last activity moves its place with nothing in the store telling the list (`AFFECTS_ROW`, rules/sessions.ts), and a view's section gains or loses a session as it crosses its days.
 * Held while the pointer is over the list, the focus is in it, or a menu opened from it is up, since a row must not move from under a press; the next tick tries again, so nothing waits on the pointer leaving.
 * A menu sits on the page's body, out of `:focus-within`'s reach, so it is found by the mark its trigger in the list wears while it is up (`.menu-open`).
 */
function catchUp(): void {
  if (container.matches(':hover, :focus-within') || container.querySelector('.menu-open')) return;
  const view = store.get();
  if (!sameOrder(keysOf(listShape(view)), drewOrder)) renderList(view);
}

/** The sections folded, by view and then by section id, for as long as the window runs, so a fold in one view never folds a section of the same id in another. */
const foldedSections = new Map<string, Set<string>>();

/** The sections of view `id` that are folded. */
function foldedIn(id: string): Set<string> {
  let folded = foldedSections.get(id);
  if (folded === undefined) foldedSections.set(id, (folded = new Set()));
  return folded;
}

/** Fold a section of view `viewId`, or unfold it, and draw the list so. */
function toggleSection(viewId: string, id: string): void {
  const folded = foldedIn(viewId);
  if (!folded.delete(id)) folded.add(id);
  renderList(store.get());
}

/** The keys of the rows the last draw drew, in its order: what `catchUp` compares with, rather than reading every row back from the page each minute. */
let drewOrder: string[] = [];

/** The slices rows draw from, as the last draw read them. */
const rowsDrewFrom = new Map<RowSlice, unknown>();

/**
 * Count a change for the rows (`DrawnRows.inputs`) when anything they draw from besides their sessions changed since the last draw, by each slice's own equality: compared with that draw rather than with `before`, since the statuses and the other slices the list is not told of change between draws without a call here.
 */
function rowsFollow(view: ListView): void {
  const moved = (slice: RowSlice): boolean => !rowsDrewFrom.has(slice) || !store.same(slice, rowsDrewFrom.get(slice) as never, view[slice]);
  if (ROW_SLICES.some(moved)) sidebarRows.inputs.generation++;
  for (const slice of ROW_SLICES) rowsDrewFrom.set(slice, view[slice]);
}

/** Draw the list, its rows going on the page a batch a frame (placing.ts), bulk mode's boxes following each batch. */
function renderList(view: ListView): void {
  inBatches(
    () => drawList(view),
    () => showBulk(store.get()),
  );
}

function drawList(view: ListView): void {
  // Every way the list can be empty, a view's empty sections included, would read as an answer.
  if (!view.sessionsRead) {
    showEmpty(READING_SESSIONS, view);
    return;
  }
  rowsFollow(view);
  const shape = listShape(view);
  drewOrder = keysOf(shape);
  if ('ticked' in shape) {
    // One section without a heading, as Recent's, each row naming its project and its group, since what is ticked can be in any.
    renderSections([{ id: 'ticked', heading: null, rows: shape.ticked, lines: 'time' }], view, tickedLead);
    return;
  }
  const { all } = shape;
  updateFilterStatus(shape.matches, shape.total, view);
  const nothing = all.length === 0 ? 'No sessions found in ~/.claude/projects.' : 'No matches.';
  if ('sections' in shape) {
    renderSections(sectionsDrawn(shape.sections, foldedIn(shape.view), (id) => toggleSection(shape.view, id)), view);
    updateCollapseToggle(view);
    return;
  }

  if ('recent' in shape) {
    if (shape.recent.length === 0) showEmpty(shape.finished ?? nothing, view);
    else {
      // One section without a heading; its id is its own for good, never one of a view's sections (`FlatSection`).
      renderSections([{ id: 'recent', heading: null, rows: shape.recent, lines: 'time' }], view);
      updateCollapseToggle(view);
    }
    return;
  }
  const { tree } = shape;
  sidebarRows.dots.clear();
  sidebarRows.tabMarks.clear();
  sidebarRows.current.clear();
  for (const s of all) sidebarRows.current.set(entityKey(s), s);

  if (tree.length === 0) {
    showEmpty(nothing, view);
    return;
  }

  renderedSections.projects = tree.map((p) => p.repoRoot);
  renderedSections.groups = tree.flatMap((p) => p.groups.map((g) => g.group.id));
  renderedSections.parents = new Map();
  reconcileProjectSections(tree, view);

  updateSidebarHighlight(view);
  updateCollapseToggle(view);
  syncStickyOffsetSoon();
  // The rows this draw made have no box drawn yet, and those it took away no longer count.
  showBulk(view);
}

/**
 * The list drawn flat, in place of the projects (`drawFlat`), with what is the sidebar's around it: no project or group sections, the rows with a tab marked, bulk mode's boxes.
 * The folds have nothing to fold here.
 */
function renderSections(sections: readonly FlatSection[], view: ListView, lead: FlatLead = sidebarLead): void {
  drawFlat(sidebarRows, container, sections, view, lead);
  renderedSections.projects = [];
  renderedSections.groups = [];
  renderedSections.parents = new Map();
  // A flat list nests nothing, and its rows may have been drawn nested by project before.
  for (const row of sidebarRows.rows.values()) showNesting(row, false, 0);
  projectSections.sweep();
  groupSections.sweep();
  updateSidebarHighlight(view);
  showBulk(view);
}

/** The list with nothing to draw, saying `text` in place of its rows. */
function showEmpty(text: string, view: ListView): void {
  sidebarRows.current.clear();
  for (const s of visibleSessions(view)) sidebarRows.current.set(entityKey(s), s);
  clearList();
  const message = document.createElement('div');
  message.className = 'empty-message';
  message.textContent = text;
  container.append(message);
  // Nothing on screen to fold away: this early return would otherwise leave the toggle live with the previous render's sections.
  renderedSections.projects = [];
  renderedSections.groups = [];
  renderedSections.parents = new Map();
  updateCollapseToggle(view);
  showBulk(view);
}

/**
 * Whether a session's row is kept off the page when a draw leaves it out, so a filter that brings it back draws it without building it again: for as long as the session is in the listing (`DrawnRows.current`, filled before each sweep).
 */
const inListing = (key: string): boolean => sidebarRows.current.has(key);

// Reset to a blank list: drop every section, and take the rows off the page, keeping those still in the listing for the next draw that shows them.
function clearList(): void {
  container.replaceChildren();
  sidebarRows.rows.sweep(inListing);
  projectSections.clear();
  groupSections.clear();
  sidebarRows.flat.clear();
  sidebarRows.dots.clear();
  sidebarRows.tabMarks.clear();
}

// Bring the project sections in line with `desired`: draw each section, group and row, place them in order, and sweep away what is no longer drawn.
// Inside a project the group sections come first, then the rows belonging to no group.
function reconcileProjectSections(desired: ProjectTree[], view: RowView & View<'projectNames' | 'activeProject' | 'folds' | 'filter'>): void {
  const sections: HTMLElement[] = [];
  for (const project of desired) {
    const els = projectSections.draw(project.repoRoot, createProjectSection);
    els.count.textContent = String(project.count);
    els.label.textContent = projName(project.repoRoot, view); // keep the heading current (e.g. after a rename)
    // Below 2 targets there is nowhere to jump, and the heading is already carrying six controls at a 320px sidebar — so the button is absent rather than dimmed.
    // Under a filter it offers the places the filter left drawn, and a pick unfolds the filter's own folds on the way.
    const targets = groupJumpTargets(project, view.statuses, view.acked, view.needsYou, mutedNeedsYou(view), strengthNow(view));
    jumpTrees.set(project.repoRoot, project);
    els.groupsBtn.hidden = targets.length < 2;
    // Nothing can be started in a folder that is not there.
    // Disabled rather than hidden: the project still has sessions to read, and a control that vanishes explains nothing — the tooltip does.
    const rootGone = !project.rootExists;
    const goneReason = rootGone ? projectGoneReason(project.repoRoot) : null;
    projectFacts.set(project.repoRoot, { isRepo: project.isRepo, goneReason });
    setUnavailable(els.addBtn, goneReason, 'New session in this project');
    setUnavailable(els.addCaret, goneReason, 'New session options');
    markProjectGone(project.repoRoot, rootGone, els.label, els.icon, 14, els.label, folderIcon(14));
    const groups: HTMLElement[] = [];
    const nested = new Set([...project.children.values()].flat());
    for (const [parent, children] of project.children) renderedSections.parents.set(parent, children);
    for (const { group, sessions } of project.groups) {
      const groupEls = groupSections.draw(group.id, createGroupSection);
      groupEls.label.textContent = group.name;
      groupEls.count.textContent = String(sessions.length);
      // A group starts its sessions in the project's folder, so it is gated by the same fact.
      setUnavailable(groupEls.addBtn, goneReason, 'New session in this group');
      setUnavailable(groupEls.addCaret, goneReason, 'New session options');
      groupEls.empty.hidden = sessions.length > 0;
      // Both ways to fill it, or only the move where the project's folder is gone and nothing can be started.
      // A control is named the way its tooltip names it ("Session options") rather than drawn as a glyph in text, which rendered in whatever the UI font offered; "+" is plain ASCII, so it is named as itself.
      groupEls.empty.textContent = rootGone
        ? "Empty — move a session here from any session's options."
        : "Empty — start a session with the + above, or move one here from any session's options.";
      const members = sessions.map((session) => {
        const row = drawRow(sidebarRows, entityKey(session));
        updateRow(sidebarRows, row, session, view);
        nestingOf(row, entityKey(session), project.children, nested);
        row.classList.remove('after-groups'); // rows are reused: it may have been a loose row before
        return row;
      });
      placeRows(groupEls.members, [groupEls.empty, ...withFinishedLines(members, sessions, project, view, redrawList)]);
      groups.push(groupEls.section);
    }
    // Ungrouped sessions sit directly under the project heading, at full width — there is no "Ungrouped" heading, so the indent alone says whether a row is in a group.
    const loose = project.loose.map((session, index) => {
      const row = drawRow(sidebarRows, entityKey(session));
      updateRow(sidebarRows, row, session, view);
      nestingOf(row, entityKey(session), project.children, nested);
      // Extra breathing room between the last group and the loose rows, but not when there are no groups at all (then this is just the project's first row).
      row.classList.toggle('after-groups', index === 0 && project.groups.length > 0);
      return row;
    });
    // Its groups stay with it, so they can be filled again; the line goes above them, under the heading it explains.
    els.allFinishedLine.textContent = allFinishedLine(project.finished);
    placeRows(els.section, [els.heading, ...(project.finished > 0 ? [els.allFinishedLine] : []), ...groups, ...withFinishedLines(loose, project.loose, project, view, redrawList)]);
    sections.push(els.section);
  }
  placeChildren(container, sections);
  // What this render did not draw is gone: a project or a group no longer shown, a session deleted or filtered out.
  projectSections.sweep();
  groupSections.sweep();
  sidebarRows.flat.sweep();
  sidebarRows.rows.sweep(inListing);
  applyFolds(view);
}

/** Tell a row drawn by project whether it is a child drawn under its parent, and how many children are drawn under it (`showNesting`). */
function nestingOf(row: HTMLElement, key: string, children: ReadonlyMap<string, readonly string[]>, nested: ReadonlySet<string>): void {
  showNesting(row, nested.has(key), children.get(key)?.length ?? 0);
}

/** Draw the list again from the store, for a control of the list's own that holds no state in the store, such as a parent's "Finished N" line. */
function redrawList(): void {
  renderList(store.get());
}
