import { ipcMain, type BrowserWindow } from 'electron';
import type { CommandAnswer, CommandRequest, PluginAsk, PluginAskAnswer } from '../../shared/command';
import type { PluginChanges } from '../../shared/plugins/settings';
import { readSettings, saveSettings } from '../config/settings';
import { pluginWindowsLeftOut } from './frozen';
import { NO_SUCH_PLUGIN, pluginsInForceNow, pluginsLeftOutNow, pluginsReadNow, pluginsSwitchedOffNow, readAndTell, readPluginsAgain } from './in-force';

/**
 * `claude-ui plugin`, main's part: what each act does and says.
 * Loading is the window's, which main asks, so a plugin loads the one way whoever asked, the button or the command; switching writes the line of settings.json Settings writes.
 */

const yes = (...lines: string[]): CommandAnswer => ({ ok: true, lines });
const no = (...lines: string[]): CommandAnswer => ({ ok: false, lines });

/** How long the window gets to answer, inside the ten seconds the command waits, so a window that does not is usually said rather than left to run out. */
const WINDOW_MS = 8000;

let mainWindow: () => BrowserWindow | null = () => null;
let lastAsk = 0;
const waiting = new Map<number, (answer: PluginAskAnswer) => void>();

/** Hear the window's answers, `getWindow` the main window. */
export function registerPluginCommand(getWindow: () => BrowserWindow | null): void {
  mainWindow = getWindow;
  ipcMain.on('plugins:asked', (_event, id: number, answer: PluginAskAnswer) => {
    waiting.get(id)?.(answer);
    waiting.delete(id);
  });
}

/** Ask the main window, once its page has loaded; answers why it could not be asked where there is none, as on macOS with it closed, it was started without the plugins' window code, or it does not answer. */
function askWindow(name: string | null, load: PluginAsk['load']): Promise<PluginAskAnswer | string> {
  const win = mainWindow();
  if (!win || win.isDestroyed()) return Promise.resolve('claude-ui has no window open');
  if (pluginWindowsLeftOut()) return Promise.resolve("claude-ui was started without the plugins' window code, since its window had stopped responding");
  const id = ++lastAsk;
  return new Promise((resolve) => {
    const late = setTimeout(() => {
      waiting.delete(id);
      resolve(`claude-ui's window did not answer within ${WINDOW_MS / 1000} seconds`);
    }, WINDOW_MS);
    waiting.set(id, (answer) => {
      clearTimeout(late);
      resolve(answer);
    });
    const send = (): void => {
      if (waiting.has(id) && !win.isDestroyed()) win.webContents.send('plugins:ask', { id, name, load } satisfies PluginAsk);
    };
    // Sent before its page listens, it would be lost; a frame in it, such as a page the Editor shows, may load meanwhile.
    if (win.webContents.isLoadingMainFrame()) win.webContents.once('did-finish-load', send);
    else send();
  });
}

/** What is wrong with each plugin's window code, by name, and the lines to say where that cannot be known. */
async function windowProblems(): Promise<{ problems: Record<string, string[]>; unknown: string[] }> {
  const answer = await askWindow(null, null);
  return typeof answer === 'string' ? { problems: {}, unknown: [`Whether window code is loaded is not known: ${answer}.`] } : { problems: answer.problems, unknown: [] };
}

/** Do what the command asks, from the plugins as they are on disk now. */
export async function answerPluginCommand({ act, plugin }: CommandRequest): Promise<CommandAnswer> {
  await readAndTell();
  if (act === 'list') return list();
  if (plugin === null || !names().includes(plugin)) return no(`No plugin is named ${plugin}. See them all with: claude-ui plugin list`);
  if (act === 'status') return status(plugin);
  if (act === 'reload') return reload(plugin);
  return act === 'on' ? switchOn(plugin) : switchOff(plugin);
}

/** Every plugin there is, one left out for a mistake too, by name. */
const names = (): string[] => [...new Set([...pluginsReadNow(), ...pluginsLeftOutNow().filter(({ why }) => why !== NO_SUCH_PLUGIN)].map(({ name }) => name))].sort();

const isOff = (name: string): boolean => pluginsSwitchedOffNow().includes(name);

/** Why a plugin that is not switched off is not in force; null where it is. */
const leftOut = (name: string): string | null => pluginsLeftOutNow().find((left) => left.name === name)?.why ?? null;

/** `text` without plugin `name` in front of it, where the line it goes on names the plugin already. */
const without = (name: string, text: string): string => (text.startsWith(name) ? text.slice(name.length).replace(/^:?\s+/, '') : text);

const hasWindowCode = (name: string): boolean => pluginsInForceNow().find((plugin) => plugin.name === name)?.manifest.window != null;

async function list(): Promise<CommandAnswer> {
  const { problems, unknown } = await windowProblems();
  const width = Math.max(0, ...names().map((name) => name.length));
  return yes(
    ...names().map((name) => {
      const why = isOff(name) ? null : leftOut(name);
      const [state, about] = isOff(name) ? ['off', ''] : why === null ? ['on', (problems[name] ?? []).map((text) => without(name, text)).join('; ')] : ['not in force', why];
      return `${name.padEnd(width)}  ${state}${about === '' ? '' : `  ${about}`}`;
    }),
    ...unknown,
  );
}

async function status(name: string): Promise<CommandAnswer> {
  if (isOff(name)) return yes(`${name} is off.`);
  const why = leftOut(name);
  if (why !== null) return yes(`${name} is not in force: ${why}`);
  if (!hasWindowCode(name)) return yes(`${name} is on.`);
  const { problems, unknown } = await windowProblems();
  const own = problems[name] ?? [];
  return yes(own.length === 0 ? `${name} is on.` : `${name} is on, with a problem:`, ...own.map((text) => `  ${text}`), ...unknown);
}

async function reload(name: string): Promise<CommandAnswer> {
  if (isOff(name)) return no(`${name} is off. Switch it on with: claude-ui plugin on ${name}`);
  return loadedOr(name, 'afresh');
}

/** What came of loading `name`, `afresh` or as it is loading already, for a plugin not switched off. */
async function loadedOr(name: string, load: 'afresh' | 'awaited'): Promise<CommandAnswer> {
  const why = leftOut(name);
  if (why !== null) return no(`${name} is not in force: ${why}`);
  if (!hasWindowCode(name)) return yes(`${name} is on. It has no window code to load.`);
  const answer = await askWindow(name, load);
  if (typeof answer === 'string') return no(`${name} is not loaded: ${answer}.`);
  if (answer.problem === null) return yes(load === 'afresh' ? `${name} is loaded.` : `${name} is on.`);
  return no(answer.problem.startsWith(`${name} is not loaded`) ? answer.problem : `${name} is not loaded: ${without(name, answer.problem)}`);
}

async function switchOn(name: string): Promise<CommandAnswer> {
  if (isOff(name)) {
    const refused = await switchTo(name, true);
    if (refused !== null) return no(refused);
  }
  return loadedOr(name, 'awaited');
}

async function switchOff(name: string): Promise<CommandAnswer> {
  if (isOff(name)) return yes(`${name} is off.`);
  const before = pluginsInForceNow().map((plugin) => plugin.name);
  const refused = await switchTo(name, false);
  if (refused !== null) return no(refused);
  const after = new Set(pluginsInForceNow().map((plugin) => plugin.name));
  const along = before.filter((other) => other !== name && !after.has(other));
  return yes(`${name} is off.`, ...(along.length === 0 ? [] : [`Not in force without it: ${along.join(', ')}.`]));
}

/** Write whether `name` is on into settings.json, its options kept, and read the plugins by it; answers why it was not written, null once it was. */
async function switchTo(name: string, on: boolean): Promise<string | null> {
  const { plugins, file } = await readSettings();
  // A save writes the setting whole, so one that cannot be used would lose what is in it.
  if (plugins.problem !== null) return `${file.name} was not changed, since plugins in it has a mistake: ${plugins.problem}`;
  const entry = { ...plugins.value[name] };
  if (on) delete entry.enabled;
  else entry.enabled = false;
  const next: PluginChanges = { ...plugins.value, [name]: entry };
  if (Object.keys(entry).length === 0) delete next[name];
  const { refused } = await saveSettings({ plugins: next });
  if (refused !== null) return `${file.name} was not changed: ${refused}`;
  // After the reading the save itself started, which tells the window of it.
  await readPluginsAgain();
  return null;
}
