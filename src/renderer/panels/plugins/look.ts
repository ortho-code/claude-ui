import { listCard, setFolded } from '../../ui/card';
import { drawCollapseAll } from '../../ui/collapse-all';
import { copyPathItems } from '../../ui/copy-path';
import { element } from '../../ui/dom';
import { flash } from '../../ui/flash';
import { Keyed, placeChildren, setMarkup } from '../../ui/keyed';
import { kebabButton, openMenu, type MenuItem } from '../../ui/menu';
import { menuCaret } from '../../ui/menu-caret';
import { listen, runModal } from '../../ui/modal';
import { mutedText } from '../../ui/muted';
import { installSplitResizer, type SplitResizerOptions } from '../../ui/resizer';
import { chevronIcon, closeIcon, COPY_ICON, layersIcon, outsideIcon, PIN_ICON, PINNED_ICON, RETURN_ICON, strokeIcon, WORKTREE_ICON, type Direction } from '../../ui/svg';
import { relativeTime } from '../../ui/time-words';
import { momentInLanguage } from '../../ui/locale';
import { showMoment, type Moment } from '../../ui/moments';
import { routeLinks } from '../../window/external-links';
import { copyText, showToast } from '../../ui/toast';
import { promptText } from '../../dialogs/dialogs';
import { calendar } from '../../dialogs/calendar';
import { setTooltip } from '../../ui/tooltip';
import { unavailable } from '../../ui/unavailable';
import { wordButton } from '../../ui/word-button';
import type { PanelTabs, PanelView } from '../contract';
import { actionButton, tabsHeader } from '../headers';
import { HeaderTabs } from '../tabs';
import { viewButton } from '../view-switch';
import { drawTabMarks, tabMarks, type TabMarks } from '../tab-marks';
import { store } from '../../state/app';
import { runWith, sessionById } from '../../state/views';
import { ackOnClick, applyStatus, badgeClass } from '../../status/status-dot';
import { notLeftMark } from '../../status/not-left';
import type { NudgeStatus } from '../../status/rollup';
import { markProjectGone } from '../../status/project-gone';
import { buildTab, drawTab, dropSortable, sortableTabs, type TabActions, type TabEls, type TabLook } from '../../ui/tab';
import { drawFoldChevron, foldChevron, offerRowFold } from '../../ui/fold-chevron';
import type Sortable from 'sortablejs';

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

/** A calendar of the app's, as the session list's date filter draws it, inline in `el`, telling `onPick` the day picked, null for none. */
function datePicker(el: HTMLElement, onPick: (day: Date | null) => void): LookDatePicker {
  const picker = calendar(el, { onSelect: ({ date }) => onPick(date instanceof Date ? date : null) });
  return {
    reset: (earliest) => {
      picker.clear({ silent: true });
      picker.update({ minDate: earliest });
      picker.setViewDate(earliest);
    },
  };
}

/** What `look.promptText` asks: its title, a line under it, the text it starts with, its button's word, and a field of several lines for `multiline`, the caret at its end. */
export interface TextPrompt {
  title: string;
  line?: string;
  value?: string;
  ok?: string;
  multiline?: boolean;
}

/** The parts of a tab bar, `look.tabBar`: the app's tab, its rows' drag, its fold, and its marks for a gone project and a stop claude has not left. */
export interface LookTabBar {
  /** A session's tab, as a tab bar builds one, doing what `actions` says for whatever the tab holds at the press; `drawSessionTab` draws it as it is now: since 1.10. */
  sessionTab: (actions: TabActions) => TabEls;
  drawSessionTab: (els: TabEls, look: TabLook) => void;
  /** Make a row of tabs draggable to reorder, told as a drag starts and ends, as the tabs plugin's rows are; `dropSortable` lets go of one whose row goes: since 1.10. */
  sortableTabs: (row: HTMLElement, on: LookDragEnds) => LookSortable;
  dropSortable: (sortable: LookSortable) => void;
  /** The fold chevron a bar folds from, on a line under it, as the tabs plugin's bar's: `drawFoldChevron` points and words it, `offerRowFold` offers it only while there is more than one row to fold: since 1.10. */
  foldChevron: (line: 'vertical' | 'horizontal') => HTMLButtonElement;
  drawFoldChevron: (chevron: HTMLButtonElement, direction: Direction, label: string) => void;
  offerRowFold: (chevron: HTMLButtonElement, openRows: number) => void;
  /** Mark a project's `name` muted, and `mark` beside it the gone folder's, saying `projects.gone`'s reason, while its folder is gone, as the tab bar marks a project's label; `tip`'s tooltip says the project's folder while it is there, and the reason once it is gone: since 1.10. */
  markProjectGone: (root: string, gone: boolean, name: HTMLElement, mark: HTMLElement, size: number, tip?: HTMLElement) => void;
  /** The class of a dot for what `sessions.asking` answers, as the tab bar's fold draws the strongest tab it hides; `nudge` alone for none: since 1.10. */
  nudgeClass: (nudge: string | null) => string;
  /** The mark of a stop claude has not left, as a tab trails its name with it, built hidden: the caller sets its words, `terminalArea.runs`' `notLeft`, and shows it: since 1.10. */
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
  /** Copy `text` to the clipboard and say `confirmation` in the toast, as every copy of the app's own does: since 1.3. */
  copyText: (text: string, confirmation: string) => Promise<void>;
  /** Say `text` in the app's toast, as the app says what it did, with a button for each of `actions`, such as an Undo: since 1.9. */
  toast: (text: string, actions?: readonly { label: string; run: () => void }[]) => void;
  /** The app's text prompt, titled `title` with `line` under it, holding `value`: OK or Enter answers the text, Ctrl+Enter in a field of several lines, Cancel or Esc null; `ok` names its button, Save without it: since 1.4. */
  promptText: (prompt: TextPrompt) => Promise<string | null>;
  /** A calendar of the app's inline in `el`, as the date filter's, telling `onPick` the day picked: since 1.8. */
  datePicker: (el: HTMLElement, onPick: (day: Date | null) => void) => LookDatePicker;
  installSplitResizer: (handle: HTMLElement, options: SplitResizerOptions) => void;
  actionButton: (label: string) => HTMLButtonElement;
  tabsHeader: (tabs: LookHeaderTabs, controls: HTMLElement[]) => HTMLElement;
  HeaderTabs: new (dragGroup?: string | null) => LookHeaderTabs;
  viewButton: (view: PanelView, shown: boolean, pick: () => void) => HTMLButtonElement;
  /** How long ago ISO time `iso` was, in the app's words, such as "3m ago": since 1.6. */
  relativeTime: (iso: string) => string;
  /** Moment `at` (ms since the epoch) in the app's language, date and time: since 1.6. */
  momentInLanguage: (at: number) => string;
  /** Draw `moment` into `el`, its tooltip leading with its label, and what `later` says each minute while `el` is in the page: since 1.6. */
  showMoment: (el: HTMLElement, moment: LookMoment, later: () => LookMoment) => void;
  /** Open a link pressed inside `root` with `open` where it is a web address, else with `other`, never in the window itself: since 1.6. */
  routeLinks: (root: HTMLElement, open: (url: string) => void, other?: (link: string) => void) => void;
  /** A button drawn as the app's pills, as the session filter's: since 1.6. */
  pill: () => HTMLButtonElement;
  /** Make `el` a session's status dot, by the app's one rule for every dot: a press on it marks the session `id` names at the press read, where there is something to mark; answers the draw, which paints it for a session as it is now: since 1.10. */
  sessionDot: (el: HTMLElement, id: () => string | null) => (id: string) => void;
  /** Draw in `slot` the marks session `id` carries on `surface`, the app's own and the plugins', as its tab carries them; answers whether any shows: since 1.10. */
  sessionMarks: (slot: HTMLElement, id: string, surface: 'tab') => boolean;
  /** The parts of a tab bar, as the tabs plugin's bar is drawn: since 1.10. */
  tabBar: LookTabBar;
  icons: {
    chevron: (direction: Direction, size: number) => string;
    close: (size: number) => string;
    outside: (size: number) => string;
    layers: (size: number) => string;
    return: string;
    worktree: string;
    /** An icon of `size` drawn from SVG `path` with the app's stroke: since 1.6. */
    stroke: (size: number, path: string) => string;
    /** A star, outlined and filled, and two pages: since 1.6. */
    star: string;
    starFilled: string;
    copy: string;
  };
}

/** What a drag of a row of tabs tells its owner, `look.tabBar.sortableTabs`: as it starts, and as it ends, with the tab dragged and the row it was dropped in. */
export interface LookDragEnds {
  start: () => void;
  end: (event: { item: HTMLElement; to: HTMLElement }) => void;
}

/** A row's drag, `look.tabBar.sortableTabs`, which only `dropSortable` takes. */
export type LookSortable = Sortable;

/** The marks each slot a plugin handed `look.sessionMarks` holds, built in it at its first draw. */
const slotMarks = new WeakMap<HTMLElement, TabMarks>();

/** What an element says of a moment, `Moment` of `look.showMoment`: its words, the moment as an ISO time or null when it is not known, what the moment is, which leads its tooltip, and the whole tooltip in place of that line where given. */
export type LookMoment = Moment;

export const look: LookKit = {
  element,
  placeChildren,
  setMarkup,
  Keyed,
  openMenu,
  kebabButton,
  menuCaret,
  setTooltip,
  flash,
  mutedText,
  unavailable,
  wordButton,
  listCard,
  setFolded,
  drawCollapseAll,
  runModal,
  listen,
  copyPathItems,
  copyText,
  toast: (text, actions = []) => showToast(text, false, actions),
  promptText: ({ title, line = '', value = '', ok = 'Save', multiline = false }) => promptText(title, line, value, ok, undefined, multiline),
  datePicker,
  installSplitResizer,
  actionButton,
  tabsHeader,
  HeaderTabs,
  viewButton,
  relativeTime: (iso) => relativeTime(iso),
  momentInLanguage,
  showMoment: (el, moment, later) => showMoment(el, moment, later),
  routeLinks,
  pill: () => {
    const button = element('button', 'pill');
    button.type = 'button';
    return button;
  },
  sessionDot: (el, id) => {
    ackOnClick(el, id);
    return (shown) => applyStatus(el, shown, store.get());
  },
  sessionMarks: (slot, id) => {
    const session = sessionById(id);
    if (!session) {
      placeChildren(slot, []);
      return false;
    }
    let marks = slotMarks.get(slot);
    if (!marks) {
      // Laid out as a tab's cluster of marks is.
      slot.classList.add('tab-marks');
      marks = tabMarks(slot);
      slotMarks.set(slot, marks);
    }
    return drawTabMarks(marks, session, runWith(id), store.get());
  },
  tabBar: {
    sessionTab: buildTab,
    drawSessionTab: drawTab,
    sortableTabs: (row, on) => sortableTabs(row, { start: () => on.start(), end: (event) => on.end({ item: event.item, to: event.to }) }),
    dropSortable,
    foldChevron,
    drawFoldChevron,
    offerRowFold,
    markProjectGone: (root, gone, name, mark, size, tip) => markProjectGone(root, gone, name, mark, size, tip),
    nudgeClass: (nudge) => badgeClass(nudge as NudgeStatus),
    notLeftMark,
  },
  icons: { chevron: chevronIcon, close: closeIcon, outside: outsideIcon, layers: layersIcon, return: RETURN_ICON, worktree: WORKTREE_ICON, stroke: (size, path) => strokeIcon(size, path), star: PIN_ICON, starFilled: PINNED_ICON, copy: COPY_ICON },
};
