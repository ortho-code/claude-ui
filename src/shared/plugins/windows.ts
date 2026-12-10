/** The plugins built into the app rather than read from a folder, whose windows main makes as for a plugin in force with window code. */
export const BUILT_IN_PLUGINS: readonly string[] = ['claude-ui/editor'];

/** Where a plugin's window code runs, or a message to it comes from: one of the plugin's windows of its own, by id, or the main window. */
export type PluginWindowFrom = number | 'main';

/** One of a plugin's windows of its own: its id, and when it last had the focus and last came to the top, as times in milliseconds. */
export interface PluginWindowInfo {
  id: number;
  focusedAt: number;
  raisedAt: number;
}

/** What a plugin's window of its own is told of itself: whose it is, its id, and what it was opened with. */
export interface PluginWindowSelf {
  plugin: string;
  id: number;
  data: unknown;
}
