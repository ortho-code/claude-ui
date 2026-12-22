import type { SettingsView } from '../../../../shared/config/settings';
import type { ClosedHow } from '../../../../shared/types';
import { markNeedsYou, marks } from '../../../state/needs-you';
import { clearNudge } from '../../../state/statuses';

/** What a launch does with the sessions that were running when the app closed, by their keys, as `runningSessionsAtLaunch` and `needsYou` say. */
export interface RunsAtLaunch {
  /** Whether the session was running when the app closed. */
  wasRunning(key: string): boolean;
  /** Whether a session that was running is started again, rather than left cold. */
  start: boolean;
  /** Mark `keys`, sessions that were running, as needing you, unless the type `app.was-running` is switched off, and forget what their status files last said. */
  mark(keys: readonly string[]): void;
}

/**
 * The launch's word on the sessions that were running when the app closed, from the running list main kept, read before anything writes what runs now, and how the app closed.
 * Their claude has gone, so what each one's status file last said is forgotten, as a session going cold forgets it: after an end without a quit the file still holds it, and a busy or a waiting from then would hide the mark.
 */
export function runsAtLaunch(runningKeys: readonly string[], settings: SettingsView, closedHow: ClosedHow): RunsAtLaunch {
  const running = new Set(runningKeys);
  return {
    wasRunning: (key) => running.has(key),
    start: settings.runningSessionsAtLaunch.value === 'start',
    mark: (keys) => {
      const marked = marks('app.was-running') ? keys : [];
      for (const key of marked) clearNudge(key);
      markNeedsYou(marked, [{ type: 'app.was-running', at: Date.now(), how: closedHow }]);
    },
  };
}
