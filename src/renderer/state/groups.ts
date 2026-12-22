import type { GroupState } from '../../shared/types';
import { store } from './app';

/**
 * The writes of the pieces of work both surfaces make: the session list's menus, and the terminal area filing a fork or a cleared session's successor in the work it goes on from.
 * Every mutation goes through the main process and hands back the whole state, so the renderer never second-guesses what changed — it swaps its copy, and the list and the tab bar follow the store.
 */

function applyGroupState(next: GroupState): void {
  store.set({ groupState: next });
}

/** File a session that goes on from another, a `/clear`'s successor or a fork, in the other's piece of work (`carriedOver`, src/shared/sessions/parents.ts). */
export async function carryOver(from: string, to: string): Promise<void> {
  applyGroupState(await window.claudeUi.carryOver(from, to));
}

export async function makeParent(id: string): Promise<void> {
  applyGroupState(await window.claudeUi.makeParent(id));
}

export async function removeAsParent(id: string): Promise<void> {
  applyGroupState(await window.claudeUi.removeAsParent(id));
}

export async function attachToParent(ids: readonly string[], parentId: string): Promise<void> {
  applyGroupState(await window.claudeUi.attachToParent([...ids], parentId));
}

export async function detachFromParent(ids: readonly string[]): Promise<void> {
  applyGroupState(await window.claudeUi.detachFromParent([...ids]));
}
