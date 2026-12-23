import { ipcMain } from 'electron';
import type { ScheduledTask, SetAside, UiState } from '../../shared/types';
import { finishedFrom, purgedSession, settledNeedsYou, clearedFinished } from '../../shared/status/session-marks';
import { withHeldLink, type HeldLinksById } from '../../shared/links/held';
import type { WindowBounds } from '../window/bounds';
import { normalizeUi } from '../window/ui-state';
import { scheduledBySession, setAsideOf, setAsideWithPaused } from '../status/stored-marks';
import { needsYouUsage } from '../logs/usage';
import { decided, readMeta, recordClear, serialize, update, type MetaSettings } from './meta-store';
import { matchSeenOf, type MatchSeen } from '../../shared/query/match-changes';

/** The pins a build from before pins were a plugin kept, session ids, as `meta.json` still carries them in `extra`; a value that is not text is left out. */
export function getFormerPins(): Promise<string[]> {
  return serialize(async () => {
    const held = (await readMeta()).extra.pinned;
    return Array.isArray(held) ? [...new Set(held.filter((id): id is string => typeof id === 'string' && id !== ''))] : [];
  });
}

/** The groups a build from before groups were a plugin kept, as `meta.json` still carries them in `extra`: each that reads as a group with a project, and each session's group among them. */
export function getFormerGroups(): Promise<{ groups: { id: string; name: string; project: string }[]; groupOf: Record<string, string> }> {
  return serialize(async () => {
    const { extra } = await readMeta();
    const groups = (Array.isArray(extra.groups) ? (extra.groups as unknown[]) : []).flatMap((raw) => {
      if (typeof raw !== 'object' || raw === null) return [];
      const { id, name, repoRoot } = raw as Record<string, unknown>;
      return typeof id === 'string' && typeof name === 'string' && typeof repoRoot === 'string' ? [{ id, name, project: repoRoot }] : [];
    });
    const ids = new Set(groups.map((group) => group.id));
    const groupOf = Object.fromEntries(Object.entries(typeof extra.groupOf === 'object' && extra.groupOf !== null ? (extra.groupOf as Record<string, unknown>) : {}).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && ids.has(entry[1])));
    return { groups, groupOf };
  });
}

/**
 * The pieces of work a build from before parents were a plugin kept, as `meta.json` still carries them in `extra`: each parent named once, each child of a parent that is no parent itself, and each child finished with a parent.
 */
export function getFormerParents(): Promise<{ parents: string[]; parentOf: Record<string, string>; finishedWith: Record<string, string> }> {
  return serialize(async () => {
    const { extra } = await readMeta();
    const parents = [...new Set(Array.isArray(extra.parents) ? (extra.parents as unknown[]).filter((id): id is string => typeof id === 'string' && id !== '') : [])];
    const isParent = new Set(parents);
    const byChild = (raw: unknown, holds: (child: string, parent: string) => boolean): Record<string, string> =>
      Object.fromEntries(Object.entries(typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && holds(entry[0], entry[1])));
    return {
      parents,
      parentOf: byChild(extra.parentOf, (child, parent) => isParent.has(parent) && !isParent.has(child)),
      finishedWith: byChild(extra.finishedWith, (child, parent) => child !== parent),
    };
  });
}

/** The history pins a build from before the history was a plugin kept, as `meta.json` still carries them in `extra`, under `historyPins` or, from before a reply could be pinned, `requestPins`; undefined for none. */
export function getFormerHistoryPins(): Promise<unknown> {
  return serialize(async () => {
    const { extra } = await readMeta();
    return extra.historyPins ?? extra.requestPins;
  });
}

export function getFinished(): Promise<Record<string, number>> {
  return serialize(async () => (await readMeta()).finished);
}

/** Mark sessions finished, in one write, which settles anything each needed you for, and what you set it aside for: a finished session is put away. */
export function finish(ids: string[]): Promise<Record<string, number>> {
  return update('finish', (meta, usage) => {
    const now = Date.now();
    const needsYouBefore = meta.needsYou;
    usage.push(...decided('finish', ids.filter((id) => !(id in meta.finished))));
    for (const id of ids) {
      meta.finished = finishedFrom(meta.finished, id, now);
      Object.assign(meta, settledNeedsYou(meta, id, 'finished', now));
    }
    usage.push(...needsYouUsage(needsYouBefore, meta.needsYou, { by: 'finished' }));
    return meta.finished;
  });
}

/** Make sessions unfinished, in one write; `by` says a session resumed in claude did, rather than you. */
export function unfinish(ids: string[], by?: 'resume'): Promise<Record<string, number>> {
  return update('unfinish', (meta, usage) => {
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
  });
}

export function getHeldSessions(): Promise<string[]> {
  return serialize(async () => (await readMeta()).openSessions);
}

/** The sessions that were running when the sessions held were last written; see `runningSessions`. */
export function getRunningSessions(): Promise<string[]> {
  return serialize(async () => (await readMeta()).runningSessions);
}

/** The crons the sessions held whose claude went had scheduled; see `scheduledWhenStopped`. */
export function getScheduledWhenStopped(): Promise<Record<string, ScheduledTask[]>> {
  return serialize(async () => (await readMeta()).scheduledWhenStopped);
}

/** Keep the crons the sessions held whose claude went had scheduled, each read as claude's own list is read (`scheduledTasksOf`), for the sessions held only. */
export function setScheduledWhenStopped(bySession: Record<string, unknown>): Promise<void> {
  return update('setScheduledWhenStopped', (meta) => {
    meta.scheduledWhenStopped = Object.fromEntries(Object.entries(scheduledBySession(bySession)).filter(([id]) => meta.openSessions.includes(id)));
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

/** The sessions held in the terminal area and which of them run, in one write, so the two lists are never from different moments. */
export function setHeldSessions(ids: string[], running: string[]): Promise<void> {
  return update('setHeldSessions', (meta) => {
    meta.openSessions = ids;
    // Only a session held runs anything, or keeps what was scheduled when its claude went.
    meta.runningSessions = running.filter((id) => ids.includes(id));
    meta.scheduledWhenStopped = Object.fromEntries(Object.entries(meta.scheduledWhenStopped).filter(([id]) => ids.includes(id)));
    // A session no longer held cannot be the one to reopen on.
    if (meta.activeSession && !ids.includes(meta.activeSession)) meta.activeSession = null;
  });
}

export function getActiveSession(): Promise<string | null> {
  return serialize(async () => (await readMeta()).activeSession);
}

/** The session each project returned to, repoRoot -> id, that a build from before the tabs were a plugin kept, as `meta.json` still carries it in `extra`; an entry that is not text is left out. */
export function getFormerReturnTo(): Promise<Record<string, string>> {
  return serialize(async () => {
    const held = (await readMeta()).extra.activeSessionByProject;
    const entries = typeof held === 'object' && held !== null && !Array.isArray(held) ? Object.entries(held) : [];
    return Object.fromEntries(entries.filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
  });
}

/** Remember a session as the one on show at the next launch. */
export function setActiveSession(id: string | null): Promise<void> {
  return update('setActiveSession', (meta) => {
    meta.activeSession = id;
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

/** The notes a build from before notes were a plugin kept, session id -> text, as `meta.json` still carries them in `extra`; a value that is not text is left out. */
export function getFormerNotes(): Promise<Record<string, string>> {
  return serialize(async () => {
    const held = (await readMeta()).extra.notes;
    const entries = typeof held === 'object' && held !== null && !Array.isArray(held) ? Object.entries(held) : [];
    return Object.fromEntries(entries.filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].trim() !== ''));
  });
}

/** The set-aside marks `meta.json` holds from before set aside was a plugin the app ships (decision 0394), read as that build read them: `setAside`, or its older spelling `later`, with each tab an older file still lists as paused set aside whenever, from now. */
export function getFormerSetAside(): Promise<Record<string, SetAside>> {
  return serialize(async () => {
    const { extra } = await readMeta();
    return setAsideWithPaused(setAsideOf(extra.setAside ?? extra.later), extra.pausedSessions, Date.now());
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
  ipcMain.handle('meta:getFinished', () => getFinished());
  ipcMain.handle('meta:finish', (_event, ids: string[]) => finish(ids));
  ipcMain.handle('meta:unfinish', (_event, ids: string[], by: unknown) => unfinish(ids, by === 'resume' ? by : undefined));
  ipcMain.handle('meta:getHeldSessions', () => getHeldSessions());
  ipcMain.handle('meta:getActiveSession', () => getActiveSession());
  ipcMain.on('meta:setActiveSession', (_event, id: string | null) => {
    void setActiveSession(id);
  });
  ipcMain.handle('meta:getRunningSessions', () => getRunningSessions());
  ipcMain.handle('meta:getNeedsYouSeen', () => getNeedsYouSeen());
  ipcMain.on('meta:setNeedsYouSeen', (_event, seen: unknown) => {
    void setNeedsYouSeen(seen as MatchSeen);
  });
  ipcMain.on('meta:holdSessionLink', (_event, id: unknown, kind: unknown, url: unknown) => {
    if (typeof id === 'string' && typeof kind === 'string' && typeof url === 'string') void addHeldLink(id, kind, url);
  });
  ipcMain.handle('meta:getScheduledWhenStopped', () => getScheduledWhenStopped());
  ipcMain.on('meta:setScheduledWhenStopped', (_event, bySession: Record<string, unknown>) => {
    void setScheduledWhenStopped(bySession);
  });
  ipcMain.on('meta:setHeldSessions', (_event, ids: string[], running: string[]) => {
    void setHeldSessions(ids, running);
  });
  ipcMain.handle('meta:getActiveProject', () => getActiveProject());
  ipcMain.on('meta:setActiveProject', (_event, folder: string | null) => {
    void setActiveProject(folder);
  });
  ipcMain.handle('meta:getUiState', () => getUiState());
  ipcMain.on('meta:setUiState', (_event, state: UiState) => {
    void setUiState(state);
  });
}
