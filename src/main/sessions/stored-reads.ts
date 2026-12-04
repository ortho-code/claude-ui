import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { readBuildId } from '../build-id';
import { writeFileAtomic } from '../files/atomic';
import { errorText, fsFailure, log } from '../logs/log';
import { cacheDir } from '../paths';
import type { SummaryRead } from './summary';

/** What one transcript's read gave, valid while the file's mtime and size are `key`. */
export interface StoredRead {
  key: string;
  read: SummaryRead | null;
}

/** The file as written: the reads, and the build of the app's main code that made them. */
interface StoredFile {
  build: string;
  reads: Record<string, StoredRead>;
}

const storedFile = path.join(cacheDir, 'session-reads.json');

/** The least time between two writes: a session at work changes its transcript every few seconds, and the file is the reads of every session. */
const WRITE_EVERY_MS = 60_000;

let build: Promise<string | null> | null = null;

/**
 * The id of the build of the code the main process runs: a read made by other code may not say what this code would.
 * Null when it cannot be read, as when no build wrote one, and then nothing is kept or used.
 */
function buildId(): Promise<string | null> {
  build ??= readBuildId().catch((error: unknown) => {
    log('warn', 'sessions', `cannot read the app's build id, so no session reads are kept: ${errorText(error)}`);
    return null;
  });
  return build;
}

let loaded: Promise<Map<string, StoredRead>> | null = null;

/**
 * The reads an earlier run of this build kept, by transcript path: none when there is no file, or it cannot be read, or another build wrote it.
 * Read once; the map is the caller's to change, and to hand back to `keepReads`.
 */
export function storedReads(): Promise<Map<string, StoredRead>> {
  loaded ??= load();
  return loaded;
}

async function load(): Promise<Map<string, StoredRead>> {
  let text: string;
  try {
    text = await fs.readFile(storedFile, 'utf8');
  } catch (error) {
    // Missing is a first run, or a cache folder cleared.
    const failure = fsFailure(error);
    if (failure) log('warn', 'sessions', `cannot read ${storedFile}, so every session is read again: ${failure}`);
    return new Map();
  }
  let stored: unknown;
  try {
    stored = JSON.parse(text);
  } catch (error) {
    log('warn', 'sessions', `cannot read ${storedFile}, so every session is read again: ${errorText(error)}`);
    return new Map();
  }
  if (!isStoredFile(stored) || stored.build !== (await buildId())) return new Map();
  // An entry that is not a read is only read again, rather than failing the listing that takes it.
  return new Map(Object.entries(stored.reads).filter(([, entry]) => isStoredRead(entry)));
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

function isStoredFile(value: unknown): value is StoredFile {
  return isObject(value) && typeof value.build === 'string' && isObject(value.reads);
}

function isStoredRead(value: unknown): value is StoredRead {
  if (!isObject(value) || typeof value.key !== 'string') return false;
  return value.read === null || (isObject(value.read) && isObject(value.read.summary) && Array.isArray(value.read.changes));
}

let kept: ReadonlyMap<string, StoredRead> | null = null;
let timer: NodeJS.Timeout | null = null;
let lastWrite = 0;
let writing: Promise<void> = Promise.resolve();

/**
 * Keep `reads` for the next run: written whole, at once when the last write is a minute old, else when it is, with whatever was handed over last.
 * A write still waiting when the app quits is lost, and the next run reads those transcripts again.
 */
export function keepReads(reads: ReadonlyMap<string, StoredRead>): void {
  kept = reads;
  if (timer) return;
  timer = setTimeout(
    () => {
      timer = null;
      const reads = kept!;
      lastWrite = Date.now();
      writing = writing.then(() => write(reads));
    },
    Math.max(0, lastWrite + WRITE_EVERY_MS - Date.now()),
  );
  // Waiting to write keeps nothing running.
  timer.unref();
}

async function write(reads: ReadonlyMap<string, StoredRead>): Promise<void> {
  const id = await buildId();
  if (id === null) return;
  const stored: StoredFile = { build: id, reads: Object.fromEntries(reads) };
  try {
    await fs.mkdir(cacheDir, { recursive: true });
    await writeFileAtomic(storedFile, JSON.stringify(stored));
  } catch (error) {
    log('warn', 'sessions', `cannot keep the session reads in ${storedFile}: ${errorText(error)}`);
  }
}
