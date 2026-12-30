import type { Spot } from '@ortho-code/claude-ui-plugin-kit';
import { spotOf } from '../../shared/spots';

/** A piece of one line of output that looks like a path: where it stands, the path, and the spot after it, a `:line` or a `#fragment`, if any. */
export interface PathMatch {
  start: number;
  end: number;
  path: string;
  spot: Spot | null;
}

/** A link's scheme, such as `https:` or `file:`, which a path has none of; a colon before a digit is a path's `:line`, as in `README.md:12`. */
const SCHEME = /^[a-z][a-z0-9+.-]*:(?!\d)/i;

/** A path's `:line` or `:line:column` at its end. */
const LINE_AFTER = /:(\d+)(?::\d+)?$/;

/**
 * The file a link names, as a program sends it or a reply holds it, and the spot its fragment or a `:line` names: a `file://` address on this machine, which a reply's markdown never holds, or a path, absolute, from the home folder (`~/`) or relative, which is the reader's to resolve.
 * A path's escapes are read where they are UTF-8, and a `%` that starts none is kept as it is written.
 * Null for a link with another scheme, such as a web address, a `file://` one naming another host or whose escapes are no UTF-8, and a fragment alone.
 */
export function linkedFile(link: string): { path: string; spot: Spot | null } | null {
  const hash = link.indexOf('#');
  const target = hash < 0 ? link : link.slice(0, hash);
  const fragment = hash < 0 ? '' : link.slice(hash + 1);
  if (!target) return null;
  if (SCHEME.test(target)) return fileUrl(target, fragment);
  const line = fragment ? null : LINE_AFTER.exec(target);
  const path = line ? target.slice(0, line.index) : target;
  return { path: decoded(path), spot: line ? { line: Number(line[1]) } : spotOf(fragment) };
}

/** The file a `file://` address names on this machine, or null for another scheme, another host, or escapes that are no UTF-8. */
function fileUrl(target: string, fragment: string): { path: string; spot: Spot | null } | null {
  let url: URL;
  try {
    url = new URL(target);
  } catch {
    return null;
  }
  if (url.protocol !== 'file:' || !['', 'localhost'].includes(url.hostname)) return null;
  try {
    return { path: decodeURIComponent(url.pathname), spot: spotOf(fragment) };
  } catch {
    return null;
  }
}

/** `path` with its escapes read, or as written where they are no UTF-8, as a file named `100%.md` is. */
function decoded(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/**
 * A terminal row's text, from each of its `columns` cells as `cellAt` gives it, with the cell each UTF-16 unit of the text stands in, which a link's range is counted in.
 * A cell nothing was written to has no characters, as where a program moved the cursor rather than writing a space, and reads as a space; the second half of a wide character, of width 0, reads as nothing.
 */
export function cellText(columns: number, cellAt: (x: number) => { chars: string; width: number }): { text: string; cells: number[] } {
  let text = '';
  const cells: number[] = [];
  for (let x = 0; x < columns; x++) {
    const cell = cellAt(x);
    const chars = cell.chars || (cell.width > 0 ? ' ' : '');
    text += chars;
    // Per UTF-16 unit, as `pathsIn` counts: an emoji outside the basic plane is two units in one cell.
    cells.push(...new Array<number>(chars.length).fill(x));
  }
  return { text, cells };
}

/** A URL, which is the web links' to open, and whose path part is no file. */
const ANY_URL = /\b[a-z][a-z0-9+.-]*:\/\/\S+/gi;

/** A run of the characters a path is written in, with a `:line`, a `:line:column` or a `#fragment` after it. */
const RUN = /[\w.~@+\-/]+(?::\d+(?::\d+)?|#[\w-]+)?/g;

/** A file's extension, which a name without a folder needs to count as a path. */
const EXTENSION = /\.[A-Za-z][A-Za-z0-9]{0,9}$/;

/** Whether a piece reads as a path: a letter in it, and a folder in it or an extension at its end, `~` only as the home folder, no flag. */
function pathLike(piece: string): boolean {
  if (piece.length < 3 || !/[A-Za-z]/.test(piece) || piece.startsWith('-')) return false;
  if (piece.includes('~') && !piece.startsWith('~/')) return false;
  return piece.startsWith('/') || piece.startsWith('~/') || /[^/]\/[^/]/.test(piece) || EXTENSION.test(piece);
}

/**
 * The pieces of a line of output that read as paths, in order: a URL left out, and a full stop or dash ending a sentence after one left off it.
 * Whether a piece names a file is not known here; only a file that is there should become a link.
 */
export function pathsIn(text: string): PathMatch[] {
  const masked = text.replace(ANY_URL, (url) => ' '.repeat(url.length));
  const found: PathMatch[] = [];
  for (const match of masked.matchAll(RUN)) {
    const whole = match[0];
    const after = /:(\d+)(?::\d+)?$|#([\w-]+)$/.exec(whole);
    const path = (after ? whole.slice(0, after.index) : whole).replace(/[.-]+$/, '');
    if (!pathLike(path)) continue;
    const spot = after ? (after[1] !== undefined ? { line: Number(after[1]) } : spotOf(after[2]!)) : null;
    found.push({ start: match.index, end: match.index + (after ? whole.length : path.length), path, spot });
  }
  return found;
}
