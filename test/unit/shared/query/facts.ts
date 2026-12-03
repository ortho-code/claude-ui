import { artifactLinks } from '../../../../src/kinds/artifacts/window';
import { PR, type GithubFacts } from '../../../../src/kinds/github/kind';
import { prLinks } from '../../../../src/kinds/github/window';
import type { Link } from '../../../../src/shared/links/link';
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
 * Its links are read by the kinds' own readers from its PRs and artifacts and `github`, what GitHub says of its PRs.
 */
export function facts({ github: given = {}, ...over }: Partial<QueryFacts> & { github?: Partial<GithubFacts> } = {}): QueryFacts {
  const github: GithubFacts = { role: () => null, states: () => new Set(), title: () => undefined, ...given };
  const links = new WeakMap<SessionSummary, readonly Link[]>();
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
      const known = links.get(session) ?? [...prLinks(session, github), ...artifactLinks(session)];
      links.set(session, known);
      return known;
    },
    kindFacts: (kind) => (kind === PR ? github : undefined),
    ...over,
  };
}
