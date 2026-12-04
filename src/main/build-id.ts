import { promises as fs } from 'node:fs';
import * as path from 'node:path';

/** Written by `npm run build:main` beside this module's compiled copy (`scripts/build-id.mjs`); absent when the code is loaded from `src/`. */
const ID_FILE = path.join(__dirname, 'build-id.txt');

/**
 * The id of this build of the code the main process runs: two builds of different code have different ids.
 * Throws when the build wrote none.
 */
export async function readBuildId(): Promise<string> {
  return (await fs.readFile(ID_FILE, 'utf8')).trim();
}
