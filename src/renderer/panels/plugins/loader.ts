import type { PluginWindow } from '../../../shared/plugins/window';
import { store } from '../../state/app';
import { apiFor, type Drawer } from './api';
import type { PluginWindowModule } from './app-api';
import { guarded, tellGuard, threw } from './guard';
import { chooseOpener, tellOpeners } from './openers';
import { releaseAll } from './registry';

/**
 * A PLUGIN'S WINDOW CODE, loaded when it is first needed: an open of something its manifest says it opens.
 * Each plugin it requires is loaded first; its stylesheets are linked, its module imported from where main serves it, and `activate` handed the window API.
 * A plugin switched off, gone, or whose window code changed is taken out again: `deactivate`, then everything it registered, its stylesheets unlinked; one that was loaded loads again with its new code.
 */

/** A plugin loaded: what its window code was when it was, what `activate` answered, its module and its stylesheets' links. */
interface Active {
  revision: string;
  answer: unknown;
  module: PluginWindowModule;
  links: HTMLLinkElement[];
}

let windows: readonly PluginWindow[] = [];
const active = new Map<string, Active>();
const loading = new Map<string, Promise<boolean>>();
/** Plugins switched off for the run after throwing twice from one place. */
const offForRun = new Set<string>();
/** What is wrong with each plugin's window code, said on the line under the window until it starts again. */
const problems = new Map<string, string>();
let problemsHeard: () => void = () => undefined;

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

/** Hear of the plugins with window code from main, and answer the openers' questions by their manifests; nothing is loaded yet. */
export function startPluginWindows(drawer: Drawer): void {
  tellGuard({
    // A warning: the window goes on, and the plugin is named where its failure shows.
    log: (line) => window.claudeUi.log('warn', 'plugin', line),
    problem: sayProblem,
    switchOff: (plugin) => {
      offForRun.add(plugin);
      unload(plugin);
    },
  });
  tellOpeners({
    choose: (thing, hasOwn) => chooseOpener(thing, windows.filter((plugin) => !offForRun.has(plugin.name)), store.get().settings?.openers.value ?? {}, hasOwn),
    load: (plugin) => loaded(plugin, drawer),
    guard: (plugin, where, call) => guarded(plugin, where, call),
  });
  const heard = (next: PluginWindow[]): void => {
    // Every plugin loaded before, those unloaded only because a plugin they require changed among them, is loaded again where it is still in force.
    const before = [...active.keys()];
    windows = next;
    for (const name of before) {
      const now = next.find((plugin) => plugin.name === name);
      if (now?.revision !== active.get(name)?.revision) unload(name);
    }
    for (const name of before) if (!active.has(name) && next.some((plugin) => plugin.name === name)) void loaded(name, drawer);
  };
  void window.claudeUi.getPluginWindows().then(heard);
  window.claudeUi.onPluginWindows(heard);
}

/** Plugin `name`'s window code loaded, with each plugin it requires first; answers whether it is. */
function loaded(name: string, drawer: Drawer): Promise<boolean> {
  const plugin = windows.find((each) => each.name === name);
  if (!plugin || offForRun.has(name)) return Promise.resolve(false);
  if (active.get(name)?.revision === plugin.revision) return Promise.resolve(true);
  const key = `${name}@${plugin.revision}`;
  const going = loading.get(key) ?? load(plugin, drawer).finally(() => loading.delete(key));
  loading.set(key, going);
  return going;
}

async function load(plugin: PluginWindow, drawer: Drawer): Promise<boolean> {
  for (const required of plugin.requires) {
    if (!(await loaded(required, drawer))) {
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
  const api = apiFor(plugin, drawer, { problem: sayProblem, required: (other) => active.get(other)?.answer });
  try {
    const answer: unknown = await module.activate(api);
    active.set(plugin.name, { revision: plugin.revision, answer, module, links });
    // Switched off, changed or gone while it was loading, a second throw meanwhile among them: taken out again at once.
    if (offForRun.has(plugin.name) || windows.find((each) => each.name === plugin.name)?.revision !== plugin.revision) {
      unload(plugin.name);
      return false;
    }
    return true;
  } catch (error) {
    threw(plugin.name, 'activate', error);
    releaseAll(plugin.name);
    for (const link of links) link.remove();
    return false;
  }
}

/** Take plugin `name`'s window code out, the plugins requiring it first: `deactivate`, then everything it registered, its stylesheets unlinked. */
function unload(name: string): void {
  const was = active.get(name);
  if (!was) return;
  for (const plugin of windows) if (plugin.requires.includes(name)) unload(plugin.name);
  active.delete(name);
  if (was.module.deactivate) guarded(name, 'deactivate', () => was.module.deactivate?.());
  releaseAll(name);
  for (const link of was.links) link.remove();
}
