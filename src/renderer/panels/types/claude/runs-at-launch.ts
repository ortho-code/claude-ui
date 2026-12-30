import type { ClosedHow } from '@ortho-code/claude-ui-plugin-kit';
import type { SettingsView } from '../../../../shared/config/settings';
import type { ScheduledTask, SessionSummary } from '../../../../shared/types';
import { store } from '../../../state/app';
import { runWith } from '../../../state/views';
import { entityKey } from '../../../rules/sessions';
import { markNeedsYou, marks } from '../../../state/needs-you';
import { clearNudge } from '../../../state/statuses';
import { buildTab } from './terminals';

/** What a launch does with the sessions that were running when the app closed, by their keys, as `runningSessionsAtLaunch` and `needsYou` say. */
export interface RunsAtLaunch {
  /**
   * Hold what was running and is not held yet, cold, with what it kept of its tasks, unless it is no longer listed or finished, which is put away rather than resumed (only a reopen brings one back); mark each session that was running and is held as needing you, unless the type `app.was-running` is switched off, and forget what their status files last said; answers the runs to start, in the order they are held, none unless `runningSessionsAtLaunch` says to start them.
   * What was in hand needs you at launch, and stays marked until your next prompt there, started or not.
   */
  holdRunning(): string[];
}

/**
 * The launch's word on the sessions that were running when the app closed, from the running list main kept, read before anything writes what runs now, and how the app closed; `tips` is the listing by key, `scheduledByKey` what each session kept of its tasks when its claude went.
 * Their claude has gone, so what each one's status file last said is forgotten, as a session going cold forgets it: after an end without a quit the file still holds it, and a busy or a waiting from then would hide the mark.
 */
export function runsAtLaunch(
  runningKeys: readonly string[],
  settings: SettingsView,
  closedHow: ClosedHow,
  tips: ReadonlyMap<string, SessionSummary>,
  scheduledByKey: Readonly<Record<string, ScheduledTask[]>>,
): RunsAtLaunch {
  const running = new Set(runningKeys);
  return {
    holdRunning: () => {
      for (const key of runningKeys) {
        const session = tips.get(key);
        if (!session || runWith(key) || store.get().finished.has(key)) continue;
        // What it said was scheduled when its claude went, which it goes on saying until a claude started on it reports.
        buildTab(session, scheduledByKey[key] ?? null);
      }
      const wereRunning = store.get().sessionRuns.filter((run) => running.has(entityKey(run.session)));
      const marked = marks('app.was-running') ? wereRunning.map((run) => entityKey(run.session)) : [];
      for (const key of marked) clearNudge(key);
      markNeedsYou(marked, [{ type: 'app.was-running', at: Date.now(), how: closedHow }]);
      return settings.runningSessionsAtLaunch.value === 'start' ? wereRunning.map((run) => run.token) : [];
    },
  };
}
