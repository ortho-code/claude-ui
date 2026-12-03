import { PANEL_CONTROL_VARIABLE } from '../panels';
import { durationLabel, parseDuration } from './durations';

/** When a run said its next run is: in ms, `off` for none, or null for nothing said, which leaves it to the interval. */
export type NextRun = number | 'off' | null;

/** What a run's control file said, as the app reads it: when the next run is, and a note for each thing in it that was not understood. */
export interface Control {
  next: NextRun;
  notes: string[];
}

/** The shortest and the longest a run's `next` may be, in ms: those of the interval of whatever it runs for. */
export interface NextBounds {
  atLeast: number;
  atMost: number;
}

/** The names a control file may use, which `docs/panel-types.md` lists and a test holds it to. */
export const CONTROL_NAMES: readonly string[] = ['next'];

/** How much of a line a note quotes: enough to find it, and no more of a script's text than that. */
const QUOTED_MAX = 60;

/**
 * Read what a run wrote to its control file (`PANEL_CONTROL_VARIABLE`): `name=value` lines, the last `next` winning, blank lines skipped.
 * `next` is a duration within `bounds`, or `off`; one under them is raised to the shortest and one over them lowered to the longest, where an interval outside them is refused.
 * Each line that is not `name=value`, each name this build does not read, and a last `next` it cannot read is a note, and none of them changes anything.
 * Not read: a `next` before the last, and anything past the cap main reads to.
 * Pure, and tested per rule.
 */
export function readControl(text: string | undefined, bounds: NextBounds): Control {
  const notes = new Set<string>();
  const values = new Map<string, string>();
  for (const raw of (text ?? '').split('\n')) {
    const line = raw.replace(/\r$/, '');
    if (line.trim() === '') continue;
    const at = line.indexOf('=');
    const name = at < 0 ? '' : line.slice(0, at).trim();
    if (name === '') notes.add(`${PANEL_CONTROL_VARIABLE}: "${line.length > QUOTED_MAX ? `${line.slice(0, QUOTED_MAX - 1)}…` : line}" is not name=value.`);
    else if (!CONTROL_NAMES.includes(name)) notes.add(`${PANEL_CONTROL_VARIABLE}: ${name} is not a name this build reads; it is ignored.`);
    else values.set(name, line.slice(at + 1).trim());
  }
  const next = values.get('next');
  return { next: next === undefined ? null : readNext(next, bounds, notes), notes: [...notes] };
}

function readNext(value: string, { atLeast: floor, atMost: ceiling }: NextBounds, notes: Set<string>): NextRun {
  if (value === 'off') return 'off';
  const ms = parseDuration(value);
  if (ms === null) {
    notes.add(`${PANEL_CONTROL_VARIABLE}: next "${value}" is not a duration like 30s, 5m or 1h, nor off; it is ignored.`);
    return null;
  }
  if (ms < floor) {
    notes.add(`${PANEL_CONTROL_VARIABLE}: next ${value} is shorter than the ${durationLabel(floor)} it can be at the least, so the next run is in ${durationLabel(floor)}.`);
    return floor;
  }
  if (ms > ceiling) {
    notes.add(`${PANEL_CONTROL_VARIABLE}: next ${value} is longer than the ${durationLabel(ceiling)} it can be at the most, so the next run is in ${durationLabel(ceiling)}.`);
    return ceiling;
  }
  return ms;
}

/** What a run that wrote nothing said: nothing, which leaves the next run to the interval. */
export const NO_CONTROL: Control = { next: null, notes: [] };
