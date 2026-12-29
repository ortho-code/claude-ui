import type { PluginWindow } from '../../../src/shared/plugins/window';
import { fixturePluginBase } from '../support/fixture-plugins';

/** The mistakes fixture plugin as main tells the window of it: window code alone, loaded as the window starts, registering what the app refuses and, on a check's word, items and a finish rule that are mistakes. */
export const MISTAKES: PluginWindow = { name: 'acme/mistakes', title: 'Mistakes', requires: [], recommends: [], unread: null, base: fixturePluginBase('acme/mistakes'), window: { entry: 'window.js', styles: [], api: 1, start: true }, opens: null, bundled: false, panelTypes: [], main: false, tokens: {}, marks: [] };
