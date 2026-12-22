import type { SessionSummary } from '../../../../shared/types';
import { flash } from '../../../ui/flash';
import { entityKey } from '../../../rules/sessions';
import { store } from '../../../state/app';
import { listViewOf } from '../../../state/list-view';
import { container, groupSections, projectSections, sidebarRows } from './drawn';
import { unfold } from './folding';
import { shownGroups } from '../../../state/structure';

/**
 * BRINGING SOMETHING IN THE SESSION LIST INTO VIEW: a session's row, a project's heading or a group's, unfolding on the way — the sidebar's answers to the asks (asks.ts), which the tab bar and the panels make, and what a heading's jump menu and a new group do.
 * The sticky headings' height is measured here after each draw and before each reveal (`syncStickyOffset`), since a reveal lands its target clear of them.
 */

// Reveal a session's row in the sidebar, unfolding its project, group and parent, for a press that asks to see it there (`showInList`).
// Answers whether the list has drawn the row: it has not while the list is on another project, a filter leaves the session out, or the session is finished or being deleted.
export function revealSession(session: SessionSummary): boolean {
  // Its group can be collapsed too, and then the row is hidden even with the project open, and so can its parent's children.
  // A view not by project folds nothing, so it leaves the folds as they are for one that is.
  const state = store.get();
  const shown = shownGroups(state);
  const groupId = shown.groupOf[entityKey(session)];
  const parentId = shown.parentOf[entityKey(session)];
  if (listViewOf(state)?.groupBy === 'project') {
    if (parentId) unfold('parents', parentId);
    if (groupId) unfold('groups', groupId);
    unfold('projects', session.repoRoot);
  }
  const row = sidebarRows.rows.find(entityKey(session));
  following = null;
  if (!row) return false;
  // A list out of sight has no layout to scroll, so the row is landed on once the list is on show again.
  if (container.getClientRects().length === 0) {
    following = session;
    return true;
  }
  // Scroll only the sidebar list (scrollIntoView would also scroll the page and shift the whole app).
  // Land the row clear of EVERYTHING pinned above it: the project heading always, plus its group's heading when the row sits in a group — that one is sticky too, and a fixed offset for the project heading alone left the row half-hidden behind it.
  const groupHeading = groupId ? groupSections.find(groupId)?.heading : undefined;
  syncStickyOffset();
  const pinned = stickyOffset + (groupHeading?.getBoundingClientRect().height ?? 0);
  landOn(row, pinned + REVEAL_GAP);
  return true;
}

/** How many frames a landing keeps itself in place: the rows around it are drawn a few frames after it, not in the first. */
const LANDING_FRAMES = 8;

/**
 * Scroll the list so `target`'s top sits `below` its top, and keep it there for the next few frames: a row never drawn holds a place of a guessed height until it comes into sight (rows.css), so the target moves once the rows around it are drawn.
 */
function landOn(target: Element, below: number): void {
  const off = (): number => target.getBoundingClientRect().top - container.getBoundingClientRect().top - below;
  container.scrollTop += off();
  let frames = 0;
  const again = (): void => {
    const still = off();
    if (Math.abs(still) >= 1) container.scrollTop += still;
    if (++frames < LANDING_FRAMES) requestAnimationFrame(again);
  };
  requestAnimationFrame(again);
}

/** A little air between a revealed row and the headings pinned above it, so it doesn't sit flush. */
const REVEAL_GAP = 6;

/** The session last revealed while the list was out of sight, such as behind a folded sidebar, whose row is landed on when the list next takes up room; null once landed or overtaken by another reveal. */
let following: SessionSummary | null = null;
new ResizeObserver(() => {
  if (following && container.getClientRects().length > 0) revealSession(following);
}).observe(container);

/**
 * In a view not by project, such as Recent, where no heading says where a project's or a group's sessions are, the tab bar's names land on the first row drawn of that project, the newest in Recent, or of that group, or of the project's sessions in no group for `null`, and flash it (decided 2026-11-04); true where such a view is on show, whether or not such a row is drawn.
 */
function revealInRecent(holds: (session: SessionSummary) => boolean): boolean {
  const state = store.get();
  if (listViewOf(state)?.groupBy === 'project') return false;
  const row = [...container.querySelectorAll<HTMLElement>('.session')].find((each) => {
    const session = sidebarRows.current.get(each.dataset.key ?? '');
    return session !== undefined && holds(session);
  });
  if (row) {
    landOn(row, REVEAL_GAP);
    flash(row);
  }
  return true;
}

// Scroll the (All-view) session list to a project's heading — used by the project name in the tab bar, so it links to where that project's sessions live.
export function revealProject(repoRoot: string): void {
  following = null;
  if (revealInRecent((session) => session.repoRoot === repoRoot)) return;
  unfold('projects', repoRoot);
  const els = projectSections.find(repoRoot);
  if (!els) return;
  landOn(els.section, 0);
  // Flashed as a group's heading is after a jump, so the tab bar's project and group labels do the same thing at their own level.
  flash(els.heading);
}

// The group headings pin below the project heading, so their sticky offset is its height.
// Measured rather than assumed: it moves with the type scale, and both this and the jump offset read the same element so they cannot drift apart.
// Measured where layout is worked out anyway: in the frame after a draw (`syncStickyOffsetSoon`), and by a reveal before it lands; measuring inside the draw made the browser lay out the whole list there and then.
let stickyOffset = 0;
let syncing = false;

/** Measure the sticky offset in the next frame, once however many draws ask before it. */
export function syncStickyOffsetSoon(): void {
  if (syncing) return;
  syncing = true;
  requestAnimationFrame(() => {
    syncing = false;
    syncStickyOffset();
  });
}

function syncStickyOffset(): void {
  const first = projectSections.values().next().value;
  if (!first) return;
  const height = Math.round(first.heading.getBoundingClientRect().height);
  if (!height || height === stickyOffset) return;
  stickyOffset = height;
  document.documentElement.style.setProperty('--project-heading-height', `${height}px`);
}

// Jump to one of a project's groups (or to where its ungrouped sessions start).
// Expands the target if it is folded — otherwise the jump lands on a heading with nothing under it — and lands it just below the project heading, whose height is MEASURED rather than assumed: it changes with the type scale, and a stale constant would tuck the target under the sticky heading.
export function revealGroup(repoRoot: string, groupId: string | null): void {
  following = null;
  const { groupOf } = shownGroups(store.get());
  if (revealInRecent((session) => session.repoRoot === repoRoot && (groupOf[entityKey(session)] ?? null) === groupId)) return;
  const els = projectSections.find(repoRoot);
  if (!els) return;
  unfold('projects', repoRoot);
  if (groupId !== null) unfold('groups', groupId);

  // A group lands at its section's top and flashes its heading: the heading is sticky, so where it is drawn is not where the group starts — pinned already from inside the group, at the group's end from below it.
  // The ungrouped remainder has no heading, so it lands on and flashes its first row, the one carrying .after-groups, the class that marks where the loose rows begin.
  const group = groupId !== null ? groupSections.find(groupId) : undefined;
  const landing: HTMLElement | null | undefined =
    groupId !== null
      ? group?.section
      : els.section.querySelector<HTMLElement>(':scope > .session.after-groups') ??
        els.section.querySelector<HTMLElement>(':scope > .session');
  if (!landing) return;

  landOn(landing, els.heading.getBoundingClientRect().height);
  flash(group?.heading ?? landing);
}
