import type { ScheduledTask } from '../../../../shared/types';
import { store } from '../../../state/app';
import { isQuitting } from '../../../window/quitting';
import { buildTab, removeTab } from './terminals';

/**
 * The sessions plugins hold in the terminal area (`app.sessions.holdRuns`), each plugin's set as it last said it, and what the app does with them: a session held and listed, and not finished, has a run, cold where nothing runs it; a cold run that no plugin holds and that is not on show is let go, its needs-you mark kept, since letting it go is not you acting on it.
 * Nothing is built until the launch has read what each session kept of its tasks (`holdsFromLaunch`), which builds the held ones first, so they are held in the order the plugins hold them; nothing is let go until the launch has started what it starts (`launchSettled`).
 */

/** Each plugin's held sessions, by its full name, in the order it holds them. */
const held = new Map<string, readonly string[]>();
/** What each session kept of its tasks when its claude went, as the launch read it, for a held session built cold. */
let keptTasks: Readonly<Record<string, readonly ScheduledTask[]>> = {};
/** Whether the launch has read what the sessions kept, which building a held session waits for. */
let ready = false;
/** Whether the launch has started what it starts, which letting a run go waits for, or it would let go of a session it is about to start. */
let launched = false;
/** A settle of the holds is asked for and not yet run. */
let asked = false;

/** Hold sessions `ids` for plugin `plugin`, in place of what it held; an empty list lets them all go. */
export function holdRunsFor(plugin: string, ids: readonly string[]): void {
  held.set(plugin, [...ids]);
  settleSoon();
}

/** Every session a plugin holds, each once, in the order the plugins hold them. */
export function heldByPlugins(): string[] {
  return [...new Set([...held.values()].flat())];
}

/** The launch has read what each session kept: build every held session not built yet, in the order held, and hold from now on. */
export function holdsFromLaunch(kept: Readonly<Record<string, readonly ScheduledTask[]>>): void {
  keptTasks = kept;
  ready = true;
  buildHeld();
}

/** The launch has started what it starts: let go of what nobody holds from now on. */
export function launchSettled(): void {
  launched = true;
  letGoUnheld();
}

/** Let go of every cold run nobody holds and not on show. */
function letGoUnheld(): void {
  if (!launched || isQuitting()) return;
  const holding = new Set(heldByPlugins());
  const { sessionRuns, onShow } = store.get();
  for (const run of sessionRuns) {
    if (run.terminalId !== null || run.starting || run.stopping || run.token === onShow || holding.has(run.session.id)) continue;
    removeTab(run.token, false);
  }
}

/**
 * Settle the holds once what is under way has settled: a start builds its run cold, then puts it on show and starts it in the same task, and a plugin hears of a run and holds it in the same task too, so a run is judged only after both.
 * Asked by every change of a plugin's holds and, from the terminal area's watch, of the runs and of the session on show.
 */
export function settleSoon(): void {
  if (asked) return;
  asked = true;
  queueMicrotask(() => {
    asked = false;
    // A quit ends every claude and each one's run with it, while what holds them goes on holding: nothing is built again.
    if (!ready || isQuitting()) return;
    buildHeld();
    letGoUnheld();
  });
}

/** Build a cold run for each held session the listing knows that has none, unless it is finished, which is put away rather than resumed. */
function buildHeld(): void {
  const { sessions, sessionRuns, finished } = store.get();
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const running = new Set(sessionRuns.map((run) => run.session.id));
  store.batch(() => {
    for (const id of heldByPlugins()) {
      const session = byId.get(id);
      if (!session || running.has(id) || finished.has(id)) continue;
      // What it said was scheduled when its claude went, which it goes on saying until a claude started on it reports.
      buildTab(session, keptTasks[id] ?? null);
      running.add(id);
    }
  });
}
