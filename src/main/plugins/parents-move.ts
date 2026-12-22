import { errorText, log } from '../logs/log';
import { getFormerParents, getMoved, markMoved } from '../sessions/meta';
import { PARENTS } from '../../shared/plugins/parents';
import { seedParts } from './session-data';

/**
 * The pieces of work `meta.json` held while parents were the app's, copied once into `claude-ui/parents`' parts beside the sessions: a parent as `{ parent: true }`, a child as `{ of }`, its parent's id, with `finishedWith` where it was finished with its parent.
 * Copied whether or not the plugin is switched off, since a switched-off plugin keeps its data; where it has parts already, nothing is copied over them, the move counts as made and the log says so; what the move copied from stays in `meta.json`, never written again, so a build from before finds it as it was.
 * A failure leaves the move for the next launch, which the log says.
 */
export async function moveParentsData(): Promise<void> {
  if ((await getMoved()).includes('parents')) return;
  try {
    const { parents, parentOf, finishedWith } = await getFormerParents();
    const parts: Record<string, Record<string, unknown>> = {};
    const partFor = (id: string): Record<string, unknown> => (parts[id] ??= {});
    for (const id of parents) partFor(id).parent = true;
    for (const [child, parent] of Object.entries(parentOf)) partFor(child).of = parent;
    for (const [child, parent] of Object.entries(finishedWith)) partFor(child).finishedWith = parent;
    const kept = await seedParts(PARENTS, parts);
    await markMoved('parents');
    const children = Object.keys(parentOf).length;
    const said = `${parents.length} ${parents.length === 1 ? 'parent' : 'parents'} and ${children} ${children === 1 ? 'child' : 'children'}`;
    if (Object.keys(parts).length === 0) log('info', 'plugin', `${PARENTS}: meta.json held no pieces of work to move`);
    else if (kept) log('info', 'plugin', `${PARENTS}: ${said} moved from meta.json`);
    else log('warn', 'plugin', `${PARENTS}: its parts were there already, so the ${said} meta.json held were not all moved over them`);
  } catch (error) {
    log('warn', 'plugin', `${PARENTS}: the pieces of work meta.json held were not moved, and will be tried again at the next launch: ${errorText(error)}`);
  }
}
