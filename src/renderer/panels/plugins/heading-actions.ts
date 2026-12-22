import type { MenuItem } from '../../ui/menu';
import type { HeadingActionPlace, SessionHeading } from './app-api';
import { byPlugin } from './session-actions';

/**
 * THE ITEMS PLUGINS ADD TO A HEADING'S MENU in the session list, by their full names, which the heading asks for place by place each time its menu is built.
 */

/** The places of a heading's menu a plugin's item may go in. */
export const HEADING_ACTION_PLACES: readonly HeadingActionPlace[] = ['create', 'own'];

/** A heading action as the API turned it into the app's terms: its full name, its place, and its item for a heading, null where it leaves it out. */
export interface RegisteredHeadingAction {
  name: string;
  place: HeadingActionPlace;
  item(heading: SessionHeading): MenuItem | null;
}

const registered = new Map<string, RegisteredHeadingAction>();

/** Whether a heading action of full name `name` is registered, which a plugin may not register twice. */
export const isHeadingActionRegistered = (name: string): boolean => registered.has(name);

/** Add `action` to every heading's menu; what it answers takes it out again. */
export function registerHeadingAction(action: RegisteredHeadingAction): () => void {
  registered.set(action.name, action);
  return () => {
    if (registered.get(action.name) === action) registered.delete(action.name);
  };
}

/** The items plugins add to `heading`'s menu at `place`, in the order a session's menu has theirs (`byPlugin`). */
export function headingItems(heading: SessionHeading, place: HeadingActionPlace): MenuItem[] {
  return [...registered.values()]
    .filter((action) => action.place === place)
    .sort(byPlugin)
    .flatMap((action) => action.item(heading) ?? []);
}
