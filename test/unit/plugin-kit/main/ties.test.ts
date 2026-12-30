import type { HostApi } from '@ortho-code/claude-ui-plugin-kit';
import { describe, expect, it } from 'vitest';
import { keptBases, log, logOnce, tieToHost } from '../../../../packages/plugin-kit/src/main/ties';

describe('the helpers tied to a plugin\'s host', () => {
  it('say each line through it, a line said once only the first time, and read the kept bases from it', async () => {
    const lines: string[] = [];
    const kept = { project: 'origin/main', branches: {} };
    const asked: string[] = [];
    const host = {
      log: (level, message) => void lines.push(`${level} ${message}`),
      bases: { kept: (root) => (asked.push(root), Promise.resolve(kept)), keep: () => Promise.resolve() },
    } satisfies Pick<HostApi, 'log' | 'bases'>;
    tieToHost(host as unknown as HostApi);
    log('warn', 'diff', 'git said no');
    logOnce('info', 'diff', 'once');
    logOnce('info', 'diff', 'once');
    expect(lines).toEqual(['warn diff: git said no', 'info diff: once']);
    expect(await keptBases('/repo')).toBe(kept);
    expect(asked).toEqual(['/repo']);
  });
});
