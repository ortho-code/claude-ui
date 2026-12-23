import { reorderWithinGroup } from '../../../../../../packages/plugin-kit/src/app/helpers/index';

/**
 * The tabs' own state: the bar's order over the sessions held in the terminal area, by each one's run, the tab each project returns to, and the bar's fold.
 * What a run is and how it lives are the app's; this keeps only what is said of tabs, and is told of no run's build or removal but the launch's holds and an Undo's put-back: a run not yet placed in the order draws after those of its cluster that are, and one gone drops out of the next draw.
 */

/** The runs' keys in the bar's order, as far as the tabs have placed them. */
let order: readonly string[] = [];
/** By repo root, the entity key of the tab last on show in that project, which a switch back to the project selects. */
let returnTo: Record<string, string> = {};
/** Whether the bar shows every row of tabs or only one, the row of the tab on show where there is one; the start-up read puts back what was kept before the bar first draws a tab. */
let expanded = true;

const orderListeners = new Set<() => void>();
const foldListeners = new Set<() => void>();

/** Call `listener` whenever the bar's order changes, by a drop or an Undo's put-back; answers the call that stops it. */
export function onOrderChanged(listener: () => void): () => void {
  orderListeners.add(listener);
  return () => orderListeners.delete(listener);
}

/** Call `listener` whenever the bar folds or unfolds; answers the call that stops it. */
export function onFoldChanged(listener: () => void): () => void {
  foldListeners.add(listener);
  return () => foldListeners.delete(listener);
}

function placed(next: readonly string[]): void {
  order = next;
  for (const listener of orderListeners) listener();
}

/** `items` in the bar's order, each by its run (`runOf`): those placed in it first, then any not yet placed in the order they come. */
export function tabsInOrder<T>(items: readonly T[], runOf: (item: T) => string): T[] {
  const at = new Map(order.map((run, i) => [run, i]));
  const placedItems = items.filter((item) => at.has(runOf(item))).sort((a, b) => at.get(runOf(a))! - at.get(runOf(b))!);
  return [...placedItems, ...items.filter((item) => !at.has(runOf(item)))];
}

/** Where run `run` stands among `runs`, the runs held, in the bar's order; -1 for none. */
export function tabIndex(run: string, runs: readonly string[]): number {
  return tabsInOrder(runs, (r) => r).indexOf(run);
}

/** Move run `run` to `index` among the tabs of `items`, the sessions held, that share its cluster (`clusterOf`), as a drop in the bar does. */
export function moveTab<T>(run: string, index: number, items: readonly T[], runOf: (item: T) => string, clusterOf: (item: T) => string): void {
  const inOrder = tabsInOrder(items, runOf);
  const moved = inOrder.find((item) => runOf(item) === run);
  if (moved === undefined) return;
  placed(reorderWithinGroup(inOrder, clusterOf, moved, index).map(runOf));
}

/** Put run `run` at `at` among `runs`, the runs held, as an Undo puts a tab back where it stood. */
export function placeTab(run: string, at: number, runs: readonly string[]): void {
  const others = tabsInOrder(runs, (r) => r).filter((r) => r !== run);
  others.splice(Math.min(Math.max(at, 0), others.length), 0, run);
  placed(others);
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
  for (const listener of foldListeners) listener();
}

/** Put back the bar's fold as it was kept, before the bar first draws, telling nobody. */
export function restoreFold(on: boolean): void {
  expanded = on;
}

/**
 * The launch's half of the tabs: each of `openKeys`, the open tabs kept, held through `hold`, which answers its run or null for one the app does not hold, in the order kept; and the tab each project returns to.
 * It tells nobody: it runs inside the launch's one change to the store, which draws the bar once.
 */
export function restoreTabs(openKeys: readonly string[], byProject: Readonly<Record<string, string>>, hold: (key: string) => string | null): void {
  returnTo = { ...byProject };
  order = openKeys.flatMap((key) => hold(key) ?? []);
}
