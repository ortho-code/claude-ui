import type { AppApi } from '@claude-ui/plugin-kit/app';

/**
 * The API a plugin's window code was started with, kept for its modules to reach the app through: `startedWith` keeps it as `activate` is handed it, and `app` answers it.
 * `app` throws before `activate` ran, naming `plugin`, so a module that reaches the app at load rather than once called says why, rather than failing on an API that is undefined.
 */
export function apiHolder(plugin: string): { startedWith: (app: AppApi) => void; app: () => AppApi } {
  let given: AppApi | null = null;
  return {
    startedWith: (app) => void (given = app),
    app: () => {
      if (!given) throw new Error(`${plugin} is not started`);
      return given;
    },
  };
}
