import type { Link } from '../links/link';
import type { SessionSummary } from '../types';
import { matches } from './evaluate';
import type { QueryFacts } from './facts';
import type { FieldRegistry } from './field';
import { onlyLink } from './link-facts';
import type { Query } from './parse';

/**
 * WHAT STARTED OR STOPPED MATCHING: queries watched per link of one kind, and what each did since it was last seen, one session and one link at a time.
 * Pure: it knows queries and links, and keeps what it saw as data for its caller to store; what a start or a stop means is the caller's.
 */

/** What one watched query last saw of one pair of a session and a link: whether `when` matched, whether `from` did, and, while `when` matched, the tokens it held, where known. */
export interface PairSeen {
  m: boolean;
  f?: boolean;
  t?: string[];
}

/** Per watched query, by its id: the text it was seen with, and each pair it saw by `pairKey`. */
export type MatchSeen = Record<string, { query: string; pairs: Record<string, PairSeen> }>;

/** A query watched per link of one kind: `when`, and where given `from`, which a link must have matched the last time it was seen; `text` tells a changed query from the one seen. */
export interface Watched {
  id: string;
  of: string;
  when: Query;
  from: Query | null;
  text: string;
}

/** A watched query that started or stopped matching one link of one session. */
export interface Change {
  session: string;
  watched: string;
  link: Link;
}

export interface MatchInput {
  /** Every session to look at. */
  sessions: readonly SessionSummary[];
  sessionKey(session: SessionSummary): string;
  watched: readonly Watched[];
  fields: FieldRegistry;
  facts: QueryFacts;
  /** Whether what a kind of link knows is known now; while not, its links are not looked at and what was seen of them stays. */
  known(kind: string): boolean;
}

/** The key a pair is seen by. */
export const pairKey = (session: string, link: string): string => `${session}\n${link}`;

/** One session's link of the watched query's kind, as the query reads it: narrowed to that link alone (`onlyLink`). */
interface Looked {
  session: SessionSummary;
  key: string;
  link: Link;
  facts: QueryFacts;
}

/** Every link of `watched`'s kind whose state is known, of every session, each with the facts narrowed to it; none while the kind is not known. */
function looked(input: MatchInput, watched: Watched): Looked[] {
  if (!input.known(watched.of)) return [];
  return input.sessions.flatMap((session) =>
    input.facts
      .links(session)
      .filter((link) => link.kind === watched.of && link.state !== null)
      .map((link) => ({ session, key: pairKey(input.sessionKey(session), link.key), link, facts: onlyLink(input.facts, link) })),
  );
}

/** The tokens of the terms a session holds `query` by, sorted; null where one of them is not known. */
function tokensOf(session: SessionSummary, query: Query, fields: FieldRegistry, facts: QueryFacts): string[] | null {
  const tokens = new Set<string>();
  for (const part of query.parts) {
    if (!matches(session, { parts: [part], problems: [] }, fields, facts)) continue;
    for (const term of part) {
      if (term.field === null || term.negated) continue;
      const field = fields.fields.get(term.field);
      for (const value of term.values) {
        if (field?.tokensOf === undefined) continue;
        const each = field.tokensOf(session, value, facts);
        if (each === null) return null;
        for (const token of each) tokens.add(token);
      }
    }
  }
  return [...tokens].sort();
}

/** What a pair is now: whether `when` and `from` match, and the tokens while `when` does, left out where not known. */
function seenNow(one: Looked, watched: Watched, fields: FieldRegistry): PairSeen {
  const m = matches(one.session, watched.when, fields, one.facts);
  const tokens = m ? tokensOf(one.session, watched.when, fields, one.facts) : null;
  return { m, ...(watched.from === null ? {} : { f: matches(one.session, watched.from, fields, one.facts) }), ...(tokens === null ? {} : { t: tokens }) };
}

/** Whether `now` starts `watched` on a pair seen as `before`: `when` starting to match where `from` matched before, or matching with a token not seen, both sides knowing theirs. */
function starts(before: PairSeen, now: PairSeen, watched: Watched): boolean {
  if (!before.m) return now.m && (watched.from === null || before.f === true);
  const { t: was } = before;
  return now.m && was !== undefined && now.t?.some((token) => !was.includes(token)) === true;
}

/**
 * What started and what stopped matching since `seen`, and what is seen now.
 * A pair not seen before, or seen by a query whose text has changed since, is recorded and starts nothing; a pair not looked at now, its session, its link or its kind's state not known, keeps what was seen of it.
 */
export function matchChanges(input: MatchInput & { seen: MatchSeen }): { seen: MatchSeen; started: Change[]; stopped: Change[] } {
  const seen: MatchSeen = {};
  const started: Change[] = [];
  const stopped: Change[] = [];
  for (const watched of input.watched) {
    const before = input.seen[watched.id]?.query === watched.text ? input.seen[watched.id]!.pairs : null;
    const pairs: Record<string, PairSeen> = { ...before };
    for (const one of looked(input, watched)) {
      const now = seenNow(one, watched, input.fields);
      const was = before?.[one.key];
      pairs[one.key] = now;
      if (was === undefined) continue;
      const change = { session: input.sessionKey(one.session), watched: watched.id, link: one.link };
      if (starts(was, now, watched)) started.push(change);
      else if (was.m && !now.m) stopped.push(change);
    }
    seen[watched.id] = { query: watched.text, pairs };
  }
  return { seen, started, stopped };
}

/** Every watched query without a `from` that matches a link now, as the first look ever finds them. */
export function matchingNow(input: MatchInput): Change[] {
  return input.watched.flatMap((watched) =>
    watched.from !== null ? [] : looked(input, watched).flatMap((one) => (matches(one.session, watched.when, input.fields, one.facts) ? [{ session: input.sessionKey(one.session), watched: watched.id, link: one.link }] : [])),
  );
}
