import { app } from 'electron';
import * as os from 'node:os';
import * as path from 'node:path';
import { PANEL_TYPES_FOLDER } from '../shared/panels';

/**
 * The one place that decides where claude-ui keeps its own data, and the reason it exists as a module: the decision has to be made before anything reads a path.
 *
 * `productName` is "Claude UI" — what the installer, the Applications folder and the window title show.
 * But `app.getName()` returns `productName` when it is set, and `app.getPath('userData')` is built from it, so shipping the pretty name alone would move the data directory from `~/.config/claude-ui` to `~/.config/Claude UI` and orphan every pin, group, note, project order and restored tab — silently, with no error, on first launch of the packaged app.
 * The pin below keeps the data under the original name for good.
 *
 * On Linux `appData` is `~/.config`, so this resolves to exactly the directory the app has always used and the pin is a no-op.
 * On macOS it is `~/Library/Application Support`, which gives the status files and the hook script the same home as `meta.json` instead of splitting them between `~/.config` and Library.
 *
 * Import this module before any other path use.
 * `app.setPath` runs on import, and a module that computes a path at load time (status/hooks.ts does) would otherwise capture the unpinned value.
 */
app.setPath('userData', path.join(app.getPath('appData'), 'claude-ui'));

/** Everything claude-ui owns lives here: meta.json, the status files, and the hook script. */
export const configDir = app.getPath('userData');

/**
 * The app's log files (log.ts): `~/.config/claude-ui/logs` on Linux, `~/Library/Logs/Claude UI` on macOS, where a Mac keeps logs.
 * Read here, below the pin, and nowhere else: the call creates the folder as a side effect, and made before the pin on Linux it resolves under `productName` and leaves a stray `~/.config/Claude UI/logs` behind.
 * On macOS it follows the app's name rather than `userData`, so the pin does not move it.
 */
export const logsDir = app.getPath('logs');

/**
 * What the app keeps only to start faster, and rebuilds when it is gone: `$XDG_CACHE_HOME/claude-ui`, else `~/.cache/claude-ui`, on Linux, and `~/Library/Caches/claude-ui` on macOS.
 * Electron has no name for the platform's cache folder, so it is the platform's own rule here.
 */
export const cacheDir = path.join(process.platform === 'darwin' ? path.join(os.homedir(), 'Library', 'Caches') : process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'claude-ui');

/** One file per session, written by the hook script and watched by the app. */
export const statusDir = path.join(configDir, 'status');

/** Where the `claude-ui` command is, first on the `PATH` of the app's sessions (command/launcher.ts). */
export const commandBinDir = path.join(configDir, 'bin');

/** What the `claude-ui` command asks the app and is answered, a file each (command/serve.ts). */
export const commandRequestsDir = path.join(configDir, 'command-requests');

/** The hook script itself, rewritten on every launch so its contents can change between versions. */
export const hookScriptPath = path.join(configDir, 'status-hook.sh');

/**
 * claude-ui-owned settings file, passed to claude via `--settings` (terminal.ts); holds our hooks only.
 * Keeps the status hooks out of the user's ~/.claude/settings.json (which may be tracked).
 */
export const statusSettingsFile = path.join(configDir, 'claude-settings.json');

/**
 * What the app keeps for each panel, a file per entry named after its id: the sessions its rows started, and the group last picked for one.
 * The app's own, beside `meta.json` and never in it, so a panel's data cannot damage the app's; and not in the config folder, which is shared, while a session id means something only on this machine.
 */
export const panelDataDir = path.join(configDir, 'panel-data');

/**
 * Each plugin's last good links, a file per plugin named after it, `<vendor>/<name>.json`, with what each session was last handed: written by the app alone, so a plugin's output cannot damage the app's own data, and read at launch so the links show before the first run ends.
 */
export const pluginLinksDir = path.join(configDir, 'plugin-links');

/**
 * What the app keeps beside each session for a plugin, a file per plugin named after it, `<vendor>/<name>.json`: written by the app at the plugin's word alone, never by a run, and dropping a session's part once the session is gone, which only the app can tell, even while the plugin is switched off.
 */
export const pluginSessionsDir = path.join(configDir, 'plugin-sessions');

/** A folder per plugin, named after it, `<vendor>/<name>/`, for whatever the plugin keeps between runs: the app makes it, names it to the run, and never writes into it. */
export const pluginDataDir = path.join(configDir, 'plugin-data');

/**
 * The folder for everything a person may EDIT or SHARE — the settings, the layout file and the scripts it points at — and nothing else.
 * One folder apart from `meta.json` and the status files, which are the app's own and never meant for an editor, so "copy this folder" hands a colleague exactly the customisation and none of the machine state.
 * The app creates it, reads it and watches it, and writes only its own `.local.json` files in it (app-files.ts), never a file a person writes.
 */
export const configRoot = path.join(configDir, 'config');

/** `layouts/` rather than a single file, so named and per-project layouts are added beside the default rather than by moving it. */
export const layoutsDir = path.join(configRoot, 'layouts');

/** Where a `script` belongs; a relative `script` resolves against the config folder, so `scripts/x.sh` travels with it. */
export const scriptsDir = path.join(configRoot, 'scripts');

/**
 * Panel types of a person's own, a folder each: its `panel.json` and the script it runs.
 * The folder's name is the type's, so a folder is shared by copying it.
 */
export const typesDir = path.join(configRoot, PANEL_TYPES_FOLDER);

/**
 * Plugins of a person's own, a folder each in a folder of its vendor, `<vendor>/<name>/`: its `plugin.json` and the script it names.
 * The two folders' names are the plugin's, `<vendor>/<name>`, which `plugins` in the settings switches it by.
 */
export const pluginsDir = path.join(configRoot, 'plugins');

/** Views of a person's own, a JSONC file each, read beside the settings and added after the views the app ships. */
export const viewsDir = path.join(configRoot, 'views');

export const defaultLayoutFile = path.join(layoutsDir, 'default.json');

/** The app's file beside it: this machine's sizes, folds and picks, by node id (layout-state.ts). */
export const defaultLocalLayoutFile = path.join(layoutsDir, 'default.local.json');

/** Your settings, which you edit by hand and the app writes only when Settings saves, at a launch that finds none, and once to move older settings into it (settings.ts). */
export const settingsFile = path.join(configRoot, 'settings.json');

/** Where Settings saved before it saved into `settings.json`: read once at launch, moved into that file, and then taken away (`moveFromLocal`, settings.ts). */
export const settingsLocalFile = path.join(configRoot, 'settings.local.json');

/**
 * The copies of the app's own files in the config folder (app-files.ts): the previous good one, one per version, and which version last wrote each.
 * Outside the config folder, so that folder holds only what a person writes and the app's `.local.json` files, and a checkout of it shows no stray copies.
 */
export const configBackupsDir = path.join(configDir, 'backups', 'config');
