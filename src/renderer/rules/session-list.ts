import type { NudgeStatus } from '@ortho-code/claude-ui-plugin-kit/app';
import type { DrawnStructure, NeedsYou, SessionGroup, SessionSummary } from '../../shared/types';
import { rollUp } from '../status/rollup';
import { DEFAULT_RANKING, type Strength } from '../status/shown';
import { entityKey, projectRootExists } from './sessions';

// Group by repo root so a repo's worktrees (and subdirectories) file under one heading.
export function groupByRepo(sessions: readonly SessionSummary[]):[string, SessionSummary[]][] {
  const groups = new Map<string, SessionSummary[]>();
  for (const session of sessions) {
    const list = groups.get(session.repoRoot) ?? [];
    list.push(session);
    groups.set(session.repoRoot, list);
  }
  return [...groups.entries()];
}

// Put grouped projects into the user's explicit order.
// A root with no slot yet keeps its incoming (recency) position at the END rather than the front: it is about to be seeded, and guessing a placement here would make it jump once the real order arrives.
export function orderProjects<T>(entries: [string, T][], order: readonly string[]): [string, T][] {
  const slot = new Map(order.map((root, i) => [root, i]));
  return entries
    .map((entry, i) => ({ entry, i, at: slot.get(entry[0]) }))
    .sort((a, b) => {
      if (a.at === undefined && b.at === undefined) return a.i - b.i;
      if (a.at === undefined) return 1;
      if (b.at === undefined) return -1;
      return a.at - b.at;
    })
    .map((x) => x.entry);
}

/** A project as the switcher and the session list draw it: the sessions shown under it, and when there are none because every one is finished, those. */
interface ProjectEntry {
  shown: SessionSummary[];
  finished: SessionSummary[];
}

/**
 * The projects to draw, in the order you set: one per root among `sessions`, and one, with nothing shown, per root in `finishedOnly` (`finishedOnlyProjects`).
 * The ONE place the switcher and the session list take their projects from, so the two never disagree about which projects there are or where each sits.
 */
export function projectEntries(sessions: readonly SessionSummary[], finishedOnly: ReadonlyMap<string, SessionSummary[]>, projectOrder: readonly string[]): [string, ProjectEntry][] {
  const entries: [string, ProjectEntry][] = groupByRepo(sessions).map(([repoRoot, shown]) => [repoRoot, { shown, finished: [] }]);
  for (const [repoRoot, finished] of finishedOnly) entries.push([repoRoot, { shown: [], finished }]);
  return orderProjects(entries, projectOrder);
}

/** The sessions that answer for a project's folder: those shown, or its finished ones when none is, which sit in the same folder. */
const folderWitnesses = ({ shown, finished }: ProjectEntry): SessionSummary[] => (shown.length > 0 ? shown : finished);

/** What a project's folder allows: whether it is a git repository, as any session in `known` there says, not only those the entry shows, since what is shown does not change what the folder is; and whether it is still there. */
export function folderFacts(repoRoot: string, entry: ProjectEntry, known: readonly SessionSummary[]): { isRepo: boolean; rootExists: boolean } {
  const witnesses = folderWitnesses(entry);
  return { isRepo: witnesses.some((s) => s.isRepo) || known.some((s) => s.repoRoot === repoRoot && s.isRepo), rootExists: projectRootExists(witnesses) };
}

export interface GroupedSessions {
  group: SessionGroup;
  sessions: SessionSummary[];
}

/** One project section of the session list: its groups, in registry order, and then the sessions that are in no group. */
export interface ProjectTree {
  repoRoot: string;
  /**
   * The project's groups in registry order, each with its members.
   * Empty ones are kept.
   */
  groups: GroupedSessions[];
  /**
   * Sessions in no group.
   * They render directly under the project heading, at full width.
   */
  loose: SessionSummary[];
  /** Sessions shown under this project, grouped and loose together (the heading's count). */
  count: number;
  /** Each parent drawn here with children drawn right under it, by its key, with theirs; empty where the view does not nest (`nest`). */
  children: ReadonlyMap<string, readonly string[]>;
  /** Each parent drawn here whose finished children the view leaves out, by its key, with them, last finished first; empty where the view does not nest (`withFinishedChildren`). */
  finishedChildren: ReadonlyMap<string, readonly SessionSummary[]>;
  /** Whether the project's folder is a git repository, as any session the app knows there says, not only the ones shown (gates the worktree option). */
  isRepo: boolean;
  /**
   * Whether the project's own folder is still there.
   * False means nothing new can be started in it — the sessions remain, as history to read or clean up.
   */
  rootExists: boolean;
  /** How many sessions it has finished when every one it has is, and so none is shown: the project stays, saying so; 0 for a project with any shown. */
  finished: number;
}

/** The sessions `floats` holds of first, the rest after them, each in the order they came: a stable partition, so a floated session rises inside whichever section it lands in rather than out of its group. */
export function floatedFirst(sessions: readonly SessionSummary[], floats: (session: SessionSummary) => boolean): SessionSummary[] {
  return [...sessions.filter(floats), ...sessions.filter((s) => !floats(s))];
}

/**
 * Arrange the visible sessions into project sections.
 * Projects follow the order you set (`projectOrder`, `orderProjects`), a project with no place in it yet going last; inside a project the groups come first in registry order, then the ungrouped remainder, each with the sessions `floats` holds of first and the rest in the order they came in (recency, since the caller sorts that way); with `nests`, each parent comes before them with its children under it (`underParents`), so a floated child stays under its parent.
 *
 * `hideEmptyGroups` is for filtering: a group whose sessions were all filtered out is noise in a search, but an empty group must stay visible normally — that is how a freshly created one is seen.
 * A root in `finishedOnly` is a project with no rows, its `finished` saying how many sessions it has finished (`finishedOnlyProjects`).
 * `known` is every session the app knows, filtered out or not, which answers for what a project's folder is: a filter changes what is shown, not whether the folder is a git repository.
 */
export function buildProjectTree(
  sessions: SessionSummary[],
  state: DrawnStructure,
  floats: (session: SessionSummary) => boolean,
  hideEmptyGroups = false,
  projectOrder: readonly string[] = [],
  finishedOnly: ReadonlyMap<string, SessionSummary[]> = new Map(),
  known: readonly SessionSummary[] = sessions,
  nests = false,
): ProjectTree[] {
  const groupsByProject = new Map<string, SessionGroup[]>();
  for (const group of state.groups) {
    // repoRoot null is reserved for a future cross-project group; nothing renders it yet.
    if (group.repoRoot === null) continue;
    const list = groupsByProject.get(group.repoRoot) ?? [];
    list.push(group);
    groupsByProject.set(group.repoRoot, list);
  }

  return projectEntries(sessions, finishedOnly, projectOrder).map(([repoRoot, entry]) => {
    const ordered = floatedFirst(entry.shown, floats);
    const projectGroups = groupsByProject.get(repoRoot) ?? [];
    const ids = new Set(projectGroups.map((g) => g.id));
    const children = new Map<string, string[]>();
    const nest = (list: SessionSummary[]): SessionSummary[] => {
      if (!nests) return list;
      const nested = underParents(list, state);
      for (const [parent, kids] of nested.children) children.set(parent, kids);
      return nested.sessions;
    };
    const groups = projectGroups
      .map((group) => ({ group, sessions: nest(ordered.filter((s) => state.groupOf[entityKey(s)] === group.id)) }))
      .filter((g) => !hideEmptyGroups || g.sessions.length > 0);
    // A session whose group belongs to ANOTHER project (it moved cwd, say) is loose here rather than invisible: a row must always show up under the project it actually belongs to.
    const loose = nest(ordered.filter((s) => !ids.has(state.groupOf[entityKey(s)] ?? '')));
    return {
      repoRoot,
      groups,
      loose,
      count: ordered.length,
      children,
      finishedChildren: new Map(),
      ...folderFacts(repoRoot, entry, known),
      finished: entry.shown.length > 0 ? 0 : entry.finished.length,
    };
  });
}

/**
 * One group's or the loose sessions' rows with each parent among them first, its children among them right under it, then every other session in the order given, so a piece of work sits together at the top of its group.
 * A child whose parent is not among them, as when a search leaves the parent out, stays where it was, with nothing to nest under.
 */
export function underParents(sessions: readonly SessionSummary[], state: DrawnStructure): { sessions: SessionSummary[]; children: Map<string, string[]> } {
  const shown = new Set(sessions.map(entityKey));
  const parents = new Set(state.parents);
  const children = new Map<string, SessionSummary[]>();
  for (const session of sessions) {
    const parent = state.parentOf[entityKey(session)];
    if (parent !== undefined && shown.has(parent)) children.set(parent, [...(children.get(parent) ?? []), session]);
  }
  const nested = new Set([...children.values()].flat().map(entityKey));
  const heads = sessions.filter((s) => parents.has(entityKey(s)));
  const rest = sessions.filter((s) => !parents.has(entityKey(s)) && !nested.has(entityKey(s)));
  return {
    sessions: [...heads.flatMap((head) => [head, ...(children.get(entityKey(head)) ?? [])]), ...rest],
    children: new Map([...children].map(([parent, kids]) => [parent, kids.map(entityKey)])),
  };
}

/**
 * The tree with each parent it draws given its finished children that it does not draw, from `finished`, those of every session the app can show that are finished, last finished first, so a nesting view can say how many there are under the parent.
 */
export function withFinishedChildren(tree: readonly ProjectTree[], state: DrawnStructure, finished: readonly SessionSummary[], when: (session: SessionSummary) => number): ProjectTree[] {
  return tree.map((project) => {
    const drawn = new Set([...project.groups.flatMap((g) => g.sessions), ...project.loose].map(entityKey));
    const byParent = new Map<string, SessionSummary[]>();
    for (const session of finished) {
      const parent = state.parentOf[entityKey(session)];
      if (parent === undefined || !drawn.has(parent) || drawn.has(entityKey(session))) continue;
      byParent.set(parent, [...(byParent.get(parent) ?? []), session]);
    }
    for (const list of byParent.values()) list.sort((a, b) => when(b) - when(a));
    return { ...project, finishedChildren: byParent };
  });
}

export interface GroupJumpTarget {
  /** null is the ungrouped remainder, which has no heading of its own to jump to. */
  groupId: string | null;
  name: string;
  count: number;
  badge: NudgeStatus;
}

/**
 * The places you can jump to inside one project: its groups in list order, then "Ungrouped" when loose sessions exist.
 * Each carries what the menu shows — a name, a count, and the same rolled-up nudge the switcher puts on a project, so the menu answers "which group needs me" as well as "where is it".
 *
 * Empty groups are kept: an empty group still has a heading in the list, so it is still somewhere you can go.
 * The 2+ rule that decides whether the trigger appears at all is the caller's, so this stays a plain description of the project.
 */
export function groupJumpTargets(
  project: ProjectTree,
  statuses: ReadonlyMap<string, string>,
  acked: ReadonlySet<string>,
  needsYou: ReadonlyMap<string, readonly NeedsYou[]>,
  muted: ReadonlySet<string> = new Set(),
  strength: Strength = DEFAULT_RANKING,
): GroupJumpTarget[] {
  const targets: GroupJumpTarget[] = project.groups.map(({ group, sessions }) => ({
    groupId: group.id,
    name: group.name,
    count: sessions.length,
    badge: rollUp(sessions, statuses, acked, needsYou, muted, strength).badge,
  }));
  if (project.loose.length > 0) {
    targets.push({
      groupId: null,
      name: 'Ungrouped',
      count: project.loose.length,
      badge: rollUp(project.loose, statuses, acked, needsYou, muted, strength).badge,
    });
  }
  return targets;
}
