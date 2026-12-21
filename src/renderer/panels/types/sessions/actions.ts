import { linkMenuItems } from './link-marks';
import type { OrderMove, SessionSummary } from '../../../../shared/types';
import { confirmDanger, confirmDelete, promptText } from '../../../dialogs/dialogs';
import { leaveAction, leaveLabel, type LeaveAction } from '../../../rules/claude';
import { entityKey, folderName, sessionLabel, unstartableReason } from '../../../rules/sessions';
import { clockLines, clockOf } from '../../../status/clock';
import { setAsideUntil } from '../../../status/state-lines';
import { relativeTime } from '../../../ui/time-words';
import { openMenu, type MenuItem } from '../../../ui/menu';
import { store, type TabState } from '../../../state/app';
import { startBulk } from '../../../state/bulk';
import { applyGroupState, moveSessionsToGroup } from '../../../state/groups';
import { pickCheckout } from '../../../state/picks';
import { pickedFor } from '../../../state/on-show';
import { clearSetAside, markSetAside, setAsideAnew } from '../../../state/set-aside';
import { clearNeedsYou, restoreNeedsYou } from '../../../state/needs-you';
import { canMarkRead, toggleAck } from '../../../state/statuses';
import { setAsideDialog } from '../../../dialogs/set-aside-dialog';
import { isFiltering, leaveTab, projName, projectGroups, sessionById, sessionStarting, tabWith } from '../../../state/views';
import { showToast } from '../../../ui/toast';
import type { SessionSurface } from '../../contract';
import { withPluginActions } from '../../plugins/session-actions';
import { hostOf } from '../builtin';
import { sessionHeader } from './describe';
import { renderedSections, sidebarRows } from './drawn';
import { movedOutOfWork, newSessionFromHereItem, parentItems } from './parent-items';
import { arrangedPlaces, emptyPlaces, type ActionPlaces, type AppItem, type NamedItem } from '../../../rules/session-actions';
import { defaultSettings } from '../../../../shared/config/defaults';
import { fullRead } from './read';
import { revealGroup, revealSession } from './reveal';
import '../../../ui/tone.css';

/**
 * THE SESSION LIST'S MENUS AND THE WRITES THEY MAKE: a session's options and its pin, finish and delete; a group's and a project's options, their moves and renames, and a new group.
 * Each write goes through main and is set in the store, which the list follows; nothing here draws the list.
 */

/** A heading's options: its own, then its ordering moves last of all, below a rule when it has any (decided 2026-10-20). */
export function withMoves(moves: MenuItem[], own: MenuItem[]): MenuItem[] {
  return [...own, ...(moves.length > 0 ? [{ label: '', separator: true }] : []), ...moves];
}

// --- Session helpers ---

// A session's siblings (the other members of its family), most recent first.
// Shared by the count badge and the kebab submenu.
function siblingsOf(session: SessionSummary): SessionSummary[] {
  return store
    .get()
    .sessions.filter((s) => session.siblingIds.includes(s.id))
    .sort((a, b) => b.lastActivity.localeCompare(a.lastActivity));
}

// Menu items for a sibling list; siblings often share a title, so each shows title + when.
// One whose folder is gone stays in the list whatever `unavailableItems` says, dimmed and saying why (`unstartableReason`), since the list says what siblings there are; a finished one is reopened, as any open of one is.
function siblingMenuItems(siblings: SessionSummary[]): MenuItem[] {
  return siblings.map((sibling) => {
    const label = `${sessionLabel(sibling)} · ${relativeTime(sibling.lastActivity)}`;
    const refused = unstartableReason(sibling);
    return refused ? { label, disabled: refused, listed: true } : { label, onSelect: () => hostOf('sessions').openSession(sibling.id) };
  });
}

// The checkouts a session worked in (`SessionSummary.checkouts`), as a pick-one list of where the panels look for it, under a line saying so, since nothing else in a session's menu moves the panels: "Follow the session" first, ticked while nothing is picked, then each checkout, newest change first, by its folder's name, as a panel's header names it, and when the session last changed a file there; the worktree its mark names says where the session is instead, where it changed nothing.
// A pick is the session's (`pickCheckout`), so it is made alike from every surface, a tab or none, and holds while the session is on show; a gone checkout has nothing to look at, so it is unavailable and says why, and stays in the list whatever `unavailableItems` says, since the list says where the session worked, and a pick of it shows by its tick.
// Shared by the worktree mark, the kebab submenu and a panel's folder mark (`checkoutMenu`).
export function worktreeItems(session: SessionSummary): MenuItem[] {
  const picked = pickedFor(session, store.get());
  const checkouts = session.checkouts.map(({ root, at, gone }): MenuItem => ({
    label: `${folderName(root)} · ${at ? relativeTime(at) : session.worktree ? 'runs here' : 'left'}`,
    checked: root === picked,
    ...(gone ? { disabled: 'Its folder is gone', listed: true } : { onSelect: () => pickCheckout(session.id, root) }),
  }));
  return [
    // The first line short, a title, and the line under it saying what a pick does.
    { label: 'Where the panels look', header: ['A pick holds them there until you follow the session again'] },
    { label: 'Follow the session', checked: picked === '', onSelect: () => pickCheckout(session.id, '') },
    { label: '', separator: true },
    ...checkouts,
  ];
}

// --- Group actions ------------------------------------------------------------------------------ Written through main, which hands back the whole state (state/groups.ts).

// Name a new group, create it in the project, and take the list to it.
// From a row it moves that session in at the same time, so the group is never briefly empty and the user never has to find it again to fill it; from the project heading it starts empty, to be filled from its own "+" or a row's "Move to group".
// A new group lands at the top of its project, which can be well away from the row or heading it was made from, so the jump — unfolding the project if it is folded — and its flash show where it went.
// A filter hides empty groups, so one made empty under a filter is not drawn, and the toast says where it went instead.
// From the bar of selecting several, it moves every ticked session in, in one write once the group is made, so a parent and a child ticked together move as one piece of work.
/** Make a group from what is typed, `sessionIds` moved into it; resolves to whether one was made, false when the question was called off. */
export async function promptNewGroup(repoRoot: string, sessionIds: readonly string[] = []): Promise<boolean> {
  const name = await promptText('New group', projName(repoRoot, store.get()), '', 'Create');
  if (!name?.trim()) return false;
  const known = new Set(store.get().groupState.groups.map((g) => g.id));
  applyGroupState(await window.claudeUi.createGroup(name, repoRoot, sessionIds.length === 1 ? sessionIds[0] : undefined));
  // The list has drawn the answer by now: the store tells as it is set.
  const group = store.get().groupState.groups.find((g) => !known.has(g.id));
  if (!group) return true;
  if (sessionIds.length > 1) await moveSessionsToGroup(sessionIds, group.id);
  if (renderedSections.groups.includes(group.id)) revealGroup(repoRoot, group.id);
  else if (isFiltering(store.get())) showToast(`Group "${group.name}" created. Empty groups are hidden while a filter is on, so it shows once you clear it.`);
  return true;
}

// The four ordering moves for whatever sits at `at` in an order of `count`, minus any that would be a no-op: the first has no "up", the last no "down", and a lone one has nowhere to go at all.
// So a menu never offers a move that does nothing; a group's and a project's both come from here.
function orderMoveItems(at: number, count: number, move: (move: OrderMove) => Promise<void>): MenuItem[] {
  const last = count - 1;
  if (at < 0 || last <= 0) return [];
  const item = (label: string, to: OrderMove): MenuItem => ({
    label,
    onSelect: () => void move(to),
  });
  const items: MenuItem[] = [];
  if (at > 0) items.push(item('Move to top', 'top'), item('Move up', 'up'));
  if (at < last) items.push(item('Move down', 'down'), item('Move to bottom', 'bottom'));
  return items;
}

// A group's ordering moves, among its project's groups.
export function groupMoveItems(id: string): MenuItem[] {
  // Not while filtering: filtering drops groups whose sessions all fell out, so a neighbour can be missing from the screen and the move would appear to do nothing.
  const state = store.get();
  if (isFiltering(state)) return [];
  const group = state.groupState.groups.find((g) => g.id === id);
  if (!group?.repoRoot) return [];
  const siblings = projectGroups(group.repoRoot, state);
  return orderMoveItems(siblings.findIndex((g) => g.id === id), siblings.length, (move) => moveGroupById(id, move));
}

async function moveGroupById(id: string, move: OrderMove): Promise<void> {
  applyGroupState(await window.claudeUi.moveGroup(id, move));
}

export async function renameGroupById(id: string): Promise<void> {
  const state = store.get();
  const group = state.groupState.groups.find((g) => g.id === id);
  if (!group) return;
  const name = await promptText('Rename group', projName(group.repoRoot ?? '', state), group.name);
  if (!name?.trim()) return;
  applyGroupState(await window.claudeUi.renameGroup(id, name));
}

// No confirmation: nothing is destroyed.
// The group goes and its members simply sit under the project again — unlike deleting a session, which trashes a transcript.
export async function deleteGroupById(id: string): Promise<void> {
  const group = store.get().groupState.groups.find((g) => g.id === id);
  applyGroupState(await window.claudeUi.deleteGroup(id));
  if (group) showToast(`Group "${group.name}" deleted. Its sessions are back under the project.`);
}

// The "Move to group" list, for one session from its menu or several from the bar of selecting several, all of one project: the project's groups, the one they are all in ticked, then the two ways out — back to the project, or into a group that doesn't exist yet.
// `moved` is called once they have moved, and not when New group…'s question is called off.
export function moveToGroupItems(sessions: readonly SessionSummary[], moved: () => void = () => {}): MenuItem[] {
  const state = store.get();
  const repoRoot = sessions[0]?.repoRoot ?? '';
  const keys = sessions.map(entityKey);
  const currents = new Set(keys.map((key) => state.groupState.groupOf[key] ?? null));
  // The group every one is in, null for none, undefined when they are in different ones and nothing is ticked.
  const current: string | null | undefined = currents.size === 1 ? [...currents][0] : undefined;
  const items: MenuItem[] = projectGroups(repoRoot, state).map((group) => ({
    label: group.name,
    checked: group.id === current,
    onSelect: () => void movedOutOfWork(keys, () => moveSessionsToGroup(keys, group.id)).then(moved),
  }));
  if (items.length > 0) items.push({ label: '', separator: true });
  items.push({ label: 'None', checked: current === null, onSelect: () => void movedOutOfWork(keys, () => moveSessionsToGroup(keys, null)).then(moved) });
  items.push({ label: 'New group…', onSelect: () => void movedOutOfWork(keys, () => promptNewGroup(repoRoot, keys).then((made) => made && moved())) });
  return items;
}

// Make one session unfinished, leaving tabs alone: from the finished session's menu.
async function unfinishFor(key: string): Promise<void> {
  store.set({ finished: new Map(Object.entries(await window.claudeUi.unfinish([key]))) });
}

// Pin or unpin one session, from its row.
export async function togglePinFor(key: string): Promise<void> {
  store.set({ pinned: new Set(await window.claudeUi.togglePin(key)) });
}

/**
 * Delete sessions to the OS trash, once confirmed, one question for all of them: from a finished row's button or menu, one, and from the bar of selecting several in the finished view, every one ticked.
 * Only these entities' files go (entity key = session id); siblings are separate entities.
 */
/** `confirmed` is called as soon as the question is answered yes, before the files go; nothing is called when it is called off. */
export async function confirmAndDelete(keys: readonly string[], confirmed: () => void = () => {}): Promise<void> {
  const titles = keys.map((key) => {
    const session = sidebarRows.current.get(key);
    return session ? sessionLabel(session) : key.slice(0, 8);
  });
  if (keys.length === 0) return;
  const asked = keys.length === 1 ? confirmDelete(titles[0]!) : confirmDanger(`Delete ${keys.length} sessions?`, 'Their transcript files move to the trash, so you can restore them from there if needed.', 'Delete');
  if (!(await asked)) return;
  confirmed();
  // Hide them right away so deletion feels instant; trashing files (slow under WSL) and the meta purge run in the background.
  // They stay hidden via pendingDeletes until their files are gone from disk (see fullRead), so a concurrent delete's re-read can't resurrect them.
  store.set({ pendingDeletes: new Set([...store.get().pendingDeletes, ...keys]) });
  // Guard against a delete that never settles (e.g. a hung OS-trash call): after 30s treat it as failed so a row can't stay hidden forever within a session.
  const results = await Promise.allSettled(
    keys.map((key) => Promise.race([window.claudeUi.deleteSession(key), new Promise((_resolve, reject) => setTimeout(() => reject(new Error('delete timed out')), 30_000))])),
  );
  const failed = results.flatMap((result, i) => (result.status === 'rejected' ? [titles[i]!] : []));
  if (failed.length === 1) showToast(`Couldn't delete "${failed[0]!}". It's still here.`);
  else if (failed.length > 1) showToast(`Couldn't delete ${failed.length} sessions. They're still here.`);
  // Stop hiding once the deletes resolve: on success the re-read finds them gone; on failure the files are still on disk, so the rows reappear.
  await fullRead({ showLoading: false, revealed: keys });
}

// The per-session action list — one builder, shared by the kebab on the session's row, its tab and a panel's row naming it, and opened from `from`.
// Every press on the session's row or a panel's row naming it is here too, and the tab's button, dot and middle-click, and its select while that starts it, so a button is a shortcut to an item; the row and the tab leave out the item that would be themselves.
// `own` is what the surface itself offers beyond its buttons, such as a panel row's actions: under the header, before the session's items, behind a rule of their own.
export function sessionMenuItems(session: SessionSummary, from: SessionSurface, own: readonly MenuItem[] = []): MenuItem[] {
  const finished = store.get().finished.has(entityKey(session));
  const places = withPluginActions(finished ? finishedPlaces(session) : unfinishedPlaces(session, from), session, from, finished);
  const arranged = arrangedPlaces(places, store.get().settings?.sessionActions.value ?? defaultSettings().sessionActions);
  // Selecting several starts in the list, so only its row offers it, with that row ticked (docs/architecture/session-list.md § Selecting several).
  const select: MenuItem[] = from === 'row' ? [{ label: 'Select…', onSelect: () => startBulk([entityKey(session)]) }] : [];
  // What the session is, before what can be done to it, so the kebabs on surfaces that show little of it say what their own surface has no room for.
  const head: MenuItem[] = [sessionHeader(session, store.get(), from), RULE, ...(own.length > 0 ? [...own, RULE] : [])];
  const items: MenuItem[] = [];
  for (const place of arranged) {
    // Select… is the row's own, not a place's: before the rule above `leave` for a session not finished, after `leave` for a finished one, as it always sat, wherever `leave` goes, and where it would be while it is empty.
    if (place.id === 'leave' && (!finished || place.items.length === 0)) items.push(...select.splice(0));
    if (place.items.length === 0) continue;
    // Leaving the session sits below a rule, away from the items that reach, mark and copy it, unless `sessionActions` says otherwise.
    if (place.rule && items.length > 0) items.push(RULE);
    items.push(...place.items.map(({ item }) => item));
    if (place.id === 'leave' && finished) items.push(...select.splice(0));
  }
  return [...head, ...items, ...select];
}

const RULE: MenuItem = { label: '', separator: true };

/**
 * An item that can start claude in the session's folder, as Open, Fork and Reopen can, so needs that folder to be there: without it the item is unavailable, carrying the reason, which the menu shows or leaves out as `unavailableItems` says.
 * The other items are bookkeeping about a session rather than a way to start one, so they stay available: cleaning up after a folder that has gone is exactly when you need them.
 */
const openItem = (name: AppItem['name'], label: string, session: SessionSummary, act: () => void): AppItem => {
  const cannotRun = unstartableReason(session);
  return { name, item: cannotRun ? { label, disabled: cannotRun } : { label, onSelect: act } };
};

/**
 * A finished session's menu: its siblings, its links, its worktrees, its scheduled tasks and its note, as its row's marks in the finished view reach them, Reopen and the finished view's two actions, and what plugins add to it; nothing else that starts or files it, which that view does not offer.
 */
function finishedPlaces(session: SessionSummary): ActionPlaces {
  const key = entityKey(session);
  const places = emptyPlaces();
  places.linked = linkedItems(session);
  places.organise = [noteItem(session)];
  const leave: AppItem[] = [
    openItem('reopen', 'Reopen', session, () => hostOf('sessions').openSession(session.id)),
    { name: 'unfinish', item: { label: 'Unfinished', onSelect: () => void unfinishFor(key) } },
    { name: 'delete', item: { label: 'Delete session…', onSelect: () => void confirmAndDelete([key]) } },
  ];
  places.leave = leave;
  return places;
}

/** The menu of a session not finished, as surface `from` shows it. */
function unfinishedPlaces(session: SessionSummary, from: SessionSurface): ActionPlaces {
  const places = emptyPlaces();
  places.open = openPlace(session, from);
  places.linked = linkedItems(session);
  places.organise = organisePlace(session);
  places.leave = leavePlace(session);
  return places;
}

/** Opening, showing, forking and starting from a session. */
function openPlace(session: SessionSummary, from: SessionSurface): AppItem[] {
  const items: AppItem[] = [];
  // What a press on the row or a panel's row does.
  // On the tab only while nothing runs behind it and nothing is starting, cold, where selecting it is what starts it; a running tab is already the session, a press away.
  const tab = tabWith(session.id);
  if (from !== 'tab' || (tab?.terminalId === null && !tab.starting)) items.push(openItem('open', 'Open', session, () => hostOf('sessions').openSession(session.id)));
  // Not on the row, which is what it shows.
  if (from !== 'row') items.push({ name: 'show-in-list', item: { label: 'Show in list', onSelect: () => showInList(session) } });
  items.push(openItem('fork', 'Fork this session', session, () => void hostOf('sessions').forkSession(session.id)));
  items.push({ name: 'new-from-here', item: newSessionFromHereItem(session, unstartableReason(session)) });
  return items;
}

/** The marks you set on a session and where you file it. */
function organisePlace(session: SessionSummary): AppItem[] {
  const key = entityKey(session);
  const state = store.get();
  // "in list" on every surface, the row's too: a pin says where a session sits in the list, which the tab bar does not honour.
  const pin: AppItem = { name: 'pin', item: { label: state.pinned.has(key) ? 'Unpin' : 'Pin in list', onSelect: () => void togglePinFor(key) } };
  // What a click on its dot does, by the same rule (`canMarkRead`), and unavailable where the click would do nothing.
  const markLabel = state.acked.has(session.id) ? 'Mark as unread' : 'Mark as read';
  const markRead: AppItem = {
    name: 'mark-read',
    item: canMarkRead(session.id) ? { label: markLabel, onSelect: () => toggleAck(session.id) } : { label: markLabel, disabled: 'Only a session that is ready, waiting for you or marked as needing you can be marked read or unread' },
  };
  // Settling the needs-you mark without acting on the session, which a prompt there, a close and a finish also do; reading it only dims it (decided 2026-10-28).
  const clearNeeds: AppItem = {
    name: 'clear-needs-you',
    item: state.needsYou.has(key) ? { label: 'Clear needs you', onSelect: () => clearNeedsYou(key, 'cleared') } : { label: 'Clear needs you', disabled: 'Not marked as needing you' },
  };
  // Setting it aside is a mark on the session, with a tab or without, running or not, and leaves the tab as it is (decided 2026-10-29).
  return [pin, markRead, clearNeeds, ...setAsideItems(session), noteItem(session), { name: 'move-to-group', item: { label: 'Move to group', submenu: moveToGroupItems([session]) } }, ...parentItems(session)];
}

/**
 * Stop session, Close tab and Finished, each one press of its own meaning, whatever the tab is doing (decided 2026-10-28), by the rule the tab's button is a shortcut to (`leaveAction`).
 * Finished is the session's rather than a tab's (`finishSessions`): a session with no tab finishes at once, and one with a tab starting is unavailable, whichever tab it is, since there is no claude yet to ask to leave (`leaveAction`, as the tab's button says it).
 */
function leavePlace(session: SessionSummary): AppItem[] {
  const tab = tabWith(session.id);
  const key = entityKey(session);
  const finish: MenuItem = tab
    ? leaveItem(session, tab, 'finish')
    : sessionStarting(key)
      ? { label: leaveLabel('finish'), disabled: 'Starting…' }
      : { label: leaveLabel('finish'), onSelect: () => void hostOf('sessions').finishSessions([key]) };
  return [
    { name: 'stop', item: leaveItem(session, tab, 'stop') },
    { name: 'close', item: leaveItem(session, tab, 'close') },
    { name: 'finish', item: finish },
  ];
}

// A leave item of the session's menu, by the rule its tab's button follows (`leaveAction`): what it says is what it does, or nothing, once the tab has moved on (`pressLeave`).
// Unavailable without a tab, since there is then nothing to stop or close.
function leaveItem(session: SessionSummary, tab: TabState | undefined, action: LeaveAction): MenuItem {
  if (!tab) return { label: leaveLabel(action), disabled: 'Not open in a tab' };
  const item = leaveAction(leaveTab(tab), action);
  return item.disabled ? { label: item.label, disabled: item.tooltip } : { label: item.label, onSelect: () => hostOf('sessions').pressLeave(session.id, action, item.mark) };
}

// A session's siblings, its links of each kind, the checkouts it worked in and what its clock says, each a submenu where it has any; the session's menu has them in both views.
// Here as well as on the row's marks: this list is every kebab's, the tab's and a panel row's too, where the row's marks are not.
function linkedItems(session: SessionSummary): NamedItem[] {
  const siblings = siblingsOf(session);
  const before: AppItem[] = siblings.length > 0 ? [{ name: 'siblings', item: { label: `Siblings (${siblings.length})`, submenu: siblingMenuItems(siblings) } }] : [];
  const after: AppItem[] = session.checkouts.length > 0 ? [{ name: 'worktrees', item: { label: `Worktrees (${session.checkouts.length})`, submenu: worktreeItems(session) } }] : [];
  // The clock opens nothing, so its tasks are lines to read in its own words (`header`), not items to press.
  const clock = clockLines(clockOf(store.get().scheduledTasks.get(session.id), tabWith(session.id)));
  if (clock) {
    const [heading, ...tasks] = clock;
    after.push({ name: 'scheduled', item: { label: `Scheduled (${tasks.length})`, submenu: [{ label: heading!, header: tasks }] } });
  }
  return [...before, ...linkMenuItems(session), ...after];
}

/**
 * Set aside…, which asks when it comes back as needing you and where it stands, and Clear set aside: a mark on the session, and what `setAsideRunning` says for a claude running in its tab (decided 2026-11-11).
 * A finished session's menu has neither, since a finish clears the mark.
 */
function setAsideItems(session: SessionSummary): AppItem[] {
  const key = entityKey(session);
  return [
    { name: 'set-aside', item: { label: 'Set aside…', onSelect: () => void setAsideFromList([key]) } },
    { name: 'clear-set-aside', item: store.get().setAside.has(key) ? { label: 'Clear set aside', onSelect: () => clearSetAside([key]) } : { label: 'Clear set aside', disabled: 'Not set aside' } },
  ];
}

/**
 * Set sessions aside through Set aside…, one act for a session's menu and the bar of selecting several: `what` names them in its title, a session's title or a count.
 * One session's dialog holds its note as where it stands, and the note is written when it changed; several leave their notes as they are (decided 2026-11-05).
 * Resolves, once written, to the moment chosen and an Undo that puts back each mark, the reminder it settled and the note as they were, or to null when the dialog was cancelled.
 */
async function askSetAside(keys: readonly string[], what: string): Promise<{ due: number | null; undo: () => void } | null> {
  const { setAside, notes } = store.get();
  const [only] = keys;
  const one = keys.length === 1 ? only : undefined;
  const note = one === undefined ? null : (notes.get(one) ?? '');
  const answer = await setAsideDialog({ what, mark: one === undefined ? undefined : setAside.get(one), note });
  if (!answer) return null;
  const before = new Map(keys.map((key) => [key, store.get().setAside.get(key)]));
  const reminders = setAsideAnew(keys, answer.due);
  const noteChanged = one !== undefined && answer.note !== null && answer.note !== note;
  if (noteChanged) await writeNote(one, answer.note!);
  return {
    due: answer.due,
    undo: () => {
      clearSetAside(keys.filter((key) => before.get(key) === undefined));
      for (const [key, mark] of before) if (mark) markSetAside([key], mark.due, mark.at);
      for (const [key, settled] of reminders) restoreNeedsYou(key, settled);
      if (noteChanged) void writeNote(one, note!);
    },
  };
}

/**
 * Set aside… for sessions that leave what is on show, the bar's ticked rows or the tabs a close removed: `askSetAside` naming them by the one's title or how many, and what the toast that follows says, "Set "OAuth scopes" aside until Fri 6 Nov, 09:00", with its Undo; null when cancelled.
 */
export async function setAsideNamed(keys: readonly string[]): Promise<{ said: string; undo: () => void } | null> {
  const [only] = keys;
  const session = only !== undefined && keys.length === 1 ? sessionById(only) : undefined;
  const done = await askSetAside(keys, session ? sessionLabel(session) : `${keys.length} sessions`);
  if (!done) return null;
  return { said: `Set ${session ? `"${sessionLabel(session)}"` : `${keys.length} sessions`} aside${setAsideUntil(done.due)}`, undo: done.undo };
}

/**
 * Set aside… from a session's menu or the bar of selecting several: the dialog, then the terminal area's part (`setAsideTabs`), which does what `setAsideRunning` says to the tabs and raises the toast whose Undo puts it all back.
 * Every set aside has its toast, the menu's too, since a tab can now go with it (decided 2026-11-11).
 */
/** Resolves to whether they were set aside, false when the dialog was called off. */
export async function setAsideFromList(keys: readonly string[]): Promise<boolean> {
  const done = await setAsideNamed(keys);
  if (done) hostOf('sessions').setAsideTabs(keys, done);
  return Boolean(done);
}

function noteItem(session: SessionSummary): AppItem {
  return { name: 'note', item: { label: store.get().notes.has(entityKey(session)) ? 'Edit note…' : 'Add note…', onSelect: () => void editNote(session) } };
}

// Bring the list into view and a session's row in it, widening the list to All first when it shows another project.
// All rather than the session's project: choosing a project moves the tab bar and the tab on show with it, which would take you out of the tab you are in, while All holds every tab, so the one on show stays.
// The list can still leave the session out, and the toast says why where the store says it, rather than the press seeming to do nothing: under a filter, or not, such as one being deleted.
// Never for being finished: a finished session's menu has no Show in list on any surface (its own branch in `sessionMenuItems`).
export function showInList(session: SessionSummary): void {
  const { activeProject } = store.get();
  const host = hostOf('sessions');
  host.bringIntoView();
  if (activeProject !== null && activeProject !== session.repoRoot) host.selectProject(null);
  if (revealSession(session)) return;
  const title = sessionLabel(session);
  if (isFiltering(store.get())) showToast(`"${title}" is left out by the filter. Clear it to see its row.`);
  else showToast(`"${title}" is not in the list.`);
}

// Open the note editor for a session.
// Saving a blank note clears it (meta drops the entry), so the same dialog both writes and removes one — there is no separate delete.
export async function editNote(session: SessionSummary): Promise<void> {
  const key = entityKey(session);
  // The session in the title, as Set aside… has it, and the line under it says where the note shows and how it goes (decided 2026-10-29).
  const text = await promptText(`Note: ${sessionLabel(session)}`, 'Shown when you hover the note mark on its row; save it empty to remove it.', store.get().notes.get(key) ?? '', 'Save', undefined, true);
  if (text === null) return; // cancelled: leave whatever was there
  await writeNote(key, text);
}

/** Write a session's note, a blank one removing it, and set what main hands back. */
async function writeNote(key: string, text: string): Promise<void> {
  store.set({ notes: new Map(Object.entries(await window.claudeUi.setNote(key, text))) });
}

// List a session's siblings in the shared popover; click one to jump to it.
export function openSiblingsMenu(anchor: HTMLElement, session: SessionSummary): void {
  const siblings = siblingsOf(session);
  // The mark can briefly outlive its siblings (a delete between refreshes); nothing to list then.
  if (siblings.length === 0) return;
  openMenu(anchor, siblingMenuItems(siblings));
}

// List the checkouts a session worked in in the shared popover.
export function openWorktreesMenu(anchor: HTMLElement, session: SessionSummary): void {
  if (session.checkouts.length === 0) return;
  openMenu(anchor, worktreeItems(session));
}

// A project's ordering moves, among the projects on screen.
// The order holds projects the list does not show, such as one whose sessions are all deleted, so a move steps over those and the ends are the ends of what is on screen (`movedProject`): moving a slot at a time, a project put in front of such a one swapped with it and seemed not to move.
export function projectMoveItems(repoRoot: string): MenuItem[] {
  const state = store.get();
  // All view only: a project view renders a single heading, so there is nothing to order against.
  if (state.activeProject !== null) return [];
  // Not while filtering either: where it would land among the projects the filter hides is arbitrary, so moves wait until the filter is cleared.
  if (isFiltering(state)) return [];
  // The projects the list has drawn that have a place in the order: one the listing has just brought is drawn before the order that gives it a place arrives, and offers no move until then.
  const shown = renderedSections.projects.filter((root) => state.projectOrder.includes(root));
  return orderMoveItems(shown.indexOf(repoRoot), shown.length, (move) => moveProjectBy(repoRoot, move, shown));
}

// The list and the tab bar place projects by the order, so both follow the store together rather than the bar at the next unrelated redraw.
async function moveProjectBy(repoRoot: string, move: OrderMove, shown: string[]): Promise<void> {
  store.set({ projectOrder: await window.claudeUi.moveProject(repoRoot, move, shown) });
}

export async function renameProject(repoRoot: string): Promise<void> {
  const name = await promptText('Rename project', repoRoot, projName(repoRoot, store.get()));
  if (name === null) return;
  // Typing the folder name back clears the override rather than storing a redundant one.
  const canonical = name.trim() === folderName(repoRoot) ? '' : name;
  store.set({ projectNames: new Map(Object.entries(await window.claudeUi.setProjectName(repoRoot, canonical))) });
}
