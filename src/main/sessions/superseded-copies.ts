import type { SupersededCopy } from '../../shared/types';
import { requestIds } from '../kit';

/** A superseded copy's name: the transcript's, then the moment it was superseded in ms. */
const COPY_NAME = /^(.+)\.jsonl\.superseded-(\d+)$/;

/** The session id and stamp a file name holds when it is a superseded copy, or null. */
export function copyOf(name: string): { id: string; stamp: string } | null {
  const match = COPY_NAME.exec(name);
  return match ? { id: match[1]!, stamp: match[2]! } : null;
}

/**
 * Each superseded copy of the transcript at `current`, oldest first, with how many of its requests the current transcript lacks.
 * `stamps` are the copies' stamps, as `copyOf` reads them from the names beside it.
 */
export async function supersededCopies(current: string, stamps: string[]): Promise<SupersededCopy[]> {
  const now = await requestIds(current);
  return Promise.all(
    [...stamps]
      .sort((a, b) => Number(a) - Number(b))
      .map(async (stamp) => {
        const held = await requestIds(`${current}.superseded-${stamp}`);
        return { stamp, at: Number(stamp), missing: [...held].filter((id) => !now.has(id)).length };
      }),
  );
}
