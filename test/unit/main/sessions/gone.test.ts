import { afterAll, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'claude-ui-gone-'));
const ON_DISK = join(dir, 'on-disk.jsonl');
const REMOVED = join(dir, 'removed.jsonl');
writeFileSync(ON_DISK, '');

vi.mock('electron', () => ({ app: { getPath: () => dir, setPath: () => {} }, ipcMain: { handle: () => {}, on: () => {} } }));
vi.mock('../../../../src/main/sessions/meta', () => ({ getOpenSessions: () => Promise.resolve(['tabbed']) }));
vi.mock('../../../../src/main/sessions/sessions', () => ({
  // `removed` is a transcript the listing still names after Claude Code's retention took its file.
  findTranscript: (id: string) => Promise.resolve(({ 'on-disk': ON_DISK, removed: REMOVED } as Record<string, string>)[id] ?? null),
}));

import { goneOf, knowWhichSessionsExist, sessionsOnDisk } from '../../../../src/main/sessions/gone';

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('which sessions still exist', () => {
  it('are those a tab holds and those whose transcript is on disk, not one whose transcript file is gone or that has none', async () => {
    expect(await sessionsOnDisk(['tabbed', 'on-disk', 'removed', 'unknown'])).toEqual(new Set(['tabbed', 'on-disk']));
  });
});

describe('the sessions gone for good', () => {
  it('are those asked about that do not exist, each once, leaving out the ones being kept', async () => {
    knowWhichSessionsExist((ids) => Promise.resolve(new Set(ids.filter((id) => id === 'here'))));
    expect(await goneOf(['here', 'gone', 'gone', 'linking'], ['linking'], 'test', 'f.json')).toEqual(['gone']);
  });

  it('are none, and unknown, when it cannot tell', async () => {
    knowWhichSessionsExist(() => Promise.reject(new Error('meta unreadable')));
    expect(await goneOf(['gone'], [], 'test', 'f.json')).toBeNull();
  });
});
