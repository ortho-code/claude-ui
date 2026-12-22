import { ipcMain } from 'electron';
import type { NeedsYou, SettledBy, SettledNeedsYou } from '../../shared/types';
import { markedWithHistory, resolvedNeedsYou, restoredNeedsYou, settledNeedsYou, settledOfType, settledTypes } from '../../shared/status/session-marks';
import { needsYouUsage } from '../logs/usage';
import { readMeta, serialize, update } from '../sessions/meta-store';

/** The sessions marked as needing you; see `needsYou`. */
export function getNeedsYou(): Promise<Record<string, NeedsYou[]>> {
  return serialize(async () => (await readMeta()).needsYou);
}

/** Mark sessions as needing you for `reasons`, each beside a session's other reasons and replacing one of its kind, which goes to its history (`markedWithHistory`). */
export function markNeedsYou(ids: string[], reasons: NeedsYou[]): Promise<void> {
  return update('markNeedsYou', (meta, usage) => {
    const before = meta.needsYou;
    Object.assign(meta, markedWithHistory(meta, ids, reasons, Date.now()));
    usage.push(...needsYouUsage(before, meta.needsYou, { by: 'replaced' }));
  });
}

/** Take a session's needs-you mark off, whether or not it had one, its reasons going to its history as settled by `by` (`settledNeedsYou`). */
export function clearNeedsYou(id: string, by: SettledBy): Promise<void> {
  return update('clearNeedsYou', (meta, usage) => {
    const before = meta.needsYou;
    Object.assign(meta, settledNeedsYou(meta, id, by, Date.now()));
    usage.push(...needsYouUsage(before, meta.needsYou, { by }));
  });
}

/** Put a session's reasons back as they were, as Undo of a close or a finish does, and take them back off its history (`restoredNeedsYou`). */
export function restoreNeedsYou(id: string, reasons: NeedsYou[]): Promise<void> {
  return update('restoreNeedsYou', (meta, usage) => {
    const before = meta.needsYou;
    Object.assign(meta, restoredNeedsYou(meta, id, reasons));
    usage.push(...needsYouUsage(before, meta.needsYou, { by: 'replaced', came: 'restored' }));
  });
}

/** Take every session's reasons of `types` off, each into its history as settled `off` (`settledTypes`): the types were switched off. */
export function settleNeedsYouTypes(types: string[]): Promise<void> {
  return update('settleNeedsYouTypes', (meta, usage) => {
    const before = meta.needsYou;
    Object.assign(meta, settledTypes(meta, types, Date.now()));
    usage.push(...needsYouUsage(before, meta.needsYou, { by: 'off' }));
  });
}

/** Take each session's `resolved` reasons off, each into its history as settled `resolved` (`resolvedNeedsYou`): GitHub took back what they were marked for. */
export function resolveNeedsYou(resolved: Record<string, NeedsYou[]>): Promise<void> {
  return update('resolveNeedsYou', (meta, usage) => {
    const before = meta.needsYou;
    Object.assign(meta, resolvedNeedsYou(meta, resolved, Date.now()));
    usage.push(...needsYouUsage(before, meta.needsYou, { by: 'resolved' }));
  });
}

/** Take the reasons of `type` off `ids`, each into its history as settled by `by` (`settledOfType`): a plugin settling its own reasons. */
export function settleNeedsYouOf(ids: string[], type: string, by: SettledBy): Promise<void> {
  return update('settleNeedsYouOf', (meta, usage) => {
    const before = meta.needsYou;
    Object.assign(meta, settledOfType(meta, ids, type, by, Date.now()));
    usage.push(...needsYouUsage(before, meta.needsYou, { by }));
  });
}

/** Each session's history of settled reasons; see `needsYouHistory`. */
export function getNeedsYouHistory(): Promise<Record<string, SettledNeedsYou[]>> {
  return serialize(async () => (await readMeta()).needsYouHistory);
}

/** The window's reads and writes of the needs-you marks. */
export function registerMarksIpc(): void {
  ipcMain.handle('meta:getNeedsYou', () => getNeedsYou());
  ipcMain.on('meta:settleNeedsYouTypes', (_event, types: string[]) => {
    void settleNeedsYouTypes(types);
  });
  ipcMain.on('meta:resolveNeedsYou', (_event, resolved: Record<string, NeedsYou[]>) => {
    void resolveNeedsYou(resolved);
  });
  ipcMain.on('meta:settleNeedsYouOf', (_event, ids: string[], type: string, by: SettledBy) => {
    void settleNeedsYouOf(ids, type, by);
  });
  ipcMain.on('meta:markNeedsYou', (_event, ids: string[], reasons: NeedsYou[]) => {
    void markNeedsYou(ids, reasons);
  });
  ipcMain.on('meta:clearNeedsYou', (_event, id: string, by: SettledBy) => {
    void clearNeedsYou(id, by);
  });
  ipcMain.on('meta:restoreNeedsYou', (_event, id: string, reasons: NeedsYou[]) => {
    void restoreNeedsYou(id, reasons);
  });
}
