import { describe, it, expect, afterAll, beforeAll, vi } from 'vitest';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

vi.mock('electron', async () => (await import('./sessions-home')).electronStub);
vi.mock('../../../../src/main/logs/log', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/main/logs/log')>()),
  ...(await import('./sessions-home')).logStub,
}));

import { resolveRepo } from '../../../../src/main/sessions/repo';

// Each call to git is written down by a `git` of the test's own, first on the PATH, which then runs the real one.
describe('resolveRepo', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'claude-ui-repo-'));
  const calls = path.join(dir, 'calls.log');
  const savedPath = process.env.PATH;

  beforeAll(() => {
    const script = `#!/bin/sh\necho "$*" >> '${calls}'\nPATH='${savedPath ?? ''}' exec git "$@"\n`;
    writeFileSync(path.join(dir, 'git'), script);
    chmodSync(path.join(dir, 'git'), 0o755);
    process.env.PATH = `${dir}:${savedPath ?? ''}`;
  });
  afterAll(() => {
    process.env.PATH = savedPath;
    rmSync(dir, { recursive: true, force: true });
  });

  it('asks git once about a folder that several ask about at the same time, and answers each', async () => {
    const folder = mkdtempSync(path.join(dir, 'folder-'));
    const answers = await Promise.all([resolveRepo(folder), resolveRepo(folder), resolveRepo(folder)]);
    const asked = readFileSync(calls, 'utf8').split('\n').filter((line) => line.includes(folder));
    expect(asked).toHaveLength(1);
    expect(answers).toEqual([answers[0], answers[0], answers[0]]);
    expect(answers[0]).toEqual({ repoRoot: folder, worktree: '', isRepo: false });
  });
});
