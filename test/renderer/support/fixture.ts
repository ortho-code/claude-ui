import type { PluginMainRun } from './plugin-mains';
import type { BaseCandidate, ClosedHow, DiffBases, DiffQuestion, DiffSummary, Exchange, FileDiff, FolderListing, PluginWindowInfo, SessionFileDiff, TouchedFile } from '@claude-ui/plugin-kit';
import type { EditorMainCalls } from '../../../bundled/plugins/claude-ui/editor/calls';
import type { HistoryMainCalls, HistoryPin } from '../../../bundled/plugins/claude-ui/history/calls';
import type { PluginWindowSelf } from '../../../src/shared/plugins/windows';
import { defaultUi } from '../../../src/shared/config/defaults';
import type { FolderName } from '../../../src/shared/helpers/folders';
import { NO_NEEDS_YOU_TYPES, type NeedsYouRegistry } from '../../../src/shared/status/needs-you';
import type { PluginInSettings, PluginLeftOut, PluginNotInForce } from '../../../src/shared/plugins/settings';
import type { SessionField } from '../../../src/shared/plugins/session-fields';
import type { PluginHold } from '../../../src/shared/plugins/holds';
import type { SessionSort } from '../../../src/shared/plugins/session-sorts';
import type { SessionGrouping } from '../../../src/shared/plugins/groupings';
import type { SessionNesting } from '../../../src/shared/plugins/nestings';
import type { HeldLinksById } from '../../../src/shared/links/held';
import type { LayoutReport, LocalLayoutRead, NodeState, PanelData } from '../../../src/shared/panels';
import type { Found } from '../../../src/shared/helpers/path-check';
import type { SettingsFileRead } from '../../../src/shared/config/settings';
import type { ViewDef, ViewFile } from '../../../src/shared/views/view';
import type { PluginLinks } from '../../../src/shared/plugins/stored-link';
import type { PluginWindow } from '../../../src/shared/plugins/window';
import type { MatchSeen } from '../../../src/shared/query/match-changes';
import type { ClaudeUiApi, DrawnStructure, NeedsYou, SettledNeedsYou, RunningElsewhere, ScheduledTask, SessionSummary, UiState, WindowChrome } from '../../../src/shared/types';

/**
 * What the stand-in for the main process answers with: plain data, because it crosses into the page as JSON.
 * One field per thing main keeps, named after the call that reads it.
 */
/** The groups and the pieces of work a check arranges, which the harness hands the groups and the parents plugins as their data and parts (`withGroupsPlugin`, `withParentsPlugin` in boot.ts), each part left out for none. */
export type GroupsGiven = Partial<DrawnStructure>;

export interface BridgeFixture {
  /** The folders the Explorer's main code finds gone, so the picks of a checkout there are forgotten. */
  goneFolders: string[];
  sessions: SessionSummary[];
  finished: Record<string, number>;
  /** Each child finished with a parent, which the harness hands the parents plugin in the child's part, so unfinishing the parent brings it back. */
  finishedWith: Record<string, string>;
  /** Why main's write of a finished mark fails, as its error would say, such as `meta.json` that cannot be written; null for one that succeeds. */
  finishFails: string | null;
  /** What the app keeps beside each session for each plugin, by plugin and then by session id, as main hands the plugins in force theirs. */
  sessionData: Record<string, Record<string, unknown>>;
  /** The sessions whose delete fails, as main's would when the trash refuses their files. */
  deleteFails: string[];
  /** Each plugin's own data, the part it keeps that is no session's, by plugin, as main hands the plugins in force theirs. */
  pluginData: Record<string, unknown>;
  /** The groupings the plugins in force declare, as main tells them with the parts. */
  groupings: SessionGrouping[];
  /** The nestings the plugins in force declare, as main tells them with the parts. */
  nestings: SessionNesting[];
  /** The session fields of the plugins in force, by their full names, as main tells them with the parts. */
  sessionFields: SessionField[];
  /** The holds the plugins in force put on needs-you, each with where it is in the plugin's parts, as main tells them with the parts. */
  pluginHolds: PluginHold[];
  /** The sorts of the plugins in force, by their full names, as main tells them with the parts. */
  sessionSorts: SessionSort[];
  /** Session -> why it needs you, as meta keeps it; marked and cleared by main's own rules. */
  needsYou: Record<string, NeedsYou[]>;
  /** Session -> its settled reasons, newest first, as meta keeps them; written by main's own rules as the marks are taken off. */
  needsYouHistory: Record<string, SettledNeedsYou[]>;
  /** The needs-you categories and types the app ships, as main read them; the harness gives the real ones, from `bundled/needs-you/` (`bundledNeedsYou`), and `needsYou` in `settings` changes them as main's read does. */
  bundledNeedsYou: NeedsYouRegistry;
  /** The views the app ships, as main read them; the harness gives the real ones, from `bundled/views/` (`bundledViews`), and `views` in `settings` changes them as main's read does. */
  bundledViews: ViewDef[];
  /** The view files of yours in the config folder's `views/`, as main read them, each by its name in that folder; none by default. */
  yourViews: ViewFile[];
  /** The view files each plugin in force lists, by the plugin's name, each by its path in the plugin, as read before main makes their ids the plugin's; none by default. */
  pluginViews: Record<string, ViewFile[]>;
  /** The plugins in force, with the options each declares, as main hands them to Settings; none by default. */
  pluginsInForce: PluginInSettings[];
  /** The plugins left out, each with why, as main hands them to Settings; none by default. */
  pluginsLeftOut: PluginLeftOut[];
  /** The plugins not in force that Settings draws, switched off or left out. */
  pluginsNotInForce: PluginNotInForce[];
  /** The plugins switched off, by name, which with those left out say why something a plugin owns is missing; none by default. */
  pluginsOff: string[];
  /** The calls held from the window's start, each until a check releases it (`App.release`), as main still working on it would be; none by default. */
  heldFromStart: BridgeCall['name'][];
  /**
   * Each plugin's kinds of link and its last good links, as main tells the window of them; none by default, as no plugin is loaded.
   * A check tells of a change with `emit('onPluginLinks', …)`.
   */
  pluginLinks: PluginLinks[];
  /** The plugins in force with window code, as main tells the window of them, each served from `base` by the checks' own origin; none by default. */
  pluginWindows: PluginWindow[];
  /** The main code of each plugin that is not one of the shipped ones the stand-in plays, by the plugin's name, which the checks' own process runs once the window asks for its port; none by default. */
  pluginMains: Record<string, PluginMainRun>;
  /** What the script of each plugin's panel type prints on every run, by the script's path, the run ending well at once; one left out prints nothing until a check says so (`onPanelRun`). */
  printed: Record<string, string>;
  /** The plugins whose main code main refuses a port to, as it does once their host stopped for good, the port saying so as it arrives; none by default. */
  refusedMains: string[];
  /** The plugins whose window code this start leaves out, as main says after a restart from a frozen window; none by default. */
  pluginWindowsLeftOut: string[];
  /** The id main answers for a plugin's window it opens. */
  pluginWindowOpened: number;
  /** Who a plugin's window of its own is, as main tells its page; null in the main window. */
  pluginWindowSelf: PluginWindowSelf | null;
  /** A plugin's windows, as main first lists them. */
  pluginWindowList: PluginWindowInfo[];
  /** What the needs-you types last saw, as meta keeps it; null for never, the first look. */
  needsYouSeen: MatchSeen | null;
  /** Session -> the links of plugins' kinds the app held it to, as meta keeps them; added by main's own rule. */
  heldLinks: HeldLinksById;
  /** How the app closed before this window, as main's log says. */
  lastClosed: ClosedHow;
  openSessions: string[];
  runningSessions: string[];
  /** Open session -> the tasks claude had scheduled for it when its claude went, as the open tabs were last written. */
  scheduledWhenStopped: Record<string, ScheduledTask[]>;
  activeSession: string | null;
  /** repoRoot -> the session the tabs return to in that project, handed to the tabs plugin as its own data (`withTabsPlugin`). */
  returnTo: Record<string, string>;
  activeProject: string | null;
  uiState: UiState;
  /** `settings.json` as main reads it (shared/config/settings.ts); a save writes into its `json`. */
  settings: SettingsFileRead;
  windowChrome: WindowChrome;
  /** Whether main says the app runs under WSL; not, unless a check says so, which is the case the window changes nothing for. */
  wsl: boolean;
  /** The files main finds copied in Windows, as Linux paths; none unless a check copies some. */
  copiedFiles: string[];
  /** Each path's Windows form, as main turns it under WSL; a path left out is one wslpath failed on. */
  windowsPaths: Record<string, string>;
  projectNames: Record<string, string>;
  groupState: GroupsGiven;
  projectOrder: string[];
  statuses: Record<string, string>;
  /** Every request and message pinned, as the history's `pins.json` holds them. */
  historyPins: Record<string, HistoryPin>;
  /** Session id -> its transcript's exchanges, as the history's main code reads them; a listed session left out has no history the stand-in can answer for, and one the listing does not have has no transcript yet. */
  history: Record<string, Exchange[]>;
  /** The layout file, and the app's beside it in `local`, which a save of the window's state writes into, as main's does. */
  layout: LayoutReport;
  folders: Record<FolderName, string>;
  panelData: Record<string, PanelData>;
  /**
   * What is at each absolute path, as main would find it on disk.
   * A path left out is not there, but for the folders the listing names as there and the one the folder picker answers, which are folders unless listed here otherwise: a check makes one vanish while the window runs by setting it to `missing`.
   */
  paths: Record<string, Found>;
  /** The folder chosen in main's folder dialog; null, as main answers for one cancelled. */
  pickFolder: string | null;
  /**
   * The fingerprint of the git working tree at each folder, as main's look at it would give it (src/main/panels/git-state.ts), or what git said when it could not look; a folder left out is in no working tree.
   * A check changes one while the window runs to make a change in that tree.
   */
  trees: Record<string, string | { error: string }>;
  /**
   * What runs in each panel shell besides the shell itself, by terminal id, as main reads it off the pty; a shell left out runs nothing else.
   * A check sets one while the window runs to start a command in it.
   */
  foreground: Record<number, string>;
  /**
   * The claude that runs a session somewhere else, by session id, as main reads it from Claude Code's record of running sessions; a session left out runs nowhere else.
   * A check removes one while the window runs to let that claude end.
   */
  elsewhere: Record<string, RunningElsewhere>;
  /** What main reads of a session's older copy, by `<session id>:<stamp>`: its exchanges, and the ids of those the current transcript lacks. */
  copies: Record<string, { exchanges: Exchange[]; notInCurrent: string[] }>;
  /**
   * What main's diff reads answer for each folder, by question; a folder left out is in no working tree, which main answers with git's refusal.
   * A check changes one while the window runs to make a change in that checkout.
   */
  diffs: Record<string, Partial<Record<DiffQuestion, DiffSummary>>>;
  /** What main reads of one file's diff, by checkout root and then path, whatever it is measured against; a file left out has no changes to show. */
  fileDiffs: Record<string, Record<string, FileDiff>>;
  /** The repositories main finds inside a folder, by the folder; one left out holds none. */
  nested: Record<string, string[]>;
  /** The folders main has not scanned yet, for which it knows no repositories until a check tells that a scan found them. */
  unscanned: string[];
  /** What main reads of a file's changes since a session first changed it, by session id and then absolute path; a file left out is one the session never changed. */
  sessionFiles: Record<string, Record<string, SessionFileDiff>>;
  /** The files main reads a session's file tools read or changed, by session id; a session left out touched none. */
  touched: Record<string, TouchedFile[]>;
  /**
   * What main reads of each folder All files lists, by absolute path, as git marks its entries outside an ignored folder; a folder left out cannot be read.
   * A check changes one while the window runs to change the folder on disk.
   */
  listings: Record<string, FolderListing>;
  /** The window main finds under the pointer as a dragged tab is let go of outside the page: an Editor window by its id, the main window, or none. */
  underPointer: number | 'main' | null;
  /** The files on disk main resolves a path a terminal prints to, by absolute path; any other path names no file. */
  diskFiles: string[];
  /** The time each file on disk was last changed, as main puts it in an artifact's frame address, by absolute path; a file left out has the time 1. */
  fileTimes: Record<string, number>;
  /** The artifact sources changed after their publish, by absolute path. */
  changedSources: string[];
  /**
   * The bases main keeps and offers: the branches it lists and the commits each would count, by checkout root, a branch left out of `counts` failing to count; the repository each checkout is in, by its root, a root left out being its own; what is kept, by repository, which main's reads then measure from; the refs that no longer resolve, a kept one of which gives way to the next layer; and, while `holding`, a keep main has not written yet, which a check lets through by setting it false.
   */
  bases: {
    candidates: Record<string, BaseCandidate[]>;
    counts: Record<string, Record<string, number | null>>;
    repoOf: Record<string, string>;
    kept: Record<string, DiffBases>;
    gone: string[];
    holding?: boolean;
  };
}

/** One call the window made, as it arrived; a callback argument is recorded as the string `<callback>`. */
/** The Editor, as the plugin the app ships it as, whose main code the checks play (`editorMain` in bridge.ts). */
export const EDITOR_PLUGIN = 'claude-ui/editor';
/** The Explorer, as the plugin the app ships it as, whose main code the checks play (`explorerMain` in bridge.ts). */
export const EXPLORER_PLUGIN = 'claude-ui/explorer';
/** The history, as the plugin the app ships it as, whose main code the checks play (`historyMain` in bridge.ts). */
export const HISTORY_PLUGIN = 'claude-ui/history';

export interface BridgeCall {
  /** A bridge call, one a shipped plugin's window code makes of its main code, or a look at git main's reads of a checkout make. */
  name: keyof ClaudeUiApi | keyof EditorMainCalls | keyof HistoryMainCalls | 'picks' | 'keepPicks' | 'diffSummary' | 'workingTree' | 'knownRepositories' | 'findRepositories' | 'listFolder' | 'watchFolders' | 'touched' | 'diffBaseCandidates' | 'diffBaseCount' | 'diffBaseLayers' | 'setDiffBase' | 'folders';
  args: unknown[];
}

/** The subscriptions a check can fire, by the name the window subscribes with. */
/** What a check tells the window, as main would: a bridge event, or a folder the Explorer watches changing, which its main code tells. */
export type BridgeEvent = Extract<keyof ClaudeUiApi, `on${string}`> | 'onFolderChanged' | 'onRepositoriesFound';
export type BridgeEventArgs<K extends BridgeEvent> = K extends 'onFolderChanged' | 'onRepositoriesFound' ? [dir: string] : K extends keyof ClaudeUiApi ? Parameters<Parameters<ClaudeUiApi[K]>[0]> : never;

export const HOME = '/home/tester';
export const PROJECT = `${HOME}/projects/demo`;
export const CONFIG_ROOT = `${HOME}/.config/claude-ui/config`;

/** A session in the demo project, with whatever a check needs different. */
export function session(overrides: Partial<SessionSummary> = {}): SessionSummary {
  const id = overrides.id ?? '00000000-0000-4000-8000-000000000001';
  return {
    id,
    transcript: `${HOME}/.claude/projects/demo/${id}.jsonl`,
    conversationId: `conversation-${id}`,
    cwd: PROJECT,
    repoRoot: PROJECT,
    isRepo: true,
    worktree: '',
    leftWorktree: '',
    movedOutOfWorktree: false,
    workCwd: '',
    checkouts: [],
    title: 'A session',
    firstMessage: 'Hello',
    model: 'claude-opus-5-5',
    lastActivity: '2026-09-30T08:00:00.000Z',
    isSibling: false,
    siblingIds: [],
    supersededCopies: [],
    goneFiles: [],
    postCompactHeads: [],
    cwdExists: true,
    repoRootExists: true,
    ...overrides,
  };
}

/** The app's file beside the layout as main reads it when there is none, with the tree's state from `meta.json` already moved, so a check that is not about the move makes none. */
export const noLocalLayout = (): LocalLayoutRead => ({ file: `${CONFIG_ROOT}/layouts/default.local.json`, status: 'missing', error: null, json: null, byApp: false, stateMoved: true });

/** That file holding `nodes`, as a person or an earlier run left it. */
export const localLayoutWith = (nodes: Record<string, NodeState>): LocalLayoutRead => ({ ...noLocalLayout(), status: 'read', json: { nodes } });

/** The plugin whose views the checks use where they need a list narrower than the app's own, Everything: such views come from a plugin, as the app's other views do. */
export const LISTS = 'acme/lists';

/** The views of `LISTS`: the sessions not finished, by project with each parent's children under it; the finished ones, by project; the ones not finished, flat; each last worked on first; and every session in two sections, those asking for you, which a panel showing it counts, and the rest. */
export const listsViews = (): BridgeFixture['pluginViews'] => ({
  [LISTS]: [
    { name: 'views/open.jsonc', json: { id: 'open', name: 'Open', query: '-is:finished', groupBy: 'project', sort: 'activity', nest: true } },
    { name: 'views/done.jsonc', json: { id: 'done', name: 'Done', query: 'is:finished', groupBy: 'project', sort: 'activity' } },
    { name: 'views/flat.jsonc', json: { id: 'flat', name: 'Flat', query: '-is:finished', groupBy: 'none', sort: 'activity' } },
    {
      name: 'views/split.jsonc',
      json: { id: 'split', name: 'Split', query: '', sections: [{ id: 'asking', name: 'Asking', query: 'is:asking', sort: 'activity', lines: 'state', counts: true }, { id: 'rest', name: 'The rest', query: '', sort: 'activity', lines: 'state' }] },
    },
  ],
});

/** `LISTS`'s views in force, no layout file, and the session list's pick kept on this machine as `view`, one of them, so the list starts on it. */
export const startingOn = (view: 'open' | 'done' | 'flat' | 'split'): Pick<BridgeFixture, 'layout' | 'pluginViews'> => ({
  pluginViews: listsViews(),
  layout: { configRoot: CONFIG_ROOT, file: `${CONFIG_ROOT}/layouts/default.json`, status: 'missing', error: null, json: null, types: [], plugins: { types: [], out: [] }, local: localLayoutWith({ sessions: { view: `${LISTS}/${view}` } }) },
});

/** A settings file that is not there, as main reads one. */
const noSettingsFile = (name: string): SettingsFileRead => ({ name, status: 'missing', error: null, json: null });

/** A settings file holding `json`, as main reads one. */
export const settingsFileWith = (name: string, json: unknown): SettingsFileRead => ({ name, status: 'read', error: null, json });

/** Settings under which a menu shows what cannot be done now, dimmed with why on its hover, for a check of an item's reason or of a menu's every item. */
export const DIMMED = settingsFileWith('settings.json', { unavailableItems: 'dim' });

/** The titles of `sessions`, sorted: what a check expects the list to show, against `sortedTitles`. */
export const sorted = (...sessions: { title: string }[]): string[] => sessions.map((s) => s.title).sort();

/**
 * A first run with one session and no layout file: the default layout, nothing open or filtered.
 * One session because without one the window drops the stored project, and every panel then says "Pick a project".
 * The `uiState` is main's own first-run state, the function both use; neither settings file is there.
 */
export function defaultFixture(): BridgeFixture {
  const one = session();
  return {
    sessions: [one],
    finished: {},
    finishedWith: {},
    finishFails: null,
    sessionData: {},
    deleteFails: [],
    pluginData: {},
    groupings: [],
    nestings: [],
    sessionFields: [],
    pluginHolds: [],
    sessionSorts: [],
    needsYou: {},
    needsYouHistory: {},
    bundledNeedsYou: NO_NEEDS_YOU_TYPES,
    bundledViews: [],
    yourViews: [],
    pluginViews: {},
    pluginsInForce: [],
    pluginsLeftOut: [],
    pluginsNotInForce: [],
    pluginsOff: [],
    heldFromStart: [],
    goneFolders: [],
    needsYouSeen: null,
    heldLinks: {},
    pluginLinks: [],
    pluginWindows: [],
    pluginMains: {},
    printed: {},
    refusedMains: [],
    pluginWindowsLeftOut: [],
    pluginWindowOpened: 2,
    pluginWindowSelf: null,
    pluginWindowList: [],
    lastClosed: 'quit',
    openSessions: [],
    runningSessions: [],
    scheduledWhenStopped: {},
    activeSession: null,
    returnTo: {},
    activeProject: one.repoRoot,
    uiState: defaultUi(),
    settings: noSettingsFile('settings.json'),
    windowChrome: { own: false, maximized: false, title: 'Claude UI (test)', version: '0.0.0-test', dev: true },
    wsl: false,
    copiedFiles: [],
    windowsPaths: {},
    projectNames: {},
    groupState: { groups: [], groupOf: {}, parents: [], parentOf: {} },
    projectOrder: [one.repoRoot],
    statuses: {},
    historyPins: {},
    history: {},
    layout: { configRoot: CONFIG_ROOT, file: `${CONFIG_ROOT}/layouts/default.json`, status: 'missing', error: null, json: null, types: [], plugins: { types: [], out: [] }, local: noLocalLayout() },
    folders: { config: CONFIG_ROOT, logs: `${HOME}/.config/claude-ui/logs`, plugins: `${CONFIG_ROOT}/plugins` },
    panelData: {},
    paths: {},
    pickFolder: null,
    trees: {},
    foreground: {},
    elsewhere: {},
    copies: {},
    diffs: {},
    fileDiffs: {},
    nested: {},
    unscanned: [],
    sessionFiles: {},
    touched: {},
    listings: {},
    underPointer: null,
    diskFiles: [],
    fileTimes: {},
    changedSources: [],
    bases: { candidates: {}, counts: {}, repoOf: {}, kept: {}, gone: [] },
  };
}
