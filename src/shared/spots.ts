import type { Spot } from '@ortho-code/claude-ui-plugin-kit';

/** The spot a link's fragment names, given without its `#`: `L42` or `42` a line, anything else a heading's anchor; null for no fragment, and for one whose escapes are no UTF-8. */
export function spotOf(fragment: string): Spot | null {
  if (!fragment) return null;
  const line = /^L?(\d+)$/.exec(fragment);
  if (line) return { line: Number(line[1]) };
  try {
    return { heading: decodeURIComponent(fragment).toLowerCase() };
  } catch {
    return null;
  }
}
