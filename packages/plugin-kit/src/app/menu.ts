// A menu of the app's, as `look.openMenu` draws one.

/** A needs-you reason as a dot shows it: `needs:` and its type, so what a dot shows stays one word a surface can compare, and the type is there for its look. */
export type NeedsShown = `needs:${string}`;

/** What a rolled-up dot shows, the strongest of the sessions under it: one waiting for you, one a needs-you reason marks, one ready, one busy, or null for nothing. */
export type NudgeStatus = 'waiting' | NeedsShown | 'ready' | 'busy' | null;

/** An item of a menu, or the header at its top. */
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
  /** A dot ahead of the label classed by whoever lists the item, such as a link's in its ink, in place of a roll-up's. */
  dot?: string;
  /** A second line under a dotted item's label, muted and wrapping, for what is said about the thing the label names, such as a PR's state; the label above it wraps too. */
  detail?: string;
  /** Dims the label — used for "Ungrouped", which is a place rather than a named thing. */
  muted?: boolean;
  /**
   * The action exists but cannot be taken right now, with `disabled` saying why: left out of the menu, or drawn dimmed with the reason as its tooltip, as the setting `unavailableItems` says.
   */
  disabled?: string;
  /** An entry of a list of what there is, such as a session's siblings, whose being there is what the list says: drawn dimmed when it cannot be taken, whatever `unavailableItems` says. */
  listed?: boolean;
  /**
   * Not an item but what the menu is about, at its top: the label as its first line and these after it, muted, taking no hover and no click.
   * Every line wraps, the first too, so what a header says is all there in a menu at most 300px wide.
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
