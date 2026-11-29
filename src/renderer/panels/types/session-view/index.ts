import { NOW_ID } from '../../../rules/now';
import type { PanelType } from '../../contract';
import { SESSION_VIEW_OPTIONS, SessionViewPanel } from './panel';

/**
 * The `session-view` panel type: a view of the sessions, such as Now, drawn as the session list's own rows.
 * The app's own, any number of them, since what it draws is the store's; one a layout does not place costs nothing.
 */
export const sessionViewType: PanelType = {
  ...SESSION_VIEW_OPTIONS,
  icon: 'bell',
  // The view's id rather than its name, since the views come from main after the layout is read.
  defaultTitle: (options) => (typeof options.show === 'string' && options.show !== NOW_ID ? options.show : 'Now'),
  actionLabel: () => null,
  mount: (slot, host) => new SessionViewPanel(slot, host),
};
