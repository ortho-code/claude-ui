import type { ViewDef } from '../../../../shared/views/view';
import { NOW_COUNTS, NOW_ID } from '../../../rules/now';
import { sectionsOf, type SectionedView } from '../../../rules/sectioned-view';
import { store } from '../../../state/app';
import { prStatusFacts, queryFacts, queryFields } from '../../../state/query-facts';
import { projName, viewableSessions } from '../../../state/views';
import { element } from '../../../ui/dom';
import { onMinute } from '../../../ui/moments';
import type { MountedPanel, PanelHost, PanelView } from '../../contract';
import type { PanelSlot } from '../../layout';
import { optionsOf, type OptionsDecl } from '../../options';
import { DrawnRows, type FlatSection } from '../sessions/drawn';
import { drawFlat, type FlatLead } from '../sessions/flat';
import { markTabs, ROW_SLICES } from '../sessions/rows';
import './panel.css';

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
const DRAWN_FROM = [...new Set([...ROW_SLICES, 'sessions', 'tabs', 'pinned', 'finished', 'pendingDeletes', 'statuses', 'acked', 'setAside', 'kept', 'notes', 'groupState', 'projectNames', 'needsYou', 'needsYouTypes', 'prStatus', 'prNames', 'settings', 'activeProject', 'activeTab', 'views'] as const)];

/** What a section says in place of rows while This project is picked with no project on show. */
const NO_PROJECT = 'No project selected.';

/** The view an entry's `show` names, Now where it names none, as the option's check refuses before a panel mounts. */
const showOf = (slot: PanelSlot): string => {
  const show = optionsOf(slot.entry).show;
  return typeof show === 'string' ? show : NOW_ID;
};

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

  constructor(
    private readonly slot: PanelSlot,
    private readonly host: PanelHost,
  ) {
    this.el.append(this.list);
    host.setViews(VIEWS);
    const stopStore = store.watch(DRAWN_FROM, () => this.draw(), { frame: true });
    // A session crosses into or out of a section with the clock alone, as a set-aside day comes, and a row's time moves.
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
    const shown = this.shown(view.views);
    const sections: FlatSection[] = shown === null ? [] : current === undefined ? noProject(shown.view) : this.sectionsOf(shown, current);
    this.host.setCount(shown?.view.id === NOW_ID ? (sections.find((section) => section.id === NOW_COUNTS)?.rows.length ?? 0) : null);
    if (!this.visible) return;
    drawFlat(this.drawn, this.list, sections, view, this.lead(current));
    markTabs(this.drawn, view);
  }

  /** What was last said of the view `show` names, so the panel's problems are set only when that changes. */
  private said = '';

  /**
   * The view `show` names, while it is in force and on: one without sections as a single section of its rows under no heading.
   * None, and its problem said on the panel, while no view in force has that id, or it is switched off; none and nothing said before main has told the views.
   */
  private shown(views: readonly ViewDef[]): { view: SectionedView; flat: boolean } | null {
    const id = showOf(this.slot);
    const found = views.find((one) => one.id === id && one.enabled);
    const problem = views.length > 0 && found === undefined ? `No view has the id "${id}", or it is switched off: Settings → Sessions lists the views.` : '';
    if (problem !== this.said) this.host.setProblems(problem === '' ? [] : [problem]);
    this.said = problem;
    if (found === undefined) return null;
    if (found.sections !== undefined) return { view: found, flat: false };
    const { id: viewId, name, query, order, enabled, sort } = found;
    return { view: { id: viewId, name, query, order, enabled, sections: [{ id: viewId, name, query: '', sort, lines: 'time' }] }, flat: true };
  }

  /** The view's sections as drawn, in the scope `current` names; a view without sections its one section of rows under no heading. */
  private sectionsOf({ view: shown, flat }: { view: SectionedView; flat: boolean }, current: string | null): FlatSection[] {
    const view = store.get();
    return sectionsOf(shown, viewableSessions(view), queryFields(view), queryFacts(view, Date.now(), current), prStatusFacts(view))
      .filter((section) => !section.inProject || current !== null)
      .map((section) => ({
        id: section.id,
        heading: flat ? null : { name: section.name, count: section.rows.length, note: section.note ?? (section.rows.length === 0 ? (section.empty ?? null) : null) },
        rows: section.rows,
        lines: section.lines,
        hides: section.hides,
        ...(section.folds ? { fold: { folded: this.folded.has(section.id), toggle: () => this.toggle(section.id) } } : {}),
      }));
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
