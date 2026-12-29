import * as path from 'node:path';
import { ipcMain, protocol } from 'electron';
import { panelTypeName } from '../../shared/plugins/manifest';
import { pluginToken } from '../../shared/plugins/manifest-window';
import { pluginBase, PLUGIN_SCHEME, withoutLoad, type PluginWindow } from '../../shared/plugins/window';
import { servedFile } from '../files/served';
import { pluginWindowsLeftOut } from './frozen';
import { pluginsInForceNow } from './in-force';
import { bundledPluginsDir } from '../built-files';
import type { LoadedPlugin } from './runs';

/**
 * A PLUGIN'S WINDOW CODE, served from its folder under an address scheme only the app's windows load, so the window imports a plugin's module from it and nothing else on disk.
 * Only the plugins in force with window code are served, each from its own folder and below.
 */

/** Declares the scheme as one a module can be imported from, which only works before the app is ready. */
export function declarePluginScheme(): void {
  protocol.registerSchemesAsPrivileged([{ scheme: PLUGIN_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);
}

/** Serves the plugins' window code, once the app is ready, and answers the window's ask for the plugins that have some. */
export function registerPluginScheme(): void {
  protocol.handle(PLUGIN_SCHEME, (request) => servePluginFile(request.url, pluginsInForceNow()));
  ipcMain.handle('plugins:windows', pluginWindowsNow);
}

/** The plugins in force with window code, as the window is told of them; none on a start that leaves their window code out. */
export const pluginWindowsNow = (): PluginWindow[] => (pluginWindowsLeftOut() ? [] : pluginWindows(pluginsInForceNow()));

/** Whether the plugin in `dir` is one the app ships: inside the folder of those, which a path on another drive never is. */
const shipped = (dir: string): boolean => {
  const inside = path.relative(bundledPluginsDir, dir);
  return !inside.startsWith('..') && !path.isAbsolute(inside);
};

/** The plugins of `plugins` that have window code, as the window is told of them. */
export function pluginWindows(plugins: readonly LoadedPlugin[]): PluginWindow[] {
  return plugins.flatMap(({ name, dir, manifest, unread }) =>
    manifest.window ? [{ name, title: manifest.title, requires: manifest.requires, recommends: manifest.recommends, unread, base: pluginBase(name), window: manifest.window, opens: manifest.opens, bundled: shipped(dir), panelTypes: manifest.panels.map((entry) => `${name}/${panelTypeName(entry, name)}`), main: manifest.main !== null, tokens: Object.fromEntries(Object.entries(manifest.tokens).map(([token, value]) => [pluginToken(name, token), value])), marks: manifest.marks }] : [],
  );
}

/** The response to the window's request for `url`: a file of the folder of a plugin of `plugins` with window code, or 404 for anything else. */
export async function servePluginFile(url: string, plugins: readonly LoadedPlugin[]): Promise<Response> {
  const parsed = new URL(url);
  const [name, ...rest] = decodeURIComponent(parsed.pathname).replace(/^\/+/, '').split('/');
  const plugin = plugins.find((each) => each.name === `${parsed.hostname}/${name}` && each.manifest.window !== null);
  const served = plugin ? await servedFile(plugin.dir, withoutLoad(rest.join('/'))) : null;
  if (!served) return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  return new Response(served.body, { headers: { 'content-type': served.type, 'cache-control': 'no-store', 'access-control-allow-origin': '*' } });
}
