import type { ArtifactRef } from '../editor/refs';
import type { QueryFacts } from '../query/facts';
import type { Field } from '../query/field';
import type { SessionSummary } from '../types';

/**
 * What a session touches, as read from what the app holds now: never stored, so a change to what is known of it shows without the session being listed again.
 * Each kind's own code (src/kinds/) reads its links, and the app's own code reads them through the kinds registered (`linkKinds`), naming none.
 */
export interface Link {
  /** A registered kind's id (`LinkKind.id`). */
  kind: string;
  /** What tells two links of a kind apart, in one session and across them. */
  key: string;
  /** How a list names it. */
  label: string;
  /** What a list says of it under its name, and the row's tooltip after it; empty for nothing, and where the link was read for a query rather than to be drawn. */
  details: readonly string[];
  /** It reads quieter in a list, as an artifact whose source is gone does. */
  muted: boolean;
  /** Where a press on it goes: a page in the browser, or the Editor with the page as the way out. */
  opens: { url: string; editor?: ArtifactRef };
  /** The session's role on it, where its kind has one; null where none or not known. */
  role: string | null;
  /** What is known of it now; null where its kind keeps none, or nothing is known yet. */
  state: LinkState | null;
}

export interface LinkState {
  /** Done with: what Ready to finish asks of every link of a kind that counts. */
  settled: boolean;
}

/** A kind of link as every process knows it: how a query finds sessions by it. */
export interface LinkKind {
  id: string;
  /** Its `has:` value's words in the help card, or null where `has:` does not name it. */
  has: { words: string } | null;
  /**
   * Where Ready to finish asks every link of it to be settled, what that means in the help card's words; left out, its links neither settle a session nor hold one back.
   */
  settles?: string;
  /** Query fields of its own. */
  fields: readonly Field[];
  /** What free words search in a session's links of it; nothing where left out. */
  words?(session: SessionSummary, facts: QueryFacts): readonly string[];
}
