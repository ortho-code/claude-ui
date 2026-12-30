import { describe, expect, it } from 'vitest';
import { isFixedPath, placement } from '@ortho-code/claude-ui-plugin-kit/internal/shared';

describe('isFixedPath', () => {
  it.each(['/srv/app', '~', '~/development/standards-sync'])('takes %s as one place whatever is selected', (value) => expect(isFixedPath(value)).toBe(true));
  it.each(['packages/api', './x', '../up', '~other/x', 'x/~/y'])('takes %s as relative', (value) => expect(isFixedPath(value)).toBe(false));
});

describe('placement', () => {
  const context = { projectRoot: '/repo', cwd: '/repo/.worktrees/x', sessionId: 's1' };

  it('runs in the context directory without a cwd, and nowhere without a context', () => {
    expect(placement(undefined, context)).toEqual({ kind: 'context' });
    expect(placement(undefined, null)).toBeNull();
  });

  it('runs a fixed cwd there whatever is selected, with or without a context', () => {
    expect(placement('/srv/app', context)).toEqual({ kind: 'fixed', value: '/srv/app' });
    expect(placement('~/notes', null)).toEqual({ kind: 'fixed', value: '~/notes' });
  });

  it('runs a relative cwd under the context directory, and nowhere without a context', () => {
    expect(placement('packages/api', context)).toEqual({ kind: 'under', value: 'packages/api' });
    expect(placement('packages/api', null)).toBeNull();
  });
});
