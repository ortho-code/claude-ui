import { build } from 'esbuild';

// Builds the preload into one file, `dist/preload/preload.js` unless the first argument names another.
// A window's preload runs sandboxed, where `require` reaches Electron's own modules alone: every module of the app's it imports, such as a constant from `src/shared/`, is built into it, or the preload fails to load and the window has no bridge.

await build({
  entryPoints: ['src/preload/preload.ts'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  external: ['electron'],
  outfile: process.argv[2] ?? 'dist/preload/preload.js',
  sourcemap: true,
  logLevel: 'warning',
});
