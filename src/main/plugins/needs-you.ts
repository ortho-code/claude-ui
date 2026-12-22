import { log } from '../logs/log';
import { linkKinds } from '../../shared/links/registry';
import { coreFields } from '../../shared/query/fields';
import { pluginsNeedsYou, withPlaced, type NeedsYouRegistry } from '../../shared/status/needs-you';
import { withQueriesChecked } from '../../shared/status/type-queries';
import type { LoadedPlugin } from './runs';

/** What the last lines about plugins' types said, so only a change is logged. */
let lastSaid = '';

/**
 * The app's categories and types with the categories and types of `plugins` added, placed as `pluginsNeedsYou` places them and their types' queries checked by the kinds and fields there are now; a category or type with a mistake is left out, and the log names it.
 * Categories come in their order and types in the order of their ids, as the app's do.
 */
export function withPluginTypes(app: NeedsYouRegistry, plugins: readonly LoadedPlugin[]): NeedsYouRegistry {
  const read = pluginsNeedsYou(
    app,
    plugins.map((plugin) => ({ name: plugin.name, files: plugin.needsYou, kinds: plugin.manifest.links.kinds, marksItself: plugin.manifest.window !== null })),
  );
  const placed = withPlaced(app, read.categories, []);
  // Their queries read by the kinds and fields there are now, as the app's own are when read (`needsYouFromFiles`).
  const checked = withQueriesChecked({ categories: [], types: read.types }, coreFields({ ...placed, types: [...app.types, ...read.types] }), linkKinds().map((kind) => kind.id));
  const said = [...read.problems, ...checked.problems.map((problem) => `a plugin's type ${problem}`)];
  if (said.join('\n') !== lastSaid) for (const line of said) log('warn', 'plugin', line);
  lastSaid = said.join('\n');
  return withPlaced(placed, [], checked.registry.types);
}
