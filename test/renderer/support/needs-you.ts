import type { NeedsYouChange } from '../../../src/shared/status/needs-you';
import type { SettingsFileRead } from '../../../src/shared/config/settings';
import { settingsFileWith } from './fixture';

/** `needsYou` switching each of `ids` off, a type or a category, to put in a settings.json. */
export function switchedOff(...ids: string[]): Record<string, NeedsYouChange> {
  return Object.fromEntries(ids.map((id) => [id, { enabled: false }]));
}

/** A settings.json holding only `needsYou`. */
export const needsYouFile = (needsYou: Record<string, NeedsYouChange>): SettingsFileRead => settingsFileWith('settings.json', { needsYou });
