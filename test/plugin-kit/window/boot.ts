import { existsSync } from 'node:fs';
import path from 'node:path';
import { LINKS_FORMAT } from '@ortho-code/claude-ui-plugin-kit';
import type { PluginRead, RunResult } from '../../../packages/plugin-kit/src/testing/interface';
import type { ExperimentalApp } from '../../../packages/plugin-kit/src/window/experimental-interface';
import type { CheckMain } from '../../../packages/plugin-kit/src/window/interface';
import { afterRun, emptyLinks, type Delivery } from '../../../src/main/plugins/delivery';
import { registerAppKinds } from '../../../src/kinds';
import { pluginAbout } from '../../../src/shared/plugins/about';
import { pluginToken } from '../../../src/shared/plugins/manifest-window';
import { sessionGroupingOf } from '../../../src/shared/plugins/groupings';
import { sessionNestingOf } from '../../../src/shared/plugins/nestings';
import { sessionFieldOf } from '../../../src/shared/plugins/session-fields';
import { sessionSortOf } from '../../../src/shared/plugins/session-sorts';
import type { PluginAbout, PluginInSettings } from '../../../src/shared/plugins/settings';
import type { PluginLinks } from '../../../src/shared/plugins/stored-link';
import type { PluginWindow } from '../../../src/shared/plugins/window';
import { withPlaced, type NeedsYouRegistry } from '../../../src/shared/status/needs-you';
import { servePluginFolder, test as appTest, type App } from '../../renderer/support/boot';
import { appNeedsYou } from '../../renderer/support/bundled';
import { type BridgeFixture, defaultFixture, session, settingsFileWith } from '../../renderer/support/fixture';
import { builtPluginsDir, shippedPluginsDir } from '#app/files';
import { heldOf } from '../testing/read';
import { fixtureOf } from './fixture';

// Reading the app's views needs the kinds of link registered in this process; the app's own view names none, and a plugin read brings its own.
registerAppKinds();

/** What main tells the window of a plugin after `result`, a run handed every session: what main keeps of it (`afterRun`), with the plugin's kinds; nothing but its kinds of a plugin that has not run. */
function reportOf(plugin: PluginRead, result?: RunResult): PluginLinks {
  if (result !== undefined && 'refused' in result) throw new Error(`the app refuses ${plugin.name}'s output: ${result.refused}`);
  const kinds = plugin.manifest?.links?.kinds ?? [];
  if (result === undefined) return { plugin: plugin.name, kinds, sessions: {}, known: {}, problem: null };
  const delivery: Delivery = { file: { format: LINKS_FORMAT, full: true, sessions: {}, held: {} }, hashes: {} };
  const { next } = afterRun(emptyLinks(), delivery, { sessions: result.links, known: result.known, problem: result.problem }, '', false, null);
  return { plugin: plugin.name, kinds, sessions: next.sessions, known: next.known, problem: next.problem };
}

/** The app's needs-you categories and types with each plugin's own placed among them, as main joins them. */
function needsYouWith(plugins: readonly PluginRead[]): NeedsYouRegistry {
  return withPlaced(appNeedsYou(), plugins.flatMap((plugin) => heldOf(plugin).needsYou.categories), plugins.flatMap((plugin) => heldOf(plugin).needsYou.types));
}

/**
 * What main tells the window of a plugin with window code, its files served from the checks' origin; and its main code's module, which the checks' own process runs.
 * A plugin the app ships is served from its built folder, since its manifest names the modules the build makes of its TypeScript.
 */
function windowOf(plugin: PluginRead): { window: PluginWindow; main: string | null }[] {
  const manifest = plugin.manifest;
  if (!manifest?.window) return [];
  const inShipped = path.relative(shippedPluginsDir, plugin.dir);
  // A plugin's own folder is `<vendor>/<name>` there; a fixture in a shipped plugin's tests sits deeper and is served as it is.
  const shipped = !inShipped.startsWith('..') && inShipped.split(path.sep).length === 2;
  const dir = shipped ? path.join(builtPluginsDir, inShipped) : plugin.dir;
  const base = servePluginFolder(plugin.name, dir);
  const tokens = Object.fromEntries(Object.entries(manifest.tokens).map(([name, value]) => [pluginToken(plugin.name, name), value]));
  const window: PluginWindow = { name: plugin.name, title: manifest.title, requires: manifest.requires, recommends: manifest.recommends, unread: null, base, window: manifest.window, opens: manifest.opens, bundled: !inShipped.startsWith('..'), panelTypes: heldOf(plugin).panelTypes.map((type) => type.name), main: manifest.main !== null, tokens, marks: manifest.marks };
  return [{ window, main: manifest.main ? path.join(dir, manifest.main.entry) : null }];
}

/** Each plugin's main code as a check has it run, with what `given` names for it; it throws for a name in `given` that has none. */
function mainsOf(windows: readonly { window: PluginWindow; main: string | null }[], given: Readonly<Record<string, CheckMain>>): BridgeFixture['pluginMains'] {
  const mains = Object.fromEntries(windows.flatMap(({ window, main }) => (main === null ? [] : [[window.name, { entry: main, ...given[window.name] }]])));
  for (const name of Object.keys(given)) if (!Object.hasOwn(mains, name)) throw new Error(`mains names ${name}, which is no plugin in this check with main code`);
  return mains;
}

/** What the plugins' panels print, by their scripts' paths, each script that is on disk there for the window's look at it; it throws for a name in `printed` that runs no script. */
function printedBy(plugins: readonly PluginRead[], printed: Readonly<Record<string, unknown>>): Pick<BridgeFixture, 'printed' | 'paths'> {
  const scripts = new Map(plugins.flatMap((plugin) => heldOf(plugin).panelTypes).flatMap(({ name, dir, json }) => {
    const run = (json as { run?: unknown } | null)?.run;
    return typeof run === 'string' ? [[name, path.join(dir, run)] as const] : [];
  }));
  const of = (name: string): string => {
    const script = scripts.get(name);
    if (script === undefined) throw new Error(`printed names ${name}, which is no panel type in this check with a script`);
    return script;
  };
  return {
    printed: Object.fromEntries(Object.entries(printed).map(([name, output]) => [of(name), typeof output === 'string' ? output : JSON.stringify(output)])),
    paths: Object.fromEntries([...scripts.values()].filter((script) => existsSync(script)).map((script) => [script, 'file'])),
  };
}

/** What a plugin says of itself, and adds by its manifest and view files. */
const aboutOf = (plugin: PluginRead): PluginAbout => (plugin.manifest === null ? { version: '', description: null, author: null, adds: [], requires: [] } : pluginAbout({ name: plugin.name, manifest: plugin.manifest, needsYou: [], views: heldOf(plugin).viewFiles }, []));

const inSettings = (plugin: PluginRead): PluginInSettings => ({ name: plugin.name, title: plugin.manifest?.title ?? plugin.name, options: plugin.manifest?.options ?? [], code: plugin.manifest?.window != null, about: aboutOf(plugin) });

/** The window checks' `test`, its `app` booting with a plugin's check's own input (`fixtureOf`) and its plugins in use, as main joins them. */
export const test = appTest.extend<{ app: ExperimentalApp }>({
  app: async ({ app, page }, use) => {
    let reports: PluginLinks[] = [];
    const pluginApp: ExperimentalApp = {
      ...app,
      bootPluginWindow: (self, given = {}) => app.bootPluginWindow(self, fixtureOf(given)),
      listOnDisk: (sessions) => app.listOnDisk(sessions.map((each) => session(each))),
      settingsOnDisk: ({ name, json }) => app.settingsOnDisk(settingsFileWith(name, json)),
      boot: async ({ plugins = [], runs = {}, mains = {}, printed = {}, ...given }) => {
        const fixture = fixtureOf(given);
        reports = plugins.map((plugin) => reportOf(plugin, runs[plugin.name]));
        const pluginViews = Object.fromEntries(plugins.filter((plugin) => heldOf(plugin).viewFiles.length > 0).map((plugin) => [plugin.name, heldOf(plugin).viewFiles]));
        const windows = plugins.flatMap((plugin) => windowOf(plugin));
        const layout = fixture.layout ?? defaultFixture().layout;
        await app.boot({
          ...fixture,
          layout: { ...layout, plugins: { types: [...layout.plugins.types, ...plugins.flatMap((plugin) => heldOf(plugin).panelTypes)], out: layout.plugins.out } },
          pluginLinks: reports,
          bundledNeedsYou: needsYouWith(plugins),
          pluginsInForce: plugins.map(inSettings),
          pluginViews: { ...pluginViews, ...fixture.pluginViews },
          pluginWindows: windows.map(({ window }) => window),
          sessionFields: plugins.flatMap((plugin) => (plugin.manifest?.sessionFields ?? []).map((field) => sessionFieldOf(plugin.name, field))),
          groupings: plugins.flatMap((plugin) => (plugin.manifest?.groupings ?? []).map((grouping) => sessionGroupingOf(plugin.name, grouping))),
          nestings: plugins.flatMap((plugin) => (plugin.manifest?.nestings ?? []).map((nesting) => sessionNestingOf(plugin.name, nesting))),
          pluginHolds: plugins.flatMap((plugin) => (plugin.manifest?.holds == null ? [] : [{ plugin: plugin.name, from: plugin.manifest.holds }])),
          sessionSorts: plugins.flatMap((plugin) => (plugin.manifest?.sorts ?? []).map((sort) => sessionSortOf(plugin.name, sort, plugin.manifest?.sessionFields ?? []))),
          pluginMains: mainsOf(windows, mains),
          ...printedBy(plugins, printed),
        });
      },
      run: async (plugin, result) => {
        reports = reports.map((report) => (report.plugin === plugin.name ? reportOf(plugin, result) : report));
        await app.emit('onPluginLinks', reports);
      },
      keptData: (plugin) => page.evaluate((name) => window.__claudeUiFixture.pluginData[name], plugin),
      keptSessionData: (plugin) => page.evaluate((name) => window.__claudeUiFixture.sessionData[name] ?? {}, plugin),
      openedLinks: async () => (await app.calls('openExternal')).map(([url]) => url as string),
    };
    // Playwright types a fixture that takes another's place as both; a plugin's check sees this one alone, as the kit declares it.
    await use(pluginApp as App & ExperimentalApp);
  },
});
