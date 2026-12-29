import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Where the app's files are in the packed plugin kit: `scripts/build-kit.mjs` puts this in the place of `test/app-files.ts`, and the files beside it, in the package's `app/`.

const app = path.resolve(import.meta.dirname, '../app');

export const builtWindowDir = path.join(app, 'window');

/** Named `.cjs`, since the package's own scripts are ES modules and the build writes the worker as CommonJS. */
export const pluginWorkerFile = path.join(app, 'worker-entry.cjs');

export const needsYouDir = path.join(app, 'needs-you');
export const viewsDir = path.join(app, 'views');

/** The build writes a shipped plugin's manifest and panel files beside its code, so one folder holds both. */
export const builtPluginsDir = path.join(app, 'plugins');
export const shippedPluginsDir = builtPluginsDir;

export const standInsDir = path.join(app, 'stand-ins');

export const standInForMain = (): Promise<string> => readFile(path.join(app, 'stand-in-for-main.js'), 'utf8');
