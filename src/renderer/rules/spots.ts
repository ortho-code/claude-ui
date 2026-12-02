/** Where in a file a link lands: a line, or a markdown heading by its GitHub-style anchor. */
export type Spot = { line: number } | { heading: string };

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

/**
 * The anchor github-slugger, the package that makes GitHub-style heading anchors, gives a heading's text: lower case, every character dropped that is not alphabetic, a mark, a decimal or letter number, connector punctuation such as `_`, a space or `-`, and each space a `-`.
 * The text is the heading's source with links unwrapped, where GitHub reads the rendered text, so emphasis written with `_` keeps its underscores here.
 */
export function anchorOf(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{Alphabetic}\p{M}\p{Nd}\p{Nl}\p{Pc} -]/gu, '')
    .replaceAll(' ', '-');
}

/** A line that opens or closes a fenced code block: three or more backticks or tildes indented at most three spaces, and what follows them. */
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;

/**
 * The fence a line opens, given none is open: its character and length, CommonMark's rule that a backtick fence's info string holds no backtick included; null for a line that opens none.
 */
function opening(line: string): { mark: string; length: number } | null {
  const fenced = FENCE.exec(line);
  if (!fenced) return null;
  const mark = fenced[1]![0]!;
  if (mark === '`' && fenced[2]!.includes('`')) return null;
  return { mark, length: fenced[1]!.length };
}

/** Whether `line` closes the open fence `open`: the same character, at least as many, and nothing after them but spaces. */
function closes(line: string, open: { mark: string; length: number }): boolean {
  const fenced = FENCE.exec(line);
  return fenced !== null && fenced[1]!.startsWith(open.mark) && fenced[1]!.length >= open.length && fenced[2]!.trim() === '';
}

/** An ATX heading, `#` to `######` and its text, a closing run of `#` left off. */
const HEADING = /^ {0,3}#{1,6}[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;

/** A heading's text as it reads: a link or image in it as its words. */
function headingText(source: string): string {
  return source.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1');
}

/**
 * The line, counted from 1, of the heading in `lines` whose anchor is `anchor`, an anchor already taken numbered on as github-slugger numbers it (`-1`, `-2`, past any already taken); null when none has it.
 * Only `#` headings at the left margin count, and none inside a fenced code block, where a `#` line is code; a heading inside a quote or a list item, and one underlined with `=` or `-`, is not seen.
 */
export function headingLine(lines: readonly string[], anchor: string): number | null {
  const taken = new Map<string, number>();
  let fence: { mark: string; length: number } | null = null;
  for (const [at, line] of lines.entries()) {
    if (fence !== null) {
      if (closes(line, fence)) fence = null;
      continue;
    }
    fence = opening(line);
    if (fence !== null) continue;
    const heading = HEADING.exec(line);
    if (!heading) continue;
    if (numbered(taken, anchorOf(headingText(heading[1]!))) === anchor) return at + 1;
  }
  return null;
}

/** The anchor `base` gets given the anchors `taken` so far, which it then joins: itself the first time, else `-1`, `-2` and on, past any anchor already taken. */
function numbered(taken: Map<string, number>, base: string): string {
  let result = base;
  if (taken.has(base)) {
    let count = taken.get(base)!;
    do result = `${base}-${++count}`;
    while (taken.has(result));
    taken.set(base, count);
  }
  taken.set(result, 0);
  return result;
}

/** The line `spot` lands on in a file of `lines`: its own line, or its heading's; null for a heading the file does not have, or a file whose lines are not known. */
export function lineOfSpot(spot: Spot, lines: readonly string[] | null): number | null {
  if ('line' in spot) return spot.line;
  return lines ? headingLine(lines, spot.heading) : null;
}
