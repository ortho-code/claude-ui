import { projectGoneReason, READING_SESSIONS, sessionLabel, unstartableReason } from '../../../rules/sessions';
import { store, type TabState, type View } from '../../../state/app';
import { projectGone, visibleTabs } from '../../../state/views';
import { tabOnShow } from '../../../state/on-show';
import { setUnavailable, unavailable } from '../../../ui/unavailable';
import { element, fromMarkup } from '../../../ui/dom';
import type { DrawerEntry } from '../../contract';
import { Drawer, type DrawerState } from './drawer';
import { HistoryBar } from './history/bar';
import { HistoryDock } from './history/dock';
import { HistoryView } from './history/view';
import { hostOf } from '../builtin';
import { openLink } from '../../plugins/open-link';
import { open } from '../../plugins/openers';
import { activateTab, startTab } from './terminals';
import { isOnShow, terminalOf, terminalsEl } from './tab-state';
// Its Resume, in its own actions and in the history's note.
import '../../../ui/decisive-button.css';
import './pane.css';

/**
 * The terminal area's pane: the tab on show's live terminal, its history over it or standing in for it, or the sentence that says why there is neither, with the next move it names.
 * The pane follows the store (`paneFollows`): the tabs and the tab on show, and the listing and the project on show, since its sentence depends on whether there are sessions at all and whether the project's folder is still there.
 */

const placeholder = fromMarkup(`<div id="term-placeholder" class="pane-placeholder">Pick a tab above, or a session in the sidebar, to resume it.</div>`);
terminalsEl.prepend(placeholder);
/** Whether the terminal area fills the window, as the layout last said (`areaFullScreen`). */
let areaFull = false;
/** Whether it already filled the window when the drawer went over the whole window, so the drawer coming back leaves it so. */
let areaFullBefore = false;
/** The one drawer over the terminal area (drawer.ts), which the history and the Editor are shown in; over the whole window, it puts the terminal area full screen. */
export const drawer = new Drawer((on) => {
  if (on) areaFullBefore = areaFull;
  if (on || !areaFullBefore) hostOf('claude').setFullScreen(on);
});

/** The terminal area started or stopped filling the window: stopping ends the drawer's stand over the whole window, which needs it. */
export function areaFullScreen(on: boolean): void {
  areaFull = on;
  if (!on) drawer.endFull();
}
// The active tab's history, in that drawer (history/view.ts): one view, pointed at whichever session the pane shows.
export const history = new HistoryView({
  getHistory: (id, known, generation, copy) => window.claudeUi.getHistory(id, known, generation, copy),
  toggleHistoryPin: (id, pin) => window.claudeUi.toggleHistoryPin(id, pin),
  openExternal: (url) => window.claudeUi.openExternal(url),
  // A link to a file reads a relative path from the folder of the tab on show, whose history this is, as its terminal's links do.
  openLink: (link) => {
    const tab = tabOnShow(store.get());
    if (tab) openLink(link, tab.session.cwd, (url) => open({ kind: 'url', url }));
  },
  leave: () => showHistory(false),
  open: () => openHistory(),
  place: (state) => placeHistory(state),
  toggleDock: () => {
    const ui = store.get().historyUi;
    store.set({ historyUi: { ...ui, docked: !ui.docked } });
  },
  fullScreenButton: drawer.fullScreenButton(),
});
// A press on the scrim or its rail icon gives the pane back to the live terminal, with the keys, or, standing for a cold tab, back to the pane's sentence; the Editor taking the drawer only closes the history, standing or not, keeping its place and the keys for itself.
// Listed on the drawer's rail while the tab on show has requests to show.
const historyEntry: DrawerEntry = {
  icon: 'clock',
  label: 'History',
  count: () => null,
  listed: () => history.size > 0,
  open: openHistory,
  close: (taken) => (taken ? history.close() : history.standing ? history.setStandalone(null) : showHistory(false)),
};
drawer.hold(history.el, historyEntry);
// The terminals and the history docked beside them, which the drawer covers both of: a file opened with the history docked slides in from the right rather than between claude and the history.
const stageEl = element('div', 'terminal-stage');
stageEl.append(terminalsEl, drawer.scrim, drawer.frame);
// The column the history docks in, beside the tab's terminal (history/dock.ts); a drag of its divider keeps the width for the window.
const historyDock = new HistoryDock(terminalsEl, (width) => store.set({ historyUi: { ...store.get().historyUi, width } }));

/**
 * Put the history where it stands: docked beside the tab's terminal while it is open over it and docking is picked, else in the drawer, as `state` says.
 * Closed, it goes back to the drawer, where it stays laid out out of sight, so the bar can go on measuring it.
 */
function placeHistory(state: DrawerState): void {
  if (state === 'over' && history.docked) {
    if (!historyDock.holds(history.el)) {
      history.keepingPlace(() => {
        drawer.release(history.el);
        historyDock.hold(history.el);
      });
    }
    return;
  }
  if (historyDock.holds(history.el)) {
    history.keepingPlace(() => {
      historyDock.empty();
      drawer.hold(history.el, historyEntry);
    });
  }
  drawer.set(history.el, state);
}

/** The history's part of the window's view changed: docked or not, and the docked column's width; a watcher the terminal area registers (watch.ts). */
export function historyDockFollows(view: View<'historyUi'>): void {
  historyDock.setWidth(view.historyUi.width);
  history.setDocked(view.historyUi.docked);
}
// Its bar, beside the terminal area: picking an entry on it opens the history there, from live or not.
const historyBar = new HistoryBar(
  history,
  (entry) => {
    openHistory();
    history.goTo(entry.k, entry.part);
  },
  openHistory,
);
history.onLayout = () => {
  historyBar.refresh();
  drawer.relist();
};
history.onScroll = () => historyBar.moveBand();

/** The pane, built here and placed by the terminal area (index.ts) under the tab bar: the terminals, with the history over them or docked beside them, and the history's bar beside them. */
export const paneEl = element('div');
paneEl.id = 'terminal-body';
paneEl.append(stageEl, historyBar.el);

/**
 * Ctrl+Shift+↑ / ↓, which the terminal area catches (index.ts): the previous / next request.
 * From live, ↑ opens the history at your last request and ↓ does nothing; in the history they step, and ↓ past the last request goes back to live, unless it is docked, where the terminal is in view beside it already.
 */
export function stepHistory(up: boolean): void {
  if (!history.shown) {
    if (up) historyBar.pickLast();
  } else if (!history.step(up ? -1 : 1) && !up && !history.standing && !history.docked) showHistory(false);
}

/**
 * Hand the pane to the history, or back to the live terminal.
 * Only ever on purpose — the bar, its foot arrow, Ctrl+Shift+↑ — and never from the wheel, which scrolls claude's own view: the point is to work in the session, and a scroll that turned into another mode was a surprise.
 */
function showHistory(shown: boolean): void {
  const tab = tabOnShow(store.get());
  if (history.setShown(shown) && !shown && tab) terminalOf(tab.token).term.focus();
}

/** What the pane draws from the store. */
type PaneView = View<'sessions' | 'sessionsRead' | 'activeProject' | 'tabs' | 'activeTab'>;

/** The tab on show, and whether it is cold (no claude behind it) or booting (claude on its way, nothing printed yet). */
function shownTab(view: PaneView): { activeTab: TabState | null; cold: boolean; booting: boolean } {
  const activeTab = tabOnShow(view);
  return { activeTab, cold: activeTab !== null && activeTab.terminalId === null, booting: activeTab?.booting === true };
}

/**
 * A tab whose pane stands in for its terminal: cold, not on its way, and not a failed start, whose terminal holds what claude said before it went.
 * Such a tab offers Resume and its history under the pane's sentence; any other tab's history opens over its terminal.
 */
function standsAlone(tab: TabState): boolean {
  return tab.terminalId === null && !tab.booting && !tab.startFailed;
}

/** What the pane last drew: the tab on show as it was, and the sentence it said. */
let drawnTab: TabState | null = null;
let drawnSentence: string | null = null;

function updatePlaceholder(view: PaneView): void {
  const { activeTab, cold, booting } = shownTab(view);
  // The history follows the tab from here, since every change to what the pane shows passes through this function; a tab switch shows the new tab as you left it, live or in its history.
  history.follow(activeTab?.session.id ?? null);
  // Shown for a COLD selected tab as well as for no tab at all: its terminal exists but is empty, so without this a restored session would look like a session that had nothing in it.
  // A booting tab HAS a terminal, but it is still empty: keep the pane covered rather than showing the black rectangle that the wait would otherwise be.
  // A failed start is cold and still uncovered: its terminal holds what claude said before it went, which is the explanation, and its history opens over it as a live one's does.
  const terminalShown = activeTab !== null && ((!cold && !booting) || activeTab.startFailed);
  placeholder.style.display = terminalShown ? 'none' : 'flex';
  historyBar.setLive(terminalShown);
  const sentence = paneSentence(view);
  drawnTab = activeTab;
  drawnSentence = sentence;
  // A tab on show with no claude behind it — restored, or refused a start — says so, and offers the two things to do about it: resume it, or read what it said.
  const standing = activeTab && standsAlone(activeTab) ? activeTab : null;
  if (standing) {
    const actions = document.createElement('div');
    actions.className = 'pane-actions';
    const show = document.createElement('button');
    show.type = 'button';
    show.textContent = 'Show history';
    show.addEventListener('click', openHistory);
    actions.append(...startButtons(standing), show);
    const line = document.createElement('div');
    line.textContent = sentence;
    placeholder.replaceChildren(line, actions);
  } else placeholder.textContent = sentence;
  // The history, once asked for on such a tab, stands under the same sentence; a tab that is no longer cold takes the pane back.
  if (!standing) history.setStandalone(null);
  else if (history.standing) history.setStandalone(sentence, startButtons(standing)[0]);
}

/** How the drawer stands for what a panel shows in it: over the whole pane while the tab on show stands alone, as its history does there, since no claude runs beside it; else beside the tab's claude. */
export function drawerStanding(): 'over' | 'whole' {
  const tab = tabOnShow(store.get());
  return tab && standsAlone(tab) ? 'whole' : 'over';
}

/**
 * What starts the tab on show, first the one to press: Resume, or, for a session another claude runs, a copy of it, and the start regardless.
 * The copy is a fork, which only reads the session, so it splits nothing.
 */
function startButtons(tab: TabState): HTMLButtonElement[] {
  if (!tab.elsewhere) return [resumeButton(tab)];
  const { token } = tab;
  const copy = paneButton('Start a copy', 'Start a new session that goes on from this one, and leave this one to the claude that runs it');
  copy.className = 'primary';
  copy.addEventListener('click', () => void hostOf('claude').forkSession(tab.session.id));
  const anyway = paneButton('Start anyway', 'Resume it here as well, and both claudes write their own copy of it');
  anyway.addEventListener('click', () => {
    if (isOnShow(token)) void startTab(token, { despiteElsewhere: true });
  });
  return [copy, anyway];
}

/** A button of the pane's, with what it does as its tooltip. */
function paneButton(label: string, tooltip: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  setUnavailable(button, null, tooltip);
  return button;
}

/** The session each open tab held when the pane last looked, by token, so it knows whose history to forget when a tab closes. */
let paneSessions: ReadonlyMap<string, string> = new Map();

/**
 * The tab on show changed, or changed state, or what the pane says without one changed: the pane follows.
 * Another tab starting, printing or stopping leaves it alone: a change to one tab is a new entry for that tab only.
 * A tab that closed has its history forgotten, so opening its session again starts with it closed — after the follow, which is what remembers how the tab on show was left.
 * A watcher the terminal area registers (watch.ts), and start-up's first draw, before anything is told.
 */
export function paneFollows(view: PaneView): void {
  const before = paneSessions;
  paneSessions = new Map(view.tabs.map((t) => [t.token, t.session.id]));
  if (tabOnShow(view) !== drawnTab || paneSentence(view) !== drawnSentence) updatePlaceholder(view);
  // After the follow, so a session the history has just moved to brings its own copies.
  const shown = tabOnShow(view);
  history.setCopies((shown ? view.sessions.find((s) => s.id === shown.session.id)?.supersededCopies : undefined) ?? []);
  for (const [token, id] of before) if (!paneSessions.has(token)) history.forget(id);
}

/** Resume the tab on show, as a click on it does; unavailable, with the reason, when its folder has gone. */
function resumeButton(tab: TabState): HTMLButtonElement {
  const { token } = tab;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'primary';
  button.textContent = 'Resume';
  setUnavailable(button, unstartableReason(tab.session), 'Start claude in this session again');
  button.addEventListener('click', () => {
    if (unavailable(button) || !isOnShow(token)) return;
    activateTab(token);
  });
  return button;
}

/**
 * Open the history of the tab on show: over its live terminal, or, for a tab with no claude behind it, standing under the sentence the pane says, since there is no live view to go back to.
 * Every way in comes here — the bar, its foot arrow, Ctrl+Shift+↑, a cold tab's "Show history", a tab reopening its history where it was left — so they cannot disagree about which.
 */
function openHistory(): void {
  const activeTab = tabOnShow(store.get());
  if (!activeTab) return;
  if (standsAlone(activeTab)) history.setStandalone(paneSentence(store.get()), resumeButton(activeTab));
  else showHistory(true);
}

/** Open the history of the tab on show, as every way in does, on its session's older copy `stamp`. */
export function showOlderCopy(stamp: string): void {
  openHistory();
  history.showCopy(stamp);
}

/** What the pane says when there is no live claude to show: one sentence, and the next move it names. */
function paneSentence(view: PaneView): string {
  const { activeProject } = view;
  const { activeTab, cold, booting } = shownTab(view);
  if (booting) return `Starting “${sessionLabel(activeTab!.session)}”…`;
  // A start that was REFUSED says why, in place of "click its tab to resume it" — which would be telling you to do the thing that just failed.
  if (activeTab?.failure) return activeTab.failure;
  // Four different situations reach this pane, and each has a different next move — one sentence covering all of them tells someone with no sessions to pick one, and someone with no tabs to pick a tab that isn't there.
  return cold
    ? `“${sessionLabel(activeTab!.session)}” isn’t running.`
    : !view.sessionsRead
      ? READING_SESSIONS
      : view.sessions.length === 0
      ? 'No sessions yet — start one with + New.'
      : // Nothing in a dead project can be opened or resumed, so pointing at its sessions or tabs would send you to a click that is refused.
        activeProject !== null && projectGone(activeProject, view)
        ? projectGoneReason(activeProject)
        : // visibleTabs, not tabs: a project view shows only its own, so "pick a tab above" was being offered next to an empty bar whenever the open tabs all belonged to other projects.
          visibleTabs(view).length === 0
          ? 'Pick a session in the sidebar to open it.'
          : 'Pick a tab above, or a session in the sidebar, to resume it.';
}
