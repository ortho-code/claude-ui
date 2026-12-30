import { ipcMain, type BrowserWindow } from 'electron';
import { GROUPS_GROUP, GROUPS_MOVE } from '../../shared/plugins/groups';
import { PARENTS, PARENTS_CHILD, PARENTS_ITEMS, PARENTS_PARENT } from '../../shared/plugins/parents';
import { TABS, TABS_CLOSE, TABS_OPEN } from '../../shared/plugins/tabs';
import * as path from 'node:path';
import { editAppFile, removeAppFile, startAppFile, type AppFileChange } from './app-files';
import { tempOf } from '../kit';
import { onConfigChange } from './config';
import { readJsoncFileWithDuplicates, readJsoncFolder } from './jsonc';
import { errorText, log } from '../logs/log';
import { movedViewId } from '../../shared/views/moved';
import { getMoved, getSettings as getMetaSettings, markMoved } from '../sessions/meta';
import { update } from '../sessions/meta-store';
import { namingEdits, renameMeta, renameMetaQueries, settingsEdits, type Renaming } from './full-names-move';
import type { Meta } from '../sessions/meta-store';
import { NOTES_NOTE } from '../../shared/plugins/notes';
import { PINS_PIN, PINS_PINNED } from '../../shared/plugins/pins';
import { HISTORY_OLDER_COPY } from '../../shared/plugins/history';
import { SET_ASIDE, SET_ASIDE_CLEAR, SET_ASIDE_DUE, SET_ASIDE_MARK, SET_ASIDE_REMINDER } from '../../shared/plugins/set-aside';
import { settingsFile, settingsLocalFile, viewsDir } from '../paths';
import { defaultSettings } from '../../shared/config/defaults';
import { NO_NEEDS_YOU_TYPES, type NeedsYouRegistry } from '../../shared/status/needs-you';
import type { ViewDef, ViewFilesRead } from '../../shared/views/view';
import { ENTRY_KEYS, fileEdits, saveRefusal, SETTING_KEYS, settingProblem, settingsInForce, settingsView, valuesOf, type SettingKey, type SettingsChange, type SettingsFileRead, type SettingsSaved, type SettingsView } from '../../shared/config/settings';
import type { Settings } from '../../shared/types';
import { NO_PLUGINS, type PluginChanges, type PluginsForSettings } from '../../shared/plugins/settings';

/**
 * The app's preferences, from the config folder: `settings.json`, which you edit and Settings saves into, read by the rules in shared/config/settings.ts.
 * Read afresh whenever asked, a session's start included, so an edit counts from the next session on.
 * A file that does not parse keeps what it last read in force, as the layout file does, so a half-saved edit costs nothing.
 */

/** What each file parsed to the last time it did, this run. */
const lastGood = new Map<string, unknown>();

async function readSettingsFile(file: string): Promise<SettingsFileRead> {
  const name = path.basename(file);
  const read = await readJsoncFileWithDuplicates(file);
  if (read.status === 'unparsable') return { name, ...read, json: lastGood.get(file) ?? null };
  // Gone is a choice, not a mistake: none of its settings count any more.
  if (read.status === 'missing') lastGood.delete(file);
  else lastGood.set(file, read.json);
  return { name, ...read };
}

/** What the last line said, so only a change is logged. */
let lastLine = '';

/**
 * What is wrong with the file, as a log line, written when it changes.
 * A setting's value is never written, since a flag's can hold text nobody meant to hand over; Settings says what is wrong with it.
 */
function noteSettings(view: SettingsView): void {
  const parts = [
    ...view.notes,
    ...SETTING_KEYS.filter((key) => view[key].problem !== null).map((key) => `${key} in ${view.file.name} is not used, Settings says why`),
    ...ENTRY_KEYS.filter((key) => view.idProblems[key].length > 0).map((key) => `${key} in ${view.file.name} has entries that are not used, Settings says why`),
    ...view.yourViews.problems,
  ];
  const line = parts.join('; ');
  if (line === lastLine) return;
  const had = lastLine !== '';
  lastLine = line;
  if (line !== '') log('warn', 'settings', line);
  else if (had) log('info', 'settings', 'the settings file read without a mistake');
}

/** The moves into `settings.json` from where settings were kept before, started when the app registers this module; every read waits for them. */
let moved: Promise<void> = Promise.resolve();

/** How many reads of the file have started this run, which numbers each (`SettingsView.read`). */
let reads = 0;

/** The needs-you categories and types the app ships, which `needsYou` is applied to and checked against; none until the app registers this module. */
let bundledNow: () => Promise<NeedsYouRegistry | null> = () => Promise.resolve(null);
/** The views the app ships, which `views` is applied to and checked against; none until the app registers this module. */
let bundledViewsNow: () => Promise<readonly ViewDef[] | null> = () => Promise.resolve(null);
/** The plugins in force, whose options Settings draws; none until the app registers this module. */
let pluginsNow: () => PluginsForSettings = () => NO_PLUGINS;

/** The settings as they stand, numbered as of when the read started, before the file is read. */
export async function readSettings(): Promise<SettingsView> {
  await moved;
  const read = ++reads;
  const view = settingsView(await readSettingsFile(settingsFile), read, await bundledNow(), await bundledViewsNow(), await readYourViews(), pluginsNow());
  noteSettings(view);
  return view;
}

/** What the problems with your view files last said, so only a change is logged. */
let lastViewsLine = '';

/** The view files of yours in `views/`, read afresh with the settings, as they are read, each by its path in the config folder; a folder that cannot be listed holds none, and says why once. */
async function readYourViews(): Promise<ViewFilesRead> {
  try {
    const { files, unread } = await readJsoncFolder(viewsDir);
    return { files: files.map((file) => ({ ...file, name: `views/${file.name}` })), unread: unread.map((line) => `views/${line}`) };
  } catch (error) {
    const line = `cannot read ${viewsDir}: ${errorText(error)}`;
    if (line !== lastViewsLine) log('warn', 'views', line);
    lastViewsLine = line;
    return { files: [], unread: [] };
  }
}

/**
 * What `plugins` in the settings file changes of each plugin, by name: whether it is switched off, and its options; nothing where it cannot be used, which the settings' read says.
 * Only that setting is read, since the plugins are read before the views and the needs-you types the rest of a read checks against, and waits for.
 */
export async function pluginSettings(): Promise<PluginChanges> {
  return valuesOf(await readSettingsFile(settingsFile)).plugins ?? {};
}

/** The settings a session starts with. */
export async function settingsNow(): Promise<Settings> {
  return settingsInForce(await readSettings());
}

/** Write `change` into the file by the rules of `fileChanges`, as `fileEdits` edits its text, against `view`. */
async function writeChange(view: SettingsView, change: SettingsChange): Promise<void> {
  const edits = fileEdits(view, change);
  if (edits.length > 0) await editAppFile(settingsFile, edits);
}

/** Told after each save Settings wrote: the config folder's watch skips the app's own writes, so what a save changes outside the settings themselves, such as the plugins in force, hears of it here. */
const savedListeners: (() => void)[] = [];

export function onSettingsSaved(listener: () => void): void {
  savedListeners.push(listener);
}

/**
 * Settings' save: `change` into the file, refused with a reason rather than thrown, since the window shows the reason in the dialog.
 * A value is checked here as well as in the dialog, because main is what hands it to a session.
 */
export async function saveSettings(change: SettingsChange): Promise<SettingsSaved> {
  for (const key of SETTING_KEYS) {
    const value = change[key];
    const problem = value === undefined ? null : settingProblem(key, value);
    if (problem !== null) return { view: await readSettings(), refused: problem };
  }
  try {
    const view = await readSettings();
    const refused = saveRefusal(view, change);
    if (refused !== null) return { view, refused };
    await writeChange(view, change);
    for (const listener of savedListeners) listener();
    return { view: await readSettings(), refused: null };
  } catch (error) {
    return { view: await readSettings(), refused: errorText(error) };
  }
}

/** Whether a read of a file holds `key` at all, used or not. */
function holds(file: SettingsFileRead, key: string): boolean {
  return typeof file.json === 'object' && file.json !== null && key in file.json;
}

/** What each setting is, as the line above it in a new `settings.json` says it. */
const STARTER_NOTES: Record<SettingKey, string> = {
  launchFlags: 'Flags added to every session the app starts, as you would type them',
  runningSessionsAtLaunch: 'What a launch does with the sessions that were running when the app closed: "cold" brings their tabs back without starting them, "start" starts them again; either way they are marked as needing you, unless "needsYou" below switches "app.was-running" off',
  undoRunning: 'What Undo of a close or a finish does with a tab whose claude that close or finish ended: "start" starts claude again in it, "cold" brings it back without starting it; any other tab comes back cold either way',
  locale: 'The language the app formats times and dates in, such as "en-GB" or "nl-NL", or "" for the system\'s; a time field follows it from the next launch',
  strength: 'Which state a session\'s dot shows when several hold, the first that holds: every status once, "needs-you" for every needs-you category not named, and any category, such as "back-to-work", named on its own where it should rank',
  looks: 'How a status, "needs-you", a needs-you category or type is drawn, by its id, such as "finish-up": { "colour": "green" }: "colour" a name such as "peach" or "#rrggbb", "mark" "dot", "ring", "spinner" or an icon\'s name, "core" a colour inside a spinner, "pulse" true or false, and "looksLike" another id whose look it takes for the rest',
  needsYou: 'What you change of the needs-you categories and types, by id, such as "finish-up": { "enabled": false }: a category its "label", "order" and "enabled", a type its "label", "category" and "enabled", and a type of a kind of link its "roles", of the roles that kind has',
  views: 'What you change of the views the app and its plugins ship, by id, such as "claude-ui/views/recent": { "name": "Lately" }: a view\'s "name" and "query", one without sections its "groupBy", "sort", "nest" and "floats", and a section by its id in "sections", such as "claude-ui/views/now": { "sections": { "not-now": { "name": "Later" } } }',
  grouping: 'Which grouping the session list and the tab bar draw between a project and its sessions, by its full name, such as "claude-ui/groups/group"; one no plugin in use declares draws none',
  nesting: 'Which nesting the session list draws sessions under their heads by, in a view that nests, by its full name, such as "claude-ui/parents/work"; one no plugin in use declares nests nothing',
  openers: 'Which plugin opens what is pressed, over the app\'s own, by the kind, "file" or "page", such as "file": "acme/notepad"; a kind not named opens with the app\'s own',
  plugins: 'What you change of the plugins, the app\'s and those in plugins/<vendor>/ in this folder, by the plugin\'s name, its vendor\'s and its own, such as "<vendor>/<name>": { "enabled": false }, which switches it off: its kinds of link and their marks go, and come back with its links when it is switched on again; and its own options, under "options"',
  unavailableItems: 'What a menu does with an item that cannot be done now: "hide" leaves it out, "dim" shows it dimmed with why in its tooltip',
  sessionActions: 'How a session\'s actions are reshaped, as its menu shows them: "places" in your order, each { "id", "items", "rule" }, a place of your own by an id of yours, the items it names moved into it in that order and "*" for its own other items; "hidden" the items taken out, such as "hidden": ["scheduled"]; an item named nowhere stays in its place',
};

/** A new `settings.json`: every setting at its default, under a line saying what it is. */
export function starterText(): string {
  const defaults = defaultSettings();
  // A list on one line with a space after each comma, as a person would write it.
  const written = (value: unknown): string => (Array.isArray(value) ? `[${value.map((item) => JSON.stringify(item)).join(', ')}]` : JSON.stringify(value));
  const lines = SETTING_KEYS.map((key, at) => `  // ${STARTER_NOTES[key]}\n  ${JSON.stringify(key)}: ${written(defaults[key])}${at < SETTING_KEYS.length - 1 ? ',' : ''}`);
  return `{\n${lines.join('\n')}\n}\n`;
}

/**
 * A `settings.json` for a launch that finds none, so that launch leaves one to edit by hand: every setting at its default, which it then pins, as a value written by hand would.
 * Before the moves, which write their values over it.
 */
async function startFile(): Promise<void> {
  if (await startAppFile(settingsFile, starterText())) log('info', 'settings', `${path.basename(settingsFile)} written with every setting at its default, since there was none`);
}

/**
 * The launch flags, from where they were kept before the config folder, into `settings.json`: once, and only when they are not the default and the file's are, whether the starter wrote them or a person did; flags the file gives that cannot be used are left alone.
 * Meta's copy is left where it is, so an older build still finds it; `moved` records that it was made, so the file losing them later does not bring the old flags back.
 * A move that fails is tried again at the next launch.
 */
async function moveFromMeta(): Promise<void> {
  if ((await getMoved()).includes('launchFlags')) return;
  const { launchFlags } = await getMetaSettings();
  if (launchFlags !== defaultSettings().launchFlags) {
    const view = settingsView(await readSettingsFile(settingsFile));
    if (view.launchFlags.value === defaultSettings().launchFlags && view.launchFlags.problem === null) await writeChange(view, { launchFlags });
  }
  await markMoved('launchFlags');
  log('info', 'settings', launchFlags === defaultSettings().launchFlags ? 'no launch flags to move from meta.json' : `the launch flags moved from meta.json to ${path.basename(settingsFile)}`);
}

/** The plugin whose options GitHub's two settings of an older build became. */
const GITHUB_PLUGIN = 'claude-ui/github';

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Settings of the app's own `settings` that became options of `plugin`, moved into its options in `settings.json`: once, as marked by `move`, each option `optionsFrom` gives only where the plugin's options do not give it already, and then each setting taken out of the file.
 * A file that does not parse, or whose `plugins` is not an object, leaves the move for a launch where it can be made; `what` names the settings in the log.
 */
async function moveIntoPluginOptions(move: string, plugin: string, what: string, settings: readonly string[], optionsFrom: (json: Record<string, unknown>) => Record<string, unknown>): Promise<void> {
  if ((await getMoved()).includes(move)) return;
  const file = await readSettingsFile(settingsFile);
  const json = isObject(file.json) ? file.json : {};
  if (file.status === 'unparsable' || (json.plugins !== undefined && !isObject(json.plugins))) {
    log('warn', 'settings', `${what} in ${file.name} were not moved into the options of ${plugin}, since the file does not parse or its plugins is not an object; the move is tried again at the next launch`);
    return;
  }
  const kept = isObject(json.plugins) && isObject(json.plugins[plugin]) ? json.plugins[plugin] : {};
  const given = isObject(kept.options) ? kept.options : {};
  const edits: AppFileChange[] = [
    ...Object.entries(optionsFrom(json)).flatMap(([name, value]) => (name in given ? [] : [{ path: ['plugins', plugin, 'options', name], value }])),
    ...settings.filter((key) => key in json).map((key) => ({ path: [key], value: undefined })),
  ];
  if (edits.length > 0) await editAppFile(settingsFile, edits);
  await markMoved(move);
  log('info', 'settings', edits.length === 0 ? `no ${what} to move into the options of ${plugin}` : `${what} moved into the options of ${plugin} in ${file.name}`);
}

/** `prStatus` and `approvals`, settings of the app's own until PRs became plugins the app ships, moved into the github plugin's options: `prStatus: false` as `ask: false`, and each repository's approvals as an entry of `approvals`. */
const moveToGithubPlugin = (): Promise<void> =>
  moveIntoPluginOptions('githubSettings', GITHUB_PLUGIN, 'prStatus and approvals', ['prStatus', 'approvals'], (json) => {
    const approvals = isObject(json.approvals) ? Object.entries(json.approvals).filter((entry): entry is [string, number] => typeof entry[1] === 'number').map(([repository, count]) => ({ repository, count })) : [];
    return { ...(json.prStatus === false ? { ask: false } : {}), ...(approvals.length > 0 ? { approvals } : {}) };
  });

/** The settings of set aside's own until it was the plugin `claude-ui/set-aside`, by the option each became (decision 0394). */
const SET_ASIDE_OPTIONS = { setAsideRunning: 'running', setAsideNews: 'news', setAside: 'choices', setAsideTime: 'time' } as const;

/** `setAsideRunning`, `setAsideNews`, `setAside` and `setAsideTime`, settings of the app's own until set aside became a plugin the app ships, moved into its options, each as the option it became. */
const moveToSetAsidePlugin = (): Promise<void> =>
  moveIntoPluginOptions('setAsideSettings', SET_ASIDE, 'the set-aside settings', Object.keys(SET_ASIDE_OPTIONS), (json) =>
    Object.fromEntries(Object.entries(SET_ASIDE_OPTIONS).flatMap(([setting, option]) => (setting in json ? [[option, json[setting]]] : []))),
  );

/**
 * The entries of `views` that name a view the app shipped by its bare id, renamed to the id it has now in the views plugin (`movedViewId`): once, each where `views` does not name the full id already, and then the bare one taken out.
 * A file that does not parse, or whose `views` is not an object, leaves the move for a launch where it can be made.
 */
async function moveViewIds(): Promise<void> {
  if ((await getMoved()).includes('viewIds')) return;
  const file = await readSettingsFile(settingsFile);
  const json = isObject(file.json) ? file.json : {};
  if (file.status === 'unparsable' || (json.views !== undefined && !isObject(json.views))) {
    log('warn', 'settings', `the views in ${file.name} were not renamed to the views plugin's ids, since the file does not parse or its views is not an object; the move is tried again at the next launch`);
    return;
  }
  const views = isObject(json.views) ? json.views : {};
  const edits: AppFileChange[] = Object.entries(views).flatMap(([id, change]) => {
    const now = movedViewId(id);
    if (now === null) return [];
    return [...(now in views ? [] : [{ path: ['views', now], value: change }]), { path: ['views', id], value: undefined }];
  });
  if (edits.length > 0) await editAppFile(settingsFile, edits);
  await markMoved('viewIds');
  log('info', 'settings', edits.length === 0 ? 'no views to rename to the views plugin\'s ids' : `the views in ${file.name} renamed to the views plugin's ids`);
}

/** The move's name in `moved`; a `meta.json` may carry `fullNames` from a build that renamed the kinds alone, which must not stop the needs-you types and categories from being renamed. */
const FULL_NAMES_MOVE = 'pluginFullNames';

/** What `settings.json` and the app's data name of a plugin's by the bare name it had before names were full, renamed to the full name by `renaming`, which every plugin read and the app's own names make (decisions 0375, 0376), once. */
export const moveToFullNames = (renaming: Renaming): Promise<void> => renamedOnce(FULL_NAMES_MOVE, renaming, "a plugin's kind, needs-you type or category", { settingsNow: settingsEdits, metaNow: renameMeta });

/**
 * The move of the names notes had while they were the app's, `has:note`, `note` in a section's `hides` and in `sessionActions`, to the plugin `claude-ui/notes`'s, `claude-ui/notes/note` (decision 0381).
 * Only where a query, `hides` or `sessionActions` names it: a plugin's own kind or needs-you type with the id `note`, which the full-names move left bare, keeps it.
 */
export const moveNoteNames = (): Promise<void> => renamedOnce('noteNames', NOTE_NAMES, 'the note', { settingsNow: namingEdits, metaNow: renameMetaQueries });

/** `note` as a value of `has:`, never a free word or another field's value, and as a name in `hides` and `sessionActions`. */
const NOTE_NAMES: Renaming = { formerly: new Map([['note', NOTES_NOTE]]), vocabulary: new Map([['has', { kind: 'word', values: [{ value: NOTES_NOTE }] }]]) };

/**
 * The move of the names pins had while they were the app's, `is:pinned`, and `pin` in a section's `hides` and in `sessionActions`, to the plugin `claude-ui/pins`'s, `claude-ui/pins/pinned` and `claude-ui/pins/pin` (decision 0384).
 * Only where a query, `hides` or `sessionActions` names it: a plugin's own kind or needs-you type with the id `pin` or `pinned` keeps it.
 */
export const movePinNames = (): Promise<void> => renamedOnce('pinNames', PIN_NAMES, 'the pin', { settingsNow: namingEdits, metaNow: renameMetaQueries });

/** `pinned` as a value of `is:`, never a free word or another field's value, and `pin`, or `pinned`, as a name in `hides` and `sessionActions`. */
const PIN_NAMES: Renaming = {
  formerly: new Map([
    ['pinned', PINS_PINNED],
    ['pin', PINS_PIN],
  ]),
  vocabulary: new Map([['is', { kind: 'word', values: [{ value: PINS_PINNED }] }]]),
};

/**
 * The move of the name the older-copy mark had while it was the app's, `superseded` in a section's `hides`, to the plugin `claude-ui/history`'s, `claude-ui/history/older-copy` (decision 0386).
 * It was a mark alone, named by no query.
 */
export const moveOlderCopyNames = (): Promise<void> => renamedOnce('olderCopyNames', OLDER_COPY_NAMES, 'the older-copy mark', { settingsNow: namingEdits, metaNow: renameMetaQueries });

/** `superseded` as a name in `hides`. */
const OLDER_COPY_NAMES: Renaming = { formerly: new Map([['superseded', HISTORY_OLDER_COPY]]), vocabulary: new Map() };

/**
 * The move of the names set aside had while it was the app's to the plugin `claude-ui/set-aside`'s (decision 0394): `is:set-aside`, the mark and Set aside… `set-aside`, Clear set aside `clear-set-aside`, the field and the sort `due`, and the reminder's type `app.reminder`, in a query, `hides`, a section's `sort`, `sessionActions` and `needsYou`.
 * A stored reason of the reminder is read as the plugin's type as it is read (`stored-marks.ts`), so only what names it in a query or the settings is renamed here.
 */
export const moveSetAsideNames = (): Promise<void> => renamedOnce('setAsideNames', SET_ASIDE_NAMES, 'set aside', { settingsNow: settingsEdits, metaNow: renameMetaQueries });

/** `set-aside` as a value of `is:`, a mark and a menu item; `clear-set-aside` as a menu item; `due` as a field and a sort; `app.reminder` as a needs-you type, a value of `needs:` and an entry of `needsYou`. */
const SET_ASIDE_NAMES: Renaming = {
  formerly: new Map([
    ['set-aside', SET_ASIDE_MARK],
    ['clear-set-aside', SET_ASIDE_CLEAR],
    ['due', SET_ASIDE_DUE],
    ['app.reminder', SET_ASIDE_REMINDER],
  ]),
  vocabulary: new Map([
    ['is', { kind: 'word', values: [{ value: SET_ASIDE_MARK }] }],
    ['needs', { kind: 'word', values: [{ value: SET_ASIDE_REMINDER }] }],
    [SET_ASIDE_DUE, { kind: 'moment' }],
  ]),
};

/**
 * The move of the names groups had while they were the app's to the plugin `claude-ui/groups`'s: the field `group:` and Move to group, `move-to-group`, in a query and `sessionActions`.
 */
export const moveGroupNames = (): Promise<void> => renamedOnce('groupNames', GROUP_NAMES, 'the groups', { settingsNow: settingsEdits, metaNow: renameMetaQueries });

/** `group` as a field, and `move-to-group` as a menu item. */
const GROUP_NAMES: Renaming = {
  formerly: new Map([
    ['group', GROUPS_GROUP],
    ['move-to-group', GROUPS_MOVE],
  ]),
  vocabulary: new Map([[GROUPS_GROUP, { kind: 'text' }]]),
};

/**
 * The move of the names pieces of work had while they were the app's to the plugin `claude-ui/parents`'s: `is:parent` and `is:child`, the five items in `sessionActions`, and a view's `nestUnderParents`, `nest` now, in `views`.
 */
export const moveParentNames = (): Promise<void> => renamedOnce('parentNames', PARENT_NAMES, 'pieces of work', { settingsNow: (json, renaming) => [...settingsEdits(json, renaming), ...nestEdits(json.views)], metaNow: renameMetaQueries });

/** `parent` and `child` as values of `is:`, and the five items by the names the app's own had. */
const PARENT_NAMES: Renaming = {
  formerly: new Map([['parent', PARENTS_PARENT], ['child', PARENTS_CHILD], ...PARENTS_ITEMS]),
  vocabulary: new Map([['is', { kind: 'word', values: [{ value: PARENTS_PARENT }, { value: PARENTS_CHILD }] }]]),
};

/** Each view `views` changes by `nestUnderParents`, changed by `nest` instead, where it does not give `nest` already. */
function nestEdits(views: unknown): AppFileChange[] {
  return Object.entries(isObject(views) ? views : {}).flatMap(([id, change]) =>
    isObject(change) && 'nestUnderParents' in change ? [...('nest' in change ? [] : [{ path: ['views', id, 'nest'], value: change.nestUnderParents }]), { path: ['views', id, 'nestUnderParents'], value: undefined }] : [],
  );
}

/** `askBeforeFinishingParent`, a setting of the app's own until pieces of work became the parents plugin, moved into its options: `false` as `ask: false`. */
const moveToParentsPlugin = (): Promise<void> => moveIntoPluginOptions('parentsSettings', PARENTS, 'askBeforeFinishingParent', ['askBeforeFinishingParent'], (json) => (json.askBeforeFinishingParent === false ? { ask: false } : {}));

/**
 * The move of the name Close tab had while it was the app's item, `close` in `sessionActions`, to the plugin `claude-ui/tabs`'s, `claude-ui/tabs/close`.
 * It was an item alone, named by no query.
 */
export const moveTabNames = (): Promise<void> => renamedOnce('tabNames', TAB_NAMES, 'Close tab', { settingsNow: namingEdits, metaNow: renameMetaQueries });

/** `close` as a name in `sessionActions`. */
const TAB_NAMES: Renaming = { formerly: new Map([['close', TABS_CLOSE]]), vocabulary: new Map() };

/**
 * The move of the field the open tabs had while they were the app's, `is:working`, to the tabs plugin's, `is:claude-ui/tabs/open`, in a query, the filter left typed among them.
 * A move of its own, since the tabs' first move ran before the field moved.
 */
export const moveTabOpenNames = (): Promise<void> => renamedOnce('tabOpenNames', TAB_OPEN_NAMES, 'the open tabs', { settingsNow: namingEdits, metaNow: renameMetaQueries });

/** `working` as a value of `is:`, never a free word or another field's value. */
const TAB_OPEN_NAMES: Renaming = { formerly: new Map([['working', TABS_OPEN]]), vocabulary: new Map([['is', { kind: 'word', values: [{ value: TABS_OPEN }] }]]) };

/** `leaveButton`, a setting of the app's own until the tabs became the plugin `claude-ui/tabs`, moved into its options as `button`. */
const moveToTabsPlugin = (): Promise<void> => moveIntoPluginOptions('tabsSettings', TABS, 'leaveButton', ['leaveButton'], (json) => ('leaveButton' in json ? { button: json.leaveButton } : {}));

/** Where a move renames: the edits to `settings.json`, and `meta.json` renamed in place. */
interface Renamed {
  settingsNow: (json: Record<string, unknown>, renaming: Renaming) => AppFileChange[];
  metaNow: (meta: Meta, renaming: Renaming) => unknown;
}

/**
 * What `settings.json` and the app's data name by `renaming`'s bare names where `where` renames, renamed to their full names: once, marked `move`, the data first, which renames nothing twice, and the move marked only once `settings.json` is renamed too; `what` says what was renamed, in the log.
 * A file that does not parse leaves the move for a launch where it can be made.
 */
async function renamedOnce(move: string, renaming: Renaming, what: string, where: Renamed): Promise<void> {
  if ((await getMoved()).includes(move)) return;
  await update(`rename ${move}`, (meta) => void where.metaNow(meta, renaming));
  const file = await readSettingsFile(settingsFile);
  if (file.status === 'unparsable') {
    log('warn', 'settings', `what ${file.name} names of ${what} was not renamed, since the file does not parse; the move is tried again at the next launch`);
    return;
  }
  const edits = where.settingsNow(isObject(file.json) ? file.json : {}, renaming);
  if (edits.length > 0) await editAppFile(settingsFile, edits);
  await markMoved(move);
  log('info', 'settings', edits.length === 0 ? `nothing in ${file.name} named ${what} bare` : `what ${file.name} names of ${what} renamed to full names`);
}

/**
 * What Settings saved into `settings.local.json` before it saved into `settings.json`, moved there: once, each value it holds that can be used written over the file's, since the app's file won, and then the app's file taken away, its text kept in the backups folder.
 * Its `prStatus` and `approvals`, `leaveButton`, and `setAsideRunning`, `setAsideNews`, `setAside` and `setAsideTime`, no longer settings of the app's, are written as they are, for the moves into the github, tabs and set-aside plugins' options that follow (`moveToGithubPlugin`, `moveToTabsPlugin`, `moveToSetAsidePlugin`).
 * A `settings.json` that cannot be written, one that does not parse or holds no object, or one that names a setting the move would write more than once, which an edit could not change (`saveRefusal`), leaves the move for a launch where it can be made; until it is, what `settings.local.json` holds is not in force, which the log says.
 */
async function moveFromLocal(): Promise<void> {
  if ((await getMoved()).includes('settingsLocal')) return;
  const local = await readSettingsFile(settingsLocalFile);
  if (local.status === 'unparsable') {
    log('warn', 'settings', `${local.name} does not parse, so what it holds was not moved into ${path.basename(settingsFile)} and is not used; the move is tried again at the next launch`);
    return;
  }
  const values = valuesOf(local);
  const change: SettingsChange = Object.fromEntries(SETTING_KEYS.filter((key) => holds(local, key) && values[key] !== undefined).map((key) => [key, values[key]]));
  const file = await readSettingsFile(settingsFile);
  if (file.status === 'unparsable') {
    log('warn', 'settings', `${file.name} does not parse, so what ${local.name} holds was not moved into it and is not used; the move is tried again at the next launch`);
    return;
  }
  const view = settingsView(file);
  if (saveRefusal(view, change) !== null) {
    log('warn', 'settings', `${file.name} names a setting the move would write more than once, so what ${local.name} holds was not moved into it and is not used; the move is tried again at the next launch`);
    return;
  }
  await writeChange(view, change);
  const localJson = isObject(local.json) ? local.json : {};
  const older = (['prStatus', 'approvals', 'leaveButton', ...Object.keys(SET_ASIDE_OPTIONS)] as const).filter((key) => key in localJson).map((key) => ({ path: [key], value: localJson[key] }));
  if (older.length > 0) await editAppFile(settingsFile, older);
  await removeAppFile(settingsLocalFile);
  await markMoved('settingsLocal');
  log('info', 'settings', local.status === 'missing' ? `no ${local.name} to move into ${file.name}` : `${local.name} moved into ${file.name} and taken away, its text kept in the backups folder`);
}

/** Where the settings are pushed to; none until the app registers this module. */
let windowNow: () => BrowserWindow | null = () => null;

/** The needs-you categories and types in force the window was last given, as text, so they are told again only when a change changes them; the views the same. */
let toldNeedsYou: string | null = null;
let toldViews: string | null = null;

/** The needs-you categories and types in force in `view`, kept as the ones the window was given. */
function needsYouOf(view: SettingsView): NeedsYouRegistry {
  const registry = view.needsYouRegistry ?? NO_NEEDS_YOU_TYPES;
  toldNeedsYou = JSON.stringify(registry);
  return registry;
}

/** The views in force in `view`, kept as the ones the window was given. */
function viewsOf(view: SettingsView): readonly ViewDef[] {
  const views = view.viewsInForce ?? [];
  toldViews = JSON.stringify(views);
  return views;
}

/** Read the settings and push them to the window after the file changed, and the needs-you categories and types, and the views, in force too when `needsYou` or `views` changed them, or the kinds of link their queries are read by changed. */
export function tellSettings(): void {
  void readSettings().then((view) => {
    const win = windowNow();
    if (!win || win.isDestroyed()) return;
    win.webContents.send('settings:changed', view);
    if (JSON.stringify(view.needsYouRegistry ?? NO_NEEDS_YOU_TYPES) !== toldNeedsYou) win.webContents.send('needsYou:changed', needsYouOf(view));
    if (JSON.stringify(view.viewsInForce ?? []) !== toldViews) win.webContents.send('views:changed', viewsOf(view));
  });
}

/**
 * Answer the window's reads and saves, and its ask for the needs-you categories and types in force; make the moves; and push the settings whenever the file changes on disk other than by the app's own write.
 * `bundled` gives the needs-you categories and types the app ships, which `needsYou` changes, and `views` the views the app ships, which `views` changes.
 */
export function registerSettings(getWindow: () => BrowserWindow | null, bundled: () => Promise<NeedsYouRegistry>, views: () => Promise<readonly ViewDef[]>, plugins: () => PluginsForSettings = () => NO_PLUGINS): void {
  windowNow = getWindow;
  bundledNow = bundled;
  bundledViewsNow = views;
  pluginsNow = plugins;
  ipcMain.handle('needsYou:types', async () => needsYouOf(await readSettings()));
  ipcMain.handle('views:inForce', async () => viewsOf(await readSettings()));
  moved = startFile()
    .catch((error: unknown) => log('warn', 'settings', `${path.basename(settingsFile)} was not written with every setting at its default: ${errorText(error)}`))
    .then(moveFromMeta)
    .catch((error: unknown) => log('warn', 'settings', `the launch flags were not moved from meta.json, and will be tried again at the next launch: ${errorText(error)}`))
    .then(moveFromLocal)
    .catch((error: unknown) => log('warn', 'settings', `${path.basename(settingsLocalFile)} was not moved into ${path.basename(settingsFile)}, and will be tried again at the next launch: ${errorText(error)}`))
    .then(moveToGithubPlugin)
    .catch((error: unknown) => log('warn', 'settings', `prStatus and approvals were not moved into the github plugin's options, and will be tried again at the next launch: ${errorText(error)}`))
    .then(moveToSetAsidePlugin)
    .catch((error: unknown) => log('warn', 'settings', `the set-aside settings were not moved into the set-aside plugin's options, and will be tried again at the next launch: ${errorText(error)}`))
    .then(moveToParentsPlugin)
    .catch((error: unknown) => log('warn', 'settings', `askBeforeFinishingParent was not moved into the parents plugin's options, and will be tried again at the next launch: ${errorText(error)}`))
    .then(moveToTabsPlugin)
    .catch((error: unknown) => log('warn', 'settings', `leaveButton was not moved into the tabs plugin's options, and will be tried again at the next launch: ${errorText(error)}`))
    .then(moveViewIds)
    .catch((error: unknown) => log('warn', 'settings', `the views in ${path.basename(settingsFile)} were not renamed to the views plugin's ids, and will be tried again at the next launch: ${errorText(error)}`));
  ipcMain.handle('settings:get', () => readSettings());
  ipcMain.handle('settings:set', (_event, change: SettingsChange) => saveSettings(change));
  onConfigChange((paths) => {
    // A change in `views/` changes the views in force, which come with the settings.
    if (paths !== null && !paths.has(settingsFile) && !paths.has(tempOf(settingsFile)) && ![...paths].some((changed) => changed === viewsDir || changed.startsWith(`${viewsDir}${path.sep}`))) return;
    tellSettings();
  });
}
