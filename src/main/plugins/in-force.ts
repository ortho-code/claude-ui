import * as path from 'node:path';
import { onConfigChange } from '../config/config';
import { onSettingsSaved } from '../config/settings';
import { tempOf } from '../files/atomic';
import { log } from '../logs/log';
import type { KindManifest } from '../../shared/plugins/contract';
import { pluginsDir, settingsFile } from '../paths';
import { bundledPluginsDir, loadPlugins } from './manifests';
import { switchedOff, type PluginChanges } from '../../shared/plugins/settings';
import { withOptions } from './options';
import { byRequirements } from './requires';
import { startPlugins, type LoadedPlugin } from './runs';

/**
 * Which plugins are in force: every plugin read, the app's and the person's, less those switched off by name.
 * Read again on a change in `plugins/` or in what is switched off; the kinds are registered again and the runs started again only where that changed which plugins are in force, or what one of them is.
 */

/** What `plugins` in the settings changes of each plugin, by name: whether it is switched off, and its options; read from the settings by whoever starts this module. */
type Settings = () => Promise<PluginChanges>;

/** What the last lines about plugins left out for what they require said, so only a change is logged. */
let lastLeftOut = '';

/** The plugins in force: every one read, less those switched off by name and those whose requirements are not in force (requires.ts), each required one first; why one is left out goes to the log. */
export function pluginsInForce(all: readonly LoadedPlugin[], switchedOff: ReadonlySet<string>): LoadedPlugin[] {
  const { inForce, leftOut } = byRequirements(all, switchedOff);
  const lines = leftOut.map(({ name, why }) => `${name} is not in force: ${why}`);
  if (lines.join('\n') !== lastLeftOut) for (const line of lines) log('warn', 'plugin', line);
  lastLeftOut = lines.join('\n');
  return inForce;
}

/** What tells two sets of plugins in force apart: each one's name and revision, its options among it (options.ts), in order, the kinds each adds to, which a required plugin's change can change, and its needs-you types' files. */
const keyOf = (plugins: readonly LoadedPlugin[]): string => plugins.map((plugin) => `${plugin.name}@${plugin.revision}:${JSON.stringify(plugin.added)}:${JSON.stringify(plugin.needsYou)}`).join('\n');

/** The plugins in force as last applied, in their order; none before the first. */
let inForceNow: readonly LoadedPlugin[] = [];

/** The plugins in force now, whose needs-you types join the app's (needs-you.ts). */
export const pluginsInForceNow = (): readonly LoadedPlugin[] => inForceNow;

/** What the plugins in force are put to work with, given by main's start-up, which alone may give a process its kinds of link. */
interface Start {
  /** The ids a plugin's kind cannot take: the app's own kinds and the row's marks, read before any plugin's kinds are registered. */
  taken: ReadonlySet<string>;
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

/** Read the plugins again after a change; answers, once applied, whether which plugins are in force, or what one of them is, changed. */
export function readPluginsAgain(): Promise<boolean> {
  reading = reading.then(apply, apply);
  return reading;
}

/**
 * Read the plugins again on every change in `plugins/` or in the settings file, which says which are switched off, whether made by hand or saved from Settings, and call `changed` when that changed the plugins in force.
 * A change no event named could have been anything, so it reads them again too.
 */
export function followPluginChanges(changed: () => void): void {
  const again = (): void =>
    void readPluginsAgain().then((did) => {
      if (did) changed();
    });
  onConfigChange((paths) => {
    if (paths !== null && ![...paths].some((file) => file === settingsFile || file === tempOf(settingsFile) || file === pluginsDir || file.startsWith(`${pluginsDir}${path.sep}`))) return;
    again();
  });
  onSettingsSaved(again);
}

/** What the last line about names no plugin has said, so only a change is logged. */
let lastUnknown = '';

/** Say in the log which names the settings give that no plugin read has, since a misspelled one switches nothing off and gives no options. */
function noteUnknownNames(all: readonly LoadedPlugin[], settings: PluginChanges): void {
  const known = new Set(all.map((plugin) => plugin.name));
  const unknown = Object.keys(settings)
    .filter((name) => !known.has(name))
    .sort();
  const line = unknown.length === 0 ? '' : `plugins in settings.json names ${unknown.join(', ')}, which no plugin is named`;
  if (line === lastUnknown) return;
  lastUnknown = line;
  if (line !== '') log('warn', 'plugin', line);
}

async function apply(): Promise<boolean> {
  if (start === null) return false;
  const [all, settings] = await Promise.all([loadPlugins([bundledPluginsDir, pluginsDir], start.taken), start.settings()]);
  noteUnknownNames(all, settings);
  const inForce = withOptions(pluginsInForce(all, switchedOff(settings)), settings);
  const key = keyOf(inForce);
  if (key === applied) return false;
  if (applied !== null) log('info', 'plugin', `plugins in force: ${inForce.map((plugin) => plugin.name).join(', ') || 'none'}`);
  applied = key;
  inForceNow = inForce;
  start.register(inForce.flatMap((plugin) => plugin.manifest.links.kinds));
  startPlugins(inForce);
  return true;
}
