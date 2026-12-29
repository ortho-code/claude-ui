// The app's own components as a plugin's window code is handed them, `app.look`.

import type { MenuItem } from './menu.js';
import type { PanelTabs, PanelView } from './panel.js';
import type { TabActions, TabEls, TabLook } from './tab.js';

/** The words a mark's colour is chosen from. */
export type Tone = 'normal' | 'attention' | 'positive' | 'muted' | 'danger';

/** Which way a chevron points. */
export type Direction = 'up' | 'down' | 'left' | 'right';

/** A drag of a divider between two parts of a panel, `look.installSplitResizer`: it says how far the pointer went, and what that does to the sizes is the caller's. */
export interface SplitResizerOptions {
  /** Which way the divider moves: `x` between columns, `y` between rows. */
  axis: 'x' | 'y';
  /** The drag began: measure what the move will need. */
  onStart(): void;
  /** The pointer is `delta` px along the axis from where the drag began, positive towards the end. */
  onMove(delta: number): void;
  /** The drag ended: where the sizes get persisted. */
  onEnd(): void;
}

/**
 * What an element says of a moment, the moment itself as an ISO time, or null when it is not known, and what the moment is, "Last active", which leads its tooltip.
 * `tooltip`, where given, is the whole tooltip in place of that one line, for a surface that says more around its moment.
 */
export interface LookMoment {
  text: string;
  at: string | null;
  label: string;
  tooltip?: string;
}

/** Elements kept by key across draws, `Keyed` of `look`: each drawn by its key once and the same after that, and those not drawn since the last sweep taken off the page. */
export interface LookKeyed<E> {
  draw: (key: string, build: (key: string) => E) => E;
  find: (key: string) => E | undefined;
  sweep: (keep?: (key: string) => boolean) => void;
  clear: () => void;
  entries: () => MapIterator<[string, E]>;
  values: () => MapIterator<E>;
}

/** A panel header's tabs, `HeaderTabs` of `look`: its element, its fold button, drawn from what the panel says of its tabs, and released as the panel goes. */
export interface LookHeaderTabs {
  readonly el: HTMLDivElement;
  readonly foldButton: HTMLButtonElement;
  draw: (said: PanelTabs) => void;
  release: () => void;
}

/** A calendar of `look.datePicker`, drawn inline: `reset` clears what was picked, without telling, and starts it at `earliest`, the first day it lets you pick. */
export interface LookDatePicker {
  reset: (earliest: Date) => void;
}

/** What `look.promptText` asks: its title, a line under it, the text it starts with, its button's word, and a field of several lines for `multiline`, the caret at its end. */
export interface TextPrompt {
  title: string;
  line?: string;
  value?: string;
  ok?: string;
  multiline?: boolean;
}

/** What a drag of a row of tabs tells its owner, `look.tabBar.sortableTabs`: as it starts, and as it ends, with the tab dragged and the row it was dropped in. */
export interface LookDragEnds {
  start: () => void;
  end: (event: { item: HTMLElement; to: HTMLElement }) => void;
}

declare const sortable: unique symbol;

/** A row's drag, `look.tabBar.sortableTabs`, which only `dropSortable` takes. */
export interface LookSortable {
  readonly [sortable]: true;
}

/** The parts of a tab bar, `look.tabBar`: the app's tab, its rows' drag, its fold, and its marks for a gone project and a stop claude has not left. */
export interface LookTabBar {
  /** A session's tab, as a tab bar builds one, doing what `actions` says for whatever the tab holds at the press; `drawSessionTab` draws it as it is now. */
  sessionTab: (actions: TabActions) => TabEls;
  drawSessionTab: (els: TabEls, look: TabLook) => void;
  /** Make a row of tabs draggable to reorder, told as a drag starts and ends, as the tabs plugin's rows are; `dropSortable` lets go of one whose row goes. */
  sortableTabs: (row: HTMLElement, on: LookDragEnds) => LookSortable;
  dropSortable: (sortable: LookSortable) => void;
  /** The fold chevron a bar folds from, on a line under it, as the tabs plugin's bar's: `drawFoldChevron` points and words it, `offerRowFold` offers it only while there is more than one row to fold. */
  foldChevron: (line: 'vertical' | 'horizontal') => HTMLButtonElement;
  drawFoldChevron: (chevron: HTMLButtonElement, direction: Direction, label: string) => void;
  offerRowFold: (chevron: HTMLButtonElement, openRows: number) => void;
  /** Mark a project's `name` muted, and `mark` beside it the gone folder's, saying `projects.gone`'s reason, while its folder is gone, as the tab bar marks a project's label; `tip`'s tooltip says the project's folder while it is there, and the reason once it is gone. */
  markProjectGone: (root: string, gone: boolean, name: HTMLElement, mark: HTMLElement, size: number, tip?: HTMLElement) => void;
  /** The class of a dot for what `sessions.asking` answers, as the tab bar's fold draws the strongest tab it hides; `nudge` alone for none. */
  nudgeClass: (nudge: string | null) => string;
  /** The mark of a stop claude has not left, as a tab trails its name with it, built hidden: the caller sets its words, `terminalArea.runs`' `notLeft`, and shows it. */
  notLeftMark: (className: string) => HTMLElement;
}

/**
 * THE KIT OF THE APP'S LOOK, handed to a plugin's window code as `app.look`: the app's own components, drawn from its tokens and reading its settings, so a plugin's menus, cards, buttons, tooltips, tabs and icons are the app's and follow a look of the app's.
 * Part of the window API's version 1, written out here rather than read from the components, so a change to one that would break a plugin fails where `look` is built: each member is a property rather than a method, since TypeScript lets a method's parameter narrow unnoticed.
 */
export interface LookKit {
  element: <K extends keyof HTMLElementTagNameMap>(tag: K, className?: string) => HTMLElementTagNameMap[K];
  placeChildren: (parent: Node, children: readonly Node[]) => void;
  setMarkup: (el: Element, markup: string) => void;
  Keyed: new <E>(root: (kept: E) => Element, forget?: (kept: E) => void) => LookKeyed<E>;
  openMenu: (anchor: HTMLElement, items: MenuItem[], follow?: () => MenuItem[] | null) => void;
  kebabButton: (className: string, tooltip: string, items: () => MenuItem[] | null) => HTMLButtonElement;
  menuCaret: () => HTMLElement;
  setTooltip: (el: HTMLElement, text: string | null | undefined) => void;
  flash: (el: HTMLElement) => void;
  mutedText: (words: string) => HTMLElement;
  unavailable: (control: HTMLElement) => boolean;
  wordButton: (className: string) => HTMLButtonElement;
  listCard: (modifier: string) => { card: HTMLElement; content: HTMLElement; title: HTMLElement; meta: HTMLElement };
  setFolded: (caret: HTMLElement, folded: boolean) => void;
  drawCollapseAll: (button: HTMLButtonElement, allFolded: boolean, reason: string | null) => void;
  runModal: <T>(overlay: HTMLElement, escapeValue: T, bind: (finish: (result: T) => void) => (() => void)[]) => Promise<T>;
  listen: <K extends keyof HTMLElementEventMap>(el: HTMLElement, type: K, handler: (event: HTMLElementEventMap[K]) => void) => () => void;
  copyPathItems: (path: string) => MenuItem[];
  /** Copy `text` to the clipboard and say `confirmation` in the toast, as every copy of the app's own does. */
  copyText: (text: string, confirmation: string) => Promise<void>;
  /** Say `text` in the app's toast, as the app says what it did, with a button for each of `actions`, such as an Undo. */
  toast: (text: string, actions?: readonly { label: string; run: () => void }[]) => void;
  /** The app's text prompt, titled `title` with `line` under it, holding `value`: OK or Enter answers the text, Ctrl+Enter in a field of several lines, Cancel or Esc null; `ok` names its button, Save without it. */
  promptText: (prompt: TextPrompt) => Promise<string | null>;
  /** A calendar of the app's inline in `el`, as the date filter's, telling `onPick` the day picked. */
  datePicker: (el: HTMLElement, onPick: (day: Date | null) => void) => LookDatePicker;
  installSplitResizer: (handle: HTMLElement, options: SplitResizerOptions) => void;
  actionButton: (label: string) => HTMLButtonElement;
  tabsHeader: (tabs: LookHeaderTabs, controls: HTMLElement[]) => HTMLElement;
  HeaderTabs: new (dragGroup?: string | null) => LookHeaderTabs;
  viewButton: (view: PanelView, shown: boolean, pick: () => void) => HTMLButtonElement;
  /** How long ago ISO time `iso` was, in the app's words, such as "3 min ago". */
  relativeTime: (iso: string) => string;
  /** Moment `at` (ms since the epoch) in the app's language, date and time. */
  momentInLanguage: (at: number) => string;
  /** Draw `moment` into `el`, its tooltip leading with its label, and what `later` says each minute while `el` is in the page. */
  showMoment: (el: HTMLElement, moment: LookMoment, later: () => LookMoment) => void;
  /** Open a link pressed inside `root` with `open` where it is a web address, else with `other`, never in the window itself. */
  routeLinks: (root: HTMLElement, open: (url: string) => void, other?: (link: string) => void) => void;
  /** A button drawn as the app's pills, as the session filter's. */
  pill: () => HTMLButtonElement;
  /** Make `el` a session's status dot, by the app's one rule for every dot: a press on it marks the session `id` names at the press read, where there is something to mark; answers the draw, which paints it for a session as it is now. */
  sessionDot: (el: HTMLElement, id: () => string | null) => (id: string) => void;
  /** Draw in `slot` the marks session `id` carries on `surface`, the app's own and the plugins', as its tab carries them; answers whether any shows. */
  sessionMarks: (slot: HTMLElement, id: string, surface: 'tab') => boolean;
  /** The parts of a tab bar, as the tabs plugin's bar is drawn. */
  tabBar: LookTabBar;
  icons: {
    chevron: (direction: Direction, size: number) => string;
    close: (size: number) => string;
    outside: (size: number) => string;
    layers: (size: number) => string;
    return: string;
    worktree: string;
    /** An icon of `size` drawn from `path`, its SVG markup, with the app's stroke. */
    stroke: (size: number, path: string) => string;
    /** A star, outlined and filled, and two pages. */
    star: string;
    starFilled: string;
    copy: string;
  };
}
