import type { PluginWindow } from '../../../src/shared/plugins/window';
import { fixturePluginBase } from '../support/harness';

/** The shelves fixture plugin as main tells the window of it: window code alone, loaded as the window starts, adding items with submenus to a session's menu and the bar, and items to a project heading's menu. */
export const SHELVES: PluginWindow = { name: 'acme/shelves', title: 'Shelves', requires: [], recommends: [], revision: 'r1', base: fixturePluginBase('acme/shelves'), window: { entry: 'window.js', styles: [], api: 1, start: true }, opens: null, bundled: false, panelTypes: [], main: false, tokens: {}, marks: [] };
