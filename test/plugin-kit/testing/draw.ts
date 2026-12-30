import { standingOf } from '../../../src/renderer/links/standing';
import type { Link } from '../../../src/shared/links/link';
import type { KnownLink } from '@ortho-code/claude-ui-plugin-kit';
import type { Drawn, PluginRead } from '../../../packages/plugin-kit/src/testing/interface';
import type { SessionSummary } from '../../../src/shared/types';
import { heldOf } from './read';

/** The kit's `drawnAs`, by the window's own rule for a link's mark. */
export function drawnAs(plugin: PluginRead, kind: string, known: KnownLink | undefined, role: string | null): Drawn {
  const manifest = plugin.manifest?.links?.kinds.find((each) => each.id === kind);
  if (manifest === undefined) throw new Error(`the plugin declares no kind "${kind}"`);
  const link: Link = { kind, key: 'key', label: 'key', details: [], muted: false, opens: { url: 'https://example.com/key' }, role, state: null };
  // The rules read the link alone, so the session around it is only a holder.
  const session = { id: 'session' } as SessionSummary;
  const { tone, words, waitsOn } = standingOf(manifest).verdict(session, link, { known: () => known }, heldOf(plugin).registry);
  return { tone, words, waitsOn };
}
