import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { errorText, log } from '../logs/log';
import { pluginDataDir } from '../paths';
import { getMoved, getUiState, markMoved } from '../sessions/meta';

/** The Editor, as the plugin the app ships it as, whose data folder the move writes into. */
const EDITOR = 'claude-ui/editor';

/** Write `value` to `file` as JSON where no file is there yet; one there already is the Editor's newer word, and stays. */
async function writeIfMissing(file: string, value: unknown): Promise<boolean> {
  try {
    await fs.writeFile(file, JSON.stringify(value), { flag: 'wx' });
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false;
    throw error;
  }
}

/**
 * The Editor's picks, which `meta.json` held while the Editor was part of the app, copied once into the Editor's data folder, where its main code keeps them (`picks.json`).
 * A file there already is left as it is; what the move copied from stays in `meta.json`, as every move leaves its source, so an older build still finds it.
 */
export async function moveEditorData(): Promise<void> {
  if ((await getMoved()).includes('editorData')) return;
  const dir = path.join(pluginDataDir, EDITOR);
  try {
    const held = (await getUiState()).editor;
    if (held === undefined) {
      await markMoved('editorData');
      log('info', 'plugin', `${EDITOR}: meta.json held no picks of its own to move`);
      return;
    }
    await fs.mkdir(dir, { recursive: true });
    const picks = await writeIfMissing(path.join(dir, 'picks.json'), held);
    await markMoved('editorData');
    log('info', 'plugin', `${EDITOR}: ${picks ? 'its picks moved' : 'its picks were in its data folder already, so none moved'} from meta.json`);
  } catch (error) {
    log('warn', 'plugin', `${EDITOR}: its picks were not moved from meta.json into its data folder, and will be tried again at the next launch: ${errorText(error)}`);
  }
}
