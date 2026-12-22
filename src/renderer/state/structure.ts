import { APP_GROUPING, groupedBy, type SessionGrouping } from '../../shared/plugins/groupings';
import type { GroupState } from '../../shared/types';
import type { View } from './app';

/**
 * THE GROUPS THE SESSION LIST AND THE TAB BAR DRAW, worked out in one place from the grouping in force, so the two cannot disagree.
 * The grouping is the one the setting `grouping` names: a plugin's in force that declares it, or your own groups, which the app keeps itself under `APP_GROUPING`; one that neither is draws no groups.
 * A child is drawn in its parent's group, whatever its own data says, so a piece of work stays under one heading.
 */

/** What the groups drawn are worked out from. */
export type GroupingView = View<'groupState' | 'pluginData' | 'pluginSessionData' | 'pluginGroupings' | 'settings'>;

/** The grouping the setting names: a plugin's in force, `'app'` for your own groups the app keeps, or null for one that is neither. */
export function groupingInForce(view: Pick<GroupingView, 'pluginGroupings' | 'settings'>): SessionGrouping | 'app' | null {
  const name = view.settings?.grouping.value ?? APP_GROUPING;
  return view.pluginGroupings.find((grouping) => grouping.name === name) ?? (name === APP_GROUPING ? 'app' : null);
}

/** Whether the groups drawn are your own groups the app keeps, which its own items (Move to group, New group…, a group's Rename…) write. */
export const appGroupsDrawn = (view: Pick<GroupingView, 'pluginGroupings' | 'settings'>): boolean => groupingInForce(view) === 'app';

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

let last: { inputs: readonly unknown[]; shown: GroupState } | null = null;

/**
 * The group state as the list and the tab bar draw it: the groups and each session's group of the grouping in force, the parents and their children as the app keeps them.
 * Worked out again only when what it reads changed, since every row and tab asks.
 */
export function shownGroups(view: GroupingView): GroupState {
  const grouping = groupingInForce(view);
  const plugin = grouping === 'app' || grouping === null ? null : grouping.plugin;
  const inputs = [view.groupState, grouping, plugin === null ? null : view.pluginData.get(plugin), plugin === null ? null : view.pluginSessionData.get(plugin)];
  if (last?.inputs.every((input, at) => input === inputs[at])) return last.shown;
  const grouped = grouping === 'app' ? view.groupState : grouping === null ? { groups: [], groupOf: {} } : groupedBy(grouping, view.pluginData.get(grouping.plugin), view.pluginSessionData.get(grouping.plugin));
  const shown: GroupState = { ...view.groupState, groups: grouped.groups, groupOf: withChildrenUnderParents(grouped.groupOf, view.groupState.parentOf) };
  last = { inputs, shown };
  return shown;
}
