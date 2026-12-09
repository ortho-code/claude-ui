import type { OptionDecl } from './contract';
import type { ViewFilesRead } from '../views/view';

/** What `plugins` in settings.json changes of a plugin, by the plugin's name: whether it is in force, and its options, by their names, checked against what it declares where it is read. */
export interface PluginChange {
  enabled?: boolean;
  options?: Record<string, unknown>;
}

export type PluginChanges = Record<string, PluginChange>;

/** A plugin in force as Settings draws it: by its name and title, with the options it declares. */
export interface PluginInSettings {
  name: string;
  title: string;
  options: OptionDecl[];
}

/** A plugin read and not in force, or a folder in `plugins/` not read as one, by its name or its folder, and why, in one sentence: what Settings › Plugins lists and the log says. */
export interface PluginLeftOut {
  name: string;
  why: string;
}

/**
 * What main tells Settings of the plugins: those in force, which Settings › Plugins draws, and those left out, which it lists; `out` adds those switched off, which say why something a plugin owns is missing; and the view files the plugins in force list, read with yours.
 */
export interface PluginsForSettings {
  inForce: readonly PluginInSettings[];
  leftOut: readonly PluginLeftOut[];
  out: readonly PluginLeftOut[];
  views: ViewFilesRead;
}

/** No plugins at all: before main has read them, and for a read made without them. */
export const NO_PLUGINS: PluginsForSettings = { inForce: [], leftOut: [], out: [], views: { files: [], unread: [] } };

/** The plugin among `out` that owns `name`, a full name such as a panel type's, `<vendor>/<plugin>/<own name>`; null when none of them does. */
export const outOfForce = (name: string, out: readonly PluginLeftOut[]): PluginLeftOut | null => out.find((left) => name.startsWith(`${left.name}/`)) ?? null;

/** How a plugin not in force is named where something of it is missing, after "a type of" or "a view of". */
export const notInForceWords = ({ name, why }: PluginLeftOut): string => `${name}, which is not in force: ${why}`;

/** How a plugin left out reads, in Settings and in the log alike. */
export const leftOutLine = ({ name, why }: PluginLeftOut): string => `${name} is not in force: ${why}`;

const PLUGIN_CHANGE_FIELDS = ['enabled', 'options'];

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Whether `value` may be `plugins`, and if not, every mistake in it. */
export function pluginsProblem(value: unknown): string | null {
  if (!isObject(value)) return 'It has to be an object of plugin names, each an object of what it changes, such as { "<vendor>/<name>": { "enabled": false } }.';
  const mistakes = Object.entries(value).flatMap(([name, change]) => {
    if (!isObject(change)) return [`${name} is not an object.`];
    const unknown = Object.keys(change).filter((field) => !PLUGIN_CHANGE_FIELDS.includes(field));
    return [
      ...unknown.map((field) => `${name}.${field} is not something a plugin's entry changes; it changes "enabled" and "options".`),
      ...(change.enabled === undefined || typeof change.enabled === 'boolean' ? [] : [`${name}.enabled is not true or false.`]),
      ...(change.options === undefined || isObject(change.options) ? [] : [`${name}.options is not an object of option names.`]),
    ];
  });
  return mistakes.length === 0 ? null : mistakes.join(' ');
}

/** The names of the plugins `changes` switches off. */
export const switchedOff = (changes: PluginChanges): Set<string> => new Set(Object.entries(changes).flatMap(([name, change]) => (change.enabled === false ? [name] : [])));
