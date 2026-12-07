import { defaultUi } from '../../../src/shared/config/defaults';
import type { FolderName } from '../../../src/shared/helpers/folders';
import { NO_NEEDS_YOU_TYPES, type NeedsYouRegistry } from '../../../src/shared/status/needs-you';
import type { PluginInSettings, PluginLeftOut } from '../../../src/shared/plugins/settings';
import type { HeldLinksById } from '../../../src/shared/links/held';
import type { LayoutReport, LocalLayoutRead, NodeState, PanelData } from '../../../src/shared/panels';
import type { Found } from '../../../src/shared/helpers/path-check';
import type { BaseCandidate, DiffBases, DiffQuestion, DiffSummary, FileDiff, FolderListing, SessionFileDiff, TouchedFile } from '../../../src/shared/diff/types';
import type { SettingsFileRead } from '../../../src/shared/config/settings';
import type { ViewDef, ViewFile } from '../../../src/shared/views/view';
import type { PluginLinks } from '../../../src/shared/plugins/stored-link';
import type { MatchSeen } from '../../../src/shared/query/match-changes';
import type { ClaudeUiApi, ClosedHow, DetachedFile, Exchange, GroupState, HistoryPin, SetAside, NeedsYou, SettledNeedsYou, PrSeen, PrStatus, RunningElsewhere, ScheduledTask, SessionPr, SessionSummary, UiState, WindowChrome } from '../../../src/shared/types';

/**
 * What the stand-in for the main process answers with: plain data, because it crosses into the page as JSON.
 * One field per thing main keeps, named after the call that reads it.
 */
/** The group state a check gives: the parents and their children may be left out, for a check that has none. */
export type GroupsGiven = Omit<GroupState, 'parents' | 'parentOf'> & Partial<Pick<GroupState, 'parents' | 'parentOf'>>;

export interface BridgeFixture {
  sessions: SessionSummary[];
  pinned: string[];
  finished: Record<string, number>;
  /** Each child finished with a parent, as main keeps it, so unfinishing the parent brings it back. */
  finishedWith: Record<string, string>;
  /** Why main's write of a finished mark fails, as its error would say, such as `meta.json` that cannot be written; null for one that succeeds. */
  finishFails: string | null;
  notes: Record<string, string>;
  /** Session -> why it needs you, as meta keeps it; marked and cleared by main's own rules. */
  needsYou: Record<string, NeedsYou[]>;
  /** Session -> its settled reasons, newest first, as meta keeps them; written by main's own rules as the marks are taken off. */
  needsYouHistory: Record<string, SettledNeedsYou[]>;
  /** The needs-you categories and types the app ships, as main read them; the harness gives the real ones, from `bundled/needs-you/` (`bundledNeedsYou`), and `needsYou` in `settings` changes them as main's read does. */
  bundledNeedsYou: NeedsYouRegistry;
  /** The views the app ships, as main read them; the harness gives the real ones, from `bundled/views/` (`bundledViews`), and `views` in `settings` changes them as main's read does. */
  bundledViews: ViewDef[];
  /** The view files of yours in the config folder's `views/`, as main read them, each by its name; none by default. */
  yourViews: ViewFile[];
  /** The plugins in force, with the options each declares, as main hands them to Settings; none by default. */
  pluginsInForce: PluginInSettings[];
  /** The plugins left out, each with why, as main hands them to Settings; none by default. */
  pluginsLeftOut: PluginLeftOut[];
  /**
   * Each plugin's kinds of link and its last good links, as main tells the window of them; none by default, as no plugin is loaded.
   * A check tells of a change with `emit('onPluginLinks', …)`.
   */
  pluginLinks: PluginLinks[];
  /** What was last seen of the PRs, by key (`prKey`), as meta keeps it; null for never, the first run. */
  prSeen: PrSeen | null;
  /** How many reads of it fail before one answers, as a `meta.json` that cannot be read would. */
  prSeenReadFails: number;
  /** What the needs-you types last saw, as meta keeps it; null for never, so the first answer looks first at `prSeen`. */
  needsYouSeen: MatchSeen | null;
  /** Session -> the day it comes back and when it was set aside, as meta keeps it; marked, cleared and come due by main's own rules. */
  setAside: Record<string, SetAside>;
  /** Session -> when it was last kept out of the review, as meta keeps it; stamped and taken off by main's own rules. */
  kept: Record<string, number>;
  /** Session -> the PRs the app linked it to, as meta keeps them; added by main's own rule, and merged into the listing as main merges them. */
  prLinks: Record<string, SessionPr[]>;
  /** Session -> the links of plugins' kinds the app held it to, as meta keeps them; added by main's own rule. */
  heldLinks: HeldLinksById;
  /** How the app closed before this window, as main's log says. */
  lastClosed: ClosedHow;
  openSessions: string[];
  runningSessions: string[];
  /** Open session -> the tasks claude had scheduled for it when its claude went, as the open tabs were last written. */
  scheduledWhenStopped: Record<string, ScheduledTask[]>;
  activeSession: string | null;
  activeSessionByProject: Record<string, string>;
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
  /** What GitHub says of each PR, by its key (`prKey`), as main would answer for it; a PR left out has no status. */
  prStatuses: Record<string, PrStatus>;
  /** Why main could not ask GitHub, as it would say; null for nothing wrong. */
  prProblem: string | null;
  /** The page of the PR each branch opened in the browser became, by `<repository>\n<head>`, as main would find it; one left out has no PR yet. */
  createdPrs: Record<string, string>;
  /** The page of the PR each posted review or comment id belongs to, by its id, as main would find it; one left out is an id GitHub does not know. */
  nodePrs: Record<string, string>;
  /** What each number a comment was posted on is, by `<repository>#<number>`, as main would find it: the page of the PR it is, or null for an issue; one left out is a number GitHub does not know. */
  numberPrs: Record<string, string | null>;
  historyPins: Record<string, HistoryPin>;
  /** Session id -> its transcript's exchanges, as main reads them; a listed session left out has no history the stand-in can answer for, and one the listing does not have has no transcript yet. */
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
  /** What main reads of a file's changes since a session first changed it, by session id and then absolute path; a file left out is one the session never changed. */
  sessionFiles: Record<string, Record<string, SessionFileDiff>>;
  /** The files main reads a session's file tools read or changed, by session id; a session left out touched none. */
  touched: Record<string, TouchedFile[]>;
  /**
   * What main reads of each folder All files lists, by absolute path, as git marks its entries outside an ignored folder; a folder left out cannot be read.
   * A check changes one while the window runs to change the folder on disk.
   */
  listings: Record<string, FolderListing>;
  /** What main says an Editor window was made for; null in the main window, which main names no file for. */
  detached: DetachedFile | null;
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
export interface BridgeCall {
  name: keyof ClaudeUiApi;
  args: unknown[];
}

/** The subscriptions a check can fire, by the name the window subscribes with. */
export type BridgeEvent = Extract<keyof ClaudeUiApi, `on${string}`>;
export type BridgeEventArgs<K extends BridgeEvent> = Parameters<Parameters<ClaudeUiApi[K]>[0]>;

export const HOME = '/home/tester';
export const PROJECT = `${HOME}/projects/demo`;
export const CONFIG_ROOT = `${HOME}/.config/claude-ui/config`;

/** A session in the demo project, with whatever a check needs different. */
export function session(overrides: Partial<SessionSummary> = {}): SessionSummary {
  const id = overrides.id ?? '00000000-0000-4000-8000-000000000001';
  return {
    id,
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
    prs: [],
    goneFiles: [],
    prCreates: [],
    postedNodes: [],
    postedNumbers: [],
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

/** No layout file, and the session list's pick kept on this machine as the Finished view, so the list starts on the finished sessions. */
export const onFinished = (): Pick<BridgeFixture, 'layout'> => ({
  layout: { configRoot: CONFIG_ROOT, file: `${CONFIG_ROOT}/layouts/default.json`, status: 'missing', error: null, json: null, types: [], local: localLayoutWith({ sessions: { view: 'finished' } }) },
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
 * A first run with one session and no layout file: the default layout, nothing pinned, open or filtered.
 * One session because without one the window drops the stored project, and every panel then says "Pick a project".
 * The `uiState` is main's own first-run state, the function both use; neither settings file is there.
 */
export function defaultFixture(): BridgeFixture {
  const one = session();
  return {
    sessions: [one],
    pinned: [],
    finished: {},
    finishedWith: {},
    finishFails: null,
    notes: {},
    needsYou: {},
    needsYouHistory: {},
    bundledNeedsYou: NO_NEEDS_YOU_TYPES,
    bundledViews: [],
    yourViews: [],
    pluginsInForce: [],
    pluginsLeftOut: [],
    // Kept before, so a check with linked PRs sees no first run unless it asks for one.
    prSeen: {},
    prSeenReadFails: 0,
    needsYouSeen: null,
    setAside: {},
    kept: {},
    prLinks: {},
    heldLinks: {},
    pluginLinks: [],
    lastClosed: 'quit',
    openSessions: [],
    runningSessions: [],
    scheduledWhenStopped: {},
    activeSession: null,
    activeSessionByProject: {},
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
    prStatuses: {},
    prProblem: null,
    createdPrs: {},
    nodePrs: {},
    numberPrs: {},
    historyPins: {},
    history: {},
    layout: { configRoot: CONFIG_ROOT, file: `${CONFIG_ROOT}/layouts/default.json`, status: 'missing', error: null, json: null, types: [], local: noLocalLayout() },
    folders: { config: CONFIG_ROOT, logs: `${HOME}/.config/claude-ui/logs`, views: `${CONFIG_ROOT}/views` },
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
    sessionFiles: {},
    touched: {},
    listings: {},
    detached: null,
    underPointer: null,
    diskFiles: [],
    fileTimes: {},
    changedSources: [],
    bases: { candidates: {}, counts: {}, repoOf: {}, kept: {}, gone: [] },
  };
}
