import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { SessionRead } from './session-links';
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
 * Each session as the last run handed it, its PRs and what only GitHub can name: a run is handed only the sessions whose records changed, and asks GitHub of every session's.
 * `handed` replaces what is kept of the sessions it holds, all of them where the run was handed every session.
 */
export function sessionsNow(data: string, handed: ReadonlyMap<string, SessionRead>, full: boolean): Map<string, SessionRead> {
  let kept: Record<string, SessionRead> = {};
  if (!full) {
    try {
      kept = JSON.parse(readFileSync(path.join(data, SESSIONS_FILE), 'utf8')) as Record<string, SessionRead>;
    } catch {
      kept = {};
    }
  }
  const sessions = new Map(Object.entries(kept));
  for (const [session, read] of handed) sessions.set(session, read);
  writeFileSync(path.join(data, SESSIONS_FILE), JSON.stringify(Object.fromEntries(sessions)));
  return sessions;
}

const FOUND_FILE = 'found.json';

/**
 * What finding settled, by `findKey`: the page of the PR each one became, or that it is no PR, so it is not asked again.
 * And the pages of the PRs found for each session, kept for good, since a found PR stays the session's even once a later command of the same branch, id or number replaces the one it was found for.
 */
export interface Found {
  settled: Map<string, string>;
  linked: Map<string, string[]>;
}

export function readFound(data: string): Found {
  try {
    const json = JSON.parse(readFileSync(path.join(data, FOUND_FILE), 'utf8')) as { settled?: Record<string, string>; linked?: Record<string, string[]> };
    return { settled: new Map(Object.entries(json.settled ?? {})), linked: new Map(Object.entries(json.linked ?? {})) };
  } catch {
    return { settled: new Map(), linked: new Map() };
  }
}

/** Keep `found` in `data`, the linked PRs of the sessions in `keep` alone, so a session no longer listed is forgotten. */
export function writeFound(data: string, found: Found, keep: ReadonlySet<string>): void {
  const linked = [...found.linked].filter(([session]) => keep.has(session));
  writeFileSync(path.join(data, FOUND_FILE), JSON.stringify({ settled: Object.fromEntries(found.settled), linked: Object.fromEntries(linked) }));
}
