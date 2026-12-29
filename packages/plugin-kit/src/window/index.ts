/**
 * THE PLUGIN KIT'S WINDOW: the app's window, built and headless, with a stand-in for its main process, for a plugin's own window checks, which import this file and the rest of the kit and nothing else of the app.
 * It is the app's own harness, so a plugin is checked against the window the app's own checks use; a check boots it with its plugins in force and what their runs printed, and tells it of each next run as main does.
 */
import type { Exchange as appExchange } from '../history.js';
import type { Openable } from '../opening.js';
import * as path from 'node:path';
import { needsYouRegistry, withPlaced, type NeedsYouRegistry } from '../../../../src/shared/status/needs-you';
import { pluginAbout } from '../../../../src/shared/plugins/about';
import type { PluginAbout, PluginInSettings } from '../../../../src/shared/plugins/settings';
import type { PluginLinks } from '../../../../src/shared/plugins/stored-link';
import type { SessionSummary as appSessionSummary, TerminalLaunch as appTerminalLaunch, UiState as appUiState } from '../../../../src/shared/types';

// A type of the app's a check boots with is a binding of the kit's own, so the check of the app's layers sees a plugin's tests reach the kit, not the app's modules behind it.
export type Exchange = appExchange;
export type SessionSummary = appSessionSummary;
export type TerminalLaunch = appTerminalLaunch;
export type UiState = appUiState;
export type { BridgeFixture } from '../../../../test/renderer/support/fixture';
import { bundledFiles } from '../../../../test/renderer/support/bundled';
import { defaultFixture, type BridgeFixture } from '../../../../test/renderer/support/fixture';
import { servePluginFolder, test as appTest, type App } from '../../../../test/renderer/support/harness';
import { pluginToken } from '../../../../src/shared/plugins/manifest-window';
import { sessionFieldOf } from '../../../../src/shared/plugins/session-fields';
import { sessionSortOf } from '../../../../src/shared/plugins/session-sorts';
import type { PluginWindow } from '../../../../src/shared/plugins/window';
import { LINKS_FORMAT } from '@claude-ui/plugin-kit';
import { afterRun, emptyLinks, type Delivery } from '../../../../src/main/plugins/delivery';
import { heldOf } from '../../../../test/plugin-kit/testing/read';
import { readPlugin, type PluginRead, type RunResult } from '../testing';

export { expect } from '@playwright/test';
export { DIMMED, HOME, PROJECT, session, settingsFileWith, startingOn } from '../../../../test/renderer/support/fixture';
import { defaultUi as appDefaultUi } from '../../../../src/shared/config/defaults';
/** What the window keeps of its view on a first run, which a check's fixture starts from; a binding of the kit's own rather than a re-export, so the check of the app's layers sees a plugin's tests reach the kit, not the app's module behind it. */
export const defaultUi = appDefaultUi;
export { chooseProject, group, groupHeading, groupHeadings, historyAtTop, historyFold, menuItem, pickView, project, projectHeading, row, rowMark, rows, tab, tabBarFold, tabBarGroup, tabBarGroupRow, tabBarGroups, tabBarProject, tabBarProjectRow, tabBarProjects, tabBarRows, tabLabel, tabLabels, tabLabelsIn, tabs, titlesIn, toastButton, viewMenu } from '../../../../test/renderer/support/window';
export { openSettings } from '../../../../test/renderer/support/settings';
export { clickAcross } from '../../../../test/renderer/support/press';
export { exitLater } from '../../../../test/renderer/support/clock';
export { here, keptChanges, OTHER, railItem, withLayout } from '../../../../test/renderer/panels/layout/layout';
export { file, fileDiff, sessionFile, summary } from '../../../../test/renderer/support/diffs';
export { lookOf, token } from '../../../../test/renderer/support/looks';
export { goLive } from '../../../../test/renderer/support/live';
export { allowClipboard, clipboardText } from '../../../../test/renderer/support/clipboard';
export { linkPage, ticketsLinks } from '../../../../test/tickets';

/** Open `thing` in the main window through the openers, as a press in a list, or in a plugin's window of its own, opens it. */
export const opened = (app: App, thing: Openable): Promise<number> => app.emit('onOpenInMainWindow', thing);

/** What a check boots the window with: the plugins in force, as `readPlugin` read them, in the order main reads them; what each one's last run printed, by its name, none for a plugin that has not run; and the rest of the fixture. */
export type PluginBoot = { plugins?: readonly PluginRead[]; runs?: Readonly<Record<string, RunResult>>; sessions?: SessionSummary[] } & Omit<Partial<BridgeFixture>, 'bundledNeedsYou' | 'pluginsInForce'>;

export interface PluginApp extends App {
  /** Load the window with `plugins` in force, none where left out: their kinds, their needs-you categories and types among the app's, their views, their options in Settings, and what `runs` printed as their links. */
  boot(input: PluginBoot): Promise<void>;
  /** Tell the window of `plugin`'s next run, as main tells it, with every other plugin's last report beside it. */
  run(plugin: PluginRead, result: RunResult): Promise<void>;
}

/**
 * A plugin that marks each session it keeps a part `{ "text": … }` beside, for a plugin's checks to see a mark among a row's own without booting another plugin: `acme/marker`, its mark `acme/marker/mark`, drawn on a row and a panel's row with the text as its tooltip, and `Mark: <text>` as a line of the row's tooltip.
 * Boot it among `plugins`, with its parts in `sessionData` under `acme/marker`.
 */
export const markerPlugin = (): Promise<PluginRead> => readPlugin(path.resolve(__dirname, 'stand-ins/acme/marker'));

/** What main tells the window of a plugin after `result`, a run handed every session: what main keeps of it (`afterRun`), with the plugin's kinds; nothing but its kinds of a plugin that has not run. */
export function reportOf(plugin: PluginRead, result?: RunResult): PluginLinks {
  if (result !== undefined && 'refused' in result) throw new Error(`the app refuses ${plugin.name}'s output: ${result.refused}`);
  const kinds = plugin.manifest?.links?.kinds ?? [];
  if (result === undefined) return { plugin: plugin.name, kinds, sessions: {}, known: {}, problem: null };
  const delivery: Delivery = { file: { format: LINKS_FORMAT, full: true, sessions: {}, held: {} }, hashes: {} };
  const { next } = afterRun(emptyLinks(), delivery, { sessions: result.links, known: result.known, problem: result.problem }, '', false, null);
  return { plugin: plugin.name, kinds, sessions: next.sessions, known: next.known, problem: next.problem };
}

/** The app's needs-you categories and types with each plugin's own placed among them, as main joins them. */
function needsYouWith(plugins: readonly PluginRead[]): NeedsYouRegistry {
  const { registry, problems } = needsYouRegistry(bundledFiles('needs-you'));
  if (problems.length > 0) throw new Error(`the app's own needs-you types do not read: ${problems.join(' ')}`);
  return withPlaced(registry, plugins.flatMap((plugin) => heldOf(plugin).needsYou.categories), plugins.flatMap((plugin) => heldOf(plugin).needsYou.types));
}

/** Where the plugins the app ships sit, which main marks as the app's own. */
const SHIPPED = path.resolve(__dirname, '../../../../bundled/plugins');

/** Where the build writes the plugins the app ships, their TypeScript bundled into the modules their manifests name. */
const BUILT = path.resolve(__dirname, '../../../../dist/plugins');

/**
 * What main tells the window of a plugin with window code, its files served from the checks' origin; and where its main code is, which the stand-in runs in the page.
 * A plugin the app ships is served from its built folder, since its manifest names the modules the build makes of its TypeScript.
 */
function windowOf(plugin: PluginRead): { window: PluginWindow; main: string | null }[] {
  const manifest = plugin.manifest;
  if (!manifest?.window) return [];
  const inShipped = path.relative(SHIPPED, plugin.dir);
  // A plugin's own folder is `<vendor>/<name>` there; a fixture in a shipped plugin's tests sits deeper and is served as it is.
  const shipped = !inShipped.startsWith('..') && inShipped.split(path.sep).length === 2;
  const base = servePluginFolder(plugin.name, shipped ? path.join(BUILT, inShipped) : plugin.dir);
  const tokens = Object.fromEntries(Object.entries(manifest.tokens).map(([name, value]) => [pluginToken(plugin.name, name), value]));
  const window: PluginWindow = { name: plugin.name, title: manifest.title, requires: manifest.requires, recommends: manifest.recommends, unread: null, base, window: manifest.window, opens: manifest.opens, bundled: !inShipped.startsWith('..'), panelTypes: heldOf(plugin).panelTypes.map((type) => type.name), main: manifest.main !== null, tokens, marks: manifest.marks };
  return [{ window, main: manifest.main ? `${base}${manifest.main.entry}` : null }];
}

/** What a plugin says of itself, and adds by its manifest and view files. */
const aboutOf = (plugin: PluginRead): PluginAbout => (plugin.manifest === null ? { version: '', description: null, author: null, adds: [], requires: [] } : pluginAbout({ name: plugin.name, manifest: plugin.manifest, needsYou: [], views: heldOf(plugin).viewFiles }, []));

const inSettings = (plugin: PluginRead): PluginInSettings => ({ name: plugin.name, title: plugin.manifest?.title ?? plugin.name, options: plugin.manifest?.options ?? [], code: plugin.manifest?.window != null, about: aboutOf(plugin) });

export const test = appTest.extend<{ app: PluginApp }>({
  app: async ({ app }, use) => {
    let reports: PluginLinks[] = [];
    const pluginApp: PluginApp = {
      ...app,
      boot: async ({ plugins = [], runs = {}, ...fixture }) => {
        reports = plugins.map((plugin) => reportOf(plugin, runs[plugin.name]));
        const pluginViews = Object.fromEntries(plugins.filter((plugin) => heldOf(plugin).viewFiles.length > 0).map((plugin) => [plugin.name, heldOf(plugin).viewFiles]));
        const windows = plugins.flatMap((plugin) => windowOf(plugin));
        const layout = fixture.layout ?? defaultFixture().layout;
        await app.boot({
          ...fixture,
          layout: { ...layout, plugins: { types: [...layout.plugins.types, ...plugins.flatMap((plugin) => heldOf(plugin).panelTypes)], out: layout.plugins.out } },
          pluginLinks: [...reports, ...(fixture.pluginLinks ?? [])],
          bundledNeedsYou: needsYouWith(plugins),
          pluginsInForce: plugins.map(inSettings),
          pluginViews: { ...pluginViews, ...fixture.pluginViews },
          pluginWindows: [...windows.map(({ window }) => window), ...(fixture.pluginWindows ?? [])],
          sessionFields: [...plugins.flatMap((plugin) => (plugin.manifest?.sessionFields ?? []).map((field) => sessionFieldOf(plugin.name, field))), ...(fixture.sessionFields ?? [])],
          pluginHolds: [...plugins.flatMap((plugin) => (plugin.manifest?.holds == null ? [] : [{ plugin: plugin.name, from: plugin.manifest.holds }])), ...(fixture.pluginHolds ?? [])],
          sessionSorts: [...plugins.flatMap((plugin) => (plugin.manifest?.sorts ?? []).map((sort) => sessionSortOf(plugin.name, sort, plugin.manifest?.sessionFields ?? []))), ...(fixture.sessionSorts ?? [])],
          pluginMains: { ...Object.fromEntries(windows.flatMap(({ window, main }) => (main === null ? [] : [[window.name, main]]))), ...fixture.pluginMains },
        });
      },
      run: async (plugin, result) => {
        reports = reports.map((report) => (report.plugin === plugin.name ? reportOf(plugin, result) : report));
        await app.emit('onPluginLinks', reports);
      },
    };
    await use(pluginApp);
  },
});
