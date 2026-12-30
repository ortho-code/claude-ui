import type { PluginWindowFrom, PluginWindowInfo } from '@ortho-code/claude-ui-plugin-kit';
import type { WindowsApi } from '@ortho-code/claude-ui-plugin-kit/app';
import { hold } from './registry';

/** Where a plugin's window code runs: the main window, or one of its windows of its own by id, with what that one was opened with. */
export interface WindowPlace {
  self: PluginWindowFrom;
  data: unknown;
}

/** The main window, where no plugin's window was opened with anything. */
export const MAIN_WINDOW: WindowPlace = { self: 'main', data: null };

/** A check that plugin `name` asks for `what` in the main window, the one that knows the sessions; it throws in a window of its own. */
export function inMainOf(name: string, place: WindowPlace): (what: string) => void {
  return (what) => {
    if (place.self !== 'main') throw new Error(`${name} listens for ${what} in a window of its own, which knows no session.`);
  };
}

type Heard = (message: unknown, from: PluginWindowFrom) => void;

/** By plugin: who hears what its code elsewhere sends here, who is told its windows changed, and its windows as last told. */
const hearers = new Map<string, Set<Heard>>();
const watchers = new Map<string, Set<() => void>>();
const lists = new Map<string, readonly PluginWindowInfo[]>();

/** By plugin: what was sent here before its code listened, handed to the first listener it registers, in order, while the load of its code it set going runs. */
const early = new Map<string, [unknown, PluginWindowFrom][]>();

let listening = false;

/** What loads a plugin's window code here when one of its windows of its own speaks to it, or main lists one, before it listens, answering once that load has ended; null until the page's loader sets it, while what arrives is held. */
let wake: ((plugin: string) => Promise<unknown>) | null = null;

/** Load a plugin's window code with `fn` when its windows speak to it before it listens, `fn` answering once that load has ended. */
export function wakeFor(fn: (plugin: string) => Promise<unknown>): void {
  wake = fn;
  for (const plugin of early.keys()) holdWhileLoading(plugin);
}

/** Hold what was sent to `plugin` only while the load of its code this sets going runs: what its code took by then it hears, and what it left it never listened for. */
function holdWhileLoading(plugin: string): void {
  void wake?.(plugin).finally(() => early.delete(plugin));
}

/** Hear the bridge once for every plugin, since its listeners cannot be taken away again: each message and list handed to the plugin it is of; started as a page starts, so nothing sent to a plugin's code before it loads is lost. */
export function listenForWindows(): void {
  if (listening) return;
  listening = true;
  window.claudeUi.onPluginWindowMessage((plugin, from, message) => {
    const hearing = hearers.get(plugin);
    if (hearing && hearing.size > 0) for (const heard of hearing) heard(message, from);
    else {
      const queued = early.get(plugin);
      if (queued) queued.push([message, from]);
      else {
        early.set(plugin, [[message, from]]);
        holdWhileLoading(plugin);
      }
    }
  });
  window.claudeUi.onPluginWindowList((plugin, windows) => {
    lists.set(plugin, windows);
    for (const told of watchers.get(plugin) ?? []) told();
    if (windows.length > 0) void wake?.(plugin);
  });
}

/** `fn` among `plugin`'s in `map` until the registration is taken back. */
function among<T>(map: Map<string, Set<T>>, plugin: string, fn: T): () => void {
  const set = map.get(plugin) ?? new Set<T>();
  set.add(fn);
  map.set(plugin, set);
  return hold(plugin, () => set.delete(fn));
}

/** Plugin `plugin`'s windows of its own, for its code running at `place`, each callback it hands run through `call`, which guards it. */
export function windowsOf(plugin: string, place: WindowPlace, call: <A extends unknown[]>(where: string, fn: (...args: A) => void) => (...args: A) => void): WindowsApi {
  listenForWindows();
  if (!lists.has(plugin)) void window.claudeUi.pluginWindowList(plugin).then((windows) => lists.set(plugin, lists.get(plugin) ?? windows));
  return {
    self: place.self,
    open: ({ title, data }) => window.claudeUi.openPluginWindow(plugin, title, data),
    data: () => place.data,
    send: (to, message) => window.claudeUi.sendPluginWindow(plugin, to, message),
    on: (fn) => {
      const heard = call('a windows message', fn);
      const stop = among(hearers, plugin, heard);
      for (const [message, from] of early.get(plugin) ?? []) heard(message, from);
      early.delete(plugin);
      return stop;
    },
    list: () => lists.get(plugin) ?? [],
    watch: (fn) => among(watchers, plugin, call('a windows watch', fn)),
    raise: (id) => window.claudeUi.raisePluginWindow(plugin, id),
    setTitle: (title) => {
      if (place.self === 'main') throw new Error(`${plugin} sets the title of the main window, which is the app's.`);
      window.claudeUi.setPluginWindowTitle(title);
    },
    at: ({ x, y }) => window.claudeUi.pluginWindowAt(plugin, x, y),
  };
}
