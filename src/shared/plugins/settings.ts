import type { OptionDecl } from '@claude-ui/plugin-kit';
import type { OptionsDecl } from '../options';
import type { ViewFilesRead } from '../views/view';

/** What `plugins` in settings.json changes of a plugin, by the plugin's name: whether it is in force, and its options, by their names, checked against what it declares where it is read. */
export interface PluginChange {
  enabled?: boolean;
  options?: Record<string, unknown>;
}

export type PluginChanges = Record<string, PluginChange>;

/** What a plugin says of itself in its manifest, a part it leaves out null, and what its files add to the app, each in a few words. */
export interface PluginAbout {
  version: string;
  description: string | null;
  author: string | null;
  adds: string[];
  /** The plugins it requires, by name. */
  requires: string[];
}

/** Whether `change` neither switches its plugin off nor gives it an option, as an entry a Reset emptied. */
export const changesNothing = ({ enabled, options = {} }: PluginChanges[string]): boolean => enabled !== false && Object.keys(options).length === 0;

/** A plugin not in force as Settings draws it: switched off (`off`), or left out for a mistake or for a plugin it requires. */
export interface PluginNotInForce {
  name: string;
  /** Its title, or its name where its manifest does not read. */
  title: string;
  /** Null where its manifest does not read. */
  about: PluginAbout | null;
  off: boolean;
  /** Why it is left out, or, switched off, that its files do not read; null for one switched off whose files do, whatever it requires. */
  why: string | null;
}

/** A plugin in force as Settings draws it: by its name and title, with the options it declares. */
export interface PluginInSettings {
  name: string;
  title: string;
  options: OptionDecl[];
  /** Whether it has window code, which Load again loads afresh. */
  code: boolean;
  about: PluginAbout;
}

/** What plugin `name` declares of its options, as the option check reads a declaration: main checking what its script is handed, the window what its window code reads. */
export const pluginOptionsDecl = (name: string, options: OptionDecl[]): OptionsDecl => ({ name, owner: 'plugin', options, exactlyOne: [] });

/** A plugin read and not in force, or a folder in `plugins/` not read as one, by its name or its folder, and why, in one sentence: what Settings › Plugins lists and the log says. */
export interface PluginLeftOut {
  name: string;
  why: string;
}

/** Which plugin opens what is pressed, by its kind, `file` or `page` (`OPENER_KINDS`): what `openers` in the settings names. */
export type Openers = Record<string, string>;

/** The kinds `openers` names a plugin for. */
const OPENER_KINDS = ['file', 'page'] as const;

/** Why `value` is not what `openers` may be, an object naming a plugin by its name for `file` or `page`; null when it is. */
export function openersProblem(value: unknown): string | null {
  const shape = 'It has to be an object naming the plugin that opens each kind by its name, such as { "file": "acme/notepad" }; the kinds are file and page.';
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return shape;
  for (const [kind, plugin] of Object.entries(value)) {
    if (!(OPENER_KINDS as readonly string[]).includes(kind)) return `${kind} is not a kind a plugin opens; ${shape}`;
    if (typeof plugin !== 'string' || !/^[a-z0-9][a-z0-9_-]*\/[a-z0-9][a-z0-9_-]*$/.test(plugin)) return `${kind} does not name a plugin by its name, its vendor's and its own joined by a slash, such as acme/notepad.`;
  }
  return null;
}

/**
 * What main tells Settings of the plugins: those in force and those not, which Settings › Plugins draws, and what is left out, a plugin or not, which the log says too; `out` adds those switched off, which say why something a plugin owns is missing; and the view files the plugins in force list, read with yours.
 */
export interface PluginsForSettings {
  inForce: readonly PluginInSettings[];
  notInForce: readonly PluginNotInForce[];
  leftOut: readonly PluginLeftOut[];
  out: readonly PluginLeftOut[];
  views: ViewFilesRead;
}

/** No plugins at all: before main has read them, and for a read made without them. */
export const NO_PLUGINS: PluginsForSettings = { inForce: [], notInForce: [], leftOut: [], out: [], views: { files: [], unread: [] } };

/** The plugin among `out` that owns `name`, a full name such as a panel type's, `<vendor>/<plugin>/<own name>`; null when none of them does. */
export const outOfForce = (name: string, out: readonly PluginLeftOut[]): PluginLeftOut | null => out.find((left) => name.startsWith(`${left.name}/`)) ?? null;

/** How a plugin not in force is named where something of it is missing, after "a type of" or "a view of". */
export const notInForceWords = ({ name, why }: PluginLeftOut): string => `${name}, which is not in use: ${why}`;

/** How a plugin left out reads, in Settings and in the log alike. */
export const leftOutLine = ({ name, why }: PluginLeftOut): string => `${name} is not working: ${why}`;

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

/** `changes` with plugin `name` switched on or off, its options kept; as they were where it is so already. */
export function withSwitched(changes: PluginChanges, name: string, on: boolean): PluginChanges {
  if ((changes[name]?.enabled !== false) === on) return changes;
  const entry = { ...changes[name] };
  if (on) delete entry.enabled;
  else entry.enabled = false;
  const next = { ...changes, [name]: entry };
  if (Object.keys(entry).length === 0) delete next[name];
  return next;
}

/** The plugins among `plugins` that require `name`, themselves or through another. */
export function needing<T extends { name: string; requires: readonly string[] }>(plugins: readonly T[], name: string): T[] {
  const found = new Set([name]);
  for (let before = 0; before !== found.size; ) {
    before = found.size;
    for (const plugin of plugins) if (plugin.requires.some((each) => found.has(each))) found.add(plugin.name);
  }
  return plugins.filter((plugin) => plugin.name !== name && found.has(plugin.name));
}
