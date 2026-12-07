import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { configFolders } from '../config/config';
import { readJsonc, readJsoncFolder } from '../config/jsonc';
import type { NeedsYouFile } from '../../shared/status/needs-you';
import { PLUGIN_NEEDS_YOU_DIR } from './needs-you';
import { log } from '../logs/log';
import { linkKinds } from '../../shared/links/registry';
import { checkPluginManifest } from '../../shared/plugins/manifest';
import { CORE_ROW_MARKS } from '../../shared/views/view';
import type { LoadedPlugin } from './runs';

/** The plugins the app ships, one folder each, built beside main's own folder: this file is `main/plugins/`, so two levels up. */
export const bundledPluginsDir = path.join(__dirname, '..', '..', 'plugins');

/**
 * The ids a plugin's kind cannot take: the kinds of link registered now and the row's own marks, whose ids a section's `hides` shares with the kinds and whose classes a kind's mark would take on.
 * Read before any plugin's kinds are registered.
 */
export function takenKindIds(): Set<string> {
  return new Set([...linkKinds().map((kind) => kind.id), ...CORE_ROW_MARKS]);
}

/**
 * The plugins that add links in each of `dirs`, the app's own folder first and then the person's, each folder in name order.
 * A plugin whose manifest is wrong, that adds no links, that is named as one read before it, or that names a kind of link another has taken, is left out whole, and the log says why; each one read takes its name and its kinds' ids from those the next may use, so a plugin of a person's own never takes one of a plugin the app ships that reads, switched off or not.
 */
export async function loadPlugins(dirs: readonly string[], taken: ReadonlySet<string>): Promise<LoadedPlugin[]> {
  const ids = new Set(taken);
  const names = new Set<string>();
  const loaded: LoadedPlugin[] = [];
  for (const dir of dirs) {
    for (const folder of await configFolders(dir)) {
      if (names.has(folder.name)) {
        log('warn', 'plugin', `${folder.dir} is not read: a plugin named ${folder.name} is read already, and a plugin is switched and kept by its name`);
        continue;
      }
      const plugin = await loadPlugin(folder.name, folder.dir, ids);
      if (!plugin) continue;
      names.add(plugin.name);
      for (const kind of plugin.manifest.links.kinds) ids.add(kind.id);
      loaded.push(plugin);
    }
  }
  return loaded;
}

async function loadPlugin(name: string, dir: string, taken: ReadonlySet<string>): Promise<LoadedPlugin | null> {
  let text: string;
  try {
    text = await fs.readFile(path.join(dir, 'plugin.json'), 'utf8');
  } catch (error) {
    log('warn', 'plugin', `plugins/${name}/plugin.json could not be read: ${(error as Error).message}`);
    return null;
  }
  // Comments and trailing commas, as every file in the config folder may carry.
  const parsed = readJsonc(text);
  if (!parsed.ok) {
    log('warn', 'plugin', `plugins/${name}/plugin.json does not parse: ${parsed.error}`);
    return null;
  }
  const checked = checkPluginManifest(name, dir, parsed.json, taken);
  for (const note of checked.notes) log('info', 'plugin', note);
  for (const problem of checked.problems) log('warn', 'plugin', problem);
  const manifest = checked.manifest;
  if (!manifest?.links) return null;
  const { run } = manifest.links;
  let script: Uint8Array = new Uint8Array();
  if (run !== null) {
    try {
      script = await fs.readFile(path.join(dir, run));
    } catch (error) {
      log('warn', 'plugin', `plugins/${name}/plugin.json: links.run ${run} could not be read: ${(error as Error).message}`);
      return null;
    }
  }
  return { name, dir, manifest: { ...manifest, links: manifest.links }, revision: revisionOf(text, script), added: [], needsYou: await readTypeFiles(name, dir), options: {} };
}

/** The files of a plugin's `needs-you/` folder; none without the folder, and a file that does not parse left out and logged. */
async function readTypeFiles(name: string, dir: string): Promise<NeedsYouFile[]> {
  let read: Awaited<ReturnType<typeof readJsoncFolder>>;
  try {
    read = await readJsoncFolder(path.join(dir, PLUGIN_NEEDS_YOU_DIR));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') log('warn', 'plugin', `plugins/${name}/${PLUGIN_NEEDS_YOU_DIR} could not be read: ${(error as Error).message}`);
    return [];
  }
  for (const unread of read.unread) log('warn', 'plugin', `plugins/${name}/${PLUGIN_NEEDS_YOU_DIR}/${unread}`);
  return read.files;
}

/** What a plugin is now: its manifest's text and its script's bytes, so a change to either hands it every session again. */
export function revisionOf(manifest: string, script: Uint8Array): string {
  return createHash('sha256').update(manifest).update('\0').update(script).digest('hex');
}
