import type { QueryFacts } from '../../shared/query/facts';
import type { FieldRegistry } from '../../shared/query/field';
import type { SessionSummary } from '../../shared/types';
import { sectionsOf, type PrStatusFacts, type SectionedView, type ShownSection } from './sectioned-view';

/**
 * THE REVIEW, pure (docs/architecture/session-list.md § The review): which sessions it offers, and in which of its two sets.
 * It is queries in the query language, so the review, a query typed by hand and a needs-you type can never disagree about a term.
 * The review itself is a view the app ships, `bundled/views/review.jsonc`, its sets its sections; its numbers of days are written there, and `views` in settings.json changes them.
 * Its own query is what every set shares, so that every act of the bar that decides a row takes it out of the review, Finished, Set aside… and Keep alike, and the review can end; a session with a tab is work in hand, for its tab to decide.
 */

/** The id of the view the Review button opens. */
export const REVIEW_ID = 'review';

/**
 * The review over `sessions`, the ones in scope, by `review`, the Review view in force; a set with none is still there, so its note can say why it is empty, and with no Review view in force there is no set at all.
 * A row reads as it does anywhere else in the list, its set's heading saying why it is there (decided 2026-11-12); Ready to finish says why it cannot answer as any set reading what GitHub says does (`prStatusNote`).
 */
export function reviewSections(review: SectionedView | null, sessions: readonly SessionSummary[], fields: FieldRegistry, facts: QueryFacts, pr: PrStatusFacts): ShownSection[] {
  return review === null ? [] : sectionsOf(review, sessions, fields, facts, pr);
}

/** How many sessions the review offers: what the Review button counts. */
export function reviewCount(sections: readonly ShownSection[]): number {
  return sections.reduce((count, section) => count + section.rows.length, 0);
}
