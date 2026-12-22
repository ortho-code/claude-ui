import { ipcMain } from 'electron';
import type { GroupState, OrderMove } from '../../shared/types';
import { movedProject, seededOrder } from '../../shared/sessions/grouping';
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

// The pieces of work: each parent and its children, handed whole with every change, since the two only make sense together.
// Groups are a plugin's grouping; the state keeps their place empty, which the window fills from the grouping in force.

function groupState(meta: Meta): GroupState {
  return { groups: [], groupOf: {}, parents: meta.parents, parentOf: meta.parentOf };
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

/** A change to the pieces of work applied: the rule's new state kept, and handed back. */
function setGroupState(meta: Meta, next: GroupState): GroupState {
  meta.parents = next.parents;
  meta.parentOf = next.parentOf;
  return groupState(meta);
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

/** The window's reads and writes of the projects' names and order, and of the pieces of work. */
export function registerGroupsIpc(): void {
  ipcMain.handle('meta:getProjectNames', () => getProjectNames());
  ipcMain.handle('meta:setProjectName', (_event, repoRoot: string, name: string) => setProjectName(repoRoot, name));
  ipcMain.handle('meta:getGroupState', () => getGroupState());
  ipcMain.handle('meta:getProjectOrder', () => getProjectOrder());
  ipcMain.handle('meta:seedProjectOrder', (_event, roots: string[]) => seedProjectOrder(roots));
  ipcMain.handle('meta:moveProject', (_event, repoRoot: string, move: OrderMove, shown: string[]) => moveProject(repoRoot, move, shown));
  ipcMain.handle('meta:makeParent', (_event, id: string) => makeParent(id));
  ipcMain.handle('meta:removeAsParent', (_event, id: string) => removeAsParent(id));
  ipcMain.handle('meta:attachToParent', (_event, sessionIds: string[], parentId: string) => attachToParent(sessionIds, parentId));
  ipcMain.handle('meta:detachFromParent', (_event, sessionIds: string[]) => detachFromParent(sessionIds));
  ipcMain.handle('meta:carryOver', (_event, from: string, to: string) => carryOver(from, to));
}
