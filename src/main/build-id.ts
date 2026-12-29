import { promises as fs } from 'node:fs';
import { buildIdFile } from './built-files';

/**
 * The id of this build of the code the main process runs: two builds of different code have different ids.
 * Throws when the build wrote none.
 */
export async function readBuildId(): Promise<string> {
  return (await fs.readFile(buildIdFile, 'utf8')).trim();
}
