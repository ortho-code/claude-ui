// A session's tab, as `look.tabBar` builds and draws one.

import type { MenuItem } from './menu.js';

/**
 * What a tab's claude can be asked to leave for, each one press of its own meaning: a stop keeps the tab, cold, a close removes it, and a finish removes it and marks its session finished, each waiting out what claude asks on its way out.
 */
export type LeaveAction = 'stop' | 'close' | 'finish';

/**
 * The mark on a tab's button and its menu's items: the stop square, the cross, or the lidded box.
 * Each has a force, which ends a claude that has not left without asking: the stop square filled, and for a close and a finish the filled square with their own mark cut through it.
 */
export type TabButtonMark = LeaveAction | `force-${LeaveAction}`;

/** A tab's elements, built once. */
export interface TabEls {
  el: HTMLElement;
  /** Its name, the part a press selects the tab from. */
  label: HTMLElement;
  kebab: HTMLButtonElement;
  button: HTMLButtonElement;
}

/** What a tab does, which its owner answers for whatever the tab holds at the press. */
export interface TabActions {
  /** A click on the tab's name. */
  select(): void;
  /**
   * Its button, and a middle-click on the tab, so that a middle-click takes no quicker way out than the button.
   * The middle-click skips the check the button makes of whether it can act now, so `press` itself refuses whatever the button would.
   */
  press(): void;
  /** Its kebab's menu, listed afresh at each press; null for nothing to offer. */
  menu(): MenuItem[] | null;
  /** What the kebab says it holds, for its tooltip and a screen reader. */
  kebabLabel: string;
}

/** How a tab looks at one draw. */
export interface TabLook {
  /** It is the one on show. */
  active: boolean;
  /** Nothing runs behind it. */
  cold: boolean;
  /** Its owner's own states, as classes. */
  classes?: string[];
  text: string;
  tooltip: string | null;
  /** Its button: which mark, the tooltip, and whether it can act now; null for none, leaving the kebab at the tab's end. */
  button: { mark: TabButtonMark; tooltip: string; disabled: boolean } | null;
  /** What leads the label, such as a status dot, in order. */
  lead: readonly HTMLElement[];
  /** What follows the label, before its menu and its button, in order. */
  trail?: readonly HTMLElement[];
}
