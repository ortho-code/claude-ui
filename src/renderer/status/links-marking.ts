import type { MatchSeen } from '../../shared/query/match-changes';
import type { NeedsYou } from '../../shared/types';
import type { View } from '../state/app';
import { queryFacts, queryFields, type QueryView } from '../state/query-facts';
import { marking, type Mark } from './needs-you-marking';
import { pluginKindKnown, pluginMarkings } from './plugin-marking';

/** What the marking reads of the store: what a query reads, the sessions, and the plugins' kinds. */
export type MarkingView = QueryView & View<'sessions' | 'pluginKinds'>;

/** What a look at the plugins' links does to the marks, in the order it is carried out: settle what stopped matching, keep what is seen now, mark what started, and for a kind looked at for the first time, mark what already needs you. */
export interface LinksChangeMarks {
  resolved: Record<string, NeedsYou[]>;
  /** What to keep as seen by the types now; null where it stays as it was. */
  matchSeen: MatchSeen | null;
  marks: Mark[];
  /** A kind's first look: what each link already needs you for, with every unfinished session linking it, for the caller to narrow to those with a tab or set aside once the open tabs are known. */
  firstRun: Mark[];
}

/**
 * What the plugins' links as they now are, and what is known of them, do to the needs-you marks, by the types' queries (`marking`), each kind's links known while its plugin can tell (`pluginKindKnown`).
 * A kind looked at for the first time marks only what already needs you (`firstRun`).
 * What a type whose kind is not looked at now saw, its plugin switched off or left out, is kept as it was, so it is not looked at for the first time again once it is back.
 */
export function linksChangeMarks(input: { matchSeen: MatchSeen | null; view: MarkingView; at: number }): LinksChangeMarks {
  const { view } = input;
  const done = marking({
    seen: input.matchSeen,
    quiet: false,
    sessions: view.sessions,
    finished: view.finished,
    needsYou: view.needsYou,
    registry: view.needsYouTypes,
    fields: queryFields(view),
    facts: queryFacts(view),
    known: (kind) => pluginKindKnown(view.pluginLinks, kind),
    kinds: pluginMarkings(view.pluginKinds, view.needsYouTypes),
    at: input.at,
  });
  return { resolved: done.resolved, matchSeen: { ...input.matchSeen, ...done.seen }, marks: done.marks, firstRun: done.firstRun };
}
