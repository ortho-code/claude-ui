import type { Link } from '../links/link';
import type { QueryFacts } from './facts';

/**
 * `facts` with each session's links of `link`'s kind narrowed to `link` alone, so every term on that kind reads that one link: `pr:own pr.state:changes-requested` then holds only where one PR is both.
 * Links of other kinds are left as they are.
 */
export function onlyLink(facts: QueryFacts, link: Pick<Link, 'kind' | 'key'>): QueryFacts {
  return { ...facts, links: (session) => facts.links(session).filter((each) => each.kind !== link.kind || each.key === link.key) };
}
