import type { MatchSeen } from '../../shared/query/match-changes';
import { linksChangeMarks, type LinksChangeMarks } from '../status/links-marking';
import { store } from './app';
import { markNeedsYou, resolveNeedsYou } from './needs-you';
import { heldSessions } from './views';

/**
 * Marking sessions as needing you by every kind's types, as one runner, since what the types last saw is one record for every kind (`needsYouSeen` in main): after each change to the plugins' links or to what they know of them (`watchLinkMarking`).
 * What the types last saw is main's, read once the first time anything needs it.
 */

/** What the needs-you types last saw of every kind's links, as main keeps it, once read; null for never. */
let matchSeen: MatchSeen | null = null;

/** Main's copy read once, the first time anything needs it, so a later write here is never overwritten by a read still on its way; a read that fails is tried again by the next. */
let seenRead: Promise<MatchSeen | null> | undefined;

/** What the types last saw, once main's copy is read. */
function readMarksSeen(): Promise<MatchSeen | null> {
  seenRead ??= window.claudeUi.getNeedsYouSeen().then(
    (stored) => {
      matchSeen = stored;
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
 * A first look narrows its marks to the sessions with a tab or a plugin's hold on their reasons, such as a set-aside mark's, as sessions waiting for news; the sessions held are main's, since a first look can come before the window holds them again.
 */
function carryOut(done: LinksChangeMarks): void {
  resolveNeedsYou(done.resolved);
  if (done.matchSeen !== null) keepMatchSeen(done.matchSeen);
  for (const { ids, reasons } of done.marks) markNeedsYou(ids, reasons);
  if (done.firstRun.length === 0) return;
  void window.claudeUi.getHeldSessions().then((open) => {
    const waiting = new Set([...open, ...heldSessions(store.get()).keys()]);
    for (const { ids, reasons } of done.firstRun) markNeedsYou(ids.filter((key) => waiting.has(key)), reasons);
  });
}

/** Carry out what the plugins' links as they now are do to the marks (`linksChangeMarks`), once what was seen is read; a read that fails marks nothing this time. */
async function settleLinksChange(): Promise<void> {
  const known = await readMarksSeen().then(
    () => true,
    () => false,
  );
  if (known) carryOut(linksChangeMarks({ matchSeen, view: store.get(), at: Date.now() }));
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
