import { bundledFiles } from './bundled';
import { pluginTypes, type NeedsYouChange, type NeedsYouRegistry } from '../../../src/shared/status/needs-you';
import { pullRequestsManifest } from '../../plugins';
import type { SettingsFileRead } from '../../../src/shared/config/settings';
import { settingsFileWith } from './fixture';
import { ticketsNeedsYou } from '../../tickets';

/**
 * The needs-you categories and types the app ships, read from `bundled/needs-you/` by the check main makes of the files (`needsYouRegistry`), with the tickets fixture's and the pull-requests plugin's placed among them as main places a plugin's (`pluginTypes`), so the window's checks see the real ones rather than a copy kept in step by hand.
 * Their queries are not checked here: that needs the kinds of link, which this side does not register.
 * Read here, on the side of the checks, since the stand-in for main runs in the page and has no files.
 */
export function bundledNeedsYou(): NeedsYouRegistry {
  const registry = ticketsNeedsYou();
  const problems: string[] = [];
  const { kinds } = pullRequestsManifest.links;
  const rolesOf = (of: string): readonly string[] | null => kinds.find((kind) => kind.id === of)?.roles.map((role) => role.value) ?? null;
  const plugin = pluginTypes(bundledFiles('plugins/claude-ui/pull-requests/needs-you'), { kinds: kinds.map((kind) => kind.id), rolesOf, categories: new Set(registry.categories.map((category) => category.id)), taken: new Set(registry.types.map((type) => type.id)) });
  if (problems.length > 0 || plugin.problems.length > 0) throw new Error([...problems, ...plugin.problems].join('\n'));
  return { ...registry, types: [...registry.types, ...plugin.types].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) };
}

/** `needsYou` switching each of `ids` off, a type or a category, to put in a settings.json. */
export function switchedOff(...ids: string[]): Record<string, NeedsYouChange> {
  return Object.fromEntries(ids.map((id) => [id, { enabled: false }]));
}

/** A settings.json holding only `needsYou`. */
export const needsYouFile = (needsYou: Record<string, NeedsYouChange>): SettingsFileRead => settingsFileWith('settings.json', { needsYou });
