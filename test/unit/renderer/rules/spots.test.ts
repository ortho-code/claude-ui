import { describe, expect, it } from 'vitest';
import { anchorOf, headingLine, lineOfSpot, spotOf } from '../../../../src/renderer/rules/spots';

describe('spotOf', () => {
  it('reads `L12` and `12` as a line, any other fragment as a heading anchor in lower case, and none as no spot', () => {
    expect([spotOf('L12'), spotOf('12'), spotOf('Best-Practices'), spotOf('caf%C3%A9'), spotOf('')]).toEqual([{ line: 12 }, { line: 12 }, { heading: 'best-practices' }, { heading: 'café' }, null]);
  });
});

describe('anchorOf', () => {
  it('lowers the case, drops punctuation but `-` and `_`, keeps letters of any script, and makes each space a `-`', () => {
    expect(anchorOf('Best practices not enforced by tools')).toBe('best-practices-not-enforced-by-tools');
    expect(anchorOf('What’s new in `v0.5.0`?')).toBe('whats-new-in-v050');
    expect(anchorOf('snake_case & dash-ed')).toBe('snake_case--dash-ed');
    expect(anchorOf('Café über')).toBe('café-über');
  });
});

describe('headingLine', () => {
  const lines = ['# Title', '', '```md', '## Usage', '```', '## Usage', 'text', '## Usage', '### [Links](https://example.com) here ##'];

  it('finds the heading by its anchor, skipping a `#` line inside a fenced block', () => {
    expect(headingLine(lines, 'usage')).toBe(6);
  });

  it('numbers a repeated heading on, so the second is `-1`', () => {
    expect(headingLine(lines, 'usage-1')).toBe(8);
  });

  it('reads a link in a heading as its words, and leaves a closing run of `#` off', () => {
    expect(headingLine(lines, 'links-here')).toBe(9);
  });

  it('finds none for an anchor no heading has', () => {
    expect(headingLine(lines, 'nothing')).toBeNull();
  });
});

describe('lineOfSpot', () => {
  it('gives a line spot its line whatever the file, and a heading none while the lines are not known', () => {
    expect([lineOfSpot({ line: 4 }, null), lineOfSpot({ heading: 'title' }, ['# Title']), lineOfSpot({ heading: 'title' }, null)]).toEqual([4, 1, null]);
  });
});

describe('headingLine, by github-slugger and CommonMark', () => {
  it('numbers a repeat past an anchor a heading of its own already took', () => {
    expect(headingLine(['# Foo', '# Foo 1', '# Foo'], 'foo-2')).toBe(3);
    expect(headingLine(['# Foo', '# Foo', '# Foo 1'], 'foo-1-1')).toBe(3);
  });

  it('keeps a fence open past a shorter fence or one with words after it inside it', () => {
    const lines = ['````md', '```', '# Not a heading', '```js', '# Nor this', '````', '# Not a heading'];
    expect(headingLine(lines, 'not-a-heading')).toBe(7);
  });

  it('opens no fence on backticks whose words hold a backtick', () => {
    expect(headingLine(['``` a`b', '# Seen'], 'seen')).toBe(2);
  });
});

describe('anchorOf, by github-slugger', () => {
  it('drops a number that is no digit and keeps an alphabetic symbol', () => {
    expect([anchorOf('Step ² ½'), anchorOf('Ⓐ circled')]).toEqual(['step--', 'ⓐ-circled']);
  });
});
