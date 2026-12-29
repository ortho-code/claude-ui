import type { Locator, Page } from '@playwright/test';
import type { PluginRead } from '../testing/interface.js';
import type { BaseCandidate, DiffBases, DiffFile, DiffQuestion, DiffSummary, FileDiff, FolderListing, SessionFileDiff, SessionStart, TouchedFile } from '../diff.js';
import type { Exchange } from '../history.js';
import type { Openable } from '../opening.js';
import type { ClosedHow, ReasonLink } from '../sessions.js';
import type { PluginWindowFrom, PluginWindowInfo } from '../windows.js';
import type { CheckLayout, CheckSession, CheckTest, PluginApp, PluginBoot, WindowChecks } from './interface.js';

// What `@claude-ui/plugin-kit/window/experimental` gives a plugin's window checks beyond what is promised: how the app's window talks to main, and what main answers the plugins the app ships.

/** A session with more of what the app reads of it, for a check of what one of these changes. */
export interface SessionDetail extends CheckSession {
  /** Its transcript's path; empty for a session claude has not written yet. */
  transcript: string;
  /** The worktree it left, by name, and whether it left by claude's own tool. */
  leftWorktree: string;
  movedOutOfWorktree: boolean;
  /** The other checkout of its repository it works in, by its root. */
  workCwd: string;
  checkouts: { root: string; at: string; gone: boolean; own: boolean }[];
  isSibling: boolean;
  siblingIds: string[];
  /** The older copies of its transcript Claude Code kept. */
  supersededCopies: { stamp: string; at: number; missing: number }[];
  /** The files its links open that are gone from disk. */
  goneFiles: string[];
  cwdExists: boolean;
  repoRootExists: boolean;
}

/** What the window keeps of its view: the folds of the session list and of the tab bar, and the Editor's picks, which the stand-in for main keeps here. */
export interface WindowState {
  collapsedProjects: string[];
  collapsedGroups: string[];
  collapsedParents: string[];
  tabBarExpanded: boolean;
  editor?: unknown;
}

/** Why a session needs you: it was running when the app closed, a link of it changed, or a plugin marked it. */
export type CheckReason = { type: 'app.was-running'; at: number; how: ClosedHow } | { type: string; at: number; link: ReasonLink } | { type: `${string}/${string}`; at: number };

/** The groups and the pieces of work, handed to the groups and the parents plugins as what they keep. */
export interface CheckGroups {
  groups?: { id: string; name: string; repoRoot: string }[];
  groupOf?: Record<string, string>;
  parents?: string[];
  parentOf?: Record<string, string>;
}

/** The groups and nested sessions a check arranges on the stand-in plugins: `shelves` with the shelf each session is `on`, and `heads` with the head each session is `under`; `settings` is what else settings.json holds. */
export interface Arrangement {
  shelves?: { id: string; name: string; project: string }[];
  on?: Record<string, string>;
  heads?: string[];
  under?: Record<string, string>;
  settings?: Record<string, unknown>;
}

/** What the app keeps for a panel. */
export interface PanelKept {
  sessions: Record<string, never>;
  lastGroup: Record<string, string | null>;
  entry?: unknown;
  bySession?: Record<string, unknown>;
}

/** A pin of the history. */
export interface CheckPin {
  kind: 'request' | 'reply';
  session: string;
  text: string;
  time: string;
  pinnedAt: number;
}

/** A view file: its name, or for a plugin's its path in the plugin, such as `views/open.jsonc`. */
export interface CheckViewFile {
  name: string;
  json: unknown;
}

/** The bases main keeps and offers for a checkout's changes: the candidates and each one's count by checkout, each checkout's repository, what is kept by repository, and the refs that no longer resolve; a keep waits while `holding`. */
export interface CheckBases {
  candidates: Record<string, BaseCandidate[]>;
  counts: Record<string, Record<string, number | null>>;
  repoOf: Record<string, string>;
  kept: Record<string, DiffBases>;
  gone: string[];
  holding?: boolean;
}

export interface ExperimentalBoot extends Omit<PluginBoot, 'sessions'> {
  sessions?: (CheckSession | SessionDetail)[];
  /** Each session's status: `busy`, `ready`, `background` or `waiting`. */
  statuses?: Record<string, string>;
  needsYou?: Record<string, CheckReason[]>;
  /** The view files in the config folder, and those of each plugin by its name. */
  yourViews?: CheckViewFile[];
  pluginViews?: Record<string, CheckViewFile[]>;
  uiState?: WindowState;
  groupState?: CheckGroups;
  /** Each child finished with a parent, by the child's id. */
  finishedWith?: Record<string, string>;
  /** The session the tabs return to in each project. */
  returnTo?: Record<string, string>;
  /** The tasks claude had scheduled for a session when its claude went. */
  scheduledWhenStopped?: Record<string, { prompt: string; recurring: boolean; cron: string | null }[]>;
  panelData?: Record<string, PanelKept>;
  /** Each session's requests and replies; none for a session booted with and left out here. */
  history?: Record<string, Exchange[]>;
  historyPins?: Record<string, CheckPin>;
  /** A session's older copy, by `<session id>:<stamp>`. */
  copies?: Record<string, { exchanges: Exchange[]; notInCurrent: string[] }>;
  /** What git says of each checkout: its changes by question, each file's diff by path, and its working tree's fingerprint. */
  diffs?: Record<string, Partial<Record<DiffQuestion, DiffSummary>>>;
  fileDiffs?: Record<string, Record<string, FileDiff>>;
  trees?: Record<string, string | { error: string }>;
  bases?: CheckBases;
  /** The repositories inside a folder, and the folders not scanned for them yet. */
  nested?: Record<string, string[]>;
  unscanned?: string[];
  /** What a session changed and read of files, by session id. */
  sessionFiles?: Record<string, Record<string, SessionFileDiff>>;
  touched?: Record<string, TouchedFile[]>;
  listings?: Record<string, FolderListing>;
  goneFolders?: string[];
  /** The files on disk, by absolute path, and those changed since a link to them was given. */
  diskFiles?: string[];
  changedSources?: string[];
  wsl?: boolean;
  /** The window under the pointer as a dragged tab is let go outside the page: a plugin's window by its id, or the main one. */
  underPointer?: number | 'main' | null;
  /** Each path's Windows form. */
  windowsPaths?: Record<string, string>;
}

/** What the window asks main, or a shipped plugin's window code its main code, and each look at git the stand-in for main takes for them, by name. */
export type CheckCall =
  | 'clearNeedsYou'
  | 'closeTerminal'
  | 'diffBaseCount'
  | 'diffFile'
  | 'diffSummary'
  | 'findRepositories'
  | 'finish'
  | 'keepPicks'
  | 'keepPluginData'
  | 'keepPluginSession'
  | 'knownRepositories'
  | 'listFolder'
  | 'markNeedsYou'
  | 'openExternal'
  | 'openPluginWindow'
  | 'pluginWindowAt'
  | 'recordDecided'
  | 'resolvePaths'
  | 'sendPluginWindow'
  | 'setDiffBase'
  | 'setHeldSessions'
  | 'setLayoutState'
  | 'settleNeedsYouOf'
  | 'setUiState'
  | 'startTerminal'
  | 'togglePin'
  | 'unfinish'
  | 'watchFolders';

/** What main, or the Explorer's main code, tells the window, by name, with what it says. */
export interface CheckEvents {
  onFolderChanged: [dir: string];
  onOpenFailed: [url: string, problem: string];
  onOpenInMainWindow: [thing: Openable];
  onPluginMainStopped: [name: string, reason: string];
  onPluginWindowList: [plugin: string, windows: PluginWindowInfo[]];
  onPluginWindowMessage: [plugin: string, from: PluginWindowFrom, message: unknown];
  onQuitting: [];
  onRepositoriesFound: [dir: string];
  onSessionsChanged: [];
  onSessionStart: [id: string, tab: string, source: string];
  onSessionStatus: [id: string, status: string, tab: string, event: string, background?: string[], prompt?: string, source?: string];
  onTerminalData: [id: number, data: string];
  onTerminalExit: [id: number, exitCode: number, signal?: number];
}

/** How the window started a claude, the second argument of a `startTerminal` call: the session to create or to resume, and the tab it runs in. */
export interface TerminalLaunch {
  sessionId?: string;
  resumeSessionId?: string;
  fork?: boolean;
  name?: string;
  worktree?: string;
  prompt?: string;
  tabToken?: string;
}

export interface ExperimentalApp extends PluginApp {
  boot: (input: ExperimentalBoot) => Promise<void>;
  /** Load the page of a plugin's window of its own, told which it is. */
  bootPluginWindow: (self: { plugin: string; id: number; data: unknown } | null, input?: Omit<ExperimentalBoot, 'plugins' | 'runs' | 'mains' | 'printed'>) => Promise<void>;
  /** The arguments of every call to `name` so far, in order. */
  calls: (name: CheckCall) => Promise<unknown[][]>;
  /** Tell the window of something as main would; answers how many listened. */
  emit: <K extends keyof CheckEvents>(name: K, ...args: CheckEvents[K]) => Promise<number>;
  /** Hold every answer to `name` until `release(name)`, as main still working on it would. */
  hold: (name: CheckCall) => Promise<void>;
  release: (name: CheckCall, order?: 'called' | 'last first') => Promise<void>;
  /** The view the window last asked main to keep, or nothing before it first has. */
  saved: () => Promise<WindowState | undefined>;
  /** List `sessions` from now on, and tell the window the listing changed. */
  listOnDisk: (sessions: (CheckSession | SessionDetail)[]) => Promise<void>;
  /** Change the settings file, and tell the window as main does. */
  settingsOnDisk: (settings: CheckSettingsFile) => Promise<void>;
}
type CheckSettingsFile = NonNullable<PluginBoot['settings']>;

export interface ExperimentalChecks extends Omit<WindowChecks, 'test' | 'session'> {
  test: CheckTest<ExperimentalApp>;
  session: (over?: Partial<SessionDetail>) => SessionDetail;
  /** The session `withLayout` lists in `PROJECT`. */
  here: SessionDetail;
  /** What the window keeps of its view on a first run. */
  defaultUi: () => WindowState;
  /** Settings under which a menu shows what cannot be done now, dimmed. */
  DIMMED: CheckSettingsFile;
  /** Start the session list on a view filed under a plugin name of its own, `acme/lists`: the sessions not finished, the finished ones, those not finished drawn flat, or two sections. */
  startingOn: (view: 'open' | 'done' | 'flat' | 'split') => { layout: CheckLayout; pluginViews: Record<string, CheckViewFile[]> };
  /** A plugin with a grouping, `acme/shelves/shelf`, for a check of what a plugin does beside groups of sessions: it files a session started on a shelf there, and has Put on shelf and New shelf… in the menus; boot it among `plugins`, with `arranged`. */
  shelvesPlugin: () => Promise<PluginRead>;
  /** A plugin with a nesting, `acme/threads/thread`, for a check of what a plugin does beside nested sessions: a finished head takes its thread along; boot it among `plugins`, with `arranged`. */
  threadsPlugin: () => Promise<PluginRead>;
  /** What the two stand-ins keep for an arrangement, and settings under which the window draws what it arranges. */
  arranged: (arrangement: Arrangement) => { pluginData: Record<string, unknown>; sessionData: Record<string, Record<string, unknown>>; settings: CheckSettingsFile };
  /** Press a session's row or tab, and let its claude print, so the tab on show is live; `pty` is the terminal this start gets, the first unless given. */
  goLive: (page: Page, app: ExperimentalApp, open: Locator, pty?: number) => Promise<void>;
  /** Move the window's clock past the moment in which an exit reads as a failed start. */
  exitLater: (page: Page) => Promise<void>;
  /** Open `thing` through the openers, as a press in a list opens it. */
  opened: (app: ExperimentalApp, thing: Openable) => Promise<number>;
  /** Every change the window asked main to keep of the layout, in order. */
  keptChanges: (app: ExperimentalApp) => Promise<{ id: string; field: 'size' | 'folded' | 'active' | 'view'; value: unknown }[]>;
  /** The request at the top of the history's view, and a line of the history that opens into more. */
  historyAtTop: (page: Page) => Promise<string>;
  historyFold: (page: Page, label: string) => { head: Locator; body: Locator };
  /** What git answers, with what a check does not name filled in: a checkout's changes, one changed file, a file's diff from the lines of a unified diff, and one since a session first changed the file. */
  summary: (over?: Partial<DiffSummary>) => DiffSummary;
  file: (path: string, over?: Partial<DiffFile>) => DiffFile;
  fileDiff: (path: string, hunks: { old: number; new: number; heading?: string; rows: string[] }[], lines?: string[] | null) => FileDiff;
  sessionFile: (diff: FileDiff, start: SessionStart, over?: Partial<Pick<SessionFileDiff, 'gone' | 'identical'>>) => SessionFileDiff;
}
