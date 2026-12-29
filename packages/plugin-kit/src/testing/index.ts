/**
 * THE PLUGIN TEST KIT: what the app does with a plugin, for a plugin's own tests, which import this file and the plugin contract and nothing else of the app.
 * Each function does what the app does, by the app's own code, so a plugin tested with it is tested against the app as it is; what is here is what a plugin's tests may rely on, and how the kit does it may change underneath.
 */
import { testing } from '#app/testing';
import type { PluginTesting } from './interface.js';

export type { Drawn, KeptLink, PluginRead, PluginRun, ReadCategory, ReadType, ReadView, ReadViewSection, RunInput, RunResult } from './interface.js';
export { stylesheetProblems } from './stylesheet.js';

export const readPlugin: PluginTesting['readPlugin'] = testing.readPlugin;
export const drawnAs: PluginTesting['drawnAs'] = testing.drawnAs;
export const runPlugin: PluginTesting['runPlugin'] = testing.runPlugin;
