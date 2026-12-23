import type { AppApi } from '../../../../../../packages/plugin-kit/src/app/index';
import { activateBar } from './bar';
import { onFoldChanged, onOrderChanged, restoreFold, tabBarExpanded, tabsInOrder } from './order';

/**
 * The tabs, as they start: which sessions are open, in the bar's order, the tab each project returns to and the bar's fold, kept in their own data and put back, the open sessions held in the terminal area (`holdRuns`), and the bar.
 * A session the terminal area takes up gets a tab, and one it lets go of, by an exit, a close, a finish or a delete, leaves the tabs: the tabs follow `app.sessions.runs()`, with no event of their own for either.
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
  app.sessions.holdRuns(open);
  app.terminalArea.returnTo((project) => returnTo[project] ?? null);

  /** The sessions held at the last look, so one that has gone since is told from one not taken up yet. */
  let seen = new Set<string>();
  /** The open sessions as the terminal area holds them now: those held, in the bar's order, then those not taken up yet that the listing still has unfinished. */
  const followRuns = (): void => {
    const runs = app.sessions.runs();
    const held = new Set(runs.map((run) => run.id));
    const waiting = open.filter((id) => !held.has(id) && !seen.has(id) && app.sessions.byId(id)?.finished === false);
    const next = [...tabsInOrder(runs, (run) => run.run).map((run) => run.id), ...waiting];
    seen = held;
    if (next.length === open.length && next.every((id, i) => id === open[i])) return;
    open = next;
    app.sessions.holdRuns(open);
    keep();
  };
  /** The session on show is the one its project returns to. */
  const followShown = (): void => {
    const shown = app.sessions.onShow();
    if (!shown || returnTo[shown.repoRoot] === shown.id) return;
    returnTo[shown.repoRoot] = shown.id;
    keep();
  };
  app.sessions.watch(['runs'], followRuns);
  app.sessions.watch(['onShow'], followShown);
  onOrderChanged(followRuns);
  onFoldChanged(keep);
  activateBar(app);
}
