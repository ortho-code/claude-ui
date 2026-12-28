import { entityKey, projectGoneReason, unstartableReason } from '../../rules/sessions';
import { store } from '../../state/app';
import { projectGone, projName, runWith, sessionById, visibleSessions } from '../../state/views';
import type { MenuItem } from '../../ui/menu';
import type { Asks, SessionSurface } from '../contract';
import type { SessionsApi } from './app-api';
import { guarded } from './guard';
import { startFor } from './session-life';
import { inMainOf, type WindowPlace } from './windows';

/** What a plugin's acts on sessions ask of the app: opening, starting, forking, finishing and stopping one, its menu, and its row in the list. */
type SessionArea = Pick<Asks, 'openSession' | 'openNewSession' | 'openWorktreeSession' | 'forkSession' | 'finishSessions' | 'stopTabs' | 'showInList'> & {
  sessionMenu(id: string, from: SessionSurface, own?: readonly MenuItem[]): MenuItem[] | null;
};

/** The sessions of `ids` a finish can take: those the app has, not finished already and no claude starting in their tab, each once. */
function unfinishedOf(ids: readonly string[]): string[] {
  const { finished } = store.get();
  return [...new Set(ids)].filter((id) => {
    const session = sessionById(id);
    return session !== null && !finished.has(entityKey(session)) && runWith(id)?.starting !== true;
  });
}

/** Why no session can start in a new worktree of `project`, its folder gone or no git repository, as its heading's menu has the item unavailable; null where nothing the app knows of it stands in the way. */
function noWorktreeReason(project: string): string | null {
  const view = store.get();
  if (projectGone(project, view)) return projectGoneReason(project);
  const sessions = visibleSessions(view).filter(({ repoRoot }) => repoRoot === project);
  return sessions.length > 0 && !sessions.some(({ isRepo }) => isRepo) ? `"${projName(project, view)}" is not a git repository.` : null;
}

/** What plugin `name` does with the sessions, in `app.sessions`: each act the app's own, with its question, its dialog and its toast; `toast` says why one cannot be done. */
export function sessionActsOf(name: string, area: SessionArea, place: WindowPlace, toast: (text: string) => void): Pick<SessionsApi, 'open' | 'reveal' | 'menuItems' | 'start' | 'startInWorktree' | 'fork' | 'finish' | 'stop'> {
  const inMain = inMainOf(name, place);
  /** Do `act` unless `reason` says it cannot be done, said before anything is brought into view for it. */
  const unlessRefused = async (reason: string | null, act: () => Promise<void>): Promise<void> => {
    if (reason === null) await act();
    else toast(reason);
  };
  return {
    open: (id, { prompt } = {}) => {
      inMain('a session opened');
      area.openSession(id, prompt);
    },
    reveal: (id) => {
      inMain('a session shown in the list');
      area.showInList(id);
    },
    menuItems: (id, surface, own) => {
      inMain('a session menu');
      return area.sessionMenu(id, surface, own);
    },
    start: (cwd, { from, before, name: called, prompt, group } = {}) => {
      if (place.self !== 'main') throw new Error(`${name} starts a session in a window of its own, which knows no session.`);
      return startFor(name, cwd, { from, before }, (folder, id) => area.openNewSession(folder, group, { name: called, prompt }, id));
    },
    startInWorktree: (project, { group } = {}) => {
      inMain('a session started in a worktree');
      return unlessRefused(noWorktreeReason(project), () => area.openWorktreeSession(project, group));
    },
    fork: (id) => {
      inMain('a session forked');
      const session = sessionById(id);
      return session ? unlessRefused(unstartableReason(session), () => area.forkSession(id)) : Promise.resolve();
    },
    finish: async (ids) => {
      inMain('a finish');
      const taken = unfinishedOf(ids);
      return taken.length > 0 && area.finishSessions(taken);
    },
    stop: (ids, { close, toast: stopped }) => {
      area.stopTabs(ids, close, {
        said: stopped.said,
        undo: () => {
          guarded(name, 'its stop toast’s undo', () => stopped.undo());
        },
      });
    },
  };
}
