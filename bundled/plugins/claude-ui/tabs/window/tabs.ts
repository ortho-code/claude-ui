import type { AppApi } from '@ortho-code/claude-ui-plugin-kit/app';
import { activateBar } from './bar';
import { onFoldChanged, onOrderChanged, placeFirst, placeTab, restoreFold, tabBarExpanded, tabsInOrder } from './order';

/**
 * The tabs, as they start: which sessions are open, in the bar's order, the tab each project returns to and the bar's fold, kept in their own data and put back, the open sessions held in the terminal area (`app.terminalArea.hold`), and the bar.
 * A session the terminal area takes up gets a tab, and one it lets go of, by an exit, a close, a finish or a delete, leaves the tabs: the tabs follow `app.terminalArea.runs()`, with no event of their own for either.
 */

/** What the tabs keep, in their own data. */
interface TabsKept {
  /** The open sessions' ids, in the bar's order. */
  open: string[];
  /** By project root, the id of the session last on show there, which a switch back to the project selects. */
  returnTo: Record<string, string>;
  /** Whether the bar shows every row of tabs. */
  expanded: boolean;
}

/** What the tabs kept, from their data as it is, each part at its default where it is missing or not of its shape. */
export function keptFrom(data: unknown): TabsKept {
  const kept = typeof data === 'object' && data !== null ? (data as Partial<Record<keyof TabsKept, unknown>>) : {};
  const open = Array.isArray(kept.open) ? kept.open.filter((id): id is string => typeof id === 'string') : [];
  const returnTo = typeof kept.returnTo === 'object' && kept.returnTo !== null ? Object.fromEntries(Object.entries(kept.returnTo).filter((entry): entry is [string, string] => typeof entry[1] === 'string')) : {};
  return { open, returnTo, expanded: typeof kept.expanded === 'boolean' ? kept.expanded : true };
}

/** Start the tabs with `app`: put back what they kept, hold the open sessions, and draw the bar. */
export function activateTabs(app: AppApi): void {
  const kept = keptFrom(app.data.get());
  let open = kept.open;
  const returnTo = kept.returnTo;
  restoreFold(kept.expanded);
  // Nothing is kept while the app quits: each claude it ends takes its session's run, which would close every running tab in what the next launch puts back.
  const keep = (): void => {
    if (!app.quitting()) void app.data.keep({ open, returnTo, expanded: tabBarExpanded() } satisfies TabsKept);
  };
  app.terminalArea.hold(open);
  /** The open sessions kept, in the bar's order, until they are held: the app may hold others first, those that were running, so the order is put back once every one it will hold is. */
  let toPlace: readonly string[] | null = open;
  app.terminalArea.returnTo((project) => returnTo[project] ?? null);

  /** The sessions held at the last look, in the bar's order, so one that has gone since is told from one not taken up yet, and its place is known. */
  let seen: readonly string[] = [];
  /** The same sessions in the order they are held, the order the app lets several go in one change. */
  let seenHeld: readonly string[] = [];
  /** Where each tab that went stood among the tabs as it went, counted among those left as each went before it, for an Undo that puts it back (`putBack`). */
  const stood = new Map<string, number>();
  /** The open sessions as the terminal area holds them now: those held, in the bar's order, then those not taken up yet that the listing still has unfinished. */
  const followRuns = (): void => {
    const runs = app.terminalArea.runs();
    const held = new Set(runs.map((run) => run.id));
    if (toPlace && runs.length > 0 && toPlace.every((id) => held.has(id) || app.sessions.byId(id)?.finished !== false)) {
      const kept = toPlace;
      toPlace = null;
      placeFirst(kept.flatMap((id) => runs.find((run) => run.id === id)?.run ?? []));
      return;
    }
    // Several gone in one change went in the order they were held, each from the tabs the ones before it left.
    const left = [...seen];
    for (const id of seenHeld.filter((each) => !held.has(each))) {
      stood.set(id, left.indexOf(id));
      left.splice(left.indexOf(id), 1);
    }
    const waiting = open.filter((id) => !held.has(id) && !seen.includes(id) && app.sessions.byId(id)?.finished === false);
    const shown = tabsInOrder(runs, (run) => run.run).map((run) => run.id);
    const next = [...shown, ...waiting];
    seen = shown;
    seenHeld = runs.map((run) => run.id);
    if (next.length === open.length && next.every((id, i) => id === open[i])) return;
    open = next;
    app.terminalArea.hold(open);
    keep();
    markOpen();
  };
  /** A part beside each open session, `{ open: true }`, which the field `open` reads, kept in step with the open list and taken off one that leaves it. */
  const markOpen = (): void => {
    if (app.quitting()) return;
    const marked = new Set([...app.sessionData.all()].flatMap(([id, part]) => ((part as { open?: unknown } | null)?.open === true ? [id] : [])));
    for (const id of open) if (!marked.has(id)) void app.sessionData.keep(id, { open: true });
    for (const id of marked) if (!open.includes(id)) void app.sessionData.keep(id, null);
  };
  /** The session on show is the one its project returns to. */
  const followShown = (): void => {
    const shown = app.sessions.shown();
    if (!shown || returnTo[shown.repoRoot] === shown.id) return;
    returnTo[shown.repoRoot] = shown.id;
    keep();
  };
  /** Each session an Undo put back, in the order it put them back, where its tab stood as it went, counted among the tabs there were then: those not placed yet are left out of the count. */
  const putBack = (ids: readonly string[]): void => {
    const waitingToPlace = new Set(ids);
    for (const id of ids) {
      waitingToPlace.delete(id);
      const runs = app.terminalArea.runs().filter((each) => !waitingToPlace.has(each.id));
      const run = runs.find((each) => each.id === id);
      const at = stood.get(id);
      stood.delete(id);
      if (run && at !== undefined) placeTab(run.run, at, runs.map((each) => each.run));
    }
  };
  app.terminalArea.watch(followRuns);
  app.terminalArea.onPutBack(putBack);
  registerCloseTab(app);
  // The row of a session with a tab carries a muted edge, which the accent of a session whose claude runs draws over.
  app.marks.register({ id: 'open', icon: 'tab', at: 'edge', of: (session) => (open.includes(session.id) ? { mark: { tooltip: 'Has a tab' } } : null) });
  markOpen();
  app.sessions.watch(['shown'], followShown);
  onOrderChanged(followRuns);
  onFoldChanged(keep);
  activateBar(app);
}

/**
 * Close tab in a session's menu, among its leave items: the app's `close` leave, by the rule the menu's own leave items follow, so what it says and does are theirs, the close's toast with its Undo and Finished the app's.
 * Unavailable for a session not held in the terminal area, which has no tab to close.
 */
function registerCloseTab(app: AppApi): void {
  app.actions.register({
    id: 'close',
    place: 'leave',
    // In a session's menu between Stop session and Finished, the app's.
    item: (session) => {
      const close = app.terminalArea.leaveItem(session.id, 'close');
      if (!close) return { label: 'Close tab', unavailable: 'Not open in a tab', before: ['finish'] };
      return close.unavailable === null ? { label: close.label, run: () => close.press(), before: ['finish'] } : { label: close.label, unavailable: close.unavailable, before: ['finish'] };
    },
    // On the bar of selecting several, the tabs of every ticked session at once, with one toast; a close's own toast offers none.
    several: (sessions, { surface }) => {
      if (surface !== 'bar') return null;
      const items = sessions.map((session) => ({ id: session.id, close: app.terminalArea.leaveItem(session.id, 'close') }));
      const closable = items.filter(({ close }) => close !== null && close.unavailable === null && !close.forces).map(({ id }) => id);
      if (closable.length > 0) return { label: 'Close tab', run: () => app.terminalArea.close(closable) };
      return { label: 'Close tab', unavailable: items.some(({ close }) => close !== null) ? 'None of the ticked sessions has a tab to close now' : 'None of the ticked sessions has a tab' };
    },
  });
}
