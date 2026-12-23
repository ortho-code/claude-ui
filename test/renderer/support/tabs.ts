import type { App } from './harness';

/** What the tabs plugin keeps in its own data. */
export interface TabsKept {
  open: string[];
  returnTo: Record<string, string>;
  expanded: boolean;
}

/** Every write of the tabs plugin's own data so far, oldest first. */
export async function tabsWrites(app: App): Promise<TabsKept[]> {
  return (await app.calls('keepPluginData')).flatMap(([plugin, data]) => (plugin === 'claude-ui/tabs' ? [data as TabsKept] : []));
}

/** What the tabs plugin kept last, undefined before it kept anything. */
export async function tabsKept(app: App): Promise<TabsKept | undefined> {
  return (await tabsWrites(app)).at(-1);
}
