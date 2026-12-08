import type { ClosedHow, NeedsYou, ReasonLink, ScheduledTask, SetAside, SettledBy, SettledNeedsYou } from '../../shared/types';
import { scheduledTasksOf } from '../../shared/status/scheduled';
import { HISTORY_KEPT } from '../../shared/status/session-marks';
import { isLinkReason } from '../../shared/status/needs-you';

const CLOSED_HOWS: readonly ClosedHow[] = ['quit', 'ended', 'unknown'];

/** The PR types, each with the words an older build kept its change in before reasons had types, and still writes beside a reason for a build before reasons named a link. */
const OLDER_PR_WORDS: Readonly<Record<string, string>> = {
  'pr.checks-failed': 'checks failed',
  'pr.conflict': 'merge conflict',
  'pr.changes-requested': 'changes requested',
  'pr.merged': 'merged',
  'pr.closed': 'closed',
  'pr.reopened': 'reopened',
  'pr.new-commits': 'new commits since your review',
  'pr.review-requested': 'your review asked again',
  'pr.approved': 'approved',
};

/** A PR's change in its older words, as its type. */
const PR_TYPE_OF = new Map(Object.entries(OLDER_PR_WORDS).map(([type, words]) => [words, type]));

const isPrType = (type: string): boolean => Object.hasOwn(OLDER_PR_WORDS, type);

/** The kind of link a PR's reason names, in the form stored before reasons named any kind's link. */
const PR_KIND = 'pr';

/** Where a PR's key says its forge, as the github plugin keys a PR; an older build kept `owner/name#n` alone, spelt as the session spelt it. */
const GITHUB_HOST = 'github.com/';

/** A PR's key as the github plugin keys it: an older build's `owner/name#n` with its forge before it, in lower case; any other key as it is. */
const prKeyNow = (key: string): string => (key.includes('/') && !key.toLowerCase().startsWith(GITHUB_HOST) && key.split('/').length === 2 ? `${GITHUB_HOST}${key}`.toLowerCase() : key);

/** A stored reason's link: as `link` names it, or a PR as the form before it, `pr`, does; null for neither; a PR's key as the github plugin keys it (`prKeyNow`). */
function linkOf(link: unknown, pr: unknown): ReasonLink | null {
  if (typeof link === 'object' && link !== null) {
    const { kind, key } = link as Record<string, unknown>;
    if (typeof kind !== 'string' || typeof key !== 'string') return null;
    return { kind, key: kind === PR_KIND ? prKeyNow(key) : key };
  }
  return typeof pr === 'string' ? { kind: PR_KIND, key: prKeyNow(pr) } : null;
}

/** A PR's key as an older build kept it, `owner/name#n`, which it reads a reason's PR by. */
const olderPrKey = (key: string): string => (key.startsWith(GITHUB_HOST) ? key.slice(GITHUB_HOST.length) : key);

/**
 * One stored reason as the reasons it reads as, none for one this build cannot read: by its type, or in the older form from before reasons had types, where how the app closed was the reason itself and a PR's changes were one reason holding them all, one reason per change now (decided 2026-11-06).
 * A link's reason names its link, or for a PR, as stored before, its PR (`linkOf`).
 * An event's type this build does not fire, a reason without a time, a link's without the link, and an older PR reason with a change this build does not know are left out.
 */
function reasonsOf(item: unknown): NeedsYou[] {
  if (typeof item !== 'object' || item === null) return [];
  const { type, reason, at, pr, link: named, how, changes } = item as Record<string, unknown>;
  if (typeof at !== 'number') return [];
  const link = linkOf(named, pr);
  if (type !== undefined) {
    if (type === 'app.reminder') return [{ type, at }];
    if (type === 'app.was-running') return CLOSED_HOWS.includes(how as ClosedHow) ? [{ type, at, how: how as ClosedHow }] : [];
    // A link's reason is kept whatever its type, since a plugin's types come and go with it; the form before reasons named a link was a PR's alone.
    return typeof type === 'string' && link !== null && (named !== undefined || isPrType(type)) ? [{ type, at, link }] : [];
  }
  if (CLOSED_HOWS.includes(reason as ClosedHow)) return [{ type: 'app.was-running', at, how: reason as ClosedHow }];
  if (reason === 'reminder') return [{ type: 'app.reminder', at }];
  if (reason !== 'pr' || link === null || !Array.isArray(changes) || changes.length === 0) return [];
  const types = changes.map((change) => (typeof change === 'string' ? PR_TYPE_OF.get(change) : undefined));
  return types.every((t) => t !== undefined) ? types.map((t) => ({ type: t, at, link })) : [];
}

/**
 * Session -> every reason it needs you for, from whatever was stored (`reasonsOf`), a session left with none dropped.
 * A single reason, as a file from before a session kept every reason holds it, is read as a list of one.
 */
export function needsYouOf(raw: unknown): Record<string, NeedsYou[]> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).flatMap(([id, entry]) => {
      const reasons = (Array.isArray(entry) ? entry : [entry]).flatMap(reasonsOf);
      return reasons.length > 0 ? [[id, reasons]] : [];
    }),
  );
}

const SETTLED_BY: readonly SettledBy[] = ['prompt', 'cleared', 'closed', 'moved', 'finished', 'replaced', 'off', 'resolved', 'set-aside'];

/** Session -> its settled reasons, from whatever was stored: an entry whose reason does not read (`reasonsOf`), or without a moment it was settled or what settled it, left out, the newest `HISTORY_KEPT` kept, and a session left with none dropped. */
export function needsYouHistoryOf(raw: unknown): Record<string, SettledNeedsYou[]> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).flatMap(([id, entry]) => {
      const settled = (Array.isArray(entry) ? entry : []).flatMap((item: unknown): SettledNeedsYou[] => {
        const reasons = reasonsOf(item);
        if (reasons.length !== 1) return [];
        const { settled: at, by } = item as Record<string, unknown>;
        return typeof at === 'number' && SETTLED_BY.includes(by as SettledBy) ? [{ ...reasons[0]!, settled: at, by: by as SettledBy }] : [];
      });
      return settled.length > 0 ? [[id, settled.slice(0, HISTORY_KEPT)]] : [];
    }),
  );
}

/**
 * The reasons as they are written: each with its older form beside its type, `reason` and for a PR's change `changes` holding its one change and `pr` the PR, which a build from before reasons had types, or named a link, reads as it always did, so going back a build loses no mark (decided 2026-11-06).
 * Never read while the type is there; nothing released knows `needsYou`, so the next release drops it.
 */
export function storedNeedsYou(needsYou: Record<string, NeedsYou[]>): Record<string, object[]> {
  const older = (reason: NeedsYou): object => {
    if (isLinkReason(reason)) return reason.link.kind === PR_KIND && isPrType(reason.type) ? { reason: 'pr', changes: [OLDER_PR_WORDS[reason.type]], pr: olderPrKey(reason.link.key) } : {};
    return 'how' in reason ? { reason: reason.how } : { reason: 'reminder' };
  };
  return Object.fromEntries(Object.entries(needsYou).map(([id, reasons]) => [id, reasons.map((reason) => ({ ...reason, ...older(reason) }))]));
}

/** The settled reasons as they are written: a PR's with `pr` beside its link, which a build from before reasons named a link reads its history by. */
export function storedNeedsYouHistory(history: Record<string, SettledNeedsYou[]>): Record<string, object[]> {
  return Object.fromEntries(Object.entries(history).map(([id, settled]) => [id, settled.map((reason) => (isLinkReason(reason) && reason.link.kind === PR_KIND ? { ...reason, pr: olderPrKey(reason.link.key) } : reason))]));
}

/** Session -> its set-aside mark, from whatever was stored, an entry with a time left out or a day that is not a number dropped. */
export function setAsideOf(raw: unknown): Record<string, SetAside> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).flatMap(([id, entry]) => {
      if (typeof entry !== 'object' || entry === null) return [];
      const { due, at } = entry as Record<string, unknown>;
      return (due === null || typeof due === 'number') && typeof at === 'number' ? [[id, { due, at }]] : [];
    }),
  );
}

/**
 * The set-aside marks with each session an older file lists as paused (`pausedSessions`) added, whenever, from `at`; one marked already keeps its mark.
 * Read on every read until the next write drops the list, so `at` is that read's until a write keeps one.
 */
export function setAsideWithPaused(setAside: Record<string, SetAside>, paused: unknown, at: number): Record<string, SetAside> {
  if (!Array.isArray(paused)) return setAside;
  const added = (paused as unknown[]).filter((id): id is string => typeof id === 'string' && !(id in setAside));
  return { ...setAside, ...Object.fromEntries(added.map((id) => [id, { due: null, at }])) };
}

/** Session -> its tasks, from whatever was stored, a session with none left out. */
export function scheduledBySession(raw: unknown): Record<string, ScheduledTask[]> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>)
      .map(([id, list]) => [id, scheduledTasksOf(list)] as const)
      .filter(([, tasks]) => tasks.length > 0),
  );
}
