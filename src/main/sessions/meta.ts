import { ipcMain } from 'electron';
import type { HistoryPin, PrSeen, ScheduledTask, SessionPr, UiState } from '../../shared/types';
import { finishedFrom, clearedSetAside, purgedSession, settledNeedsYou, togglePinned, clearedFinished, withPrLink } from '../../shared/status/session-marks';
import { withHeldLink, type HeldLinksById } from '../../shared/links/held';
import { withText } from '../../shared/helpers/text';
import type { WindowBounds } from '../window/bounds';
import { normalizeUi } from '../window/ui-state';
import { scheduledBySession } from '../status/stored-marks';
import { needsYouUsage } from '../logs/usage';
import { decided, readMeta, recordClear, serialize, update, type MetaSettings } from './meta-store';
import { finishedWithAfter, unfinishing } from '../../shared/sessions/parents';
import { matchSeenOf, type MatchSeen } from '../../shared/query/match-changes';
import { prSeenOf } from './stored-prs';

export function getPinned(): Promise<string[]> {
  return serialize(async () => (await readMeta()).pinned);
}

export function togglePin(id: string): Promise<string[]> {
  return update('togglePin', (meta) => {
    meta.pinned = togglePinned(meta.pinned, id);
    return meta.pinned;
  });
}

/** How much of what was pinned a pin keeps: enough to recognise it in a list of pins, and a pin stays a few hundred bytes. */
const HISTORY_PIN_TEXT = 300;

export function getHistoryPins(): Promise<Record<string, HistoryPin>> {
  return serialize(async () => (await readMeta()).historyPins);
}

/**
 * Pin request or message `id` with what a list of pins shows of it, or unpin it if it is pinned.
 * The pin arrives from the window, so a malformed one is refused here, the same way a malformed stored one is dropped on read.
 */
export function toggleHistoryPin(id: string, pin: Pick<HistoryPin, 'kind' | 'session' | 'text' | 'time'>): Promise<Record<string, HistoryPin>> {
  // Typed as what the window should send; checked as what it might.
  const given = pin as Partial<Record<keyof typeof pin, unknown>> | undefined;
  return update('toggleHistoryPin', (meta) => {
    if (id in meta.historyPins) {
      delete meta.historyPins[id];
    } else if (id && (given?.kind === 'request' || given?.kind === 'reply') && typeof given.session === 'string' && typeof given.text === 'string' && typeof given.time === 'string') {
      meta.historyPins[id] = { kind: given.kind, session: given.session, text: given.text.slice(0, HISTORY_PIN_TEXT), time: given.time, pinnedAt: Date.now() };
    }
    return meta.historyPins;
  });
}

export function getFinished(): Promise<Record<string, number>> {
  return serialize(async () => (await readMeta()).finished);
}

/**
 * Mark sessions finished, in one write, which settles anything each needed you for, and what you set it aside for: a finished session is put away.
 * `withParent` names the parent each child among them was finished with, for unfinishing that parent to bring it back.
 */
export function finish(ids: string[], withParent: Record<string, string> = {}): Promise<Record<string, number>> {
  return update('finish', (meta, usage) => {
    const now = Date.now();
    meta.finishedWith = finishedWithAfter(meta.finishedWith, ids, withParent);
    const needsYouBefore = meta.needsYou;
    usage.push(...decided('finish', ids.filter((id) => !(id in meta.finished))));
    for (const id of ids) {
      meta.finished = finishedFrom(meta.finished, id, now);
      Object.assign(meta, settledNeedsYou(meta, id, 'finished', now));
      meta.setAside = clearedSetAside(meta.setAside, id);
    }
    usage.push(...needsYouUsage(needsYouBefore, meta.needsYou, { by: 'finished' }));
    return meta.finished;
  });
}

/** Make sessions unfinished, in one write, and with a parent every child finished with it (`unfinishing`); `by` says a session resumed in claude did, rather than you. */
export function unfinish(asked: string[], by?: 'resume'): Promise<Record<string, number>> {
  return update('unfinish', (meta, usage) => {
    const { ids, finishedWith } = unfinishing(meta.finishedWith, asked);
    meta.finishedWith = finishedWith;
    usage.push(...decided('unfinish', ids.filter((id) => id in meta.finished), by));
    for (const id of ids) meta.finished = clearedFinished(meta.finished, id);
    return meta.finished;
  });
}

/**
 * Drop a session from all metadata (used when it is deleted), by the rule the window's checks answer with too (`purgedSession`, src/shared/status/session-marks.ts).
 * History pins stay: they are keyed by the request or message, which a fork sibling may still carry, and telling which pins nothing opens any more needs every transcript read — a job for a list of every pin, not for a delete.
 */
export function purgeSession(id: string): Promise<void> {
  return update('purgeSession', (meta) => {
    Object.assign(meta, purgedSession(meta, id));
    meta.finishedWith = Object.fromEntries(Object.entries(meta.finishedWith).filter(([child, parent]) => child !== id && parent !== id));
  });
}

export function getOpenSessions(): Promise<string[]> {
  return serialize(async () => (await readMeta()).openSessions);
}

/** The sessions that were running when the open tabs were last written; see `runningSessions`. */
export function getRunningSessions(): Promise<string[]> {
  return serialize(async () => (await readMeta()).runningSessions);
}

/** The crons the open tabs whose claude went had scheduled; see `scheduledWhenStopped`. */
export function getScheduledWhenStopped(): Promise<Record<string, ScheduledTask[]>> {
  return serialize(async () => (await readMeta()).scheduledWhenStopped);
}

/** Keep the crons the open tabs whose claude went had scheduled, each read as claude's own list is read (`scheduledTasksOf`), for the open sessions only. */
export function setScheduledWhenStopped(bySession: Record<string, unknown>): Promise<void> {
  return update('setScheduledWhenStopped', (meta) => {
    meta.scheduledWhenStopped = Object.fromEntries(Object.entries(scheduledBySession(bySession)).filter(([id]) => meta.openSessions.includes(id)));
  });
}

/** What was last seen of the PRs; see `prSeen`. */
export function getPrSeen(): Promise<PrSeen | null> {
  return serialize(async () => (await readMeta()).prSeen);
}

/** Keep what was last seen of the PRs, in place of what was kept before. */
export function setPrSeen(seen: PrSeen): Promise<void> {
  return update('setPrSeen', (meta) => {
    meta.prSeen = prSeenOf(seen) ?? {};
  });
}

/** What the needs-you types last saw; see `needsYouSeen`. */
export function getNeedsYouSeen(): Promise<MatchSeen | null> {
  return serialize(async () => (await readMeta()).needsYouSeen);
}

/** Keep what the needs-you types last saw, in place of what was kept before. */
export function setNeedsYouSeen(seen: MatchSeen): Promise<void> {
  return update('setNeedsYouSeen', (meta) => {
    meta.needsYouSeen = matchSeenOf(seen) ?? {};
  });
}

/** The PRs the app linked each session to; see `prLinks`. */
export function getPrLinks(): Promise<Record<string, SessionPr[]>> {
  return serialize(async () => (await readMeta()).prLinks);
}

/** Link a session to the PR at `url`, by `withPrLink`'s rule. */
export function addPrLink(id: string, url: string): Promise<void> {
  return update('addPrLink', (meta) => {
    meta.prLinks = withPrLink(meta.prLinks, id, url);
  });
}

/** The links of plugins' kinds the app held each session to; see `heldLinks`. */
export function getHeldLinks(): Promise<HeldLinksById> {
  return serialize(async () => (await readMeta()).heldLinks);
}

/** Who hears the held links whole once one is added: the plugins' runs. */
let heldListener: ((held: HeldLinksById) => void) | null = null;

/** Hear the held links whole whenever one is added. */
export function onHeldLinks(hear: (held: HeldLinksById) => void): void {
  heldListener = hear;
}

/** Hold a session to the link of `kind` at `url`, by `withHeldLink`'s rule, and tell who hears of it. */
export async function addHeldLink(id: string, kind: string, url: string): Promise<void> {
  let next: HeldLinksById = {};
  await update('addHeldLink', (meta) => {
    meta.heldLinks = withHeldLink(meta.heldLinks, id, { kind, url });
    next = meta.heldLinks;
  });
  heldListener?.(next);
}

/** The open tabs and which of them run, in one write, so the two lists are never from different moments. */
export function setOpenSessions(ids: string[], running: string[]): Promise<void> {
  return update('setOpenSessions', (meta) => {
    meta.openSessions = ids;
    // Only an open tab runs anything, or keeps what was scheduled when its claude went.
    meta.runningSessions = running.filter((id) => ids.includes(id));
    meta.scheduledWhenStopped = Object.fromEntries(Object.entries(meta.scheduledWhenStopped).filter(([id]) => ids.includes(id)));
    // A tab that is no longer open cannot be the one to reopen on — globally or for its project.
    if (meta.activeSession && !ids.includes(meta.activeSession)) meta.activeSession = null;
    meta.activeSessionByProject = Object.fromEntries(
      Object.entries(meta.activeSessionByProject).filter(([, id]) => ids.includes(id)),
    );
  });
}

export function getActiveSession(): Promise<string | null> {
  return serialize(async () => (await readMeta()).activeSession);
}

export function getActiveSessionByProject(): Promise<Record<string, string>> {
  return serialize(async () => (await readMeta()).activeSessionByProject);
}

/** Remember a session as the one to return to — overall, and within its own project. */
export function setActiveSession(id: string | null, repoRoot?: string): Promise<void> {
  return update('setActiveSession', (meta) => {
    meta.activeSession = id;
    if (id && repoRoot) meta.activeSessionByProject[repoRoot] = id;
  });
}

export function getActiveProject(): Promise<string | null> {
  return serialize(async () => (await readMeta()).activeProject);
}

export function setActiveProject(repoRoot: string | null): Promise<void> {
  return update('setActiveProject', (meta) => {
    meta.activeProject = repoRoot;
  });
}

export function getNotes(): Promise<Record<string, string>> {
  return serialize(async () => (await readMeta()).notes);
}

/**
 * Write a session's note, or clear it.
 * Blank (or whitespace-only) DELETES the entry rather than storing an empty string, so "has a note" stays a simple presence check and the row's mark can't linger over nothing.
 * Finishing keeps a note (it's still the same session); a fork inherits none, since it gets a new id and notes are keyed by id.
 */
export function setNote(id: string, note: string): Promise<Record<string, string>> {
  return update('setNote', (meta) => {
    meta.notes = withText(meta.notes, id, note);
    return meta.notes;
  });
}

export function getWindowBounds(): Promise<WindowBounds | null> {
  return serialize(async () => (await readMeta()).windowBounds);
}

/**
 * Remember where the window is.
 * Written through the same queue as everything else, so a resize landing at the same moment as a tab change cannot overwrite it — the reason this lives in meta.json at all rather than in a file of its own.
 */
export function setWindowBounds(bounds: WindowBounds): Promise<void> {
  return update('setWindowBounds', (meta) => {
    meta.windowBounds = bounds;
  });
}

export function getUiState(): Promise<UiState> {
  return serialize(async () => (await readMeta()).ui);
}

/**
 * Store the sidebar's view state.
 * Normalized on the way in, so a renderer bug cannot write a shape the next launch can't read.
 */
export function setUiState(state: UiState): Promise<void> {
  return update('setUiState', (meta) => {
    meta.ui = normalizeUi(state);
  });
}

/** The preferences as kept here before they moved into the config folder: read by that move (settings.ts), and by nothing else. */
export function getSettings(): Promise<MetaSettings> {
  return serialize(async () => (await readMeta()).settings);
}

/** What has moved from here into the config folder, by name (`launchFlags`), so each move is made once and a later reset of the app's file there does not bring the old value back. */
export function getMoved(): Promise<string[]> {
  return serialize(async () => (await readMeta()).moved);
}

/** Record that `name` has moved into the config folder; what it moved from stays where it was, so an older build still finds it. */
export function markMoved(name: string): Promise<void> {
  return update(`moved ${name}`, (meta) => {
    if (!meta.moved.includes(name)) meta.moved.push(name);
  });
}

/** The window's reads and writes of what is kept per session, the tabs, the window's place and the sidebar's state. */
export function registerMetaIpc(): void {
  ipcMain.handle('meta:recordClear', (_event, from: string, to: string, title: string) => recordClear(from, to, title));
  ipcMain.handle('meta:getPinned', () => getPinned());
  ipcMain.handle('meta:togglePin', (_event, id: string) => togglePin(id));
  ipcMain.handle('meta:getHistoryPins', () => getHistoryPins());
  ipcMain.handle('meta:toggleHistoryPin', (_event, id: string, pin: Pick<HistoryPin, 'kind' | 'session' | 'text' | 'time'>) => toggleHistoryPin(id, pin));
  ipcMain.handle('meta:getFinished', () => getFinished());
  ipcMain.handle('meta:finish', (_event, ids: string[], withParent?: Record<string, string>) => finish(ids, withParent));
  ipcMain.handle('meta:unfinish', (_event, ids: string[], by: unknown) => unfinish(ids, by === 'resume' ? by : undefined));
  ipcMain.handle('meta:getOpenSessions', () => getOpenSessions());
  ipcMain.handle('meta:getActiveSession', () => getActiveSession());
  ipcMain.handle('meta:getActiveSessionByProject', () => getActiveSessionByProject());
  ipcMain.on('meta:setActiveSession', (_event, id: string | null, repoRoot?: string) => {
    void setActiveSession(id, repoRoot);
  });
  ipcMain.handle('meta:getRunningSessions', () => getRunningSessions());
  ipcMain.handle('meta:getPrSeen', () => getPrSeen());
  ipcMain.on('meta:setPrSeen', (_event, seen: PrSeen) => {
    void setPrSeen(seen);
  });
  ipcMain.handle('meta:getNeedsYouSeen', () => getNeedsYouSeen());
  ipcMain.on('meta:setNeedsYouSeen', (_event, seen: unknown) => {
    void setNeedsYouSeen(seen as MatchSeen);
  });
  ipcMain.on('meta:linkSessionPr', (_event, id: unknown, url: unknown) => {
    if (typeof id === 'string' && typeof url === 'string') void addPrLink(id, url);
  });
  ipcMain.on('meta:holdSessionLink', (_event, id: unknown, kind: unknown, url: unknown) => {
    if (typeof id === 'string' && typeof kind === 'string' && typeof url === 'string') void addHeldLink(id, kind, url);
  });
  ipcMain.handle('meta:getScheduledWhenStopped', () => getScheduledWhenStopped());
  ipcMain.on('meta:setScheduledWhenStopped', (_event, bySession: Record<string, unknown>) => {
    void setScheduledWhenStopped(bySession);
  });
  ipcMain.on('meta:setOpenSessions', (_event, ids: string[], running: string[]) => {
    void setOpenSessions(ids, running);
  });
  ipcMain.handle('meta:getActiveProject', () => getActiveProject());
  ipcMain.on('meta:setActiveProject', (_event, folder: string | null) => {
    void setActiveProject(folder);
  });
  ipcMain.handle('meta:getNotes', () => getNotes());
  ipcMain.handle('meta:setNote', (_event, id: string, note: string) => setNote(id, note));
  ipcMain.handle('meta:getUiState', () => getUiState());
  ipcMain.on('meta:setUiState', (_event, state: UiState) => {
    void setUiState(state);
  });
}
