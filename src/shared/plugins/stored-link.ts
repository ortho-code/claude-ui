import type { KindManifest, KnownLink, PrintedLink } from '@ortho-code/claude-ui-plugin-kit';

/** A link as the app keeps it from a plugin's run: what the run printed, its kind named and each field it left out at its default. */
export type StoredLink = Required<PrintedLink>;

/** What a plugin's runs last said is known of its links: kind → key → what is known. */
export type StoredKnown = Record<string, Record<string, KnownLink>>;

/** A plugin's kinds and its last good links, by session id, as main tells the window of them: together, so no link arrives for a kind the window does not know. */
export interface PluginLinks {
  plugin: string;
  kinds: readonly KindManifest[];
  sessions: Readonly<Record<string, readonly StoredLink[]>>;
  known: Readonly<StoredKnown>;
  /** Why what it knows of its links cannot be told now, as its last good run said; null for nothing. */
  problem: string | null;
}
