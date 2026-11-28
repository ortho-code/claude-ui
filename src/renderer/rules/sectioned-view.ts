import { matches } from '../../shared/query/evaluate';
import type { QueryFacts } from '../../shared/query/facts';
import type { FieldRegistry } from '../../shared/query/field';
import { parseQuery, type Query } from '../../shared/query/parse';
import { SORTS } from '../../shared/query/sorts';
import type { SessionSummary } from '../../shared/types';
import type { ViewDef, ViewSection } from '../../shared/views/view';
import { entityKey } from './sessions';

/**
 * A VIEW WITH SECTIONS, pure (docs/architecture/session-list.md § Views with sections): sessions sectioned by queries, each section with its own order.
 */

/** A view that has sections. */
export type SectionedView = ViewDef & { sections: readonly ViewSection[] };

/** A section as shown: its rows, under what its definition says. */
export interface ShownSection extends Omit<ViewSection, 'query' | 'sort'> {
  rows: SessionSummary[];
}

/** One of a view's own queries, read; every view is checked as it is read (`viewsOf`, `viewsWithChanges`), so one that does not read here is a mistake in the app, and it throws rather than showing nothing. */
function viewQuery(view: ViewDef, text: string, fields: FieldRegistry): Query {
  const query = parseQuery(text, fields.fields);
  if (query.problems.length > 0) throw new Error(`The ${view.name} view's query "${text}" does not read: ${query.problems.map((problem) => problem.message).join(' ')}`);
  return query;
}

/** The sessions out of `sessions` that meet the view's own query, whichever section takes them, if any. */
export function offeredBy(view: ViewDef, sessions: readonly SessionSummary[], fields: FieldRegistry, facts: QueryFacts): SessionSummary[] {
  const query = viewQuery(view, view.query, fields);
  return sessions.filter((session) => matches(session, query, fields, facts));
}

/** Each section's rows out of `sessions`, a session in the first section whose query holds, each section in its own order; a section with none is still there. */
export function sectionsOf(view: SectionedView, sessions: readonly SessionSummary[], fields: FieldRegistry, facts: QueryFacts): ShownSection[] {
  return sectioned(view, offeredBy(view, sessions, fields, facts), fields, facts);
}

/** `sectionsOf` over sessions already known to meet the view's own query (`offeredBy`). */
export function sectioned(view: SectionedView, offered: readonly SessionSummary[], fields: FieldRegistry, facts: QueryFacts): ShownSection[] {
  const shown = new Set<string>();
  return view.sections.map((section) => {
    const query = viewQuery(view, section.query, fields);
    const rows = offered.filter((session) => !shown.has(entityKey(session)) && matches(session, query, fields, facts)).sort((a, b) => SORTS[section.sort](a, b, facts));
    for (const session of rows) shown.add(entityKey(session));
    return { id: section.id, name: section.name, lines: section.lines, empty: section.empty, inProject: section.inProject, folds: section.folds, hides: section.hides, rows };
  });
}

/** The view in force with `id` while it is on and has sections; none before main has told the views, or while it is switched off. */
export function sectionedView(views: readonly ViewDef[], id: string): SectionedView | null {
  const found = views.find((view) => view.id === id);
  return found?.enabled && found.sections !== undefined ? found : null;
}
