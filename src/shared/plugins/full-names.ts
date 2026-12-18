import type { Formerly } from '../query/parse';

/**
 * WHAT A PLUGIN ADDS IS NAMED BY ITS FULL NAME: `<vendor>/<name>/<id>`, its plugin's name and the thing's own id, everywhere it is named but the file that declares it (decisions 0370, 0375).
 */

/** The full name of what plugin `plugin`, `<vendor>/<name>`, declares as `own`. */
export const fullName = (plugin: string, own: string): string => `${plugin}/${own}`;

/** The part of a full name after its plugin's name, which was the whole name before names were full; null for a name of the app's own, which holds no `/`. */
export function bareOf(name: string): string | null {
  const parts = name.split('/');
  return parts.length === 3 ? parts[2]! : null;
}

/** A plugin's name or a full name as CSS writes it, each `/` as `--`: `claude-ui/pull-requests/pr` as `claude-ui--pull-requests--pr`. */
export const cssName = (name: string): string => name.replaceAll('/', '--');

/** Each bare name that exactly one of `names` has, by its full name: what a problem with a bare name names in its place. */
export function formerlyOf(names: Iterable<string>): Formerly {
  const byBare = new Map<string, string[]>();
  for (const name of new Set(names)) {
    const bare = bareOf(name);
    if (bare !== null) byBare.set(bare, [...(byBare.get(bare) ?? []), name]);
  }
  return new Map([...byBare].flatMap(([bare, fulls]) => (fulls.length === 1 ? [[bare, fulls[0]!] as const] : [])));
}
