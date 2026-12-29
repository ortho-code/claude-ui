import type { PluginWindow } from '../../../src/shared/plugins/window';
import { fixturePluginBase } from '../support/fixture-plugins';

/** The actions fixture plugin as main tells the window of it: window code alone, loaded as the window starts, answering a greeting to a plugin recommending it. */
export const ACTIONS: PluginWindow = { name: 'acme/actions', title: 'Actions', requires: [], recommends: [], unread: null, base: fixturePluginBase('acme/actions'), window: { entry: 'window.js', styles: [], api: 1, start: true }, opens: null, bundled: false, panelTypes: [], main: false, tokens: {}, marks: [] };
