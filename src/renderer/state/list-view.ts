import type { ViewDef } from '../../shared/views/view';
import type { View } from './app';

/**
 * The views the session list's view menu offers, in their order: those the sessions panel's `views` option lists that are in force, in its order, or every view in force, in the order the settings place them (`withYourViews`), without the option or while none it lists is in force (docs/architecture/session-list.md § Recent).
 */
export function offeredViews(view: View<'views' | 'listedViews'>): ViewDef[] {
  const { views, listedViews } = view;
  const listed = (listedViews ?? []).flatMap((id) => views.find((one) => one.id === id) ?? []);
  return listed.length > 0 ? listed : [...views];
}

/**
 * The view the session list shows outside what is ticked on show: the one picked from its menu while it is offered, else the first offered.
 * Null while no view is offered at all.
 */
export function listViewOf(view: View<'views' | 'listView' | 'listedViews'>): ViewDef | null {
  const offered = offeredViews(view);
  return offered.find((one) => one.id === view.listView) ?? offered[0] ?? null;
}
