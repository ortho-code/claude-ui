/** The plugin's full name, which its parts and its mark carry. */
export const PARENTS = 'claude-ui/parents';

/** A child's mark, by the class the app draws a plugin's mark with. */
export const CHILD_MARK = '.claude-ui--parents--child-badge';

/** What reads the window's calls to the app's stand-in, as a check's `app` does. */
interface Calls {
  calls(name: 'keepPluginSession'): Promise<unknown[][]>;
}

/** What the plugin kept beside the sessions, as the app was asked to keep it, in order. */
export const parentKeeps = async (app: Calls): Promise<unknown[][]> => (await app.calls('keepPluginSession')).filter(([plugin]) => plugin === PARENTS);
