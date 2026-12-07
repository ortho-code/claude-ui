import type { HandedRecord, HeldLink, PrintedLink } from '../../shared/plugins/contract';
import { keyOf, nameOf, prFromUrl, spansRepositories, type Pr } from './prs';
import { SessionPrs } from './transcript';

/** The kind every forge's PRs share, which the pull-requests plugin declares. */
const PR = 'pr';

/**
 * A session's PRs as links, oldest first: the ones a panel's row held it to, then those its records link, each once.
 * Each is named by its number, with its repository where the session's PRs span two, and opens its page.
 */
export function sessionLinks(records: readonly HandedRecord[], held: readonly HeldLink[]): PrintedLink[] {
  const prs = new Map<string, Pr>();
  for (const link of held) {
    const pr = link.kind === PR ? prFromUrl(link.url) : null;
    if (pr !== null && !prs.has(keyOf(pr))) prs.set(keyOf(pr), pr);
  }
  for (const pr of new SessionPrs(records).all) if (!prs.has(keyOf(pr))) prs.set(keyOf(pr), pr);
  const withRepository = spansRepositories([...prs.values()]);
  return [...prs.values()].map((pr) => ({ kind: PR, key: keyOf(pr), label: nameOf(pr, withRepository), opens: { url: pr.url } }));
}
