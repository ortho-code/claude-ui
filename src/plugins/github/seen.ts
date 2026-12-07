import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Pr } from './prs';
import type { Status } from './status';

/**
 * What GitHub last said of each PR, by key, kept in the plugin's data folder between runs: which PRs are merged and need no asking, what a PR was called and by whom while GitHub cannot be asked, and a conflict GitHub is still working out after a push.
 */

const FILE = 'seen.json';

/** What was last seen, from `data`; none before the first run, or for a file that does not read. */
export function readSeen(data: string): Map<string, Status> {
  try {
    const json: unknown = JSON.parse(readFileSync(path.join(data, FILE), 'utf8'));
    return typeof json === 'object' && json !== null && !Array.isArray(json) ? new Map(Object.entries(json as Record<string, Status>)) : new Map<string, Status>();
  } catch {
    return new Map();
  }
}

/** Keep `seen` in `data`, the keys of `keep` alone, so a PR no session links any more is forgotten. */
export function writeSeen(data: string, seen: ReadonlyMap<string, Status>, keep: ReadonlySet<string>): void {
  writeFileSync(path.join(data, FILE), JSON.stringify(Object.fromEntries([...seen].filter(([key]) => keep.has(key)))));
}

const SESSIONS_FILE = 'sessions.json';

/**
 * Each session's PRs, as the last run handed that session: a run is handed only the sessions whose records changed, and asks GitHub of every session's PRs.
 * `handed` replaces what is kept of the sessions it holds, all of them where the run was handed every session.
 */
export function sessionsNow(data: string, handed: ReadonlyMap<string, Pr[]>, full: boolean): Map<string, Pr[]> {
  let kept: Record<string, Pr[]> = {};
  if (!full) {
    try {
      kept = JSON.parse(readFileSync(path.join(data, SESSIONS_FILE), 'utf8')) as Record<string, Pr[]>;
    } catch {
      kept = {};
    }
  }
  const sessions = new Map(Object.entries(kept));
  for (const [session, prs] of handed) sessions.set(session, prs);
  writeFileSync(path.join(data, SESSIONS_FILE), JSON.stringify(Object.fromEntries(sessions)));
  return sessions;
}
