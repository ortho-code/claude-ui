import type { TranscriptReader, TranscriptReaderHow, TranscriptReaderWhere } from '@ortho-code/claude-ui-plugin-kit/app';
import { projectGoneReason, READING_SESSIONS, sessionLabel, unstartableReason } from '../../../rules/sessions';
import { store, type SessionRun, type View } from '../../../state/app';
import { projectGone, visibleRuns } from '../../../state/views';
import { tabOnShow } from '../../../state/on-show';
import { setUnavailable, unavailable } from '../../../ui/unavailable';
import { element, fromMarkup } from '../../../ui/dom';
import { Drawer } from './drawer';
import { offerPlace, transcriptReader } from './transcript-reader';
import { hostOf } from '../builtin';
import { activateTab, fitRunningTerminals, startTab } from './terminals';
import { isOnShow, terminalOf, terminalsEl } from './session-runs';
// Its Resume, in its own actions and in the transcript reader's note.
import '../../../ui/decisive-button.css';
import './pane.css';

/**
 * The terminal area's pane: the tab on show's live terminal, the transcript reader over it or standing in for it (transcript-reader.ts), or the sentence that says why there is neither, with the next move it names.
 * The pane follows the store (`paneFollows`): the tabs and the tab on show, and the listing and the project on show, since its sentence depends on whether there are sessions at all and whether the project's folder is still there.
 */

const placeholder = fromMarkup(`<div id="term-placeholder" class="pane-placeholder">Pick a tab above, or a session in the sidebar, to resume it.</div>`);
terminalsEl.prepend(placeholder);
/** Whether the terminal area fills the window, as the layout last said (`areaFullScreen`). */
let areaFull = false;
/** Whether it already filled the window when the drawer went over the whole window, so the drawer coming back leaves it so. */
let areaFullBefore = false;
/** The one drawer over the terminal area (drawer.ts), which the transcript reader and the Editor are shown in; over the whole window, it puts the terminal area full screen. */
export const drawer = new Drawer((on) => {
  if (on) areaFullBefore = areaFull;
  if (on || !areaFullBefore) hostOf('claude').setFullScreen(on);
});

/** The terminal area started or stopped filling the window: stopping ends the drawer's stand over the whole window, which needs it. */
export function areaFullScreen(on: boolean): void {
  areaFull = on;
  if (!on) drawer.endFull();
}
// The terminals, with the drawer over them.
const stageEl = element('div', 'terminal-stage');
stageEl.append(terminalsEl, drawer.scrim, drawer.frame);

/** The pane, built here and placed by the terminal area (index.ts) under the tab bar: the terminals, with the transcript reader over them, and its bar beside them. */
export const paneEl = element('div');
paneEl.id = 'terminal-body';
paneEl.append(stageEl);

/**
 * Hold the transcript reader `view` in the drawer, listed on its rail, with its bar beside the terminals, or let go of `gone`.
 * A press on the scrim or its rail icon gives the pane back to the live terminal, with the keys, or, standing for a cold tab, back to the pane's sentence; the Editor taking the drawer only closes it, standing or not, keeping its place and the keys for itself.
 */
function placeReader(view: TranscriptReader | null, gone: TranscriptReader | null): void {
  readerAt = 'closed';
  if (gone) {
    drawer.release(gone.el);
    gone.bar?.remove();
  }
  if (view) {
    drawer.hold(view.el, {
      icon: view.entry.icon,
      label: view.entry.label,
      count: () => null,
      listed: () => view.entry.listed(),
      open: openReader,
      close: (taken) => (taken ? placeReaderAt('closed', { taken: true }) : leaveReader()),
    });
    if (view.bar) paneEl.append(view.bar);
  }
  // A bar that came or went changes the terminals' width, and those out of sight are fitted only when shown otherwise.
  if (view?.bar || gone?.bar) fitRunningTerminals();
  // The pane draws again, so a cold tab offers what came, or no longer what went.
  drawnTab = null;
  updatePlaceholder(store.get());
}

/**
 * Ctrl+Shift+↑ / ↓, which the terminal area catches (index.ts) while a transcript reader is registered: the previous / next place in it.
 * From live, ↑ opens it at the last and ↓ does nothing; in it they step, and ↓ past the last goes back to live.
 */
export function stepReader(view: TranscriptReader, up: boolean): void {
  if (readerAt === 'closed') {
    if (up) view.openLast();
  } else if (!view.step(up ? -1 : 1) && !up && readerAt === 'drawer') leaveReader();
}

/** Where the transcript reader stands, for the tab on show. */
let readerAt: TranscriptReaderWhere = 'closed';

/**
 * Put the transcript reader where it stands, in the drawer or out of it, and tell it.
 * Only ever on purpose — the bar, its foot arrow, Ctrl+Shift+↑ — and never from the wheel, which scrolls claude's own view: the point is to work in the session, and a scroll that turned into another mode was a surprise.
 */
function placeReaderAt(where: TranscriptReaderWhere, how?: TranscriptReaderHow): void {
  const view = transcriptReader();
  if (!view) return;
  readerAt = where;
  drawer.set(view.el, where === 'drawer' ? 'over' : where);
  view.placed(where, how);
}

/** Close the transcript reader: over a live tab the keys go back to its terminal, over a cold tab's pane its sentence comes back. */
function leaveReader(): void {
  const was = readerAt;
  if (was === 'closed') return;
  placeReaderAt('closed');
  const tab = tabOnShow(store.get());
  if (was === 'drawer' && tab) terminalOf(tab.token).term.focus();
}

/** What the pane draws from the store. */
type PaneView = View<'sessions' | 'sessionsRead' | 'activeProject' | 'sessionRuns' | 'onShow'>;

/** The tab on show, and whether it is cold (no claude behind it) or booting (claude on its way, nothing printed yet). */
function shownTab(view: PaneView): { activeTab: SessionRun | null; cold: boolean; booting: boolean } {
  const activeTab = tabOnShow(view);
  return { activeTab, cold: activeTab !== null && activeTab.terminalId === null, booting: activeTab?.booting === true };
}

/**
 * A tab whose pane stands in for its terminal: cold, not on its way, and not a failed start, whose terminal holds what claude said before it went.
 * Such a tab offers Resume and its transcript reader under the pane's sentence; any other tab's transcript reader opens over its terminal.
 */
function standsAlone(tab: SessionRun): boolean {
  return tab.terminalId === null && !tab.booting && !tab.startFailed;
}

/** What the pane last drew: the tab on show as it was, and the sentence it said. */
let drawnTab: SessionRun | null = null;
let drawnSentence: string | null = null;

function updatePlaceholder(view: PaneView): void {
  const { activeTab, cold, booting } = shownTab(view);
  const readerNow = transcriptReader();
  // The transcript reader follows the tab from here, since every change to what the pane shows passes through this function; a tab switch shows the new tab as you left it, live or in its view.
  readerNow?.follow(activeTab?.session.id ?? null);
  // Shown for a COLD selected tab as well as for no tab at all: its terminal exists but is empty, so without this a restored session would look like a session that had nothing in it.
  // A booting tab HAS a terminal, but it is still empty: keep the pane covered rather than showing the black rectangle that the wait would otherwise be.
  // A failed start is cold and still uncovered: its terminal holds what claude said before it went, which is the explanation, and its transcript reader opens over it as a live one's does.
  const terminalShown = activeTab !== null && ((!cold && !booting) || activeTab.startFailed);
  placeholder.style.display = terminalShown ? 'none' : 'flex';
  readerNow?.setLive(terminalShown);
  const sentence = paneSentence(view);
  drawnTab = activeTab;
  drawnSentence = sentence;
  // A tab on show with no claude behind it — restored, or refused a start — says so, and offers the two things to do about it: resume it, or read what it said, where a transcript reader is registered.
  const standing = activeTab && standsAlone(activeTab) ? activeTab : null;
  if (standing) {
    const actions = document.createElement('div');
    actions.className = 'pane-actions';
    actions.append(...startButtons(standing));
    if (readerNow) {
      const show = document.createElement('button');
      show.type = 'button';
      show.textContent = `Show ${readerNow.entry.label.toLowerCase()}`;
      show.addEventListener('click', openReader);
      actions.append(show);
    }
    const line = document.createElement('div');
    line.textContent = sentence;
    placeholder.replaceChildren(line, actions);
  } else placeholder.textContent = sentence;
  // The transcript reader, once asked for on such a tab, stands under the same sentence; a tab that is no longer cold takes the pane back.
  if (!standing) {
    if (readerAt === 'whole') placeReaderAt('closed');
  } else if (readerAt === 'whole') placeReaderAt('whole', { sentence, start: startButtons(standing)[0]! });
}

/** How the drawer stands for what a panel shows in it: over the whole pane while the tab on show stands alone, as the transcript reader does there, since no claude runs beside it; else beside the tab's claude. */
export function drawerStanding(): 'over' | 'whole' {
  const tab = tabOnShow(store.get());
  return tab && standsAlone(tab) ? 'whole' : 'over';
}

/**
 * What starts the tab on show, first the one to press: Resume, or, for a session another claude runs, a copy of it, and the start regardless.
 * The copy is a fork, which only reads the session, so it splits nothing.
 */
function startButtons(tab: SessionRun): HTMLButtonElement[] {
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

/** The session each open tab held when the pane last looked, by token, so it knows which the transcript reader is to forget when a tab closes. */
let paneSessions: ReadonlyMap<string, string> = new Map();

/**
 * The tab on show changed, or changed state, or what the pane says without one changed: the pane follows.
 * Another tab starting, printing or stopping leaves it alone: a change to one tab is a new entry for that tab only.
 * A tab that closed is forgotten by the transcript reader, so opening its session again starts with it closed — after the follow, which is what remembers how the tab on show was left.
 * A watcher the terminal area registers (watch.ts), and start-up's first draw, before anything is told.
 */
export function paneFollows(view: PaneView): void {
  const before = paneSessions;
  paneSessions = new Map(view.sessionRuns.map((t) => [t.token, t.session.id]));
  if (tabOnShow(view) !== drawnTab || paneSentence(view) !== drawnSentence) updatePlaceholder(view);
  const readerNow = transcriptReader();
  for (const [token, id] of before) if (!paneSessions.has(token)) readerNow?.forget(id);
}

/** Resume the tab on show, as a click on it does; unavailable, with the reason, when its folder has gone. */
function resumeButton(tab: SessionRun): HTMLButtonElement {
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
 * Open the transcript reader on the tab on show: over its live terminal, or, for a tab with no claude behind it, standing under the sentence the pane says, since there is no live view to go back to.
 * Every way in comes here — the bar, its foot arrow, Ctrl+Shift+↑, a cold tab's "Show history", the drawer's rail, an older copy's mark, a tab reopening it where it was left — so they cannot disagree about which.
 */
function openReader(): void {
  const activeTab = tabOnShow(store.get());
  const view = transcriptReader();
  if (!activeTab || !view) return;
  if (standsAlone(activeTab)) placeReaderAt('whole', { sentence: paneSentence(store.get()), start: startButtons(activeTab)[0]! });
  else if (readerAt !== 'drawer') placeReaderAt('drawer');
}

offerPlace(
  {
    open: openReader,
    leave: leaveReader,
    relist: () => drawer.relist(),
    fullScreenButton: drawer.fullScreenButton(),
  },
  placeReader,
);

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
        : // visibleRuns, not every run: a project view shows only its own, so "pick a tab above" was being offered next to an empty bar whenever the open tabs all belonged to other projects.
          visibleRuns(view).length === 0
          ? 'Pick a session in the sidebar to open it.'
          : 'Pick a tab above, or a session in the sidebar, to resume it.';
}
