import { store, withEntry } from './app';

/**
 * WHERE THE PANELS LOOK FOR A SESSION, when it is not where the session works: picking a checkout from its worktree list (`AppState.picks`).
 */

/** Pick a checkout of a session's list for its panels, by its root, or '' to follow the session again. */
export function pickCheckout(id: string, root: string): void {
  store.set({ picks: withEntry(store.get().picks, id, root || undefined) });
}
