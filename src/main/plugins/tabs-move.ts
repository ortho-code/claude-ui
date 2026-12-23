import { errorText, log } from '../logs/log';
import { getActiveSessionByProject, getMoved, getHeldSessions, getUiState, markMoved } from '../sessions/meta';
import { TABS } from '../../shared/plugins/tabs';
import { seedOwn } from './session-data';

/**
 * What `meta.json` kept of the tabs while they were the app's, copied once into `claude-ui/tabs`' own data: the open sessions in the bar's order, the session each project returns to, and whether the bar was unfolded, `{ open, returnTo, expanded }`.
 * Copied whether or not the plugin is switched off, since a switched-off plugin keeps its data; where it has data already, nothing is copied over it, the move counts as made and the log says so; `meta.json` keeps the fold as it was read, for a build from before, while the sessions held go on being written there, in the order held, and the session each project returns to gains no entry.
 * A failure leaves the move for the next launch, which the log says.
 */
export async function moveTabsData(): Promise<void> {
  if ((await getMoved()).includes('tabs')) return;
  try {
    const [open, returnTo, ui] = await Promise.all([getHeldSessions(), getActiveSessionByProject(), getUiState()]);
    const seeded = await seedOwn(TABS, { open, returnTo, expanded: ui.tabBarExpanded });
    await markMoved('tabs');
    const said = `${open.length} open ${open.length === 1 ? 'tab' : 'tabs'}`;
    if (seeded) log('info', 'plugin', `${TABS}: ${said}, where each project returns to and the fold moved from meta.json`);
    else log('info', 'plugin', `${TABS}: its data was there already, so the ${said} meta.json held were not moved over it`);
  } catch (error) {
    log('warn', 'plugin', `${TABS}: the tabs meta.json held were not moved, and will be tried again at the next launch: ${errorText(error)}`);
  }
}
