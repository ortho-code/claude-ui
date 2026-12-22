import type { LeaveAction, TabButtonMark } from '../rules/claude';
import type { MenuItem } from '../ui/menu';
import type { IconName } from '../../shared/helpers/icons';
import type { HeldLink } from '../../shared/plugins/contract';
import type { PanelSlot } from './layout';
import type { OptionsDecl } from '../../shared/options';

/**
 * The contract between the panel tree and every panel type, the app's own and the kinds behind the config folder's types alike: what a type declares, what the tree hands a mounted panel (its host), and what the tree drives it through.
 * Types only, so every module imports it with `import type` and none of it reaches the bundle; which is also why nothing that must be bundled, a stylesheet included, can live beside it.
 */

/** What the LAYOUT knows about a type: how to draw and place an entry of it, and nothing about its options. */
export interface PanelTypeDecl {
  name: string;
  /**
   * The title an entry gets when it names none, from its options where they give one; null when they do not, and the layout uses the id.
   * Called before the type has checked anything, so it reads the options defensively.
   */
  defaultTitle(options: Record<string, unknown>): string | null;
  /** The icon an entry wears on a rail when it names none. */
  icon: IconName;
  /** The panel carries its own chrome, so a group holding only it draws no header. */
  bare?: boolean;
  /**
   * The layout must place this type EXACTLY ONCE: one missing is added, a second copy is refused in its place, and `hidden` is ignored.
   * For the app's own surfaces, without which the window is not usable — the rule is the validator's, so no file can produce a window without the terminal.
   */
  singleton?: boolean;
  /**
   * What the type itself was built from, for one that can change while the app runs — a type from the config folder, whose manifest is edited by hand: a change mounts its entries afresh.
   * Absent for a built-in, which changes only with the build.
   */
  revision?: string;
  /**
   * The id a view the type offers has now, for `id`, one an older build gave it, which an entry's `view` or a pick kept on this machine may still name: a kept pick is kept again under it, and an entry naming the old one is read so, with a note.
   * Absent for a type whose views never changed their ids.
   */
  viewNow?(id: string): string;
}

/**
 * Where a panel would run right now: the renderer's active tab and selected project, as the side reads them.
 * A tab's `worktree` names the linked worktree its `cwd` is in, '' for the main checkout.
 */
export interface Where {
  /** The tab on show: where its panels look, the checkout's worktree by name or '' for the main one, and whether that checkout was picked for its session rather than followed. */
  tab: { cwd: string; repoRoot: string; id: string; worktree: string; picked: boolean } | null;
  project: string | null;
}

/** The folder a panel looks in, as its header names it: the checkout's name, whether that is a linked worktree, the whole path its run goes to, and whether it was picked for the session on show. */
export interface PanelFolder {
  name: string;
  worktree: boolean;
  path: string;
  picked: boolean;
  /** The session whose checkout it is, the tab on show's; null where the panel looks in the project chosen, with no session on show. */
  session: string | null;
}

/**
 * What a panel's icon on a rail says about it, so a panel that is not on show still reports: a session waiting for you, one marked as needing you, or a run that failed.
 * Null says nothing.
 */
export type PanelStatus = 'wait' | 'needs' | 'fail' | null;

/**
 * A claude session a panel asks the app for, from one of its items: what it is about, and what the session starts with.
 * An ASK, not a start: the app opens its own dialog on it, and nothing starts until the person presses Start there.
 */
export interface SessionRequest {
  /** The panel asking, by its title. */
  from: string;
  /** The item's key, which the session is remembered by. */
  key: string;
  /** The item's text. */
  label: string;
  href: string | null;
  /** The session's name, or null for the app's own label. */
  name: string | null;
  prompt: string;
  /** The PR the session is about, as a link of kind `pr` a new session started from the request is held to; null for none. */
  pr: HeldLink | null;
  /** The link of a plugin's kind a new session started from the request is held to; null for none. */
  link: HeldLink | null;
  /** Where the panel last ran, so the dialog can offer the project that folder is in; null when it has not run. */
  dir: string | null;
}

/** A session one of the panel's items started, as the app sees it now: what to call it, its status dot, and whether it is running. */
export interface LinkedSession {
  id: string;
  /** What the session is called, as every surface calls it (`sessionLabel`). */
  title: string;
  /** The status dot's state, as the session list draws it; null for a session with nothing to report. */
  status: string | null;
  /** What its dot says on hover, every state it is in in the strength order (`statusText`); null for nothing to report. */
  said: string | null;
  /** Its dot marked read, or showing a needs-you mark its set-aside mark mutes, which looks read (`shownRead`). */
  acked: boolean;
  /** A tab holds it with its process live. */
  running: boolean;
  /** A press on its dot marks it read or unread, by the rule every session dot follows (`canMarkRead`). */
  canMarkRead: boolean;
  /**
   * Its note, as the notes plugin the app ships keeps it while that is in force; null for none.
   * Kept for window API 1, the app reading it no more: a plugin draws a session's marks through `app.marks`.
   */
  note: string | null;
}

/** Where a session's menu is opened: its row in the list or its tab, each of which leaves out the item that would be itself, or a panel's row naming it. */
export type SessionSurface = 'row' | 'tab' | 'panel';


/** What the drawer over the terminal area holds, as its rail lists it, and how it opens and closes. */
export interface DrawerEntry {
  icon: IconName;
  /** Its name on the rail, as its tooltip and to a screen reader. */
  label: string;
  /** What the rail's count beside its icon says, or null for none. */
  count(): number | null;
  /** Whether the rail lists it now; always, while held, when absent. */
  listed?(): boolean;
  /** Show it, for a press on its rail icon. */
  open(): void;
  /** Close it: `taken` when something else takes the drawer, which then keeps the keys, else a press on the scrim or on its own rail icon, which gives the pane back. */
  close(taken: boolean): void;
}
/**
 * What one surface asks another for, through the host every panel is given (docs/architecture/panels.md § The app's own surfaces are panels): each ask is answered by the built-in that owns it, so no surface reaches into another's code.
 * By session id or project folder, never a tab's token, which is the terminal area's own.
 */
/** Where a transcript reader stands: closed, in the drawer over the tab's terminal, or over the whole pane of a tab with no claude behind it. */
export type TranscriptReaderWhere = 'closed' | 'drawer' | 'whole';

/** What comes with where it stands: over a cold tab's pane, the sentence the pane says and the button that starts the tab; closed, `taken` when something else took the drawer, so its next opening comes back where it was. */
export type TranscriptReaderHow = { sentence: string; start: HTMLElement } | { taken: true };

/**
 * A view of the session on show that the terminal area places: in its drawer over the tab's terminal, or standing over the pane of a tab with no claude, with a bar beside the terminals and Ctrl+Shift+↑ and ↓ to step through it.
 * One is registered at a time; the terminal area's pane decides where it stands, tells it (`placed`), and hands the keys back to the terminal when it leaves, so a view keeps none of that itself; it asks to be opened or to leave through the place it is offered (`TranscriptReaderPlace`).
 */
export interface TranscriptReader {
  readonly el: HTMLElement;
  /** Drawn beside the terminals, null for none. */
  readonly bar: HTMLElement | null;
  /** How the drawer's rail lists it, and whether it does now; also what a cold tab's button to open it is labelled by. */
  readonly entry: { icon: DrawerEntry['icon']; label: string; listed(): boolean };
  /** The session on show changed, null for none; a view open on the session it leaves asks to leave first (`TranscriptReaderPlace.leave`). */
  follow(session: string | null): void;
  /** Session `session`'s tab has gone. */
  forget(session: string): void;
  /** Where it now stands, the pane having put its element there. */
  placed(where: TranscriptReaderWhere, how?: TranscriptReaderHow): void;
  /** Ctrl+Shift+↑ (-1) or ↓ (1) while it is shown; says whether there was anywhere to go. */
  step(by: -1 | 1): boolean;
  /** Ctrl+Shift+↑ from live: open it at the last place worth going to. */
  openLast(): void;
  /** Whether the tab on show's terminal is in view. */
  setLive(live: boolean): void;
}

/** What the terminal area offers the view it places. */
export interface TranscriptReaderPlace {
  /** Open the view on the tab on show, over its terminal or standing for it: every way in. */
  open(): void;
  /** Close it: over a live tab the keys go back to the terminal, over a cold tab's pane the pane's sentence comes back. */
  leave(): void;
  /** What the drawer's rail lists may have changed. */
  relist(): void;
  /** The drawer's Full screen button, for the view's head. */
  readonly fullScreenButton: HTMLButtonElement;
}

/** What builds a transcript reader, handed the place the terminal area offers it. */
export type MakeTranscriptReader = (place: TranscriptReaderPlace) => TranscriptReader;

export interface Asks {
  // Answered by the terminal area.
  /**
   * Open a session, the one way a panel can: its project on show unless All is, and its tab, resumed when it is not running, with `prompt` as its first when given.
   * It does not scroll the list to the session's row; `showInList` is the ask that does.
   */
  openSession(id: string, prompt?: string): void;
  /** Start a brand-new session in `cwd`, filed in `groupId` when given, under `id` when the caller minted one to remember it by. */
  openNewSession(cwd: string, groupId?: string, launch?: { name?: string; prompt?: string }, id?: string): Promise<void>;
  /** Start a session in a new git worktree of the project, named as the dialog it opens is answered. */
  openWorktreeSession(repoRoot: string, groupId?: string): Promise<void>;
  /** Fork a session, named as the dialog it opens is answered, into its parent's group. */
  forkSession(id: string): Promise<void>;
  /**
   * Press one of a session's tab's leave items, Stop session, Close tab, Finished or a force, as its menu draws it (`leaveAction`).
   * `mark` is what the item was drawn as, and the press does that or nothing: one drawn before the tab moved on, such as a Force stop pressed after claude has gone, would otherwise do what the tab does by then, closing it.
   */
  pressLeave(id: string, action: LeaveAction, mark: TabButtonMark): void;
  /**
   * Mark sessions finished and close every tab each is open in: a claude running in one is asked to leave first, and its session is finished once it has gone; the rest in one write, with one toast.
   * A parent among them takes its unfinished children with it, asking first as `askBeforeFinishingParent` says, and whatever it says where `ticked`, the rows the bar of selecting several acts on, leaves out a child it would finish; answers whether it went ahead.
   */
  finishSessions(ids: readonly string[], ticked?: ReadonlySet<string>): Promise<boolean>;
  /** Close the tabs of sessions, as each one's Close tab would, never forcing one already closing; the cold ones at once, with one toast. */
  closeTabs(ids: readonly string[]): void;
  /** What setting sessions aside does to their tabs, by `setAsideRunning`, once `done` has marked them: a running claude asked to leave and its tab closed or kept, or left running; then the toast saying `done.said`, whose Undo runs `done.undo` and puts back what was done to the tabs. */
  setAsideTabs(ids: readonly string[], done: { said: string; undo: () => void }): void;
  /** Stop the claude running in each tab of sessions, closing the tab too with `close`, for a plugin (`app.sessions.stop`); then the toast saying `toast.said`, whose Undo runs `toast.undo` and puts back what was done to the tabs. */
  stopTabs(ids: readonly string[], close: boolean, toast: { said: string; undo: () => void }): void;
  /** The terminal area's half of selecting a project: the tabs on show and the tab in front follow it. */
  showProject(repoRoot: string | null): void;
  /**
   * Hold `el` in the drawer over the terminal area, laid out and out of sight until `showInDrawer`, and listed on the drawer's rail as `entry` says, until `releaseFromDrawer`.
   * Holding it again takes the new `entry`, and redraws the rail, as for a new count.
   */
  holdInDrawer(el: HTMLElement, entry: DrawerEntry): void;
  /**
   * Show `el`, held, in the drawer, taking it from whatever was on show there, which closes its own way.
   * Beside the tab, or over the whole pane while the tab on show stands alone (no claude, none starting, and no failed start whose terminal is still in view), as the tab is when this is asked: asked again once the tab starts or stops, it stands as the tab then is.
   */
  showInDrawer(el: HTMLElement): void;
  /** Close the drawer while `el` is what it shows, and give the keys back to the live terminal when they were in it; `el` stays held, and anything else on show stays. */
  hideFromDrawer(el: HTMLElement): void;
  /** Let go of `el`, closing the drawer first while it is what it shows, as `hideFromDrawer` does; it leaves the rail, and can be placed elsewhere. */
  releaseFromDrawer(el: HTMLElement): void;
  /** A full-screen button of the drawer's own, for the head of what it shows: a press puts the drawer's content over the whole window, and the same button, or the drawer closing, puts it back; drawn by the drawer as it stands. */
  drawerFullScreenButton(): HTMLButtonElement;
  /**
   * Register the transcript reader `make` builds, placed by the terminal area; what it answers takes it off.
   * It throws while another is registered.
   */
  registerTranscriptReader(make: MakeTranscriptReader): () => void;
  /** Show session `id`'s tab, opening one without starting claude when it has none, as a session restored at launch is. */
  showSessionTab(id: string): void;
  // Answered by the session list.
  /** Select a project, or All for null, as the switcher does. */
  selectProject(repoRoot: string | null): void;
  /** Bring the list into view (`PanelHost.bringIntoView`) and a session's row in it, saying why in a toast when the list leaves it out: for a press that asks to see the session in the list, as Show in list does; nothing for an id the app has no session for. */
  showInList(id: string): void;
  /** Bring the list into view (`PanelHost.bringIntoView`) and a project's heading in it, unfolding it: for a press that asks to see the project in the list. */
  revealProject(repoRoot: string): void;
  /** Bring the list into view (`PanelHost.bringIntoView`) and a group's heading in it, or the project's rows in no group for null, and flash it: for a press that asks to see the group in the list. */
  revealGroup(repoRoot: string, groupId: string | null): void;
  /** A session's menu, as the kebab on `from` lists it, with `own`, what that surface offers beyond its buttons, under its header: null for a session the app no longer has. */
  sessionMenu(id: string, from: SessionSurface, own?: readonly MenuItem[]): MenuItem[] | null;
  /** A session's list of where the panels look, as its Worktrees submenu lists it, to pick a checkout from: null for a session the app no longer has. */
  checkoutMenu(id: string): MenuItem[] | null;
  /**
   * Open a session's note to edit, as a press on its note mark does, while the notes plugin the app ships is in force; nothing otherwise, or for an id the app has no session for.
   * Kept for window API 1.
   */
  editNote(id: string): void;
  /** Set sessions aside through Set aside…'s dialog, as the bar of selecting several does: once written, what a toast says of it and an Undo that puts each mark and the one's note back; null when the dialog was cancelled. */
  setAside(ids: readonly string[]): Promise<{ said: string; undo: () => void } | null>;
}

/** One way a panel can show what it shows, such as flat or as a tree, which its header offers in a switch. */
export interface PanelView {
  /** What the layout entry's `view` names, and what the panel is given back as its pick. */
  id: string;
  /** What its button in the switch says when hovered. */
  label: string;
  icon: IconName;
  /** Why it cannot be shown now: its button is unavailable, saying why, and the switch marks the first view that can be shown, the pick kept for when it can again. */
  unavailable?: string;
}

/** One of the tabs a panel shows in its header, in place of its title (`PanelHost.setTabs`): what it says, and in what state. */
export interface PanelTab {
  /** The panel's own id for it, which every action is handed back. */
  id: string;
  text: string;
  tooltip: string | null;
  /** The one on show. */
  shown: boolean;
  /** Nothing runs behind it. */
  cold: boolean;
  /** A preview, which the next thing opened takes the place of: its label in italics. */
  preview?: boolean;
  /** Its button: the cross that closes it, or the square that stops what runs behind it first; the press is the panel's either way. */
  button: { mark: 'close' | 'stop'; tooltip: string };
  /**
   * The row it sits in, such as its project where tabs are shown by project: a row per cluster, in the order the tabs first name them, led by its label, and a drag stays inside it.
   * Null for none: with every tab's null, the tabs share one row with no label; among tabs with clusters, the ones with none share a row of their own with no label.
   */
  cluster: { key: string; label: string } | null;
}

/**
 * A panel's tabs, which the tree draws in its header in place of the title, with a `+` after the last when the panel can add one, and what a press on them does, which the panel answers.
 * The chrome stays the tree's, as the view switch's does: the panel says what its tabs are, never how they are drawn.
 */
export interface PanelTabs {
  tabs: PanelTab[];
  /**
   * The `+` after the last tab: what it says it does, why it cannot make a tab now (shown on it, which is then unavailable; null when it can), and its press.
   * Null for a panel whose tabs come from elsewhere, which draws no `+`.
   */
  add: { label: string; refused: string | null; press(): void } | null;
  /** What a tab's kebab says it holds, such as "Terminal options". */
  kebabLabel: string;
  select(id: string): void;
  /** Its button, and a middle-click on it, which skips the button's own checks, so the panel refuses whatever the button would. */
  press(id: string): void;
  /** Its kebab's menu, also on a right-click; null for nothing to offer. */
  menu(id: string): MenuItem[] | null;
  /** A double-click on it. */
  rename(id: string): void;
  /** A drag ended, leaving its row's tabs in this order. */
  reorder(ids: string[]): void;
  /** A drag carried the tab `id` into the row of another strip of the same drag group (`HeaderTabs`' `dragGroup`), at `at` among its tabs; a strip with no drag group never hears it. */
  moveAcross?(id: string, at: number): void;
  /**
   * A drag of the tab `id` was let go of outside its window, at the screen point `at`, as over another window; the strip draws its tabs again as said, so the tab stands where the panel last put it.
   * A strip whose panel leaves this out takes such a drop as any other.
   */
  dropOutside?(id: string, at: { x: number; y: number }): void;
  /** A press on a row's label, with the cluster's key. */
  showCluster(key: string): void;
  /**
   * Whether the rows are folded to one, the row of the tab on show, or with none on show the first, as the tab bar folds; the fold chevron shows while the tabs stand in two or more rows (`offerRowFold`).
   * The panel keeps it, on one row too, so it holds over a restart and a second row comes up folded.
   */
  folded: boolean;
  /** A press of the fold chevron, with what it asks for. */
  fold(folded: boolean): void;
}

/** When what a panel shows came from a run, and when a later run failed while it stayed on show, if one did. */
export interface Refreshed {
  at: Date;
  failedAt: Date | null;
}

/** What the tree gives a mounted panel: where it is, and the marks around it that are the tree's to draw — the panel's side of the conversation with the layout — and the asks it can make of the app's surfaces. */
/** What the app keeps for a panel entry, for its type, without reading it: `entry` for the entry as a whole, null where none is kept, and `sessions` beside each session by its id, a session's part dropped once the session is gone. */
export interface PanelData {
  entry: unknown;
  sessions: Readonly<Record<string, unknown>>;
}

export interface PanelHost extends Asks {
  where(): Where;
  /** What the app keeps for this entry, as the panel last kept it. */
  data(): Promise<PanelData>;
  /** Keep `entry` for the entry as a whole, in place of what was kept. */
  keepData(entry: unknown): Promise<void>;
  /** Keep `data` beside session `session`, or forget what was kept beside it with null. */
  keepSessionData(session: string, data: unknown): Promise<void>;
  /** The view picked for the panel: the one picked in its header on this machine, else its layout entry's `view` as the layout says it now; null without either, which is its first. */
  view(): string | null;
  /**
   * The views the panel offers: with two or more its header shows a switch between them, the picked one marked as shown where it can be shown, else the first that can.
   * A pick there is kept for the panel as a group's picked panel is, and runs it again (`refresh`).
   */
  setViews(views: PanelView[]): void;
  /**
   * Keep `id` as the view picked for the panel, as a press in its header's switch keeps one: for a bare panel, whose switch is its own since the tree draws it no header (the session list's view menu).
   * Answered by `view()` from here on; the panel shows it itself, as nothing is run again for it.
   */
  pickView(id: string): void;
  /**
   * The panel's tabs, drawn in its header in place of its title; null for none, which shows the title again.
   * Called again whenever they change: the tree keeps each tab's element by its id and draws them again in place, so a press on one survives a call that changes only the tabs, made between its press and its release.
   * The tree's own draws of the window put the tabs into a new header, as they do every header's controls.
   */
  setTabs(tabs: PanelTabs | null): void;
  setBusy(busy: boolean): void;
  /** The header's word on the last run: `exit 3`, `stopped after 30 s`, or '' for a run that ended well. */
  setEnd(label: string): void;
  /** When what the panel shows came from a run, which its header says beside its button; null while it shows nothing a run made, such as why it cannot run. */
  setRefreshed(refreshed: Refreshed | null): void;
  /** The dot on the panel's rail icon; for `needs`, `look` is the needs-you type whose look's colour it takes, the needs-you look's where it names none. */
  setStatus(status: PanelStatus, look?: string): void;
  /**
   * A count the panel reports, such as how many items wait: on its rail icon and beside its title.
   * Null for none.
   */
  setCount(count: number | null): void;
  /**
   * Why the panel cannot run, one sentence each, or none when it can: the tree draws them in the panel's place, with the same problem list as the layout's own refusals, and puts `alert` on its rail icon.
   * Different from a failed RUN, which is the red dot: this is a panel that will not start as its options stand.
   */
  setProblems(problems: string[]): void;
  /** Sentences about the panel that do not stop it running, shown in its group's note line. */
  setNotes(notes: string[]): void;
  /**
   * Whether the panel has nothing to show: a group whose every panel is vacant, or hidden, takes no room in its split and draws no divider, keeping its size for when it shows again; a vacant panel filling the window gives the layout back.
   * A panel whose whole group takes no room is told it is hidden, as one behind another is, and still hears context changes, session changes and rechecks, and answers the asks it is made, which is how it stops being vacant.
   */
  setVacant(vacant: boolean): void;
  /** The folder the panel looks in, named beside its title; null for none, as for a panel with a folder of its own, which no tab moves. */
  setFolder(folder: PanelFolder | null): void;
  /** Ask the app for a session from one of the panel's items (see `SessionRequest`). */
  startSession(request: SessionRequest): void;
  /** The sessions an item started that the app still has, latest first; empty until the panel's data has been read. */
  linkedSessions(itemKey: string): LinkedSession[];
  /** A session the app has, by its full id, as `linkedSessions` gives one; null when it has none. */
  session(id: string): LinkedSession | null;
  /** Offer several of an item's sessions in a menu at `anchor`, to go to one. */
  pickSession(anchor: HTMLElement, sessions: LinkedSession[]): void;
  /** Put `text` on the clipboard and say so in a toast, in `confirmation`'s words, as every copy in the app does (`copyText`). */
  copyText(text: string, confirmation: string): void;
  /** The sessions the app has, as a list panel's run is given them in its file (`snapshot.ts`). */
  sessionsSnapshot(): string;
  /** Call `listener` whenever something the sessions snapshot is made of changes, whether or not the snapshot itself does; answers the unsubscribe. */
  watchSessions(listener: () => void): () => void;
  /**
   * The button that puts the panel full screen and back, the tree's in look and press: placed in the header the tree draws, and by a bare panel in its own bar.
   * One element for the mount, sized by the bar it sits in.
   */
  readonly fullScreenButton: HTMLButtonElement;
  /**
   * Put the panel full screen, as its full-screen button does, or give the layout back for false while it is the one filling the window; false for a panel that is not changes nothing.
   * For a panel that fills the window with a part of itself from a button of its own, as the terminal area does with its drawer.
   */
  setFullScreen(on: boolean): void;
  /**
   * Bring the panel into view: the layout back when another panel fills the window, its group unfolded, and the panel shown in its group, the fold and the pick kept as a rail click keeps them.
   * For a press that shows something here from outside the panel, such as a toast over the window.
   */
  bringIntoView(): void;
}

export interface MountedPanel {
  /** The panel's body, which the side places under its header. */
  el: HTMLElement;
  /** Run again, now. */
  refresh(): void;
  /** The tab or project changed; run again if that moved the panel's context. */
  contextChanged(): void;
  /**
   * The panel went behind another tab, into a folded group, or back on screen.
   * A panel is mounted HIDDEN and shown by the first call with true, which is where it first runs.
   * Hiding stops nothing: a hidden panel keeps its DOM and its process, and only removal from the file ends them.
   */
  setVisible(visible: boolean): void;
  /** Something in the config folder changed: check the options again, since a file or folder they point at may have appeared or changed. */
  recheck(): void;
  /**
   * A session's status, a tab, or the sessions the panel's items started changed: repaint what the panel draws of them.
   * For the types that draw any.
   */
  sessionsChanged?(): void;
  /**
   * The view picked for the panel (`PanelHost.view`) is another than when it was last told: its layout entry's `view` was edited, or the app's file beside the layout was read after the panel mounted; never for a pick the panel made itself (`PanelHost.pickView`).
   * For a type that shows a view without a run of its own, as the session list does; a list shows its pick from its next run.
   */
  viewChanged?(): void;
  /** The panel started or stopped filling the window, by its full-screen button, `PanelHost.setFullScreen`, or anything that gives the layout back, such as another panel brought into view. */
  fullScreenChanged?(on: boolean): void;
  /** The panel is leaving the layout: stop its run and forget it. */
  unmount(): void;
}

/**
 * WHAT A PANEL TYPE DOES, the one contract for the app's panel types and a plugin's alike: a panel mounted for each layout entry of the type, handed the entry and the host it reaches the window through.
 * Its name, title, icon and options are its declaration's, the app's own or a plugin's `panel.json`.
 */
export interface PanelCode {
  /** What the header's one button does, for its tooltip and label, from the entry's options: "Refresh" when the type says nothing, and no button for null. */
  actionLabel?(options: Record<string, unknown>): string | null;
  mount(slot: PanelSlot, host: PanelHost): MountedPanel;
}

export interface PanelType extends PanelTypeDecl, OptionsDecl, PanelCode {}
