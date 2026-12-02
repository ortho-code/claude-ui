import { childrenOf } from '../../shared/sessions/parents';
import type { GroupState } from '../../shared/types';
import { iconMark, showIconMark } from '../ui/icon-mark';
import { PARENT_ICON } from '../ui/svg';

/**
 * The hub beside a session that is a parent, the session a piece of work hangs from: on its tab and its row in the list, by one rule, as the set-aside mark is.
 * Its tooltip says how many sessions are its children.
 */
export function parentMark(className: string, pill = false): HTMLElement {
  return iconMark(`parent-mark ${className}`, PARENT_ICON, pill);
}

/** Show the hub for a parent, or hide it for any other session; says whether it shows. */
export function showParent(mark: HTMLElement, key: string, groupState: GroupState): boolean {
  if (!groupState.parents.includes(key)) return showIconMark(mark, null);
  const count = childrenOf(groupState, key).length;
  return showIconMark(mark, count === 0 ? 'Parent, with no sessions under it yet' : `Parent of ${count === 1 ? '1 session' : `${count} sessions`}`);
}
