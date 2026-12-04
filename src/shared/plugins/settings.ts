/** What `plugins` in settings.json changes of a plugin, by the plugin's name: whether it is in force. */
export interface PluginChange {
  enabled?: boolean;
}

export type PluginChanges = Record<string, PluginChange>;

const PLUGIN_CHANGE_FIELDS = ['enabled'];

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Whether `value` may be `plugins`, and if not, every mistake in it. */
export function pluginsProblem(value: unknown): string | null {
  if (!isObject(value)) return 'It has to be an object of plugin names, each an object of what it changes, such as { "artifacts": { "enabled": false } }.';
  const mistakes = Object.entries(value).flatMap(([name, change]) => {
    if (!isObject(change)) return [`${name} is not an object.`];
    const unknown = Object.keys(change).filter((field) => !PLUGIN_CHANGE_FIELDS.includes(field));
    return [
      ...unknown.map((field) => `${name}.${field} is not something a plugin's entry changes; it changes "enabled".`),
      ...(change.enabled === undefined || typeof change.enabled === 'boolean' ? [] : [`${name}.enabled is not true or false.`]),
    ];
  });
  return mistakes.length === 0 ? null : mistakes.join(' ');
}

/** The names of the plugins `changes` switches off. */
export const switchedOff = (changes: PluginChanges): Set<string> => new Set(Object.entries(changes).flatMap(([name, change]) => (change.enabled === false ? [name] : [])));
