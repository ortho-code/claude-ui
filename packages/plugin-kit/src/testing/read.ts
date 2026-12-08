import { readFileSync } from 'node:fs';
import path from 'node:path';
import { readJsonc, readJsoncFolder } from '../../../../src/main/config/jsonc';
import type { PluginManifest } from '@claude-ui/plugin-kit';
import { checkPluginManifest } from '../../../../src/shared/plugins/manifest';
import { needsYouRegistry, pluginTypes, type NeedsYouRegistry, type NeedsYouType } from '../../../../src/shared/status/needs-you';
import { CORE_ROW_MARKS } from '../../../../src/shared/views/view';

/** A plugin as the app reads it: its checked manifest, its needs-you types placed in the app's categories, and what the app would log about either, its mistakes apart from its notes. */
export interface PluginRead {
  /** Its name, `<vendor>/<name>`, from its folder and its vendor's. */
  name: string;
  manifest: PluginManifest | null;
  types: NeedsYouType[];
  /** What keeps a part of the plugin from being used: the manifest whole, or a needs-you type. */
  problems: string[];
  /** What is noted and otherwise ignored, such as a field this build does not read. */
  notes: string[];
}

/** Each plugin read with the app's needs-you types, its own in place of any of its kinds', which say whose turn a state is: kept out of what a test is given, as the app's own business. */
const registries = new WeakMap<PluginRead, NeedsYouRegistry>();

/** The needs-you types a plugin read here is drawn by (`drawnAs`). */
export function registryOf(plugin: PluginRead): NeedsYouRegistry {
  const registry = registries.get(plugin);
  if (registry === undefined) throw new Error('the plugin was not read by readPlugin');
  return registry;
}

/** The needs-you categories and types the app ships, from its `bundled/needs-you/`, which a plugin's types are placed in and checked against. */
async function appNeedsYou(): Promise<NeedsYouRegistry> {
  const { files } = await readJsoncFolder(path.resolve(__dirname, '../../../../bundled/needs-you'));
  const { registry, problems } = needsYouRegistry(files);
  if (problems.length > 0) throw new Error(`the app's own needs-you types do not read: ${problems.join(' ')}`);
  return registry;
}

/** `read`, kept with the needs-you types it is drawn by. */
function kept(read: PluginRead, registry: NeedsYouRegistry): PluginRead {
  registries.set(read, registry);
  return read;
}

/**
 * The plugin in `dir`, read as the app reads it: its `plugin.json` checked against the row's own marks, which no kind may take, and the types of its `needs-you/` folder checked against its own kinds, their roles and the app's categories.
 * The kinds of other plugins are not known here, so a kind another plugin also declares is not refused.
 */
export async function readPlugin(dir: string): Promise<PluginRead> {
  const name = `${path.basename(path.dirname(dir))}/${path.basename(dir)}`;
  const app = await appNeedsYou();
  const read = readJsonc(readFileSync(path.join(dir, 'plugin.json'), 'utf8'));
  if (!read.ok) return kept({ name, manifest: null, types: [], problems: [`plugins/${name}/plugin.json does not parse: ${read.error}`], notes: [] }, app);
  const checked = checkPluginManifest(name, dir, read.json, new Set(CORE_ROW_MARKS));
  const kinds = checked.manifest?.links?.kinds ?? [];
  const ownKinds = new Set(kinds.map((kind) => kind.id));
  const folder = await readJsoncFolder(path.join(dir, 'needs-you')).catch(() => ({ files: [], unread: [] }));
  const { types, problems } = pluginTypes(folder.files, {
    kinds: [...ownKinds],
    rolesOf: (of) => {
      const roles = kinds.find((kind) => kind.id === of)?.roles ?? [];
      return roles.length === 0 ? null : roles.map((role) => role.value);
    },
    categories: new Set(app.categories.map((category) => category.id)),
    // The app's own types of the plugin's kinds give way to the plugin's, as they will once it is in force.
    taken: new Set(app.types.filter((type) => type.of === null || !ownKinds.has(type.of)).map((type) => type.id)),
  });
  const registry: NeedsYouRegistry = { ...app, types: [...app.types.filter((type) => type.of === null || !ownKinds.has(type.of)), ...types] };
  return kept({ name, manifest: checked.manifest, types, problems: [...checked.problems, ...folder.unread, ...problems], notes: checked.notes }, registry);
}
