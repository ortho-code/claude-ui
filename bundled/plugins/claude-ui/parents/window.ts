import type { AppApi, SessionActionItem, SessionInfo } from '@ortho-code/claude-ui-plugin-kit/app';
import { attached, carried, childrenOf, detached, finishedWithAfter, finishedWithAny, isParent, letGo, made, parentOf, parentsIn, removed, type Keeps } from './window/parents';

/**
 * Parents' window code, loaded as the window starts, since a fork, a `/clear`'s successor and a session started from another are filed in the work they go on from before their first draw.
 * A session's part is `{ parent: true }` on a parent and `{ of, finishedWith? }` on a child; the manifest's nesting `work` draws them.
 */
export function activate(app: AppApi): void {
  const parts = (): ReadonlyMap<string, unknown> => app.sessionData.all();
  const keep = (keeps: Keeps): Promise<unknown> => Promise.all(keeps.map(([id, part]) => app.sessionData.keep(id, part)));
  // Its items and its mark stand for its pieces of work only while its nesting is the one drawn, and its finish takes a parent's children only then.
  const drawn = (): boolean => app.structure.nesting() === `${app.plugin.name}/work`;
  const titleOf = (id: string): string => `"${app.sessions.byId(id)?.title ?? id.slice(0, 8)}"`;
  const unfinished = (id: string): boolean => app.sessions.byId(id)?.finished === false;

  /** Remove as parent; where that let children go, a toast says how many, with an Undo that puts them back under it. */
  const removeAsParent = async (session: SessionInfo): Promise<void> => {
    const children = childrenOf(parts(), session.id);
    await keep(removed(parts(), session.id));
    if (children.length === 0) return;
    const count = children.length === 1 ? '1 session' : `${children.length} sessions`;
    app.look.toast(`"${session.title}" is no longer a parent; ${count} detached`, [{ label: 'Undo', run: () => void keep(made(parts(), session.id)).then(() => keep(attached(parts(), children, session.id))) }]);
  };

  /** The parents `session` can be attached to: those of its project that are not finished, since a finished parent's work is done. */
  const parentsFor = (session: SessionInfo): SessionInfo[] => parentsIn(parts()).flatMap((id) => {
    const parent = app.sessions.byId(id);
    return parent !== null && parent.repoRoot === session.repoRoot && !parent.finished && parent.id !== session.id ? [parent] : [];
  });

  const item = (id: string, place: 'organise' | 'open', make: (session: SessionInfo) => SessionActionItem | null): void => void app.actions.register({ id, place, item: (session) => (drawn() ? make(session) : null) });
  // In the order the app's own menu had them: a parent has Remove as parent; a child, Make parent unavailable and Detach from parent; any other session, Make parent and Attach to a parent.
  item('make', 'organise', (session) =>
    isParent(parts(), session.id) ? null : parentOf(parts(), session.id) !== undefined ? { label: 'Make parent', unavailable: 'Detach it from its parent first: a piece of work is one level deep' } : { label: 'Make parent', run: () => void keep(made(parts(), session.id)) },
  );
  item('remove', 'organise', (session) => (isParent(parts(), session.id) ? { label: 'Remove as parent', run: () => void removeAsParent(session) } : null));
  item('attach', 'organise', (session) => {
    if (isParent(parts(), session.id) || parentOf(parts(), session.id) !== undefined) return null;
    const parents = parentsFor(session);
    return parents.length === 0 ? { label: 'Attach to a parent', unavailable: 'No parent in this project to attach it to' } : { label: 'Attach to a parent', submenu: parents.map((parent) => ({ label: parent.title, run: () => void keep(attached(parts(), [session.id], parent.id)) })) };
  });
  item('detach', 'organise', (session) => (parentOf(parts(), session.id) === undefined ? null : { label: 'Detach from parent', run: () => void keep(detached(parts(), [session.id])) }));

  // New session from here: a session started in the session's project, in its piece of work, the session made a parent first where it is neither one nor a child, so a piece of work starts from any session in one press.
  item('new-from-here', 'open', (session) =>
    session.unstartable !== null
      ? { label: 'New session from here', unavailable: session.unstartable }
      : {
          label: 'New session from here',
          run: async () => {
            await keep(made(parts(), session.id));
            await app.sessions.start(session.repoRoot, { from: session.id });
          },
        },
  );

  app.marks.register({
    id: 'child',
    icon: 'child',
    of: (session) => {
      const parent = drawn() ? parentOf(parts(), session.id) : undefined;
      if (parent === undefined) return null;
      const title = app.sessions.byId(parent)?.title;
      return { mark: { tooltip: title === undefined ? 'Under a parent' : `Under "${title}"` } };
    },
  });

  app.sessions.onContinued((from, to) => void keep(carried(parts(), from, to)));
  app.sessions.onDelete((ids) => void keep(letGo(parts(), ids)));
  app.sessions.onFinish((ids, act) => void keep(finishedWithAfter(parts(), ids, act)));
  app.sessions.widenUnfinish((ids) => finishedWithAny(parts(), ids));

  // A finish takes each parent's unfinished children, asking first while the option `ask` is on, and, from the bar of selecting several, whatever it says where a child was not ticked.
  app.sessions.widenFinish((ids, { ticked }) => {
    if (!drawn()) return null;
    const parents = ids.filter((id) => isParent(parts(), id));
    const children = parents.flatMap((parent) => childrenOf(parts(), parent)).filter(unfinished);
    if (children.length === 0) return null;
    const unticked = ticked ? children.filter((child) => !ids.includes(child)) : [];
    const more = children.filter((child) => !ids.includes(child));
    if (app.options.get().ask === false && unticked.length === 0) return { more };
    const sessions = children.length === 1 ? '1 session' : `${children.length} sessions`;
    const withIt = children.filter((child) => !unticked.includes(child));
    return {
      more,
      ask: {
        title: parents.length === 1 ? `Finish ${titleOf(parents[0]!)} and its ${sessions}?` : `Finish ${parents.length} parents and their ${sessions}?`,
        lines: [
          ...(withIt.length === 0 ? [] : [`With it: ${withIt.map(titleOf).join(', ')}.`]),
          ...(unticked.length === 0 ? [] : [`Not ticked, and finished with its parent all the same: ${unticked.map(titleOf).join(', ')}.`]),
          'Unfinishing the parent brings them back.',
        ],
      },
    };
  });
}
