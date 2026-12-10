import { escapes, isFixedPath } from '../helpers/path-check';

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
