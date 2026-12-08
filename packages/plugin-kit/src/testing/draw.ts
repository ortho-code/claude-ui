import { standingOf } from '../../../../src/renderer/links/standing';
import type { Link } from '../../../../src/shared/links/link';
import type { KnownLink, StandingTone } from '@claude-ui/plugin-kit';
import type { SessionSummary } from '../../../../src/shared/types';
import { registryOf, type PluginRead } from './read';

/** How the window draws a link: its tone, its words, and whom it waits on. */
export interface Drawn {
  tone: StandingTone;
  words: string | null;
  waitsOn: string | null;
}

/**
 * How the window colours a link of the plugin's `kind`, which the plugin knows as `known`, for a session whose role on it is `role`: by the kind's declared rules, the plugin's own needs-you types and the app's saying whose turn a state is.
 */
export function drawnAs(plugin: PluginRead, kind: string, known: KnownLink | undefined, role: string | null): Drawn {
  const manifest = plugin.manifest?.links?.kinds.find((each) => each.id === kind);
  if (manifest === undefined) throw new Error(`the plugin declares no kind "${kind}"`);
  const link: Link = { kind, key: 'key', label: 'key', details: [], muted: false, opens: { url: 'https://example.com/key' }, role, state: null };
  // The rules read the link alone, so the session around it is only a holder.
  const session = { id: 'session' } as SessionSummary;
  const { tone, words, waitsOn } = standingOf(manifest).verdict(session, link, { known: () => known }, registryOf(plugin));
  return { tone, words, waitsOn };
}
