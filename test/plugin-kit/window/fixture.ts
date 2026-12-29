import { defaultUi } from '../../../src/shared/config/defaults';
import type { LayoutReport } from '../../../src/shared/panels';
import type { CheckLayout } from '../../../packages/plugin-kit/src/window/interface';
import type { ExperimentalBoot } from '../../../packages/plugin-kit/src/window/experimental-interface';
import { CONFIG_ROOT, localLayoutWith, noLocalLayout, session, settingsFileWith, type BridgeFixture } from '../../renderer/support/fixture';

/** A layout file as main reads it, from what a plugin's check gives. */
const layoutOf = ({ json, nodes }: CheckLayout): LayoutReport => ({
  configRoot: CONFIG_ROOT,
  file: `${CONFIG_ROOT}/layouts/default.json`,
  status: json === null ? 'missing' : 'read',
  error: null,
  json,
  types: [],
  plugins: { types: [], out: [] },
  local: nodes === undefined ? noLocalLayout() : localLayoutWith(nodes),
});

/** The stand-in's fixture from what a plugin's check gives, but its plugins and what they run and print: each session whole, with an empty history unless the check gives one. */
export function fixtureOf({ sessions, layout, settings, uiState, history, ...given }: Omit<ExperimentalBoot, 'plugins' | 'runs' | 'mains' | 'printed'>): Partial<BridgeFixture> {
  const listed = sessions?.map((each) => session(each));
  return {
    ...given,
    ...(listed === undefined ? {} : { sessions: listed }),
    history: { ...Object.fromEntries((listed ?? [session()]).map((each) => [each.id, []])), ...history },
    ...(layout === undefined ? {} : { layout: layoutOf(layout) }),
    ...(settings === undefined ? {} : { settings: settingsFileWith(settings.name, settings.json) }),
    ...(uiState === undefined ? {} : { uiState: { ...defaultUi(), ...uiState } }),
  };
}
