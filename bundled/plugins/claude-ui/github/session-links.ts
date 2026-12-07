import type { HandedRecord, HeldLink, PrintedLink } from '../../../../src/shared/plugins/contract';
import { keyOf, nameOf, prFromUrl, spansRepositories, type Pr } from './prs';
import type { Status } from './status';
import { SessionPrs, type ToFind } from './transcript';

/** The kind every forge's PRs share, which the pull-requests plugin declares. */
const PR = 'pr';

/** What a run knows of a session: its PRs, oldest first, and what only GitHub can name. */
export interface SessionRead {
  prs: Pr[];
  toFind: ToFind[];
}

/** `prs` with each of `more` after them that is not among them already. */
export function withPrs(prs: readonly Pr[], more: readonly Pr[]): Pr[] {
  const byKey = new Map(prs.map((pr) => [keyOf(pr), pr]));
  for (const pr of more) if (!byKey.has(keyOf(pr))) byKey.set(keyOf(pr), pr);
  return [...byKey.values()];
}

/** A session read from its records and its held links: the PRs a panel's row held it to first, then those its records link, each once; and what only GitHub can name. */
export function sessionOf(records: readonly HandedRecord[], held: readonly HeldLink[]): SessionRead {
  const read = new SessionPrs(records);
  const heldPrs = held.flatMap((link) => {
    const pr = link.kind === PR ? prFromUrl(link.url) : null;
    return pr === null ? [] : [pr];
  });
  return { prs: withPrs(heldPrs, read.all), toFind: read.toFind };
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
