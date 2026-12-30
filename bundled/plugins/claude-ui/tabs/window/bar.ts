import type { AppApi, LookKit, LookKeyed, SessionRunInfo, TerminalAreaApi } from '@ortho-code/claude-ui-plugin-kit/app';
import { apiHolder } from '@ortho-code/claude-ui-plugin-kit/app/helpers';
import { orderAsTabs } from './clusters';
import { moveTab, onFoldChanged, onOrderChanged, setTabBarExpanded, tabBarExpanded, tabsInOrder } from './order';
import './bar.css';

/**
 * The terminal area's tab bar: a tab per session held, clustered by project and group in the order the sidebar uses, each with its status dot, its marks and its two-step close, and reordered by dragging within its cluster.
 * It folds to the row of the tab on show, to give the terminal the room, from the fold chevron on the line under it.
 * Drawn from what a plugin is handed alone (`app`), into the terminal area's strip, so it moves into the plugin `claude-ui/tabs` as it is.
 */

type TabEls = ReturnType<LookKit['tabBar']['sessionTab']>;
type LeaveButton = Parameters<TerminalAreaApi['tabButton']>[1];
type Sortable = ReturnType<LookKit['tabBar']['sortableTabs']>;

const { startedWith, app } = apiHolder('claude-ui/tabs');

/** A row of the bar and its Sortable, which lives as long as the row does. */
interface TabRow {
  row: HTMLElement;
  sortable: Sortable;
  label: HTMLElement;
}

/** A project's name on the bar, with the parts each draw writes: a jump to the project in the list, marked when its folder is gone. */
interface ProjectLabel {
  label: HTMLElement;
  name: HTMLElement;
  mark: HTMLElement;
}

/** A project's own row, led by its name. */
interface ProjectRow extends TabRow, ProjectLabel {}

/** A group's row, with its rail, the text of its name, and its project's name, which it shows only as the folded bar's one row in All. */
interface GroupRow extends TabRow {
  rail: HTMLElement;
  name: Text;
  project: ProjectLabel;
}

/** A session's tab: the tab, its dot and how it is drawn, the slot of its marks, and the words of a stop claude has not left. */
interface SessionTabEls {
  tab: TabEls;
  dot: HTMLElement;
  drawDot: (id: string) => void;
  marks: HTMLElement;
  notLeft: HTMLElement;
}

/** A tab to draw: the session held, and the project it is in. */
interface Placed {
  run: SessionRunInfo;
  repoRoot: string;
}

/** The bar, the line under it with its fold, and what each draw keeps of them, built as the bar starts (`activateBar`). */
interface Bar {
  el: HTMLElement;
  edge: HTMLElement;
  fold: HTMLButtonElement;
  foldDot: HTMLElement;
  /**
   * The rows by cluster key and the tabs by run, kept from one draw to the next: the bar is drawn again whenever a held session changes, and a press on a tab, or the focus on its button, survives that only while the tab stays where it is.
   * A row's Sortable is made with it and let go of when it goes.
   */
  projectRows: LookKeyed<ProjectRow>;
  groupRows: LookKeyed<GroupRow>;
  tabEls: LookKeyed<SessionTabEls>;
  /** The ids of the tabs the folded bar hides, set by each draw, which a status's change draws the fold again for. */
  hiddenIds: readonly string[];
}

let bar: Bar | null = null;

/** The bar, once started. */
function theBar(): Bar {
  if (!bar) throw new Error('the tab bar is not started');
  return bar;
}

// The library owns the bar's tabs while one is dragged — it moves them, and puts its copy of the dragged one in its row — so a redraw then would undo the drag under the pointer; the drop draws what was held (`sortableFor`).
let dragActive = false;
/** A draw was asked for while a tab was being dragged, and is owed once it drops. */
let drawHeld = false;

/** Put the tab bar in the terminal area's strip and keep it drawn. */
export function activateBar(given: AppApi): void {
  startedWith(given);
  const { look } = given;
  const el = document.createElement('div');
  el.id = 'tabbar';
  // The line under the bar, which the tabs sit on, and its fold: the fold chevron a panel group folds from on its divider, centred on the line and pointing the way the bar's edge moves; a tab it hides that asks for you turns it into that tab's status dot (`drawFold`).
  const edge = document.createElement('div');
  edge.id = 'tabbar-edge';
  edge.hidden = true;
  const fold = look.tabBar.foldChevron('horizontal');
  fold.id = 'tabbar-fold';
  const foldDot = document.createElement('span');
  foldDot.className = 'nudge';
  foldDot.hidden = true;
  fold.append(foldDot);
  edge.append(fold);
  fold.addEventListener('click', () => setTabBarExpanded(!tabBarExpanded()));
  const dropRow = (kept: TabRow): void => look.tabBar.dropSortable(kept.sortable);
  bar = {
    el,
    edge,
    fold,
    foldDot,
    projectRows: new look.Keyed<ProjectRow>((kept) => kept.row, dropRow),
    groupRows: new look.Keyed<GroupRow>((kept) => kept.row, dropRow),
    tabEls: new look.Keyed<SessionTabEls>((kept) => kept.tab.el),
    hiddenIds: [],
  };
  given.terminalArea.setBar({ el, edge });
  given.terminalArea.watch(draw);
  given.sessions.watch(['shown', 'sessions', 'marks'], draw);
  given.sessions.watch(['statuses'], statusesChanged);
  given.projects.watch(draw);
  given.structure.watch(draw);
  given.options.watch(draw);
  onOrderChanged(draw);
  onFoldChanged(draw);
  draw();
}

/** The tab's button, by the option `button`. */
function choice(): LeaveButton {
  return app().options.get().button as LeaveButton;
}

/** The session a run holds now, since a `/clear` or claude's own `/resume` can hand the run another. */
function idOf(run: string): string | null {
  return app().terminalArea.runs().find((r) => r.run === run)?.id ?? null;
}

/** The sessions held, each with its project, in the bar's order (`tabsInOrder`), which `orderAsTabs` keeps inside each cluster. */
function placedRuns(): Placed[] {
  return tabsInOrder(
    app().terminalArea.runs().map((run) => ({ run, repoRoot: app().sessions.byId(run.id)?.repoRoot ?? '' })),
    (p) => p.run.run,
  );
}

/** The key a tab is grouped and dragged within: its project, plus its group when it has one; a drag stays inside its own cluster because each cluster is its own Sortable container. */
function clusterOf(p: Placed): string {
  return `${p.repoRoot}\0${app().structure.groupOf(p.run.id) ?? ''}`;
}

function sortableFor(container: HTMLElement): Sortable {
  return app().look.tabBar.sortableTabs(container, {
    start: () => {
      dragActive = true;
      theBar().el.classList.add('dragging'); // suppress per-tab hover while reordering
    },
    end: ({ item, to }) => {
      dragActive = false;
      theBar().el.classList.remove('dragging');
      const run = item.dataset.run;
      // Index among the destination's tabs (ignores the project label), mapped onto the bar's order.
      const newIndex = [...to.querySelectorAll<HTMLElement>('.tab')].indexOf(item);
      // After the drop has finished: the new order redraws the bar, and a draw held during the drag is owed now either way.
      queueMicrotask(() => {
        if (run !== undefined && newIndex >= 0) moveTab(run, newIndex, placedRuns(), (p) => p.run.run, clusterOf);
        if (drawHeld) {
          drawHeld = false;
          draw();
        }
      });
    },
  });
}

function buildRow(cluster: string, className: string): { row: HTMLElement; sortable: Sortable } {
  const row = document.createElement('div');
  row.className = className;
  row.dataset.cluster = cluster;
  return { row, sortable: sortableFor(row) };
}

/** A project's name, which takes you to the project in the list. */
function buildProjectLabel(root: string): ProjectLabel {
  const label = document.createElement('span');
  label.className = 'tab-row-label tab-project-label';
  const name = document.createElement('span');
  const mark = document.createElement('span');
  mark.className = 'gone-mark';
  label.append(name, mark);
  label.addEventListener('click', () => app().projects.reveal(root));
  return { label, name, mark };
}

/** Draw a project's name as it is now: what you called it, and whether its folder is gone. */
function drawProjectLabel({ label, name, mark }: ProjectLabel, root: string): void {
  name.textContent = app().projects.name(root);
  app().look.tabBar.markProjectGone(root, app().projects.gone(root) !== null, name, mark, 11, label);
}

/** A project's own row: its name, which shows only in All, then its tabs in no group. */
function buildProjectRow(cluster: string): ProjectRow {
  return { ...buildRow(cluster, 'tab-project'), ...buildProjectLabel(cluster.slice(0, cluster.indexOf('\0'))) };
}

/** A group's row: the rail and the group's label, which takes you to the group in the list, then its tabs; its project's name leads it as the folded bar's one row in All. */
function buildGroupRow(cluster: string): GroupRow {
  const split = cluster.indexOf('\0');
  const root = cluster.slice(0, split);
  const groupId = cluster.slice(split + 1);
  const rail = document.createElement('span');
  rail.className = 'tab-rail';
  const label = document.createElement('span');
  label.className = 'tab-row-label tab-group-label';
  const icon = document.createElement('span');
  icon.className = 'heading-icon';
  app().look.setMarkup(icon, app().look.icons.layers(11));
  const name = document.createTextNode('');
  label.append(icon, name);
  // The same jump as the heading's group menu: unfold, scroll the group's heading into view, and flash it.
  label.addEventListener('click', () => app().structure.revealGroup(root, groupId));
  return { ...buildRow(cluster, 'tab-project tab-group-row'), rail, label, name, project: buildProjectLabel(root) };
}

/** A session's tab, built once: what it does acts on the session its run holds when pressed; what it shows each draw writes (`drawSessionTab`). */
function buildSessionTab(run: string): SessionTabEls {
  const { look, sessions, terminalArea } = app();
  // A click on the name of the tab on show while the keyboard is in its terminal asks to see the session in the list; any other click on a tab's name selects the tab, which gives its terminal the keyboard once it runs, and leaves the list where it stands.
  // Read at the press, since the press takes the focus out of the terminal before the click; the second press of a double-click is never one, or a double-click on a tab not on show would select it and then show the list.
  let typingHere = false;
  const tab = look.tabBar.sessionTab({
    select: () => {
      const asked = typingHere;
      const id = idOf(run);
      if (id === null) return;
      sessions.open(id);
      if (asked) sessions.reveal(id);
    },
    // Two presses, and which one this is shows in the mark: stop a running session, then close the tab it leaves behind, or mark its session finished; or one, or no button at all, as the option says.
    // A middle click does what the button does, and nothing without one: one that killed a running session outright would be the one way left to lose one by accident, and a one-press close asks claude to leave first.
    press: () => {
      const id = idOf(run);
      if (id !== null) terminalArea.pressTabButton(id, choice());
    },
    // The session's own menu, from the builder its row in the list uses, the press of the button beside it among its items, so the button is a shortcut to one of them.
    menu: () => {
      const id = idOf(run);
      return id === null ? null : sessions.menuItems(id, 'tab');
    },
    kebabLabel: 'Session options',
  });
  tab.el.addEventListener('mousedown', (event) => {
    const id = idOf(run);
    typingHere = event.button === 0 && event.detail === 1 && id !== null && sessions.shown()?.id === id && terminalArea.typing();
  });
  const dot = document.createElement('span');
  // Toggle "read" from the tab too, rather than only from the sidebar row; the session as it is at the click.
  const drawDot = look.sessionDot(dot, () => idOf(run));
  // The marks ride in their own tight cluster rather than sitting at the tab's full gap, so the leading glyphs read as one group.
  return { tab, dot, drawDot, marks: document.createElement('span'), notLeft: look.tabBar.notLeftMark('tab-not-left') };
}

/** Draw a session's tab as it is now: its state, its dot, its marks, its name, and its button's step. */
function drawSessionTab({ run }: Placed, onShow: string | null): HTMLElement {
  const { look, sessions, terminalArea } = app();
  const { tab: els, drawDot, dot, marks, notLeft } = theBar().tabEls.draw(run.run, buildSessionTab);
  const info = sessions.byId(run.id);
  // A session whose folder is gone is the broken one, dimmed the way its row is, with the row's reason as its tooltip.
  const unstartable = info?.unstartable ?? null;
  drawDot(run.id);
  const marked = look.sessionMarks(marks, run.id, 'tab');
  const text = info?.title ?? run.id;
  const active = run.id === onShow;
  const button = terminalArea.tabButton(run.id, choice());
  notLeft.textContent = run.notLeft ?? '';
  notLeft.hidden = run.notLeft === null;
  look.tabBar.drawSessionTab(els, {
    active,
    // Restored but never started: unfilled rather than marked, since it is a session waiting to be resumed, not a broken one, and clicking it is exactly what starts it.
    cold: run.cold,
    classes: unstartable ? ['unstartable'] : [],
    text,
    // "Again", since the first click on the tab on show gives its running terminal the keyboard when it has not got it already (`buildSessionTab`); a tab whose folder is gone says why instead.
    tooltip: unstartable ?? `${info?.projectName ?? ''} · ${text}${active ? '\nClick again to show it in the session list' : ''}`,
    button: button && { mark: button.mark, tooltip: button.tooltip, disabled: button.disabled },
    // The mark cluster is placed only when there ARE marks — an empty wrapper would still consume a gap and shift the label.
    lead: marked ? [dot, marks] : [dot],
    trail: run.notLeft === null ? [] : [notLeft],
  });
  els.el.dataset.sid = run.id;
  els.el.dataset.run = run.run;
  return els.el;
}

/**
 * The fold as the bar now is: which way it points (up while the bar is open, the way its edge moves as it folds), what it says, and whether it is the dot of a tab it hides (`hidden`) that asks for you, the strongest of them, which the stylesheet puts in the arrow's place.
 * It always folds the bar to one row, whatever is on show, so that is what it says.
 */
function drawFold(expanded: boolean, hidden: readonly string[]): void {
  const { fold, foldDot } = theBar();
  const asking = app().sessions.asking(hidden);
  const label = expanded ? 'Fold the tab bar to one row' : asking ? `Unfold the tab bar: a tab out of sight ${asking.words}` : 'Unfold the tab bar';
  app().look.tabBar.drawFoldChevron(fold, expanded ? 'up' : 'down', label);
  fold.setAttribute('aria-expanded', String(expanded));
  fold.classList.toggle('asking', asking !== null);
  foldDot.className = app().look.tabBar.nudgeClass(asking?.nudge ?? null);
  foldDot.hidden = asking === null;
}

/** The clusters to draw, in the order the sidebar uses, of the project on show or of every project in All. */
function clustersNow(activeProject: string | null): { repoRoot: string; groupId: string; items: Placed[] }[] {
  const shown = placedRuns().filter((p) => !activeProject || p.repoRoot === activeProject);
  // Your project order, the same one the sidebar uses — so both agree about where a project sits.
  return orderAsTabs(
    shown.map((p) => ({ repoRoot: p.repoRoot, groupId: app().structure.groupOf(p.run.id) ?? '', item: p })),
    (root) => app().structure.groups(root).map((g) => g.id),
    app().projects.order(),
  );
}

// One row per cluster: a project's ungrouped tabs share the project's own row, and each of its groups gets an indented row beneath it behind the same rail the sidebar uses.
// A project view drops the project label (everything shown belongs to it) but keeps the group rows.
function draw(): void {
  if (dragActive) {
    drawHeld = true;
    return;
  }
  const b = theBar();
  const activeProject = app().projects.shown();
  const expanded = tabBarExpanded();
  const onShow = app().sessions.shown()?.id ?? null;
  const clustered = clustersNow(activeProject);
  const byCluster = new Map(clustered.map((c) => [`${c.repoRoot}\0${c.groupId}`, c.items]));
  // Folded, the bar keeps one row: the one holding the tab on show, or with none on show the first that holds a tab, so the pane's "Pick a tab above" always has one above it.
  // A cluster rather than the tab's own group, since a tab filed in another project's group sits in its project's own row (`orderAsTabs`).
  const kept = expanded ? null : (clustered.find((c) => c.items.some((p) => p.run.id === onShow)) ?? clustered[0]);
  const keptKey = kept ? `${kept.repoRoot}\0${kept.groupId}` : null;
  const drawn = (key: string): boolean => expanded || key === keptKey;
  const children: HTMLElement[] = [];
  /** How many rows the bar has unfolded: a project's own row where it has loose tabs, or in All its name, and a row per group with tabs. */
  let openRows = 0;
  for (const root of new Set(clustered.map((c) => c.repoRoot))) {
    // The project's own row: its label (in All) and every tab of its that is in no group.
    const loose = byCluster.get(`${root}\0`) ?? [];
    if (!activeProject || loose.length > 0) openRows += 1;
    if ((!activeProject || loose.length > 0) && drawn(`${root}\0`)) {
      const projectRow = b.projectRows.draw(`${root}\0`, buildProjectRow);
      if (!activeProject) drawProjectLabel(projectRow, root);
      app().look.placeChildren(projectRow.row, [...(activeProject ? [] : [projectRow.label]), ...loose.map((p) => drawSessionTab(p, onShow))]);
      children.push(projectRow.row);
    }
    // Then one row per group that has tabs open, in registry order — the sidebar's order.
    for (const group of app().structure.groups(root)) {
      const groupTabs = byCluster.get(`${root}\0${group.id}`) ?? [];
      if (groupTabs.length > 0) openRows += 1;
      if (groupTabs.length === 0 || !drawn(`${root}\0${group.id}`)) continue;
      const { row, rail, label, name, project } = b.groupRows.draw(`${root}\0${group.id}`, buildGroupRow);
      name.data = group.name;
      // Folded in All, the row is the bar's only one, and nothing else on it says which project it is: its project's name goes in front, as the project's own row has it.
      const named = !activeProject && !expanded;
      if (named) drawProjectLabel(project, root);
      app().look.placeChildren(row, [...(named ? [project.label] : []), rail, label, ...groupTabs.map((p) => drawSessionTab(p, onShow))]);
      children.push(row);
    }
  }
  finishDraw(b, children, openRows, clustered, kept);
}

/** Place the rows, show the line and the fold as the bar now is, and take off what this draw did not draw. */
function finishDraw(b: Bar, children: HTMLElement[], openRows: number, clustered: readonly { items: Placed[] }[], kept: { items: Placed[] } | undefined | null): void {
  app().look.placeChildren(b.el, children);
  const shown = clustered.flatMap((c) => c.items);
  // The line goes with the last tab: an empty bar has nothing to sit on a line.
  b.edge.hidden = shown.length === 0;
  app().look.tabBar.offerRowFold(b.fold, openRows);
  b.hiddenIds = kept ? shown.filter((p) => !kept.items.includes(p)).map((p) => p.run.id) : [];
  if (shown.length > 0) drawFold(tabBarExpanded(), b.hiddenIds);
  // What this draw did not draw is gone: a tab closed or out of the project on show, or a row with no tab left in it, whose Sortable goes with it.
  b.projectRows.sweep();
  b.groupRows.sweep();
  b.tabEls.sweep();
}

/** A status or a mark read changed: each tab's dot follows it, and the fold, which shows the strongest of those it hides that asks for you. */
function statusesChanged(): void {
  if (dragActive) {
    drawHeld = true;
    return;
  }
  const b = theBar();
  for (const run of app().terminalArea.runs()) b.tabEls.find(run.run)?.drawDot(run.id);
  if (!b.edge.hidden) drawFold(tabBarExpanded(), b.hiddenIds);
}
