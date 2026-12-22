import { APP_GROUPING, groupedBy, type SessionGrouping } from '../../shared/plugins/groupings';
import { APP_NESTING, nestedBy, type Nested, type SessionNesting } from '../../shared/plugins/nestings';
import type { DrawnStructure } from '../../shared/types';
import type { View } from './app';

/**
 * THE GROUPS AND THE NESTING THE SESSION LIST AND THE TAB BAR DRAW, worked out in one place from the grouping and the nesting in force, so no two surfaces disagree.
 * The grouping is the one the setting `grouping` names, `APP_GROUPING` without it, as a plugin in force declares it; one that none declares draws no groups.
 * The nesting is the one the setting `nesting` names, `APP_NESTING` without it, as a plugin in force declares it; one that none declares nests nothing.
 * A session nested under a head is drawn in its head's group, whatever its own data says, so a piece of work stays under one heading.
 */

/** What the nesting drawn is worked out from. */
export type NestingView = View<'pluginSessionData' | 'pluginNestings' | 'settings'>;

/** What the groups drawn are worked out from. */
export type GroupingView = View<'pluginData' | 'pluginGroupings'> & NestingView;

/** The grouping the setting names, as a plugin in force declares it; null where none does. */
export function groupingInForce(view: Pick<GroupingView, 'pluginGroupings' | 'settings'>): SessionGrouping | null {
  const name = view.settings?.grouping.value ?? APP_GROUPING;
  return view.pluginGroupings.find((grouping) => grouping.name === name) ?? null;
}

/** The nesting the setting names, as a plugin in force declares it; null where none does. */
export function nestingInForce(view: Pick<NestingView, 'pluginNestings' | 'settings'>): SessionNesting | null {
  const name = view.settings?.nesting.value ?? APP_NESTING;
  return view.pluginNestings.find((nesting) => nesting.name === name) ?? null;
}

/** The nesting drawn, in the list's words, with the word for a head its hub names. */
export interface ShownNesting extends Nested {
  headName: string;
}

const NO_NESTING: ShownNesting = { parents: [], parentOf: {}, headName: '' };

let lastNesting: { inputs: readonly unknown[]; shown: ShownNesting } | null = null;

/** The heads and each session's head by the nesting in force; worked out again only when what it reads changed, since every row and tab asks. */
export function shownNesting(view: NestingView): ShownNesting {
  const nesting = nestingInForce(view);
  const parts = nesting === null ? null : view.pluginSessionData.get(nesting.plugin);
  const inputs = [nesting, parts];
  if (lastNesting?.inputs.every((input, at) => input === inputs[at])) return lastNesting.shown;
  const shown = nesting === null ? NO_NESTING : { ...nestedBy(nesting, parts ?? undefined), headName: nesting.headName };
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
const last = new Map<string, { inputs: readonly unknown[]; groups: DrawnStructure }>();

/**
 * The structure drawn by `grouping`: its groups and each session's group, a nested session in its head's, and the heads and their sessions of the nesting in force; no groups for none.
 * Worked out again only when what it reads changed, since every row and tab asks.
 */
export function groupsBy(view: GroupingView, grouping: SessionGrouping | null): DrawnStructure {
  const key = grouping?.name ?? '';
  const nested = shownNesting(view);
  const inputs = [nested, grouping, grouping === null ? null : view.pluginData.get(grouping.plugin), grouping === null ? null : view.pluginSessionData.get(grouping.plugin)];
  const held = last.get(key);
  if (held?.inputs.every((input, at) => input === inputs[at])) return held.groups;
  const grouped = grouping === null ? { groups: [], groupOf: {} } : groupedBy(grouping, view.pluginData.get(grouping.plugin), view.pluginSessionData.get(grouping.plugin));
  const groups: DrawnStructure = { groups: grouped.groups, groupOf: withChildrenUnderParents(grouped.groupOf, nested.parentOf), parents: nested.parents, parentOf: nested.parentOf };
  last.set(key, { inputs, groups });
  return groups;
}

/** The structure the list and the tab bar draw, by the grouping and the nesting in force. */
export const shownGroups = (view: GroupingView): DrawnStructure => groupsBy(view, groupingInForce(view));
