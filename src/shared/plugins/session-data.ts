import type { SessionField } from './session-fields';
import type { PluginHold } from './holds';
import type { SessionSort } from './session-sorts';
import type { SessionGrouping } from './groupings';
import type { SessionNesting } from './nestings';

/** What the app keeps beside each session for one plugin, by session id: each part the plugin's own, which the app keeps without reading it. */
export type PluginSessionParts = Record<string, unknown>;

/** What main tells the window of the plugins in force: each one's parts, by plugin, its own data beside them, the session fields, sorts, groupings and nestings that read them, and the holds they put on needs-you, whether or not their window code loads. */
export interface PluginSessions {
  parts: Record<string, PluginSessionParts>;
  /** Each plugin's own data, the one part it keeps that is no session's, by plugin; a plugin that kept none is not named. */
  own: Record<string, unknown>;
  fields: SessionField[];
  holds: PluginHold[];
  sorts: SessionSort[];
  /** The groupings the plugins in force declare, over their own data and their parts. */
  groupings: SessionGrouping[];
  /** The nestings the plugins in force declare, over their parts. */
  nestings: SessionNesting[];
}

/** Why `data` cannot be kept as a session's part, which is written as JSON; null where it can. */
export function unkeepable(data: unknown): string | null {
  try {
    // Typed as always giving text, it gives nothing for a function, a symbol and undefined.
    const written = JSON.stringify(data) as string | undefined;
    return written === undefined ? 'it is not a value JSON can write' : null;
  } catch (error) {
    return `JSON cannot write it: ${error instanceof Error ? error.message : String(error)}`;
  }
}
