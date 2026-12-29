// What a plugin's window checks may use that may change in any version: what the window asks main and hears from it, by the app's own names, and what the stand-in for main answers the plugins the app ships.
// It gives all of `…/window` too, its `test` and `session` with more on them.
import { checks } from '#app/window';
import type { ExperimentalChecks } from './experimental-interface.js';

export * from './index.js';
export type * from './experimental-interface.js';
export type { Exchange } from '../history.js';

export const test: ExperimentalChecks['test'] = checks.test;
export const session: ExperimentalChecks['session'] = checks.session;
export const here: ExperimentalChecks['here'] = checks.here;
export const defaultUi: ExperimentalChecks['defaultUi'] = checks.defaultUi;
export const DIMMED: ExperimentalChecks['DIMMED'] = checks.DIMMED;
export const startingOn: ExperimentalChecks['startingOn'] = checks.startingOn;
export const shelvesPlugin: ExperimentalChecks['shelvesPlugin'] = checks.shelvesPlugin;
export const threadsPlugin: ExperimentalChecks['threadsPlugin'] = checks.threadsPlugin;
export const arranged: ExperimentalChecks['arranged'] = checks.arranged;
export const goLive: ExperimentalChecks['goLive'] = checks.goLive;
export const exitLater: ExperimentalChecks['exitLater'] = checks.exitLater;
export const opened: ExperimentalChecks['opened'] = checks.opened;
export const keptChanges: ExperimentalChecks['keptChanges'] = checks.keptChanges;
export const historyAtTop: ExperimentalChecks['historyAtTop'] = checks.historyAtTop;
export const historyFold: ExperimentalChecks['historyFold'] = checks.historyFold;
export const summary: ExperimentalChecks['summary'] = checks.summary;
export const file: ExperimentalChecks['file'] = checks.file;
export const fileDiff: ExperimentalChecks['fileDiff'] = checks.fileDiff;
export const sessionFile: ExperimentalChecks['sessionFile'] = checks.sessionFile;
