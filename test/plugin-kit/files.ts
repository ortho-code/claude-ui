import path from 'node:path';

// Where the app's files are that the code in this folder reads; the window checks' support code, which it uses, names its own.

const root = path.resolve(__dirname, '../..');

/** The needs-you categories and types the app ships. */
export const needsYouDir = path.join(root, 'bundled/needs-you');

/** The plugins the app ships, whose folder main marks as the app's own, and where the build writes them, their TypeScript bundled into the modules their manifests name. */
export const shippedPluginsDir = path.join(root, 'bundled/plugins');
export const builtPluginsDir = path.join(root, 'dist/plugins');

/** The kit's stand-in plugins, by vendor and name. */
export const standInsDir = path.join(root, 'packages/plugin-kit/src/window/stand-ins');
