import { errorText, log } from '../logs/log';
import { getFormerGroups, getMoved, markMoved } from '../sessions/meta';
import { GROUPS } from '../../shared/plugins/groups';
import { seedOwn, seedParts } from './session-data';

/**
 * The groups `meta.json` held while groups were the app's, copied once into `claude-ui/groups`: the groups, each `{ id, name, project }` in their order, into its own data, and each session's group into its part beside the session, as `{ group }`, the ids kept, so a fold and anything else naming a group by its id still names it.
 * Copied whether or not the plugin is switched off, since a switched-off plugin keeps its data; where it has data or parts already, nothing is copied over them, the move counts as made and the log says so; what the move copied from stays in `meta.json`, never written again, so a build from before finds it as it was.
 * A failure leaves the move for the next launch, which the log says.
 */
export async function moveGroupsData(): Promise<void> {
  if ((await getMoved()).includes('groups')) return;
  try {
    const { groups, groupOf } = await getFormerGroups();
    const ownKept = await seedOwn(GROUPS, groups.length === 0 ? null : { groups });
    const partsKept = await seedParts(GROUPS, Object.fromEntries(Object.entries(groupOf).map(([id, group]) => [id, { group }])));
    await markMoved('groups');
    const said = `${groups.length} ${groups.length === 1 ? 'group' : 'groups'} and ${Object.keys(groupOf).length} ${Object.keys(groupOf).length === 1 ? 'session in one' : 'sessions in them'}`;
    if (groups.length === 0) log('info', 'plugin', `${GROUPS}: meta.json held no groups to move`);
    else if (ownKept && partsKept) log('info', 'plugin', `${GROUPS}: ${said} moved from meta.json`);
    else log('warn', 'plugin', `${GROUPS}: its data was there already, so the ${said} meta.json held were not all moved over it`);
  } catch (error) {
    log('warn', 'plugin', `${GROUPS}: the groups meta.json held were not moved, and will be tried again at the next launch: ${errorText(error)}`);
  }
}
