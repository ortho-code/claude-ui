import type { PluginSessionParts, PluginSessions } from '../../shared/plugins/session-data';
import { registerSessionFields } from '../../shared/plugins/session-fields';
import { registerSessionSorts } from '../../shared/plugins/session-sorts';
import { store, type AppState } from './app';
import { registerSessionGroupings } from '../../shared/plugins/groupings';

type Parts = ReadonlyMap<string, unknown>;

/** Whether `parts` holds what `sessions` does, part for part as JSON writes it, which is how main keeps them. */
const holdsTheSame = (parts: Parts, sessions: PluginSessionParts): boolean => parts.size === Object.keys(sessions).length && Object.entries(sessions).every(([id, data]) => parts.has(id) && JSON.stringify(parts.get(id)) === JSON.stringify(data));

/**
 * Every plugin's parts as main hands them, as the store holds them: plugin name -> session id -> its part.
 * A plugin whose parts are as `before` holds them keeps that very map, so whoever follows one plugin's parts hears only of a change to them.
 */
function pluginSessionsOf(parts: Readonly<Record<string, PluginSessionParts>>, before: ReadonlyMap<string, Parts>): ReadonlyMap<string, Parts> {
  return new Map(
    Object.entries(parts).map(([plugin, sessions]) => {
      const held = before.get(plugin);
      return [plugin, held !== undefined && holdsTheSame(held, sessions) ? held : new Map(Object.entries(sessions))];
    }),
  );
}

/** Every plugin's own data as main hands it, each plugin's value kept as `before` holds it where JSON writes them alike, so whoever follows one plugin's data hears only of a change to it. */
function pluginDataOf(own: Readonly<Record<string, unknown>>, before: ReadonlyMap<string, unknown>): ReadonlyMap<string, unknown> {
  return new Map(Object.entries(own).map(([plugin, data]) => [plugin, before.has(plugin) && JSON.stringify(before.get(plugin)) === JSON.stringify(data) ? before.get(plugin) : data]));
}

/**
 * What main told of the plugins in force, as the store holds it, laid over what it holds: the parts, each plugin's own data, and the session fields and sorts, registered for the query and the views again, before the store says so, so whatever draws on hearing of it (the pills, the list's queries and orders) reads the new ones.
 */
export function pluginSessionsState(told: PluginSessions): Pick<AppState, 'pluginSessionData' | 'pluginData' | 'pluginSessionFields' | 'pluginHolds' | 'pluginSessionSorts' | 'pluginGroupings' | 'pluginNestings'> {
  const { pluginSessionData, pluginData, pluginSessionFields } = store.get();
  const sameFields = JSON.stringify(told.fields) === JSON.stringify(pluginSessionFields);
  if (!sameFields) registerSessionFields(told.fields);
  registerSessionSorts(told.sorts);
  registerSessionGroupings(told.groupings);
  return { pluginSessionData: pluginSessionsOf(told.parts, pluginSessionData), pluginData: pluginDataOf(told.own, pluginData), pluginSessionFields: sameFields ? pluginSessionFields : told.fields, pluginHolds: told.holds, pluginSessionSorts: told.sorts, pluginGroupings: told.groupings, pluginNestings: told.nestings };
}

/** What main told, laid over what the store holds. */
export const usePluginSessions = (told: PluginSessions): void => store.set(pluginSessionsState(told));

/** Plugin `plugin`'s own data held at once, null forgetting it, ahead of main's write, so its code reads what it kept. */
export function holdPluginData(plugin: string, data: unknown): void {
  const all = store.get().pluginData;
  if (data === null && !all.has(plugin)) return;
  const next = new Map(all);
  if (data === null) next.delete(plugin);
  else next.set(plugin, data);
  store.set({ pluginData: next });
}

/** Plugin `plugin`'s part for session `session` held at once, null forgetting it, ahead of main's write, so its code reads what it kept. */
export function holdPluginSession(plugin: string, session: string, data: unknown): void {
  const all = store.get().pluginSessionData;
  if (data === null && all.get(plugin)?.has(session) !== true) return;
  const parts = new Map(all.get(plugin) ?? []);
  if (data === null) parts.delete(session);
  else parts.set(session, data);
  store.set({ pluginSessionData: new Map([...all, [plugin, parts]]) });
}
