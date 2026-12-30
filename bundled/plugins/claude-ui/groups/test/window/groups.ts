import path from 'node:path';
import { readPlugin, type PluginRead } from '@ortho-code/claude-ui-plugin-kit/testing';
import type { Group } from '../../window/groups';

/** The plugin's full name, which its parts, its action and its field carry. */
export const GROUPS = 'claude-ui/groups';

/** Move to group, by its full name, as the bar of selecting several marks its button. */
export const GROUP_MOVE = `${GROUPS}/move`;

/** What reads the window's calls to the app's stand-in, as a check's `app` does. */
interface Calls {
  calls(name: 'keepPluginSession'): Promise<unknown[][]>;
}

/** What the plugin kept beside the sessions, as the app was asked to keep it, in order. */
export const groupKeeps = async (app: Calls): Promise<unknown[][]> => (await app.calls('keepPluginSession')).filter(([plugin]) => plugin === GROUPS);

/** A keep of the plugin's filing session `id` in group `group`, null for none; `id` as a launch names it, which a check reads off a start. */
export const filedIn = (id: string | undefined, group: string | null): unknown[] => [GROUPS, id, group === null ? null : { group }];

/** This plugin, as the app reads it. */
export const readGroups = (): Promise<PluginRead> => readPlugin(path.resolve(__dirname, '../..'));

/** `groups` in their order and the group each session is in, as the plugin keeps them. */
export const grouped = (groups: Group[], groupOf: Record<string, string> = {}): { pluginData: Record<string, unknown>; sessionData: Record<string, Record<string, unknown>> } => ({
  pluginData: { [GROUPS]: { groups } },
  sessionData: { [GROUPS]: Object.fromEntries(Object.entries(groupOf).map(([id, group]) => [id, { group }])) },
});
