import { WINDOW_API, WINDOW_API_MINOR } from '../../../shared/plugins/contract';
import type { PluginWindow } from '../../../shared/plugins/window';
import { store } from '../../state/app';
import { groupingInForce, nestingInForce } from '../../state/structure';
import { STATUS_SLICES } from '../../state/views';
import { tabOnShow } from '../../state/on-show';
import type { Asks, MakeTranscriptReader, SessionSurface, TranscriptReader } from '../contract';
import type { LeaveButton } from '../../../shared/config/settings';
import type { MenuItem } from '../../ui/menu';
import type { AppApi, HeadingAction, SessionAction, SessionActionItem, SessionMark, SessionOnShow, SessionsApi, UsageApi } from './app-api';
import { askingOf, leaveItemOf, leaveShortcut, projectsOf, sessionInfo, sessionRuns, structureOf } from './session-reads';
import { isMarkRegistered, MARK_PLACES, registerSessionMark } from './session-marks';
import { SESSION_ACTION_PLACES } from '../../rules/session-actions';
import { ID_PATTERN } from '../../../shared/panels';
import { isRegistered, registerSessionAction, type PlacedItem } from './session-actions';
import { HEADING_ACTION_PLACES, isHeadingActionRegistered, registerHeadingAction } from './heading-actions';
import type { LookKit } from './look';
import { guarded } from './guard';
import { open, registerPluginOpener, showing, shownNow, unsay, watchShown, type PluginOpenable } from './openers';
import { hold } from './registry';
import { drawerOf } from './drawer-api';
import { sessionDataOf } from './session-data';
import { pluginOptionsOf } from './plugin-options';
import { pluginNeedsYouOf } from './plugin-needs-you';
import { onContinuedFor, onDeleteFor, onFinishFor, onPromptFor, onPutBackFor, onStartedFor, startFor } from './session-life';
import { pluginDataOf } from './plugin-data';
import { widenFinishFor, widenUnfinishFor } from './finish-widening';
import { registerWindowPanel } from './window-panels';
import { mainOf } from './main-port';
import { followCheckout, followedQuestion, readCheckout } from './checkouts';
import { windowsOf, type WindowPlace } from './windows';

/** The terminal area as a plugin uses it: its drawer's asks, its transcript reader and its tabs, bringing the terminal area into view, and opening a link as its terminal does (`openLink`). */
export type TerminalArea = Pick<Asks, 'pressLeave' | 'closeTabs' | 'holdInDrawer' | 'showInDrawer' | 'hideFromDrawer' | 'releaseFromDrawer' | 'drawerFullScreenButton' | 'registerTranscriptReader' | 'showSessionTab' | 'stopTabs' | 'openNewSession' | 'openSession' | 'revealGroup' | 'revealProject' | 'showInList'> & {
  bringIntoView(): void;
  openLink(link: string, folder: string): void;
  /** A session's menu as its tab's kebab lists it. */
  sessionMenu(id: string, from: SessionSurface): MenuItem[] | null;
  /** A press on the button of a session's tab as `choice` draws it. */
  pressLeaveButton(id: string, choice: LeaveButton): void;
  /** The plugins' bars in the strip above the pane, one above the other in the order given. */
  setBars(bars: readonly { el: HTMLElement; edge: HTMLElement }[]): void;
  /** Whether the keyboard is in the terminal of the session on show. */
  typing(): boolean;
  /** Whether the app is quitting. */
  quitting(): boolean;
  /** Hold sessions `ids` for plugin `plugin`, in place of what it held. */
  holdRuns(plugin: string, ids: readonly string[]): void;
  /** Take a plugin's answer for the session a project switch selects; answers the call that gives it back. */
  returnTo(answer: (project: string) => string | null): () => void;
};

/** What the API asks of the loader: saying a plugin's problem, what a plugin loaded answered from `activate`, and the kit of the app's look, which the start-up hands it. */
interface Loader {
  problem(plugin: string, text: string | null): void;
  /** What plugin `plugin`'s `activate` answered while its code is loaded, undefined while it is not. */
  offered(plugin: string): unknown;
  look: LookKit;
  /** The window the code runs in. */
  place: WindowPlace;
}

/**
 * The full name of plugin `name`'s `action`, a `what` such as a session action, once it is checked: registered in the main window, its id written as one, its place one of `places`, and not registered already (`taken`).
 * The place is checked here, since a menu files each item by its place as it is built.
 */
function checkedAction(name: string, place: WindowPlace, what: string, action: { id: unknown; place: unknown }, places: readonly string[], taken: (full: string) => boolean): string {
  if (place.self !== 'main') throw new Error(`${name} registers a ${what} in a window of its own, which has no session menus.`);
  if (typeof action.id !== 'string' || !ID_PATTERN.test(action.id)) throw new Error(`${name} registers a ${what} ${JSON.stringify(action.id)}, which is not lowercase letters, digits, hyphens and underscores.`);
  if (typeof action.place !== 'string' || !places.includes(action.place)) throw new Error(`${name} registers the ${what} ${action.id} in ${JSON.stringify(action.place)}, which is none of ${places.join(', ')}.`);
  const full = `${name}/${action.id}`;
  if (taken(full)) throw new Error(`${name} registers the ${what} ${action.id} twice.`);
  return full;
}

/**
 * Add plugin `plugin`'s `action` to every session's menu, held for the plugin: its item asked for guarded, a throw leaving it out of that menu, and its press guarded too.
 */
function registerAction(plugin: PluginWindow, place: WindowPlace, action: SessionAction): () => void {
  const { name } = plugin;
  const full = checkedAction(name, place, 'session action', action, SESSION_ACTION_PLACES, isRegistered);
  const placedItem = placedItemOf(name, `its session action ${action.id}`);
  return hold(
    name,
    registerSessionAction({
      name: full,
      place: action.place,
      finished: action.finished === true,
      item: (session, surface) => {
        const info = sessionInfo(session.id);
        return info === null ? null : placedItem(() => action.item(info, { surface }));
      },
      ...(action.several === undefined
        ? {}
        : {
            several: (sessions, context) => {
              const infos = sessions.flatMap((session) => sessionInfo(session.id) ?? []);
              return infos.length === 0 ? null : placedItem(() => action.several?.(infos, context) ?? null);
            },
          }),
    }),
  );
}

/**
 * Draw plugin `plugin`'s `mark` on every session, held for the plugin: what it says asked for guarded, a throw leaving it out of that draw, and its press guarded too.
 */
function registerMark(plugin: PluginWindow, place: WindowPlace, mark: SessionMark): () => void {
  const { name } = plugin;
  if (place.self !== 'main') throw new Error(`${name} registers a mark in a window of its own, which draws no sessions.`);
  if (typeof mark.id !== 'string' || !plugin.marks.includes(mark.id)) throw new Error(`${name} registers a mark ${JSON.stringify(mark.id)}, which its manifest's marks does not list.`);
  const full = `${name}/${mark.id}`;
  if (isMarkRegistered(full)) throw new Error(`${name} registers the mark ${mark.id} twice.`);
  if (mark.at !== undefined && !MARK_PLACES.includes(mark.at)) throw new Error(`${name} registers the mark ${mark.id} at ${JSON.stringify(mark.at)}, which is none of ${MARK_PLACES.map((at) => `"${at}"`).join(', ')}.`);
  const where = `its mark ${mark.id}`;
  return hold(
    name,
    registerSessionMark({
      name: full,
      icon: mark.icon,
      at: mark.at ?? 'line',
      said: (id, surface) => {
        const info = sessionInfo(id);
        const said = info === null ? null : (guarded(name, where, () => mark.of(info, { surface })) ?? null);
        const press = said?.mark?.press;
        return said?.mark == null || press === undefined ? said : { ...said, mark: { ...said.mark, press: () => guarded(name, where, press) } };
      },
    }),
  );
}

/**
 * Register plugin `plugin`'s transcript reader, held for the plugin: every call the terminal area makes of it guarded, a throw answering as nothing was there.
 */
function registerView(plugin: PluginWindow, place: WindowPlace, area: TerminalArea, make: MakeTranscriptReader): () => void {
  const { name } = plugin;
  if (place.self !== 'main') throw new Error(`${name} registers a transcript reader in a window of its own, which has no terminal area.`);
  return hold(
    name,
    area.registerTranscriptReader((offered) => guardedView(name, make(offered))),
  );
}

/** Plugin `plugin`'s session `view`, each call into it guarded. */
function guardedView(name: string, view: TranscriptReader): TranscriptReader {
  const where = 'its transcript reader';
  const run = (fn: () => void): void => {
    guarded(name, where, fn);
  };
  return {
    el: view.el,
    bar: view.bar ?? null,
    entry: { icon: view.entry.icon, label: view.entry.label, listed: () => guarded(name, where, () => view.entry.listed()) ?? false },
    follow: (session) => run(() => view.follow(session)),
    forget: (session) => run(() => view.forget(session)),
    placed: (at, how) => run(() => view.placed(at, how)),
    step: (by) => guarded(name, where, () => view.step(by)) ?? false,
    openLast: () => run(() => view.openLast()),
    setLive: (live) => run(() => view.setLive(live)),
  };
}

/** An action's item as given, throwing for an `unavailable` that gives no reason, which a menu or a button could not show. */
function checkedItem(given: SessionActionItem | null, inSubmenu = false): SessionActionItem | null {
  if (given === null) return null;
  if (given.unavailable === '') throw new Error('its item is unavailable without a reason');
  if (given.submenu !== undefined && (inSubmenu || given.run !== undefined)) throw new Error(inSubmenu ? 'an item of its submenu has a submenu of its own' : 'its item has both a run and a submenu');
  const before: unknown = given.before;
  if (before !== undefined && (inSubmenu || !Array.isArray(before) || before.some((named) => typeof named !== 'string'))) throw new Error(inSubmenu ? 'an item of its submenu has a before, which only an item itself has' : 'its before is not a list of item names');
  // An item that cannot be taken is never pressed, so it needs neither.
  if (given.separator === true) return given;
  if (given.submenu === undefined && given.run === undefined && given.unavailable === undefined) throw new Error('its item has neither a run nor a submenu');
  const submenu: unknown = given.submenu;
  if (submenu !== undefined && (!Array.isArray(submenu) || submenu.some((child) => typeof child !== 'object' || child === null))) throw new Error('its submenu is not a list of items');
  for (const child of given.submenu ?? []) checkedItem(child, true);
  return given;
}

/**
 * What plugin `name` answers for an item at `where`, asked for guarded, as a menu item whose presses are guarded too, a submenu's each; null where it left it out or threw.
 */
function menuItemOf(name: string, where: string): (ask: () => SessionActionItem | null) => MenuItem | null {
  const placed = placedItemOf(name, where);
  return (ask) => placed(ask)?.item ?? null;
}

/** What plugin `name` answers for an item at `where`, as `menuItemOf` makes it, with the names of the items it goes before. */
function placedItemOf(name: string, where: string): (ask: () => SessionActionItem | null) => PlacedItem | null {
  const leaf = (given: SessionActionItem): MenuItem => {
    if (given.separator === true) return { label: '', separator: true };
    const ticked = given.checked === undefined ? {} : { checked: given.checked };
    return given.unavailable === undefined ? { label: given.label, ...ticked, onSelect: () => guarded(name, where, () => given.run?.()) } : { label: given.label, ...ticked, disabled: given.unavailable };
  };
  return (ask) => {
    const given = guarded(name, where, () => checkedItem(ask()));
    if (!given) return null;
    const before = given.before ?? [];
    if (given.submenu === undefined || given.unavailable !== undefined) return { item: leaf(given), before };
    return { item: { label: given.label, submenu: given.submenu.map(leaf) }, before };
  };
}

/** Add plugin `plugin`'s `action` to the headings' menus, as `registerAction` adds a session's, by the same checks. */
function registerHeading(plugin: PluginWindow, place: WindowPlace, action: HeadingAction): () => void {
  const { name } = plugin;
  const full = checkedAction(name, place, 'heading action', action, HEADING_ACTION_PLACES, isHeadingActionRegistered);
  const menuItem = menuItemOf(name, `its heading action ${action.id}`);
  return hold(name, registerHeadingAction({ name: full, place: action.place, item: (heading) => menuItem(() => action.item(heading)) }));
}

/** The slices of the app's store each slice of `sessions.watch` is told by. */
const SLICES = { onShow: ['sessionRuns', 'onShow'], sessions: ['sessions'], transcripts: ['transcriptsGrew'], runs: ['sessionRuns'], statuses: [...STATUS_SLICES, 'sessionRuns', 'finished'], marks: ['sessionMarks', 'sessions', 'sessionRuns', 'pluginData', 'pluginSessionData', 'scheduledTasks', 'pluginNestings', 'settings'] } as const;

/** A check that plugin `name` asks for `what` in the main window, the one that knows the sessions; it throws in a window of its own. */
function inMainOf(name: string, place: WindowPlace): (what: string) => void {
  return (what) => {
    if (place.self !== 'main') throw new Error(`${name} listens for ${what} in a window of its own, which knows no session.`);
  };
}

/** What plugin `name` hears of the sessions' life and how it widens a finish, in `app.sessions`: each listener and rule held for the plugin. */
function sessionLifeOf(name: string, place: WindowPlace): Pick<SessionsApi, 'onPrompt' | 'onFinish' | 'onContinued' | 'onDelete' | 'onStarted' | 'onPutBack' | 'widenFinish' | 'widenUnfinish'> {
  const inMain = inMainOf(name, place);
  return {
    onPrompt: (listener) => {
      inMain('a prompt');
      return onPromptFor(name, listener);
    },
    onFinish: (listener) => {
      inMain('a finish');
      return onFinishFor(name, listener);
    },
    onContinued: (listener) => {
      inMain('a session going on from another');
      return onContinuedFor(name, listener);
    },
    onDelete: (listener) => {
      inMain('a delete');
      return onDeleteFor(name, listener);
    },
    onStarted: (listener) => {
      inMain('a session started in a group');
      return onStartedFor(name, listener);
    },
    onPutBack: (listener) => {
      inMain('sessions put back');
      return onPutBackFor(name, listener);
    },
    widenFinish: (rule) => {
      inMain('a finish widened');
      return widenFinishFor(name, rule);
    },
    widenUnfinish: (rule) => {
      inMain('an unfinish widened');
      return widenUnfinishFor(name, rule);
    },
  };
}

/** How plugin `name` leaves a session, `app.sessions`: what a tab's button and a menu's leave items do and draw, and their presses, which throw in a window of its own. */
function sessionLeavesOf(name: string, area: TerminalArea, place: WindowPlace): Pick<SessionsApi, 'leaveFor' | 'closeSeveral' | 'leaveItem' | 'pressLeave'> {
  const inMain = inMainOf(name, place);
  return {
    leaveFor: (id, choice) => leaveShortcut(id, choice),
    closeSeveral: (ids) => {
      inMain('tabs closed');
      area.closeTabs(ids);
    },
    leaveItem: (id, action) => {
      const item = leaveItemOf(id, action);
      return (
        item && {
          label: item.label,
          unavailable: item.unavailable,
          forces: item.forces,
          press: () => {
            inMain('a leave item pressed');
            area.pressLeave(id, action, item.mark);
          },
        }
      );
    },
    pressLeave: (id, choice) => {
      inMain('a leave pressed');
      area.pressLeaveButton(id, choice);
    },
  };
}

/** What plugin `name` reads of the sessions, `app.sessions`: each watch held for the plugin, its listener guarded. */
function sessionsOf(name: string, area: TerminalArea, place: WindowPlace): SessionsApi {
  const inMain = inMainOf(name, place);
  return {
    ...sessionLifeOf(name, place),
    onShow: (): SessionOnShow | null => {
      const tab = tabOnShow(store.get());
      return tab ? { id: tab.session.id, cwd: tab.session.cwd, repoRoot: tab.session.repoRoot } : null;
    },
    byId: sessionInfo,
    runs: sessionRuns,
    holdRuns: (ids) => {
      inMain('sessions held');
      if (!runsHeld.has(name)) {
        runsHeld.add(name);
        hold(name, () => {
          runsHeld.delete(name);
          area.holdRuns(name, []);
        });
      }
      area.holdRuns(name, ids);
    },
    asking: askingOf,
    open: (id) => {
      inMain('a session opened');
      area.openSession(id);
    },
    ...sessionLeavesOf(name, area, place),
    menuItems: (id, surface) => {
      inMain('a session menu');
      return area.sessionMenu(id, surface);
    },
    showInList: (id) => {
      inMain('a session shown in the list');
      area.showInList(id);
    },
    watch: (slices, listener) => hold(name, store.watch([...new Set(slices.flatMap((slice) => SLICES[slice]))], () => guarded(name, 'a sessions watch', listener))),
    // The tab is brought into view as every ask that opens a session does (`leavingFullScreen` in tree.ts).
    showTab: (id) => {
      area.bringIntoView();
      area.showSessionTab(id);
    },
    stop: (ids, { close, toast }) => {
      area.stopTabs(ids, close, {
        said: toast.said,
        undo: () => {
          guarded(name, 'its stop toast’s undo', () => toast.undo());
        },
      });
    },
    start: (cwd, options = {}) => {
      if (place.self !== 'main') throw new Error(`${name} starts a session in a window of its own, which knows no session.`);
      return startFor(name, cwd, options, (folder, id) => area.openNewSession(folder, undefined, {}, id));
    },
    groupingDrawn: () => groupingInForce(store.get())?.name ?? null,
    nestingDrawn: () => nestingInForce(store.get())?.name ?? null,
    showGroup: (project, group) => {
      inMain('a group shown');
      area.revealGroup(project, group);
    },
  };
}

/** The plugins holding a let-go of the sessions they hold, one each, for as long as they are loaded. */
const runsHeld = new Set<string>();

/** The plugins' bars in the terminal area's strip, by plugin: every one shows, ordered by the plugins' names. */
const bars = new Map<string, { el: HTMLElement; edge: HTMLElement }>();
/** The plugins holding a give-back of the strip, one each, for as long as they are loaded. */
const barHeld = new Set<string>();

/**
 * Put plugin `name`'s `bar` in the terminal area's strip, in place of the one it put there before, or take its bar out with null, the other plugins' bars staying.
 * The plugin going gives it back the same way, held once however often it sets a bar.
 */
function setBarFor(name: string, place: WindowPlace, area: TerminalArea, bar: { el: HTMLElement; edge: HTMLElement } | null): void {
  if (place.self !== 'main') throw new Error(`${name} puts a bar in a window of its own, which has no terminal area.`);
  const show = (): void => area.setBars([...bars.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, each]) => each));
  bars.delete(name);
  if (bar !== null) bars.set(name, bar);
  show();
  if (bar === null || barHeld.has(name)) return;
  barHeld.add(name);
  hold(name, () => {
    barHeld.delete(name);
    bars.delete(name);
    show();
  });
}

/** Whether plugin `plugin`'s manifest says it opens things of `kind`. */
const declares = (plugin: PluginWindow, kind: PluginOpenable): boolean => (kind === 'page' ? plugin.opens?.page === true : (plugin.opens?.file.length ?? 0) > 0);

/** What plugin `name` notes in the usage record, `app.usage`: each act by its own id, written by the plugin's full name. */
function usageOf(name: string): UsageApi {
  return {
    decided: (act, ids, by) => {
      if (!ID_PATTERN.test(act)) throw new Error(`${name} notes a decision ${JSON.stringify(act)}, which is not lowercase letters, digits, hyphens and underscores.`);
      window.claudeUi.recordDecided(`${name}/${act}`, [...ids], by);
    },
  };
}

/**
 * The window API, the version this build has (`WINDOW_API`), for plugin `plugin`: every callback it is handed runs guarded, and every registration is held for the plugin, so the app takes it back when the plugin goes.
 */
export function apiFor(plugin: PluginWindow, area: TerminalArea, loader: Loader): AppApi {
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
    sessions: sessionsOf(name, area, loader.place),
    projects: projectsOf((release) => hold(name, release), call, (root) => area.revealProject(root)),
    terminalArea: {
      setBar: (bar) => setBarFor(name, loader.place, area, bar),
      typing: () => area.typing(),
      returnTo: (answer) => {
        if (loader.place.self !== 'main') throw new Error(`${name} answers where a project returns to in a window of its own, which has no terminal area.`);
        return hold(name, area.returnTo((project) => guarded(name, 'its return-to answer', () => answer(project)) ?? null));
      },
    },
    structure: structureOf((release) => hold(name, release), call),
    transcriptReader: { register: (make) => registerView(plugin, loader.place, area, make) },
    open: {
      // A press in a plugin's window of its own opens what the main window opens, as a press there would.
      open: loader.place.self === 'main' ? open : (thing) => window.claudeUi.openInMainWindow(thing),
      link: (link, folder) => area.openLink(link, folder),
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
    drawer: drawerOf(name, area),
    main: mainOf(plugin, call),
    checkouts: {
      follow: (root, question, heard) => hold(name, followCheckout(root, question, call('a checkout follower', heard))),
      read: readCheckout,
      followedQuestion,
    },
    actions: { register: (action) => registerAction(plugin, loader.place, action), registerHeading: (action) => registerHeading(plugin, loader.place, action) },
    sessionData: sessionDataOf(name, loader.place, call),
    data: pluginDataOf(name, loader.place, call),
    options: pluginOptionsOf(name, loader.place, call),
    needsYou: pluginNeedsYouOf(name, loader.place),
    usage: usageOf(name),
    marks: { register: (mark) => registerMark(plugin, loader.place, mark) },
    // Its toast's buttons run the plugin's code, so each press is guarded with its name.
    look: { ...loader.look, toast: (text, actions = []) => loader.look.toast(text, actions.map(({ label, run }) => ({ label, run: () => guarded(name, 'a toast button', run) }))) },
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
    notes: { problem: (text) => loader.problem(name, text === null ? null : `${name}: ${text}`) },
    required: (other) => {
      if (!plugin.requires.includes(other)) throw new Error(`${name} asks for ${other}, which its manifest does not require.`);
      return loader.offered(other);
    },
    quitting: () => area.quitting(),
    recommended: (other) => {
      if (!plugin.recommends.includes(other)) throw new Error(`${name} asks for ${other}, which its manifest does not recommend.`);
      return loader.offered(other) ?? null;
    },
  };
}
