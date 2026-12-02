import type { GroupState, OrderMove, SessionGroup } from '../types';

/**
 * Main's rules for where sessions sit — the projects in the order you set, and the groups inside a project — pure, so that the window's checks answer them the way main does.
 * Main (src/main/sessions/groups.ts) applies them inside its serialised writes of `meta.json`; a project's name is written with `withText` (src/shared/helpers/text.ts).
 * Every group change hands back the WHOLE state, since the registry and the membership only make sense together, and never changes the one it was given.
 */

/**
 * Where an ordering move lands, given the current index and the last one.
 * Null when the move would fall off an end or change nothing, so a caller can skip the write entirely rather than silently clamping onto a no-op.
 * Shared by groups and projects so both obey identical rules.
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

/**
 * A group created at the top of its project, holding `sessionId` when one is given (a row's "New group…" creates and moves at once; the project heading's creates it empty), moved as `regrouped` moves it.
 * The id is the caller's to mint.
 * A blank name creates nothing — the caller's dialog can be dismissed empty.
 */
export function createdGroup(state: GroupState, id: string, name: string, repoRoot: string | null, sessionId?: string): GroupState {
  const trimmed = name.trim();
  if (!trimmed) return state;
  const group: SessionGroup = { id, name: trimmed, repoRoot };
  const created = { ...state, groups: [group, ...state.groups] };
  return sessionId ? regrouped(created, [sessionId], id) : created;
}

/** A group renamed; a blank name is ignored rather than applied, so a group can never become nameless. */
export function renamedGroup(state: GroupState, id: string, name: string): GroupState {
  const trimmed = name.trim();
  if (!trimmed || !state.groups.some((g) => g.id === id)) return state;
  return { ...state, groups: state.groups.map((g) => (g.id === id ? { ...g, name: trimmed } : g)) };
}

/**
 * A group deleted: it leaves the registry and its members go back to sitting under their project.
 * The sessions themselves are never touched.
 */
export function withoutGroup(state: GroupState, id: string): GroupState {
  return {
    ...state,
    groups: state.groups.filter((g) => g.id !== id),
    groupOf: Object.fromEntries(Object.entries(state.groupOf).filter(([, groupId]) => groupId !== id)),
  };
}

/**
 * A group moved within ITS OWN project.
 * The registry is one flat array shared by every project, so the project's entries are lifted out by the slots they occupy, reordered, and written back into those same slots — which leaves every other project's position in the array untouched.
 */
export function movedGroup(state: GroupState, id: string, move: OrderMove): GroupState {
  const group = state.groups.find((g) => g.id === id);
  if (!group) return state;
  const slots: number[] = [];
  state.groups.forEach((g, i) => {
    if (g.repoRoot === group.repoRoot) slots.push(i);
  });
  const from = slots.findIndex((i) => state.groups[i]!.id === id);
  const to = moveTarget(from, slots.length - 1, move);
  if (to === null) return state;
  const segment = slots.map((i) => state.groups[i]!);
  segment.splice(to, 0, ...segment.splice(from, 1));
  const groups = [...state.groups];
  slots.forEach((slot, n) => {
    groups[slot] = segment[n]!;
  });
  return { ...state, groups };
}

/**
 * A session moved into a group, or out of every group for null.
 * It is a MOVE: any previous membership is replaced.
 * An unknown group id is ignored rather than stored, so the membership can never name a group that isn't there.
 */
export function withSessionInGroup(state: GroupState, sessionId: string, groupId: string | null): GroupState {
  if (groupId === null) {
    const groupOf = { ...state.groupOf };
    delete groupOf[sessionId];
    return { ...state, groupOf };
  }
  if (!state.groups.some((g) => g.id === groupId)) return state;
  return { ...state, groupOf: { ...state.groupOf, [sessionId]: groupId } };
}

/**
 * Sessions moved into a group, or out of every group for null, with each piece of work kept whole: a parent takes its children along, and a child that ends up outside its parent's group leaves it, since a child is always in its parent's group; one moved into the group it is in stays.
 * An unknown group id moves nothing, as `withSessionInGroup` refuses it.
 */
export function regrouped(state: GroupState, ids: readonly string[], groupId: string | null): GroupState {
  if (groupId !== null && !state.groups.some((g) => g.id === groupId)) return state;
  const moving = new Set(ids);
  for (const [child, parent] of Object.entries(state.parentOf)) if (moving.has(parent)) moving.add(child);
  const moved = [...moving].reduce((next, id) => withSessionInGroup(next, id, groupId), state);
  const parentOf = Object.fromEntries(Object.entries(moved.parentOf).filter(([child, parent]) => moved.groupOf[child] === moved.groupOf[parent]));
  return { ...moved, parentOf };
}
