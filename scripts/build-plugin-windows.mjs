import { build } from 'esbuild';
import { globSync } from 'node:fs';
import path from 'node:path';

// Builds each shipped plugin's window code, `window.ts`, into `dist/plugins`, with its own stylesheets as `window.css`.
// The app's own stylesheets, which the plugin kit's components import, stay out of it: the window loads them already, and a plugin's copy loaded after them would apply them again later in the cascade, restyling the app's own elements while the plugin is loaded.

const SRC = path.resolve(import.meta.dirname, '..', 'src');

/** Each stylesheet under the app's `src/` read as empty. */
const leaveAppStylesheets = {
  name: 'leave-app-stylesheets',
  setup(on) {
    on.onResolve({ filter: /\.css$/ }, (args) => {
      const file = path.resolve(args.resolveDir, args.path);
      return file.startsWith(`${SRC}${path.sep}`) ? { path: file, namespace: 'app-stylesheet' } : undefined;
    });
    on.onLoad({ filter: /.*/, namespace: 'app-stylesheet' }, () => ({ contents: '', loader: 'css' }));
  },
};

await build({
  entryPoints: globSync('bundled/plugins/*/*/window.ts'),
  bundle: true,
  format: 'esm',
  platform: 'browser',
  minify: true,
  outbase: 'bundled/plugins',
  outdir: 'dist/plugins',
  sourcemap: true,
  plugins: [leaveAppStylesheets],
  logLevel: 'warning',
});
