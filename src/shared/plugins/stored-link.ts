import type { KindManifest, PrintedLink } from './contract';

/** A link as the app keeps it from a plugin's run: what the run printed, its kind named and each field it left out at its default. */
export type StoredLink = Required<PrintedLink>;

/** A plugin's kinds and its last good links, by session id, as main tells the window of them: together, so no link arrives for a kind the window does not know. */
export interface PluginLinks {
  plugin: string;
  kinds: readonly KindManifest[];
  sessions: Readonly<Record<string, readonly StoredLink[]>>;
}
