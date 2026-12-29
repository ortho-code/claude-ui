// THE PANEL CONTRACT: what a panel type does, what a plugin's mounted panel is handed (its host), and what the app drives it through; with what the terminal area places for a plugin, a drawer entry and a transcript reader.

import type { MenuItem } from './menu.js';
import type { HeldLink, OptionsDecl } from '../contract.js';
import type { IconName, PanelEntry } from '../layout.js';

/**
 * Where a panel would run right now: the renderer's active tab and selected project, as the panels read them.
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

/** What the app says of a panel about to read or run: what is wrong with its options, and where it goes. */
export interface PreparedPanel {
  /** A sentence each, none when the options are sound, as `PanelHost.setProblems` takes them. */
  problems: string[];
  /** The folder it goes to; null while there is a problem, and for one with nowhere to go, no session on show and no project chosen. */
  dir: string | null;
  /** That folder as its header names it, as `PanelHost.setFolder` takes it; null for none, and for a panel with a folder of its own, which no tab moves. */
  folder: PanelFolder | null;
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
  /** The links of plugins' kinds a new session started from the request is held to, each its kind's full name and an http or https address; empty for none. */
  links: readonly HeldLink[];
  /** Where the panel last ran, so the dialog can offer the project that folder is in; null when it has not run. */
  dir: string | null;
}

/** A session one of the panel's items started, as the app sees it now: what to call it, its status dot, and whether it is running. */
export interface LinkedSession {
  id: string;
  /** What the session is called, as every surface calls it. */
  title: string;
  /** The status dot's state, as the session list draws it; null for a session with nothing to report. */
  status: string | null;
  /** What its dot says on hover, every state it is in the one its dot shows first; null for nothing to report. */
  said: string | null;
  /** Its dot marked read, or showing a needs-you mark a plugin's hold holds back, such as a set-aside mark, which looks read. */
  acked: boolean;
  /** A tab holds it with its process live. */
  running: boolean;
  /** A press on its dot marks it read or unread, by the rule every session dot follows. */
  canMarkRead: boolean;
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
   * Whether the rows are folded to one, the row of the tab on show, or with none on show the first, as the tab bar folds; the fold chevron shows while the tabs stand in two or more rows.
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

/** What the app keeps for a panel entry, for its type, without reading it: `entry` for the entry as a whole, null where none is kept, and `sessions` beside each session by its id, a session's part dropped once the session is gone. */
export interface PanelData {
  entry: unknown;
  sessions: Readonly<Record<string, unknown>>;
}

/**
 * What the tree gives a panel a plugin's window code draws: where it is, what the app keeps for its entry, the marks around it that are the tree's to draw — the panel's side of the conversation with the layout — and the sessions its items started.
 * What a plugin does beyond its panel, with the sessions, the projects, the drawer or the clipboard, it does through `app`, with a panel or without one.
 */
export interface PanelHost {
  where(): Where;
  /**
   * Check `options` against what `decl` declares, paths on disk included, and find the folder the panel goes to: where it looks from (`where`), or the folder its `cwd` option names, declared as a path against the context, a relative one under that.
   * Asked before each read or run, since what is on show and what is on disk change.
   */
  prepare(options: Record<string, unknown>, decl: OptionsDecl): Promise<PreparedPanel>;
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
  /** Offer several of an item's sessions in a menu at `anchor`, to go to one. */
  pickSession(anchor: HTMLElement, sessions: LinkedSession[]): void;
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
  /** The panel's body, which the app places under its header. */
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

/** One entry after validation: what to draw in its place. */
export interface PanelSlot {
  /** What state, the DOM and the app's record of the mounted panel key on: the id when it is usable, else the entry's position (never a slug, so never someone's id). */
  key: string;
  type: string | null;
  title: string;
  /**
   * Everything wrong with the entry, one sentence each.
   * Empty means it runs.
   */
  problems: string[];
  /**
   * Sentences about the entry that do not stop it running: an icon this build does not have, say.
   * Shown in its group's note line.
   */
  notes: string[];
  /**
   * The entry as written, for the type to read its parameters from.
   * Null when the entry was not an object at all.
   */
  entry: PanelEntry | null;
  hidden: boolean;
  /** Its icon on a rail: the entry's own, else its type's, and `alert` for an entry that cannot run. */
  icon: IconName;
  /** The view it starts on, the entry's `view` when that is a view's id at all; null without one, which is its type's first. */
  view: string | null;
}

/**
 * WHAT A PANEL TYPE DOES, the one contract for the app's panel types and a plugin's alike: a panel mounted for each layout entry of the type, handed the entry and its host, `PanelHost` for a plugin's and a wider one for the app's own.
 * Its name, title, icon and options are its declaration's, the app's own or a plugin's `panel.json`.
 */
export interface PanelCode<Host = PanelHost> {
  /** What the header's one button does, for its tooltip and label, from the entry's options: "Refresh" when the type says nothing, and no button for null. */
  actionLabel?(options: Record<string, unknown>): string | null;
  mount(slot: PanelSlot, host: Host): MountedPanel;
}
