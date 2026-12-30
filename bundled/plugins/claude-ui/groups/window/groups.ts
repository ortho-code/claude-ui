import { moveTarget } from '@ortho-code/claude-ui-plugin-kit/app/helpers/experimental';
import type { OrderMove } from '@ortho-code/claude-ui-plugin-kit/app';

/**
 * The rules for your groups, pure: a group is an id, a name and the folder of the project it is in, the list of them in the order they are drawn; each change answers a new list and never changes the one it was given.
 */

export interface Group {
  id: string;
  name: string;
  project: string;
}

/** The groups as kept, only those that read as one, as the app's grouping reads them. */
export function groupsIn(data: unknown): Group[] {
  const listed = typeof data === 'object' && data !== null ? (data as { groups?: unknown }).groups : undefined;
  const isGroup = (entry: unknown): entry is Group => {
    if (typeof entry !== 'object' || entry === null) return false;
    const { id, name, project } = entry as Record<string, unknown>;
    return typeof id === 'string' && typeof name === 'string' && typeof project === 'string';
  };
  return (Array.isArray(listed) ? (listed as unknown[]) : []).filter(isGroup);
}

/** A group made at the top of its project, named `name` trimmed, with the id the caller minted; null for a blank name, which makes nothing. */
export function created(groups: readonly Group[], id: string, name: string, project: string): Group[] | null {
  const trimmed = name.trim();
  return trimmed === '' ? null : [{ id, name: trimmed, project }, ...groups];
}

/** A group renamed; null for a blank name or a group there is not, so a group can never become nameless. */
export function renamed(groups: readonly Group[], id: string, name: string): Group[] | null {
  const trimmed = name.trim();
  if (trimmed === '' || !groups.some((group) => group.id === id)) return null;
  return groups.map((group) => (group.id === id ? { ...group, name: trimmed } : group));
}

/** A group gone from the list; its sessions are the caller's to let go of. */
export const without = (groups: readonly Group[], id: string): Group[] => groups.filter((group) => group.id !== id);

/**
 * A group moved within its own project, the other projects' groups left in their places; null where the move goes nowhere.
 * The list holds every project's groups, so the project's are lifted out by the places they hold, reordered, and written back into those same places.
 */
export function moved(groups: readonly Group[], id: string, move: OrderMove): Group[] | null {
  const group = groups.find((each) => each.id === id);
  if (!group) return null;
  const places = groups.flatMap((each, at) => (each.project === group.project ? [at] : []));
  const from = places.findIndex((at) => groups[at]!.id === id);
  const to = moveTarget(from, places.length - 1, move);
  if (to === null) return null;
  const own = places.map((at) => groups[at]!);
  own.splice(to, 0, ...own.splice(from, 1));
  const next = [...groups];
  places.forEach((at, n) => {
    next[at] = own[n]!;
  });
  return next;
}

/** The moves a group's menu offers, those that go somewhere: none for a lone group, no up for the first, no down for the last. */
export function movesOf(groups: readonly Group[], id: string): OrderMove[] {
  const group = groups.find((each) => each.id === id);
  if (!group) return [];
  const own = groups.filter((each) => each.project === group.project);
  const at = own.findIndex((each) => each.id === id);
  const last = own.length - 1;
  if (last <= 0) return [];
  return [...(at > 0 ? (['top', 'up'] as const) : []), ...(at < last ? (['down', 'bottom'] as const) : [])];
}
