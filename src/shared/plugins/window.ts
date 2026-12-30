import type { OpensPart, WindowPart } from '@ortho-code/claude-ui-plugin-kit';

/** The address scheme a plugin's window code is served under, which only the app's windows load: `claude-ui-plugin://<vendor>/<name>/<file>`. */
export const PLUGIN_SCHEME = 'claude-ui-plugin';

/** Where the files of plugin `name` are served under the scheme, its folder's root. */
export const pluginBase = (name: string): string => `${PLUGIN_SCHEME}://${name}/`;

/**
 * Where a plugin's files are loaded from for the `load`th time the window loads it afresh: a folder of the load's own in front of every path, since the window keeps a module for as long as its address stays the same.
 * What a module imports and a stylesheet names by a relative path is under it too, so all of it is taken afresh with the entry.
 */
export const loadBase = (base: string, load: number): string => `${base}~${load}/`;

/** The path inside a plugin's folder that `served`, a path under `loadBase`, names. */
export const withoutLoad = (served: string): string => served.replace(/^~\d+\//, '');

/** The field of the window message a plugin's main-side port arrives in, holding the plugin's name. */
export const PLUGIN_MAIN_MESSAGE = 'claudeUiPluginMain';

/** A plugin in force with window code, as main tells the window of it. */
export interface PluginWindow {
  name: string;
  title: string;
  /** The plugins it requires, which are loaded before it. */
  requires: string[];
  /** The plugins it recommends, whose answer it may read while they are loaded; nothing waits on them. */
  recommends: string[];
  /** Which file of its window code its manifest names and main could not read, and why; null when all were there. */
  unread: string | null;
  /** Where its files are served, ending in a slash, which its module and stylesheets are named against. */
  base: string;
  window: WindowPart;
  opens: OpensPart | null;
  /** Whether the app ships it, which makes it the app's own opener of what it opens. */
  bundled: boolean;
  /** The names of its panel types, `<vendor>/<plugin>/<type>`, which its window code may draw those of kind `window` of. */
  panelTypes: string[];
  /** Whether it has main-side code, which its window code calls. */
  main: boolean;
  /** Its own tokens by their full names, `--<vendor>--<plugin>--<name>`, each with its value, set on the window's root while its code is loaded. */
  tokens: Record<string, string>;
  /** The ids of the marks its manifest lists, which its window code may register. */
  marks: string[];
}
