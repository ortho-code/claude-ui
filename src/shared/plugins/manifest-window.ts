import { fieldsOf, unknownFields } from '../helpers/fields';
import { MAIN_FIELDS, MANIFEST_OPENS_FIELDS, WINDOW_API, WINDOW_FIELDS, type MainPart, type OpensPart, type WindowPart } from './contract';
import { checkInside, checkNames, isObject, requiredText, type Said } from './manifest-fields';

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
  const api = field('api');
  if (api !== WINDOW_API) said.problems.push(api === undefined ? `window.api is missing (this build has ${WINDOW_API}).` : `window.api ${JSON.stringify(api)} is not a window API this build has (it has ${WINDOW_API}).`);
  for (const other of unknownFields(raw, WINDOW_FIELDS)) said.notes.push(`window: ${other} is not a field this build reads; it is ignored.`);
  return entry === null || api !== WINDOW_API ? null : { entry, styles, api };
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
