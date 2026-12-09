import { ipcMain, type BrowserWindow } from 'electron';
import { promises as fs, constants, mkdirSync, watch, type FSWatcher } from 'node:fs';
import { homedir } from 'node:os';
import * as path from 'node:path';
import { configRoot, layoutsDir, pluginsDir, scriptsDir, typesDir, viewsDir, defaultLayoutFile, defaultLocalLayoutFile } from '../paths';
import type { LayoutReport, PathBase, PathCheck, PathKind, PluginTypesReport, TypeReport } from '../../shared/panels';
import { pathProblem, resolvePathIn, type Found } from '../../shared/helpers/path-check';
import { ownWrites } from './app-files';
import { readJsoncFile } from './jsonc';
import { readLocalLayout } from '../panels/layout-state';
import { fsFailure, log } from '../logs/log';

/**
 * The config folder: read and watched here, and never written from here; the app's own `.local.json` files in it are written by app-files.ts alone.
 *
 * A read is TOLERANT the way meta's is not, and for the opposite reason: meta drops what it does not understand because the app wrote it and a past version's field is noise, while this file was written by a person, so what the app does not understand has to be NAMED back to them.
 * So nothing here throws or drops: a missing file is a report saying so, and a file that does not parse is a report saying what is wrong and at which line and column.
 */

/**
 * Where a path option points (`resolvePathIn` in src/shared/helpers/path-check.ts, the rule itself), against this machine's home directory and config folder, joined and resolved by Node's own `path`.
 * The ONE resolver, used by a panel's check and by the run and the shell start that follow it, so the check and the use cannot disagree about which file or folder was meant.
 */
export function resolvePath(value: string, base: PathBase): string {
  return resolvePathIn(value, base, homedir(), configRoot, path);
}

/** What is at `resolved`, looked at no further than `must` needs: whether a file may run is only asked of one that has to. */
async function lookAt(resolved: string, must: PathKind): Promise<Found> {
  let stat;
  try {
    stat = await fs.stat(resolved);
  } catch {
    return 'missing';
  }
  if (stat.isDirectory()) return 'directory';
  if (!stat.isFile()) return 'other';
  if (must !== 'executable') return 'file';
  try {
    await fs.access(resolved, constants.X_OK);
    return 'executable';
  } catch {
    return 'file';
  }
}

/**
 * Whether a path option points at what it must, worded in the value as the user wrote it (`pathProblem`).
 * Asked by the panel whose option it is.
 */
export async function checkPath(value: string, base: PathBase, must: PathKind): Promise<PathCheck> {
  const resolved = resolvePath(value, base);
  return { path: resolved, problem: pathProblem(value, must, await lookAt(resolved, must)) };
}


/** The manifest a type's folder holds. */
export const MANIFEST_FILE = 'panel.json';

/**
 * The folders under one of the config folder's folders of things a person adds, `panel-types/` or `plugins/`, by name, in name order: a folder, or a link to one, since one shared as a git checkout may well be linked in.
 * A dot-folder is skipped, so the folder can itself be a checkout without its `.git` reading as one of them.
 */
export async function configFolders(root: string): Promise<{ name: string; dir: string }[]> {
  let names: string[];
  try {
    names = await fs.readdir(root);
  } catch {
    return [];
  }
  const found = await Promise.all(
    names
      .filter((name) => !name.startsWith('.'))
      .map(async (name) => {
        const dir = path.join(root, name);
        const isDir = await fs.stat(dir).then(
          (stat) => stat.isDirectory(),
          () => false,
        );
        return isDir ? { name, dir } : null;
      }),
  );
  return found.filter((folder) => folder !== null).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Every type folder's manifest, read as it is.
 * Exported for the tests.
 */
export async function readTypes(root = typesDir): Promise<TypeReport[]> {
  const folders = await configFolders(root);
  return Promise.all(folders.map(({ name, dir }) => readType(name, dir)));
}

/** The type in `dir`, named `name`: its manifest read as it is. */
export async function readType(name: string, dir: string): Promise<TypeReport> {
  return { name, dir, ...(await readJsoncFile(path.join(dir, MANIFEST_FILE))) };
}

/** What the plugins give the layout's read and the watch: their panel types and those not in force, and the folders of their types to watch; given by main's start-up, which knows the plugins, and none before it does. */
export interface PluginTypes {
  read: () => Promise<PluginTypesReport>;
  folders: () => readonly string[];
}

const noPluginTypes: PluginTypes = { read: () => Promise.resolve({ types: [], out: [] }), folders: () => [] };

/**
 * One read of the layout file, of the type folders it may use, the plugins' among them, and of the app's file beside it.
 * Exported for the tests.
 */
export async function readLayout(file = defaultLayoutFile, types = typesDir, local = defaultLocalLayoutFile, plugins = noPluginTypes): Promise<LayoutReport> {
  const [layout, typeReports, pluginTypes, localRead] = await Promise.all([readJsoncFile(file), readTypes(types), plugins.read(), readLocalLayout(local)]);
  return { configRoot, file, ...layout, types: typeReports, plugins: pluginTypes, local: localRead };
}

/**
 * What the layout file's last read said, as a log line.
 * Only a change is written: the file is read at start-up and on every save, and "read" a hundred times over says nothing.
 * What the file's CONTENTS got wrong is the renderer's to say (panels/layout.ts); this is only whether there was a file to judge.
 */
let lastLayoutLine: string | null = null;
/** The type folders as the last line said them; '' for none, so an install without any says nothing about them. */
let lastTypesLine = '';
/** The app's file beside the layout as the last line said it; '' while it parses. */
let lastLocalLine = '';
export function noteLayout(report: LayoutReport): void {
  const line =
    report.status === 'read'
      ? `${report.file}: read`
      : report.status === 'missing'
        ? `${report.file}: not there, the default layout is shown`
        : `${report.file}: does not parse, the last good layout stays up: ${report.error}`;
  if (line !== lastLayoutLine) {
    lastLayoutLine = line;
    log(report.status === 'unparsable' ? 'warn' : 'info', 'layout', line);
  }
  // Which folders there are and whether each manifest could be read; what one says wrong is the renderer's, shown where the type is used.
  const types = [...report.types, ...report.plugins.types]
    .map((type) => (type.status === 'read' ? type.name : `${type.name} (${type.status === 'missing' ? `no ${MANIFEST_FILE}` : `${MANIFEST_FILE} does not parse: ${type.error}`})`))
    .join(', ');
  const typesLine = types === '' && lastTypesLine === '' ? '' : `types: ${types || 'none'}`;
  if (typesLine !== lastTypesLine) {
    lastTypesLine = typesLine;
    log([...report.types, ...report.plugins.types].some((type) => type.status === 'unparsable') ? 'warn' : 'info', 'layout', typesLine);
  }
  // The app's own file beside it: said only while it does not parse, which is a person's edit the app will not write over.
  const localLine = report.local.status === 'unparsable' ? `${report.local.file}: does not parse, so this machine's sizes and folds stay as they were and are not saved: ${report.local.error}` : '';
  if (localLine === lastLocalLine) return;
  lastLocalLine = localLine;
  if (localLine !== '') log('warn', 'layout', localLine);
}

/** The plugins' part of every read of the layout, as `registerConfig` was given it. */
let pluginTypes: PluginTypes = noPluginTypes;

/** A read of the layout file that also notes what it found. */
async function readAndNoteLayout(): Promise<LayoutReport> {
  const report = await readLayout(defaultLayoutFile, typesDir, defaultLocalLayoutFile, pluginTypes);
  noteLayout(report);
  return report;
}

/** Read the layout again and push it to the window, as a change in the folder does; null until `registerConfig` has run. */
let pushLayout: (() => void) | null = null;

/** Push the layout again: for a change the folder's watch does not see, such as which plugins are in force after a save from Settings. */
export function tellLayoutAgain(): void {
  pushLayout?.();
}

/** Told of every change the folder's watch pushes for: the paths its events named, or null when one named nothing and it could have been anything. */
type ConfigChangeListener = (paths: ReadonlySet<string> | null) => void;
const changeListeners: ConfigChangeListener[] = [];

/** Hear of every change in the config folder that was not only the app's own write, after the same debounce as the layout's report. */
export function onConfigChange(listener: ConfigChangeListener): void {
  changeListeners.push(listener);
}

/**
 * Create the folder, answer reads, and push a fresh report whenever anything in it changes (`watchConfigFolder`).
 * Events are gathered over the debounce with the paths they name, and when every one was the app's own write to one of its files, as it left it, nothing is pushed (`ownWrites`): the window already has what the app wrote, and a push would have every panel check again for nothing.
 * `plugins` gives every read the plugins' panel types, and the watch their folders.
 * Answers a way to stop watching, for the tests.
 */
export function registerConfig(getWindow: () => BrowserWindow | null, plugins: PluginTypes = noPluginTypes): () => void {
  for (const dir of [configRoot, layoutsDir, scriptsDir, typesDir, pluginsDir, viewsDir]) mkdirSync(dir, { recursive: true });
  pluginTypes = plugins;

  ipcMain.handle('config:getLayout', () => readAndNoteLayout());
  ipcMain.handle('config:checkPath', (_event, value: string, base: PathBase, must: PathKind) => checkPath(value, base, must));

  let timer: NodeJS.Timeout | null = null;
  let watching: { watchListed: () => void; stop: () => void } | null = null;
  // What the events since the last push named; null once one named nothing, which could have been anything.
  let changed: Set<string> | null = new Set();
  const push = async (): Promise<void> => {
    watching?.watchListed();
    const report = await readAndNoteLayout();
    const win = getWindow();
    if (win && !win.isDestroyed()) win.webContents.send('config:changed', report);
  };
  pushLayout = () => void push();
  const notify = (file: string | null): void => {
    if (file === null) changed = null;
    else changed?.add(file);
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      const paths = changed;
      changed = new Set();
      void (async () => {
        if (paths !== null && paths.size > 0 && (await ownWrites([...paths]))) return;
        for (const listener of changeListeners) listener(paths);
        await push();
      })();
    }, 300);
  };
  watching = watchConfigFolder(notify, plugins.folders);
  const { stop } = watching;
  return () => {
    if (timer) clearTimeout(timer);
    stop();
  };
}

/**
 * Watch the config folder, telling `notify` of each event with the path it names, or null for one that names none.
 *
 * Directories are watched one by one rather than the folder recursively (recursive watch is unreliable on Linux/WSL, as watcher.ts found): the folder itself, `layouts/` for the file, `scripts/` so a script appearing or gaining its executable bit (an attribute change, MEASURED to reach a directory watch) clears its panel's error without a restart, `panel-types/` with each type's own folder, for its manifest and the script it runs, `plugins/` with each vendor's folder and each plugin's own folder in it, the folders of the panel types, needs-you type files and view files the plugins in force list (`listedFolders`), and `views/` for the views of yours, which the settings' read takes in — the report that follows is what tells every panel to check again.
 * Any event on the folder itself re-opens the ones below it, and any event on `panel-types/`, `plugins/` or a vendor's folder re-opens the folders in it, because a directory that was deleted and recreated leaves its old watcher pointing at nothing and a folder added there has none yet; the listed folders are watched again by `watchListed`, before each push, so a folder listed before it was made joins once anything changes.
 * Answers that, and a way to stop watching.
 */
function watchConfigFolder(notify: (file: string | null) => void, listedFolders: () => readonly string[]): { watchListed: () => void; stop: () => void } {
  const watchers = new Map<string, FSWatcher>();
  const unwatch = (dir: string): void => {
    watchers.get(dir)?.close();
    watchers.delete(dir);
  };
  const watchDir = (dir: string, onEvent: (file: string | null) => void): void => {
    unwatch(dir);
    try {
      const watcher = watch(dir, (_event, name) => onEvent(name === null ? null : path.join(dir, name)));
      // A watched directory going away surfaces here on some platforms; drop the dead watcher so the next root event can re-open it.
      watcher.on('error', (error) => {
        const failure = fsFailure(error);
        if (failure) log('warn', 'watch', `stopped watching ${dir}: ${failure}`);
        unwatch(dir);
      });
      watchers.set(dir, watcher);
    } catch (error) {
      // Not there right now is routine, and the next event on the folder above tries again; anything else means changes there go unseen until a restart.
      const failure = fsFailure(error);
      if (failure) log('warn', 'watch', `cannot watch ${dir}: ${failure}`);
    }
  };
  // `dir` and every folder below it watched, unwatched.
  const unwatchWithin = (dir: string): void => {
    for (const watched of [...watchers.keys()]) if (watched === dir || watched.startsWith(`${dir}${path.sep}`)) unwatch(watched);
  };
  // The folders in `root` there are now, each watched with `levels` of folders below it; one that has gone loses its watchers.
  const watchFoldersIn = (root: string, levels: number): void => {
    void configFolders(root).then((folders) => {
      const present = new Set(folders.map(({ dir }) => dir));
      for (const dir of [...watchers.keys()]) if (path.dirname(dir) === root && !present.has(dir)) unwatchWithin(dir);
      for (const dir of present) {
        if (levels > 1) watchWithFolders(dir, levels - 1);
        else watchDir(dir, notify);
      }
    });
  };
  // `root` and `levels` of folders below it, which a new folder at any of them joins.
  const watchWithFolders = (root: string, levels: number): void => {
    watchDir(root, (file) => {
      watchFoldersIn(root, levels);
      notify(file);
    });
    watchFoldersIn(root, levels);
  };
  // The folders of the plugins' panel types as they list them now, each one not watched yet watched, and one no longer listed let go.
  let listed = new Set<string>();
  const watchListed = (): void => {
    const now = new Set(listedFolders());
    for (const dir of listed) if (!now.has(dir)) unwatch(dir);
    for (const dir of now) if (!watchers.has(dir)) watchDir(dir, notify);
    listed = now;
  };
  const watchBelow = (): void => {
    watchDir(layoutsDir, notify);
    watchDir(scriptsDir, notify);
    watchDir(viewsDir, notify);
    watchWithFolders(typesDir, 1);
    watchWithFolders(pluginsDir, 2);
    watchListed();
  };
  watchDir(configRoot, (file) => {
    watchBelow();
    notify(file);
  });
  watchBelow();
  return {
    watchListed,
    stop: () => {
      for (const dir of [...watchers.keys()]) unwatch(dir);
    },
  };
}
