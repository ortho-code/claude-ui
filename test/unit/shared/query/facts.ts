import { PR, type GithubFacts } from '../../../../src/kinds/github/kind';
import { prLinks } from '../../../../src/kinds/github/window';
import { indexPluginLinks } from '../../../../src/renderer/links/plugin-reading';
import type { Link } from '../../../../src/shared/links/link';
import type { PluginLinks } from '../../../../src/shared/plugins/stored-link';
import type { QueryFacts } from '../../../../src/shared/query/facts';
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
 * Facts of a session that is nothing but itself: no tab, not pinned, no marks, no reasons, nothing GitHub says of a PR known; each case overrides what it is about.
 * Its links are its PRs, read by GitHub's reader with `github`, what GitHub says of them, and then the links `plugins` tell of it, with what each plugin knows of its kinds.
 */
export function facts({ github: given = {}, plugins = [], ...over }: Partial<QueryFacts> & { github?: Partial<GithubFacts>; plugins?: readonly PluginLinks[] } = {}): QueryFacts {
  const github: GithubFacts = { role: () => null, states: () => new Set(), title: () => undefined, reviewsAsking: () => null, untold: () => new Set(), ...given };
  const links = new WeakMap<SessionSummary, readonly Link[]>();
  const { byKind, known } = indexPluginLinks(plugins);
  const pluginLinks = (session: SessionSummary): Link[] => [...byKind.values()].flatMap((sessions) => sessions.get(session.id) ?? []);
  return {
    now: NOW,
    current: null,
    pinned: () => false,
    tabbed: () => false,
    running: () => false,
    finished: () => false,
    status: () => undefined,
    setAside: () => undefined,
    kept: () => undefined,
    note: () => undefined,
    groupName: () => undefined,
    parent: () => false,
    child: () => false,
    projectName: (session) => session.repoRoot.split('/').pop() ?? '',
    label: (session) => session.title,
    reasons: () => [],
    claudeAsks: () => null,
    asking: () => false,
    rank: () => null,
    worktree: () => false,
    gone: () => false,
    // Read once per session, as the window's facts read them once per evaluation.
    links: (session) => {
      const known = links.get(session) ?? [...prLinks(session, github), ...pluginLinks(session)];
      links.set(session, known);
      return known;
    },
    kindFacts: (kind) => (kind === PR ? github : known.get(kind)),
    ...over,
  };
}
