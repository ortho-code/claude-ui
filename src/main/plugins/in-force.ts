import * as path from 'node:path';
import { onConfigChange } from '../config/config';
import { onSettingsSaved } from '../config/settings';
import { tempOf } from '../files/atomic';
import { log } from '../logs/log';
import type { KindManifest } from '../../shared/plugins/contract';
import { registerSessionFields, sessionFieldOf } from '../../shared/plugins/session-fields';
import { registerSessionSorts, sessionSortOf } from '../../shared/plugins/session-sorts';
import { registerMarkNames } from '../../shared/plugins/marks';
import { fullName } from '../../shared/plugins/full-names';
import { pluginsDir, settingsFile } from '../paths';
import { bundledPluginsDir } from '../built-files';
import { addsLinks, loadPlugins } from './manifests';
import { changesNothing, leftOutLine, switchedOff, type PluginChanges, type PluginLeftOut } from '../../shared/plugins/settings';
import { withOptions } from './options';
import { byRequirements } from './requires';
import { startPlugins, type LoadedPlugin } from './runs';
import { registerSessionGroupings, sessionGroupingOf } from '../../shared/plugins/groupings';

/**
 * Which plugins are in force: every plugin read, the app's and the person's, less those switched off by name.
 * Read again on a change in `plugins/` or in what is switched off; the kinds are registered again and the runs started again only where that changed which plugins are in force, or what one of them is.
 */

/** What `plugins` in the settings changes of each plugin, by name: whether it is switched off, and its options; read from the settings by whoever starts this module. */
type Settings = () => Promise<PluginChanges>;

/** What the plugins left out last said, so only a change is logged and told. */
let lastLeftOut = '';

/** The plugins left out as last read, and the folders in `plugins/` not read as one, each with why: what Settings › Plugins lists. */
let leftOutNow: readonly PluginLeftOut[] = [];

export const pluginsLeftOutNow = (): readonly PluginLeftOut[] => leftOutNow;

/** The plugins read that the settings switch off, by name, as last read. */
let offNow: readonly string[] = [];

export const pluginsSwitchedOffNow = (): readonly string[] => offNow;

/** The plugins switched off that would be left out for a mistake, each with why, as last read. */
let offLeftOutNow: readonly PluginLeftOut[] = [];

export const pluginsOffLeftOutNow = (): readonly PluginLeftOut[] => offLeftOutNow;

/** What the plugins not in force last were, so Settings hears of a change to one. */
let lastNotInForce = '';

/** Every plugin read as last read, switched off or not, but not those left out for a mistake. */
let readNow: readonly LoadedPlugin[] = [];

export const pluginsReadNow = (): readonly LoadedPlugin[] => readNow;

/** What tells two sets of plugins in force apart: each one's name and revision, its options among it (options.ts), in order, which file of its window code could not be read, the kinds each adds to, which a required plugin's change can change, and its needs-you types' and views' files. */
const keyOf = (plugins: readonly LoadedPlugin[]): string => plugins.map((plugin) => `${plugin.name}@${plugin.revision}:${plugin.unread ?? ''}:${JSON.stringify(plugin.added)}:${JSON.stringify(plugin.needsYou)}:${JSON.stringify(plugin.views)}`).join('\n');

/** The plugins in force as last applied, in their order; none before the first. */
let inForceNow: readonly LoadedPlugin[] = [];

/** The plugins in force now, whose needs-you types join the app's (needs-you.ts). */
export const pluginsInForceNow = (): readonly LoadedPlugin[] => inForceNow;

/** What the plugins in force are put to work with, given by main's start-up, which alone may give a process its kinds of link. */
interface Start {
  settings: Settings;
  /** Give the process the app's kinds of link, then these plugins' kinds. */
  register: (kinds: readonly KindManifest[]) => void;
}

let start: Start | null = null;
/** The plugins in force as last applied, or null before the first. */
let applied: string | null = null;
/** One reading at a time, so two changes close together cannot apply out of order. */
let reading: Promise<boolean> = Promise.resolve(false);

/** Read the plugins and put those in force to work: their kinds registered after the app's, and their runs started. */
export function startPluginsInForce(given: Start): Promise<boolean> {
  start = given;
  return readPluginsAgain();
}

/** Read the plugins again after a change; answers, once applied, whether which plugins are in force, what one of them is, or what is known of those that are not, changed. */
export function readPluginsAgain(): Promise<boolean> {
  reading = reading.then(apply, apply);
  return reading;
}

/** Who is told of a change `readAndTell` found, as `followPluginChanges` was given it. */
let tellChanged: () => void = () => undefined;

/** Read the plugins again now, and tell of what that changed as a change on disk is told. */
export async function readAndTell(): Promise<void> {
  if (await readPluginsAgain()) tellChanged();
}

/**
 * Read the plugins again on every change in `plugins/` or in the settings file, which says which are switched off, whether made by hand or saved from Settings, and call `changed` when that changed the plugins in force or those left out.
 * A change no event named could have been anything, so it reads them again too.
 */
export function followPluginChanges(changed: () => void): void {
  tellChanged = changed;
  const again = (): void => void readAndTell();
  onConfigChange((paths) => {
    if (paths !== null && ![...paths].some((file) => file === settingsFile || file === tempOf(settingsFile) || file === pluginsDir || file.startsWith(`${pluginsDir}${path.sep}`))) return;
    again();
  });
  onSettingsSaved(again);
}

/** Why a name only the settings give is among those left out. */
export const NO_SUCH_PLUGIN = 'plugins in settings.json names it, and no plugin has that name';

/** The names the settings give that no plugin read or left out has, since a misspelled one switches nothing off and gives no options. */
function unknownNames(known: ReadonlySet<string>, settings: PluginChanges): PluginLeftOut[] {
  return Object.entries(settings)
    .filter(([name, change]) => !known.has(name) && !changesNothing(change))
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([name]) => ({ name, why: NO_SUCH_PLUGIN }));
}

/** Keep `leftOut` for Settings, and log it when it changed; answers whether it did. */
function noteLeftOut(leftOut: PluginLeftOut[]): boolean {
  const lines = leftOut.map(leftOutLine).join('\n');
  if (lines === lastLeftOut) return false;
  lastLeftOut = lines;
  leftOutNow = leftOut;
  for (const left of leftOut) log('warn', 'plugin', leftOutLine(left));
  return true;
}

async function apply(): Promise<boolean> {
  if (start === null) return false;
  const [read, settings] = await Promise.all([loadPlugins(bundledPluginsDir, pluginsDir), start.settings()]);
  readNow = read.loaded;
  const off = switchedOff(settings);
  const required = byRequirements(read.loaded, off);
  const known = new Set([...read.loaded, ...read.leftOut].map((plugin) => plugin.name));
  offNow = [...known].filter((name) => off.has(name));
  // A plugin switched off is out by choice, whatever else would keep it out.
  offLeftOutNow = read.leftOut.filter((left) => off.has(left.name));
  const names = new Set(required.inForce.map((plugin) => plugin.name));
  const notInForce = `${keyOf(read.loaded.filter((plugin) => !names.has(plugin.name)))}\n${JSON.stringify(offLeftOutNow)}`;
  const changed = notInForce !== lastNotInForce;
  lastNotInForce = notInForce;
  const toldAgain = noteLeftOut([...read.leftOut.filter((left) => !off.has(left.name)), ...required.leftOut, ...unknownNames(known, settings)]) || changed;
  const inForce = withOptions(required.inForce, settings);
  const key = keyOf(inForce);
  if (key === applied) return toldAgain;
  if (applied !== null) log('info', 'plugin', `plugins in use: ${inForce.map((plugin) => plugin.name).join(', ') || 'none'}`);
  applied = key;
  inForceNow = inForce;
  const linking = inForce.filter(addsLinks);
  start.register(linking.flatMap((plugin) => plugin.manifest.links.kinds));
  registerSessionFields(inForce.flatMap((plugin) => plugin.manifest.sessionFields.map((field) => sessionFieldOf(plugin.name, field))));
  registerSessionGroupings(inForce.flatMap((plugin) => plugin.manifest.groupings.map((grouping) => sessionGroupingOf(plugin.name, grouping))));
  registerSessionSorts(inForce.flatMap((plugin) => plugin.manifest.sorts.map((sort) => sessionSortOf(plugin.name, sort, plugin.manifest.sessionFields))));
  registerMarkNames(inForce.flatMap((plugin) => plugin.manifest.marks.map((id) => fullName(plugin.name, id))));
  startPlugins(linking);
  return true;
}
