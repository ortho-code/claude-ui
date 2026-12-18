import { existsSync } from 'node:fs';
import { errorText, log } from '../logs/log';
import { getOpenSessions } from './meta';
import { findTranscript } from './sessions';

/**
 * WHICH SESSIONS ARE GONE FOR GOOD, for everything the app keeps beside a session on someone else's behalf, such as a panel's data, so each store forgets a session by one rule, whatever removed it: the app's own delete, Claude Code's transcript retention (`cleanupPeriodDays`), or a hand.
 * Never by age: a session started long ago may be resumed yesterday.
 */

/** Which of these sessions still exist. */
export type Existing = (ids: string[]) => Promise<Set<string>>;

/** Until main says how to tell, every session exists, so nothing is ever forgotten on a guess. */
let existing: Existing = (ids) => Promise.resolve(new Set(ids));

/** Set by main once it can tell; the tests give their own. */
export function knowWhichSessionsExist(answer: Existing): void {
  existing = answer;
}

/**
 * A session exists while a tab holds it (one that has sent nothing yet has no transcript), or while its transcript is on disk: looked at, not taken from the listing's cache, which can still name a file Claude Code's retention has since removed.
 */
export async function sessionsOnDisk(ids: string[]): Promise<Set<string>> {
  const open = new Set(await getOpenSessions());
  const found = await Promise.all(
    ids.map(async (id) => {
      if (open.has(id)) return true;
      const file = await findTranscript(id);
      return file !== null && existsSync(file);
    }),
  );
  return new Set(ids.filter((_, index) => found[index]));
}

/**
 * Of `ids`, those gone for good, leaving out `keep`, sessions being linked now that have neither a transcript nor a tab yet, which the caller forgets; how many is said in the log under `area` for `file`.
 * Null when it cannot tell, said in the log too: a session forgotten by mistake cannot be had back, so a store that cannot tell keeps everything.
 */
export async function goneOf(ids: readonly string[], keep: readonly string[], area: string, file: string): Promise<string[] | null> {
  const asked = [...new Set(ids)].filter((id) => !keep.includes(id));
  if (asked.length === 0) return [];
  try {
    const alive = await existing(asked);
    const gone = asked.filter((id) => !alive.has(id));
    if (gone.length > 0) log('info', area, `${file}: forgot ${gone.length} ${gone.length === 1 ? 'session that no longer exists' : 'sessions that no longer exist'}`);
    return gone;
  } catch (error) {
    log('warn', area, `${file}: could not tell which sessions still exist (${errorText(error)}), so none were forgotten`);
    return null;
  }
}
