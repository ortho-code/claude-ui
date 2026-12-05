import { approvalsRequired, prKey, prReference, referenceKey, type Approvals } from '../../shared/sessions/prs';
import { typeMarksFor, type NeedsYouRegistry } from '../../shared/status/needs-you';
import type { NeedsYou, PrRef, PrSeen, PrStatusRead, SessionSummary } from '../../shared/types';
import { entityKey } from '../rules/sessions';
import { needsYouNow, prChanges, takenBack } from './pr-status';

/** What one answer from GitHub is weighed against: what was last seen of the PRs, which PRs were asked about, the answer, the rules, and the sessions with their standing reasons. */
export interface PrAnswer {
  /** What was last seen of the PRs; null for never, the first answer ever. */
  seen: PrSeen | null;
  prs: readonly PrRef[];
  read: PrStatusRead;
  approvals: Approvals;
  registry: NeedsYouRegistry;
  /** Every session listed, finished ones included. */
  sessions: readonly SessionSummary[];
  /** The sessions marked finished, by key. */
  finished: { has(key: string): boolean };
  needsYou: ReadonlyMap<string, readonly NeedsYou[]>;
  /** The moment each reason it marks is marked at. */
  at: number;
}

/** One write of reasons: the same reasons for each of the sessions. */
export interface PrMark {
  ids: string[];
  reasons: NeedsYou[];
}

/** What one answer does to the marks, in the order it is carried out: settle what GitHub took back, keep what is seen now, mark what changed, and on the first answer ever, mark what already needs you. */
export interface PrAnswerMarks {
  /** Each session's reasons GitHub took back. */
  resolved: Record<string, NeedsYou[]>;
  /** What to keep as seen now; null where it stays as it was. */
  seen: PrSeen | null;
  marks: PrMark[];
  /** The first answer ever: what each PR already needs you for, with every session linking it, for the caller to narrow to those with a tab or set aside once the open tabs are known. */
  firstRun: PrMark[];
}

/** The sessions not finished that link the PR whose reference is `pr`, however each spells it (`referenceKey`): whom its change marks, running or not (decided 2026-10-29). */
function linking(answer: PrAnswer, pr: string): string[] {
  const key = referenceKey(pr);
  return answer.sessions.filter((s) => !answer.finished.has(entityKey(s)) && s.prs.some((linked) => prKey(linked) === key)).map(entityKey);
}

/**
 * What one answer about `prs` does to the needs-you marks: first the reasons GitHub took back (`takenBack`), then each PR's change against what was seen (`prChanges`), marking every session that links it where the change's type is on and fires for your role on the PR (`typeMarksFor`).
 * The first answer ever, with nothing seen before, marks only what already needs you (`needsYouNow`), on sessions the caller narrows to those with a tab or set aside, the ones set aside to wait, rather than every ended session never marked finished (decided 2026-10-29).
 * An answer that changes nothing seen marks nothing; what GitHub took back is settled all the same.
 */
export function prAnswerMarks(answer: PrAnswer): PrAnswerMarks {
  const { seen: before, prs, read, approvals, registry, at } = answer;
  const resolved = takenBack(answer.needsYou, read);
  const { seen: next, changes } = prChanges(before, prs, read, approvals);
  if (next === null || JSON.stringify(next) === JSON.stringify(before)) return { resolved, seen: null, marks: [], firstRun: [] };
  const marks = changes.map(({ pr, types }): PrMark => {
    const role = read.statuses[referenceKey(pr)]?.role ?? null;
    return { ids: linking(answer, pr), reasons: types.filter((type) => typeMarksFor(registry, type, role)).map((type) => ({ type, at, pr })) };
  });
  const firstRun =
    before !== null
      ? []
      : prs.flatMap((pr): PrMark[] => {
          const status = read.statuses[prKey(pr)];
          const found = status === undefined ? [] : needsYouNow(status, approvalsRequired(approvals, pr.repository)).filter((type) => typeMarksFor(registry, type, status.role));
          return found.length === 0 ? [] : [{ ids: linking(answer, prReference(pr)), reasons: found.map((type) => ({ type, at, pr: prReference(pr) })) }];
        });
  return { resolved, seen: next, marks, firstRun };
}
