import { mkdirSync } from 'node:fs';
import * as path from 'node:path';
import { configRoot, pluginDataDir } from '../paths';
import { inheritedEnv, shellCommand } from '../pty/shell';
import { log } from '../logs/log';
import { runsClosed, startRun, type RunEnd, type RunSpec } from '../runs/runs';
import { setRecordFilters } from '../sessions/plugin-records';
import { readControl } from '../../shared/helpers/control-file';
import { PANEL_CONTROL_VARIABLE } from '../../shared/panels';
import { optionEnv } from '../../shared/options';
import { PLUGIN_DATA_VARIABLE, PLUGIN_RECORDS_VARIABLE, type KindManifest, type KnownLink, type LinksPart, type PluginManifest } from '../../shared/plugins/contract';
import { PLUGIN_INTERVAL } from '../../shared/plugins/manifest';
import type { PluginLinks } from '../../shared/plugins/stored-link';
import type { NeedsYouFile } from '../../shared/status/needs-you';
import { afterRun, deliveryFor, emptyLinks, type Delivery, type HeldLinks, type LinksFile, type ListedRecords } from './delivery';
import { readLinks, writeLinks } from './links-store';
import { checkLinksOutput } from './output';

/**
 * Runs each plugin's script when it has something to hear: once it is started, when the records it reads change, on its interval, and when its last run said when.
 * Main runs them, since main holds the records and knows when they change; the window draws what they printed.
 * A run that fails keeps the plugin's last links, and the same sessions are handed again next time.
 */

/** A plugin that adds links, its manifest checked, and what it is now, so a changed plugin is handed every session again. */
export interface LoadedPlugin {
  name: string;
  dir: string;
  manifest: PluginManifest & { links: LinksPart };
  revision: string;
  /** The kinds its `adds` names, as the plugins it requires declare them; empty until it is put in force (requires.ts). */
  added: KindManifest[];
  /** The needs-you type files its manifest lists, as read, checked once the app's own types are known (needs-you.ts); none where it lists none. */
  needsYou: NeedsYouFile[];
  /** Its options as the settings give them and its manifest declares them, as the strings its script is handed (`CLAUDE_UI_OPTION_<NAME>`); empty until it is put in force (options.ts). */
  options: Record<string, string>;
}

/** A plugin with a script to run: one that only declares kinds has none, and is told of without ever running. */
export type RunnablePlugin = LoadedPlugin & { manifest: { links: { run: string } } };

const runs = (plugin: LoadedPlugin): plugin is RunnablePlugin => plugin.manifest.links.run !== null;

/** At most this many plugin runs at once, whatever triggers them. */
const MAX_AT_ONCE = 2;
/** A run still going after this is stopped, and its plugin keeps its last links. */
const PLUGIN_TIMEOUT_MS = 60_000;
/** Output beyond this stops the run: a plugin prints links, not a log. */
const PLUGIN_OUTPUT_CAP = 1024 * 1024;

/** `$0` for the shell: names the process in any error the shell itself prints. */
const ARG0 = 'claude-ui-plugin';
/** As a panel that parses what it prints runs: the script's stdout and stderr on pipes of their own, so nothing an rc file prints lands in front of its output (panels.ts). */
const APART = 'exec 1>&3 2>&4 3>&- 4>&-; exec "$1"';

interface PluginState {
  plugin: RunnablePlugin;
  stored: Promise<LinksFile>;
  running: boolean;
  queued: boolean;
  /** What asked for the run waiting: a change of records only, or something that runs it whatever changed. */
  forced: boolean;
  timer: NodeJS.Timeout | null;
  /** When its last run whose output was kept ended, which a window gaining focus measures its `focus` from; null before the first this launch. */
  lastGood: number | null;
}

const states = new Map<string, PluginState>();
const waiting: PluginState[] = [];
let active = 0;
/** The plugins with a run going, by name: a plugin started again while its last run goes on waits for that run to end. */
const runningNames = new Set<string>();
/** The records of the last listing, or null before the first. */
let listed: ListedRecords | null = null;

/** Who hears of the plugins' links, and what it last heard, so it is told only of a change. */
let listener: ((links: PluginLinks[]) => void) | null = null;
let told: string | null = null;

const readsRecords = (plugin: LoadedPlugin): boolean => plugin.manifest.links.records.length > 0;

/** The plugins in force, in their order, those that only declare kinds included. */
let given: readonly LoadedPlugin[] = [];

/** The plugins there are, from now on; each with a script runs once now, or once the first listing is in when none is yet, since before it no session is known. */
export function startPlugins(plugins: readonly LoadedPlugin[]): void {
  for (const state of states.values()) if (state.timer) clearTimeout(state.timer);
  states.clear();
  waiting.length = 0;
  given = plugins;
  const runnable = plugins.filter(runs);
  setRecordFilters(new Map(runnable.filter(readsRecords).map((plugin) => [plugin.name, plugin.manifest.links.records])));
  for (const plugin of runnable) {
    const state: PluginState = { plugin, stored: readLinks(plugin.name), running: false, queued: false, forced: false, timer: null, lastGood: null };
    states.set(plugin.name, state);
    want(state, true);
  }
  void tell();
}

/** Every plugin's kinds and its last good links, in the order the plugins were given; one that only declares kinds has none. */
export async function pluginLinksNow(): Promise<PluginLinks[]> {
  const stored = await Promise.all(given.map((plugin) => states.get(plugin.name)?.stored ?? Promise.resolve(emptyLinks())));
  return given.map((plugin, at) => ({ plugin: plugin.name, kinds: plugin.manifest.links.kinds, sessions: stored[at]!.sessions, known: stored[at]!.known, problem: stored[at]!.problem }));
}

/** Hear the plugins' links whole whenever they change: once each plugin's stored links are read, and after a run that changed them. */
export function onPluginLinks(hear: (links: PluginLinks[]) => void): void {
  listener = hear;
}

async function tell(): Promise<void> {
  const links = await pluginLinksNow();
  const text = JSON.stringify(links);
  if (text === told || listener === null) return;
  told = text;
  listener(links);
}

/** The links each session is held to, as `meta.json` last kept them; none before main hands them. */
let held: HeldLinks = {};

/** The kinds a plugin prints links of: those it declares and those it adds to. */
const kindsOf = (plugin: LoadedPlugin): string[] => [...plugin.manifest.links.kinds, ...plugin.added].map((kind) => kind.id);

/** The held links as they now are: each plugin of a kind whose held links changed runs, handed the sessions whose held links of its kinds changed (`deliveryFor`). */
export function pluginsHeld(next: HeldLinks): void {
  const ids = new Set([...Object.keys(held), ...Object.keys(next)]);
  const changed = new Set<string>();
  for (const id of ids) {
    const before = JSON.stringify(held[id] ?? []);
    if (before === JSON.stringify(next[id] ?? [])) continue;
    for (const link of [...(held[id] ?? []), ...(next[id] ?? [])]) changed.add(link.kind);
  }
  held = next;
  for (const state of states.values()) if (kindsOf(state.plugin).some((kind) => changed.has(kind))) want(state, false);
}

/** A listing is in: each plugin that reads records hears of it, and runs if what it reads changed; one whose start waited for it runs now. */
export function pluginsListed(records: ListedRecords): void {
  listed = records;
  for (const state of states.values()) if (readsRecords(state.plugin) || state.forced) want(state, false);
}

/**
 * An app window gained focus: run each plugin whose `focus` has passed since its last good run, or that has had none this launch, as a forced run, so what it asks of an outside service is asked again when you come back to the app.
 * One whose run is under way or waiting is left to it.
 */
export function windowFocused(at = Date.now()): void {
  for (const state of states.values()) {
    const { focus } = state.plugin.manifest.links;
    if (focus === null || state.running || state.queued) continue;
    if (state.lastGood === null || at - state.lastGood >= focus) want(state, true);
  }
}

/** Ask for a run of a plugin: at once if there is room, else once one ends; asked again while it runs, it runs again after. */
function want(state: PluginState, forced: boolean): void {
  state.forced ||= forced;
  if (state.queued) return;
  state.queued = true;
  if (!state.running) waiting.push(state);
  pump();
}

function pump(): void {
  let at = 0;
  while (active < MAX_AT_ONCE && at < waiting.length && !runsClosed()) {
    const state = waiting[at]!;
    const { name } = state.plugin;
    if (states.get(name) !== state) {
      waiting.splice(at, 1);
      continue;
    }
    if (runningNames.has(name)) {
      at++;
      continue;
    }
    waiting.splice(at, 1);
    start(state);
  }
}

function start(state: PluginState): void {
  const { name } = state.plugin;
  active++;
  runningNames.add(name);
  state.running = true;
  state.queued = false;
  // Before the first listing no session is known, and a run handed none would read as every session having none of its links: the run waits for the listing, still forced.
  if (listed === null) {
    state.forced = true;
    finished(state);
    return;
  }
  const forced = state.forced;
  state.forced = false;
  void runOnce(state, forced).finally(() => finished(state));
}

function finished(state: PluginState): void {
  active--;
  runningNames.delete(state.plugin.name);
  state.running = false;
  if (state.queued && states.get(state.plugin.name) === state) waiting.push(state);
  pump();
}

/** One run of a plugin, when it has something to be handed: what it prints kept, its next run set. */
async function runOnce(state: PluginState, forced: boolean): Promise<void> {
  const { plugin } = state;
  const stored = await state.stored;
  const records = listed;
  const delivery = deliveryFor(plugin.name, readsRecords(plugin), plugin.revision, stored, records, forced, held, kindsOf(plugin));
  if (delivery === null) return;
  const { end, output, truncated } = await spawnPlugin(plugin, delivery);
  // A plugin switched off, or changed, while its run went on is no longer this one: what the run printed is not kept, nor its next run set.
  if (states.get(plugin.name) !== state) return;
  const control = readControl(end.control, PLUGIN_INTERVAL);
  for (const note of control.notes) log('info', 'plugin', `${plugin.name}: ${note}`);
  schedule(state, control.next);
  if (!wentWell(end, truncated)) return;
  const checked = checkLinksOutput(output, [...plugin.manifest.links.kinds, ...plugin.added]);
  if ('refused' in checked) {
    log('warn', 'plugin', `${plugin.name} printed links this build cannot keep, so it keeps its last: ${checked.refused}`);
    return;
  }
  state.lastGood = Date.now();
  const known = await withoutOthersKeys(plugin, checked.known);
  const { next, unknown } = afterRun(stored, delivery, { ...checked, known }, plugin.revision, readsRecords(plugin), records);
  if (unknown.length > 0) log('info', 'plugin', `${plugin.name} printed links for ${unknown.length} session(s) the app does not list; they are left out`);
  state.stored = writeLinks(plugin.name, next).then(
    () => next,
    (error: unknown) => {
      log('warn', 'plugin', `${plugin.name}'s links could not be kept: ${error instanceof Error ? error.message : String(error)}`);
      return stored;
    },
  );
  await state.stored;
  await tell();
}

/**
 * What `plugin` printed is known of its links, less the keys of a kind another plugin in force already knows: two plugins adding links to one kind each tell of their own links, and the first to know a key keeps it.
 * A key left out is noted in the log, as it can only be a plugin's mistake.
 */
async function withoutOthersKeys(plugin: LoadedPlugin, known: Record<string, Record<string, KnownLink | null>>): Promise<Record<string, Record<string, KnownLink | null>>> {
  const others = await Promise.all([...states.values()].filter((state) => state.plugin.name !== plugin.name).map((state) => state.stored));
  const taken = (kind: string, key: string): boolean => others.some((stored) => stored.known[kind]?.[key] !== undefined);
  const dropped: string[] = [];
  const kept = Object.fromEntries(
    Object.entries(known).map(([kind, byKey]) => [
      kind,
      Object.fromEntries(
        Object.entries(byKey).filter(([key]) => {
          if (!taken(kind, key)) return true;
          dropped.push(`${kind} ${key}`);
          return false;
        }),
      ),
    ]),
  );
  if (dropped.length > 0) log('warn', 'plugin', `${plugin.name} printed what is known of links another plugin tells of already, which is left out: ${dropped.join(', ')}`);
  return kept;
}

/**
 * Whether what a run printed may be kept: it exited by itself, cleanly, and nothing it printed was cut.
 * Output cut at the cap is no list even where the process had already exited, so its end reads as an exit rather than as stopped.
 */
export function wentWell(end: RunEnd<never>, truncated: boolean): boolean {
  return end.kind === 'exit' && end.code === 0 && end.error === undefined && !truncated;
}

/** Its next run: in what its control file said, else its interval, else none until its records change. */
function schedule(state: PluginState, next: number | 'off' | null): void {
  if (state.timer) clearTimeout(state.timer);
  state.timer = null;
  const ms = next === 'off' ? null : (next ?? state.plugin.manifest.links.interval);
  if (ms !== null) state.timer = setTimeout(() => want(state, true), ms);
}

/** The run for a plugin's script: a JavaScript file on the app's own Node, so no Node need be installed; anything else through the login shell, as a panel type's script. */
export function pluginSpec(plugin: RunnablePlugin, records: string): RunSpec {
  const script = path.join(plugin.dir, plugin.manifest.links.run);
  const data = path.join(pluginDataDir, plugin.name);
  const env = inheritedEnv();
  delete env.COLORTERM;
  Object.assign(env, { NO_COLOR: '1', TERM: 'dumb', [PLUGIN_DATA_VARIABLE]: data, CLAUDE_UI_CONFIG_ROOT: configRoot }, optionEnv(plugin.options));
  const onNode = /\.m?js$/.test(script);
  if (onNode) env.ELECTRON_RUN_AS_NODE = '1';
  const shell = shellCommand(APART, [script], ARG0);
  return {
    area: 'plugin',
    name: plugin.name,
    file: onNode ? process.execPath : shell.file,
    args: onNode ? [script] : shell.args,
    // Its own data folder: a bundled plugin's folder can sit inside the app's archive, which is no folder to run in.
    cwd: data,
    env,
    stdio: onNode ? ['ignore', 'pipe', 'pipe'] : ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'],
    pipes: onNode
      ? [
          [1, 'output'],
          [2, 'stderr'],
        ]
      : [
          [3, 'output'],
          [4, 'stderr'],
        ],
    files: [
      { kind: 'control', variable: PANEL_CONTROL_VARIABLE, content: '' },
      // Required: a run without it would be stored as having been handed sessions it never saw.
      { kind: 'records', variable: PLUGIN_RECORDS_VARIABLE, content: records, required: true },
    ],
    capBytes: PLUGIN_OUTPUT_CAP,
    timeoutMs: PLUGIN_TIMEOUT_MS,
  };
}

/** Run a plugin's script once, handed `delivery`, and collect what it printed on stdout. */
function spawnPlugin(plugin: RunnablePlugin, delivery: Delivery): Promise<{ end: RunEnd<never>; output: string; truncated: boolean }> {
  return new Promise((resolve) => {
    try {
      mkdirSync(path.join(pluginDataDir, plugin.name), { recursive: true });
    } catch (error) {
      const message = `its data folder could not be made: ${error instanceof Error ? error.message : String(error)}`;
      log('warn', 'plugin', `${plugin.name} not run: ${message}`);
      resolve({ end: { kind: 'exit', code: null, signal: null, error: message }, output: '', truncated: false });
      return;
    }
    let output = '';
    let truncated = false;
    startRun<never>(pluginSpec(plugin, JSON.stringify(delivery.file)), {
      output: (kind, text) => {
        if (kind === 'output') output += text;
      },
      truncated: () => {
        truncated = true;
      },
      end: (end) => resolve({ end, output, truncated }),
    });
  });
}
