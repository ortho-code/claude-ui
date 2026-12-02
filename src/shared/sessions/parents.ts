import type { GroupState } from '../types';
import { withSessionInGroup } from './grouping';

/**
 * Main's rules for pieces of work: a parent, the session a piece of work hangs from, and its children, which sit in its group; pure, so that the window's checks answer them the way main does.
 * Main (src/main/sessions/groups.ts) applies them inside its serialised writes of `meta.json`, beside the group rules, since a child is always in its parent's group.
 * Each hands back the whole state and never changes the one it was given; what would break the state (a parent under a parent, a session its own parent) is refused by handing back the one given.
 */

export function childrenOf(state: GroupState, parentId: string): string[] {
  return Object.entries(state.parentOf)
    .filter(([, parent]) => parent === parentId)
    .map(([child]) => child);
}

/** A session made a parent; a child cannot be one, since a piece of work is one level deep. */
export function madeParent(state: GroupState, id: string): GroupState {
  if (state.parents.includes(id) || id in state.parentOf) return state;
  return { ...state, parents: [...state.parents, id] };
}

/** A parent no longer one, its children left where they are, each its own session again. */
export function removedAsParent(state: GroupState, id: string): GroupState {
  if (!state.parents.includes(id)) return state;
  return { ...state, parents: state.parents.filter((parent) => parent !== id), parentOf: Object.fromEntries(Object.entries(state.parentOf).filter(([, parent]) => parent !== id)) };
}

/** Sessions attached to a parent and moved into its group; a parent, or the parent itself, is left as it was. */
export function attachedToParent(state: GroupState, ids: readonly string[], parentId: string): GroupState {
  if (!state.parents.includes(parentId)) return state;
  const attaching = ids.filter((id) => id !== parentId && !state.parents.includes(id));
  const group = state.groupOf[parentId] ?? null;
  const filed = attaching.reduce((next, id) => withSessionInGroup(next, id, group), state);
  return { ...filed, parentOf: { ...filed.parentOf, ...Object.fromEntries(attaching.map((id) => [id, parentId])) } };
}

/** Sessions detached from their parent, each staying in the group it is in. */
export function detachedFromParent(state: GroupState, ids: readonly string[]): GroupState {
  const detaching = new Set(ids);
  return { ...state, parentOf: Object.fromEntries(Object.entries(state.parentOf).filter(([child]) => !detaching.has(child))) };
}

/**
 * A session that goes on from another, a `/clear`'s successor or a fork, filed where the work of the one it came from is: in its group, and a child of its parent, or of it when it is a parent.
 * The parent stays the parent, so the head of a piece of work does not move to whichever session was cleared last.
 */
export function carriedOver(state: GroupState, from: string, to: string): GroupState {
  if (to === from || state.parents.includes(to)) return state;
  const filed = withSessionInGroup(state, to, state.groupOf[from] ?? null);
  const parent = state.parents.includes(from) ? from : state.parentOf[from];
  return parent === undefined ? filed : { ...filed, parentOf: { ...filed.parentOf, [to]: parent } };
}

/**
 * Who was finished with which parent once `ids` are finished: each child `withParent` names went with that parent, and any other of `ids` finished on its own, so unfinishing a parent later brings back only what went with it.
 */
export function finishedWithAfter(finishedWith: Readonly<Record<string, string>>, ids: readonly string[], withParent: Readonly<Record<string, string>> = {}): Record<string, string> {
  const next = { ...finishedWith };
  for (const id of ids) {
    const parent = withParent[id];
    if (parent === undefined) delete next[id];
    else next[id] = parent;
  }
  return next;
}

/** What unfinishing `ids` makes unfinished: them, and every child finished with one of them; and who is left finished with a parent after. */
export function unfinishing(finishedWith: Readonly<Record<string, string>>, ids: readonly string[]): { ids: string[]; finishedWith: Record<string, string> } {
  const asked = new Set(ids);
  const children = Object.entries(finishedWith)
    .filter(([child, parent]) => asked.has(parent) && !asked.has(child))
    .map(([child]) => child);
  const all = [...ids, ...children];
  const gone = new Set(all);
  return { ids: all, finishedWith: Object.fromEntries(Object.entries(finishedWith).filter(([child]) => !gone.has(child))) };
}

/**
 * A finish widened to every unfinished child of the parents in it, each child of those parents with the parent it goes with, a child already in `keys` included, so unfinishing the parent brings it back too.
 */
export function withChildren(keys: readonly string[], state: GroupState, finished: ReadonlySet<string> | ReadonlyMap<string, unknown>): { keys: string[]; withParent: Record<string, string> } {
  const all = [...keys];
  const withParent: Record<string, string> = {};
  for (const parent of keys.filter((key) => state.parents.includes(key))) {
    for (const child of childrenOf(state, parent)) {
      if (finished.has(child)) continue;
      withParent[child] = parent;
      if (!all.includes(child)) all.push(child);
    }
  }
  return { keys: all, withParent };
}

/** The sessions an unfinish made unfinished besides those asked for, the children it brought back with their parent, by the finished sessions before and after it. */
export function cameBack(asked: readonly string[], before: ReadonlyMap<string, unknown>, after: ReadonlyMap<string, unknown>): string[] {
  return [...before.keys()].filter((id) => !after.has(id) && !asked.includes(id));
}
