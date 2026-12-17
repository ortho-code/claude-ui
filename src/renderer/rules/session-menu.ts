import type { MenuItem } from '../ui/menu';

/**
 * A SESSION'S MENU IN PLACES: every item of it has a name and a place, the app's own items and what plugins add alike, so each is found by its name and lands among the items it belongs with.
 */

/** Where an item goes in a session's menu: starting or reaching the session, what it links to, the marks you set on it, what can be copied of it, and leaving it. */
export type SessionMenuPlace = 'open' | 'linked' | 'organise' | 'copy' | 'leave';

/** The places in the order a session's menu shows them. */
export const SESSION_MENU_PLACES: readonly SessionMenuPlace[] = ['open', 'linked', 'organise', 'copy', 'leave'];

/** An item of a session's menu by its name: the app's own words for its own items, a kind's id for its links, a plugin's full name for what it adds. */
export interface NamedItem {
  name: string;
  item: MenuItem;
}

/** A session's menu items, place by place. */
export type MenuPlaces = Record<SessionMenuPlace, NamedItem[]>;

/** No items in any place, to fill. */
export const emptyPlaces = (): MenuPlaces => ({ open: [], linked: [], organise: [], copy: [], leave: [] });

/** The items of `places` that come before the rule above `leave`, in the places' order. */
export const beforeLeave = (places: MenuPlaces): MenuItem[] => SESSION_MENU_PLACES.filter((place) => place !== 'leave').flatMap((place) => places[place].map(({ item }) => item));
