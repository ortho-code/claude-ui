import { WINDOW_API, WINDOW_API_MINOR } from '../../../shared/plugins/contract';
import { sessionLabel } from '../../rules/sessions';
import type { PluginWindow } from '../../../shared/plugins/window';
import { store } from '../../state/app';
import { sessionById } from '../../state/views';
import { tabOnShow } from '../../state/on-show';
import type { Asks, DrawerEntry } from '../contract';
import type { AppApi, SessionInfo, SessionOnShow } from './app-api';
import type { LookKit } from './look';
import { guarded } from './guard';
import { open, registerPluginOpener, showing, shownNow, unsay, watchShown, type PluginOpenable } from './openers';
import { hold } from './registry';
import { registerWindowPanel } from './window-panels';
import { mainOf } from './main-port';
import { followCheckout, followedQuestion, readCheckout } from './checkouts';
import { windowsOf, type WindowPlace } from './windows';

/** The drawer over the terminal area as a plugin or the Editor uses it: its asks, and bringing the terminal area it stands in into view. */
export type Drawer = Pick<Asks, 'holdInDrawer' | 'showInDrawer' | 'hideFromDrawer' | 'releaseFromDrawer' | 'drawerFullScreenButton'> & { bringIntoView(): void };

/** What the API asks of the loader: saying a plugin's problem, what a plugin loaded answered from `activate`, and the kit of the app's look, which the start-up hands it. */
interface Loader {
  problem(plugin: string, text: string): void;
  required(plugin: string): unknown;
  look: LookKit;
  /** The window the code runs in. */
  place: WindowPlace;
}

const sessionInfo = (id: string): SessionInfo | null => {
  const session = sessionById(id);
  return session ? { id: session.id, title: sessionLabel(session), transcript: session.transcript, cwd: session.cwd, repoRoot: session.repoRoot, isRepo: session.isRepo, checkouts: session.checkouts.map(({ root, gone, at }) => ({ root, gone, at })) } : null;
};

/** The slices of the app's store each slice of `sessions.watch` is told by. */
const SLICES = { onShow: ['tabs', 'activeTab'], sessions: ['sessions'] } as const;

/** Whether plugin `plugin`'s manifest says it opens things of `kind`. */
const declares = (plugin: PluginWindow, kind: PluginOpenable): boolean => (kind === 'page' ? plugin.opens?.page === true : (plugin.opens?.file.length ?? 0) > 0);

/**
 * The window API, the version this build has (`WINDOW_API`), for plugin `plugin`: every callback it is handed runs guarded, and every registration is held for the plugin, so the app takes it back when the plugin goes.
 */
export function apiFor(plugin: PluginWindow, drawer: Drawer, loader: Loader): AppApi {
  const { name } = plugin;
  /** Whether the plugin has said a file on show, so taking it back is registered once. */
  let saidShown = false;
  const call =
    <A extends unknown[]>(where: string, fn: (...args: A) => void) =>
    (...args: A): void =>
      guarded(name, where, () => fn(...args));
  return {
    version: WINDOW_API,
    minor: WINDOW_API_MINOR,
    plugin: { name },
    sessions: {
      onShow: (): SessionOnShow | null => {
        const tab = tabOnShow(store.get());
        return tab ? { id: tab.session.id, cwd: tab.session.cwd, repoRoot: tab.session.repoRoot } : null;
      },
      byId: sessionInfo,
      watch: (slices, listener) => hold(name, store.watch([...new Set(slices.flatMap((slice) => SLICES[slice]))], call('a sessions watch', listener))),
    },
    open: {
      // A press in a plugin's window of its own opens what the main window opens, as a press there would.
      open: loader.place.self === 'main' ? open : (thing) => window.claudeUi.openInMainWindow(thing),
      register: (kind, opener) => {
        if (!declares(plugin, kind)) throw new Error(`${name} registers an opener of a ${kind}, which its manifest's opens does not name.`);
        return hold(name, registerPluginOpener(name, kind, opener));
      },
      showing: (file) => {
        showing(file, name);
        // Unsaid as the plugin goes, where it said the file on show last, so a file it no longer shows is not marked as on show.
        if (!saidShown) hold(name, () => unsay(name));
        saidShown = true;
      },
      shown: shownNow,
      watchShown: (fn) => hold(name, watchShown(call('a shown watch', fn))),
    },
    drawer: {
      hold: (el, entry) => {
        const guardedEntry: DrawerEntry = {
          icon: entry.icon,
          label: entry.label,
          count: () => guarded(name, 'its drawer entry', () => entry.count()) ?? null,
          ...(entry.listed ? { listed: () => guarded(name, 'its drawer entry', () => entry.listed?.() ?? true) ?? false } : {}),
          open: call('its drawer entry', () => entry.open()),
          close: call('its drawer entry', (taken: boolean) => entry.close(taken)),
        };
        drawer.holdInDrawer(el, guardedEntry);
        return hold(name, () => drawer.releaseFromDrawer(el));
      },
      show: (el) => drawer.showInDrawer(el),
      hide: (el) => drawer.hideFromDrawer(el),
      fullScreenButton: () => drawer.drawerFullScreenButton(),
      bringIntoView: () => drawer.bringIntoView(),
    },
    main: mainOf(plugin, call),
    checkouts: {
      follow: (root, question, heard) => hold(name, followCheckout(root, question, call('a checkout follower', heard))),
      read: readCheckout,
      followedQuestion,
    },
    look: loader.look,
    windows: windowsOf(name, loader.place, call),
    pages: { frame: (session, url) => window.claudeUi.pageFrame(session, url) },
    panels: {
      register: (type, panel) => {
        if (loader.place.self !== 'main') throw new Error(`${name} registers a panel type in a window of its own, which has no panels.`);
        const full = `${name}/${type}`;
        if (!plugin.panelTypes.includes(full)) throw new Error(`${name} registers a panel type ${type}, which its manifest's panels does not list.`);
        return hold(name, registerWindowPanel(full, panel));
      },
    },
    notes: { problem: (text) => loader.problem(name, `${name}: ${text}`) },
    required: (other) => {
      if (!plugin.requires.includes(other)) throw new Error(`${name} asks for ${other}, which its manifest does not require.`);
      return loader.required(other);
    },
  };
}
