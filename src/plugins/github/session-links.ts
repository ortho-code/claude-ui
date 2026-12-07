import type { HandedRecord, HeldLink, PrintedLink } from '../../shared/plugins/contract';
import { keyOf, nameOf, prFromUrl, spansRepositories, type Pr } from './prs';
import type { Status } from './status';
import { SessionPrs } from './transcript';

/** The kind every forge's PRs share, which the pull-requests plugin declares. */
const PR = 'pr';

/** A session's PRs, oldest first: the ones a panel's row held it to, then those its records link, each once. */
export function prsOf(records: readonly HandedRecord[], held: readonly HeldLink[]): Pr[] {
  const prs = new Map<string, Pr>();
  for (const link of held) {
    const pr = link.kind === PR ? prFromUrl(link.url) : null;
    if (pr !== null && !prs.has(keyOf(pr))) prs.set(keyOf(pr), pr);
  }
  for (const pr of new SessionPrs(records).all) if (!prs.has(keyOf(pr))) prs.set(keyOf(pr), pr);
  return [...prs.values()];
}

/** A session's PRs as links: each named by its number, with its repository where the session's PRs span two, and its title where GitHub said it; each opening its page. */
export function linksOf(prs: readonly Pr[], statuses: ReadonlyMap<string, Status>): PrintedLink[] {
  const withRepository = spansRepositories(prs);
  return prs.map((pr) => {
    const title = statuses.get(keyOf(pr))?.title;
    const name = nameOf(pr, withRepository);
    return { kind: PR, key: keyOf(pr), label: title === undefined || title === '' ? name : `${name} · ${title}`, opens: { url: pr.url } };
  });
}
