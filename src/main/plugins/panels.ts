import * as path from 'node:path';
import { readType } from '../config/config';
import type { PluginTypeReport, PluginTypesReport } from '../../shared/panels';
import { panelTypeName } from '../../shared/plugins/manifest';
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
  return { types, out: [...leftOut, ...off.map((name) => ({ name, why: SWITCHED_OFF }))] };
}

/** The folders of the panel types the plugins in force list, for the watch; a plugin's own folder, which `.` names, is watched already. */
export function pluginTypeFolders(inForce: readonly LoadedPlugin[]): string[] {
  return inForce.flatMap((plugin) => plugin.manifest.panels.map((entry) => path.join(plugin.dir, entry)).filter((dir) => dir !== path.join(plugin.dir)));
}
