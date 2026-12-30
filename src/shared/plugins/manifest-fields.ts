import { isFixedPath } from '@ortho-code/claude-ui-plugin-kit/internal/shared';
import { escapes } from '../helpers/path-check';
import { fieldsOf, unknownFields } from '../helpers/fields';
import { ID_PATTERN } from '../panels';
import { PILL_FIELDS, type KindManifest, type IconName } from '@ortho-code/claude-ui-plugin-kit';
import { ICON_NAMES, isIconName } from '../helpers/icons';

/** The icon a mark whose `icon` this build does not have is drawn with. */
export const FALLBACK_ICON: IconName = 'list';

/** The `icon` under `at`, by name from the app's set: it, or `FALLBACK_ICON` with a note for one this build does not have. */
export function checkIcon(raw: unknown, at: string, said: Said): IconName {
  if (isIconName(raw)) return raw;
  said.notes.push(`${at}.icon ${JSON.stringify(raw)} is not an icon this build has (it has: ${ICON_NAMES.join(', ')}); the ${FALLBACK_ICON} icon is used.`);
  return FALLBACK_ICON;
}

/** The checks every part of a plugin's manifest is read with: a text, a list, a list of names, a path inside the plugin's folder; each says what is wrong into `Said` rather than throwing. */

export const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Where a check's sentences go. */
export interface Said {
  problems: string[];
  notes: string[];
}

/** A text field that has to be there and not blank: the value, or null with the problem said. */
export function requiredText(value: unknown, name: string, said: Said): string | null {
  if (value === undefined) said.problems.push(`${name} is missing.`);
  else if (typeof value !== 'string') said.problems.push(`${name} is not a string.`);
  else if (value.trim() === '') said.problems.push(`${name} is empty.`);
  else return value;
  return null;
}

/** A JSON Pointer at `name`, such as `example`, `""` for the whole; null with the problem said. */
export function requiredPointer(value: unknown, name: string, example: string, said: Said): string | null {
  if (typeof value === 'string' && (value === '' || value.startsWith('/'))) return value;
  said.problems.push(`${name} ${JSON.stringify(value)} is not a JSON Pointer, such as "${example}", or "" for the whole.`);
  return null;
}

/** An entry's own `id` at `at`: lowercase letters, digits, hyphens and underscores, one no other `what` of the plugin in `taken` has; null with the problem said. */
export function ownId(value: unknown, at: string, taken: ReadonlySet<string>, what: string, said: Said): string | null {
  const id = requiredText(value, `${at}.id`, said);
  if (id === null) return null;
  if (!ID_PATTERN.test(id)) said.problems.push(`${at}.id ${JSON.stringify(id)} is not lowercase letters, digits, hyphens and underscores.`);
  else if (taken.has(id)) said.problems.push(`${at}.id ${id} is another ${what}'s of the plugin.`);
  else return id;
  return null;
}

/** A text field that may be left out or null for none. */
export function optionalText(value: unknown, name: string, said: Said): string | null {
  if (value === undefined || value === null) return null;
  return requiredText(value, name, said);
}

/** A list field that has to be an array: its entries, each checked by `check` under `at[index]`. */
export function checkList<T>(raw: unknown, at: string, said: Said, check: (entry: unknown, at: string) => T | null): T[] {
  if (!Array.isArray(raw)) {
    said.problems.push(raw === undefined ? `${at} is missing.` : `${at} is not an array.`);
    return [];
  }
  return raw.map((entry: unknown, index) => check(entry, `${at}[${index}]`)).filter((checked): checked is T => checked !== null);
}

/** A list of names, such as `requires` and `adds`, each one `named` allows, none twice; empty where left out. */
export function checkNames(raw: unknown, at: string, said: Said, named: (entry: unknown, at: string) => string | null): string[] {
  if (raw === undefined) return [];
  const names = checkList(raw, at, said, named);
  const seen = new Set<string>();
  for (const name of names) {
    if (seen.has(name)) said.problems.push(`${at} names ${name} twice.`);
    seen.add(name);
  }
  return names;
}

/** A path of a file or folder of the plugin's own, named at `at`. */
export function checkInside(raw: unknown, at: string, said: Said): string | null {
  const given = requiredText(raw, at, said);
  // Inside the folder, so a plugin is whole when its folder is copied and nobody's file is reached through somebody else's plugin.
  if (given !== null && (isFixedPath(given) || escapes(given))) {
    said.problems.push(`${at} ${given} is not inside the plugin's folder; give a path relative to it.`);
    return null;
  }
  return given;
}

/** A pill under `at`, which writes a term into the filter: its words and tooltip, or null for none or with the problem said. */
export function checkPill(value: unknown, at: string, said: Said): KindManifest['pill'] {
  if (value === undefined || value === null) return null;
  if (!isObject(value)) {
    said.problems.push(`${at}.pill is not an object.`);
    return null;
  }
  const field = fieldsOf(value, PILL_FIELDS);
  const words = requiredText(field('words'), `${at}.pill.words`, said);
  const tooltip = requiredText(field('tooltip'), `${at}.pill.tooltip`, said);
  for (const other of unknownFields(value, PILL_FIELDS)) said.notes.push(`${at}.pill: ${other} is not a field this build reads; it is ignored.`);
  return words !== null && tooltip !== null ? { words, tooltip } : null;
}
