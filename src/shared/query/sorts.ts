import type { SessionSummary } from '../types';
import { atPointer, isThere, momentAt } from '../plugins/session-fields';
import { sessionSorts, type SessionSort } from '../plugins/session-sorts';
import { notInForceWords, outOfForce, type PluginLeftOut } from '../plugins/settings';
import type { QueryFacts } from './facts';

/** An order of sessions: negative when `a` goes before `b`. */
type Sort = (a: SessionSummary, b: SessionSummary, facts: QueryFacts) => number;

/** When a session was last active, read as a time rather than compared as text, since the ISO form is how Claude Code writes it today rather than a contract; one that cannot be read counts as the oldest. */
const activeAt = (session: SessionSummary): number => Date.parse(session.lastActivity) || 0;

/** Text in code-unit order, so the order holds from one run to the next whatever the language. */
const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** When its newest and its oldest reason came, null without a reason. */
function reasonsAt(session: SessionSummary, facts: QueryFacts): { newest: number | null; oldest: number | null } {
  const at = facts.reasons(session).map((reason) => reason.at);
  return at.length === 0 ? { newest: null, oldest: null } : { newest: Math.max(...at), oldest: Math.min(...at) };
}

const newestReasonFirst = (a: SessionSummary, b: SessionSummary, facts: QueryFacts): number => (reasonsAt(b, facts).newest ?? -Infinity) - (reasonsAt(a, facts).newest ?? -Infinity);
const oldestReasonFirst = (a: SessionSummary, b: SessionSummary, facts: QueryFacts): number => (reasonsAt(a, facts).oldest ?? Infinity) - (reasonsAt(b, facts).oldest ?? Infinity);
const heldLast = (a: SessionSummary, b: SessionSummary, facts: QueryFacts): number => Number(facts.held(a)) - Number(facts.held(b));
const claudeAsksFirst = (a: SessionSummary, b: SessionSummary, facts: QueryFacts): number => Number(facts.claudeAsks(b) !== null) - Number(facts.claudeAsks(a) !== null);

/**
 * What asks for you, in the order it does: what no hold is on first, a set-aside mark's or a plugin's, then by where its dot stands in the strength order, so the list and the dots follow one order; within that, those claude asks of first, each by its newest reason, then those of reasons only, the one that has waited longest first; the id last, so the order holds.
 */
const strength: Sort = (a, b, facts) =>
  heldLast(a, b, facts) ||
  (facts.rank(a) ?? Infinity) - (facts.rank(b) ?? Infinity) ||
  claudeAsksFirst(a, b, facts) ||
  (facts.claudeAsks(a) !== null ? newestReasonFirst(a, b, facts) : oldestReasonFirst(a, b, facts)) ||
  byText(a.id, b.id);

/** By project folder, then what its row is called, then the id. */
const project: Sort = (a, b, facts) => byText(a.repoRoot, b.repoRoot) || byText(facts.label(a), facts.label(b)) || byText(a.id, b.id);

/** The sessions `within` holds of first, then the rest, within each by `at`, the soonest first and those without a moment after; then the newest reason first; the id last: `due`, and a plugin's sort (decision 0392). */
function momentSort(within: (session: SessionSummary, facts: QueryFacts) => boolean, at: (session: SessionSummary, facts: QueryFacts) => number | null | undefined): Sort {
  return (a, b, facts) => Number(within(b, facts)) - Number(within(a, facts)) || (at(a, facts) ?? Infinity) - (at(b, facts) ?? Infinity) || newestReasonFirst(a, b, facts) || byText(a.id, b.id);
}

/** When it comes back: the set-aside ones first, the soonest first and the undated last; then the newest reason first; the id last. */
const due = momentSort(
  (s, facts) => facts.setAside(s) !== undefined,
  (s, facts) => facts.setAside(s)?.due,
);

/**
 * The orders a view's section can be sorted in, by name.
 * `activity-oldest` compares times that cannot be read as NaN, which leaves such a session wherever the sort happens to put it, where `activity` puts it last.
 */
export const SORTS = {
  activity: (a, b) => activeAt(b) - activeAt(a),
  'activity-oldest': (a, b) => Date.parse(a.lastActivity) - Date.parse(b.lastActivity),
  strength,
  project,
  due,
  /** What asks for you, by `strength`, then the rest by `project`. */
  'asking-then-project': (a, b, facts) => Number(facts.asking(b)) - Number(facts.asking(a)) || (facts.asking(a) ? strength(a, b, facts) : project(a, b, facts)),
} satisfies Record<string, Sort>;

export type SortName = keyof typeof SORTS;

/** Whether `name` is one of the app's own sorts. */
const isAppSort = (name: string): name is SortName => Object.hasOwn(SORTS, name);

/** Plugin sort `sort` as an order: what its `within` field holds of first, by its `by` moment, both read from the plugin's part. */
const pluginSort = (sort: SessionSort): Sort =>
  momentSort(
    (s, facts) => sort.within === null || isThere(atPointer(facts.sessionData(sort.plugin, s), sort.within)),
    (s, facts) => momentAt(atPointer(facts.sessionData(sort.plugin, s), sort.by)),
  );

/** The order a section's `sort` names: the app's own, a plugin's in force by its full name, or, for one of a plugin not in force, `activity`, which the section says. */
export function sortNamed(name: string): Sort {
  if (isAppSort(name)) return SORTS[name];
  const sort = sessionSorts().find((one) => one.name === name);
  return sort === undefined ? SORTS.activity : pluginSort(sort);
}

/** What a section, or a view without sections, says where its `sort` is a plugin's not in force, which then sorts by activity; null otherwise. */
export function idleSortLine(name: string, out: readonly PluginLeftOut[]): string | null {
  if (knownSort(name)) return null;
  const plugin = outOfForce(name, out);
  return plugin === null ? null : `sorted by when each was last worked on: the sort ${name} is ${notInForceWords(plugin)}.`;
}

/** Whether a section may name `name` as its sort: the app's own, or a plugin's in force. */
export const knownSort = (name: string): boolean => isAppSort(name) || sessionSorts().some((sort) => sort.name === name);

/** What a sort reads as in a view's card: the app's own by `words`, a plugin's by what it declares; undefined for one of a plugin not in force. */
export const sortWords = (name: string, words: Readonly<Record<SortName, string>>): string | undefined => (isAppSort(name) ? words[name] : sessionSorts().find((sort) => sort.name === name)?.words);
