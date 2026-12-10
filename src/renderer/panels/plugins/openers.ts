import type { Openable, ShownFile } from '../../../shared/opening';
import type { OpensPart } from '../../../shared/plugins/contract';

/**
 * THE OPENERS: what opens each kind of thing pressed anywhere in the window, a file, a link's page or a web address, so a surface that names one opens it without knowing who shows it.
 * The app's own opener of a kind is registered by the app (`registerOpener`), one a kind, or else is a plugin the app ships; a plugin's opener is registered by its window code, for what its manifest says it opens (`registerPluginOpener`).
 * Which one opens a thing is `chooseOpener`'s, by the plugins' manifests and `openers` in the settings, so it is known before any plugin's code has loaded; a registration hands back what takes it away again.
 */

type Opener<K extends Openable['kind']> = (thing: Extract<Openable, { kind: K }>) => void;
/** The kinds a plugin may open. */
export type PluginOpenable = 'file' | 'page';

const openers = new Map<Openable['kind'], (thing: Openable) => void>();
const pluginOpeners = new Map<string, Map<PluginOpenable, (thing: Openable) => void>>();

/** A plugin that may open things: its name, what its manifest says it opens, and whether the app ships it. */
export interface OpeningPlugin {
  name: string;
  opens: OpensPart | null;
  bundled: boolean;
}

/** What `open` asks of whoever loads plugins: the plugin to open `thing`, or null for the app's own opener; and that plugin's window code loaded, answering whether it is. */
export interface OpenerChoice {
  choose(thing: Openable, hasOwn: boolean, passing?: readonly string[]): string | null;
  load(plugin: string): Promise<boolean>;
  /** Run a call into plugin `plugin`'s code, so a throw from it is said rather than thrown. */
  guard(plugin: string, where: string, call: () => void): void;
}

let choice: OpenerChoice = { choose: () => null, load: () => Promise.resolve(false), guard: (_plugin, _where, call) => call() };

/** Who chooses and loads a plugin to open things; the loader, as the window starts. */
export function tellOpeners(given: OpenerChoice): void {
  choice = given;
}

/** Open things of `kind` with `opener` from now on, the app's own opener of that kind, until the function it answers is called. */
export function registerOpener<K extends Openable['kind']>(kind: K, opener: Opener<K>): () => void {
  const held = (thing: Openable): void => opener(thing as Extract<Openable, { kind: K }>);
  openers.set(kind, held);
  return () => {
    if (openers.get(kind) === held) openers.delete(kind);
  };
}

/** Open things of `kind` that plugin `plugin` is chosen for with `opener`, until the function it answers is called. */
export function registerPluginOpener<K extends PluginOpenable>(plugin: string, kind: K, opener: Opener<K>): () => void {
  const held = (thing: Openable): void => opener(thing as Extract<Openable, { kind: K }>);
  const own = pluginOpeners.get(plugin) ?? new Map<PluginOpenable, (thing: Openable) => void>();
  own.set(kind, held);
  pluginOpeners.set(plugin, own);
  return () => {
    if (own.get(kind) === held) own.delete(kind);
  };
}

let shown: ShownFile | null = null;
/** The plugin that said the file on show, null where none did. */
let shownBy: string | null = null;
const shownWatchers = new Set<() => void>();

/** Say, as plugin `by`, that `file` is the file the opener of files shows now, null for none; those watching are told of a change. */
export function showing(file: ShownFile | null, by: string | null = null): void {
  shownBy = file ? by : null;
  if (file?.path === shown?.path && file?.root === shown?.root) return;
  shown = file;
  for (const told of shownWatchers) told();
}

/** Take back the file on show where plugin `by` said it last, as it goes. */
export function unsay(by: string): void {
  if (shownBy === by) showing(null);
}

/** The file the opener of files shows now, as it last said; null for none. */
export const shownNow = (): ShownFile | null => shown;

/** Call `fn` whenever the file on show changes, until the function it answers is called. */
export function watchShown(fn: () => void): () => void {
  shownWatchers.add(fn);
  return () => shownWatchers.delete(fn);
}

/** Open `thing` with the plugin chosen for it, its code loaded first where it is not yet, else with the app's own opener of its kind; a plugin of `passing`, which failed to, is not chosen again. */
export function open(thing: Openable, passing: readonly string[] = []): void {
  const own = openers.get(thing.kind);
  const plugin = thing.kind === 'url' ? null : choice.choose(thing, own !== undefined, passing);
  if (plugin === null) {
    own?.(thing);
    return;
  }
  void choice.load(plugin).then((loaded) => {
    const opener = loaded && thing.kind !== 'url' ? pluginOpeners.get(plugin)?.get(thing.kind) : undefined;
    if (opener) choice.guard(plugin, `opening a ${thing.kind}`, () => opener(thing));
    // One that does not load, or opens nothing of the kind, gives way to the next choice, which the settings no longer name.
    else open(thing, [...passing, plugin]);
  });
}

/** Whether `name`, a file's name, matches `pattern`, `*` standing for any run of characters. */
const matches = (name: string, pattern: string): boolean => new RegExp(`^${pattern.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`).test(name);

/** Whether a plugin's manifest says it opens `thing`. */
function opensIt(opens: OpensPart | null, thing: Openable): boolean {
  if (!opens || thing.kind === 'url') return false;
  if (thing.kind === 'page') return opens.page;
  const name = thing.path.slice(thing.path.lastIndexOf('/') + 1);
  return opens.file.some((pattern) => matches(name, pattern));
}

/**
 * The plugin of `plugins` to open `thing`: the one `named` names for its kind, where that one opens it; else none while the app has an opener of its own for the kind (`hasOwn`); else the first plugin the app ships that opens it, by name; else the first that opens it, by name.
 * A web address is the app's own to open.
 */
export function chooseOpener(thing: Openable, plugins: readonly OpeningPlugin[], named: Readonly<Partial<Record<PluginOpenable, string>>>, hasOwn: boolean): string | null {
  if (thing.kind === 'url') return null;
  const opening = plugins.filter((plugin) => opensIt(plugin.opens, thing));
  const chosen = opening.find((plugin) => plugin.name === named[thing.kind]);
  if (chosen) return chosen.name;
  if (hasOwn) return null;
  const byName = [...opening].sort((a, b) => a.name.localeCompare(b.name));
  return (byName.find((plugin) => plugin.bundled) ?? byName[0])?.name ?? null;
}
