import { log } from '../logs/log';
import { linkKinds } from '../../shared/links/registry';
import { coreFields } from '../../shared/query/fields';
import { pluginCategories, pluginTypes, withCategories, type NeedsYouRegistry, type NeedsYouType } from '../../shared/status/needs-you';
import { withQueriesChecked } from '../../shared/status/type-queries';
import type { LoadedPlugin } from './runs';

/** What the last lines about plugins' types said, so only a change is logged. */
let lastSaid = '';

/**
 * The app's categories and types with the categories and types of `plugins` added: first every plugin's categories, each with an id nothing before it has (`pluginCategories`), then each plugin's types, checked against its own kinds and their roles, the categories of the app and of every plugin, and the ids taken before it (`pluginTypes`), and by their queries; a category or type with a mistake is left out, and the log names it.
 * Categories come in their order and types in the order of their ids, as the app's do.
 */
export function withPluginTypes(app: NeedsYouRegistry, plugins: readonly LoadedPlugin[]): NeedsYouRegistry {
  const said: string[] = [];
  let placed = app;
  for (const plugin of plugins) {
    const read = pluginCategories(plugin.needsYou, new Set(placed.categories.map((category) => category.id)));
    placed = withCategories(placed, read.categories);
    said.push(...read.problems.map((problem) => `plugins/${plugin.name}/${problem}`));
  }
  const categories = new Set(placed.categories.map((category) => category.id));
  const taken = new Set(app.types.map((type) => type.id));
  const added: NeedsYouType[] = [];
  for (const plugin of plugins) {
    const { kinds } = plugin.manifest.links;
    const rolesOf = (of: string): readonly string[] | null => {
      const roles = kinds.find((kind) => kind.id === of)?.roles ?? [];
      return roles.length === 0 ? null : roles.map((role) => role.value);
    };
    const { types, problems } = pluginTypes(plugin.needsYou, { kinds: kinds.map((kind) => kind.id), rolesOf, categories, taken });
    for (const type of types) taken.add(type.id);
    added.push(...types);
    said.push(...problems.map((problem) => `plugins/${plugin.name}/${problem}`));
  }
  // Their queries read by the kinds and fields there are now, as the app's own are when read (`needsYouFromFiles`).
  const checked = withQueriesChecked({ categories: [], types: added }, coreFields({ ...placed, types: [...app.types, ...added] }), linkKinds().map((kind) => kind.id));
  said.push(...checked.problems.map((problem) => `a plugin's type ${problem}`));
  if (said.join('\n') !== lastSaid) for (const line of said) log('warn', 'plugin', line);
  lastSaid = said.join('\n');
  const types = checked.registry.types;
  return types.length === 0 ? placed : { ...placed, types: [...app.types, ...types].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) };
}
