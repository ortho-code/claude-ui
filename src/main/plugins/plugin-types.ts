import * as path from 'node:path';
import { readType } from '../config/type-read';
import type { PluginTypeReport } from '../../shared/panels';
import { panelTypeName } from '../../shared/plugins/manifest';

/** Each folder plugin `name` in `dir` lists in `panels`, read as one in `panel-types/` is and named `<vendor>/<plugin>/<folder>`. */
export function pluginTypesOf(name: string, dir: string, panels: readonly string[]): Promise<PluginTypeReport[]> {
  return Promise.all(
    panels.map(async (entry): Promise<PluginTypeReport> => {
      const type = await readType(`${name}/${panelTypeName(entry, name)}`, path.join(dir, entry));
      return { ...type, plugin: name, folder: path.posix.join('plugins', name, entry) };
    }),
  );
}
