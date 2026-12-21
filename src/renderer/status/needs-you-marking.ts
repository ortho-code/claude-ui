import type { Link } from '../../shared/links/link';
import type { QueryFacts } from '../../shared/query/facts';
import type { FieldRegistry } from '../../shared/query/field';
import { holdsOfLink, matchChanges, matchingNow, type Change, type MatchSeen, type Watched } from '../../shared/query/match-changes';
import { parseQuery } from '../../shared/query/parse';
import { typeMarksFor, type NeedsYouRegistry, type NeedsYouType } from '../../shared/status/needs-you';
import type { NeedsYou, SessionSummary } from '../../shared/types';
import { entityKey } from '../rules/sessions';

/**
 * MARKING BY THE NEEDS-YOU TYPES' QUERIES: a type with `of` marks a session for one of its links of that kind when the link starts to match the type's `when` (`matchChanges`), and a type that settles when it stops matching settles there.
 * It names no kind of link: what a reason of one carries, which link a standing reason is of, and the order a kind's types lead in come from that kind (`KindMarking`).
 */

/** One write of reasons: the same reasons for each of the sessions. */
export interface Mark {
  ids: string[];
  reasons: NeedsYou[];
}

/** What a kind of link adds to marking. */
export interface KindMarking {
  kind: string;
  /** The reason `type` marks `session` for on `link`. */
  reasonOf(type: string, link: Link, session: SessionSummary, at: number): NeedsYou;
  /** The key of the link a standing reason was marked for, where it is one of this kind's; null otherwise. */
  linkKeyOf(reason: NeedsYou): string | null;
  /** Where a type leads when several start on one link at once, lower first. */
  rank(type: string): number;
}

export interface MarkingInput {
  /** What was last seen; null for never, the first look ever. */
  seen: MatchSeen | null;
  /** A change you made, to the types or a setting: what is seen is recorded, and nothing marked or settled. */
  quiet: boolean;
  /** Every session listed, finished ones included. */
  sessions: readonly SessionSummary[];
  finished: { has(key: string): boolean };
  needsYou: ReadonlyMap<string, readonly NeedsYou[]>;
  registry: NeedsYouRegistry;
  fields: FieldRegistry;
  facts: QueryFacts;
  known(kind: string): boolean;
  kinds: readonly KindMarking[];
  /** The moment each reason it marks is marked at. */
  at: number;
}

export interface Marking {
  seen: MatchSeen;
  marks: Mark[];
  /** Each session's standing reasons whose query stopped matching, of a type that settles so. */
  resolved: Record<string, NeedsYou[]>;
  /** On the first look ever: what matches already, with every unfinished session it holds for, for the caller to narrow. */
  firstRun: Mark[];
}

/** A type's query, parsed; null for a type without `of`, of a kind not marking here, or whose query does not read (named where the types are read). */
function queryOf(text: string | null, fields: FieldRegistry): ReturnType<typeof parseQuery> | null {
  if (text === null) return null;
  const query = parseQuery(text, fields.fields, fields.formerly, fields.out);
  return query.problems.length === 0 ? query : null;
}

/** What tells a type's queries from those it had when it was last seen: `when` and `from` as written. */
const queryTextOf = (type: Pick<NeedsYouType, 'when' | 'from'>): string => [type.when, type.from ?? ''].join('\n');

/** The types' queries to watch, on or off alike, so a type switched on marks only what starts to match after (decided 2026-12-05). */
function watchedOf(input: MarkingInput): Watched[] {
  const kinds = new Set(input.kinds.map((kind) => kind.kind));
  return input.registry.types.flatMap((type): Watched[] => {
    const when = queryOf(type.when, input.fields);
    if (type.of === null || !kinds.has(type.of) || when === null) return [];
    const from = queryOf(type.from, input.fields);
    if (type.from !== null && from === null) return [];
    return [{ id: type.id, of: type.of, when, from, text: queryTextOf(type) }];
  });
}

/**
 * The marks for `changes`: on unfinished sessions, where the type is on and lists the link's role (`typeMarksFor`); several types started on one link at once are one mark, led as the kind ranks them, and sessions with the same reasons on one link share it.
 */
function marksOf(changes: readonly Change[], input: MarkingInput): Mark[] {
  const byPair = new Map<string, { session: SessionSummary; link: Link; types: string[] }>();
  const sessions = new Map(input.sessions.map((session) => [entityKey(session), session]));
  for (const change of changes) {
    const session = sessions.get(change.session);
    if (session === undefined || input.finished.has(change.session) || !typeMarksFor(input.registry, change.watched, change.link.role)) continue;
    const key = `${change.session}\n${change.link.kind}\n${change.link.key}`;
    const pair = byPair.get(key) ?? { session, link: change.link, types: [] };
    pair.types.push(change.watched);
    byPair.set(key, pair);
  }
  const marks = new Map<string, Mark>();
  for (const { session, link, types } of byPair.values()) {
    const kind = input.kinds.find((each) => each.kind === link.kind)!;
    const ranked = [...types].sort((a, b) => kind.rank(a) - kind.rank(b));
    const key = [link.kind, link.key, ...ranked].join('\n');
    const mark = marks.get(key) ?? { ids: [], reasons: ranked.map((type) => kind.reasonOf(type, link, session, input.at)) };
    mark.ids.push(entityKey(session));
    marks.set(key, mark);
  }
  return [...marks.values()];
}

/** Whether a standing reason's type settles once its query stops matching, and stopped on its link now: read on `when` alone, roles left out; a link, kind or value not known now settles nothing. */
function stoppedMatching(reason: NeedsYou, session: SessionSummary, type: NeedsYouType | undefined, input: MarkingInput): boolean {
  if (type?.settles !== 'stops-matching' || type.of === null || !input.known(type.of)) return false;
  const kind = input.kinds.find((each) => each.kind === type.of);
  const key = kind?.linkKeyOf(reason) ?? null;
  const link = key === null ? undefined : input.facts.links(session).find((each) => each.kind === type.of && each.key === key && each.state !== null);
  const when = queryOf(type.when, input.fields);
  return link !== undefined && when !== null && holdsOfLink(session, link, when, input.fields, input.facts) === false;
}

/** Each session's standing reasons whose type settles when it stops matching and stopped (`stoppedMatching`), finished sessions' included. */
function resolvedOf(input: MarkingInput): Record<string, NeedsYou[]> {
  const sessions = new Map(input.sessions.map((session) => [entityKey(session), session]));
  const types = new Map(input.registry.types.map((type) => [type.id, type]));
  const resolved: Record<string, NeedsYou[]> = {};
  for (const [id, reasons] of input.needsYou) {
    const session = sessions.get(id);
    const gone = session === undefined ? [] : reasons.filter((reason) => stoppedMatching(reason, session, types.get(reason.type), input));
    if (gone.length > 0) resolved[id] = gone;
  }
  return resolved;
}

/** The kinds looked at for the first time: known now, and none of their types seen before, as on the first look ever, when nothing is. */
function firstLooks(watched: readonly Watched[], input: MarkingInput): Set<string> {
  return new Set(input.kinds.map((kind) => kind.kind).filter((kind) => input.known(kind) && watched.filter((each) => each.of === kind).every((each) => input.seen?.[each.id] === undefined)));
}

/**
 * What the types' queries do to the marks now: the reasons whose query stopped matching settled, what is seen kept, and the sessions whose links started to match marked; quiet, only what is seen.
 * On a kind's first look, as on the first look ever, nothing of it started, and what matches already is `firstRun`.
 */
export function marking(input: MarkingInput): Marking {
  const watched = watchedOf(input);
  const first = firstLooks(watched, input);
  const match = { sessions: input.sessions, sessionKey: entityKey, watched, fields: input.fields, facts: input.facts, known: (kind: string) => input.known(kind) };
  const { seen, started } = matchChanges({ ...match, seen: input.seen ?? {} });
  if (input.quiet) return { seen, marks: [], resolved: {}, firstRun: [] };
  const firstRun = first.size === 0 ? [] : marksOf(matchingNow({ ...match, watched: watched.filter((each) => first.has(each.of)) }), input);
  return { seen, marks: marksOf(started, input), resolved: resolvedOf(input), firstRun };
}
