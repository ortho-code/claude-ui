import type { ClosedHow, ReasonLink } from '@ortho-code/claude-ui-plugin-kit';
import { SET_ASIDE_REMINDER } from '../../shared/plugins/set-aside';
import type { NeedsYou, PluginName, ScheduledTask, SetAside, SettledBy, SettledNeedsYou } from '../../shared/types';
import { scheduledTasksOf } from '../../shared/status/scheduled';
import { HISTORY_KEPT } from '../../shared/status/session-marks';

const CLOSED_HOWS: readonly ClosedHow[] = ['quit', 'ended', 'unknown'];

/** The PR types, each with the words an older build kept its change in before reasons had types. */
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
    // The reminder of set aside, the app's own type before set aside was a plugin, read as the plugin's (decision 0394).
    if (type === 'app.reminder') return [{ type: SET_ASIDE_REMINDER, at }];
    if (type === 'app.was-running') return CLOSED_HOWS.includes(how as ClosedHow) ? [{ type, at, how: how as ClosedHow }] : [];
    // A link's reason is kept whatever its type, since a plugin's types come and go with it; the form before reasons named a link was a PR's alone.
    if (typeof type === 'string' && link !== null && (named !== undefined || isPrType(type))) return [{ type, at, link }];
    // A plugin's own reason, which its code marks, has no link; kept by its type's full name as a link's is.
    return isPluginName(type) && named === undefined && pr === undefined ? [{ type, at }] : [];
  }
  if (CLOSED_HOWS.includes(reason as ClosedHow)) return [{ type: 'app.was-running', at, how: reason as ClosedHow }];
  if (reason === 'reminder') return [{ type: SET_ASIDE_REMINDER, at }];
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

/** Whether `value` names a plugin or a thing of one, `<vendor>/<name>` or more, as a plugin's own type does and a plugin settling its reasons does. */
const isPluginName = (value: unknown): value is PluginName => typeof value === 'string' && /^[^/\s]+\/[^/\s]+(\/[^\s]+)?$/.test(value);

/** Whether `by` says what settled a reason: one of the app's, or a plugin by its full name. */
const isSettledBy = (by: unknown): by is SettledBy => SETTLED_BY.includes(by as SettledBy) || isPluginName(by);

/** Session -> its settled reasons, from whatever was stored: an entry whose reason does not read (`reasonsOf`), or without a moment it was settled or what settled it, left out, the newest `HISTORY_KEPT` kept, and a session left with none dropped. */
export function needsYouHistoryOf(raw: unknown): Record<string, SettledNeedsYou[]> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).flatMap(([id, entry]) => {
      const settled = (Array.isArray(entry) ? entry : []).flatMap((item: unknown): SettledNeedsYou[] => {
        const reasons = reasonsOf(item);
        if (reasons.length !== 1) return [];
        const { settled: at, by } = item as Record<string, unknown>;
        return typeof at === 'number' && isSettledBy(by) ? [{ ...reasons[0]!, settled: at, by }] : [];
      });
      return settled.length > 0 ? [[id, settled.slice(0, HISTORY_KEPT)]] : [];
    }),
  );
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
