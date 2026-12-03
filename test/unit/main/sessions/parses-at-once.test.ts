import { it, expect, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

vi.mock('electron', async () => (await import('./sessions-home')).electronStub);
vi.mock('../../../../src/main/logs/log', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/main/logs/log')>()),
  ...(await import('./sessions-home')).logStub,
}));
vi.mock('node:os', async () => (await import('./sessions-home')).osStub);
vi.mock('../../../../src/main/sessions/summary', async (importOriginal) => (await import('./sessions-home')).countingSummary(importOriginal));

import { listSessions } from '../../../../src/main/sessions/sessions';
import { jsonl, projectsDir, reading } from './sessions-home';

// More transcripts than are parsed at once, so a listing that read them all together would show it.
const TRANSCRIPTS = 80;

it('parses at most 32 transcripts at once, and lists every one', async () => {
  const dir = path.join(projectsDir, '-tmp-many');
  await fs.mkdir(dir, { recursive: true });
  for (let i = 0; i < TRANSCRIPTS; i++) {
    await fs.writeFile(path.join(dir, `m${i}.jsonl`), jsonl({ type: 'user', uuid: `um${i}`, cwd: '/tmp/projM', message: { content: `m${i}` } }));
  }
  const sessions = await listSessions();
  expect(sessions.filter((s) => s.id.startsWith('m'))).toHaveLength(TRANSCRIPTS);
  expect(reading.most).toBe(32);
});
