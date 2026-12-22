import path from 'node:path';
import type { FieldRegistry } from '../../../../src/shared/query/field';
import { coreFields } from '../../../../src/shared/query/fields';
import { pluginViewFiles, viewsOf, type ViewDef } from '../../../../src/shared/views/view';
import { jsoncFilesIn } from '../../../renderer/support/bundled';
import { ticketsNeedsYou } from '../../../tickets';

/** The plugin the app ships its views in, whose views these checks hold to the app's own code. */
const PLUGIN = 'claude-ui/views';

/** The pins plugin, which Unfinished floats by and Now's sections hide the mark of, and the set-aside plugin, which Now's Not now lists and sorts by and its sections hide the mark of, switched off here, so what the views name of them reads and holds of nothing. */
const PLUGINS_OFF = [
  { name: 'claude-ui/pins', why: 'it is switched off in the settings' },
  { name: 'claude-ui/set-aside', why: 'it is switched off in the settings' },
];

/** The fields the views are read and drawn by: the app's, with the needs-you types the checks use, and the plugins they name switched off. */
export const viewFields = (): FieldRegistry => ({ ...coreFields(ticketsNeedsYou()), out: PLUGINS_OFF });

/** The view the views plugin ships with its own id `id`, read from the plugin's folder and checked as main reads a plugin's view, its queries by the fields of the needs-you types the checks use. */
export function shippedView(id: string): ViewDef {
  const files = pluginViewFiles(PLUGIN, { files: jsoncFilesIn(path.resolve(__dirname, '../../../../bundled/plugins', PLUGIN, 'views')), unread: [] });
  const { views, problems } = viewsOf(files.files, viewFields());
  if (problems.length > 0 || files.unread.length > 0) throw new Error([...files.unread, ...problems].join('\n'));
  const found = views.find((view) => view.id === `${PLUGIN}/${id}`);
  if (found === undefined) throw new Error(`the views plugin ships no view "${id}"`);
  return found;
}
