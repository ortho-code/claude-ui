import type { NextRun, PanelContext } from '../../run.js';
import type { Where } from '../panel.js';
import { placement } from '../../run.js';

/** Shown in the empty-pane style when there is neither a tab nor a project to run in. */
export const NO_CONTEXT = 'Pick a project to run this in.';

/**
 * The panel's CONTEXT DIRECTORY is the active tab's cwd, else the selected project's repo root, so a worktree session's panel reports the worktree.
 * With neither there is nothing to run in, and the panel says so rather than running somewhere nobody chose.
 */
export function resolveContext(where: Where): PanelContext | null {
  if (where.tab) return { projectRoot: where.tab.repoRoot, cwd: where.tab.cwd, sessionId: where.tab.id };
  if (where.project) return { projectRoot: where.project, cwd: where.project, sessionId: '' };
  return null;
}

/**
 * What a panel's run or read is keyed on, so a switch that lands where the last run was does not run it again.
 * Without a `cwd`, the whole context, as it always was.
 * A fixed one never changes, so no switch re-runs it: it has nothing new to read.
 * A relative one changes with the folder it lands in, and a tab switch within that folder does not move it.
 */
export function runKey(cwd: unknown, context: PanelContext | null): string {
  const place = placement(cwd, context);
  if (!place) return '';
  if (place.kind === 'context') return contextKey(context);
  if (place.kind === 'fixed') return `fixed\n${place.value}`;
  return `${context!.cwd}\n${place.value}`;
}

/**
 * WHEN a panel that runs something runs, apart from what running does: on first being shown, on Refresh, on a context change once it has run, shown or not, and on its interval if it has one.
 * A context change runs a hidden panel too once it has run, so a count on its rail follows the switch once that run ends rather than waiting for the panel to be shown (decided 2026-10-30); one that has not run yet runs on its first reveal, and a change that lands where the last run went runs nothing.
 * An interval runs it while hidden or folded too: from when the tree goes live, shown or not, and then a tick after the latest run ends or finds nowhere to run, so no tick starts while the latest run is still going.
 * A run may say when the next tick is itself, as a script's control file does: that delay, for that one tick, in place of the interval's, with or without one, or `off` for none.
 * A run whose check finds the panel cannot run sets no tick: the ticks start again when a later check finds it can (`rerun`).
 * No DOM and no process, and no global but that timer, so the deferral is tested without either.
 */
export class RunGate {
  private visible = false;
  /** The tree has shown or hidden the panel at least once: from then on a panel with an interval runs whether shown or not. */
  private live = false;
  /** The context key of the last run; null until the first, so the first reveal always runs. */
  private last: string | null = null;
  /** A run has been let through at least once, which `rerun` does not forget: from then on a switch runs the panel hidden too. */
  private ran = false;
  /** The number of the latest run let through, which `ended` is told back when that run ends or finds nowhere to run, and which `isLatest` answers against. */
  private latest = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;

  constructor(
    private readonly key: () => string,
    /** Starts a run, numbered so its end can be told apart from the end of a run it replaced; `tick` when the interval's timer fired it. */
    private readonly run: (number: number, tick: boolean) => void,
    /** How often the panel runs on its own, in ms, or null for never; asked each time, so it is the panel's options as they are then. */
    private readonly interval: () => number | null = () => null,
  ) {}

  /** Whether this let a run through. */
  setVisible(visible: boolean): boolean {
    const before = this.latest;
    // The first call is the tree going live: a panel with an interval runs from here, shown or not, so what it shows is true from the start.
    if (!this.live) {
      this.live = true;
      if (!visible && this.interval() !== null) this.fire();
    }
    this.visible = visible;
    this.contextChanged();
    return this.latest !== before;
  }

  /** A panel that has run follows a switch shown or not, so its rail catches up with where it is now once that run ends; one that never ran waits to be shown. */
  contextChanged(): void {
    if ((this.visible || (this.live && this.ran)) && this.key() !== this.last) this.fire();
  }

  refresh(): void {
    this.fire();
  }

  /** Forget the last run, for a panel that could not run and now can: one with an interval runs now once the tree is live, as it would have all along, and any other now if shown and on reveal if not. */
  rerun(): void {
    this.last = null;
    if (this.live && this.interval() !== null) this.fire();
    else if (this.visible) this.contextChanged();
  }

  /**
   * Run `number` has ended, or found nowhere to run: the next tick is counted from here, at the delay the run said (`next`), else at the interval, else none.
   * Only the latest run's end counts: a run replaced while its successor is still being checked can end before that one starts, and a tick counted from it could run over the successor.
   */
  ended(number: number, next: NextRun = null): void {
    if (!this.isLatest(number)) return;
    this.unschedule();
    const ms = next === null ? this.interval() : next === 'off' ? null : next;
    if (ms === null || this.stopped) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.fire(true);
    }, ms);
  }

  /** What the panel watches has changed: run it, unasked, as a tick does, out of sight too. */
  changed(): void {
    if (!this.stopped) this.fire(true);
  }

  /** Whether run `number` is still the latest: a run overtaken before its check answered drops out, so only the latest run starts. */
  isLatest(number: number): boolean {
    return number === this.latest;
  }

  /** The panel is gone, and no tick runs it again. */
  stop(): void {
    this.stopped = true;
    this.unschedule();
  }

  /** Every run, whatever asked for it, takes the place of a tick still waiting, so a press or a switch is never run over by a tick that was already waiting; the run's own end, or its finding nowhere to run, sets the next, and one whose check finds problems sets none. */
  private fire(tick = false): void {
    this.unschedule();
    this.last = this.key();
    this.ran = true;
    this.run(++this.latest, tick);
  }

  private unschedule(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}

function contextKey(context: PanelContext | null): string {
  return context ? `${context.projectRoot}\n${context.cwd}\n${context.sessionId}` : '';
}
