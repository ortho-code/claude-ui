import { describe, it, expect, vi } from 'vitest';

vi.mock('electron', () => ({ app: {}, nativeImage: {} }));

import { titleFor } from '../../../../src/main/window/identity';

describe("the window's title", () => {
  it('names only the version for a packaged build', () => {
    expect(titleFor('1.2.3', true, '')).toBe('Claude UI 1.2.3');
  });

  it('marks a run from source and names the checkout it runs from', () => {
    expect(titleFor('1.2.3', false, 'a-preview-branch')).toBe('Claude UI 1.2.3 — dev · a-preview-branch');
  });

  it('keeps the dev mark when the checkout cannot be named', () => {
    expect(titleFor('1.2.3', false, '')).toBe('Claude UI 1.2.3 — dev');
  });
});
