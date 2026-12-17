import { build } from 'esbuild';
import { globSync } from 'node:fs';
import path from 'node:path';

// Builds each shipped plugin's window code, `window.ts`, into `dist/plugins`, with its own stylesheets as `window.css`.

const SRC = path.resolve(import.meta.dirname, '..', 'src');

/** The app's components, which a plugin draws with through `app.look`, so its menus read the app's own settings and store rather than a copy's: everything in `ui/`, and the panel header's parts. */
const COMPONENTS = [`${SRC}/renderer/ui/`, `${SRC}/renderer/panels/headers`, `${SRC}/renderer/panels/tabs`, `${SRC}/renderer/panels/view-switch`];

/** Why a file of the app's under `src/` may not go into a plugin's bundle, or null where it may. */
function refusal(file) {
  // The window loads the app's stylesheets already, and a plugin's copy loaded after them would apply them again later in the cascade, restyling the app's own elements while the plugin is loaded.
  if (file.endsWith('.css')) return file.startsWith(`${SRC}${path.sep}`) ? "is one of the app's stylesheets, which the window loads already" : null;
  return COMPONENTS.some((start) => file.startsWith(start)) ? "is one of the app's components, which a plugin's window code draws with through app.look rather than bundling a copy" : null;
}

/** A plugin's window code reaching one of the app's components or stylesheets, through the plugin kit or otherwise, fails the build. */
const refuseAppParts = {
  name: 'refuse-app-parts',
  setup(on) {
    on.onResolve({ filter: /^\./ }, (args) => {
      const file = path.resolve(args.resolveDir, args.path);
      const why = refusal(file);
      return why === null ? undefined : { errors: [{ text: `${path.relative(SRC, file)} ${why}` }] };
    });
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
  plugins: [refuseAppParts],
  logLevel: 'warning',
});
