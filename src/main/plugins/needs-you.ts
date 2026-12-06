import { log } from '../logs/log';
import { linkKinds } from '../../shared/links/registry';
import { coreFields } from '../../shared/query/fields';
import { pluginTypes, type NeedsYouRegistry, type NeedsYouType } from '../../shared/status/needs-you';
import { withQueriesChecked } from '../../shared/status/type-queries';
import type { LoadedPlugin } from './runs';

/** The folder in a plugin's own that holds its needs-you types, named as the app's own folder of them is (`bundled/needs-you/`). */
export const PLUGIN_NEEDS_YOU_DIR = 'needs-you';

/** What the last lines about plugins' types said, so only a change is logged. */
let lastSaid = '';

/**
 * The app's categories and types with the types of `plugins` added, each plugin's checked against its own kinds and their roles, the app's categories and the ids taken before it (`pluginTypes`), and by its queries; a type with a mistake is left out, and the log names it.
 * Every type comes in the order of its id, as the app's do.
 */
export function withPluginTypes(app: NeedsYouRegistry, plugins: readonly LoadedPlugin[]): NeedsYouRegistry {
  const categories = new Set(app.categories.map((category) => category.id));
  const taken = new Set(app.types.map((type) => type.id));
  const added: NeedsYouType[] = [];
  const said: string[] = [];
  for (const plugin of plugins) {
    const { kinds } = plugin.manifest.links;
    const rolesOf = (of: string): readonly string[] | null => {
      const roles = kinds.find((kind) => kind.id === of)?.roles ?? [];
      return roles.length === 0 ? null : roles.map((role) => role.value);
    };
    const { types, problems } = pluginTypes(plugin.needsYou, { kinds: kinds.map((kind) => kind.id), rolesOf, categories, taken });
    for (const type of types) taken.add(type.id);
    added.push(...types);
    said.push(...problems.map((problem) => `plugins/${plugin.name}/${PLUGIN_NEEDS_YOU_DIR}/${problem}`));
  }
  // Their queries read by the kinds and fields there are now, as the app's own are when read (`needsYouFromFiles`).
  const checked = withQueriesChecked({ categories: [], types: added }, coreFields({ ...app, types: [...app.types, ...added] }), linkKinds().map((kind) => kind.id));
  said.push(...checked.problems.map((problem) => `a plugin's type ${problem}`));
  if (said.join('\n') !== lastSaid) for (const line of said) log('warn', 'plugin', line);
  lastSaid = said.join('\n');
  const types = checked.registry.types;
  return types.length === 0 ? app : { ...app, types: [...app.types, ...types].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) };
}
