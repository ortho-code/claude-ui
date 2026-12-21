import { errorText, log } from '../logs/log';
import { getFormerNotes, getMoved, markMoved } from '../sessions/meta';
import { NOTES } from '../../shared/plugins/notes';
import { seedParts } from './session-data';

/**
 * The notes `meta.json` held while notes were the app's, copied once into the parts the app keeps beside each session for `claude-ui/notes`, each as `{ "text": … }`, the shape its window code keeps (decision 0381).
 * Copied whether or not the plugin is switched off, since a switched-off plugin keeps its parts; where it has any part already, none is copied over them, the move counts as made and the log says so; what the move copied from stays in `meta.json`, never written again, so a build from before finds it as it was.
 * A failure leaves the move for the next launch, which the log says.
 */
export async function moveNotesData(): Promise<void> {
  if ((await getMoved()).includes('notes')) return;
  try {
    const notes = await getFormerNotes();
    const count = Object.keys(notes).length;
    const kept = await seedParts(NOTES, Object.fromEntries(Object.entries(notes).map(([id, text]) => [id, { text }])));
    await markMoved('notes');
    if (count === 0) log('info', 'plugin', `${NOTES}: meta.json held no notes to move`);
    else if (kept) log('info', 'plugin', `${NOTES}: ${count} ${count === 1 ? 'note' : 'notes'} moved from meta.json`);
    else log('warn', 'plugin', `${NOTES}: its parts beside each session were there already, so the ${count} ${count === 1 ? 'note' : 'notes'} meta.json held were not moved over them`);
  } catch (error) {
    log('warn', 'plugin', `${NOTES}: the notes meta.json held were not moved, and will be tried again at the next launch: ${errorText(error)}`);
  }
}
