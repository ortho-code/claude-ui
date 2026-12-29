import type { OrderMove } from '@claude-ui/plugin-kit';

/**
 * Main's rules for where projects sit, in the order you set, pure, so that the window's checks answer them the way main does, and the step of any ordering move.
 * Main (src/main/sessions/groups.ts) applies them inside its serialised writes of `meta.json`; a project's name is written with `withText` (src/shared/helpers/text.ts).
 */

/**
 * Where an ordering move lands, given the current index and the last one.
 * Null when the move would fall off an end or change nothing, so a caller can skip the write entirely rather than silently clamping onto a no-op.
 * Shared by every ordering move, so all obey identical rules.
 */
export function moveTarget(from: number, last: number, move: OrderMove): number | null {
  const to = move === 'top' ? 0 : move === 'bottom' ? last : move === 'up' ? from - 1 : from + 1;
  if (to < 0 || to > last || to === from) return null;
  return to;
}

/**
 * The project order with every root it has not seen yet put in front, in the order given, or null when every root already has a slot, so nothing is written.
 * The very first order is the roots as given, the listing's recency order, which is the same rule with nothing seen before.
 */
export function seededOrder(order: readonly string[], roots: readonly string[]): string[] | null {
  const known = new Set(order);
  const fresh = roots.filter((root) => !known.has(root));
  return fresh.length === 0 ? null : [...fresh, ...order];
}

/**
 * The project order with one project moved among the `shown` ones, the projects on screen, or null when it does not move: a root nobody has seen has no slot, since the order is seeded from what is on disk.
 * The order holds roots the list does not show, such as one whose sessions are all deleted, and a move steps over those, leaving them in their slots: a step always passes one project you can see, where moving a slot at a time swapped with one you could not and looked like nothing happened.
 */
export function movedProject(order: readonly string[], repoRoot: string, move: OrderMove, shown: readonly string[]): string[] | null {
  if (!order.includes(repoRoot)) return null;
  const onScreen = new Set(shown);
  const visible = order.filter((root) => root === repoRoot || onScreen.has(root));
  const from = visible.indexOf(repoRoot);
  const to = moveTarget(from, visible.length - 1, move);
  const passed = to === null ? undefined : visible[to];
  if (to === null || passed === undefined) return null;
  const next = order.filter((root) => root !== repoRoot);
  const at = next.indexOf(passed);
  next.splice(to < from ? at : at + 1, 0, repoRoot);
  return next;
}
