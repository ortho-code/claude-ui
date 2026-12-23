import type { PluginWindow } from '../../../shared/plugins/window';
import { store } from '../../state/app';
import { apiFor, type TerminalArea } from './api';
import type { PluginWindowModule } from './app-api';
import type { LookKit } from './look';
import { guarded, tellGuard, threw } from './guard';
import { chooseOpener, tellOpeners } from './openers';
import { releaseAll } from './registry';
import { hearUncaught } from './uncaught';
import { listenForWindows, MAIN_WINDOW, wakeFor, type WindowPlace } from './windows';

/**
 * A PLUGIN'S WINDOW CODE, loaded when it is first needed: an open of something its manifest says it opens, or a panel of one of its types of kind `window` mounting; or as the main window starts, where its manifest says `start`.
 * Each plugin it requires is loaded first; its stylesheets are linked, its module imported from where main serves it, and `activate` handed the window API.
 * A plugin switched off, gone, or whose window code changed is taken out again: `deactivate`, then everything it registered, its stylesheets unlinked; one that was loaded loads again with its new code.
 */

/** A plugin loaded: what its window code was when it was, what `activate` answered, its module and its stylesheets' links. */
interface Active {
  revision: string;
  /** Its tokens as they were set as it loaded. */
  tokens: Record<string, string>;
  answer: unknown;
  module: PluginWindowModule;
  links: HTMLLinkElement[];
}

let windows: readonly PluginWindow[] = [];
/** The terminal area, which the API hands a plugin; given as the window starts. */
let area: TerminalArea | null = null;
/** The kit of the app's look, given as the window starts, since its modules build markup as they load. */
let kit: LookKit | null = null;
/** The window this code runs in, which each plugin's API is told. */
let place: WindowPlace = MAIN_WINDOW;
/** Settled once main has first told the window which plugins have window code, so a panel that mounts before that waits for it. */
let listed: () => void = () => undefined;
const firstList = new Promise<void>((resolve) => (listed = resolve));
/** Settles the start's plugins once, on main's first list: those whose manifest asks to load as the window starts. */
let startedFirst: (started: Promise<void>) => void = () => undefined;
const firstStarted = new Promise<void>((resolve) => (startedFirst = (started) => {
  startedFirst = () => undefined;
  void started.then(resolve);
}));

/** Settles on main's first list once each plugin that loads as the window starts has answered its load, loaded or not, or been waited for as long as `START_WAIT_MS`, which the launch's restore waits for, so what they hold is held before it lets go of what nobody holds. */
export const pluginsStarted = (): Promise<void> => firstStarted;

/** How long the launch waits for one plugin that loads as the window starts, so a plugin whose `activate` never returns holds the restore up no longer. */
const START_WAIT_MS = 3000;

/** Plugin `name`'s load as the start waits for it: its answer, or after `START_WAIT_MS` none, the log saying it is still starting, while it goes on loading. */
function startWaitedFor(name: string, load: Promise<boolean>): Promise<unknown> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const waited = new Promise<void>((resolve) => {
    timer = setTimeout(() => {
      window.claudeUi.log('warn', 'plugin', `${name} is still starting after ${START_WAIT_MS / 1000} s, so the launch went on without it`);
      resolve();
    }, START_WAIT_MS);
  });
  return Promise.race([load.finally(() => clearTimeout(timer)), waited]);
}
/** Settled once the window holds the plugins' parts beside each session and has read the settings (`startPluginWindows`). */
let readyToActivate: Promise<void> = Promise.resolve();
const active = new Map<string, Active>();
const loading = new Map<string, Promise<boolean>>();
/** Plugins switched off for the run after throwing twice from one place. */
const offForRun = new Set<string>();
/** What is wrong with each plugin's window code, said on the line under the window until it starts again. */
const problems = new Map<string, string>();
let problemsHeard: () => void = () => undefined;
/** Who hears of each plugin's code loaded (true) or taken out (false), by the plugin's name: its panels of a `window` type. */
const followers = new Map<string, Set<(loaded: boolean) => void>>();

/** Hear of plugin `name`'s code loaded or taken out, until the function it answers is called; a plugin not loaded yet is tried again each time main tells of the plugins. */
export function followPlugin(name: string, heard: (loaded: boolean) => void): () => void {
  const set = followers.get(name) ?? new Set();
  set.add(heard);
  followers.set(name, set);
  return () => set.delete(heard);
}

/** What plugin `name`'s `activate` answered while its code is loaded, undefined while it is not: for the app's own stand-ins for a plugin that would require it (notes-api.ts). */
export const offeredBy = (name: string): unknown => active.get(name)?.answer;

const tell = (name: string, loaded: boolean): void => {
  for (const heard of followers.get(name) ?? []) heard(loaded);
};

/** The plugins' problems as the line under the window says them. */
export const pluginProblemsNow = (): string[] => [...problems.values()];

/** Who redraws the line under the window when a plugin's problems change; the tree. */
export function onPluginProblems(heard: () => void): void {
  problemsHeard = heard;
}

function sayProblem(plugin: string, text: string): void {
  problems.set(plugin, text);
  problemsHeard();
}

/**
 * Hear of the plugins with window code from main, and answer the openers' questions by their manifests; nothing is loaded yet.
 * `ready` settles once the window holds the plugins' parts beside each session and its first read of the settings has settled, which every `activate` waits for, so a plugin started with the window reads its parts and its options there already.
 */
export function startPluginWindows(given: TerminalArea, look: LookKit, where: WindowPlace = MAIN_WINDOW, ready: Promise<void> = Promise.resolve()): void {
  area = given;
  kit = look;
  place = where;
  readyToActivate = ready;
  // A plugin whose windows of its own are open has its code here loaded to hear them, before anything else here needs it; in one of those windows only that plugin's own messages and lists arrive, so only its code is loaded.
  wakeFor(loaded);
  listenForWindows();
  tellGuard({
    // A warning: the window goes on, and the plugin is named where its failure shows.
    log: (line) => window.claudeUi.log('warn', 'plugin', line),
    problem: sayProblem,
    switchOff: (plugin) => {
      offForRun.add(plugin);
      unload(plugin);
    },
  });
  hearUncaught(() => windows);
  tellOpeners({
    choose: (thing, hasOwn, passing = []) => chooseOpener(thing, windows.filter((plugin) => !offForRun.has(plugin.name) && !passing.includes(plugin.name)), store.get().settings?.openers.value ?? {}, hasOwn),
    load: loaded,
    guard: (plugin, where, call) => guarded(plugin, where, call),
  });
  const heard = (next: PluginWindow[]): void => {
    // Every plugin loaded before, those unloaded only because a plugin they require changed among them, is loaded again where it is still in force.
    const before = [...active.keys()];
    windows = next;
    listed();
    for (const name of before) {
      const now = windows.find((plugin) => plugin.name === name);
      if (now?.revision !== active.get(name)?.revision) unload(name);
    }
    for (const name of before) if (!active.has(name) && windows.some((plugin) => plugin.name === name)) void loaded(name);
    // A plugin its panels wait on, its code fixed since it failed to load, say.
    for (const [name, set] of followers) if (set.size > 0 && !active.has(name) && windows.some((plugin) => plugin.name === name)) void loaded(name);
    // A plugin whose manifest asks to load at start, such as one that only adds to menus, which nothing else would load; a window of a plugin's own loads only that plugin's code.
    const starting = place.self === 'main' ? windows.filter((plugin) => plugin.window.start && !active.has(plugin.name)).map((plugin) => startWaitedFor(plugin.name, loaded(plugin.name))) : [];
    startedFirst(Promise.all(starting).then(() => undefined));
  };
  void window.claudeUi.getPluginWindowsLeftOut().then((names) => {
    if (names.length > 0) sayProblem('', `The plugins' window code is left out for this start, since the window stopped responding: ${names.join(', ')}. It comes back at the next start.`);
  });
  // A list that cannot be read is no plugins, so the launch that waits for the start's plugins goes on.
  void window.claudeUi.getPluginWindows().then(heard, (error: unknown) => {
    window.claudeUi.log('error', 'plugin', `the plugins with window code could not be read as the window started: ${String(error)}`);
    heard([]);
  });
  window.claudeUi.onPluginWindows(heard);
}

/** Plugin `name`'s window code loaded, with each plugin it requires first, once main has first said which plugins have window code; answers whether it is. */
export async function loaded(name: string): Promise<boolean> {
  await firstList;
  const plugin = windows.find((each) => each.name === name);
  if (!plugin || offForRun.has(name) || area === null || kit === null) return false;
  if (active.get(name)?.revision === plugin.revision) return true;
  const key = `${name}@${plugin.revision}`;
  const going = loading.get(key) ?? load(plugin, area, kit).finally(() => loading.delete(key));
  loading.set(key, going);
  return going;
}

async function load(plugin: PluginWindow, area: TerminalArea, look: LookKit): Promise<boolean> {
  for (const required of plugin.requires) {
    if (!(await loaded(required))) {
      sayProblem(plugin.name, `${plugin.name} is not loaded: it requires ${required}, whose window code is not loaded.`);
      return false;
    }
  }
  const links = plugin.window.styles.map((style) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `${plugin.base}${style}?v=${plugin.revision}`;
    document.head.append(link);
    return link;
  });
  let module: PluginWindowModule;
  try {
    // The revision in the address, since the window keeps a module it imported for as long as its address stays the same.
    module = (await import(/* @vite-ignore */ `${plugin.base}${plugin.window.entry}?v=${plugin.revision}`)) as PluginWindowModule;
  } catch (error) {
    for (const link of links) link.remove();
    threw(plugin.name, 'loading its module', error);
    return false;
  }
  const api = apiFor(plugin, area, { problem: sayProblem, offered: (other) => active.get(other)?.answer, look, place });
  try {
    for (const [token, value] of Object.entries(plugin.tokens)) document.documentElement.style.setProperty(token, value);
    await readyToActivate;
    const answer: unknown = await module.activate(api);
    active.set(plugin.name, { revision: plugin.revision, tokens: plugin.tokens, answer, module, links });
    // Switched off, changed or gone while it was loading, a second throw meanwhile among them: taken out again at once.
    if (offForRun.has(plugin.name) || windows.find((each) => each.name === plugin.name)?.revision !== plugin.revision) {
      unload(plugin.name);
      return false;
    }
    tell(plugin.name, true);
    return true;
  } catch (error) {
    threw(plugin.name, 'activate', error);
    releaseAll(plugin.name);
    for (const link of links) link.remove();
    for (const token of Object.keys(plugin.tokens)) document.documentElement.style.removeProperty(token);
    return false;
  }
}

/** Take plugin `name`'s window code out, the plugins requiring it first: `deactivate`, then everything it registered, its stylesheets unlinked. */
function unload(name: string): void {
  const was = active.get(name);
  if (!was) return;
  for (const plugin of windows) if (plugin.requires.includes(name)) unload(plugin.name);
  tell(name, false);
  active.delete(name);
  if (was.module.deactivate) guarded(name, 'deactivate', () => was.module.deactivate?.());
  releaseAll(name);
  for (const link of was.links) link.remove();
  for (const token of Object.keys(was.tokens)) document.documentElement.style.removeProperty(token);
}
