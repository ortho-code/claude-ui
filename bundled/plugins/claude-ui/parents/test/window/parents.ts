import path from 'node:path';
import { readPlugin, type PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';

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

/** This plugin, as the app reads it. */
export const readParents = (): Promise<PluginRead> => readPlugin(path.resolve(__dirname, '../..'));

/** `parents` and the parent of each child, as the plugin keeps them beside each session. */
export const work = (parents: string[], parentOf: Record<string, string> = {}): Record<string, Record<string, unknown>> => ({
  [PARENTS]: { ...Object.fromEntries(parents.map((id) => [id, { parent: true }])), ...Object.fromEntries(Object.entries(parentOf).map(([id, parent]) => [id, { of: parent }])) },
});
