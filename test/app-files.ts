import path from 'node:path';
import { build } from 'esbuild';

// Where the app's files are that the plugin kit's testing and window parts read, and the window's checks with them: imported as `#app/files`, so each path is named once, and never found by a module from its own folder.

const root = path.resolve(__dirname, '..');

/** The window as it ships, `npm run build`'s output, which `npm run test:renderer` builds first. */
export const builtWindowDir = path.join(root, 'dist/renderer');

/** The worker the app runs a plugin's main code in, as `npm run build` wrote it. */
export const pluginWorkerFile = path.join(root, 'dist/main/plugins/worker-entry.js');

/** What the app ships as a person's own files would be: its needs-you categories and types, and its view. */
export const needsYouDir = path.join(root, 'bundled/needs-you');
export const viewsDir = path.join(root, 'bundled/views');

/** The plugins the app ships, whose folder main marks as the app's own, and where the build writes them, their TypeScript bundled into the modules their manifests name. */
export const shippedPluginsDir = path.join(root, 'bundled/plugins');
export const builtPluginsDir = path.join(root, 'dist/plugins');

/** The kit's stand-in plugins, by vendor and name. */
export const standInsDir = path.join(root, 'packages/plugin-kit/src/window/stand-ins');

/** The script the window's checks put in the page before the window's own, its stand-in for main: bundled straight from the source, so no file on disk goes stale. */
export async function standInForMain(): Promise<string> {
  const bundle = await build({ entryPoints: [path.join(root, 'test/renderer/support/install.ts')], bundle: true, write: false, format: 'iife', platform: 'browser', logLevel: 'silent' });
  return bundle.outputFiles[0].text;
}
