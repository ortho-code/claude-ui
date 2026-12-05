import { bundledFiles } from './bundled';
import { needsYouRegistry, type NeedsYouChange, type NeedsYouRegistry } from '../../../src/shared/status/needs-you';
import type { SettingsFileRead } from '../../../src/shared/config/settings';
import { settingsFileWith } from './fixture';

/**
 * The needs-you categories and types the app ships, read from `bundled/needs-you/` by the check main makes of the files (`needsYouRegistry`), so the window's checks see the real ones rather than a copy kept in step by hand.
 * Their queries are not checked here: that needs the kinds of link, which this side does not register.
 * Read here, on the side of the checks, since the stand-in for main runs in the page and has no files.
 */
export function bundledNeedsYou(): NeedsYouRegistry {
  const { registry, problems } = needsYouRegistry(bundledFiles('needs-you'));
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return registry;
}

/** `needsYou` switching each of `ids` off, a type or a category, to put in a settings.json. */
export function switchedOff(...ids: string[]): Record<string, NeedsYouChange> {
  return Object.fromEntries(ids.map((id) => [id, { enabled: false }]));
}

/** A settings.json holding only `needsYou`. */
export const needsYouFile = (needsYou: Record<string, NeedsYouChange>): SettingsFileRead => settingsFileWith('settings.json', { needsYou });
