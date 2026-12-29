import { describe, expect, it } from 'vitest';
import { spotOf } from '../../../src/shared/spots';

describe('spotOf', () => {
  it('reads `L12` and `12` as a line, any other fragment as a heading anchor in lower case, and none as no spot', () => {
    expect([spotOf('L12'), spotOf('12'), spotOf('Best-Practices'), spotOf('caf%C3%A9'), spotOf('')]).toEqual([{ line: 12 }, { line: 12 }, { heading: 'best-practices' }, { heading: 'café' }, null]);
  });
});
