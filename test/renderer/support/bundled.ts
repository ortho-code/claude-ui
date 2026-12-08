import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { readJsonc } from '../../../src/main/config/jsonc';
import { needsYouRegistry, type NeedsYouRegistry } from '../../../src/shared/status/needs-you';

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

/** The app's own needs-you categories and types, read from `bundled/needs-you/` by the check main makes of the files (`needsYouRegistry`), with no plugin's types among them. */
export function appNeedsYou(): NeedsYouRegistry {
  const { registry, problems } = needsYouRegistry(bundledFiles('needs-you'));
  if (problems.length > 0) throw new Error(`the app's own needs-you types do not read: ${problems.join(' ')}`);
  return registry;
}
