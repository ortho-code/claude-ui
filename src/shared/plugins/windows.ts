/** What a plugin's window of its own is told of itself: whose it is, its id, and what it was opened with. */
export interface PluginWindowSelf {
  plugin: string;
  id: number;
  data: unknown;
}
