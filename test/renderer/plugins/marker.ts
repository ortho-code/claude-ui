import type { PluginWindow } from '../../../src/shared/plugins/window';
import { standInPluginBase } from '../support/fixture-plugins';

/** The kit's stand-in plugin with a mark that only informs, as main tells the window of it: window code alone, loaded as the window starts, marking each session it keeps a text beside. */
export const MARKER: PluginWindow = { name: 'acme/marker', title: 'Marker', requires: [], recommends: [], unread: null, base: standInPluginBase('acme/marker'), window: { entry: 'window.js', styles: [], api: 1, start: true }, opens: null, bundled: false, panelTypes: [], main: false, tokens: {}, marks: ['mark'] };

/** Its mark on a row, which has no press of its own. */
export const MARKER_MARK = '.acme--marker--mark-badge';
