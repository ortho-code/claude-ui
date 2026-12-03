import { vi } from 'vitest';
import { mkdtempSync } from 'node:fs';
import * as path from 'node:path';

const realOs = await vi.importActual<typeof import('node:os')>('node:os');

// A test that stands for a restart re-imports the app's modules with `vi.resetModules()`, which loads this one again too: its state is kept once per test file, so the home, the log and the reads outlive that.
const kept = globalThis as { sessionsHome?: { home: string; logged: string[]; summarized: string[] } };
const home = (kept.sessionsHome ??= firstLoad());

function firstLoad(): { home: string; logged: string[]; summarized: string[] } {
  const made = mkdtempSync(path.join(realOs.tmpdir(), 'claude-ui-sess-'));
  // The cache folder follows `$XDG_CACHE_HOME` where it is set, so it is pointed into the home before the app's paths are read; set once, so a test can point it elsewhere and keep it there across a restart.
  process.env.XDG_CACHE_HOME = path.join(made, '.cache');
  return { home: made, logged: [], summarized: [] };
}

/** A throwaway home, whose ~/.claude/projects a test fills with transcripts. */
export const testHome = home.home;

/** The folder Claude Code keeps its transcripts in, under `testHome`. */
export const projectsDir = path.join(testHome, '.claude', 'projects');

/** Every line the app logged, as `<level> <area> <message>`. */
export const logged: string[] = home.logged;

const record = (level: string, area: string, message: string): void => {
  logged.push(`${level} ${area} ${message}`);
};

/** The log's writers, recording into `logged` instead of the log file. */
export const logStub = { log: record, logOnce: record };

/** Electron as the session listing asks it: the app's folders all under `testHome`. */
export const electronStub = {
  shell: { trashItem: vi.fn() },
  app: { getPath: (name: string): string => path.join(testHome, 'app', name), setPath: (): void => undefined },
};

/** node:os with its home directory at `testHome`. */
export const osStub = { ...realOs, homedir: (): string => testHome };

/** Every transcript the listing read, in the order it read them. */
export const summarized: string[] = home.summarized;

/** How many transcripts are being read now, and the most there were at once. */
export const reading = { now: 0, most: 0 };

/** The real transcript reader, with each file it is asked to read written down in `summarized`, and counted in `reading` while it is read. */
export async function countingSummary(importOriginal: () => Promise<typeof import('../../../../src/main/sessions/summary')>): Promise<typeof import('../../../../src/main/sessions/summary')> {
  const real = await importOriginal();
  return {
    ...real,
    summarizeFile: async (file: string) => {
      summarized.push(file);
      reading.most = Math.max(reading.most, ++reading.now);
      try {
        return await real.summarizeFile(file);
      } finally {
        reading.now--;
      }
    },
  };
}

/** A transcript's text: one JSON line per event. */
export function jsonl(...events: unknown[]): string {
  return events.map((e) => JSON.stringify(e)).join('\n') + '\n';
}
