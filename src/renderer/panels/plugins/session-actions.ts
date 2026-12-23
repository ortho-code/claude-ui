import type { SessionSummary } from '../../../shared/types';
import { APP_ITEM_NAMES, placedBefore, SESSION_ACTION_PLACES, type ActionPlaces, type NamedItem, type SessionActionPlace } from '../../rules/session-actions';
import { linkReadings } from '../../links/reading';
import type { MenuItem } from '../../ui/menu';
import type { SessionSurface } from '../contract';

/**
 * THE ACTIONS PLUGINS ADD TO A SESSION'S MENU, by their full names, which every surface building that menu asks for its items, place by place.
 */

/** An action's item as drawn, with the names of the items it goes just before (`placedBefore`). */
export interface PlacedItem {
  item: MenuItem;
  before: readonly string[];
}

/** An action as the API turned it into the app's terms: its full name, its place, whether a finished session's menu has it, and its item for a session, null where it leaves it out. */
export interface RegisteredAction {
  name: string;
  place: SessionActionPlace;
  finished: boolean;
  item(session: SessionSummary, surface: SessionSurface): PlacedItem | null;
  /** Its item for several sessions at once, null where it leaves them out; none for an action that offers no such item. */
  several?: (sessions: readonly SessionSummary[], context: SeveralContext) => PlacedItem | null;
}

/** Where an item for several sessions is offered: the bar of selecting several, or a close's toast for the sessions it closed, with what puts their tabs back and what raises the toast again. */
export interface SeveralContext {
  surface: 'bar' | 'closed';
  putBack?: () => void;
  again?: () => void;
}

const registered = new Map<string, RegisteredAction>();

/** The plugin of an action's full name, `<vendor>/<name>` of `<vendor>/<name>/<id>`. */
const pluginOf = (action: { name: string }): string => action.name.split('/').slice(0, 2).join('/');

/** Actions of different plugins by the plugins' full names, so a menu does not change with the order plugins load in, and one plugin's in the order of its current registrations, which is its own to choose (decision 0396); a stable sort keeps that order, and `sessionActions` may rearrange the menu's after. */
export const byPlugin = (a: { name: string }, b: { name: string }): number => (pluginOf(a) < pluginOf(b) ? -1 : pluginOf(a) > pluginOf(b) ? 1 : 0);

/** Whether an action of full name `name` is registered, which a plugin may not register twice. */
export const isRegistered = (name: string): boolean => registered.has(name);

/** Add `action` to every session's menu; what it answers takes it out again. */
export function registerSessionAction(action: RegisteredAction): () => void {
  registered.set(action.name, action);
  return () => {
    if (registered.get(action.name) === action) registered.delete(action.name);
  };
}

/** Every name a session's item can have now, what `sessionActions` names it by: the app's own items', each kind's, and the full names of the actions plugins have registered. */
export const itemNamesInForce = (): ReadonlySet<string> => new Set([...APP_ITEM_NAMES, ...linkReadings().map((reading) => reading.kind), ...registered.keys()]);

/** The items plugins offer for `sessions` at once on `context`'s surface, in `byPlugin`'s order, each with the names it goes before, for the surface to place among its own; with `finished`, only those of actions a finished session's menu has too. */
export function severalItems(sessions: readonly SessionSummary[], context: SeveralContext, finished: boolean): NamedItem[] {
  return [...registered.values()]
    .filter((action) => action.several !== undefined && (!finished || action.finished))
    .sort(byPlugin)
    .flatMap((action) => {
      const placed = action.several?.(sessions, context) ?? null;
      return placed === null ? [] : [{ name: action.name, ...placed }];
    });
}

/** The items plugins add to `session`'s menu on `surface`, appended to `places` after the app's own items of each place, in `byPlugin`'s order, and then each moved before the items it names in its place (`placedBefore`). */
export function withPluginActions(places: ActionPlaces, session: SessionSummary, surface: SessionSurface, finished: boolean): ActionPlaces {
  const added = [...registered.values()].filter((action) => !finished || action.finished).sort(byPlugin);
  const next: ActionPlaces = { open: [...places.open], linked: [...places.linked], organise: [...places.organise], copy: [...places.copy], leave: [...places.leave] };
  for (const action of added) {
    const placed = action.item(session, surface);
    if (placed !== null) next[action.place].push({ name: action.name, ...placed } satisfies NamedItem);
  }
  for (const place of SESSION_ACTION_PLACES) next[place] = placedBefore(next[place]);
  return next;
}
