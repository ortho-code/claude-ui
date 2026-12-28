import { sessionById } from '../../../state/views';
import { hostOf } from '../builtin';
import type { Asks } from '../../contract';
import { sessionMenuItems, showInList, worktreeItems } from './actions';
import { revealGroup, revealProject } from './reveal';
import { selectProject } from './switcher';

/**
 * The sidebar's answers to the asks the app's own panels can make (`Asks`): select a project, show a session in the list, bring a project's heading or a group's into view and a session's menu.
 * renderer.ts hands them to the tree with the terminal area's (claude/asks.ts), and the host of each of those panels carries them as they are.
 */
export const sessionsAnswers: Pick<Asks, 'selectProject' | 'showInList' | 'revealProject' | 'revealGroup' | 'sessionMenu' | 'checkoutMenu'> = {
  selectProject: (repoRoot) => selectProject(repoRoot),
  sessionMenu: (id, from, own) => {
    const session = sessionById(id);
    return session ? sessionMenuItems(session, from, own) : null;
  },
  checkoutMenu: (id) => {
    const session = sessionById(id);
    return session ? worktreeItems(session) : null;
  },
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
