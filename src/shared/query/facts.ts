import type { Link } from '../links/link';
import type { NeedsYou, SessionSummary } from '../types';

/** Claude's own ask of a session, as the needs-you type that names it. */
export type ClaudeAsk = 'claude.asks' | 'claude.ready';

/**
 * What a query's fields ask of a session beyond the session itself, answered by whoever holds that state: the window from its store, the main process from its own.
 * A link's answers are what its kind knows now, as its mark reads them.
 */
export interface QueryFacts {
  now: number;
  /** The project `project:current` names, by its folder: the one on show where the query is asked, or null for every project. */
  current: string | null;
  tabbed(session: SessionSummary): boolean;
  /** A claude runs in its tab. */
  running(session: SessionSummary): boolean;
  finished(session: SessionSummary): boolean;
  status(session: SessionSummary): string | undefined;
  /** A plugin's hold is on its needs-you reasons (decision 0391), such as a session set aside, whether or not it holds back what is there now. */
  held(session: SessionSummary): boolean;
  /** Plugin `plugin`'s part beside the session, as the app keeps it; undefined for none. */
  sessionData(plugin: string, session: SessionSummary): unknown;
  /** The name of the group grouping `grouping`, by its full name, puts the session in, a child in its parent's; undefined for none. */
  groupName(session: SessionSummary, grouping: string): string | undefined;
  /** A parent, the session a piece of work hangs from. */
  parent(session: SessionSummary): boolean;
  /** A child of a parent, under it in its piece of work. */
  child(session: SessionSummary): boolean;
  projectName(session: SessionSummary): string;
  /** What its row is called: its title, else its first prompt, else a stand-in. */
  label(session: SessionSummary): string;
  /** Every stored reason, those read or held back by a plugin's hold included. */
  reasons(session: SessionSummary): readonly NeedsYou[];
  /** Claude waiting for you, or ready and not marked read; null otherwise. */
  claudeAsks(session: SessionSummary): ClaudeAsk | null;
  /** It asks for you now, by the rule its dot and the switcher's count follow: not read, not held back by a plugin's hold, not outranked by what its claude is doing. */
  asking(session: SessionSummary): boolean;
  /** Where what its dot shows stands in the strength order, lower first; null for a state the order does not name. */
  rank(session: SessionSummary): number | null;
  /** It shows the worktree mark. */
  worktree(session: SessionSummary): boolean;
  /** It cannot run because its folder is gone. */
  gone(session: SessionSummary): boolean;
  /** What the session touches, every registered kind's links. */
  links(session: SessionSummary): readonly Link[];
  /** What a kind's own query fields ask beyond its links, in the shape that kind gives it; undefined for a kind that asks nothing more. */
  kindFacts(kind: string): unknown;
}
