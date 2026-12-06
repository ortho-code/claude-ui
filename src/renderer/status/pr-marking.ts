import type { MatchSeen } from '../../shared/query/match-changes';
import { isLinkReason, PR_TYPES } from '../../shared/status/needs-you';
import { prKey, prReference, referenceKey } from '../../shared/sessions/prs';
import type { NeedsYou, PrNeedsYouType, PrRef, PrSeen, PrStatusRead } from '../../shared/types';
import type { View } from '../state/app';
import { queryFacts, queryFields, type QueryView } from '../state/query-facts';
import { marking, type KindMarking, type Mark, type Marking } from './needs-you-marking';
import { withKnownConflict } from './pr-status';

/** What the marking reads of the store: what a query reads, and the sessions. */
export type MarkingView = QueryView & View<'sessions'>;

/** The id of GitHub's kind of link, as its reading registers it. */
const PR = 'pr';

/** The order the PR types lead in when several start on one PR at once, strongest first (`PR_TYPES`), so a tooltip says "checks failed, approved". */
const PR_ORDER: readonly string[] = Object.keys(PR_TYPES);

/** What GitHub's links add to marking: a reason names its PR as the session spells it, and a standing PR reason is of the PR it names however spelt. */
const GITHUB_MARKING: KindMarking = {
  kind: PR,
  reasonOf: (type, link, session, at) => {
    const spelt = session.prs.find((pr) => prKey(pr) === link.key);
    return { type: type as PrNeedsYouType, at, link: { kind: PR, key: spelt === undefined ? link.key : prReference(spelt) } };
  },
  linkKeyOf: (reason) => (isLinkReason(reason) && reason.link.kind === PR ? referenceKey(reason.link.key) : null),
  rank: (type) => PR_ORDER.indexOf(type),
};

/** What one answer from GitHub is weighed against: what GitHub last saw of the PRs and what the types last saw, which PRs were asked about, the answer, and the store as it stands. */
export interface PrAnswer {
  /** What was last seen of the PRs; null for never. */
  prSeen: PrSeen | null;
  /** What the types last saw (`marking`); null for never. */
  matchSeen: MatchSeen | null;
  prs: readonly PrRef[];
  read: PrStatusRead;
  view: MarkingView;
  /** The moment each reason it marks is marked at. */
  at: number;
}

/** What one answer does to the marks, in the order it is carried out: settle what stopped matching, keep what is seen now, mark what started, and on the first answer ever, mark what already needs you. */
export interface PrAnswerMarks {
  resolved: Record<string, NeedsYou[]>;
  /** What to keep as seen of the PRs now; null where it stays as it was. */
  prSeen: PrSeen | null;
  /** What to keep as seen by the types now; null where it stays as it was. */
  matchSeen: MatchSeen | null;
  marks: Mark[];
  /** The first answer ever: what each PR already needs you for, with every unfinished session linking it, for the caller to narrow to those with a tab or set aside once the open tabs are known. */
  firstRun: Mark[];
}

/** What GitHub's answer says of each PR it answered for, with a conflict GitHub has not worked out yet taken as what was seen of it (`withKnownConflict`); null where the answer holds none of `prs`, and none was seen before. */
function seenNow(before: PrSeen | null, prs: readonly PrRef[], read: PrStatusRead): PrSeen | null {
  const answered = prs.flatMap((pr) => {
    const key = prKey(pr);
    const status = read.statuses[key];
    return status === undefined ? [] : [[key, withKnownConflict(status, before?.[key])] as const];
  });
  return before === null && answered.length === 0 ? null : { ...before, ...Object.fromEntries(answered) };
}

/** The marking of `view` with GitHub's answer read as `statuses`, the store's own answer set aside. */
function markingOver(statuses: PrSeen, input: { view: MarkingView; seen: MatchSeen | null; quiet: boolean; at: number }): Marking {
  const view: MarkingView = { ...input.view, prStatus: { statuses, problem: null } };
  return marking({
    seen: input.seen,
    quiet: input.quiet,
    sessions: view.sessions,
    finished: view.finished,
    needsYou: view.needsYou,
    registry: view.needsYouTypes,
    fields: queryFields(view),
    facts: queryFacts(view),
    known: (kind) => kind === PR,
    kinds: [GITHUB_MARKING],
    at: input.at,
  });
}

/**
 * What one answer about `prs` does to the needs-you marks, by the types' queries (`marking`), with GitHub's answer read as what is now seen of each PR, a conflict being worked out taken as what was seen.
 * An answer in which a request to GitHub failed changes nothing.
 * What GitHub saw last is first looked at again quietly, with the types and the settings as they are now, so the answer is compared with the last one read by the same rules: a change you made since, to a type or the approvals a repository needs, while the app ran or while it was closed, marks nothing by itself (decided 2026-12-05), and the first answer after what the types saw was ever kept still marks a change while the app was closed.
 * With neither kept, it is the first answer ever, which marks only what already needs you (`firstRun`).
 */
export function prAnswerMarks(answer: PrAnswer): PrAnswerMarks {
  const { prSeen: before, read, view, at } = answer;
  if (read.problem !== null) return { resolved: {}, prSeen: null, matchSeen: null, marks: [], firstRun: [] };
  const now = seenNow(before, answer.prs, read);
  if (now === null) return { resolved: {}, prSeen: null, matchSeen: null, marks: [], firstRun: [] };
  const seen = before === null ? answer.matchSeen : markingOver(before, { view, seen: answer.matchSeen ?? {}, quiet: true, at }).seen;
  const done = markingOver(now, { view, seen, quiet: false, at });
  return { resolved: done.resolved, prSeen: JSON.stringify(now) === JSON.stringify(before) ? null : now, matchSeen: done.seen, marks: done.marks, firstRun: done.firstRun };
}
