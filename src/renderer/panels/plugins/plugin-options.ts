import type { PluginOptionsApi } from '@ortho-code/claude-ui-plugin-kit/app';
import { keptOptions, optionsAtDefault } from '../../../shared/options';
import { pluginOptionsDecl } from '../../../shared/plugins/settings';
import { store } from '../../state/app';
import { hold } from './registry';
import type { WindowPlace } from './windows';

/** Plugin `name`'s options as the settings in the store give them: each checked against what it declares and left out on its own where wrong, as main leaves it out of the script's, else at its default. */
function optionsNow(name: string): Readonly<Record<string, unknown>> {
  const settings = store.get().settings;
  const declared = settings?.pluginsInForce.find((plugin) => plugin.name === name)?.options ?? [];
  const given = settings?.plugins.problem === null ? (settings.plugins.value[name]?.options ?? {}) : {};
  return Object.freeze(optionsAtDefault(declared, keptOptions(given, pluginOptionsDecl(name, declared)).kept));
}

/** The options API for plugin `name`: what it reads of its own options, and hearing them change, in the main window alone, which holds the settings. */
export function pluginOptionsOf(name: string, place: WindowPlace, call: (where: string, fn: () => void) => () => void): PluginOptionsApi {
  const inMain = (): void => {
    if (place.self !== 'main') throw new Error(`${name} reads its options in a window of its own, which holds no settings.`);
  };
  return {
    get: () => {
      inMain();
      return optionsNow(name);
    },
    watch: (listener) => {
      inMain();
      let seen = JSON.stringify(optionsNow(name));
      const heard = call('an options watch', listener);
      // Told of every change of the settings, it hears only one of its own options' values.
      return hold(
        name,
        store.watch(['settings'], () => {
          const now = JSON.stringify(optionsNow(name));
          if (now === seen) return;
          seen = now;
          heard();
        }),
      );
    },
  };
}
