import { describe, it, expect, beforeEach, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

vi.mock('electron', async () => (await import('./sessions-home')).electronStub);
vi.mock('../../../../src/main/logs/log', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/main/logs/log')>()),
  ...(await import('./sessions-home')).logStub,
}));
vi.mock('node:os', async () => (await import('./sessions-home')).osStub);
vi.mock('../../../../src/main/sessions/summary', async (importOriginal) => (await import('./sessions-home')).countingSummary(importOriginal));
// Run from source, no build has written an id; hoisted so a test can make it fail for the next launch.
const { readBuildId, cache } = vi.hoisted(() => ({ readBuildId: vi.fn(() => Promise.resolve('this build')), cache: { dir: '' } }));
vi.mock('../../../../src/main/build-id', () => ({ readBuildId }));
// macOS reads no variable for its cache folder, so the folder is handed to the app here rather than through `$XDG_CACHE_HOME`.
vi.mock('../../../../src/main/paths', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/main/paths')>()),
  get cacheDir() {
    return cache.dir;
  },
}));

import { jsonl, logged, projectsDir, summarized, testHome } from './sessions-home';

/** This test's stored file: each test has a cache folder of its own, so a write a test left under way lands where no other test reads. */
let storedFile = '';
const transcript = path.join(projectsDir, '-tmp-kept', 'k.jsonl');

const writeTranscript = (title: string): Promise<void> =>
  fs.writeFile(transcript, jsonl({ type: 'user', uuid: 'uk', cwd: '/tmp/projK', message: { content: 'k' } }, { type: 'custom-title', customTitle: title }));

/** The listing as a new launch of the app has it: nothing of an earlier run in memory. */
async function launch(): Promise<typeof import('../../../../src/main/sessions/sessions')> {
  vi.resetModules();
  return import('../../../../src/main/sessions/sessions');
}

/** How often the listing has read `transcript` so far. */
const reads = (): number => summarized.filter((file) => file === transcript).length;

/** Until a run has stored what it read of `transcript`. */
const untilStored = (): Promise<void> =>
  vi.waitFor(async () => {
    expect(await fs.readFile(storedFile, 'utf8')).toContain(transcript);
  });

beforeEach(async () => {
  cache.dir = path.join(await fs.mkdtemp(path.join(testHome, 'cache-')), 'claude-ui');
  storedFile = path.join(cache.dir, 'session-reads.json');
  await fs.mkdir(path.dirname(transcript), { recursive: true });
  await writeTranscript('Kept');
});

describe('reads kept across restarts', () => {
  it('reads no transcript again after a restart while it is unchanged', async () => {
    expect((await (await launch()).listSessions()).find((s) => s.id === 'k')?.title).toBe('Kept');
    await untilStored();
    const before = reads();
    const sessions = await (await launch()).listSessions();
    expect(reads()).toBe(before);
    expect(sessions.find((s) => s.id === 'k')?.title).toBe('Kept');
  });

  it('keeps what the transcript says, and nothing a listing adds from the disk or git, also for a read taken from an earlier run', async () => {
    await (await launch()).listSessions();
    await untilStored();
    // The run after takes the kept read, and writes the file again for a transcript that is new to it.
    const listing = await launch();
    const sessions = await listing.listSessions();
    // The folder the transcript names is not there, which the listing says and the transcript does not.
    expect(sessions.find((s) => s.id === 'k')?.cwdExists).toBe(false);
    const other = path.join(path.dirname(transcript), 'other.jsonl');
    await fs.writeFile(other, jsonl({ type: 'user', uuid: 'uo', cwd: '/tmp/projO', message: { content: 'o' } }));
    try {
      await listing.listSessions();
      await vi.waitFor(async () => {
        expect(await fs.readFile(storedFile, 'utf8')).toContain(other);
      });
      const { summarizeFile } = await vi.importActual<typeof import('../../../../src/main/sessions/summary')>('../../../../src/main/sessions/summary');
      const stored = JSON.parse(await fs.readFile(storedFile, 'utf8')) as { reads: Partial<Record<string, { read: unknown }>> };
      expect(stored.reads[transcript]?.read).toEqual(JSON.parse(JSON.stringify(await summarizeFile(transcript))));
    } finally {
      await fs.rm(other);
    }
  });

  it('reads a transcript again after a restart when it changed since', async () => {
    await (await launch()).listSessions();
    await untilStored();
    await writeTranscript('Changed since');
    const before = reads();
    const sessions = await (await launch()).listSessions();
    expect(reads()).toBe(before + 1);
    expect(sessions.find((s) => s.id === 'k')?.title).toBe('Changed since');
  });

  it('reads every transcript again when what was kept comes from another build', async () => {
    await (await launch()).listSessions();
    await untilStored();
    const kept = JSON.parse(await fs.readFile(storedFile, 'utf8')) as { build: string };
    await fs.writeFile(storedFile, JSON.stringify({ ...kept, build: 'another build' }));
    const before = reads();
    await (await launch()).listSessions();
    expect(reads()).toBe(before + 1);
  });

  it('keeps nothing when the build id cannot be read, and logs why', async () => {
    readBuildId.mockRejectedValue(new Error('no build id here'));
    try {
      const sessions = await (await launch()).listSessions();
      expect(sessions.find((s) => s.id === 'k')?.title).toBe('Kept');
      await vi.waitFor(() => {
        expect(logged).toContain("warn sessions cannot read the app's build id, so no session reads are kept: no build id here");
      });
      // Long enough for a write the listing would start at once to land.
      await new Promise((resolve) => setTimeout(resolve, 200));
      await expect(fs.access(storedFile)).rejects.toThrow();
    } finally {
      readBuildId.mockResolvedValue('this build');
    }
  });

  it('reads a transcript again when what was kept of it is not a read, and lists it', async () => {
    await (await launch()).listSessions();
    await untilStored();
    const kept = JSON.parse(await fs.readFile(storedFile, 'utf8')) as { reads: Partial<Record<string, { key: string }>> };
    await fs.writeFile(storedFile, JSON.stringify({ ...kept, reads: { ...kept.reads, [transcript]: { key: kept.reads[transcript]?.key, read: {} } } }));
    const before = reads();
    const sessions = await (await launch()).listSessions();
    expect(reads()).toBe(before + 1);
    expect(sessions.find((s) => s.id === 'k')?.title).toBe('Kept');
  });

  it('keeps what was read of a folder that cannot be listed for a while', async () => {
    await (await launch()).listSessions();
    await untilStored();
    const folder = path.dirname(transcript);
    await fs.chmod(folder, 0o000);
    try {
      expect((await (await launch()).listSessions()).some((s) => s.id === 'k')).toBe(false);
      // Long enough for a write the listing would start at once to land.
      await new Promise((resolve) => setTimeout(resolve, 200));
    } finally {
      await fs.chmod(folder, 0o755);
    }
    const before = reads();
    await (await launch()).listSessions();
    expect(reads()).toBe(before);
  });

  it('reads every transcript again when what was kept cannot be read, and logs why', async () => {
    await fs.mkdir(path.dirname(storedFile), { recursive: true });
    await fs.writeFile(storedFile, '{ not json');
    const before = reads();
    const sessions = await (await launch()).listSessions();
    expect(reads()).toBe(before + 1);
    expect(sessions.find((s) => s.id === 'k')?.title).toBe('Kept');
    expect(logged.some((line) => line.startsWith('warn sessions') && line.includes(storedFile))).toBe(true);
  });
});
