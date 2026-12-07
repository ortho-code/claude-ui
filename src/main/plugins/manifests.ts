import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { configFolders } from '../config/config';
import { readJsonc, readJsoncFolder } from '../config/jsonc';
import type { NeedsYouFile } from '../../shared/status/needs-you';
import { PLUGIN_NEEDS_YOU_DIR } from './needs-you';
import { log } from '../logs/log';
import { linkKinds } from '../../shared/links/registry';
import { APP_VENDOR, checkPluginManifest } from '../../shared/plugins/manifest';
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

/** Whether `dir` holds a manifest of its own, as a plugin's folder does. */
const holdsManifest = (dir: string): Promise<boolean> => fs.stat(path.join(dir, 'plugin.json')).then(
  (stat) => stat.isFile(),
  () => false,
);

/**
 * The plugins that add links, the app's from `appDir` first and then the person's from `ownDir`, each in `<vendor>/<name>/`, vendors and then names in name order.
 * A plugin whose manifest is wrong, that adds no links, or that names a kind of link another has taken, is left out whole, and the log says why; each one read takes its kinds' ids from those the next may use, so a plugin of a person's own never takes one of a plugin the app ships that reads, switched off or not.
 * The person's own plugins cannot be of the app's vendor, so none is named as one the app ships; and a plugin folder straight in `plugins/`, without a vendor's folder around it, is not read, and the log says where it goes.
 */
export async function loadPlugins(appDir: string, ownDir: string, taken: ReadonlySet<string>): Promise<LoadedPlugin[]> {
  const ids = new Set(taken);
  const loaded: LoadedPlugin[] = [];
  for (const { root, own } of [
    { root: appDir, own: false },
    { root: ownDir, own: true },
  ]) {
    for (const vendor of await configFolders(root)) {
      if (own && vendor.name === APP_VENDOR) {
        log('warn', 'plugin', `${vendor.dir} is not read: ${APP_VENDOR} is the vendor of the plugins the app ships; put yours in a folder of a vendor of your own, such as plugins/acme/`);
        continue;
      }
      if (await holdsManifest(vendor.dir)) {
        log('warn', 'plugin', `${vendor.dir} is not read: a plugin sits in a folder of its vendor, plugins/<vendor>/<name>/; move it into one, such as plugins/acme/${vendor.name}/`);
        continue;
      }
      for (const folder of await configFolders(vendor.dir)) {
        const plugin = await loadPlugin(`${vendor.name}/${folder.name}`, folder.dir, ids);
        if (!plugin) continue;
        for (const kind of plugin.manifest.links.kinds) ids.add(kind.id);
        loaded.push(plugin);
      }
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
