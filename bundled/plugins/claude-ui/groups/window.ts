import type { AppApi, OrderMove, SessionActionItem, SessionHeading, SessionInfo } from '@ortho-code/claude-ui-plugin-kit/app';
import { created, groupsIn, movesOf, moved, renamed, without, type Group } from './window/groups';

/** The words of each ordering move in a group's menu. */
const MOVE_LABELS: Record<OrderMove, string> = { top: 'Move to top', up: 'Move up', down: 'Move down', bottom: 'Move to bottom' };

/** What `make` answers for `group`, null for none. */
const withGroup = (group: Group | null, make: (group: Group) => SessionActionItem | null): SessionActionItem | null => (group === null ? null : make(group));

/** A project's folder as its heading names it until you rename it: the last part of its path. */
const folderName = (project: string): string => project.split('/').filter(Boolean).at(-1) ?? project;

/**
 * Groups' window code, loaded as the window starts, since a session started in a group is told to it at once to be filed there.
 * Its own data is `{ groups }`, each group `{ id, name, project }` in the order they are drawn; a session's part is `{ group }`, the id of the group it is in, none for a session in no group.
 */
export function activate(app: AppApi): void {
  const groups = (): Group[] => groupsIn(app.data.get());
  // Its items stand for its groups only while they are the ones drawn; while another grouping is, they are left out.
  const drawn = (): boolean => app.structure.grouping() === `${app.plugin.name}/group`;
  const keepGroups = (next: Group[]): Promise<void> => app.data.keep({ groups: next });
  const groupOf = (id: string): string | undefined => (app.sessionData.get(id) as { group?: string } | undefined)?.group;
  const file = (ids: readonly string[], group: string | null): Promise<unknown> => Promise.all(ids.map((id) => app.sessionData.keep(id, group === null ? null : { group })));

  /** Make a group in `project` from what is typed, `ids` moved into it, and take the list to it, or, made empty while a filter hides empty groups, say where it went; answers whether one was made, false when the question was called off. */
  const newGroup = async (project: string, ids: readonly string[] = [], filtered = false): Promise<boolean> => {
    const name = await app.look.promptText({ title: 'New group', line: folderName(project), value: '', ok: 'Create' });
    const id = crypto.randomUUID();
    const next = name === null ? null : created(groups(), id, name, project);
    if (next === null) return false;
    await keepGroups(next);
    await file(ids, id);
    if (filtered && ids.length === 0) app.look.toast(`Group "${next[0]!.name}" created. Empty groups are hidden while a filter is on, so it shows once you clear it.`);
    else app.structure.revealGroup(project, id);
    return true;
  };

  /** Move to group's choices for `sessions`, all of one project: its groups, the one they are all in ticked, then None and New group…. */
  const moveItems = (sessions: readonly SessionInfo[]): SessionActionItem[] => {
    const ids = sessions.map((session) => session.id);
    const project = sessions[0]?.repoRoot ?? '';
    const currents = new Set(ids.map((id) => groupOf(id) ?? null));
    // The group every one is in, null for none, undefined when they are in different ones and nothing is ticked.
    const current = currents.size === 1 ? [...currents][0] : undefined;
    const own = groups().filter((group) => group.project === project);
    return [
      ...own.map((group) => ({ label: group.name, checked: group.id === current, run: () => file(ids, group.id) })),
      ...(own.length > 0 ? [{ label: '', separator: true as const }] : []),
      { label: 'None', checked: current === null, run: () => file(ids, null) },
      { label: 'New group…', run: () => newGroup(project, ids) },
    ];
  };

  app.actions.register({
    id: 'move',
    place: 'organise',
    // A child is drawn in its parent's group, so moving it alone would show nothing.
    item: (session) => (!drawn() ? null : session.nestedUnder !== null ? { label: 'Move to group', unavailable: 'It moves with its parent' } : { label: 'Move to group', submenu: moveItems([session]) }),
    several: (sessions) => {
      if (!drawn()) return null;
      if (new Set(sessions.map((session) => session.repoRoot)).size > 1) return { label: 'Move to group', unavailable: 'The ticked sessions are in more than one project', before: ['stop'] };
      const movable = sessions.filter((session) => session.nestedUnder === null);
      // On the bar of selecting several, before its Stop.
      return movable.length === 0 ? { label: 'Move to group', unavailable: 'Each moves with its parent', before: ['stop'] } : { label: 'Move to group', submenu: moveItems(movable), before: ['stop'] };
    },
  });

  app.actions.registerHeading({ id: 'new', place: 'create', item: (heading) => (heading.kind === 'project' && drawn() ? { label: 'New group…', run: () => newGroup(heading.project, [], heading.filtered) } : null) });

  /** The group a heading of `heading` stands for, where it is one of this plugin's grouping; null otherwise. */
  const groupAt = (heading: SessionHeading): Group | null => (heading.kind === 'group' && heading.grouping === `${app.plugin.name}/group` ? (groups().find((each) => each.id === heading.group) ?? null) : null);
  // Not while a filter narrows the list, which can leave out the neighbour a move passes, so it would seem to do nothing.
  const movesAt = (heading: SessionHeading, group: Group): OrderMove[] => (heading.filtered ? [] : movesOf(groups(), group.id));
  // A group's own items, each in the order the app's menus had them: Rename…, Delete group, then its moves below a rule.
  app.actions.registerHeading({ id: 'rename', place: 'own', item: (heading) => withGroup(groupAt(heading), (group) => ({ label: 'Rename…', run: () => rename(group) })) });
  app.actions.registerHeading({ id: 'delete', place: 'own', item: (heading) => withGroup(groupAt(heading), (group) => ({ label: 'Delete group', run: () => remove(group) })) });
  app.actions.registerHeading({ id: 'rule', place: 'own', item: (heading) => withGroup(groupAt(heading), (group) => (movesAt(heading, group).length > 0 ? { label: '', separator: true } : null)) });
  for (const move of ['top', 'up', 'down', 'bottom'] as const) {
    app.actions.registerHeading({ id: `move-${move}`, place: 'own', item: (heading) => withGroup(groupAt(heading), (group) => (movesAt(heading, group).includes(move) ? { label: MOVE_LABELS[move], run: () => keepMoved(group.id, move) } : null)) });
  }

  const keepMoved = async (id: string, move: OrderMove): Promise<void> => {
    const next = moved(groups(), id, move);
    if (next !== null) await keepGroups(next);
  };

  const rename = async (group: Group): Promise<void> => {
    const name = await app.look.promptText({ title: 'Rename group', line: folderName(group.project), value: group.name, ok: 'Save' });
    const next = name === null ? null : renamed(groups(), group.id, name);
    if (next !== null) await keepGroups(next);
  };

  // No confirmation: nothing is destroyed; the group goes and its sessions sit under the project again, unlike deleting a session, which trashes its transcript.
  const remove = async (group: Group): Promise<void> => {
    await keepGroups(without(groups(), group.id));
    await file([...app.sessionData.all()].filter(([, part]) => (part as { group?: string } | null)?.group === group.id).map(([id]) => id), null);
    app.look.toast(`Group "${group.name}" deleted. Its sessions are back under the project.`);
  };

  // A session started in one of its groups, and one that goes on from a session in one, a fork, a `/clear`'s successor or one started from it, is filed there before its first draw.
  app.structure.onStartedInGroup((id, { group }) => void file([id], group));
  app.sessions.onContinued((from, to) => {
    // The group the session it goes on from is drawn in: a child's is its parent's.
    const group = groupOf(app.sessions.byId(from)?.nestedUnder ?? from);
    if (group !== undefined) void file([to], group);
  });
}
