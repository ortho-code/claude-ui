import type { PluginDataApi } from '@ortho-code/claude-ui-plugin-kit/app';
import { unkeepable } from '../../../shared/plugins/session-data';
import { store } from '../../state/app';
import { holdPluginData } from '../../state/plugin-sessions';
import { hold } from './registry';
import type { WindowPlace } from './windows';

/**
 * Plugin `name`'s own data that is no session's, as its window code reads and keeps it: only its own, read from what the window holds, and kept through main, which writes it.
 * `call` guards a listener of the plugin's, as every callback through the API is.
 */
export function pluginDataOf(name: string, place: WindowPlace, call: (where: string, fn: () => void) => () => void): PluginDataApi {
  const own = (): unknown => store.get().pluginData.get(name);
  return {
    get: own,
    keep: (data) => {
      if (place.self !== 'main') throw new Error(`${name} keeps its data in a window of its own, which holds none.`);
      const why = unkeepable(data);
      if (why !== null) throw new Error(`${name}'s data is not kept: ${why}.`);
      holdPluginData(name, data);
      return window.claudeUi.keepPluginData(name, data);
    },
    watch: (listener) => {
      let seen = own();
      const heard = call('a data watch', listener);
      // Told of every plugin's change, it hears only its own: the store keeps a plugin's value where main handed it unchanged (`pluginDataOf` in state/plugin-sessions.ts).
      return hold(
        name,
        store.watch(['pluginData'], () => {
          if (own() === seen) return;
          seen = own();
          heard();
        }),
      );
    },
  };
}
