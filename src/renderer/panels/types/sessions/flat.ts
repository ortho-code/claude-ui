import type { SessionSummary } from '../../../../shared/types';
import { setFolded } from '../../../ui/card';
import { placeChildren } from '../../../ui/keyed';
import type { ShownSection } from '../../../rules/sectioned-view';
import { entityKey } from '../../../rules/sessions';
import { store, type View } from '../../../state/app';
import { visibleSessions } from '../../../state/views';
import { whereOf } from './describe';
import type { DrawnRows, FlatSection } from './drawn';
import { createFlatSection } from './headings';
import { placeRows } from './placing';
import { drawRow, updateRow, type FlatLine, type RowView } from './rows';

/** Where a row sits, as its line leads with it, for a session as the store has it then; null where nothing above it needs saying. */
export type FlatLead = (shown: SessionSummary, section: FlatSection) => string | null;

/** A heading's caret and what it says to assistive tech: turned as its section is folded, or hidden for a section that does not fold. */
function showFold(heading: HTMLElement, caret: HTMLElement, fold: FlatSection['fold']): void {
  caret.hidden = fold === undefined;
  heading.classList.toggle('folds', fold !== undefined);
  if (fold === undefined) {
    heading.removeAttribute('aria-expanded');
    return;
  }
  setFolded(caret, fold.folded);
  heading.setAttribute('aria-expanded', String(!fold.folded));
}

/**
 * A view's sections as drawn (`drawFlat`): each under a heading of its name and its count, saying why it cannot answer (`ShownSection.note`) or, empty, what it says then; a section that folds with its fold from `folded`, a press on its heading handed to `toggle`.
 * One mapping for every list that draws a view's sections, the sidebar's and a `session-view` panel's.
 */
export function sectionsDrawn(sections: readonly ShownSection[], folded: ReadonlySet<string>, toggle: (id: string) => void): FlatSection[] {
  return sections.map((section) => ({
    id: section.id,
    heading: { name: section.name, count: section.rows.length, note: section.note ?? (section.rows.length === 0 ? (section.empty ?? null) : null) },
    rows: section.rows,
    lines: section.lines,
    hides: section.hides,
    ...(section.folds ? { fold: { folded: folded.has(section.id), toggle: () => toggle(section.id) } } : {}),
  }));
}

/** Where a row sits in the sidebar's list drawn flat: its group, and in All its project (`whereOf`). */
export const sidebarLead: FlatLead = (shown) => whereOf(shown, store.get());

/** Where a row sits among what is ticked, whatever project is on show: its project and its group, as in All. */
export const tickedLead: FlatLead = (shown) => whereOf(shown, { ...store.get(), activeProject: null });

/**
 * Rows drawn flat into `into`, in place of what it held: each section a heading over its rows where it has one, its rows `drawn`'s own, in the order given, each led by where it sits (`lead`), then what its section says a row shows (`updateRow`).
 * A row a draw leaves out is kept off the page while its session is in the listing, so a draw that brings it back does not build it again.
 */
export function drawFlat(drawn: DrawnRows, into: HTMLElement, sections: readonly FlatSection[], view: RowView & View<'sessions'>, lead: FlatLead): void {
  drawn.dots.clear();
  drawn.tabMarks.clear();
  drawn.current.clear();
  for (const s of visibleSessions(view)) drawn.current.set(entityKey(s), s);
  const placed = sections.map((section) => {
    const els = drawn.flat.draw(section.id, () => createFlatSection(section.heading !== null, drawn.sidebar));
    if (els.heading && section.heading) {
      els.heading.label.textContent = section.heading.name;
      els.heading.count.textContent = String(section.heading.count);
      els.heading.note.textContent = section.heading.note ?? '';
      els.heading.note.hidden = section.heading.note === null;
      showFold(els.heading.heading, els.heading.caret, section.fold);
    }
    els.onFold = section.fold?.toggle ?? null;
    // Where it sits, worked out again at each tick from the store as it then is.
    const line: FlatLine = { lead: (shown) => lead(shown, section), lines: section.lines, hides: section.hides ?? [] };
    const rows = (section.fold?.folded ? [] : section.rows).map((session) => {
      const row = drawRow(drawn, entityKey(session));
      updateRow(drawn, row, session, view, line);
      row.classList.remove('after-groups');
      return row;
    });
    placeRows(els.rows, rows);
    return els.section;
  });
  placeChildren(into, placed);
  drawn.flat.sweep();
  drawn.rows.sweep((key) => drawn.current.has(key));
}
