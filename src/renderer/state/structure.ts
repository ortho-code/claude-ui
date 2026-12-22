import { APP_GROUPING, groupedBy, type SessionGrouping } from '../../shared/plugins/groupings';
import { APP_NESTING, nestedBy, type Nested, type SessionNesting } from '../../shared/plugins/nestings';
import type { GroupState } from '../../shared/types';
import type { View } from './app';

/**
 * THE GROUPS AND THE NESTING THE SESSION LIST AND THE TAB BAR DRAW, worked out in one place from the grouping and the nesting in force, so no two surfaces disagree.
 * The grouping is the one the setting `grouping` names, `APP_GROUPING` without it, as a plugin in force declares it; one that none declares draws no groups.
 * The nesting is the one the setting `nesting` names: a plugin's in force that declares it, or your pieces of work, which the app keeps itself under `APP_NESTING` while no plugin declares that name; one that neither is nests nothing.
 * A session nested under a head is drawn in its head's group, whatever its own data says, so a piece of work stays under one heading.
 */

/** What the nesting drawn is worked out from. */
export type NestingView = View<'groupState' | 'pluginSessionData' | 'pluginNestings' | 'settings'>;

/** What the groups drawn are worked out from. */
export type GroupingView = View<'pluginData' | 'pluginGroupings'> & NestingView;

/** The grouping the setting names, as a plugin in force declares it; null where none does. */
export function groupingInForce(view: Pick<GroupingView, 'pluginGroupings' | 'settings'>): SessionGrouping | null {
  const name = view.settings?.grouping.value ?? APP_GROUPING;
  return view.pluginGroupings.find((grouping) => grouping.name === name) ?? null;
}

/** The nesting the setting names: a plugin's in force, `'app'` for your pieces of work the app keeps, or null for one that is neither. */
export function nestingInForce(view: Pick<NestingView, 'pluginNestings' | 'settings'>): SessionNesting | 'app' | null {
  const name = view.settings?.nesting.value ?? APP_NESTING;
  return view.pluginNestings.find((nesting) => nesting.name === name) ?? (name === APP_NESTING ? 'app' : null);
}

/** Whether the nesting drawn is your pieces of work the app keeps, which its own parent items write and its finish widens by. */
export const appNestingDrawn = (view: Pick<NestingView, 'pluginNestings' | 'settings'>): boolean => nestingInForce(view) === 'app';

/** The nesting drawn, in the list's words, with the word for a head its hub names. */
export interface ShownNesting extends Nested {
  headName: string;
}

const NO_NESTING: ShownNesting = { parents: [], parentOf: {}, headName: '' };

let lastNesting: { inputs: readonly unknown[]; shown: ShownNesting } | null = null;

/** The heads and each session's head by the nesting in force; worked out again only when what it reads changed, since every row and tab asks. */
export function shownNesting(view: NestingView): ShownNesting {
  const nesting = nestingInForce(view);
  const parts = nesting === 'app' || nesting === null ? null : view.pluginSessionData.get(nesting.plugin);
  const inputs = [nesting, nesting === 'app' ? view.groupState : parts];
  if (lastNesting?.inputs.every((input, at) => input === inputs[at])) return lastNesting.shown;
  const shown = nesting === null ? NO_NESTING : nesting === 'app' ? { parents: view.groupState.parents, parentOf: view.groupState.parentOf, headName: 'Parent' } : { ...nestedBy(nesting, parts ?? undefined), headName: nesting.headName };
  lastNesting = { inputs, shown };
  return shown;
}

/** `groupOf` with each nested session in its head's group, or in none with it. */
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
 * The group state by `grouping`: its groups and each session's group, a nested session in its head's, and the heads and their sessions of the nesting in force; no groups for none.
 * Worked out again only when what it reads changed, since every row and tab asks.
 */
export function groupsBy(view: GroupingView, grouping: SessionGrouping | null): GroupState {
  const key = grouping?.name ?? '';
  const nested = shownNesting(view);
  const inputs = [nested, grouping, grouping === null ? null : view.pluginData.get(grouping.plugin), grouping === null ? null : view.pluginSessionData.get(grouping.plugin)];
  const held = last.get(key);
  if (held?.inputs.every((input, at) => input === inputs[at])) return held.groups;
  const grouped = grouping === null ? { groups: [], groupOf: {} } : groupedBy(grouping, view.pluginData.get(grouping.plugin), view.pluginSessionData.get(grouping.plugin));
  const groups: GroupState = { groups: grouped.groups, groupOf: withChildrenUnderParents(grouped.groupOf, nested.parentOf), parents: nested.parents, parentOf: nested.parentOf };
  last.set(key, { inputs, groups });
  return groups;
}

/** The group state as the list and the tab bar draw it, by the grouping and the nesting in force. */
export const shownGroups = (view: GroupingView): GroupState => groupsBy(view, groupingInForce(view));
