import { createHash } from 'node:crypto';
import { PLUGIN_VERSION, type HandedRecord, type RecordsFile } from '../../shared/plugins/contract';
import type { StoredLink } from '../../shared/plugins/stored-link';

/** The `version` of a plugin's links file (links-store.ts) that this build reads and writes. */
export const LINKS_VERSION = 1;

/** A plugin's links as the app keeps them, with what each session was last handed. */
export interface LinksFile {
  version: typeof LINKS_VERSION;
  /** What the plugin was when it last ran well: a different one hands it every session again. */
  revision: string;
  /** Per session, a hash of the records it was last handed: a session whose records hash otherwise is handed again. */
  delivered: Record<string, string>;
  /** Per session, its links as the last good run that named it printed them. */
  sessions: Record<string, StoredLink[]>;
}

export const emptyLinks = (): LinksFile => ({ version: LINKS_VERSION, revision: '', delivered: {}, sessions: {} });

/**
 * What a plugin's run is handed, and what its output leaves stored: pure, so each rule is tested on its own.
 * A plugin that reads records is handed the sessions whose records changed since its last good run, each with all its records, and every session when it has none yet or has changed since; one that reads none is handed every session, every run.
 * A session its output names has its links replaced; one it does not name keeps them, unless the run was handed every session.
 */

/** Each listed session's records, per plugin, as the listing read them. */
export type ListedRecords = ReadonlyMap<string, Record<string, HandedRecord[]>>;

/** What one run of a plugin is handed, and the hash of each handed session's records, to store once the run went well. */
export interface Delivery {
  file: RecordsFile;
  hashes: Record<string, string>;
}

const hashOf = (records: readonly HandedRecord[]): string => createHash('sha1').update(JSON.stringify(records)).digest('hex');

/**
 * What a run of plugin `name` is handed now.
 * Null when it reads records, nothing changed since it was last handed them, and nothing but a change asked for the run; `forced` hands it the changed sessions, none perhaps, all the same, as its interval does.
 * `listed` is null before the first listing, when no session is known yet.
 */
export function deliveryFor(name: string, readsRecords: boolean, revision: string, stored: LinksFile, listed: ListedRecords | null, forced: boolean): Delivery | null {
  const full = !readsRecords || stored.revision !== revision;
  const sessions: Record<string, HandedRecord[]> = {};
  const hashes: Record<string, string> = {};
  for (const [id, byPlugin] of listed ?? []) {
    const records = readsRecords ? (byPlugin[name] ?? []) : [];
    const hash = hashOf(records);
    if (!full && stored.delivered[id] === hash) continue;
    sessions[id] = records;
    hashes[id] = hash;
  }
  if (!full && !forced && Object.keys(sessions).length === 0) return null;
  return { file: { version: PLUGIN_VERSION, full, sessions }, hashes };
}

/**
 * What is stored after a good run: its output over what was there, the hashes of what it was handed, and its revision; a session the listing no longer has is dropped.
 * `listed` null keeps every session, since none is known to be gone.
 * Returns the sessions the output named that the listing does not have, which are left out.
 */
export function afterRun(stored: LinksFile, delivery: Delivery, output: Record<string, StoredLink[]>, revision: string, readsRecords: boolean, listed: ListedRecords | null): { next: LinksFile; unknown: string[] } {
  const known = (id: string): boolean => listed === null || listed.has(id);
  const sessions: Record<string, StoredLink[]> = delivery.file.full ? {} : Object.fromEntries(Object.entries(stored.sessions).filter(([id]) => known(id)));
  const unknown: string[] = [];
  for (const [id, links] of Object.entries(output)) {
    if (!known(id)) unknown.push(id);
    else if (links.length === 0) delete sessions[id];
    else sessions[id] = links;
  }
  const kept = delivery.file.full ? {} : Object.fromEntries(Object.entries(stored.delivered).filter(([id]) => known(id)));
  const delivered = readsRecords ? { ...kept, ...delivery.hashes } : {};
  return { next: { version: stored.version, revision, delivered, sessions }, unknown };
}
