import { describe, expect, it } from 'vitest';
import { moveTarget } from '@ortho-code/claude-ui-plugin-kit/internal/shared';

describe('moveTarget', () => {
  it('lands a move, and answers null for one that falls off an end or goes nowhere', () => {
    expect(moveTarget(2, 3, 'top')).toBe(0);
    expect(moveTarget(1, 3, 'bottom')).toBe(3);
    expect(moveTarget(1, 3, 'up')).toBe(0);
    expect(moveTarget(1, 3, 'down')).toBe(2);
    expect(moveTarget(0, 3, 'up')).toBeNull();
    expect(moveTarget(3, 3, 'down')).toBeNull();
    expect(moveTarget(0, 3, 'top')).toBeNull();
  });
});
