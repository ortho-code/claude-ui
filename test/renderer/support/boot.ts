import type { PluginWindowSelf } from '../../../src/shared/plugins/windows';
import { GROUPS, GROUPS_GROUP } from '../../../src/shared/plugins/groups';
import { TABS } from '../../../src/shared/plugins/tabs';
import { PARENTS } from '../../../src/shared/plugins/parents';
import { sessionNestingOf } from '../../../src/shared/plugins/nestings';
import { sessionFieldOf } from '../../../src/shared/plugins/session-fields';
import { pluginAbout } from '../../../src/shared/plugins/about';
import { checkPluginManifest } from '../../../src/shared/plugins/manifest';
import type { SessionGrouping } from '../../../src/shared/plugins/groupings';
import { readFileSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { test as base, expect, type Route } from '@playwright/test';
import { build } from 'esbuild';
import type { SessionSummary, UiState } from '../../../src/shared/types';
import type { PluginTypeReport } from '../../../src/shared/panels';
import { defaultFixture, EDITOR_PLUGIN, EXPLORER_PLUGIN, HISTORY_PLUGIN, type BridgeCall, type BridgeEvent, type BridgeEventArgs, type BridgeFixture } from './fixture';
import { withoutLoad, type PluginWindow } from '../../../src/shared/plugins/window';
import { pluginToken } from '../../../src/shared/plugins/manifest-window';
import { bundledViews } from './views';
import { appNeedsYou } from './bundled';
import { PluginMains } from './plugin-mains';

/** The window as it ships: `npm run build`'s output, which `npm run test:renderer` builds first. */
const DIST = path.resolve(__dirname, '../../../dist/renderer');
/**
 * A made-up origin the page is served on, every request answered from DIST: no server and no port.
 * Module scripts do not load from file://.
 * HTTPS so the page is a secure context, as the app's own file:// page is: over plain http Chromium withholds `crypto.randomUUID`, and the window mints every new session's id with it.
 */
const ORIGIN = 'https://claude-ui.test';

export interface App {
  /** Load the window, as a first run with one session and no layout file, with whatever the check needs different. */
  boot(overrides?: Partial<BridgeFixture>): Promise<void>;
  /** Load the page of a plugin's window of its own, told it is `self`, or that it belongs to no plugin. */
  bootPluginWindow(self: PluginWindowSelf | null, overrides?: Partial<BridgeFixture>): Promise<void>;
  /** The arguments of every call to `name` so far, in order. */
  calls(name: BridgeCall['name']): Promise<unknown[][]>;
  /** The view the window last asked main to keep (`setUiState`), or nothing before it first has: saved on a debounce, so read with a poll. */
  saved(): Promise<UiState | undefined>;
  /** Fire what the window subscribed to as `name`, as main would; answers how many callbacks there were. */
  emit<K extends BridgeEvent>(name: K, ...args: BridgeEventArgs<K>): Promise<number>;
  /** List `sessions` on disk from now on, as main would once a transcript was written, moved or taken away, and tell the window the listing changed. */
  listOnDisk(sessions: SessionSummary[]): Promise<void>;
  /** Put `settings` on disk as settings.json, as an edit by hand would, and tell the window as main does, with a read of it started now. */
  settingsOnDisk(settings: BridgeFixture['settings']): Promise<void>;
  /** Hold every answer to `name` until `release(name)`, as main still working on it would (`BridgeControl.hold`). */
  hold(name: BridgeCall['name']): Promise<void>;
  /** Hand over what `hold` kept, in the order the calls were made, or `last first` (`BridgeControl.release`). */
  release(name: BridgeCall['name'], order?: 'called' | 'last first'): Promise<void>;
}

/** The fixture plugins, whose window code the page imports from `PLUGINS_PATH` on the origin, as the app imports a plugin's from its own scheme. */
const FIXTURE_PLUGINS = path.resolve(__dirname, '../../fixtures/plugins');
const PLUGINS_PATH = '/fixture-plugins/';
/** A plugin's folder served from the origin by its name, for a plugin the kit's checks boot from wherever it is. */
const PLUGIN_FOLDERS_PATH = '/plugin-folders/';
const pluginFolders = new Map<string, string>();

/** Where the window checks serve fixture plugin `name`'s files, as main tells a window where it serves a plugin's (`PluginWindow.base`). */
export const fixturePluginBase = (name: string): string => `${ORIGIN}${PLUGINS_PATH}${name}/`;

/** Where `file` of fixture plugin `name` is on disk, as its main code is run from there. */
export const fixturePluginFile = (name: string, file: string): string => path.join(FIXTURE_PLUGINS, name, file);

/** Serve plugin `name`'s folder `dir` from the origin, and answer where. */
export function servePluginFolder(name: string, dir: string): string {
  pluginFolders.set(name, dir);
  return `${ORIGIN}${PLUGIN_FOLDERS_PATH}${name}/`;
}

/** The Editor as the checks serve it: its built folder, told of as main tells the window of a plugin the app ships with window code and main code, in every check unless one names it itself. */
export const EDITOR_WINDOW: PluginWindow = {
  name: EDITOR_PLUGIN,
  title: 'Editor',
  requires: [], recommends: [],
  unread: null,
  base: servePluginFolder(EDITOR_PLUGIN, path.resolve(__dirname, '../../../dist/plugins/claude-ui/editor')),
  window: { entry: 'window.js', styles: ['window.css'], api: 1, start: false },
  opens: { file: ['*'], page: true },
  bundled: true,
  panelTypes: [],
  main: true,
  tokens: {},
  marks: [],
};

/** Where the built Explorer is, which the checks serve as main serves a plugin the app ships. */
const EXPLORER_DIR = path.resolve(__dirname, '../../../dist/plugins/claude-ui/explorer');

/** The Explorer, as main tells the window of it, served from its built folder in every check, with its panel type. */
const EXPLORER_WINDOW: PluginWindow = {
  name: EXPLORER_PLUGIN,
  title: 'Explorer',
  requires: [], recommends: [],
  unread: null,
  base: servePluginFolder(EXPLORER_PLUGIN, EXPLORER_DIR),
  window: { entry: 'window.js', styles: ['window.css'], api: 1, start: false },
  opens: { file: [], page: false },
  bundled: true,
  panelTypes: [`${EXPLORER_PLUGIN}/explorer`],
  main: true,
  tokens: {},
  marks: [],
};

/** Where the built history is, which the checks serve as main serves a plugin the app ships. */
const HISTORY_DIR = path.resolve(__dirname, '../../../dist/plugins/claude-ui/history');

/** The history, as main tells the window of it, served from its built folder in every check, loaded as the window starts, with its own tokens by their full names, as it ships. */
const HISTORY_WINDOW: PluginWindow = {
  name: HISTORY_PLUGIN,
  title: 'History',
  requires: [], recommends: [],
  unread: null,
  base: servePluginFolder(HISTORY_PLUGIN, HISTORY_DIR),
  window: { entry: 'window.js', styles: ['window.css'], api: 1, start: true },
  opens: null,
  bundled: true,
  panelTypes: [],
  main: true,
  tokens: Object.fromEntries(Object.entries((JSON.parse(readFileSync(path.join(HISTORY_DIR, 'plugin.json'), 'utf8')) as { tokens: Record<string, string> }).tokens).map(([name, value]) => [pluginToken(HISTORY_PLUGIN, name), value])),
  marks: ['older-copy'],
};

/** The groups plugin's field of the query, which the window's checks of the session list's groups name. */
export const GROUP_FIELD = GROUPS_GROUP;

/** The groups plugin, as main tells the window of it, served from its built folder in every check, loaded as the window starts, as it ships. */
const GROUPS_WINDOW: PluginWindow = {
  name: GROUPS,
  title: 'Groups',
  requires: [], recommends: [],
  unread: null,
  base: servePluginFolder(GROUPS, path.resolve(__dirname, '../../../dist/plugins/claude-ui/groups')),
  window: { entry: 'window.js', styles: [], api: 1, start: true },
  opens: null,
  bundled: true,
  panelTypes: [],
  main: false,
  tokens: {},
  marks: [],
};

/** The parents plugin, as main tells the window of it, served from its built folder in every check, loaded as the window starts, as it ships. */
const PARENTS_WINDOW: PluginWindow = { ...GROUPS_WINDOW, name: PARENTS, title: 'Parents', base: servePluginFolder(PARENTS, path.resolve(__dirname, '../../../dist/plugins/claude-ui/parents')), marks: ['child'] };

/** The tabs plugin, served from its built folder in every check, loaded as the window starts, with its stylesheet, as it ships. */
export const TABS_WINDOW: PluginWindow = { ...GROUPS_WINDOW, name: TABS, title: 'Tabs', base: servePluginFolder(TABS, path.resolve(__dirname, '../../../dist/plugins/claude-ui/tabs')), window: { ...GROUPS_WINDOW.window, styles: ['window.css'] }, marks: ['open'] };

/** The tabs plugin's manifest, read as main reads it, for its option `button`, which main tells the window of with the settings. */
const TABS_DIR = path.resolve(__dirname, '../../../bundled/plugins/claude-ui/tabs');
const TABS_MANIFEST = checkPluginManifest(TABS, TABS_DIR, JSON.parse(readFileSync(path.join(TABS_DIR, 'plugin.json'), 'utf8')) as unknown).manifest!;
const TABS_FIELDS = TABS_MANIFEST.sessionFields.map((field) => sessionFieldOf(TABS, field));

/**
 * The fixture with the tabs plugin in force, as the app ships it, handed the open tabs its `openSessions`, `returnTo` and `uiState` arrange as its own data, as the move at the first launch hands them, its field `open` declared as main hands it: so a check arranges tabs as it did while they were the app's.
 * What the check gives the plugin itself wins.
 */
function withTabsPlugin(fixture: BridgeFixture): BridgeFixture {
  return {
    ...fixture,
    pluginData: { [TABS]: { open: fixture.openSessions, returnTo: fixture.returnTo, expanded: fixture.uiState.tabBarExpanded }, ...fixture.pluginData },
    sessionFields: [...fixture.sessionFields, ...TABS_FIELDS],
    pluginsInForce: [...fixture.pluginsInForce.filter((plugin) => plugin.name !== TABS), { name: TABS, title: TABS_MANIFEST.title, options: TABS_MANIFEST.options, code: true, about: pluginAbout({ name: TABS, manifest: TABS_MANIFEST, needsYou: [], views: [] }, []) }],
  };
}

/** The parents plugin's own folder, where its manifest is. */
const PARENTS_DIR = path.resolve(__dirname, '../../../bundled/plugins/claude-ui/parents');

/** The parents plugin's manifest, read as main reads it, for its nesting and its fields of the query, which main tells the window of with the parts. */
const PARENTS_MANIFEST = checkPluginManifest(PARENTS, PARENTS_DIR, JSON.parse(readFileSync(path.join(PARENTS_DIR, 'plugin.json'), 'utf8')) as unknown).manifest!;
const PARENTS_NESTINGS = PARENTS_MANIFEST.nestings.map((nesting) => sessionNestingOf(PARENTS, nesting));
const PARENTS_FIELDS = PARENTS_MANIFEST.sessionFields.map((field) => sessionFieldOf(PARENTS, field));

/**
 * The fixture with the parents plugin in force, as the app ships it, handed the pieces of work its `groupState` and `finishedWith` arrange as its parts, as the move at the first launch hands them: so a check arranges pieces of work as it did while they were the app's.
 * What the check gives the plugin itself wins.
 */
function withParentsPlugin(fixture: BridgeFixture): BridgeFixture {
  const { parents = [], parentOf = {} } = fixture.groupState;
  const parts: Record<string, Record<string, unknown>> = {};
  for (const id of parents) parts[id] = { ...parts[id], parent: true };
  for (const [child, parent] of Object.entries(parentOf)) parts[child] = { ...parts[child], of: parent };
  for (const [child, parent] of Object.entries(fixture.finishedWith)) parts[child] = { ...parts[child], finishedWith: parent };
  return {
    ...fixture,
    nestings: [...fixture.nestings.filter((nesting) => !PARENTS_NESTINGS.some((each) => each.name === nesting.name)), ...PARENTS_NESTINGS],
    sessionFields: [...fixture.sessionFields, ...PARENTS_FIELDS],
    sessionData: { [PARENTS]: parts, ...fixture.sessionData },
    // Its option `ask`, declared as main hands it to the window with the settings.
    pluginsInForce: [...fixture.pluginsInForce.filter((plugin) => plugin.name !== PARENTS), { name: PARENTS, title: PARENTS_MANIFEST.title, options: PARENTS_MANIFEST.options, code: true, about: pluginAbout({ name: PARENTS, manifest: PARENTS_MANIFEST, needsYou: [], views: [] }, []) }],
  };
}

/** The groups plugin's grouping, as main tells the window of it with the parts. */
const GROUPS_GROUPING: SessionGrouping = { name: GROUPS_GROUP, plugin: GROUPS, words: 'your own groups', of: '/group', groups: '/groups' };

/**
 * The fixture with the groups plugin in force, as the app ships it, handed the groups its `groupState` arranges as its own data and its parts, as the move at the first launch hands them: so a check arranges groups as it did while they were the app's.
 * What the check gives the plugin itself, its data or its parts, wins.
 */
function withGroupsPlugin(fixture: BridgeFixture): BridgeFixture {
  const { groups = [], groupOf = {} } = fixture.groupState;
  return {
    ...fixture,
    groupings: [...fixture.groupings.filter((grouping) => grouping.name !== GROUPS_GROUP), GROUPS_GROUPING],
    pluginData: { [GROUPS]: { groups: groups.flatMap((group) => (group.repoRoot === null ? [] : [{ id: group.id, name: group.name, project: group.repoRoot }])) }, ...fixture.pluginData },
    sessionData: { [GROUPS]: Object.fromEntries(Object.entries(groupOf).map(([id, group]) => [id, { group }])), ...fixture.sessionData },
  };
}

/** The Explorer's panel type, as main reads it from the plugin's `panel.json`. */
const EXPLORER_TYPE: PluginTypeReport = {
  name: `${EXPLORER_PLUGIN}/explorer`,
  plugin: EXPLORER_PLUGIN,
  folder: 'plugins/claude-ui/explorer',
  dir: path.resolve(__dirname, '../../../bundled/plugins/claude-ui/explorer'),
  status: 'read',
  error: null,
  json: JSON.parse(readFileSync(path.resolve(__dirname, '../../../bundled/plugins/claude-ui/explorer/panel.json'), 'utf8')) as unknown,
};

/** The folder and file `asked` names on the origin: a fixture plugin's, a served plugin's, or the built window's. */
function whereOf(asked: string): [string, string] {
  if (asked.startsWith(PLUGINS_PATH)) {
    const [vendor = '', plugin = '', ...rest] = asked.slice(PLUGINS_PATH.length).split('/');
    return [FIXTURE_PLUGINS, path.join(FIXTURE_PLUGINS, vendor, plugin, withoutLoad(rest.join('/')))];
  }
  if (asked.startsWith(PLUGIN_FOLDERS_PATH)) {
    const [vendor = '', plugin = '', ...rest] = asked.slice(PLUGIN_FOLDERS_PATH.length).split('/');
    const dir = pluginFolders.get(`${vendor}/${plugin}`);
    if (dir !== undefined) return [dir, path.join(dir, withoutLoad(rest.join('/')))];
  }
  return [DIST, path.join(DIST, asked)];
}

async function serve(route: Route): Promise<void> {
  const asked = decodeURIComponent(new URL(route.request().url()).pathname);
  const [root, file] = whereOf(asked);
  const found = file.startsWith(root + path.sep) && (await stat(file).catch(() => null))?.isFile() === true;
  // A module is served as JavaScript whatever the file's own type, as the app's scheme serves a plugin's.
  await (found ? route.fulfill({ path: file, ...(file.endsWith('.js') ? { contentType: 'text/javascript; charset=utf-8' } : {}) }) : route.fulfill({ status: 404 }));
}

export const test = base.extend<{ app: App }, { installScript: string }>({

  // Bundled once per worker, straight from the source: no file on disk to go stale.
  installScript: [
    // eslint-disable-next-line no-empty-pattern -- Playwright reads a fixture's dependencies from this pattern, and this one has none
    async ({}, use) => {
      const bundle = await build({ entryPoints: [path.join(__dirname, 'install.ts')], bundle: true, write: false, format: 'iife', platform: 'browser', logLevel: 'silent' });
      await use(bundle.outputFiles[0].text);
    },
    { scope: 'worker' },
  ],

  app: async ({ page, installScript }, use) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console: ${message.text()}`);
    });
    page.on('pageerror', (error) => errors.push(`uncaught: ${error.message}`));
    await page.route(`${ORIGIN}/**`, serve);
    const mains = await PluginMains.on(page, (what) => errors.push(what));

    const load = async (html: string, overrides: Partial<BridgeFixture>): Promise<void> => {
      const pluginWindows = overrides.pluginWindows ?? [];
      // These plugins are in force in every check, as the app ships them, unless the check switches one off; the layout knows the Explorer's panel type while it is.
      const shipped = [EDITOR_WINDOW, EXPLORER_WINDOW, HISTORY_WINDOW, GROUPS_WINDOW, PARENTS_WINDOW, TABS_WINDOW].filter((plugin) => !overrides.pluginsOff?.includes(plugin.name) && !pluginWindows.some((each) => each.name === plugin.name));
      const given: BridgeFixture = { ...defaultFixture(), bundledNeedsYou: appNeedsYou(), bundledViews: bundledViews(), ...overrides, pluginWindows: [...shipped, ...pluginWindows] };
      const grouped = given.pluginWindows.some((each) => each.name === GROUPS) ? withGroupsPlugin(given) : given;
      const parented = grouped.pluginWindows.some((each) => each.name === PARENTS) ? withParentsPlugin(grouped) : grouped;
      const fixture = parented.pluginWindows.some((each) => each.name === TABS) ? withTabsPlugin(parented) : parented;
      const explorerIn = fixture.pluginWindows.some((each) => each.name === EXPLORER_PLUGIN) && !fixture.layout.plugins.types.some((type) => type.name === EXPLORER_TYPE.name);
      if (explorerIn) fixture.layout = { ...fixture.layout, plugins: { ...fixture.layout.plugins, types: [...fixture.layout.plugins.types, EXPLORER_TYPE] } };
      mains.serve(fixture.pluginMains);
      await page.addInitScript((given) => (window.__claudeUiFixture = given), fixture);
      await page.addInitScript({ content: installScript });
      await page.goto(`${ORIGIN}/${html}`);
    };
    const app: App = {
      boot: (overrides = {}) => load('index.html', overrides),
      bootPluginWindow: (self, overrides = {}) => load('plugin-window.html', { ...overrides, pluginWindowSelf: self }),
      calls: async (name) => (await page.evaluate(() => window.__claudeUiTest.calls)).filter((call) => call.name === name).map((call) => call.args),
      saved: async () => (await app.calls('setUiState')).at(-1)?.[0] as UiState | undefined,
      // Typed on `App`; untyped across into the page, where Playwright's own typing of an argument loses the pairing of an event with its arguments.
      emit: (name, ...args) =>
        page.evaluate(({ event, values }) => (window.__claudeUiTest.emit as (event: string, ...values: unknown[]) => number)(event, ...values), { event: name, values: args }),
      listOnDisk: async (sessions) => {
        await page.evaluate((listed) => {
          window.__claudeUiFixture.sessions = listed;
        }, sessions);
        expect(await app.emit('onSessionsChanged')).toBe(1);
      },
      settingsOnDisk: async (settings) => {
        // As main tells of it: the settings, and the needs-you categories and types in force too when `needsYou` changed them.
        const told = await page.evaluate((files) => {
          const test = window.__claudeUiTest;
          const before = JSON.stringify(test.readSettings().needsYouRegistry);
          window.__claudeUiFixture.settings = files;
          const view = test.readSettings();
          const toldSettings = test.emit('onSettingsChanged', view);
          if (view.needsYouRegistry !== null && JSON.stringify(view.needsYouRegistry) !== before) test.emit('onNeedsYouTypes', view.needsYouRegistry);
          return toldSettings;
        }, settings);
        expect(told).toBe(1);
      },
      hold: (name) => page.evaluate((call) => window.__claudeUiTest.hold(call), name),
      release: (name, order) => page.evaluate(([call, how]) => window.__claudeUiTest.release(call, how), [name, order] as const),
    };
    try {
      await use(app);
    } finally {
      mains.end();
    }

    // Every check also says nothing went wrong on the way: nothing thrown or logged as an error in the page, nothing the window wrote to the app's own log as one, and no call the stand-in does not model, even one the window caught and turned into a toast.
    // The log and the calls are only there to read once the window was loaded: a check can fail before it boots.
    if (page.url().startsWith(ORIGIN)) {
      for (const [level, area, message] of (await app.calls('log')) as [string, string, string][]) {
        if (level === 'error') errors.push(`log (${area}): ${message}`);
      }
      for (const name of await page.evaluate(() => window.__claudeUiTest.unmodelled)) errors.push(`unmodelled: ${name}, which the stand-in does not model (test/renderer/support/bridge.ts)`);
    }
    expect(errors, 'what went wrong in the window').toEqual([]);
  },
});

export { expect };
