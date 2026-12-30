import { optionsOf } from '@ortho-code/claude-ui-plugin-kit/app/helpers/experimental';
import type { MountedPanel, PanelSlot, PanelView } from '@ortho-code/claude-ui-plugin-kit/app';
import type { ViewDef } from '../../../../shared/views/view';
import { notInForceWords, outOfForce } from '../../../../shared/plugins/settings';
import { floatsOf, sectionsOf, type SectionedView } from '../../../rules/sectioned-view';
import { floatedFirst } from '../../../rules/session-list';
import { store } from '../../../state/app';
import { queryFacts, queryFields, stateNotes } from '../../../state/query-facts';
import { projName, viewableSessions } from '../../../state/views';
import { element } from '../../../ui/dom';
import { onMinute } from '../../../ui/moments';
import type { PanelHost } from '../../contract';
import type { OptionsDecl } from '@ortho-code/claude-ui-plugin-kit';
import { optionProblems } from '../../../../shared/options';
import { DrawnRows, type FlatSection } from '../sessions/drawn';
import { drawFlat, sectionsDrawn, type FlatLead } from '../sessions/flat';
import { markTabs, ROW_SLICES } from '../sessions/rows';
import './panel.css';
import { movedViewId } from '../../../../shared/views/moved';
import { movedViewNote } from '../../deprecated';

/**
 * A SESSION VIEW (docs/architecture/session-list.md § Now): a view with sections drawn as the session list's own rows, in a panel of its own, any number of them; `show` names the view, Now the only one so far.
 * It follows the store, as the sidebar does, rather than running anything, so its header has no Refresh.
 */

/** `show` is a view's id, checked against the views in force as the panel draws, since they come from main after the layout is read. */
export const SESSION_VIEW_OPTIONS: OptionsDecl = { name: 'session-view', options: [{ name: 'show', kind: 'text' }], exactlyOne: [['show']] };

/** The scope its header switches between, All first, kept per panel as a list panel's view is. */
const VIEWS: PanelView[] = [
  { id: 'all', label: 'All projects', icon: 'tree' },
  { id: 'project', label: 'This project', icon: 'list' },
];

/** What a draw reads of the store: what its queries ask, what its rows draw, and the sessions and the scope. */
const DRAWN_FROM = [...new Set([...ROW_SLICES, 'sessions', 'sessionRuns', 'finished', 'pendingDeletes', 'statuses', 'acked', 'pluginSessionData', 'pluginHolds', 'pluginSessionSorts', 'pluginData', 'pluginGroupings', 'pluginNestings', 'projectNames', 'needsYou', 'needsYouTypes', 'pluginLinks', 'pluginSessionData', 'pluginSessionFields', 'sessionMarks', 'settings', 'activeProject', 'onShow', 'views'] as const)];

/** What a section says in place of rows while This project is picked with no project on show. */
const NO_PROJECT = 'No project selected.';

/** The view an entry's `show` names, or null with its options' problems said in the panel's place, so a panel with a mistake in its entry draws nothing. */
function showOf(slot: PanelSlot, host: PanelHost): string | null {
  const options = optionsOf(slot.entry);
  const problems = optionProblems(options, SESSION_VIEW_OPTIONS);
  if (problems.length > 0) host.setProblems(problems);
  if (problems.length > 0 || typeof options.show !== 'string') return null;
  // A view named by the id an older build gave it is read as the id it has now, with a note saying so.
  const moved = movedViewId(options.show);
  if (moved === null) return options.show;
  host.setNotes([movedViewNote('show', [{ from: options.show, to: moved }])]);
  return moved;
}

/** A view's sections while This project is picked with no project on show: each saying so, but those only shown while a project is, which are not there. */
function noProject(view: SectionedView): FlatSection[] {
  return view.sections.filter((section) => !section.inProject).map((section) => ({ id: section.id, heading: { name: section.name, count: 0, note: NO_PROJECT }, rows: [], lines: section.lines }));
}

export class SessionViewPanel implements MountedPanel {
  readonly el = element('div', 'panel-body session-view');
  private readonly list = element('div', 'session-view-list');
  private readonly drawn = new DrawnRows(false);
  private readonly stopWatching: () => void;
  private visible = false;
  /** The sections folded by a press on their heading, by id, for as long as the panel is mounted, as a list panel keeps its sections' folds. */
  private readonly folded = new Set<string>();
  private readonly show: string | null;

  constructor(
    slot: PanelSlot,
    private readonly host: PanelHost,
  ) {
    this.show = showOf(slot, host);
    this.el.append(this.list);
    host.setViews(VIEWS);
    const stopStore = store.watch(DRAWN_FROM, () => this.draw(), { frame: true });
    // A session crosses into or out of a section with the clock alone, as a day a plugin keeps comes, such as a set-aside one, and a row's time moves.
    const stopClock = onMinute(() => this.draw());
    this.stopWatching = () => {
      stopStore();
      stopClock();
    };
    // Mounted hidden, it counts now, for its rail icon, though nothing shows it yet.
    this.draw();
  }

  /** The project `project:current` names: the one on show in This project, every project in All; undefined in This project with none on show. */
  private current(): string | null | undefined {
    if (this.host.view() !== 'project') return null;
    return store.get().activeProject ?? undefined;
  }

  /** Count the view's counted section, on show or not, since the count stands on its rail icon too; draw its sections only while the panel is on show, and a hidden panel when it is shown. */
  private draw(): void {
    const view = store.get();
    const current = this.current();
    const shown = this.show === null ? null : this.shown(view.views, this.show);
    const sections: FlatSection[] = shown === null ? [] : current === undefined ? noProject(shown.view) : this.sectionsOf(shown, current);
    const counted = shown?.view.sections.find((section) => section.counts === true);
    this.host.setCount(counted === undefined ? null : (sections.find((section) => section.id === counted.id)?.rows.length ?? 0));
    if (!this.visible) return;
    drawFlat(this.drawn, this.list, sections, view, this.lead(current));
    markTabs(this.drawn, view);
  }

  /** What was last said of the view `show` names, so the panel's problems are set only when that changes. */
  private said = '';

  /**
   * The view `show` names, while it is in force: one without sections as a single section of its rows under no heading, kept as `found` for what it floats first.
   * None, and its problem said on the panel, while no view in force has that id, naming the plugin not in force whose view it is; none and nothing said before main has told the views.
   */
  private shown(views: readonly ViewDef[], id: string): { view: SectionedView; found: ViewDef; flat: boolean } | null {
    const found = views.find((one) => one.id === id);
    const plugin = outOfForce(id, store.get().settings?.pluginsOut ?? []);
    const missing = plugin ? `"${id}" is a view of ${notInForceWords(plugin)}.` : `No view has the id "${id}": Settings → Sessions lists the views.`;
    const problem = views.length > 0 && found === undefined ? missing : '';
    if (problem !== this.said) this.host.setProblems(problem === '' ? [] : [problem]);
    this.said = problem;
    if (found === undefined) return null;
    if (found.sections !== undefined) return { view: found, found, flat: false };
    const { id: viewId, name, query, sort } = found;
    return { view: { id: viewId, name, query, sections: [{ id: viewId, name, query: '', sort, lines: 'time' }] }, found, flat: true };
  }

  /** The view's sections as drawn, in the scope `current` names; a view without sections its one section of rows under no heading, what the view floats first in it, as the session list floats a flat view's rows. */
  private sectionsOf({ view: shown, found, flat }: { view: SectionedView; found: ViewDef; flat: boolean }, current: string | null): FlatSection[] {
    const view = store.get();
    const facts = queryFacts(view, Date.now(), current);
    const shownSections = sectionsOf(shown, viewableSessions(view), queryFields(view), facts, stateNotes(view)).filter((section) => !section.inProject || current !== null);
    const floats = floatsOf(found, queryFields(view), facts);
    const ordered = flat ? shownSections.map((section) => ({ ...section, rows: floatedFirst(section.rows, floats) })) : shownSections;
    const drawn = sectionsDrawn(ordered, this.folded, (id) => this.toggle(id));
    return flat ? drawn.map((section) => ({ ...section, heading: null })) : drawn;
  }

  /** Fold a section, or unfold it, and draw it so. */
  private toggle(id: string): void {
    if (!this.folded.delete(id)) this.folded.add(id);
    this.draw();
  }

  /** Where a row sits: its project, where the view shows every project or the row stands for one elsewhere. */
  private lead(current: string | null | undefined): FlatLead {
    return (shown, section) => (current === null || section.lines === 'compact' ? projName(shown.repoRoot, store.get()) : null);
  }

  refresh(): void {
    this.draw();
  }

  contextChanged(): void {
    this.draw();
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.draw();
  }

  recheck(): void {}

  viewChanged(): void {
    this.draw();
  }

  unmount(): void {
    this.stopWatching();
  }
}
