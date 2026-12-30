import { readFileSync } from 'node:fs';
import path from 'node:path';
import { readJsonc, readJsoncFiles, readJsoncFolder } from '../../../src/main/config/jsonc';
import type { KindManifest } from '@ortho-code/claude-ui-plugin-kit';
import type { PluginRead } from '../../../packages/plugin-kit/src/testing/interface';
import { needsYouDir } from '#app/files';
import type { LinkKind } from '../../../src/shared/links/link';
import { linkKinds, registerKinds } from '../../../src/shared/links/registry';
import { pluginKind } from '../../../src/shared/plugins/kinds';
import { checkPluginManifest } from '../../../src/shared/plugins/manifest';
import { registerSessionFields, sessionFieldOf, sessionFields, type SessionField } from '../../../src/shared/plugins/session-fields';
import { registerSessionSorts, sessionSortOf, sessionSorts, type SessionSort } from '../../../src/shared/plugins/session-sorts';
import { markNames, registerMarkNames } from '../../../src/shared/plugins/marks';
import { fullName } from '../../../src/shared/plugins/full-names';
import type { PluginTypeReport } from '../../../src/shared/panels';
import { pluginTypesOf } from '../../../src/main/plugins/plugin-types';
import { coreFields } from '../../../src/shared/query/fields';
import { withQueriesChecked } from '../../../src/shared/status/type-queries';
import { needsYouRegistry, pluginsNeedsYou, withPlaced, type NeedsYouRegistry, type NeedsYouType } from '../../../src/shared/status/needs-you';
import { pluginViewFiles, viewsOf, type ViewDef } from '../../../src/shared/views/view';

/** What the app holds of a plugin read here beyond what a test is given (`PluginRead`), as main tells the window of it. */
interface HeldRead {
  /** The app's needs-you types with the plugin's own in place of any of its kinds', which say whose turn a state is: what the plugin is drawn by (`drawnAs`). */
  registry: NeedsYouRegistry;
  /** Its own needs-you categories and types, whole. */
  needsYou: NeedsYouRegistry;
  /** Its panel types, each folder its manifest's `panels` lists with the `panel.json` read there. */
  panelTypes: PluginTypeReport[];
  /** The view files its manifest lists, as read, by their paths in the plugin. */
  viewFiles: { name: string; json: unknown }[];
}

const helds = new WeakMap<PluginRead, HeldRead>();

/** What the app holds of `plugin`, which `readPlugin` read. */
export function heldOf(plugin: PluginRead): HeldRead {
  const held = helds.get(plugin);
  if (held === undefined) throw new Error('the plugin was not read by readPlugin');
  return held;
}

/** `read`, kept with what the app holds of it. */
function kept(read: PluginRead, held: HeldRead): PluginRead {
  helds.set(read, held);
  return read;
}

/** The needs-you categories and types the app ships, from its `bundled/needs-you/`, which a plugin's types are placed in and checked against. */
async function appNeedsYou(): Promise<NeedsYouRegistry> {
  const { files } = await readJsoncFolder(needsYouDir);
  const { registry, problems } = needsYouRegistry(files);
  if (problems.length > 0) throw new Error(`the app's own needs-you types do not read: ${problems.join(' ')}`);
  return registry;
}

/** The kit's `readPlugin`, by main's own readers and checks. */
export async function readPlugin(dir: string, beside: readonly PluginRead[] = []): Promise<PluginRead> {
  const name = `${path.basename(path.dirname(dir))}/${path.basename(dir)}`;
  const app = await appNeedsYou();
  const read = readJsonc(readFileSync(path.join(dir, 'plugin.json'), 'utf8'));
  if (!read.ok) return kept({ name, dir, manifest: null, categories: [], types: [], views: [], problems: [`plugins/${name}/plugin.json does not parse: ${read.error}`], notes: [] }, { registry: app, needsYou: { categories: [], types: [] }, panelTypes: [], viewFiles: [] });
  const checked = checkPluginManifest(name, dir, read.json);
  const kinds = checked.manifest?.links?.kinds ?? [];
  const ownKinds = new Set(kinds.map((kind) => kind.id));
  const listed = await readJsoncFiles(dir, checked.manifest?.needsYou ?? []);
  // The app's own types of the plugin's kinds give way to the plugin's, as they will once it is in force.
  const others: NeedsYouRegistry = { ...app, types: app.types.filter((type) => type.of === null || !ownKinds.has(type.of)) };
  const own = pluginsNeedsYou(others, [{ name, files: listed.files, kinds, marksItself: (checked.manifest?.window ?? null) !== null }]);
  const placed = withPlaced(others, own.categories, []);
  // Its types' and views' queries read its own session fields too, and those of the plugins beside it, as they will once they are in force.
  const namesOf = (plugin: string, manifest: typeof checked.manifest): { fields: SessionField[]; sorts: SessionSort[]; marks: string[] } => ({
    fields: (manifest?.sessionFields ?? []).map((field) => sessionFieldOf(plugin, field)),
    sorts: (manifest?.sorts ?? []).map((sort) => sessionSortOf(plugin, sort, manifest?.sessionFields ?? [])),
    marks: (manifest?.marks ?? []).map((id) => fullName(plugin, id)),
  });
  const each = [namesOf(name, checked.manifest), ...beside.map((other) => namesOf(other.name, other.manifest))];
  const names = { fields: each.flatMap((one) => one.fields), sorts: each.flatMap((one) => one.sorts), marks: each.flatMap((one) => one.marks) };
  const { queried, registry, views } = await withOwn(names, async () => {
    const queried = queriesChecked(own.types, placed, kinds);
    const registry = withPlaced(placed, [], queried.types);
    return { queried, registry, views: await viewsChecked(name, dir, checked.manifest?.views ?? [], registry, kinds) };
  });
  return kept(
    { name, dir, manifest: checked.manifest, categories: own.categories, types: queried.types, views: views.views, problems: [...checked.problems, ...listed.unread.map((unread) => `plugins/${name}/${unread}`), ...own.problems, ...queried.problems, ...views.problems], notes: checked.notes },
    { registry, needsYou: { categories: own.categories, types: queried.types }, panelTypes: await pluginTypesOf(name, dir, checked.manifest?.panels ?? []), viewFiles: views.files },
  );
}

/**
 * `types` with each whose query, or query before, does not read by the fields of `kinds` and the app's left out and named, as main checks a plugin's types (`withPluginTypes`).
 * The query's fields come from the kinds of link the process has registered, so `kinds` are registered for the check, and what was registered before is put back.
 */
function queriesChecked(types: NeedsYouType[], app: NeedsYouRegistry, kinds: readonly KindManifest[]): { types: NeedsYouType[]; problems: string[] } {
  if (types.length === 0) return { types, problems: [] };
  return withKinds(kinds, () => {
    const checked = withQueriesChecked({ categories: [], types }, coreFields({ ...app, types: [...app.types, ...types] }), kinds.map((kind) => kind.id));
    return { types: checked.registry.types, problems: checked.problems.map((problem) => `plugin's type ${problem}`) };
  });
}

/** The view files a plugin lists, read and checked as main does with yours, their queries by the fields of `registry` and of `kinds`; each problem named by the file's path in the config folder. */
async function viewsChecked(name: string, dir: string, listed: readonly string[], registry: NeedsYouRegistry, kinds: readonly KindManifest[]): Promise<{ views: ViewDef[]; files: { name: string; json: unknown }[]; problems: string[] }> {
  const read = await readJsoncFiles(dir, listed);
  const files = pluginViewFiles(name, read);
  if (files.files.length === 0) return { views: [], files: read.files, problems: files.unread };
  const checked = withKinds(kinds, () => viewsOf(files.files, coreFields(registry)));
  return { views: checked.views, files: read.files, problems: [...files.unread, ...checked.problems] };
}

/** What `check` settles to while the plugin's own session fields, sorts and marks are registered, since a query's fields, a section's `sort` and its `hides` come from those the process has registered; what was registered before is put back. */
async function withOwn<T>(own: { fields: readonly SessionField[]; sorts: readonly SessionSort[]; marks: readonly string[] }, check: () => Promise<T>): Promise<T> {
  const before = { fields: sessionFields(), sorts: sessionSorts(), marks: markNames() };
  registerSessionFields(own.fields);
  registerSessionSorts(own.sorts);
  registerMarkNames(own.marks);
  try {
    return await check();
  } finally {
    registerSessionFields(before.fields);
    registerSessionSorts(before.sorts);
    registerMarkNames(before.marks);
  }
}

/**
 * What `check` answers while `kinds` are registered, since a query's fields come from the kinds of link the process has registered; what was registered before is put back.
 */
function withKinds<T>(kinds: readonly KindManifest[], check: () => T): T {
  let before: readonly LinkKind[] | null;
  try {
    before = linkKinds();
  } catch {
    before = null;
  }
  registerKinds([...(before ?? []).filter((kind) => !kinds.some((own) => own.id === kind.id)), ...kinds.map(pluginKind)]);
  try {
    return check();
  } finally {
    if (before !== null) registerKinds(before);
  }
}
