import type { MatchSeen } from '../../shared/query/match-changes';
import type { PrRef, PrSeen, PrStatusRead } from '../../shared/types';
import { queryTextOf } from '../status/needs-you-marking';
import { linksChangeMarks, prAnswerMarks, type LinksChangeMarks } from '../status/pr-marking';
import { store } from './app';
import { markNeedsYou, resolveNeedsYou } from './needs-you';

/**
 * Marking sessions as needing you by every kind's types, as one runner, since what the types last saw is one record for every kind (`needsYouSeen` in main): after each answer from GitHub (`settleGithubAnswer`), and after each change to the plugins' links or to what they know of them (`watchLinkMarking`).
 * What GitHub last said of the PRs (`prSeen`) and what the types last saw are main's, read once the first time anything needs them.
 */

/** What was last seen of the PRs, as main keeps it, once read (`readMarksSeen`); null for never, the first run. */
let seen: PrSeen | null = null;

/** What the needs-you types last saw of every kind's links, as main keeps it, once read; null for never. */
let matchSeen: MatchSeen | null = null;

/** Main's copies read once, the first time anything needs them, so a later write here is never overwritten by a read still on its way; a read that fails is tried again by the next. */
let seenRead: Promise<PrSeen | null> | undefined;

/** What was last seen of the PRs, once main's copies are read. */
export function readMarksSeen(): Promise<PrSeen | null> {
  seenRead ??= Promise.all([window.claudeUi.getPrSeen(), window.claudeUi.getNeedsYouSeen()]).then(
    ([stored, storedMatches]) => {
      seen = stored;
      matchSeen = storedMatches;
      return stored;
    },
    (error: unknown) => {
      seenRead = undefined;
      throw error;
    },
  );
  return seenRead;
}

/** Keep what the types see now, here and in main, where it changed. */
function keepMatchSeen(next: MatchSeen): void {
  if (JSON.stringify(next) === JSON.stringify(matchSeen)) return;
  matchSeen = next;
  window.claudeUi.setNeedsYouSeen(next);
}

/**
 * Carry out what a look does to the marks: settle what stopped matching, keep what is seen now, and mark what started.
 * A first look narrows its marks to the sessions with a tab or a set-aside mark; the open tabs are main's, since a first look can come before the tabs are restored.
 */
function carryOut(done: LinksChangeMarks): void {
  resolveNeedsYou(done.resolved);
  if (done.matchSeen !== null) keepMatchSeen(done.matchSeen);
  for (const { ids, reasons } of done.marks) markNeedsYou(ids, reasons);
  if (done.firstRun.length === 0) return;
  void window.claudeUi.getOpenSessions().then((open) => {
    const setAside = new Set([...open, ...store.get().setAside.keys()]);
    for (const { ids, reasons } of done.firstRun) markNeedsYou(ids.filter((key) => setAside.has(key)), reasons);
  });
}

/** Carry out what an answer from GitHub does to the marks (`prAnswerMarks`), once what was seen is read; one that changed nothing GitHub said leaves the PRs' record as it was. */
export function settleGithubAnswer(prs: readonly PrRef[], read: PrStatusRead): void {
  const done = prAnswerMarks({ prSeen: seen, matchSeen, prs, read, view: store.get(), at: Date.now() });
  if (done.prSeen === null) {
    resolveNeedsYou(done.resolved);
    if (done.matchSeen !== null) keepMatchSeen(done.matchSeen);
    return;
  }
  seen = done.prSeen;
  window.claudeUi.setPrSeen(done.prSeen);
  carryOut(done);
}

/** Carry out what the plugins' links as they now are do to the marks (`linksChangeMarks`), once what was seen is read; a read that fails marks nothing this time. */
async function settleLinksChange(): Promise<void> {
  const known = await readMarksSeen().then(
    () => true,
    () => false,
  );
  if (known) carryOut(linksChangeMarks({ prSeen: seen, matchSeen, view: store.get(), at: Date.now() }));
}

/**
 * Forget what was seen of the PRs, here and in main, as PR status switched off asks, and what the types of GitHub's kind (`of`) saw of its links, each type kept as looked at with nothing seen, so switching it on again marks only what changes after (decided 2026-10-29) rather than looking for the first time; the plugins' kinds' kept as they are.
 * The read only spares a write when nothing is left to forget.
 */
export async function forgetGithubSeen(kind: string): Promise<void> {
  const known = await readMarksSeen().then(
    () => true,
    () => false,
  );
  const emptied: MatchSeen = Object.fromEntries(store.get().needsYouTypes.types.filter((type) => type.of === kind).map((type) => [type.id, { query: queryTextOf(type), pairs: {} }]));
  const next: MatchSeen = { ...matchSeen, ...emptied };
  if (known && seen !== null && Object.keys(seen).length === 0 && JSON.stringify(next) === JSON.stringify(matchSeen)) return;
  seen = {};
  matchSeen = next;
  seenRead = Promise.resolve(seen);
  window.claudeUi.setPrSeen({});
  window.claudeUi.setNeedsYouSeen(next);
}

/** Whether a plugin's kind has a type no look has recorded yet, whose first look a listing may bring, as when the plugins' links came before the sessions did. */
function firstLookPending(): boolean {
  const { pluginKinds, needsYouTypes } = store.get();
  const kinds = new Set(pluginKinds.map((kind) => kind.id));
  return needsYouTypes.types.some((type) => type.of !== null && kinds.has(type.of) && matchSeen?.[type.id] === undefined);
}

/** Mark by the plugins' kinds whenever their links, or what is known of them, change; and on a listing while a kind's first look is still to come. */
export function watchLinkMarking(): void {
  store.watch(['pluginLinks'], () => void settleLinksChange());
  store.watch(['sessions'], () => {
    if (firstLookPending()) void settleLinksChange();
  });
}
