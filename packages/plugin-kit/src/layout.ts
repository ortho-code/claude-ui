// A panel as the layout file places it, and the names and places of the app's own that a plugin gives.

/**
 * One panel, as an entry in the layout file.
 * Everything but `options` is the LAYOUT's: `id` is a slug the user writes (`^[a-z0-9][a-z0-9_-]*$`), unique across the whole file — nodes and entries share one namespace — and what panel state keys on; `title`, `hidden` and `icon` are how the layout draws it.
 * `options` is the PANEL's, handed to its type whole and read by nobody else: the type declares what it takes and says itself what is wrong with it, so a type can gain a setting without the layout learning its name.
 */
export interface PanelEntry {
  id: string;
  type: string;
  title?: string;
  hidden?: boolean;
  /** The panel's icon on a rail, by name from the app's set; the type's own when absent. */
  icon?: string;
  /**
   * The view the panel shows, by id, among those its type offers (a list's `views`), until one is picked in its header; the type's first when absent.
   * A panel's pick, as a group's `active` is its panel's.
   */
  view?: string;
  /** The type's own settings, as written. */
  options?: Record<string, unknown>;
}

/** The names of the app's icons, such as for a panel on a rail or a kind of link on its mark. */
export type IconName =
  | 'sessions'
  | 'claude'
  | 'command'
  | 'terminal'
  | 'git'
  | 'diff'
  | 'file'
  | 'list'
  | 'tree'
  | 'check'
  | 'eye'
  | 'bug'
  | 'book'
  | 'clock'
  | 'server'
  | 'play'
  | 'search'
  | 'artifact'
  | 'pr'
  | 'bell'
  | 'note'
  | 'bookmark'
  | 'star'
  | 'star-filled'
  | 'child'
  | 'copy'
  | 'tab'
  | 'alert';

/** Where an ordering move sends a group or project: the ends, or one step either way. */
export type OrderMove = 'top' | 'up' | 'down' | 'bottom';

/**
 * Where an ordering move lands, given the current index and the last one.
 * Null when the move would fall off an end or change nothing, so a caller can skip the write entirely rather than silently clamping onto a no-op.
 * Shared by every ordering move, so all obey identical rules.
 */
export function moveTarget(from: number, last: number, move: OrderMove): number | null {
  const to = move === 'top' ? 0 : move === 'bottom' ? last : move === 'up' ? from - 1 : from + 1;
  if (to < 0 || to > last || to === from) return null;
  return to;
}

/**
 * The choices for a tab's button, what a press on it leaves for (`app.terminalArea.tabButton`), in the order a tab bar offers them.
 */
export type LeaveButton = 'stop-close' | 'stop-finish' | 'close' | 'finish' | 'none';
