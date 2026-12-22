import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { errorText, log } from '../logs/log';
import { pluginDataDir } from '../paths';
import { getFormerHistoryPins, getMoved, markMoved } from '../sessions/meta';
import { HISTORY } from '../../shared/plugins/history';
import { writeIfMissing } from '../files/write-if-missing';

/**
 * The history's pins, which `meta.json` held while the history was part of the app, copied once into the history's data folder, where its main code keeps them (`pins.json`), as they were stored: its main code reads them as it reads its own.
 * Copied whether or not the plugin is switched off, since a switched-off plugin keeps its data; a file there already is the history's newer word and stays, the move counting as made; what the move copied from stays in `meta.json`, never written again, so a build from before finds it as it was.
 * A failure leaves the move for the next launch, which the log says.
 */
export async function moveHistoryPins(): Promise<void> {
  if ((await getMoved()).includes('historyPins')) return;
  try {
    const held = await getFormerHistoryPins();
    if (held === undefined) {
      await markMoved('historyPins');
      log('info', 'plugin', `${HISTORY}: meta.json held no pins to move`);
      return;
    }
    const dir = path.join(pluginDataDir, HISTORY);
    await fs.mkdir(dir, { recursive: true });
    const written = await writeIfMissing(path.join(dir, 'pins.json'), held);
    await markMoved('historyPins');
    log(written ? 'info' : 'warn', 'plugin', `${HISTORY}: ${written ? 'its pins moved from meta.json' : 'its pins.json was there already, so the pins meta.json held were not moved over it'}`);
  } catch (error) {
    log('warn', 'plugin', `${HISTORY}: the pins meta.json held were not moved, and will be tried again at the next launch: ${errorText(error)}`);
  }
}
