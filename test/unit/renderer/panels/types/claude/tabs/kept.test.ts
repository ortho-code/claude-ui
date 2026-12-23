import { describe, expect, it } from 'vitest';
import { keptFrom } from '../../../../../../../src/renderer/panels/types/claude/tabs/index';

describe('keptFrom', () => {
  it('reads what the tabs kept', () => {
    expect(keptFrom({ open: ['a', 'b'], returnTo: { '/work/acme': 'a' }, expanded: false })).toEqual({ open: ['a', 'b'], returnTo: { '/work/acme': 'a' }, expanded: false });
  });

  it('puts each part not of its shape at its default, and keeps the others', () => {
    expect(keptFrom({ open: ['a', 3], returnTo: { '/work/acme': 4, '/work/other': 'b' }, expanded: 'no' })).toEqual({ open: ['a'], returnTo: { '/work/other': 'b' }, expanded: true });
    expect(keptFrom(undefined)).toEqual({ open: [], returnTo: {}, expanded: true });
  });
});
