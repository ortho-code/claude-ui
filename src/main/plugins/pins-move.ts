import { errorText, log } from '../logs/log';
import { getFormerPins, getMoved, markMoved } from '../sessions/meta';
import { PINS } from '../../shared/plugins/pins';
import { seedParts } from './session-data';

/**
 * The pins `meta.json` held while pins were the app's, copied once into the parts the app keeps beside each session for `claude-ui/pins`, each as `true`, the part its window code keeps for a pinned session (decision 0384).
 * Copied whether or not the plugin is switched off, since a switched-off plugin keeps its parts; where it has any part already, none is copied over them, the move counts as made and the log says so; what the move copied from stays in `meta.json`, never written again, so a build from before finds it as it was.
 * A failure leaves the move for the next launch, which the log says.
 */
export async function movePinsData(): Promise<void> {
  if ((await getMoved()).includes('pins')) return;
  try {
    const pins = await getFormerPins();
    const kept = await seedParts(PINS, Object.fromEntries(pins.map((id) => [id, true])));
    await markMoved('pins');
    if (pins.length === 0) log('info', 'plugin', `${PINS}: meta.json held no pins to move`);
    else if (kept) log('info', 'plugin', `${PINS}: ${pins.length} ${pins.length === 1 ? 'pin' : 'pins'} moved from meta.json`);
    else log('warn', 'plugin', `${PINS}: its parts beside each session were there already, so the ${pins.length} ${pins.length === 1 ? 'pin' : 'pins'} meta.json held were not moved over them`);
  } catch (error) {
    log('warn', 'plugin', `${PINS}: the pins meta.json held were not moved, and will be tried again at the next launch: ${errorText(error)}`);
  }
}
