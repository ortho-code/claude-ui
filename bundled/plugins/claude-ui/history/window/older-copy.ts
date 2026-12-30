import type { AppApi, SessionInfo, SessionMark } from '@ortho-code/claude-ui-plugin-kit/app';
import { showOlderCopy } from './transcript-reader';
import './older-copy.css';

/** What a session's older copies say, a line each, or null for none: the mark's tooltip and the row's say the same. */
export function olderCopyLines(app: AppApi, copies: SessionInfo['supersededCopies']): string | null {
  if (copies.length === 0) return null;
  return copies.map(({ at, missing }) => `An older copy of this session, replaced ${app.look.momentInLanguage(at)}, has ${missing === 0 ? 'no request' : missing === 1 ? '1 request' : `${missing} requests`} the current one lacks.`).join('\n');
}

/**
 * The mark of a session with an older copy of its transcript, one another copy replaced, on its row in the session list: what was said only in that copy, such as while two claudes ran the session at once, is not in its history.
 * It goes when Claude Code's cleanup deletes the copy.
 * A press reads the newest copy in the session's history, and only that, on any session not finished, whose row opens nothing on a press either.
 */
export function olderCopyMark(app: AppApi): SessionMark {
  return {
    id: 'older-copy',
    icon: 'copy',
    of: (session, { surface }) => {
      const lines = olderCopyLines(app, session.supersededCopies);
      const newest = session.supersededCopies.at(-1);
      if (surface !== 'row' || lines === null || !newest) return null;
      if (session.finished) return { mark: { tooltip: lines }, tooltipLine: lines };
      const press = (): void => showOlderCopy(app, session.id, newest.stamp);
      return { mark: { tooltip: `${lines}\nClick to read ${session.supersededCopies.length === 1 ? 'it' : 'the newest'} in the history.`, press }, tooltipLine: lines };
    },
  };
}
