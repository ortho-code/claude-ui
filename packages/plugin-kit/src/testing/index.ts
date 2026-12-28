/**
 * THE PLUGIN TEST KIT: what the app does with a plugin, for a plugin's own tests, which import this file and the plugin contract and nothing else of the app.
 * Each function does what the app does, by the app's own code, so a plugin tested with it is tested against the app as it is; what is here is what a plugin's tests may rely on, and how the kit does it may change underneath.
 */

export { readPlugin, type PluginRead } from './read';
export { drawnAs } from './draw';
export { runPlugin, type PluginRun, type RunResult } from './run';
export { stylesheetProblems } from './stylesheet';
