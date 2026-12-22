/**
 * The rules for pieces of work, pure: a parent, the session a piece of work hangs from, and its children, one level deep, kept in each session's part beside it.
 * A part is `{ parent: true }` on a parent, `{ of, finishedWith? }` on a child; each rule answers the parts to keep, a session's id with its new part or null to forget it, and never changes the parts it was given.
 */

/** A session's part, as the plugin keeps it. */
export interface Part {
  parent?: true;
  /** The parent it is under. */
  of?: string;
  /** The parent it was finished with, so unfinishing that parent brings it back. */
  finishedWith?: string;
}

/** The parts to keep: each session's id with its new part, null forgetting it. */
export type Keeps = [string, Part | null][];

/** Every part kept, by session id, as `app.sessionData.all()` answers them. */
export type Parts = ReadonlyMap<string, unknown>;

/** `raw` as a part, only the fields that read as one. */
export function partOf(raw: unknown): Part {
  if (typeof raw !== 'object' || raw === null) return {};
  const { parent, of, finishedWith } = raw as Record<string, unknown>;
  return { ...(parent === true ? { parent: true as const } : {}), ...(typeof of === 'string' ? { of } : {}), ...(typeof finishedWith === 'string' ? { finishedWith } : {}) };
}

/** `part` as kept: null where nothing is left of it. */
const kept = (part: Part): Part | null => (Object.keys(part).length === 0 ? null : part);

/** `part` without `field`. */
function without(part: Part, field: keyof Part): Part {
  const rest = { ...part };
  delete rest[field];
  return rest;
}

export const isParent = (parts: Parts, id: string): boolean => partOf(parts.get(id)).parent === true;

/** The parent session `id` is under, a parent named by its part; undefined for none. */
export function parentOf(parts: Parts, id: string): string | undefined {
  const of = partOf(parts.get(id)).of;
  return of !== undefined && isParent(parts, of) && !isParent(parts, id) ? of : undefined;
}

/** The sessions under parent `parent`. */
export const childrenOf = (parts: Parts, parent: string): string[] => [...parts.keys()].filter((id) => parentOf(parts, id) === parent);

/** The parents kept. */
export const parentsIn = (parts: Parts): string[] => [...parts.keys()].filter((id) => isParent(parts, id));

/** A session made a parent; a child cannot be one, since a piece of work is one level deep. */
export function made(parts: Parts, id: string): Keeps {
  if (isParent(parts, id) || parentOf(parts, id) !== undefined) return [];
  return [[id, { ...partOf(parts.get(id)), parent: true }]];
}

/** A parent no longer one, its children left where they are, each its own session again. */
export function removed(parts: Parts, id: string): Keeps {
  if (!isParent(parts, id)) return [];
  return [[id, kept(without(partOf(parts.get(id)), 'parent'))], ...childrenOf(parts, id).map((child): [string, Part | null] => [child, kept(without(partOf(parts.get(child)), 'of'))])];
}

/** Sessions attached to parent `parent`; a parent, or the parent itself, is left as it was. */
export function attached(parts: Parts, ids: readonly string[], parent: string): Keeps {
  if (!isParent(parts, parent)) return [];
  return ids.filter((id) => id !== parent && !isParent(parts, id)).map((id) => [id, { ...partOf(parts.get(id)), of: parent }]);
}

/** Sessions detached from their parent. */
export const detached = (parts: Parts, ids: readonly string[]): Keeps => ids.filter((id) => partOf(parts.get(id)).of !== undefined).map((id) => [id, kept(without(partOf(parts.get(id)), 'of'))]);

/**
 * Session `to`, going on from `from` (a fork, a `/clear`'s successor, a session started from it), filed in `from`'s work: a child of its parent, or of it where it is a parent.
 * The parent stays the parent, so the head of a piece of work does not move to whichever session was cleared last.
 */
export function carried(parts: Parts, from: string, to: string): Keeps {
  if (to === from || isParent(parts, to)) return [];
  const parent = isParent(parts, from) ? from : parentOf(parts, from);
  return parent === undefined ? [] : [[to, { ...partOf(parts.get(to)), of: parent }]];
}

/** Each child of a deleted parent let go, each its own session again. */
export const letGo = (parts: Parts, deleted: readonly string[]): Keeps => [...parts.keys()].filter((id) => !deleted.includes(id) && deleted.includes(partOf(parts.get(id)).of ?? '')).map((id) => [id, kept(without(partOf(parts.get(id)), 'of'))]);

/** Who was finished with which parent once `ids` were written as finished, of a finish that took `act`: a child whose parent the act took went with it, and any other of `ids` was finished on its own, so unfinishing a parent later brings back only what went with it. */
export function finishedWithAfter(parts: Parts, ids: readonly string[], act: readonly string[]): Keeps {
  return ids.flatMap((id): Keeps => {
    const part = partOf(parts.get(id));
    const parent = parentOf(parts, id);
    if (parent !== undefined && act.includes(parent)) return part.finishedWith === parent ? [] : [[id, { ...part, finishedWith: parent }]];
    return part.finishedWith === undefined ? [] : [[id, kept(without(part, 'finishedWith'))]];
  });
}

/** The sessions finished with one of `ids`, which unfinishing them brings back. */
export const finishedWithAny = (parts: Parts, ids: readonly string[]): string[] => [...parts.keys()].filter((id) => !ids.includes(id) && ids.includes(partOf(parts.get(id)).finishedWith ?? ''));
