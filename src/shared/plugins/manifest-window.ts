import { fieldsOf, unknownFields } from '../helpers/fields';
import { cssName } from './full-names';
import { MAIN_FIELDS, MANIFEST_OPENS_FIELDS, WINDOW_API, WINDOW_API_MINOR, WINDOW_FIELDS, type MainPart, type OpensPart, type WindowPart } from '@ortho-code/claude-ui-plugin-kit';
import { checkInside, checkNames, isObject, requiredText, type Said } from './manifest-fields';
import { APP_TOKENS } from './tokens';
import { ID_PATTERN } from '../panels';

/** The parts of a plugin's manifest about its window code: `window`, its module and stylesheets, `opens`, what it opens, and `main`, its main-side code, which its window code calls. */

/** A file of the plugin's window code, inside its folder and ending in one of `endings`, named at `at`. */
function checkCodeFile(raw: unknown, at: string, endings: readonly string[], said: Said): string | null {
  const file = checkInside(raw, at, said);
  if (file === null || endings.some((ending) => file.endsWith(ending))) return file;
  said.problems.push(`${at} ${file} is not a ${endings.join(' or ')} file.`);
  return null;
}

/** Its window code: the module the window loads, the stylesheets loaded with it, and the window API it is written against, which has to be the one this build has. */
export function checkWindow(raw: unknown, said: Said): WindowPart | null {
  if (raw === undefined) return null;
  if (!isObject(raw)) {
    said.problems.push('window is not an object.');
    return null;
  }
  const field = fieldsOf(raw, WINDOW_FIELDS);
  const entry = checkCodeFile(field('entry'), 'window.entry', ['.js', '.mjs'], said);
  const styles = checkNames(field('styles'), 'window.styles', said, (style, at) => checkCodeFile(style, at, ['.css'], said));
  const api = checkApi(field('api'), said);
  const start = field('start') ?? false;
  if (typeof start !== 'boolean') said.problems.push('window.start is not true or false.');
  for (const other of unknownFields(raw, WINDOW_FIELDS)) said.notes.push(`window: ${other} is not a field this build reads; it is ignored.`);
  return entry === null || !api || typeof start !== 'boolean' ? null : { entry, styles, api: WINDOW_API, start };
}

/** The window API this build has, as a manifest names it. */
const HAS = `${WINDOW_API}.${WINDOW_API_MINOR}`;

/** Whether `raw`, the window API a manifest names, is one this build has: a whole number, its minor 0, or text such as "1.0", of this build's major and a minor no newer than its own. */
function checkApi(raw: unknown, said: Said): boolean {
  if (raw === undefined) {
    said.problems.push(`window.api is missing (this build has ${HAS}).`);
    return false;
  }
  const named: [number, number] | null = typeof raw === 'number' && Number.isInteger(raw) ? [raw, 0] : typeof raw === 'string' && /^\d+(\.\d+)?$/.test(raw) ? [Number(raw.split('.')[0]), Number(raw.split('.')[1] ?? 0)] : null;
  if (named === null) {
    said.problems.push(`window.api ${JSON.stringify(raw)} is not a version: give a whole number or major.minor, such as "${HAS}".`);
    return false;
  }
  const [major, minor] = named;
  const written = minor === 0 && typeof raw === 'number' ? `${major}` : `${major}.${minor}`;
  if (major !== WINDOW_API) said.problems.push(`window.api ${written} is not a window API this build has (it has ${HAS}).`);
  else if (minor > WINDOW_API_MINOR) said.problems.push(`window.api ${written} is newer than this build's ${HAS}: it needs a later version of the app.`);
  return major === WINDOW_API && minor <= WINDOW_API_MINOR;
}

/** A pattern of `opens.file`: a file's name, `*` standing for any run of characters, never a folder. */
function checkFilePattern(raw: unknown, at: string, said: Said): string | null {
  const pattern = requiredText(raw, at, said);
  if (!pattern?.includes('/')) return pattern;
  said.problems.push(`${at} ${pattern} names a folder; give a file's name, such as *.txt.`);
  return null;
}

/** What its window code opens, which needs window code to open it, and has to name something. */
export function checkOpens(raw: unknown, hasWindow: boolean, said: Said): OpensPart | null {
  if (raw === undefined) return null;
  if (!isObject(raw)) {
    said.problems.push('opens is not an object.');
    return null;
  }
  const field = fieldsOf(raw, MANIFEST_OPENS_FIELDS);
  const file = checkNames(field('file'), 'opens.file', said, (pattern, at) => checkFilePattern(pattern, at, said));
  const page = field('page') ?? false;
  if (typeof page !== 'boolean') said.problems.push('opens.page is not true or false.');
  if (!hasWindow) said.problems.push('opens is for window code, and window is missing.');
  const patterns = field('file');
  if ((patterns === undefined || (Array.isArray(patterns) && patterns.length === 0)) && page !== true) said.problems.push('opens names nothing: give file patterns, or page: true.');
  for (const other of unknownFields(raw, MANIFEST_OPENS_FIELDS)) said.notes.push(`opens: ${other} is not a field this build reads; it is ignored.`);
  return { file, page: page === true };
}

/** Its main-side code, which only its window code calls, so it needs window code. */
export function checkMain(raw: unknown, hasWindow: boolean, said: Said): MainPart | null {
  if (raw === undefined) return null;
  if (!isObject(raw)) {
    said.problems.push('main is not an object.');
    return null;
  }
  const field = fieldsOf(raw, MAIN_FIELDS);
  const entry = checkCodeFile(field('entry'), 'main.entry', ['.js', '.mjs'], said);
  if (!hasWindow) said.problems.push('main is for a plugin with window code, which calls it, and window is missing.');
  for (const other of unknownFields(raw, MAIN_FIELDS)) said.notes.push(`main: ${other} is not a field this build reads; it is ignored.`);
  return entry === null ? null : { entry };
}

/** The full name a token `name` of plugin `plugin` is set on the window's root by: a double dash between its vendor, its plugin and its name, which no app token and no token's name holds, so no two meet. */
export const pluginToken = (plugin: string, name: string): string => `--${cssName(plugin)}--${name}`;

/** A token's short name: lowercase letters and digits, in words joined by single dashes. */
const TOKEN_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Its own tokens, which its stylesheets draw with: each a short name and a CSS value, the `var(…)` in it naming the app's tokens or its own, so a look of the app's reaches them too.
 * Tokens are for window code to draw with, so they need it.
 */
export function checkTokens(raw: unknown, plugin: string, hasWindow: boolean, said: Said): Record<string, string> {
  if (raw === undefined) return {};
  if (!isObject(raw)) {
    said.problems.push('tokens is not an object of names and values.');
    return {};
  }
  if (!hasWindow) said.problems.push('tokens is for window code, which draws with them, and window is missing.');
  if (plugin.includes('--')) said.problems.push(`tokens needs a plugin name without a double dash, which its tokens' names are joined by; ${plugin} has one.`);
  const own = new Set(Object.keys(raw).map((name) => pluginToken(plugin, name)));
  const known = new Set<string>([...APP_TOKENS, ...own]);
  const tokens: Record<string, string> = {};
  for (const [name, value] of Object.entries(raw)) {
    if (!TOKEN_NAME.test(name)) said.problems.push(`tokens: ${name} is not lowercase letters and digits in words joined by single dashes.`);
    else if (typeof value !== 'string' || value.trim() === '') said.problems.push(`tokens.${name} is not a CSS value.`);
    else {
      const named = [...value.matchAll(/var\(\s*(--[\w-]+)/gi)].map((match) => match[1]!);
      const unknown = named.filter((token) => !known.has(token));
      if (unknown.length > 0) said.problems.push(`tokens.${name} names ${unknown.join(', ')}, which neither the app nor this plugin declares.`);
      else if (named.includes(pluginToken(plugin, name))) said.problems.push(`tokens.${name} names itself.`);
      else tokens[name] = value;
    }
  }
  return tokens;
}

/** The ids of the marks its window code draws on a session, each lowercase letters, digits, hyphens and underscores, none twice; marks are drawn by window code, so they need it. */
export function checkMarks(raw: unknown, hasWindow: boolean, said: Said): string[] {
  if (raw === undefined) return [];
  if (!hasWindow) said.problems.push('marks is for window code, which draws them, and window is missing.');
  return checkNames(raw, 'marks', said, (entry, at) => {
    const id = requiredText(entry, at, said);
    if (id !== null && !ID_PATTERN.test(id)) said.problems.push(`${at} ${JSON.stringify(id)} is not lowercase letters, digits, hyphens and underscores.`);
    return id !== null && ID_PATTERN.test(id) ? id : null;
  });
}
