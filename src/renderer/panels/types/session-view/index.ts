import { viewIdNow } from '../../../../shared/views/moved';
import { store } from '../../../state/app';
import type { PanelType } from '../../contract';
import { SESSION_VIEW_OPTIONS, SessionViewPanel } from './panel';

/**
 * The `session-view` panel type: a view of the sessions, such as Now, drawn as the session list's own rows.
 * The app's own, any number of them, since what it draws is the store's; one a layout does not place costs nothing.
 */
export const sessionViewType: PanelType = {
  ...SESSION_VIEW_OPTIONS,
  icon: 'bell',
  // The view's name, read when the layout is, which the views in force reach the window before, an id an older build gave read as the one it has now; its id while no view in force has it, and the type's own name while `show` is not a text, a mistake the panel says.
  defaultTitle: (options) => {
    if (typeof options.show !== 'string') return 'Session view';
    const id = viewIdNow(options.show);
    return store.get().views.find((view) => view.id === id)?.name ?? options.show;
  },
  actionLabel: () => null,
  mount: (slot, host) => new SessionViewPanel(slot, host),
};
