import type { ViewDef } from '../../shared/views/view';
import { EVERYTHING, type View } from './app';

/**
 * The views the session list's view menu offers, in their order: every view in force that is on (docs/architecture/session-list.md § Views with sections).
 */
export function offeredViews(view: View<'views'>): ViewDef[] {
  return view.views.filter((one) => one.enabled);
}

/**
 * The view the session list shows outside the review and outside what is ticked on show: the one picked from its menu while it is offered, else the first offered, Everything as the app ships it.
 * The Finished switch says `is:finished` in place of the query of a view without sections; null while no view is offered at all.
 */
export function listViewOf(view: View<'views' | 'listView' | 'filter'>): ViewDef | null {
  const offered = offeredViews(view);
  const found = offered.find((one) => one.id === view.listView) ?? offered.find((one) => one.id === EVERYTHING) ?? offered[0];
  if (found === undefined) return null;
  return view.filter.finished && found.sections === undefined ? { ...found, query: 'is:finished' } : found;
}
