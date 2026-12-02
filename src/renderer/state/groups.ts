import type { GroupState, SessionSummary } from '../../shared/types';
import { entityKey } from '../rules/sessions';
import { store } from './app';

/**
 * The group and parent writes both surfaces make: the session list's menus, and the terminal area filing a new session, a fork or a cleared session's successor where its work belongs.
 * Every mutation goes through the main process and hands back the whole state, so the renderer never second-guesses what changed — it swaps its copy, and the list and the tab bar, which both draw groups, follow the store.
 */

export function applyGroupState(next: GroupState): void {
  store.set({ groupState: next });
}

/** File sessions in a group, or in none for null, in one write: the one route for it, by the sessions' ids; a parent takes its children, and a child moved without its parent leaves it. */
export async function moveSessionsToGroup(ids: readonly string[], groupId: string | null): Promise<void> {
  applyGroupState(await window.claudeUi.moveSessionsToGroup([...ids], groupId));
}

export async function moveSessionToGroup(session: SessionSummary, groupId: string | null): Promise<void> {
  await moveSessionsToGroup([entityKey(session)], groupId);
}

/** File a session that goes on from another, a `/clear`'s successor or a fork, where the other's work is: its group, and its parent (`carriedOver`, src/shared/sessions/parents.ts). */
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
