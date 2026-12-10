import { shell } from 'electron';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { SessionSummary } from '../../shared/types';
import { errorText, fsFailure, log, logOnce } from '../logs/log';
import { listedCheckouts, workOf, type ListingPass, type Worked } from './checkouts';
import { isDirectory, resolveRepo } from './repo';
import { keepReads, storedReads } from './stored-reads';
import { copyOf, forgetCopiesBut, supersededCopies } from './superseded-copies';
import { summarizeFile, type SummaryRead } from './summary';
import { recordsSignature } from './plugin-records';
import type { HandedRecord } from '../../shared/plugins/contract';
import { isFile } from './touched';
import { linkFilesOf } from '../plugins/page-links';
import { pluginLinksNow } from '../plugins/runs';

const projectsDir = path.join(os.homedir(), '.claude', 'projects');

/** A summary as the listing caches it: the session, and the checkouts it changed files in, which its work folder is chosen from. */
interface Summarized extends Worked {
  summary: SessionSummary;
  /** The records each plugin asks for (`SummaryRead.records`): main's alone, never sent to the window. */
  records: Record<string, HandedRecord[]>;
}

// Per-file summary cache keyed by mtime+size, so a disk change only re-reads the files that actually changed instead of all of them every time.
// The plugins' record filters are part of the key, so a plugin added or changed reads each transcript once more for what it asks.
// In-memory only — a restart rebuilds it.
const summaryCache = new Map<string, { key: string; summarized: Summarized | null }>();

/**
 * The reads under way, by file, with the mtime+size each started from.
 * Listings asked while one is out share it rather than parse the file again: a disk change during start-up's listing, which can take most of a minute, asks for one before anything is cached.
 */
const reading = new Map<string, { key: string; summarized: Promise<Summarized | null> }>();

// Summarize a file, reusing the cached result while its mtime+size are unchanged.
// Caches ONLY a completed summarize; a read error keeps the previous entry rather than poisoning the cache, and presence is driven by readdir (a gone file is skipped, never served stale).
async function summarizeCached(file: string, pass: ListingPass): Promise<Summarized | null> {
  let stat;
  try {
    stat = await fs.stat(file);
  } catch {
    return null;
  }
  const key = `${stat.mtimeMs}:${stat.size}:${recordsSignature()}`;
  const cached = summaryCache.get(file);
  if (cached?.key === key) return cached.summarized;
  const underWay = reading.get(file);
  if (underWay?.key === key) return underWay.summarized;

  const summarized = summarizeUncached(file, key, cached?.summarized ?? null, pass);
  reading.set(file, { key, summarized });
  try {
    return await summarized;
  } finally {
    if (reading.get(file)?.summarized === summarized) reading.delete(file);
  }
}

/**
 * How many transcripts are parsed at once.
 * All at once peaked at 1.6 GB for about 900 transcripts, 32 at about 650 MB and no slower, and fewer were slower, since reading one file overlaps parsing another (measured 2026-12-03).
 */
const PARSES_AT_ONCE = 32;
let parsing = 0;
const parseQueue: (() => void)[] = [];

/** `summarizeFile`, waiting its turn while `PARSES_AT_ONCE` others are under way. */
async function parseInTurn(file: string): Promise<SummaryRead | null> {
  while (parsing >= PARSES_AT_ONCE) await new Promise<void>((resolve) => parseQueue.push(resolve));
  parsing++;
  try {
    return await summarizeFile(file);
  } finally {
    parsing--;
    parseQueue.shift()?.();
  }
}

/** Whether a listing since the last hand-over to `keepReads` read a transcript or dropped one gone. */
let readsChanged = false;

/**
 * What a transcript says, from an earlier run's read while the file is unchanged (stored-reads.ts), else read now and kept.
 * A copy either way: the listing writes where the session sits in git into the summary it is given.
 */
async function readTranscript(file: string, key: string): Promise<SummaryRead | null> {
  const reads = await storedReads();
  const stored = reads.get(file);
  if (stored?.key === key) return structuredClone(stored.read);
  const read = await parseInTurn(file);
  reads.set(file, { key, read: structuredClone(read) });
  readsChanged = true;
  return read;
}

/** Read and summarize a file whose cache entry, `previous` when it has one, is stale, and cache the result under `key`. */
async function summarizeUncached(file: string, key: string, previous: Summarized | null, pass: ListingPass): Promise<Summarized | null> {
  let read: SummaryRead | null;
  try {
    read = await readTranscript(file, key);
  } catch (error) {
    // Gone since the stat is a race; anything else keeps that session out of the list, or stale in it, on every listing.
    const failure = fsFailure(error);
    if (failure) logOnce('warn', 'sessions', `cannot read ${file}: ${failure}`);
    return previous;
  }
  let summarized: Summarized | null = null;
  if (read) {
    const { summary, leftWorktreePath, movedOut, records } = read;
    summary.transcript = file;
    const repo = await resolveRepo(summary.cwd);
    summary.repoRoot = repo.repoRoot;
    summary.worktree = repo.worktree;
    summary.isRepo = repo.isRepo;
    // Named the way the worktree it is in is named, so the two badges agree; once the tree is removed only the `.claude/worktrees/<name>` fallback still names it.
    if (!repo.worktree && leftWorktreePath) summary.leftWorktree = (await resolveRepo(leftWorktreePath)).worktree;
    summary.movedOutOfWorktree = summary.leftWorktree !== '' && movedOut;
    // The folder of the worktree its mark names, by the path it was entered at for one it left.
    const marked = summary.worktree ? summary.cwd : summary.leftWorktree ? leftWorktreePath : '';
    summarized = { summary, records, ...(repo.isRepo ? await workOf(read, repo.repoRoot, marked, pass) : { checkouts: [], work: '', own: '', alone: '' }) };
  }
  summaryCache.set(file, { key, summarized });
  return summarized;
}

/** The per-project directories under ~/.claude/projects: [] when the root is missing, null when it is there but cannot be read. */
async function projectDirs(): Promise<string[] | null> {
  try {
    const entries = await fs.readdir(projectsDir, { withFileTypes: true });
    return entries.filter((e) => e.isDirectory()).map((e) => path.join(projectsDir, e.name));
  } catch (error) {
    // Missing is a machine with no sessions yet; unreadable is a list that stays empty with nothing on screen to say why.
    const failure = fsFailure(error);
    if (!failure) return [];
    logOnce('warn', 'sessions', `cannot list ${projectsDir}: ${failure}`);
    return null;
  }
}

/** Read every session transcript under ~/.claude/projects and summarize each. */
export async function listSessions(): Promise<SessionSummary[]> {
  const files: string[] = [];
  // The stamps of the superseded copies beside each transcript, by the transcript's path.
  const copies = new Map<string, string[]>();
  const dirs = await projectDirs();
  // The project folders that are there but could not be listed this time.
  const unlisted = new Set<string>();
  for (const dir of dirs ?? []) {
    let entries: string[];
    try {
      entries = await fs.readdir(dir);
    } catch (error) {
      // One folder that cannot be read costs its own sessions, never the whole list, which the window would otherwise wait for without end.
      const failure = fsFailure(error);
      if (failure) {
        logOnce('warn', 'sessions', `cannot list ${dir}: ${failure}`);
        unlisted.add(dir);
      }
      continue;
    }
    for (const name of entries) {
      if (name.endsWith('.jsonl')) files.push(path.join(dir, name));
      const copy = copyOf(name);
      if (copy) {
        const current = path.join(dir, `${copy.id}.jsonl`);
        copies.set(current, [...(copies.get(current) ?? []), copy.stamp]);
      }
    }
  }

  const pass: ListingPass = new Map();
  const read = await Promise.all(files.map((file) => summarizeCached(file, pass)));
  const listed = read.filter((s): s is Summarized => s !== null);
  const summaries = listed.map((s) => s.summary);

  await markWhatIsGone(listed);

  // A summary is cached while its transcript is unchanged, and a copy can appear or be deleted beside it meanwhile, so the copies are asked on every listing; nearly every session has none.
  await Promise.all(
    read.map(async (summarized, i) => {
      const file = files[i]!;
      const stamps = copies.get(file);
      if (summarized) summarized.summary.supersededCopies = stamps ? await supersededCopies(file, stamps) : [];
    }),
  );
  forgetCopiesBut(new Set(copies.keys()));
  markSiblings(summaries);
  await forgetGone(new Set(files), dirs === null ? null : unlisted);

  return summaries.sort((a, b) => b.lastActivity.localeCompare(a.lastActivity));
}

/**
 * Forget what is kept of each transcript a listing did not find (`present` is what it did), and hand the reads to keep across restarts over when they changed.
 * Across restarts, not of a transcript in a folder the listing could not list (`unlisted`), nor of any when it could not list the projects at all (null): those are likely still there, and dropping them would have the next launch read them all again.
 */
async function forgetGone(present: ReadonlySet<string>, unlisted: ReadonlySet<string> | null): Promise<void> {
  // Memory stays bounded, and readdir is authoritative for what is listed now.
  for (const cachedPath of summaryCache.keys()) if (!present.has(cachedPath)) summaryCache.delete(cachedPath);
  const reads = await storedReads();
  for (const storedPath of unlisted ? reads.keys() : []) {
    if (present.has(storedPath) || unlisted!.has(path.dirname(storedPath))) continue;
    reads.delete(storedPath);
    readsChanged = true;
  }
  if (readsChanged) {
    readsChanged = false;
    keepReads(reads);
  }
}

/**
 * Sibling grouping: sessions sharing a conversationId are one family.
 * No direction is derived — fork direction is not reliably recoverable from transcript data (see the plan) — so a multi-file family is marked as SIBLINGS.
 */
function markSiblings(summaries: readonly SessionSummary[]): void {
  // Summaries are cached objects, so reset before re-deriving: a family that shrank must lose its stale marks.
  for (const s of summaries) {
    s.isSibling = false;
    s.siblingIds = [];
  }
  const byConversation = new Map<string, SessionSummary[]>();
  for (const s of summaries) {
    const group = byConversation.get(s.conversationId);
    if (group) group.push(s);
    else byConversation.set(s.conversationId, [s]);
  }

  // Case A: a fork of a COMPACTED session adopts a post-compaction head as its conversationId, so it lands in a different group than its family.
  // Union every group whose conversationId appears among a session's postCompactHeads with that session's group; union-find so chained links merge transitively.
  // Per (head, claimer) pair, because several sessions can claim the same head — the fork copies the parent's boundary, so it claims its own conversationId as a head (a no-op union).
  const parent = new Map<string, string>();
  for (const conversationId of byConversation.keys()) parent.set(conversationId, conversationId);
  const find = (k: string): string => {
    let root = k;
    while (parent.get(root)! !== root) root = parent.get(root)!;
    parent.set(k, root);
    return root;
  };
  for (const s of summaries) {
    for (const head of s.postCompactHeads) {
      if (!byConversation.has(head)) continue;
      const a = find(head);
      const b = find(s.conversationId);
      if (a !== b) parent.set(a, b);
    }
  }

  const families = new Map<string, SessionSummary[]>();
  for (const [conversationId, group] of byConversation) {
    const root = find(conversationId);
    const family = families.get(root);
    if (family) family.push(...group);
    else families.set(root, [...group]);
  }
  for (const family of families.values()) {
    if (family.length < 2) continue;
    for (const s of family) {
      s.isSibling = true;
      s.siblingIds = family.filter((other) => other.id !== s.id).map((other) => other.id);
    }
  }
}

/**
 * Each listed session's records for each plugin, by session id, as the last listing read them.
 * The cache holds the transcripts that listing found and no other, so a session gone from disk is gone from here too.
 */
export function listedRecords(): Map<string, Record<string, HandedRecord[]>> {
  const bySession = new Map<string, Record<string, HandedRecord[]>>();
  for (const { summarized } of summaryCache.values()) if (summarized) bySession.set(summarized.summary.id, summarized.records);
  return bySession;
}

// Whether a worktree of this name already exists for the repo (claude puts them at <repo>/.claude/worktrees/<name>), so the app can refuse to "create" a duplicate.
export async function worktreeExists(repoRoot: string, name: string): Promise<boolean> {
  return fs.stat(path.join(repoRoot, '.claude', 'worktrees', name)).then(
    () => true,
    () => false,
  );
}

/**
 * The transcript file of session `id`: from the last listing when it was in it, else by looking in every project directory.
 * Null when there is none.
 * The id arrives from the window, so it has to look like one before it goes anywhere near a path.
 */
export async function findTranscript(id: string): Promise<string | null> {
  if (!/^[\w-]+$/.test(id)) return null;
  for (const file of summaryCache.keys()) if (path.basename(file, '.jsonl') === id) return file;
  for (const dir of (await projectDirs()) ?? []) {
    const file = path.join(dir, `${id}.jsonl`);
    try {
      await fs.access(file);
      return file;
    } catch {
      // Not in this project; try the next.
    }
  }
  return null;
}

/**
 * Move the given sessions' transcript files and subagent dirs to the OS trash (recoverable), across whichever project directories hold them.
 * This is the only place the app mutates the Claude session store.
 */
export async function trashSessions(ids: string[]): Promise<void> {
  for (const dir of (await projectDirs()) ?? []) {
    for (const id of ids) {
      await trashIfExists(path.join(dir, `${id}.jsonl`));
      await trashIfExists(path.join(dir, id));
    }
  }
}

async function trashIfExists(target: string): Promise<void> {
  try {
    await fs.access(target);
  } catch {
    return; // Not here; nothing to trash.
  }
  try {
    await shell.trashItem(target);
  } catch (error) {
    // Still rejected to the caller, which says so on screen; the log is where the reason stays.
    log('warn', 'sessions', `could not move ${target} to the trash: ${errorText(error)}`);
    throw error;
  }
}

/**
 * DOES THE FOLDER STILL EXIST, and the file a link opens a page in the Editor from, asked fresh on every listing rather than cached beside the summary: a folder can be removed or put back without the transcript changing, and a stale yes is what let a session start somewhere nobody chose.
 * One stat per distinct path, not per session — hundreds of sessions share a handful of directories.
 */
async function markWhatIsGone(listed: readonly Summarized[]): Promise<void> {
  const dirs = new Set(listed.flatMap(({ summary: s, work, checkouts, own }) => [s.cwd, s.repoRoot, ...(work ? [work] : []), ...checkouts.map(({ root }) => root), ...(own ? [own] : [])]));
  const exists = new Map(
    await Promise.all([...dirs].map(async (dir) => [dir, await isDirectory(dir)] as const)),
  );
  for (const { summary: s, work, ...worked } of listed) {
    s.cwdExists = exists.get(s.cwd) ?? false;
    s.repoRootExists = exists.get(s.repoRoot) ?? false;
    // A checkout removed since leaves the session where it runs, not in an older checkout.
    s.workCwd = work && exists.get(work) ? work : '';
    s.checkouts = listedCheckouts(worked, exists);
  }
  // A page's source can go, as a scratchpad is cleared, without the transcript or the plugin's links changing, so it is asked on every listing as a folder is.
  const reports = await pluginLinksNow();
  const sources = new Map(listed.map(({ summary: s }) => [s, linkFilesOf(reports, s.id)] as const));
  const files = new Map(await Promise.all([...new Set([...sources.values()].flat())].map(async (file) => [file, await isFile(file)] as const)));
  for (const [s, own] of sources) s.goneFiles = own.filter((file) => files.get(file) === false);
}
