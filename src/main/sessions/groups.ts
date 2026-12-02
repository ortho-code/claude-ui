import { ipcMain } from 'electron';
import { randomUUID } from 'node:crypto';
import type { GroupState, OrderMove } from '../../shared/types';
import { createdGroup, movedGroup, movedProject, regrouped, renamedGroup, seededOrder, withoutGroup } from '../../shared/sessions/grouping';
import { attachedToParent, carriedOver, detachedFromParent, madeParent, removedAsParent } from '../../shared/sessions/parents';
import { withText } from '../../shared/helpers/text';
import { readMeta, serialize, update, writeAudited, type Meta } from './meta-store';

export function getProjectNames(): Promise<Record<string, string>> {
  return serialize(async () => (await readMeta()).projectNames);
}

// Set a project's display-name override (blank clears it, reverting to the folder name).
export function setProjectName(repoRoot: string, name: string): Promise<Record<string, string>> {
  return update('setProjectName', (meta) => {
    meta.projectNames = withText(meta.projectNames, repoRoot, name);
    return meta.projectNames;
  });
}

// A group is a user-made sub-section inside one project.
// Membership is one group per session, so `groupOf` alone is the whole truth: a session cannot be in two groups by construction.
// A parent and its children are held here too, since a child is always in its parent's group.
// Every mutation returns the WHOLE state, since the registry, the membership and the pieces of work only make sense together.

function groupState(meta: Meta): GroupState {
  return { groups: meta.groups, groupOf: meta.groupOf, parents: meta.parents, parentOf: meta.parentOf };
}

export function getProjectOrder(): Promise<string[]> {
  return serialize(async () => (await readMeta()).projectOrder);
}

/**
 * Give every root a slot and return the order (`seededOrder`, src/shared/sessions/grouping.ts, which the window's checks answer with too).
 * An EMPTY order is seeded from `roots` exactly as given (the caller passes them in the order they already appear, so the run that introduced this changed nothing on screen); an existing order gets unknown roots at the FRONT, so a project that shows up later is somewhere you'll see it.
 * One rule: every root in front of an empty order is the roots as given.
 *
 * Absent roots are NOT pruned.
 * A root is absent once no listed session resolves to it, such as when its sessions were all deleted (finished ones are still listed: the caller seeds from the raw listing), and forgetting its slot would make it leap to the top when a session appears there again — the opposite of the stable order this exists to provide.
 */
export function seedProjectOrder(roots: string[]): Promise<string[]> {
  return serialize(async () => {
    const meta = await readMeta();
    const seeded = seededOrder(meta.projectOrder, roots);
    if (!seeded) return meta.projectOrder; // nothing new: no write at all
    meta.projectOrder = seeded;
    await writeAudited('seedProjectOrder', meta);
    return meta.projectOrder;
  });
}

// Reorder one project among the ones on screen (`shown`, the window's to say); a move that goes nowhere writes nothing.
export function moveProject(repoRoot: string, move: OrderMove, shown: string[]): Promise<string[]> {
  return serialize(async () => {
    const meta = await readMeta();
    const moved = movedProject(meta.projectOrder, repoRoot, move, shown);
    if (!moved) return meta.projectOrder;
    meta.projectOrder = moved;
    await writeAudited('moveProject', meta);
    return meta.projectOrder;
  });
}

export function getGroupState(): Promise<GroupState> {
  return serialize(async () => groupState(await readMeta()));
}

/** A group change applied: the rule's new state kept, and handed back. */
function setGroupState(meta: Meta, next: GroupState): GroupState {
  meta.groups = next.groups;
  meta.groupOf = next.groupOf;
  meta.parents = next.parents;
  meta.parentOf = next.parentOf;
  return groupState(meta);
}

// The rules for each change are in src/shared/sessions/grouping.ts.
export function createGroup(name: string, repoRoot: string | null, sessionId?: string): Promise<GroupState> {
  return update('createGroup', (meta) => setGroupState(meta, createdGroup(groupState(meta), randomUUID(), name, repoRoot, sessionId)));
}

export function renameGroup(id: string, name: string): Promise<GroupState> {
  return update('renameGroup', (meta) => setGroupState(meta, renamedGroup(groupState(meta), id, name)));
}

export function deleteGroup(id: string): Promise<GroupState> {
  return update('deleteGroup', (meta) => setGroupState(meta, withoutGroup(groupState(meta), id)));
}

export function moveGroup(id: string, move: OrderMove): Promise<GroupState> {
  return update('moveGroup', (meta) => setGroupState(meta, movedGroup(groupState(meta), id, move)));
}

/** Move sessions into a group, or out of any group with a null `groupId`, in one write, each piece of work kept whole (`regrouped`). */
export function moveSessionsToGroup(sessionIds: string[], groupId: string | null): Promise<GroupState> {
  return update('moveSessionsToGroup', (meta) => setGroupState(meta, regrouped(groupState(meta), sessionIds, groupId)));
}

// The rules for each change to a piece of work are in src/shared/sessions/parents.ts.
export function makeParent(id: string): Promise<GroupState> {
  return update('makeParent', (meta) => setGroupState(meta, madeParent(groupState(meta), id)));
}

export function removeAsParent(id: string): Promise<GroupState> {
  return update('removeAsParent', (meta) => setGroupState(meta, removedAsParent(groupState(meta), id)));
}

export function attachToParent(sessionIds: string[], parentId: string): Promise<GroupState> {
  return update('attachToParent', (meta) => setGroupState(meta, attachedToParent(groupState(meta), sessionIds, parentId)));
}

export function detachFromParent(sessionIds: string[]): Promise<GroupState> {
  return update('detachFromParent', (meta) => setGroupState(meta, detachedFromParent(groupState(meta), sessionIds)));
}

/** File a session that goes on from another, a `/clear`'s successor or a fork, where the other's work is. */
export function carryOver(from: string, to: string): Promise<GroupState> {
  return update('carryOver', (meta) => setGroupState(meta, carriedOver(groupState(meta), from, to)));
}

/** The window's reads and writes of the projects' names and order, and of the groups. */
export function registerGroupsIpc(): void {
  ipcMain.handle('meta:getProjectNames', () => getProjectNames());
  ipcMain.handle('meta:setProjectName', (_event, repoRoot: string, name: string) => setProjectName(repoRoot, name));
  ipcMain.handle('meta:getGroupState', () => getGroupState());
  ipcMain.handle('meta:createGroup', (_event, name: string, repoRoot: string | null, sessionId?: string) =>
    createGroup(name, repoRoot, sessionId),
  );
  ipcMain.handle('meta:renameGroup', (_event, id: string, name: string) => renameGroup(id, name));
  ipcMain.handle('meta:deleteGroup', (_event, id: string) => deleteGroup(id));
  ipcMain.handle('meta:moveGroup', (_event, id: string, move: OrderMove) => moveGroup(id, move));
  ipcMain.handle('meta:getProjectOrder', () => getProjectOrder());
  ipcMain.handle('meta:seedProjectOrder', (_event, roots: string[]) => seedProjectOrder(roots));
  ipcMain.handle('meta:moveProject', (_event, repoRoot: string, move: OrderMove, shown: string[]) => moveProject(repoRoot, move, shown));
  ipcMain.handle('meta:moveSessionsToGroup', (_event, sessionIds: string[], groupId: string | null) =>
    moveSessionsToGroup(sessionIds, groupId),
  );
  ipcMain.handle('meta:makeParent', (_event, id: string) => makeParent(id));
  ipcMain.handle('meta:removeAsParent', (_event, id: string) => removeAsParent(id));
  ipcMain.handle('meta:attachToParent', (_event, sessionIds: string[], parentId: string) => attachToParent(sessionIds, parentId));
  ipcMain.handle('meta:detachFromParent', (_event, sessionIds: string[]) => detachFromParent(sessionIds));
  ipcMain.handle('meta:carryOver', (_event, from: string, to: string) => carryOver(from, to));
}
