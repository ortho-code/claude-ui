import type { SessionField } from './session-fields';

/** What the app keeps beside each session for one plugin, by session id: each part the plugin's own, which the app keeps without reading it. */
export type PluginSessionParts = Record<string, unknown>;

/** What main tells the window of the plugins in force: each one's parts, by plugin, and the session fields that read them, whether or not their window code loads. */
export interface PluginSessions {
  parts: Record<string, PluginSessionParts>;
  fields: SessionField[];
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
