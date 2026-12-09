import * as path from 'node:path';
import { readType } from '../config/config';
import { pluginDataDir } from '../paths';
import type { PluginTypeReport, PluginTypesReport } from '../../shared/panels';
import { isNodeScript, panelTypeName } from '../../shared/plugins/manifest';
import type { PluginLeftOut } from '../../shared/plugins/settings';
import type { LoadedPlugin } from './runs';

/** What the plugins say of themselves that the layout's read needs: those in force, those left out and those switched off. */
export interface PluginsNow {
  inForce: readonly LoadedPlugin[];
  leftOut: readonly PluginLeftOut[];
  off: readonly string[];
}

/** What a plugin switched off says of each of its types an entry names. */
export const SWITCHED_OFF = 'it is switched off in the settings';

/**
 * The panel types of the plugins in force, each folder a plugin's `panels` lists read as one in `panel-types/` is and named `<vendor>/<plugin>/<folder>`, read afresh so an edit to a manifest shows without the plugins being read again; and the plugins not in force, each with why.
 */
export async function pluginTypes({ inForce, leftOut, off }: PluginsNow): Promise<PluginTypesReport> {
  const types = await Promise.all(
    inForce.flatMap((plugin) =>
      plugin.manifest.panels.map(async (entry): Promise<PluginTypeReport> => {
        const type = await readType(`${plugin.name}/${panelTypeName(entry, plugin.name)}`, path.join(plugin.dir, entry));
        return { ...type, plugin: plugin.name, folder: path.posix.join('plugins', plugin.name, entry) };
      }),
    ),
  );
  return { types, out: pluginsOut({ leftOut, off }) };
}

/** The plugins not in force, each with why: those left out, and those switched off. */
export const pluginsOut = ({ leftOut, off }: Omit<PluginsNow, 'inForce'>): PluginLeftOut[] => [...leftOut, ...off.map((name) => ({ name, why: SWITCHED_OFF }))];

/**
 * Whether `script` may start as a panel type of `plugin`: the plugin's data folder while it is in force and the script is JavaScript inside a folder of a type it lists, else why not.
 */
export function pluginPanelRun(inForce: readonly LoadedPlugin[], plugin: string, script: string): { data: string } | string {
  const found = inForce.find((each) => each.name === plugin);
  if (found === undefined) return `${plugin} is not in force, so its panel types do not run`;
  if (!isNodeScript(script)) return `${script} is not a .js or .mjs file, which every script a plugin runs is`;
  const inside = found.manifest.panels.some((entry) => {
    const relative = path.relative(path.join(found.dir, entry), script);
    return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
  });
  return inside ? { data: path.join(pluginDataDir, plugin) } : `${script} is not inside a panel type ${plugin} lists`;
}

/** The folders of the panel types, and of the needs-you type files and view files, the plugins in force list, each once, for the watch; a plugin's own folder is watched already. */
export function pluginListedFolders(inForce: readonly LoadedPlugin[]): string[] {
  const folderOf = (plugin: LoadedPlugin, file: string): string => path.dirname(path.join(plugin.dir, file));
  const folders = inForce.flatMap((plugin) =>
    [...plugin.manifest.panels.map((entry) => path.join(plugin.dir, entry)), ...[...plugin.manifest.needsYou, ...plugin.manifest.views].map((file) => folderOf(plugin, file))].filter((dir) => dir !== path.join(plugin.dir)),
  );
  return [...new Set(folders)];
}
