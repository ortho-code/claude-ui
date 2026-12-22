import { childrenOf } from '../../shared/sessions/parents';
import type { GroupState } from '../../shared/types';
import { sessionLabel } from '../rules/sessions';
import type { ShownNesting } from '../state/structure';
import { iconMark, showIconMark } from '../ui/icon-mark';
import { CHILD_ICON, PARENT_ICON } from '../ui/svg';

/**
 * The marks of a piece of work, on a session's tab and its row in the list, each by one rule, as the scheduled clock is: the hub beside a parent, its tooltip counting its children, and the child's mark beside each child, its tooltip naming the parent.
 */
export function parentMark(className: string, pill = false): HTMLElement {
  return iconMark(`parent-mark ${className}`, PARENT_ICON, pill);
}

/** Show the hub for a head of the nesting drawn, named by the nesting's word for one, or hide it for any other session; says whether it shows. */
export function showParent(mark: HTMLElement, key: string, nesting: ShownNesting): boolean {
  if (!nesting.parents.includes(key)) return showIconMark(mark, null);
  const count = childrenOf(nesting, key).length;
  return showIconMark(mark, count === 0 ? `${nesting.headName}, with no sessions under it yet` : `${nesting.headName} of ${count === 1 ? '1 session' : `${count} sessions`}`);
}

export function childMark(className: string, pill = false): HTMLElement {
  return iconMark(`child-mark ${className}`, CHILD_ICON, pill);
}

/** Show the child's mark for a child, naming its parent by `labelOf` where the app has that session, or hide it for any other session; says whether it shows. */
export function showChild(mark: HTMLElement, key: string, groupState: GroupState, labelOf: (id: string) => string | undefined): boolean {
  const parent = groupState.parentOf[key];
  if (parent === undefined) return showIconMark(mark, null);
  const label = labelOf(parent);
  return showIconMark(mark, label === undefined ? 'Under a parent' : `Under "${label}"`);
}

/** A session's name by its id, as the store has it, for `showChild`. */
export const labelFrom =
  (find: (id: string) => Parameters<typeof sessionLabel>[0] | null) =>
  (id: string): string | undefined => {
    const session = find(id);
    return session ? sessionLabel(session) : undefined;
  };
