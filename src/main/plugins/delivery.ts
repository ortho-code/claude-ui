import { createHash } from 'node:crypto';
import { PLUGIN_VERSION, type HandedRecord, type HeldLink, type KnownLink, type RecordsFile } from '../../shared/plugins/contract';
import type { StoredKnown, StoredLink } from '../../shared/plugins/stored-link';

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
  /** What is known of its links, by kind and key, as the runs printed it; only keys one of its sessions links. */
  known: StoredKnown;
  /** Why what it knows cannot be told now, as its last good run said; null for nothing. */
  problem: string | null;
}

export const emptyLinks = (): LinksFile => ({ version: LINKS_VERSION, revision: '', delivered: {}, sessions: {}, known: {}, problem: null });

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

/** What a session was handed, as a hash: its records, and its held links where it has any, so a session held to none hashes as it did before links could be held. */
const hashOf = (records: readonly HandedRecord[], held: readonly HeldLink[]): string => createHash('sha1').update(JSON.stringify(held.length === 0 ? records : [records, held])).digest('hex');

/**
 * What a run of plugin `name` is handed now: each session's records, and the links it is held to of `kinds`, the plugin's own and those it adds to; a session whose held links changed is handed again, as one whose records did.
 * Null when it reads records, nothing changed since it was last handed them, and nothing but a change asked for the run; `forced` hands it the changed sessions, none perhaps, all the same, as its interval does.
 * `listed` is null before the first listing, when no session is known yet.
 */
export function deliveryFor(name: string, readsRecords: boolean, revision: string, stored: LinksFile, listed: ListedRecords | null, forced: boolean, heldLinks: HeldLinks = {}, kinds: readonly string[] = []): Delivery | null {
  const full = !readsRecords || stored.revision !== revision;
  const sessions: Record<string, HandedRecord[]> = {};
  const held: Record<string, HeldLink[]> = {};
  const hashes: Record<string, string> = {};
  for (const [id, byPlugin] of listed ?? []) {
    const records = readsRecords ? (byPlugin[name] ?? []) : [];
    const own = (heldLinks[id] ?? []).filter((link) => kinds.includes(link.kind));
    const hash = hashOf(records, own);
    if (!full && stored.delivered[id] === hash) continue;
    sessions[id] = records;
    if (own.length > 0) held[id] = own;
    hashes[id] = hash;
  }
  if (!full && !forced && Object.keys(sessions).length === 0) return null;
  return { file: { version: PLUGIN_VERSION, full, sessions, held }, hashes };
}

/** The links each session is held to, by session id, as `meta.json` keeps them. */
export type HeldLinks = Readonly<Record<string, readonly HeldLink[]>>;

/** A good run's output, as `checkLinksOutput` gives it. */
export interface RunOutput {
  sessions: Record<string, StoredLink[]>;
  known: Record<string, Record<string, KnownLink | null>>;
  problem: string | null;
}

/**
 * What is known after a run: what it printed of each key over what was there, a key given null forgotten, all of it replaced by a run handed every session; then only the keys a stored session still links.
 */
function knownAfter(before: StoredKnown, printed: RunOutput['known'], full: boolean, sessions: Readonly<Record<string, readonly StoredLink[]>>): StoredKnown {
  const linked = new Set(Object.values(sessions).flatMap((links) => links.map((link) => `${link.kind}\n${link.key}`)));
  const merged: Record<string, Record<string, KnownLink | null>> = full ? {} : structuredClone(before);
  for (const [kind, byKey] of Object.entries(printed)) merged[kind] = { ...merged[kind], ...byKey };
  return Object.fromEntries(
    Object.entries(merged)
      .map(([kind, byKey]) => [kind, Object.fromEntries(Object.entries(byKey).filter((entry): entry is [string, KnownLink] => entry[1] !== null && linked.has(`${kind}\n${entry[0]}`)))] as const)
      .filter(([, byKey]) => Object.keys(byKey).length > 0),
  );
}

/**
 * What is stored after a good run: its output over what was there, the hashes of what it was handed, and its revision; a session the listing no longer has is dropped.
 * `listed` null keeps every session, since none is known to be gone.
 * Returns the sessions the output named that the listing does not have, which are left out.
 */
export function afterRun(stored: LinksFile, delivery: Delivery, output: RunOutput, revision: string, readsRecords: boolean, listed: ListedRecords | null): { next: LinksFile; unknown: string[] } {
  const listedNow = (id: string): boolean => listed === null || listed.has(id);
  const sessions: Record<string, StoredLink[]> = delivery.file.full ? {} : Object.fromEntries(Object.entries(stored.sessions).filter(([id]) => listedNow(id)));
  const unknown: string[] = [];
  for (const [id, links] of Object.entries(output.sessions)) {
    if (!listedNow(id)) unknown.push(id);
    else if (links.length === 0) delete sessions[id];
    else sessions[id] = links;
  }
  const kept = delivery.file.full ? {} : Object.fromEntries(Object.entries(stored.delivered).filter(([id]) => listedNow(id)));
  const delivered = readsRecords ? { ...kept, ...delivery.hashes } : {};
  const known = knownAfter(stored.known, output.known, delivery.file.full, sessions);
  return { next: { version: stored.version, revision, delivered, sessions, known, problem: output.problem }, unknown };
}
