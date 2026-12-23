import type { SettingsView } from '../../../../shared/config/settings';
import type { ClosedHow, ScheduledTask, SessionSummary } from '../../../../shared/types';
import { store } from '../../../state/app';
import { markNeedsYou, marks } from '../../../state/needs-you';
import { clearNudge } from '../../../state/statuses';
import { buildTab } from './terminals';

/** What a launch does with the sessions held in the terminal area again: holding them cold, and the sessions that were running when the app closed, by their keys, as `runningSessionsAtLaunch` and `needsYou` say. */
export interface RunsAtLaunch {
  /** Hold session `key` in the terminal area, cold, with what it kept of its tasks; its run's token, or null for a session no longer listed, or for a finished one, which is put away rather than resumed (only a reopen brings one back). */
  hold: (key: string) => string | null;
  /**
   * Hold what was running and is not held yet, which is nothing while the running list stays inside the open tabs, as main writes it; mark each session that was running and is held as needing you, unless the type `app.was-running` is switched off, and forget what their status files last said; answers the runs to start, none unless `runningSessionsAtLaunch` says to start them.
   * What was in hand needs you at launch, and stays marked until your next prompt there, started or not.
   */
  holdRunning(): string[];
  /** The token of session `key`'s run, where this launch held it. */
  heldAs(key: string): string | undefined;
}

/**
 * The launch's word on the sessions held in the terminal area again and those that were running when the app closed, from the running list main kept, read before anything writes what runs now, and how the app closed; `tips` is the listing by key, `scheduledByKey` what each session kept of its tasks when its claude went.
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
  /** The runs held so far, by session key, in the order they were held. */
  const held = new Map<string, string>();
  const hold = (key: string): string | null => {
    const session = tips.get(key);
    if (!session || store.get().finished.has(key)) return null;
    // What it said was scheduled when its claude went, which it goes on saying until a claude started on it reports.
    const token = buildTab(session, scheduledByKey[key] ?? null);
    held.set(key, token);
    return token;
  };
  return {
    hold,
    holdRunning: () => {
      for (const key of runningKeys) if (!held.has(key)) hold(key);
      const wereRunning = [...held.keys()].filter((key) => running.has(key));
      const marked = marks('app.was-running') ? wereRunning : [];
      for (const key of marked) clearNudge(key);
      markNeedsYou(marked, [{ type: 'app.was-running', at: Date.now(), how: closedHow }]);
      return settings.runningSessionsAtLaunch.value === 'start' ? wereRunning.map((key) => held.get(key)!) : [];
    },
    heldAs: (key) => held.get(key),
  };
}
