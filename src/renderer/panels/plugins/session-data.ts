import type { SessionDataApi } from '@ortho-code/claude-ui-plugin-kit/app';
import { unkeepable } from '../../../shared/plugins/session-data';
import { store } from '../../state/app';
import { holdPluginSession } from '../../state/plugin-sessions';
import { hold } from './registry';
import type { WindowPlace } from './windows';

/**
 * Plugin `name`'s own parts beside each session, as its window code reads and keeps them: only its own, read from what the window holds, and kept through main, which writes them.
 * `call` guards a listener of the plugin's, as every callback through the API is.
 */
export function sessionDataOf(name: string, place: WindowPlace, call: (where: string, fn: () => void) => () => void): SessionDataApi {
  const parts = (): ReadonlyMap<string, unknown> | undefined => store.get().pluginSessionData.get(name);
  return {
    get: (id) => parts()?.get(id),
    keep: (id, data) => {
      if (place.self !== 'main') throw new Error(`${name} keeps a session's part in a window of its own, which holds none.`);
      const why = unkeepable(data);
      if (why !== null) throw new Error(`${name}'s part for ${id} is not kept: ${why}.`);
      holdPluginSession(name, id, data);
      return window.claudeUi.keepPluginSession(name, id, data);
    },
    all: () => parts() ?? new Map(),
    watch: (listener) => {
      let seen = parts();
      const heard = call('a session data watch', listener);
      // Told of every plugin's change, it hears only its own: the store keeps a plugin's map where main handed its parts unchanged (`pluginSessionsOf`).
      return hold(
        name,
        store.watch(['pluginSessionData'], () => {
          if (parts() === seen) return;
          seen = parts();
          heard();
        }),
      );
    },
  };
}
