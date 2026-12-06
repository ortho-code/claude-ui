import type { Link } from '../../shared/links/link';
import type { SessionSummary } from '../../shared/types';
import type { View } from '../state/app';

/** What a kind's reading may read of the store. */
export type ReadingView = View<'prStatus' | 'prNames' | 'settings' | 'needsYouTypes' | 'pluginLinks'>;

/** How a kind's links are drawn: a mark on a session's row that counts them and lists them on a press, an item in its menu, and a pill writing its `has:` term. */
export interface LinkDrawing {
  /** The mark's classes, which its look in the stylesheets and the window's checks go by, and its icon. */
  className: string;
  icon: string;
  /** "PR" and "PRs", as the mark's tooltip counts them, and what the mark says of them: "linked to this session". */
  one: string;
  many: string;
  how: string;
  /** The menu's item that lists them: "PRs", which the menu counts, "PRs (2)". */
  menu: string;
  /** The filters' pill, its words and its tooltip; absent, the kind has no pill. */
  pill?: { words: string; tooltip: string };
  /** Whether a row's tooltip names each link with what the list says of it. */
  inTooltip: boolean;
  /** The ink classes of a session's mark from its links of this kind, and what set them, said in its tooltip; absent, the mark is the count alone. */
  rollUp?(session: SessionSummary, view: ReadingView): { classes: readonly string[]; says: string | null };
  /** A link's dot in a list of `session`'s links, its classes; absent, no dot. */
  dot?(link: Link, view: ReadingView, session: SessionSummary): string;
}

/**
 * A kind of link as the window reads and draws it, given beside its `LinkKind` by whatever starts the window (src/kinds/in-window.ts).
 * The window's own code reads and draws links only through these, and never imports a kind.
 */
export interface LinkReading {
  /** The id of the kind it reads (`LinkKind.id`). */
  kind: string;
  /**
   * A session's links of this kind, as the store says of them now.
   * With `drawn`, each with what a list says of it (`Link.details`); a query, which reads every session's links on every key, asks without, since it never shows them.
   */
  read(session: SessionSummary, view: ReadingView, drawn?: boolean): Link[];
  /** What the kind's own query fields ask beyond its links (`QueryFacts.kindFacts`). */
  facts?(view: ReadingView): unknown;
  /** Why a section whose query reads this kind's state cannot answer for `offered`, the sessions the view looks at; null while it can. */
  cannotAnswer?(offered: readonly SessionSummary[], view: ReadingView): string | null;
  drawing: LinkDrawing;
}

let registered: readonly LinkReading[] | null = null;

/** The window's readings of the kinds of link, from now on. */
export function registerReadings(readings: readonly LinkReading[]): void {
  registered = readings;
}

/** The readings given at start-up; throws while `registerReadings` was never called, as `linkKinds` does. */
export function linkReadings(): readonly LinkReading[] {
  if (registered === null) throw new Error('No readings of links were registered: the window has to call registerReadings before anything reads them.');
  return registered;
}
