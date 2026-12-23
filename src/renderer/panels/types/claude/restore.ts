import { sessionsByKey, unstartableReason } from '../../../rules/sessions';
import { store } from '../../../state/app';
import { whileRestoring } from './open-tabs';
import { runsAtLaunch } from './runs-at-launch';
import { remembered, runOf } from './session-runs';
import { restoreTabs } from './tabs/order';
import { activateTab, startTab } from './terminals';

/**
 * The launch's restore of the terminal area: the tabs' half, the open tabs held cold in the order kept (tabs/order.ts), and the app's, what was running held, marked and started as Settings says (runs-at-launch.ts), then the session on show when the app closed.
 * The tabs' half goes first, so the runs are held in the open tabs' order.
 */
export async function restoreOpenTabs(): Promise<void> {
  /** The runs to start once restored: those whose sessions were running when the app closed, when Settings says to start them. */
  let resume: string[] = [];
  await whileRestoring(async () => {
    // The running list is read here, before the write below replaces it with what runs now, which is nothing yet.
    const [sessions, openKeys, activeKey, byProject, runningKeys, scheduledByKey, settings, lastClosed] = await Promise.all([
      window.claudeUi.listSessions(),
      window.claudeUi.getOpenSessions(),
      window.claudeUi.getActiveSession(),
      window.claudeUi.getActiveSessionByProject(),
      window.claudeUi.getRunningSessions(),
      window.claudeUi.getScheduledWhenStopped(),
      window.claudeUi.getSettings(),
      window.claudeUi.getLastClosed(),
    ]);
    const runs = runsAtLaunch(runningKeys, settings, lastClosed, sessionsByKey(sessions), scheduledByKey);
    remembered.last = activeKey;
    // Restore the tabs COLD — no claude process each.
    // Starting them all was costing 20 processes at ~437 MB on this machine, spawned whether or not any was used, plus 20 CLI cold starts on every launch.
    // A tab starts when you select it, or below if it was running when the app closed and Settings says to start it: only what was in use costs a process.
    // One change for every tab and the one selected, so whoever draws the tabs draws them once rather than once per tab.
    store.batch(() => {
      restoreTabs(openKeys, byProject, runs.hold);
      resume = runs.holdRunning();
      // Land where you left off — SELECTED but not started here; it starts below with the others if it was running and Settings says to start them.
      // Without a remembered tab we open on none rather than guessing.
      const toActivate = activeKey === null ? undefined : runs.heldAs(activeKey);
      if (toActivate) activateTab(toActivate, false);
    });
  });
  // Each in its own tab, the one on show and those out of sight alike.
  // A tab whose folder has gone stays cold, saying why once selected, rather than putting up a toast per tab at launch.
  for (const token of resume) {
    const tab = runOf(token);
    if (tab && !unstartableReason(tab.session)) void startTab(token);
  }
}
