// Its headings are the section heading a list panel draws too.
import { sectionHeading } from '../../../ui/card';
import { kebabButton, openMenu, type MenuItem } from '../../../ui/menu';
import { groupJumpTargets, type GroupJumpTarget } from '../../../rules/session-list';
import { store } from '../../../state/app';
import { startBulk } from '../../../state/bulk';
import { mutedNeedsYou, projName, strengthNow } from '../../../state/views';
import { pressHeadingBox, rowsUnder, tickBox } from './bulk';
import { folderIcon, layersIcon } from '../../../ui/svg';
import { copyPathItems } from '../../../ui/copy-path';
import { setTooltip } from '../../../ui/tooltip';
import { deleteGroupById, groupMoveItems, projectMoveItems, promptNewGroup, renameGroupById, renameProject, withMoves } from './actions';
import { newSessionInGroupItem, newSessionItems, newSessionSplit } from './controls';
import { container, jumpTrees, projectFacts, type GroupSectionEls, type ProjectSectionEls, type FlatSectionEls } from './drawn';
import { toggleFold } from './folding';
import { revealGroup } from './reveal';
import { headingItems } from '../../plugins/heading-actions';
import { APP_GROUPING } from '../../../../shared/plugins/groupings';
import { appGroupsDrawn, groupingInForce, shownGroups } from '../../../state/structure';
// The index line down a group's sessions.
import '../../../ui/members-rail.css';
import './headings.css';

/**
 * THE SESSION LIST'S SECTIONS, each built once with its heading's controls: a project's, with its jump menu, its new-session split button and its options, and a group's, with its own split button and options over the well that holds its rows.
 * What they show — names, counts, folds, the rows — the draw writes into them on every render (list.ts).
 */

/** The places a project's jump goes, in the project as drawn, each dot from the statuses as they stand now: a status change repaints the rows' dots and does not draw the list again. */
function jumpTargetsNow(repoRoot: string): GroupJumpTarget[] {
  const tree = jumpTrees.get(repoRoot);
  if (!tree) return [];
  const view = store.get();
  return groupJumpTargets(tree, view.statuses, view.acked, view.needsYou, mutedNeedsYou(view), strengthNow(view));
}

// Its groups, then a rule and where its loose rows start, the one list for the heading's jump button and its menu's Jump to group.
function jumpItems(repoRoot: string): MenuItem[] {
  const items: MenuItem[] = [];
  for (const t of jumpTargetsNow(repoRoot)) {
    // A rule before the ungrouped entry: it is a different KIND of target, not another group.
    if (t.groupId === null && items.length > 0) items.push({ label: '', separator: true });
    items.push({
      label: t.name,
      count: t.count,
      badge: t.badge,
      muted: t.groupId === null,
      onSelect: () => revealGroup(repoRoot, t.groupId),
    });
  }
  return items;
}

/** A heading's box in bulk mode (bulk.ts): a press ticks every row under it, or unticks them all, and never folds the section. */
function headingBox(section: HTMLElement): HTMLElement {
  const box = tickBox();
  box.addEventListener('click', (event) => {
    event.stopPropagation();
    pressHeadingBox(section);
  });
  return box;
}

/**
 * Select sessions… in a heading's menu: bulk mode, with every row under the heading ticked, so a project's, a group's or a view's section's sessions are stopped, closed or finished in one go, or in the finished view made unfinished or deleted (docs/architecture/session-list.md § Selecting several).
 */
function selectItem(section: HTMLElement): MenuItem {
  const label = 'Select sessions…';
  const keys = rowsUnder(section);
  // A folded view's section draws no rows, where a folded project or group only hides them, so there is nothing drawn to tick.
  const folded = section.classList.contains('flat-section') && section.querySelector(':scope > .section-heading')?.getAttribute('aria-expanded') === 'false';
  if (folded) return { label, disabled: 'Folded: unfold it to select its sessions' };
  return keys.length === 0 ? { label, disabled: 'No sessions here' } : { label, onSelect: () => startBulk(keys) };
}

/**
 * Build a flat section once (flat.ts), such as a view's section (docs/architecture/session-list.md § Views with sections): the well its rows sit in, under a heading with its box, its caret, its name and its count, and a line under that for why it cannot answer or that it is empty, where `headed`.
 * Where `selectable`, the sidebar's list, whose rows follow its bulk mode, the heading has its options too, the section's name and Select sessions….
 * A press on the heading does what its last draw said (`onFold`); the caret shows only on a section that folds.
 */
export function createFlatSection(headed: boolean, selectable: boolean): FlatSectionEls {
  const section = document.createElement('section');
  section.className = 'flat-section';
  const rows = document.createElement('div');
  rows.className = 'flat-rows';
  if (!headed) {
    section.append(rows);
    return { section, rows, heading: null, onFold: null };
  }
  const { heading, caret, label, count } = sectionHeading('bar');
  heading.prepend(headingBox(section));
  // The heading's name is cut at the sidebar's width: here it is whole.
  if (selectable) heading.append(kebabButton('section-kebab', 'Section options', () => [{ label: label.textContent, header: [] }, selectItem(section)]));
  const note = document.createElement('p');
  note.className = 'flat-note';
  section.append(heading, note, rows);
  const els: FlatSectionEls = { section, rows, heading: { heading, caret, label, count, note }, onFold: null };
  heading.addEventListener('click', () => els.onFold?.());
  return els;
}

// Build a project section once; its contents (name, count, caret, rows) are drawn by reconcileProjectSections, on this render and every later one.
export function createProjectSection(name: string): ProjectSectionEls {
  const section = document.createElement('section');
  section.className = 'project';

  const { heading, caret, icon, label, count } = sectionHeading('project', folderIcon(14));
  setTooltip(label, name); // full path on hover
  heading.prepend(headingBox(section));
  // Jump straight to one of this project's groups instead of scrolling for it.
  // The heading is position:sticky, so this trigger is on screen the whole time you scroll the project — which is what makes a menu enough here, rather than a panel that would cost a line of height per project.
  // reconcileProjectSections hides it below 2 targets.
  const groupsBtn = document.createElement('button');
  groupsBtn.className = 'icon-btn project-groups';
  groupsBtn.innerHTML = layersIcon(14);
  groupsBtn.hidden = true;
  setTooltip(groupsBtn, 'Jump to a group');
  groupsBtn.addEventListener('click', (event) => {
    event.stopPropagation(); // don't collapse the project
    // Followed while open, so its dots keep up with the list, and closed once the project has nowhere else to jump, as the button is hidden then.
    openMenu(groupsBtn, jumpItems(name), () => (jumpTargetsNow(name).length < 2 ? null : jumpItems(name)));
  });
  heading.append(groupsBtn);
  const { split, add, addCaret } = newSessionSplit({
    addClass: 'project-add',
    caretClass: 'project-add-caret',
    plusSize: 12,
    tooltip: 'New session in this project',
    where: () => ({ repoRoot: name }),
  });
  heading.append(split);
  // Project options: the ways to add something here together, the "+" and its caret's among them; the project's own; the jump button's places; and the moves last (`withMoves`).
  // The button is left out below two places for the room on the heading, which a menu has, so there the item is listed, unavailable and saying why.
  const kebab = kebabButton('project-kebab', 'Project options', () =>
    withMoves(projectMoveItems(name), [
      // The heading's name is cut at the sidebar's width: here it is whole, with the folder it stands for.
      { label: projName(name, store.get()), header: [name] },
      ...newSessionItems(name, projectFacts.get(name)),
      newSessionInGroupItem(name),
      // New group… makes one of your own groups, so it goes while a plugin's grouping is drawn, which can add its own here.
      ...(appGroupsDrawn(store.get()) ? [{ label: 'New group…', onSelect: () => void promptNewGroup(name) }] : []),
      ...headingItems({ kind: 'project', project: name }, 'create'),
      { label: '', separator: true },
      selectItem(section),
      { label: 'Rename…', onSelect: () => void renameProject(name) },
      ...copyPathItems(name),
      ...headingItems({ kind: 'project', project: name }, 'own'),
      { label: '', separator: true },
      jumpTargetsNow(name).length < 2 ? { label: 'Jump to group', disabled: 'Nowhere else to jump to in this project' } : { label: 'Jump to group', submenu: jumpItems(name) },
    ]),
  );
  heading.append(kebab);
  // Toggle in place (CSS hides the rows) so the sidebar doesn't rebuild and flicker.
  // Keep the clicked heading anchored: a sticky heading otherwise snaps between stuck and natural position as its rows appear/disappear, which reads as a jump.
  heading.addEventListener('click', () => {
    // Not collapsible in a single-project view: hiding the one project you're looking at leaves an empty sidebar.
    // The heading is a title there, and applyFolds drops its caret to say so.
    if (store.get().activeProject !== null) return;
    const before = heading.getBoundingClientRect().top;
    toggleFold('projects', name);
    container.scrollTop += heading.getBoundingClientRect().top - before;
  });
  section.appendChild(heading);
  // The line a group shows when it is empty, for a project whose sessions are all finished; reconcileProjectSections writes it and places it.
  const allFinishedLine = document.createElement('div');
  allFinishedLine.className = 'section-empty';

  return { section, heading, caret, count, icon, label, groupsBtn, addCaret, addBtn: add, allFinishedLine };
}

// Build a group's sub-section once: a heading (lighter than the project's, no divider, and sticky under it) over an indented well that holds its rows.
// Contents are updated on later renders.
export function createGroupSection(id: string): GroupSectionEls {
  const section = document.createElement('section');
  section.className = 'group';

  const { heading, caret, label, count } = sectionHeading('bar', layersIcon(13));
  heading.prepend(headingBox(section));
  // Start a session already in this group, from a split button like the project heading's.
  const { split, add, addCaret } = newSessionSplit({
    addClass: 'group-add',
    caretClass: 'group-add-caret',
    plusSize: 14,
    tooltip: 'New session in this group',
    where: () => {
      const repoRoot = shownGroups(store.get()).groups.find((g) => g.id === id)?.repoRoot;
      return repoRoot ? { repoRoot, groupId: id } : null;
    },
  });
  // Group options: the ways to start a session in it, the "+" and its caret's, the group's own, and the moves last (`withMoves`).
  const kebab = kebabButton('group-kebab', 'Group options', () => {
    const view = store.get();
    const group = shownGroups(view).groups.find((g) => g.id === id);
    const repoRoot = group?.repoRoot;
    const grouping = groupingInForce(view);
    // Rename…, Delete group and the moves write your own groups; a plugin's grouping gives its own items here instead.
    const own: MenuItem[] = grouping === 'app' ? [{ label: 'Rename…', onSelect: () => void renameGroupById(id) }, { label: 'Delete group', onSelect: () => void deleteGroupById(id) }] : [];
    const heading = grouping === null || !repoRoot ? null : ({ kind: 'group', project: repoRoot, grouping: grouping === 'app' ? APP_GROUPING : grouping.name, group: id } as const);
    const items: MenuItem[] = [
      // The heading's name is cut at the sidebar's width: here it is whole, with the project it is in.
      ...(group ? [{ label: group.name, header: repoRoot ? [projName(repoRoot, view)] : [] }] : []),
      ...(repoRoot ? [...newSessionItems(repoRoot, projectFacts.get(repoRoot), id), ...(heading ? headingItems(heading, 'create') : []), { label: '', separator: true }] : []),
      selectItem(section),
      ...own,
      ...(heading ? headingItems(heading, 'own') : []),
    ];
    return grouping === 'app' ? withMoves(groupMoveItems(id), items) : items;
  });
  heading.append(split, kebab);
  heading.addEventListener('click', () => {
    toggleFold('groups', id);
  });

  // The rows live in their own element so the indent and its rail wrap the whole group, which is what shows where a group ends without needing to read the next heading.
  const members = document.createElement('div');
  members.className = 'group-members members-rail';
  const empty = document.createElement('div');
  empty.className = 'section-empty'; // its text depends on the project's folder, so reconcileProjectSections writes it
  members.append(empty);

  section.append(heading, members);
  return { section, heading, caret, label, count, addCaret, addBtn: add, members, empty };
}
