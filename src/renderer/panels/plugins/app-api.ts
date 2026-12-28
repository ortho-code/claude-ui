import type { LogLevel } from '../../../shared/helpers/log';
import type { WINDOW_API } from '../../../shared/plugins/contract';
import type { PanelCode, PluginPanelHost } from '../contract';
import type { PageFrame } from '../../../shared/editor/pages';
import type { PluginWindowFrom, PluginWindowInfo } from '../../../shared/plugins/windows';
import type { Openable, ShownFile } from '../../../shared/opening';
import type { DrawerEntry, MakeTranscriptReader, SessionSurface } from '../contract';
import type { SessionActionPlace } from '../../rules/session-actions';
import type { LookKit } from './look';
import type { ChangesRead } from '../../../shared/checkouts/checkout-reads';
import type { DiffQuestion } from '../../../shared/diff/types';
import type { LeaveButton } from '../../../shared/config/settings';
import type { TabButtonMark } from '../../rules/claude';
import type { MenuItem } from '../../ui/menu';
import type { SnapshotLink, SnapshotReason } from '../snapshot';

/**
 * THE WINDOW API, version 1: what a plugin's window module is handed as `activate(app)`, and the shape that module has.
 * A change that would break code written against it comes as another major, and one that only adds to it raises the minor (`WINDOW_API_MINOR`); a plugin reaches the app through these places alone, never its store or its bridge.
 */

/** The session on show, as a plugin reads it. */
export interface SessionOnShow {
  id: string;
  /** The folder it works in. */
  cwd: string;
  /** The root of the repository it is in, or its folder outside one. */
  repoRoot: string;
}

/** A session by its id, as a plugin reads it. */
export interface SessionInfo {
  id: string;
  /** Its name as the app shows it: its title, else its first message, else `New: ` and its folder's name. */
  title: string;
  /** Its transcript, by its path; empty for a session claude has not written yet. */
  transcript: string;
  cwd: string;
  repoRoot: string;
  /** Whether its folder is in a git repository. */
  isRepo: boolean;
  /** The checkouts of its repository it worked in, each by its root, whether it is gone, and when the session last changed a file there, empty where it changed none. */
  checkouts: readonly { root: string; gone: boolean; at: string }[];
  /** The older copies of its transcript Claude Code kept when another replaced them, each by its stamp, when it was replaced (ms since the epoch) and how many of its requests the transcript lacks: since 1.6. */
  supersededCopies: readonly { stamp: string; at: number; missing: number }[];
  /** Whether it is finished, which a press on its row does nothing for: since 1.7. */
  finished: boolean;
  /** The session it is drawn under by the nesting drawn, its head's id, so it sits in that one's group whatever its own data says; null for none: since 1.9. */
  nestedUnder: string | null;
  /** Why it cannot be started or resumed here because its folder or worktree is gone, as its menu says it; null otherwise, which does not promise a start succeeds: since 1.9. */
  unstartable: string | null;
  /** What its dot shows, by the app's one rule: claude's status, `stopping`, or the look of the strongest needs-you reason; null for nothing: since 1.10. */
  status: string | null;
  /** Whether its dot shows it read, dimmed, as a session marked read is while its dot shows something other than a stop: since 1.10. */
  read: boolean;
  /** Its project's name, as you named it or its folder's: since 1.10. */
  projectName: string;
  /** How many other sessions of its family there are, 0 for none: since 1.10. */
  siblings: number;
  /** Its worktree mark, muted where it neither runs nor works in a worktree now, with what its tooltip says; null for one that never ran in a worktree and lists no checkouts: since 1.10. */
  worktree: { muted: boolean; tooltip: string } | null;
}

/** Why a session is marked as needing you: every reason, strongest first, and whether a plugin's hold, such as a set-aside mark's, holds them back: since 1.11. */
export interface SessionNeedsYou {
  reasons: readonly SnapshotReason[];
  muted: boolean;
}

/** A session held in the terminal area, its claude running or not: since 1.10. */
export interface SessionRunInfo {
  id: string;
  /** The run itself, a key the same for as long as it is held, while `/clear` or claude's own `/resume` moves it to another session (a resume into one another tab runs leaves it where it was): what a bar keeps its order by. */
  run: string;
  /** No claude behind it. */
  cold: boolean;
  /** Its claude is starting. */
  starting: boolean;
  /** Its claude was asked to leave and has not gone. */
  stopping: boolean;
  /** What a tab says beside its name of a stop claude has not left, "hasn't left"; null otherwise. */
  notLeft: string | null;
}

/** What the button of a session's tab does and draws: what it leaves for, its mark, its words, its tooltip, and whether it can act now: since 1.10. */
export interface LeaveShortcut {
  action: 'stop' | 'close' | 'finish';
  mark: TabButtonMark;
  label: string;
  tooltip: string;
  disabled: boolean;
}

/** The projects, `app.projects`: since 1.10. */
export interface ProjectsApi {
  /** Bring the session list into view and the project's heading in it, unfolded, as the tab bar's project name does; it throws in a window of the plugin's own. */
  reveal(root: string): void;
  /**
   * Select a project by its folder, or All for null, as the project switcher does, the tabs and the session on show following: since 1.11.
   * It throws for a project the app does not list, and in a window of the plugin's own.
   */
  select(root: string | null): void;
  /** Every project's folder in the order you set. */
  order(): readonly string[];
  /** The project on show, by its folder, null in All. */
  shown(): string | null;
  /** A project's name, as you named it or its folder's. */
  name(root: string): string;
  /** Why the project's folder is gone, as the app says it everywhere; null while it is there. */
  gone(root: string): string | null;
  /** Call `listener` whenever the projects, their order, their names or the one on show may have changed, until the function it answers is called. */
  watch(listener: () => void): () => void;
}

/** How the sessions are drawn together: the grouping and the nesting in force, and the groups drawn, `app.structure`: since 1.10. */
export interface StructureApi {
  /** The full name of the grouping the session list and the tab bar draw, as the setting `grouping` names one a plugin in force declares; null where none is drawn: since 1.9. */
  grouping(): string | null;
  /** The full name of the nesting the session list nests by, as the setting `nesting` names one a plugin in force declares; null where none does: since 1.9. */
  nesting(): string | null;
  /** The group session `id` is drawn in, its head's for a session nested under another; null for none. */
  groupOf(id: string): string | null;
  /** Project `project`'s groups, in the order they are drawn. */
  groups(project: string): readonly { id: string; name: string }[];
  /** Call `listener` whenever the groups drawn may have changed, until the function it answers is called. */
  watch(listener: () => void): () => void;
  /**
   * Bring the session list into view and its group `group` of project `project` in it, unfolded and flashed, as the tab bar's group name does, or the project's rows in no group for null: since 1.9.
   * It throws in a window of the plugin's own.
   */
  revealGroup(project: string, group: string | null): void;
  /**
   * Call `listener` with each session you start in a group of the plugin's own grouping, from the group's heading or New session in group, with the grouping's full name and the group's id, before the session's tab is made, so a part it keeps for the session at once, not awaited, files it there from its first draw: since 1.9.
   * It throws in a window of the plugin's own.
   */
  onStartedInGroup(listener: (id: string, where: { grouping: string; group: string }) => void): () => void;
}

/** The terminal area, `app.terminalArea`: the sessions held there, their tabs, and the strip above its pane, all a tab bar draws and does: since 1.10. */
export interface TerminalAreaApi {
  /** The sessions held in the terminal area, running or cold, in the order the terminal area took them up, which a tab bar's drag does not change: since 1.10. */
  runs(): readonly SessionRunInfo[];
  /** Call `listener` whenever the sessions held may have changed, one's start or stop included, until the function it answers is called: since 1.10. */
  watch(listener: () => void): () => void;
  /**
   * Hold sessions `ids` in the terminal area for the plugin, cold where nothing runs them yet, in place of what it held; the plugin going lets them go.
   * A cold session that no plugin holds and that is not on show is let go, its needs-you mark kept: since 1.10.
   */
  hold(ids: readonly string[]): void;
  /**
   * Call `listener` with the sessions an Undo of a close or a finish put back in the terminal area, in the order it put them back, each held again: since 1.10.
   * It throws in a window of the plugin's own.
   */
  onPutBack(listener: (ids: readonly string[]) => void): () => void;
  /**
   * Show session `id`'s tab, opening one without starting claude when it has none, as a session restored at launch is: since 1.6.
   * It throws in a window of the plugin's own.
   */
  showTab(id: string): void;
  /** What the button of session `id`'s tab does and draws for `choice`, a value of a tab bar's button choice, as the tabs plugin's option `button` names one, by the rule a tab's button follows, which while claude is leaving offers the force of that leave (`leaveItem` gives the menu's); null for a session not held, or for no button: since 1.10. */
  tabButton(id: string, choice: LeaveButton): LeaveShortcut | null;
  /**
   * Press the button of session `id`'s tab as `choice` draws it, doing what `tabButton` says, nothing while it is unavailable: since 1.10.
   * It throws in a window of the plugin's own.
   */
  pressTabButton(id: string, choice: LeaveButton): void;
  /**
   * Session `id`'s leave item `action`, Stop session, Close tab or Finished, as its menu builds it, by the menu's rule, which while claude is leaving for another offers the item that takes that leave over: its words, why it is unavailable, null where it is not, whether it is the force of the leave under way, once forceable, and its press; null for a session not held in the terminal area: since 1.10.
   * The press throws in a window of the plugin's own.
   */
  leaveItem(id: string, action: 'stop' | 'close' | 'finish'): { label: string; unavailable: string | null; forces: boolean; press(): void } | null;
  /** Close sessions `ids`' tabs together, as a session's Close tab closes one, each by its menu's rule, never forcing one already closing and leaving one starting as it is: the cold ones at once with one toast whose Undo puts them all back, a running one once its claude has gone, with its own; it throws in a window of the plugin's own: since 1.10. */
  close(ids: readonly string[]): void;
  /**
   * Put a bar of the plugin's and the line under it in the strip above the pane, in place of the one it put there before; null takes it out again, as the plugin going does.
   * Every plugin's bar shows, one above the other, ordered by the plugins' names, the first ending in the full-screen button; it throws in a window of the plugin's own: since 1.10.
   */
  setBar(bar: { el: HTMLElement; edge: HTMLElement } | null): void;
  /** Whether the keyboard is in the terminal of the session on show: since 1.10. */
  typing(): boolean;
  /**
   * Answer, for a switch to a project where no session runs, the session to select there, cold, null for none; one plugin's answer at a time, the last given, taken back as the plugin goes: since 1.10.
   * It throws in a window of the plugin's own.
   */
  returnTo(answer: (project: string) => string | null): () => void;
}

/** The sessions, `app.sessions`: what a plugin reads of them, each slice told of by a subscription, what it hears of them, and what it does with them. */
export interface SessionsApi {
  shown(): SessionOnShow | null;
  byId(id: string): SessionInfo | null;
  /** Every session the app has but one being deleted, finished ones included, in no order to go by: since 1.11. */
  all(): readonly SessionInfo[];
  /** Why session `id` is marked as needing you, no reason where it is not; null for one the app does not have; claude asking or ready is its `status`, not a reason; heard by the slice `statuses`, and whether the app has the session by `sessions`: since 1.11. */
  needsYou(id: string): SessionNeedsYou | null;
  /** Session `id`'s links of the plugins' kinds, as its row draws them, with what each link's plugin last told of it; empty for none; heard by the slice `links`: since 1.11. */
  links(id: string): readonly SnapshotLink[];
  /** Call `listener` whenever one of `slices` changes, until the function it answers is called; `transcripts`, since 1.6, whenever the transcript of the session on show may have grown; `links`, since 1.11, whenever any session's links or what their plugins tell of them may have changed; `statuses` and `marks`, since 1.10, whenever what any session's dot shows or the marks `look.sessionMarks` draws may have changed; a session's project name is heard by `projects.watch`, and the sessions held in the terminal area by `terminalArea.watch`. */
  watch(slices: readonly ('shown' | 'sessions' | 'links' | 'transcripts' | 'statuses' | 'marks')[], listener: () => void): () => void;
  /**
   * Open session `id`: one held in the terminal area as a press on its tab does, showing it in the pane and starting its claude where it is cold; any other as its menu's Open does, its project brought on show, a finished one reopened, one whose folder is gone only said in a toast: since 1.10.
   * With `prompt`, since 1.11, a session that is not running starts with it as its first prompt; one that is running or starting is shown and given nothing, since the app never types into a live session.
   * It throws in a window of the plugin's own.
   */
  open(id: string, options?: { prompt?: string }): void;
  /**
   * Session `id`'s menu for `look.openMenu`, as the kebab of `surface` lists it, its tab's or, since 1.11, that of a panel's row, with `own`, items of the plugin's, under its header; null for a session the app no longer has: since 1.10.
   * It throws in a window of the plugin's own.
   */
  menuItems(id: string, surface: 'tab' | 'panel', own?: readonly MenuItem[]): MenuItem[] | null;
  /**
   * Bring the session list into view and session `id`'s row in it, as a press on the name of the tab on show does: since 1.10.
   * It throws in a window of the plugin's own.
   */
  reveal(id: string): void;
  /** The strongest of sessions `ids` that asks for you, as the tab bar's fold reads the tabs it hides, by the strength order: its state's name (`waiting`, `ready`, or `needs:` and a needs-you type), and the words the fold says it with; null where none asks: since 1.10. */
  asking(ids: readonly string[]): { nudge: string; words: string } | null;
  /**
   * Call `listener` with the session a prompt you typed went to, not one claude started itself, such as a scheduled task's, until the function it answers is called: since 1.8.
   * It throws in a window of the plugin's own.
   */
  onPrompt(listener: (id: string) => void): () => void;
  /**
   * Call `listener` with the sessions each write of a finish finished, once it is written, so a parent finished with its children may come as several calls, until the function it answers is called; what it answers, where it answers a function, is called by the finish's Undo once the sessions are unfinished again: since 1.8.
   * Since 1.9 it is also given `act`, every session the finish was asked to take, widened, one later left out or called off included, so each call can tell what went with what.
   * It throws in a window of the plugin's own.
   */
  onFinish(listener: (ids: readonly string[], act: readonly string[]) => unknown): () => void;
  /**
   * Widen every finish a press asks for, of `ids`, by `rule`, until the function it answers is called: it answers more sessions the finish takes, and a question to ask first, or null; `ticked` says `ids` are the rows the bar of selecting several acts on: since 1.9.
   * The app asks every rule once, leaves out what is finished already, asks one question, joining every rule's, and, where that takes sessions beyond `ids`, finishes it all as one act, with one toast and one Undo; a throw or an answer of another shape is named with the plugin, and the finish goes on without it.
   * It throws in a window of the plugin's own.
   */
  widenFinish(rule: (ids: readonly string[], context: { ticked: boolean }) => { more: readonly string[]; ask?: { title: string; lines: readonly string[] } } | null): () => void;
  /**
   * Widen every unfinish of `ids`, a finish's Undo and a resume in claude included, by the sessions `rule` answers, until the function it answers is called; the app brings back those that are finished: since 1.9.
   * It throws in a window of the plugin's own.
   */
  widenUnfinish(rule: (ids: readonly string[]) => readonly string[]): () => void;
  /**
   * Stop the claude running in each tab of `ids`, as Stop does, closing the tab too with `close`, and say `toast.said` in one toast, at once and again as each claude goes, whose Undo calls `toast.undo` and starts claude again where it stopped it, as `undoRunning` says, reopening what it closed: since 1.8.
   * A tab with no claude running, one starting and one already leaving are left as they are, and the toast comes all the same; it throws in a window of the plugin's own.
   */
  stop(ids: readonly string[], how: { close: boolean; toast: { said: string; undo: () => void } }): void;
  /**
   * Call `listener` each time a session goes on from another, `to` from `from`: a fork (`fork`), the session a `/clear` moves a tab to (`clear`), and one started from another by a plugin's `start` or New session from here (`start`); a fork's and a start's before its tab opens, so what the listener keeps for `to` is there at its first draw: since 1.9.
   * It throws in a window of the plugin's own.
   */
  onContinued(listener: (from: string, to: string, how: 'fork' | 'clear' | 'start') => void): () => void;
  /**
   * Start a new session in folder `cwd` and open its tab, answering its id once the tab is made: the id is minted first and handed to `before`, which may keep a part for it, and awaited, so the session's first draw already reads it; with `from`, the session goes on from that one, heard through `onContinued`: since 1.9.
   * Since 1.11, `name` is the session's name, `prompt` its first prompt, and `group` the group of the grouping drawn it is filed in, by its id (`structure.groups`), as New session in group files one.
   * A throw or a rejection from `before` is named with the plugin, and the session starts all the same; it throws in a window of the plugin's own.
   */
  start(cwd: string, options?: { from?: string; before?: (id: string) => unknown; name?: string; prompt?: string; group?: string }): Promise<string>;
  /**
   * Ask for a name in the app's own dialog and start a session in a new git worktree of project `project`, in `group` as `start` files one; a cancelled dialog starts nothing, and a project whose folder is gone or that is no git repository is only said in a toast: since 1.11.
   * It throws in a window of the plugin's own.
   */
  startInWorktree(project: string, options?: { group?: string }): Promise<void>;
  /**
   * Ask for a name in the app's own dialog and fork session `id`, as Fork this session does; a cancelled dialog starts nothing, one whose folder is gone is only said in a toast, and one the app does not have is left: since 1.11.
   * It throws in a window of the plugin's own.
   */
  fork(id: string): Promise<void>;
  /**
   * Finish sessions `ids`, as Finished does, with the plugins' rules that widen it and the question they ask, its toast and its Undo; a claude running in one is asked to leave first, and that one is finished once it has gone: since 1.11.
   * It answers whether the finish went ahead: false where the question was called off, or none of `ids` is an unfinished session the app has whose claude is not starting; it rejects in a window of the plugin's own.
   */
  finish(ids: readonly string[]): Promise<boolean>;
  /**
   * Call `listener` with the sessions a delete you confirmed moved to the trash, once gone, those whose delete failed or took over 30 seconds left out: since 1.9.
   * It throws in a window of the plugin's own.
   */
  onDelete(listener: (ids: readonly string[]) => void): () => void;
}

/** The openers, `app.openers`: opening what is pressed, by whoever opens it, and what this plugin opens, of the kinds its manifest declares in `opens`. */
export interface OpenersApi {
  open(thing: Openable): void;
  register<K extends 'file' | 'page'>(kind: K, opener: (thing: Extract<Openable, { kind: K }>) => void): () => void;
  /**
   * Open `link`, pressed in what the plugin draws, as a link claude prints in its terminal opens: one naming a file, a relative path read from `folder`, opens it, saying so where no file is there, and any other goes to the browser: since 1.7.
   * It throws in a window of the plugin's own.
   */
  openLink(link: string, folder: string): void;
  /** Say, as the opener of files, which file it shows for the tab on show, null for none; the file is unsaid again as the plugin goes, where it said the file on show last. */
  setShown(file: ShownFile | null): void;
  /** The file the opener of files shows for the tab on show, whoever opens files; `watchShown` is told each change. */
  shown(): ShownFile | null;
  watchShown(fn: () => void): () => void;
}

/** The drawer over the terminal area, which a plugin may hold an element of its own in, listed on its rail as `entry` says. */
export interface DrawerApi {
  hold(el: HTMLElement, entry: DrawerEntry): () => void;
  show(el: HTMLElement): void;
  hide(el: HTMLElement): void;
  /** The drawer's Full screen button, for the head of what it shows. */
  fullScreenButton(): HTMLButtonElement;
  /** Bring the terminal area the drawer stands in into view. */
  bringIntoView(): void;
}

/** The plugin's windows of its own, which the app makes and its window code fills, each running that code told which window it is in. */
export interface WindowsApi {
  /** Where this code runs: the main window, or one of the plugin's windows by its id. */
  readonly self: PluginWindowFrom;
  /** Open a window of the plugin's own, titled `title`, with its window code started there and handed `data`; answers its id. */
  open(options: { title: string; data: unknown }): Promise<number>;
  /** In one of its windows, what it was opened with; null in the main window. */
  data(): unknown;
  /** Send `message` to the plugin's code in one of its windows, or in the main window; one sent before that code listens is handed to it once it does, and one to a window that is not open is dropped. */
  send(to: PluginWindowFrom, message: unknown): void;
  /** Hear what the plugin's code in another window sends here, and from where. */
  on(fn: (message: unknown, from: PluginWindowFrom) => void): () => void;
  /** Its windows, each with when it last had the focus and last came to the top; `watch` is told each change. */
  list(): readonly PluginWindowInfo[];
  watch(fn: () => void): () => void;
  /** Bring window `id` forward without taking the focus. */
  raise(id: number): void;
  /** Title the window this code runs in, one of the plugin's own; the main window's title is the app's, and it throws there. */
  setTitle(title: string): void;
  /** The plugin's window, or the main window, at a screen point, the window this code runs in apart; null for none. */
  at(point: { x: number; y: number }): Promise<PluginWindowFrom | null>;
}

/**
 * A checkout's changes, as git says them for a question, read by the app once for every plugin and window that follows the checkout, whoever asked: since 1.2.
 * A read is a summary of the changed files, or git's own words where it could not give one.
 */
export interface CheckoutsApi {
  /**
   * Hear every read of the changes of the checkout at `root` for `question`, whoever asked, unless it says what the last one told did about the same tree; the checkout's working tree is watched while anyone follows it.
   * What it returns stops it, and the app stops it as the plugin goes.
   */
  follow(root: string, question: DiffQuestion, heard: (read: ChangesRead) => void): () => void;
  /** Read the changes of the checkout `dir` is in for `question` now, joining a read of the same already under way; the checkout's followers hear it before it is answered. */
  read(dir: string, question: DiffQuestion): Promise<ChangesRead>;
  /** The question the first follower in this window still following the checkout at `root` follows, of any plugin, such as a list showing it; null while none does. */
  followedQuestion(root: string): DiffQuestion | null;
}

/** What an action is told of the menu it is asked for. */
export interface SessionActionContext {
  /** Where the menu was opened: the session's row, its tab, or a panel's row naming it. */
  surface: SessionSurface;
}

/** An item a plugin adds to a session's menu, on every surface that builds it: since 1.3. */
export interface SessionAction {
  /** Its id in the plugin, lowercase letters, digits, hyphens and underscores; its full name is the plugin's name and its id, `<vendor>/<name>/<id>`. */
  id: string;
  /** Where in the menu it goes, after the app's own items of that place, the plugins' items by their full names, unless its item gives `before`. */
  place: SessionActionPlace;
  /** `true` to add it to a finished session's menu too; without it, only to a session not finished. */
  finished?: boolean;
  /** The item for `session`, or null to leave it out of this session's menu; asked each time the menu is built. */
  item(session: SessionInfo, context: SessionActionContext): SessionActionItem | null;
  /**
   * Its item for several sessions at once, or null to leave it out: on `bar`, the bar of selecting several, for the sessions ticked; on `closed`, a close's toast, for the sessions whose tabs it closed, with `putBack` putting those tabs back, for an Undo of the action's own, and `again` raising the close's toast again, for an action called off: since 1.8.
   * Without it, the action is offered one session at a time only.
   */
  several?(sessions: readonly SessionInfo[], context: { surface: 'bar' | 'closed'; putBack?: () => void; again?: () => void }): SessionActionItem | null;
}

/** What an action's item says and does: a press runs `run`, or opens `submenu`, one of the two, and neither is needed while it is `unavailable`. */
export interface SessionActionItem {
  label: string;
  /** Why it cannot be taken now: the item is drawn dimmed with it, or left out, as `unavailableItems` says; empty, the item is left out as one whose `item` threw. */
  unavailable?: string;
  /** What a press does, never called while `unavailable` is given; it may answer a promise of whether it went ahead, for the bar of selecting several, which unticks nothing where it comes to false, such as for a dialog called off (since 1.8). */
  run?(): unknown;
  /**
   * The items a press opens in place of a run, each with a `run` and none with a submenu of its own: since 1.9.
   * In the bar of selecting several its button opens them as a menu; a close's toast, which holds no menus, leaves such an item out.
   */
  submenu?: readonly SessionActionItem[];
  /**
   * The names of the items it goes just before, the first of them that is there, by the names `sessionActions` gives them, such as `finish` or `acme/todo/later`: in a session's menu among the items of its place, in the bar of selecting several among the bar's buttons on show (`finish`, `stop`, `unfinish`, `delete` and the plugins'); none, or none there, and it goes where it would have gone, in the menu where the action's `place` puts it, on the bar after the bar's own: since 1.10.
   * A close's toast and a submenu keep their order, and a submenu's item has none.
   */
  before?: readonly string[];
  /** Ticked, as the item a choice stands at, in a submenu: since 1.9. */
  checked?: boolean;
  /** A rule between items, in place of an item; the menu leaves out one at its start or its end, or beside another: since 1.9. */
  separator?: true;
}

/**
 * A heading of the session list whose menu a plugin adds to: a project's, by its folder, the root its sessions group under, or a group's, by the grouping drawn, its full name, and the group's id in it; `filtered` while a filter narrows the list, which then leaves out a group with nothing in it, and a neighbour a move would pass: since 1.9.
 */
export type SessionHeading = ({ kind: 'project'; project: string } | { kind: 'group'; project: string; grouping: string; group: string }) & { filtered: boolean };

/** Where on a heading's menu a plugin's item goes: `create`, after the ways to start or make something there; `own`, after the heading's own items, such as Rename… and Copy path. */
export type HeadingActionPlace = 'create' | 'own';

/** An item a plugin adds to a heading's menu: since 1.9. */
export interface HeadingAction {
  /** Its id in the plugin, written as a session action's is; one no other heading action of the plugin has. */
  id: string;
  place: HeadingActionPlace;
  /** The item for `heading`, or null to leave it out of that heading's menu; asked each time the menu is built. */
  item(heading: SessionHeading): SessionActionItem | null;
}

/** What a plugin's `settle` took off, by session, to hand back to `restore`; the plugin reads nothing in it. */
export type NeedsYouSettled = Readonly<Record<string, readonly unknown[]>>;

/** Marking sessions as needing you for the plugin's own types, those its manifest's `needsYou` declares without `of`, which only its code marks: since 1.8. */
export interface NeedsYouApi {
  /**
   * Mark sessions `ids` as needing you for the plugin's type `type`, by its own id, from `at` (ms since the epoch); with `ifNone`, only those that need you for nothing yet, one that does losing its read mark all the same, as news.
   * A finished session is never marked, nor any while the type is switched off or is not one of the plugin's own without `of`; a session marked loses its read mark, as for any new reason.
   * It throws for an id that is not lowercase letters, digits, hyphens and underscores, and in a window of the plugin's own.
   */
  mark(ids: readonly string[], type: string, at: number, options?: { ifNone?: boolean }): void;
  /**
   * Take the plugin's reasons of `type` off sessions `ids`, each into its history as settled by the plugin; answers what it took off, for `restore`.
   * It throws as `mark` does.
   */
  settle(ids: readonly string[], type: string): NeedsYouSettled;
  /**
   * Put back what `settle` took off, as it was.
   * It throws in a window of the plugin's own.
   */
  restore(settled: NeedsYouSettled): void;
}

/** The plugin's own options, as `plugins` in the settings gives them by its name: since 1.8. */
export interface PluginOptionsApi {
  /**
   * Each option its manifest declares, as the settings give it, else at its default, left out where it has neither; one the settings give wrong is left out on its own, as its script's is, and the log names it.
   * In an `activate` as the window starts, answered from the settings already, since the window reads them before it activates any plugin; a plugin switched on or changed later may activate before the settings that name it arrive, which `watch` then hears; it throws in a window of the plugin's own, which holds no settings.
   */
  get(): Readonly<Record<string, unknown>>;
  /** Call `listener` whenever what `get` answers changes, until the function it answers is called; it throws in a window of the plugin's own. */
  watch(listener: () => void): () => void;
}

/** What the app keeps for the plugin beside each session, which it never reads and drops once the session is gone: since 1.4. */
export interface SessionDataApi {
  /** The plugin's part for session `id` as last kept, undefined for none; at once, since the main window holds every part before `activate` runs, and always undefined in a window of the plugin's own, which holds none. */
  get(id: string): unknown;
  /**
   * Keep `data` for session `id`, null forgetting it: the window holds it at once, and the promise settles once it is written.
   * It throws for data JSON cannot write, and in a window of the plugin's own.
   */
  keep(id: string, data: unknown): Promise<void>;
  /** Hear each change of the plugin's parts, its own keeps and a deleted session's part dropped; answers what stops it. */
  watch(listener: () => void): () => void;
  /** Every part the plugin keeps, by session id, as `get` reads each: since 1.8. */
  all(): ReadonlyMap<string, unknown>;
}

/** What the app keeps for the plugin that is no session's, one part of its own, which it never reads: since 1.9. */
export interface PluginDataApi {
  /** Its data as last kept, undefined for none; at once, since the main window holds every plugin's data before `activate` runs, and always undefined in a window of the plugin's own, which holds none. */
  get(): unknown;
  /**
   * Keep `data`, null forgetting it: the window holds it at once, and the promise settles once it is written.
   * It throws for data JSON cannot write, and in a window of the plugin's own.
   */
  keep(data: unknown): Promise<void>;
  /** Hear each change of its data, its own keeps among them, but a keep of the very object `get` answered, which is the same data to it; answers what stops it. */
  watch(listener: () => void): () => void;
}

/** Noting in the usage record what you decided of sessions through the plugin: since 1.8. */
export interface UsageApi {
  /**
   * Note that `act`, by its own id, named by the plugin's full name in the record, was taken on sessions `ids`; `by: 'prompt'` where a prompt there took it rather than you.
   * Nothing is noted for no ids.
   */
  decided(act: string, ids: readonly string[], by?: 'prompt'): void;
}

/** Where the session list's row draws a mark: on the line under its title, as a button at the row's end, or, since 1.10, as the row's left edge, muted, on every row but a finished session's, the mark itself drawn on no other surface. */
export type MarkPlace = 'line' | 'end' | 'edge';

/** What a mark says of one session on one surface, when it is asked. */
export interface SessionMarkSaid {
  /** The mark itself, with its tooltip, what a press does, none for a mark that only informs, and its icon by name from the app's set where it differs from the mark's own, since 1.5; null for no mark on this surface, its lines still said. */
  mark: { tooltip: string; press?: () => void; icon?: string } | null;
  /** A line of the session row's tooltip, after the app's own; asked on `row` alone. */
  tooltipLine?: string;
  /** A line of the session menu's header, after the app's own and before why the session cannot run, on every surface the menu opens on. */
  headerLine?: string;
  /** A line among the row's states, after the app's own, where a view's section lists each state a session is in (`"lines": "state"`); asked on `row` alone: since 1.8. */
  stateLine?: string;
}

/** A mark a plugin draws on a session wherever a list or a tab bar draws the session, and the lines it adds to the session row's tooltip and its menu's header. */
export interface SessionMark {
  /** Its id in the plugin, one its manifest's `marks` lists; its full name `<vendor>/<name>/<id>`, which a section's `hides` names and its class is made from. */
  id: string;
  /** Its icon, by name from the app's set, as a kind's mark's. */
  icon: string;
  /**
   * `end` to draw it on the session list's row as a button at the row's end, before its menu, since 1.5; without it, at the end of the line under the title.
   * Every other surface draws it among its marks either way.
   */
  at?: MarkPlace;
  /** What it says of `session` on `surface`, asked each time that surface draws the session, the plugin's parts beside each session changing among them; null for nothing there. */
  of(session: SessionInfo, context: { surface: SessionSurface }): SessionMarkSaid | null;
}

/** Marking sessions: since 1.4. */
export interface MarksApi {
  /**
   * Draw `mark`; what it answers takes it off, and the app takes it off as the plugin goes.
   * It throws for an id the manifest's `marks` does not list or the plugin registered already, and in a window of the plugin's own, which draws no sessions.
   */
  register(mark: SessionMark): () => void;
}

/** Adding to what can be done with a session: since 1.3. */
export interface ActionsApi {
  /**
   * Add `action` to every session's menu; what it answers takes it out again, and the app takes it out as the plugin goes.
   * It throws for an id that is not lowercase letters, digits, hyphens and underscores, for a place that is none of `SessionActionPlace`, for an id the plugin has registered already, and in a window of the plugin's own, which has no session menus.
   */
  register(action: SessionAction): () => void;
  /**
   * Add `action` to every heading's menu it gives an item for, after the app's own of its place; what it answers takes it out again, and the app takes it out as the plugin goes: since 1.9.
   * It throws as `register` does, for a place that is none of `HeadingActionPlace`.
   */
  registerHeading(action: HeadingAction): () => void;
}

/** A view of the session on show of the plugin's own, which the terminal area places in its drawer or over a cold tab's pane, with its bar beside the terminals and Ctrl+Shift+↑ and ↓ to step through it: since 1.6. */
export interface TranscriptReaderApi {
  /**
   * Register the view `make` builds, handed the place the terminal area offers it; what it answers takes it off, and the app takes it off as the plugin goes.
   * It throws while another view is registered, the app's own history or another plugin's, and in a window of the plugin's own, which has no terminal area.
   */
  register(make: MakeTranscriptReader): () => void;
}

/** Calling the plugin's own main-side code, and hearing what it sends. */
export interface MainApi {
  call(method: string, ...args: unknown[]): Promise<unknown>;
  on(event: string, fn: (...args: unknown[]) => void): () => void;
  /** Call `fn` each time the main code started again after it stopped and its `activate` is done, having lost whatever it held, such as a watch it was asked for, so the plugin can ask for it again. */
  onRestart(fn: () => void): () => void;
}

export interface AppApi {
  /** The major of the window API this build has. */
  readonly version: typeof WINDOW_API;
  /** Its minor, which a plugin naming an older one reads, as 0 where it is missing on a build before 1.1, to use what a later minor added only where the build has it. */
  readonly minor: number;
  readonly plugin: { name: string };
  sessions: SessionsApi;
  /** The projects, their order, names and the one on show: since 1.10. */
  projects: ProjectsApi;
  /** The grouping and the nesting in force, the groups drawn, and which a session is drawn in: since 1.10. */
  structure: StructureApi;
  /** The terminal area: the sessions held there, their tabs, and the strip above its pane: since 1.10. */
  terminalArea: TerminalAreaApi;
  openers: OpenersApi;
  drawer: DrawerApi;
  /**
   * Call the plugin's own main-side code, and hear what it sends; its manifest names it in `main`.
   * A call rejects when that code stops.
   */
  main: MainApi;
  /** Draw the panels of type `name`, the last folder of one of its manifest's `panels`, such as `notes` for `acme/notepad/notes`, with the panel contract the app's own types draw with; only a type whose `panel.json` is of kind `window` has its panels drawn so, its options checked against that file before it mounts. */
  panels: { register(name: string, type: PanelCode<PluginPanelHost>): () => void };
  /** A checkout's changes, read once for every plugin following them: since 1.2. */
  checkouts: CheckoutsApi;
  /** Items of its own in a session's menu: since 1.3. */
  actions: ActionsApi;
  /** Its own part beside each session, kept by the app: since 1.4. */
  sessionData: SessionDataApi;
  /** Its own data that is no session's, kept by the app: since 1.9. */
  data: PluginDataApi;
  /** Marks of its own on a session, and lines in its tooltip and menu's header: since 1.4. */
  marks: MarksApi;
  /** A view of the session on show of its own: since 1.6. */
  transcriptReader: TranscriptReaderApi;
  /** Its own options, as the settings give them: since 1.8. */
  options: PluginOptionsApi;
  /** Sessions marked as needing you for its own types: since 1.8. */
  needsYou: NeedsYouApi;
  /** What it decided of sessions, in the usage record: since 1.8. */
  usage: UsageApi;
  /** The app's own components, drawn from its tokens: its menus, tooltips, tabs, header buttons and icons, as the app draws with them. */
  look: LookKit;
  windows: WindowsApi;
  /** A link's page as a frame shows it: `frame(session, url)` gives the address a frame loads the page of session `session`'s link to `url` from, whether its file is gone, and whether it changed since the link was given. */
  pages: { frame(session: string, url: string): Promise<PageFrame> };
  /** Write a line to the app's log, named with the plugin, cut at 4,000 characters with its name; it throws for a level the log does not have: since 1.11. */
  log(level: LogLevel, message: string): void;
  /** Say a problem of the plugin's own on the line under the window, named with the plugin, in place of the last one it said; null, since 1.11, takes that one back. */
  problem(text: string | null): void;
  /** What `activate` of plugin `name` answered, for a plugin whose manifest requires it; it throws for any other. */
  required(name: string): unknown;
  /**
   * What `activate` of plugin `name` answered, for a plugin whose manifest recommends it, while that plugin is in force and its code is loaded; null otherwise: since 1.8.
   * It throws for a plugin the manifest does not recommend.
   */
  recommended(name: string): unknown;
  /** Whether the app is quitting, which ends every claude it runs, each session's run going as its claude does, so what a plugin keeps of them is kept from before the quit; false in a window of the plugin's own, which holds no session: since 1.10. */
  quitting(): boolean;
}

/** A plugin's window module: `activate` is handed the API and answers what it offers the plugins requiring it; `deactivate`, where given, is called as it goes, before the app takes back everything it registered. */
export interface PluginWindowModule {
  activate(app: AppApi): unknown;
  deactivate?(): void;
}
