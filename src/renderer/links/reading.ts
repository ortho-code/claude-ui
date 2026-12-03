import type { Link } from '../../shared/links/link';
import type { SessionSummary } from '../../shared/types';
import type { View } from '../state/app';

/** What a kind's reading may read of the store. */
export type ReadingView = View<'prStatus' | 'prNames' | 'settings'>;

/**
 * A kind of link as the window reads it, given beside its `LinkKind` by whatever starts the window (src/kinds/window.ts).
 * The window's own code reads links only through these, and never imports a kind.
 */
export interface LinkReading {
  /** The id of the kind it reads (`LinkKind.id`). */
  kind: string;
  /** A session's links of this kind, as the store says of them now. */
  read(session: SessionSummary, view: ReadingView): Link[];
  /** What the kind's own query fields ask beyond its links (`QueryFacts.kindFacts`). */
  facts?(view: ReadingView): unknown;
  /** Why a section whose query reads this kind's state cannot answer for `offered`, the sessions the view looks at; null while it can. */
  cannotAnswer?(offered: readonly SessionSummary[], view: ReadingView): string | null;
}

let registered: readonly LinkReading[] | null = null;

/** The window's readings of the kinds of link, from now on. */
export function registerReadings(readings: readonly LinkReading[]): void {
  registered = readings;
}

/** The readings given at start-up; throws where none were given, as `linkKinds` does. */
export function linkReadings(): readonly LinkReading[] {
  if (registered === null) throw new Error('No readings of links were registered: the window has to call registerReadings before anything reads them.');
  return registered;
}
