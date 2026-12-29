// The windows a plugin has beside the main one.

/** Where a plugin's window code runs, or a message to it comes from: one of the plugin's windows of its own, by id, or the main window. */
export type PluginWindowFrom = number | 'main';

/** One of a plugin's windows of its own: its id, and when it last had the focus and last came to the top, as times in milliseconds. */
export interface PluginWindowInfo {
  id: number;
  focusedAt: number;
  raisedAt: number;
}
