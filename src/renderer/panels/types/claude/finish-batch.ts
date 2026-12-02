/**
 * A PARENT'S FINISH AS ONE ACT: the sessions a finish of a parent's work takes, held together until every one of them is written, so its toast comes once, with one Undo for all of it (decided 2026-12-02).
 * Those without a running claude are written at once and leave the list then; each whose claude was asked to leave is written at its exit (closing.ts).
 * One whose finish is called off, or whose write fails, leaves the batch, and the toast comes once the rest are done.
 */

/** What a batch has written so far, and who it still waits for. */
interface Batch<M, R> {
  pending: Set<string>;
  marks: M[];
  removed: R[];
}

/** The batches of finishes, each raising its one toast with `offer` once the last of it is written, by what the caller writes for a session (`M`) and the tabs a finish removed (`R`). */
export function finishBatches<M, R>(offer: (marks: readonly M[], removed: readonly R[]) => void): {
  start: (keys: readonly string[]) => void;
  settle: (keys: readonly string[], marks: readonly M[], removed: readonly R[]) => boolean;
  leave: (key: string) => void;
} {
  const batchOf = new Map<string, Batch<M, R>>();
  return {
    /** Hold `keys` together as one finish, from now until each is written or leaves. */
    start: (keys) => {
      const batch: Batch<M, R> = { pending: new Set(keys), marks: [], removed: [] };
      for (const key of keys) batchOf.set(key, batch);
    },
    /** Sessions written: where they are in a batch, they are added to it, its toast raised once the last is written; answers whether a batch took them, so the caller raises no toast of its own. */
    settle: (keys, marks, removed) => {
      const batch = keys.length > 0 ? batchOf.get(keys[0]!) : undefined;
      if (batch === undefined) return false;
      batch.marks.push(...marks);
      batch.removed.push(...removed);
      for (const key of keys) {
        batch.pending.delete(key);
        batchOf.delete(key);
      }
      if (batch.pending.size === 0) offer(batch.marks, batch.removed);
      return true;
    },
    /**
     * A session that will not be written by its batch, its finish called off or its write refused: the batch stops waiting for it, and raises its toast if it was the last.
     * Raised after what is said about that session in the same moment, such as that its finishing was called off, so the toast left on screen is the one with the Undo.
     */
    leave: (key) => {
      const batch = batchOf.get(key);
      if (batch === undefined) return;
      batch.pending.delete(key);
      batchOf.delete(key);
      if (batch.pending.size === 0 && batch.marks.length > 0) queueMicrotask(() => offer(batch.marks, batch.removed));
    },
  };
}
