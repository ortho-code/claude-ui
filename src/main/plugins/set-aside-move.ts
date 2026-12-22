import { errorText, log } from '../logs/log';
import { getFormerSetAside, getMoved, markMoved } from '../sessions/meta';
import { SET_ASIDE } from '../../shared/plugins/set-aside';
import { seedParts } from './session-data';

/**
 * The set-aside marks `meta.json` held while set aside was the app's, copied once into the parts the app keeps beside each session for `claude-ui/set-aside`, each as `{ due, at, holds }`, the part its window code keeps, holding back what came before `at`; the plugin holds back every reason instead where its `news` option says to wait (decision 0394).
 * Copied whether or not the plugin is switched off, since a switched-off plugin keeps its parts; where it has any part already, none is copied over them, the move counts as made and the log says so; what the move copied from stays in `meta.json`, never written again, so a build from before finds it as it was.
 * A failure leaves the move for the next launch, which the log says.
 */
export async function moveSetAsideData(): Promise<void> {
  if ((await getMoved()).includes('setAside')) return;
  try {
    const marks = await getFormerSetAside();
    const count = Object.keys(marks).length;
    const kept = await seedParts(SET_ASIDE, Object.fromEntries(Object.entries(marks).map(([id, { due, at }]) => [id, { due, at, holds: at }])));
    await markMoved('setAside');
    if (count === 0) log('info', 'plugin', `${SET_ASIDE}: meta.json held no sessions set aside to move`);
    else if (kept) log('info', 'plugin', `${SET_ASIDE}: ${count} ${count === 1 ? 'session' : 'sessions'} set aside moved from meta.json`);
    else log('warn', 'plugin', `${SET_ASIDE}: its parts beside each session were there already, so the ${count} ${count === 1 ? 'session' : 'sessions'} meta.json held set aside were not moved over them`);
  } catch (error) {
    log('warn', 'plugin', `${SET_ASIDE}: the sessions meta.json held set aside were not moved, and will be tried again at the next launch: ${errorText(error)}`);
  }
}
