import type { StructureApi } from '@ortho-code/claude-ui-plugin-kit/app';
import { store } from '../../state/app';
import { groupingInForce, nestingInForce, shownGroups } from '../../state/structure';
import { projectGroups } from '../../state/views';
import type { Asks } from '../contract';
import { guarded } from './guard';
import { hold } from './registry';
import { onStartedFor } from './session-life';
import { inMainOf, type WindowPlace } from './windows';

/** What is drawn of the sessions' structure as plugin `name` reads it, `app.structure`: the grouping and the nesting in force, the groups drawn and which a session is drawn in, its head's for a nested one; each registration held for the plugin. */
export function structureOf(name: string, place: WindowPlace, area: Pick<Asks, 'revealGroup'>): StructureApi {
  const inMain = inMainOf(name, place);
  return {
    grouping: () => groupingInForce(store.get())?.name ?? null,
    nesting: () => nestingInForce(store.get())?.name ?? null,
    groupOf: (id) => shownGroups(store.get()).groupOf[id] ?? null,
    groups: (project) => projectGroups(project, store.get()).map(({ id, name: called }) => ({ id, name: called })),
    watch: (listener) => hold(name, store.watch(['pluginData', 'pluginGroupings', 'pluginNestings', 'pluginSessionData', 'settings'], () => guarded(name, 'a structure watch', listener))),
    revealGroup: (project, group) => {
      inMain('a group shown');
      area.revealGroup(project, group);
    },
    onStartedInGroup: (listener) => {
      inMain('a session started in a group');
      return onStartedFor(name, listener);
    },
  };
}
