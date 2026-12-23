import { REST, type SessionActionsSetting } from '../../shared/config/session-actions';
import type { MenuItem } from '../ui/menu';

/**
 * A SESSION'S ACTIONS IN PLACES: every item of them has a name and a place, the app's own items and what plugins add alike, so each is found by its name and lands among the items it belongs with, whatever draws them, such as a session's menu, and `sessionActions` in the settings reshapes them by those names.
 */

/** Where an item of a session's actions goes: starting or reaching the session, what it links to, the marks you set on it, what can be copied of it, and leaving it. */
export type SessionActionPlace = 'open' | 'linked' | 'organise' | 'copy' | 'leave';

/** The places in the order a session's menu shows them. */
export const SESSION_ACTION_PLACES: readonly SessionActionPlace[] = ['open', 'linked', 'organise', 'copy', 'leave'];

/** The names of the app's own items, the words `sessionActions` names them by: an app's item is named by one of these alone. */
export const APP_ITEM_NAMES = [
  'open',
  'show-in-list',
  'fork',
  'siblings',
  'worktrees',
  'scheduled',
  'mark-read',
  'clear-needs-you',
  'stop',
  'finish',
  'reopen',
  'unfinish',
  'delete',
] as const;

/** An item of a session's actions by its name: the app's own words for its own items, a kind's id for its links, a plugin's full name for what it adds. */
export interface NamedItem {
  name: string;
  item: MenuItem;
  /** The names of the items it goes just before, the first of them that is there; none, or none there, and it stays where it was put. */
  before?: readonly string[];
}

/**
 * `items` with each that has a `before` moved to just before the first item there of the names it gives, in order, so an item placed earlier can be named by one placed later; one none of whose names is there stays where it was.
 */
export function placedBefore<T extends { name: string; before?: readonly string[] }>(items: readonly T[]): T[] {
  const placed = [...items];
  for (const item of items) {
    const names = item.before ?? [];
    if (names.length === 0) continue;
    const rest = placed.filter((other) => other !== item);
    const at = names.map((name) => rest.findIndex((other) => other.name === name)).find((index) => index !== -1);
    if (at === undefined) continue;
    rest.splice(at, 0, item);
    placed.splice(0, placed.length, ...rest);
  }
  return placed;
}

/** One of the app's own items, by one of its names. */
export interface AppItem extends NamedItem {
  name: (typeof APP_ITEM_NAMES)[number];
}

/** A session's items, place by place. */
export type ActionPlaces = Record<SessionActionPlace, NamedItem[]>;

/** No items in any place, to fill. */
export const emptyPlaces = (): ActionPlaces => ({ open: [], linked: [], organise: [], copy: [], leave: [] });

/** A place as it is drawn: its id, the app's or one of yours, whether a rule goes above it, and its items in order. */
export interface ArrangedPlace {
  id: string;
  rule: boolean;
  items: NamedItem[];
}

const isAppPlace = (id: string): id is SessionActionPlace => (SESSION_ACTION_PLACES as readonly string[]).includes(id);

/**
 * The places as `setting` reshapes `places`, the items each place holds by default.
 * The places it lists come in its order, a place of the app's it leaves out after them in the app's order, so no item is lost but by `hidden`.
 * An item a place names moves there, the first place naming it taking it; `*` stands for the place's own items no place names, in their default order, and without one they come after the items it names; a place with no `items` holds its own.
 * A name stands for every item that has it, so two items of one name, such as a kind's link named as an item of the app's, move and hide together and neither is lost.
 * A rule goes above `leave` unless the setting says `"rule": false`, and above any other place whose `rule` is true.
 */
export function arrangedPlaces(places: ActionPlaces, setting: SessionActionsSetting): ArrangedPlace[] {
  const hidden = new Set(setting.hidden ?? []);
  const every = SESSION_ACTION_PLACES.flatMap((place) => places[place]).filter((named) => !hidden.has(named.name));
  const listed = setting.places ?? [];
  const claimed = new Set(listed.flatMap((place) => (place.items ?? []).filter((name) => name !== REST)));
  // Each item once, by itself rather than by its name.
  const taken = new Set<NamedItem>();
  const take = (items: readonly NamedItem[]): NamedItem[] => {
    const fresh = items.filter((named) => !taken.has(named));
    for (const named of fresh) taken.add(named);
    return fresh;
  };
  // A place's own items no place names, which `*` stands for: none for a place of yours, which has none of its own.
  const restOf = (id: string): NamedItem[] => (isAppPlace(id) ? take(places[id].filter((named) => !hidden.has(named.name) && !claimed.has(named.name))) : []);
  const named = (name: string): NamedItem[] => take(every.filter((each) => each.name === name));
  const arranged: ArrangedPlace[] = listed.map((place) => {
    const names = place.items ?? [REST];
    const items = names.flatMap((name) => (name === REST ? restOf(place.id) : named(name)));
    return { id: place.id, rule: place.rule ?? place.id === 'leave', items: names.includes(REST) ? items : [...items, ...restOf(place.id)] };
  });
  const left = SESSION_ACTION_PLACES.filter((place) => !listed.some((each) => each.id === place));
  return [...arranged, ...left.map((place) => ({ id: place, rule: place === 'leave', items: restOf(place) }))];
}

/** The names `setting` gives, in its places and in `hidden`, that are none of `known`, each once, in the order it gives them. */
export function namesMatchingNothing(setting: SessionActionsSetting, known: ReadonlySet<string>): string[] {
  const given = [...(setting.places ?? []).flatMap((place) => place.items ?? []), ...(setting.hidden ?? [])].filter((name) => name !== REST);
  return [...new Set(given.filter((name) => !known.has(name)))];
}
