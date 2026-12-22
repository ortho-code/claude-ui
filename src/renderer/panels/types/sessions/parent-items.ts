import { childrenOf } from '../../../../shared/sessions/parents';
import type { SessionSummary } from '../../../../shared/types';
import { entityKey, sessionLabel } from '../../../rules/sessions';
import { store } from '../../../state/app';
import { attachToParent, carryOver, detachFromParent, makeParent, removeAsParent } from '../../../state/groups';
import { sessionById } from '../../../state/views';
import type { AppItem } from '../../../rules/session-actions';
import type { MenuItem } from '../../../ui/menu';
import { showToast } from '../../../ui/toast';
import { hostOf } from '../builtin';
import { tellContinued } from '../../plugins/session-life';

/**
 * A session's items for its piece of work: making it the parent the work hangs from, or attaching it to one, and the way back out of either.
 * A parent's children sit in its group, which Attach to a parent moves them into.
 */
export function parentItems(session: SessionSummary): AppItem[] {
  const key = entityKey(session);
  const { groupState } = store.get();
  if (groupState.parents.includes(key)) return [{ name: 'remove-parent', item: { label: 'Remove as parent', onSelect: () => void removeAsParentFor(session) } }];
  if (key in groupState.parentOf) {
    return [
      { name: 'make-parent', item: { label: 'Make parent', disabled: 'Detach it from its parent first: a piece of work is one level deep' } },
      { name: 'detach-from-parent', item: { label: 'Detach from parent', onSelect: () => void detachFromParent([key]) } },
    ];
  }
  const parents = parentsFor(session);
  return [
    { name: 'make-parent', item: { label: 'Make parent', onSelect: () => void makeParent(key) } },
    {
      name: 'attach-to-parent',
      item:
        parents.length > 0
          ? { label: 'Attach to a parent', submenu: parents.map((parent) => ({ label: sessionLabel(parent), onSelect: () => void attachToParent([key], entityKey(parent)) })) }
          : { label: 'Attach to a parent', disabled: 'No parent in this project to attach it to' },
    },
  ];
}

/** The parents a session can be attached to: those of its project that are not finished, since a finished parent's work is done. */
function parentsFor(session: SessionSummary): SessionSummary[] {
  const { sessions, groupState, finished } = store.get();
  const parents = new Set(groupState.parents);
  return sessions.filter((s) => parents.has(entityKey(s)) && s.repoRoot === session.repoRoot && !finished.has(entityKey(s)));
}

/** A parent no longer one; where that detached children, the toast says how many, with an Undo that puts them back under it. */
async function removeAsParentFor(session: SessionSummary): Promise<void> {
  const key = entityKey(session);
  const children = childrenOf(store.get().groupState, key);
  await removeAsParent(key);
  if (children.length === 0) return;
  const count = children.length === 1 ? '1 session' : `${children.length} sessions`;
  showToast(`"${sessionLabel(session)}" is no longer a parent; ${count} detached`, false, [
    {
      label: 'Undo',
      run: () => void makeParent(key).then(() => attachToParent(children, key)),
    },
  ]);
}

/**
 * Run a move of sessions to another group, and where it took children away from their parent, since a child is always in its parent's group, say so in a toast whose Undo attaches them again, which moves them back into the parent's group.
 * `run` settles once the move is written.
 */
export async function movedOutOfWork(keys: readonly string[], run: () => Promise<unknown>): Promise<void> {
  const before = store.get().groupState.parentOf;
  await run();
  const after = store.get().groupState.parentOf;
  const detached = keys.filter((key) => key in before && !(key in after));
  if (detached.length === 0) return;
  const one = detached.length === 1 ? sessionById(detached[0]!) : null;
  const words = one ? `"${sessionLabel(one)}" was detached from its parent` : `${detached.length} sessions were detached from their parent`;
  showToast(`${words}, since a child stays in its parent's group`, false, [
    {
      label: 'Undo',
      run: () => void Promise.all(detached.map((key) => attachToParent([key], before[key]!))),
    },
  ]);
}

/**
 * New session from here: a session started in the session's project, in its piece of work: a child of it when it is a parent, of its parent when it is a child, and of it made a parent first when it is neither, so a piece of work starts from any session in one press.
 * Filed before its tab is made, as a fork is, so it shows under its parent at once; unavailable where the session's folder is gone, `cannotRun` saying why.
 */
export function newSessionFromHereItem(session: SessionSummary, cannotRun: string | null): MenuItem {
  if (cannotRun) return { label: 'New session from here', disabled: cannotRun };
  return { label: 'New session from here', onSelect: () => void newSessionFromHere(session) };
}

async function newSessionFromHere(session: SessionSummary): Promise<void> {
  const key = entityKey(session);
  const { groupState } = store.get();
  if (!groupState.parents.includes(key) && !(key in groupState.parentOf)) await makeParent(key);
  const id = crypto.randomUUID();
  await carryOver(key, id);
  tellContinued(key, id, 'start');
  await hostOf('sessions').openNewSession(session.repoRoot, undefined, {}, id);
}
