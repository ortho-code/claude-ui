import type { PluginWindow } from '../../../src/shared/plugins/window';
import type { SessionGrouping } from '../../../src/shared/plugins/groupings';
import { standInPluginBase } from '../support/fixture-plugins';

/** The kit's stand-in plugin with a grouping, as main tells the window of it: window code alone, loaded as the window starts, adding items with submenus to a session's menu and the bar, and items to a project heading's menu. */
export const SHELVES: PluginWindow = { name: 'acme/shelves', title: 'Shelves', requires: [], recommends: [], unread: null, base: standInPluginBase('acme/shelves'), window: { entry: 'window.js', styles: [], api: 1, start: true }, opens: null, bundled: false, panelTypes: [], main: false, tokens: {}, marks: [] };

/** The shelves fixture's grouping as main tells the window of it with the parts: a shelf is in its own data's `shelves`, a session's shelf its part's `shelf`. */
export const SHELF_GROUPING: SessionGrouping = { name: 'acme/shelves/shelf', plugin: 'acme/shelves', words: "a shelf of acme's", of: '/shelf', groups: '/shelves' };
