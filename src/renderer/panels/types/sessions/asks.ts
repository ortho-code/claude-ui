import { sessionById } from '../../../state/views';
import { hostOf } from '../builtin';
import type { Asks } from '../../contract';
import { sessionMenuItems, setAsideNamed, showInList, worktreeItems } from './actions';
import { editNote } from '../../plugins/notes-api';
import { revealGroup, revealProject } from './reveal';
import { selectProject } from './switcher';

/**
 * The sidebar's answers to the asks every panel can make (`Asks`): select a project, show a session in the list, bring a project's heading or a group's into view, a session's menu, Set aside… for sessions, as the bar asks it, and a session's note to edit, which notes opens while it is in force (`notes-api.ts`).
 * renderer.ts hands them to the tree with the terminal area's (claude/asks.ts), and every panel's host carries them as they are.
 */
export const sessionsAnswers: Pick<Asks, 'selectProject' | 'showInList' | 'revealProject' | 'revealGroup' | 'sessionMenu' | 'checkoutMenu' | 'setAside' | 'editNote'> = {
  selectProject: (repoRoot) => selectProject(repoRoot),
  setAside: (ids) => setAsideNamed(ids),
  sessionMenu: (id, from, own) => {
    const session = sessionById(id);
    return session ? sessionMenuItems(session, from, own) : null;
  },
  checkoutMenu: (id) => {
    const session = sessionById(id);
    return session ? worktreeItems(session) : null;
  },
  editNote: (id) => void editNote(id),
  showInList: (id) => {
    const session = sessionById(id);
    if (session) showInList(session);
  },
  revealProject: (repoRoot) => {
    hostOf('sessions').bringIntoView();
    revealProject(repoRoot);
  },
  revealGroup: (repoRoot, groupId) => {
    hostOf('sessions').bringIntoView();
    revealGroup(repoRoot, groupId);
  },
};
