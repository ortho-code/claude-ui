import { build } from 'esbuild';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';

// Builds the main process into `dist/main`: `main.js`, and a file for each piece of it that runs as a process or a worker of its own, with every module of the app's they import built in.
// The packages in `dependencies` stay as they are, loaded from `node_modules`.
// `tsc` type-checks the same code and writes nothing.

const root = path.resolve(import.meta.dirname, '..');

/** Finds the built files from its own folder, which is right in `main.js` alone. */
const BUILT_FILES = 'src/main/built-files.ts';

const { metafile } = await build({
  absWorkingDir: root,
  entryPoints: ['src/main/main.ts', 'src/main/plugins/host-entry.ts', 'src/main/plugins/worker-entry.ts', 'src/main/command/cli.ts'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  packages: 'external',
  outbase: 'src',
  outdir: 'dist',
  sourcemap: true,
  metafile: true,
  logLevel: 'warning',
});

for (const [output, { inputs }] of Object.entries(metafile.outputs)) {
  if (output !== 'dist/main/main.js' && BUILT_FILES in inputs) throw new Error(`${output} holds ${BUILT_FILES}, whose paths are right in dist/main/main.js alone`);
}

// What an earlier build wrote and this one does not would still be packed.
// It goes only once this build has written its own, since an app running from this folder starts the plugins' host and new windows from these files.
const written = new Set([...Object.keys(metafile.outputs), 'dist/main/build-id.txt', 'dist/preload/preload.js', 'dist/preload/preload.js.map']);
for (const folder of ['dist/main', 'dist/preload', 'dist/shared', 'dist/kinds'].filter((name) => existsSync(path.join(root, name)))) {
  for (const entry of readdirSync(path.join(root, folder), { recursive: true, withFileTypes: true })) {
    const file = path.relative(root, path.join(entry.parentPath, entry.name));
    if (entry.isFile() && !written.has(file)) rmSync(path.join(root, file));
  }
}
