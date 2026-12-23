import { defaultUi } from '../../../../shared/config/defaults';
import type { UiState } from '../../../../shared/types';
import { reorderWithinGroup } from '../../../rules/tab-order';
import { store, type SessionRun } from '../../../state/app';

/**
 * The tabs' own state: the bar's order over the sessions held in the terminal area, the tab each project returns to, and the bar's fold.
 * What a run is and how it lives are the app's (session-runs.ts, terminals.ts); this keeps only what is said of tabs, and is told of no run's build or removal: a run not yet placed in the order draws after those of its cluster that are, and one gone drops out of the next draw.
 */

/** The runs' tokens in the bar's order, as far as the tabs have placed them. */
let order: readonly string[] = [];
/** By repo root, the entity key of the tab last on show in that project, which a switch back to the project selects. */
let returnTo: Record<string, string> = {};
/** Whether the bar shows every row of tabs or only one, the row of the tab on show where there is one. */
let expanded = defaultUi().tabBarExpanded;

const listeners = new Set<() => void>();

/** Call `listener` whenever the bar's order or its fold changes; answers the call that stops it. */
export function onTabsChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function changed(): void {
  for (const listener of listeners) listener();
}

/** `runs` in the bar's order: those placed in it first, then any not yet placed in the order they are held. */
export function tabsInOrder<T extends { token: string }>(runs: readonly T[]): T[] {
  const at = new Map(order.map((token, i) => [token, i]));
  const placed = runs.filter((run) => at.has(run.token)).sort((a, b) => at.get(a.token)! - at.get(b.token)!);
  return [...placed, ...runs.filter((run) => !at.has(run.token))];
}

/** Where run `token` stands among the tabs in the bar's order; -1 for none. */
export function tabIndex(token: string): number {
  return tabsInOrder(store.get().sessionRuns).findIndex((run) => run.token === token);
}

/** Move run `token` to `index` among the tabs that share its cluster (`clusterOf`), as a drop in the bar does. */
export function moveTab(token: string, index: number, clusterOf: (run: SessionRun) => string): void {
  const runs = tabsInOrder(store.get().sessionRuns);
  const moved = runs.find((run) => run.token === token);
  if (!moved) return;
  order = reorderWithinGroup(runs, clusterOf, moved, index).map((run) => run.token);
  changed();
}

/** Put run `token` at `at` among the tabs, as an Undo puts a tab back where it stood. */
export function placeTab(token: string, at: number): void {
  const tokens = tabsInOrder(store.get().sessionRuns)
    .map((run) => run.token)
    .filter((t) => t !== token);
  tokens.splice(Math.min(Math.max(at, 0), tokens.length), 0, token);
  order = tokens;
  changed();
}

/** The entity key of the tab project `root` returns to, if any. */
export function returnToOf(root: string): string | null {
  return returnTo[root] ?? null;
}

/** Remember the tab of session `key` as the one project `root` returns to. */
export function rememberReturn(root: string, key: string): void {
  returnTo[root] = key;
}

export function tabBarExpanded(): boolean {
  return expanded;
}

export function setTabBarExpanded(on: boolean): void {
  if (on === expanded) return;
  expanded = on;
  changed();
}

/**
 * The launch's half of the tabs: each of `openKeys`, the open tabs kept, held through `hold`, which answers its run's token or null for one the app does not hold, in the order kept; and the tab each project returns to.
 * It tells nobody: it runs inside the launch's one change to the store, which draws the bar once.
 */
export function restoreTabs(openKeys: readonly string[], byProject: Readonly<Record<string, string>>, hold: (key: string) => string | null): void {
  returnTo = { ...byProject };
  order = openKeys.flatMap((key) => hold(key) ?? []);
}

/** The bar's fold in the shape `UiState` stores it, for the window's saving (view-saving.ts). */
export function foldSnapshot(): Pick<UiState, 'tabBarExpanded'> {
  return { tabBarExpanded: expanded };
}

/** Put back the bar's fold as it was stored, before the bar first draws. */
export function restoreFold(state: UiState): void {
  expanded = state.tabBarExpanded;
}
