import { matches } from '../../shared/query/evaluate';
import type { QueryFacts } from '../../shared/query/facts';
import type { FieldRegistry } from '../../shared/query/field';
import { parseQuery, type Query } from '../../shared/query/parse';
import { idleSortLine, sortNamed } from '../../shared/query/sorts';
import type { SessionSummary } from '../../shared/types';
import type { ViewDef, ViewSection } from '../../shared/views/view';
import { entityKey } from './sessions';

/**
 * A VIEW WITH SECTIONS, pure (docs/architecture/session-list.md § Views with sections): sessions sectioned by queries, each section with its own order.
 */

/** A view that has sections. */
export type SectionedView = ViewDef & { sections: readonly ViewSection[] };

/** A section as shown: its rows, under what its definition says, and why it cannot answer, null while it can (`StateNote`). */
export interface ShownSection extends Omit<ViewSection, 'query' | 'sort'> {
  rows: SessionSummary[];
  note: string | null;
}

/** Why a section whose query reads the state of `kind`'s links cannot answer for `offered`, the sessions the view looks at; null while it can. */
export type StateNote = (kind: string, offered: readonly SessionSummary[]) => string | null;

/** The kinds of link whose state any term of `query` reads (`Field.readsStateOf`), negated or not, in the order the terms name them. */
function statesRead(query: Query, fields: FieldRegistry): string[] {
  const kinds = query.parts.flatMap((part) => part.flatMap((term) => (term.field === null ? [] : term.values.flatMap((value) => fields.fields.get(term.field!)?.readsStateOf?.(value) ?? []))));
  return [...new Set(kinds)];
}

/** One of a view's own queries, read; every view is checked as it is read (`viewsOf`, `viewsWithChanges`), so one that does not read here is a mistake in the app, and it throws rather than showing nothing. */
function viewQuery(view: ViewDef, text: string, fields: FieldRegistry): Query {
  const query = parseQuery(text, fields.fields, fields.formerly, fields.out);
  if (query.problems.length > 0) throw new Error(`The ${view.name} view's query "${text}" does not read: ${query.problems.map((problem) => problem.message).join(' ')}`);
  return query;
}

/** The sessions out of `sessions` that meet the view's own query, whichever section takes them, if any. */
export function offeredBy(view: ViewDef, sessions: readonly SessionSummary[], fields: FieldRegistry, facts: QueryFacts): SessionSummary[] {
  const query = viewQuery(view, view.query, fields);
  return sessions.filter((session) => matches(session, query, fields, facts));
}

/** Whether a session is one the view floats to the top of its group (`ViewDef.floats`); none is, for a view without it. */
export function floatsOf(view: ViewDef, fields: FieldRegistry, facts: QueryFacts): (session: SessionSummary) => boolean {
  if (view.floats === undefined) return () => false;
  const query = viewQuery(view, view.floats, fields);
  return (session) => matches(session, query, fields, facts);
}

/**
 * Each section's rows out of `sessions`, a session in the first section whose query holds, each section in its own order; a section with none is still there.
 * A section whose query or the view's names what a plugin not in force adds carries that it holds of no session (decision 0379), with or without `notes`.
 * With `notes`, any other section whose query reads a kind of link's state carries why it cannot answer, the first kind's that cannot, read over every session the view looks at, in a section or not; without, no section does.
 */
export function sectionsOf(view: SectionedView, sessions: readonly SessionSummary[], fields: FieldRegistry, facts: QueryFacts, notes: StateNote | null = null): ShownSection[] {
  const offered = offeredBy(view, sessions, fields, facts);
  const shown = new Set<string>();
  const viewIdle = viewQuery(view, view.query, fields).idle;
  return view.sections.map((section) => {
    const query = viewQuery(view, section.query, fields);
    const order = sortNamed(section.sort);
    const rows = offered.filter((session) => !shown.has(entityKey(session)) && matches(session, query, fields, facts)).sort((a, b) => order(a, b, facts));
    for (const session of rows) shown.add(entityKey(session));
    // What its query, or the view's, names of a plugin not in force comes first, since it is why the section may be missing rows at all.
    const idle = [...viewIdle, ...query.idle][0]?.message ?? idleSortLine(section.sort, fields.out);
    const note = idle ?? (notes === null ? null : statesRead(query, fields).reduce<string | null>((said, kind) => said ?? notes(kind, offered), null));
    return { id: section.id, name: section.name, lines: section.lines, empty: section.empty, inProject: section.inProject, folds: section.folds, hides: section.hides, rows, note };
  });
}
