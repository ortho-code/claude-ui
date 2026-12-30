import type { MenuItem } from '@ortho-code/claude-ui-plugin-kit/app';
import { FIRST_VIEW } from '../../../../shared/views/view';
import { store, type View } from '../../../state/app';
import { listViewOf, offeredViews } from '../../../state/list-view';
import { element } from '../../../ui/dom';
import { openMenu } from '../../../ui/menu';
import { chevronIcon } from '../../../ui/svg';
import { setUnavailable, unavailable } from '../../../ui/unavailable';
import type { PanelHost } from '../../contract';
import { optionProblems } from '../../../../shared/options';
import type { OptionDecl } from '@ortho-code/claude-ui-plugin-kit';
import { notInForceWords, outOfForce } from '../../../../shared/plugins/settings';
import { goingNote, movedViewNote } from '../../deprecated';
import { movedViewId } from '../../../../shared/views/moved';
import { hostOf } from '../builtin';
import { parseQuery } from '../../../../shared/query/parse';
import { idleSortLine } from '../../../../shared/query/sorts';
import { queryFields } from '../../../state/query-facts';
import './view-menu.css';

/**
 * THE VIEW MENU (docs/architecture/session-list.md § Recent): the button on the row under the sidebar's header that names the view the list shows and picks another, those the sessions panel's `views` option lists or every view in force, with Open plugins folder after them.
 * The pick is the sessions panel's, kept as any panel's picked view is (`PanelHost.pickView`), with its layout entry's `view` where it starts; the store's `listView` follows it, for the list to draw from.
 */

const label = element('span', 'view-menu-label');
const menuButton = element('button', 'view-menu');
menuButton.id = 'view-menu';
menuButton.type = 'button';
menuButton.append(label);
menuButton.insertAdjacentHTML('beforeend', chevronIcon('down', 12));

/** Why the view's controls are unavailable while what is ticked is on show. */
export const TICKED_REFUSAL = 'What is ticked shows in its own order; Back returns to the list';

/** The left end of the row under the header, the view menu first, which the sidebar fills after it (index.ts). */
export const listRowStart = element('div', 'list-row-start');
listRowStart.append(menuButton);
/** The right end of the row under the header, which the sidebar fills (index.ts). */
export const listRowEnd = element('div', 'list-row-end');
/** The row under the header: the view menu and what is about the view on the left, collapse-all at the right end. */
export const listRow = element('div');
listRow.id = 'list-row';
listRow.append(listRowStart, listRowEnd);

/** The sessions panel's `views`: the ids of the views its menu offers, in that order. */
export const VIEWS_OPTION: OptionDecl = { name: 'views', kind: 'list' };

/** What is wrong with the sessions panel's `views` as its entry gives it, as the option's check says it; the menu shows it beside the views, the panel's notes at the foot of its group. */
let optionLines: string[] = [];

/** Each id `views` names that no view in force has, with why: a view of a plugin not in force, or an id no view has; none before main has told the views. */
function unknownIds(view: View<'views' | 'listedViews' | 'settings'>): { label: string; why: string }[] {
  const unknown = view.views.length === 0 ? [] : (view.listedViews ?? []).filter((id) => !view.views.some((one) => one.id === id));
  return unknown.map((id) => {
    const plugin = outOfForce(id, view.settings?.pluginsOut ?? []);
    return { label: id, why: plugin ? `views names "${id}", a view of ${notInForceWords(plugin)}.` : `views names "${id}", which no view has; Settings → Sessions lists the views.` };
  });
}

/** What is wrong with `views`, each with what the menu calls it: the option where it cannot be read, an id where no view has it. */
function viewsProblems(view: View<'views' | 'listedViews' | 'settings'>): { label: string; why: string }[] {
  return [...optionLines.map((why) => ({ label: 'views', why })), ...unknownIds(view)];
}

/** The sessions panel's host while it is mounted, with what says its notes, so a change of the views in force tells it which it offers and which ids its `views` names in vain. */
let host: { host: PanelHost; note: (lines: string[]) => void } | null = null;

/** The ids `views` names by the bare id an older build gave the view, each with the id it has now, which the menu reads it as. */
let movedLines: string[] = [];

/** The ids `views` lists, each once, in its order, an empty one left out and one an older build gave read as the id it has now; null without the option, or with one that is not a list of texts or lists none, which its notes name. */
function listedOf(options: Record<string, unknown>): string[] | null {
  const { views } = options;
  movedLines = [];
  if (!Array.isArray(views) || !views.every((id) => typeof id === 'string')) return null;
  const moved = views.flatMap((id) => {
    const to = movedViewId(id);
    return to === null ? [] : [{ from: id, to }];
  });
  if (moved.length > 0) movedLines = [movedViewNote('views', moved)];
  const ids = [...new Set(views.filter((id) => id.trim() !== '').map((id) => movedViewId(id) ?? id))];
  return ids.length === 0 ? null : ids;
}

/** The views read from the config folder's `views/`, by id, which is going; none read from it, or none told yet, says nothing. */
function viewsFolderNote(view: View<'settings'>): string[] {
  const yours = view.settings?.yourViews;
  const ids = (yours?.ids ?? []).filter((id) => yours?.plugins[id] === undefined);
  return ids.length === 0 ? [] : [goingNote('views/', 'views', ids)];
}

/**
 * What the view on show's own query names of a plugin not in force, which holds of no session (decision 0379), for a view without sections, whose sections would say it each under its heading.
 */
function idleLines(view: View<'views' | 'listedViews' | 'settings' | 'listView' | 'needsYouTypes'>): string[] {
  const shown = listViewOf(view);
  if (shown === null || shown.sections !== undefined) return [];
  const fields = queryFields(view);
  // A view grouped by project applies no sort of its own, so only a flat one says its sort gave way.
  const sortIdle = shown.groupBy === 'project' ? null : idleSortLine(shown.sort, fields.out);
  return [...parseQuery(shown.query, fields.fields, fields.formerly, fields.out).idle.map((idle) => idle.message), ...(sortIdle === null ? [] : [sortIdle])].map((line) => `The ${shown.name} view: ${line}`);
}

/** The panel's notes of its views: those the option or its ids give, the views read from `views/`, and what the view on show names of a plugin not in force; the option's own check is among the notes the built-in says already. */
const panelNotes = (view: View<'views' | 'listedViews' | 'settings' | 'listView' | 'needsYouTypes'>): string[] => [...movedLines, ...unknownIds(view).map(({ why }) => why), ...viewsFolderNote(view), ...idleLines(view)];

/**
 * Tell `mounted` which views the list offers, so an entry naming another is said, with a note for each id `views` names by the id an older build gave it, each it lists that no view in force has and one for the views read from `views/`, and set the store's `listView` from its pick, which the panel's host reads as the id it has now (`viewNow`), or the first offered without one.
 * Read so, never written back: the pick may be the layout entry's, a file of yours the app does not write, and a pick kept in its place would win over a later edit of it.
 */
function offer({ host: mounted, note }: { host: PanelHost; note: (lines: string[]) => void }, view: View<'views' | 'listedViews' | 'settings' | 'listView' | 'needsYouTypes'>): void {
  const offered = offeredViews(view);
  note(panelNotes(view));
  mounted.setViews(offered.map((one) => ({ id: one.id, label: one.name, icon: 'list' })));
  const picked = mounted.view();
  store.set({ listView: picked ?? offered[0]?.id ?? FIRST_VIEW });
}

/** What the sessions panel's every mount, and every change of its pick without one, tells and reads of its host: the views its `views` option lists, and its pick. */
export function viewsMounted(mounted: PanelHost, options: Record<string, unknown>, note: (lines: string[]) => void): void {
  host = { host: mounted, note };
  optionLines = options.views === undefined ? [] : optionProblems({ views: options.views }, { name: 'sessions', options: [VIEWS_OPTION], exactlyOne: [] });
  store.set({ listedViews: listedOf(options) });
  offer(host, store.get());
}

/** Show `id` in the list, kept as the panel's pick. */
function pick(id: string): void {
  hostOf('sessions').pickView(id);
  store.set({ listView: id });
}

/** The menu's items as the store has them now: every view offered, the one on show ticked, what is wrong with the panel's `views` and with a view file of yours or of a plugin, each greyed with why, then Open plugins folder, where a view of your own goes. */
function menuItems(): MenuItem[] {
  const view = store.get();
  const shown = listViewOf(view);
  const option = viewsProblems(view).map(({ label, why }): MenuItem => ({ label, disabled: why, listed: true }));
  const files = (view.settings?.yourViews.problems ?? []).map((problem): MenuItem => ({ label: problem.slice(0, problem.indexOf(':')), disabled: problem, listed: true }));
  return [
    ...offeredViews(view).map((one): MenuItem => ({ label: one.name, checked: one.id === shown?.id, onSelect: () => pick(one.id) })),
    ...option,
    ...files,
    { label: '', separator: true },
    { label: 'Open plugins folder', onSelect: () => window.claudeUi.openFolder('plugins') },
  ];
}

menuButton.addEventListener('click', () => {
  if (unavailable(menuButton)) return;
  openMenu(menuButton, menuItems(), menuItems);
});

/** The button follows the view on show; unavailable while what is ticked is on show, in its own order. */
function showViewMenu(view: View<'views' | 'listView' | 'listedViews' | 'filter' | 'showingTicked'>): void {
  label.textContent = listViewOf(view)?.name ?? '';
  const refusal = view.showingTicked !== null ? TICKED_REFUSAL : null;
  setUnavailable(menuButton, refusal, 'Pick the view the list shows');
}

/** The button, now and as the view picked and the views in force change, and the views the panel offers as those change; registered with the sidebar's repaints (watch.ts). */
export function watchViewMenu(): void {
  store.watch(['listView', 'views', 'listedViews', 'filter', 'showingTicked'], showViewMenu);
  // The settings too, whose plugins not in force say why a view one of them owns is missing.
  store.watch(
    ['views', 'listedViews', 'settings'],
    (view) => {
      if (host) offer(host, view);
    },
    { reads: ['listView', 'needsYouTypes'] },
  );
  // The view on show, and the fields its query reads, for what it names of a plugin not in force.
  store.watch(['listView', 'needsYouTypes', 'pluginKinds', 'pluginSessionFields', 'pluginSessionSorts'], (view) => host?.note(panelNotes(view)), { reads: ['views', 'listedViews', 'settings'] });
  showViewMenu(store.get());
}
