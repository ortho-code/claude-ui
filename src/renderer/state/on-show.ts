import type { SessionSummary } from '../../shared/types';
import type { SessionRun, View } from './app';

/**
 * WHAT THE PANELS SERVE, read from a view handed in rather than from the store, so the run gate a plugin bundles carries no store of its own: the tab on show, and where the panels look for a session.
 * The checkout picked for a session is read here, the one rule for the panels and for the list's tick, so the two cannot disagree.
 */

/** The tab on show, from the token the store keeps. */
export function tabOnShow(view: View<'sessionRuns' | 'onShow'>): SessionRun | null {
  return view.onShow === null ? null : (view.sessionRuns.find((t) => t.token === view.onShow) ?? null);
}

/** The checkout picked from a session's worktree list for its panels (`AppState.picks`), while its list still holds it and it is not gone; '' while the panels follow the session. */
export function pickedFor(session: SessionSummary, view: View<'picks'>): string {
  const picked = view.picks.get(session.id) ?? '';
  return session.checkouts.some(({ root, gone }) => root === picked && !gone) ? picked : '';
}
