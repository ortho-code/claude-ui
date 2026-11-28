import type { ViewDef } from '../../shared/views/view';
import type { View } from './app';

/**
 * The view the sidebar's list shows outside the review (docs/architecture/session-list.md § Views with sections): Everything or Recent by the Grouped / Recent switch, the Finished switch saying `is:finished` in place of its own query.
 * Null while the view the switch names is not in force, or has sections, which the list draws only for the review.
 */
export function listViewOf(view: View<'views' | 'arrangement' | 'filter'>): ViewDef | null {
  const found = view.views.find((one) => one.id === (view.arrangement === 'recent' ? 'recent' : 'everything'));
  if (found === undefined || found.sections !== undefined) return null;
  return view.filter.finished ? { ...found, query: 'is:finished' } : found;
}
