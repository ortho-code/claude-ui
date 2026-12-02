/**
 * A mark on a row that counts what a session has and lists it on a click: an icon, a count, and a menu that `open` puts up against the mark.
 * Hidden until the row says otherwise; `className` names which mark it is.
 * `menu-badge` on it is what makes it a control, its pointer and its hover (rows.css), so a mark that has nothing to list for a while, as the worktree mark of a session that worked in one worktree, takes it off, and `updateRow` marks it as one that only informs (`informsOnly`), so a press on it then does nothing.
 */
export function menuBadge(className: string, icon: string, open: (anchor: HTMLElement) => void): { badge: HTMLElement; count: HTMLElement } {
  const badge = document.createElement('span');
  badge.className = `menu-badge ${className}`;
  badge.hidden = true;
  const iconEl = document.createElement('span');
  iconEl.className = 'badge-icon';
  iconEl.innerHTML = icon;
  const count = document.createElement('span');
  count.className = 'badge-text';
  badge.append(iconEl, count);
  badge.addEventListener('click', (event) => {
    if (!badge.classList.contains('menu-badge')) return;
    // The part's own press opens the session; a press on the mark is the mark's.
    event.stopPropagation();
    open(badge);
  });
  return { badge, count };
}
