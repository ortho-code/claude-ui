import type { SettingsView } from '../../shared/config/settings';
import { store } from './app';

/**
 * Keep `view` in the store, unless the store holds one from a later read of main's (`SettingsView.read`), and say whether it did.
 * A change main tells of is read before it is sent, so it can arrive after a save's answer though read before the save wrote, and must not put the old settings back.
 */
export function keepSettings(view: SettingsView): boolean {
  const kept = store.get().settings;
  if (kept !== null && kept.read > view.read) return false;
  store.set({ settings: view });
  return true;
}

/**
 * A save's answer kept: the settings, and the needs-you categories and types and the views in force it carries, since main tells the window nothing of a change that is all its own write.
 * Whatever saves into settings.json, Settings or a menu's item, keeps its answer through here.
 */
export function keepSaved(view: SettingsView): void {
  keepSettings(view);
  if (view.needsYouRegistry !== null) store.set({ needsYouTypes: view.needsYouRegistry });
  if (view.viewsInForce !== null) store.set({ views: view.viewsInForce });
}
