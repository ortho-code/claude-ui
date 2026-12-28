import { loadBase, type PluginWindow } from '../../../shared/plugins/window';
import { store } from '../../state/app';
import { apiFor, type TerminalArea } from './api';
import type { PluginWindowModule } from './app-api';
import type { LookKit } from './look';
import { forgetCounts, guarded, tellGuard, threw } from './guard';
import { chooseOpener, tellOpeners } from './openers';
import { saidOf, sayOf, sayOwn, takeBack, unsay } from './problems';
import { askRefusedAgain } from './main-port';
import { releaseAll } from './registry';
import { hearUncaught } from './uncaught';
import { listenForWindows, MAIN_WINDOW, wakeFor, type WindowPlace } from './windows';

/**
 * A PLUGIN'S WINDOW CODE, loaded when it is first needed: an open of something its manifest says it opens, or a panel of one of its types of kind `window` mounting; or as the main window starts, where its manifest says `start`.
 * Each plugin it requires is loaded first; its stylesheets are linked, its module imported from where main serves it, and `activate` handed the window API.
 * A plugin switched off or gone is taken out again: `deactivate`, then everything it registered, its stylesheets unlinked.
 * A change to its code on disk loads nothing: it gets its newest code on a fresh start alone, by Load again (`loadAgain`), by coming into force again, as when it is switched off and on in the settings, or as the app starts.
 */

/** A plugin loaded: as main told of it when it was, its tokens among it, what `activate` answered, its module and its stylesheets' links. */
interface Active {
  plugin: PluginWindow;
  answer: unknown;
  module: PluginWindowModule;
  links: HTMLLinkElement[];
}

/** The plugins with window code, as main last told of them. */
let windows: readonly PluginWindow[] = [];
/** The same, a loaded one as it was when it was loaded, since its code is still that. */
const asLoaded = (): PluginWindow[] => windows.map((plugin) => active.get(plugin.name)?.plugin ?? plugin);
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

/** How long the launch waits for one plugin that loads as the window starts, and a fresh start for the load it overtook, so a plugin whose `activate` never returns holds neither up longer. */
const START_WAIT_MS = 3000;

/** Plugin `name`'s load as `waiting` waits for it: its answer, or after `START_WAIT_MS` none, the log saying it is still starting, while it goes on loading. */
function waitedFor(name: string, load: Promise<unknown>, waiting: 'the launch' | 'its fresh start'): Promise<unknown> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const waited = new Promise<void>((resolve) => {
    timer = setTimeout(() => {
      window.claudeUi.log('warn', 'plugin', `${name} is still starting after ${START_WAIT_MS / 1000} s, so ${waiting} went on without it`);
      resolve();
    }, START_WAIT_MS);
  });
  return Promise.race([load.finally(() => clearTimeout(timer)), waited]);
}
/** Settled once the window holds the plugins' parts beside each session and has read the settings (`startPluginWindows`). */
let readyToActivate: Promise<void> = Promise.resolve();
const active = new Map<string, Active>();
const loading = new Map<string, Promise<boolean>>();
/** Which fresh start each plugin is on, counted from 1: each loads its files from an address of its own. */
const starts = new Map<string, number>();
const startOf = (name: string): number => starts.get(name) ?? 1;
/** Plugins switched off after throwing twice from one place, until their next fresh start. */
const switchedOff = new Set<string>();
/** The plugins that went out with the one they require, by its name, until it is loaded again. */
const wentOut = new Map<string, readonly string[]>();
/** The start each plugin's `activate` was last called on, so an earlier load still running knows what is held for the plugin is no longer its own. */
const activated = new Map<string, number>();
/** Plugins whose code did not load on this start, which main's telling of the plugins does not try again. */
const failed = new Set<string>();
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

/** Say `text` of plugin `name` on the line under the window, with Load again after it. */
const sayWithAgain = (name: string, text: string): void => sayOf(name, { text, button: { label: 'Load again', press: () => void loadAgain(name) } });

/** Give plugin `name` a fresh start: its next load takes every file afresh, and what it threw, how it stopped and what was said of it are forgotten. */
function startAfresh(name: string): void {
  starts.set(name, startOf(name) + 1);
  switchedOff.delete(name);
  wentOut.delete(name);
  failed.delete(name);
  forgetCounts(name);
  unsay(name);
}

/** Whether plugin `name`, or one it requires, did not load or was switched off on this start, so only a fresh start may load it. */
const stuck = (name: string): boolean => failed.has(name) || switchedOff.has(name) || (windows.find((plugin) => plugin.name === name)?.requires.some(stuck) ?? false);

/** Load every plugin something waits for: one its panels follow, and in the main window one whose manifest asks to load as the window starts; answers the loads of the latter. */
function loadAwaited(): Promise<unknown>[] {
  const waiting = windows.filter((plugin) => !active.has(plugin.name) && !stuck(plugin.name));
  for (const { name } of waiting) if ((followers.get(name)?.size ?? 0) > 0) void loaded(name);
  // A plugin that only adds to menus, say, which nothing else would load; a window of a plugin's own loads only that plugin's code.
  return place.self === 'main' ? waiting.filter((plugin) => plugin.window.start).map((plugin) => waitedFor(plugin.name, loaded(plugin.name), 'the launch')) : [];
}

/** Take in the plugins with window code as main now tells of them: one gone is taken out, and starts afresh once it is back. */
function hear(next: readonly PluginWindow[]): Promise<unknown>[] {
  const gone = windows.filter((plugin) => !next.some((each) => each.name === plugin.name));
  for (const { name } of gone) {
    unload(name);
    startAfresh(name);
  }
  windows = next;
  listed();
  // Main lets the plugins' host start again before it tells of this.
  askRefusedAgain();
  return loadAwaited();
}

/**
 * Load plugin `name` afresh, with its newest code, whether it is loaded, switched off after its throws or failed to load, here and in every window with its code; the plugins requiring it that went out with it are loaded again after it.
 * Answers what is wrong, null once it is loaded.
 */
export async function loadAgain(name: string): Promise<string | null> {
  return loadedAfresh(name, await window.claudeUi.loadPluginAgain(name));
}

/**
 * Plugin `name` loaded on the start it is on, as one just switched on is loading; one that did not load on it is not tried again.
 * Answers as `loadAgain` does.
 */
export async function loadedOrWhy(name: string): Promise<string | null> {
  const did = !stuck(name) && (await loaded(name));
  return did ? null : (saidOf(name) ?? `${name} is not loaded.`);
}

async function loadedAfresh(name: string, next: readonly PluginWindow[]): Promise<string | null> {
  // A window of another plugin's own has this code only where that one requires it.
  const here = place.self === 'main' || active.has(name) || stuck(name) || loading.has(`${name}@${startOf(name)}`) || (followers.get(name)?.size ?? 0) > 0;
  const others = [...new Set([...(wentOut.get(name) ?? []), ...unload(name)])].filter((other) => other !== name);
  startAfresh(name);
  wentOut.set(name, others);
  void Promise.all(hear(next));
  if (!windows.some((plugin) => plugin.name === name)) return `${name} has no window code in force.`;
  if (!here) return null;
  const did = await loaded(name);
  if (did) {
    wentOut.delete(name);
    for (const other of others) void loaded(other);
  }
  return did ? null : (saidOf(name) ?? `${name} is not loaded.`);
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
    problem: sayWithAgain,
    takeBack,
    switchOff: (plugin) => {
      switchedOff.add(plugin);
      wentOut.set(plugin, unload(plugin).filter((other) => other !== plugin));
    },
  });
  hearUncaught(() => windows);
  tellOpeners({
    choose: (thing, hasOwn, passing = []) => chooseOpener(thing, asLoaded().filter((plugin) => !switchedOff.has(plugin.name) && !passing.includes(plugin.name)), store.get().settings?.openers.value ?? {}, hasOwn),
    load: loaded,
    guard: (plugin, where, call) => guarded(plugin, where, call),
  });
  const heard = (next: PluginWindow[]): void => startedFirst(Promise.all(hear(next)).then(() => undefined));
  void window.claudeUi.getPluginWindowsLeftOut().then((names) => {
    if (names.length > 0) sayOf('', `The plugins' window code is left out for this start, since the window stopped responding: ${names.join(', ')}. It comes back at the next start.`);
  });
  // A list that cannot be read is no plugins, so the launch that waits for the start's plugins goes on.
  void window.claudeUi.getPluginWindows().then(heard, (error: unknown) => {
    window.claudeUi.log('error', 'plugin', `the plugins with window code could not be read as the window started: ${String(error)}`);
    heard([]);
  });
  window.claudeUi.onPluginWindows(heard);
  window.claudeUi.onLoadPluginAgain((name, next) => void loadedAfresh(name, next));
}

/** Plugin `name`'s window code loaded, with each plugin it requires first, once main has first said which plugins have window code; answers whether it is. */
export async function loaded(name: string): Promise<boolean> {
  await firstList;
  const plugin = windows.find((each) => each.name === name);
  if (!plugin || switchedOff.has(name) || area === null || kit === null) return false;
  if (active.has(name)) return true;
  const start = startOf(name);
  const key = `${name}@${start}`;
  const going = loading.get(key) ?? afterEarlier(name, () => load(plugin, start, area!, kit!)).finally(() => loading.delete(key));
  loading.set(key, going);
  return going;
}

/** Run `next`, plugin `name`'s load, once its loads of earlier starts are done and have let go of what they registered, or been waited for as long as `START_WAIT_MS`. */
async function afterEarlier(name: string, next: () => Promise<boolean>): Promise<boolean> {
  const earlier = [...loading].filter(([key]) => key.startsWith(`${name}@`)).map(([, going]) => going);
  if (earlier.length > 0) await waitedFor(name, Promise.all(earlier), 'its fresh start');
  return next();
}

/** Load `plugin`'s window code on the start it is on; one a fresh start or a going overtook while it loaded leaves nothing behind, and is not counted against the next. */
async function load(plugin: PluginWindow, start: number, area: TerminalArea, look: LookKit): Promise<boolean> {
  const { name } = plugin;
  const overtaken = (): boolean => startOf(name) !== start;
  for (const required of plugin.requires) {
    if (!(await loaded(required))) {
      // Not among the failed: it is tried again with whatever loads the plugin it requires.
      if (!overtaken()) sayOf(name, `${name} is not loaded: it requires ${required}, whose window code is not loaded.`);
      return false;
    }
  }
  if (overtaken()) return false;
  if (plugin.unread !== null) {
    failed.add(name);
    sayWithAgain(name, `${name} is not loaded: ${plugin.unread}`);
    return false;
  }
  const base = loadBase(plugin.base, start);
  const links = plugin.window.styles.map((style) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `${base}${style}`;
    document.head.append(link);
    return link;
  });
  const dropLinks = (): void => links.forEach((link) => link.remove());
  const dropTokens = (): void => Object.keys(plugin.tokens).forEach((token) => document.documentElement.style.removeProperty(token));
  /** Leave nothing of this load behind; where a later start called `activate` already, what is held for the plugin and its tokens are that one's. */
  const leave = (): false => {
    dropLinks();
    if (activated.get(name) !== start) return false;
    releaseAll(name);
    dropTokens();
    return false;
  };
  let module: PluginWindowModule;
  try {
    module = (await import(/* @vite-ignore */ `${base}${plugin.window.entry}`)) as PluginWindowModule;
    await readyToActivate;
  } catch (error) {
    dropLinks();
    if (overtaken()) return false;
    failed.add(name);
    threw(name, 'loading its module', error);
    return false;
  }
  if (overtaken() || switchedOff.has(name)) {
    dropLinks();
    return false;
  }
  // What was said of it before it loads well now; what it says in `activate` stays.
  unsay(name);
  activated.set(name, start);
  const api = apiFor(plugin, area, { problem: sayOwn, offered: (other) => active.get(other)?.answer, look, place });
  try {
    for (const [token, value] of Object.entries(plugin.tokens)) document.documentElement.style.setProperty(token, value);
    const answer: unknown = await module.activate(api);
    if (overtaken()) {
      if (module.deactivate) guarded(name, 'deactivate', () => module.deactivate?.());
      return leave();
    }
    active.set(name, { plugin, answer, module, links });
    failed.delete(name);
    // Switched off while it was loading, by a second throw: taken out again at once.
    if (switchedOff.has(name)) {
      unload(name);
      return false;
    }
    tell(name, true);
    return true;
  } catch (error) {
    if (overtaken()) return leave();
    failed.add(name);
    threw(name, 'activate', error);
    releaseAll(name);
    dropLinks();
    dropTokens();
    return false;
  }
}

/**
 * Take plugin `name`'s window code out, the plugins requiring it first: `deactivate`, then everything it registered, its stylesheets unlinked; one still loading lets go of what it registered so far.
 * Answers the plugins taken out.
 */
function unload(name: string): string[] {
  const was = active.get(name);
  if (!was) {
    releaseAll(name);
    return [];
  }
  const out = asLoaded().filter((plugin) => plugin.requires.includes(name)).flatMap((plugin) => unload(plugin.name));
  tell(name, false);
  active.delete(name);
  if (was.module.deactivate) guarded(name, 'deactivate', () => was.module.deactivate?.());
  releaseAll(name);
  for (const link of was.links) link.remove();
  for (const token of Object.keys(was.plugin.tokens)) document.documentElement.style.removeProperty(token);
  return [...out, name];
}
