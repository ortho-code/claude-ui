import { APP_GROUPING, groupedBy, type SessionGrouping } from '../../shared/plugins/groupings';
import type { GroupState } from '../../shared/types';
import type { View } from './app';

/**
 * THE GROUPS THE SESSION LIST AND THE TAB BAR DRAW, worked out in one place from the grouping in force, so the two cannot disagree.
 * The grouping is the one the setting `grouping` names, `APP_GROUPING` without it, as a plugin in force declares it; one that none declares draws no groups.
 * A child is drawn in its parent's group, whatever its own data says, so a piece of work stays under one heading.
 */

/** What the groups drawn are worked out from. */
export type GroupingView = View<'groupState' | 'pluginData' | 'pluginSessionData' | 'pluginGroupings' | 'settings'>;

/** The grouping the setting names, as a plugin in force declares it; null where none does. */
export function groupingInForce(view: Pick<GroupingView, 'pluginGroupings' | 'settings'>): SessionGrouping | null {
  const name = view.settings?.grouping.value ?? APP_GROUPING;
  return view.pluginGroupings.find((grouping) => grouping.name === name) ?? null;
}

/** `groupOf` with each child in its parent's group, or in none with it. */
function withChildrenUnderParents(groupOf: Readonly<Record<string, string>>, parentOf: Readonly<Record<string, string>>): Record<string, string> {
  const drawn = { ...groupOf };
  for (const [child, parent] of Object.entries(parentOf)) {
    const group = groupOf[parent];
    if (group === undefined) delete drawn[child];
    else drawn[child] = group;
  }
  return drawn;
}

/** What `groupsBy` last worked out for each grouping, by its full name, with what it read. */
const last = new Map<string, { inputs: readonly unknown[]; groups: GroupState }>();

/**
 * The group state by `grouping`: its groups and each session's group, a child in its parent's, the parents and their children as the app keeps them; no groups for none.
 * Worked out again only when what it reads changed, since every row and tab asks.
 */
export function groupsBy(view: GroupingView, grouping: SessionGrouping | null): GroupState {
  const key = grouping?.name ?? '';
  const inputs = [view.groupState, grouping, grouping === null ? null : view.pluginData.get(grouping.plugin), grouping === null ? null : view.pluginSessionData.get(grouping.plugin)];
  const held = last.get(key);
  if (held?.inputs.every((input, at) => input === inputs[at])) return held.groups;
  const grouped = grouping === null ? { groups: [], groupOf: {} } : groupedBy(grouping, view.pluginData.get(grouping.plugin), view.pluginSessionData.get(grouping.plugin));
  const groups: GroupState = { ...view.groupState, groups: grouped.groups, groupOf: withChildrenUnderParents(grouped.groupOf, view.groupState.parentOf) };
  last.set(key, { inputs, groups });
  return groups;
}

/** The group state as the list and the tab bar draw it, by the grouping in force. */
export const shownGroups = (view: GroupingView): GroupState => groupsBy(view, groupingInForce(view));
