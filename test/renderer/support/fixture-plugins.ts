import path from 'node:path';
import { standInsDir } from '#app/files';
import { servePluginFolder } from './boot';

/** The fixture plugins, whose window code the page imports from the checks' origin, as the app imports a plugin's from its own scheme. */
const FIXTURE_PLUGINS = path.resolve(__dirname, '../../fixtures/plugins');

/** Serve fixture plugin `name`'s files, and answer where, as main tells a window where it serves a plugin's (`PluginWindow.base`). */
export const fixturePluginBase = (name: string): string => servePluginFolder(name, path.join(FIXTURE_PLUGINS, name));

/** The same for `name`, one of the plugin kit's stand-in plugins, which its package carries. */
export const standInPluginBase = (name: string): string => servePluginFolder(name, path.join(standInsDir, name));

/** Where `file` of fixture plugin `name` is on disk, as its main code is run from there. */
export const fixturePluginFile = (name: string, file: string): string => path.join(FIXTURE_PLUGINS, name, file);
