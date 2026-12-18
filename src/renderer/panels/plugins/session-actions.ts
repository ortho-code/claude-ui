import type { SessionSummary } from '../../../shared/types';
import type { ActionPlaces, NamedItem, SessionActionPlace } from '../../rules/session-actions';
import type { MenuItem } from '../../ui/menu';
import type { SessionSurface } from '../contract';

/**
 * THE ACTIONS PLUGINS ADD TO A SESSION'S MENU, by their full names, which every surface building that menu asks for its items, place by place.
 */

/** An action as the API turned it into the app's terms: its full name, its place, whether a finished session's menu has it, and its item for a session, null where it leaves it out. */
export interface RegisteredAction {
  name: string;
  place: SessionActionPlace;
  finished: boolean;
  item(session: SessionSummary, surface: SessionSurface): MenuItem | null;
}

const registered = new Map<string, RegisteredAction>();

/** Whether an action of full name `name` is registered, which a plugin may not register twice. */
export const isRegistered = (name: string): boolean => registered.has(name);

/** Add `action` to every session's menu; what it answers takes it out again. */
export function registerSessionAction(action: RegisteredAction): () => void {
  registered.set(action.name, action);
  return () => {
    if (registered.get(action.name) === action) registered.delete(action.name);
  };
}

/** The items plugins add to `session`'s menu on `surface`, appended to `places` after the app's own items of each place, each place's by full name. */
export function withPluginActions(places: ActionPlaces, session: SessionSummary, surface: SessionSurface, finished: boolean): ActionPlaces {
  const added = [...registered.values()].filter((action) => !finished || action.finished).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const next: ActionPlaces = { open: [...places.open], linked: [...places.linked], organise: [...places.organise], copy: [...places.copy], leave: [...places.leave] };
  for (const action of added) {
    const item = action.item(session, surface);
    if (item !== null) next[action.place].push({ name: action.name, item } satisfies NamedItem);
  }
  return next;
}
