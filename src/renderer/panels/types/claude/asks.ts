import type { SessionSummary } from '../../../../shared/types';
import { promptText } from '../../../dialogs/dialogs';
import { cameBack } from '../../../../shared/sessions/parents';
import { entityKey, sessionLabel, unstartableReason } from '../../../rules/sessions';
import { newSession } from '../../../dialogs/new-session';
import { store } from '../../../state/app';
import { carryOver, moveSessionToGroup } from '../../../state/groups';
import { tellContinued, tellStarted } from '../../plugins/session-life';
import { projName, sessionById, tabWith } from '../../../state/views';
import { tabOnShow } from '../../../state/on-show';
import { showToast } from '../../../ui/toast';
import { hostOf } from '../builtin';
import type { Asks } from '../../contract';
import { closeTabs, finishSessions, finishWork, pressLeave, stopTabs } from './closing';
import { drawer, drawerStanding } from './pane';
import { registerTranscriptReader } from './transcript-reader';
import { activateTab, buildTab, createTab, startTab, switchWorkspaceTerminal } from './terminals';
import { persistOpenTabs } from './open-tabs';
import { terminalOf, type TabLaunch } from './tab-state';
import { groupingInForce } from '../../../state/structure';

/**
 * The terminal area's answers to the asks every panel can make (`Asks`): open a session, start a new one, a worktree one or a fork, stop one, finish one with its tabs, and follow the project chosen.
 * renderer.ts hands them to the tree with the sidebar's (sessions/asks.ts), and every panel's host carries them as they are.
 */

/** Show the project a session is in: All stays All, and any other project gives way to the session's, so its tab is in the tab bar. */
function showProjectOf(repoRoot: string): void {
  const { activeProject } = store.get();
  if (activeProject !== null && activeProject !== repoRoot) hostOf('claude').selectProject(repoRoot);
}

/**
 * Go to a session, from wherever it is asked: its project (`showProjectOf`), then its tab; the list is left where it stands (docs/decisions/0308-opening-a-session-shows-its-project-and-leaves-the-list.md).
 * Settles as its open does, once a start it made has ended.
 */
export function jumpToSession(session: SessionSummary, launch: Pick<TabLaunch, 'prompt'> = {}): Promise<void> {
  showProjectOf(session.repoRoot);
  return openSession(session, launch);
}

/**
 * Open a session's tab, starting it when it is not running.
 * A first prompt is for a session that is NOT running, which starts with it — a resumed one included; one that is running is only brought into view, since typing into a live session is never the app's to do.
 * Settles once a start it made has ended; a cold tab whose folder is gone is selected, saying why, and not started.
 */
async function openSession(session: SessionSummary, launch: Pick<TabLaunch, 'prompt'> = {}): Promise<void> {
  const existing = tabWith(session.id);
  if (existing) {
    if (existing.terminalId === null && (launch.prompt || unstartableReason(existing.session) === null)) {
      activateTab(existing.token, false);
      await startTab(existing.token, launch);
      return;
    }
    activateTab(existing.token);
    return;
  }
  await createTab(session, launch);
}

/**
 * Show a session's tab, and a session with no tab gets one that is not started, as one restored at launch is; one whose folder is gone gets one all the same, since what it is shown for, such as its transcript, needs no claude.
 */
function showSessionTab(session: SessionSummary): void {
  showProjectOf(session.repoRoot);
  const token = tabWith(session.id)?.token ?? buildTab(session);
  activateTab(token, false);
  persistOpenTabs();
}

/** File a new session in group `groupId` of the grouping drawn: your own groups the app writes, a plugin's grouping its plugin files, told before the tab is made; one drawing no groups files nothing. */
async function fileInGroup(session: SessionSummary, groupId: string): Promise<void> {
  const grouping = groupingInForce(store.get());
  if (grouping === 'app') await moveSessionToGroup(session, groupId);
  else if (grouping !== null) tellStarted(entityKey(session), { grouping: grouping.name, group: groupId });
}

/**
 * What every new session does once it is made — a fresh one, a worktree one and a fork alike: filed in its group, when it has one; its project on show (`showProjectOf`); and its tab.
 * Filed BEFORE the tab exists, so the row's first paint is already inside the group.
 * An ordinary membership write: the id is the session's real one, so there is nothing to correct afterwards.
 */
async function startNew(session: SessionSummary, groupId: string | undefined, launch: TabLaunch): Promise<void> {
  if (groupId) await fileInGroup(session, groupId);
  showProjectOf(session.repoRoot);
  await createTab(session, launch);
}

// Start a brand-new claude session in `cwd`, under an id this app mints; the sidebar row is that same session, filled in once claude writes its transcript.
// A panel's row starting one passes a name and a first prompt, and mints the id itself, so it can remember the session before the tab exists.
async function openNewSession(cwd: string, joinGroupId?: string, launch: Pick<TabLaunch, 'name' | 'prompt'> = {}, id: string = crypto.randomUUID()): Promise<void> {
  const session = newSession(id, { cwd, repoRoot: cwd, title: launch.name ?? '' });
  await startNew(session, joinGroupId, { name: launch.name || undefined, prompt: launch.prompt || undefined });
}

/** Go to a session by its id (`jumpToSession`), as `openAsked` opens it; an id the app has no session for, which a panel's row may name, says so instead. */
function openLinkedSession(id: string, launch: Pick<TabLaunch, 'prompt'> = {}): void {
  const session = sessionById(id);
  if (!session) {
    showToast('That session is not in the app.');
    return;
  }
  openAsked(session, () => jumpToSession(session, launch));
}

/**
 * The one rule for opening a session (`openSession`): one whose folder is gone says why in a toast and opens nothing, a finished one is reopened (`reopen`), and any other is opened by `open`.
 * `open` settles once a start it made has ended.
 */
function openAsked(session: SessionSummary, open: () => Promise<void>): void {
  const reason = unstartableReason(session);
  if (reason) showToast(reason);
  else if (store.get().finished.has(entityKey(session))) void reopen(session, open);
  else void open();
}

/**
 * A finished session made unfinished in one write and then opened, with a toast saying so whose Undo finishes it again.
 * A finish skips a tab whose claude is still starting, so the Undo waits for a start the open made to end first.
 */
async function reopen(session: SessionSummary, open: () => Promise<void>): Promise<void> {
  const key = entityKey(session);
  const before = store.get().finished;
  store.set({ finished: new Map(Object.entries(await window.claudeUi.unfinish([key]))) });
  // A parent brings back the children finished with it, and the Undo finishes them with it again.
  const back = cameBack([key], before, store.get().finished);
  const started = open();
  showToast(`Reopened "${sessionLabel(session)}"; it is no longer finished`, false, [
    { label: 'Undo', run: () => void started.then(() => finishSessions([key, ...back], [], Object.fromEntries(back.map((child) => [child, key])))) },
  ]);
}

// Start a new session in a fresh git worktree of `repoRoot`: `claude -w [name]`.
// Prompts for an optional name (blank -> claude auto-names).
// As for every new session, the tab carries the session's real id from the start; the worktree badge is the only optimistic part, and it reconciles on the next refresh.
async function openWorktreeSession(repoRoot: string, joinGroupId?: string): Promise<void> {
  // claude's `-w` name must be a slug (letters/digits/dots/underscores/dashes); turn the free-text label into one.
  // A blank slug means auto-name, which can't collide.
  const slugify = (value: string): string => value.trim().replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  const label = await promptText(
    'New worktree session',
    `Worktree of "${projName(repoRoot, store.get())}"`,
    '',
    'Create',
    // Validate in the dialog so a duplicate name is caught without closing it — claude -w would otherwise silently switch to the existing worktree instead of creating one.
    async (value) => {
      const s = slugify(value);
      return s && (await window.claudeUi.worktreeExists(repoRoot, s))
        ? `A worktree named "${s}" already exists in this project.`
        : null;
    },
  );
  if (label === null) return;
  const friendly = label.trim();
  // Pass the label as `--name` so the session still displays what was typed.
  const slug = slugify(friendly);
  const session = newSession(crypto.randomUUID(), {
    cwd: repoRoot,
    repoRoot,
    isRepo: true,
    // Show the worktree badge right away (optimistic); it reconciles to the real name on refresh.
    worktree: slug || 'new worktree',
    // The name you typed becomes the title (it's also what --name sets); the badge already says it's a worktree, so no prefix.
    title: friendly,
  });
  await startNew(session, joinGroupId, { name: friendly || undefined, worktree: slug });
}

// Fork an existing session: `claude --session-id <new> --resume <parent> --fork-session` copies its transcript into a new session in the same cwd.
// The fork's id is minted here like any other new session — claude honours it even while resuming — so the fork is a row of its own from the first paint, not one that arrives later.
async function forkSession(parent: SessionSummary): Promise<void> {
  // Forks copy the parent's title, so offer a fresh name up front (via claude's --name).
  // Cancel aborts the fork; keeping/clearing the field just inherits the parent title.
  // The field starts with the name Claude gave the parent and nothing else, so what the window calls an unnamed session, its first prompt, is never handed to claude as a name.
  const name = await promptText('Create fork', `Fork from "${sessionLabel(parent)}"`, parent.title, 'Fork');
  if (name === null) return;
  const trimmed = name.trim();
  const session = newSession(crypto.randomUUID(), {
    cwd: parent.cwd,
    repoRoot: parent.repoRoot,
    isRepo: parent.isRepo,
    worktree: parent.worktree,
    title: trimmed || parent.title,
    // It carries its parent's conversation, so it has been asked what its parent was.
    firstMessage: parent.firstMessage,
    // Mark it a family member right away (we know its parent is a sibling), so the row shows the sibling mark immediately instead of waiting for claude to write the transcript.
    // It reconciles to the real row once that file lands and grouping runs on the next refresh.
    isSibling: true,
    siblingIds: [parent.id],
  });
  // A fork continues the work of the session it came from, so it is filed where that one is, its group and piece of work, before its tab is made — so it shows there immediately, like a new session started from the group's "+".
  await carryOver(entityKey(parent), entityKey(session));
  tellContinued(entityKey(parent), entityKey(session), 'fork');
  await startNew(session, undefined, { resumeFrom: parent.id, fork: true, name: trimmed || undefined });
}

/** The asks the terminal area answers. */
export const claudeAnswers: Pick<Asks, 'openSession' | 'registerTranscriptReader' | 'showSessionTab' | 'openNewSession' | 'openWorktreeSession' | 'forkSession' | 'pressLeave' | 'finishSessions' | 'closeTabs' | 'stopTabs' | 'showProject' | 'holdInDrawer' | 'showInDrawer' | 'hideFromDrawer' | 'releaseFromDrawer' | 'drawerFullScreenButton'> = {
  openSession: (id, prompt) => openLinkedSession(id, { prompt }),
  registerTranscriptReader,
  showSessionTab: (id) => {
    const session = sessionById(id);
    if (session) showSessionTab(session);
  },
  openNewSession: (cwd, groupId, launch, id) => openNewSession(cwd, groupId, launch, id),
  openWorktreeSession: (repoRoot, groupId) => openWorktreeSession(repoRoot, groupId),
  forkSession: async (id) => {
    const session = sessionById(id);
    if (session) await forkSession(session);
  },
  pressLeave: (id, action, mark) => {
    const tab = tabWith(id);
    if (tab) pressLeave(tab.token, action, mark);
  },
  finishSessions: (ids, ticked) => finishWork(ids, ticked),
  closeTabs,
  stopTabs: (ids, close, toast) => stopTabs(ids, close, toast),
  showProject: (repoRoot) => switchWorkspaceTerminal(repoRoot),
  holdInDrawer: (el, entry) => drawer.hold(el, entry),
  showInDrawer: (el) => drawer.set(el, drawerStanding()),
  hideFromDrawer: (el) => keysBackFrom(el, () => drawer.set(el, 'closed')),
  releaseFromDrawer: (el) => keysBackFrom(el, () => drawer.release(el)),
  drawerFullScreenButton: () => drawer.fullScreenButton(),
};

/** Do `close` to `el` in the drawer, and give the keys back to the live terminal when they were in it there, as they go back when the history closes; `el` placed elsewhere keeps them. */
function keysBackFrom(el: HTMLElement, close: () => void): void {
  const hadKeys = drawer.frame.contains(el) && el.contains(document.activeElement);
  close();
  const tab = tabOnShow(store.get());
  if (hadKeys && tab && tab.terminalId !== null) terminalOf(tab.token).term.focus();
}
