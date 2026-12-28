import type { PanelCode, PluginPanelHost } from '../contract';

/** THE PANEL TYPES OF KIND `window` the plugins' window code draws, by their full names, `<vendor>/<plugin>/<type>`, as each plugin registers them. */

const registered = new Map<string, PanelCode<PluginPanelHost>>();

/** Draw the panels of type `name` with `type`, until the function it answers is called. */
export function registerWindowPanel(name: string, type: PanelCode<PluginPanelHost>): () => void {
  registered.set(name, type);
  return () => {
    if (registered.get(name) === type) registered.delete(name);
  };
}

/** What draws the panels of type `name`; undefined while no plugin's code has registered it. */
export const windowPanelType = (name: string): PanelCode<PluginPanelHost> | undefined => registered.get(name);
