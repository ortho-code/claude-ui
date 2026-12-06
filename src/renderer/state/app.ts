import { defaultUi } from '../../shared/config/defaults';
import { NO_NEEDS_YOU_TYPES, type NeedsYouRegistry } from '../../shared/status/needs-you';
import type { PanelData } from '../../shared/panels';
import type { SettingsView } from '../../shared/config/settings';
import type { KindManifest } from '../../shared/plugins/contract';
import { NO_PLUGIN_LINKS, type PluginLinkIndex } from '../links/plugin-reading';
import { FIRST_VIEW, type ViewDef } from '../../shared/views/view';
import type { EditorUi, EditorWindowSummary, GroupState, HistoryUi, SetAside, NeedsYou, PrNames, PrStatusRead, RunningElsewhere, ScheduledTask, SessionSummary, UiState } from '../../shared/types';
import { sameRow, structuralSignature } from '../rules/sessions';
import type { Spot } from '../../shared/editor/refs';
import { NO_PR_STATUS } from '../status/pr-status';
import type { EditorTabs } from '../rules/editor-tabs';
import { createStore } from './store';

/**
 * The window's shared state (docs/architecture/processes.md § The store): what more than one surface draws, or what a surface draws and another changes.
 * A slice holds a value that is replaced, never changed in place, since a change in place tells nobody.
 */
export interface AppState {
  /** Every session the listing read from disk, the tips of families included, as main lists them. */
  sessions: SessionSummary[];
  /** Whether start-up's read of the sessions has landed: before it, an empty `sessions` is not yet an answer, and main's first listing can take most of a minute. */
  sessionsRead: boolean;
  /** Session id -> its status as its hooks last reported it (busy, ready, background, waiting, …); a session with none is absent. */
  statuses: ReadonlyMap<string, string>;
  /**
   * Session id -> what still runs after its turn ended, by the type claude gives each piece of work (`shell`, `subagent`, …): set and cleared with each status event, kept for `background` and dropped with any other.
   * The launch read passes on statuses alone, so a `background` read back at launch has no entry: what ran is not known, and the dot says no more than that.
   */
  backgroundTasks: ReadonlyMap<string, readonly string[]>;
  /**
   * Session id -> the tasks claude has scheduled for it, as its last Stop listed them, which its clock shows: kept through the statuses after that Stop, since a scheduled task waits through every turn until it fires, and dropped with the session's claude (`clearNudge`) or when a tab's claude leaves the session for another (`adoptReplacement`).
   * A session with none is absent.
   */
  scheduledTasks: ReadonlyMap<string, readonly ScheduledTask[]>;
  /**
   * Sessions whose dot you marked read: dimmed, not pulsing.
   * In memory only, so a restart lights everything again; any status event clears a session's mark.
   */
  acked: ReadonlySet<string>;
  /**
   * Session id -> the model it switched to while the app was watching.
   * A transcript records which model ANSWERED, never which one was chosen, so `/model` leaves no trace in it until the next reply — and the row went on naming the old model in between.
   * `PostModelSwitch` is the only place that answer exists at the moment it becomes true, so it is kept here and preferred over the transcript's.
   * In memory only: it can never be staler than what is on disk (every switch in this app's sessions lands here), and after a restart the transcript's own last answer is the right source again.
   */
  switchedModel: ReadonlyMap<string, string>;
  /** Pinned sessions, by entity key: floated to the top of their section in the list. */
  pinned: ReadonlySet<string>;
  /** Finished sessions, by entity key -> when they were finished (epoch ms); `is:finished` asks about them. */
  finished: ReadonlyMap<string, number>;
  /** Entity key -> its note; a session without one is absent, since a blank note deletes it. */
  notes: ReadonlyMap<string, string>;
  /**
   * Entity key -> every reason it needs you for, each with since when: what main keeps in `meta.json`, kept here by the same rules (`markedNeedsYou`, `clearedNeedsYou`), each change sent to main as it is made.
   * Drawn in the session's dot where claude says nothing more pressing (`dotStatus`).
   */
  needsYou: ReadonlyMap<string, readonly NeedsYou[]>;
  /** The needs-you categories and types the app ships, as main read them; none until it has answered. */
  needsYouTypes: NeedsYouRegistry;
  /** The views in force: the ones the app ships, with `views` in settings.json applied, as main read them; none until it has answered. */
  views: readonly ViewDef[];
  /**
   * Entity key -> the moment it comes back and since when it was set aside: what main keeps in `meta.json`, kept here by the same rules (`markedSetAside`, `clearedSetAside`, `cameDue`), each change sent to main as it is made.
   * Mutes a needs-you mark it came after (`mutedBySetAside`).
   */
  setAside: ReadonlyMap<string, SetAside>;
  /** Entity key -> when it was last kept out of the review (epoch ms): what main keeps in `meta.json`, kept here by the same rules (`keptFrom`, `unkept`), each change sent to main as it is made (state/keep.ts). */
  kept: ReadonlyMap<string, number>;
  /**
   * The id of the view the session list shows (docs/architecture/session-list.md § Views with sections), picked from its view menu.
   * The sessions panel's view, kept as a panel's picked view is, in the app's file beside the layout, and set here from it at each mount and each pick (sessions/view-menu.ts).
   */
  listView: string;
  /** The ids the sessions panel's `views` option lists, in its order, each once; null without the option, which offers every view in force (sessions/view-menu.ts). */
  listedViews: readonly string[] | null;
  /** Sessions whose delete is in flight: hidden from the list until that delete resolves, so a concurrent delete's re-read can't briefly resurrect them. */
  pendingDeletes: ReadonlySet<string>;
  /**
   * Every group and who is in one, as main hands it back whole after every change.
   * A session started inside a group is filed under its real id before claude has even spawned — the app mints that id — so there is no transient membership to hold anywhere: what is drawn is what meta says, always.
   */
  groupState: GroupState;
  /** Repo root -> the name you gave the project; a project without one is called after its folder. */
  projectNames: ReadonlyMap<string, string>;
  /**
   * Every project ever seen, in the order you set: the list, the switcher and the tab bar all place projects by it.
   * Seeded from the recency order the list already had, so switching it on changed nothing on screen; from then on it only moves when you move it.
   */
  projectOrder: readonly string[];
  /**
   * The project you are looking at, or null for All: the list, the switcher, the tab bar, the pane and the panels' context all honour it.
   * Written through to main by whoever changes it.
   */
  activeProject: string | null;
  /** The open tabs, in the bar's order, which is yours: the tab bar, the rows' marks, the open and live filters and the pane all draw them. */
  tabs: readonly TabState[];
  /** The tab on show, by its token, or null for none: the tab bar, the rows, the pane, the history and the panels' context all follow it. */
  activeTab: string | null;
  /**
   * Session id -> the root of the checkout picked from its worktree list for the panels to look in while it is on show, instead of where it works (`pickedFor`).
   * The session's rather than its tab's, so a pick is made the same from every surface its list is on, a tab or none; in memory only, so a restart follows every session again.
   */
  picks: ReadonlyMap<string, string>;
  /**
   * Each panel's own data as last read, by entry key: the sessions its rows started (main's `panel-data/`), which a row marks and goes back to.
   * Read the first time a panel asks, and kept current by main's pushes after every write, a forgotten session's included (panels/links.ts).
   */
  panelData: ReadonlyMap<string, PanelData>;
  /** The sidebar's filter as it is set: the list, its count, and the folds in play all follow it, and it is kept for the next launch. */
  filter: FilterState;
  /** The list's folded sections, kept for the next launch; the list folds what it has drawn in place as they change, without drawing it again. */
  folds: Folds;
  /** Whether the filters are open beside the list; not kept, so every launch starts with them shut, the query on show in its field. */
  filterPanelOpen: boolean;
  /** Whether the query's help, folded at the foot of the filters, is unfolded, kept for the next launch. */
  queryHelpOpen: boolean;
  /** Whether the tab bar shows every row of tabs or only one, the row of the tab on show where there is one, kept for the next launch. */
  tabBarExpanded: boolean;
  /**
   * The session list's bulk mode (docs/architecture/session-list.md § Selecting several): the sessions ticked, by key, and the row a Shift+press ticks a run from; null outside it.
   * In memory only: a launch opens the list without it.
   */
  bulk: BulkState | null;
  /**
   * While selecting several, the sessions the list shows in place of what it holds, by key: those ticked when you asked to see them, a row unticked since staying until you go back (docs/architecture/session-list.md § Selecting several); null otherwise.
   */
  showingTicked: ReadonlySet<string> | null;
  /**
   * What GitHub says of the PRs the sessions link, as last asked of main (panels/types/sessions/pr-status.ts): empty while no PR is linked, and the statuses before with the error when the call itself failed.
   * In memory only, asked again at every launch.
   */
  prStatus: PrStatusRead;
  /**
   * What each PR is called and who opened it, by its key (`prKey`): what was last seen of it, from main's copy once read and then from each answer, so a PR is named from launch rather than once GitHub answers.
   * Empty while PR status is off, since nothing is asked then and what was seen is emptied.
   */
  prNames: ReadonlyMap<string, PrNames>;
  /** The kinds of link the plugins add, as main last told of them, in its order; registered before this is set (`usePluginLinks`). */
  pluginKinds: readonly KindManifest[];
  /** The plugins' links, by kind and session, as main last told of them; empty until it has. */
  pluginLinks: PluginLinkIndex;
  /**
   * The settings as they stand, from main's latest read of the file (`SettingsView.read`), whether it came as an answer, a change main tells of, or a save's answer: main tells the window of a change to the file unless every change it saw was its own write, so a save is kept here by the dialog that made it too (settings.ts).
   * Null until the first read.
   */
  settings: SettingsView | null;
  /**
   * Session id -> the files open in the Editor while its tab is on show, and the one on show among them; under '' while no tab is.
   * In memory only, so a restart opens none; a session's set goes with it when `/clear` starts a new one in its tab.
   */
  editorTabs: ReadonlyMap<string, EditorTabs>;
  /** Whether the layout holds an Editor panel to dock the Editor in, which a layout with it switched off does not: set by the panel as it mounts and unmounts. */
  editorDock: boolean;
  /** Whether the drawer over the terminal area shows the Editor, while it is not docked; in memory only. */
  editorDrawer: boolean;
  /** A file just opened in the Editor, in the tab `key`, to put in sight, with the spot to bring into sight once it is drawn where a link with a line number or a heading asks one; taken by the Editor's view, which then clears it. */
  editorAsked: { key: string; spot: Spot | null } | null;
  /** The Editor windows of their own, with the files each holds, as main last told of them; empty until it has. */
  editorWindows: readonly EditorWindowSummary[];
  /** The Editor's part of the view kept for the next launch: docked or not, and how it draws a file's diff. */
  editorUi: EditorUi;
  /** The history's part of the view kept for the next launch: docked beside a running claude or not, and the docked column's width. */
  historyUi: HistoryUi;
}

/** The list's bulk mode while it is on: the sessions ticked, by key, and the one a Shift+press ticks from, the row last pressed or else the last row bulk mode started with ticked, null when it started with none. */
export interface BulkState {
  ticked: ReadonlySet<string>;
  anchor: string | null;
}

/** The sections folded away: projects by repo root, groups by their own id, and the parents whose children are folded away, by session id. */
export interface Folds {
  projects: ReadonlySet<string>;
  groups: ReadonlySet<string>;
  parents: ReadonlySet<string>;
  /**
   * The same three, for while a filter is on — and separate sets rather than a flag, because they answer a different question.
   *
   * Filtering opens the whole tree, so that a match inside something you had folded away is not hidden from you.
   * Folding from there is a way THROUGH the results — shut a project you have already looked at — rather than a statement about how you like the sidebar arranged.
   * So these last only while the filter stays as you set it — any change you make to it opens the whole tree again, since new results can sit in a section folded for the old ones — and leave the folds you made without a filter untouched underneath.
   *
   * They are stored all the same: the filter itself is restored on the next launch, and coming back to the same results without the same view is precisely what remembering the view is for.
   */
  filterProjects: ReadonlySet<string>;
  filterGroups: ReadonlySet<string>;
  filterParents: ReadonlySet<string>;
}

/** The filter, in the shape it is stored in, so the two cannot come apart: the query as typed. */
export type FilterState = Pick<UiState, 'query'>;

/** No filter at all: what a first run has, and what Clear goes back to. */
export function noFilter(): FilterState {
  return { query: defaultUi().query };
}

/** What the start-up read puts back in the store, in its own change beside the listing: the view as it was left. */
export type StoredView = Pick<AppState, 'filter' | 'folds' | 'queryHelpOpen' | 'tabBarExpanded' | 'editorUi' | 'historyUi'>;

/** A tab's data, as the surfaces draw it; its terminal — the xterm and its element — is the terminal area's own, under the same token. */
export interface TabState {
  /**
   * Names this TAB for the status hook, which echoes it back.
   * The tab's session id would not do: `/clear` ends the session and starts another in the same terminal, and this is what says the two belong to the same tab.
   */
  token: string;
  session: SessionSummary;
  /**
   * The running process, or null when the tab is COLD — built and listed, with no claude behind it.
   * Restored tabs start cold and spawn on activation; a null id is why nothing routes to them and why their input is dropped rather than sent nowhere.
   */
  terminalId: number | null;
  /** Guards against a second start while the first is still awaiting its terminal id. */
  starting: boolean;
  /**
   * Spawned, but nothing has come out of the pty yet — the window where the pane would otherwise be black.
   * MEASURED at 2.3-3.4s for a claude start, which is far too long to show nothing.
   * Cleared by the first byte of output, deliberately rather than by anything claude-specific: whether claude draws on the alternate screen buffer depends on its renderer (`"tui": "fullscreen"` does, the default does not), so there is no one "the TUI is up" marker to wait for, and a signal that depends on how claude renders would break the moment it changed.
   */
  booting: boolean;
  /**
   * Asked to leave and not yet gone, so its exit does what `onExit` says, instead of reading as claude ending by itself.
   * Claude can ask something on its way out and wait for the answer, so this lasts until the exit, however long; a prompt submitted meanwhile means the session stayed, and clears it.
   */
  stopping: boolean;
  /**
   * What the exit of a claude asked to leave does to the tab: `cool` keeps it, cold, `close` removes it, and `finish` removes it and marks its session finished (`finishSessions`).
   * A close or a finish of a live tab waits for claude like a stop, since claude may ask something on its way out.
   */
  onExit: 'cool' | 'close' | 'finish';
  /** A stop that has had its moment without the session going: its stop control now forces it out (`leaveAction`). */
  forceable: boolean;
  /**
   * Forced out, by its force control or by the app, and not yet gone: nothing it reports on its way out calls its stop off or moves the tab to another session.
   * Apart from `stopping`, which a stop you asked for sets too and which a claude that goes on working calls off.
   */
  forced: boolean;
  /** A stop that has gone on long enough to say so where it shows without a hover (`notLeftWords`), and in a toast. */
  notLeft: boolean;
  /**
   * The crons claude had scheduled for the session when this tab's claude went (`scheduledTasks`), which come back when it is opened again, and which its clock goes on showing, muted (`clockOf`), since claude's own word on them can be missed; null when there was none.
   * Kept for the next launch beside the open tabs, and through a start of its claude until that claude reports what it has itself (`scheduledReported`).
   */
  scheduledWhenStopped: readonly ScheduledTask[] | null;
  /**
   * Why the last attempt to start this tab was refused, shown in place of the pane until it is tried again.
   * A refusal is not an exit: the tab never had a process, so nothing arrives on the terminal to explain itself.
   */
  failure: string | null;
  /**
   * The claude that runs this tab's session elsewhere, when that is why the last start was refused; `failure` says it in words.
   * Its pane then offers a copy of the session, or the start regardless.
   */
  elsewhere: RunningElsewhere | null;
  /**
   * Its last start failed: claude exited within moments of starting, so the tab is cold, and what claude printed before it went stays on show in place of the pane, since those lines are the explanation.
   * Cleared by the next start.
   */
  startFailed: boolean;
}

/** `map` with `key` set to `value`, or without it for `undefined`: a copy when that changes anything, the same map when it does not, so nobody is told for nothing. */
export function withEntry<K, V>(map: ReadonlyMap<K, V>, key: K, value: V | undefined): ReadonlyMap<K, V> {
  if (value === undefined ? !map.has(key) : map.get(key) === value) return map;
  const next = new Map(map);
  if (value === undefined) next.delete(key);
  else next.set(key, value);
  return next;
}

/** `set` with `key` in it or not: a copy when that changes anything, the same set when it does not. */
export function withMember<T>(set: ReadonlySet<T>, key: T, member: boolean): ReadonlySet<T> {
  if (set.has(key) === member) return set;
  const next = new Set(set);
  if (member) next.add(key);
  else next.delete(key);
  return next;
}

/** The slices a repaint is handed: the ones it is told about and the ones it reads. */
export type View<K extends keyof AppState> = Readonly<Pick<AppState, K>>;

const signatures = new WeakMap<SessionSummary[], string>();

/**
 * Whether two listings draw the same rows: their structural signature (`AFFECTS_ROW` in rules/sessions.ts), computed once per listing.
 * The sessions slice tells its readers only when this says no, so a transcript merely growing — its `lastActivity` moving — repaints nothing, for every reader alike, while `get` still has the newest listing.
 */
function sameRows(a: SessionSummary[], b: SessionSummary[]): boolean {
  const of = (sessions: SessionSummary[]): string => {
    let signature = signatures.get(sessions);
    if (signature === undefined) {
      signature = structuralSignature(sessions);
      signatures.set(sessions, signature);
    }
    return signature;
  };
  return of(a) === of(b);
}

/**
 * Whether two maps hold the same entries: a map read afresh from main is a new object even when nothing in it moved.
 * Values are compared by `same`, which a map of lists sets to `sameOrder`, since each status event hands over a new list.
 */
function sameEntries<K, V>(a: ReadonlyMap<K, V>, b: ReadonlyMap<K, V>, same: (x: V, y: V) => boolean = Object.is): boolean {
  if (a === b) return true;
  if (a.size !== b.size) return false;
  for (const [key, value] of a) if (!b.has(key) || !same(value, b.get(key)!)) return false;
  return true;
}

/** Whether two sets hold the same members, for the same reason. */
function sameMembers<T>(a: ReadonlySet<T>, b: ReadonlySet<T>): boolean {
  if (a === b) return true;
  if (a.size !== b.size) return false;
  for (const member of a) if (!b.has(member)) return false;
  return true;
}

/** Whether two lists hold the same items in the same order. */
export function sameOrder<T>(a: readonly T[], b: readonly T[]): boolean {
  return a === b || (a.length === b.length && a.every((item, i) => item === b[i]));
}

/**
 * Whether two answers from main hold the same data, compared as the JSON they crossed as.
 * Whole rather than field by field, so a field added to the answer cannot be missed; the same data in another key order only tells for nothing.
 */
function sameData<T>(a: T, b: T): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

/** Whether two bulk modes are the same: both off, or the same rows ticked from the same anchor. */
function sameBulk(a: BulkState | null, b: BulkState | null): boolean {
  return a === b || (a !== null && b !== null && a.anchor === b.anchor && sameMembers(a.ticked, b.ticked));
}

/** Whether two fold states fold the same sections. */
function sameFolds(a: Folds, b: Folds): boolean {
  return a === b || (sameMembers(a.projects, b.projects) && sameMembers(a.groups, b.groups) && sameMembers(a.filterProjects, b.filterProjects) && sameMembers(a.filterGroups, b.filterGroups) && sameMembers(a.parents, b.parents) && sameMembers(a.filterParents, b.filterParents));
}

/**
 * Whether two lists draw the same tabs: the same tabs in the same order, each in the same state, with a session that draws the same row (`sameRow`, which a tab shows less of).
 * Every field of a tab but its session is compared as it is, so one added later cannot be missed; a fresh read adopted into every open tab tells nobody unless something a tab shows moved.
 */
function sameTabs(a: readonly TabState[], b: readonly TabState[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  return a.every((tab, i) => {
    const other = b[i]!;
    return tab === other || (Object.keys(tab) as (keyof TabState)[]).every((key) => (key === 'session' ? sameRow(tab.session, other.session) : tab[key] === other[key]));
  });
}

export const store = createStore<AppState>(
  {
    sessions: [],
    sessionsRead: false,
    statuses: new Map(),
    backgroundTasks: new Map(),
    scheduledTasks: new Map(),
    acked: new Set(),
    switchedModel: new Map(),
    pinned: new Set(),
    finished: new Map(),
    needsYou: new Map(),
    needsYouTypes: NO_NEEDS_YOU_TYPES,
    views: [],
    setAside: new Map(),
    kept: new Map(),
    listView: FIRST_VIEW,
    listedViews: null,
    notes: new Map(),
    pendingDeletes: new Set(),
    groupState: { groups: [], groupOf: {}, parents: [], parentOf: {} },
    projectNames: new Map(),
    projectOrder: [],
    activeProject: null,
    tabs: [],
    activeTab: null,
    picks: new Map(),
    panelData: new Map(),
    filter: noFilter(),
    folds: { projects: new Set(), groups: new Set(), parents: new Set(), filterProjects: new Set(), filterGroups: new Set(), filterParents: new Set() },
    filterPanelOpen: false,
    queryHelpOpen: defaultUi().queryHelpOpen,
    tabBarExpanded: defaultUi().tabBarExpanded,
    bulk: null,
    showingTicked: null,
    prStatus: NO_PR_STATUS,
    prNames: new Map(),
    pluginKinds: [],
    pluginLinks: NO_PLUGIN_LINKS,
    settings: null,
    editorTabs: new Map(),
    editorDock: false,
    editorDrawer: false,
    editorAsked: null,
    editorWindows: [],
    editorUi: defaultUi().editor,
    historyUi: defaultUi().history,
  },
  {
    sessions: sameRows,
    statuses: sameEntries,
    backgroundTasks: (a, b) => sameEntries(a, b, sameOrder),
    // Every Stop writes the list again, the same tasks as new objects.
    scheduledTasks: (a, b) => sameEntries(a, b, sameData),
    acked: sameMembers,
    pinned: sameMembers,
    finished: sameEntries,
    needsYou: (a, b) => sameEntries(a, b, sameData),
    setAside: (a, b) => sameEntries(a, b, sameData),
    kept: sameEntries,
    notes: sameEntries,
    pendingDeletes: sameMembers,
    groupState: sameData,
    projectNames: sameEntries,
    projectOrder: sameOrder,
    tabs: sameTabs,
    picks: sameEntries,
    panelData: sameEntries,
    filter: sameData,
    folds: sameFolds,
    bulk: sameBulk,
    prStatus: sameData,
    prNames: (a, b) => sameEntries(a, b, sameData),
    pluginKinds: sameData,
    // Each session's line holds all its links of every kind, so the lines alone say whether anything drawn changed.
    pluginLinks: (a, b) => sameEntries(a.lines, b.lines),
    settings: sameData,
    editorUi: sameData,
    historyUi: sameData,
  },
);
