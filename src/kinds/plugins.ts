import { indexPluginLinks } from '../renderer/links/plugin-reading';
import { store } from '../renderer/state/app';
import type { PluginLinks } from '../shared/plugins/stored-link';
import { registerAppKinds } from '.';
import { registerAppReadings } from './window';

/**
 * The plugins' kinds and links as main told of them: the kinds registered again where they changed, before the store says so, so that whatever draws on hearing of it (the pills, the rows' marks, the query's fields) reads the new kinds.
 */
export function usePluginLinks(reports: readonly PluginLinks[]): void {
  const kinds = reports.flatMap((report) => report.kinds);
  if (JSON.stringify(kinds) !== JSON.stringify(store.get().pluginKinds)) {
    registerAppKinds(kinds);
    registerAppReadings(kinds);
  }
  const { index, leftOut } = indexPluginLinks(reports);
  for (const line of leftOut) window.claudeUi.log('warn', 'plugin', line);
  store.set({ pluginKinds: kinds, pluginLinks: index });
}
