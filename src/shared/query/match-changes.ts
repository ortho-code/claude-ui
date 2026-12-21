import type { Link } from '../links/link';
import type { SessionSummary } from '../types';
import { matches } from './evaluate';
import type { QueryFacts } from './facts';
import type { FieldRegistry } from './field';
import { onlyLink } from './link-facts';
import type { Query } from './parse';

/**
 * WHAT STARTED MATCHING: queries watched per link of one kind, and which started to match since each was last seen, one session and one link at a time.
 * Pure: it knows queries and links, and keeps what it saw as data for its caller to store; what a start means is the caller's.
 */

/** What one watched query last saw of one pair of a session and a link: whether `when` matched, whether `from` did, and, while `when` matched, the tokens it held, where known. */
export interface PairSeen {
  m: boolean;
  f?: boolean;
  t?: string[];
}

/** Per watched query, by its id: the text it was seen with, and each pair it saw by `pairKey`. */
export type MatchSeen = Record<string, { query: string; pairs: Record<string, PairSeen> }>;

/** One pair as read back from a file, or null for one that is not a pair. */
function pairSeenOf(raw: unknown): PairSeen | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { m, f, t } = raw as Record<string, unknown>;
  if (typeof m !== 'boolean' || (f !== undefined && typeof f !== 'boolean')) return null;
  if (t !== undefined && !(Array.isArray(t) && t.every((token) => typeof token === 'string'))) return null;
  return { m, ...(f === undefined ? {} : { f }), ...(t === undefined ? {} : { t: [...t] }) };
}

/** What was seen, as read back from a file: null for none kept; a query or a pair that is not one is dropped, so it is seen anew. */
export function matchSeenOf(raw: unknown): MatchSeen | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const seen: MatchSeen = {};
  for (const [id, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof entry !== 'object' || entry === null) continue;
    const { query, pairs } = entry as Record<string, unknown>;
    if (typeof query !== 'string' || typeof pairs !== 'object' || pairs === null) continue;
    const read = Object.entries(pairs as Record<string, unknown>).flatMap(([key, pair]) => {
      const one = pairSeenOf(pair);
      return one === null ? [] : [[key, one] as const];
    });
    seen[id] = { query, pairs: Object.fromEntries(read) };
  }
  return seen;
}

/** A query watched per link of one kind: `when`, and where given `from`, which a link must have matched the last time it was seen; `text` tells a changed query from the one seen. */
export interface Watched {
  id: string;
  of: string;
  when: Query;
  from: Query | null;
  text: string;
}

/** A watched query that started matching one link of one session. */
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

/** The link's key a pair's key holds (`pairKey`). */
const linkOfPair = (key: string): string => key.slice(key.indexOf('\n') + 1);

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
    if (!matches(session, { parts: [part], problems: [], idle: [] }, fields, facts)) continue;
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

/** Whether every value `query`'s terms name can be told of the session now (`Field.knowsOf`), negated or not. */
function knownBy(session: SessionSummary, query: Query, fields: FieldRegistry, facts: QueryFacts): boolean {
  return query.parts.every((part) => part.every((term) => term.field === null || term.values.every((value) => fields.fields.get(term.field!)?.knowsOf?.(session, value, facts) !== false)));
}

/** Whether a pair can be told now: every value its `when` and `from` read known. */
const knownNow = (one: Looked, watched: Watched, fields: FieldRegistry): boolean => knownBy(one.session, watched.when, fields, one.facts) && (watched.from === null || knownBy(one.session, watched.from, fields, one.facts));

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
 * What started matching since `seen`, and what is seen now.
 * A pair not seen before goes by what was seen of its link in another session, so a session that came to link it since is marked with the others; a link not seen in any, or a query whose text has changed since, is recorded and starts nothing; a pair not looked at now, its session, its link or its kind's state not known, keeps what was seen of it.
 * A pair whose query reads a value that cannot be told now is forgotten, so that it is seen for the first time again once it can: a value coming to be known is not a change.
 * A query never seen with no link to look at now, its kind not known or none of its links known, is left out of what is seen, so its first look waits until there is one.
 */
export function matchChanges(input: MatchInput & { seen: MatchSeen }): { seen: MatchSeen; started: Change[] } {
  const seen: MatchSeen = {};
  const started: Change[] = [];
  for (const watched of input.watched) {
    const lookedNow = looked(input, watched);
    // A query never seen with nothing to look at, its kind not known yet or no link of it known, has nothing to record: it is first looked at once there is, rather than recorded empty now.
    if (input.seen[watched.id] === undefined && lookedNow.length === 0) continue;
    const before = input.seen[watched.id]?.query === watched.text ? input.seen[watched.id]!.pairs : null;
    const pairs: Record<string, PairSeen> = { ...before };
    const byLink = new Map(Object.entries(before ?? {}).map(([key, pair]) => [linkOfPair(key), pair]));
    for (const one of lookedNow) {
      if (!knownNow(one, watched, input.fields)) {
        delete pairs[one.key];
        continue;
      }
      const now = seenNow(one, watched, input.fields);
      const was = before?.[one.key] ?? byLink.get(one.link.key);
      pairs[one.key] = now;
      if (was !== undefined && starts(was, now, watched)) started.push({ session: input.sessionKey(one.session), watched: watched.id, link: one.link });
    }
    seen[watched.id] = { query: watched.text, pairs };
  }
  return { seen, started };
}

/** Every watched query without a `from` that matches a link now, every value it reads known, as the first look ever finds them. */
export function matchingNow(input: MatchInput): Change[] {
  return input.watched.flatMap((watched) =>
    watched.from !== null
      ? []
      : looked(input, watched).flatMap((one) => (knownNow(one, watched, input.fields) && matches(one.session, watched.when, input.fields, one.facts) ? [{ session: input.sessionKey(one.session), watched: watched.id, link: one.link }] : [])),
  );
}

/** Whether `query` holds of one link of a session, read alone (`onlyLink`), as what settles a reason asks; null while a value it reads cannot be told. */
export function holdsOfLink(session: SessionSummary, link: Link, query: Query, fields: FieldRegistry, facts: QueryFacts): boolean | null {
  const narrowed = onlyLink(facts, link);
  return knownBy(session, query, fields, narrowed) ? matches(session, query, fields, narrowed) : null;
}
