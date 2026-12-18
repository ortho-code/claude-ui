import type { PluginSessionParts } from '../../shared/plugins/session-data';
import { store } from './app';

type Parts = ReadonlyMap<string, unknown>;

/** Whether `parts` holds what `sessions` does, part for part as JSON writes it, which is how main keeps them. */
const holdsTheSame = (parts: Parts, sessions: PluginSessionParts): boolean => parts.size === Object.keys(sessions).length && Object.entries(sessions).every(([id, data]) => parts.has(id) && JSON.stringify(parts.get(id)) === JSON.stringify(data));

/**
 * Every plugin's parts as main hands them, as the store holds them: plugin name -> session id -> its part.
 * A plugin whose parts are as `before` holds them keeps that very map, so whoever follows one plugin's parts hears only of a change to them.
 */
export function pluginSessionsOf(parts: Readonly<Record<string, PluginSessionParts>>, before: ReadonlyMap<string, Parts> = new Map()): ReadonlyMap<string, Parts> {
  return new Map(
    Object.entries(parts).map(([plugin, sessions]) => {
      const held = before.get(plugin);
      return [plugin, held !== undefined && holdsTheSame(held, sessions) ? held : new Map(Object.entries(sessions))];
    }),
  );
}

/** What main hands, laid over what the store holds. */
export const usePluginSessions = (parts: Readonly<Record<string, PluginSessionParts>>): void => store.set({ pluginSessionData: pluginSessionsOf(parts, store.get().pluginSessionData) });

/** Plugin `plugin`'s part for session `session` held at once, null forgetting it, ahead of main's write, so its code reads what it kept. */
export function holdPluginSession(plugin: string, session: string, data: unknown): void {
  const all = store.get().pluginSessionData;
  if (data === null && all.get(plugin)?.has(session) !== true) return;
  const parts = new Map(all.get(plugin) ?? []);
  if (data === null) parts.delete(session);
  else parts.set(session, data);
  store.set({ pluginSessionData: new Map([...all, [plugin, parts]]) });
}
