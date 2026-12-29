import type { NudgeStatus } from '../status/rollup';
import { store, type AppState } from '../state/app';
import { defaultSettings } from '../../shared/config/defaults';
import { badgeClass, sessionDotClass } from '../status/status-dot';
import { chevronIcon, strokeIcon } from './svg';
import { setTooltip } from './tooltip';
import { setUnavailable } from './unavailable';
import './menu-row.css';
import './popover.css';
import './menu.css';

// A small floating kebab menu, generic over its items so the project-heading and session-row kebabs share the open/close/outside-click machinery.
// An item may carry a `submenu`: it then opens a child list on hover (one level deep) instead of running an action.

const tickIcon = (size: number): string => strokeIcon(size, '<path d="M3.5 8.4L6.6 11.5L12.5 4.9" />', 1.5);
// Dots, so it stays a kebab rather than becoming a dashed line.
// The radius is in px for the same reason the stroke is: three 2.6px dots whatever the button's size.
// Drawn only as wide as the dots, a viewBox cut to them, so the button around it can hug them (`.icon-btn.kebab`): a 14px-square mark left its box mostly empty, and that emptiness read as a gap to whatever sat beside the kebab.
// Not clipped at that edge, so the dots' anti-aliased rims still show.
const kebabIcon = (size: number): string => {
  const r = (1.3 * 16) / size;
  const box = `${(8 - r).toFixed(2)} 0 ${(2 * r).toFixed(2)} 16`;
  return `<svg viewBox="${box}" width="${((2 * r * size) / 16).toFixed(2)}" height="${size}" overflow="visible" fill="currentColor"><circle cx="8" cy="3.4" r="${r.toFixed(2)}" /><circle cx="8" cy="8" r="${r.toFixed(2)}" /><circle cx="8" cy="12.6" r="${r.toFixed(2)}" /></svg>`;
};

export interface MenuItem {
  label: string;
  onSelect?: () => void;
  submenu?: MenuItem[];
  /** Present on items in a pick-one list: shows a tick column, so the current choice is visible. */
  checked?: boolean;
  /** A rule instead of an item, splitting a list into groups of related actions. */
  separator?: boolean;
  /** A count for the thing the item names, right-aligned in its own column. */
  count?: number;
  /** A rolled-up status dot ahead of the label, in the column a tick would use. */
  badge?: NudgeStatus;
  /** An item that IS a session: its own dot ahead of the label, as its row draws it, in place of a roll-up's. */
  session?: { status: string | null; acked: boolean };
  /** A dot ahead of the label classed by whoever lists the item, such as a link's in its ink (links/ink.css), in place of a roll-up's. */
  dot?: string;
  /** A second line under a dotted item's label, muted and wrapping, for what is said about the thing the label names, such as a PR's state; the label above it wraps too. */
  detail?: string;
  /** Dims the label — used for "Ungrouped", which is a place rather than a named thing. */
  muted?: boolean;
  /**
   * The action exists but cannot be taken right now, with `disabled` saying why: left out of the menu, or drawn dimmed with the reason as its tooltip, as `unavailableItems` says (`shownItems`).
   */
  disabled?: string;
  /** An entry of a list of what there is, such as a session's siblings, whose being there is what the list says: drawn dimmed when it cannot be taken, whatever `unavailableItems` says. */
  listed?: boolean;
  /**
   * Not an item but what the menu is about, at its top: the label as its first line and these after it, muted, taking no hover and no click.
   * Every line wraps, the first too, so what a header says is all there in a menu at most 300px wide (menu.css).
   * A line can lead with a dot, classed by whoever lists it, such as each state a session is in.
   */
  header?: HeaderLine[];
  /** A button at the row's end for a second thing to do with what the row names, such as opening it outside the app; not on a submenu's parent or an item that cannot be taken. */
  trail?: MenuTrail;
}

/** A menu row's button at its end: its icon, what it does in words, its tooltip and its name for a screen reader, and what a press does, after which the menu closes. */
export interface MenuTrail {
  icon: string;
  label: string;
  onSelect: () => void;
}

/** A line under a menu's name: its words, or its words after a dot of the class given. */
export type HeaderLine = string | { text: string; dot: string };
let openMenuEl: HTMLElement | null = null;
let openMenuAnchor: HTMLElement | null = null;
let openSubmenuEl: HTMLElement | null = null;
let openSubmenuOwner: HTMLElement | null = null;
/** Ends the open menu's following of the state, for a menu opened with something to follow (`openMenu`). */
let stopFollowing: (() => void) | null = null;
function closeSubmenu(): void {
  openSubmenuEl?.remove();
  openSubmenuEl = null;
  openSubmenuOwner?.classList.remove('menu-open'); // parent row drops its held state
  openSubmenuOwner = null;
}
function closeMenu(): void {
  stopFollowing?.();
  stopFollowing = null;
  closeSubmenu();
  openMenuEl?.remove();
  openMenuEl = null;
  openMenuAnchor?.classList.remove('menu-open');
  openMenuAnchor = null;
  document.removeEventListener('click', onMenuOutside, true);
}
function onMenuOutside(event: MouseEvent): void {
  const target = event.target as Node;
  // A click on the trigger itself is left to its own handler (which toggles the menu shut); closing here too would close-then-reopen and the menu would never toggle off.
  // A click inside the open submenu counts as inside too, so it isn't dismissed before its own handler runs.
  if (
    openMenuEl &&
    !openMenuEl.contains(target) &&
    !openSubmenuEl?.contains(target) &&
    !openMenuAnchor?.contains(target)
  )
    closeMenu();
}

/**
 * The items a menu draws, as `unavailableItems` in the settings says: all of them with `"dim"`; with `"hide"`, none that cannot be taken now but an entry of a list of what there is (`listed`), and no submenu left with no item or header in it.
 * A rule is kept only between what is kept, so leaving items out never leaves two rules together or one at either end.
 */
function shownItems(items: MenuItem[]): MenuItem[] {
  if ((store.get().settings?.unavailableItems.value ?? defaultSettings().unavailableItems) === 'dim') return items;
  // A header is something to read, as Scheduled's tasks are, so a submenu that keeps one is not empty.
  const kept = items.filter((item) => (!item.disabled || item.listed) && (!item.submenu || shownItems(item.submenu).some((child) => !child.separator)));
  const shown: MenuItem[] = [];
  for (const item of kept) {
    const last = shown.at(-1);
    if (item.separator && (last === undefined || last.separator)) continue;
    shown.push(item);
  }
  if (shown.at(-1)?.separator) shown.pop();
  return shown;
}

// Render `items` as buttons into `menu`.
// A leaf runs its onSelect and closes everything; a submenu-parent opens its child list on hover (and on click, for non-hover input).
// `isRoot` marks the top menu: only its leaves close an open submenu on hover — a submenu's own leaves must not, or hovering toward them would close the very submenu being reached for.
function fillMenu(menu: HTMLElement, items: MenuItem[], isRoot: boolean): void {
  for (const item of shownItems(items)) {
    if (item.separator) {
      const rule = document.createElement('div');
      rule.className = 'menu-separator';
      menu.append(rule);
      continue;
    }
    if (item.header) {
      menu.append(menuHeader(item.label, item.header));
      continue;
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'menu-row';
    button.append(menuLabel(item));
    if (item.disabled) {
      // Nothing is wired below: it takes no click and opens no submenu, and it carries the reason as its tooltip.
      setUnavailable(button, item.disabled);
      // In a pick-one list it keeps its tick's column, so it lines up with the rest.
      if (item.checked !== undefined) button.prepend(tickColumn(item.checked));
      menu.append(button);
      continue;
    }
    // A row led by a dot: a session's own, one its lister classes, or the roll-up of something countable (a group, say), whose count then sits in its own column at the right.
    if (item.count !== undefined || item.session || item.dot !== undefined) dottedRow(button, item);
    else detailLine(button, item, false);
    if (item.checked !== undefined) button.prepend(tickColumn(item.checked));
    if (item.submenu) {
      button.className = 'menu-row has-submenu';
      // What a redraw of the menu finds it by, to open its submenu again (`openMenu`).
      button.dataset.submenu = item.label;
      const chev = document.createElement('span');
      chev.className = 'submenu-chev';
      chev.innerHTML = chevronIcon('right', 10);
      button.append(chev);
      const open = (): void => openSubmenu(button, item.submenu!);
      button.addEventListener('mouseenter', open);
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        open();
      });
    } else {
      // Moving onto a sibling root leaf closes any open submenu; submenu leaves keep it open.
      if (isRoot) button.addEventListener('mouseenter', closeSubmenu);
      button.addEventListener('click', () => {
        closeMenu();
        item.onSelect?.();
      });
    }
    menu.append(item.trail && !item.submenu ? withTrail(button, item.trail, isRoot) : button);
  }
}

/** A row and its button at the end, side by side, each a button of its own, since a button cannot hold another. */
function withTrail(row: HTMLButtonElement, trail: MenuTrail, isRoot: boolean): HTMLElement {
  const pair = document.createElement('div');
  pair.className = 'menu-row-pair';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'icon-btn compact menu-trail';
  button.innerHTML = trail.icon;
  button.setAttribute('aria-label', trail.label);
  setTooltip(button, trail.label);
  if (isRoot) button.addEventListener('mouseenter', closeSubmenu);
  button.addEventListener('click', () => {
    closeMenu();
    trail.onSelect();
  });
  pair.append(row, button);
  return pair;
}

/** A menu's header: its label, then each line it says, a line with a dot drawn as the session's own dots are. */
function menuHeader(label: string, lines: HeaderLine[]): HTMLElement {
  const header = document.createElement('div');
  header.className = 'menu-header';
  for (const said of [label, ...lines]) {
    const line = document.createElement('div');
    line.className = 'menu-header-line';
    if (typeof said === 'string') line.textContent = said;
    else {
      // The dot as the session's own dots draw it, beside its words, which wrap after it rather than under it.
      const dot = document.createElement('span');
      dot.className = said.dot;
      const text = document.createElement('span');
      text.textContent = said.text;
      line.classList.add('dotted');
      line.append(dot, text);
    }
    header.append(line);
  }
  return header;
}

/** An item's label, which wraps in full (menu.css). */
function menuLabel(item: MenuItem): HTMLElement {
  const label = document.createElement('span');
  label.className = 'menu-item-label';
  label.textContent = item.label;
  if (item.muted) label.classList.add('muted');
  return label;
}

/** An item's line under its label, where it has one (`MenuItem.detail`), in the row led by a dot or in one with no dot. */
function detailLine(button: HTMLButtonElement, item: MenuItem, dotted: boolean): void {
  if (item.detail === undefined) return;
  const detail = document.createElement('span');
  detail.className = 'menu-item-detail';
  detail.textContent = item.detail;
  button.classList.add('two-line');
  if (!dotted) button.classList.add('undotted');
  button.append(detail);
}

/** A row led by a dot, ahead of its label: the dot, and its detail line and count where it has them. */
function dottedRow(button: HTMLButtonElement, item: MenuItem): void {
  const dot = document.createElement('span');
  dot.className = item.session ? sessionDotClass(item.session.status, item.session.acked) : (item.dot ?? badgeClass(item.badge ?? null));
  button.prepend(dot);
  detailLine(button, item, true);
  if (item.count !== undefined) {
    const count = document.createElement('span');
    count.className = 'menu-item-count';
    count.textContent = String(item.count);
    button.append(count);
  }
}

/** A pick-one list's tick column: a fixed width, empty when unchecked, so every label in the list still lines up. */
function tickColumn(checked: boolean): HTMLElement {
  const tick = document.createElement('span');
  tick.className = 'menu-tick';
  tick.innerHTML = checked ? tickIcon(11) : '';
  return tick;
}

/** How far from the end of its edge a popover's notch may start, clear of the rounded corner there (popover.css). */
const NOTCH_CLEAR_END = 18;

/** Half the notch's box: 8px and the 1px border on its exposed side, in each direction (popover.css), so its centre. */
const NOTCH_HALF = 4.5;

/**
 * Where a popover's notch goes along an edge to point at `centre`: measured from the edge's start, as the notch is placed, inside the popover's border, and less half its box; clamped clear of the rounded corners at either end of the edge's `length`.
 */
export function notchAt(centre: number, start: number, border: number, length: number): number {
  return Math.max(10, Math.min(centre - start - border - NOTCH_HALF, length - NOTCH_CLEAR_END));
}

/** A menu's popover and the list inside it that holds its rows and scrolls, so the popover's notch, which stands out of its edge, is never clipped (menu.css). */
function menuShell(className: string): { menu: HTMLElement; list: HTMLElement } {
  const menu = document.createElement('div');
  menu.className = className;
  const list = document.createElement('div');
  list.className = 'menu-list';
  menu.append(list);
  return { menu, list };
}

/** Cap a menu's list at `room`, the height the window has for the whole menu, inside its border; past that its rows scroll. */
function capList(menu: HTMLElement, list: HTMLElement, room: number): void {
  const style = getComputedStyle(menu);
  list.style.maxHeight = `${room - parseFloat(style.borderTopWidth) - parseFloat(style.borderBottomWidth)}px`;
}

// Open a child list beside its parent item; prefer the right, flip left when it would overflow.
function openSubmenu(item: HTMLElement, items: MenuItem[]): void {
  if (openSubmenuOwner === item) return; // already open for this item; don't rebuild/flicker
  closeSubmenu();
  const { menu, list } = menuShell('kebab-menu popover submenu');
  fillMenu(list, items, false);
  document.body.append(menu);
  capList(menu, list, window.innerHeight - 8 - 8);
  const r = item.getBoundingClientRect();
  const flipped = r.right + menu.offsetWidth + 8 > window.innerWidth;
  menu.classList.add(flipped ? 'attach-left' : 'attach-right');
  const left = flipped ? r.left - menu.offsetWidth - 5 : r.right + 5;
  const top = Math.max(8, Math.min(r.top, window.innerHeight - menu.offsetHeight - 8));
  menu.style.top = `${top}px`;
  menu.style.left = `${Math.max(8, left)}px`;
  // The notch points at the parent item's vertical center, clamped clear of the rounded corners.
  const notchY = notchAt(r.top + r.height / 2, top, parseFloat(getComputedStyle(menu).borderTopWidth), menu.offsetHeight);
  menu.style.setProperty('--notch-y', `${notchY}px`);
  openSubmenuEl = menu;
  openSubmenuOwner = item;
  item.classList.add('menu-open'); // hold the parent row's active look while its submenu is up
}

/**
 * Open a menu of `items` under `anchor`.
 * With `follow`, the menu's items as they would be listed now, the open menu follows the window's state: whenever the state changes it lists them again, and draws them again where they differ from what it shows, so a menu left open does not go on offering what can no longer be done.
 * Drawn again only where they differ, since a redraw replaces every row: a change that leaves everything the menu shows as it was, a relative time in it included, leaves it as it is.
 * An open submenu is opened again under its parent's new row, while an available item with the same label still has one.
 * A menu whose items are gone, or whose anchor has left the page, closes at the next change to the state.
 */
export function openMenu(anchor: HTMLElement, items: MenuItem[], follow?: () => MenuItem[] | null): void {
  // Clicking the same trigger again toggles the menu shut.
  if (openMenuAnchor === anchor) {
    closeMenu();
    return;
  }
  closeMenu();
  const { menu, list } = menuShell('kebab-menu popover');
  fillMenu(list, items, true);
  document.body.append(menu);
  placeMenu(menu, list, anchor);
  openMenuEl = menu;
  openMenuAnchor = anchor;
  anchor.classList.add('menu-open'); // trigger shows an open/active state while its menu is up
  // Defer so the click that opened it doesn't immediately close it.
  setTimeout(() => document.addEventListener('click', onMenuOutside, true));
  if (!follow) return;
  let drawn = menuShape(items);
  // Every slice, since a menu's items can read any of them; the comparison below is what keeps that cheap for the menu on screen.
  stopFollowing = store.watch(Object.keys(store.get()) as (keyof AppState)[], () => {
    const now = follow();
    if (!now || !anchor.isConnected) {
      closeMenu();
      return;
    }
    const shape = menuShape(now);
    if (shape === drawn) return;
    drawn = shape;
    // An open submenu goes with the row it hangs from, and is opened again under the row drawn in its place, found by its label, so it stays under the pointer wherever that row is drawn where it was.
    const reopen = openSubmenuOwner?.dataset.submenu;
    closeSubmenu();
    list.replaceChildren();
    fillMenu(list, now, true);
    placeMenu(menu, list, anchor);
    // Available, as the rows `fillMenu` marks are, so the item and the row are the same one.
    const parent = now.find((item) => item.submenu && !item.disabled && item.label === reopen);
    const row = [...menu.querySelectorAll<HTMLElement>('.has-submenu')].find((button) => button.dataset.submenu === reopen);
    if (parent?.submenu && row) openSubmenu(row, parent.submenu);
  });
}

/** What a menu shows of its items, everything but what they do, to tell whether a fresh listing would draw anything else. */
function menuShape(items: MenuItem[]): string {
  return JSON.stringify(items, (_key, value: unknown) => (typeof value === 'function' ? undefined : value));
}

/** How far a popover that starts at its anchor stands out before it, for its notch to clear its corner. */
const START_OUT = 6;

/** Put a menu, or another popover, under its anchor, or above it where there is no room below, its notch pointing at the anchor, and its list capped at the room on that side; it ends at the anchor, as a menu at a row's end does, or starts at it. */
export function placeMenu(menu: HTMLElement, list: HTMLElement, anchor: HTMLElement, side: 'end' | 'start' = 'end'): void {
  const r = anchor.getBoundingClientRect();
  // Measured at its full height, which a cap from an earlier placing would hide.
  list.style.maxHeight = '';
  // Below the trigger, and above it when the menu would run off the bottom of the window and there is more room above — a row near the bottom of the list opened its menu half out of sight.
  const roomBelow = window.innerHeight - r.bottom - 5 - 8;
  const roomAbove = r.top - 5 - 8;
  const flipped = menu.offsetHeight > roomBelow && roomAbove > roomBelow;
  capList(menu, list, flipped ? roomAbove : roomBelow);
  menu.classList.toggle('attach-bottom', flipped);
  menu.classList.toggle('attach-top', !flipped);
  menu.style.top = `${flipped ? Math.max(8, r.top - 5 - menu.offsetHeight) : r.bottom + 5}px`;
  // Its right edge at the trigger's, or far enough past a narrow trigger's centre for the notch to reach it: the notch keeps clear of the menu's right corner (`notchAt`), so under a kebab, which hugs its dots, a menu flush with it pointed about 6px short of them.
  const centre = r.left + r.width / 2;
  const border = parseFloat(getComputedStyle(menu).borderLeftWidth);
  const reach = centre + NOTCH_CLEAR_END - NOTCH_HALF - border;
  const wanted = side === 'start' ? r.left - START_OUT : Math.max(r.right, reach) - menu.offsetWidth;
  const left = Math.max(8, Math.min(wanted, window.innerWidth - menu.offsetWidth - 8));
  menu.style.left = `${left}px`;
  // The notch points at the anchor's horizontal center, clamped clear of the rounded corners.
  const notchX = notchAt(centre, left, border, menu.offsetWidth);
  menu.style.setProperty('--notch-x', `${notchX}px`);
}

/**
 * A kebab: the options behind a ⋮, listed afresh at each click by `items`, which answers null when there is nothing to offer, and again while the menu is open, which follows them (`openMenu`).
 * The click goes no further, so it neither folds a heading nor opens a row.
 */
export function kebabButton(className: string, tooltip: string, items: () => MenuItem[] | null): HTMLButtonElement {
  const kebab = document.createElement('button');
  kebab.className = `icon-btn kebab ${className}`;
  kebab.innerHTML = kebabIcon(14);
  setTooltip(kebab, tooltip);
  // Its name for a screen reader too, since its dots say nothing: an icon-only control carries both (docs/architecture/ui-conventions.md § UI conventions).
  kebab.setAttribute('aria-label', tooltip);
  kebab.addEventListener('click', (event) => {
    event.stopPropagation();
    const menu = items();
    if (menu) openMenu(kebab, menu, items);
  });
  return kebab;
}
