import { matches } from '../../shared/query/evaluate';
import type { QueryFacts } from '../../shared/query/facts';
import type { FieldRegistry } from '../../shared/query/field';
import { parseQuery, type Query } from '../../shared/query/parse';
import { SORTS } from '../../shared/query/sorts';
import type { PrStatusRead, SessionSummary } from '../../shared/types';
import type { ViewDef, ViewSection } from '../../shared/views/view';
import { entityKey } from './sessions';

/**
 * A VIEW WITH SECTIONS, pure (docs/architecture/session-list.md § Views with sections): sessions sectioned by queries, each section with its own order.
 */

/** A view that has sections. */
export type SectionedView = ViewDef & { sections: readonly ViewSection[] };

/** A section as shown: its rows, under what its definition says, and why it cannot answer, null while it can (`prStatusNote`). */
export interface ShownSection extends Omit<ViewSection, 'query' | 'sort'> {
  rows: SessionSummary[];
  note: string | null;
}

/** What a note on GitHub's answer reads: its answer, and whether the setting lets the app ask. */
export interface PrStatusFacts {
  prStatus: PrStatusRead;
  prStatusOn: boolean;
}

/**
 * Why a section reading what GitHub says of a PR cannot say which sessions it holds, null while it can, or while no session the view looks at, `offered`, links a PR: PR status off in Settings, GitHub's ask failed, or its first answer not in yet.
 * Said on the section rather than leaving it empty as if nothing held (docs/principles.md, Failures show).
 */
export function prStatusNote(offered: readonly SessionSummary[], pr: PrStatusFacts): string | null {
  if (!offered.some((session) => session.prs.length > 0)) return null;
  if (!pr.prStatusOn) return "PR status is off in Settings, so what GitHub says of these sessions' PRs is not known.";
  if (pr.prStatus.problem !== null) return `GitHub could not be asked: ${pr.prStatus.problem}`;
  if (Object.keys(pr.prStatus.statuses).length === 0) return 'Asking GitHub…';
  return null;
}

/** Whether any term of `query` is answered by what GitHub says of a PR (`Field.readsPrStatus`), negated or not. */
function readsPrStatus(query: Query, fields: FieldRegistry): boolean {
  return query.parts.some((part) => part.some((term) => term.field !== null && term.values.some((value) => fields.fields.get(term.field!)?.readsPrStatus?.(value) === true)));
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

/**
 * Each section's rows out of `sessions`, a session in the first section whose query holds, each section in its own order; a section with none is still there.
 * With `pr`, a section whose query reads what GitHub says of a PR carries why it cannot answer (`prStatusNote`), read over every session the view looks at, in a section or not; without, no section does.
 */
export function sectionsOf(view: SectionedView, sessions: readonly SessionSummary[], fields: FieldRegistry, facts: QueryFacts, pr: PrStatusFacts | null = null): ShownSection[] {
  const offered = offeredBy(view, sessions, fields, facts);
  const shown = new Set<string>();
  return view.sections.map((section) => {
    const query = viewQuery(view, section.query, fields);
    const rows = offered.filter((session) => !shown.has(entityKey(session)) && matches(session, query, fields, facts)).sort((a, b) => SORTS[section.sort](a, b, facts));
    for (const session of rows) shown.add(entityKey(session));
    const note = pr !== null && readsPrStatus(query, fields) ? prStatusNote(offered, pr) : null;
    return { id: section.id, name: section.name, lines: section.lines, empty: section.empty, inProject: section.inProject, folds: section.folds, hides: section.hides, rows, note };
  });
}

/** The view in force with `id` while it is on and has sections; none before main has told the views, or while it is switched off. */
export function sectionedView(views: readonly ViewDef[], id: string): SectionedView | null {
  const found = views.find((view) => view.id === id);
  return found?.enabled && found.sections !== undefined ? found : null;
}
