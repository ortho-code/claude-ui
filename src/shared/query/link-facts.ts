import type { Link } from '../links/link';
import type { QueryFacts } from './facts';

/**
 * `facts` with each session's links of `link`'s kind narrowed to `link` alone, so every term on that kind reads that one link: `acme/tickets/ticket:owner acme/tickets/ticket.state:rejected` then holds only where one ticket is both.
 * Links of other kinds are left as they are.
 */
export function onlyLink(facts: QueryFacts, link: Pick<Link, 'kind' | 'key'>): QueryFacts {
  return { ...facts, links: (session) => facts.links(session).filter((each) => each.kind !== link.kind || each.key === link.key) };
}

/**
 * Facts that answer only what links ask: a session's links and what their kinds know, every other question answered as for a session with nothing else to it.
 * For a query that reads only a kind's own fields, as a kind's standing is checked to in its manifest, so no other answer is ever asked for.
 */
export function linkOnlyFacts(links: QueryFacts['links'], kindFacts: QueryFacts['kindFacts']): QueryFacts {
  return {
    now: Date.now(),
    current: null,
    pinned: () => false,
    tabbed: () => false,
    running: () => false,
    finished: () => false,
    status: () => undefined,
    setAside: () => undefined,
    kept: () => undefined,
    note: () => undefined,
    sessionData: () => undefined,
    groupName: () => undefined,
    parent: () => false,
    child: () => false,
    projectName: () => '',
    label: () => '',
    reasons: () => [],
    claudeAsks: () => null,
    asking: () => false,
    rank: () => null,
    worktree: () => false,
    gone: () => false,
    links,
    kindFacts,
  };
}
