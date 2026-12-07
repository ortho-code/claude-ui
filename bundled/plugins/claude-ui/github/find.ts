import { failureOf, type GhRun } from './ask';
import type { ToFind } from './transcript';

/**
 * Finding the PR a session created, posted on by an id, or posted a comment on by number, which only GitHub can name.
 * For a created one, GitHub is asked for the PRs made from the branch in the repository the command named, newest first, and the one taken is the newest made after the command ran, from the fork the branch names where it names one, so an older PR from a reused branch is never taken.
 * For a posted id, GitHub is asked which PR the review, review thread, review comment or PR it names belongs to.
 * For a posted number, GitHub is asked whether it is an issue or a PR in the repository the command named; an issue is no PR, and is not asked about again.
 */

/** One thing to find, for the session it is of. */
export interface Asked {
  session: string;
  find: ToFind;
}

type Create = Asked & { find: { repository: string; head: string; at: string } };
type Posted = Asked & { find: { node: string; at: string } };
type Numbered = Asked & { find: { repository: string; number: number; at: string } };

const isCreate = (asked: Asked): asked is Create => 'head' in asked.find;
const isPosted = (asked: Asked): asked is Posted => 'node' in asked.find;
const isNumbered = (asked: Asked): asked is Numbered => 'number' in asked.find;

/** How long after its command a PR is looked for: long enough for one opened in the browser and submitted whenever you get to it, and bounded, so one left unsubmitted is not asked about for ever. */
export const FIND_FOR_MS = 30 * 24 * 60 * 60_000;

/** What tells one thing to find from another: what it is, its session, and when its command ran. */
export function findKey({ session, find }: Asked): string {
  const what = 'node' in find ? ['node', find.node] : 'head' in find ? ['branch', find.repository.toLowerCase(), find.head] : ['number', find.repository.toLowerCase(), String(find.number)];
  return [...what, session, find.at].join('\n');
}

/** GitHub's answer that what was asked is no PR, as an issue's number is. */
export const NOT_A_PR = 'not-a-pr';

/** What GitHub's answer says of one asked: the page of its PR, `NOT_A_PR`, or null for nothing sure yet. */
type Answer = string | null;

/** How long before the command's time a PR may say it was made and still be the command's, for a clock here that runs ahead of GitHub's. */
const CLOCK_SLACK_MS = 60_000;

/** The most PRs of one branch asked, newest first: a branch reused for this many PRs before is past what one look needs. */
const PER_BRANCH = 5;

/** The most things one request asks. */
const PER_REQUEST = 25;

/** The branch a head names, without the fork's owner before a colon. */
const branchOf = (head: string): string => head.slice(head.indexOf(':') + 1);

/** The fork's owner a head names before a colon, null for a branch alone. */
function ownerOf(head: string): string | null {
  const colon = head.indexOf(':');
  return colon === -1 ? null : head.slice(0, colon);
}

/** The `gh api graphql` arguments asking each of `creates` for the newest PRs made from its branch, aliased `r0`, `r1`…, every name a variable so nothing a transcript wrote is read as query syntax. */
export function findQueryArgs(creates: readonly Create[]): string[] {
  const declared = creates.map((_, at) => `$o${at}:String!,$n${at}:String!,$h${at}:String!`).join(',');
  const fields = creates.map((_, at) => `r${at}:repository(owner:$o${at},name:$n${at}){pullRequests(headRefName:$h${at},first:${PER_BRANCH},orderBy:{field:CREATED_AT,direction:DESC}){nodes{url createdAt headRepositoryOwner{login}}}}`);
  const variables = creates.flatMap(({ find }, at) => {
    const [owner, name] = find.repository.split('/');
    return ['-f', `o${at}=${owner}`, '-f', `n${at}=${name}`, '-f', `h${at}=${branchOf(find.head)}`];
  });
  return ['-f', `query=query(${declared}){${fields.join(' ')}}`, ...variables];
}

/** The `gh api graphql` arguments asking which PR each of `posted` names, aliased `n0`, `n1`…, each id a variable. */
export function nodeQueryArgs(posted: readonly Posted[]): string[] {
  const declared = posted.map((_, at) => `$n${at}:ID!`).join(',');
  const fields = posted.map((_, at) => `n${at}:node(id:$n${at}){...on PullRequestReview{pullRequest{url}} ...on PullRequestReviewThread{pullRequest{url}} ...on PullRequestReviewComment{pullRequest{url}} ...on PullRequest{url}}`);
  return ['-f', `query=query(${declared}){${fields.join(' ')}}`, ...posted.flatMap(({ find }, at) => ['-f', `n${at}=${find.node}`])];
}

/** The `gh api graphql` arguments asking whether each of `numbered` is an issue or a PR, aliased `m0`, `m1`…, the owner, name and number each a variable. */
export function numberQueryArgs(numbered: readonly Numbered[]): string[] {
  const declared = numbered.map((_, at) => `$o${at}:String!,$n${at}:String!,$i${at}:Int!`).join(',');
  const fields = numbered.map((_, at) => `m${at}:repository(owner:$o${at},name:$n${at}){issueOrPullRequest(number:$i${at}){__typename ...on PullRequest{url}}}`);
  const variables = numbered.flatMap(({ find }, at) => {
    const [owner, name] = find.repository.split('/');
    return ['-f', `o${at}=${owner}`, '-f', `n${at}=${name}`, '-F', `i${at}=${find.number}`];
  });
  return ['-f', `query=query(${declared}){${fields.join(' ')}}`, ...variables];
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** What GitHub's answer for a number says: the page of the PR it is, no PR for an issue, or null for a number it does not know. */
function numberAnswer(repository: unknown): Answer {
  const found = isObject(repository) ? repository.issueOrPullRequest : null;
  if (!isObject(found)) return null;
  if (found.__typename === 'Issue') return NOT_A_PR;
  return found.__typename === 'PullRequest' && typeof found.url === 'string' ? found.url : null;
}

/** The page of the PR GitHub's answer for an id names: the PR a review, thread or comment is on, or the PR itself; null for an id it does not know. */
function nodeUrl(answer: unknown): string | null {
  if (!isObject(answer)) return null;
  if (isObject(answer.pullRequest) && typeof answer.pullRequest.url === 'string') return answer.pullRequest.url;
  return typeof answer.url === 'string' ? answer.url : null;
}

/** The page of the PR `create` became, from GitHub's answer for its branch: the newest made no earlier than the command ran (`CLOCK_SLACK_MS` aside), from the fork its head names where it names one; null for none yet. */
export function foundUrl(create: Create, repository: unknown): string | null {
  const nodes = isObject(repository) && isObject(repository.pullRequests) ? repository.pullRequests.nodes : null;
  if (!Array.isArray(nodes)) return null;
  const since = Date.parse(create.find.at) - CLOCK_SLACK_MS;
  const owner = ownerOf(create.find.head)?.toLowerCase() ?? null;
  for (const node of nodes) {
    if (!isObject(node) || typeof node.url !== 'string' || typeof node.createdAt !== 'string') continue;
    if (Date.parse(node.createdAt) < since) continue;
    const login = isObject(node.headRepositoryOwner) && typeof node.headRepositoryOwner.login === 'string' ? node.headRepositoryOwner.login.toLowerCase() : null;
    if (owner === null || login === owner) return node.url;
  }
  return null;
}

/** What finding settled: the page each found one is, or that it is no PR, by `findKey`; and why the first request with no answer failed, or null. */
export interface Finds {
  settled: Map<string, string>;
  problem: string | null;
}

/** A repository as GitHub names it, `owner/name`, which is all a query can ask for. */
const REPOSITORY = /^[^/\s]+\/[^/\s]+$/;

/**
 * Find the PR each of `asked` is: those created, those posted on by an id and those posted on by number each in requests of their own, `PER_REQUEST` at a time.
 * GitHub answers an id or a number it does not know with null beside the others, and `gh` then exits with an error, so an answer is read whatever the exit; the first request with no answer at all stops the rest, and says why.
 */
export async function findPrs(asked: readonly Asked[], gh: (args: string[]) => Promise<GhRun>): Promise<Finds> {
  const settled = new Map<string, string>();
  const creates = asked.filter(isCreate).filter(({ find }) => REPOSITORY.test(find.repository) && branchOf(find.head) !== '');
  const numbered = asked.filter(isNumbered).filter(({ find }) => REPOSITORY.test(find.repository));
  async function findIn<T extends Asked>(run: readonly T[], queryArgs: (each: readonly T[]) => string[], answerOf: (each: T, data: Record<string, unknown>, at: number) => Answer): Promise<string | null> {
    for (let start = 0; start < run.length; start += PER_REQUEST) {
      const chunk = run.slice(start, start + PER_REQUEST);
      const result = await gh(queryArgs(chunk));
      let data: unknown;
      try {
        data = (JSON.parse(result.stdout) as { data?: unknown }).data;
      } catch {
        data = null;
      }
      if (!isObject(data)) return failureOf(result);
      for (const [at, each] of chunk.entries()) {
        const answer = answerOf(each, data, at);
        if (answer !== null) settled.set(findKey(each), answer);
      }
    }
    return null;
  }
  const problem =
    (await findIn(creates, findQueryArgs, (create, data, at) => foundUrl(create, data[`r${at}`]))) ??
    (await findIn(asked.filter(isPosted), nodeQueryArgs, (_, data, at) => nodeUrl(data[`n${at}`]))) ??
    (await findIn(numbered, numberQueryArgs, (_, data, at) => numberAnswer(data[`m${at}`])));
  return { settled, problem };
}
