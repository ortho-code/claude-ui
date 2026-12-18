import type { MenuItem } from '../ui/menu';

/**
 * A SESSION'S ACTIONS IN PLACES: every item of them has a name and a place, the app's own items and what plugins add alike, so each is found by its name and lands among the items it belongs with, whatever draws them, such as a session's menu.
 */

/** Where an item of a session's actions goes: starting or reaching the session, what it links to, the marks you set on it, what can be copied of it, and leaving it. */
export type SessionActionPlace = 'open' | 'linked' | 'organise' | 'copy' | 'leave';

/** The places in the order a session's menu shows them. */
export const SESSION_ACTION_PLACES: readonly SessionActionPlace[] = ['open', 'linked', 'organise', 'copy', 'leave'];

/** An item of a session's actions by its name: the app's own words for its own items, a kind's id for its links, a plugin's full name for what it adds. */
export interface NamedItem {
  name: string;
  item: MenuItem;
}

/** A session's items, place by place. */
export type ActionPlaces = Record<SessionActionPlace, NamedItem[]>;

/** No items in any place, to fill. */
export const emptyPlaces = (): ActionPlaces => ({ open: [], linked: [], organise: [], copy: [], leave: [] });

/** The items of `places` that come before the rule above `leave`, in the places' order. */
export const beforeLeave = (places: ActionPlaces): MenuItem[] => SESSION_ACTION_PLACES.filter((place) => place !== 'leave').flatMap((place) => places[place].map(({ item }) => item));
