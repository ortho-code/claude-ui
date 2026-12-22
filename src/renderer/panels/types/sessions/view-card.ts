import { sortWords, type SortName } from '../../../../shared/query/sorts';
import { isCoreRowMark, nests, type CoreRowMark, type GroupBy, type RowLines, type RowMark, type ViewDef, type ViewSection } from '../../../../shared/views/view';
import { nestingInForce } from '../../../state/structure';
import { linkReadings } from '../../../links/reading';
import { store, type View } from '../../../state/app';
import { listViewOf } from '../../../state/list-view';
import { element, fromMarkup } from '../../../ui/dom';
import { sidePopover } from '../../../ui/side-popover';
import { strokeIcon } from '../../../ui/svg';
import { setUnavailable, unavailable } from '../../../ui/unavailable';
import { listRow, TICKED_REFUSAL } from './view-menu';
import './view-card.css';

/**
 * THE VIEW CARD (docs/architecture/session-list.md § Recent): a button beside the view menu that opens, beside the list, the view on show in words, its queries as written, and the filter as typed under them, so why a filter finds nothing in it can be read off.
 * Nothing of the view but the name the view menu says shows until it is pressed, so the query field keeps its room for filtering (decided 2026-12-02).
 */

const GROUP_WORDS = { project: 'By project and group', none: 'One flat list' } satisfies Record<GroupBy, string>;
const SORT_WORDS = {
  activity: 'Last worked on first',
  'activity-oldest': 'Oldest activity first',
  strength: 'Held by a plugin, as when set aside, last, then by the strength order',
  project: 'By project, then name',
  'asking-then-project': 'What asks for you first, then by project',
} satisfies Record<SortName, string>;
const LINE_WORDS = { time: 'When it was last active, its model and marks', state: 'A line per state it is in', compact: 'Only where it sits' } satisfies Record<RowLines, string>;
const MARK_WORDS = { worktree: 'worktree', siblings: 'siblings', clock: 'scheduled clock' } satisfies Record<CoreRowMark, string>;

/** A mark as the card names it: the app's own by its words, a kind of link's by what its kind calls its links ("PRs"). */
const markWords = (mark: RowMark): string => (isCoreRowMark(mark) ? MARK_WORDS[mark] : (linkReadings().find((reading) => reading.kind === mark)?.drawing.many ?? mark));

const infoIcon = (size: number): string => strokeIcon(size, '<circle cx="8" cy="8" r="5.6" /><path d="M8 7.2v3.6" /><path d="M8 5.1v.1" />');

export const viewCardToggle = fromMarkup(`<button id="view-card-toggle" class="icon-btn large" data-tooltip="Show this view" aria-label="Show this view" aria-expanded="false"></button>`, HTMLButtonElement);
viewCardToggle.innerHTML = infoIcon(14);

const card = element('div', 'view-card');
let open = false;
const popover = sidePopover('view-card', 'This view', (isOpen) => {
  open = isOpen;
});

/** One line of the card: what the field is, and what the view says of it, a query in the field's monospace, "none" for an empty one. */
function line(label: string, value: string, query = false): HTMLElement {
  const row = element('div', 'view-card-line');
  const key = element('span', 'view-card-key');
  key.textContent = label;
  const said = element('span', query ? 'view-card-query' : 'view-card-value');
  said.textContent = query && value.trim() === '' ? 'none' : value;
  if (query && value.trim() === '') said.classList.add('empty');
  row.append(key, said);
  return row;
}

/** Where the view comes from: a file of yours, or a plugin's or the app's, either changed by `views` in settings.json or as shipped. */
function originOf(view: ViewDef, state: View<'settings'>): string {
  const plugin = state.settings?.yourViews.plugins[view.id];
  if (plugin === undefined && state.settings?.yourViews.ids.includes(view.id)) return 'yours, in views/';
  const shipper = plugin === undefined ? "the app's" : `the plugin ${plugin}`;
  const changed = state.settings?.idChanges.views[view.id] ?? [];
  return changed.length === 0 ? shipper : `${shipper}, ${changed.join(', ')} changed in settings.json`;
}

function sectionBlock(section: ViewSection): HTMLElement {
  const block = element('div', 'view-card-section');
  const name = element('div', 'view-card-section-name');
  name.textContent = section.name;
  block.append(name, line('Query', section.query, true), line('Sort', sortWords(section.sort, SORT_WORDS) ?? section.sort), line('Lines', LINE_WORDS[section.lines]));
  if (section.hides !== undefined && section.hides.length > 0) block.append(line('Leaves out', section.hides.map(markWords).join(', ')));
  if (section.inProject === true) block.append(line('Shows', 'Only while one project is on show'));
  if (section.folds === true) block.append(line('Folds', 'From its heading'));
  if (section.empty !== undefined) block.append(line('When empty', section.empty));
  return block;
}

/** The card for the view on show, as it stands. */
/** What a view that nests nests by: your pieces of work, the words of a plugin's nesting, or none while no plugin in force declares the one the setting names. */
function nestingWords(state: View<'pluginNestings' | 'settings'>): string {
  const nesting = nestingInForce(state);
  return nesting === 'app' ? "Each parent's children under it" : nesting === null ? 'None in force' : `Under their heads, by ${nesting.words}`;
}

function drawCard(state: View<'views' | 'listView' | 'listedViews' | 'filter' | 'settings' | 'pluginNestings'>): void {
  const view = listViewOf(state);
  if (view === null) {
    card.replaceChildren();
    return;
  }
  const heading = element('div', 'view-card-heading');
  const name = element('span', 'view-card-name');
  name.textContent = view.name;
  const where = element('span', 'view-card-origin');
  where.textContent = `${view.id} · ${originOf(view, state)}`;
  heading.append(name, where);
  const parts: HTMLElement[] = [heading, line('Query', view.query, true)];
  if (view.sections === undefined) {
    parts.push(line('Group by', GROUP_WORDS[view.groupBy]), line('Sort', sortWords(view.sort, SORT_WORDS) ?? view.sort));
    if (view.groupBy === 'project') parts.push(line('Nesting', nests(view) ? nestingWords(state) : 'None'));
    if (view.floats !== undefined) parts.push(line('First', view.floats, true));
  } else {
    parts.push(...view.sections.map(sectionBlock));
  }
  const typed = state.filter.query.trim();
  if (typed !== '') {
    const foot = line('Your filter', typed, true);
    foot.classList.add('view-card-filter');
    parts.push(foot);
  }
  card.replaceChildren(...parts);
}

viewCardToggle.addEventListener('click', () => {
  if (unavailable(viewCardToggle)) return;
  popover.toggle(viewCardToggle, listRow.closest<HTMLElement>('.panel-group') ?? listRow, () => {
    drawCard(store.get());
    return [card];
  });
});

/** The button, unavailable while what is ticked is on show, as the view menu is, which also shuts the card; and the card, while open, following the view, the views and the filter. */
export function watchViewCard(): void {
  store.watch(['showingTicked'], (view) => {
    setUnavailable(viewCardToggle, view.showingTicked !== null ? TICKED_REFUSAL : null, 'Show this view');
    if (view.showingTicked !== null) popover.close();
  });
  store.watch(['views', 'listView', 'listedViews', 'filter', 'settings', 'pluginSessionSorts', 'pluginNestings'], (view) => {
    if (open) drawCard(view);
  });
}
