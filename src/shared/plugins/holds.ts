import { fartherHold, type Hold } from '../status/session-marks';
import type { Said } from './manifest-fields';
import { atPointer } from './session-fields';

/**
 * A PLUGIN'S HOLD ON SESSIONS' NEEDS-YOU REASONS (decision 0391): its manifest's `holds` points into its part beside each session, where a moment holds back the reasons marked at or before it and `true` holds back every one.
 * Declared rather than answered by code, so a session's dot reads as the hold says from the window's first draw, before any plugin's code has loaded.
 */

/** A plugin in force that holds sessions, by its name, and where in its part the hold is. */
export interface PluginHold {
  plugin: string;
  from: string;
}

/** A manifest's `holds`, checked: a JSON Pointer into the part, `null` for none; it needs `window`, since only window code keeps the part it reads. */
export function checkHolds(raw: unknown, hasWindow: boolean, said: Said): string | null {
  if (raw === undefined) return null;
  if (!hasWindow) said.problems.push('holds needs window: only window code keeps the part beside each session it reads.');
  if (typeof raw === 'string' && (raw === '' || raw.startsWith('/'))) return raw;
  said.problems.push(`holds ${JSON.stringify(raw)} is not a JSON Pointer into the session's part, such as "/holds", or "" for the whole part.`);
  return null;
}

/** The hold at `from` in `part`: a moment, or `true`; undefined for anything else, so a part saying nothing holds nothing. */
export function holdAt(part: unknown, from: string): Hold | undefined {
  const value = atPointer(part, from);
  return value === true || (typeof value === 'number' && Number.isFinite(value)) ? value : undefined;
}

/** Every session the plugins in `holds` hold, with the farthest hold on it, read from their parts. */
export function pluginHoldsOf(parts: ReadonlyMap<string, ReadonlyMap<string, unknown>>, holds: readonly PluginHold[]): Map<string, Hold> {
  const held = new Map<string, Hold>();
  for (const { plugin, from } of holds) {
    for (const [session, part] of parts.get(plugin) ?? []) {
      const hold = fartherHold(held.get(session), holdAt(part, from));
      if (hold !== undefined) held.set(session, hold);
    }
  }
  return held;
}
