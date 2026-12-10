import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { configFolders } from '../config/config';
import { readJsonc, readJsoncFiles } from '../config/jsonc';
import type { NeedsYouFile } from '../../shared/status/needs-you';
import { log } from '../logs/log';
import type { PluginLeftOut } from '../../shared/plugins/settings';
import { linkKinds } from '../../shared/links/registry';
import { APP_VENDOR, checkPluginManifest } from '../../shared/plugins/manifest';
import type { LinksPart } from '../../shared/plugins/contract';
import { CORE_ROW_MARKS, pluginViewFiles, type ViewFilesRead } from '../../shared/views/view';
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

/** The links of a plugin that adds none, only panels: no kinds, nothing added to, no script. */
const NO_LINKS: LinksPart = { kinds: [], adds: [], records: [], run: null, interval: null, focus: null };

/** Whether a plugin adds links, so its kinds are registered and its script run; one that carries only panels does not. */
export const addsLinks = (plugin: LoadedPlugin): boolean => plugin.manifest.links.kinds.length > 0 || plugin.manifest.links.adds.length > 0;

/** Whether `dir` holds a manifest of its own, as a plugin's folder does. */
const holdsManifest = (dir: string): Promise<boolean> => fs.stat(path.join(dir, 'plugin.json')).then(
  (stat) => stat.isFile(),
  () => false,
);

/**
 * The plugins that add links or carry panels, the app's from `appDir` first and then the person's from `ownDir`, each in `<vendor>/<name>/`, vendors and then names in name order.
 * A plugin whose manifest is wrong, that adds nothing, or that names a kind of link another has taken, is left out whole, with why; each one read takes its kinds' ids from those the next may use, so a plugin of a person's own never takes one of a plugin the app ships that reads, switched off or not.
 * The person's own plugins cannot be of the app's vendor, so none is named as one the app ships; and a plugin folder straight in `plugins/`, without a vendor's folder around it, is not read, with where it goes.
 */
export async function loadPlugins(appDir: string, ownDir: string, taken: ReadonlySet<string>): Promise<{ loaded: LoadedPlugin[]; leftOut: PluginLeftOut[] }> {
  const ids = new Set(taken);
  const loaded: LoadedPlugin[] = [];
  const leftOut: PluginLeftOut[] = [];
  for (const { root, own } of [
    { root: appDir, own: false },
    { root: ownDir, own: true },
  ]) {
    for (const vendor of await configFolders(root)) {
      if (own && vendor.name === APP_VENDOR) {
        leftOut.push({ name: `plugins/${vendor.name}/`, why: `${APP_VENDOR} is the vendor of the plugins the app ships; put yours in a folder of a vendor of your own, such as plugins/acme/` });
        continue;
      }
      if (await holdsManifest(vendor.dir)) {
        leftOut.push({ name: `plugins/${vendor.name}/`, why: `a plugin sits in a folder of its vendor, plugins/<vendor>/<name>/; move it into one, such as plugins/acme/${vendor.name}/` });
        continue;
      }
      for (const folder of await configFolders(vendor.dir)) {
        const name = `${vendor.name}/${folder.name}`;
        const plugin = await loadPlugin(name, folder.dir, ids);
        if (typeof plugin === 'string') {
          leftOut.push({ name, why: plugin });
          continue;
        }
        for (const kind of plugin.manifest.links.kinds) ids.add(kind.id);
        loaded.push(plugin);
      }
    }
  }
  return { loaded, leftOut };
}

/** The plugin in `dir`, or why it is left out. */
async function loadPlugin(name: string, dir: string, taken: ReadonlySet<string>): Promise<LoadedPlugin | string> {
  let text: string;
  try {
    text = await fs.readFile(path.join(dir, 'plugin.json'), 'utf8');
  } catch (error) {
    return `plugins/${name}/plugin.json could not be read: ${(error as Error).message}`;
  }
  // Comments and trailing commas, as every file in the config folder may carry.
  const parsed = readJsonc(text);
  if (!parsed.ok) {
    return `plugins/${name}/plugin.json does not parse: ${parsed.error}`;
  }
  const checked = checkPluginManifest(name, dir, parsed.json, taken);
  for (const note of checked.notes) log('info', 'plugin', note);
  const manifest = checked.manifest;
  if (manifest === null) return checked.problems.join(' ');
  const links = manifest.links ?? NO_LINKS;
  const { run } = links;
  let script: Uint8Array = new Uint8Array();
  if (run !== null) {
    try {
      script = await fs.readFile(path.join(dir, run));
    } catch (error) {
      return `plugins/${name}/plugin.json: links.run ${run} could not be read: ${(error as Error).message}`;
    }
  }
  const windowRevision = manifest.window === null ? null : await windowRevisionOf(dir, [manifest.window.entry, ...manifest.window.styles], JSON.stringify(manifest.tokens));
  if (typeof windowRevision === 'object' && windowRevision !== null) return `plugins/${name}/plugin.json: window names ${windowRevision.file}, which could not be read: ${windowRevision.error}`;
  return { name, dir, manifest: { ...manifest, links }, revision: revisionOf(text, script), windowRevision, added: [], needsYou: await readTypeFiles(name, dir, manifest.needsYou), views: await readViewFiles(name, dir, manifest.views), options: {} };
}

/** The view files a plugin's manifest lists, ready to be checked with yours; one not there, or that does not parse, named among the unread and logged, as is one whose id cannot follow the plugin's name. */
async function readViewFiles(name: string, dir: string, listed: readonly string[]): Promise<ViewFilesRead> {
  const read = pluginViewFiles(name, await readJsoncFiles(dir, listed));
  for (const unread of read.unread) log('warn', 'plugin', unread);
  return read;
}

/** The needs-you type files a plugin's manifest lists, each by its path as listed; one not there, or that does not parse, left out and logged. */
async function readTypeFiles(name: string, dir: string, listed: readonly string[]): Promise<NeedsYouFile[]> {
  const read = await readJsoncFiles(dir, listed);
  for (const unread of read.unread) log('warn', 'plugin', `plugins/${name}/${unread}`);
  return read.files;
}

/** What a plugin's window code is now, from its `tokens` and the bytes of each of `files` in `dir`, in order; or the first that could not be read, with why. */
async function windowRevisionOf(dir: string, files: readonly string[], tokens: string): Promise<string | { file: string; error: string }> {
  const hash = createHash('sha256').update(tokens).update('\0');
  for (const file of files) {
    try {
      hash.update(file).update('\0').update(await fs.readFile(path.join(dir, file))).update('\0');
    } catch (error) {
      return { file, error: (error as Error).message };
    }
  }
  return hash.digest('hex');
}

/** What a plugin is now: its manifest's text and its script's bytes, so a change to either hands it every session again. */
export function revisionOf(manifest: string, script: Uint8Array): string {
  return createHash('sha256').update(manifest).update('\0').update(script).digest('hex');
}
