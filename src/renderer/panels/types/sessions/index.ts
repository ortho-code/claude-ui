import { element, fromMarkup } from '../../../ui/dom';
import { openSettings } from '../../../dialogs/settings/settings';
import { store, type View } from '../../../state/app';
import { projName, switcherModel } from '../../../state/views';
import { projectGoneReason } from '../../../rules/sessions';
import { openMenu, type MenuItem } from '../../../ui/menu';
import { setUnavailable, unavailable } from '../../../ui/unavailable';
import { chevronIcon, strokeIcon } from '../../../ui/svg';
import type { NudgeStatus } from '../../../status/rollup';
import { builtinType, hostOf, tellRail } from '../builtin';
import './index.css';
import { switcherEl } from './switcher';
import { filterStatus, queryRow } from './filter';
import { queryProblemList } from './query-problems';
import { collapseToggle } from './folding';
import { container, type ProjectFacts } from './drawn';
import { newSessionItems } from './controls';
import { loadingEl } from './read';
import { bulkBar, bulkLine } from './bulk';
import { listRow, listRowEnd, listRowStart, VIEWS_OPTION, viewsMounted } from './view-menu';
import { viewCardToggle } from './view-card';
import { viewIdNow } from '../../../../shared/views/moved';

/**
 * THE SIDEBAR as a panel type: the project switcher and the header's actions over the filter panel and the session list.
 * One element for the run: built once, parked until the layout places it, and put back by every mount (`builtinType`), so a layout change that remounts its entry keeps its scroll, its folds and what is typed in its search.
 * Each part builds its own markup as it loads — the switcher (switcher.ts), the filter (filter.ts), the list (drawn.ts, with its collapse-all from folding.ts and its loading bar from read.ts) — and this module puts them together, with the header's Settings and + New, which are the type's own.
 */

// The header's two actions that are the type's own.
const settingsToggle = fromMarkup(`<button id="settings-toggle" class="icon-btn large" data-tooltip="Settings" aria-label="Settings" aria-haspopup="dialog"></button>`, HTMLButtonElement);
// + New and its ▾, one split button: + New starts in the project on show, or asks for a folder in All, and the ▾ lists the ways to start there and another folder.
const newButton = fromMarkup(`<button id="new-session">+ New</button>`, HTMLButtonElement);
const newCaret = fromMarkup(`<button id="new-session-caret" aria-label="New session options" data-tooltip="New session options">${chevronIcon('down', 9)}</button>`, HTMLButtonElement);
const newSplit = element('div', 'split-button new-split');
newSplit.append(newButton, newCaret);

const actions = element('div', 'header-actions');
actions.append(settingsToggle, newSplit);
const header = element('header');
header.append(switcherEl, actions);
// Collapse-all is the list's, so it sits at the end of the list's row, after the view menu; the header keeps its room for the switcher, and the full-screen button its corner, as on every panel.
listRowEnd.append(collapseToggle);
// The view card's button beside the view menu, since it is about the view the menu names.
listRowStart.append(viewCardToggle);
const sidebar = element('aside');
sidebar.id = 'sidebar';
// The query on a row of its own under the list's, always on screen, with what does not read in it under it; the filters its toggle opens stand beside the list, outside the sidebar.
sidebar.append(header, listRow, queryRow, queryProblemList, bulkLine, filterStatus, loadingEl, container, bulkBar);
document.getElementById('parked')!.append(sidebar);

export const sessionsType = builtinType('sessions', sidebar, 'Sessions', 'sessions', { fullScreenSlot: actions, buttonSize: 'large' }, () => railStatus(store.get()), { options: [VIEWS_OPTION], mounted: viewsMounted, viewNow: viewIdNow });

/**
 * What the sidebar's rail icon says while it is folded or behind another panel: waiting while any session anywhere waits for you, else needs while one is marked as needing you, by every project's roll-up (`switcherModel`).
 * Every project, the one on show included, where the switcher's title leaves that one out: folded, the sidebar shows no project, so its icon answers whether anything anywhere wants you (decided 2026-11-08).
 */
function railStatus(view: View<'sessions' | 'statuses' | 'acked' | 'needsYou' | 'setAside' | 'pluginSessionData' | 'pluginHolds' | 'finished' | 'pendingDeletes' | 'projectNames' | 'projectOrder' | 'tabs' | 'settings' | 'needsYouTypes'>): NudgeStatus {
  return switcherModel(view).all.badge;
}

/** The rail icon follows the sessions and their statuses: a watcher the sidebar registers (watch.ts). */
export function railStatusFollowsSessions(view: View<'sessions' | 'statuses' | 'acked' | 'needsYou' | 'setAside' | 'pluginSessionData' | 'pluginHolds' | 'finished' | 'pendingDeletes' | 'projectNames' | 'projectOrder' | 'tabs' | 'settings' | 'needsYouTypes'>): void {
  tellRail(hostOf('sessions'), railStatus(view));
}

// Settings as two sliders, each with its knob.
const settingsIcon = (size: number): string =>
  strokeIcon(size, '<path d="M2 4.6h8.1M13.1 4.6h.9M2 11.4h2.9M7.9 11.4h6.1" /><circle cx="11.7" cy="4.6" r="1.6" /><circle cx="6.4" cy="11.4" r="1.6" />');

// A header button shows what it opened as open, from the press until that closes: the folder picker, which is no element of the window, or the Settings dialog, which no markup ties to the button.
// `.active` is the look index.css gives an open header button, as the filter's panel gives its own.
async function heldOpen(button: HTMLElement, open: () => Promise<void>): Promise<void> {
  button.classList.add('active');
  try {
    await open();
  } finally {
    button.classList.remove('active');
  }
}

async function pickFolderAndOpen(): Promise<void> {
  const dir = await window.claudeUi.pickFolder();
  if (dir) void hostOf('sessions').openNewSession(dir);
}
/** What + New reads: the project on show, and the switcher's projects, which say what its folder allows. */
type NewSessionView = Parameters<typeof switcherModel>[0] & View<'activeProject'>;

/** The project + New starts in, the one on show, with what its folder allows by the switcher's count of it; null in All. */
function newSessionTarget(view: NewSessionView): { repoRoot: string; facts: ProjectFacts | undefined } | null {
  const repoRoot = view.activeProject;
  if (repoRoot === null) return null;
  const project = switcherModel(view).projects.find((p) => p.repoRoot === repoRoot);
  return { repoRoot, facts: project && { isRepo: project.isRepo, goneReason: project.rootExists ? null : projectGoneReason(repoRoot) } };
}

newButton.addEventListener('click', () => {
  if (unavailable(newButton)) return; // aria-disabled still delivers the click, which is the trade for a tooltip that works
  const target = newSessionTarget(store.get());
  if (target) void hostOf('sessions').openNewSession(target.repoRoot);
  else void heldOpen(newButton, pickFolderAndOpen);
});
newCaret.addEventListener('click', () => {
  const target = newSessionTarget(store.get());
  const another: MenuItem = { label: 'In another folder…', onSelect: () => void heldOpen(newButton, pickFolderAndOpen) };
  openMenu(newCaret, target ? [...newSessionItems(target.repoRoot, target.facts), { label: '', separator: true }, another] : [another]);
});

/** + New names the project it starts in, or says why nothing can start there while its folder is gone; in All it asks for a folder: a repaint the sidebar registers (watch.ts). */
export function newButtonFollows(view: NewSessionView): void {
  const target = newSessionTarget(view);
  setUnavailable(newButton, target?.facts?.goneReason ?? null, target ? `New session in ${projName(target.repoRoot, view)}` : 'New session in a folder…');
}
// The Settings icon comes from here too, rather than inline in the sidebar's markup, so it is drawn through the same helper as the rest.
settingsToggle.innerHTML = settingsIcon(14);
settingsToggle.addEventListener('click', () => void heldOpen(settingsToggle, openSettings));
