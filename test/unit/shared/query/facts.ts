import { indexPluginLinks } from '../../../../src/renderer/links/plugin-index';
import type { Link } from '../../../../src/shared/links/link';
import type { PluginLinks } from '../../../../src/shared/plugins/stored-link';
import type { QueryFacts } from '../../../../src/shared/query/facts';
import { linkOnlyFacts } from '../../../../src/shared/query/link-facts';
import type { SessionSummary } from '../../../../src/shared/types';

/** Wednesday 25 November 2026, 15:30 local time: late enough in a day that counting from midnight and from now give different answers. */
export const NOW = new Date(2026, 10, 25, 15, 30).getTime();

const DAY = 86_400_000;

/** `days` before NOW, to the minute, as a transcript writes it. */
export const ago = (days: number): string => new Date(NOW - days * DAY).toISOString();

/** A fact that holds for the sessions named. */
export const only =
  (...ids: string[]) =>
  (session: SessionSummary): boolean =>
    ids.includes(session.id);

/**
 * Facts of a session that is nothing but itself: no tab, not pinned, no marks, no reasons, no links; each case overrides what it is about.
 * Its links are those `plugins` tell of it, such as its tickets (`ticketsReport`), with what each plugin knows of its kinds.
 */
export function facts({ plugins = [], ...over }: Partial<QueryFacts> & { plugins?: readonly PluginLinks[] } = {}): QueryFacts {
  const links = new WeakMap<SessionSummary, readonly Link[]>();
  const { byKind, known } = indexPluginLinks(plugins);
  const pluginLinks = (session: SessionSummary): Link[] => [...byKind.values()].flatMap((sessions) => sessions.get(session.id) ?? []);
  return {
    ...linkOnlyFacts(
      // Read once per session, as the window's facts read them once per evaluation.
      (session) => {
        const read = links.get(session) ?? pluginLinks(session);
        links.set(session, read);
        return read;
      },
      (kind) => known.get(kind),
    ),
    now: NOW,
    projectName: (session) => session.repoRoot.split('/').pop() ?? '',
    label: (session) => session.title,
    ...over,
  };
}
