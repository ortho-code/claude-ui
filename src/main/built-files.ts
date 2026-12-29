import * as path from 'node:path';

/**
 * Where the files the app loads at run time are, from this module's own folder: `dist/main/` as the app runs, since main is built into the one file `dist/main/main.js`, and `src/main/` as the tests load it, where the same paths lead to the place in `src/` each file is built from.
 * The other files built from `src/main`, each a process or a worker of its own, sit in other folders, where these paths would be wrong; the build refuses this module in them (`scripts/build-main.mjs`).
 */
const root = path.join(__dirname, '..', '..');
const built = path.join(__dirname, '..');

/** The main process itself, every module of main's in one file. */
export const mainFile = path.join(__dirname, 'main.js');

/** The id of this build of the code the main process runs, written by `npm run build:main` (`scripts/build-id.mjs`); absent when the code is loaded from `src/`. */
export const buildIdFile = path.join(__dirname, 'build-id.txt');

/** The `claude-ui` command (command/cli.ts). */
export const commandFile = path.join(__dirname, 'command', 'cli.js');

/** The plugins' host process (plugins/host-entry.ts). */
export const pluginHostFile = path.join(__dirname, 'plugins', 'host-entry.js');

export const preloadFile = path.join(built, 'preload', 'preload.js');
export const mainWindowPage = path.join(built, 'renderer', 'index.html');
export const pluginWindowPage = path.join(built, 'renderer', 'plugin-window.html');

/** The plugins the app ships, one folder each. */
export const bundledPluginsDir = path.join(built, 'plugins');

export const iconFile = path.join(root, 'assets', 'icon.png');
