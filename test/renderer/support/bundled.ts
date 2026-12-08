import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { readJsonc } from '../../../src/main/config/jsonc';

/**
 * Every `.jsonc` file the app ships in `bundled/<folder>/`, in the order of their names, each read with main's own reader, so the checks see the real files rather than a copy kept in step by hand.
 * A file that does not parse throws, naming it: it is a mistake in the app.
 */
export function bundledFiles(folder: string): { name: string; json: unknown }[] {
  return jsoncFilesIn(path.resolve(__dirname, '../../../bundled', folder));
}

/** Every `.jsonc` file in `dir`, in the order of their names, each read with main's own reader; a file that does not parse throws, naming it. */
export function jsoncFilesIn(dir: string): { name: string; json: unknown }[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith('.jsonc'))
    .sort()
    .map((name) => {
      const read = readJsonc(readFileSync(path.join(dir, name), 'utf8'));
      if (!read.ok) throw new Error(`${name}: ${read.error}`);
      return { name, json: read.json };
    });
}
