import { defaultSettings } from './defaults';
import { parseLaunchFlags } from './flags';
import { looksNotInForce, looksProblem, strengthNotInForce, strengthProblem, type Look } from '../status/looks';
import type { FieldRegistry } from '../query/field';
import { coreFields } from '../query/fields';
import { NO_NEEDS_YOU_TYPES, type NeedsYouChange, type NeedsYouRegistry } from '../status/needs-you';
import { withChangesChecked } from '../status/type-queries';
import { changedViewFields, viewsWithChanges, withYourViews, type ViewChange, type ViewDef, type ViewFile } from '../views/view';
import { NO_PLUGINS, openersProblem, pluginsProblem, type Openers, type PluginChanges, type PluginInSettings, type PluginNotInForce, type PluginLeftOut, type PluginsForSettings } from '../plugins/settings';
import { sessionActionsProblem, type SessionActionsSetting } from './session-actions';
import type { ReadStatus } from '../panels';
import type { Settings } from '../types';

/**
 * THE SETTINGS IN THE CONFIG FOLDER: `settings.json`, which you edit and Settings saves into, over the built-in default (docs/architecture/config.md § The config folder).
 * Pure and shared: main reads the file and answers with this, and the window's checks answer with the same rules rather than a copy of them.
 */

export type SettingKey = keyof Settings;

/** Every setting there is, in the order Settings shows them. */
/**
 * The settings whose value is an object of ids, each changing one thing the app or a plugin ships, field by field, so Settings shows each id changed on a row of its own with a Reset of its own (`ChangedSetting.id`).
 */
const BY_ID_KEYS = ['needsYou', 'views', 'plugins'] as const satisfies readonly SettingKey[];
export type ByIdKey = (typeof BY_ID_KEYS)[number];
const isByIdKey = (key: SettingKey): key is ByIdKey => (BY_ID_KEYS as readonly SettingKey[]).includes(key);
/** The settings each of whose entries is used or not on its own: those changing categories, types and views, and the looks and the strength order, whose entries name categories and types there may be or not. */
export const ENTRY_KEYS = ['needsYou', 'views', 'looks', 'strength'] as const satisfies readonly SettingKey[];
export type EntryKey = (typeof ENTRY_KEYS)[number];
export const isEntryKey = (key: SettingKey): key is EntryKey => (ENTRY_KEYS as readonly SettingKey[]).includes(key);

export const SETTING_KEYS: SettingKey[] = ['launchFlags', 'runningSessionsAtLaunch', 'undoRunning', 'locale', 'strength', 'looks', 'unavailableItems', 'sessionActions', 'needsYou', 'views', 'plugins', 'openers', 'grouping', 'nesting'];

/**
 * The choices for the sessions that were running when the app closed (`Settings.runningSessionsAtLaunch`), in the order Settings offers them: start them again, or bring their tabs back cold.
 * Whether they are marked as needing you is the type `app.was-running`'s, switched off in `needsYou` (decided 2026-11-06).
 */
export const RUNNING_AT_LAUNCH = ['start', 'cold'] as const;
export type RunningAtLaunch = (typeof RUNNING_AT_LAUNCH)[number];

/**
 * The choices for a tab's button, what a press on it leaves for (`app.terminalArea.tabButton`), in the order a tab bar offers them.
 * `"stop-archive"` and `"archive"`, their words before the act was called Finished, are not read: no release had them (decided 2026-11-05).
 */
export type LeaveButton = 'stop-close' | 'stop-finish' | 'close' | 'finish' | 'none';

/** The choices for a tab an Undo brings back whose claude the close or the finish ended (`Settings.undoRunning`), in the order Settings offers them: start claude again, or bring the tab back cold. */
export const UNDO_RUNNING = ['start', 'cold'] as const;
export type UndoRunning = (typeof UNDO_RUNNING)[number];

/** The choices for a menu item that cannot be taken now (`Settings.unavailableItems`), in the order Settings offers them: left out, or shown dimmed with why on its hover. */
export const UNAVAILABLE_ITEMS = ['hide', 'dim'] as const;
export type UnavailableItems = (typeof UNAVAILABLE_ITEMS)[number];

/** The full name of something a plugin declares, its plugin's two parts and its own id, each as a plugin's folder is named. */
const FULL_NAME = /^[a-z0-9][a-z0-9_-]*\/[a-z0-9][a-z0-9_-]*\/[a-z0-9][a-z0-9_-]*$/;

/** The check of a setting that names a `what` a plugin declares by its full name, such as `example`. */
const fullNameOf =
  (what: string, example: string): Check<string> =>
  (value) =>
    typeof value === 'string' && FULL_NAME.test(value) ? { ok: true, value } : { ok: false, why: `It has to be the full name of a ${what}, <vendor>/<plugin>/<id>, such as "${example}".` };

/** The check of a setting that is one of a fixed list of words. */
const oneOf =
  <T extends string>(choices: readonly T[]): Check<T> =>
  (value) =>
    choices.find((choice) => choice === value) !== undefined ? { ok: true, value: value as T } : { ok: false, why: `It has to be one of ${choices.map((choice) => `"${choice}"`).join(', ')}.` };

/** One read of a settings file, as main hands it over. */
export interface SettingsFileRead {
  /** The file's name, for what is said about it. */
  name: string;
  status: ReadStatus;
  /** For a file that does not parse, what is wrong and where. */
  error: string | null;
  /** What it parsed to; for a file that does not parse now, what it parsed to the last time it did, or null. */
  json: unknown;
  /** The keys it names more than once, of which `json` holds the last; none when left out, and none for a file that does not parse, whose `json` is an earlier read's. */
  duplicates?: string[];
}

/** One setting, as Settings shows it. */
export interface SettingView<T> {
  /** The value in force: the file's, or the default where the file gives none that can be used. */
  value: T;
  /** Why the value the file gives it is not used, null when it gives none or one that is; kept apart from what is said around it, because it can quote the value, which the log must not. */
  problem: string | null;
}

/** What Settings' save comes back with: the settings as they then stand, and why the file was not written, when it was not. */
export interface SettingsSaved {
  view: SettingsView;
  refused: string | null;
}

/** Every setting as Settings shows it, by its key. */
export type SettingViews = { [K in SettingKey]: SettingView<Settings[K]> };

export type SettingsView = SettingViews & {
  /**
   * Which of main's reads of the file this is (`readSettings`), counted from launch, 0 for a view made otherwise.
   * A read started later has a higher number, whatever order views arrive in: a change main tells of can have been read before a save that is answered first.
   * Every change main tells of, and every save, is followed by a read started after it, main's telling or the save's answer; a hand edit that leaves the file exactly as the app last wrote it is taken for the app's own write and is not told.
   */
  read: number;
  /** What is wrong with the file as a whole: one that does not parse, does not hold an object, names a setting the app does not have, or names a setting more than once, which is not known while it does not parse. */
  notes: string[];
  /** The file as read, so the window can say when it does not parse, and a save can be refused for a key it names more than once. */
  file: Omit<SettingsFileRead, 'json' | 'duplicates'> & { duplicates: string[] };
  /** The needs-you categories and types in force: the ones the app ships, with each entry of `needsYou` applied that can be used; null for a view made without them. */
  needsYouRegistry: NeedsYouRegistry | null;
  /** The views in force: the ones the app ships, with each entry of `views` applied that can be used; null for a view made without them. */
  viewsInForce: ViewDef[] | null;
  /** Of the views in force, the ids of those from view files, yours in the config folder's `views/` and those the plugins in force list, by id the plugin each of the latter comes from, and what is wrong with any of those files, each named by its path in the config folder. */
  yourViews: { ids: string[]; plugins: Record<string, string>; problems: string[] };
  /** For each setting changed by id, by id, the fields it gives a value other than what the app or the plugin ships, an id it names to no effect, such as `{ "enabled": true }` on a needs-you type that is on, left out; every field it names, for a view made without what the app ships. */
  idChanges: Record<ByIdKey, Record<string, string[]>>;
  /** For each setting whose entries are used on their own (`ENTRY_KEYS`), what is wrong with each entry of it that is not used, or not wholly, named by its id; the setting itself is in force, its other entries used. */
  idProblems: Record<EntryKey, string[]>;
  /** The plugins in force, with the options each declares, which Settings › Plugins draws; none for a view made without them. */
  pluginsInForce: PluginInSettings[];
  /** The plugins switched off, and those left out, each with what is known of it. */
  pluginsNotInForce: PluginNotInForce[];
  /** The plugins left out, and the folders in `plugins/` not read as one, each with why, which Settings › Plugins lists; none for a view made without them. */
  pluginsLeftOut: PluginLeftOut[];
  /** Those left out and those switched off, each with why, which say why something a plugin owns, such as its view, is missing; none for a view made without them. */
  pluginsOut: PluginLeftOut[];
};

/** A save from Settings: the value of each setting it asks for. */
export type SettingsChange = { [K in SettingKey]?: Settings[K] };

type Check<T> = (value: unknown) => { ok: true; value: T } | { ok: false; why: string };

/** What each setting may hold, checked the same in the file and in what Settings saves. */
const CHECKS: { [K in SettingKey]: Check<Settings[K]> } = {
  launchFlags: (value) => {
    if (typeof value !== 'string') return { ok: false, why: 'It has to be text: the flags as you would type them.' };
    const { error } = parseLaunchFlags(value);
    return error === null ? { ok: true, value } : { ok: false, why: error };
  },
  // `mark`, `pause` (what `mark` was called while those sessions came back paused) and `leave` were the choices while the setting also said whether they were marked, and read as `cold`, which brings the tabs back as all three did; whether they are marked is now the type's (decided 2026-11-06), and none was released.
  runningSessionsAtLaunch: (value) => oneOf(RUNNING_AT_LAUNCH)(value === 'mark' || value === 'pause' || value === 'leave' ? 'cold' : value),
  undoRunning: oneOf(UNDO_RUNNING),
  unavailableItems: oneOf(UNAVAILABLE_ITEMS),
  locale: (value) => {
    const tag = typeof value === 'string' ? languageTag(value) : null;
    return tag !== null ? { ok: true, value: tag } : { ok: false, why: 'It has to be a language tag such as "en-GB" or "nl-NL", or "" for the system\'s language.' };
  },
  // Its categories, and the looks' ids, are checked against the needs-you categories and types in force where they are given (`settingsView`), each entry on its own, since which there are is the needs-you files', the plugins' and `needsYou`'s to say.
  strength: (value) => {
    const why = strengthProblem(value);
    return why === null ? { ok: true, value: [...(value as string[])] } : { ok: false, why };
  },
  looks: (value) => {
    const why = looksProblem(value, null);
    return why === null ? { ok: true, value: structuredClone(value as Record<string, Look>) } : { ok: false, why };
  },
  // Only that it is an object here: each entry, its own shape included, is checked against the categories and types the app ships, where they are given (`settingsView`), so an entry that holds no object is left out on its own.
  needsYou: (value) =>
    isObject(value)
      ? { ok: true, value: structuredClone(value) as Record<string, NeedsYouChange> }
      : { ok: false, why: 'It has to be an object of ids, each an object of the fields it changes, such as { "<type id>": { "enabled": false } }.' },
  // Only that it is an object here, as for `needsYou`: each entry is checked against the views the app ships, where they are given (`settingsView`).
  views: (value) =>
    isObject(value)
      ? { ok: true, value: structuredClone(value) as Record<string, ViewChange> }
      : { ok: false, why: 'It has to be an object of view ids, each an object of the fields it changes, such as { "recent": { "enabled": false } }.' },
  // Only its shape: a name no plugin has is listed with the plugins left out by the plugins' read, since which plugins there are is the folders'.
  plugins: (value) => {
    const why = pluginsProblem(value);
    return why === null ? { ok: true, value: structuredClone(value as PluginChanges) } : { ok: false, why };
  },
  // Only its shape: which items there are is the window's to say, where a plugin's code adds them, so a name that matches nothing is named in Settings there and costs only itself.
  sessionActions: (value) => {
    const why = sessionActionsProblem(value);
    return why === null ? { ok: true, value: structuredClone(value as SessionActionsSetting) } : { ok: false, why };
  },
  // Only its shape: a plugin not in force that it names opens nothing, and the app's own opener opens the kind meanwhile.
  openers: (value) => {
    const why = openersProblem(value);
    return why === null ? { ok: true, value: { ...(value as Openers) } } : { ok: false, why };
  },
  // Only its shape: a grouping no plugin in force declares draws none.
  grouping: fullNameOf('grouping', 'acme/shelves/shelf'),
  // Only its shape: a nesting no plugin in force declares nests nothing.
  nesting: fullNameOf('nesting', 'acme/threads/thread'),
};

/** `value` as the one language tag it spells, in its usual case (`"en-gb"` reads as `"en-GB"`), `""` for the system's language, or null for anything else, such as the `C` a machine's `LANG` may hold. */
export function languageTag(value: string): string | null {
  if (value === '') return '';
  try {
    return Intl.getCanonicalLocales(value)[0] ?? null;
  } catch {
    return null;
  }
}

/** Whether `value` may be a setting's value, and if not, why: what main refuses to write. */
export function settingProblem(key: SettingKey, value: unknown): string | null {
  const checked = CHECKS[key](value);
  return checked.ok ? null : checked.why;
}

const isObject = (json: unknown): json is Record<string, unknown> => typeof json === 'object' && json !== null && !Array.isArray(json);

/** A file's usable values, with what is wrong with it said into `notes` and, per setting, into `problems`. */
export function valuesOf(file: SettingsFileRead, notes: string[] = [], problems = new Map<SettingKey, string>()): Partial<Settings> {
  if (file.status === 'missing') return {};
  if (file.status === 'unparsable') notes.push(`${file.name} does not parse: ${file.error ?? 'it could not be read'}. ${file.json === null ? 'None of its settings are used until it does.' : 'The settings it last read are still used.'}`);
  if (file.status === 'unparsable' && file.json === null) return {};
  if (!isObject(file.json)) {
    notes.push(`${file.name} has to hold one object, { … }, so none of it is used.`);
    return {};
  }
  // A key that is no setting has a note of its own below, whichever of its namings is read.
  for (const key of (file.duplicates ?? []).filter((named) => (SETTING_KEYS as string[]).includes(named))) {
    notes.push(`${file.name} names "${key}" more than once: the last is the one read, and Settings refuses a save that would change it until only one is left.`);
  }
  const values: Partial<Settings> = {};
  // Typed per key: with settings of more than one type, an assignment through a key that could be any of them does not compile.
  const keep = <K extends SettingKey>(setting: K, value: Settings[K]): void => {
    values[setting] = value;
  };
  for (const [key, value] of Object.entries(file.json)) {
    if (!(SETTING_KEYS as string[]).includes(key)) {
      notes.push(`${file.name}: "${key}" is not a setting the app has.`);
      continue;
    }
    const setting = key as SettingKey;
    const checked = CHECKS[setting](value);
    if (checked.ok) keep(setting, checked.value);
    else problems.set(setting, checked.why);
  }
  return values;
}

/**
 * The settings in force from `file`, each its value there or the default, and what is wrong with the file, as main's read number `read` found it.
 * With the needs-you categories and types the app ships, `bundled`, `needsYou` is checked against them and applied entry by entry, each entry with a mistake left out and named and the others used, and a category the strength order names, or an id the looks name, that the result does not have is a mistake too.
 * With the views the app ships, `bundledViews`, `views` is checked against them and applied the same way, its queries read by the fields of the needs-you types in force.
 */
export function settingsView(
  file: SettingsFileRead,
  read = 0,
  bundled: NeedsYouRegistry | null = null,
  bundledViews: readonly ViewDef[] | null = null,
  yours: { files: readonly ViewFile[]; unread: readonly string[] } | null = null,
  plugins: PluginsForSettings = NO_PLUGINS,
): SettingsView {
  const notes: string[] = [];
  const problems = new Map<SettingKey, string>();
  const values = valuesOf(file, notes, problems);
  const changed = bundled === null || values.needsYou === undefined ? null : withChangesChecked(bundled, values.needsYou, plugins.out);
  const registry = changed?.registry ?? bundled;
  const yourTurnLook = values.looks === undefined ? null : looksProblem(values.looks, registry);
  if (yourTurnLook !== null) {
    delete values.looks;
    problems.set('looks', yourTurnLook);
  }
  // Built only where a view is read, since the fields need the kinds of link registered.
  // A view naming what a plugin not in force adds is used still, those names holding of no session.
  const fields = (): FieldRegistry => coreFields(registry ?? NO_NEEDS_YOU_TYPES, plugins.out);
  // Yours and the plugins' are read by the same fields and placed among the app's; without the app's none can be told apart from them, so none is used.
  const withYours = bundledViews === null || yours === null ? null : withYourViews(bundledViews, [...yours.files, ...plugins.views.files], [...yours.unread, ...plugins.views.unread], fields());
  // `views` changes the app's and the plugins' by id, never a file of yours in `views/`, which you edit instead.
  const changeable = withYours === null ? bundledViews : withYours.views.filter((view) => !withYours.ids.includes(view.id) || withYours.plugins[view.id] !== undefined);
  const changedViews = changeable === null || values.views === undefined ? null : viewsWithChanges(changeable, values.views, fields());
  const changedById = new Map((changedViews?.views ?? []).map((view) => [view.id, view]));
  const viewsInForce = (withYours?.views ?? bundledViews)?.map((view) => changedById.get(view.id) ?? view) ?? null;
  const defaults = defaultSettings();
  const viewOf = <K extends SettingKey>(key: K): SettingView<Settings[K]> => ({ value: values[key] ?? defaults[key], problem: problems.get(key) ?? null });
  // What the app ships of an id, field by field; none without what it ships, so every field named counts as a change.
  const shipped = (id: string): Map<string, unknown> | undefined => {
    const found = bundled?.categories.find((category) => category.id === id) ?? bundled?.types.find((type) => type.id === id);
    return found === undefined ? undefined : new Map(Object.entries(found));
  };
  const idChanges: Record<ByIdKey, Record<string, string[]>> = { needsYou: changedFields(usedOf(values.needsYou, changed), shipped), views: changedViewFields(changeable, usedOf(values.views, changedViews)), plugins: changedOfPlugins(values.plugins ?? {}, plugins.inForce) };
  const idProblems: Record<EntryKey, string[]> = {
    needsYou: changed?.problems ?? [],
    views: changedViews?.problems ?? [],
    looks: registry === null || values.looks === undefined ? [] : looksNotInForce(values.looks, registry),
    strength: registry === null || values.strength === undefined ? [] : strengthNotInForce(values.strength, registry),
  };
  return {
    launchFlags: viewOf('launchFlags'),
    runningSessionsAtLaunch: viewOf('runningSessionsAtLaunch'),
    undoRunning: viewOf('undoRunning'),
    locale: viewOf('locale'),
    strength: viewOf('strength'),
    looks: viewOf('looks'),
    needsYou: viewOf('needsYou'),
    views: viewOf('views'),
    plugins: viewOf('plugins'),
    openers: viewOf('openers'),
    grouping: viewOf('grouping'),
    nesting: viewOf('nesting'),
    unavailableItems: viewOf('unavailableItems'),
    sessionActions: viewOf('sessionActions'),
    read,
    notes,
    file: { name: file.name, status: file.status, error: file.error, duplicates: file.duplicates ?? [] },
    needsYouRegistry: registry,
    viewsInForce,
    yourViews: { ids: withYours?.ids ?? [], plugins: withYours?.plugins ?? {}, problems: withYours?.problems ?? [] },
    idChanges,
    idProblems,
    pluginsInForce: [...plugins.inForce],
    pluginsNotInForce: [...plugins.notInForce],
    pluginsLeftOut: [...plugins.leftOut],
    pluginsOut: [...plugins.out],
  };
}

/** The entries of a setting changed by id that were used, by `applied`; every entry, for a view made without what the app ships. */
function usedOf<T extends object>(entries: Readonly<Record<string, T>> | undefined, applied: { used: readonly string[] } | null): Record<string, T> {
  return Object.fromEntries(Object.entries(entries ?? {}).filter(([id]) => applied === null || applied.used.includes(id)));
}

/** By plugin, what `changes` gives it other than it ships: that it is off, and each option not at its default; every option of a plugin not in force counts, and every one its plugin does not declare, since no default is known for it. */
function changedOfPlugins(changes: PluginChanges, inForce: readonly PluginInSettings[]): Record<string, string[]> {
  const declared = new Map(inForce.map((plugin) => [plugin.name, new Map(plugin.options.map((option) => [option.name, option.default]))]));
  return Object.fromEntries(
    Object.entries(changes).flatMap(([name, { enabled, options = {} }]) => {
      const defaults = declared.get(name);
      const fields = [...(enabled === false ? ['enabled'] : []), ...Object.keys(options).filter((option) => !defaults?.has(option) || !sameValue(options[option], defaults.get(option)))];
      return fields.length === 0 ? [] : [[name, fields]];
    }),
  );
}

/** By id, the fields of `changes` whose value differs from what the app ships of that id (`shipped`), an id with none left out; every field, for an id `shipped` does not know. */
function changedFields(changes: Readonly<Record<string, object>>, shipped: (id: string) => ReadonlyMap<string, unknown> | undefined): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(changes).flatMap(([id, change]) => {
      const before = shipped(id);
      const fields = Object.entries(change)
        .filter(([field, value]) => before === undefined || !sameValue(value, before.get(field)))
        .map(([field]) => field);
      return fields.length === 0 ? [] : [[id, fields]];
    }),
  );
}

/** The settings in force, as a session is started with them. */
export function settingsInForce(view: SettingsView): Settings {
  return { launchFlags: view.launchFlags.value, runningSessionsAtLaunch: view.runningSessionsAtLaunch.value, undoRunning: view.undoRunning.value, locale: view.locale.value, strength: view.strength.value, looks: view.looks.value, needsYou: view.needsYou.value, views: view.views.value, plugins: view.plugins.value, openers: view.openers.value, grouping: view.grouping.value, nesting: view.nesting.value, unavailableItems: view.unavailableItems.value, sessionActions: view.sessionActions.value };
}

/**
 * What to write into the file for `change`: each setting whose value differs from the one in force, or whose value in the file is not used, so a save puts a used one in its place.
 * Otherwise a value equal to the one in force writes nothing: the file already says it, or the default does where the file says nothing, so a key is never added only to repeat the default.
 */
export function fileChanges(view: SettingsView, change: SettingsChange): { key: SettingKey; value: Settings[SettingKey] }[] {
  return SETTING_KEYS.flatMap((key) => {
    const value = change[key];
    return value !== undefined && (!sameValue(value, view[key].value) || view[key].problem !== null) ? [{ key, value }] : [];
  });
}

/**
 * The edits of the file's text that write `fileChanges`: a setting whose value is an object, such as `needsYou`, entry by entry where the file's value is used, so the entries it leaves alone keep the comments around them; any other setting, or one whose value in the file is not used, whole.
 * An entry taken out is a key removed, which takes the comment before it along; every other edit keeps the text around it.
 */
export function fileEdits(view: SettingsView, change: SettingsChange): { path: string[]; value: unknown }[] {
  return fileChanges(view, change).flatMap(({ key, value }): { path: string[]; value: unknown }[] => {
    const before = view[key].value;
    if (view[key].problem !== null || !isObject(value) || !isObject(before)) return [{ path: [key], value }];
    const ids = new Set([...Object.keys(before), ...Object.keys(value)]);
    return [...ids].filter((id) => !sameValue(value[id], before[id])).map((id) => ({ path: [key, id], value: value[id] }));
  });
}

/** Whether two values of a setting are the same: a list item by item and an object key by key, in any order, since the one a save sends is never the one in force. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, at) => sameValue(item, b[at]));
  if (isObject(a) && isObject(b)) {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && sameValue(a[key], b[key]));
  }
  return a === b;
}

/**
 * A setting whose value in force differs from the app's default, or whose value in the file is not used.
 * A setting changed by id (`BY_ID_KEYS`) is one per id it changes, `id` naming it, so each can be reset alone; `value` is what is in force for that one.
 */
export interface ChangedSetting {
  key: SettingKey;
  id: string | null;
  value: unknown;
  fallback: unknown;
  problem: string | null;
}

/** Every setting that differs from the app's default in `view`, or whose value in the file is not used, in the order Settings shows them. */
export function changedSettings(view: SettingsView): ChangedSetting[] {
  const defaults = defaultSettings();
  return SETTING_KEYS.flatMap((key): ChangedSetting[] => {
    const { value, problem } = view[key];
    if (problem !== null) return [{ key, id: null, value, fallback: defaults[key], problem }];
    if (isByIdKey(key)) return Object.keys(view.idChanges[key]).map((id) => ({ key, id, value: view[key].value[id], fallback: null, problem: null }));
    return sameValue(value, defaults[key]) ? [] : [{ key, id: null, value, fallback: defaults[key], problem: null }];
  });
}

/**
 * Why a save of `change` cannot be written, null when it can: it would write a setting the file names more than once.
 * An edit reaches the first of them while the last is the one read, so the save would change nothing in force; refusing says so rather than seeming to work.
 */
export function saveRefusal(view: SettingsView, change: SettingsChange): string | null {
  const twice = fileChanges(view, change)
    .map(({ key }) => key)
    .filter((key) => view.file.duplicates.includes(key));
  return twice.length === 0 ? null : `${view.file.name} names ${twice.map((key) => `"${key}"`).join(' and ')} more than once, so nothing was saved: leave one of each, then save again.`;
}
