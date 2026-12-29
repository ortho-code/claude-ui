import type { PluginAbout, PluginNotInForce, PluginsForSettings } from '../../shared/plugins/settings';
import { pluginAbout } from '../../shared/plugins/about';
import { NO_SUCH_PLUGIN, pluginsInForceNow, pluginsLeftOutNow, pluginsOffLeftOutNow, pluginsReadNow, pluginsSwitchedOffNow } from './in-force';
import { pluginsOut } from './panels';
import type { LoadedPlugin } from './runs';

/** Whether `name`, one read from the plugin folders, is a plugin's: a folder in the wrong place is named with a slash at its end. */
const isPluginName = (name: string): boolean => !name.endsWith('/');

/** What main tells Settings of the plugins, as last read. */
export function pluginsForSettings(): PluginsForSettings {
  const [inForce, leftOut, off] = [pluginsInForceNow(), pluginsLeftOutNow(), pluginsSwitchedOffNow()];
  const kinds = pluginsReadNow().flatMap((plugin) => plugin.manifest.links.kinds);
  const about = (plugin: LoadedPlugin): PluginAbout => pluginAbout({ ...plugin, views: plugin.views.files }, kinds);
  const read = new Map(pluginsReadNow().map((plugin) => [plugin.name, plugin]));
  const notInForce = (name: string, isOff: boolean, why: string | null): PluginNotInForce => {
    const plugin = read.get(name);
    return { name, title: plugin?.manifest.title ?? name, about: plugin ? about(plugin) : null, off: isOff, why };
  };
  return {
    inForce: inForce.map((plugin) => ({ name: plugin.name, title: plugin.manifest.title, options: plugin.manifest.options, code: plugin.manifest.window !== null, about: about(plugin) })),
    notInForce: [
      ...leftOut.filter(({ name, why }) => isPluginName(name) && why !== NO_SUCH_PLUGIN).map(({ name, why }) => notInForce(name, false, why)),
      ...off.filter(isPluginName).map((name) => notInForce(name, true, pluginsOffLeftOutNow().find((left) => left.name === name)?.why ?? null)),
    ],
    leftOut,
    out: pluginsOut({ leftOut, off }),
    views: { files: inForce.flatMap((plugin) => plugin.views.files), unread: inForce.flatMap((plugin) => plugin.views.unread) },
  };
}
