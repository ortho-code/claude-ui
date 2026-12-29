/** The plugin's full name, which its own data is kept under. */
export const TABS = 'claude-ui/tabs';

/** What the tabs plugin keeps in its own data. */
export interface TabsKept {
  open: string[];
  returnTo: Record<string, string>;
  expanded: boolean;
}

/** What a check arranges of the tabs' own data beside the open tabs, which `openSessions` gives: the tab each project returns to, and whether the bar is unfolded. */
export const tabsKeeping = (kept: Partial<Omit<TabsKept, 'open'>>): { pluginData: Record<string, unknown> } => ({ pluginData: { [TABS]: kept } });

/** What reads the window's calls to the app's stand-in, as a check's `app` does. */
interface Calls {
  calls(name: 'keepPluginData'): Promise<unknown[][]>;
}

/** Every write of the tabs plugin's own data so far, oldest first. */
export const tabsWrites = async (app: Calls): Promise<TabsKept[]> => (await app.calls('keepPluginData')).flatMap(([plugin, data]) => (plugin === TABS ? [data as TabsKept] : []));

/** What the tabs plugin kept last, undefined before it kept anything. */
export const tabsKept = async (app: Calls): Promise<TabsKept | undefined> => (await tabsWrites(app)).at(-1);
