import { ipcMain, type BrowserWindow } from 'electron';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { pluginSessionsDir } from '../paths';
import { writeFileAtomic } from '../files/atomic';
import { inTurn } from '../files/queue';
import { readVersioned } from '../files/versioned';
import { goneOf } from '../sessions/gone';
import { unkeepable, type PluginSessionParts, type PluginSessions } from '../../shared/plugins/session-data';
import type { SessionField } from '../../shared/plugins/session-fields';
import type { SessionSort } from '../../shared/plugins/session-sorts';
import type { SessionGrouping } from '../../shared/plugins/groupings';
import type { SessionNesting } from '../../shared/plugins/nestings';

/**
 * WHAT THE APP KEEPS BESIDE EACH SESSION FOR A PLUGIN, a file per plugin: a part per session, and one part of the plugin's own that is no session's (`data`), each kept without reading it, so its shape is the plugin's.
 * Its own part stays as it is whatever sessions go, and goes with the file.
 * The app's and not the plugin's own folder's, since only the app knows when a session is gone, and a plugin switched off could not clear anything: a session's part goes at the file's next write once the session is gone (`goneOf`), and at once from every plugin's file when the app deletes it, the files of plugins switched off included.
 * Written whole through the one atomic write, one write at a time per file, and read tolerantly (`readVersioned`).
 */

const VERSION = 1;

/** A plugin's name, `<vendor>/<name>`, each part as a plugin's folder is named. */
const PLUGIN_NAME = /^[a-z0-9][a-z0-9_-]*\/[a-z0-9][a-z0-9_-]*$/;

const fileOf = (plugin: string): string => path.join(pluginSessionsDir, `${plugin}.json`);

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A plugin's file as read: its parts by session id, and its own part, undefined where it kept none. */
interface PluginFile {
  sessions: PluginSessionParts;
  data: unknown;
}

/** A plugin's file, empty for a plugin with nothing kept yet. */
async function readFile(plugin: string): Promise<PluginFile> {
  const json = await readVersioned(fileOf(plugin), VERSION, 'plugin');
  return { sessions: json !== null && isObject(json.sessions) ? { ...json.sessions } : {}, data: json?.data ?? undefined };
}

/**
 * Every session's part a plugin has, by session id; none for a plugin with nothing kept yet.
 * Exported for the tests.
 */
export async function readParts(plugin: string): Promise<PluginSessionParts> {
  return (await readFile(plugin)).sessions;
}

/**
 * A plugin's own part, undefined where it kept none.
 * Exported for the tests.
 */
export async function readOwn(plugin: string): Promise<unknown> {
  return (await readFile(plugin)).data;
}

/** Read a plugin's file, change it, and write it back when `mutate` says it changed, forgetting on the way the sessions that are gone but `keep`. */
function updateFile(plugin: string, mutate: (file: PluginFile) => boolean, keep: string[] = []): Promise<boolean> {
  const file = fileOf(plugin);
  return inTurn(file, async () => {
    const read = await readFile(plugin);
    if (!mutate(read)) return false;
    const gone = (await goneOf(Object.keys(read.sessions), keep, 'plugin', file)) ?? [];
    for (const id of gone) delete read.sessions[id];
    await fs.mkdir(path.dirname(file), { recursive: true });
    const written = read.data === undefined ? { version: VERSION, sessions: read.sessions } : { version: VERSION, sessions: read.sessions, data: read.data };
    await writeFileAtomic(file, `${JSON.stringify(written, null, 2)}\n`);
    return true;
  });
}

/** Read a plugin's parts, change them, and write them back when `mutate` says they changed, its own part kept as it is. */
const update = (plugin: string, mutate: (parts: PluginSessionParts) => boolean, keep: string[] = []): Promise<boolean> => updateFile(plugin, (file) => mutate(file.sessions), keep);

/**
 * Keep `data` as plugin `plugin`'s own part, or forget it for null.
 * Exported for the tests.
 */
export async function keepOwn(plugin: string, data: unknown): Promise<void> {
  await updateFile(plugin, (file) => {
    if (data === null) {
      if (file.data === undefined) return false;
      file.data = undefined;
    } else file.data = data;
    return true;
  });
}

/**
 * Keep `data` as plugin `plugin`'s part for session `session`, or forget it for null.
 * Exported for the tests.
 */
export async function keepPart(plugin: string, session: string, data: unknown): Promise<void> {
  await update(
    plugin,
    (parts) => {
      if (data === null) {
        if (!Object.hasOwn(parts, session)) return false;
        delete parts[session];
      } else parts[session] = data;
      return true;
    },
    [session],
  );
}

/**
 * Keep `seeded` as plugin `plugin`'s parts, for a move into them of what the app kept itself before: only while it has none, since parts it has are its newer word, which a move never overwrites; answers whether it kept them.
 * Exported for the tests.
 */
export async function seedParts(plugin: string, seeded: PluginSessionParts): Promise<boolean> {
  let had = false;
  await update(plugin, (parts) => {
    had = Object.keys(parts).length > 0;
    if (had || Object.keys(seeded).length === 0) return false;
    Object.assign(parts, seeded);
    return true;
  });
  return !had;
}

/**
 * Keep `seeded` as plugin `plugin`'s own data, for a move into it of what the app kept itself before: only while it has none, since data it has is its newer word, which a move never overwrites; answers whether it kept it, true for nothing to seed.
 * Exported for the tests.
 */
export async function seedOwn(plugin: string, seeded: unknown): Promise<boolean> {
  if (seeded === null) return true;
  let had = false;
  await updateFile(plugin, (file) => {
    had = file.data !== undefined;
    if (had) return false;
    file.data = seeded;
    return true;
  });
  return !had;
}

/** Every plugin's name that has a file, whether or not it is in force. */
async function pluginsWithParts(): Promise<string[]> {
  const vendors = await fs.readdir(pluginSessionsDir).catch(() => [] as string[]);
  const named = await Promise.all(vendors.map(async (vendor) => (await fs.readdir(path.join(pluginSessionsDir, vendor)).catch(() => [] as string[])).map((file) => `${vendor}/${file.replace(/\.json$/, '')}`)));
  return named.flat().filter((name) => PLUGIN_NAME.test(name));
}

/**
 * Forget sessions the app has just deleted, from every plugin's file that holds them, those of plugins switched off included; answers whether any changed.
 * Exported for the tests.
 */
export async function forgetPluginSessions(ids: string[]): Promise<boolean> {
  const changed = await Promise.all(
    (await pluginsWithParts()).map((plugin) =>
      update(plugin, (parts) => {
        const held = ids.filter((id) => Object.hasOwn(parts, id));
        for (const id of held) delete parts[id];
        return held.length > 0;
      }),
    ),
  );
  return changed.some(Boolean);
}

/** A plugin in force, by its name, with the session fields and sorts its manifest declares and where its hold is in its part, null for none. */
export interface InForce {
  name: string;
  fields: SessionField[];
  holds: string | null;
  sorts: SessionSort[];
  groupings: SessionGrouping[];
  nestings: SessionNesting[];
}

/** What the window is told of `plugins`: each one's parts, read in turn with the writes, their session fields, their sorts and their holds. */
async function toldOf(plugins: readonly InForce[]): Promise<PluginSessions> {
  const read = await Promise.all(plugins.map(({ name }) => inTurn(fileOf(name), () => readFile(name))));
  return {
    parts: Object.fromEntries(plugins.map(({ name }, at) => [name, read[at]!.sessions])),
    own: Object.fromEntries(plugins.flatMap(({ name }, at) => (read[at]!.data === undefined ? [] : [[name, read[at]!.data]]))),
    fields: plugins.flatMap((plugin) => plugin.fields),
    holds: plugins.flatMap(({ name, holds }) => (holds === null ? [] : [{ plugin: name, from: holds }])),
    sorts: plugins.flatMap((plugin) => plugin.sorts),
    groupings: plugins.flatMap((plugin) => plugin.groupings),
    nestings: plugins.flatMap((plugin) => plugin.nestings),
  };
}

/** Tells the window every plugin in force's parts and fields, as they stand; set once the window is known. */
let tellWindow: () => Promise<void> = () => Promise.resolve();

/** Tell the window the parts again: after a delete forgot some, and when which plugins are in force changed. */
export const tellPluginSessions = (): Promise<void> => tellWindow();

/**
 * Hand the window the parts of the plugins in force and their session fields, `inForce` saying which those are now, whether or not their window code loads, and keep what their window code says.
 * A part of a plugin not in force is not written, since nothing of it should run.
 */
export function registerPluginSessionData(getWindow: () => BrowserWindow | null, inForce: () => readonly InForce[]): void {
  tellWindow = async () => {
    const told = await toldOf(inForce());
    const win = getWindow();
    if (win && !win.isDestroyed()) win.webContents.send('pluginSessions:changed', told);
  };
  ipcMain.handle('pluginSessions:all', () => toldOf(inForce()));
  ipcMain.handle('pluginSessions:keep', async (_event, plugin: string, session: string, data: unknown) => {
    if (!inForce().some(({ name }) => name === plugin)) throw new Error(`${plugin} is not in force, so nothing is kept for it.`);
    const why = unkeepable(data);
    if (why !== null) throw new Error(`${plugin}'s part for ${session} is not kept: ${why}.`);
    await keepPart(plugin, session, data);
  });
  ipcMain.handle('pluginSessions:keepOwn', async (_event, plugin: string, data: unknown) => {
    if (!inForce().some(({ name }) => name === plugin)) throw new Error(`${plugin} is not in force, so nothing is kept for it.`);
    const why = unkeepable(data);
    if (why !== null) throw new Error(`${plugin}'s own data is not kept: ${why}.`);
    await keepOwn(plugin, data);
  });
}
