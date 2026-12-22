import type { ShownNesting } from '../state/structure';
import { iconMark, showIconMark } from '../ui/icon-mark';
import { PARENT_ICON } from '../ui/svg';

/**
 * The hub of a head of the nesting drawn, on a session's tab and its row in the list, by one rule, as the scheduled clock is: its tooltip names it by the nesting's word for a head and counts the sessions under it.
 */
export function parentMark(className: string, pill = false): HTMLElement {
  return iconMark(`parent-mark ${className}`, PARENT_ICON, pill);
}

/** Show the hub for a head of the nesting drawn, or hide it for any other session; says whether it shows. */
export function showParent(mark: HTMLElement, key: string, nesting: ShownNesting): boolean {
  if (!nesting.parents.includes(key)) return showIconMark(mark, null);
  const count = Object.values(nesting.parentOf).filter((head) => head === key).length;
  return showIconMark(mark, count === 0 ? `${nesting.headName}, with no sessions under it yet` : `${nesting.headName} of ${count === 1 ? '1 session' : `${count} sessions`}`);
}
