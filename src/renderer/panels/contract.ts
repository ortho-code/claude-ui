import type { DrawerEntry, LeaveAction, LinkedSession, MakeTranscriptReader, MenuItem, PanelCode, PanelHost as PluginPanelHost, SessionSurface, TabButtonMark } from '@ortho-code/claude-ui-plugin-kit/app';
import type { IconName, OptionsDecl } from '@ortho-code/claude-ui-plugin-kit';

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
 * What one surface asks another for, through the host the app's own panels are given (docs/architecture/panels.md § The app's own surfaces are panels): each ask is answered by the built-in that owns it, so no surface reaches into another's code.
 * By session id or project folder, never a tab's token, which is the terminal area's own.
 */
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
   * It takes what the plugins' rules widen it by, such as a parent's unfinished children, asking first where a rule asks, each rule told whether these are `ticked`, the rows the bar of selecting several acts on; answers whether it went ahead.
   */
  finishSessions(ids: readonly string[], ticked?: ReadonlySet<string>): Promise<boolean>;
  /** Close the tabs of sessions, as each one's Close tab would, never forcing one already closing; the cold ones at once, with one toast. */
  closeTabs(ids: readonly string[]): void;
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
}

/** What the tree gives a mounted panel of the app's: what a plugin's gets, and what the app's own panels reach of the window directly, where a plugin has `app`. */
export interface PanelHost extends PluginPanelHost, Asks {
  /** A session the app has, by its full id, as `linkedSessions` gives one; null when it has none. */
  session(id: string): LinkedSession | null;
  /** Put `text` on the clipboard and say so in a toast, in `confirmation`'s words, as every copy in the app does (`copyText`). */
  copyText(text: string, confirmation: string): void;
  /** The sessions the app has, as a list panel's run is given them in its file (`snapshot.ts`). */
  sessionsSnapshot(): string;
  /** Call `listener` whenever something the sessions snapshot is made of changes, whether or not the snapshot itself does; answers the unsubscribe. */
  watchSessions(listener: () => void): () => void;
}

export interface PanelType extends PanelTypeDecl, OptionsDecl, PanelCode<PanelHost> {}
