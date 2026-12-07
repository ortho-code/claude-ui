/**
 * A pull request on GitHub, as this plugin names and keys it.
 * Every PR the app shows of any forge shares the kind `pr`, so a key starts with the forge's host and no two forges' PRs share one.
 */

/** A PR as a record or a command names it: `owner/repo` as spelt there, its number, and its page. */
export interface Pr {
  repository: string;
  number: number;
  url: string;
}

/** The host every key and page of this plugin's PRs starts with. */
const HOST = 'github.com';

/** `owner/repo#n`, as a person writes a PR. */
const referenceOf = (pr: Pick<Pr, 'repository' | 'number'>): string => `${pr.repository}#${pr.number}`;

/**
 * What tells two PRs apart: `github.com/owner/repo#n`, without regard to the repository's capitals, which Claude Code's records and the commands claude runs spell both ways, as GitHub reads them.
 * The link's key, and what is known of it is kept by.
 */
export const keyOf = (pr: Pick<Pr, 'repository' | 'number'>): string => `${HOST}/${referenceOf(pr)}`.toLowerCase();

const PR_PAGE = /^https:\/\/github\.com\/([^/\s]+\/[^/\s]+)\/pull\/([1-9]\d*)(?:[/?#]\S*)?$/;

/** The PR a GitHub pull request page is, its address put as the PR's own page, so one under its files or a comment names it too; null for any other address. */
export function prFromUrl(url: string): Pr | null {
  const page = PR_PAGE.exec(url);
  if (page === null) return null;
  const [, repository, number] = page as unknown as [string, string, string];
  return { repository, number: Number(number), url: `https://${HOST}/${repository}/pull/${number}` };
}

/** Whether `prs` name more than one repository, without regard to its capitals: where a PR is named with its repository. */
export const spansRepositories = (prs: readonly Pick<Pr, 'repository'>[]): boolean => new Set(prs.map((pr) => pr.repository.toLowerCase())).size > 1;

/** How a PR is named among a session's: `#36773`, with `owner/repo` before it where `withRepository`. */
export const nameOf = (pr: Pick<Pr, 'repository' | 'number'>, withRepository: boolean): string => (withRepository ? referenceOf(pr) : `#${pr.number}`);
