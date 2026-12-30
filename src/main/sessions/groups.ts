import type { OrderMove } from '@ortho-code/claude-ui-plugin-kit';
import { ipcMain } from 'electron';
import { movedProject, seededOrder } from '../../shared/sessions/grouping';
import { withText } from '../../shared/helpers/text';
import { readMeta, serialize, update, writeAudited } from './meta-store';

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

/** The window's reads and writes of the projects' names and order. */
export function registerGroupsIpc(): void {
  ipcMain.handle('meta:getProjectNames', () => getProjectNames());
  ipcMain.handle('meta:setProjectName', (_event, repoRoot: string, name: string) => setProjectName(repoRoot, name));
  ipcMain.handle('meta:getProjectOrder', () => getProjectOrder());
  ipcMain.handle('meta:seedProjectOrder', (_event, roots: string[]) => seedProjectOrder(roots));
  ipcMain.handle('meta:moveProject', (_event, repoRoot: string, move: OrderMove, shown: string[]) => moveProject(repoRoot, move, shown));
}
