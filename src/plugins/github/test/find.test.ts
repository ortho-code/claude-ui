import { describe, expect, it, vi } from 'vitest';
import type { GhRun } from '../ask';
import { findKey, findPrs, findQueryArgs, foundUrl, NOT_A_PR, nodeQueryArgs, numberQueryArgs, type Asked } from '../find';

/** The PR session 2a3c1b9a opened in the browser on 2026-11-09, as it asked for it. */
const FORK = { session: 's1', find: { repository: 'ScientaNL/Scienta', head: 'alleknalle:setup-creates-the-host-folders-of-nested-volumes', at: '2026-11-09T09:21:32.000Z' } };

/** What GitHub answered for that branch on 2026-11-11. */
const ANSWERED = { pullRequests: { nodes: [{ url: 'https://github.com/ScientaNL/scienta/pull/36788', createdAt: '2026-11-09T09:22:45Z', headRepositoryOwner: { login: 'alleknalle' } }] } };

const node = (url: string, createdAt: string, login = 'alleknalle') => ({ url, createdAt, headRepositoryOwner: { login } });

const answering = (data: unknown): GhRun => ({ code: 0, stdout: JSON.stringify({ data }), stderr: '' });

/** What `findPrs` settled, by the position each has in `asked`. */
async function settledOf(asked: readonly Asked[], gh: (args: string[]) => Promise<GhRun>) {
  const { settled, problem } = await findPrs(asked, gh);
  return { settled: asked.flatMap((each, at) => (settled.has(findKey(each)) ? [[at, settled.get(findKey(each))]] : [])), problem };
}

describe('findQueryArgs', () => {
  it('asks each branch in its repository, newest first, the owner, name and branch as variables', () => {
    expect(findQueryArgs([FORK])).toEqual([
      '-f',
      'query=query($o0:String!,$n0:String!,$h0:String!){r0:repository(owner:$o0,name:$n0){pullRequests(headRefName:$h0,first:5,orderBy:{field:CREATED_AT,direction:DESC}){nodes{url createdAt headRepositoryOwner{login}}}}}',
      '-f',
      'o0=ScientaNL',
      '-f',
      'n0=Scienta',
      '-f',
      'h0=setup-creates-the-host-folders-of-nested-volumes',
    ]);
  });
});

describe('nodeQueryArgs', () => {
  it('asks each id for the PR it belongs to, whichever of a review, a thread, a comment or a PR it is, the id as a variable', () => {
    expect(nodeQueryArgs([{ session: 's1', find: { node: 'PRR_kwDOAHFIWc8AAAABXz2W6w', at: FORK.find.at } }])).toEqual([
      '-f',
      'query=query($n0:ID!){n0:node(id:$n0){...on PullRequestReview{pullRequest{url}} ...on PullRequestReviewThread{pullRequest{url}} ...on PullRequestReviewComment{pullRequest{url}} ...on PullRequest{url}}}',
      '-f',
      'n0=PRR_kwDOAHFIWc8AAAABXz2W6w',
    ]);
  });
});

describe('numberQueryArgs', () => {
  it('asks each number in its repository whether it is an issue or a PR, the owner, name and number as variables', () => {
    expect(numberQueryArgs([{ session: 's1', find: { repository: 'zircote/swagger-php', number: 2017, at: FORK.find.at } }])).toEqual([
      '-f',
      'query=query($o0:String!,$n0:String!,$i0:Int!){m0:repository(owner:$o0,name:$n0){issueOrPullRequest(number:$i0){__typename ...on PullRequest{url}}}}',
      '-f',
      'o0=zircote',
      '-f',
      'n0=swagger-php',
      '-F',
      'i0=2017',
    ]);
  });
});

describe('foundUrl', () => {
  it('takes the PR made from the fork the head names after the command ran', () => {
    expect(foundUrl(FORK, ANSWERED)).toBe('https://github.com/ScientaNL/scienta/pull/36788');
  });

  it('passes over a PR made before the command, or from another fork, for the newest that fits', () => {
    const nodes = [node('https://x/3', '2026-11-09T10:00:00Z', 'someone'), node('https://x/2', '2026-11-09T09:30:00Z'), node('https://x/1', '2026-11-01T00:00:00Z')];
    expect(foundUrl(FORK, { pullRequests: { nodes } })).toBe('https://x/2');
    expect(foundUrl(FORK, { pullRequests: { nodes: [nodes[0], nodes[2]] } })).toBeNull();
  });

  it('takes a PR the clock says was made up to a minute before the command, and from any owner for a branch alone', () => {
    expect(foundUrl(FORK, { pullRequests: { nodes: [node('https://x/1', '2026-11-09T09:20:40Z')] } })).toBe('https://x/1');
    const branchAlone = { session: 's1', find: { ...FORK.find, head: 'fix' } };
    expect(foundUrl(branchAlone, { pullRequests: { nodes: [node('https://x/1', '2026-11-09T10:00:00Z', 'anyone')] } })).toBe('https://x/1');
  });

  it('finds nothing in an answer that has no PRs for the branch', () => {
    expect(foundUrl(FORK, { pullRequests: { nodes: [] } })).toBeNull();
    expect(foundUrl(FORK, null)).toBeNull();
  });
});

describe('findPrs', () => {
  it('settles each PR found for what it was found for, and nothing for one not made yet', async () => {
    const other = { session: 's2', find: { repository: 'acme/app', head: 'none-yet', at: FORK.find.at } };
    const gh = () => Promise.resolve(answering({ r0: ANSWERED, r1: { pullRequests: { nodes: [] } } }));
    expect(await settledOf([FORK, other], gh)).toEqual({ settled: [[0, 'https://github.com/ScientaNL/scienta/pull/36788']], problem: null });
  });

  it('settles nothing and says why when gh gives no answer', async () => {
    expect(await settledOf([FORK], () => Promise.resolve({ code: 4, stdout: '', stderr: '' }))).toEqual({ settled: [], problem: 'gh is not logged in; run gh auth login' });
  });

  // Asked on 2026-11-17: a review, a thread, a comment and the PR itself each resolved to #36867; an id GitHub does not know comes back null, gh exiting 1 with the rest answered.
  it('settles the PR each posted id belongs to, by a review, a thread, a comment or the PR itself, and passes over an id GitHub does not know', async () => {
    const at = '2026-11-13T10:00:00.000Z';
    const posted = [
      { session: 's1', find: { node: 'PRR_kwDOAHFIWc8AAAABXz2W6w', at } },
      { session: 's2', find: { node: 'PR_kwDOAHFIWc8AAAABO5dE8A', at } },
      { session: 's3', find: { node: 'PRR_doesnotexist', at } },
    ];
    const url = 'https://github.com/ScientaNL/scienta/pull/36867';
    const answer = { code: 1, stdout: JSON.stringify({ data: { n0: { pullRequest: { url } }, n1: { url }, n2: null } }), stderr: "gh: Could not resolve to a node with the global id of 'PRR_doesnotexist'" };
    expect(await settledOf(posted, () => Promise.resolve(answer))).toEqual({ settled: [[0, url], [1, url]], problem: null });
  });

  // Asked on 2026-11-23: zircote/swagger-php #2017 is an issue and ScientaNL/scienta #36555 a PR; a number GitHub does not know comes back null.
  it('settles a number a comment was posted on as the PR it is, or as no PR for an issue, and passes over a number GitHub does not know', async () => {
    const at = '2026-11-23T21:29:38.426Z';
    const posted = [
      { session: 's1', find: { repository: 'zircote/swagger-php', number: 2017, at } },
      { session: 's2', find: { repository: 'ScientaNL/scienta', number: 36555, at } },
      { session: 's3', find: { repository: 'acme/app', number: 99999, at } },
    ];
    const url = 'https://github.com/ScientaNL/scienta/pull/36555';
    const data = { m0: { issueOrPullRequest: { __typename: 'Issue' } }, m1: { issueOrPullRequest: { __typename: 'PullRequest', url } }, m2: { issueOrPullRequest: null } };
    const answer = { code: 1, stdout: JSON.stringify({ data }), stderr: 'gh: Could not resolve to an issue or pull request with the number of 99999.' };
    expect(await settledOf(posted, () => Promise.resolve(answer))).toEqual({ settled: [[0, NOT_A_PR], [1, url]], problem: null });
  });

  it('asks for creates and posted ids in requests of their own', async () => {
    const gh = vi.fn((args: readonly string[]) => Promise.resolve(answering(args.some((arg) => arg.includes('node(id:')) ? { n0: { pullRequest: { url: 'https://github.com/acme/app/pull/2' } } } : { r0: ANSWERED })));
    const posted = { session: 's2', find: { node: 'PRR_kwDOAAAAAAAAAAAAone', at: FORK.find.at } };
    expect((await settledOf([FORK, posted], gh)).settled).toEqual([
      [0, 'https://github.com/ScientaNL/scienta/pull/36788'],
      [1, 'https://github.com/acme/app/pull/2'],
    ]);
    expect(gh).toHaveBeenCalledTimes(2);
  });

  it('never asks for a repository that is not owner/name', async () => {
    const gh = vi.fn(() => Promise.resolve(answering({})));
    expect(await settledOf([{ session: 's1', find: { ...FORK.find, repository: 'nobody' } }], gh)).toEqual({ settled: [], problem: null });
    expect(gh).not.toHaveBeenCalled();
  });
});
