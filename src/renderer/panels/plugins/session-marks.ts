import { store } from '../../state/app';
import type { SessionSurface } from '../contract';
import type { MarkPlace, SessionMarkSaid } from './app-api';

/**
 * THE MARKS PLUGINS DRAW ON A SESSION, by full name: what each says of a session on a surface, which whatever draws the session asks, the session list's row, a panel's row naming it and its tab alike, so a list or a tab bar of anyone's draws every plugin's marks (decision 0380).
 */

/** A plugin's mark as the app holds it: its full name, its icon, where the session list's row draws it, and what it says of a session, already guarded, null where it says nothing or threw. */
export interface RegisteredMark {
  name: string;
  icon: string;
  at: MarkPlace;
  said(session: string, surface: SessionSurface): SessionMarkSaid | null;
}

/** Every place the session list's row draws a mark, which `register` checks a mark's `at` against. */
export const MARK_PLACES: readonly MarkPlace[] = ['line', 'end', 'edge'];

const marks = new Map<string, RegisteredMark>();

/** The store's word of which marks there are, so whatever draws them draws again as one comes or goes. */
const told = (): void => store.set({ sessionMarks: [...marks.keys()].sort() });

/** Hold `mark` until what this answers is called. */
export function registerSessionMark(mark: RegisteredMark): () => void {
  marks.set(mark.name, mark);
  told();
  return () => {
    if (marks.get(mark.name) !== mark) return;
    marks.delete(mark.name);
    told();
  };
}

/** Whether a mark of this full name is held. */
export const isMarkRegistered = (name: string): boolean => marks.has(name);

/** What each mark says of `session` on `surface`, by full name, those saying nothing left out. */
export function marksOf(session: string, surface: SessionSurface): { name: string; icon: string; at: MarkPlace; said: SessionMarkSaid }[] {
  return [...marks.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((mark) => {
      const said = mark.said(session, surface);
      return said === null ? [] : [{ name: mark.name, icon: mark.icon, at: mark.at, said }];
    });
}
