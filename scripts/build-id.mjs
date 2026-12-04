// Names a build of the code the main process runs with a hash of every file of it, and writes that id beside the compiled main code, where the app reads it at launch.
// Run by `build:main` after `tsc`, with the build's output folder: `node scripts/build-id.mjs dist`.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as path from 'node:path';

// The folders `tsconfig.main.json` compiles into the output folder.
const MAIN_PROCESS_FOLDERS = ['main', 'preload', 'shared', 'kinds'];
// Read by `src/main/build-id.ts` from beside its compiled copy, so it must stay in the same folder; it is left out of its own hash.
const ID_FILE = path.join('main', 'build-id.txt');

const dist = process.argv[2];
if (!dist) throw new Error('usage: node scripts/build-id.mjs <output folder>');

const files = MAIN_PROCESS_FOLDERS.flatMap((folder) =>
  readdirSync(path.join(dist, folder), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dist, path.join(entry.parentPath, entry.name))),
)
  .filter((file) => file !== ID_FILE)
  .sort();

const hash = createHash('sha256');
for (const file of files) hash.update(file).update('\0').update(readFileSync(path.join(dist, file)));
writeFileSync(path.join(dist, ID_FILE), hash.digest('hex'));
