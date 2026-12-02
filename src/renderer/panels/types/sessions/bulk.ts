import { cameBack } from '../../../../shared/sessions/parents';
import type { SessionSummary } from '../../../../shared/types';
import { fromMarkup, byId } from '../../../ui/dom';
import { leaveAction } from '../../../rules/claude';
import { entityKey, sessionLabel } from '../../../rules/sessions';
import { openMenu } from '../../../ui/menu';
import { store, type View } from '../../../state/app';
import { endBulk, showTicked, tickAll, tickRun, toggleTick } from '../../../state/bulk';
import { keepSessions, unkeepSessions } from '../../../state/keep';
import { leaveTab, tabWith, visibleSessions } from '../../../state/views';
import { strokeIcon } from '../../../ui/svg';
import { headingTick, tickedOnShow } from '../../../ui/ticks';
import { showToast } from '../../../ui/toast';
import { setTooltip } from '../../../ui/tooltip';
import { setUnavailable, unavailable } from '../../../ui/unavailable';
import { hostOf } from '../builtin';
import { confirmAndDelete, moveToGroupItems, setAsideFromList } from './actions';
import { container, drawnKeys, sidebarRows } from './drawn';
import './bulk.css';

/**
 * SELECTING SEVERAL (docs/architecture/session-list.md § Selecting several): the list's bulk mode, drawn — a box on every row and heading, the line under the header that says how many are ticked, with Done, and the bar at the list's foot whose acts take every ticked row on show.
 * The mode itself is the store's (`bulk`, state/bulk.ts); this draws it and answers its presses, and each act goes through the same write a session's menu makes, given every ticked key.
 */

export const bulkLine = fromMarkup(`
  <div id="bulk-line" hidden>
    <span class="bulk-title">Select</span>
    <span class="bulk-count"></span>
    <button class="bulk-hidden" type="button" hidden></button>
    <span class="bulk-showing" hidden>Showing what is ticked</span>
    <button class="bulk-back" type="button" hidden>Back</button>
    <button id="bulk-done" type="button">Done</button>
  </div>`);
export const bulkBar = fromMarkup(`
  <div id="bulk-bar" hidden>
    <button type="button" data-act="finish">Finished</button>
    <button type="button" data-act="set-aside">Set aside…</button>
    <button type="button" data-act="keep">Keep</button>
    <button type="button" data-act="move">Move to group</button>
    <button type="button" data-act="stop">Stop</button>
    <button type="button" data-act="close">Close tab</button>
    <button type="button" data-act="unfinish" data-in="finished">Unfinished</button>
    <button type="button" data-act="delete" data-in="finished">Delete…</button>
  </div>`);

const count = bulkLine.querySelector<HTMLElement>('.bulk-count')!;
const hiddenButton = bulkLine.querySelector<HTMLButtonElement>('.bulk-hidden')!;
const showing = bulkLine.querySelector<HTMLElement>('.bulk-showing')!;
const backButton = bulkLine.querySelector<HTMLButtonElement>('.bulk-back')!;
const act = (name: string): HTMLButtonElement => bulkBar.querySelector<HTMLButtonElement>(`[data-act="${name}"]`)!;

/** The tick a row's and a heading's box draws when on; a dash for a heading with some of its rows ticked. */
const TICK_ICON = strokeIcon(10, '<path d="M3.5 8.2 6.6 11.2 12.5 4.8" />', 1.8);
const SOME_ICON = strokeIcon(10, '<path d="M4 8h8" />', 1.8);

/** A box, for a row or a heading, drawn only in bulk mode (bulk.css). */
export function tickBox(): HTMLElement {
  const box = document.createElement('span');
  box.className = 'tick';
  box.setAttribute('role', 'checkbox');
  box.setAttribute('aria-checked', 'false');
  return box;
}

/** The ticked rows on show, in the order drawn (`tickedOnShow`): what the line counts and the bar acts on. */
function ticked(): string[] {
  const { bulk } = store.get();
  return bulk ? tickedOnShow(drawnKeys(), bulk.ticked) : [];
}

/** A press on a row in bulk mode: a Shift+press ticks the run from the row last pressed, any other ticks or unticks it. */
export function pressRowInBulk(key: string, shift: boolean): void {
  if (shift) tickRun(drawnKeys(), key);
  else toggleTick(key);
}

/** A press on a heading's box: every row under it ticked, or all of them unticked when every one already is. */
export function pressHeadingBox(section: HTMLElement): void {
  const { bulk } = store.get();
  if (!bulk) return;
  const keys = drawnKeys(section);
  tickAll(keys, headingTick(keys, bulk.ticked) !== 'all');
}

/** The rows under a heading, for its menu's Select sessions…, which ticks them. */
export function rowsUnder(section: HTMLElement): string[] {
  return drawnKeys(section);
}

function drawBox(box: Element | null, state: 'all' | 'some' | 'none'): void {
  if (!(box instanceof HTMLElement)) return;
  box.classList.toggle('on', state === 'all');
  box.classList.toggle('some', state === 'some');
  box.setAttribute('aria-checked', state === 'all' ? 'true' : state === 'some' ? 'mixed' : 'false');
  const markup = state === 'all' ? TICK_ICON : state === 'some' ? SOME_ICON : '';
  if (box.innerHTML !== markup) box.innerHTML = markup;
}

/** The ticked sessions the list does not draw now, in the order they were ticked, whatever hides them: a search, the view picked, the project picked; a session no longer listed, or on its way to the trash, counts for nothing. */
function tickedNotOnShow(onShow: readonly string[], view: View<'bulk' | 'sessions' | 'tabs' | 'pendingDeletes'>): SessionSummary[] {
  const shown = new Set([...onShow, ...view.pendingDeletes]);
  const listed = new Map(visibleSessions(view).map((s) => [entityKey(s), s]));
  return [...(view.bulk?.ticked ?? [])].flatMap((key) => (shown.has(key) ? [] : (listed.get(key) ?? [])));
}

setTooltip(hiddenButton, 'Ticked, but not in the list as it is now, so the bar leaves them alone: press to show every ticked session');
hiddenButton.addEventListener('click', () => showTicked(true));
setTooltip(backButton, 'Back to the list as it was, what is ticked staying ticked');
backButton.addEventListener('click', () => showTicked(false));

/** The sessions behind keys, as the list last drew them. */
const sessionsOf = (keys: readonly string[]): SessionSummary[] => keys.flatMap((key) => sidebarRows.current.get(key) ?? []);

/**
 * Bulk mode as the store has it, drawn over the list as drawn: the mode's class on the list, every box, the line's count and which acts can do something now, each act that cannot saying why (`setUnavailable`).
 * Called by its watcher and by every draw of the list, which may have drawn rows the boxes do not know yet.
 */
export function showBulk(view: View<'bulk' | 'tabs' | 'sessions' | 'pendingDeletes' | 'showingTicked' | 'finished'>): void {
  const on = view.bulk !== null;
  const showingTicked = view.showingTicked !== null;
  document.getElementById('sidebar')?.classList.toggle('filter-aside', showingTicked);
  container.classList.toggle('bulk', on);
  bulkLine.hidden = !on;
  bulkBar.hidden = !on;
  if (!view.bulk) return;
  const set = view.bulk.ticked;
  const keys = tickedOnShow(drawnKeys(), set);
  // Finished sessions are put away: for them the bar makes them unfinished or deletes them, and offers nothing that works a session, as their rows do not.
  const putAway = finishedBar(keys, view);
  for (const button of bulkBar.querySelectorAll<HTMLButtonElement>('button')) button.hidden = (button.dataset.in === 'finished') !== putAway;
  for (const row of container.querySelectorAll<HTMLElement>('.session')) drawBox(row.querySelector(':scope > .tick'), set.has(row.dataset.key ?? '') ? 'all' : 'none');
  for (const section of container.querySelectorAll<HTMLElement>('section.project, section.group, section.flat-section')) drawBox(section.querySelector(':scope > .section-heading > .tick'), headingTick(drawnKeys(section), set));
  // How many are ticked, those not on show among them, which the bar leaves alone.
  const hidden = tickedNotOnShow(keys, view);
  count.textContent = `${keys.length + hidden.length} ticked`;
  hiddenButton.hidden = hidden.length === 0 || showingTicked;
  hiddenButton.textContent = `${hidden.length} not on show`;
  showing.hidden = !showingTicked;
  backButton.hidden = !showingTicked;
  const none = keys.length === 0 ? 'Nothing is ticked' : null;
  setUnavailable(act('finish'), none ?? (keys.some((key) => finishable(key, view)) ? null : 'Every ticked session is starting'), 'Mark every ticked session finished');
  setUnavailable(act('set-aside'), none, 'Set every ticked session aside');
  setUnavailable(act('keep'), none, 'Keep every ticked session out of the review');
  setUnavailable(act('unfinish'), none, 'Make every ticked session unfinished');
  setUnavailable(act('delete'), none, 'Delete every ticked session, moving its files to the trash, once you confirm');
  const projects = new Set(sessionsOf(keys).map((s) => s.repoRoot));
  setUnavailable(act('move'), none ?? (projects.size > 1 ? 'The ticked sessions are in more than one project' : null), 'Move every ticked session to a group');
  setUnavailable(act('stop'), none ?? (keys.some((key) => stoppable(key, view)) ? null : 'None of the ticked sessions runs, or each is stopping already'), 'Stop every ticked session that runs');
  const close = keys.some((key) => tabWith(key, view)) ? 'None of the ticked sessions has a tab to close now' : 'None of the ticked sessions has a tab';
  setUnavailable(act('close'), none ?? (keys.some((key) => closable(key, view)) ? null : close), 'Close the tab of every ticked session');
}

/**
 * Whether the bar offers the acts for finished sessions: when every ticked row on show is finished, or with none ticked, every row on show; any other mix gets the ordinary acts, which the sessions not finished need.
 */
function finishedBar(ticked: readonly string[], view: View<'finished'>): boolean {
  const among = ticked.length > 0 ? ticked : drawnKeys();
  return among.length > 0 && among.every((key) => view.finished.has(key));
}

/** Whether a session's tab offers a leave item as itself, not as a force, nor unavailable: what the bar presses, so it never forces one already leaving for it (docs/architecture/session-list.md § Selecting several). */
function offers(key: string, action: 'stop' | 'close', view: View<'tabs'>): boolean {
  return view.tabs.some((tab) => tab.session.id === key && ((item) => !item.disabled && item.mark === action)(leaveAction(leaveTab(tab, view), action)));
}

const stoppable = (key: string, view: View<'tabs'> = store.get()): boolean => offers(key, 'stop', view);
const closable = (key: string, view: View<'tabs'>): boolean => offers(key, 'close', view);

/** Whether Finished can act on a session: not while a tab of it is starting, which has no claude yet to ask to leave (`finishSessions`). */
const finishable = (key: string, view: View<'tabs'>): boolean => !view.tabs.some((tab) => tab.session.id === key && tab.starting);

/** What a toast calls the ticked sessions: the one by its title, or how many. */
function named(keys: readonly string[]): string {
  const [only] = keys;
  const session = only !== undefined && keys.length === 1 ? sidebarRows.current.get(only) : undefined;
  return session ? `"${sessionLabel(session)}"` : `${keys.length} sessions`;
}

/**
 * Keep from the bar: every ticked session kept out of the review, for as long as the Review view's query says, in one write, and one toast whose Undo puts each stamp back as it was, or none (docs/architecture/session-list.md § The review).
 * Offered wherever the ticked rows on show are not all finished, to hold a session out of the review before it would come up.
 */
function keep(keys: readonly string[]): void {
  const before = new Map(keys.map((key) => [key, store.get().kept.get(key)]));
  keepSessions(keys);
  showToast(`Kept ${named(keys)} out of the review`, false, [
    {
      label: 'Undo',
      run: () => {
        unkeepSessions(keys.filter((key) => before.get(key) === undefined));
        for (const [key, at] of before) if (at !== undefined) keepSessions([key], at);
      },
    },
  ]);
}

/**
 * Run an act of the bar on the ticked rows on show, unless it is unavailable now, and untick them once it is under way, whether their rows leave the list or stay, and whether or not the act had something to do for each, as Stop for one not running; `run` calls `done` once the act goes ahead, and never when a question it asks is called off.
 * Every act unticks what it acted on, so what stays ticked is only ever what you ticked and have not acted on yet (decided 2026-11-27).
 */
function onAct(name: string, run: (keys: string[], done: () => void, button: HTMLButtonElement) => void): void {
  const button = act(name);
  button.addEventListener('click', () => {
    if (unavailable(button)) return;
    const keys = ticked();
    run(keys, () => tickAll(keys, false), button);
  });
}

onAct('finish', (keys, done) => void hostOf('sessions').finishSessions(keys, new Set(keys)).then((acted) => acted && done()));
// The dialog for every ticked session, one with its note, several without (decided 2026-11-05), each marked in one write, and the toast whose Undo puts it all back.
onAct('set-aside', (keys, done) => void setAsideFromList(keys).then((acted) => acted && done()));
onAct('keep', (keys, done) => {
  keep(keys);
  done();
});
onAct('move', (keys, done, button) => openMenu(button, moveToGroupItems(sessionsOf(keys), done)));
onAct('stop', (keys, done) => {
  for (const key of keys) if (stoppable(key)) hostOf('sessions').pressLeave(key, 'stop', 'stop');
  done();
});
onAct('close', (keys, done) => {
  hostOf('sessions').closeTabs(keys);
  done();
});
onAct('unfinish', (keys, done) => void unfinishSessions(keys).then(done));
onAct('delete', (keys, done) => void confirmAndDelete(keys, done));

/**
 * Unfinished from the bar in the finished view: every ticked session in one write, and one toast whose Undo finishes them again in one write.
 * Their rows leave the finished view, which is what the toast is for; Unfinished in a finished session's menu raises none.
 */
async function unfinishSessions(keys: readonly string[]): Promise<void> {
  const what = named(keys);
  const before = store.get().finished;
  store.set({ finished: new Map(Object.entries(await window.claudeUi.unfinish([...keys]))) });
  // A parent brings back the children finished with it, and the Undo finishes them with it again.
  const back = cameBack(keys, before, store.get().finished);
  const { parentOf } = store.get().groupState;
  const withParent = Object.fromEntries(back.flatMap((child) => (parentOf[child] === undefined ? [] : [[child, parentOf[child]]])));
  showToast(`Unfinished ${what}`, false, [
    {
      label: 'Undo',
      run: () => void window.claudeUi.finish([...keys, ...back], ...(back.length > 0 ? [withParent] : [])).then((finished) => store.set({ finished: new Map(Object.entries(finished)) })),
    },
  ]);
}

byId(bulkLine, 'bulk-done', HTMLButtonElement).addEventListener('click', endBulk);

// Esc ends bulk mode, but never a key meant for something else: one typed where text goes, a terminal's included, since claude reads Esc there, or one while a menu, a dialog, a side popover or the filter's calendar is up, which close on it themselves.
// Those listen on the document too and take no default, so what is open is asked; this listener is registered first, so a dialog is still up when it is asked.
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || event.defaultPrevented || store.get().bulk === null) return;
  const target = event.target as HTMLElement | null;
  if (target?.closest('input, textarea, select, [contenteditable], .xterm')) return;
  if (document.querySelector('.kebab-menu, .overlay:not([hidden]), .side-popover:not([hidden]), #date-custom:not([hidden])')) return;
  endBulk();
});
