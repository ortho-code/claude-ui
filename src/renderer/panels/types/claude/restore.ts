import { sessionsByKey, unstartableReason } from '../../../rules/sessions';
import { store } from '../../../state/app';
import { whileRestoring } from './open-tabs';
import { runsAtLaunch } from './runs-at-launch';
import { remembered, runOf } from './session-runs';
import { activateTab, buildTab, startTab } from './terminals';

export async function restoreOpenTabs(): Promise<void> {
  /** The tabs to start once restored: those whose sessions were running when the app closed, when Settings says to start them. */
  const resume: string[] = [];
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
    const runs = runsAtLaunch(runningKeys, settings, lastClosed);
    remembered.byProject = { ...byProject };
    remembered.last = activeKey;
    const tips = sessionsByKey(sessions);
    /** The sessions that were running when the app closed, whose tabs come back. */
    const wereRunning: string[] = [];
    // Restore the tabs COLD — no claude process each.
    // Starting them all was costing 20 processes at ~437 MB on this machine, spawned whether or not any was used, plus 20 CLI cold starts on every launch.
    // A tab starts when you select it, or below if it was running when the app closed and Settings says to start it: only what was in use costs a process.
    // One change for every tab and the one selected, so whoever draws the tabs draws them once rather than once per tab.
    store.batch(() => {
      let toActivate: string | null = null;
      for (const key of openKeys) {
        const session = tips.get(key);
        // Not a finished one, which is put away rather than resumed (only a reopen brings one back): the list has read the finished ones by now, and the tab is dropped from what is kept.
        if (!session || store.get().finished.has(key)) continue;
        // What it said was scheduled when its claude went, which it goes on saying until a claude started on it reports.
        const token = buildTab(session, scheduledByKey[key] ?? null);
        if (key === activeKey) toActivate = token;
        if (!runs.wasRunning(key)) continue;
        wereRunning.push(key);
        if (runs.start) resume.push(token);
      }
      // What was in hand needs you at launch, and stays marked until your next prompt there, started or not.
      runs.mark(wereRunning);
      // Land where you left off — SELECTED but not started here; it starts below with the others if it was running and Settings says to start them.
      // Without a remembered tab we open on none rather than guessing.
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
