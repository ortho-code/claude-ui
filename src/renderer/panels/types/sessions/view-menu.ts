import type { ViewDef } from '../../../../shared/views/view';
import { EVERYTHING, store, type View } from '../../../state/app';
import { listViewOf, offeredViews } from '../../../state/list-view';
import { keepSaved } from '../../../state/saved-settings';
import { element } from '../../../ui/dom';
import { openMenu, type MenuItem } from '../../../ui/menu';
import { chevronIcon } from '../../../ui/svg';
import { setUnavailable, unavailable } from '../../../ui/unavailable';
import type { PanelHost } from '../../contract';
import { hostOf } from '../builtin';
import { reviewButton } from './review';
import './view-menu.css';

/**
 * THE VIEW MENU (docs/architecture/session-list.md § Views with sections): the button on the row under the sidebar's header that names the view the list shows and picks another, every view in force that is on, with Hide this view and Open views folder after them.
 * The pick is the sessions panel's, kept as any panel's picked view is (`PanelHost.pickView`), with its layout entry's `view` where it starts; the store's `listView` follows it, for the list to draw from.
 */

/** Picks kept from before views, by what they now are: Grouped is the Everything view. */
const KEPT_BEFORE_VIEWS: Readonly<Record<string, string>> = { grouped: EVERYTHING };

const label = element('span', 'view-menu-label');
const menuButton = element('button', 'view-menu');
menuButton.id = 'view-menu';
menuButton.type = 'button';
menuButton.append(label);
menuButton.insertAdjacentHTML('beforeend', chevronIcon('down', 12));

/** The right end of the row under the header: the Review button, then what the sidebar places after it (index.ts). */
export const listRowEnd = element('div', 'list-row-end');
listRowEnd.append(reviewButton);
/** The row under the header: the view menu on the left, the Review button and collapse-all at the right end. */
export const listRow = element('div');
listRow.id = 'list-row';
listRow.append(menuButton, listRowEnd);

/** The sessions panel's host while it is mounted, so a change of the views in force tells it which it offers. */
let host: PanelHost | null = null;

/**
 * Tell `mounted` which views the list offers, so an entry naming another is said, and set the store's `listView` from its pick, one from before views read as what it now is.
 * Read so, never written back: the pick may be the layout entry's, a file of yours the app does not write, and a pick kept in its place would win over a later edit of it.
 */
function offer(mounted: PanelHost, view: View<'views'>): void {
  mounted.setViews(offeredViews(view).map((one) => ({ id: one.id, label: one.name, icon: 'list' })));
  const picked = mounted.view();
  store.set({ listView: picked === null ? EVERYTHING : (KEPT_BEFORE_VIEWS[picked] ?? picked) });
}

/** What the sessions panel's every mount, and every change of its pick without one, tells and reads of its host. */
export function viewsMounted(mounted: PanelHost): void {
  host = mounted;
  offer(mounted, store.get());
}

/** Show `id` in the list, kept as the panel's pick. */
function pick(id: string): void {
  hostOf('sessions').pickView(id);
  store.set({ listView: id });
}

/** Switch the view `id` the app ships off with `views` in settings.json, every other entry there as it was, the save's answer kept as Settings keeps one. */
function hide(id: string): void {
  const views = store.get().settings?.views.value ?? {};
  void window.claudeUi.setSettings({ views: { ...views, [id]: { ...views[id], enabled: false } } }).then((saved) => keepSaved(saved.view));
}

/** Why the view on show cannot be hidden here, null when it can. */
function hideRefusal(shown: ViewDef, view: View<'views' | 'settings'>): string | null {
  if (view.settings?.yourViews.ids.includes(shown.id)) return 'A view of yours is switched off with "enabled": false in its own file';
  // A `views` that is not used would be written over whole, its other entries lost.
  if (view.settings?.views.problem) return '"views" in settings.json has a mistake, which Settings names; mend it first';
  if (offeredViews(view).length <= 1) return 'The last view on cannot be hidden';
  return null;
}

/** The menu's items as the store has them now: every view offered, the one on show ticked, what is wrong with a view file of yours, then Hide this view and Open views folder. */
function menuItems(): MenuItem[] {
  const view = store.get();
  const shown = listViewOf(view);
  const files = (view.settings?.yourViews.problems ?? []).map((problem): MenuItem => ({ label: problem.slice(0, problem.indexOf(':')), disabled: problem, listed: true }));
  return [
    ...offeredViews(view).map((one): MenuItem => ({ label: one.name, checked: one.id === shown?.id, onSelect: () => pick(one.id) })),
    ...files,
    { label: '', separator: true },
    { label: 'Hide this view', ...(shown === null ? { disabled: 'No view is on show' } : { disabled: hideRefusal(shown, view) ?? undefined, onSelect: () => hide(shown.id) }) },
    { label: 'Open views folder', onSelect: () => window.claudeUi.openFolder('views') },
  ];
}

menuButton.addEventListener('click', () => {
  if (unavailable(menuButton)) return;
  openMenu(menuButton, menuItems(), menuItems);
});

/** The button follows the view on show; unavailable while the review or what is ticked is on show, each in its own order. */
function showViewMenu(view: View<'views' | 'listView' | 'filter' | 'reviewing' | 'showingTicked'>): void {
  label.textContent = listViewOf(view)?.name ?? '';
  const refusal = view.reviewing ? 'The review keeps its own order' : view.showingTicked !== null ? 'What is ticked shows in its own order; Back returns to the list' : null;
  setUnavailable(menuButton, refusal, 'Pick the view the list shows');
}

/** The button, now and as the view picked and the views in force change, and the views the panel offers as those change; registered with the sidebar's repaints (watch.ts). */
export function watchViewMenu(): void {
  store.watch(['listView', 'views', 'filter', 'reviewing', 'showingTicked'], showViewMenu);
  store.watch(['views'], (view) => {
    if (host) offer(host, view);
  });
  showViewMenu(store.get());
}
